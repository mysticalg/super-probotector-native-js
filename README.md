# Super Probotector — Native JavaScript Reconstruction

An ongoing reverse-engineering project for the European SNES release. The browser build uses native Canvas and JavaScript game logic; it does not load or execute a ROM. This is an incomplete first-stage prototype, not a full port.

The current priority is complete Stage 1, including every enemy, all obtainable weapons, the end boss and its clear sequence, with original artwork. The latest milestone adds native wall ambushes, pop-up turrets, dogs and aimed-sniper encounters to the six weapon routines, opening encounters and checked death/respawn path. Stage 1 remains incomplete. See [the current Stage 1 checkpoint](reverse-engineering/STAGE1.md) for verified behavior and required remaining work.

## Current build

Serve `web/` over HTTP or use the GitHub Pages deployment. Controls: arrows move/aim, Z fires (B is a testing alias), X jumps, Shift switches between the two weapon slots, Escape pauses, F toggles fullscreen. Carrier drops replace the selected slot's weapon.

Standard gamepads are supported: D-pad/left stick moves and aims; A/Cross starts or jumps; X/Square or B/Circle fires; Y/Triangle or either bumper switches weapon slots; Start starts/pauses/resumes; Back/Share restarts. Keyboard R also restarts. The stick deadzone is 0.25, and one connected controller is selected at a time. Simulated controller tests pass, and the user confirmed that the published controller update works on their physical pad. Other physical devices have not been checked.

Current work includes extracted first-stage scenery, 228 player frame definitions, 212 original actor frames and a translated ROM graphics decompressor. Machine gun, spread, Crusher, homing, flame and laser routines match six 100-frame stationary firing references. The opening carriers, car, soldier generator, soldiers, grenadier and grenades have checked native state paths; Dogs and aimed snipers now match controlled native state comparisons; Pop-up turrets also have checked opening/fire/destruction paths and five original background tile frames; Wall ambushes include their original broken-wall tile update, six debris pieces and soldier emergence; other later encounters remain unimplemented. Original shot art replaces the alternate-weapon rectangles. A 140-frame controlled reference now checks death movement, life decrement, original death poses, respawn and temporary protection. A 480-frame natural opening browser replay also matches player position, camera and life state through car blocking, contact death and moving respawn. Other contact interactions, enemy-hit reactions, full homing target fidelity, airborne aiming, special traversal and the boss/clear sequence remain incomplete. The browser also includes a partial Stage 2 selector and overhead view; its encounters, rotation and completion are absent. Options, two-player modes and original music remain outstanding.

Stage 3 rendering research is available at `web/index.html?preview=stage3-scroll` when served over HTTP. Left/Right or the buttons select six checked captures through foreground scroll 331, crossing the first page boundary. All six browser viewports match the captured BG1/BG2 tilemaps below the HUD. These are captured animation phases; Stage 3 gameplay and animation timing are unfinished. The older `?preview=stage3-entry` route remains available. See [the Stage 3 checkpoint](reverse-engineering/STAGE3.md) for evidence, limits and reproduction commands.

## Reverse-engineering evidence

See `reverse-engineering/STATUS.md` and `web/assets/manifest.json`. The working ROM remains local and is not included in this repository. The original ZIP is not modified.

## Run locally

Serve the `web/` folder with any static HTTP server. The build has no runtime packages or build step.

## Rights

Game trademarks, original game design, and any extracted visual/audio assets belong to their respective rights holders. This repository contains no ROM image and is an unofficial, non-commercial research project.
