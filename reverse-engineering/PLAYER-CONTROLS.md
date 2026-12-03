# Original player controls, bombs, audio and title

This repair addresses the reported missing angled player sprites, nonfunctional bombs, silent default sound and custom startup screen. Stage 1 remains incomplete.

Player graphics use the six native strip offsets and **both** metasprite pointers in European `$05:B2AF` (right +12, left +14). `+1` is a recoil overlay, not a left-facing frame. The 228 draw IDs now have independent original left/right art. Standing aim uses 0/26/42, walking uses 14/30/46 plus the native 0..10 cycle, and jumping uses 104 then 58..61. Muzzle direction/offset comparisons cover 408 emitted samples across both facings and grounded/airborne directions; 600 native graphics calls validate available original IDs/families. Browser fixtures cover 12 grounded aim/facing combinations. Full animation delivery cadence and special traversal are not established by these checks.

Bomb activation translates `$01:F50E`: an edge on original A consumes `$1F8C` (initial stock **one**, independent of `$1F8A` lives), rejects empty/active use and queues sound `$5A`. Expansion/damage translates `$01:A91D-$A9D0`: radius starts at 1, acceleration starts at 1 and gains 1/32 per update, ending at radius >=255. Even player phases apply one damage to intersecting eligible targets. The original collision bounds and negative-HP defeat path are retained. `$02:DE4A` under DB=$05 uses the original `$05:E34F` lookup to build the visible circular window. Tests compare 112 expansion/damage updates and 14,038 original HDMA window scanlines. The controlled damage reference uses a native car, and the browser defeats/damages a car without editing its HP. General layer/color-math fidelity, every encounter's bomb response and end-boss behavior remain unverified.

C uses a bomb on keyboard; either standard controller trigger (buttons 6/7, threshold 0.5) uses the same edge action. Existing keyboard controls and controller mapping remain. Trigger coverage is simulated, not a new physical-controller test; the user's earlier physical confirmation applies to the previously deployed controls.

The ready title independently decodes the Mode 7 logo, BG3 menu tiles and OAM subtitle/menu objects. Four original selection states and the original options screen each match 57,344 native pixels with zero differences (`title-reference.json`). The browser replaces the custom Canvas title text with that original art. Options use original 2bpp font glyphs/palettes and support PLAYER 03/05/07 lives, EASY/NORMAL/HARD, STEREO/MONAURAL and EXIT. Two-player selections explain that those modes are unfinished. The animated startup/intro and title-scaling sequence are not implemented by this static ready-screen repair.

Fourteen original sound-effect sequences are rendered offline from the original SPC program/BRR data; the browser only loads PCM WAV files. Native command IDs include menu $01, weapon $04/$09/$07/$08/$0A/$05, enemy death $0B, pickup $12, turret $30, player death $3F/$43, car explosion $42 and bomb $5A. Effects default on and a visible toggle controls them. An AudioContext resumes after a browser gesture; controller-only starts attempt resume and show a click-to-enable message when browser policy blocks it. Original DSP voice masks prevent repeated weapon clips stacking without limit. Full native sound-priority arbitration and hardware echo remain outstanding (the offline SnesJs renderer does not implement echo); original music is not yet integrated. Browser checks confirm decoded PCM and nonzero output, not a physical speaker/listening test.

## Reproduction

Use the verified headerless European ROM (SHA256 in the JSON references) and the local SnesJs research checkout. No ROM/emulator is loaded by the web build.

```
node tools/capture_player_aim_reference.cjs --rom ROM --snesjs SNESJS --checkpoint ENTRY_STATE --output reverse-engineering/stage1-player-aim-reference.json
python tools/build_player_assets.py --rom ROM --capture ORIGINAL_LEVEL_LOADED_CAPTURE
node tools/capture_bomb_reference.cjs --rom ROM --snesjs SNESJS --checkpoint ENTRY_STATE --output reverse-engineering/stage1-bomb-reference.json
node tools/capture_title_reference.cjs --rom ROM --snesjs SNESJS --output TITLE_CAPTURES
python tools/build_title_assets.py --capture TITLE_CAPTURES/choice0 --output web/assets/title.png
python tools/build_title_assets.py --capture TITLE_CAPTURES/choice1 --output web/assets/title-choice1.png
python tools/build_title_assets.py --capture TITLE_CAPTURES/choice2 --output web/assets/title-choice2.png
python tools/build_title_assets.py --capture TITLE_CAPTURES/choice3 --output web/assets/title-choice3.png
python tools/build_title_assets.py --capture TITLE_CAPTURES/options --output web/assets/title-options.png
node tools/build_native_sfx.cjs --rom ROM --snesjs SNESJS --checkpoint ENTRY_STATE --output web/assets/audio/sfx
node tools/check_player_aim.cjs
node tools/check_bomb.cjs
node tools/check_gamepad.cjs
node tools/check_player_controls_browser.cjs --modules PLAYWRIGHT_MODULES --url GAME_URL --output CHECK_OUTPUT
```

The base asset builder calls the corrected player/title decoders so it preserves this repair. The six-view Stage 3 pixel comparison, Stage 1/2 smoke checks, 480-frame opening contact replay, and existing movement/enemy/life/vehicle/fire/machine/background/late-enemy comparisons passed after integration. These are focused references and fixtures, not proof of a complete natural Stage 1 run or stage clear.
