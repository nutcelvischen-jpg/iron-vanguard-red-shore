const ASSET_FILES = {
  title_art: 'assets/processed/title_art.png',
  bg_far_sky: 'assets/processed/bg_far_sky.png',
  bg_mid_jungle: 'assets/processed/bg_mid_jungle.png',
  p1_sheet: 'assets/processed/p1_sheet.png',
  p2_sheet: 'assets/processed/p2_sheet.png',
  enemies_sheet: 'assets/processed/enemies_sheet.png',
  boss_fortress: 'assets/processed/boss_fortress.png',
};

class AssetManager {
  constructor() {
    this.images = {};
    this.manifest = null;
    this.loaded = false;
    this.progress = 0;
    this.tintCanvas = document.createElement('canvas');
    this.tintCanvas.width = 64;
    this.tintCanvas.height = 64;
    this.tintCtx = this.tintCanvas.getContext('2d');
    this.tintCtx.imageSmoothingEnabled = false;
  }

  async loadAll(onProgress) {
    const entries = Object.entries(ASSET_FILES);
    const total = entries.length + 1;
    let done = 0;

    const bump = () => {
      done += 1;
      this.progress = done / total;
      if (onProgress) onProgress(this.progress);
    };

    try {
      const resp = await fetch('assets/processed/sprites_manifest.json');
      if (resp.ok) {
        this.manifest = await resp.json();
      }
    } catch {
      this.manifest = null;
    }
    bump();

    await Promise.all(
      entries.map(
        ([key, src]) =>
          new Promise((resolve) => {
            const img = new Image();
            img.onload = () => {
              this.images[key] = img;
              bump();
              resolve();
            };
            img.onerror = () => {
              this.images[key] = null;
              bump();
              resolve();
            };
            img.src = src;
          })
      )
    );

    this.loaded = true;
  }

  get(name) {
    return this.images[name] || null;
  }

  /**
   * Draw a 64x64 frame from a horizontal strip centered at (dx, dy) horizontally
   * and aligned to bottom or center depending on anchorMode.
   */
  drawFrame(ctx, sheetName, frameIndex, dx, dy, opts = {}) {
    const img = this.images[sheetName];
    const cell = 64;
    const {
      flipX = false,
      anchor = 'bottom',
      rotation = 0,
      scale = 1,
      flashWhite = false,
      alpha = 1,
      clipBottom = 0,
    } = opts;

    if (!img) {
      ctx.save();
      ctx.fillStyle = flashWhite ? '#ffffff' : '#38bdf8';
      ctx.fillRect(Math.round(dx - 12), Math.round(dy - 36), 24, 36);
      ctx.restore();
      return;
    }

    const sx = frameIndex * cell;
    const sh = Math.max(1, cell - clipBottom);

    let sourceImg = img;
    let sourceX = sx;
    let sourceY = 0;

    if (flashWhite) {
      const tctx = this.tintCtx;
      tctx.clearRect(0, 0, cell, cell);
      tctx.globalCompositeOperation = 'source-over';
      tctx.drawImage(img, sx, 0, cell, sh, 0, 0, cell, sh);
      tctx.globalCompositeOperation = 'source-in';
      tctx.fillStyle = '#ffffff';
      tctx.fillRect(0, 0, cell, sh);
      tctx.globalCompositeOperation = 'source-over';
      sourceImg = this.tintCanvas;
      sourceX = 0;
    }

    ctx.save();
    if (alpha < 1) ctx.globalAlpha = alpha;
    ctx.translate(Math.round(dx), Math.round(dy));
    if (rotation !== 0) ctx.rotate(rotation);
    if (flipX) ctx.scale(-1, 1);
    if (scale !== 1) ctx.scale(scale, scale);

    const drawX = -cell / 2;
    const drawY = anchor === 'center' ? -cell / 2 : -(cell - 2);
    ctx.drawImage(sourceImg, sourceX, sourceY, cell, sh, drawX, drawY, cell, sh);
    ctx.restore();
  }
}

export const assets = new AssetManager();
