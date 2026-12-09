import { ENEMY_FRAMES, STAGE_WIDTH, VIRTUAL_HEIGHT, VIRTUAL_WIDTH } from '../config.js';
import { assets } from '../assets.js';
import { audio } from '../audio.js';

let NEXT_ENEMY_ID = 1;

export class PowerUpCapsule {
  constructor(x, y, weaponKey) {
    this.x = x;
    this.y = y;
    this.vx = 28;
    this.vy = -125;
    this.weaponKey = weaponKey;
    this.collected = false;
    this.life = 14;
    this.w = 18;
    this.h = 14;
  }

  update(dt, level) {
    this.life -= dt;
    this.vy = Math.min(260, this.vy + 420 * dt);
    const prevY = this.y;
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    if (this.vy > 0) {
      for (const plat of level.platforms) {
        if (this.x > plat.x && this.x < plat.x + plat.w) {
          if (prevY <= plat.y + 4 && this.y >= plat.y) {
            this.y = plat.y;
            this.vy = -110;
            this.vx *= 0.65;
            break;
          }
        }
      }
      for (const br of level.bridges) {
        if (br.state === 'destroyed') continue;
        if (this.x > br.x && this.x < br.x + br.w) {
          if (prevY <= br.y + 4 && this.y >= br.y) {
            this.y = br.y;
            this.vy = -110;
            this.vx *= 0.65;
            break;
          }
        }
      }
    }

    if (this.y > VIRTUAL_HEIGHT + 30 || this.life <= 0) {
      this.collected = true;
    }
  }

  getHitbox() {
    return { x: this.x - 9, y: this.y - 14, w: 18, h: 14 };
  }

  render(ctx, camX) {
    const sx = Math.round(this.x - camX);
    const sy = Math.round(this.y - 7);
    const colors = {
      M: '#f97316',
      R: '#3b82f6',
      S: '#ef4444',
      L: '#06b6d4',
    };
    const fill = colors[this.weaponKey] || '#f59e0b';

    ctx.save();
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.roundRect(sx - 10, sy - 7, 20, 14, 5);
    ctx.fill();
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(sx - 8, sy - 5, 16, 10, 4);
    ctx.fill();

    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(this.weaponKey, sx, sy + 0.5);
    ctx.restore();
  }
}

export class Enemy {
  constructor(spec) {
    this.id = NEXT_ENEMY_ID++;
    this.kind = spec.kind; // 'runner' | 'sniper' | 'turret' | 'pod' | 'barrel'
    this.x = spec.x;
    this.y = spec.y;
    this.dir = spec.dir ?? -1;
    this.hp = spec.hp ?? 1;
    this.maxHp = this.hp;
    this.drop = spec.drop || null;
    this.vy = 0;
    this.vx = this.kind === 'runner' ? this.dir * 66 : this.kind === 'pod' ? this.dir * 92 : 0;
    this.baseY = this.y;
    this.age = Math.random() * 2;
    this.fireTimer = 0.8 + Math.random() * 0.9;
    this.flashTimer = 0;
    this.dead = false;
    this.onGround = false;
  }

  getScoreValue() {
    switch (this.kind) {
      case 'turret':
        return 500;
      case 'sniper':
        return 300;
      case 'pod':
        return 400;
      case 'barrel':
        return 250;
      default:
        return 100;
    }
  }

  getHitbox() {
    switch (this.kind) {
      case 'turret':
        return { x: this.x - 18, y: this.y - 18, w: 36, h: 36 };
      case 'pod':
        return { x: this.x - 20, y: this.y - 14, w: 40, h: 28 };
      case 'barrel':
        return { x: this.x - 12, y: this.y - 34, w: 24, h: 34 };
      case 'sniper':
        return { x: this.x - 12, y: this.y - 34, w: 24, h: 34 };
      default:
        return { x: this.x - 10, y: this.y - 40, w: 20, h: 40 };
    }
  }

  takeDamage(dmg, ownerPlayer, particles, pickups, allEnemies, shakeFn) {
    this.hp -= dmg;
    this.flashTimer = 0.08;
    audio.playSfx('hit');

    if (this.hp <= 0 && !this.dead) {
      this.dead = true;
      const pts = this.getScoreValue();
      if (ownerPlayer) {
        ownerPlayer.kills += 1;
        ownerPlayer.addScore(pts, particles, this.x, this.y - 24);
      }
      particles.addPopup(this.x, this.y - 36, `+${pts}`);

      if (this.kind === 'barrel') {
        audio.playSfx('explosion');
        particles.emitExplosion(this.x, this.y - 18, 32, 1.5);
        if (shakeFn) shakeFn(0.28, 6);
        // AoE blast damages nearby enemies!
        for (const other of allEnemies) {
          if (other !== this && !other.dead && other.kind !== 'pod') {
            const d = Math.hypot(other.x - this.x, other.y - this.y);
            if (d < 85) {
              other.takeDamage(6, ownerPlayer, particles, pickups, allEnemies, shakeFn);
            }
          }
        }
      } else if (this.kind === 'turret') {
        audio.playSfx('explosion');
        particles.emitExplosion(this.x, this.y, 26, 1.25);
        if (shakeFn) shakeFn(0.2, 4);
      } else if (this.kind === 'pod') {
        audio.playSfx('explosion');
        particles.emitExplosion(this.x, this.y, 20, 1.0);
        pickups.push(new PowerUpCapsule(this.x, this.y, this.drop || 'S'));
      } else {
        audio.playSfx('explosion');
        particles.emitExplosion(this.x, this.y - 20, 14, 0.8);
      }
      return true;
    }
    return false;
  }

  update(dt, level, players, projectiles, camX) {
    this.age += dt;
    if (this.flashTimer > 0) this.flashTimer -= dt;

    // Only activate when close to camera viewport
    if (this.x < camX - 80 || this.x > camX + VIRTUAL_WIDTH + 90) {
      if (this.kind === 'runner' || this.kind === 'pod') {
        if (this.x < camX - 90 || this.x > camX + VIRTUAL_WIDTH + 120) {
          this.dead = true;
        }
      }
      return;
    }

    const nearestPlayer = this._nearestAlivePlayer(players);

    if (this.kind === 'runner') {
      this.vy = Math.min(360, this.vy + 760 * dt);
      const prevY = this.y;
      this.x += this.vx * dt;
      this.y += this.vy * dt;

      this.onGround = false;
      for (const plat of level.platforms) {
        if (this.x > plat.x && this.x < plat.x + plat.w) {
          if (prevY <= plat.y + 4 && this.y >= plat.y) {
            this.y = plat.y;
            this.vy = 0;
            this.onGround = true;
            break;
          }
        }
      }
      if (!this.onGround) {
        for (const br of level.bridges) {
          if (br.state === 'destroyed') continue;
          if (this.x > br.x && this.x < br.x + br.w) {
            if (prevY <= br.y + 4 && this.y >= br.y) {
              this.y = br.y;
              this.vy = 0;
              this.onGround = true;
              break;
            }
          }
        }
      }

      // Auto-jump over bridge edges if approaching an exploded gap or cliff
      if (this.onGround && Math.random() < 0.01 && nearestPlayer && this.y > nearestPlayer.y + 30) {
        this.vy = -240;
      }

      this.fireTimer -= dt;
      if (this.fireTimer <= 0 && nearestPlayer) {
        this.fireTimer = 1.9 + Math.random() * 1.1;
        projectiles.spawnEnemyBullet({
          x: this.x + this.dir * 12,
          y: this.y - 26,
          vx: this.dir * 140,
          vy: 0,
          color: '#fbbf24',
        });
      }

      if (this.y > VIRTUAL_HEIGHT + 30 || this.x < -40 || this.x > STAGE_WIDTH + 40) {
        this.dead = true;
      }
    } else if (this.kind === 'sniper') {
      if (nearestPlayer) {
        this.dir = nearestPlayer.x < this.x ? -1 : 1;
        this.fireTimer -= dt;
        if (this.fireTimer <= 0) {
          this.fireTimer = 1.75 + Math.random() * 0.6;
          const dx = nearestPlayer.x - this.x;
          const dy = nearestPlayer.y - 20 - (this.y - 24);
          const len = Math.max(1, Math.hypot(dx, dy));
          projectiles.spawnEnemyBullet({
            x: this.x + this.dir * 14,
            y: this.y - 24,
            vx: (dx / len) * 155,
            vy: (dy / len) * 155,
            color: '#f97316',
          });
        }
      }
    } else if (this.kind === 'turret') {
      if (nearestPlayer) {
        this.fireTimer -= dt;
        if (this.fireTimer <= 0) {
          this.fireTimer = 1.45;
          const dx = nearestPlayer.x - this.x;
          const dy = nearestPlayer.y - 20 - this.y;
          // Snap aim to 8 directions like classic Contra pillboxes
          const ang = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
          projectiles.spawnEnemyBullet({
            x: this.x + Math.cos(ang) * 14,
            y: this.y + Math.sin(ang) * 14,
            vx: Math.cos(ang) * 150,
            vy: Math.sin(ang) * 150,
            color: '#ef4444',
            radius: 3.8,
          });
        }
      }
    } else if (this.kind === 'pod') {
      this.x += this.vx * dt;
      this.y = this.baseY + Math.sin(this.age * 4.2) * 18;
    }
  }

  _nearestAlivePlayer(players) {
    let best = null;
    let bestD = Infinity;
    for (const p of players) {
      if (p.eliminated || p.respawnTimer > 0) continue;
      const d = Math.hypot(p.x - this.x, p.y - this.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  render(ctx, camX) {
    if (this.x < camX - 70 || this.x > camX + VIRTUAL_WIDTH + 70) return;
    const sx = this.x - camX;
    const flash = this.flashTimer > 0;
    // Note: enemy art in enemies_sheet faces LEFT, so flipX = (dir > 0)
    const flipX = this.dir > 0;

    if (this.kind === 'runner') {
      const frame = Math.floor(this.age * 8) % 2 === 0 ? ENEMY_FRAMES.RUNNER_1 : ENEMY_FRAMES.RUNNER_2;
      assets.drawFrame(ctx, 'enemies_sheet', frame, sx, this.y, { flipX, flashWhite: flash });
    } else if (this.kind === 'sniper') {
      assets.drawFrame(ctx, 'enemies_sheet', ENEMY_FRAMES.SNIPER, sx, this.y, { flipX, flashWhite: flash });
    } else if (this.kind === 'turret') {
      assets.drawFrame(ctx, 'enemies_sheet', ENEMY_FRAMES.TURRET, sx, this.y, {
        anchor: 'center',
        flashWhite: flash,
      });
    } else if (this.kind === 'pod') {
      assets.drawFrame(ctx, 'enemies_sheet', ENEMY_FRAMES.POD, sx, this.y, {
        anchor: 'center',
        flipX,
        flashWhite: flash,
      });
    } else if (this.kind === 'barrel') {
      assets.drawFrame(ctx, 'enemies_sheet', ENEMY_FRAMES.BARREL, sx, this.y, {
        flashWhite: flash,
      });
    }
  }
}
