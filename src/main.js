import {
  BOSS_LOCK_X,
  ENEMY_FRAMES,
  STAGE_WIDTH,
  VIRTUAL_HEIGHT,
  VIRTUAL_WIDTH,
} from './config.js';
import { assets } from './assets.js';
import { input } from './input.js';
import { audio } from './audio.js';
import { createLevel1Data } from './level1.js';
import { ParticleSystem } from './entities/particles.js';
import { ProjectileManager } from './entities/projectile.js';
import { Player } from './entities/player.js';
import { Enemy } from './entities/enemy.js';
import { Stage1Boss } from './entities/boss.js';
import { renderHud } from './ui/hud.js';
import {
  renderCharSelectScreen,
  renderEndScreen,
  renderLoadingScreen,
  renderPauseOverlay,
  renderTitleScreen,
} from './ui/screens.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;

const btnOst = document.getElementById('btn-ost');
const btnBgm = document.getElementById('btn-bgm');
const btnCrt = document.getElementById('btn-crt');
const btnMute = document.getElementById('btn-mute');
const btnPause = document.getElementById('btn-pause');
const crtOverlay = document.getElementById('crt-overlay');

const state = {
  screen: 'LOADING', // LOADING | TITLE | CHAR_SELECT | PLAYING | PAUSED | STAGE_CLEAR | GAME_OVER
  menuIdx: 0, // 0=1P, 1=2P, 2=HELP
  showHelp: false,
  charIdx: 0, // 0=VIPER, 1=BLAZE
  isCoop: false,
  tick: 0,
  camX: 0,
  shakeTime: 0,
  shakeMag: 0,

  level: null,
  players: [],
  enemies: [],
  pickups: [],
  projectiles: null,
  particles: null,
  boss: null,
};

function triggerShake(duration, magnitude) {
  state.shakeTime = Math.max(state.shakeTime, duration);
  state.shakeMag = Math.max(state.shakeMag, magnitude);
}

function aabbOverlap(a, b) {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

function startStage(isCoop, p1CharId = 'VIPER') {
  state.isCoop = isCoop;
  state.camX = 0;
  state.shakeTime = 0;
  state.shakeMag = 0;
  state.level = createLevel1Data();
  state.particles = new ParticleSystem();
  state.projectiles = new ProjectileManager();
  state.pickups = [];
  state.boss = new Stage1Boss();

  state.enemies = state.level.staticEnemies.map((spec) => new Enemy(spec));

  if (isCoop) {
    state.players = [
      new Player('p1', 'VIPER', 64, 248),
      new Player('p2', 'BLAZE', 38, 248),
    ];
  } else {
    state.players = [new Player('p1', p1CharId, 56, 248)];
  }

  state.screen = 'PLAYING';
  audio.setDucked(false);
  playTrack('stage');
}

function playTrack(trackId, force = false) {
  audio.startBgm(trackId, force);
  if (btnOst) {
    btnOst.textContent = `♪ OST: ${trackId.toUpperCase()}`;
  }
}

function ensureAudioStarted() {
  audio.unlock();
  if (audio.currentTrackId === 'none') {
    if (state.screen === 'TITLE' || state.screen === 'CHAR_SELECT') {
      playTrack('title');
    } else if (state.screen === 'PLAYING') {
      playTrack(state.boss?.active ? 'boss' : 'stage');
    }
  }
}

window.addEventListener('pointerdown', ensureAudioStarted, { passive: true });
window.addEventListener('keydown', ensureAudioStarted, { passive: true });

function toggleCrt() {
  const off = crtOverlay.classList.toggle('off');
  btnCrt.textContent = off ? 'CRT: OFF' : 'CRT: ON';
}

function toggleBgm() {
  audio.unlock();
  const on = audio.toggleBgm();
  if (btnBgm) {
    btnBgm.textContent = on ? 'BGM: ON' : 'BGM: OFF';
    btnBgm.classList.toggle('off', !on);
  }
}

function cycleOst() {
  const nextId = audio.cycleTrack();
  if (btnOst) {
    btnOst.textContent = `♪ OST: ${nextId.toUpperCase()}`;
  }
}

function toggleMute() {
  const muted = audio.toggleMute();
  btnMute.textContent = muted ? 'SFX: OFF' : 'SFX: ON';
  btnMute.classList.toggle('off', muted);
}

function togglePause() {
  if (state.screen === 'PLAYING') {
    state.screen = 'PAUSED';
    btnPause.textContent = 'RESUME';
    audio.setDucked(true);
  } else if (state.screen === 'PAUSED') {
    state.screen = 'PLAYING';
    btnPause.textContent = 'PAUSE';
    audio.setDucked(false);
  }
}

btnOst?.addEventListener('click', cycleOst);
btnBgm?.addEventListener('click', toggleBgm);
btnCrt?.addEventListener('click', toggleCrt);
btnMute?.addEventListener('click', toggleMute);
btnPause?.addEventListener('click', togglePause);

function handleGlobalShortcuts() {
  if (input.keyPressed('KeyM')) toggleMute();
  if (input.keyPressed('KeyB')) toggleBgm();
  if (input.keyPressed('KeyT')) cycleOst();
  if (input.keyPressed('KeyC')) toggleCrt();
  if (input.keyPressed('KeyP')) togglePause();
}

function updateTitle() {
  if (state.showHelp) {
    if (
      input.keyPressed('Escape') ||
      input.keyPressed('Enter') ||
      input.keyPressed('Space') ||
      input.wasPressed('p1', 'shoot')
    ) {
      state.showHelp = false;
      audio.playSfx('menuSelect');
    }
    return;
  }

  if (input.wasPressed('p1', 'up') || input.keyPressed('ArrowUp')) {
    state.menuIdx = (state.menuIdx + 2) % 3;
    audio.playSfx('menuMove');
  }
  if (input.wasPressed('p1', 'down') || input.keyPressed('ArrowDown')) {
    state.menuIdx = (state.menuIdx + 1) % 3;
    audio.playSfx('menuMove');
  }

  const confirm =
    input.keyPressed('Enter') ||
    input.keyPressed('Space') ||
    input.wasPressed('p1', 'shoot') ||
    input.wasPressed('p1', 'jump');

  if (confirm) {
    audio.playSfx('menuSelect');
    if (state.menuIdx === 0) {
      state.screen = 'CHAR_SELECT';
    } else if (state.menuIdx === 1) {
      startStage(true);
    } else {
      state.showHelp = true;
    }
  }
}

function updateCharSelect() {
  if (input.wasPressed('p1', 'left') || input.wasPressed('p1', 'right') || input.keyPressed('ArrowLeft') || input.keyPressed('ArrowRight')) {
    state.charIdx = 1 - state.charIdx;
    audio.playSfx('menuMove');
  }
  if (input.keyPressed('Escape')) {
    state.screen = 'TITLE';
    audio.playSfx('menuMove');
    return;
  }
  const confirm =
    input.keyPressed('Enter') ||
    input.keyPressed('Space') ||
    input.wasPressed('p1', 'shoot') ||
    input.wasPressed('p1', 'jump');

  if (confirm) {
    audio.playSfx('menuSelect');
    const chosen = state.charIdx === 0 ? 'VIPER' : 'BLAZE';
    startStage(false, chosen);
  }
}

function updatePlaying(dt) {
  const { level, players, enemies, pickups, projectiles, particles, boss } = state;
  const playersById = {};
  for (const p of players) playersById[p.pid] = p;

  const maxXBound = boss.active ? BOSS_LOCK_X + VIRTUAL_WIDTH : STAGE_WIDTH;

  // 1. Update players
  for (let i = 0; i < players.length; i++) {
    const partner = players.length > 1 ? players[1 - i] : null;
    players[i].update(dt, input, level, projectiles, particles, state.camX, maxXBound, partner);
  }

  // Check if all players eliminated
  if (players.every((p) => p.eliminated)) {
    state.screen = 'GAME_OVER';
    playTrack('gameover', true);
    return;
  }

  // 2. Camera advance (Contra-style forward push, locked during Boss battle)
  const alivePlayers = players.filter((p) => !p.eliminated);
  if (!boss.active && alivePlayers.length > 0) {
    const leadX = Math.max(...alivePlayers.map((p) => p.x));
    const targetCam = leadX - VIRTUAL_WIDTH * 0.44;
    if (targetCam > state.camX) {
      state.camX = Math.min(BOSS_LOCK_X, targetCam);
    }
    if (state.camX >= BOSS_LOCK_X - 10) {
      state.camX = BOSS_LOCK_X;
      boss.active = true;
      playTrack('boss');
    }
  }

  // 3. Trigger dynamic enemy squads & weapon pods
  for (const trig of level.triggers) {
    if (!trig.triggered && state.camX >= trig.x) {
      trig.triggered = true;
      for (const s of trig.spawns) {
        enemies.push(
          new Enemy({
            kind: s.kind,
            x: state.camX + s.offset,
            y: s.y,
            dir: s.dir,
            hp: s.kind === 'pod' ? 1 : 1,
            drop: s.drop,
          })
        );
      }
    }
  }

  // 4. Exploding Bridges sequential triggers
  const leadPlayerX = alivePlayers.length ? Math.max(...alivePlayers.map((p) => p.x)) : 0;
  for (const br of level.bridges) {
    if (br.state === 'intact' && leadPlayerX >= br.x + 10) {
      br.state = 'triggered';
    } else if (br.state === 'triggered') {
      br.timer -= dt;
      if (br.timer <= 0) {
        br.state = 'destroyed';
        audio.playSfx('bridgeBlast');
        particles.emitExplosion(br.x + br.w / 2, br.y + 6, 20, 1.15);
        triggerShake(0.22, 4.5);
      }
    }
  }

  // 5. Projectiles & Collisions
  projectiles.update(dt, state.camX);

  // Player bullets vs Enemies
  for (let bi = projectiles.playerBullets.length - 1; bi >= 0; bi--) {
    const b = projectiles.playerBullets[bi];
    const bBox = { x: b.x - b.radius, y: b.y - b.radius, w: b.radius * 2, h: b.radius * 2 };
    let consumed = false;

    for (const e of enemies) {
      if (e.dead || e.x < state.camX - 40 || e.x > state.camX + VIRTUAL_WIDTH + 40) continue;
      if (b.pierce && b.hitSet.has(e.id)) continue;

      if (aabbOverlap(bBox, e.getHitbox())) {
        if (b.pierce) b.hitSet.add(e.id);
        particles.emitSparks(b.x, b.y, b.color, 4);
        e.takeDamage(b.damage, playersById[b.ownerId], particles, pickups, enemies, triggerShake);
        if (!b.pierce) {
          projectiles.playerBullets.splice(bi, 1);
          consumed = true;
          break;
        }
      }
    }
    if (consumed) continue;
  }

  // Player bullets vs Boss
  boss.checkBulletHits(projectiles.playerBullets, playersById, particles, triggerShake);

  // Enemy updates
  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    if (e.dead) {
      enemies.splice(i, 1);
      continue;
    }
    e.update(dt, level, players, projectiles, state.camX);
  }

  // Boss update
  boss.update(dt, players, projectiles, particles, triggerShake);
  if (boss.victoryReady) {
    state.screen = 'STAGE_CLEAR';
    playTrack('victory', true);
    audio.playSfx('stageClear');
    return;
  }

  // Enemy bullets & Enemy body contact vs Players
  for (const p of players) {
    if (p.eliminated || p.respawnTimer > 0 || p.invincibleTimer > 0) continue;
    const pBox = p.getHitbox();

    for (let bi = projectiles.enemyBullets.length - 1; bi >= 0; bi--) {
      const eb = projectiles.enemyBullets[bi];
      const ebBox = {
        x: eb.x - eb.radius,
        y: eb.y - eb.radius,
        w: eb.radius * 2,
        h: eb.radius * 2,
      };
      if (aabbOverlap(pBox, ebBox)) {
        projectiles.enemyBullets.splice(bi, 1);
        if (p.takeDamage(particles)) {
          triggerShake(0.25, 5);
        }
        break;
      }
    }

    if (p.invincibleTimer > 0 || p.eliminated || p.respawnTimer > 0) continue;

    for (const e of enemies) {
      if (e.dead || e.kind === 'barrel' || e.kind === 'turret') continue;
      if (aabbOverlap(pBox, e.getHitbox())) {
        if (p.takeDamage(particles)) {
          triggerShake(0.25, 5);
        }
        break;
      }
    }
  }

  // Pickups vs Players
  for (let i = pickups.length - 1; i >= 0; i--) {
    const cap = pickups[i];
    cap.update(dt, level);
    if (cap.collected) {
      pickups.splice(i, 1);
      continue;
    }
    const cBox = cap.getHitbox();
    for (const p of players) {
      if (p.eliminated || p.respawnTimer > 0) continue;
      if (aabbOverlap(p.getHitbox(), cBox)) {
        cap.collected = true;
        p.setWeapon(cap.weaponKey);
        p.addScore(500, particles, cap.x, cap.y - 12);
        particles.addPopup(cap.x, cap.y - 18, `WEAPON [${cap.weaponKey}]`, '#38bdf8');
        audio.playSfx('powerUp');
        break;
      }
    }
  }

  particles.update(dt);

  if (state.shakeTime > 0) {
    state.shakeTime = Math.max(0, state.shakeTime - dt);
  }
}

function updateEndScreen() {
  if (input.keyPressed('Escape')) {
    state.screen = 'TITLE';
    audio.playSfx('menuMove');
    playTrack('title');
    return;
  }
  const retry =
    input.keyPressed('Enter') ||
    input.keyPressed('Space') ||
    input.wasPressed('p1', 'shoot');
  if (retry) {
    audio.playSfx('menuSelect');
    const chosen = state.charIdx === 0 ? 'VIPER' : 'BLAZE';
    startStage(state.isCoop, chosen);
  }
}

function renderParallaxLayer(img, factor) {
  if (!img) return;
  const w = VIRTUAL_WIDTH;
  const offset = -((state.camX * factor) % w);
  ctx.drawImage(img, Math.round(offset), 0, w, VIRTUAL_HEIGHT);
  ctx.drawImage(img, Math.round(offset + w), 0, w, VIRTUAL_HEIGHT);
}

function renderLevelGeometry() {
  const { level, camX } = state;
  const enemyImg = assets.get('enemies_sheet');

  // Render platforms
  for (const plat of level.platforms) {
    const sx = Math.round(plat.x - camX);
    if (sx + plat.w < -64 || sx > VIRTUAL_WIDTH + 64) continue;

    if (plat.type === 'water') {
      // Animated coastal water strip
      const grad = ctx.createLinearGradient(0, plat.y - 6, 0, VIRTUAL_HEIGHT);
      grad.addColorStop(0, '#0284c7');
      grad.addColorStop(1, '#0c4a6e');
      ctx.fillStyle = grad;
      ctx.fillRect(sx, plat.y - 4, plat.w, VIRTUAL_HEIGHT - plat.y + 4);
      ctx.fillStyle = '#bae6fd';
      const waveShift = Math.floor(state.tick * 24) % 16;
      for (let wx = sx + waveShift; wx < sx + plat.w; wx += 16) {
        ctx.fillRect(wx, plat.y - 4, 8, 2);
      }
    } else if (plat.type === 'ground') {
      if (enemyImg) {
        const tileSize = 64;
        for (let tx = 0; tx < plat.w; tx += tileSize) {
          const drawW = Math.min(tileSize, plat.w - tx);
          ctx.drawImage(
            enemyImg,
            ENEMY_FRAMES.GROUND_TILE * 64,
            0,
            drawW,
            32,
            sx + tx,
            plat.y,
            drawW,
            32
          );
        }
      } else {
        ctx.fillStyle = '#365314';
        ctx.fillRect(sx, plat.y, plat.w, 6);
        ctx.fillStyle = '#44403c';
        ctx.fillRect(sx, plat.y + 6, plat.w, plat.h - 6);
      }
    } else {
      // One-way mossy cliff steel ledge
      ctx.fillStyle = '#3f6212';
      ctx.fillRect(sx, plat.y, plat.w, 5);
      ctx.fillStyle = '#84cc16';
      ctx.fillRect(sx, plat.y, plat.w, 2);
      ctx.fillStyle = '#334155';
      ctx.fillRect(sx + 2, plat.y + 5, plat.w - 4, 7);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(sx + 4, plat.y + 8, plat.w - 8, 4);
    }
  }

  // Render exploding bridge segments
  for (const br of level.bridges) {
    if (br.state === 'destroyed') continue;
    const sx = Math.round(br.x - camX);
    if (sx + br.w < -16 || sx > VIRTUAL_WIDTH + 16) continue;

    if (br.state === 'triggered' && Math.floor(state.tick * 30) % 2 === 0) {
      ctx.save();
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(sx, br.y, br.w, 10);
      ctx.restore();
    } else if (enemyImg) {
      ctx.drawImage(
        enemyImg,
        ENEMY_FRAMES.BRIDGE_TILE * 64,
        0,
        64,
        24,
        sx,
        br.y,
        64,
        24
      );
    } else {
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(sx, br.y, br.w, 8);
    }
  }
}

function renderPlayingScene() {
  ctx.save();
  if (state.shakeTime > 0) {
    const ox = Math.round((Math.random() - 0.5) * 2 * state.shakeMag);
    const oy = Math.round((Math.random() - 0.5) * 2 * state.shakeMag);
    ctx.translate(ox, oy);
  }

  // Parallax layers
  const far = assets.get('bg_far_sky');
  const mid = assets.get('bg_mid_jungle');
  if (far) {
    renderParallaxLayer(far, 0.14);
  } else {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, VIRTUAL_WIDTH, VIRTUAL_HEIGHT);
  }
  if (mid) {
    renderParallaxLayer(mid, 0.44);
  }

  renderLevelGeometry();

  // Boss structure
  state.boss.render(ctx, state.camX);

  // Pickups
  for (const cap of state.pickups) {
    cap.render(ctx, state.camX);
  }

  // Enemies
  for (const e of state.enemies) {
    e.render(ctx, state.camX);
  }

  // Players
  for (const p of state.players) {
    p.render(ctx, state.camX);
  }

  // Projectiles & Particles
  state.projectiles.render(ctx, state.camX);
  state.particles.render(ctx, state.camX);

  ctx.restore();

  renderHud(ctx, state);
}

let lastTime = performance.now();
function gameLoop(now) {
  const rawDt = (now - lastTime) / 1000;
  lastTime = now;
  const dt = Math.min(rawDt, 0.05);
  state.tick += dt;

  input.update(state.isCoop);
  handleGlobalShortcuts();

  switch (state.screen) {
    case 'LOADING':
      renderLoadingScreen(ctx, assets.progress);
      break;
    case 'TITLE':
      updateTitle();
      renderTitleScreen(ctx, state.menuIdx, state.showHelp, state.tick);
      break;
    case 'CHAR_SELECT':
      updateCharSelect();
      renderCharSelectScreen(ctx, state.charIdx, state.tick);
      break;
    case 'PLAYING':
      updatePlaying(dt);
      renderPlayingScene();
      break;
    case 'PAUSED':
      if (input.keyPressed('Escape')) {
        state.screen = 'TITLE';
        btnPause.textContent = 'PAUSE';
        audio.setDucked(false);
        playTrack('title');
      }
      renderPlayingScene();
      renderPauseOverlay(ctx);
      break;
    case 'STAGE_CLEAR':
      updateEndScreen();
      renderPlayingScene();
      renderEndScreen(ctx, true, state.players, state.isCoop);
      break;
    case 'GAME_OVER':
      updateEndScreen();
      renderPlayingScene();
      renderEndScreen(ctx, false, state.players, state.isCoop);
      break;
    default:
      break;
  }

  input.endFrame();

  window.__GAME_DEBUG__ = {
    screen: state.screen,
    isCoop: state.isCoop,
    camX: Math.round(state.camX),
    players: state.players.map((p) => ({
      pid: p.pid,
      char: p.char.name,
      x: Math.round(p.x),
      y: Math.round(p.y),
      lives: p.lives,
      score: p.score,
      weapon: p.weaponKey,
    })),
    enemyCount: state.enemies.length,
    bossActive: state.boss?.active || false,
    bossHp: state.boss?.totalHp || 0,
    assetsLoaded: assets.loaded,
  };

  requestAnimationFrame(gameLoop);
}

assets.loadAll().then(() => {
  state.screen = 'TITLE';
});

requestAnimationFrame(gameLoop);
