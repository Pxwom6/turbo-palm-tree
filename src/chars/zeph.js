// ZEPH — the Storm Heron. A tall heron monk with a long bo staff who controls
// space with wind: long pokes, floaty aerials and a staff-spin that turns
// projectiles around.
//
// Unique mechanic — GALE (0–3 pips, HUD meter + swirls orbiting him):
//  * dspecial STILL WATER (grounded): a held one-legged meditation. While the
//    special button is held he gathers wind — one pip about every 40 frames —
//    and a gentle windbox pushes foes away. Release (or press a button) to stop.
//  * nspecial / sspecial each spend one pip to empower themselves; uspecial
//    spends every pip for extra height.
//  * Being launched into tumble blows one pip away.

import { C } from '../engine/constants.js';

const D2R = Math.PI / 180;
const dirv = (a) => [Math.sin(a * D2R), -Math.cos(a * D2R)];

const palette = {
  o: '#191a33', // outline: deep storm indigo
  g: '#7f8ca8', G: '#525d7c', h: '#b9c5da', // slate feathers: base / shade / highlight
  w: '#f1f4f8', W: '#bdc6d6', // white plumage / shade
  c: '#2a2f48', // crest plume & eye stripe
  s: '#ec9b2f', S: '#b0611c', y: '#ffd06a', // saffron robe
  i: '#3c4294', I: '#272a66', j: '#5d66bf', // indigo robe
  b: '#f4c53a', B: '#b5821f', // gold beak, legs, brass caps
  k: '#94603a', K: '#5e3b24', // bo staff wood
  a: '#a8f2ff', A: '#56bcd8', // storm wind
};

// ---------------------------------------------------------------------------
// Head: small skull, long golden dagger beak, black eye stripe. Faces right.
// `at` = the pixel that sits on top of the neck.

const head = {
  at: [5, 7],
  center: [0, 4],
  r: 4.5,
  frames: {
    idle: [
      '...hhww.........',
      '..hwwwwwh.......',
      '.ccccccwwh......',
      '..wWwwbccwbbbbb.',
      '...WwwwwwBBBBBBb',
      '...WWwwwW.......',
      '....WWww........',
      '.....WW.........',
    ],
    atk: [
      '...hhww.........',
      '..hwwwwwh.......',
      '.cccccwwwh......',
      '..wWwwbcwwbbbbbb',
      '...WwwwwwB......',
      '...WWwwwWBBBBB..',
      '....WWww........',
      '.....WW.........',
    ],
    hurt: [
      '...hhww.........',
      '..hwwwwwh.......',
      '.ccccccwwh......',
      '..wWwcwcwwbbbb..',
      '...WwwcwwB......',
      '...WWwwwWBBBBB..',
      '....WWww........',
      '.....WW.........',
    ],
    calm: [
      '...hhww.........',
      '..hwwwwwh.......',
      '.cccccccwh......',
      '..wWwwwwwwbbbbb.',
      '...WwwwwwBBBBBBb',
      '...WWwwwW.......',
      '....WWww........',
      '.....WW.........',
    ],
  },
};

// Torso: slate feathered shoulders, white bib, indigo robe with a saffron
// over-robe draped diagonally and a saffron sash at the waist.
const torso = {
  hip: [5, 10], neck: [4, 0], shF: [6, 2], shB: [3, 2], lgF: [6, 10], lgB: [3, 10],
  grid: [
    '...gwg....',
    '..hgwwg...',
    '.yshgwwgi.',
    '.ysswwiij.',
    '.Sssyiiij.',
    '.SSsyiiij.',
    '.ISssyiij.',
    '.IIiSsyij.',
    '.SSsssyyy.',
    '.IIiiiiij.',
    '..IIiiij..',
  ],
};

// ---------------------------------------------------------------------------
// Extras

// Long S-curved neck from the torso's neck joint to the head.
function drawNeck(L, j, p) {
  const a = [j.neck[0], j.neck[1] - 1], b = [j.headAt[0], j.headAt[1] + 1];
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const dist = Math.hypot(dx, dy);
  const slack = Math.max(0, Math.min(1, 1.45 - dist / 17));
  const flip = p.headFlip ? -1 : 1;
  const p1 = [a[0] + dx * 0.1 + 6 * slack * flip, a[1] + dy * 0.45];
  const p2 = [b[0] - dx * 0.3 - 7 * slack * flip, b[1] - dy * 0.25];
  const pts = [];
  const n = 10;
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    pts.push([
      u * u * u * a[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * b[0],
      u * u * u * a[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * b[1],
    ]);
  }
  for (let i = 0; i < n; i++) {
    const t = i / n;
    L.taper(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], 'g', t < 0.3 ? 5 : 4, t < 0.2 ? 4 : 3);
  }
  // offset rails along the curve: white throat in front, shaded nape behind
  const rail = (off) => {
    const out = [];
    for (let i = 0; i <= n; i++) {
      const p0 = pts[Math.max(0, i - 1)], p1 = pts[Math.min(n, i + 1)];
      const tx = p1[0] - p0[0], ty = p1[1] - p0[1];
      const m = Math.hypot(tx, ty) || 1;
      let nx = ty / m, ny = -tx / m;
      if (nx * flip < 0) { nx = -nx; ny = -ny; }
      out.push([pts[i][0] + nx * off, pts[i][1] + ny * off]);
    }
    return out;
  };
  const fr = rail(0.9), bk = rail(-1.1);
  for (let i = 1; i < n; i++) L.line(fr[i][0], fr[i][1], fr[i + 1][0], fr[i + 1][1], 'w', 1);
  for (let i = 0; i < n - 3; i++) L.line(bk[i][0], bk[i][1], bk[i + 1][0], bk[i + 1][1], 'G', 1);
  // a few dark streaks down the throat
  L.px(fr[3][0], fr[3][1], 'G'); L.px(fr[6][0], fr[6][1], 'G');
}

// Dark crest plume swept back from the crown.
function drawPlume(L, j, p) {
  const flip = p.headFlip ? -1 : 1;
  const base = ((p.extra && p.extra.plume) !== undefined ? p.extra.plume : -100) * flip;
  const x0 = j.headAt[0] - 3 * flip, y0 = j.headAt[1] + 5;
  const feather = (len, da, bend, d0) => {
    const a0 = (base + da) * D2R;
    const mx = x0 + Math.sin(a0) * len * 0.5, my = y0 - Math.cos(a0) * len * 0.5;
    const a1 = a0 + bend * flip * D2R;
    const ex = mx + Math.sin(a1) * len * 0.5, ey = my - Math.cos(a1) * len * 0.5;
    L.taper(x0, y0, mx, my, 'c', d0, 1);
    L.line(mx, my, ex, ey, 'c', 1);
  };
  feather(12, -4, -18, 3);
  feather(9, 10, -12, 2);
}

// Saffron sash ends streaming from the back of the waist.
function drawSash(L, j, p) {
  const sv = (p.extra && p.extra.sash) || [-65, 0];
  const base = sv[0], ph = sv[1] || 0;
  L.disc(j.hip[0] - 4 + Math.sin((j.lean || 0) * D2R) * 3, j.hip[1] + 3, 1, 's');
  const ls = Math.sin((j.lean || 0) * D2R);
  const x0 = j.hip[0] - 4 + ls * 3, y0 = j.hip[1] + 3;
  const ribbon = (len, da, k, col) => {
    let x = x0, y = y0;
    const seg = len / 4;
    for (let i = 0; i < 4; i++) {
      const a = (base + da + Math.sin(ph + i * 1.1 + k) * (8 + i * 5)) * D2R;
      const nx = x + Math.sin(a) * seg, ny = y - Math.cos(a) * seg;
      L.taper(x, y, nx, ny, col, i < 1 ? 2 : 1, 1);
      x = nx; y = ny;
    }
  };
  ribbon(11, 18, 1.7, 'S');
  ribbon(15, 0, 0, 's');
  L.shade('s', 'S', 'y');
}

// Layered indigo robe skirt that follows the thighs; saffron hem.
function drawSkirt(L, j) {
  const hip = j.hip;
  const ls = Math.sin((j.lean || 0) * D2R);
  const hem = (k) => {
    const x = hip[0] + (k[0] - hip[0]) * 0.6, y = Math.min(hip[1] - 5, hip[1] + (k[1] - hip[1]) * 0.6);
    return [x, y];
  };
  let f = hem(j.kneeF), b = hem(j.kneeB);
  if (f[0] < b[0]) { const t = f; f = b; b = t; }
  f = [f[0] + 2.5, f[1]]; b = [b[0] - 2.5, b[1]];
  const mid = [(f[0] + b[0]) / 2, Math.min(f[1], b[1]) - 1];
  const wB = [hip[0] - 4 + ls * 1, hip[1] + 1], wF = [hip[0] + 4 + ls * 1, hip[1] + 1];
  L.poly([wB, wF, f, mid, b], 'i');
  L.shade('i', 'I', 'j');
  L.line(b[0], b[1], mid[0], mid[1], 's', 1);
  L.line(mid[0], mid[1], f[0], f[1], 's', 1);
  L.line((wB[0] + wF[0]) / 2 + 1, hip[1], mid[0] + 1, mid[1] + 2, 'I', 1);
}

// ---------------------------------------------------------------------------
// Rig

const rig = {
  hipH: 22,
  torso, head,
  armF: { len: [6, 6], w: [4, 3], col: ['i', 'i'], sh: ['I', 'I'], hi: ['j', null], hand: { d: 3, col: 'g', sh: 'G' } },
  armB: { len: [6, 6], w: [4, 3], col: ['I', 'I'], sh: [null, null], hi: [null, null], hand: { d: 3, col: 'G' } },
  legF: { len: [11, 10], w: [3, 2], col: ['g', 'b'], sh: ['G', 'B'], hi: [null, null], foot: { len: 5, d: 1, col: 'b', sh: 'B' } },
  legB: { len: [11, 10], w: [3, 2], col: ['G', 'B'], sh: [null, null], hi: [null, null], foot: { len: 5, d: 1, col: 'B' } },
  weapon: {
    hand: 'F', len: 22, rest: 85,
    // A long bo staff gripped a third of the way along: 22 px ahead of the
    // hand, `grip` px behind it (pose.extra.grip, default 11). Brass caps.
    draw(L, hx, hy, ang, p) {
      const g = (p && p.extra && p.extra.grip !== undefined) ? p.extra.grip : 11;
      const tipL = 33 - g;
      const [dx, dy] = dirv(ang);
      const bx = hx - dx * g, by = hy - dy * g, tx = hx + dx * tipL, ty = hy + dy * tipL;
      L.line(bx, by, tx, ty, 'k', 2);
      L.shade('k', 'K', null);
      L.line(tx - dx * 3, ty - dy * 3, tx, ty, 'b', 2);
      L.line(bx, by, bx + dx * 3, by + dy * 3, 'b', 2);
      L.shade('b', 'B', null);
      L.line(hx - dx * 2, hy - dy * 2, hx + dx * 2, hy + dy * 2, 's', 2);
    },
  },
  extras: [
    { name: 'sash', z: 'back', draw: drawSash },
    { name: 'plume', z: 'back', draw: drawPlume },
    { name: 'skirt', z: 'mid', draw: drawSkirt },
    { name: 'neck', z: 'mid', draw: drawNeck },
  ],
  stand: {
    hip: [0, -1], lean: 4, head: [3, 8],
    armF: [10, 80], armB: [-15, 40],
    legF: { to: [4, 0] }, legB: { to: [-4, 0] },
    weapon: 85,
    extra: { sash: [-35, 0], plume: -100, grip: 11 },
  },
};

// Staff helper: front-arm angles + an ABSOLUTE staff angle.
const sa = (a0, a1, abs) => ({ armF: [a0, a1], weapon: abs - a0 - a1 });

// ---------------------------------------------------------------------------
// Animations

const STAND = {
  hip: [0, -1], lean: 4, head: [3, 8], headFrame: 'idle', headFlip: false, rot: 0,
  armF: [10, 80], armB: [-15, 40], legF: { to: [4, 0] }, legB: { to: [-4, 0] },
  weapon: 85, extra: { sash: [-35, 0], plume: -100, grip: 11 },
};
const AIR = {
  hip: [0, 1], lean: 8, head: [5, 6], headFrame: 'idle', headFlip: false, rot: 0,
  ...sa(55, 35, 95), armB: [-70, 30], legF: [-40, -10], legB: [-58, -4],
  extra: { sash: [-120, 0], plume: -95, grip: 11 },
};
const CROUCH = {
  hip: [0, -9], lean: 26, head: [6, 2], armB: [10, 60], ...sa(30, 60, 95),
  legF: { to: [6, 0] }, legB: { to: [-6, 0] }, extra: { sash: [-80, 0], plume: -95, grip: 11 },
};

const anims = {
  // --- base overrides ---------------------------------------------------
  idle: {
    loop: true, dur: 80, step: 8, keys: [
      { t: 0, ...STAND },
      { t: 40, ease: 'io', hip: [0, -2], head: [3, 7], armB: [-13, 44], extra: { sash: [-28, 2.4], plume: -96 } },
      { t: 80, ease: 'io', ...STAND, extra: { sash: [-35, 6.28], plume: -100, grip: 11 } },
    ],
  },
  walk: {
    loop: true, dur: 48, step: 6, keys: [
      { t: 0, ...STAND, legF: { to: [7, 0] }, legB: { to: [-7, 0] }, hip: [0, -2], head: [4, 7], armB: [5, 40] },
      { t: 12, legF: { to: [0, 0] }, legB: { to: [1, 5] }, hip: [0, -1], head: [3, 8], armB: [-5, 40], extra: { sash: [-40, 1.5] } },
      { t: 24, legF: { to: [-7, 0] }, legB: { to: [7, 0] }, hip: [0, -2], head: [4, 7], armB: [-25, 40], extra: { sash: [-44, 3.1] } },
      { t: 36, legF: { to: [1, 5] }, legB: { to: [0, 0] }, hip: [0, -1], head: [3, 8], armB: [-10, 40], extra: { sash: [-40, 4.7] } },
      { t: 48, legF: { to: [7, 0] }, legB: { to: [-7, 0] }, hip: [0, -2], head: [4, 7], armB: [5, 40], extra: { sash: [-35, 6.28] } },
    ],
  },
  run: {
    loop: true, dur: 28, step: 4, keys: [
      { t: 0, ...STAND, lean: 18, head: [7, 5], ...sa(-20, 70, 95), armB: [-60, 50], hip: [1, -2], legF: { to: [12, 2] }, legB: { to: [-10, 5] }, extra: { sash: [-95, 0], plume: -90, grip: 11 } },
      { t: 7, legF: { to: [1, 0] }, legB: { to: [-4, 9] }, hip: [1, 0], extra: { sash: [-92, 1.6] } },
      { t: 14, legF: { to: [-10, 5] }, legB: { to: [12, 2] }, hip: [1, -2], extra: { sash: [-96, 3.1] } },
      { t: 21, legF: { to: [-4, 9] }, legB: { to: [1, 0] }, hip: [1, 0], extra: { sash: [-92, 4.7] } },
      { t: 28, legF: { to: [12, 2] }, legB: { to: [-10, 5] }, hip: [1, -2], extra: { sash: [-95, 6.28] } },
    ],
  },
  crouch: {
    dur: 6, keys: [
      { t: 0, ...STAND },
      { t: 6, ease: 'out', ...CROUCH },
    ],
  },
  jump: {
    loop: true, dur: 16, step: 8, keys: [
      { t: 0, ...AIR, legF: [10, -30], legB: [-15, -20], armB: [-140, 20], extra: { sash: [-150, 0], plume: -120, grip: 11 } },
      { t: 8, armB: [-150, 25], extra: { sash: [-155, 1.5] } },
      { t: 16, armB: [-140, 20], extra: { sash: [-150, 3] } },
    ],
  },
  fall: {
    loop: true, dur: 24, step: 6, keys: [
      { t: 0, ...AIR, armB: [-110, -20], extra: { sash: [-160, 0], plume: -125, grip: 11 } },
      { t: 12, armB: [-118, -25], legF: [-36, -14], extra: { sash: [-165, 3.1], plume: -130 } },
      { t: 24, armB: [-110, -20], legF: [-40, -10], extra: { sash: [-160, 6.28], plume: -125 } },
    ],
  },
  // Wing-beat jump: arms sweep down, legs trail.
  djump: {
    dur: 20, keys: [
      { t: 0, ...AIR, armB: [-160, 10], ...sa(160, 0, 175), legF: [10, -40], legB: [-10, -30], extra: { sash: [-150, 0], plume: -130, grip: 11 } },
      { t: 6, ease: 'in', armB: [-20, 10], ...sa(40, 40, 95), legF: [-25, -10], legB: [-40, -5], sy: 0.94, extra: { sash: [-120, 2] } },
      { t: 12, sy: 1, armB: [-60, 30], extra: { sash: [-130, 3.5] } },
      { t: 20, ease: 'io', ...AIR },
    ],
  },
  jumpsquat: {
    dur: 4, keys: [
      { t: 0, ...STAND },
      { t: 4, ease: 'out', hip: [0, -6], lean: 14, head: [5, 5], ...sa(20, 70, 160), armB: [-50, 40], legF: { to: [4, 0] }, legB: { to: [-4, 0] }, extra: { sash: [-20, 1] } },
    ],
  },
  land: {
    dur: 8, keys: [
      { t: 0, ...STAND, hip: [0, -7], lean: 16, head: [6, 4], ...sa(30, 60, 150), armB: [-60, 30], sx: 1.06, sy: 0.94, extra: { sash: [-10, 0], plume: -70, grip: 11 } },
      { t: 8, ease: 'out', ...STAND, sx: 1, sy: 1 },
    ],
  },
  spotdodge: {
    dur: 22, keys: [
      { t: 0, ...STAND },
      { t: 4, ease: 'out', lean: -14, hip: [-2, -2], head: [-3, 6], headFrame: 'calm', ...sa(20, 70, 170), armB: [-40, 30], extra: { sash: [-80, 2], plume: -120 } },
      { t: 16, lean: -12 },
      { t: 22, ease: 'io', ...STAND },
    ],
  },
  shield: {
    dur: 4, keys: [
      { t: 0, ...STAND },
      { t: 4, ease: 'out', hip: [0, -5], lean: 10, head: [2, 6], ...sa(50, 60, 175), armB: [40, 70], legF: { to: [6, 0] }, legB: { to: [-6, 0] } },
    ],
  },
  ledge: {
    loop: true, dur: 48, step: 12, keys: [
      { t: 0, lean: 4, hip: [0, 0], head: [3, 6], armF: [172, 6], armB: [166, 8], weapon: 180, legF: [10, -10], legB: [-6, -6], extra: { sash: [-20, 0], plume: -150, grip: 11 } },
      { t: 24, ease: 'io', legF: [4, -6], legB: [-12, -4], extra: { sash: [-14, 3] } },
      { t: 48, ease: 'io', legF: [10, -10], legB: [-6, -6], extra: { sash: [-20, 6.28] } },
    ],
  },
  hurt: {
    dur: 14, keys: [
      { t: 0, ...STAND, headFrame: 'hurt', lean: -18, hip: [-2, -1], head: [-1, 6], ...sa(60, 40, 40), armB: [-90, -20], legF: { to: [6, 0] }, legB: { to: [-6, 0] }, extra: { sash: [-30, 0], plume: -60, grip: 11 } },
      { t: 14, ease: 'out', lean: -8, head: [1, 7], hip: [-1, -1] },
    ],
  },
  hurt2: {
    dur: 14, keys: [
      { t: 0, ...STAND, headFrame: 'hurt', lean: 22, hip: [1, -4], head: [6, 2], ...sa(20, 30, 70), armB: [-40, 20], legF: { to: [5, 0] }, legB: { to: [-5, 0] }, extra: { sash: [-100, 0], plume: -140, grip: 11 } },
      { t: 14, ease: 'out', lean: 12, hip: [0, -2], head: [4, 5] },
    ],
  },
  tumble: {
    loop: true, dur: 36, step: 3, keys: [
      { t: 0, headFrame: 'hurt', hip: [0, 1], lean: -10, head: [-2, 6], ...sa(140, 20, 200), armB: [-130, -20], legF: [50, -60], legB: [-30, -40], rot: 0, extra: { sash: [-150, 0], plume: -40, grip: 11 } },
      { t: 36, rot: -360, extra: { sash: [-150, 6.28] } },
    ],
  },
  helpless: {
    loop: true, dur: 24, step: 6, keys: [
      { t: 0, ...AIR, headFrame: 'hurt', lean: 2, head: [3, 7], ...sa(150, -20, 170), armB: [-150, 20], legF: [-5, -10], legB: [-20, -10], extra: { sash: [-170, 0], plume: -160, grip: 11 } },
      { t: 12, armB: [-160, 25], ...sa(158, -24, 175), extra: { sash: [-172, 3.1] } },
      { t: 24, armB: [-150, 20], ...sa(150, -20, 170), extra: { sash: [-170, 6.28] } },
    ],
  },
  win: {
    loop: true, dur: 96, step: 8, keys: [
      { t: 0, ...STAND, headFrame: 'calm', head: [2, 9], legF: [95, -115], legB: { to: [0, 0] }, ...sa(10, 80, 178), armB: [60, 110], extra: { sash: [-60, 0], plume: -105, grip: 11 } },
      { t: 48, ease: 'io', hip: [0, 0], head: [2, 10], extra: { sash: [-52, 3.1], plume: -98 } },
      { t: 96, ease: 'io', hip: [0, -1], head: [2, 9], extra: { sash: [-60, 6.28], plume: -105 } },
    ],
  },
  lose: {
    loop: true, dur: 48, step: 8, keys: [
      { t: 0, ...STAND, headFrame: 'calm', lean: 12, head: [5, 3], ...sa(20, 60, 160), armB: [40, 80], extra: { sash: [-20, 0], plume: -60, grip: 11 } },
      { t: 24, ease: 'io', head: [5, 2], extra: { sash: [-18, 3.1] } },
      { t: 48, ease: 'io', head: [5, 3], extra: { sash: [-20, 6.28] } },
    ],
  },
  // Taunt: a slow, exact staff twirl ending with a bow.
  taunt: {
    dur: 72, keys: [
      { t: 0, ...STAND },
      { t: 8, ease: 'out', ...sa(80, 0, 90), head: [4, 7], extra: { grip: 16 } },
      { t: 32, ease: 'lin', weapon: 90 - 80 + 720, extra: { sash: [-70, 3] } },
      { t: 40, ease: 'out', ...sa(10, 80, 178), extra: { grip: 11 } },
      { t: 52, ease: 'io', headFrame: 'calm', lean: 24, head: [8, 1], hip: [0, -2], armB: [70, 100] },
      { t: 64, lean: 24 },
      { t: 72, ease: 'io', ...STAND },
    ],
  },

  // --- ground normals ------------------------------------------------------
  // Beak jab chain: two pecks, then a staff thrust.
  jab: {
    dur: 16, keys: [
      { t: 0, ...STAND },
      { t: 2, ease: 'out', headFrame: 'atk', head: [0, 9], lean: 0 },
      { t: 4, ease: 'in', head: [13, 1], lean: 14, hip: [1, -2] },
      { t: 7, head: [12, 1] },
      { t: 16, ease: 'io', ...STAND },
    ],
  },
  jab2: {
    dur: 16, keys: [
      { t: 0, ...STAND, headFrame: 'atk', head: [10, 2], lean: 12, hip: [1, -2] },
      { t: 2, ease: 'out', head: [2, 8], lean: 2 },
      { t: 4, ease: 'in', head: [14, -2], lean: 18, hip: [2, -3] },
      { t: 7, head: [13, -2] },
      { t: 16, ease: 'io', ...STAND },
    ],
  },
  jab3: {
    dur: 28, keys: [
      { t: 0, ...STAND, headFrame: 'atk', head: [10, -1], lean: 14, hip: [1, -2] },
      { t: 4, ease: 'out', head: [2, 7], lean: -4, hip: [-2, -2], ...sa(-40, 110, 90), extra: { grip: 14 } },
      { t: 7, ease: 'in', lean: 16, hip: [3, -3], head: [6, 6], ...sa(85, 5, 90), legF: { to: [10, 0] }, extra: { sash: [-90, 1] } },
      { t: 12, ...sa(88, 2, 90) },
      { t: 28, ease: 'io', ...STAND },
    ],
  },
  ftilt: {
    dur: 30, keys: [
      { t: 0, ...STAND },
      { t: 5, ease: 'out', headFrame: 'atk', lean: -6, hip: [-2, -1], head: [1, 8], ...sa(-45, 110, 88), armB: [-50, 40], extra: { sash: [-50, 1] } },
      { t: 8, ease: 'in', lean: 16, hip: [4, -3], head: [7, 5], ...sa(86, 4, 90), armB: [40, 40], legF: { to: [12, 0] }, legB: { to: [-6, 0] }, extra: { sash: [-95, 2] } },
      { t: 13, ...sa(88, 2, 91) },
      { t: 30, ease: 'io', ...STAND },
    ],
  },
  utilt: {
    dur: 30, keys: [
      { t: 0, ...STAND },
      { t: 4, ease: 'out', headFrame: 'atk', lean: 10, head: [5, 6], ...sa(60, 30, 50), extra: { grip: 14 } },
      { t: 7, ease: 'in', lean: -4, head: [2, 8], ...sa(150, 10, 160) },
      { t: 10, lean: -10, head: [0, 8], ...sa(190, 10, 240), extra: { sash: [-40, 2] } },
      { t: 14, ...sa(195, 10, 250) },
      { t: 30, ease: 'io', ...STAND },
    ],
  },
  // Sliding low sweep.
  dtilt: {
    dur: 28, keys: [
      { t: 0, ...STAND },
      { t: 3, ease: 'out', headFrame: 'atk', ...CROUCH, ...sa(-50, -10, -115), armB: [30, 40], extra: { grip: 14 } },
      { t: 5, ease: 'in', hip: [3, -11], lean: 30, head: [8, 1], ...sa(20, 0, 62), legF: { to: [12, 0] }, legB: { to: [-9, 0] } },
      { t: 7, hip: [5, -11], lean: 34, head: [9, 0], ...sa(72, 10, 100), extra: { sash: [-90, 1.5] } },
      { t: 12, hip: [6, -11], ...sa(80, 10, 108) },
      { t: 28, ease: 'io', ...STAND },
    ],
  },
  // Running spear lunge.
  dash: {
    dur: 36, keys: [
      { t: 0, ...STAND, headFrame: 'atk', lean: 18, head: [7, 5], ...sa(-40, 100, 90), armB: [-60, 40], legF: { to: [6, 0] }, legB: { to: [-8, 0] }, extra: { sash: [-95, 0], plume: -90, grip: 11 } },
      { t: 6, ease: 'in', lean: 28, hip: [4, -4], head: [10, 2], ...sa(86, 4, 90), armB: [-90, 10], legF: { to: [14, 0] }, legB: { to: [-10, 1] }, extra: { sash: [-100, 2] } },
      { t: 18, lean: 26 },
      { t: 36, ease: 'io', ...STAND },
    ],
  },

  // --- strong attacks ------------------------------------------------------
  // Sweeping overhead-to-forward staff swing.
  fstrong: {
    dur: 46, keys: [
      { t: 0, ...STAND },
      { t: 8, ease: 'out', headFrame: 'atk', lean: -16, hip: [-3, -1], head: [0, 8], ...sa(165, 20, 235), armB: [-40, 60], legB: { to: [-8, 0] }, extra: { sash: [-40, 1], plume: -70 } },
      { t: 11, ease: 'in', lean: 22, hip: [4, -4], head: [8, 4], ...sa(95, 0, 100), armB: [30, 40], legF: { to: [13, 0] }, extra: { sash: [-100, 2.5], plume: -100 } },
      { t: 13, ...sa(80, 0, 72) },
      { t: 24, lean: 20 },
      { t: 46, ease: 'io', ...STAND },
    ],
  },
  // Vault: plants the staff and drives both feet skyward.
  ustrong: {
    dur: 46, keys: [
      { t: 0, ...STAND },
      { t: 6, ease: 'out', headFrame: 'atk', hip: [0, -7], lean: 14, head: [5, 4], ...sa(40, 20, 18), armB: [10, 40], legF: { to: [5, 0] }, legB: { to: [-5, 0] } },
      { t: 9, ease: 'in', hip: [1, 6], lean: -32, head: [-3, 6], ...sa(5, 0, 16), armB: [-30, 20], legF: [150, -10], legB: [128, -30], extra: { sash: [-10, 2], plume: -40 } },
      { t: 13, hip: [1, 8], legF: [168, -4], legB: [150, -16] },
      { t: 20, hip: [1, 7] },
      { t: 30, ease: 'io', hip: [0, -4], lean: 6, legF: { to: [4, 0] }, legB: { to: [-4, 0] }, head: [3, 7] },
      { t: 46, ease: 'io', ...STAND },
    ],
  },
  // Low staff spin: front, then back.
  dstrong: {
    dur: 46, keys: [
      { t: 0, ...STAND },
      { t: 6, ease: 'out', headFrame: 'atk', hip: [0, -8], lean: 18, head: [5, 4], ...sa(-60, 40, -70), armB: [30, 40], legF: { to: [8, 0] }, legB: { to: [-8, 0] }, extra: { grip: 14 } },
      { t: 9, ease: 'in', ...sa(78, 10, 96), lean: 22 },
      { t: 12, ...sa(82, 8, 100) },
      { t: 16, ease: 'in', ...sa(-78, -10, -96), lean: 10, headFlip: true, head: [-4, 5], extra: { sash: [40, 2] } },
      { t: 20, ...sa(-84, -8, -100) },
      { t: 30, headFlip: false, head: [4, 5] },
      { t: 46, ease: 'io', ...STAND },
    ],
  },

  // --- aerials -----------------------------------------------------------------
  // Staff-spin: the hand twirls the staff around its centre.
  nair: {
    dur: 32, keys: [
      { t: 0, ...AIR },
      { t: 3, ease: 'out', headFrame: 'atk', ...sa(80, -10, 70), legF: [20, -60], legB: [-10, -60], extra: { grip: 16.5, sash: [-140, 1] } },
      { t: 21, ease: 'lin', weapon: 70 - 70 + 1080, extra: { sash: [-140, 6] } },
      { t: 32, ease: 'io', ...AIR, weapon: 95 - 90 + 1080 },
    ],
  },
  fair: {
    dur: 32, keys: [
      { t: 0, ...AIR },
      { t: 4, ease: 'out', headFrame: 'atk', lean: -4, head: [2, 7], ...sa(-40, 110, 85), extra: { sash: [-110, 1] } },
      { t: 7, ease: 'in', lean: 12, head: [7, 4], ...sa(86, 4, 92), armB: [-90, 20] },
      { t: 12, ...sa(88, 2, 92) },
      { t: 32, ease: 'io', ...AIR },
    ],
  },
  // Reverse thrust: the butt of the staff... no — he spins the staff to drive the tip behind.
  bair: {
    dur: 30, keys: [
      { t: 0, ...AIR },
      { t: 5, ease: 'out', headFrame: 'atk', headFlip: true, head: [-3, 7], lean: 4, ...sa(30, 60, 20), legF: [30, -50] },
      { t: 8, ease: 'in', lean: -10, ...sa(-70, -20, -92), legF: [-40, -10], extra: { sash: [-80, 2] } },
      { t: 13, ...sa(-74, -16, -92) },
      { t: 22, headFlip: false, head: [4, 6] },
      { t: 30, ease: 'io', ...AIR },
    ],
  },
  uair: {
    dur: 30, keys: [
      { t: 0, ...AIR },
      { t: 4, ease: 'out', headFrame: 'atk', ...sa(100, 10, 100), head: [3, 7] },
      { t: 7, ease: 'in', ...sa(160, 10, 175), lean: -4 },
      { t: 10, ...sa(200, 10, 245), lean: -10, extra: { sash: [-150, 2] } },
      { t: 15, ...sa(205, 10, 255) },
      { t: 30, ease: 'io', ...AIR },
    ],
  },
  // Talon stomp: both long legs driven straight down.
  dair: {
    dur: 40, keys: [
      { t: 0, ...AIR },
      { t: 5, ease: 'out', headFrame: 'atk', hip: [0, 4], lean: 10, legF: [80, -120], legB: [60, -110], ...sa(120, 20, 150), armB: [-120, 10], extra: { sash: [-160, 1] } },
      { t: 8, ease: 'in', hip: [0, 0], lean: 0, legF: [4, 0], legB: [-4, 0], footF: 20, footB: 10 },
      { t: 22, legF: [6, -4], legB: [-6, -4] },
      { t: 40, ease: 'io', ...AIR },
    ],
  },

  // --- specials --------------------------------------------------------------
  // Gust Palm: staff drawn back, palm driven forward.
  nspecial: {
    dur: 38, keys: [
      { t: 0, ...STAND },
      { t: 9, ease: 'out', headFrame: 'atk', lean: -10, hip: [-2, -1], head: [0, 8], ...sa(-40, 90, 170), armB: [-100, 80], extra: { sash: [-50, 1], plume: -80 } },
      { t: 12, ease: 'in', lean: 16, hip: [3, -2], head: [5, 6], ...sa(-70, 60, 165), armB: [92, -4], legF: { to: [11, 0] }, legB: { to: [-7, 0] }, extra: { sash: [-110, 2.5], plume: -110 } },
      { t: 22, armB: [94, 0], ...sa(-66, 60, 168) },
      { t: 38, ease: 'io', ...STAND },
    ],
  },
  // Crane Dive: flying kick, one leg spear-straight, the other tucked.
  sspecial: {
    dur: 44, keys: [
      { t: 0, ...STAND },
      { t: 7, ease: 'out', headFrame: 'atk', hip: [0, -3], lean: 22, head: [6, 4], legF: [90, -110], legB: [-10, -40], ...sa(-60, 30, -60), armB: [-140, 10], extra: { sash: [-100, 1], plume: -90 } },
      { t: 9, ease: 'in', hip: [0, 0], lean: -16, head: [1, 8], legF: [56, 0], legB: [-25, -100], footF: 70, ...sa(-80, 10, -95), armB: [150, 10], extra: { sash: [-110, 2], plume: -100 } },
      { t: 28, legF: [54, 0], extra: { sash: [-110, 6] } },
      { t: 44, ease: 'io', ...AIR },
    ],
  },
  // Updraft: staff raised, carried up in a whirlwind.
  uspecial: {
    dur: 70, loop: false, keys: [
      { t: 0, ...STAND, headFrame: 'atk', hip: [0, -5], lean: 12, head: [5, 5], ...sa(30, 50, 170), armB: [-30, 40] },
      { t: 5, ease: 'in', hip: [0, 1], lean: 0, head: [8, 5], ...sa(178, 4, 182), armB: [-150, -10], legF: [8, -6], legB: [-8, -8], extra: { sash: [170, 0], plume: -160 } },
      { t: 20, extra: { sash: [172, 6] }, legF: [4, -4], legB: [-12, -6] },
      { t: 35, extra: { sash: [168, 12] }, legF: [8, -6], legB: [-8, -8] },
      { t: 50, extra: { sash: [172, 18] }, legF: [4, -4], legB: [-12, -6] },
      { t: 70, ease: 'io', ...AIR, headFrame: 'idle' },
    ],
  },
  // Still Water: one-legged meditation with the staff upright.
  meditate: {
    loop: true, dur: 96, step: 8, keys: [
      { t: 0, ...STAND, headFrame: 'calm', lean: 2, head: [2, 9], legF: [95, -115], legB: { to: [0, 0] }, ...sa(10, 80, 178), armB: [60, 110], extra: { sash: [-40, 0], plume: -80, grip: 11 } },
      { t: 48, ease: 'io', hip: [0, 0], head: [2, 10], extra: { sash: [-30, 3.1], plume: -70 } },
      { t: 96, ease: 'io', hip: [0, -1], head: [2, 9], extra: { sash: [-40, 6.28], plume: -80 } },
    ],
  },
  meditateIn: {
    dur: 10, keys: [
      { t: 0, ...STAND },
      { t: 10, ease: 'io', headFrame: 'calm', lean: 2, head: [2, 9], legF: [95, -115], legB: { to: [0, 0] }, ...sa(10, 80, 178), armB: [60, 110], extra: { sash: [-40, 0], plume: -80, grip: 11 } },
    ],
  },
  meditateOut: {
    dur: 14, keys: [
      { t: 0, ...STAND, headFrame: 'calm', lean: 2, head: [2, 9], legF: [95, -115], legB: { to: [0, 0] }, ...sa(10, 80, 178), armB: [60, 110], extra: { sash: [-40, 0], plume: -80, grip: 11 } },
      { t: 6, ease: 'out', headFrame: 'idle', legF: { to: [4, 0] }, legB: { to: [-3, 0] } },
      { t: 14, ease: 'io', ...STAND },
    ],
  },
  // Air dspecial: staff plunge.
  plunge: {
    dur: 50, keys: [
      { t: 0, ...AIR },
      { t: 5, ease: 'out', headFrame: 'atk', hip: [0, 2], lean: 0, head: [3, 8], ...sa(170, 10, 180), armB: [-160, 10], legF: [70, -110], legB: [50, -100], extra: { sash: [-150, 1] } },
      { t: 8, ease: 'in', head: [4, 6], ...sa(0, 0, 0), armB: [20, 20], legF: [30, -60], legB: [10, -50], extra: { sash: [170, 2], plume: 170, grip: 6 } },
      { t: 50, extra: { sash: [172, 8] } },
    ],
  },
  landShock: {
    dur: 20, keys: [
      { t: 0, ...STAND, hip: [0, -9], lean: 24, head: [6, 2], ...sa(20, 0, 20), armB: [20, 40], legF: { to: [7, 0] }, legB: { to: [-7, 0] } },
      { t: 20, ease: 'io', ...STAND },
    ],
  },
};

// ---------------------------------------------------------------------------
// Moves

const TRAIL = (start, end) => ({ tip: 'wTip', base: 'wMid', col: 'a', start, end });
const WIND = { element: 'wind' };

// Gale helpers
const gale = (f) => (f && f.data && f.data.gale) || 0;
function spendPip(f, n = 1) {
  const g = gale(f);
  const k = Math.min(g, n);
  if (k > 0) {
    f.data.gale = g - k;
    f.data.spentT = 20;
    f.fx('zeph:swirl', { x: 0, y: 26 });
  }
  return k;
}

const moves = {
  jab: {
    anim: 'jab', total: 16, sfx: { 3: 'swingS' },
    next: { from: 7, move: 'jab2' },
    hitboxes: [
      { start: 4, end: 6, at: 'headAt', off: [9, 3], r: 5, dmg: 2.5, angle: 75, bkb: 1.6, kbg: 0.3 },
      { start: 4, end: 6, at: 'headAt', off: [3, 3], r: 4, dmg: 2.5, angle: 75, bkb: 1.6, kbg: 0.3 },
    ],
  },
  jab2: {
    anim: 'jab2', total: 16, sfx: { 3: 'swingS' },
    next: { from: 7, move: 'jab3' },
    hitboxes: [
      { start: 4, end: 6, at: 'headAt', off: [9, 3], r: 5, dmg: 2.5, angle: 70, bkb: 1.6, kbg: 0.3 },
      { start: 4, end: 6, at: 'headAt', off: [3, 3], r: 4, dmg: 2.5, angle: 70, bkb: 1.6, kbg: 0.3 },
    ],
  },
  jab3: {
    anim: 'jab3', total: 28, sfx: { 6: 'swingM' }, trail: TRAIL(6, 12),
    hitboxes: [
      { start: 7, end: 9, at: 'wTip', r: 6, dmg: 5, angle: 40, bkb: 2.8, kbg: 1.8 },
      { start: 7, end: 9, at: 'wMid', r: 6, dmg: 4, angle: 45, bkb: 2.6, kbg: 1.6 },
    ],
  },
  ftilt: {
    anim: 'ftilt', total: 30, sfx: { 7: 'swingM' }, trail: TRAIL(7, 12),
    hitboxes: [
      { start: 8, end: 11, at: 'wTip', r: 6, dmg: 10, angle: 36, bkb: 2.8, kbg: 2.5 },
      { start: 8, end: 11, at: 'wMid', r: 5, dmg: 7, angle: 40, bkb: 2.6, kbg: 2.0 },
    ],
  },
  utilt: {
    anim: 'utilt', total: 30, sfx: { 6: 'swingM' }, trail: TRAIL(5, 13),
    hitboxes: [
      { start: 6, end: 11, at: 'wTip', r: 7, dmg: 8, angle: 92, bkb: 2.8, kbg: 2.2 },
      { start: 6, end: 11, at: 'wMid', r: 6, dmg: 6, angle: 88, bkb: 2.7, kbg: 2.0 },
    ],
  },
  dtilt: {
    anim: 'dtilt', total: 28, sfx: { 5: 'swingS' }, trail: TRAIL(5, 12), friction: 0.45,
    vel: [{ f: 5, vx: 3.4 }],
    hitboxes: [
      { start: 6, end: 10, at: 'wTip', r: 6, dmg: 7, angle: 76, bkb: 2.6, kbg: 1.5 },
      { start: 6, end: 10, at: 'wMid', r: 5, dmg: 5, angle: 80, bkb: 2.5, kbg: 1.4 },
    ],
  },
  dash: {
    anim: 'dash', total: 36, sfx: { 5: 'swingM' }, friction: 0.45, trail: TRAIL(5, 14),
    vel: [{ f: 1, vx: 2.8 }, { from: 6, to: 12, vx: 3.2 }],
    hitboxes: [
      { start: 7, end: 9, at: 'wTip', r: 7, dmg: 10, angle: 42, bkb: 3.0, kbg: 2.3 },
      { start: 7, end: 13, at: 'wMid', r: 6, dmg: 8, angle: 48, bkb: 2.9, kbg: 2.0 },
      { start: 10, end: 14, at: 'wTip', r: 6, dmg: 7, angle: 48, bkb: 2.8, kbg: 1.8 },
    ],
  },

  fstrong: {
    anim: 'fstrong', total: 46, charge: { frame: 8, max: 60, mult: 0.4 }, sfx: { 10: 'swingL' }, trail: TRAIL(9, 15),
    events: { 12: (f) => f.fx('zeph:puff', { x: 30, y: 16 }) },
    hitboxes: [
      { start: 11, end: 14, at: 'wTip', r: 8, dmg: 16, angle: 38, bkb: 3.4, kbg: 6.4, ...WIND },
      { start: 11, end: 14, at: 'wMid', r: 7, dmg: 12, angle: 40, bkb: 3.2, kbg: 5.0 },
    ],
  },
  ustrong: {
    anim: 'ustrong', total: 46, charge: { frame: 6, max: 60, mult: 0.4 }, sfx: { 8: 'swingL' },
    hitboxes: [
      { start: 8, end: 9, at: 'kneeF', r: 7, dmg: 10, angle: 85, bkb: 3.0, kbg: 3.0 },
      { start: 9, end: 14, at: 'toeF', r: 7, dmg: 15, angle: 88, bkb: 3.3, kbg: 5.8 },
      { start: 9, end: 14, at: 'footB', r: 6, dmg: 13, angle: 88, bkb: 3.2, kbg: 5.2 },
    ],
  },
  dstrong: {
    anim: 'dstrong', total: 46, charge: { frame: 6, max: 60, mult: 0.4 }, sfx: { 8: 'swingM', 15: 'swingL' }, trail: TRAIL(8, 21),
    hitboxes: [
      { start: 9, end: 12, at: 'wTip', r: 7, dmg: 14, angle: 30, bkb: 3.3, kbg: 5.6 },
      { start: 9, end: 12, at: 'wMid', r: 6, dmg: 10, angle: 32, bkb: 3.0, kbg: 4.2 },
      { start: 16, end: 19, at: 'wTip', r: 7, dmg: 15, angle: 150, bkb: 3.3, kbg: 5.8 },
      { start: 16, end: 19, at: 'wMid', r: 6, dmg: 11, angle: 150, bkb: 3.1, kbg: 4.4 },
    ],
  },

  nair: {
    anim: 'nair', total: 32, landLag: 7, autocancel: [3, 24], sfx: { 4: 'swingM', 12: 'swingM' },
    hitboxes: [
      { start: 5, end: 11, at: 'handF', r: 15, dmg: 5, angle: 55, bkb: 2.4, kbg: 1.2, dir: 'away', reflect: true, group: 0 },
      { start: 13, end: 20, at: 'handF', r: 15, dmg: 6, angle: 45, bkb: 2.8, kbg: 3.2, dir: 'away', reflect: true, group: 1 },
    ],
  },
  fair: {
    anim: 'fair', total: 32, landLag: 10, autocancel: [3, 22], sfx: { 6: 'swingM' }, trail: TRAIL(6, 12),
    hitboxes: [
      { start: 7, end: 10, at: 'wTip', r: 6, dmg: 12, angle: 40, bkb: 2.9, kbg: 4.7 },
      { start: 7, end: 10, at: 'wMid', r: 6, dmg: 7, angle: 45, bkb: 2.6, kbg: 2.6 },
    ],
  },
  bair: {
    anim: 'bair', total: 30, landLag: 9, autocancel: [3, 20], sfx: { 7: 'swingM' }, trail: TRAIL(7, 13),
    hitboxes: [
      { start: 8, end: 11, at: 'wTip', r: 6, dmg: 12, angle: 145, bkb: 3.0, kbg: 4.0 },
      { start: 8, end: 11, at: 'wMid', r: 6, dmg: 8, angle: 140, bkb: 2.7, kbg: 2.8 },
    ],
  },
  uair: {
    anim: 'uair', total: 30, landLag: 7, autocancel: [3, 20], sfx: { 5: 'swingM' }, trail: TRAIL(5, 13),
    hitboxes: [
      { start: 6, end: 11, at: 'wTip', r: 7, dmg: 9, angle: 82, bkb: 2.7, kbg: 3.0 },
      { start: 6, end: 11, at: 'wMid', r: 6, dmg: 7, angle: 82, bkb: 2.6, kbg: 2.4 },
    ],
  },
  dair: {
    anim: 'dair', total: 40, landLag: 14, autocancel: [4, 30], sfx: { 7: 'swingM' },
    vel: [{ f: 1, vy: 1.2 }, { f: 8, vy: -2.2 }],
    hitboxes: [
      { start: 8, end: 10, at: 'footF', r: 7, dmg: 12, angle: 275, bkb: 2.4, kbg: 3.8 },
      { start: 8, end: 10, at: 'footB', r: 6, dmg: 12, angle: 275, bkb: 2.4, kbg: 3.8 },
      { start: 11, end: 22, at: 'footF', r: 6, dmg: 7, angle: 70, bkb: 2.4, kbg: 1.8 },
      { start: 11, end: 22, at: 'kneeF', r: 6, dmg: 7, angle: 70, bkb: 2.4, kbg: 1.8 },
    ],
  },

  uthrow: {
    anim: 'throwu', total: 28,
    throw: { release: 9, dmg: 7, angle: 88, bkb: 4.6, kbg: 2.5, element: 'wind' },
  },
  fthrow: {
    anim: 'throwf', total: 28,
    throw: { release: 9, dmg: 8, angle: 38, bkb: 4.3, kbg: 2.6, element: 'wind', onRelease: (f) => f.fx('zeph:puff', { x: 18, y: 20 }) },
  },

  // GUST PALM / THUNDERCLAP
  nspecial: {
    anim: 'nspecial', total: 38, sfx: { 11: 'whoosh' },
    onStart: (f) => {
      f.moveData.thunder = gale(f) > 0;
      if (f.moveData.thunder) { f.flash = 8; f.sfx('charge', 0.6); }
    },
    events: {
      12: (f) => {
        if (f.moveData.thunder && spendPip(f)) {
          f.shoot('bolt', { x: 18, y: 24, vx: 7.5 });
          f.sfx('zap'); f.fx('bolt', { x: 18, y: 24 });
        } else {
          f.shoot('gust', { x: 16, y: 18, vx: 3.3 });
          f.fx('zeph:puff', { x: 14, y: 24 });
        }
      },
    },
    ai: { type: 'projectile', range: [40, 220] },
  },
  // CRANE DIVE
  sspecial: {
    anim: 'sspecial', total: 44, limit: 1, noDrift: true, gravity: 0, friction: 0.5, landLag: 14,
    sfx: { 8: 'dash' },
    onStart: (f) => {
      f.moveData.air = !f.ground;
      f.moveData.emp = spendPip(f) > 0;
      if (f.moveData.emp) f.flash = 6;
    },
    onFrame: (f, w, t) => {
      const md = f.moveData, emp = md.emp;
      const end = emp ? 30 : 23;
      if (t < 8) {
        f.vx *= 0.85;
        if (!f.ground) f.vy = Math.min(f.vy * 0.8, 0.6);
      } else if (t === 8) {
        if (md.air) f.setVel(emp ? 5.0 : 4.3, emp ? -2.4 : -3.3);
        else { f.setVel(emp ? 5.0 : 4.4, emp ? 3.4 : 3.0); f.moveAir = true; }
      } else if (t <= end) {
        if (!md.air && !f.ground) f.vy += f.stats.gravity * (emp ? 0.5 : 0.75);
        if (t % 3 === 0) f.fx('zeph:streak', { x: -6, y: 18 });
      } else {
        if (t === end + 1 && emp && !md.burst) craneBurst(f, w);
        if (!f.ground) { f.vy = Math.min(f.vy + f.stats.gravity, f.stats.fallSpeed); f.vx *= 0.94; }
      }
    },
    onLand: (f, w) => { if (f.moveData.emp && !f.moveData.burst && f.mf > 8) craneBurst(f, w); },
    hitboxes: [
      { start: 9, end: 15, at: 'toeF', r: 7, dmg: 10, angle: 40, bkb: 3.0, kbg: 3.0, group: 0 },
      { start: 9, end: 15, at: 'kneeF', r: 6, dmg: 8, angle: 45, bkb: 2.8, kbg: 2.4, group: 0 },
      { start: 16, end: 28, at: 'toeF', r: 6, dmg: 7, angle: 45, bkb: 2.6, kbg: 2.2, group: 0 },
    ],
    ai: { type: 'rush', range: [40, 120] },
  },
  // UPDRAFT
  uspecial: {
    anim: 'uspecial', total: 70, limit: 1, helpless: true, ledgeSnap: 8, drift: 0.8, gravity: 0,
    sfx: { 4: 'whoosh' },
    onStart: (f) => {
      const n = spendPip(f, 3);
      f.moveData.riseEnd = 5 + 19 + n * 7;
      f.moveData.n = n;
      if (n) f.flash = 6 + n * 3;
    },
    onFrame: (f, w, t) => {
      const md = f.moveData;
      if (t < 5) { f.vy = Math.min(f.vy, 0) * 0.5; f.vx *= 0.8; }
      if (t === 4) {
        const p = f.shoot('twister', { x: 0, y: -8, vx: 0, data: { until: md.riseEnd } });
        if (p) p.data.ownerId = f.id;
      }
      if (t >= 5 && t <= md.riseEnd) {
        f.vy = -5.0; if (f.ground) f.leaveGround();
        // The whirlwind hugs cliffs: if a solid floor overhangs him, it slides him out from under it.
        const lip = underLip(f, w);
        if (lip) f.vx = lip * 2.6;
        if ((t - 5) % 5 === 0) {
          const c = f.center();
          w.burst(f, { x: c[0], y: c[1] + 6, r: 15, dmg: 1.5, angle: 90, fixed: 3.2, element: 'wind', dir: 'away' });
        }
      }
      if (t === md.riseEnd + 1) {
        const c = f.center();
        w.burst(f, { x: c[0], y: c[1] - 6, r: 17, dmg: 5, angle: 80, bkb: 3.6, kbg: 2.8, element: 'wind' });
        f.fx('zeph:puff', { x: 0, y: 40 });
      }
      if (t > md.riseEnd) f.vy = Math.min(f.vy + f.stats.gravity, f.stats.fallSpeed);
      if (t > md.riseEnd + 20) f.endMove();
    },
    hitboxes: [
      { start: 4, end: 6, at: 'hip', r: 11, dmg: 3, angle: 88, bkb: 3.2, kbg: 1.0, ...WIND },
    ],
    ai: { type: 'recovery' },
  },
  // STILL WATER (grounded) — held meditation that gathers Gale.
  dspecial: {
    anim: 'meditateIn', total: 10, air: 'plunge',
    events: { 9: (f) => { f.move = null; f.startMove('stillwater'); } },
  },
  stillwater: {
    anim: 'meditate', total: 600, special: true, iasa: 6,
    onStart: (f) => { f.moveData.acc = 0; },
    onFrame: (f, w, t) => {
      const d = f.data;
      const holding = f.held('special') || (d.cpuMed > 0);
      if (!holding || !f.ground) { f.move = null; f.startMove('stillout'); return; }
      if (d.gale < 3) {
        f.moveData.acc++;
        if (f.moveData.acc % 10 === 0) f.fx('zeph:mote', { x: (f.moveData.acc % 20 ? 14 : -14), y: 8 });
        if (f.moveData.acc >= 40) {
          f.moveData.acc = 0;
          d.gale = Math.min(3, d.gale + 1);
          f.flash = 5; f.sfx(d.gale === 3 ? 'buff' : 'ping', 0.7);
          f.fx('zeph:swirl', { x: 0, y: 26 });
        }
      } else if (t % 24 === 0) f.fx('zeph:mote', { x: 0, y: 46 });
    },
    hitboxes: [
      { start: 0, end: 599, at: 'chest', r: 30, wind: [1.1, 0], dir: 'away', rehit: 2 },
    ],
  },
  stillout: { anim: 'meditateOut', total: 14, special: true },
  // Air dspecial: a fast downward staff plunge with a landing shockwave.
  plunge: {
    anim: 'plunge', total: 50, special: true, noDrift: false, drift: 0.3, gravity: 0, landLag: 16,
    sfx: { 7: 'swingL' },
    onFrame: (f, w, t) => {
      if (t < 7) { f.vy = t < 3 ? -1.2 : 0; f.vx *= 0.85; }
      else f.vy = Math.min(7.5, f.vy + 1.2);
      if (t > 8 && t % 3 === 0) f.fx('zeph:streak', { x: 0, y: 34, dir: f.facing });
    },
    onLand: (f, w) => {
      if (f.mf < 7) return;
      w.burst(f, { x: f.x, y: f.y - 6, r: 20, dmg: 5, angle: 40, bkb: 3.0, kbg: 2.2, element: 'wind' });
      f.fx('dustLand', { x: 0, y: 0 }); f.fx('zeph:puff', { x: 10, y: 4 }); f.fx('zeph:puff', { x: -10, y: 4, dir: -f.facing });
      f.sfx('thud');
    },
    hitboxes: [
      { start: 7, end: 14, at: 'wTip', r: 7, dmg: 10, angle: 275, bkb: 2.4, kbg: 3.6 },
      { start: 15, end: 48, at: 'wTip', r: 6, dmg: 7, angle: 65, bkb: 2.6, kbg: 2.0 },
    ],
  },
};

// Is a solid platform directly overhead (within 160 px)? Returns the direction
// (-1 / +1) toward its nearest edge, or 0.
function underLip(f, w) {
  const st = w && w.stage;
  if (!st || !st.platforms) return 0;
  for (const p of st.platforms) {
    if (p.type !== 'solid') continue;
    const bottom = p.y + (p.h || 0);
    if (f.x <= p.x - 2 || f.x >= p.x + p.w + 2) continue;
    const top = f.y - (f.stats.h || 40); // head
    if (top < bottom - 4 || top - bottom > 120) continue;
    return (f.x - p.x) < (p.x + p.w - f.x) ? -1 : 1;
  }
  return 0;
}

function craneBurst(f, w) {
  f.moveData.burst = true;
  const [x, y] = f.jointPos('toeF');
  w.burst(f, { x, y, r: 22, dmg: 5, angle: 55, bkb: 3.4, kbg: 3.0, element: 'wind' });
  w.burst(f, { x, y, r: 44, wind: [3.2, 1.4] });
  f.fx('zeph:burst', { x: 18, y: 12 });
  f.sfx('whoosh');
}

// ---------------------------------------------------------------------------
// Projectiles

const GUST_CORE = { dmg: 3, angle: 45, bkb: 2.0, kbg: 0.8, element: 'wind', group: 1, r: 11 };
const GUST_WIND = { wind: [0.95, 0], r: 15, group: 0, rehit: 3 };

const projectiles = {
  gust: {
    r: 8, life: 58, collide: 'none', pierce: true, hp: 1,
    // Core damages once per target; the rest of the gust just pushes.
    hit: (p) => (p.data.core ? GUST_CORE : GUST_WIND),
    onFrame: (p, w) => {
      p.vx *= 0.985;
      p.data.core = false;
      for (const t of w.fighters) {
        if (t.dead || t.team === p.team) continue;
        if (p.hitMemo.has(t.id * 100 + 1)) continue;
        const c = t.center();
        if (Math.abs(c[0] - p.x) < 30 && Math.abs(c[1] - p.y) < 24) { p.data.core = true; break; }
      }
    },
    sprite: {
      size: [28, 22], frames: 4, fps: 14,
      // A rolling wind scroll: a thick spiral that turns as it travels.
      draw(L, i) {
        const ph = -i * Math.PI / 2;
        let px = null, py = null;
        for (let s = 0; s <= 30; s++) {
          const a = ph + s * 0.36, r = 9 - s * 0.26;
          const x = Math.cos(a) * r, y = Math.sin(a) * r * 0.8;
          if (px !== null) L.line(px, py, x, y, s < 12 ? 'a' : s < 24 ? 'w' : 'a', s < 8 ? 2 : 1);
          px = x; py = y;
        }
        L.line(-13, 3, -6, 3, 'a', 1); L.line(-12, -4, -7, -4, 'a', 1); L.line(-9, 7, -4, 7, 'w', 1);
      },
      outline: 'A',
    },
    onDeath: (p, w) => w.emit({ type: 'fx', name: 'zeph:puff', x: p.x, y: p.y, dir: p.facing, char: 'zeph', pal: p.pal }),
  },
  bolt: {
    r: 6, life: 34, collide: 'die', hp: 1,
    hit: { dmg: 9, angle: 38, bkb: 3.1, kbg: 4.4, element: 'elec' },
    sprite: {
      size: [28, 14], frames: 3, fps: 20,
      draw(L, i) {
        const zz = [[-12, 0], [-7, 3], [-3, -2], [2, 3], [6, -2], [12, 0]];
        const o = i === 1 ? 1 : 0;
        for (let k = 0; k < zz.length - 1; k++) {
          L.line(zz[k][0], zz[k][1] * (i === 2 ? -1 : 1) + o, zz[k + 1][0], zz[k + 1][1] * (i === 2 ? -1 : 1) + o, 'a', 3);
        }
        for (let k = 0; k < zz.length - 1; k++) {
          L.line(zz[k][0], zz[k][1] * (i === 2 ? -1 : 1) + o, zz[k + 1][0], zz[k + 1][1] * (i === 2 ? -1 : 1) + o, 'w', 1);
        }
        L.disc(11, 0, 2, 'w');
      },
      outline: 'A',
    },
    onDeath: (p, w) => w.emit({ type: 'fx', name: 'hit', x: p.x, y: p.y, dir: p.facing, size: 1, element: 'elec' }),
  },
  // The whirlwind under Updraft: follows Zeph while he rises, then disperses.
  twister: {
    r: 12, life: 90, collide: 'none', pierce: true, reflectable: false, destructible: false, hp: Infinity,
    hit: { wind: [0.2, 1.3], r: 16, rehit: 4 },
    onFrame: (p, w) => {
      const o = w.fighters[p.data.ownerId];
      const riding = o && !o.dead && o.state === 'attack' && o.move && o.move.name === 'uspecial' && o.mf <= p.data.until;
      if (riding) { p.x = o.x; p.y = o.y + 10; }
      else if (!p.data.free) { p.data.free = true; p.life = Math.min(p.life, p.age + 14); p.vy = -0.6; }
    },
    sprite: {
      size: [30, 34], frames: 4, fps: 16,
      draw(L, i) {
        for (let y = -15; y <= 15; y += 2) {
          const t = (y + 15) / 30; // 0 bottom .. 1 top
          const rw = 2 + t * 11;
          const ph = i * 1.6 + y * 0.45;
          const x0 = Math.cos(ph) * rw, x1 = Math.cos(ph + 2.2) * rw;
          L.line(Math.min(x0, x1), y, Math.max(x0, x1), y, (y / 2) % 2 ? 'a' : 'A', 1);
          L.px(Math.cos(ph) * rw, y + 1, 'w');
        }
      },
      outline: false,
    },
    blinkOut: 10,
  },
};

// ---------------------------------------------------------------------------
// Effects

const fx = {
  swirl: {
    size: [26, 26], frames: 6, fps: 15, loop: false,
    draw(L, i) {
      const r0 = 3 + i * 1.7;
      let px = null, py = null;
      for (let s = 0; s <= 14; s++) {
        const a = i * 0.7 + s * 0.42, r = r0 - s * 0.22;
        const x = Math.cos(a) * r, y = Math.sin(a) * r;
        if (px !== null && s > i) L.line(px, py, x, y, s < 5 ? 'w' : i < 4 ? 'a' : 'A', 1);
        px = x; py = y;
      }
    },
    outline: false,
  },
  puff: {
    size: [26, 18], frames: 5, fps: 15,
    draw(L, i) {
      for (let k = 0; k < 3; k++) {
        const y = (k - 1) * 4, x = i * 2.4 - 4 + (k === 1 ? 2 : 0);
        const len = 9 - i * 1.4 - (k === 1 ? 0 : 2);
        if (len > 0) L.line(x - len, y, x, y, i < 2 ? 'w' : 'a', 1);
        if (len > 2) L.px(x + 1, y - 1, 'A');
      }
    },
    outline: false, loop: false,
  },
  burst: {
    size: [50, 36], frames: 6, fps: 16, loop: false,
    draw(L, i) {
      const r = 5 + i * 3.6;
      for (let k = 0; k < 4; k++) {
        const a0 = k * Math.PI / 2 + i * 0.3;
        let px = null, py = null;
        for (let s = 0; s <= 6; s++) {
          const a = a0 + s * 0.2, rr = r - s * 0.35;
          const x = Math.cos(a) * rr, y = Math.sin(a) * rr * 0.7;
          if (px !== null) L.line(px, py, x, y, s < 3 && i < 4 ? 'w' : i < 4 ? 'a' : 'A', 1);
          px = x; py = y;
        }
      }
      if (i < 2) L.disc(0, 0, 3 - i, 'w');
    },
    outline: false,
  },
  streak: {
    size: [16, 8], frames: 4, fps: 15,
    draw(L, i) {
      L.line(-6 + i, 1, 4 - i * 2, 1, i < 2 ? 'a' : 'A', 1);
      if (i < 3) L.line(-4 + i, -2, 2 - i, -2, 'w', 1);
    },
    outline: false, loop: false,
  },
  mote: {
    size: [8, 14], frames: 5, fps: 10,
    draw(L, i) {
      L.px(Math.sin(i * 1.3) * 2, i * 2.2 - 4, i < 3 ? 'w' : 'a');
      L.px(Math.sin(i * 1.3 + 2) * 2, i * 2.2 - 6, 'A');
    },
    outline: false, loop: false,
  },
};

// ---------------------------------------------------------------------------
// Portrait: 48x48 bust, light from the upper left.

function portrait(L) {
  const B = L.buf;
  // --- bo staff resting against the shoulder (behind everything)
  L.line(-21, 0, -12, 40, 'k', 2); L.line(-20, 0, -11, 40, 'K', 1);
  L.line(-12, 37, -11, 41, 'b', 2); L.px(-11, 41, 'y');
  // --- robe shoulders (bottom)
  L.ellipse(-1, 0, 24, 12, 'i');
  L.ellipse(-6, 4, 14, 6, 'j');
  L.poly([[-24, 0], [-24, 6], [-14, 9], [-8, 0]], 'I');
  // saffron over-robe draped over the far shoulder, diagonally across
  L.poly([[2, 11], [12, 10], [23, 2], [23, 0], [8, 0]], 's');
  L.poly([[12, 10], [16, 8], [23, 3], [23, 1]], 'S');
  L.line(3, 10, 10, 1, 'y', 1);
  L.line(4, 11, 12, 10, 'y', 1);
  // feathered collar
  L.ellipse(-4, 10, 9, 4, 'g');
  L.ellipse(-7, 11, 5, 2, 'h');
  L.ellipse(0, 8, 5, 2, 'G');
  // --- neck: an S curve from the collar up to the head
  const neck = [[-2, 8], [-6, 13], [-6, 17], [-3, 20], [0, 22]];
  const wd = [10, 9, 8, 8, 8];
  for (let k = 0; k < neck.length - 1; k++) L.taper(neck[k][0], neck[k][1], neck[k + 1][0], neck[k + 1][1], 'g', wd[k], wd[k + 1]);
  // white throat on the front side, dark streaks down it
  const fr = [[2, 8], [-2, 13], [-2, 17], [1, 20], [4, 22]];
  for (let k = 0; k < fr.length - 1; k++) L.taper(fr[k][0], fr[k][1], fr[k + 1][0], fr[k + 1][1], 'w', 4, 4);
  L.px(1, 10, 'c'); L.px(0, 11, 'G'); L.px(-1, 15, 'c'); L.px(-1, 16, 'G'); L.px(0, 20, 'c');
  // soft shading down the back of the neck, shadow under the jaw
  for (let k = 0; k < neck.length - 1; k++) L.line(neck[k][0] - 3, neck[k][1], neck[k + 1][0] - 3, neck[k + 1][1], 'G', 2);
  // --- crest plume, swept far back (drawn before the head)
  L.taper(-5, 32, -17, 35, 'c', 4, 2);
  L.taper(-17, 35, -23, 34, 'c', 2, 1);
  L.taper(-6, 30, -19, 28, 'c', 3, 1);
  L.line(-19, 28, -23, 26, 'c', 1);
  L.line(-9, 33, -16, 35, 'G', 1);
  // --- head
  L.ellipse(0, 28, 9, 8, 'w');
  L.ellipse(-4, 22, 5, 2, 'W');
  L.ellipse(5, 22, 3, 1, 'W');
  L.ellipse(-2, 34, 5, 1, 'h');
  // black eye stripe from the eye back into the plume
  L.taper(4, 30, -3, 31, 'c', 2, 2);
  L.taper(-3, 31, -9, 33, 'c', 2, 3);
  // --- beak: long golden dagger, light on top
  L.poly([[6, 30], [23, 24], [23, 23], [6, 24]], 'b');
  L.poly([[6, 26], [23, 23], [6, 24]], 'B');
  L.line(7, 29, 21, 24, 'y', 1);
  L.line(8, 26, 22, 23, 'S', 1);
  // --- eye: gold iris, dark pupil, calm half-closed lid, one glint
  L.rect(1, 27, 4, 28, 'b');
  L.rect(2, 27, 4, 27, 'B');
  L.px(3, 28, 'c'); L.px(3, 27, 'c');
  L.px(1, 28, 'y');
  L.line(0, 29, 5, 29, 'c', 1);
  L.px(6, 28, 'c');
  L.line(1, 26, 4, 26, 'W', 1);
  // --- outline (dark storm indigo, not black)
  const ol = L.c('o');
  B.outline(ol);
  // --- wind curls in the backdrop (no outline)
  const curl = (cx, cy, r, k) => { for (let s = 0; s < 16; s++) { const a = s * 0.38 + k; const rr = r - s * 0.22; L.px(cx + Math.round(Math.cos(a) * rr), cy + Math.round(Math.sin(a) * rr), s < 5 ? 'w' : 'a'); } };
  const bg = (x, y, k) => { if (!(B.get(L.X(x), L.Y(y)) >>> 24)) L.px(x, y, k); };
  for (let x = -23; x <= -10; x++) bg(x, 44 - Math.round(Math.sin(x * 0.4) * 1.2), x < -14 ? 'A' : 'a');
  for (let x = 10; x <= 22; x++) bg(x, 41 + Math.round(Math.sin(x * 0.5)), 'a');
  for (let x = 13; x <= 23; x++) bg(x, 16 + Math.round(Math.sin(x * 0.6)), 'A');
  void curl;
}

// ---------------------------------------------------------------------------

export default {
  id: 'zeph',
  name: 'Zeph',
  title: 'The Storm Heron',
  blurb: 'A heron monk who fights from the end of a long staff. Meditate to gather Gale, then spend it on thunder, wind and flight.',
  difficulty: 3,
  palette,
  alts: [
    // Night heron: dark plumage, crimson and black robes
    { g: '#4b4f68', G: '#30334a', h: '#7c84a3', w: '#d9dce8', W: '#9da3b8', c: '#121322', s: '#c73a3a', S: '#7e1f2c', y: '#f07a5a', i: '#2a2a36', I: '#18181f', j: '#454559', a: '#ffd2e0', A: '#e07a9a' },
    // Snow egret: white plumage, teal robes
    { g: '#d7dde8', G: '#a7b0c4', h: '#ffffff', w: '#ffffff', W: '#cfd6e3', c: '#5a6380', s: '#3fb5a3', S: '#227366', y: '#8ff0d8', i: '#3d5a7a', I: '#283c55', j: '#5f83a8', b: '#2b2b33', B: '#14141a', k: '#c9b08a', K: '#8a7354' },
    // Dawn heron: rosy plumage, leaf-green and gold robes
    { g: '#b48a9c', G: '#7c5a6e', h: '#e2bccb', c: '#4a2a3e', s: '#e3c34a', S: '#a0842a', y: '#fff08a', i: '#3e7a4a', I: '#285234', j: '#5fa86a', a: '#ffe7a8', A: '#e8b04a' },
  ],
  stats: {
    weight: 89, walkSpeed: 1.0, runSpeed: 2.45, groundAccel: 0.36,
    airSpeed: 2.45, airAccel: 0.2, gravity: 0.3, fallSpeed: 4.0, fastFallSpeed: 6.4,
    jumpSpeed: 7.0, hopSpeed: 4.6, djumpSpeed: 6.1, jumps: 3,
    w: 7, h: 46, bodyR: 6, shieldR: 23, grabRange: 18, ledgeReach: [12, 34],
  },
  rig,
  anims,
  moves,
  projectiles,
  fx,
  portrait,
  portraitBg: ['#6f8fb8', '#1e2444'],
  icon: [
    '..hhww......',
    '.hwwwwh.....',
    'ccccccwh....',
    '.wWwbcwbbbb.',
    '..WwwwwBBBBb',
    '..WWwwW.....',
    '...WWw......',
    '...Wgg......',
    '..gggG......',
    '.sgggGi.....',
    'ssyiiiii....',
  ],
  hurt: [
    { at: 'head', r: 4.5 },
    { at: 'chest', r: 6 },
    { at: 'hip', r: 6 },
    { at: 'kneeF', r: 3.5 },
    { at: 'kneeB', r: 3.5 },
  ],

  onSpawn(f) { f.data.gale = 0; f.data.cpuMed = 0; f.data.medCd = 120; f.data.spentT = 0; },

  onUpdate(f, w) {
    const d = f.data;
    if (d.gale === undefined) d.gale = 0;
    if (d.spentT > 0) d.spentT--;
    if (d.medCd > 0) d.medCd--;
    if (d.cpuMed > 0) d.cpuMed--;
    // CPU players have no way to "hold" a special; meditate when there is room.
    if (f.cpu && !globalThis.__noMed) {
      const o = f.nearestOpponent();
      const dist = o ? Math.hypot(o.x - f.x, o.y - f.y) : 999;
      const meditating = f.state === 'attack' && f.move && (f.move.name === 'stillwater' || f.move.name === 'dspecial');
      if (meditating && o && o.state !== 'respawn' && dist < 150) d.cpuMed = 0;
      if (!meditating && d.gale < 3 && d.medCd <= 0 && f.ground && (f.state === 'idle' || f.state === 'walk') &&
          (!o || o.state === 'respawn' || dist > 250)) {
        d.cpuMed = 44 * (3 - d.gale) + 12;
        d.medCd = 200;
        f.startMove('dspecial');
      }
    }
  },

  onHurt(f, attacker, hb, w) {
    if (f.launchK >= C.TUMBLE_K && f.data.gale > 0) {
      f.data.gale--;
      f.data.spentT = 20;
      w.emit({ type: 'fx', name: 'zeph:swirl', x: f.x - 8, y: f.y - 30, dir: 1, char: 'zeph', pal: f.pal });
    }
  },

  meter(f) { return { value: gale(f) / 3, color: '#a8f2ff' }; },

  // Gale pips: small swirls orbiting him.
  overlay(f, R) {
    const n = gale(f);
    if (!n || f.dead || f.invisible || f.state === 'respawn') return;
    const pal = f.char.palettes[f.pal] || f.char.palettes[0];
    const ca = pal.a || '#a8f2ff', cA = pal.A || '#56bcd8', cw = pal.w || '#ffffff';
    const fr = f.world ? f.world.frame : 0;
    const cx = f.x, cy = f.y - 26;
    for (let i = 0; i < n; i++) {
      const a = fr * 0.07 + i * (Math.PI * 2 / 3);
      const x = Math.round(cx + Math.cos(a) * 15), y = Math.round(cy + Math.sin(a) * 6);
      const back = Math.sin(a) < 0;
      const al = back ? 0.55 : 1;
      // a tiny curl: arc over the top, hook underneath, bright core
      R.rect(x - 1, y - 2, 3, 1, ca, al);
      R.rect(x - 2, y - 1, 1, 2, ca, al);
      R.rect(x + 2, y - 1, 1, 1, cA, al);
      R.rect(x, y, 1, 1, cw, al);
      R.rect(x - 1, y + 1, 3, 1, cA, al);
      // short wake trailing behind its orbit
      const tx = Math.round(-Math.sin(a) * 4), ty = Math.round(Math.cos(a) * 1.5);
      R.rect(x + tx - 1, y + ty, 2, 1, ca, al * 0.45);
    }
  },
};
