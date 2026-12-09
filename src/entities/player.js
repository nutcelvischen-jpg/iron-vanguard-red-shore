import {
  CHARACTERS,
  PHYSICS,
  PLAYER_FRAMES,
  STAGE_WIDTH,
  VIRTUAL_HEIGHT,
  VIRTUAL_WIDTH,
  WEAPONS,
} from '../config.js';
import { assets } from '../assets.js';
import { audio } from '../audio.js';

export class Player {
  constructor(pid, charId, startX, startY) {
    this.pid = pid; // 'p1' | 'p2'
    this.char = CHARACTERS[charId] || CHARACTERS.VIPER;
    this.x = startX;
    this.y = startY;
    this.vx = 0;
    this.vy = 0;
    this.w = 20;
    this.h = 42;
    this.facing = 1;
    this.onGround = false;
    this.inWater = false;
    this.prone = false;
    this.dropTimer = 0;
    this.aimX = 1;
    this.aimY = 0;

    this.weaponKey = 'DEFAULT';
    this.fireCooldown = 0;
    this.muzzleFlash = 0;

    this.lives = 3;
    this.score = 0;
    this.nextExtraLife = PHYSICS.extraLifeScore;
    this.kills = 0;

    this.invincibleTimer = 2.0;
    this.respawnTimer = 0;
    this.eliminated = false;

    this.animTimer = 0;
    this.jumpSpinTimer = 0;
    this.waterRippleTimer = 0;
  }

  addScore(pts, particles, px, py) {
    this.score += pts;
    if (this.score >= this.nextExtraLife) {
      this.lives += 1;
      this.nextExtraLife += PHYSICS.extraLifeScore;
      audio.playSfx('powerUp');
      if (particles) {
        particles.addPopup(px ?? this.x, (py ?? this.y) - 48, '1UP!', '#4ade80');
      }
    }
  }

  setWeapon(key) {
    if (WEAPONS[key]) {
      this.weaponKey = key;
    }
  }

  getHitbox() {
    const h = this.prone ? 16 : this.inWater ? 32 : 42;
    const w = this.prone ? 26 : 18;
    return {
      x: this.x - w / 2,
      y: this.y - h,
      w,
      h,
    };
  }

  update(dt, input, level, projectiles, particles, camX, maxXBound, partner) {
    if (this.eliminated) {
      // 2P Co-op Borrow Life: press shoot to borrow 1 spare life from partner
      if (partner && !partner.eliminated && partner.lives > 1 && input.wasPressed(this.pid, 'shoot')) {
        partner.lives -= 1;
        this.lives = 1;
        this.eliminated = false;
        this.weaponKey = 'DEFAULT';
        this.x = Math.max(camX + 36, partner.x - 16);
        this.y = 40;
        this.vx = 0;
        this.vy = 0;
        this.invincibleTimer = PHYSICS.invincibleSec;
        audio.playSfx('powerUp');
        particles.addPopup(this.x, 70, 'REINFORCE!', this.char.color);
      }
      return;
    }

    if (this.respawnTimer > 0) {
      this.respawnTimer -= dt;
      if (this.respawnTimer <= 0) {
        this.x = Math.max(camX + 42, Math.min(maxXBound - 40, this.x));
        this.y = 24;
        this.vx = 0;
        this.vy = 0;
        this.invincibleTimer = PHYSICS.invincibleSec;
      }
      return;
    }

    if (this.invincibleTimer > 0) this.invincibleTimer -= dt;
    if (this.dropTimer > 0) this.dropTimer -= dt;
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.muzzleFlash > 0) this.muzzleFlash -= dt;

    const left = input.isDown(this.pid, 'left');
    const right = input.isDown(this.pid, 'right');
    const up = input.isDown(this.pid, 'up');
    const down = input.isDown(this.pid, 'down');
    const shootDown = input.isDown(this.pid, 'shoot');
    const shootPressed = input.wasPressed(this.pid, 'shoot');
    const jumpPressed = input.wasPressed(this.pid, 'jump');

    const moveDir = (right ? 1 : 0) - (left ? 1 : 0);
    if (moveDir !== 0) {
      this.facing = moveDir;
    }

    this.prone = this.onGround && !this.inWater && down && moveDir === 0;

    // Horizontal movement
    const spd = this.inWater ? PHYSICS.runSpeed * PHYSICS.waterSpeedFactor : PHYSICS.runSpeed;
    this.vx = this.prone ? 0 : moveDir * spd;

    // Jump or drop through one-way platform
    if (jumpPressed && this.onGround) {
      if (down && this._standingPlatform && this._standingPlatform.oneWay) {
        this.dropTimer = PHYSICS.dropThroughLockSec;
        this.onGround = false;
        this.y += 3;
      } else {
        this.vy = PHYSICS.jumpVelocity;
        this.onGround = false;
        this.prone = false;
        this.jumpSpinTimer = 0;
        audio.playSfx('jump');
      }
    }

    // 8-way aim calculation
    if (this.prone) {
      this.aimX = this.facing;
      this.aimY = 0;
    } else if (up && moveDir === 0) {
      this.aimX = 0;
      this.aimY = -1;
    } else if (up && moveDir !== 0) {
      this.aimX = moveDir * 0.7071;
      this.aimY = -0.7071;
    } else if (down && !this.onGround && moveDir === 0) {
      this.aimX = 0;
      this.aimY = 1;
    } else if (down && moveDir !== 0) {
      this.aimX = moveDir * 0.7071;
      this.aimY = 0.7071;
    } else {
      this.aimX = this.facing;
      this.aimY = 0;
    }

    // Gravity
    this.vy = Math.min(PHYSICS.maxFallSpeed, this.vy + PHYSICS.gravity * dt);

    const prevY = this.y;
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Clamp to camera / stage horizontal bounds
    const minX = camX + 14;
    const maxX = Math.min(STAGE_WIDTH - 14, maxXBound - 14);
    if (this.x < minX) this.x = minX;
    if (this.x > maxX) this.x = maxX;

    // Platform & bridge collision (landing on top)
    this.onGround = false;
    this.inWater = false;
    this._standingPlatform = null;

    if (this.vy >= 0) {
      const footHalfW = 7;
      for (const plat of level.platforms) {
        if (plat.oneWay && this.dropTimer > 0) continue;
        if (this.x + footHalfW > plat.x && this.x - footHalfW < plat.x + plat.w) {
          if (prevY <= plat.y + 4 && this.y >= plat.y) {
            this.y = plat.y;
            this.vy = 0;
            this.onGround = true;
            this._standingPlatform = plat;
            if (plat.type === 'water') {
              this.inWater = true;
            }
            break;
          }
        }
      }

      if (!this.onGround) {
        for (const br of level.bridges) {
          if (br.state === 'destroyed') continue;
          if (this.x + footHalfW > br.x && this.x - footHalfW < br.x + br.w) {
            if (prevY <= br.y + 4 && this.y >= br.y) {
              this.y = br.y;
              this.vy = 0;
              this.onGround = true;
              this._standingPlatform = br;
              break;
            }
          }
        }
      }
    }

    // Water ripple particles
    if (this.inWater && Math.abs(this.vx) > 5) {
      this.waterRippleTimer -= dt;
      if (this.waterRippleTimer <= 0) {
        this.waterRippleTimer = 0.14;
        particles.emitSplash(this.x, this.y - 4);
      }
    }

    // Pitfall check
    if (this.y > VIRTUAL_HEIGHT + 24) {
      this.takeDamage(particles, true);
      return;
    }

    // Shooting
    const weapon = WEAPONS[this.weaponKey] || WEAPONS.DEFAULT;
    const wantsFire = weapon.auto ? shootDown : shootPressed || (shootDown && this.fireCooldown <= -0.05);
    if (wantsFire && this.fireCooldown <= 0) {
      this.fireWeapon(weapon, projectiles);
    }

    // Animation timers
    if (this.onGround && Math.abs(this.vx) > 5) {
      this.animTimer += dt * 10;
    } else {
      this.animTimer = 0;
    }
    if (!this.onGround) {
      this.jumpSpinTimer += dt * 12;
    }
  }

  fireWeapon(weapon, projectiles) {
    this.fireCooldown = weapon.cooldown;
    this.muzzleFlash = 0.06;

    // Calculate muzzle position based on stance & aim
    let mx = this.x + this.aimX * 18;
    let my = this.prone ? this.y - 8 : this.inWater ? this.y - 22 : this.y - 29;
    if (this.aimY < -0.5 && Math.abs(this.aimX) < 0.2) {
      mx = this.x + this.facing * 3;
      my = this.y - 48;
    } else if (this.aimY < -0.3) {
      my -= 8;
    } else if (this.aimY > 0.3) {
      my += 10;
    }

    const baseAng = Math.atan2(this.aimY, this.aimX);

    if (weapon.code === 'S') {
      const offsets = [-0.42, -0.21, 0, 0.21, 0.42];
      for (const off of offsets) {
        const a = baseAng + off;
        projectiles.spawnPlayerBullet({
          ownerId: this.pid,
          x: mx,
          y: my,
          vx: Math.cos(a) * weapon.speed,
          vy: Math.sin(a) * weapon.speed,
          damage: weapon.damage,
          radius: weapon.radius,
          color: weapon.color,
          coreColor: weapon.coreColor,
        });
      }
      audio.playSfx('spread');
    } else if (weapon.code === 'L') {
      projectiles.spawnPlayerBullet({
        ownerId: this.pid,
        x: mx,
        y: my,
        vx: Math.cos(baseAng) * weapon.speed,
        vy: Math.sin(baseAng) * weapon.speed,
        damage: weapon.damage,
        radius: weapon.radius,
        color: weapon.color,
        coreColor: weapon.coreColor,
        pierce: true,
        isLaser: true,
      });
      audio.playSfx('laser');
    } else {
      projectiles.spawnPlayerBullet({
        ownerId: this.pid,
        x: mx,
        y: my,
        vx: Math.cos(baseAng) * weapon.speed,
        vy: Math.sin(baseAng) * weapon.speed,
        damage: weapon.damage,
        radius: weapon.radius,
        color: weapon.color,
        coreColor: weapon.coreColor,
      });
      audio.playSfx('rifle');
    }
  }

  takeDamage(particles, isPit = false) {
    if (!isPit && (this.invincibleTimer > 0 || this.respawnTimer > 0 || this.eliminated)) {
      return false;
    }
    audio.playSfx('playerHit');
    particles.emitExplosion(this.x, isPit ? VIRTUAL_HEIGHT - 6 : this.y - 22, 20, 1.0);
    this.lives -= 1;
    this.weaponKey = 'DEFAULT';

    if (this.lives <= 0) {
      this.lives = 0;
      this.eliminated = true;
      return true;
    }

    this.respawnTimer = 0.85;
    // Find nearest safe ground behind or ahead if fell into pit
    if (isPit) {
      this.x = Math.max(40, this.x - 45);
    }
    return true;
  }

  render(ctx, camX) {
    if (this.eliminated || this.respawnTimer > 0) return;

    // Blink during invincibility
    if (this.invincibleTimer > 0 && Math.floor(this.invincibleTimer * 18) % 2 === 0) {
      return;
    }

    const sx = this.x - camX;
    const sy = this.y;
    const flipX = this.facing < 0;

    let frame = PLAYER_FRAMES.IDLE;
    let anchor = 'bottom';
    let rotation = 0;
    let drawY = sy;

    if (!this.onGround) {
      frame = PLAYER_FRAMES.JUMP;
      anchor = 'center';
      drawY = sy - 22;
      rotation = Math.floor(this.jumpSpinTimer) * (Math.PI / 2) * this.facing;
    } else if (this.prone) {
      frame = PLAYER_FRAMES.PRONE;
    } else if (this.aimY < -0.8) {
      frame = PLAYER_FRAMES.AIM_UP;
    } else if (this.aimY < -0.3) {
      frame = PLAYER_FRAMES.AIM_DIAG;
    } else if (Math.abs(this.vx) > 5) {
      const cycle = [PLAYER_FRAMES.RUN_1, PLAYER_FRAMES.RUN_2, PLAYER_FRAMES.RUN_3, PLAYER_FRAMES.RUN_2];
      frame = cycle[Math.floor(this.animTimer) % cycle.length];
    }

    // Clip legs slightly when wading in shallow water
    const clipBottom = this.inWater && this.onGround ? 12 : 0;

    assets.drawFrame(ctx, this.char.sheet, frame, sx, drawY + (clipBottom ? 8 : 0), {
      flipX,
      anchor,
      rotation,
      clipBottom,
    });

    // Water surface foam ring when wading
    if (this.inWater && this.onGround) {
      ctx.save();
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(Math.round(sx - 12), Math.round(sy - 2), 24, 2);
      ctx.restore();
    }

    // Brief muzzle flash
    if (this.muzzleFlash > 0) {
      let fx = sx + this.aimX * 20;
      let fy = this.prone ? sy - 8 : this.inWater ? sy - 22 : sy - 29;
      if (this.aimY < -0.5 && Math.abs(this.aimX) < 0.2) {
        fx = sx + this.facing * 3;
        fy = sy - 49;
      } else if (this.aimY < -0.3) {
        fy -= 8;
      }
      ctx.save();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(Math.round(fx), Math.round(fy), 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Tiny P1 / P2 indicator arrow above head for instant visual clarity
    ctx.save();
    ctx.font = 'bold 7px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#000000';
    ctx.fillText(this.pid.toUpperCase(), Math.round(sx) + 1, Math.round(sy - 52) + 1);
    ctx.fillStyle = this.char.color;
    ctx.fillText(this.pid.toUpperCase(), Math.round(sx), Math.round(sy - 52));
    ctx.restore();
  }
}
