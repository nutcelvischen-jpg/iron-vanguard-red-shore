import { BOSS_LOCK_X, VIRTUAL_HEIGHT, VIRTUAL_WIDTH, WEAPONS } from '../config.js';

function drawPlayerBadge(ctx, player, alignRight, otherAliveHasSpare) {
  const padX = alignRight ? VIRTUAL_WIDTH - 8 : 8;
  const dir = alignRight ? -1 : 1;

  ctx.save();
  // Translucent dark HUD pill
  const boxW = 148;
  const boxX = alignRight ? VIRTUAL_WIDTH - boxW - 6 : 6;
  ctx.fillStyle = 'rgba(7, 11, 20, 0.72)';
  ctx.strokeStyle = player.char.color;
  ctx.lineWidth = 1;
  ctx.fillRect(boxX, 5, boxW, 29);
  ctx.strokeRect(boxX + 0.5, 5.5, boxW - 1, 28);

  ctx.font = 'bold 8px monospace';
  ctx.textAlign = alignRight ? 'right' : 'left';
  ctx.fillStyle = player.char.color;
  ctx.fillText(`${player.pid.toUpperCase()} ${player.char.name}`, padX, 14);

  // Score
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(String(player.score).padStart(7, '0'), alignRight ? padX - 68 : padX + 68, 14);

  // Weapon pill
  const w = WEAPONS[player.weaponKey] || WEAPONS.DEFAULT;
  const wx = alignRight ? VIRTUAL_WIDTH - 34 : 10;
  ctx.fillStyle = w.color;
  ctx.fillRect(wx, 19, 24, 11);
  ctx.fillStyle = '#090d16';
  ctx.textAlign = 'center';
  ctx.fillText(w.code, wx + 12, 27);

  // Lives icons or Borrow Life prompt
  if (player.eliminated) {
    ctx.textAlign = alignRight ? 'right' : 'left';
    ctx.fillStyle = otherAliveHasSpare ? '#fde047' : '#ef4444';
    const msg = otherAliveHasSpare ? 'SHOOT: BORROW 1UP' : 'K.I.A.';
    ctx.fillText(msg, alignRight ? padX - 32 : padX + 32, 27);
  } else {
    const startX = alignRight ? padX - 36 : padX + 32;
    for (let i = 0; i < Math.min(6, player.lives); i++) {
      const lx = startX + i * 10 * dir;
      ctx.fillStyle = player.char.color;
      ctx.fillRect(lx - 3, 20, 6, 8);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(lx - 2, 21, 4, 2);
    }
    if (player.lives > 6) {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(`+${player.lives - 6}`, startX + 60 * dir, 27);
    }
  }
  ctx.restore();
}

export function renderHud(ctx, state) {
  const { players, isCoop, camX, boss } = state;
  const p1 = players[0];
  const p2 = players[1] || null;

  if (p1) {
    const p2Spare = Boolean(p2 && !p2.eliminated && p2.lives > 1);
    drawPlayerBadge(ctx, p1, false, p2Spare);
  }

  if (isCoop && p2) {
    const p1Spare = Boolean(p1 && !p1.eliminated && p1.lives > 1);
    drawPlayerBadge(ctx, p2, true, p1Spare);
  } else {
    // 1P Stage Progress Bar in top-right
    ctx.save();
    const boxW = 132;
    const boxX = VIRTUAL_WIDTH - boxW - 6;
    ctx.fillStyle = 'rgba(7, 11, 20, 0.72)';
    ctx.strokeStyle = '#334155';
    ctx.fillRect(boxX, 5, boxW, 24);
    ctx.strokeRect(boxX + 0.5, 5.5, boxW - 1, 23);

    ctx.font = 'bold 7px monospace';
    ctx.fillStyle = '#cbd5e1';
    ctx.textAlign = 'left';
    ctx.fillText('STAGE 1: RED SHORE', boxX + 6, 14);

    const pct = Math.max(0, Math.min(1, camX / BOSS_LOCK_X));
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(boxX + 6, 18, boxW - 12, 6);
    ctx.fillStyle = boss.active ? '#ef4444' : '#38bdf8';
    ctx.fillRect(boxX + 6, 18, Math.round((boxW - 12) * pct), 6);
    ctx.restore();
  }

  // Boss HP Bar at bottom center during Boss Battle
  if (boss.active && !boss.defeated) {
    ctx.save();
    const bw = 240;
    const bx = (VIRTUAL_WIDTH - bw) / 2;
    const by = VIRTUAL_HEIGHT - 18;
    ctx.fillStyle = 'rgba(7, 11, 20, 0.84)';
    ctx.fillRect(bx - 4, by - 11, bw + 8, 22);
    ctx.strokeStyle = '#ef4444';
    ctx.strokeRect(bx - 3.5, by - 10.5, bw + 7, 21);

    ctx.font = 'bold 7px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fca5a5';
    ctx.fillText('IRON CITADEL DEFENSE WALL', VIRTUAL_WIDTH / 2, by - 3);

    const hpPct = Math.max(0, boss.totalHp / boss.totalMaxHp);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(bx, by, bw, 6);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(bx, by, Math.round(bw * hpPct), 6);
    ctx.fillStyle = '#fecaca';
    ctx.fillRect(bx, by, Math.round(bw * hpPct), 2);
    ctx.restore();
  }
}
