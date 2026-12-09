import { CHARACTERS, PLAYER_FRAMES, VIRTUAL_HEIGHT, VIRTUAL_WIDTH } from '../config.js';
import { assets } from '../assets.js';

export function renderLoadingScreen(ctx, progress) {
  ctx.fillStyle = '#070b14';
  ctx.fillRect(0, 0, VIRTUAL_WIDTH, VIRTUAL_HEIGHT);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('DEPLOYING ASSETS...', VIRTUAL_WIDTH / 2, VIRTUAL_HEIGHT / 2 - 14);
  const bw = 200;
  const bx = (VIRTUAL_WIDTH - bw) / 2;
  ctx.strokeStyle = '#334155';
  ctx.strokeRect(bx, VIRTUAL_HEIGHT / 2, bw, 10);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(bx + 2, VIRTUAL_HEIGHT / 2 + 2, Math.round((bw - 4) * progress), 6);
}

export function renderTitleScreen(ctx, menuIdx, showHelp, tick) {
  const titleImg = assets.get('title_art');
  if (titleImg) {
    ctx.drawImage(titleImg, 0, 0, VIRTUAL_WIDTH, VIRTUAL_HEIGHT);
  } else {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, VIRTUAL_WIDTH, VIRTUAL_HEIGHT);
  }

  // Dark right/bottom vignette so title & menu read cleanly
  const grad = ctx.createLinearGradient(0, 0, 0, VIRTUAL_HEIGHT);
  grad.addColorStop(0, 'rgba(5, 8, 16, 0.55)');
  grad.addColorStop(0.55, 'rgba(5, 8, 16, 0.25)');
  grad.addColorStop(1, 'rgba(5, 8, 16, 0.88)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIRTUAL_WIDTH, VIRTUAL_HEIGHT);

  ctx.save();
  ctx.textAlign = 'center';

  // Title banner
  ctx.font = 'bold 22px monospace';
  ctx.fillStyle = '#000000';
  ctx.fillText('IRON VANGUARD', VIRTUAL_WIDTH / 2 + 2, 40);
  ctx.fillStyle = '#f8fafc';
  ctx.fillText('IRON VANGUARD', VIRTUAL_WIDTH / 2, 38);

  ctx.font = 'bold 11px monospace';
  ctx.fillStyle = '#fbbf24';
  ctx.fillText('RED SHORE  //  鐵血先鋒：紅岸突圍', VIRTUAL_WIDTH / 2, 55);

  if (showHelp) {
    renderHelpPanel(ctx);
    ctx.restore();
    return;
  }

  // Menu options
  const items = ['1 PLAYER', '2 PLAYERS CO-OP', 'HOW TO PLAY'];
  const baseY = 178;
  for (let i = 0; i < items.length; i++) {
    const selected = i === menuIdx;
    const y = baseY + i * 22;
    ctx.fillStyle = selected ? 'rgba(15, 23, 42, 0.88)' : 'rgba(15, 23, 42, 0.62)';
    ctx.fillRect(VIRTUAL_WIDTH / 2 - 86, y - 13, 172, 18);
    if (selected) {
      ctx.strokeStyle = '#fbbf24';
      ctx.strokeRect(VIRTUAL_WIDTH / 2 - 85.5, y - 12.5, 171, 17);
    }

    ctx.font = 'bold 10px monospace';
    ctx.fillStyle = selected ? '#fde047' : '#cbd5e1';
    const arrow = selected && Math.floor(tick * 6) % 2 === 0 ? '▶ ' : '  ';
    ctx.fillText(`${arrow}${items[i]}`, VIRTUAL_WIDTH / 2, y - 1);
  }

  ctx.font = '8px monospace';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('W/S OR ↑/↓ SELECT  ·  ENTER / J / SPACE CONFIRM', VIRTUAL_WIDTH / 2, 256);
  ctx.restore();
}

function renderHelpPanel(ctx) {
  ctx.fillStyle = 'rgba(7, 11, 20, 0.92)';
  ctx.fillRect(36, 70, VIRTUAL_WIDTH - 72, 178);
  ctx.strokeStyle = '#38bdf8';
  ctx.strokeRect(36.5, 70.5, VIRTUAL_WIDTH - 73, 177);

  ctx.textAlign = 'left';
  ctx.font = 'bold 10px monospace';
  ctx.fillStyle = '#fde047';
  ctx.fillText('OPERATIONS BRIEFING // 操作說明', 54, 90);

  ctx.font = '8px monospace';
  ctx.fillStyle = '#38bdf8';
  ctx.fillText('P1 (VIPER):  WASD = 8向移動/瞄準   J/F = 射擊   K/G = 跳躍', 54, 110);
  ctx.fillStyle = '#f87171';
  ctx.fillText('P2 (BLAZE):  方向鍵 = 8向移動/瞄準  , / I / Num1 = 射擊   . / O / Num2 = 跳躍', 54, 126);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText('TIP 1: 單人模式支援兩組按鍵。蹲下(S)+跳躍(K) 可向下穿透高台。', 54, 146);
  ctx.fillText('TIP 2: 擊落空中紅色飛翼膠囊可取得強化武器：', 54, 162);

  ctx.fillStyle = '#fb923c';
  ctx.fillText('[M] 連發機槍', 64, 180);
  ctx.fillStyle = '#ef4444';
  ctx.fillText('[S] 五向散彈槍', 155, 180);
  ctx.fillStyle = '#60a5fa';
  ctx.fillText('[R] 高速連射', 255, 180);
  ctx.fillStyle = '#22d3ee';
  ctx.fillText('[L] 穿透雷射砲', 345, 180);

  ctx.fillStyle = '#94a3b8';
  ctx.fillText('TIP 3: 雙人模式陣亡時，若隊友還有備用生命，按「射擊」可借命復活！', 54, 202);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#fde047';
  ctx.fillText('PRESS ENTER / J / ESC TO RETURN', VIRTUAL_WIDTH / 2, 234);
}

export function renderCharSelectScreen(ctx, selectedCharIdx, tick) {
  ctx.fillStyle = '#090e1a';
  ctx.fillRect(0, 0, VIRTUAL_WIDTH, VIRTUAL_HEIGHT);

  const far = assets.get('bg_far_sky');
  if (far) {
    ctx.save();
    ctx.globalAlpha = 0.28;
    ctx.drawImage(far, 0, 0, VIRTUAL_WIDTH, VIRTUAL_HEIGHT);
    ctx.restore();
  }

  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = 'bold 14px monospace';
  ctx.fillStyle = '#fde047';
  ctx.fillText('SELECT YOUR COMMANDO  //  選擇出擊角色', VIRTUAL_WIDTH / 2, 30);

  const chars = [CHARACTERS.VIPER, CHARACTERS.BLAZE];
  const runCycle = [PLAYER_FRAMES.RUN_1, PLAYER_FRAMES.RUN_2, PLAYER_FRAMES.RUN_3, PLAYER_FRAMES.RUN_2];
  const animFrame = runCycle[Math.floor(tick * 7) % runCycle.length];

  chars.forEach((ch, idx) => {
    const selected = idx === selectedCharIdx;
    const cardW = 186;
    const cardH = 166;
    const cx = idx === 0 ? 132 : 348;
    const x0 = cx - cardW / 2;
    const y0 = 48;

    ctx.fillStyle = selected ? 'rgba(15, 23, 42, 0.92)' : 'rgba(15, 23, 42, 0.58)';
    ctx.fillRect(x0, y0, cardW, cardH);
    ctx.strokeStyle = selected ? ch.color : '#334155';
    ctx.lineWidth = selected ? 2 : 1;
    ctx.strokeRect(x0, y0, cardW, cardH);

    // Animated Flow sprite preview
    assets.drawFrame(ctx, ch.sheet, selected ? animFrame : PLAYER_FRAMES.IDLE, cx, y0 + 96, {
      scale: 1.35,
    });

    ctx.font = 'bold 12px monospace';
    ctx.fillStyle = ch.color;
    ctx.fillText(ch.name, cx, y0 + 116);

    ctx.font = 'bold 9px monospace';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(ch.zhName, cx, y0 + 131);

    ctx.font = '7px monospace';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(ch.role, cx, y0 + 144);

    if (selected) {
      ctx.fillStyle = '#fde047';
      ctx.fillText('▲ READY FOR DROP ▲', cx, y0 + 158);
    }
  });

  ctx.font = '9px monospace';
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText('A/D OR ←/→ SWITCH  ·  ENTER / J DEPLOY  ·  ESC BACK', VIRTUAL_WIDTH / 2, 246);
  ctx.restore();
}

export function renderPauseOverlay(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(4, 7, 15, 0.72)';
  ctx.fillRect(0, 0, VIRTUAL_WIDTH, VIRTUAL_HEIGHT);
  ctx.textAlign = 'center';
  ctx.font = 'bold 18px monospace';
  ctx.fillStyle = '#fde047';
  ctx.fillText('PAUSED', VIRTUAL_WIDTH / 2, VIRTUAL_HEIGHT / 2 - 12);
  ctx.font = '9px monospace';
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText('PRESS P TO RESUME  ·  ESC FOR TITLE', VIRTUAL_WIDTH / 2, VIRTUAL_HEIGHT / 2 + 12);
  ctx.restore();
}

export function renderEndScreen(ctx, isVictory, players, isCoop) {
  ctx.save();
  ctx.fillStyle = isVictory ? 'rgba(6, 18, 28, 0.84)' : 'rgba(20, 6, 8, 0.86)';
  ctx.fillRect(0, 0, VIRTUAL_WIDTH, VIRTUAL_HEIGHT);

  ctx.textAlign = 'center';
  ctx.font = 'bold 20px monospace';
  ctx.fillStyle = isVictory ? '#4ade80' : '#ef4444';
  ctx.fillText(
    isVictory ? 'MISSION ACCOMPLISHED!' : 'GAME OVER',
    VIRTUAL_WIDTH / 2,
    62
  );

  ctx.font = 'bold 10px monospace';
  ctx.fillStyle = '#fde047';
  ctx.fillText(
    isVictory ? 'STAGE 1 CLEARED // 紅岸堡壘攻克成功' : 'ALL UNITS DOWN // 突圍失敗',
    VIRTUAL_WIDTH / 2,
    82
  );

  // Score breakdown
  const boxW = 300;
  const bx = (VIRTUAL_WIDTH - boxW) / 2;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.fillRect(bx, 100, boxW, 88);
  ctx.strokeStyle = isVictory ? '#4ade80' : '#ef4444';
  ctx.strokeRect(bx, 100, boxW, 88);

  ctx.font = 'bold 9px monospace';
  const p1 = players[0];
  const p2 = players[1];
  ctx.fillStyle = p1.char.color;
  ctx.fillText(
    `P1 (${p1.char.name})   SCORE: ${p1.score}   KILLS: ${p1.kills}`,
    VIRTUAL_WIDTH / 2,
    124
  );

  if (isCoop && p2) {
    ctx.fillStyle = p2.char.color;
    ctx.fillText(
      `P2 (${p2.char.name})   SCORE: ${p2.score}   KILLS: ${p2.kills}`,
      VIRTUAL_WIDTH / 2,
      146
    );
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(`TEAM TOTAL: ${p1.score + p2.score}`, VIRTUAL_WIDTH / 2, 170);
  } else {
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(`TOTAL SCORE: ${p1.score}`, VIRTUAL_WIDTH / 2, 158);
  }

  ctx.font = '9px monospace';
  ctx.fillStyle = '#fde047';
  ctx.fillText(
    'PRESS ENTER / J TO PLAY AGAIN  ·  ESC FOR TITLE',
    VIRTUAL_WIDTH / 2,
    224
  );
  ctx.restore();
}
