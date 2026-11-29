# Stage 3 rendering checkpoint

2026-11-29, local continuation from repository commit `2c3c39fcc82eb6963e7f30a3c01d072625a195c9`. No push or deployment was performed.

## Result and scope

The foreground map source is `$0E:F59E`: 1,531 compressed bytes produce 4,096 bytes, matching WRAM `$9000-$9FFF`. The setup trace observes the copy at `$00:9306` with direct page `$1340`. The initial `$00:8954` write is memory clearing, not map loading. The map has 32 stored pages; this checkpoint verifies the visible opening segment only.

The new native Canvas research route `?preview=stage3-scroll` has six selectable captures. It composes priority-separated foreground and background strips decoded from metatiles. The foreground view crosses the first page boundary and exposes the beginning of the third stored page. BG2 wraps into its single 256-pixel tilemap. Background scroll is one eighth of foreground scroll, rounded down, in all 301 captured frames.

Six sampled viewports each match 51,200 RGBA pixels below y=24 against a separate decoder of the live PPU tilemaps. Chromium Canvas output matches those same references. Animation graphics vary between samples; the preview deliberately selects recorded phases. No temporal animation sequence is established. No sprites, BG3 HUD, hardware raster effects or gameplay parity are claimed.

The normal Stage 1 prototype and partial Stage 2 view remain available. Stage 3 collision, player animation, enemies, scrolling triggers, later traversal and completion are unfinished.

## Reproduce

The browser has no runtime packages or build step. Run from the repository root:

```powershell
python -m http.server 8765 --bind 127.0.0.1 --directory web
```

Then open `http://127.0.0.1:8765/?preview=stage3-scroll`. Use Left/Right, Home/End or the capture buttons. The static entry preview remains at `?preview=stage3-entry`.

Fresh captures require the user's European ROM with payload SHA-256 `2b1ca521975c3010650fd2055be8c6b964ea4eff765ad03198ac71995285fee7`. A 512-byte copier header is accepted. The reference harness uses a separate [SnesJs](https://github.com/angelo-wf/SnesJs) checkout, tested at commit `b904fdb63be15dc0470b69091622ba5b1bde7275`. That emulator is an offline research dependency and is never imported by the native browser build. It is not a hardware reference.

```powershell
node tools/capture_stage3.cjs --rom <ROM> --snesjs <SnesJs-checkout> --output <capture-directory>
$env:PYTHONDONTWRITEBYTECODE='1'
python tools/build_stage3.py --rom <ROM> --captures <capture-directory>
```

The harness sets only the stage ID during the entry transition. After setup it holds Right+Y for 300 frames and takes a snapshot every 60 frames. It changes no player, camera or invulnerability fields. The last sample is already entering a fall; the run does not establish a successful traversal of the opening gap.

The Python builder requires Pillow (tested with 13.0.0). It checks eight ROM streams against captured destinations, validates metatile reads, composes six viewports and compares independent live tilemap decoding. Any pixel or parallax mismatch stops asset replacement and leaves diagnostic images in the local capture directory. Successful output contains four strip atlases, metadata, and [the numeric report](stage3-scroll-checks.json). The atlas row for each capture is stored explicitly in `stripY`.

Optional browser validation requires separately installed Playwright and pngjs (tested with 1.65.1 and 7.0.0):

```powershell
npm install --prefix <scratch-directory> playwright@1.65.1 pngjs@7.0.0
node tools/check_stage3.cjs --modules <scratch-directory> --captures <capture-directory> --output <report-directory>
```

Install Playwright's Chromium if it is not already available. The checker serves the native web folder on an ephemeral loopback port, compares all six Canvas outputs against the local references, checks buttons and keyboard input, verifies the unchanged static entry preview, and runs Stage 1 and Stage 2 smoke checks. It closes its browser and server on completion. Reference ROMs, full raw capture dumps, emulator code, and npm packages are not included in the repository.

## Next investigation

Trace the Stage 3 player-ground collision operands at slopes and the first gap. The decoded stream at WRAM `$7000` remains a candidate data source whose collision role has not been established. Identify its actual consumers and compare standing, slope and falling states before translating collision behavior. Then extend successful traversal captures beyond foreground scroll 331 to establish later page ordering. Do not enable playable Stage 3 using flat-floor collision or guessed page transitions.
