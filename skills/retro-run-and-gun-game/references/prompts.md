# AI Pixel-Art Prompt Templates (`16-Bit Arcade Run-and-Gun`)

Designed for **Google Flow (`Nano Banana 3`, Image mode, `1k`, `x1`)** or **Stable Diffusion 3 / ComfyUI**.
Always keep character/enemy/boss sheets on pure `#FF00FF` magenta backgrounds with zero ground shadows or grid lines so `process_sprites.py` can extract clean alpha masks.

---

## 1. `title_art.png` (`16:9`)
> 16-bit SNES Genesis retro arcade pixel art key illustration, crisp pixel clusters, limited classic arcade palette. Two original futuristic-retro commando soldiers standing heroically on a rocky tropical jungle cliff overlooking a burning coastal steel military fortress at twilight: left soldier in cobalt blue tactical vest and cyan visor holding an assault rifle, right soldier in crimson red tactical armor and white bandana holding a heavy pulse rifle. Dramatic orange-purple sunset sky, searchlights, explosions in the distance. Strictly NO text, NO letters, NO logo, NO UI borders.

## 2. `bg_far_sky.png` (`16:9`)
> 16-bit retro arcade pixel art parallax far background, horizontally seamless wide landscape view, crisp pixel art. Dramatic twilight coastal sky with warm amber clouds near horizon fading to deep indigo above, calm dark ocean, distant volcanic island silhouettes, tiny distant military searchlight beams and helicopter silhouettes. Muted lower-contrast atmospheric background palette so foreground sprites stand out clearly. Strictly NO foreground objects, NO characters, NO text.

## 3. `bg_mid_jungle.png` (`16:9`)
> 16-bit retro arcade pixel art midground environment layer for a side-scrolling military action game, strict 2D side view. Dense dark emerald tropical jungle treetops, rocky coastal cliffside, steel radar dish tower, and ruined concrete military outpost bunker along the bottom two-thirds of the frame. The entire upper sky area behind the treeline and towers MUST be pure flat solid bright magenta (#FF00FF) with crisp un-antialiased edges for chroma-key compositing. Strictly NO characters, NO text.

## 4. `p1_commando_sheet.png` (`16:9`, 2×4 = 8 poses)
> 16-bit SNES Genesis retro arcade pixel art 2D character sprite sheet on a pure flat solid bright magenta (#FF00FF) background, NO shadows, NO ground lines, NO grid lines, NO text, wide empty magenta spacing separating every sprite. Original military commando soldier 'Viper' in cobalt blue tactical vest, dark charcoal combat pants, boots, and cyan tactical visor holding a dark grey assault rifle, strict 2D side-view profile facing RIGHT. Arranged neatly in 2 horizontal rows of 4 well-separated sprites (8 sprites total, consistent height and proportions): Row 1: (1) standing idle aiming rifle straight right, (2) running stride pose A aiming right, (3) running stride pose B mid-stride aiming right, (4) running stride pose C aiming right. Row 2: (5) standing aiming rifle straight UP, (6) standing aiming rifle diagonally UP-RIGHT at 45 degrees, (7) lying flat prone on stomach aiming rifle straight right, (8) mid-air compact tucked somersault jump spin.

## 5. `p2_commando_sheet.png` (`16:9`, 2×4 = 8 poses)
> Same 2×4 layout as P1, replacing the hero identity with Soldier 2 (e.g., `'Blaze'` in crimson red tactical armor vest, desert tan combat pants, combat boots, and white-and-red tactical bandana holding a heavy pulse rifle).

## 6. `enemies_props_sheet.png` (`16:9`, 2×4 = 8 items)
> 16-bit retro arcade pixel art 2D game sprite sheet on a pure flat solid bright magenta (#FF00FF) background, NO shadows, NO grid lines, NO text, wide empty magenta spacing separating every item. Strict 2D side-view sprites arranged neatly in 2 horizontal rows of 4 items (8 items total): Row 1: (1) olive-green enemy infantry soldier running LEFT with rifle stride A, (2) olive-green enemy infantry soldier running LEFT stride B, (3) olive-green enemy sniper soldier kneeling aiming rifle LEFT, (4) circular armored grey steel rotary bunker turret pillbox with glowing red sensor eye. Row 2: (5) oval red-and-silver flying winged weapon capsule pod, (6) red hazard explosive steel barrel drum, (7) square jungle grass-topped mossy concrete cliff ground tile block, (8) horizontal riveted steel suspension bridge deck segment with yellow-black hazard stripes.

## 7. `boss_fortress.png` (`4:3`)
> 16-bit retro arcade pixel art 2D side-scrolling game Stage 1 Boss structure on a pure flat solid bright magenta (#FF00FF) background, NO ground shadows, NO text. A massive armored concrete and riveted dark steel military bunker defense wall viewed from a strict 2D side-front cross-section facing LEFT, featuring: two heavy protruding steel artillery cannon turrets on the upper face, a glowing crimson-orange circular energy reactor core embedded in the lower-middle steel plating, yellow-black industrial caution stripes, barbed steel parapet balcony on top. Crisp 16-bit pixel clusters, clean silhouette.

---

## Using Local Stable Diffusion 3 / ComfyUI Instead
1. Save all 7 generated outputs into `assets/raw/` with the exact filenames above.
2. For 2×4 sprite sheets, ControlNet OpenPose or regional prompting helps keep the 8 cells well-separated on `#FF00FF`.
3. Re-run `python skills/retro-run-and-gun-game/scripts/process_sprites.py --root .` and verify `assets/processed/debug_atlas.png` without modifying game code.
