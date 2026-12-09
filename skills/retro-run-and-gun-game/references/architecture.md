# Game Engine & Audio Architecture Reference

## 1. Virtual Display & Pixel Crispness
- Canvas logical size: `480 × 270` (`16:9`), scaled responsively via CSS `aspect-ratio: 16/9` and `image-rendering: pixelated`.
- Disable bilinear smoothing on every 2D context: `ctx.imageSmoothingEnabled = false`.
- Optional CRT scanline overlay implemented as a `pointer-events: none` CSS gradient layer toggled via `C`.

## 2. Physics & Level Design Math
- `jumpVelocity = -292 px/s`, `gravity = 780 px/s²`, `runSpeed = 118 px/s`:
  - Time to apex: `292 / 780 ≈ 0.374 s`
  - Max jump height: `292² / (2 × 780) ≈ 54.6 px`
  - Flat horizontal jump distance: `~88 px`
- Rule of thumb for level platforms (`src/level1.js`):
  - Keep vertical platform step heights `<= 42 px` (`248 → 206 → 166`) so every tier is comfortably reachable.
  - Keep exploding bridge segments `64 px` wide so players can jump across an exploded gap.
- **One-way platforms**: Only collide when `prevY <= plat.y + 4 && y >= plat.y && vy >= 0`. Holding `Down + Jump` sets `dropTimer = 0.16s` to drop through.

## 3. Sprite Orientation & Alignment Contract
- `p1_sheet.png` and `p2_sheet.png` (`512×64`, 8 cells of `64×64`):
  - Frames `0..6` (`idle, run1, run2, run3, aim_up, aim_diag, prone`) face **RIGHT** and are bottom-center aligned to `y = 62`.
  - Frame `7` (`jump`) is centered at `(32, 32)` so airborne somersault rotation (`90°` increments) spins cleanly around the center.
- `enemies_sheet.png` (`512×64`, 8 cells of `64×64`):
  - Frames `0..2` (`runner1, runner2, sniper`) and `4` (`pod`) face **LEFT**, so `flipX = (dir > 0)`.
  - Frame `6` (`ground_tile`) fills `64×64`; frame `7` (`bridge_tile`) sits at `y = 0` for flush bridge deck placement.

## 4. 1P & 2P Co-op Mechanics
- **Input merging**: In 1P mode, `input.js` merges both P1 (`WASD + J/K`) and P2 (`Arrows + Z/X/,/.`) bindings onto `p1`, plus Gamepad API support.
- **Camera**: Monotonically advances to `max(alivePlayers.x) - VIRTUAL_WIDTH * 0.44` until `BOSS_LOCK_X`, keeping both co-op players clamped inside `[camX + 14, camX + 466]`.
- **Borrow Life**: When one player reaches 0 lives in 2P co-op, pressing Shoot transfers 1 spare life from the living teammate (if `lives > 1`) and air-drops the fallen player back in.

## 5. Programmatic 16-Bit FM Soundtrack & Lookahead Scheduler
- `src/music_tracks.js` stores multi-track scores (`lead`, `harmony`, `bass`, `arp`, `kick`, `snare`, `hat`, `tom`) as MIDI integer arrays (`0` = rest, `-1` = hold/sustain) and 16-char-per-bar drum strings.
- `src/audio.js` schedules notes `0.14s` ahead on a `25ms` interval onto `ctx.currentTime` for sample-accurate timing:
  - **Lead**: 2-Operator FM synthesis (`triangle` carrier + `2×` harmonic `sine` modulator with decaying mod-index ADSR).
  - **Harmony / Arp**: Filtered sawtooth (`pan -0.24`) and crisp square blip (`pan +0.26`) routed through a stereo lowpass `DelayNode`.
  - **Bass**: Sawtooth + triangle sub oscillator through a resonant lowpass filter envelope.
  - **Output Stage**: Independent `bgmGain` (ducks on Pause) and `sfxGain` summed into `DynamicsCompressorNode`.

## 6. Static Deployment (GitHub Pages)
- Keep all URLs relative (`assets/processed/...`, `src/...`, `style.css`).
- Serving the repository root from `main` branch (`/`) on GitHub Pages requires zero build step and zero server runtime.
