import { VIRTUAL_HEIGHT, VIRTUAL_WIDTH } from '../config.js';

export class ProjectileManager {
  constructor() {
    this.playerBullets = [];
    this.enemyBullets = [];
  }

  spawnPlayerBullet(opts) {
    this.playerBullets.push({
      ownerId: opts.ownerId,
      x: opts.x,
      y: opts.y,
      vx: opts.vx,
      vy: opts.vy,
      damage: opts.damage || 1,
      radius: opts.radius || 3,
      color: opts.color || '#fde047',
      coreColor: opts.coreColor || '#ffffff',
      pierce: Boolean(opts.pierce),
      isLaser: Boolean(opts.isLaser),
      hitSet: new Set(),
      life: 2.0,
    });
  }

  spawnEnemyBullet(opts) {
    this.enemyBullets.push({
      x: opts.x,
      y: opts.y,
      vx: opts.vx,
      vy: opts.vy,
      radius: opts.radius || 3.2,
      color: opts.color || '#fb923c',
      gravity: opts.gravity || 0,
      life: 4.0,
    });
  }

  update(dt, camX) {
    const prune = (list) => {
      for (let i = list.length - 1; i >= 0; i--) {
        const b = list[i];
        b.life -= dt;
        if (b.gravity) b.vy += b.gravity * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        if (
          b.life <= 0 ||
          b.x < camX - 40 ||
          b.x > camX + VIRTUAL_WIDTH + 40 ||
          b.y < -40 ||
          b.y > VIRTUAL_HEIGHT + 40
        ) {
          list.splice(i, 1);
        }
      }
    };
    prune(this.playerBullets);
    prune(this.enemyBullets);
  }

  render(ctx, camX) {
    for (const b of this.playerBullets) {
      const sx = Math.round(b.x - camX);
      const sy = Math.round(b.y);
      ctx.save();
      if (b.isLaser) {
        const ang = Math.atan2(b.vy, b.vx);
        ctx.translate(sx, sy);
        ctx.rotate(ang);
        ctx.fillStyle = b.color;
        ctx.fillRect(-10, -2.5, 20, 5);
        ctx.fillStyle = b.coreColor;
        ctx.fillRect(-8, -1, 16, 2);
      } else {
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.arc(sx, sy, b.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = b.coreColor;
        ctx.beginPath();
        ctx.arc(sx, sy, Math.max(1.2, b.radius * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    for (const b of this.enemyBullets) {
      const sx = Math.round(b.x - camX);
      const sy = Math.round(b.y);
      ctx.save();
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(sx, sy, b.radius + 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(sx, sy, b.radius - 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sx - 1, sy - 1, 2, 2);
      ctx.restore();
    }
  }
}
