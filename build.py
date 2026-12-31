#!/usr/bin/env python3
"""GameForge engine builder (G2, plan v3) — assembles a game project into
one self-contained index.html. Copied into every game project as build.py;
games never edit it (engine updates replace it wholesale).

    python build.py           build index.html
    python build.py --check   validate everything, write nothing

The format it enforces is specified in engine/FORMAT.md (the GameForge
project format): project.yaml + version.txt + settings/*.yaml (the strict
block-YAML dialect GameForge edits) + engine/ (shared, read-only) + game/
(this game's code) + assets_src/ (art and sound sources). The builder is
standard-library only — a game project needs nothing installed.

The patterns are copied out of Rogue Tyrants' proven build.py and made
generic: the strict-dialect parser, the {{token}} system with @aa / |rgb /
|url / |upper modifiers, {a.b.c} live refs with the circular guard, base64
asset embedding with size + magic-byte validation, and the fail-loudly rule
— every error names its file (and entry/line when it has one).
"""
import base64
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))

PROJECT_FILE = "project.yaml"
VERSION_FILE = "version.txt"
SETTINGS_DIR = "settings"
ENGINE_DIR = "engine"
GAME_DIR = "game"
OUT_FILE = "index.html"

ENGINE_JS = ("core.js", "icons.js", "audio.js", "save.js", "loop.js")
ENGINE_CSS = ("base.css",)

# ── the strict dialect, as regular expressions (RT's exact rules) ─────────
KEY_RX = re.compile(r"^([a-z][a-z0-9_]*)$")
NUM_RX = re.compile(r"^-?\d+(\.\d+)?$")
REF_RX = re.compile(r"^\{([a-z0-9_]+(?:\.[a-z0-9_]+){2})\}$")      # whole-value ref
REF_ANY_RX = re.compile(r"\{([a-z0-9_]+(?:\.[a-z0-9_]+){2})\}")    # ref inside text
TOKEN_RX = re.compile(r"\{\{([a-z0-9_]+(?:\.[a-z0-9_]+){2,})"
                      r"(?:@([0-9a-fA-F]{2})|\|(rgb|url|upper))?\}\}")
HEX_RX = re.compile(r"^#[0-9a-f]{6}$")

PNG_SIG = b"\x89PNG\r\n\x1a\n"
MAGIC = {  # audio magic bytes + the format each decodes as
    (b"OggS",): "ogg",
    (b"RIFF",): "wav",
}
AUDIO_EXT = {".ogg": "ogg", ".oga": "ogg", ".wav": "wav"}


def fail(where, msg):
    print(f"BUILD FAILED - {where}: {msg}", file=sys.stderr)
    sys.exit(1)


# ═══════════════════════════ the strict-dialect parser ════════════════════

class Node(dict):
    """A parsed mapping. Leaves are raw Python values (str/int/float/bool/
    list); nesting is child Nodes."""


def _scalar(raw, path, n):
    """One dialect value: 'text', 42, 1.5, true/false, [a, b], {a.b.c}."""
    raw = raw.strip()
    if raw.startswith("'") and raw.endswith("'") and len(raw) >= 2:
        body = raw[1:-1]
        if "'" in body.replace("''", ""):
            fail(f"{path}: line {n}", f"a lone quote inside {raw!r} - escape it as ''")
        return body.replace("''", "'")
    if raw.startswith("[") and raw.endswith("]"):
        inner = raw[1:-1].strip()
        if not inner:
            return []
        return [_scalar(x.strip(), path, n) for x in _split_flow(inner)]
    if raw in ("true", "false"):
        return raw == "true"
    if REF_RX.match(raw):
        return raw                                  # resolved after all files load
    if NUM_RX.match(raw):
        return float(raw) if "." in raw else int(raw)
    fail(f"{path}: line {n}",
         f"{raw!r} is not a dialect value - single-quoted text, a bare number, "
         f"true/false, [a, b] or a {{a.b.c}} ref (the shape GameForge writes)")


def _split_flow(inner):
    """Split a flow list on commas that are outside single quotes."""
    out, buf, i = [], "", 0
    while i < len(inner):
        c = inner[i]
        if c == "'":
            j = i + 1
            while j < len(inner):
                if inner[j] == "'":
                    if j + 1 < len(inner) and inner[j + 1] == "'":
                        j += 2
                        continue
                    break
                j += 1
            buf += inner[i:j + 1]
            i = j + 1
        elif c == ",":
            out.append(buf)
            buf = ""
            i += 1
        else:
            buf += c
            i += 1
    if buf.strip():
        out.append(buf)
    return out


def _strip_comment(raw):
    """Drop a trailing # comment - but only outside single-quoted values
    (a '#0d0b08' color is not a comment). Quotes escape as ''."""
    out, i, n = [], 0, len(raw)
    while i < n:
        c = raw[i]
        if c == "'":
            j = i + 1
            while j < n:
                if raw[j] == "'":
                    if j + 1 < n and raw[j + 1] == "'":
                        j += 2
                        continue
                    break
                j += 1
            out.append(raw[i:j + 1])
            i = j + 1
        elif c == "#" and (not out or out[-1].endswith((" ", "\t")) or "".join(out).strip() == ""):
            break                       # a comment: rest of the line goes
        else:
            out.append(c)
            i += 1
    return "".join(out)


def parse_yaml(path):
    """Parse one strict block-YAML file: named entries at column 0, fields
    indented 2 spaces per level, single-quoted text, bare numbers/bools,
    flow lists, {a.b.c} refs. Comments (#) and blank lines are skipped.
    Anything else fails with the file and line."""
    if not os.path.isfile(path):
        fail(os.path.basename(path), "missing")
    root, stack, last_key = Node(), [(-1, None)], None
    for n, raw in enumerate(open(path, encoding="utf-8").read().split("\n"), 1):
        line = _strip_comment(raw).rstrip()
        if not line.strip():
            continue
        indent = len(line) - len(line.lstrip(" "))
        if indent % 2:
            fail(f"{os.path.basename(path)}: line {n}",
                 f"indent of {indent} spaces - the dialect indents 2 per level")
        key, _, rest = line.strip().partition(":")
        if not KEY_RX.match(key):
            fail(f"{os.path.basename(path)}: line {n}",
                 f"{key!r} is not a snake_case key (lowercase letters, digits, _)")
        while stack and indent <= stack[-1][0]:
            stack.pop()
        parent = stack[-1][1] if stack[-1][1] is not None else root
        if key in parent:
            fail(f"{os.path.basename(path)}: line {n}", f"duplicate key {key!r}")
        rest = rest.strip()
        if rest:
            parent[key] = _scalar(rest, os.path.basename(path), n)
        else:
            parent[key] = Node()
            stack.append((indent, parent[key]))
    return root


# ═══════════════════════════ refs, tokens, assets ═════════════════════════

def _lookup(tree, ref, where, stack=()):
    """Resolve {file.id.field} against the parsed settings; numbers and
    bools keep their type, text may embed further refs (circular guard)."""
    parts = ref.split(".")
    node = tree
    for p in parts:
        if not isinstance(node, dict) or p not in node:
            fail(where, f"{ref} does not resolve - misspelled, or the entry/field "
                        f"was removed? (the path is file.id.field)")
        node = node[p]
    if isinstance(node, dict):
        fail(where, f"{ref} points at a group, not a value")
    if isinstance(node, str) and REF_RX.match(node):
        inner = node[1:-1]
        if inner in stack or inner == ref:
            fail(where, f"circular reference: {' -> '.join(stack + (ref, inner))}")
        return _lookup(tree, inner, where, stack + (ref,))
    return node


def resolve_refs(tree):
    """Walk every string value; whole-value refs adopt the target's value,
    refs inside text substitute. Runs after all files are parsed."""
    def walk(node, where):
        for k, v in list(node.items()):
            w = f"{where}.{k}" if where else k
            if isinstance(v, Node):
                walk(v, w)
            elif isinstance(v, str) and REF_RX.match(v):
                node[k] = _lookup(tree, v[1:-1], w)
            elif isinstance(v, str) and REF_ANY_RX.search(v):
                node[k] = REF_ANY_RX.sub(
                    lambda m: str(_lookup(tree, m.group(1), w)), v)
    walk(tree, "")
    return tree


def token_value(tree, path, alpha, mod, where):
    """Resolve one {{path}} (+ optional @aa / |rgb / |url / |upper modifier).
    Colors validate as #rrggbb; numbers take no modifier (RT's rules)."""
    parts = path.split(".")
    node = tree
    for p in parts:
        if not isinstance(node, dict) or p not in node:
            fail(where, f"{path} is not defined in the settings files - "
                        f"misspelled, or the setting was removed?")
        node = node[p]
    if isinstance(node, dict):
        fail(where, f"{path} points at a group, not a value")
    if isinstance(node, (int, float)):
        if alpha or mod:
            fail(where, f"{path}: numbers take no @aa / |modifier")
        return str(node)
    if isinstance(node, bool):
        return "true" if node else "false"
    if alpha:
        if not HEX_RX.match(node):
            fail(where, f"{path}: @{alpha} is a color modifier - the value must be #rrggbb")
        return node + alpha.lower()
    if mod == "rgb":
        if not HEX_RX.match(node):
            fail(where, f"{path}: |rgb is a color modifier - the value must be #rrggbb")
        return "%d,%d,%d" % (int(node[1:3], 16), int(node[3:5], 16), int(node[5:7], 16))
    if mod == "url":
        return node.replace(" ", "+")
    if mod == "upper":
        return node.upper()
    return node


def apply_tokens(text, tree, where):
    """Substitute every {{token}} in one source text; unknown paths fail
    naming where they came from."""
    def repl(m):
        return token_value(tree, m.group(1), m.group(2), m.group(3), where)
    return TOKEN_RX.sub(repl, text)


def _b64(path):
    with open(path, "rb") as f:
        return base64.b64encode(f.read()).decode("ascii")


def load_assets(settings, tree):
    """Embed the art + sound pack from the manifests (the GameForge Assets
    format): graphics.yaml's sprites: rows and audio.yaml's audio: rows -
    {key: {file, size}}. Every file must exist at its recorded size and its
    bytes must really decode as the declared format (a renamed or broken
    file fails the build with the key named)."""
    assets = {"sprites": {}, "audio": {}}
    for fname, file_key, group, kind in (("graphics.yaml", "graphics", "sprites", "image"),
                                         ("audio.yaml", "audio", "audio", "audio")):
        manifest = settings.get(file_key)
        if manifest is None:
            continue                                  # no manifest: no pack
        node = manifest.get(group) if isinstance(manifest, Node) else None
        if node is None:
            continue
        if not isinstance(node, Node):
            fail(fname, f"the {group}: block must be a group of key rows")
        for key, row in node.items():
            if not isinstance(row, Node):
                fail(fname, f"{key} must be a row (file, size), not a bare value")
            src, size = row.get("file"), row.get("size")
            if not isinstance(src, str) or not src:
                fail(fname, f"{key}.file must be a single-quoted path")
            if not isinstance(size, int):
                fail(fname, f"{key}.size must be a bare whole number of bytes")
            path = os.path.join(HERE, src)
            if not os.path.isfile(path):
                fail(fname, f"{key}: {src} does not exist")
            real = os.path.getsize(path)
            if real != size:
                fail(fname, f"{key}: {src} is {real:,} bytes but the manifest says "
                            f"{size:,} - re-swap the file in GameForge's Assets page "
                            f"to settle the row")
            with open(path, "rb") as f:
                head = f.read(12)
            if kind == "image":
                if not head.startswith(PNG_SIG):
                    fail(fname, f"{key}: {src} is not a real PNG (the bytes do not "
                                f"decode) - bad art cannot ship silently")
                assets["sprites"][key] = "data:image/png;base64," + _b64(path)
            else:
                fmt = next((f for sig, f in MAGIC.items() if head.startswith(sig)), None)
                if fmt is None:
                    fail(fname, f"{key}: {src} is neither an OGG nor a WAV - the "
                                f"bytes do not decode as audio")
                declared = row.get("format")
                if isinstance(declared, str) and declared and declared != fmt:
                    fail(fname, f"{key}: {src} is a real {fmt} but the manifest "
                                f"declares {declared}")
                assets["audio"][key] = f"data:audio/{fmt};base64," + _b64(path)
    return assets


# ═══════════════════════════════ the build ════════════════════════════════

def _js(v):
    return json.dumps(v, ensure_ascii=False)


def read_engine(rel):
    path = os.path.join(HERE, ENGINE_DIR, rel)
    if not os.path.isfile(path):
        fail(f"engine/{rel}", "missing - the engine folder ships with the project; "
                             "it is never edited or removed")
    with open(path, encoding="utf-8") as f:
        return f.read()


def main(argv):
    check_only = "--check" in argv
    where = os.path.basename(PROJECT_FILE)

    # 1. project.yaml + version.txt
    project = parse_yaml(os.path.join(HERE, PROJECT_FILE))
    for k in ("name",):
        if not isinstance(project.get(k), str) or not project[k]:
            fail(where, f"{k} must be a single-quoted game name")
    settings_dir = project.get("settings", SETTINGS_DIR)
    if not isinstance(settings_dir, str):
        fail(where, "settings must be a single-quoted folder name")
    out_file = project.get("play_file", OUT_FILE)
    if not isinstance(out_file, str):
        fail(where, "play_file must be a single-quoted file name")
    if not os.path.isfile(os.path.join(HERE, VERSION_FILE)):
        fail(VERSION_FILE, "missing - the version stamp is required")
    version = open(os.path.join(HERE, VERSION_FILE), encoding="utf-8").read().strip()
    if not version:
        fail(VERSION_FILE, "empty")

    # 2. settings/*.yaml -> the tree, refs resolved
    sdir = os.path.join(HERE, settings_dir)
    if not os.path.isdir(sdir):
        fail(where, f"the settings folder {settings_dir!r} does not exist")
    settings = Node()
    for fname in sorted(os.listdir(sdir)):
        if not fname.endswith((".yaml", ".yml")) or fname.startswith("schema."):
            continue
        stem = fname.rsplit(".", 1)[0]
        if stem in settings:
            fail(fname, f"both {stem}.yaml and {stem}.yml exist - keep one")
        settings[stem] = parse_yaml(os.path.join(sdir, fname))
    if not settings:
        fail(settings_dir, "no .yaml files found")
    resolve_refs(settings)

    # 3. assets (the GameForge manifest format - optional)
    assets = load_assets(settings, settings)

    # 4. engine sources (tokens resolve in css; js is engine-neutral)
    css = [apply_tokens(read_engine(os.path.join("css", c)), settings, f"engine/css/{c}")
           for c in ENGINE_CSS]
    js = [read_engine(os.path.join("js", j)) for j in ENGINE_JS]

    # 5. game sources: index.html fragment + css + js, name-sorted, all tokenized
    gdir = os.path.join(HERE, GAME_DIR)
    if not os.path.isdir(gdir):
        fail(GAME_DIR, "missing - this game's code lives here")
    fragment = ""
    frag_path = os.path.join(gdir, "index.html")
    if os.path.isfile(frag_path):
        fragment = apply_tokens(open(frag_path, encoding="utf-8").read(),
                                settings, "game/index.html").strip()
    for fname in sorted(os.listdir(gdir)):
        if fname.endswith(".css"):
            css.append(apply_tokens(open(os.path.join(gdir, fname), encoding="utf-8").read(),
                                    settings, f"game/{fname}"))
    for fname in sorted(os.listdir(gdir)):
        if fname.endswith(".js"):
            js.append(apply_tokens(open(os.path.join(gdir, fname), encoding="utf-8").read(),
                                   settings, f"game/{fname}"))

    # 6. assemble one self-contained page (deterministic: same inputs, same bytes)
    page = "\n".join([
        "<!DOCTYPE html>",
        '<html lang="en">',
        "<head>",
        '<meta charset="UTF-8">',
        '<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">',
        f"<title>{project['name']}</title>",
        "<style>",
        *((c.rstrip() + "\n") for c in css),
        "</style>",
        "</head>",
        "<body>",
        '<div id="stage"><div id="frame">',
        fragment,
        f'<footer id="gf-footer">{project["name"]} \u00b7 {version}</footer>',
        "</div></div>",
        "<script>",
        f"const GAME = {_js({'name': project['name'], 'version': version})};",
        f"const DATA = {json.dumps(settings, ensure_ascii=False, separators=(',', ':'))};",
        f"const ASSETS = {json.dumps(assets, separators=(',', ':'))};",
        *js,
        "</script>",
        "</body>",
        "</html>",
        "",
    ])

    # 7. no token may survive the build unresolved
    left = TOKEN_RX.search(page)
    if left:
        fail("build", f"an unresolved token survived: {left.group(0)!r}")

    if check_only:
        print(f"OK - {project['name']} {version}: settings, refs, tokens and assets all check out "
              f"({len(settings)} settings files, {len(assets['sprites'])} sprites, "
              f"{len(assets['audio'])} cues)")
        return 0
    with open(os.path.join(HERE, out_file), "w", encoding="utf-8") as f:
        f.write(page)
    print(f"Built {out_file} - {project['name']} {version} "
          f"({os.path.getsize(os.path.join(HERE, out_file)):,} bytes)")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
