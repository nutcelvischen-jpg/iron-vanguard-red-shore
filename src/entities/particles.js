export class ParticleSystem {
  constructor() {
    this.particles = [];
    this.popups = [];
  }

  emitExplosion(x, y, count = 18, scale = 1) {
    const palette = ['#ffffff', '#fef08a', '#fb923c', '#ef4444', '#64748b'];
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (30 + Math.random() * 145) * scale;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 20 * scale,
        life: 0.25 + Math.random() * 0.35,
        maxLife: 0.6,
        size: (2 + Math.random() * 4.5) * scale,
        color: palette[Math.floor(Math.random() * palette.length)],
        gravity: 160,
      });
    }
  }

  emitSparks(x, y, color = '#fde047', count = 6) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 90;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.14 + Math.random() * 0.14,
        maxLife: 0.28,
        size: 1.5 + Math.random() * 2,
        color,
        gravity: 90,
      });
    }
  }

  emitSmoke(x, y) {
    this.particles.push({
      x: x + (Math.random() - 0.5) * 8,
      y,
      vx: (Math.random() - 0.5) * 18,
      vy: -28 - Math.random() * 20,
      life: 0.45 + Math.random() * 0.3,
      maxLife: 0.75,
      size: 3 + Math.random() * 4,
      color: Math.random() > 0.4 ? '#475569' : '#94a3b8',
      gravity: -15,
    });
  }

  emitSplash(x, y) {
    for (let i = 0; i < 4; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 10,
        y,
        vx: (Math.random() - 0.5) * 45,
        vy: -40 - Math.random() * 45,
        life: 0.22,
        maxLife: 0.22,
        size: 2,
        color: i % 2 === 0 ? '#bae6fd' : '#38bdf8',
        gravity: 260,
      });
    }
  }

  addPopup(x, y, text, color = '#fef08a') {
    this.popups.push({
      x,
      y,
      text,
      color,
      life: 0.85,
      maxLife: 0.85,
    });
  }

  update(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.life -= dt;
      pop.y -= 24 * dt;
      if (pop.life <= 0) {
        this.popups.splice(i, 1);
      }
    }
  }

  render(ctx, camX) {
    for (const p of this.particles) {
      const sx = p.x - camX;
      const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      const s = p.size * (0.4 + 0.6 * alpha);
      ctx.fillRect(Math.round(sx - s / 2), Math.round(p.y - s / 2), Math.ceil(s), Math.ceil(s));
      ctx.restore();
    }

    ctx.save();
    ctx.font = 'bold 8px monospace';
    ctx.textAlign = 'center';
    for (const pop of this.popups) {
      const sx = Math.round(pop.x - camX);
      const sy = Math.round(pop.y);
      ctx.globalAlpha = Math.min(1, pop.life * 2);
      ctx.fillStyle = '#000000';
      ctx.fillText(pop.text, sx + 1, sy + 1);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, sx, sy);
    }
    ctx.restore();
  }
}
