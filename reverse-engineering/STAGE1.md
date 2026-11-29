# Stage 1 continuation

## Acceptance criteria

The requested outcome is playable Stage 1 through its actual end boss and clear sequence, including every Stage 1 enemy/encounter, all weapon pickups obtainable in Stage 1 and their attacks, damage/death/respawn, original game artwork throughout, and control pad support. No generated or substitute sprite art, rectangle enemies, or distance-based stage clear qualifies as completion. Publishing incremental tested milestones was authorized on 2026-11-29.

## Current milestone — incomplete

The browser now uses a native terrain/movement module translated from the European ROM. It replaces the flat floor, guessed movement speed/gravity, and automatic scrolling. A controller-only reference verifies 491 frames of world X/Y including exact fractional positions: walking before first car contact (174), standing jump (91), running jump (161), left movement (25), and crouch (40). Camera state and captured render scroll also matched during the investigation. This does not cover enemy contact, side/ceiling collision, climbing, hanging, or all terrain variants.

Terrain comes from foreground descriptors and the native tile-ID classification at `$00:CB9D-$00:CC55`; 924 initialized collision-buffer cells match captured WRAM. The foot dispatch at `$01:83A3` and `$01:94C2` was sampled over 882 class combinations. Actual movement uses right velocity `1+$6800/65536`, left velocity `-2+$97FF/65536`, jump velocity -6, and gravity 0.25 with terminal velocity 6. Jump-edge latency is retained. This supersedes the earlier approximate 1.5 speed / 0.1875 gravity notes.

The asset extractor had assigned the Stage 1 descriptor streams incorrectly. The foreground pool is `$0A:B064` followed by `$0A:CDBC`; the background pool is `$0A:C13B`. All three match their captured destinations (`$5000`, `$7000`, `$B000`). The corrected scenery includes foreground parts omitted by the old extractor and uses the correct background descriptors. Foreground scrolling no longer wraps across the end of the extracted strip or draws a second, incorrectly sized source rectangle over the viewport. Background movement follows the observed 1:8 scroll relationship.

The enemy rectangles and their rectangular bullets have been replaced with extracted original sprites. The current actor atlas has 58 observed frames, with native metasprite offsets, tile addressing, flips and CGRAM palettes. It includes carriers, the car, soldiers, snipers, dogs, debris, enemy shots and explosions. **Encounter behavior and animation selection are still provisional**; drawing authentic frames does not establish a complete native enemy implementation. Alternate weapon attacks still contain prototype logic/art and are not accepted as complete. The temporary fall/respawn response also remains provisional.

The old clear-at-scroll-2600 shortcut was removed. There is currently no implemented end-boss defeat/clear flow. Stage 1 is not complete and the playtest must continue to say so.

## Required remaining work

- Translate the encounter controllers and full enemy roster, including later formations, vehicles, environmental threats and the Stage 1 boss.
- Implement every obtainable weapon/pickup using its native attack, collision and artwork. Surveying all six weapon IDs is underway; it is not implementation coverage.
- Replace remaining alternate-weapon projectile placeholders; audit pickups, effects, scenery animation and HUD against original assets.
- Implement contact/projectile damage, native death/respawn, side/ceiling/platform collision and the required special traversal states.
- Complete the boss attacks, damage, defeat and real clear trigger; verify an end-to-end Stage 1 run.

## Encounter inventory and checks

`stage1-inventory.json` records all 75 ten-byte stage event records at `$05:94A1`'s 28-page directory. The 25 distinct event types include controllers as well as visible actors. They must not be interpreted as 25 independently confirmed enemies. Each record preserves its ROM address, trigger, slot range, coordinates and parameter. The native spawn consumer is `$00:CDA0-$00:CE71`, and actor dispatch uses `$05:A4A3` through `$00:EA6A`.

Current tools:

```powershell
node tools/check_stage1.cjs
node tools/check_stage3.cjs --modules <npm-scratch-directory> --captures <stage3-captures> --output <report-directory>
python tools/build_stage1.py --rom <ROM> --entry-ram <Stage1-entry-ram> --dispatch <captured-foot-dispatch.json>
python tools/build_stage1_sprites.py --rom <ROM> --scout <actor-capture-directory>
```

The 491-frame movement fixture is in `stage1-movement-reference.json`. Original ROMs and full raw capture dumps remain local. `reference_driver.cjs` is an offline analysis helper; the browser imports only native JavaScript and decoded data/assets. The Stage 3 six-view pixel checks and Stage 1/2 browser smoke checks still pass after this milestone.

## Control pad milestone

`web/gamepad-input.js` polls the standard Gamepad API and combines one selected controller with the keyboard through a single set of held actions. D-pad overrides the corresponding stick axis; a 0.25 deadzone suppresses stick drift. Disconnecting releases pad input and can select another connected controller. Face buttons and bumpers do not create duplicate actions when pressed together. Start is latched to its action until release so holding it while entering gameplay does not immediately pause. Pause now restores its actual previous mode, including the Stage 2 overhead view. R and Back/Share restart Stage 1.

The page lists the mappings and connection state. Tests cover deadzone, hot-plug, duplicate inputs and Start behavior. A Chromium test with a simulated Gamepad API also checks start, movement, fire, jump, weapon switching, pause/resume, restart, disconnect and keyboard fallback. These are simulated tests, not physical controller verification. Weapon switching remains tied to the current prototype weapon implementation until the full weapon reconstruction is integrated.

```powershell
node tools/check_gamepad.cjs
node tools/check_gamepad_browser.cjs --modules <npm-scratch-directory> --url <native-game-url>
```
