## Player controls, bombs, audio and original title repair

See [PLAYER-CONTROLS.md](PLAYER-CONTROLS.md) for the current repair and reproduction commands. Aimed player rows and independent facing metasprites are restored; airborne aimed muzzles match original samples. C or either controller trigger activates the native bomb stock, expansion and damage logic. Original PCM effects are enabled by default. Original ready title and options graphics replace the custom title overlay, with working lives/difficulty/stereo settings.

Verified: 408 muzzle samples, 600 native draw IDs, 112 bomb expansion/damage updates, 14,038 bomb window scanlines, and five 57,344-pixel menu images. Browser fixtures cover both facings and all grounded angles, bomb damage/stock, simulated triggers, options and nonzero audio output. Startup animation, full SFX-driver arbitration/echo, quake/traversal, end-boss/clear and a complete natural Stage 1 run remain unfinished or unverified. Earlier notes below are historical where superseded by this repair.

# Stage 1 continuation

## Acceptance criteria

The requested outcome is playable Stage 1 through its actual end boss and clear sequence, including every Stage 1 enemy/encounter, all weapon pickups obtainable in Stage 1 and their attacks, damage/death/respawn, original game artwork throughout, and control pad support. No generated or substitute sprite art, rectangle enemies, or distance-based stage clear qualifies as completion. Publishing incremental tested milestones was authorized on 2026-11-29.

## Current milestone — incomplete

The latest checkpoint adds rooftop infantry, sniper-triggered roof collapse, later fire/debris encounters and the infantry-generator stop event to the machine, tank, fire jets and barricades. The details and validation limits are recorded in the dated sections below. Event types still untranslated are 1, 6, 7 and 42. The Stage 1 end boss, quake/set-piece transition and actual clear are still absent.

The browser uses a native terrain/movement module translated from the European ROM. It replaces the flat floor and guessed movement speed/gravity. A movement-only reference verifies 491 frames of world X/Y including exact fractional positions: walking before first car contact (174), standing jump (91), running jump (161), left movement (25), and crouch (40). Camera state and captured render scroll also matched during the investigation. Later references extend opening contact/death, but side/ceiling collision, climbing, hanging and all terrain variants remain incomplete or unverified.

Terrain comes from foreground descriptors and the native tile-ID classification at `$00:CB9D-$00:CC55`; 924 initialized collision-buffer cells match captured WRAM. The foot dispatch at `$01:83A3` and `$01:94C2` was sampled over 882 class combinations. Actual movement uses right velocity `1+$6800/65536`, left velocity `-2+$97FF/65536`, jump velocity -6, and gravity 0.25 with terminal velocity 6. Jump-edge latency is retained. This supersedes the earlier approximate 1.5 speed / 0.1875 gravity notes.

The asset extractor had assigned the Stage 1 descriptor streams incorrectly. The foreground pool is `$0A:B064` followed by `$0A:CDBC`; the background pool is `$0A:C13B`. All three match their captured destinations (`$5000`, `$7000`, `$B000`). The corrected scenery includes foreground parts omitted by the old extractor and uses the correct background descriptors. Foreground scrolling no longer wraps across the end of the extracted strip or draws a second, incorrectly sized source rectangle over the viewport. Background movement follows the observed 1:8 scroll relationship.

The latest atlas has 306 original actor frames, expanded from captured frames using native metasprites and animation pointers. Metasprites are composited back to front to preserve native OAM priority, including pickup letters. It includes carriers, the car, soldiers, snipers, dogs, debris, enemy shots and explosions. Art coverage does not establish behavior coverage: several pictured actor types still have no translated encounter implementation. The original temporary damage/fall/respawn response has been replaced by the reference-checked life-state implementation described below; complete contact interactions remain open.

The old clear-at-scroll-2600 shortcut was removed. There is currently no implemented end-boss defeat/clear flow. Stage 1 is not complete and the playtest must continue to say so.

## Required remaining work

- Translate the encounter controllers and full enemy roster, including later formations, vehicles, environmental threats and the Stage 1 boss.
- Finish weapon hit/target tracking fidelity, airborne aiming and all pickup interactions. All six firing routines are integrated, but the firing reference does not prove full enemy/boss interaction or successful acquisition along a complete level run.
- Audit effects, scenery animation, player animation and HUD against original assets. Alternate-weapon rectangle art has been removed.
- Complete contact/projectile interactions and side/ceiling/platform collision, extend native death/respawn beyond its verified normal-entry case, and implement the required special traversal states.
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

The page lists the mappings and connection state. Tests cover deadzone, hot-plug, duplicate inputs and Start behavior. A Chromium test with a simulated Gamepad API also checks start, movement, fire, jump, weapon-slot switching, pause/resume, restart, disconnect and keyboard fallback. The user subsequently confirmed that the published controller update works on their physical pad; this does not establish behavior on other devices. Switching now selects one of two inventory slots, and collecting a weapon replaces the selected slot.

```powershell
node tools/check_gamepad.cjs
node tools/check_gamepad_browser.cjs --modules <npm-scratch-directory> --url <native-game-url>
```

## Six-weapon and opening-encounter milestone — 2026-12-03

`web/stage1-weapons.js` replaces the prototype firing loop. The six native weapon IDs are machine gun, spread, Crusher, homing, flame and laser. The translation includes slot admission, native cadence, fixed-point velocity vectors, spread groups, Crusher subexplosions, alternating homing updates, the flame chain, delayed laser sections and original sprite-word selection. `weapon-native.json` contains extracted tables and eight captured ground aim/muzzle states. Aimed positions now use the actual object-anchor displacement, superseding the older approximate browser muzzle values.

The comparison in `check_weapons.cjs` covers 6,000 slot states across six 100-frame held-fire runs. All 4,230 occupied slot states match type, fractional X/Y, sprite word, damage value and velocity exactly. The reference is stationary rightward firing with no targets; it does not establish target tracking, reflected shots, hit effects, airborne muzzle positions or every aiming transition. The Crusher's cosmetic random sequence was translated from the native RNG; unrelated game events can alter that sequence. Hit detection has a smoke check but still needs original target/boss comparisons.

`web/stage1-encounters.js` now consumes the stage event records. The old every-100-ticks enemies and sinusoidal movement were removed. Translated opening paths cover event types 11 (soldier generator), 15 (weapon carrier), 17 (car) and 18 (grenadier), plus their soldier/grenade/projectile/debris/effect children. Cars separate solid actors and the player, and their native hit counter can be depleted. Carriers drop their parameter-selected pickup; weapon kinds 1–5 equip the selected slot, 6 grants temporary protection and 7 adds a reserve bomb. Bomb activation and its native sequence are not yet implemented.

`check_encounters.cjs` compares 1,329 actor states over the first 370 natural-input ROM frames. It checks actor slot, type, fractional position, metasprite, palette attributes, state and animation sequence/timer. Camera, player state and RNG samples are supplied from that reference, so this is an isolated actor comparison rather than proof of an exact integrated ROM run. Later player-contact interactions diverge and remain open. The pickup lifecycle also has a controlled smoke check.

Untranslated stage event types remain explicit in `pendingEncounterTypes` in the text state. They are currently skipped instead of spawning substitute enemies. Types still requiring implementation include 1–9, 13, 23, 30, 42–44, 47, 49 and 51–54. These include controllers and scenery as well as enemies. The event roster cannot be called complete, and neither the mid-stage set pieces nor the end boss have a finished browser implementation.

Browser checks pass for opening movement/fire/combat, all six renderers with original projectile assets, a controlled carrier damage → drop → collection → equipped-weapon-fire flow, keyboard and simulated pad input, and the existing Stage 3 six-view pixel comparisons. The browser fixtures explicitly equip each weapon or arrange a carrier for focused checks; those fixtures do not prove natural acquisition or a successful end-to-end level run. Captured screenshots and browser reports live outside the source repository.

```powershell
node tools/check_weapons.cjs
node tools/check_encounters.cjs
node tools/check_combat_browser.cjs --modules <npm-scratch-directory> --url <native-game-url> --output <report-directory>
node tools/capture_weapon_reference.cjs --rom <ROM> --snesjs <SnesJs-checkout> --output <capture-directory>
node tools/capture_object_reference.cjs --rom <ROM> --snesjs <SnesJs-checkout> --output <object-reference.json>
python tools/build_weapon_assets.py --rom <ROM> --captures <weapon-capture-directory>
python tools/build_object_data.py --rom <ROM>
python tools/build_stage1_sprites.py --rom <ROM> --scout <actor-capture-directory> --object-data web/assets/stage1-object-data.json
```

The recovered actor scout under `work/stage1-complete-survey` used invulnerability/player-position interventions and stalled at scroll 4352. It is useful for original art extraction and routine discovery only. It is not a successful Stage 1 traversal, and its comment saying “controller-only” is stale. The committed `capture_object_reference.cjs` uses natural inputs and makes no such gameplay interventions.

## Death and normal-entry respawn milestone — 2026-12-03

`Stage1Physics.kill()` and its life-state path translate `$01:989F-$01:99ED` and the normal Stage 1 respawn scan. The initial death launch uses native signed fixed-point velocities. Original player frames 232–237 replace the instant life-loss response; a 32-tick grounded wait precedes the life decrement. The player is then hidden for states 14/15, a nearby terrain scan chooses a respawn position, and state 4 returns the robot to the ground with temporary protection. The selected weapon is lost on damage. Firing is suppressed while dead, existing shots continue, and dead/hidden players cannot collect pickups. At zero lives, a retry control resets Stage 1; this retry panel is not a reconstruction of the original continue/menu flow.

The controlled reference explicitly writes hazard word `$023C=4` at Stage 1 entry and then runs 140 idle frames. It is not a natural enemy-hit or full-level traversal claim. The native JavaScript matches every captured fractional X/Y, action state, life count, grace timer and forced death/respawn pose. Separate checks confirm repeated deaths reach zero without underflow, and browser checks verify original death art, respawn, game over and retry. The earlier 491 movement frames, 6,000 weapon slots, 1,329 actor states and six Stage 3 pixel views remain passing.

Integrated car/player/enemy contact does not yet match the whole original trace: solid separation and deferred collision flags still require reconciliation. Later Stage 1 respawn configurations and special traversal states are unverified. The normal-entry life reference proves that one native sequence, not complete damage/collision parity.

```powershell
node tools/check_life.cjs
node tools/capture_life_reference.cjs --rom <ROM> --snesjs <SnesJs-checkout> --output <life-reference.json>
```

Next: reconcile native car/player/contact collision flags, then translate the missing turret/dog/sniper and set-piece event paths. Continue to the Stage 1 end boss and its actual clear predicate. Do not mark Stage 1 complete until the whole required roster, obtainable weapon flows and boss/clear pass a complete run.

## Dog and aimed-sniper milestone — 2026-12-03

Stage event types 23 and 30 now run the original sniper and dog paths. The dog waits for the player, wakes, charges when the player is sufficiently far ahead, settles at its native ground height and uses the original death animation before becoming an explosion. The sniper selects its original directional pose, waits, fires from its direction-specific muzzle, shows its firing pose and repeats. Its angle calculation uses the ROM ratio lookup from `$1D:ABAD`, rather than a trigonometric approximation. Both use the existing original metasprite atlas.

`check_enemies.cjs` compares 1,626 actor states from ten controlled ROM fixtures. This covers dog idle/wake/charge/defeat, sniper aiming into four quadrants, sniper defeat facing either direction, and emitted bullets. Comparisons include fractional position and velocity, type, state, frame, palette, animation pointer/timer, flags and HP. Every nonzero frame in those fixtures resolves to original artwork. The fixtures inject the actor at entry, skip page-zero events and reposition/protect the player each frame. They supply captured camera, cached player bounds, RNG and actor-update phase to isolate the routines; they do not establish natural progression, original graphics loading at entry, or full collision parity. Original graphics continue to come from the stage survey and extracted native frame definitions, not these injected entry fixtures.

The comparisons also corrected ordinary enemy bullet allocation (downward from slot `$0740`), delayed bullet initialization, native palette cycling, alternate-frame player contact, and preserved fractional vertical velocity when a dead enemy becomes an explosion. The game now supplies the actual logical actor-update phase. Browser checks exercise dog charge, sniper bullets, original frame availability and rendering alongside all prior movement/weapon/life/controller and six-view Stage 3 checks.

Turrets, other set pieces and stage controllers, special traversal, bomb activation, full target/hit behavior, integrated solid/contact collision, end boss and actual clear remain unfinished. The level is **not complete**.

```powershell
node tools/check_enemies.cjs
node tools/capture_enemy_reference.cjs --rom <ROM> --snesjs <SnesJs-checkout> --output <enemy-reference.json>
```

## Pop-up turret milestone — 2026-12-03

Event type 13 now translates `$01:C047-$C17D`: delayed opening as the camera approaches, its original three opening updates, a two-shot leftward burst, cooldown, damage eligibility and the destruction wait/effects. The graphics are background tile updates, not a sprite. `build_turret_assets.py` extracts the five original 32×64 frames from descriptor pairs `$05:B057-$B069`, the original decompressed foreground graphics and native palettes. The foreground compositor clears the affected area before applying each frame, including its transparent pixels; writes become visible one update later to represent the queued native NMI transfer. Destroyed ground art remains after the actor disappears. The four native turret event positions align with the original tilemap destination table.

The controlled enemy suite now compares **2,301 actor states** across twelve fixtures, adding the turret opening/fire/destruction paths, exact background command timing, and the resulting PPU tile words for all five frame variants. This corrected an initial extraction-layout assumption: the two 32px descriptors stack vertically. It is a tile-word/state comparison, not a full screen-pixel parity claim. The browser fixture places a real turret at its first native world position, verifies its original open art and emitted bullets, then destroys it with crouched machine-gun fire. This uses a protected player and skips unrelated events; it does not prove natural traversal through all four turrets.

All earlier movement, six-weapon, opening-actor, life-state, keyboard/controller and Stage 3 visual checks remain required. Other set pieces/controllers, bomb activation, special traversal, complete collision/hit behavior and the Stage 1 end boss/clear still prevent an end-to-end completion claim.

```powershell
python tools/build_turret_assets.py --rom <ROM>
node tools/check_enemies.cjs
```

## Wall ambush milestone — 2026-12-03

Event type 53 translates `$01:BA98-$BB99`. Approaching soldiers break the original wall tile pair at their native destination, emit six original debris actors, jump out, land and enter the red infantry walking/firing path. The shared debris routine now preserves the native blink, ground snap and bounce behavior. Its original `$06:B1EB` frame and palette `$3400` are decoded using a captured type-53 graphics/palette state, bringing the actor atlas to 212 frames. No replacement art was drawn.

The controlled suite now checks **2,691 actor states** in thirteen fixtures. The additional ambush trace follows the background write, all six debris pieces, emergence, landing, conversion to infantry, aimed shot and resumed movement. It also caught the existing red infantry sequence change incorrectly clearing its animation timer, and fractional spawn coordinates leaking into emitted enemy bullets; these now match the original. Native cached carry behavior adds one fractional unit to the ambush's descending acceleration and is preserved. The four native ambush tilemap positions are checked against their stage event records, and the original broken-wall tile words match the captured PPU update. Browser checks cover the full isolated ambush flow with no missing original frames. Natural encounter ordering, complete contact interactions, other set pieces and the boss/clear remain unverified or unfinished as described above.

## Natural opening contact replay — 2026-12-03

The opening car separation now uses the cached player bounds from before movement, preserves the position fraction when blocked, and carries the side-block flag into the following input update. Solid player separation runs after actor updates; its feedback also clears the death launch's horizontal velocity when blocked by the car. Enemy contact schedules the damage reaction for the next player update. Hidden life states clamp to the native left-screen boundary, and horizontal input also applies on the first respawn frame.

`capture_contact_reference.cjs` records **480 natural Right-input frames**, with no actor/player/RNG/event intervention. `check_contact.cjs` compares exact fractional player X/Y, camera, life mode, lives and grace through approach, stationary car blocking, infantry contact, death, life loss and moving respawn. That isolated comparison supplies native RNG to the encounter engine. The rendered browser check separately replays the same 480 Right-input updates in the actual game **without injecting RNG or reference state**, and matches exact player X/Y, camera, life mode and lives for every frame. This supersedes the earlier opening-car horizontal-drift gap for this specific route. Jumping onto solids, other contact directions, later respawn areas and full target/boss collision still require verification; this is not a full-level completion claim.

```powershell
node tools/check_contact.cjs
node tools/capture_contact_reference.cjs --rom <ROM> --snesjs <SnesJs-checkout> --output <contact-reference.json>
```

## Barricade, body bounds and car destruction — 2026-12-03

Event type 4 translates the armed barricade at `$01:C2F7-$C514`. Its fixed component slots contain the center target (type 20) and two guns (21), with their native hit counters. The guns cycle their original background descriptors, emit type-22 shots with native acceleration, and have a separate defeat/effect path. Depleting the center starts the native seven-step destruction script, removes the components and releases the camera. This is a barricade defeat, **not the Stage 1 clear**. The background extractor now supplies 33 original frame/strip definitions for turrets, broken walls, barricade guns and destruction. It decodes native foreground descriptors and palettes; the compositor applies transparent pixels as replacement background data.

Event 5 enables forced scrolling, and event 8 rounds to the native page boundary, locks the camera and enters stage-camera mode 4. The rounding preserves native screen coordinates while adjusting the browser's stored world coordinate. Forced scrolling also continues through life states. The controlled references check **4,181 barricade actor states**, including gun and center defeat fixtures, exact native background command destinations/source pointers/counts, and **330 forced-scroll/lock frames**. Actors are injected at entry, unrelated events skipped, and the barricade player protected/repositioned. Negative component HP is injected at the documented frames. The browser separately damages the center using machine-gun fire, verifies emitted shots and original frames, completes the destruction and moves forward after the camera unlocks. That fixture arranges the encounter and protects the player; it does not prove natural traversal to either barricade. Arena collision-buffer changes, screen shake/palette-flash effects and every approach/transition still require further comparison.

The cached player hurt box now distinguishes standing (top Y−35), stationary crouch (top Y−14), and aerial rotation (top Y−40, bottom Y−13), retaining native transition timing. **150 natural-input cached-bound frames** cover standing/up, crouch/release, diagonal walking, jump and running jump. Browser fixtures show a low turret bullet damages the standing player and passes over the crouched player. This covers these ordinary poses; other special poses are not established by that comparison.

A normal-input pilot exposed missing car-debris renderer entries. Their original metasprites/palette are now extracted from the captured car graphics state. The car destruction also uses the native random explosion positions, decreasing bounce velocity and final blink. Ordinary actor slots update before the two solid slots, matching `$00:E8EF` then `$00:E8E4`; offscreen terrain probes honor the loaded right edge of the 33-column collision buffer. The expanded controlled enemy suite checks **3,933 actor states**, adding the car body, five fragments and explosions. The earlier 1,329 opening actor states and the complete 480-frame natural opening browser replay remain passing.

The input-only pilot after the art fix observed no missing actor frames through scroll 1457, then lost its three lives. It provides no successful natural barricade traversal or full-stage evidence. Remaining scope includes the vehicle/later encounters, mid-stage set pieces, bomb activation, all natural weapon acquisitions, special traversal, full collision/target behavior, display update cadence, and the end boss/actual clear. The goal remains incomplete.

```powershell
node tools/check_barricade.cjs
node tools/check_player_bounds.cjs
node tools/check_enemies.cjs
node tools/capture_barricade_reference.cjs --rom <ROM> --snesjs <SnesJs-checkout> --output <barricade-reference.json>
node tools/capture_player_bounds.cjs --rom <ROM> --snesjs <SnesJs-checkout> --output <bounds-reference.json>
```

## Drivable vehicle and cannon — 2026-12-03

Event type 9 translates the tank at `$01:B53B-$B740`, with hatch boarding at `$01:B807-$B86E` and player ride/ejection paths `$01:A371/$A3A6/$A67A`. Landing on the narrow hatch snaps the player to the native anchor, sinks into the vehicle, then enables driving. The cannon uses a fire press, waits for the first ten projectile slots to be empty and applies native recoil. Jumping out or losing all 16 armor points ejects the player with the native velocity and grace timer. Damaged graphics begin at eight armor points; destruction emits original effects, leaves a solid wreck, then blinks and hides it after the native timer. Removal of the hidden slot when the later BG mode changes remains dependent on untranslated stage controllers.

The cannon's type-7 acceleration, type-18 trails, surviving-target impact and type-13 explosions translate `$00:DF00-$DFAF/$E043`. The common projectile hit phase now uses the native odd P1 phase and skips collision for zero sprite words, as in `$00:E16D-$E1A4`. Actor hit palettes use `$00:EA24-$EA55`, restoring the original attribute on the following update. These corrections were exposed by an impact fixture with a deliberately durable sniper; they do not establish every weapon/target interaction.

The tank is native BG2 artwork rather than an OAM actor. `build_vehicle_assets.py` decodes four hull/track states from the original descriptor pool and palette. The healthy 96×64 map matches all 96 tile words at captured VRAM `$4E8C`; every used pattern tile also matches captured VRAM. Rendering places it at the native anchor offset (−8, −40), over foreground scenery and under the player. Cannon frame `$3348` and trails/explosions use original extracted sprites. No substitute tank or projectile art was drawn.

`check_vehicle.cjs` matches **760 completed native player updates**, **1,282 vehicle/armor/effect actor states** and **1,135 occupied cannon/trail/explosion states**, including exact fractional motion, poses while riding, drive modes, BG2 update commands and original frame availability. Four controlled scenes cover parking, mount/drive/fire/jump/reboard, 16 ordinary injected enemy bullets destroying armor, and a surviving cannon target. The last scene injects a native sniper and sets its HP to 64 to exercise impact explosions. Native RNG is supplied to the isolated encounter comparison. Actors are arranged at entry and unrelated events skipped; the healthy art is checked separately against a naturally streamed vehicle capture.

Capturing at VBlank can observe half-finished main-loop/player work under explosion load. This fixture therefore samples completed player updates at `$01:A892`, X=`$0200`, and injects armor bullets immediately before the actor loop at `$00:E8EF`. It validates logical update state, not display cadence or cycle timing. The browser fixture independently boards using ordinary jump input, drives both ways, fires and kills a sniper, jumps out, loses armor to ordinary enemy projectiles and observes the wreck disappear. Its arrangements are controlled; it is not a natural full-level run. Earlier movement, weapons, enemies, barricade, body/life/contact, browser combat, simulated pad and six-view Stage 3/Stage 1/2 regression checks pass.

Remaining required work includes later encounter types, environmental threats and traversal, bomb activation, complete weapon acquisition/target behavior, and the end boss with its real clear sequence. Stage 1 remains incomplete.

```powershell
node tools/capture_vehicle_reference.cjs --rom <ROM> --snesjs <SnesJs-checkout> --checkpoint <entry-state.bin> --output reverse-engineering/stage1-vehicle-reference.json --logical-only
python tools/build_vehicle_assets.py --rom <ROM> --capture <natural-stage-survey-directory>
node tools/check_vehicle.cjs
node tools/check_vehicle_browser.cjs --modules <npm-scratch-directory> --url <playtest-url> --output <report-directory>
```

## Ground fire jets — 2026-12-03

Event 44 translates `$01:D4CC-$D57B`: a ground emitter cycles its upward speed, with the period adjusted by the native difficulty table `$05:C833`, and emits type-45 flame particles every fourth phase. Allocation starts at slot `$0400` and searches upward below `$0780`. Each particle translates `$01:D57C/$CE1E`, accelerating downward by 0.75 and using the original `$05:C5C9` metasprite/palette sequence until it ends. Its contact flags damage an unprotected player and destroy all vehicle armor, forcing ejection. The original five flame frames were already in the captured atlas; no new or substitute artwork is needed.

`check_fire.cjs` compares **1,260 completed native updates and 5,877 emitter/particle states**, covering three periods used by the stage. Exact positions/fractions, velocities, flags, sequence timers, emitter phase/period/velocity and original art entries match. These are controlled emitter injections at the stage entry, with unrelated events skipped and native RNG supplied; later terrain, natural event ordering and display cadence are not established. The browser fixture separately checks the rise/fall cycle, original-frame coverage, actual player damage/life loss, and a full-armor tank destroyed by emitted fire without an HP edit. Its positions are controlled, while boarding and damage use ordinary updates.

```powershell
node tools/capture_fire_reference.cjs --rom <ROM> --snesjs <SnesJs-checkout> --checkpoint <entry-state.bin> --output reverse-engineering/stage1-fire-reference.json
node tools/check_fire.cjs
node tools/check_fire_browser.cjs --modules <npm-scratch-directory> --url <playtest-url> --output <report-directory>
```

## Mid-stage machine and background streaming — 2026-12-03

Event 2 translates `$01:AFBD-$B361`. It waits for the locked arena and completed background reload, collapses the foreground entrance through its native script, rolls in, alternates movement and firing pauses, and emits destructible arcing type-28 projectiles. The projectile translation uses `$01:B362-$B3C2`, preserving original velocity tables, five directional frames, gravity and hit/ground conversion to effects. Negative machine HP starts the native wreck graphics, 128-update explosion phase, 48-update debris phase, actor removal and camera release. The machine starts with 256 HP. Its defeat does not clear Stage 1.

Event 3 translates `$00:CF67-$CF91` and the relevant `$00:C8E8/$C8A8` background states. Initialization sets the native page target, then streams 64 tile columns in the original ring order and signals readiness before the controller removes itself. `check_background.cjs` matches **210 update states and all 430,080 BG2 tile words** for the three page targets used in Stage 1 (256, 512 and 1280). The decoded ROM maps supply these columns; there is no runtime ROM/emulator or screenshot playback. The browser's original scenery images contain the same decoded tile data.

`check_midboss.cjs` matches **2,650 completed native updates and 18,878 machine/projectile/effect states**, including exact fractional motion, state/counters, HP, sequence timers, original BG command destinations/pointers/counts and frame availability. The fixtures inject the machine after running the native background-page controller at entry, supply camera mode 4 and a protected/repositioned stationary player, skip other events, and supply native RNG. The defeat reference writes negative HP at update 900. These controlled arrangements do not establish natural progression or display cadence parity.

`build_midboss_assets.py` extracts 49 original tile frames for the entrance and moving machine. Every referenced pattern matches captured VRAM, and the completed entrance map matches all 4,096 BG1/BG2 tile words in a native capture. The original high-priority BG1/BG2 tiles now have separate render layers, including existing turret/barricade patches. Seven first-state browser BG2 canvases match **917,504 captured native layer pixels exactly**. This pixel check covers the machine background layer, not all OAM sprites, foreground/camera presentation, screen shake, palette flashes or every animation phase. Native snapshots showed the machine writes reaching VRAM during the current completed logical update; its compositor now applies those writes in that update rather than imposing an extra frame delay.

The browser test independently fires the ordinary machine gun into all 256 HP, observes the destruction and unlocked camera, then advances. A second fixture begins at scroll 4080, consumes actual stage event records, reloads the arena, locks at 4352, defeats the machine, crosses 4384 and reloads the following background page, reaching scroll 4535. It protects the player and arranges the starting checkpoint; it does not edit target HP or replace the encounter with a distance clear. The end boss, later formations/environmental events, traversal, bomb activation, complete pickup/hit behavior and full natural stage run remain required.

```powershell
node tools/capture_midboss_reference.cjs --rom <ROM> --snesjs <SnesJs-checkout> --checkpoint <entry-state.bin> --output reverse-engineering/stage1-midboss-reference.json --captures <local-capture-directory>
node tools/capture_background_reference.cjs --rom <ROM> --snesjs <SnesJs-checkout> --checkpoint <entry-state.bin> --output reverse-engineering/stage1-background-reference.json
python tools/build_midboss_assets.py --rom <ROM> --captures <local-capture-directory> --reference reverse-engineering/stage1-midboss-reference.json
python tools/build_turret_assets.py --rom <ROM>
node tools/check_midboss.cjs
node tools/check_background.cjs
node tools/check_midboss_browser.cjs --modules <npm-scratch-directory> --url <playtest-url> --output <report-directory> --captures <local-capture-directory>
```

## Rooftop infantry and later enemy formations — 2026-12-03

Event 52 translates `$01:D58F-$D659`. While the sniper in slot `$0900` lives, it periodically creates infantry on the roof. Their delayed step-off/fall states translate `$01:BB9A-$BBDC` before returning to the existing walking path. Killing that sniper triggers both original roof tile strips, 96 updates of scripted debris, then the remaining intermittent effects. The shared explosion script is `$01:D65A-$D6D2`. Event 54 translates `$01:9C6D-$9C96`, stopping the first matching actor (the Stage 1 record stops the infantry generator), then removing itself.

Events 43, 47, 49 and 51 now translate `$01:D199-$D4CB`, including emitted actor types 46, 48 and 50. They cover bouncing fireballs with falling embers, timed outward bursts, repeated rising/landing enemies with trailing effects, and burning debris rain. Original periods, velocities/fractions, allocation order, HP, animation sequences and ground/defeat paths are retained. Unshootable emitter/ember flags are retained; the rising enemy and burning debris take weapon damage according to their native flags.

`check_late_enemies.cjs` matches **3,448 completed native updates and 22,182 actor/effect states** across ten controlled scenes: rooftop spawning and sniper defeat, three native emergence parameters and a defeat, fireball/burst/debris cycles and generator stop. It compares positions/fractions, velocities, flags, HP, poses/palettes, sequence timers, control counters, BG commands and original frame availability. Actors are injected at entry, other events skipped, the stationary player protected/repositioned and native RNG supplied. Defeat references inject negative HP at the documented update; no natural full-level or cycle/display timing parity is claimed.

The admitted late-survey actor graphics and native sequences expand the atlas from 214 to **306 original frames**, including the inherited burning-debris frame during its hit/effect conversion. The sprite builder can merge extra captured VRAM/CGRAM sources by explicit actor type. End-boss graphics remain outside this admitted set until their behavior/capture path is implemented. The two original 64×96 roof strips bring the machine/roof atlas to 51 definitions; atlas cells now accommodate their full height. Foreground writes crossing the 512px native ring are projected onto the forward loaded page. The browser fixture checks both parts at world X 1472 and 1536.

Browser tests kill the roof sniper with normal firing input to trigger all collapse states, defeat the rising enemy's full **64 HP** with the ordinary machine gun, damage burning debris, check the fire/burst/emission cycles and all emitted art entries, and verify ember contact damages an unprotected player. Fixture positions are arranged, and players are protected except in the contact test. No enemy HP edits are used in those browser tests. These actors are integrated into their stage records, but the untranslated quake transition still blocks normal progression into the later area; the tests do not establish an end-to-end level run.

Visual inspection also exposed parked tank graphics scrolling into view before the vehicle event. The native `$7E:3800` HDMA table has 127+28 lines of city scrolling followed by the independent lower vehicle offset. The regular background compositor now follows that split, with the original vehicle layer drawn only for its actual actor. The vehicle reference's previously unused `window` snapshot field now reads WRAM `$3807`, and all **760** compared updates additionally match the real HDMA offset. This does not establish every later HDMA/quake effect.

```powershell
node tools/capture_late_enemies_reference.cjs --rom <ROM> --snesjs <SnesJs-checkout> --checkpoint <entry-state.bin> --output reverse-engineering/stage1-late-enemies-reference.json
python tools/build_object_data.py --rom <ROM>
python tools/build_stage1_sprites.py --rom <ROM> --scout <early-survey> --extra-scout <late-survey> --extra-types 10,15,16,17,18,19,22,23,24,26,27,28,29,30,43,45,46,48,49,50 --object-data web/assets/stage1-object-data.json
python tools/build_midboss_assets.py --rom <ROM> --captures <machine-captures> --reference reverse-engineering/stage1-midboss-reference.json --extra-reference reverse-engineering/stage1-late-enemies-reference.json
node tools/check_late_enemies.cjs
node tools/check_late_enemies_browser.cjs --modules <npm-scratch-directory> --url <playtest-url> --output <report-directory>
```
