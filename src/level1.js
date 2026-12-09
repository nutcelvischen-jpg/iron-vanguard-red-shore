import { STAGE_WIDTH } from './config.js';

export function createLevel1Data() {
  // Platforms: oneWay=true lets players jump UP through from below and drop DOWN with Down+Jump
  const platforms = [
    // Opening Jungle Beachhead (0 .. 740)
    { id: 'g1', x: 0, y: 248, w: 145, h: 32, oneWay: false, type: 'ground' },
    // Shallow coastal water zone (wadeable)
    { id: 'w1', x: 145, y: 256, w: 280, h: 24, oneWay: false, type: 'water' },
    { id: 'g2', x: 425, y: 248, w: 325, h: 32, oneWay: false, type: 'ground' },

    // Jungle cliff ledges over beachhead
    { id: 'p1', x: 175, y: 206, w: 140, h: 16, oneWay: true, type: 'cliff' },
    { id: 'p2', x: 320, y: 168, w: 130, h: 16, oneWay: true, type: 'cliff' },
    { id: 'p3', x: 490, y: 204, w: 140, h: 16, oneWay: true, type: 'cliff' },
    { id: 'p4', x: 600, y: 164, w: 110, h: 16, oneWay: true, type: 'cliff' },

    // [CHASM + EXPLODING BRIDGE 1: x = 750 .. 1134]

    // Mid-Stage Outpost Ruins & Elevated Sniper Ridge (1134 .. 2010)
    { id: 'g3', x: 1134, y: 248, w: 876, h: 32, oneWay: false, type: 'ground' },
    { id: 'p5', x: 1210, y: 206, w: 150, h: 16, oneWay: true, type: 'cliff' },
    { id: 'p6', x: 1380, y: 166, w: 170, h: 16, oneWay: true, type: 'cliff' },
    { id: 'p7', x: 1580, y: 206, w: 150, h: 16, oneWay: true, type: 'cliff' },
    { id: 'p8', x: 1740, y: 164, w: 160, h: 16, oneWay: true, type: 'cliff' },
    { id: 'p9', x: 1875, y: 206, w: 115, h: 16, oneWay: true, type: 'cliff' },

    // [CHASM + EXPLODING BRIDGE 2: x = 2010 .. 2330]

    // Fortress Approach & Boss Arena (2330 .. 3050)
    { id: 'g4', x: 2330, y: 248, w: STAGE_WIDTH - 2330, h: 32, oneWay: false, type: 'ground' },
    { id: 'p10', x: 2400, y: 206, w: 130, h: 16, oneWay: true, type: 'cliff' },
    // Tactical platforms inside Boss arena (camera locks at 2570)
    { id: 'boss_p1', x: 2595, y: 206, w: 115, h: 16, oneWay: true, type: 'cliff' },
    { id: 'boss_p2', x: 2685, y: 166, w: 110, h: 16, oneWay: true, type: 'cliff' },
  ];

  // Two iconic exploding bridge runs
  const bridges = [];
  for (let i = 0; i < 6; i++) {
    bridges.push({
      id: `b1_${i}`,
      x: 750 + i * 64,
      y: 248,
      w: 64,
      h: 18,
      state: 'intact', // 'intact' | 'triggered' | 'destroyed'
      timer: 0.28,
    });
  }
  for (let i = 0; i < 5; i++) {
    bridges.push({
      id: `b2_${i}`,
      x: 2010 + i * 64,
      y: 248,
      w: 64,
      h: 18,
      state: 'intact',
      timer: 0.28,
    });
  }

  // Static enemies placed in the world (activate when near camera)
  const staticEnemies = [
    // Snipers
    { kind: 'sniper', x: 385, y: 168, dir: -1, hp: 2 },
    { kind: 'sniper', x: 655, y: 164, dir: -1, hp: 2 },
    { kind: 'sniper', x: 1465, y: 166, dir: -1, hp: 2 },
    { kind: 'sniper', x: 1825, y: 164, dir: -1, hp: 2 },
    { kind: 'sniper', x: 2465, y: 206, dir: -1, hp: 3 },

    // Armored Rotary Turrets
    { kind: 'turret', x: 560, y: 230, hp: 7 },
    { kind: 'turret', x: 1320, y: 230, hp: 8 },
    { kind: 'turret', x: 1690, y: 230, hp: 8 },
    { kind: 'turret', x: 2515, y: 230, hp: 9 },

    // Explosive Red Barrels (chain-explode and damage nearby enemies!)
    { kind: 'barrel', x: 515, y: 248, hp: 2 },
    { kind: 'barrel', x: 1275, y: 248, hp: 2 },
    { kind: 'barrel', x: 1640, y: 248, hp: 2 },
    { kind: 'barrel', x: 2385, y: 248, hp: 2 },
  ];

  // Triggered runner squads & weapon capsule pods as camera advances
  const triggers = [
    { x: 90, triggered: false, spawns: [{ kind: 'runner', offset: 495, y: 248, dir: -1 }] },
    { x: 240, triggered: false, spawns: [{ kind: 'pod', offset: -20, y: 78, dir: 1, drop: 'M' }] },
    {
      x: 340,
      triggered: false,
      spawns: [
        { kind: 'runner', offset: 500, y: 248, dir: -1 },
        { kind: 'runner', offset: 550, y: 248, dir: -1 },
      ],
    },
    { x: 660, triggered: false, spawns: [{ kind: 'pod', offset: 500, y: 84, dir: -1, drop: 'S' }] },
    {
      x: 860,
      triggered: false,
      spawns: [
        { kind: 'runner', offset: 510, y: 248, dir: -1 },
        { kind: 'runner', offset: 565, y: 248, dir: -1 },
      ],
    },
    {
      x: 1180,
      triggered: false,
      spawns: [
        { kind: 'runner', offset: 500, y: 248, dir: -1 },
        { kind: 'runner', offset: -25, y: 248, dir: 1 },
      ],
    },
    { x: 1390, triggered: false, spawns: [{ kind: 'pod', offset: -20, y: 76, dir: 1, drop: 'R' }] },
    {
      x: 1580,
      triggered: false,
      spawns: [
        { kind: 'runner', offset: 495, y: 248, dir: -1 },
        { kind: 'runner', offset: 545, y: 248, dir: -1 },
        { kind: 'runner', offset: 595, y: 248, dir: -1 },
      ],
    },
    { x: 1850, triggered: false, spawns: [{ kind: 'pod', offset: 500, y: 76, dir: -1, drop: 'L' }] },
    {
      x: 2080,
      triggered: false,
      spawns: [
        { kind: 'runner', offset: 500, y: 248, dir: -1 },
        { kind: 'runner', offset: 555, y: 248, dir: -1 },
      ],
    },
    {
      x: 2320,
      triggered: false,
      spawns: [
        { kind: 'runner', offset: 495, y: 248, dir: -1 },
        { kind: 'runner', offset: -25, y: 248, dir: 1 },
      ],
    },
  ];

  return { platforms, bridges, staticEnemies, triggers };
}
