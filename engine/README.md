# engine/ — the shared GameForge engine (read-only)

The engine every GameForge game runs on: js/ (core, icons, audio, save,
loop), css/base.css (the stage machinery + theme variables) and FORMAT.md
(the project format spec). Games never edit this folder — the game's own
code lives in `game/`, its data in `settings/`. An engine update replaces
this folder wholesale.
