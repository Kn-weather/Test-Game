# AI Game Maker brief — Test Game

Created by the GameForge New Game wizard · 2026-12-31 · GameForge 0.9.7 (interview v1)

Hand this file to an AI coding assistant (Z.ai, Claude, Cursor, Copilot —
any of them). It contains everything the AI needs: the design brief, the
mandatory GameForge compatibility rules, the universal quality standards,
the project structure and the acceptance tests. The full interview record
lives beside this file in `GAME_DESIGN.md`.

## How the AI must work

1. Read this file and `GAME_DESIGN.md` completely, first.
2. Creative control: **Creative autonomy — decide and explain**. In collaborative mode, propose a
   short plan (files to create, settings files, systems) and wait for the
   owner's approval before coding. In strict mode, follow this spec and ask
   only about gaps. In autonomous mode, decide and document every choice.
3. Build the smallest complete playable version first — the vertical slice
   the first-five-minutes answer describes. The working starter that ships
   in the project is your reference implementation: keep its patterns
   (DATA, Save.init, Loop.start), replace its gameplay with the design.
4. Use placeholder art where the design has none (simple PNGs or code-drawn
   shapes). Real art lands later through GameForge's Assets page.
5. Work the acceptance list at the end; write an honest report marking
   anything untested as NOT VERIFIED.
6. Never modify `engine/`, never modify GameForge itself, never hand-edit
   `index.html`.

## The design brief

### Concept

- Genre: Idle / clicker
- Core loop: The player clicks to generate AI tokens, spends them to run coding prompts, and watches those prompts literally assemble the clicker game on screen around them
- Inspirations: Evoland, A Dark Room
- Theme: Meta AI coding comedy / recursive software development · Visual style: volving web UI: raw 1998 unstyled HTML transforming into a sleek dark-mode IDE with neon accents and juicy particles
- Perspective: Primarily UI-based · Platform emphasis: Mobile and desktop equally
- First-version scope: Small vertical slice (recommended)
- The hook: Every prompt you fund literally turns on CSS, animations, sound, and gameplay modules in the live page you are playing.

### Gameplay

- Controls: Mouse / touch
- Core mechanics: Click to generate AI tokens, spend tokens to stream coding prompts that unlock live UI and game features, click Regenerate to clear hallucinations, manage Context Window and Rate Limit, fork repo to prestige
- World layout: Single screen
- Enemies / NPCs: Hallucinations (fake code glitches during prompt streaming that stall 20% of progress until Regenerated)
- Resources / currency: Tokens (primary), Context Window (soft cap), Rate Limit (burst heat meter), Git Stars (prestige currency)
- Progression: Live UI feature prompts (CSS dark mode, particles, refactor, embedded mini-clicker), Prompt Engineering perks (Few-Shot crits, System Prompt Lock, Chain-of-Thought), automation (Tab Autocomplete, Background Agent, Diff Reviewer), Git Star prestige perks
- Win condition: Finish the "ship the clicker game to production" prompt to play a 10-second victory test of your built mini-clicker, then Fork Repo for endless prestige runs · Lose condition: none (pushing Context past 85% spikes hallucinations and hitting 100% Rate Limit triggers a short cooldown)
- Difficulty: Fixed difficulty curve
- Story: You are bootstrapping an AI clicker game from an ugly 1998 HTML page by prompting the AI to code the game around you.
- Audio: Sound effects + music
- The first five minutes: • Start on a stark white page with one plain "Generate 1 Token" button that streams word fragments into a tiny log. Within 30 seconds, buy "add basic css so it stops looking like 1998" and watch the whole screen snap into dark mode with real buttons. Next, catch your first hallucination with Regenerate, unlock floating numbers and Tab Autocomplete, and split into a live preview pane where your nested mini-clicker starts taking shape.

### Idle / clicker specifics

- What generates resources? *(not answered)*
- Offline progress? *(not answered)*
- Prestige / reset layer? *(not answered)*
- Upgrade cost curve? *(not answered)*

### Technical

- Editable through GameForge: Everything stable (recommended)
- Art and sound today: Placeholder art (the AI generates simple assets)
- Offline behaviour: Fully offline after load
- Saving: Browser localStorage
- Testing level: Automated checks + manual play (recommended)

## Mandatory rules — GameForge compatibility

The generated game MUST be structured so GameForge can edit it:

1. **Data over code.** Names, numbers, rosters, curves, layout, theme —
   every stable value the owner might tune lives in `settings/*.yaml`;
   the game's code reads it at build time or runtime. If you catch
   yourself hardcoding a name, a number or a color, stop: it belongs in
   a YAML file.
2. **The YAML dialect** (GameForge's strict format, keep it exactly):
   block style; each file is named entries — the top-level keys are entity
   IDs; text values single-quoted (`'It''s'` for an apostrophe); numbers
   and booleans bare (`42`, `1.5`, `true`); a bare `{a.b.c}` value is a
   live cross-file reference (file `a`, entry `b`, field `c`).
3. **IDs are permanent save keys**: snake_case, chosen once, never
   renamed. Display names change freely.
4. **No executable code in YAML** — data only; the game interprets it.
5. **The build validates.** `python build.py --check` parses every YAML
   file, resolves every `{a.b.c}` reference and every asset path, and
   fails naming the file, entry and key. A broken reference must never
   ship silently.
6. **`python build.py`** assembles `game/` + `settings/` + `assets_src/`
   into one self-contained `index.html`. `index.html` is generated
   output — the source of truth is `game/` + `settings/`.
7. Suggested settings files (adapt to the design): `theme.yaml` (colors,
   fonts), `balance.yaml` (the numbers and curves), plus domain files as
   needed (`characters.yaml`, `enemies.yaml`, `levels.yaml`, …).

## Universal quality standards (every GameForge game)

- It is an HTML web app: downloadable and playable on mobile **and** desktop
  browsers, responsive, working with touch and mouse.
- The build is a single self-contained `index.html` (inline CSS/JS, embedded
  assets) that runs from `file://` with no server and no network calls.
- Icons come from game-icons.net (inline SVG) — **no emoji anywhere in the UI**.
- Data over code: every stable value the owner might tune lives in
  `settings/*.yaml`; code reads it. IDs are permanent save keys.
- `index.html` is generated — it is never hand-edited, only rebuilt.
- Progress saves per the design (localStorage), and a save survives reload.
- Reporting is honest: anything not actually tested is marked NOT VERIFIED;
  a test is never weakened or skipped to make something pass.

## The project structure (already created — build into it)

```
<game folder>/
  project.yaml       the GameForge project file (name + build/play paths)
  GAME_DESIGN.md     the interview record — this game's design reference
  AI_CREATE_GAME.md  this brief
  version.txt        the game's version stamp
  CHANGELOG.md       the game's own changelog (one entry per change you ship)
  build.py           the builder (engine code — never edited by the game)
  engine/            the shared engine (read-only): js/ + css/ + FORMAT.md
                      FORMAT.md is the full project-format spec — read it
  game/              THIS game's code: index.html fragment, *.css, *.js
  settings/          the YAML data surface GameForge edits
  assets_src/sprites/  sprite sources (PNG, snake_case names)
  assets_src/audio/    audio sources (OGG/WAV)
  index.html         GENERATED by build.py — never hand-edited
```

The project ships as a WORKING starter clicker (a crystal you click for
gold, upgrades you buy). Run `python build.py` and open index.html to see
it play before you change anything. Your job is to turn it into the
designed game: replace game/ and settings/ with the game's own; keep the
three patterns the starter demonstrates — read DATA, save via Save.init,
run on Loop.start. engine/ and build.py stay untouched.

## Acceptance tests

Work the list; mark each item **Executed** or **NOT VERIFIED** in the
final report, and never claim a test you did not run:

- [ ] `python build.py` builds `index.html`; rebuilding with no changes
      changes nothing (the build is reproducible)
- [ ] `python build.py --check` passes — and it catches a deliberately
      broken `{ref}` and a missing asset file, naming them
- [ ] Every `settings/*.yaml` follows the dialect and opens in GameForge
      0.9.6+; an edit + Save all round-trips
- [ ] The core loop plays: the first-five-minutes flow works with a mouse
      and at a mobile width with touch
- [ ] Progress survives a page reload (per the save answer)
- [ ] No emoji in the UI; game-icons.net SVGs used
- [ ] `index.html` runs offline from `file://` (no network calls)
- [ ] `version.txt` + a first `CHANGELOG.md` entry exist
- [ ] The final report lists what was verified and marks the rest NOT
      VERIFIED

## Fixed decisions (not asked — standard for every GameForge game)

- The game is an HTML web app playable on mobile and desktop (the
  platform answer above sets emphasis only).
- Icons: game-icons.net inline SVG, never emoji.
- One-file build output; no CDNs, no runtime network.
- `engine/` and `build.py` are the shared engine — read-only for the
  game; the full contract is `engine/FORMAT.md`.
- The owner edits through GameForge and pushes via GitHub Desktop —
  the project must work in that loop with no special steps.
