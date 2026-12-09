import { assets } from '../assets.js';
import { audio } from '../audio.js';

export class Stage1Boss {
  constructor() {
    this.x = 2815;
    this.y = 40;
    this.w = 235;
    this.h = 210;
    this.active = false;
    this.defeated = false;
    this.deathTimer = 0;
    this.explodeTick = 0;
    this.victoryReady = false;
    this.age = 0;

    // Interactive weakpoints aligned precisely to boss_fortress.png
    this.parts = [
      {
        id: 'cannonL',
        label: 'LEFT CANNON',
        x: this.x + 68,
        y: this.y + 98,
        muzzleX: this.x + 12,
        muzzleY: this.y + 92,
        r: 18,
        hp: 16,
        maxHp: 16,
        fireTimer: 1.4,
        flash: 0,
        smokeTimer: 0,
      },
      {
        id: 'cannonR',
        label: 'UPPER CANNON',
        x: this.x + 88,
        y: this.y + 82,
        muzzleX: this.x + 36,
        muzzleY: this.y + 76,
        r: 18,
        hp: 16,
        maxHp: 16,
        fireTimer: 2.3,
        flash: 0,
        smokeTimer: 0,
      },
      {
        id: 'parapet',
        label: 'PARAPET SENTRY',
        x: this.x + 125,
        y: this.y + 26,
        muzzleX: this.x + 114,
        muzzleY: this.y + 24,
        r: 14,
        hp: 10,
        maxHp: 10,
        fireTimer: 1.9,
        flash: 0,
        smokeTimer: 0,
      },
      {
        id: 'core',
        label: 'REACTOR CORE',
        x: this.x + 74,
        y: this.y + 162,
        muzzleX: this.x + 64,
        muzzleY: this.y + 162,
        r: 22,
        hp: 45,
        maxHp: 45,
        fireTimer: 2.6,
        flash: 0,
        smokeTimer: 0,
      },
    ];
  }

  get totalHp() {
    return this.parts.reduce((acc, p) => acc + Math.max(0, p.hp), 0);
  }

  get totalMaxHp() {
    return this.parts.reduce((acc, p) => acc + p.maxHp, 0);
  }

  get coreHpRatio() {
    const core = this.parts[3];
    return Math.max(0, core.hp) / core.maxHp;
  }

  update(dt, players, projectiles, particles, shakeFn) {
    if (!this.active) return;
    this.age += dt;

    if (this.defeated) {
      this.deathTimer += dt;
      this.explodeTick -= dt;
      if (this.explodeTick <= 0) {
        this.explodeTick = 0.16;
        const ex = this.x + 25 + Math.random() * 170;
        const ey = this.y + 25 + Math.random() * 165;
        particles.emitExplosion(ex, ey, 22, 1.35);
        if (shakeFn) shakeFn(0.25, 7);
      }
      if (this.deathTimer >= 2.6) {
        this.victoryReady = true;
      }
      return;
    }

    const alivePlayers = players.filter((p) => !p.eliminated && p.respawnTimer <= 0);
    const target = alivePlayers[Math.floor(this.age) % Math.max(1, alivePlayers.length)] || null;

    for (const part of this.parts) {
      if (part.flash > 0) part.flash -= dt;
      if (part.hp <= 0) {
        // Damaged sub-parts emit continuous smoke
        part.smokeTimer -= dt;
        if (part.smokeTimer <= 0) {
          part.smokeTimer = 0.14;
          particles.emitSmoke(part.x, part.y - 6);
        }
        continue;
      }

      if (part.hp < part.maxHp * 0.5) {
        part.smokeTimer -= dt;
        if (part.smokeTimer <= 0) {
          part.smokeTimer = 0.24;
          particles.emitSmoke(part.x, part.y - 6);
        }
      }

      if (!target) continue;
      part.fireTimer -= dt;
      if (part.fireTimer <= 0) {
        if (part.id === 'cannonL' || part.id === 'cannonR') {
          part.fireTimer = 1.9 + Math.random() * 0.7;
          // Arcing artillery shell toward player
          const dx = target.x - part.muzzleX;
          const flightT = 1.05;
          const vx = Math.max(-240, Math.min(-75, dx / flightT));
          const vy = (target.y - 16 - part.muzzleY - 0.5 * 220 * flightT * flightT) / flightT;
          projectiles.spawnEnemyBullet({
            x: part.muzzleX,
            y: part.muzzleY,
            vx,
            vy,
            gravity: 220,
            radius: 4.5,
            color: '#facc15',
          });
          particles.emitSparks(part.muzzleX, part.muzzleY, '#fde047', 6);
        } else if (part.id === 'parapet') {
          part.fireTimer = 1.7;
          const dx = target.x - part.muzzleX;
          const dy = target.y - 20 - part.muzzleY;
          const len = Math.max(1, Math.hypot(dx, dy));
          projectiles.spawnEnemyBullet({
            x: part.muzzleX,
            y: part.muzzleY,
            vx: (dx / len) * 165,
            vy: (dy / len) * 165,
            radius: 3.4,
            color: '#fb923c',
          });
        } else if (part.id === 'core') {
          const enraged = this.parts[0].hp <= 0 && this.parts[1].hp <= 0;
          part.fireTimer = enraged ? 1.55 : 2.35;
          const baseAng = Math.atan2(target.y - 20 - part.muzzleY, target.x - part.muzzleX);
          const fan = enraged ? [-0.28, 0, 0.28] : [-0.15, 0.15];
          for (const off of fan) {
            const a = baseAng + off;
            projectiles.spawnEnemyBullet({
              x: part.muzzleX,
              y: part.muzzleY,
              vx: Math.cos(a) * 155,
              vy: Math.sin(a) * 155,
              radius: 4.2,
              color: '#f43f5e',
            });
          }
        }
      }
    }
  }

  checkBulletHits(bullets, playersById, particles, shakeFn) {
    if (!this.active || this.defeated) return;
    const cannonsAlive = this.parts[0].hp > 0 && this.parts[1].hp > 0;

    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      let hit = false;
      for (const part of this.parts) {
        if (part.hp <= 0) continue;
        const d = Math.hypot(b.x - part.x, b.y - part.y);
        if (d <= part.r + b.radius) {
          if (b.pierce && b.hitSet.has(part.id)) continue;
          if (b.pierce) b.hitSet.add(part.id);

          let dmg = b.damage;
          if (part.id === 'core' && cannonsAlive) {
            dmg *= 0.65; // Partial armor while both cannons intact
          }
          part.hp -= dmg;
          part.flash = 0.07;
          particles.emitSparks(b.x, b.y, '#fef08a', 4);
          audio.playSfx('hit');

          const owner = playersById[b.ownerId];
          if (part.hp <= 0) {
            part.hp = 0;
            if (part.id === 'core') {
              this.defeated = true;
              this.deathTimer = 0;
              audio.playSfx('bossExplode');
              if (owner) {
                owner.kills += 1;
                owner.addScore(5000, particles, part.x, part.y - 20);
              }
              particles.addPopup(part.x, part.y - 28, '+5000 FORT DESTROYED!', '#4ade80');
              if (shakeFn) shakeFn(0.8, 8);
            } else {
              audio.playSfx('explosion');
              particles.emitExplosion(part.x, part.y, 26, 1.3);
              if (owner) {
                owner.kills += 1;
                owner.addScore(1000, particles, part.x, part.y - 20);
              }
              particles.addPopup(part.x, part.y - 24, '+1000');
              if (shakeFn) shakeFn(0.28, 5);
            }
          }

          if (!b.pierce) {
            bullets.splice(i, 1);
          }
          hit = true;
          break;
        }
      }
      if (hit) continue;
    }
  }

  render(ctx, camX) {
    const sx = Math.round(this.x - camX);
    if (sx > 520) return;

    const img = assets.get('boss_fortress');
    ctx.save();
    if (this.defeated) {
      ctx.globalAlpha = Math.max(0.25, 1 - this.deathTimer * 0.28);
    }

    if (img) {
      ctx.drawImage(img, sx, this.y, this.w, this.h);
    } else {
      ctx.fillStyle = '#334155';
      ctx.fillRect(sx, this.y, this.w, this.h);
    }

    // Core pulse glow & damaged part overlays
    for (const part of this.parts) {
      const px = Math.round(part.x - camX);
      const py = Math.round(part.y);

      if (part.hp <= 0) {
        // Charred crater overlay over destroyed cannons/core
        ctx.fillStyle = 'rgba(15, 18, 24, 0.78)';
        ctx.beginPath();
        ctx.arc(px, py, part.r * 0.75, 0, Math.PI * 2);
        ctx.fill();
      } else if (part.flash > 0) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
        ctx.beginPath();
        ctx.arc(px, py, part.r * 0.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (part.id === 'core') {
        const pulse = 0.25 + 0.2 * Math.sin(this.age * 8);
        ctx.fillStyle = `rgba(251, 113, 133, ${pulse.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(px, py, 16 + Math.sin(this.age * 8) * 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }
}
