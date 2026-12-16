// BRANN — the Cinder Duelist. Balanced all-rounder with a heated falchion.
// This file is the reference implementation for character authors.

const palette = {
  o: '#1b1120', // outline
  s: '#f4c095', S: '#cc8a63', // skin / shade
  h: '#ff7b1c', H: '#ffc93c', d: '#c23b22', // ember hair: base / tip / dark
  a: '#565c7a', A: '#383b55', i: '#8e95b8', // ash armour: base / shade / highlight
  t: '#ff9f1c', // ember trim
  r: '#d7263d', R: '#8c1c2f', // scarf
  k: '#4b3f63', K: '#2f2740', // trousers
  b: '#7a4b3a', B: '#4d2d28', // boots & gloves
  w: '#eef1f8', W: '#ffffff', // blade steel / sparkle
  g: '#ffb238', G: '#ff6a00', // heated edge
  y: '#d9a441', // hilt brass
  e: '#1b1120', // eye
};

const head = {
  at: [5, 10],
  frames: {
    idle: [
      '....d.hH....',
      '..dhhhHhHh..',
      '.dhhhHhhhhh.',
      'dhhhhhhhhhhh',
      'dhhhhsssshh.',
      '.dhhsssssss.',
      'ddhSssWesss.',
      '.dhSsssssss.',
      '..dSsssssss.',
      '...SSssss...',
      '....SSss....',
    ],
    atk: [
      '....d.hH....',
      '..dhhhHhHh..',
      '.dhhhHhhhhh.',
      'dhhhhhhhhhhh',
      'dhhhhsssshh.',
      '.dhhsseesss.',
      'ddhSssWesss.',
      '.dhSsssssss.',
      '..dSsssooss.',
      '...SSssoo...',
      '....SSss....',
    ],
    hurt: [
      '....d.hH....',
      '..dhhhHhHh..',
      '.dhhhHhhhhh.',
      'dhhhhhhhhhhh',
      'dhhhhsssshh.',
      '.dhhsssssss.',
      'ddhSsseesss.',
      '.dhSsssssss.',
      '..dSssoooss.',
      '...SSsooo...',
      '....SSss....',
    ],
  },
};

const torso = {
  hip: [4, 9], neck: [5, 1], shF: [7, 3], shB: [2, 3], lgF: [6, 9], lgB: [3, 9],
  grid: [
    '...rrrrr..',
    '..rRrrrrr.',
    '.AaaRRria.',
    '.Aaaaaaia.',
    '.Aaatiaaa.',
    '..Aattaa..',
    '..Aaaaaa..',
    '..yytyyy..',
    '..kKkkkk..',
    '..kK.kkk..',
  ],
};

const rig = {
  hipH: 18,
  torso, head,
  armF: { len: [6, 6], w: [3, 3], col: ['a', 'a'], sh: ['A', 'A'], hi: ['i', null], hand: { d: 3, col: 'b', sh: 'B' } },
  legF: { len: [8, 8], w: [4, 3], col: ['k', 'b'], sh: ['K', 'B'], foot: { len: 4, d: 3, col: 'b', sh: 'B' } },
  weapon: {
    hand: 'F', len: 17, rest: 55,
    draw(L, hx, hy, ang) {
      const r = (ang * Math.PI) / 180;
      const dx = Math.sin(r), dy = -Math.cos(r);
      const nx = -dy, ny = dx; // edge side
      // guard
      L.line(hx + dx * 2 - nx * 2, hy + dy * 2 - ny * 2, hx + dx * 2 + nx * 2, hy + dy * 2 + ny * 2, 'y', 1);
      // blade body, widening toward the tip like a falchion
      L.taper(hx + dx * 3, hy + dy * 3, hx + dx * 14, hy + dy * 14, 'w', 2, 3);
      L.line(hx + dx * 14, hy + dy * 14, hx + dx * 17, hy + dy * 17, 'w', 1);
      // heated cutting edge
      L.line(hx + dx * 4 + nx * 1.4, hy + dy * 4 + ny * 1.4, hx + dx * 15 + nx * 1.6, hy + dy * 15 + ny * 1.6, 'g', 1);
      L.px(hx + dx * 16 + nx, hy + dy * 16 + ny, 'G');
      // grip
      L.line(hx - dx * 1, hy - dy * 1, hx + dx * 1, hy + dy * 1, 'y', 1);
    },
  },
  extras: [
    {
      name: 'scarf', z: 'back',
      draw(L, j, p) {
        const a = ((p.extra && p.extra.scarf) !== undefined ? p.extra.scarf : -50) * Math.PI / 180;
        const x0 = j.neck[0] - 3, y0 = j.neck[1] - 1;
        const mx = x0 + Math.sin(a) * 6, my = y0 - Math.cos(a) * 6;
        const a2 = a - 0.35;
        const ex = mx + Math.sin(a2) * 6, ey = my - Math.cos(a2) * 6;
        L.taper(x0, y0, mx, my, 'r', 3, 3);
        L.taper(mx, my, ex, ey, 'r', 3, 2);
        L.shade('r', 'R');
      },
    },
  ],
  stand: {
    hip: [0, -1], lean: 6,
    armF: [20, 62], armB: [-28, 48],
    legF: { to: [4, 0] }, legB: { to: [-4, 0] },
    extra: { scarf: -50 },
  },
};


// ---------------------------------------------------------------------------
// Animations. Keys carry forward; STAND / AIR are full poses used to return
// to neutral at the end of a move.

const STAND = {
  hip: [0, -1], lean: 6, head: [0, 0], headFrame: 'idle', headFlip: false, rot: 0,
  armF: [20, 62], armB: [-28, 48], legF: { to: [4, 0] }, legB: { to: [-4, 0] },
  weapon: 55, extra: { scarf: -50 },
};
const AIR = {
  hip: [0, 1], lean: 4, head: [0, 0], headFrame: 'idle', headFlip: false, rot: 0,
  armF: [40, 60], armB: [-60, 40], legF: [25, -35], legB: [-20, -25],
  weapon: 55, extra: { scarf: -120 },
};

const anims = {
  // --- flavour overrides of base animations
  idle: {
    loop: true, dur: 64, step: 8, keys: [
      { t: 0, ...STAND },
      { t: 32, ease: 'io', hip: [0, -2], armF: [23, 66], armB: [-30, 52], extra: { scarf: -44 } },
      { t: 64, ease: 'io', ...STAND },
    ],
  },
  win: {
    loop: true, dur: 48, step: 6, keys: [
      { t: 0, ...STAND, headFrame: 'atk', lean: -2, armF: [150, 20], weapon: 20, armB: [-40, 80], extra: { scarf: -70 } },
      { t: 24, ease: 'io', armF: [162, 12], hip: [0, 0], extra: { scarf: -90 } },
      { t: 48, ease: 'io', armF: [150, 20], hip: [0, -1], extra: { scarf: -70 } },
    ],
  },
  taunt: {
    dur: 64, keys: [
      { t: 0, ...STAND },
      { t: 10, ease: 'out', headFrame: 'atk', lean: -4, armF: [95, 5], weapon: 85 },
      { t: 26, ease: 'io', armF: [100, 0], weapon: 110, extra: { scarf: -80 } },
      { t: 46, armF: [95, 5], weapon: 85 },
      { t: 64, ease: 'io', ...STAND },
    ],
  },

  // --- ground normals
  jab: {
    dur: 17, keys: [
      { t: 0, ...STAND },
      { t: 2, headFrame: 'atk', armF: [-20, 95], weapon: 70 },
      { t: 4, ease: 'in', armF: [75, 10], weapon: 5, lean: 14, hip: [2, -2] },
      { t: 8, armF: [95, 5], weapon: 15 },
      { t: 17, ease: 'io', ...STAND },
    ],
  },
  jab2: {
    dur: 24, keys: [
      { t: 0, ...STAND, headFrame: 'atk', armF: [95, 5], weapon: 15, lean: 14, hip: [2, -2] },
      { t: 4, armF: [40, 20], weapon: -20, lean: 18 },
      { t: 6, ease: 'in', armF: [130, 20], weapon: 20, lean: 2, hip: [2, 0] },
      { t: 12, armF: [150, 15], weapon: 30 },
      { t: 24, ease: 'io', ...STAND },
    ],
  },
  ftilt: {
    dur: 30, keys: [
      { t: 0, ...STAND },
      { t: 4, headFrame: 'atk', lean: -2, armF: [-60, 50], weapon: -80, extra: { scarf: -30 } },
      { t: 8, ease: 'in', armF: [70, 15], weapon: 5, lean: 18, hip: [3, -2], legF: { to: [8, 0] }, extra: { scarf: -85 } },
      { t: 10, armF: [120, 15], weapon: 25 },
      { t: 16, armF: [128, 15] },
      { t: 30, ease: 'io', ...STAND },
    ],
  },
  utilt: {
    dur: 30, keys: [
      { t: 0, ...STAND },
      { t: 4, headFrame: 'atk', armF: [60, 20], weapon: 0, lean: 10 },
      { t: 8, ease: 'in', armF: [150, 10], weapon: 20, lean: -2, hip: [0, 0] },
      { t: 10, armF: [205, 10], weapon: 30, lean: -8 },
      { t: 16, armF: [215, 10] },
      { t: 30, ease: 'io', ...STAND },
    ],
  },
  dtilt: {
    dur: 26, keys: [
      { t: 0, ...STAND, hip: [0, -6], lean: 20, armF: [20, 40], weapon: 20 },
      { t: 4, headFrame: 'atk', armF: [5, 50], weapon: 10 },
      { t: 6, ease: 'in', armF: [50, 10], weapon: 30, hip: [2, -7], lean: 24, legF: { to: [7, 0] } },
      { t: 10, armF: [72, 10], weapon: 32 },
      { t: 26, ease: 'io', ...STAND },
    ],
  },
  dash: {
    dur: 36, keys: [
      { t: 0, ...STAND, headFrame: 'atk', lean: 24, hip: [2, -3], armF: [-30, 60], weapon: 60, extra: { scarf: -95 } },
      { t: 6, ease: 'in', lean: 28, hip: [5, -4], armF: [88, 2], weapon: 0, legF: { to: [9, 0] }, legB: { to: [-8, 0] } },
      { t: 18, lean: 26 },
      { t: 36, ease: 'io', ...STAND },
    ],
  },

  // --- strong attacks
  fstrong: {
    dur: 50, keys: [
      { t: 0, ...STAND },
      { t: 8, ease: 'out', headFrame: 'atk', lean: -14, hip: [-2, 0], armF: [170, 25], armB: [120, 60], weapon: 30, extra: { scarf: -20 } },
      { t: 12, armF: [140, 20], weapon: 10, lean: 6 },
      { t: 14, ease: 'in', lean: 26, hip: [4, -4], armF: [62, 10], armB: [30, 60], weapon: 18, legF: { to: [10, 0] }, extra: { scarf: -100 } },
      { t: 16, armF: [36, 10], weapon: 14 },
      { t: 30, lean: 24 },
      { t: 50, ease: 'io', ...STAND },
    ],
  },
  ustrong: {
    dur: 46, keys: [
      { t: 0, ...STAND },
      { t: 6, ease: 'out', headFrame: 'atk', hip: [0, -6], lean: 16, armF: [-30, 40], weapon: -30 },
      { t: 10, ease: 'in', hip: [0, 2], lean: -4, armF: [176, 4], weapon: 6, legF: { to: [3, 0] }, legB: { to: [-3, 0] }, extra: { scarf: -15 } },
      { t: 20, armF: [180, 2] },
      { t: 46, ease: 'io', ...STAND },
    ],
  },
  dstrong: {
    dur: 48, keys: [
      { t: 0, ...STAND },
      { t: 6, ease: 'out', headFrame: 'atk', hip: [0, -5], lean: 10, armF: [-20, 40], weapon: -10 },
      { t: 10, ease: 'in', armF: [58, 6], weapon: 26, hip: [1, -7], lean: 20, legF: { to: [7, 0] } },
      { t: 13, armF: [70, 6] },
      { t: 18, ease: 'in', armF: [-78, -8], weapon: -4, lean: -6, hip: [-1, -6], headFlip: true, extra: { scarf: 40 } },
      { t: 24, armF: [-88, -8] },
      { t: 34, headFlip: false },
      { t: 48, ease: 'io', ...STAND },
    ],
  },

  // --- aerials
  nair: {
    dur: 34, keys: [
      { t: 0, ...AIR, headFrame: 'atk', legF: [60, -80], legB: [30, -60], armF: [88, 2], weapon: 2 },
      { t: 6, rot: 0 },
      { t: 24, rot: 360 },
      { t: 34, ease: 'io', ...AIR, rot: 360 },
    ],
  },
  fair: {
    dur: 34, keys: [
      { t: 0, ...AIR },
      { t: 5, headFrame: 'atk', armF: [165, 20], weapon: 25, lean: -6 },
      { t: 8, ease: 'in', armF: [62, 10], weapon: 0, lean: 18 },
      { t: 11, armF: [18, 8], weapon: -8 },
      { t: 18, armF: [10, 10] },
      { t: 34, ease: 'io', ...AIR },
    ],
  },
  bair: {
    dur: 30, keys: [
      { t: 0, ...AIR },
      { t: 5, headFrame: 'atk', headFlip: true, lean: -8, armF: [-40, -30], weapon: -10, extra: { scarf: 30 } },
      { t: 7, ease: 'in', armF: [-88, -2], weapon: 0, lean: -14, legF: [50, -40] },
      { t: 13, armF: [-90, 0] },
      { t: 22, headFlip: false },
      { t: 30, ease: 'io', ...AIR },
    ],
  },
  uair: {
    dur: 30, keys: [
      { t: 0, ...AIR },
      { t: 4, headFrame: 'atk', armF: [100, 10], weapon: 10 },
      { t: 8, ease: 'in', armF: [178, 4], weapon: 8, lean: -4 },
      { t: 11, armF: [236, 6], weapon: 14 },
      { t: 16, armF: [246, 6] },
      { t: 30, ease: 'io', ...AIR },
    ],
  },
  dair: {
    dur: 40, keys: [
      { t: 0, ...AIR },
      { t: 6, headFrame: 'atk', armF: [150, 30], weapon: 20, legF: [60, -90], legB: [40, -80] },
      { t: 10, ease: 'in', armF: [14, -8], weapon: -6, lean: 12 },
      { t: 26, armF: [10, -6] },
      { t: 40, ease: 'io', ...AIR },
    ],
  },

  // --- specials
  nspecial: {
    dur: 40, keys: [
      { t: 0, ...STAND },
      { t: 8, ease: 'out', headFrame: 'atk', lean: -8, armF: [-70, 40], weapon: -70, extra: { scarf: -25 } },
      { t: 14, ease: 'in', armF: [80, 10], weapon: 10, lean: 20, hip: [3, -2], extra: { scarf: -90 } },
      { t: 17, armF: [125, 12], weapon: 25 },
      { t: 26, armF: [130, 12] },
      { t: 40, ease: 'io', ...STAND },
    ],
  },
  sspecial: {
    dur: 44, keys: [
      { t: 0, ...STAND },
      { t: 8, ease: 'out', headFrame: 'atk', lean: 20, hip: [-3, -5], armF: [-50, 70], weapon: 70, legF: { to: [6, 0] }, legB: { to: [-7, 0] } },
      { t: 10, ease: 'in', lean: 34, hip: [5, -4], armF: [86, 2], weapon: 2, legF: [70, -30], legB: [-40, -10], extra: { scarf: -92 } },
      { t: 24, lean: 30 },
      { t: 44, ease: 'io', ...STAND },
    ],
  },
  uspecial: {
    dur: 46, keys: [
      { t: 0, ...STAND, hip: [0, -5], lean: 14, armF: [-20, 30], weapon: -20, headFrame: 'atk' },
      { t: 6, ease: 'in', hip: [0, 2], lean: 0, armF: [150, 10], weapon: 20, legF: [30, -50], legB: [-10, -30], rot: 0, extra: { scarf: -160 } },
      { t: 22, rot: 720 },
      { t: 26, armF: [176, 4], weapon: 6, rot: 720 },
      { t: 46, ease: 'io', ...AIR, rot: 720 },
    ],
  },
  dspecial: {
    dur: 40, keys: [
      { t: 0, ...STAND },
      { t: 4, ease: 'out', headFrame: 'atk', lean: -4, hip: [-1, -2], armF: [70, 80], weapon: 60, armB: [60, 90] },
      { t: 26, armF: [72, 82] },
      { t: 40, ease: 'io', ...STAND },
    ],
  },
  counterhit: {
    dur: 36, keys: [
      { t: 0, ...STAND, headFrame: 'atk', lean: -10, armF: [-70, 40], weapon: -70 },
      { t: 5, ease: 'in', armF: [75, 10], weapon: 5, lean: 24, hip: [5, -3], legF: { to: [10, 0] }, extra: { scarf: -95 } },
      { t: 8, armF: [130, 12], weapon: 25 },
      { t: 20, armF: [136, 12] },
      { t: 36, ease: 'io', ...STAND },
    ],
  },
};

// ---------------------------------------------------------------------------
// Moves. Frame numbers are game frames (60/s). Hitboxes attached with `at`
// follow the animated joint; angles: 0 = forward, 90 = up, 180 = back, 270 = down.

const SLASH = { element: 'slash' };
const TRAIL = (start, end) => ({ tip: 'wTip', base: 'wBase', col: 'g', start, end });

const moves = {
  jab: {
    anim: 'jab', total: 17, sfx: { 3: 'swingS' }, trail: TRAIL(2, 8),
    next: { from: 8, move: 'jab2' },
    hitboxes: [
      { start: 4, end: 6, at: 'wTip', r: 5, dmg: 3, angle: 65, bkb: 1.6, kbg: 0.4, ...SLASH },
      { start: 4, end: 6, at: 'wMid', r: 5, dmg: 3, angle: 65, bkb: 1.6, kbg: 0.4, ...SLASH },
    ],
  },
  jab2: {
    anim: 'jab2', total: 24, sfx: { 4: 'swingS' }, trail: TRAIL(4, 12),
    hitboxes: [
      { start: 5, end: 8, at: 'wTip', r: 6, dmg: 5, angle: 52, bkb: 2.8, kbg: 1.6, ...SLASH },
      { start: 5, end: 8, at: 'wMid', r: 5, dmg: 5, angle: 52, bkb: 2.8, kbg: 1.6, ...SLASH },
    ],
  },
  ftilt: {
    anim: 'ftilt', total: 30, sfx: { 6: 'swingM' }, trail: TRAIL(4, 12),
    hitboxes: [
      { start: 7, end: 10, at: 'wTip', r: 6, dmg: 9, angle: 38, bkb: 2.7, kbg: 2.5, ...SLASH },
      { start: 7, end: 10, at: 'wMid', r: 6, dmg: 8, angle: 38, bkb: 2.6, kbg: 2.3, ...SLASH },
    ],
  },
  utilt: {
    anim: 'utilt', total: 30, sfx: { 5: 'swingM' }, trail: TRAIL(4, 12),
    hitboxes: [
      { start: 6, end: 10, at: 'wTip', r: 6, dmg: 8, angle: 86, bkb: 2.9, kbg: 2.2, ...SLASH },
      { start: 6, end: 10, at: 'wMid', r: 6, dmg: 7, angle: 86, bkb: 2.8, kbg: 2.0, ...SLASH },
    ],
  },
  dtilt: {
    anim: 'dtilt', total: 26, sfx: { 5: 'swingS' }, trail: TRAIL(4, 10),
    hitboxes: [
      { start: 6, end: 9, at: 'wTip', r: 5, dmg: 7, angle: 76, bkb: 2.6, kbg: 1.5, ...SLASH },
      { start: 6, end: 9, at: 'wMid', r: 5, dmg: 6, angle: 76, bkb: 2.6, kbg: 1.5, ...SLASH },
    ],
  },
  dash: {
    anim: 'dash', total: 36, sfx: { 5: 'swingM' }, friction: 0.5,
    vel: [{ f: 1, vx: 3.2 }, { from: 6, to: 12, vx: 3.0 }],
    hitboxes: [
      { start: 7, end: 14, at: 'wTip', r: 6, dmg: 10, angle: 48, bkb: 3.0, kbg: 2.2, ...SLASH },
      { start: 7, end: 14, at: 'wMid', r: 6, dmg: 9, angle: 48, bkb: 3.0, kbg: 2.0, ...SLASH },
    ],
  },
  fstrong: {
    anim: 'fstrong', total: 50, charge: { frame: 8, max: 60, mult: 0.4 }, sfx: { 12: 'swingL' }, trail: TRAIL(11, 18),
    events: { 16: (f) => { f.fx('brann:burst', { x: 22, y: 4 }); f.sfx('explode', 0.6); } },
    hitboxes: [
      { start: 13, end: 17, at: 'wTip', r: 8, dmg: 17, angle: 40, bkb: 3.4, kbg: 6.4, element: 'fire' },
      { start: 13, end: 17, at: 'wMid', r: 7, dmg: 15, angle: 40, bkb: 3.2, kbg: 5.9, element: 'fire' },
    ],
  },
  ustrong: {
    anim: 'ustrong', total: 46, charge: { frame: 6, max: 60, mult: 0.4 }, sfx: { 9: 'swingL' }, trail: TRAIL(7, 14),
    hitboxes: [
      { start: 10, end: 15, at: 'wTip', r: 7, dmg: 15, angle: 88, bkb: 3.3, kbg: 5.6, element: 'fire' },
      { start: 10, end: 15, at: 'wMid', r: 7, dmg: 13, angle: 88, bkb: 3.1, kbg: 5.2, element: 'fire' },
      { start: 9, end: 11, at: 'shF', r: 6, dmg: 11, angle: 88, bkb: 3.0, kbg: 4.2, ...SLASH },
    ],
  },
  dstrong: {
    anim: 'dstrong', total: 48, charge: { frame: 6, max: 60, mult: 0.4 }, sfx: { 8: 'swingM', 16: 'swingL' },
    hitboxes: [
      { start: 9, end: 12, at: 'wTip', r: 7, dmg: 13, angle: 30, bkb: 3.2, kbg: 5.2, ...SLASH },
      { start: 9, end: 12, at: 'wMid', r: 6, dmg: 12, angle: 30, bkb: 3.2, kbg: 4.2, ...SLASH },
      { start: 17, end: 20, at: 'wTip', r: 7, dmg: 14, angle: 150, bkb: 3.3, kbg: 5.4, ...SLASH },
      { start: 17, end: 20, at: 'wMid', r: 6, dmg: 13, angle: 150, bkb: 3.3, kbg: 4.4, ...SLASH },
    ],
  },

  nair: {
    anim: 'nair', total: 34, landLag: 7, autocancel: [4, 26], sfx: { 6: 'swingM' },
    hitboxes: [
      { start: 6, end: 24, at: 'wTip', r: 6, dmg: 7, angle: 50, bkb: 2.6, kbg: 2.0, dir: 'away', ...SLASH },
      { start: 6, end: 24, at: 'chest', r: 9, dmg: 5, angle: 50, bkb: 2.4, kbg: 1.6, dir: 'away' },
    ],
  },
  fair: {
    anim: 'fair', total: 34, landLag: 10, autocancel: [4, 22], sfx: { 6: 'swingM' }, trail: TRAIL(5, 12),
    hitboxes: [
      { start: 7, end: 11, at: 'wTip', r: 6, dmg: 10, angle: 42, bkb: 2.8, kbg: 3.6, ...SLASH },
      { start: 7, end: 11, at: 'wMid', r: 6, dmg: 9, angle: 42, bkb: 2.7, kbg: 2.8, ...SLASH },
    ],
  },
  bair: {
    anim: 'bair', total: 30, landLag: 9, autocancel: [3, 20], sfx: { 6: 'swingM' },
    hitboxes: [
      { start: 7, end: 11, at: 'wTip', r: 6, dmg: 11, angle: 142, bkb: 3.0, kbg: 4.2, ...SLASH },
      { start: 7, end: 11, at: 'wMid', r: 5, dmg: 9, angle: 142, bkb: 2.8, kbg: 3.0, ...SLASH },
    ],
  },
  uair: {
    anim: 'uair', total: 30, landLag: 7, autocancel: [3, 20], sfx: { 5: 'swingM' }, trail: TRAIL(4, 12),
    hitboxes: [
      { start: 6, end: 11, at: 'wTip', r: 6, dmg: 8, angle: 80, bkb: 2.6, kbg: 2.6, ...SLASH },
      { start: 6, end: 11, at: 'wMid', r: 6, dmg: 7, angle: 80, bkb: 2.5, kbg: 2.4, ...SLASH },
    ],
  },
  dair: {
    anim: 'dair', total: 40, landLag: 14, autocancel: [5, 30], sfx: { 9: 'swingM' },
    hitboxes: [
      { start: 10, end: 12, at: 'wTip', r: 6, dmg: 12, angle: 270, bkb: 2.4, kbg: 3.4, ...SLASH },
      { start: 13, end: 24, at: 'wTip', r: 5, dmg: 8, angle: 70, bkb: 2.4, kbg: 1.8, ...SLASH },
      { start: 10, end: 24, at: 'wMid', r: 5, dmg: 7, angle: 70, bkb: 2.4, kbg: 1.8, ...SLASH },
    ],
  },

  // Cinder Wave — a flying crescent of flame.
  nspecial: {
    anim: 'nspecial', total: 40, sfx: { 13: 'swingM', 15: 'shoot' }, trail: TRAIL(9, 18),
    events: { 15: (f) => f.shoot('wave', { x: 16, y: 20, vx: 4.4 }) },
    ai: { type: 'projectile', range: [50, 230] },
  },
  // Flash Lunge — a burning dash that carries through the air.
  sspecial: {
    anim: 'sspecial', total: 44, limit: 1, friction: 0.4, edgeSlide: true,
    gravity: (f) => (f < 24 ? 0 : 1), noDrift: true, sfx: { 10: 'dash', 11: 'swingL' },
    vel: [{ from: 0, to: 9, vx: 0, vy: 0 }, { from: 10, to: 22, vx: 6.2, vy: 0 }, { f: 23, vx: 2 }],
    onFrame: (f, w, t) => { if (t >= 10 && t <= 22 && t % 3 === 0) f.fx('brann:ember', { x: -6, y: 16 }); },
    hitboxes: [
      { start: 10, end: 22, at: 'wTip', r: 7, dmg: 11, angle: 40, bkb: 3.2, kbg: 2.8, element: 'fire' },
      { start: 10, end: 22, at: 'chest', r: 7, dmg: 9, angle: 40, bkb: 3.0, kbg: 2.4, element: 'fire' },
    ],
    ai: { type: 'rush', range: [30, 110], recovery: 'side' },
  },
  // Rising Ember — spinning ascent; the last hit launches.
  uspecial: {
    anim: 'uspecial', total: 46, limit: 1, helpless: true, ledgeSnap: 12, drift: 0.6,
    gravity: (f) => (f < 6 ? 0.2 : f < 22 ? 0.35 : 1), sfx: { 5: 'swingL' },
    vel: [{ f: 6, vx: 1.4, vy: 8.6 }],
    onFrame: (f, w, t) => { if (t >= 6 && t <= 22 && t % 4 === 0) f.fx('brann:ember', { x: 0, y: 10 }); },
    hitboxes: [
      { start: 6, end: 21, at: 'chest', r: 13, dmg: 2, angle: 88, fixed: 3.4, rehit: 5, group: 0, element: 'fire', selfLag: 1, hitlag: 0.5 },
      { start: 22, end: 26, at: 'wTip', r: 9, dmg: 5, angle: 72, bkb: 3.6, kbg: 2.6, group: 1, element: 'fire' },
      { start: 22, end: 26, at: 'chest', r: 10, dmg: 5, angle: 72, bkb: 3.6, kbg: 2.6, group: 1, element: 'fire' },
    ],
    ai: { type: 'recovery' },
  },
  // Kindle Guard — parry stance; answers a blocked hit with a burning cut.
  dspecial: {
    anim: 'dspecial', total: 40, counter: { start: 5, end: 24, mult: 1.3, min: 9, move: 'counterhit' },
    events: { 5: (f) => { f.flash = 6; f.sfx('charge', 0.5); } },
    ai: { type: 'counter' },
  },
  counterhit: {
    anim: 'counterhit', total: 36, special: true, sfx: { 4: 'swingL' }, trail: TRAIL(2, 10),
    invuln: [{ start: 0, end: 7 }],
    hitboxes: [
      { start: 5, end: 9, at: 'wTip', r: 8, dmg: (f) => f.counterDmg || 9, angle: 42, bkb: 3.6, kbg: 4.2, element: 'fire' },
      { start: 5, end: 9, at: 'wMid', r: 8, dmg: (f) => f.counterDmg || 9, angle: 42, bkb: 3.6, kbg: 4.2, element: 'fire' },
    ],
  },
};

// ---------------------------------------------------------------------------
// Projectiles and character effects. Sprites are drawn procedurally into a
// small Layer whose origin is the sprite centre (x forward, y up).

const projectiles = {
  wave: {
    r: 7, life: 52, collide: 'die',
    hit: { dmg: 6, angle: 50, bkb: 2.3, kbg: 1.3, element: 'fire' },
    sprite: {
      size: [18, 22], frames: 3, fps: 10,
      draw(L, i) {
        const w = [0, 1, 0][i];
        L.ellipse(0, 0, 6, 10 - w, 'G');
        L.ellipse(-3, 0, 6, 9 - w, '#00000000');
        // carve the crescent by erasing the back half
        for (let y = -11; y <= 11; y++) for (let x = -9; x <= 9; x++) {
          const inOuter = (x * x) / 36 + (y * y) / ((10 - w) * (10 - w)) <= 1;
          const inInner = ((x + 3) * (x + 3)) / 30 + (y * y) / ((9 - w) * (9 - w)) <= 1;
          if (inOuter && !inInner) L.px(x, y, x >= 4 ? 'H' : 'g'); else L.erase(x, y);
        }
        L.px(5, i - 1, 'W'); L.px(5, i, 'W');
      },
      outline: 'd',
    },
    onDeath: (p, w) => w.emit({ type: 'fx', name: 'hit', x: p.x, y: p.y, dir: p.facing, size: 0, element: 'fire' }),
  },
};

const fx = {
  burst: {
    size: [26, 26], frames: 5, fps: 15,
    draw(L, i) {
      const r = [4, 8, 11, 12, 12][i];
      if (i < 4) { L.disc(0, 0, r, i < 2 ? 'H' : 'g'); if (i > 0) L.disc(0, 0, r - 3, i < 3 ? 'W' : 'G'); }
      if (i >= 2) L.disc(0, 0, [0, 0, 4, 8, 11][i], '#00000000');
      if (i >= 2) for (let y = -13; y <= 13; y++) for (let x = -13; x <= 13; x++) { if (x * x + y * y <= [0, 0, 16, 64, 121][i]) L.erase(x, y); }
      for (let k = 0; k < 6; k++) {
        const a = k * 1.05 + 0.3, d = r + 1;
        L.px(Math.cos(a) * d, Math.sin(a) * d, 'H');
      }
    },
    outline: false,
  },
  ember: {
    size: [9, 11], frames: 5, fps: 15,
    draw(L, i) {
      const h = [4, 4, 3, 2, 1][i];
      L.ellipse(0, i, 2.2 - i * 0.35, h, i < 3 ? 'G' : 'd');
      if (i < 3) L.ellipse(0, i - 1, 1.2, h * 0.5, 'g');
      if (i < 2) L.px(0, i - 1, 'H');
    },
    outline: false,
  },
};


// ---------------------------------------------------------------------------
// Portrait: 48x48 bust, origin bottom-centre (x right, y up), light from the
// upper left. Drawn back to front; the silhouette gets one outline pass.
function portrait(L, pal) {
  // falchion resting on the right shoulder (behind the head)
  L.taper(6, 2, 21, 40, 'w', 3, 4);
  L.line(9, 2, 23, 39, 'W', 1);
  L.line(4, 3, 19, 41, 'g', 1);
  L.px(21, 42, 'G'); L.px(20, 43, 'g');
  // scarf tail streaming behind
  L.poly([[-10, 18], [-24, 22], [-23, 15], [-19, 13], [-12, 13]], 'r');
  L.poly([[-17, 19], [-24, 22], [-22, 17]], 'R');
  // shoulders / armour
  L.ellipse(0, 3, 21, 11, 'a');
  L.ellipse(-14, 10, 8, 6, 'a'); L.ellipse(14, 9, 8, 6, 'a');
  L.ellipse(-15, 12, 5, 2, 'i'); L.ellipse(13, 11, 5, 2, 'i');
  L.rect(-21, 0, 21, 2, 'A');
  L.ellipse(-14, 6, 7, 2, 'A'); L.ellipse(14, 5, 7, 2, 'A');
  L.line(-6, 8, -4, 0, 'A', 1); L.line(6, 8, 4, 0, 'A', 1);
  L.rect(-3, 2, 3, 9, 'a'); L.line(-1, 9, -1, 2, 't', 1); L.px(-1, 5, 'H');
  // neck
  L.rect(-3, 13, 4, 20, 'S');
  // scarf wrap
  L.ellipse(0, 15, 11, 4, 'r');
  L.line(-10, 14, 10, 14, 'R', 1); L.line(-8, 17, 6, 18, 'r', 1);
  L.px(-6, 16, 'R'); L.px(2, 13, 'R'); L.px(7, 15, 'R');
  // face
  L.ellipse(1, 28, 9, 10, 's');
  L.poly([[-6, 22], [-2, 19], [4, 19], [8, 23], [8, 20], [3, 17], [-3, 18]], 's');
  L.poly([[-7, 30], [-7, 22], [-3, 19], [-4, 25]], 'S');
  L.rect(2, 18, 6, 18, 'S');
  // ear
  L.ellipse(-7, 27, 2, 3, 's'); L.px(-7, 27, 'S'); L.px(-7, 26, 'S');
  // hair: back mass and flame spikes
  L.ellipse(-2, 35, 10, 7, 'h');
  const spikes = [
    [[-12, 32], [-21, 40], [-9, 38]], [[-10, 37], [-17, 47], [-5, 41]], [[-5, 40], [-6, 47], [1, 41]],
    [[0, 41], [6, 47], [5, 39]], [[4, 39], [13, 44], [8, 35]], [[8, 36], [14, 35], [9, 31]],
    [[-11, 29], [-16, 31], [-10, 33]],
  ];
  for (const t of spikes) L.poly(t, 'h');
  // tips and dark roots
  L.px(-20, 40, 'H'); L.px(-19, 40, 'H'); L.px(-16, 46, 'H'); L.px(-15, 45, 'H'); L.px(-6, 46, 'H'); L.px(5, 46, 'H'); L.px(6, 45, 'H'); L.px(12, 43, 'H');
  L.line(-9, 39, -3, 43, 'H', 1); L.line(-4, 42, 3, 44, 'H', 1);
  L.line(-11, 31, -6, 30, 'd', 1); L.line(-12, 34, -8, 36, 'd', 1); L.px(-3, 38, 'd'); L.px(2, 39, 'd');
  // strand shading
  L.line(-14, 38, -8, 34, 'd', 1); L.line(-6, 43, -4, 37, 'd', 1); L.line(6, 41, 4, 36, 'd', 1);
  // fringe over the brow
  L.poly([[-4, 34], [9, 35], [9, 31], [5, 33], [3, 30], [0, 33], [-3, 31]], 'h');
  L.px(8, 31, 'H'); L.px(3, 31, 'd');
  // brows, eyes, nose, mouth (facing right)
  L.line(-1, 29, 3, 30, 'd', 1); L.line(6, 30, 9, 29, 'd', 1);
  L.rect(0, 25, 3, 27, 'W'); L.rect(2, 25, 3, 27, 'e'); L.px(2, 27, 'W');
  L.rect(6, 25, 8, 27, 'W'); L.rect(7, 25, 8, 27, 'e'); L.px(7, 27, 'W');
  L.px(2, 28, 'S'); L.px(6, 28, 'S');
  L.px(9, 24, 's'); L.px(8, 23, 'S'); L.px(9, 25, 's');
  L.line(3, 21, 7, 21, 'S', 1); L.px(8, 22, 'S'); L.px(4, 20, 's');
  // cheek warmth and highlight
  L.px(-1, 24, 'S'); L.px(0, 31, '#ffe2c4'); L.px(-1, 30, '#ffe2c4');
  L.buf.outline(pal.o);
}

export default {
  id: 'brann',
  name: 'Brann',
  title: 'The Cinder Duelist',
  blurb: 'A wandering swordsman whose falchion never cools. Honest, sturdy and good at everything.',
  difficulty: 1,
  palette,
  portrait,
  portraitBg: ['#5a3a6b', '#22142e'],
  alts: [
    { h: '#3fb7ff', H: '#c7f0ff', d: '#1c5fc2', r: '#2a9d8f', R: '#1b5e57', t: '#58e0ff', g: '#7ae7ff', G: '#2aa9ff' },
    { h: '#e9e4f5', H: '#ffffff', d: '#8d86a8', a: '#3a2a3f', A: '#241827', i: '#6b4a72', r: '#f2c14e', R: '#b07d1c' },
    { h: '#7bd651', H: '#d8ff8a', d: '#2f7d32', r: '#6a3fb5', R: '#3e2470', a: '#6b5a48', A: '#463a2e', i: '#9c8a74', t: '#b7ff5a', g: '#c9ff6a', G: '#5fd11f' },
  ],
  stats: {
    weight: 100, walkSpeed: 1.15, runSpeed: 2.75, airSpeed: 2.0, gravity: 0.34, fallSpeed: 4.6,
    jumpSpeed: 7.4, hopSpeed: 4.9, djumpSpeed: 6.9, jumps: 2, w: 7, h: 36,
  },
  rig,
  anims,
  moves,
  projectiles,
  fx,
};
