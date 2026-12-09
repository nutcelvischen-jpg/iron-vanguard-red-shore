---
name: retro-run-and-gun-game
description: >-
  End-to-end blueprint and scripts to build an original 16-bit side-scrolling
  run-and-gun arcade game (1P character select, 2P local co-op, 8-way aiming,
  exploding bridges, multi-part boss) using AI pixel-art sprite sheets (Google
  Flow Nano Banana 3 or local Stable Diffusion 3), Python Pillow chroma-key
  extraction, zero-dependency HTML5 Canvas, and multi-channel Web Audio FM
  soundtrack synthesis with WAV export. Use when the user asks to create a
  retro side-scrolling shooter, Contra-style game, 2P arcade co-op game, or
  replicate the IRON VANGUARD: RED SHORE architecture.
---

# Retro 16-Bit Run-and-Gun Game Builder

Builds a complete, zero-dependency, static-hostable (GitHub Pages ready) 16-bit
run-and-gun arcade game from AI-generated pixel art and programmatic FM audio.

## Workflow

### Phase 0: Original IP & Scope Alignment
1. Confirm the theme, two original player hero concepts (e.g., distinct colors,
   visors/bandanas, weapon silhouettes), and stage setting. Never copy
   copyrighted character names, logos, level names, or music.
2. Confirm the image generator:
   - **Google Flow (`Nano Banana 3`)** in Image mode (`16:9` / `4:3`, `1k`, `x1`), OR
   - **Local Stable Diffusion 3 / ComfyUI** outputting into `assets/raw/`.

### Phase 1: Generate 7 Core Pixel-Art Assets
Generate these 7 files into `assets/raw/` using the prompt templates in
[prompts.md](./references/prompts.md):
1. `title_art.png` (`16:9`) — Title key illustration, no text.
2. `bg_far_sky.png` (`16:9`) — Seamless horizontal far parallax horizon.
3. `bg_mid_jungle.png` (`16:9`) — Midground terrain on `#FF00FF` sky.
4. `p1_commando_sheet.png` (`16:9`) — 2×4 grid of 8 P1 poses on `#FF00FF`.
5. `p2_commando_sheet.png` (`16:9`) — 2×4 grid of 8 P2 poses on `#FF00FF`.
6. `enemies_props_sheet.png` (`16:9`) — 2×4 grid of enemies, capsule pod,
   explosive barrel, ground tile, and bridge deck on `#FF00FF`.
7. `boss_fortress.png` (`4:3`) — Multi-part fortress wall Boss on `#FF00FF`.

### Phase 2: Chroma-Key & Sprite Sheet Normalization
Run [process_sprites.py](./scripts/process_sprites.py) from the target project root:
```bash
python skills/retro-run-and-gun-game/scripts/process_sprites.py --root .
```
This script:
- Flood-fills `#FF00FF` borders (preserving interior red/warm armor pixels), clears
  enclosed magenta holes, and runs a 2-pass boundary fringe despill.
- Extracts 8 poses via connected-component BFS (with 2×4 alpha-valley fallback).
- Normalizes frames into `512×64` horizontal strips (`64×64` cells, bottom-center
  foot-aligned for ground poses; center-aligned for somersault jump).
- Outputs `assets/processed/debug_atlas.png` and `sprites_manifest.json`.

**Mandatory QA Gate:** Visually inspect `assets/processed/debug_atlas.png` before
coding gameplay. Confirm zero leftover magenta halos and clean frame ordering.

### Phase 3: Zero-Dependency HTML5 Canvas Engine
Implement the modular ES-module engine documented in
[architecture.md](./references/architecture.md):
- Virtual resolution `480×270` (`16:9`) rendered with `imageSmoothingEnabled = false`
  and CSS `image-rendering: pixelated`.
- Physics tuned so every elevated cliff (`38–42px` step) and bridge segment
  (`64px` wide) fits inside the jump apex (`~54.6px`) and jump span (`~88px`).
- **1P Mode**: Character selection (`VIPER` / `BLAZE`), both `WASD+J/K` and
  `Arrows+Z/X` bound seamlessly.
- **2P Co-op Mode**: Non-conflicting controls (`WASD+J/K` vs `Arrows+,/.` + Gamepad
  API), shared forward-push camera, and **Borrow Life** mechanic.
- Combat: 8-way normalized aim, prone crouch, `Down + Jump` one-way platform
  drop-through, `[M]` / `[S]` / `[R]` / `[L]` weapon capsules, 2 sequential
  exploding bridges, and a multi-weakpoint Boss wall.
- Keep all asset paths relative (`assets/processed/...`) so the app runs both on
  a local static server (`node server.mjs`) and on GitHub Pages subpaths.

### Phase 4: Programmatic 16-Bit FM Soundtrack & WAV Export
1. Define all track scores (`title`, `stage`, `boss`, `victory`, `gameover`) in
   `src/music_tracks.js` using MIDI note arrays (`0` = rest, `-1` = sustain) and
   16-step drum pattern strings.
2. Synthesize at runtime in `src/audio.js` using Web Audio API 2-Operator FM
   brass leads, panned harmony/arpeggios, filtered synth bass, noise drums,
   stereo delay, compressor, and a `25ms` lookahead scheduler.
3. Export standalone `44.1 kHz / 16-bit` stereo `.wav` OST tracks into
   `assets/music/` via [export_ost.py](./scripts/export_ost.py):
   ```bash
   python skills/retro-run-and-gun-game/scripts/export_ost.py --root .
   ```

### Phase 5: Verification Checklist
1. `node --check` passes on `server.mjs` and all `src/**/*.js` files.
2. `assets/processed/debug_atlas.png` visually verified clean.
3. Exported WAV tracks report non-zero RMS and peak `< 1.0` (no clipping).
4. Live browser playtest verifies `0` console errors, `0` HTTP 404s, 1P character
   select + movement/shooting/jumping, 2P simultaneous co-op controls, and BGM/OST
   track switching.
5. Before publishing to GitHub, run a secret/PII/PNG-metadata audit and exclude
   local caches or unrelated folders in `.gitignore`.
