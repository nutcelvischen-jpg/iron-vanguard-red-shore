export const VIRTUAL_WIDTH = 480;
export const VIRTUAL_HEIGHT = 270;
export const STAGE_WIDTH = 3050;
export const BOSS_LOCK_X = 2570;

export const PHYSICS = {
  gravity: 780,
  maxFallSpeed: 390,
  runSpeed: 118,
  waterSpeedFactor: 0.82,
  jumpVelocity: -292,
  dropThroughLockSec: 0.16,
  invincibleSec: 2.6,
  extraLifeScore: 15000,
};

export const CHARACTERS = {
  VIPER: {
    id: 'VIPER',
    name: 'VIPER',
    zhName: '雷隼・凱爾',
    role: 'RECON ASSAULT',
    color: '#38bdf8',
    accent: '#0ea5e9',
    sheet: 'p1_sheet',
    tagline: '高機動戰術突擊兵，擅長精準火力壓制',
  },
  BLAZE: {
    id: 'BLAZE',
    name: 'BLAZE',
    zhName: '烈焰・雷恩',
    role: 'HEAVY VANGUARD',
    color: '#f87171',
    accent: '#ef4444',
    sheet: 'p2_sheet',
    tagline: '前線重裝突擊手，擅長猛烈正面破陣',
  },
};

export const WEAPONS = {
  DEFAULT: {
    code: 'N',
    name: 'PULSE RIFLE',
    cooldown: 0.2,
    auto: false,
    speed: 310,
    damage: 1,
    color: '#fde047',
    coreColor: '#ffffff',
    radius: 2.8,
  },
  M: {
    code: 'M',
    name: 'MACHINE GUN',
    cooldown: 0.105,
    auto: true,
    speed: 345,
    damage: 1,
    color: '#fb923c',
    coreColor: '#fef08a',
    radius: 3.1,
  },
  R: {
    code: 'R',
    name: 'RAPID BOOST',
    cooldown: 0.125,
    auto: true,
    speed: 420,
    damage: 1.35,
    color: '#60a5fa',
    coreColor: '#e0f2fe',
    radius: 3.2,
  },
  S: {
    code: 'S',
    name: 'SPREAD SHOT',
    cooldown: 0.24,
    auto: true,
    speed: 300,
    damage: 1,
    color: '#ef4444',
    coreColor: '#fecaca',
    radius: 4.0,
  },
  L: {
    code: 'L',
    name: 'LASER BEAM',
    cooldown: 0.22,
    auto: true,
    speed: 470,
    damage: 2.4,
    pierce: true,
    color: '#22d3ee',
    coreColor: '#ecfeff',
    radius: 3.5,
  },
};

export const KEY_BINDINGS = {
  p1: {
    left: ['KeyA'],
    right: ['KeyD'],
    up: ['KeyW'],
    down: ['KeyS'],
    shoot: ['KeyJ', 'KeyF'],
    jump: ['KeyK', 'KeyG'],
  },
  p2: {
    left: ['ArrowLeft'],
    right: ['ArrowRight'],
    up: ['ArrowUp'],
    down: ['ArrowDown'],
    shoot: ['Comma', 'KeyI', 'Numpad1', 'KeyZ'],
    jump: ['Period', 'KeyO', 'Numpad2', 'KeyX'],
  },
};

export const PLAYER_FRAMES = {
  IDLE: 0,
  RUN_1: 1,
  RUN_2: 2,
  RUN_3: 3,
  AIM_UP: 4,
  AIM_DIAG: 5,
  PRONE: 6,
  JUMP: 7,
};

export const ENEMY_FRAMES = {
  RUNNER_1: 0,
  RUNNER_2: 1,
  SNIPER: 2,
  TURRET: 3,
  POD: 4,
  BARREL: 5,
  GROUND_TILE: 6,
  BRIDGE_TILE: 7,
};
