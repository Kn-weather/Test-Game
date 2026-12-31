# Test Game — Game Design Record

Created by the GameForge New Game wizard · 2026-12-31 · GameForge 0.9.7 (interview v1)

This record is the reference for every future update. An AI session changing
this game reads it (with `AI_CREATE_GAME.md`) first and does not contradict
it without the owner's approval. Answers marked *(default)* were accepted
from the wizard's suggestion rather than chosen.

## Discovery — the concept

| Question | Answer |
|---|---|
| What type of game is it? | Idle / clicker *(default)* |
| What is the main thing the player does? | The player clicks to generate AI tokens, spends them to run coding prompts, and watches those prompts literally assemble the clicker game on screen around them |
| Which games inspire it? (1-3) | Evoland, A Dark Room |
| What is the game's perspective? | Primarily UI-based |
| Which side comes first? | Mobile and desktop equally |
| What is the theme? | Meta AI coding comedy / recursive software development |
| What visual style? | volving web UI: raw 1998 unstyled HTML transforming into a sleek dark-mode IDE with neon accents and juicy particles |
| How big should the first version be? | Small vertical slice (recommended) *(default)* |

## Gameplay design

| Question | Answer |
|---|---|
| How does the player control it? | Mouse / touch *(default)* |
| The core mechanics (a short list) | Click to generate AI tokens, spend tokens to stream coding prompts that unlock live UI and game features, click Regenerate to clear hallucinations, manage Context Window and Rate Limit, fork repo to prestige |
| Win condition (if any) | Finish the "ship the clicker game to production" prompt to play a 10-second victory test of your built mini-clicker, then Fork Repo for endless prestige runs |
| Lose condition (if any) | none (pushing Context past 85% spikes hallucinations and hitting 100% Rate Limit triggers a short cooldown) |
| How is the world laid out? | Single screen |
| Enemies or NPCs? | Hallucinations (fake code glitches during prompt streaming that stall 20% of progress until Regenerated) |
| Resources / currency | Tokens (primary), Context Window (soft cap), Rate Limit (burst heat meter), Git Stars (prestige currency) |
| Upgrades / abilities / progression | Live UI feature prompts (CSS dark mode, particles, refactor, embedded mini-clicker), Prompt Engineering perks (Few-Shot crits, System Prompt Lock, Chain-of-Thought), automation (Tab Autocomplete, Background Agent, Diff Reviewer), Git Star prestige perks |
| How is progress saved? | Browser localStorage *(default)* |
| Is there a story? | You are bootstrapping an AI clicker game from an ugly 1998 HTML page by prompting the AI to code the game around you. |
| Sound and music? | Sound effects + music *(default)* |
| Difficulty? | Fixed difficulty curve *(default)* |
| What makes this game different? (the hook) | Every prompt you fund literally turns on CSS, animations, sound, and gameplay modules in the live page you are playing. |
| What should the first five minutes feel like? | • Start on a stark white page with one plain "Generate 1 Token" button that streams word fragments into a tiny log. Within 30 seconds, buy "add basic css so it stops looking like 1998" and watch the whole screen snap into dark mode with real buttons. Next, catch your first hallucination with Regenerate, unlock floating numbers and Tab Autocomplete, and split into a live preview pane where your nested mini-clicker starts taking shape. |

## Idle / clicker specifics

| Question | Answer |
|---|---|
| What generates resources? | *(not answered)* |
| Offline progress? | *(not answered)* |
| Prestige / reset layer? | *(not answered)* |
| Upgrade cost curve? | *(not answered)* |

## Technical choices

| Question | Answer |
|---|---|
| What should be editable through GameForge? | Everything stable (recommended) *(default)* |
| What art and sound exists today? | Placeholder art (the AI generates simple assets) *(default)* |
| Offline behaviour? | Fully offline after load *(default)* |
| How much creative control should the AI have? | Creative autonomy — decide and explain |
| How should the game be tested? | Automated checks + manual play (recommended) *(default)* |

## Fixed standards (every GameForge game — not asked)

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
