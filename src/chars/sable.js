// SABLE — the Night-Market Shadow. Rushdown cat thief with a reverse-grip
// dagger, a three-hit jab chain and a smoke decoy she can swap places with.
//
// Unique mechanic — SHADOW DECOY (dspecial): leaves a smoky after-image of
// Sable where she stands (a stationary projectile, ~5 s). Pressing dspecial
// again swaps places with it (brief intangibility, a dark burst at both
// ends). A foe that strikes the decoy pops it and is slowed by the smoke.
// After the decoy is used, popped or fades there is a short cooldown. The HUD
// meter shows the decoy's remaining time (violet), the cooldown (grey) or
// "ready" (amber).

import { drawPose, samplePose } from '../gfx/rig.js';
import { bayer } from '../gfx/pixbuf.js';

const WR = 200; // resting dagger angle: reverse grip, blade down along the wrist

const palette = {
  o: '#140d1f', // outline: deep blue-violet, never pure black
  f: '#4b4569', F: '#2f2a47', g: '#7a7299', // charcoal fur: base / shade / highlight
  m: '#b8afc9', M: '#7d7597', // pale muzzle & chest / shade
  p: '#9a5577', // inner ear
  e: '#ffb52e', E: '#fff1a6', // amber eyes / glint
  r: '#b3243a', R: '#6e1530', q: '#e8556a', // crimson cloth: base / shade / highlight
  w: '#cfc3a6', W: '#8c826b', // forearm wraps
  s: '#d3d9e8', S: '#79809a', x: '#ffffff', // dagger steel
};

const head = {
  at: [5, 12],
  frames: {
    idle: [
      '..g......g...',
      '..ff....gf...',
      '.fpf...fpf...',
      '.fpff.fppf...',
      '.fffffffff...',
      'Ffffffffggf..',
      'RRrrrrrrqqr..',
      'Rrrrrrroeer..',
      'RRrrrrroEer..',
      '.Fffffffmmmmo',
      '.FFffffmmmmM.',
      '..FFfffMMMM..',
      '...FFFF......',
    ],
    atk: [
      '..g......g...',
      '..ff....gf...',
      '.fpf...fpf...',
      '.fpff.fppf...',
      '.fffffffff...',
      'Ffffffffggf..',
      'RRrrrrrrqrr..',
      'Rrrrrrrrooe..',
      'RRrrrrroEer..',
      '.Fffffffmmmmo',
      '.FFffffmmoxx.',
      '..FFfffMoxM..',
      '...FFFF......',
    ],
    hurt: [
      '.g........g..',
      '.ff......gf..',
      '.fpf....fpf..',
      '..fff.ffpf...',
      '.fffffffff...',
      'Ffffffffggf..',
      'RRrrrrrrqqr..',
      'Rrrrrrroorr..',
      'RRrrrrrrEor..',
      '.Fffffffmmmmo',
      '.FFffffmmooM.',
      '..FFfffMMMM..',
      '...FFFF......',
    ],
    smug: [
      '..g......g...',
      '..ff....gf...',
      '.fpf...fpf...',
      '.fpff.fppf...',
      '.fffffffff...',
      'Ffffffffggf..',
      'RRrrrrrrqqr..',
      'Rrrrrrrooor..',
      'RRrrrrrreer..',
      '.Fffffffmmmmo',
      '.FFffffmmmmM.',
      '..FFfffMMoM..',
      '...FFFF......',
    ],
  },
};

const torso = {
  hip: [4, 9], neck: [4, 0], shF: [5, 2], shB: [3, 2], lgF: [5, 9], lgB: [3, 9],
  grid: [
    '...ff....',
    '..gffmm..',
    '.gfffmmm.',
    '.Fffmmmm.',
    '.FffmmM..',
    '..FfmM...',
    '..rrrqr..',
    '..RrRrr..',
    '..fFfff..',
    '..FFff...',
  ],
};

// Tail: a chain of segments whose angles follow pose.extra.tail = [base, curl, wave].
function drawTail(L, j, p) {
  const t = (p.extra && p.extra.tail) || [-70, -18, 0];
  const base = t[0], curl = t[1], wave = t[2] || 0;
  let x = j.hip[0] - 3, y = j.hip[1] + 1;
  const n = 7, seg = 3.6 * (t[3] === undefined ? 1 : t[3]);
  for (let i = 0; i < n; i++) {
    const a = (base + curl * i + wave * Math.sin(i * 1.15)) * Math.PI / 180;
    const nx = x + Math.sin(a) * seg, ny = y - Math.cos(a) * seg;
    const d0 = i < 3 ? 3 : 2, d1 = i < 2 ? 3 : i < 5 ? 2 : 1;
    L.taper(x, y, nx, ny, i === n - 1 ? 'g' : 'f', d0, d1);
    x = nx; y = ny;
  }
  L.shade('f', 'F', 'g');
}

// Bandana tails trailing from the knot behind the head.
function drawBand(L, j, p) {
  const b = (p.extra && p.extra.band) !== undefined ? p.extra.band : -70;
  const flip = p.headFlip ? -1 : 1;
  const kx = j.headAt[0] - 5 * flip, ky = j.headAt[1] + 5;
  for (let k = 0; k < 2; k++) {
    const a0 = (b + (k ? -22 : 0)) * flip * Math.PI / 180;
    const len = k ? 5 : 7;
    const mx = kx + Math.sin(a0) * len * 0.55, my = ky - Math.cos(a0) * len * 0.55;
    const a1 = a0 - 0.45 * flip;
    const ex = mx + Math.sin(a1) * len * 0.5, ey = my - Math.cos(a1) * len * 0.5;
    L.taper(kx, ky, mx, my, k ? 'R' : 'r', 2, 2);
    L.taper(mx, my, ex, ey, k ? 'R' : 'r', 2, 1);
  }
  L.px(kx, ky, 'q');
}

const rig = {
  hipH: 15,
  torso, head,
  armF: { len: [5, 5], w: [3, 3], col: ['f', 'w'], sh: ['F', 'W'], hi: ['g', null], hand: { d: 3, col: 'g', sh: 'f' } },
  armB: { len: [5, 5], w: [3, 3], col: ['F', 'W'], sh: [null, null], hi: [null, null], hand: { d: 3, col: 'f' } },
  legF: { len: [7, 6], w: [4, 3], col: ['f', 'f'], sh: ['F', 'F'], hi: ['g', 'g'], foot: { len: 4, d: 3, col: 'f', sh: 'F' } },
  legB: { len: [7, 6], w: [4, 3], col: ['F', 'F'], sh: [null, null], hi: [null, null], foot: { len: 4, d: 3, col: 'F' } },
  weapon: {
    hand: 'F', len: 10, rest: WR,
    draw(L, hx, hy, ang) {
      const r = (ang * Math.PI) / 180;
      const dx = Math.sin(r), dy = -Math.cos(r);
      const nx = -dy, ny = dx;
      L.px(hx - dx * 2, hy - dy * 2, 'S');
      L.line(hx - dx, hy - dy, hx + dx, hy + dy, 'r', 1);
      L.line(hx + dx * 2 - nx, hy + dy * 2 - ny, hx + dx * 2 + nx, hy + dy * 2 + ny, 'S', 1);
      let px = hx + dx * 3, py = hy + dy * 3;
      for (let i = 3; i <= 10; i++) {
        const c = ((i - 3) / 7) ** 2 * 2.2;
        const qx = hx + dx * i + nx * c, qy = hy + dy * i + ny * c;
        L.line(px, py, qx, qy, i < 8 ? 's' : 'x', i < 7 ? 2 : 1);
        px = qx; py = qy;
      }
      L.line(hx + dx * 4 - nx * 0.6, hy + dy * 4 - ny * 0.6, hx + dx * 7 - nx * 0.2, hy + dy * 7 - ny * 0.2, 'S', 1);
    },
  },
  extras: [
    { name: 'tail', z: 'back', draw: drawTail },
    { name: 'band', z: 'back', draw: drawBand },
  ],
  stand: {
    hip: [0, -1], lean: 10,
    armF: [40, 80], armB: [-20, 70],
    legF: { to: [5, 0] }, legB: { to: [-4, 0] },
    weapon: WR,
    extra: { tail: [-70, -18, 0], band: -70 },
  },
};

// ---------------------------------------------------------------------------
// Animations

const TAIL = [-70, -18, 0];
const STAND = {
  hip: [0, -1], lean: 10, head: [0, 0], headFrame: 'idle', headFlip: false, rot: 0,
  armF: [40, 80], armB: [-20, 70], legF: { to: [5, 0] }, legB: { to: [-4, 0] },
  weapon: WR, extra: { tail: TAIL, band: -70 },
};
const AIR = {
  hip: [0, 1], lean: 6, head: [0, 0], headFrame: 'idle', headFlip: false, rot: 0,
  armF: [60, 70], armB: [-40, 60], legF: [40, -70], legB: [-10, -50],
  weapon: WR, extra: { tail: [-110, -14, 10], band: -110 },
};
const CROUCH = {
  hip: [1, -8], lean: 34, head: [2, -1], armF: [60, 70], armB: [30, 80],
  legF: { to: [6, 0] }, legB: { to: [-6, 0] }, extra: { tail: [-82, -4, 8, 1], band: -85 },
};

// Sky Scratch: one pose pointing "up" (the dash direction), rotated per direction.
function skyAnim(rot) {
  return {
    dur: 30, keys: [
      { t: 0, ...STAND, headFrame: 'atk', rot, hip: [0, -3], lean: 4, armF: [150, 30], armB: [140, 40], legF: [40, -60], legB: [-10, -40], extra: { tail: [-30, -6, 0], band: -20 } },
      { t: 2, ease: 'in', hip: [0, 1], lean: 0, armF: [176, 2], armB: [168, 6], legF: [6, -6], legB: [-8, -14], weapon: 150, extra: { tail: [-6, 4, 14], band: -8 } },
      { t: 6, armF: [180, 0], armB: [172, 4], extra: { tail: [-4, -4, -14], band: -4 } },
      { t: 10, armF: [178, 2], extra: { tail: [-8, 4, 12], band: -12 } },
      { t: 18, ease: 'io', rot: rot * 0.4, armF: [150, -30], armB: [-150, 30], legF: [20, -30], legB: [-20, -20], extra: { tail: [-120, -10, 10], band: -120 } },
      { t: 30, ease: 'io', ...AIR, headFrame: 'hurt', rot: 0, armF: [150, -20], armB: [-150, 20], legF: [15, -20], legB: [-15, -20] },
    ],
  };
}

const anims = {
  // --- base overrides
  idle: {
    loop: true, dur: 64, step: 8, keys: [
      { t: 0, ...STAND },
      { t: 16, ease: 'io', extra: { tail: [-62, -24, 14], band: -64 } },
      { t: 32, ease: 'io', hip: [0, -2], armF: [44, 84], armB: [-22, 74], extra: { tail: [-76, -14, -10], band: -76 } },
      { t: 48, ease: 'io', hip: [0, -1], extra: { tail: [-66, -22, 6], band: -66 } },
      { t: 64, ease: 'io', ...STAND },
    ],
  },
  walk: {
    loop: true, dur: 36, step: 4, keys: [
      { t: 0, ...STAND, lean: 16, hip: [0, -2], legF: { to: [6, 0] }, legB: { to: [-6, 0] }, armF: [10, 90], armB: [30, 60], extra: { tail: [-72, -16, 10], band: -78 } },
      { t: 9, legF: { to: [0, 0] }, legB: { to: [1, 3] }, hip: [0, -1], armF: [25, 85], armB: [10, 60], extra: { tail: [-66, -20, -6], band: -72 } },
      { t: 18, legF: { to: [-6, 0] }, legB: { to: [6, 0] }, hip: [0, -2], armF: [45, 80], armB: [-10, 60], extra: { tail: [-72, -16, -10], band: -78 } },
      { t: 27, legF: { to: [1, 3] }, legB: { to: [0, 0] }, hip: [0, -1], armF: [25, 85], armB: [10, 60], extra: { tail: [-66, -20, 6], band: -72 } },
    ],
  },
  run: {
    loop: true, dur: 20, step: 2, keys: [
      { t: 0, ...STAND, lean: 36, hip: [2, -3], head: [1, -1], legF: { to: [10, 2] }, legB: { to: [-9, 4] }, armF: [-70, 40], armB: [-80, 30], extra: { tail: [-84, -4, 6], band: -96 } },
      { t: 5, legF: { to: [2, 0] }, legB: { to: [-4, 7] }, hip: [2, -2], extra: { tail: [-86, -2, -6], band: -92 } },
      { t: 10, legF: { to: [-9, 4] }, legB: { to: [10, 2] }, hip: [2, -4], extra: { tail: [-84, -4, 6], band: -98 } },
      { t: 15, legF: { to: [-4, 7] }, legB: { to: [2, 0] }, hip: [2, -2], extra: { tail: [-86, -2, -6], band: -92 } },
    ],
  },
  skid: {
    dur: 10, keys: [
      { t: 0, ...STAND, lean: -16, hip: [-2, -4], legF: { to: [9, 0] }, legB: { to: [-3, 0] }, armF: [80, 30], armB: [60, 40], extra: { tail: [-20, -10, 0], band: -20 } },
      { t: 10, ease: 'out', lean: -4, hip: [-1, -2], extra: { tail: [-50, -16, 0], band: -50 } },
    ],
  },
  crouch: {
    dur: 6, keys: [
      { t: 0, ...STAND },
      { t: 6, ease: 'out', ...CROUCH },
    ],
  },
  jumpsquat: {
    dur: 3, keys: [
      { t: 0, ...STAND },
      { t: 3, ease: 'out', hip: [0, -6], lean: 24, armF: [-20, 60], armB: [-40, 50], extra: { tail: [-60, -10, 0], band: -60 } },
    ],
  },
  jump: {
    loop: true, dur: 16, step: 8, keys: [
      { t: 0, ...AIR, lean: 12, legF: [70, -110], legB: [20, -80], armF: [130, 30], armB: [-70, 40], extra: { tail: [-60, -12, 10], band: -30 } },
      { t: 8, legF: [66, -104], armF: [134, 28], extra: { tail: [-64, -14, -10], band: -36 } },
      { t: 16, legF: [70, -110], armF: [130, 30], extra: { tail: [-60, -12, 10], band: -30 } },
    ],
  },
  fall: {
    loop: true, dur: 16, step: 8, keys: [
      { t: 0, ...AIR, lean: 2, legF: [30, -40], legB: [-22, -30], armF: [120, 40], armB: [-120, -30], extra: { tail: [-150, -10, 14], band: -150 } },
      { t: 8, legF: [26, -34], legB: [-26, -34], armF: [126, 36], armB: [-126, -26], extra: { tail: [-156, -6, -14], band: -158 } },
      { t: 16, legF: [30, -40], legB: [-22, -30], armF: [120, 40], armB: [-120, -30], extra: { tail: [-150, -10, 14], band: -150 } },
    ],
  },
  djump: {
    dur: 20, keys: [
      { t: 0, ...AIR, lean: 20, legF: [90, -130], legB: [70, -120], armF: [70, 100], armB: [50, 100], rot: 0, extra: { tail: [-40, -30, 0], band: -40 } },
      { t: 14, rot: 360, extra: { tail: [-60, -40, 0], band: -60 } },
      { t: 20, rot: 360, legF: [70, -110], legB: [20, -80], armF: [130, 30], armB: [-70, 40], extra: { tail: [-60, -12, 10], band: -30 } },
    ],
  },
  land: {
    dur: 8, keys: [
      { t: 0, ...STAND, ...CROUCH, armF: [-20, 50], armB: [-40, 40], sx: 1.08, sy: 0.92 },
      { t: 8, ease: 'out', ...STAND, sx: 1, sy: 1 },
    ],
  },
  shield: {
    dur: 4, keys: [
      { t: 0, ...STAND },
      { t: 4, ease: 'out', hip: [0, -4], lean: 18, armF: [80, 110], armB: [70, 110], head: [0, -1], extra: { tail: [-60, -24, 10], band: -60 } },
    ],
  },
  ledge: {
    loop: true, dur: 48, step: 12, keys: [
      { t: 0, ...STAND, lean: 4, hip: [0, 0], armF: [172, 6], armB: [166, 8], legF: [14, -22], legB: [-6, -14], head: [0, -1], extra: { tail: [-20, 6, 12], band: -30 } },
      { t: 24, ease: 'io', legF: [8, -16], legB: [-12, -10], extra: { tail: [-10, -6, -12], band: -20 } },
      { t: 48, ease: 'io', legF: [14, -22], legB: [-6, -14], extra: { tail: [-20, 6, 12], band: -30 } },
    ],
  },
  win: {
    loop: true, dur: 48, step: 6, keys: [
      { t: 0, ...STAND, headFrame: 'smug', lean: -4, hip: [0, 0], armF: [150, 40], armB: [-40, 100], weapon: 0, legF: { to: [3, 0] }, legB: { to: [-3, 0] }, extra: { tail: [-40, -26, 10], band: -60 } },
      { t: 24, ease: 'io', armF: [156, 34], weapon: 180, extra: { tail: [-50, -20, -12], band: -74 } },
      { t: 48, ease: 'io', armF: [150, 40], weapon: 360, extra: { tail: [-40, -26, 10], band: -60 } },
    ],
  },
  lose: {
    loop: true, dur: 36, step: 6, keys: [
      { t: 0, ...STAND, headFrame: 'hurt', lean: 18, hip: [0, -3], head: [1, -2], armF: [20, 30], armB: [10, 30], extra: { tail: [-90, 4, 4], band: -10 } },
      { t: 18, ease: 'io', hip: [0, -4], extra: { tail: [-92, 6, -4], band: -6 } },
      { t: 36, ease: 'io', hip: [0, -3], extra: { tail: [-90, 4, 4], band: -10 } },
    ],
  },
  taunt: {
    dur: 60, keys: [
      { t: 0, ...STAND },
      { t: 8, ease: 'out', headFrame: 'smug', lean: -2, armF: [110, 50], weapon: 0, extra: { tail: [-50, -26, 14], band: -60 } },
      { t: 30, ease: 'lin', armF: [120, 40], weapon: 720, extra: { tail: [-40, -30, -14], band: -70 } },
      { t: 40, armF: [110, 50], weapon: 720 },
      { t: 60, ease: 'io', ...STAND, weapon: 885 },
    ],
  },
  decoy: { dur: 1, keys: [{ t: 0, ...STAND, hip: [0, -2], lean: 14, armF: [50, 80], extra: { tail: [-64, -22, 10], band: -70 } }] },

  // --- ground normals
  jab: {
    dur: 14, keys: [
      { t: 0, ...STAND },
      { t: 2, headFrame: 'atk', armF: [10, 100], lean: 6 },
      { t: 3, ease: 'in', armF: [86, 4], lean: 16, hip: [2, -1], extra: { tail: [-60, -24, 8] } },
      { t: 7, armF: [88, 6] },
      { t: 14, ease: 'io', ...STAND },
    ],
  },
  jab2: {
    dur: 15, keys: [
      { t: 0, ...STAND, headFrame: 'atk', armF: [86, 4], lean: 16, hip: [2, -1] },
      { t: 2, armF: [30, 90], armB: [-40, 60] },
      { t: 3, ease: 'in', armB: [88, 4], armF: [10, 110], lean: 20, hip: [3, -1], legF: { to: [7, 0] }, extra: { tail: [-90, -10, -8] } },
      { t: 8, armB: [90, 6] },
      { t: 15, ease: 'io', ...STAND },
    ],
  },
  jab3: {
    dur: 24, keys: [
      { t: 0, ...STAND, headFrame: 'atk', armB: [88, 4], armF: [10, 110], lean: 20, hip: [3, -1] },
      { t: 3, ease: 'out', armF: [-50, 60], armB: [-20, 60], lean: 2, hip: [0, -2], extra: { tail: [-40, -26, 10], band: -50 } },
      { t: 5, ease: 'in', armF: [100, 20], lean: 24, hip: [4, -2], legF: { to: [9, 0] }, extra: { tail: [-100, -8, -10], band: -100 } },
      { t: 7, armF: [130, 20] },
      { t: 12, armF: [134, 22] },
      { t: 24, ease: 'io', ...STAND },
    ],
  },
  ftilt: {
    dur: 22, keys: [
      { t: 0, ...STAND },
      { t: 3, ease: 'out', headFrame: 'atk', lean: -4, hip: [-1, -2], armF: [-40, 70], extra: { tail: [-40, -24, 0], band: -40 } },
      { t: 5, ease: 'in', lean: 26, hip: [5, -4], armF: [96, 10], armB: [-60, 30], legF: { to: [11, 0] }, legB: { to: [-6, 0] }, extra: { tail: [-96, -6, 8], band: -100 } },
      { t: 7, armF: [118, 16] },
      { t: 12, armF: [120, 16] },
      { t: 22, ease: 'io', ...STAND },
    ],
  },
  utilt: {
    dur: 22, keys: [
      { t: 0, ...STAND },
      { t: 3, ease: 'out', headFrame: 'atk', hip: [0, -4], lean: 18, armF: [50, 40] },
      { t: 5, ease: 'in', hip: [0, 0], lean: -6, armF: [135, 10], armB: [-40, 40], legB: { to: [-2, 0] }, extra: { tail: [-110, -10, 12], band: -110 } },
      { t: 7, armF: [180, 8] },
      { t: 10, armF: [205, 10], lean: -10 },
      { t: 22, ease: 'io', ...STAND },
    ],
  },
  dtilt: {
    dur: 20, keys: [
      { t: 0, ...STAND, ...CROUCH },
      { t: 3, ease: 'out', headFrame: 'atk', hip: [-1, -9], lean: 40, extra: { tail: [-92, 0, 0, 1], band: -80 } },
      { t: 5, ease: 'in', hip: [1, -9], extra: { tail: [-20, 6, 0, 0.3], band: -90 } },
      { t: 7, extra: { tail: [80, -2, 4, 1], band: -96 } },
      { t: 9, extra: { tail: [92, 0, 4, 1] } },
      { t: 12, extra: { tail: [88, 2, 4, 1] } },
      { t: 15, extra: { tail: [10, 0, 0, 0.35] } },
      { t: 20, ease: 'io', ...CROUCH },
    ],
  },
  dash: {
    dur: 30, keys: [
      { t: 0, ...STAND, headFrame: 'atk', lean: 30, hip: [2, -4], armF: [-40, 50], armB: [-60, 40], extra: { tail: [-84, -4, 6], band: -96 } },
      { t: 5, ease: 'in', lean: -14, hip: [2, -7], legF: [100, -10], legB: { to: [-6, 0] }, armF: [-60, 40], armB: [-90, 20], footF: 100, extra: { tail: [-60, -16, 6], band: -60 } },
      { t: 14, lean: -12 },
      { t: 30, ease: 'io', ...STAND },
    ],
  },

  // --- strong attacks
  fstrong: {
    dur: 44, keys: [
      { t: 0, ...STAND },
      { t: 6, ease: 'out', headFrame: 'atk', lean: -10, hip: [-4, -5], armF: [-70, 60], armB: [70, 60], weapon: 40, legF: { to: [5, 0] }, legB: { to: [-9, 0] }, extra: { tail: [-20, -26, 10], band: -30 } },
      { t: 9, armF: [-80, 62], lean: -12 },
      { t: 11, ease: 'in', lean: 30, hip: [7, -5], armF: [92, 0], armB: [-80, 20], weapon: 0, legF: { to: [15, 0] }, legB: { to: [-7, 0] }, extra: { tail: [-96, -4, 6], band: -104 } },
      { t: 14, armF: [90, 0] },
      { t: 24, lean: 28 },
      { t: 44, ease: 'io', ...STAND },
    ],
  },
  ustrong: {
    dur: 42, keys: [
      { t: 0, ...STAND },
      { t: 5, ease: 'out', headFrame: 'atk', hip: [0, -8], lean: 30, armF: [10, 60], armB: [0, 60], extra: { tail: [-60, -10, 0], band: -80 } },
      { t: 9, ease: 'in', hip: [0, 3], lean: -8, armF: [150, 10], armB: [140, 20], legF: { to: [2, 2] }, legB: { to: [-2, 2] }, extra: { tail: [-150, 8, 10], band: -150 } },
      { t: 11, armF: [210, 10], armB: [196, 10] },
      { t: 14, armF: [236, 14], armB: [220, 14], lean: -14 },
      { t: 24, hip: [0, 0] },
      { t: 42, ease: 'io', ...STAND },
    ],
  },
  dstrong: {
    dur: 44, keys: [
      { t: 0, ...STAND },
      { t: 5, ease: 'out', headFrame: 'atk', hip: [0, -9], lean: 36, armF: [-30, 60], armB: [-50, 60], legF: { to: [9, 0] }, legB: { to: [-9, 0] }, extra: { tail: [-90, -2, 0], band: -100 } },
      { t: 8, ease: 'in', hip: [2, -10], lean: 30, armF: [84, 4], weapon: 90, extra: { tail: [-100, 4, 10], band: -90 } },
      { t: 10, armF: [92, 4] },
      { t: 12, ease: 'in', headFlip: true, armF: [-60, 30], weapon: WR, extra: { tail: [-95, 6, 0], band: 40 } },
      { t: 14, extra: { tail: [-100, 8, 4] } },
      { t: 26, headFlip: false, extra: { tail: [-80, -8, 0], band: -80 } },
      { t: 44, ease: 'io', ...STAND },
    ],
  },

  // --- aerials
  nair: {
    dur: 28, keys: [
      { t: 0, ...AIR },
      { t: 3, ease: 'out', headFrame: 'atk', legF: [80, -120], legB: [60, -110], armF: [100, 40], armB: [-100, -30], rot: 0, extra: { tail: [-90, -30, 0], band: -100 } },
      { t: 15, rot: 360, extra: { tail: [-100, -34, 0], band: -110 } },
      { t: 28, ease: 'io', ...AIR, rot: 360 },
    ],
  },
  fair: {
    dur: 32, keys: [
      { t: 0, ...AIR },
      { t: 3, ease: 'out', headFrame: 'atk', lean: 12, armF: [150, 30], armB: [130, 40], extra: { tail: [-120, -10, 10], band: -100 } },
      { t: 5, ease: 'in', armF: [80, 10], armB: [150, 40], lean: 18 },
      { t: 7, armF: [140, 30], armB: [84, 10], extra: { tail: [-110, -16, -10] } },
      { t: 9, armF: [78, 10], armB: [150, 40] },
      { t: 11, armF: [145, 30], armB: [86, 10], extra: { tail: [-120, -10, 10] } },
      { t: 13, ease: 'out', armF: [-20, 40], armB: [60, 40], lean: 4 },
      { t: 15, ease: 'in', armF: [94, 0], armB: [-60, 30], weapon: 100, lean: 26, extra: { tail: [-100, -6, 10], band: -110 } },
      { t: 22, armF: [96, 0] },
      { t: 32, ease: 'io', ...AIR },
    ],
  },
  bair: {
    dur: 28, keys: [
      { t: 0, ...AIR },
      { t: 4, ease: 'out', headFrame: 'atk', headFlip: true, lean: 20, hip: [1, 2], legF: [60, -110], legB: [40, -100], armF: [100, 40], armB: [80, 40], extra: { tail: [-70, -20, 0], band: 20 } },
      { t: 7, ease: 'in', lean: -24, legF: [-96, -4], legB: [-80, -10], footF: -90, footB: -90, armF: [60, 40], armB: [30, 60], extra: { tail: [165, -10, 10], band: 60 } },
      { t: 12, legF: [-100, -2] },
      { t: 18, headFlip: false },
      { t: 28, ease: 'io', ...AIR, extra: { tail: [250, -14, 10], band: -110 } },
    ],
  },
  uair: {
    dur: 26, keys: [
      { t: 0, ...AIR },
      { t: 3, ease: 'out', headFrame: 'atk', armF: [90, 20], armB: [80, 30], lean: 10, legF: [50, -90], legB: [20, -70] },
      { t: 5, ease: 'in', armF: [170, 4], armB: [150, 10], lean: -4, extra: { tail: [-60, -24, 0], band: -60 } },
      { t: 8, armF: [236, 10], armB: [210, 10], lean: -10 },
      { t: 12, armF: [244, 12] },
      { t: 26, ease: 'io', ...AIR },
    ],
  },
  dair: {
    dur: 34, keys: [
      { t: 0, ...AIR },
      { t: 5, ease: 'out', headFrame: 'atk', hip: [0, 4], lean: 4, legF: [70, -120], legB: [50, -110], armF: [160, 30], armB: [-160, -30], extra: { tail: [-170, -6, 10], band: -170 } },
      { t: 8, ease: 'in', hip: [0, 0], legF: [6, 0], legB: [-6, 0], footF: 100, footB: 80, armF: [140, 20], armB: [-140, -20], extra: { tail: [-178, 2, 14], band: -176 } },
      { t: 24, legF: [8, -4] },
      { t: 34, ease: 'io', ...AIR },
    ],
  },

  // --- specials
  nspecial: {
    dur: 26, keys: [
      { t: 0, ...STAND },
      { t: 5, ease: 'out', headFrame: 'atk', lean: -6, armB: [-120, 80], armF: [60, 90], extra: { tail: [-40, -26, 10], band: -50 } },
      { t: 8, ease: 'in', lean: 18, armB: [100, 0], hip: [2, -1], extra: { tail: [-96, -10, 0], band: -96 } },
      { t: 12, armB: [96, 6] },
      { t: 26, ease: 'io', ...STAND },
    ],
  },
  sspecial: {
    dur: 40, keys: [
      { t: 0, ...STAND },
      { t: 5, ease: 'out', headFrame: 'atk', ...CROUCH, hip: [-3, -9], lean: 40, armF: [-30, 70], armB: [-50, 60], extra: { tail: [-60, -10, 10], band: -80 } },
      { t: 7, ease: 'in', hip: [2, 0], lean: 62, armF: [100, 0], armB: [80, 10], legF: [-60, -10], legB: [-80, 0], footF: -60, footB: -80, extra: { tail: [-90, 2, 6], band: -100 } },
      { t: 18, armF: [96, 4], armB: [76, 14] },
      { t: 26, ease: 'io', lean: 20, legF: [40, -70], legB: [-10, -50], armF: [60, 70], armB: [-40, 60] },
      { t: 40, ease: 'io', ...STAND },
    ],
  },
  pouncekick: {
    dur: 16, keys: [
      { t: 0, ...AIR, headFrame: 'smug', lean: -20, legF: [70, -20], legB: [50, -20], armF: [140, 30], armB: [-120, 20], extra: { tail: [-150, -20, 0], band: -150 } },
      { t: 16, ease: 'out', ...AIR },
    ],
  },
  uspecial: {
    dur: 8, keys: [
      { t: 0, ...STAND, headFrame: 'atk' },
      { t: 3, ease: 'out', hip: [0, -6], lean: 20, armF: [-30, 60], armB: [-50, 60], extra: { tail: [-50, -10, 0], band: -60 } },
    ],
  },
  skyU: skyAnim(0),
  skyUF: skyAnim(38),
  skyF: skyAnim(90),
  skyDF: skyAnim(140),
  skyD: skyAnim(180),
  dspecial: {
    dur: 26, keys: [
      { t: 0, ...STAND },
      { t: 4, ease: 'out', headFrame: 'smug', lean: 4, hip: [0, -3], armF: [70, 120], armB: [70, 110], weapon: 0, extra: { tail: [-40, -30, 10], band: -60 } },
      { t: 7, ease: 'in', lean: -14, hip: [-3, -2], armF: [20, 50], armB: [-60, 40], weapon: WR, extra: { tail: [-20, -20, 0], band: -20 } },
      { t: 14, lean: -10 },
      { t: 26, ease: 'io', ...STAND },
    ],
  },
  dswap: {
    dur: 18, keys: [
      { t: 0, ...STAND, hip: [0, -5], lean: 26, armF: [70, 120], armB: [60, 120], extra: { tail: [-80, -30, 0], band: -80 } },
      { t: 3, ease: 'in', sx: 0.6, sy: 1.3 },
      { t: 4, ease: 'step', ...STAND, headFrame: 'smug', sx: 1.2, sy: 0.8, hip: [0, -4], lean: 20, armF: [-30, 60], armB: [-50, 40], extra: { tail: [-30, -30, 14], band: -40 } },
      { t: 9, ease: 'out', sx: 1, sy: 1, hip: [0, -1], lean: 6 },
      { t: 18, ease: 'io', ...STAND, headFrame: 'smug' },
    ],
  },
  dfizzle: {
    dur: 14, keys: [
      { t: 0, ...STAND, headFrame: 'hurt', lean: 0, armF: [60, 100], armB: [50, 100] },
      { t: 6, armF: [30, 60], armB: [-30, 60], extra: { tail: [-90, 4, 0] } },
      { t: 14, ease: 'io', ...STAND },
    ],
  },

  // --- throws
  throwf: {
    dur: 28, keys: [
      { t: 0, ...STAND, lean: 14, armF: [88, 8], armB: [76, 14] },
      { t: 4, armF: [140, 30], armB: [86, 10] },
      { t: 7, armF: [80, 10], armB: [140, 30] },
      { t: 10, ease: 'out', lean: -10, legF: [60, -30], armF: [40, 50], armB: [20, 50], extra: { tail: [-40, -20, 0] } },
      { t: 12, ease: 'in', lean: 4, legF: [100, -4], footF: 100, extra: { tail: [-90, -6, 0], band: -100 } },
      { t: 18, legF: [98, -6] },
      { t: 28, ease: 'io', ...STAND },
    ],
  },
  throwb: {
    dur: 30, keys: [
      { t: 0, ...STAND, lean: 14, armF: [88, 8], armB: [76, 14] },
      { t: 10, ease: 'in', lean: -24, hip: [-2, -3], armF: [210, 10], armB: [200, 10], headFlip: true, extra: { tail: [-150, 10, 10], band: 40 } },
      { t: 12, ease: 'in', extra: { tail: [-200, 10, 10] } },
      { t: 20, lean: -20, headFlip: false },
      { t: 30, ease: 'io', ...STAND },
    ],
  },
  throwu: {
    dur: 28, keys: [
      { t: 0, ...STAND, lean: 10, hip: [0, -5], armF: [70, 40], armB: [60, 40] },
      { t: 6, ease: 'out', hip: [0, -8], lean: 30 },
      { t: 10, ease: 'in', hip: [0, 2], lean: -10, armF: [176, 4], armB: [170, 6], legF: [40, -10], footF: 140, extra: { tail: [-150, 8, 10], band: -150 } },
      { t: 16, lean: -10 },
      { t: 28, ease: 'io', ...STAND },
    ],
  },
  throwd: {
    dur: 28, keys: [
      { t: 0, ...STAND, lean: -6, hip: [0, 1], armF: [150, 20], armB: [140, 20] },
      { t: 6, ease: 'out', hip: [0, 4], legF: [60, -60], extra: { tail: [-140, -10, 0], band: -140 } },
      { t: 12, ease: 'in', lean: 30, hip: [2, -8], armF: [40, 10], armB: [30, 12], legF: { to: [9, 0] }, extra: { tail: [-80, -4, 0], band: -90 } },
      { t: 18, lean: 28 },
      { t: 28, ease: 'io', ...STAND },
    ],
  },
};

// ---------------------------------------------------------------------------
// Shadow decoy helpers

const DECOY_LIFE = 300;
const DECOY_CD = 200;
const DECOY_UP = 16; // decoy projectile centre sits this far above the feet

const decoyAlive = (f) => {
  const p = f.data && f.data.decoy;
  return !!(p && !p.dead && f.world.projectiles.includes(p));
};

function puff(world, x, y, big) {
  world.emit({ type: 'fx', name: 'sable:puff', x, y, dir: 1 });
  if (big) world.emit({ type: 'fx', name: 'smoke', x: x + 4, y: y - 6, dir: 1 });
}

// The decoy pops: smoke, and the foe that struck it (if any) is slowed.
function popDecoy(p, w, striker) {
  const o = p.ownerFighter;
  puff(w, p.x, p.y, true);
  w.emit({ type: 'sfx', name: 'whoosh', x: p.x });
  if (striker && striker.alive && !striker.dead) {
    striker.applyEffect('slow', 110, o);
    w.emit({ type: 'fx', name: 'sable:puff', x: striker.x, y: striker.y - striker.stats.h * 0.6, dir: 1 });
  }
  if (o && o.data && o.data.decoy === p) { o.data.decoy = null; o.data.cd = DECOY_CD; }
}

// Silhouette sprite: Sable's own pose drawn through a smoky palette.
const SHADOW_PAL = {
  o: '#0d0818', f: '#3a2f5c', F: '#271f42', g: '#54467f', m: '#54467f', M: '#3a2f5c', p: '#3a2f5c',
  e: '#ffb52e', E: '#fff1a6', r: '#3a2f5c', R: '#271f42', q: '#54467f', w: '#3a2f5c', W: '#271f42',
  s: '#54467f', S: '#3a2f5c', x: '#6d5ea0',
};
let decoyBuf = null;

// ---------------------------------------------------------------------------
// Moves

const SLASH = { element: 'slash' };
const TRAIL = (start, end) => ({ tip: 'wTip', base: 'wBase', col: 's', start, end });

// Pick a Sky Scratch direction from the stick (8-way; neutral = up-forward).
function skyDir(f, neutralOk) {
  let ix = f.inp.x * f.facing, iy = -f.inp.y;
  if (Math.abs(ix) < 0.3 && Math.abs(iy) < 0.3) { if (!neutralOk) return { move: 'skyUF', flip: false }; ix = 1; iy = 1; }
  const flip = ix <= -0.3;
  const fwd = Math.abs(ix) >= 0.3 ? 1 : 0;
  let up = iy > 0.3 ? 1 : iy < -0.3 ? -1 : 0;
  if (f.ground && up < 0) up = fwd ? 0 : 1;
  const move = up > 0 ? (fwd ? 'skyUF' : 'skyU') : up < 0 ? (fwd ? 'skyDF' : 'skyD') : 'skyF';
  return { move, flip };
}

function skyMove(anim, dirDeg) {
  const r = dirDeg * Math.PI / 180, sp = 8.4;
  const vx = Math.cos(r) * sp, vy = Math.sin(r) * sp;
  const down = dirDeg < -60;
  const ang = down ? 275 : dirDeg <= 0 ? 40 : dirDeg >= 80 ? 84 : 62;
  return {
    anim, total: 30, special: true, helpless: true, ledgeSnap: 3, landLag: 10, drift: 0.8,
    gravity: (t) => (t < 12 ? 0 : 1),
    vel: [{ from: 1, to: 10, vx, vy }, { f: 11, vx: vx * 0.45, vy: vy * 0.3 }],
    sfx: { 1: 'whoosh' },
    onStart: (f) => { if (vy > 0) { f.leaveGround(); f.moveAir = true; } f.vx = 0; f.vy = 0; },
    onFrame: (f, w, t) => { if (t >= 1 && t <= 10 && t % 3 === 1) f.fx('sable:streak', { x: 0, y: 16 }); },
    trail: { tip: 'handF', base: 'elF', col: 'e', start: 1, end: 10 },
    hitboxes: [
      { start: 1, end: 10, at: 'handF', r: 7, dmg: down ? 6 : 7, angle: ang, bkb: down ? 2.2 : 3.4, kbg: down ? 2.6 : 2.6, ...SLASH },
      { start: 1, end: 10, at: 'chest', r: 7, dmg: 5, angle: ang, bkb: down ? 2.2 : 3.2, kbg: 2.2 },
    ],
  };
}

const moves = {
  jab: {
    anim: 'jab', total: 14, sfx: { 2: 'swingS' }, next: { from: 5, move: 'jab2' },
    hitboxes: [
      { start: 3, end: 4, at: 'handF', r: 5, dmg: 2, angle: 70, bkb: 1.5, kbg: 0.3, hitlag: 0.7 },
      { start: 3, end: 4, at: 'elF', r: 4, dmg: 2, angle: 70, bkb: 1.5, kbg: 0.3, hitlag: 0.7 },
    ],
  },
  jab2: {
    anim: 'jab2', total: 15, sfx: { 2: 'swingS' }, next: { from: 5, move: 'jab3' },
    hitboxes: [
      { start: 3, end: 4, at: 'handB', r: 5, dmg: 2, angle: 70, bkb: 1.6, kbg: 0.3, hitlag: 0.7 },
      { start: 3, end: 4, at: 'elB', r: 4, dmg: 2, angle: 70, bkb: 1.6, kbg: 0.3, hitlag: 0.7 },
    ],
  },
  jab3: {
    anim: 'jab3', total: 24, sfx: { 4: 'swingM' }, trail: TRAIL(4, 9),
    hitboxes: [
      { start: 5, end: 7, at: 'wTip', r: 6, dmg: 4, angle: 40, bkb: 2.7, kbg: 1.8, ...SLASH },
      { start: 5, end: 7, at: 'handF', r: 5, dmg: 4, angle: 40, bkb: 2.7, kbg: 1.8, ...SLASH },
    ],
  },
  ftilt: {
    anim: 'ftilt', total: 22, sfx: { 4: 'swingM' }, trail: TRAIL(4, 9),
    hitboxes: [
      { start: 5, end: 7, at: 'handF', r: 6, dmg: 6, angle: 36, bkb: 2.7, kbg: 2.1, ...SLASH },
      { start: 5, end: 7, at: 'wTip', r: 5, dmg: 6, angle: 36, bkb: 2.7, kbg: 2.1, ...SLASH },
      { start: 5, end: 7, at: 'elF', r: 4, dmg: 5, angle: 36, bkb: 2.6, kbg: 2.0 },
    ],
  },
  utilt: {
    anim: 'utilt', total: 22, sfx: { 4: 'swingS' }, trail: TRAIL(4, 10),
    hitboxes: [
      { start: 5, end: 9, at: 'handF', r: 6, dmg: 5, angle: 92, bkb: 2.8, kbg: 1.8, ...SLASH },
      { start: 5, end: 9, at: 'wTip', r: 6, dmg: 5, angle: 92, bkb: 2.8, kbg: 1.8, ...SLASH },
      { start: 5, end: 7, at: 'head', r: 6, dmg: 4, angle: 95, bkb: 2.6, kbg: 1.6 },
    ],
  },
  dtilt: {
    anim: 'dtilt', total: 20, sfx: { 4: 'swingS' },
    hitboxes: [
      { start: 5, end: 6, x: 4, y: 4, r: 6, dmg: 5, angle: 80, bkb: 2.7, kbg: 1.4, ground: true },
      { start: 7, end: 9, x: 16, y: 4, r: 7, dmg: 5, angle: 80, bkb: 2.7, kbg: 1.4 },
      { start: 7, end: 9, x: 24, y: 4, r: 5, dmg: 4, angle: 75, bkb: 2.6, kbg: 1.4 },
    ],
  },
  dash: {
    anim: 'dash', total: 30, sfx: { 4: 'swingM' }, friction: 0.35,
    vel: [{ f: 1, vx: 3.8 }, { from: 5, to: 10, vx: 3.4 }],
    hitboxes: [
      { start: 5, end: 8, at: 'footF', r: 6, dmg: 7, angle: 62, bkb: 3.0, kbg: 2.0 },
      { start: 5, end: 8, at: 'kneeF', r: 5, dmg: 7, angle: 62, bkb: 3.0, kbg: 2.0 },
      { start: 9, end: 14, at: 'footF', r: 5, dmg: 5, angle: 55, bkb: 2.6, kbg: 1.6 },
    ],
  },

  fstrong: {
    anim: 'fstrong', total: 44, charge: { frame: 7, max: 60, mult: 0.4 }, sfx: { 10: 'swingL' }, trail: TRAIL(10, 15),
    vel: [{ f: 11, vx: 2.6 }],
    hitboxes: [
      { start: 11, end: 14, at: 'wTip', r: 6, dmg: 14, angle: 36, bkb: 3.4, kbg: 5.6, ...SLASH },
      { start: 11, end: 14, at: 'wMid', r: 6, dmg: 13, angle: 36, bkb: 3.3, kbg: 5.3, ...SLASH },
      { start: 11, end: 13, at: 'handF', r: 5, dmg: 11, angle: 40, bkb: 3.2, kbg: 5.0 },
    ],
  },
  ustrong: {
    anim: 'ustrong', total: 42, charge: { frame: 5, max: 60, mult: 0.4 }, sfx: { 8: 'swingL' },
    trail: { tip: 'handF', base: 'elF', col: 'e', start: 9, end: 14 },
    hitboxes: [
      { start: 9, end: 13, at: 'handF', r: 7, dmg: 12, angle: 88, bkb: 3.4, kbg: 5.5, ...SLASH },
      { start: 9, end: 13, at: 'handB', r: 6, dmg: 11, angle: 88, bkb: 3.3, kbg: 5.2, ...SLASH },
      { start: 9, end: 11, at: 'head', r: 7, dmg: 10, angle: 86, bkb: 3.2, kbg: 5.0 },
    ],
  },
  dstrong: {
    anim: 'dstrong', total: 44, charge: { frame: 5, max: 60, mult: 0.4 }, sfx: { 7: 'swingM', 11: 'swingM' },
    hitboxes: [
      { start: 8, end: 10, x: 16, y: 5, r: 8, dmg: 11, angle: 30, bkb: 3.3, kbg: 5.1, ...SLASH },
      { start: 12, end: 14, x: -18, y: 5, r: 9, dmg: 12, angle: 150, bkb: 3.4, kbg: 5.3 },
    ],
  },

  nair: {
    anim: 'nair', total: 28, landLag: 6, autocancel: [3, 22], sfx: { 3: 'swingS' },
    hitboxes: [
      { start: 4, end: 9, at: 'chest', r: 10, dmg: 6, angle: 50, bkb: 2.6, kbg: 2.0, dir: 'away', ...SLASH },
      { start: 10, end: 18, at: 'chest', r: 9, dmg: 4, angle: 50, bkb: 2.3, kbg: 1.5, dir: 'away', group: 0 },
    ],
  },
  fair: {
    anim: 'fair', total: 32, landLag: 9, autocancel: [3, 24], sfx: { 4: 'swingS', 8: 'swingS', 14: 'swingM' },
    gravity: (t) => (t >= 4 && t <= 16 ? 0.3 : 1),
    onFrame: (f, w, t) => { if (t >= 4 && t <= 15 && f.vy > 1.2) f.vy = 1.2; },
    hitboxes: [
      { start: 5, end: 12, x: 13, y: 19, r: 9, dmg: 1.5, angle: 25, fixed: 1.4, rehit: 3, group: 0, hitlag: 0.5, selfLag: 1, ...SLASH },
      { start: 15, end: 17, at: 'handF', r: 7, dmg: 4, angle: 40, bkb: 3.0, kbg: 2.8, group: 1, ...SLASH },
      { start: 15, end: 17, x: 12, y: 20, r: 7, dmg: 4, angle: 40, bkb: 3.0, kbg: 2.8, group: 1 },
    ],
  },
  bair: {
    anim: 'bair', total: 28, landLag: 10, autocancel: [3, 20], sfx: { 6: 'swingL' },
    hitboxes: [
      { start: 7, end: 9, at: 'footF', r: 7, dmg: 11, angle: 140, bkb: 3.1, kbg: 4.7 },
      { start: 7, end: 9, at: 'kneeF', r: 6, dmg: 10, angle: 140, bkb: 3.0, kbg: 4.3 },
      { start: 10, end: 14, at: 'footF', r: 6, dmg: 6, angle: 140, bkb: 2.6, kbg: 2.6 },
    ],
  },
  uair: {
    anim: 'uair', total: 26, landLag: 6, autocancel: [3, 18], sfx: { 4: 'swingS' },
    trail: { tip: 'handF', base: 'elF', col: 'e', start: 5, end: 10 },
    hitboxes: [
      { start: 5, end: 9, at: 'handF', r: 7, dmg: 6, angle: 85, bkb: 2.7, kbg: 2.4, ...SLASH },
      { start: 5, end: 9, at: 'head', r: 7, dmg: 5, angle: 85, bkb: 2.6, kbg: 2.2 },
    ],
  },
  dair: {
    anim: 'dair', total: 34, landLag: 12, autocancel: [3, 6], sfx: { 7: 'swingM' },
    gravity: (t) => (t < 8 ? 0.15 : 1),
    vel: [{ f: 1, vy: 1.4 }, { f: 8, vy: -7.6 }],
    onStart: (f) => { f.vx *= 0.6; },
    onHit: (f) => { f.vy = -4.2; },
    hitboxes: [
      { start: 8, end: 10, at: 'footF', r: 7, dmg: 9, angle: 275, bkb: 2.4, kbg: 3.4 },
      { start: 8, end: 10, at: 'footB', r: 6, dmg: 9, angle: 275, bkb: 2.4, kbg: 3.4 },
      { start: 11, end: 24, at: 'footF', r: 6, dmg: 5, angle: 65, bkb: 2.4, kbg: 1.6 },
    ],
  },

  // BELL SHURIKEN — a quick jingling star: straight on the ground, angled down in the air.
  nspecial: {
    anim: 'nspecial', total: 26, sfx: { 7: 'swingS' },
    events: {
      8: (f) => {
        f.sfx('ping', 0.5);
        if (f.ground) f.shoot('bell', { x: 10, y: 17, vx: 5.6 });
        else f.shoot('bell', { x: 9, y: 14, vx: 4.6, vy: -3.6 });
      },
    },
    ai: { type: 'projectile', range: [40, 150] },
  },

  // POUNCE — low springing leap; on hit she kicks off the victim and is free to act.
  sspecial: {
    anim: 'sspecial', total: 40, limit: 1, landLag: 16, friction: 0.25, noDrift: true, edgeSlide: true,
    gravity: (t) => (t < 7 ? 0.2 : 0.7),
    sfx: { 6: 'dash' },
    vel: [{ from: 0, to: 4, vx: 0 }, { f: 7, vx: 5.2, vy: 2.6 }],
    events: { 7: (f) => { f.moveAir = true; f.fx('dustLand', { x: -4, y: 0 }); } },
    onFrame: (f, w, t) => {
      const md = f.moveData;
      if (md.hitT !== undefined && t > md.hitT) {
        f.setVel(-1.6, 5.4);
        f.fastfall = false;
        f.fx('sable:puff', { x: 2, y: 10 });
        f.startMove('pouncekick');
      }
    },
    onHit: (f) => { if (f.moveData.hitT === undefined) f.moveData.hitT = f.mf; },
    hitboxes: [
      { start: 7, end: 18, at: 'handF', r: 6, dmg: 6, angle: 76, bkb: 3.1, kbg: 1.4, ...SLASH },
      { start: 7, end: 18, at: 'chest', r: 6, dmg: 6, angle: 76, bkb: 3.1, kbg: 1.4 },
    ],
    ai: { type: 'rush', range: [36, 110], recovery: 'side', air: true },
  },
  pouncekick: {
    anim: 'pouncekick', total: 6, special: true, noDrift: false, drift: 1,
    iasa: 1,
  },

  // SKY SCRATCH — coil, then an 8-way dash in the held direction (default up-forward).
  uspecial: {
    anim: 'uspecial', total: 8, limit: 1, helpless: true, gravity: 0.25, noDrift: true,
    onStart: (f) => {
      f.vx *= 0.5; f.vy = f.vy < 0 ? f.vy * 0.6 : f.vy * 0.2;
      f.moveData.dir = skyDir(f, true);
    },
    onFrame: (f, w, t) => {
      if (t !== 3) return;
      // the stick can still re-aim during the coil, as long as it is held up or down
      const name = Math.abs(f.inp.y) > 0.5 ? skyDir(f, false) : f.moveData.dir;
      if (name.flip) f.facing = -f.facing;
      f.startMove(name.move);
    },
    ai: { type: 'recovery' },
  },
  skyU: skyMove('skyU', 90),
  skyUF: skyMove('skyUF', 52),
  skyF: skyMove('skyF', 0),
  skyDF: skyMove('skyDF', -50),
  skyD: skyMove('skyD', -90),

  // SHADOW DECOY — leave an after-image; press again to swap places with it.
  dspecial: {
    anim: 'dspecial', total: 26, fallback: 'dswap',
    canUse: (f) => !decoyAlive(f) && !(f.data.cd > 0),
    gravity: 0.4, vel: [{ f: 6, vx: -2.4 }],
    events: {
      5: (f, w) => {
        const p = f.shoot('decoy', { x: 0, y: DECOY_UP });
        if (!p) return;
        p.data.plat = f.ground || null;
        f.data.decoy = p;
        puff(w, f.x, f.y - DECOY_UP, false);
        f.sfx('whoosh', 0.6);
      },
    },
    ai: { type: 'trap', range: [70, 200] },
  },
  dswap: {
    anim: 'dswap', total: 18, special: true, fallback: 'dfizzle', gravity: 0.3, noDrift: true,
    canUse: (f) => decoyAlive(f),
    onStart: (f) => { f.vx *= 0.3; f.vy = Math.min(f.vy, 1); },
    events: {
      3: (f, w) => {
        const p = f.data.decoy;
        if (!p || p.dead) return;
        const ox = f.x, oy = f.y;
        puff(w, ox, oy - DECOY_UP, true);
        f.x = p.x; f.y = p.y + DECOY_UP; f.vx = 0; f.vy = 0;
        const pl = p.data.plat;
        if (pl && w.stage.platforms.includes(pl) && f.x >= pl.x && f.x <= pl.x + pl.w && Math.abs(f.y - pl.y) < 6) {
          f.ground = pl; f.y = pl.y; f.moveAir = false;
        } else { f.leaveGround(); f.moveAir = true; }
        f.intang = Math.max(f.intang, 14);
        p.kill();
        f.data.decoy = null; f.data.cd = DECOY_CD;
        puff(w, f.x, f.y - DECOY_UP, true);
        w.burst(f, { x: f.x, y: f.y - DECOY_UP, r: 15, dmg: 3, angle: 70, bkb: 2.6, kbg: 1.2, element: 'dark' });
        f.sfx('whoosh');
      },
    },
  },
  dfizzle: {
    anim: 'dfizzle', total: 14, special: true,
    events: { 2: (f) => { f.fx('sable:puff', { x: 6, y: 18 }); f.sfx('dodge', 0.4); } },
  },

  // Throws
  fthrow: {
    anim: 'throwf', total: 28, sfx: { 3: 'swingS', 6: 'swingS', 11: 'swingM' },
    throw: { release: 12, dmg: 7, angle: 35, bkb: 4.0, kbg: 2.2, element: 'slash' },
  },
  bthrow: {
    anim: 'throwb', total: 30, sfx: { 9: 'swingM' },
    throw: { release: 11, dmg: 8, angle: 140, bkb: 4.2, kbg: 2.6 },
  },
  uthrow: {
    anim: 'throwu', total: 28, sfx: { 9: 'swingM' },
    throw: { release: 10, dmg: 6, angle: 88, bkb: 4.2, kbg: 2.0 },
  },
  dthrow: {
    anim: 'throwd', total: 28, sfx: { 11: 'thud' },
    throw: { release: 12, dmg: 5, angle: 78, bkb: 3.5, kbg: 1.3 },
  },
};

// ---------------------------------------------------------------------------
// Projectiles & effects

const projectiles = {
  bell: {
    r: 4, life: 30, collide: 'die',
    hit: { dmg: 3, angle: 42, bkb: 1.8, kbg: 0.9, element: 'slash', hitlag: 0.7 },
    sprite: {
      size: [13, 13], frames: 4, fps: 24,
      draw(L, i) {
        const a0 = i * Math.PI / 8;
        for (let k = 0; k < 4; k++) {
          const a = a0 + k * Math.PI / 2;
          const cx = Math.cos(a), cy = Math.sin(a);
          L.taper(cx * 1.5, cy * 1.5, cx * 5.5, cy * 5.5, k % 2 ? 'S' : 's', 3, 1);
          L.px(Math.round(cx * 5), Math.round(cy * 5), 'x');
        }
        L.disc(0, 0, 2, 'e');
        L.px(-1, 1, 'E');
        L.px(0, -1, 'R');
      },
      outline: 'o',
    },
    onDeath: (p, w) => w.emit({ type: 'fx', name: 'spark', x: p.x, y: p.y, dir: 1 }),
  },

  decoy: {
    r: 11, life: DECOY_LIFE, hp: 1, collide: 'none', reflectable: false, destructible: true, minBreak: 0,
    blinkOut: 45,
    sprite: {
      size: [44, 46], frames: 4, fps: 8,
      draw(L, i) {
        if (!decoyBuf) {
          const pose = samplePose(rig, anims.decoy, 0);
          decoyBuf = drawPose(rig, SHADOW_PAL, pose).buf;
        }
        const B = decoyBuf;
        for (let y = 0; y < B.h; y++) for (let x = 0; x < B.w; x++) {
          const c = B.get(x, y);
          if (!(c >>> 24)) continue;
          const px = x - 56, py = 78 - y - DECOY_UP;
          // smoke dissolves the lower body, shimmering frame to frame
          const fade = (py + DECOY_UP) < 9 ? (9 - (py + DECOY_UP)) / 11 : 0;
          if (fade > 0 && bayer(x + i * 2, y + i) < fade) continue;
          if (((x + y + i) % 9) === 0 && py < 8) continue;
          L.buf.set(L.ox + px, L.oy - py, c);
        }
        // wisps curling off the shoulders and feet
        const wx = [[-7, 10], [6, 13], [-3, -14], [5, -15]];
        for (let k = 0; k < wx.length; k++) {
          const [x0, y0] = wx[k];
          const o = (i + k) % 4;
          L.px(x0 + (o > 1 ? 1 : 0), y0 + o, '#54467f');
          L.px(x0 + (o > 2 ? 2 : 1), y0 + o + 1, '#3a2f5c');
        }
      },
      outline: false,
    },
    onSpawn: (p) => { p.vx = 0; p.vy = 0; },
    onFrame: (p, w) => {
      const o = p.ownerFighter;
      if (!o || o.dead || !o.data || o.data.decoy !== p) { p.kill(); return; }
      p.vx = 0; p.vy = 0;
      const pl = p.data.plat;
      if (pl) { p.x += pl.dx || 0; p.y += pl.dy || 0; }
      // enemy projectiles that touch the decoy pop it (and fizzle themselves)
      for (const q of w.projectiles) {
        if (q === p || q.dead || q.team === p.team || !q.def.hit) continue;
        if (Math.hypot(q.x - p.x, q.y - p.y) > p.r + q.r) continue;
        if (q.def.hp !== Infinity && q.def.destructible !== false) q.kill();
        p.kill();
        popDecoy(p, w, null);
        return;
      }
      if (p.age % 14 === 0) w.emit({ type: 'fx', name: 'sable:wisp', x: p.x + ((p.age / 14) % 2 ? 5 : -5), y: p.y - 8, dir: 1 });
    },
    onDeath: (p, w, why) => {
      if (why === 'hit') {
        // find the foe whose attack broke it: the nearest attacking opponent
        let best = null, bd = 70;
        for (const t of w.fighters) {
          if (t.dead || t.team === p.team || t.state !== 'attack') continue;
          const d = Math.hypot(t.x - p.x, (t.y - t.stats.h * 0.5) - p.y);
          if (d < bd) { bd = d; best = t; }
        }
        popDecoy(p, w, best);
      } else {
        puff(w, p.x, p.y, false);
        const o = p.ownerFighter;
        if (o && o.data && o.data.decoy === p) { o.data.decoy = null; o.data.cd = DECOY_CD; }
      }
    },
  },
};

const fx = {
  puff: {
    size: [30, 30], frames: 6, fps: 16, loop: false,
    draw(L, i) {
      const R = [4, 7, 9, 10, 10, 9][i];
      const cols = ['#6d5ea0', '#54467f', '#3a2f5c'];
      const blobs = [[0, 0], [-5, 3], [5, 2], [-3, -4], [4, -4], [0, 5]];
      for (let k = 0; k < blobs.length; k++) {
        const s = R / 10;
        L.disc(Math.round(blobs[k][0] * s * 1.2), Math.round(blobs[k][1] * s * 1.2), Math.max(1, Math.round(R * 0.55)), cols[Math.min(2, (k + i) % 3)]);
      }
      if (i < 2) L.disc(0, 0, 2 + i, '#b48cff');
      if (i >= 3) {
        for (let y = -14; y <= 14; y++) for (let x = -14; x <= 14; x++) if (bayer(x + 16, y + 16) < (i - 2) * 0.25) L.erase(x, y);
      }
    },
    outline: '#140d1f',
  },
  wisp: {
    size: [8, 12], frames: 5, fps: 10, loop: false,
    draw(L, i) {
      L.px(0, i, '#54467f'); L.px(i % 2, i + 1, '#3a2f5c');
      if (i < 3) L.px(-1, i - 1, '#6d5ea0');
    },
    outline: false,
  },
  streak: {
    size: [14, 14], frames: 4, fps: 20, loop: false,
    draw(L, i) {
      const r = [5, 4, 3, 2][i];
      L.disc(0, 0, r, i < 2 ? '#54467f' : '#3a2f5c');
      if (i < 2) L.disc(0, 0, r - 2, 'e');
    },
    outline: false,
  },
};

export default {
  id: 'sable',
  name: 'Sable',
  title: 'The Night-Market Shadow',
  blurb: 'A cat burglar who steals the spotlight along with your purse. Lightning-fast, featherlight, and never quite where you aimed.',
  difficulty: 3,
  palette,
  alts: [
    { f: '#d9d2c4', F: '#a69c8f', g: '#f5f0e6', m: '#fff8ec', M: '#cfc5b4', p: '#e89ab0', r: '#2c6fb3', R: '#1b4175', q: '#5aa6e8', e: '#62d6ff', E: '#e8fbff' },
    { f: '#b8642e', F: '#7d3b1c', g: '#e08b48', m: '#f2d0a4', M: '#c49a72', p: '#e0907a', r: '#2f7a4a', R: '#1a4a2d', q: '#4fb371', e: '#9cff5a', E: '#f0ffd6' },
    { f: '#62627a', F: '#40405a', g: '#8c8ca6', m: '#c8c8d8', M: '#90909f', r: '#d4a017', R: '#8a6508', q: '#ffd34d', e: '#ff5470', E: '#ffd0d8', w: '#4a3f60', W: '#2e2742' },
  ],
  stats: {
    weight: 82, walkSpeed: 1.3, runSpeed: 3.5, groundAccel: 0.55, friction: 0.34,
    airSpeed: 2.2, airAccel: 0.2, gravity: 0.44, fallSpeed: 5.4, fastFallSpeed: 8.2,
    jumpSpeed: 8.3, hopSpeed: 5.5, djumpSpeed: 7.9, jumps: 2, jumpSquat: 3, wallJump: true,
    w: 6, h: 31, bodyR: 5.5, shieldR: 18, landLag: 3, rollSpeed: 3.4, grabRange: 14,
  },
  rig,
  anims,
  moves,
  projectiles,
  fx,

  onSpawn(f) { f.data.decoy = null; f.data.cd = 0; },
  onUpdate(f) {
    if (f.data.cd > 0) f.data.cd--;
    if (f.data.decoy && (f.data.decoy.dead || !f.world.projectiles.includes(f.data.decoy))) {
      f.data.decoy = null;
      if (!(f.data.cd > 0)) f.data.cd = DECOY_CD;
    }
  },
  meter(f) {
    const p = f.data && f.data.decoy;
    if (p && !p.dead) return { value: 1 - p.age / p.life, color: '#b48cff' };
    if (f.data && f.data.cd > 0) return { value: 1 - f.data.cd / DECOY_CD, color: '#5b5470' };
    return { value: 1, color: '#ffb52e' };
  },
  // Smoke curling around foes slowed by a popped decoy.
  overlay(f, R) {
    const w = f.world;
    if (!w) return;
    for (const t of w.fighters) {
      if (t === f || t.dead || !t.status || !t.status.slow || t.status.slow.src !== f.id) continue;
      const k = w.frame;
      for (let i = 0; i < 4; i++) {
        const a = k * 0.12 + i * 1.57;
        const x = t.x + Math.cos(a) * 9, y = t.y - t.stats.h * 0.55 + Math.sin(a) * 5 - (i % 2) * 6;
        R.rect(Math.round(x), Math.round(y), 2, 2, i % 2 ? '#54467f' : '#6d5ea0', 0.75);
      }
    }
  },

  portrait(L) {
    const B = L.buf;
    const at = (x, y) => B.get(L.X(x), L.Y(y)) >>> 24;
    const is = (x, y, k) => B.get(L.X(x), L.Y(y)) === L.c(k);
    const paintIf = (x0, y0, x1, y1, k, test) => {
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (at(x, y) && (!test || test(x, y))) L.px(x, y, k);
    };
    // shoulders, chest tuft and neck
    L.ellipse(-3, 1, 20, 9, 'f');
    L.rect(-7, 6, 5, 15, 'f');
    L.poly([[-5, 0], [-6, 7], [-3, 5], [-1, 10], [1, 6], [4, 9], [6, 4], [6, 0]], 'm');
    // ears (back ear, then the notched front ear)
    L.poly([[-14, 29], [-11, 44], [-3, 35]], 'f');
    L.poly([[1, 35], [11, 46], [13, 30]], 'f');
    // head and cheek ruff
    L.ellipse(-1, 25, 13, 11, 'f');
    L.poly([[6, 16], [14, 15], [12, 21]], 'f');
    L.poly([[-12, 17], [-16, 15], [-13, 22]], 'f');
    // inner ears
    L.poly([[-12, 32], [-10, 42], [-6, 35]], 'p');
    L.poly([[4, 35], [10, 44], [11, 33]], 'p');
    L.px(-10, 40, 'g'); L.px(10, 44, 'g');
    // notch bitten out of the front ear
    L.erase(11, 41); L.erase(12, 41); L.erase(12, 40); L.erase(11, 40); L.erase(12, 42);
    // muzzle
    L.ellipse(8, 19, 5, 3, 'm');
    L.ellipse(12, 20, 3, 2, 'm');
    L.ellipse(6, 17, 3, 2, 'm');
    paintIf(0, 13, 16, 17, 'M', (x, y) => is(x, y, 'm') && y < 17);
    // fur light (top-left) and shade (bottom-right) passes
    const cells = [];
    for (let y = 0; y < 48; y++) for (let x = -24; x < 24; x++) if (is(x, y, 'f')) cells.push([x, y]);
    for (const [x, y] of cells) {
      if (!at(x - 1, y + 1) || !at(x, y + 2)) L.px(x, y, 'g');
      else if (!at(x + 1, y - 1) || !at(x + 2, y) || y < 4 || (x > 3 && y < 22 && y > 12)) L.px(x, y, 'F');
    }
    // forehead sheen
    paintIf(-10, 32, 2, 36, 'g', (x, y) => is(x, y, 'f') && ((x + 4) * (x + 4)) / 30 + ((y - 34) * (y - 34)) / 3 <= 1);
    paintIf(-12, 18, -6, 22, 'g', (x, y) => is(x, y, 'f') && (x + y) % 2 === 0 && x - y > -32 + 2);
    // shadow cast by the head onto the neck
    paintIf(-8, 9, 4, 13, 'F', (x, y) => is(x, y, 'f') || is(x, y, 'g'));
    paintIf(-2, 9, 5, 10, 'M', (x, y) => is(x, y, 'm'));
    // crimson half-mask across the eyes, clipped to the head
    paintIf(-15, 23, 14, 32, 'r', (x, y) => y >= 24 + (x + 15) * 0.07 && y <= 30 + (x + 15) * 0.06 && !is(x, y, 'p'));
    paintIf(-15, 23, 14, 33, 'q', (x, y) => is(x, y, 'r') && !is(x, y + 1, 'r') && x < 6);
    paintIf(-15, 23, 14, 33, 'R', (x, y) => is(x, y, 'r') && (!is(x, y - 1, 'r') && !is(x, y - 1, 'q') || x > 10));
    // knot and fluttering tails
    L.disc(-14, 28, 2, 'r'); L.px(-14, 29, 'q');
    L.taper(-15, 27, -21, 21, 'r', 3, 2); L.taper(-21, 21, -23, 14, 'R', 2, 1);
    L.taper(-15, 29, -22, 27, 'R', 2, 2); L.taper(-22, 27, -24, 23, 'R', 2, 1);
    L.px(-19, 23, 'q'); L.px(-17, 25, 'q');
    // eyes: near eye large and bright, far eye half hidden
    L.ellipse(6, 28, 3, 2, 'e');
    L.px(10, 28, 'e'); L.px(9, 29, 'e'); L.px(2, 28, 'R');
    L.line(3, 30, 8, 30, 'o'); L.px(9, 30, 'o'); L.px(10, 29, 'o');
    L.px(8, 31, 'R'); L.px(9, 31, 'R'); L.px(10, 30, 'R');
    L.line(7, 26, 7, 30, 'o'); L.px(6, 29, 'E'); L.px(5, 29, 'x'); L.px(4, 28, 'E');
    L.ellipse(-5, 28, 2, 1, 'e'); L.px(-4, 28, 'o'); L.px(-4, 29, 'o'); L.px(-6, 29, 'E');
    // nose, smirk and a fang
    L.px(14, 22, 'p'); L.px(15, 22, 'p'); L.px(15, 21, 'o'); L.px(14, 21, 'p'); L.px(13, 22, 'q');
    L.px(14, 20, 'o'); L.px(14, 19, 'o'); L.px(13, 18, 'o'); L.px(12, 18, 'o'); L.px(11, 19, 'o');
    L.px(12, 17, 'x');
    // whiskers
    L.line(15, 19, 20, 21, 'M'); L.line(15, 18, 20, 17, 'M');
    // raised wrapped fist with the curved dagger in a reverse grip
    L.taper(14, 0, 18, 9, 'w', 6, 5);
    L.line(13, 2, 19, 3, 'W'); L.line(14, 5, 20, 6, 'W'); L.line(15, 8, 20, 9, 'W');
    L.disc(18, 12, 3, 'g'); L.px(19, 11, 'f'); L.px(20, 12, 'f'); L.px(17, 14, 'g');
    L.line(18, 14, 18, 16, 'r');
    L.line(16, 17, 21, 17, 'S');
    for (let i = 0; i < 14; i++) {
      const y = 18 + i, x = 19 + Math.round((i / 13) ** 2 * 2);
      L.px(x, y, i < 11 ? 's' : 'x');
      if (i < 10) L.px(x + 1, y, 'x');
      if (i < 9) L.px(x - 1, y, 'S');
    }
    B.outline(L.c('o'));
    // night-market lanterns hanging in the distance
    for (const [lx, ly] of [[-19, 41], [20, 37]]) {
      L.line(lx, ly + 4, lx, 47, '#2b2140');
      L.ellipse(lx, ly, 3, 4, 'r'); L.ellipse(lx, ly, 1, 3, 'e'); L.px(lx, ly + 1, 'E');
      L.line(lx - 2, ly + 4, lx + 2, ly + 4, 'R'); L.line(lx - 2, ly - 4, lx + 2, ly - 4, 'R');
    }
  },
  portraitBg: ['#4a2a5e', '#140c24'],
};
