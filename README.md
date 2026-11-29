# Super Probotector — Native JavaScript Reconstruction

An ongoing reverse-engineering project for the European SNES release. The browser build uses native Canvas and JavaScript game logic; it does not load or execute a ROM. This is an incomplete first-stage prototype, not a full port.

The current priority is complete Stage 1, including every enemy, all obtainable weapons, the end boss and its clear sequence, with original artwork. The latest local milestone adds ROM-checked terrain/movement and original actor sprites, but Stage 1 remains incomplete. See [the current Stage 1 checkpoint](reverse-engineering/STAGE1.md) for verified behavior and required remaining work.

## Current build

Serve `web/` over HTTP or use the GitHub Pages deployment. Controls: arrows move/aim, Z fires (B is a testing alias), X jumps, Shift changes the prototype weapon, Escape pauses, F toggles fullscreen.

Standard gamepads are supported: D-pad/left stick moves and aims; A/Cross jumps; X/Square or B/Circle fires; Y/Triangle or either bumper switches the current prototype weapon; Start starts/pauses/resumes; Back/Share restarts. Keyboard R also restarts. The stick deadzone is 0.25, and one connected controller is selected at a time. Mapping and browser integration were verified with simulated controllers; physical controller behavior remains untested.

Current work includes extracted first-stage scenery, 228 decoded player metasprite/frame definitions, a translated ROM graphics decompressor with byte-for-byte RAM-output checks, and a prototype encounter loop. The base straight shot is now checked against the ROM OAM trace (speed, cadence, sprite, muzzle, facing); alternate weapons and aimed fire remain placeholders. The browser includes the Stage 1 prototype plus a partial Stage 2 selector and overhead view using decoded Mode 7 map pixels and five captured start markers. Stage 2 movement, shots and player pose are provisional; collision, encounters, rotation and completion are absent. Later stages, bosses, verified enemy scripts, options/two-player modes and original music remain outstanding.

Stage 3 rendering research is available at `web/index.html?preview=stage3-scroll` when served over HTTP. Left/Right or the buttons select six checked captures through foreground scroll 331, crossing the first page boundary. All six browser viewports match the captured BG1/BG2 tilemaps below the HUD. These are captured animation phases; Stage 3 gameplay and animation timing are unfinished. The older `?preview=stage3-entry` route remains available. See [the Stage 3 checkpoint](reverse-engineering/STAGE3.md) for evidence, limits and reproduction commands.

## Reverse-engineering evidence

See `reverse-engineering/STATUS.md` and `web/assets/manifest.json`. The working ROM remains local and is not included in this repository. The original ZIP is not modified.

## Run locally

Serve the `web/` folder with any static HTTP server. The build has no runtime packages or build step.

## Rights

Game trademarks, original game design, and any extracted visual/audio assets belong to their respective rights holders. This repository contains no ROM image and is an unofficial, non-commercial research project.
