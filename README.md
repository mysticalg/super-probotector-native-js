# Super Probotector — Native JavaScript Reconstruction

An ongoing reverse-engineering project for the European SNES release. The browser build uses native Canvas and JavaScript game logic; it does not load or execute a ROM. This is an incomplete first-stage prototype, not a full port.

The current priority is complete Stage 1, including every enemy, all obtainable weapons, the end boss and its clear sequence, with original artwork. The latest repair restores original aimed player poses and independent facing sprites, working bombs, default-on original sound effects, and the original ready title/options screens. Stage 1 remains incomplete. See [the current Stage 1 checkpoint](reverse-engineering/STAGE1.md) for verified behavior and required remaining work.

## Current build

Serve `web/` over HTTP or use the GitHub Pages deployment. Controls: arrows move/aim, Z fires (B is a testing alias), X jumps, C uses a bomb, Shift switches between the two weapon slots, Escape pauses, F toggles fullscreen. Carrier drops replace the selected slot's weapon. Land on the tank's hatch to board, move to drive, tap fire for the cannon, and jump to get out.

Standard gamepads are supported: D-pad/left stick moves and aims; A/Cross starts or jumps; X/Square or B/Circle fires; Y/Triangle or either bumper switches weapon slots; Start starts/pauses/resumes; either trigger uses a bomb; Back/Share restarts. Keyboard R also restarts. The stick deadzone is 0.25, and one connected controller is selected at a time. Simulated controller tests pass, and the user confirmed that the published controller update works on their physical pad. Other physical devices have not been checked.

Current work includes extracted first-stage scenery, 228 player frame definitions with independent original left/right metasprites, 306 original actor frames, 33 turret/barricade background frames and 51 machine/roof tile frames. Checked encounters cover carriers, the car, infantry generators and soldiers, grenadiers, dogs, aimed snipers, pop-up turrets, wall ambushes, rooftop infantry, the armed barricade, the mid-stage machine, ground fire jets and later fire/debris formations. Machine gun, spread, Crusher, homing, flame and laser match six stationary firing references. Original art supplies actors, shots, pickups, debris and the translated background changes.

The mid-stage machine adds 49 original entrance/machine tile frames. Its logic matches 2,650 completed native updates and 18,878 actor/effect states. Seven browser BG2 layer images match 917,504 native pixels; background page controllers match 430,080 streamed tile words. Browser fixtures destroy the machine using ordinary gunfire and progress through its actual arena event records into the next area. The player is protected in these fixtures; they do not prove a complete natural level run or end-boss clear.

Later enemy comparisons add 3,448 native updates and 22,182 actor/effect states. Browser checks kill the roof sniper to trigger collapse, defeat a rising enemy's full 64 HP using ordinary gunfire, shoot down burning debris, and verify ember damage with original frames. These fixtures arrange positions and protect the player where stated. The quake/set-piece transition, end boss/clear, traversal, complete pickup/hit coverage and full natural run remain unfinished or unverified.

A 480-frame natural opening browser replay matches player position, camera and life state through car blocking, contact death and moving respawn. Additional ROM comparisons cover 3,933 controlled enemy/debris states, 4,181 barricade actor states, 330 forced-scroll/lock frames, 150 body-bound frames and the earlier movement/weapon/life references. The tank comparison adds 760 completed player updates, 1,282 vehicle/armor/effect states and 1,135 cannon/trail/explosion states in controlled arrangements. These checks do not establish a complete Stage 1 run. Later encounters, special traversal, full target/hit behavior, natural acquisition of every weapon, and the end boss/clear remain unfinished or unverified. The native startup animation, two-player modes, original music and display-cadence validation remain outstanding. The partial Stage 2 selector/overhead view also lacks its encounters, rotation and completion.

Stage 3 rendering research is available at `web/index.html?preview=stage3-scroll` when served over HTTP. Left/Right or the buttons select six checked captures through foreground scroll 331, crossing the first page boundary. All six browser viewports match the captured BG1/BG2 tilemaps below the HUD. These are captured animation phases; Stage 3 gameplay and animation timing are unfinished. The older `?preview=stage3-entry` route remains available. See [the Stage 3 checkpoint](reverse-engineering/STAGE3.md) for evidence, limits and reproduction commands.

The controls repair checks 408 native aimed muzzle samples, 600 draw IDs and both original metasprite directions. Bomb tests compare 112 native expansion/damage updates and 14,038 hardware-window scanlines. Four ready title selections and the initial options screen each match all 57,344 native pixels. Browser tests cover 12 aimed poses, stock/damage, simulated controller triggers, original menu settings and nonzero PCM audio output. SFX default to on; browsers may require a click or key press before audio can start. See [controls/title evidence and remaining limits](reverse-engineering/PLAYER-CONTROLS.md).

## Reverse-engineering evidence

See `reverse-engineering/STATUS.md` and `web/assets/manifest.json`. The working ROM remains local and is not included in this repository. The original ZIP is not modified.

## Run locally

Serve the `web/` folder with any static HTTP server. The build has no runtime packages or build step.

## Rights

Game trademarks, original game design, and any extracted visual/audio assets belong to their respective rights holders. This repository contains no ROM image and is an unofficial, non-commercial research project.

[Buy me a coffee](https://buymeacoffee.com/dhooksterm)

Donate with crypto — Solana (SOL): `G7UcLGoFL8fMuJk1D2eHBCtX8sLYedLZygg4kmK9Kwuw`
