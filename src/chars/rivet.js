// RIVET — the Patchwork Mechanic. A stout little repair robot that zones with
// gadgets built from SCRAP: a rivet gun, a buzzing drone, a ground sentry and
// mines. Scrap trickles back over time and pours back when the wrench connects.

const D2R = Math.PI / 180;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const approach = (v, t, s) => (v < t ? Math.min(t, v + s) : Math.max(t, v - s));

const palette = {
  o: '#16242c', // outline: deep teal-ink
  t: '#3aa69b', T: '#237068', u: '#86dcc6', // chipped teal paint: base / shade / light
  c: '#efe2c0', C: '#c4ab80', W: '#fffbef', // cream enamel / shade / white glint
  n: '#f07b26', N: '#b2471a', m: '#ffbb57', // safety orange / shade / light
  b: '#d4a03a', B: '#8f6420', h: '#f7d983', // brass / shade / light
  s: '#a8b3c0', S: '#667183', w: '#e9eff6', // steel / shade / light
  g: '#4b5666', G: '#2d3440',               // dark iron
  e: '#5df2ff', E: '#1d8fb4',               // lens glow / deep lens
};

// ---------------------------------------------------------------------------
// Head: a teal dome with a cream speaker-grille jaw and one big brass-rimmed
// lens. The lens shutter carries every emotion.

const HEAD_TOP = [
  '..TTtttt......',
  '.Ttuuuuubbbb..',
  'TttttttbEEEEb.',
];
const HEAD_BOT = [
  'TTcccccbEEEEb.',
  'TCccccccbbbb..',
  'TCcCcCcCc.....',
  '.CCCCCCCC.....',
];
const lens = (r3, r4, r5, r6) => [
  'TtttttbE' + r3 + 'Eb',
  'TtttttbE' + r4 + 'Eb',
  'TtttttbE' + r5 + 'Eb',
  'TtttttbE' + r6 + 'Eb',
];
const headGrid = (rows) => [...HEAD_TOP, ...rows, ...HEAD_BOT];

const head = {
  at: [5, 10],
  frames: {
    idle: headGrid(lens('Wwee', 'eeGG', 'eeGG', 'eeee')),
    atk: headGrid(lens('gggg', 'eGGg', 'eGGe', 'gggg')),
    hurt: headGrid(lens('nEEn', 'EnnE', 'EnnE', 'nEEn')),
    happy: headGrid(lens('EEEE', 'EeeE', 'eEEe', 'EEEE')),
    sad: headGrid(lens('gggg', 'gggg', 'eeGG', 'eeee')),
    blink: headGrid(lens('gggg', 'gggg', 'eeee', 'gggg')),
    look: headGrid(lens('wWee', 'GGee', 'GGee', 'eeee')),
  },
};

const torso = {
  hip: [6, 10], neck: [6, 0], shF: [10, 3], shB: [3, 3], lgF: [9, 10], lgB: [4, 10],
  grid: [
    '..TTtttttttt..',
    '.TTtuuuuuuuut.',
    'TThnnnnhttttut',
    'TTnmmmnnttsttu',
    'TTnmnnnNccccct',
    'TTnnnnnNcbcccu',
    'TThNNNNhcccCCt',
    'TTtttttTcCCCCt',
    'TTttsttttttttT',
    '.TTTtttttttTT.',
    '..GgggggggggG.',
  ],
};

// ---------------------------------------------------------------------------
// Weapon: an oversized open-jaw wrench with orange grip tape.

const weapon = {
  hand: 'F', len: 20, rest: 14,
  draw(L, hx, hy, ang) {
    const r = ang * D2R;
    const dx = Math.sin(r), dy = -Math.cos(r);
    const nx = -dy, ny = dx;
    const P = (d, s = 0) => [hx + dx * d + nx * s, hy + dy * d + ny * s];
    // grip tape and pommel ring
    let a = P(-3), b = P(4);
    L.line(a[0], a[1], b[0], b[1], 'n', 2);
    a = P(-3.5); L.px(a[0], a[1], 'N');
    // shaft
    a = P(4.5); b = P(14);
    L.line(a[0], a[1], b[0], b[1], 's', 2);
    // jaw head
    const c = P(16.5);
    L.disc(c[0], c[1], 4, 's');
    // open jaw notch
    for (let d = 17; d <= 21; d += 0.5) for (let s = -1.2; s <= 1.2; s += 0.6) { const q = P(d, s); L.erase(q[0], q[1]); }
    L.shade('s', 'S', 'w');
    // adjuster nut
    a = P(13.5, -1.2); L.px(a[0], a[1], 'b');
    a = P(12.5, -1.2); L.px(a[0], a[1], 'B');
  },
};

// ---------------------------------------------------------------------------
// Extras: antenna, wind-up key, propeller, spring glove, welding torch, rivet
// gun and the electric crackle of the nair. All driven by pose.extra.

const ex = (p) => p.extra || {};

const extras = [
  {
    name: 'key', z: 'back',
    draw(L, j, p) {
      const k = (ex(p).key || 0) * D2R;
      const x0 = j.chest[0] - 6, y0 = j.chest[1] + 2;
      L.line(x0, y0, x0 - 3, y0, 'B', 1);
      const wdt = Math.abs(Math.cos(k)) * 1.8 + 0.5;
      L.ellipse(x0 - 4, y0, wdt, 3.2, 'b');
      if (wdt > 1.3) { L.erase(x0 - 4, y0 + 1); L.erase(x0 - 4, y0 - 1); }
      L.shade('b', 'B', 'h');
    },
  },
  {
    name: 'antenna', z: 'back',
    draw(L, j, p) {
      const e = ex(p);
      const a = (e.ant || 0) * D2R;
      const bx = j.headAt[0] - 1, by = j.headAt[1] + 10;
      const a1 = -0.12 + a * 0.5;
      const x1 = bx + Math.sin(a1) * 5, y1 = by + Math.cos(a1) * 5;
      const a2 = -1.05 + a;
      const x2 = x1 + Math.sin(a2) * 4, y2 = y1 + Math.cos(a2) * 4;
      L.line(bx, by, x1, y1, 'S', 1);
      L.line(x1, y1, x2, y2, 'S', 1);
      const lit = (e.bulb === undefined ? 1 : e.bulb) > 0.5;
      L.disc(x2 + Math.sin(a2) * 1.5, y2 + Math.cos(a2) * 1.5, 1.6, lit ? 'm' : 'N');
      if (lit) L.px(x2 + Math.sin(a2) * 1.5 - 0.5, y2 + Math.cos(a2) * 1.5 + 0.6, 'W');
    },
  },
  {
    name: 'glove', z: 'front',
    draw(L, j, p) {
      const g = ex(p).glove || 0;
      if (g < 0.8) return;
      const bx = j.head[0] - 1, by = j.head[1] + 5;
      // hatch lid popped open
      L.line(bx - 3, by + 1, bx - 4, by + 3, 'T', 1);
      const n = Math.max(2, Math.round(g / 2.6));
      let px = bx, py = by;
      for (let i = 1; i <= n; i++) {
        const qx = bx + (i === n ? 0 : (i % 2 ? 2 : -2)), qy = by + (g * i) / n;
        L.line(px, py, qx, qy, 's', 1);
        px = qx; py = qy;
      }
      L.shade('s', 'S', 'w');
      const gx = bx + 1, gy = by + g + 3;
      L.ellipse(gx, gy + 0.5, 5, 5, 'n');
      L.ellipse(gx - 4.5, gy - 0.5, 1.8, 2.4, 'n'); // thumb
      L.shade('n', 'N', 'm');
      L.line(gx - 3, gy - 4, gx + 3, gy - 4, 'c', 2); // cuff
      L.px(gx + 1, gy + 3, 'W'); L.px(gx + 2, gy + 3, 'W');
    },
  },
  {
    name: 'prop', z: 'front',
    draw(L, j, p) {
      const e = ex(p);
      const pr = e.prop || 0;
      if (pr < 0.05) return;
      const bx = j.head[0] - 1, by = j.head[1] + 5;
      const top = by + 2 + pr * 5;
      L.line(bx, by, bx, top, 'S', 1);
      L.disc(bx, top, 1.2, 'b');
      const s = (e.spin || 0) * D2R;
      const span = (6 + pr * 4);
      const c1 = Math.cos(s) * span, c2 = Math.cos(s + Math.PI / 2) * span;
      L.line(bx - span, top + 1, bx + span, top + 1, 'S', 1);
      L.line(bx - c1, top + 1, bx + c1, top + 1, 'w', 1);
      L.line(bx - c2 * 0.6, top + 2, bx + c2 * 0.6, top + 2, 's', 1);
      L.px(bx, top + 1, 'h');
    },
  },
  {
    name: 'torch', z: 'front',
    draw(L, j, p) {
      const t = ex(p).torch || 0;
      if (t < 0.5) return;
      const a = j.foreF * D2R;
      const dx = Math.sin(a), dy = -Math.cos(a);
      const h = j.handF;
      const n0 = [h[0] + dx * 1, h[1] + dy * 1], n1 = [h[0] + dx * 5, h[1] + dy * 5];
      L.line(h[0] - dx, h[1] - dy, n0[0], n0[1], 'b', 3);
      L.line(n0[0], n0[1], n1[0], n1[1], 's', 1);
      L.shade('b', 'B', 'h');
      if (t < 2) return;
      const fx0 = n1[0] + dx, fy0 = n1[1] + dy;
      L.taper(fx0, fy0, fx0 + dx * t, fy0 + dy * t, 'e', 4, 2);
      L.taper(fx0, fy0, fx0 + dx * t * 0.6, fy0 + dy * t * 0.6, 'W', 2, 1);
      const k = Math.floor(t);
      for (let i = 0; i < 4; i++) {
        const d = 3 + ((k * 7 + i * 5) % Math.max(4, Math.floor(t)));
        const s = ((k + i * 3) % 5) - 2;
        L.px(fx0 + dx * d - dy * s, fy0 + dy * d + dx * s, i % 2 ? 'm' : 'n');
      }
    },
    outline: false,
  },
  {
    name: 'gun', z: 'front',
    draw(L, j, p) {
      const e = ex(p);
      if ((e.gun || 0) < 0.5) return;
      const a = j.foreF * D2R;
      const dx = Math.sin(a), dy = -Math.cos(a);
      const nx = -dy, ny = dx;
      const h = j.handF;
      const P = (d, s = 0) => [h[0] + dx * d + nx * s, h[1] + dy * d + ny * s];
      let q = P(-1), r = P(3);
      L.line(q[0], q[1], r[0], r[1], 'b', 4);
      q = P(3); r = P(8);
      L.line(q[0], q[1], r[0], r[1], 's', 2);
      q = P(1, 3);
      L.disc(q[0], q[1], 2, 'n');
      L.shade('b', 'B', 'h'); L.shade('s', 'S', 'w'); L.shade('n', 'N', 'm');
      if ((e.flash || 0) > 0.5) {
        q = P(10);
        L.disc(q[0], q[1], 2, 'm');
        L.px(q[0], q[1], 'W');
        r = P(13); L.px(r[0], r[1], 'h');
        r = P(11, 2.5); L.px(r[0], r[1], 'h');
        r = P(11, -2.5); L.px(r[0], r[1], 'h');
      }
    },
  },
  {
    name: 'zap', z: 'front',
    draw(L, j, p) {
      const z = ex(p).zap || 0;
      if (z < 0.5) return;
      const k = Math.floor(z);
      const cx = j.chest[0], cy = j.chest[1] + 2;
      for (let i = 0; i < 6; i++) {
        const a0 = (i / 6) * Math.PI * 2 + k * 0.7;
        let x = cx + Math.cos(a0) * 5, y = cy + Math.sin(a0) * 5;
        for (let s = 0; s < 3; s++) {
          const jit = (((k * 13 + i * 7 + s * 5) % 7) - 3) * 0.18;
          const nx = x + Math.cos(a0 + jit) * 3.5, ny = y + Math.sin(a0 + jit) * 3.5;
          L.line(x, y, nx, ny, s === 2 ? 'e' : 'W', 1);
          x = nx; y = ny;
        }
        L.px(x, y, 'e');
      }
    },
    outline: 'E',
  },
];

const rig = {
  hipH: 10,
  torso, head,
  armF: { len: [5, 5], w: [3, 3], col: ['g', 't'], sh: ['G', 'T'], hi: [null, 'u'], hand: { d: 4, col: 'c', sh: 'C' } },
  armB: { len: [5, 5], w: [3, 3], col: ['G', 'T'], hand: { d: 4, col: 'C' } },
  legF: { len: [3, 4], w: [4, 4], col: ['g', 'g'], sh: ['G', 'G'], foot: { len: 4, d: 4, col: 't', sh: 'T', hi: 'u' } },
  legB: { len: [3, 4], w: [4, 4], col: ['G', 'G'], foot: { len: 4, d: 4, col: 'T' } },
  weapon,
  extras,
  stand: {
    hip: [0, 0], lean: 3,
    armF: [35, 20], armB: [-25, 50],
    legF: { to: [3, 0] }, legB: { to: [-3, 0] },
    weapon: 14,
  },
};

// ---------------------------------------------------------------------------
// Poses & animations

const EX0 = { ant: 0, bulb: 1, key: 0, prop: 0, spin: 0, glove: 0, torch: 0, gun: 0, flash: 0, zap: 0 };
const STAND = {
  hip: [0, 0], lean: 3, head: [0, 0], headFrame: 'idle', headFlip: false, rot: 0, sx: 1, sy: 1, hide: [],
  armF: [35, 20], armB: [-25, 50], legF: { to: [3, 0] }, legB: { to: [-3, 0] },
  weapon: 14, extra: { ...EX0 },
};
const AIR = {
  hip: [0, 1], lean: 2, head: [0, 0], headFrame: 'idle', headFlip: false, rot: 0, sx: 1, sy: 1, hide: [],
  armF: [70, 80], armB: [-70, 40], legF: [35, -50], legB: [-20, -40],
  weapon: 70, extra: { ...EX0, ant: -20 },
};

const anims = {
  // --- base overrides
  idle: {
    loop: true, dur: 72, step: 6, keys: [
      { t: 0, ...STAND },
      { t: 18, ease: 'io', hip: [0, -1], lean: 5, armF: [38, 22], weapon: 11, extra: { ant: 8, bulb: 0, key: 90 } },
      { t: 36, ease: 'io', hip: [0, 0], lean: 3, armF: [35, 20], weapon: 14, extra: { ant: 0, bulb: 1, key: 180 } },
      { t: 48, headFrame: 'blink' },
      { t: 52, headFrame: 'idle', hip: [0, -1], extra: { ant: 6, bulb: 0, key: 270 } },
      { t: 72, ease: 'io', hip: [0, 0], extra: { ant: 0, bulb: 1, key: 360 } },
    ],
  },
  walk: {
    loop: true, dur: 36, step: 4, keys: [
      { t: 0, ...STAND, lean: 6, legF: { to: [4, 0] }, legB: { to: [-4, 1] }, armB: [10, 40], hip: [0, -1], extra: { ant: -10, key: 0 } },
      { t: 9, legF: { to: [0, 0] }, legB: { to: [0, 3] }, hip: [0, 0], lean: 3, armB: [-10, 40], extra: { ant: 5, key: 90 } },
      { t: 18, legF: { to: [-4, 1] }, legB: { to: [4, 0] }, hip: [0, -1], lean: 6, armB: [-30, 40], extra: { ant: -10, key: 180 } },
      { t: 27, legF: { to: [0, 3] }, legB: { to: [0, 0] }, hip: [0, 0], lean: 3, armB: [-10, 40], extra: { ant: 5, key: 270 } },
      { t: 36, legF: { to: [4, 0] }, legB: { to: [-4, 1] }, armB: [10, 40], hip: [0, -1], lean: 6, extra: { ant: -10, key: 360 } },
    ],
  },
  run: {
    loop: true, dur: 20, step: 2, keys: [
      { t: 0, ...STAND, lean: 18, hip: [1, -1], legF: { to: [6, 1] }, legB: { to: [-5, 4] }, armF: [-40, 120], weapon: 40, armB: [40, 60], extra: { ant: -45, key: 0 } },
      { t: 5, hip: [1, 1], legF: { to: [1, 0] }, legB: { to: [-2, 6] }, armB: [10, 60], extra: { ant: -35, key: 90 } },
      { t: 10, hip: [1, -1], legF: { to: [-5, 4] }, legB: { to: [6, 1] }, armB: [-30, 60], extra: { ant: -45, key: 180 } },
      { t: 15, hip: [1, 1], legF: { to: [-2, 6] }, legB: { to: [1, 0] }, armB: [10, 60], extra: { ant: -35, key: 270 } },
      { t: 20, hip: [1, -1], legF: { to: [6, 1] }, legB: { to: [-5, 4] }, armB: [40, 60], extra: { ant: -45, key: 360 } },
    ],
  },
  jump: {
    loop: true, dur: 16, step: 8, keys: [
      { t: 0, ...AIR, legF: [60, -90], legB: [10, -70], armF: [110, 60], armB: [-120, 30], extra: { ...EX0, ant: -40 } },
      { t: 8, armF: [115, 55], extra: { ant: -30 } },
      { t: 16, armF: [110, 60], extra: { ant: -40 } },
    ],
  },
  fall: {
    loop: true, dur: 16, step: 8, keys: [
      { t: 0, ...AIR, legF: [20, -20], legB: [-15, -15], armF: [120, 40], armB: [-130, 20], extra: { ...EX0, ant: 25 } },
      { t: 8, armF: [126, 36], armB: [-136, 16], extra: { ant: 35 } },
      { t: 16, armF: [120, 40], armB: [-130, 20], extra: { ant: 25 } },
    ],
  },
  djump: {
    dur: 20, keys: [
      { t: 0, ...AIR, legF: [80, -120], legB: [60, -110], armF: [80, 80], armB: [40, 80], rot: 0, extra: { ...EX0, ant: -30, key: 0 } },
      { t: 16, rot: 360, extra: { key: 540 } },
      { t: 20, rot: 360, legF: [60, -90], legB: [10, -70], armF: [110, 60], armB: [-120, 30] },
    ],
  },
  hurt: {
    dur: 12, keys: [
      { t: 0, ...STAND, headFrame: 'hurt', lean: -20, hip: [-2, 0], head: [-1, 1], armF: [100, 60], weapon: 60, armB: [-100, -20], legF: { to: [5, 0] }, legB: { to: [-4, 0] }, extra: { ...EX0, ant: 50, bulb: 0 } },
      { t: 12, ease: 'out', lean: -10, hip: [-1, 0], extra: { ant: 20 } },
    ],
  },
  hurt2: {
    dur: 12, keys: [
      { t: 0, ...STAND, headFrame: 'hurt', lean: 20, hip: [1, -2], head: [1, -1], armF: [10, 40], weapon: 100, armB: [-30, 20], extra: { ...EX0, ant: -50, bulb: 0 } },
      { t: 12, ease: 'out', lean: 10, hip: [0, -1], extra: { ant: -20 } },
    ],
  },
  tumble: {
    loop: true, dur: 32, step: 4, keys: [
      { t: 0, ...AIR, headFrame: 'hurt', legF: [60, -60], legB: [-40, -30], armF: [150, 20], armB: [-140, -20], rot: 0, extra: { ...EX0, ant: 60, bulb: 0 } },
      { t: 16, extra: { ant: 20, bulb: 1 } },
      { t: 32, rot: -360, extra: { ant: 60, bulb: 0 } },
    ],
  },
  shield: {
    dur: 4, keys: [
      { t: 0, ...STAND },
      { t: 4, ease: 'out', headFrame: 'atk', hip: [0, -2], lean: 0, armF: [100, 70], weapon: -25, armB: [70, 80], extra: { ant: -15 } },
    ],
  },
  crouch: {
    dur: 6, keys: [
      { t: 0, ...STAND },
      { t: 6, ease: 'out', hip: [0, -3], lean: 10, sx: 1.05, sy: 0.95, armF: [70, 20], weapon: -25, armB: [10, 80], head: [0, -1], extra: { ant: 30 } },
    ],
  },
  jumpsquat: {
    dur: 4, keys: [
      { t: 0, ...STAND },
      { t: 4, ease: 'out', hip: [0, -3], lean: 8, sx: 1.08, sy: 0.92, armF: [40, 50], weapon: 0, armB: [-50, 40], extra: { ant: 40 } },
    ],
  },
  skid: {
    dur: 10, keys: [
      { t: 0, ...STAND, lean: -14, hip: [-2, -1], legF: { to: [6, 0] }, legB: { to: [-2, 0] }, armF: [80, 30], weapon: -40, armB: [40, 40], extra: { ...EX0, ant: 45 } },
      { t: 10, ease: 'out', lean: -6, hip: [-1, -1], extra: { ant: 20 } },
    ],
  },
  spotdodge: {
    dur: 22, keys: [
      { t: 0, ...STAND },
      { t: 4, ease: 'out', headFrame: 'blink', lean: -22, hip: [-3, -2], armF: [120, 40], weapon: 20, armB: [-70, 20], head: [-1, 0], extra: { ant: 50 } },
      { t: 16, lean: -20, extra: { ant: 40 } },
      { t: 22, ease: 'io', ...STAND },
    ],
  },
  dizzy: {
    loop: true, dur: 48, step: 6, keys: [
      { t: 0, ...STAND, headFrame: 'hurt', lean: -10, hip: [-1, -1], head: [-1, 0], armB: [-10, 10], extra: { ...EX0, ant: -40, bulb: 1 } },
      { t: 24, ease: 'io', lean: 12, hip: [1, -1], head: [1, 0], extra: { ant: 40, bulb: 0 } },
      { t: 48, ease: 'io', lean: -10, hip: [-1, -1], head: [-1, 0], extra: { ant: -40, bulb: 1 } },
    ],
  },
  throwu: {
    dur: 34, keys: [
      { t: 0, ...STAND, headFrame: 'look', lean: 6, hip: [0, -3], armF: [70, 40], weapon: -40, armB: [60, 40] },
      { t: 8, ease: 'out', headFrame: 'atk', lean: -2, hip: [0, 0], armF: [168, 8], weapon: -170, armB: [160, 10] },
      { t: 11, extra: { glove: 2 } },
      { t: 13, ease: 'in', sy: 1.06, extra: { glove: 24 } },
      { t: 22, sy: 1, extra: { glove: 20 } },
      { t: 28, ease: 'io', extra: { glove: 0 }, armF: [100, 40], weapon: 0 },
      { t: 34, ease: 'io', ...STAND },
    ],
  },
  roll: {
    dur: 24, keys: [
      { t: 0, ...STAND, headFrame: 'blink', hip: [0, -3], lean: 20, legF: [85, -125], legB: [70, -120], armF: [60, 100], weapon: -70, armB: [50, 100], rot: 0, pivot: [0, 8], hide: ['weapon'], extra: { ...EX0, ant: -60 } },
      { t: 18, rot: 360, extra: { key: 360 } },
      { t: 20, hide: [] },
      { t: 24, rot: 360, hip: [0, -1], legF: { to: [3, 0] }, legB: { to: [-3, 0] }, lean: 8, headFrame: 'idle', extra: { ant: 0 } },
    ],
  },
  throwd: {
    dur: 34, keys: [
      { t: 0, ...STAND, headFrame: 'atk', lean: -6, armF: [150, 20], weapon: 20, armB: [140, 20] },
      { t: 8, ease: 'in', lean: 20, hip: [2, -4], armF: [60, 30], weapon: 0, armB: [40, 30], extra: { torch: 1 } },
      { t: 14, extra: { torch: 8 } },
      { t: 22, lean: 18, extra: { torch: 1 } },
      { t: 34, ease: 'io', ...STAND },
    ],
  },
  land: {
    dur: 8, keys: [
      { t: 0, ...STAND, hip: [0, -4], lean: 10, sx: 1.1, sy: 0.9, armF: [-20, 120], armB: [-60, 40], extra: { ...EX0, ant: 45 } },
      { t: 8, ease: 'out', hip: [0, 0], lean: 3, sx: 1, sy: 1, armF: [35, 20], weapon: 14, armB: [-25, 50], extra: { ant: 0 } },
    ],
  },
  ledge: {
    loop: true, dur: 48, step: 12, keys: [
      { t: 0, ...STAND, lean: 2, armF: [172, 6], weapon: -88, armB: [165, 10], legF: [14, -20], legB: [-8, -12], head: [0, -1], extra: { ...EX0, ant: 20 } },
      { t: 24, ease: 'io', legF: [6, -14], legB: [-14, -8], extra: { ant: 30 } },
      { t: 48, ease: 'io', legF: [14, -20], legB: [-8, -12], extra: { ant: 20 } },
    ],
  },
  helpless: {
    loop: true, dur: 16, step: 8, keys: [
      { t: 0, ...AIR, headFrame: 'hurt', legF: [15, -20], legB: [-15, -20], armF: [150, -20], armB: [-150, 20], extra: { ...EX0, ant: 60, bulb: 0, prop: 0.6, spin: 0 } },
      { t: 8, armF: [158, -24], armB: [-158, 24], extra: { ant: 70, bulb: 1, spin: 20 } },
      { t: 16, armF: [150, -20], armB: [-150, 20], extra: { ant: 60, bulb: 0, spin: 0 } },
    ],
  },
  win: {
    loop: true, dur: 48, step: 6, keys: [
      { t: 0, ...STAND, headFrame: 'happy', armF: [150, 30], weapon: 10, armB: [-120, 40], extra: { ...EX0, ant: -10, bulb: 1, key: 0 } },
      { t: 12, ease: 'out', hip: [0, 3], legF: [20, -20], legB: [-20, -20], armF: [165, 15], extra: { ant: 25, bulb: 0, key: 180 } },
      { t: 24, ease: 'in', hip: [0, 0], legF: { to: [3, 0] }, legB: { to: [-3, 0] }, sx: 1.08, sy: 0.92, armF: [150, 30], extra: { ant: -10, bulb: 1, key: 360 } },
      { t: 30, ease: 'out', sx: 1, sy: 1 },
      { t: 48, extra: { key: 540, bulb: 0 } },
    ],
  },
  lose: {
    loop: true, dur: 48, step: 8, keys: [
      { t: 0, ...STAND, headFrame: 'sad', lean: 10, hip: [0, -2], head: [0, -1], armF: [5, 10], weapon: 60, armB: [0, 10], extra: { ...EX0, ant: 80, bulb: 0 } },
      { t: 24, ease: 'io', armF: [8, 12], extra: { ant: 90, bulb: 0.6 } },
      { t: 48, ease: 'io', armF: [5, 10], extra: { ant: 80, bulb: 0 } },
    ],
  },
  taunt: {
    dur: 64, keys: [
      { t: 0, ...STAND },
      { t: 8, ease: 'out', headFrame: 'happy', armF: [70, 40], weapon: 40, lean: 0, extra: { ant: -15 } },
      { t: 40, weapon: 40 + 720, extra: { ant: 15, bulb: 0, key: 720 } },
      { t: 46, ease: 'out', headFrame: 'happy', armF: [150, 25], weapon: 8, extra: { ant: -10, bulb: 1 } },
      { t: 54, hip: [0, 1] },
      { t: 64, ease: 'io', ...STAND, extra: { ...EX0, key: 720 } },
    ],
  },
  entrance: {
    dur: 40, keys: [
      { t: 0, ...STAND, hip: [0, -5], sx: 1.15, sy: 0.85, headFrame: 'blink', armF: [-20, 60], armB: [-40, 30], extra: { ...EX0, ant: 60, bulb: 0 } },
      { t: 10, ease: 'out', sx: 1, sy: 1, hip: [0, 2], headFrame: 'look', extra: { ant: -20, bulb: 1 } },
      { t: 22, ease: 'io', hip: [0, 0], headFrame: 'idle', extra: { ant: 10, key: 360 } },
      { t: 40, ease: 'io', ...STAND, extra: { ...EX0, key: 720 } },
    ],
  },

  // --- ground normals
  jab: {
    dur: 20, keys: [
      { t: 0, ...STAND },
      { t: 3, headFrame: 'atk', lean: -2, armF: [10, 120], weapon: 120 },
      { t: 5, ease: 'in', lean: 10, hip: [1, 0], armF: [80, 10], weapon: 0, legF: { to: [5, 0] } },
      { t: 9, armF: [86, 6], weapon: -6 },
      { t: 20, ease: 'io', ...STAND },
    ],
  },
  jab2: {
    dur: 28, keys: [
      { t: 0, ...STAND, headFrame: 'atk', lean: 10, hip: [1, 0], armF: [86, 6], weapon: -6, legF: { to: [5, 0] } },
      { t: 4, lean: 12, hip: [1, -2], armF: [-30, 20], weapon: -60 },
      { t: 7, ease: 'in', lean: -4, hip: [1, 1], armF: [150, 10], weapon: 15 },
      { t: 12, armF: [162, 10], weapon: 20 },
      { t: 28, ease: 'io', ...STAND },
    ],
  },
  ftilt: {
    dur: 34, keys: [
      { t: 0, ...STAND },
      { t: 6, ease: 'out', headFrame: 'atk', lean: -6, hip: [-1, 0], armF: [-70, 40], weapon: -60, extra: { ant: 20 } },
      { t: 9, ease: 'in', lean: 14, hip: [2, -1], armF: [88, 0], weapon: 0, legF: { to: [6, 0] }, extra: { ant: -30 } },
      { t: 12, armF: [112, 6], weapon: 12 },
      { t: 18, armF: [116, 6] },
      { t: 34, ease: 'io', ...STAND },
    ],
  },
  utilt: {
    dur: 32, keys: [
      { t: 0, ...STAND },
      { t: 5, ease: 'out', headFrame: 'atk', hip: [0, -3], lean: 10, armF: [70, 10], weapon: 0 },
      { t: 8, ease: 'in', hip: [0, 1], lean: -4, armF: [165, 10], weapon: 8, extra: { ant: 30 } },
      { t: 11, armF: [205, 10], weapon: 20, lean: -8 },
      { t: 16, armF: [212, 10] },
      { t: 32, ease: 'io', ...STAND },
    ],
  },
  dtilt: {
    dur: 34, keys: [
      { t: 0, ...STAND, hide: ['weapon'], hip: [0, -3], lean: 12, armF: [40, 60], extra: { ...EX0, torch: 1, ant: 20 } },
      { t: 7, headFrame: 'atk', hip: [0, -4], lean: 16, armF: [72, 20], extra: { torch: 1 } },
      { t: 9, ease: 'in', armF: [78, 12], extra: { torch: 17 } },
      { t: 13, armF: [80, 10], extra: { torch: 21 } },
      { t: 18, extra: { torch: 19 } },
      { t: 21, extra: { torch: 1 } },
      { t: 30, ease: 'io', armF: [40, 60], hip: [0, -2], lean: 8 },
      { t: 34, ...STAND },
    ],
  },
  dash: {
    dur: 38, keys: [
      { t: 0, ...STAND, headFrame: 'atk', lean: 16, hip: [1, -1], armF: [-40, 80], weapon: 40, extra: { ant: -40 } },
      { t: 6, ease: 'in', lean: 34, hip: [5, -4], armF: [86, 2], weapon: 2, legF: [70, -20], legB: [-60, -10], extra: { ant: -70 } },
      { t: 18, lean: 30, hip: [4, -4] },
      { t: 38, ease: 'io', ...STAND },
    ],
  },

  // --- strongs
  fstrong: {
    dur: 54, keys: [
      { t: 0, ...STAND },
      { t: 10, ease: 'out', headFrame: 'atk', lean: -14, hip: [-2, 1], armF: [175, 10], weapon: 30, armB: [150, 30], legF: { to: [5, 1] }, extra: { ant: 40 } },
      { t: 14, armF: [190, 10], weapon: 40, lean: -16 },
      { t: 17, ease: 'in', lean: 22, hip: [3, -3], armF: [90, 5], weapon: -20, armB: [40, 40], legF: { to: [7, 0] }, extra: { ant: -50 } },
      { t: 19, armF: [74, 4], weapon: -8, hip: [4, -4], sx: 1.06, sy: 0.95 },
      { t: 22, sx: 1, sy: 1 },
      { t: 36, armF: [76, 4], lean: 20 },
      { t: 54, ease: 'io', ...STAND },
    ],
  },
  ustrong: {
    dur: 50, keys: [
      { t: 0, ...STAND },
      { t: 6, ease: 'out', headFrame: 'atk', hip: [0, -3], sx: 1.08, sy: 0.9, lean: 0, armF: [10, 60], weapon: 80, armB: [-10, 60], extra: { ant: 40 } },
      { t: 10, ease: 'in', hip: [0, 1], sx: 0.95, sy: 1.06, armF: [60, 60], armB: [-60, 60], extra: { glove: 20, ant: -30 } },
      { t: 13, sx: 1, sy: 1, extra: { glove: 24 } },
      { t: 24, extra: { glove: 20 } },
      { t: 36, ease: 'io', hip: [0, 0], extra: { glove: 0 } },
      { t: 50, ease: 'io', ...STAND },
    ],
  },
  dstrong: {
    dur: 50, keys: [
      { t: 0, ...STAND },
      { t: 7, ease: 'out', headFrame: 'atk', hip: [0, -4], lean: 4, armF: [-60, 60], weapon: 150, extra: { ant: 30 } },
      { t: 10, ease: 'in', hip: [1, -5], lean: 14, armF: [72, 5], weapon: 25, legF: { to: [6, 0] } },
      { t: 13, armF: [80, 5] },
      { t: 18, ease: 'in', headFlip: true, hip: [-1, -5], lean: -12, armF: [-76, -5], weapon: -25, extra: { ant: -30 } },
      { t: 22, armF: [-84, -5] },
      { t: 34, headFlip: false, armF: [-60, 40], weapon: 60 },
      { t: 42, ease: 'io', armF: [0, 60], weapon: 40 },
      { t: 50, ease: 'io', ...STAND },
    ],
  },

  // --- aerials
  nair: {
    dur: 36, keys: [
      { t: 0, ...AIR },
      { t: 4, ease: 'out', headFrame: 'atk', armF: [110, 30], armB: [-110, 30], legF: [50, -30], legB: [-50, 30], sx: 1.06, sy: 1.06, extra: { zap: 1, ant: -60 } },
      { t: 20, extra: { zap: 17, ant: 60 } },
      { t: 22, sx: 1, sy: 1, extra: { zap: 0 } },
      { t: 36, ease: 'io', ...AIR },
    ],
  },
  fair: {
    dur: 36, keys: [
      { t: 0, ...AIR },
      { t: 5, headFrame: 'atk', lean: -8, armF: [190, 10], weapon: 25, extra: { ant: 30 } },
      { t: 8, ease: 'in', lean: 16, armF: [86, 4], weapon: -8, extra: { ant: -40 } },
      { t: 11, armF: [42, 4], weapon: -12 },
      { t: 18, armF: [36, 4] },
      { t: 36, ease: 'io', ...AIR },
    ],
  },
  bair: {
    dur: 32, keys: [
      { t: 0, ...AIR },
      { t: 5, headFrame: 'atk', headFlip: true, lean: 6, armF: [60, 20], weapon: 40 },
      { t: 8, ease: 'in', lean: -14, armF: [-88, -4], weapon: -6, legF: [40, -40], extra: { ant: 40 } },
      { t: 13, armF: [-96, -4] },
      { t: 22, headFlip: false },
      { t: 32, ease: 'io', ...AIR },
    ],
  },
  uair: {
    dur: 32, keys: [
      { t: 0, ...AIR },
      { t: 4, headFrame: 'atk', armF: [100, 10], weapon: 10, legF: [60, -60] },
      { t: 8, ease: 'in', armF: [178, 2], weapon: 4, lean: -4, extra: { ant: -40 } },
      { t: 11, armF: [232, 6], weapon: 14 },
      { t: 16, armF: [240, 6] },
      { t: 32, ease: 'io', ...AIR },
    ],
  },
  dair: {
    dur: 42, keys: [
      { t: 0, ...AIR },
      { t: 7, headFrame: 'atk', armF: [160, 20], weapon: 20, legF: [70, -110], legB: [50, -100], hip: [0, 2], extra: { ant: 50 } },
      { t: 11, ease: 'in', armF: [12, -6], weapon: -6, lean: 6, legF: [30, -40], legB: [-20, -30], extra: { ant: -50 } },
      { t: 26, armF: [8, -6] },
      { t: 42, ease: 'io', ...AIR },
    ],
  },

  // --- specials
  nspecial: {
    dur: 38, keys: [
      { t: 0, ...STAND, hide: ['weapon'] },
      { t: 6, ease: 'out', headFrame: 'atk', lean: 2, armF: [86, 4], armB: [40, 80], extra: { gun: 1, ant: -10 } },
      { t: 9, lean: -3, hip: [-1, 0], armF: [96, 2], extra: { flash: 1 } },
      { t: 11, lean: 2, hip: [0, 0], armF: [86, 4], extra: { flash: 0 } },
      { t: 14, lean: -3, hip: [-1, 0], armF: [96, 2], extra: { flash: 1 } },
      { t: 16, lean: 2, hip: [0, 0], armF: [86, 4], extra: { flash: 0 } },
      { t: 19, lean: -4, hip: [-1, 0], armF: [100, 2], extra: { flash: 1 } },
      { t: 22, lean: 0, armF: [90, 4], extra: { flash: 0 } },
      { t: 32, ease: 'io', extra: { gun: 1 } },
      { t: 34, extra: { gun: 0 }, hide: [] },
      { t: 38, ease: 'io', ...STAND },
    ],
  },
  sspecial: {
    dur: 36, keys: [
      { t: 0, ...STAND },
      { t: 8, ease: 'out', headFrame: 'look', lean: -6, hip: [-1, -1], armB: [-80, 40], extra: { ant: 20 } },
      { t: 12, ease: 'in', headFrame: 'atk', lean: 12, hip: [2, -1], armB: [110, 10], legF: { to: [5, 0] }, extra: { ant: -30, bulb: 1 } },
      { t: 18, armB: [120, 10] },
      { t: 36, ease: 'io', ...STAND },
    ],
  },
  sic: {
    dur: 28, keys: [
      { t: 0, ...STAND },
      { t: 6, ease: 'out', headFrame: 'atk', lean: 8, armF: [100, 4], weapon: 0, extra: { ant: -30, bulb: 0 } },
      { t: 10, extra: { bulb: 1, ant: -40 } },
      { t: 14, extra: { bulb: 0 } },
      { t: 18, extra: { bulb: 1 } },
      { t: 28, ease: 'io', ...STAND },
    ],
  },
  dspecial: {
    dur: 46, keys: [
      { t: 0, ...STAND },
      { t: 6, ease: 'out', headFrame: 'look', hip: [0, -4], lean: 18, armF: [150, 40], weapon: 0 },
      { t: 9, ease: 'in', armF: [60, 10], weapon: -5, extra: { ant: -20 } },
      { t: 13, armF: [150, 40], weapon: 0, extra: { ant: 10 } },
      { t: 16, ease: 'in', armF: [60, 10], weapon: -5, extra: { ant: -20 } },
      { t: 20, headFrame: 'happy', armF: [140, 40], weapon: 0, hip: [0, -2], lean: 6 },
      { t: 30, armF: [150, 30] },
      { t: 46, ease: 'io', ...STAND },
    ],
  },
  kick: {
    dur: 34, keys: [
      { t: 0, ...STAND },
      { t: 6, ease: 'out', headFrame: 'atk', lean: -12, hip: [-1, 1], legF: [-30, -50], armF: [60, 80], extra: { ant: 30 } },
      { t: 9, ease: 'in', lean: -16, legF: [105, -10], extra: { ant: -30 } },
      { t: 14, legF: [100, -10] },
      { t: 34, ease: 'io', ...STAND },
    ],
  },
  dspecialAir: {
    dur: 34, keys: [
      { t: 0, ...AIR },
      { t: 6, ease: 'out', headFrame: 'look', legF: [70, -40], legB: [-70, 40], armF: [130, 30], armB: [-130, 30], hip: [0, 2], extra: { ant: 30 } },
      { t: 10, headFrame: 'happy', sy: 1.06 },
      { t: 16, sy: 1 },
      { t: 34, ease: 'io', ...AIR },
    ],
  },
  uspecial: {
    dur: 56, keys: [
      { t: 0, ...STAND, headFrame: 'look', hip: [0, -2], armF: [60, 60], weapon: 30, armB: [-60, 60], extra: { ...EX0, prop: 0, spin: 0 } },
      { t: 5, ease: 'out', headFrame: 'happy', extra: { prop: 1, spin: 300 } },
      { t: 8, hip: [0, 2], legF: [10, -10], legB: [-10, -10], armF: [100, -20], weapon: -55, armB: [-100, 20], extra: { spin: 540 } },
      { t: 24, armF: [104, -24], armB: [-104, 24], legF: [14, -16], extra: { spin: 2400, ant: 40 } },
      { t: 42, armF: [100, -20], armB: [-100, 20], legF: [10, -10], extra: { spin: 4600, ant: 30 } },
      { t: 48, headFrame: 'look', extra: { spin: 5000 } },
      { t: 56, ease: 'io', ...AIR, extra: { ...EX0, prop: 0.6, spin: 5200 } },
    ],
  },
  fizzle: {
    dur: 30, keys: [
      { t: 0, ...STAND },
      { t: 4, ease: 'out', headFrame: 'hurt', lean: -6, hip: [0, 1], sx: 1.05, sy: 1.05, armB: [-60, 40], extra: { ant: 60, bulb: 0 } },
      { t: 8, sx: 1, sy: 1, lean: 4 },
      { t: 12, lean: -4, extra: { ant: 70, bulb: 1 } },
      { t: 16, headFrame: 'sad', lean: 8, hip: [0, -1], armB: [120, 40], extra: { ant: 80, bulb: 0 } },
      { t: 30, ease: 'io', ...STAND },
    ],
  },
  fizzleAir: {
    dur: 30, keys: [
      { t: 0, ...AIR },
      { t: 4, ease: 'out', headFrame: 'hurt', sx: 1.05, sy: 1.05, extra: { ant: 60, bulb: 0 } },
      { t: 8, sx: 1, sy: 1 },
      { t: 16, headFrame: 'sad', extra: { ant: 80, bulb: 1 } },
      { t: 30, ease: 'io', ...AIR },
    ],
  },
};

// ---------------------------------------------------------------------------
// SCRAP — the gadget resource.

const SCRAP_MAX = 100;
const COST = { rivet: 10, drone: 30, sic: 6, sentry: 40, mine: 20 };
const REFUND = 9;
const scrapOf = (f) => (f && f.data && typeof f.data.scrap === 'number' ? f.data.scrap : 0);
const has = (n) => (f) => scrapOf(f) >= n;
function spend(f, n) {
  if (!f || !f.data) return;
  f.data.scrap = Math.max(0, scrapOf(f) - n);
  f.data.spentT = 16;
}
function gain(f, n) {
  if (!f || !f.data) return;
  const before = scrapOf(f);
  f.data.scrap = Math.min(SCRAP_MAX, before + n);
  if (f.data.scrap > before) f.data.gainT = 14;
}
// Find this fighter's live gadget of a kind.
function gadget(f, w, name) {
  if (!f || !w) return null;
  for (const p of w.projectiles) if (!p.dead && p.owner === f.id && p.name === name) return p;
  return null;
}
// Wrench moves refund scrap once per move when they land.
const wrench = (m) => ({
  ...m,
  onHit(f) {
    if (!f.moveData || f.moveData.refunded) return;
    f.moveData.refunded = true;
    gain(f, REFUND);
    f.fx('rivet:gear', { x: -2, y: 36 });
  },
});

// Track melee hits on a long-lived gadget (the engine shaves 1 hp per active
// hitbox per frame, so we debounce: one swing = one hit).
const GHP = 999;
function gadgetHurt(p, w) {
  if (p.hp >= GHP) return false;
  p.hp = GHP;
  if (w.frame - (p.data.hurtF === undefined ? -99 : p.data.hurtF) < 12) return false;
  p.data.hurtF = w.frame;
  p.data.hits = (p.data.hits || 0) + 1;
  p.data.flash = 8;
  w.emit({ type: 'fx', name: 'spark', x: p.x, y: p.y - 4, dir: 1 });
  w.emit({ type: 'sfx', name: 'hitS', x: p.x });
  return true;
}
function boom(p, w, hb) {
  const o = p.ownerFighter;
  w.emit({ type: 'fx', name: 'rivet:boom', x: p.x, y: p.y - (hb.lift || 0), dir: 1, owner: p.owner, pal: p.pal, char: 'rivet' });
  w.emit({ type: 'sfx', name: 'explode', x: p.x, vol: 0.8 });
  w.emit({ type: 'shake', amt: 3 });
  if (o) w.burst(o, { x: p.x, y: p.y - (hb.lift || 0), r: hb.r, dmg: hb.dmg, angle: hb.angle, bkb: hb.bkb, kbg: hb.kbg, element: 'fire' });
  p.kill();
}
function poof(p, w) {
  w.emit({ type: 'fx', name: 'smoke', x: p.x, y: p.y - 4, dir: 1 });
  w.emit({ type: 'fx', name: 'spark', x: p.x, y: p.y - 4, dir: 1 });
  p.kill();
}
function nearestFoe(o, x, y, w) {
  if (!o || !w) return null;
  let best = null, bd = Infinity;
  for (const t of w.fighters) {
    if (t === o || !t.alive || t.dead || t.team === o.team) continue;
    const c = t.center();
    const d = Math.hypot(c[0] - x, c[1] - y);
    if (d < bd) { bd = d; best = t; }
  }
  return best;
}

// ---------------------------------------------------------------------------
// Moves

const TRAIL = (start, end) => ({ tip: 'wTip', base: 'wMid', col: 'w', start, end });

const moves = {
  jab: wrench({
    anim: 'jab', total: 20, sfx: { 4: 'swingS' }, trail: TRAIL(4, 8),
    next: { from: 9, move: 'jab2' },
    hitboxes: [
      { start: 5, end: 7, at: 'wTip', r: 5, dmg: 3, angle: 70, bkb: 1.8, kbg: 0.4 },
      { start: 5, end: 7, at: 'wMid', r: 5, dmg: 3, angle: 70, bkb: 1.8, kbg: 0.4 },
    ],
  }),
  jab2: wrench({
    anim: 'jab2', total: 28, sfx: { 5: 'swingM' }, trail: TRAIL(5, 12),
    hitboxes: [
      { start: 6, end: 9, at: 'wTip', r: 6, dmg: 5, angle: 75, bkb: 2.8, kbg: 1.6 },
      { start: 6, end: 9, at: 'wMid', r: 5, dmg: 5, angle: 75, bkb: 2.8, kbg: 1.6 },
    ],
  }),
  ftilt: wrench({
    anim: 'ftilt', total: 34, sfx: { 7: 'swingM' }, trail: TRAIL(7, 13),
    hitboxes: [
      { start: 9, end: 12, at: 'wTip', r: 7, dmg: 9, angle: 36, bkb: 2.8, kbg: 2.5 },
      { start: 9, end: 12, at: 'wMid', r: 5, dmg: 8, angle: 36, bkb: 2.7, kbg: 2.3 },
    ],
  }),
  utilt: wrench({
    anim: 'utilt', total: 32, sfx: { 6: 'swingM' }, trail: TRAIL(6, 13),
    hitboxes: [
      { start: 7, end: 12, at: 'wTip', r: 7, dmg: 8, angle: 92, bkb: 2.9, kbg: 2.2 },
      { start: 7, end: 12, at: 'wMid', r: 5, dmg: 7, angle: 92, bkb: 2.8, kbg: 2.0 },
    ],
  }),
  // Welding torch: a short jet of flame along the floor.
  dtilt: {
    anim: 'dtilt', total: 34, sfx: { 8: 'charge' },
    events: { 9: (f) => f.sfx('hitFire', 0.4) },
    hitboxes: [
      { start: 10, end: 19, at: 'handF', off: [10, 0], r: 5, dmg: 6, angle: 28, bkb: 2.6, kbg: 1.6, element: 'fire', effect: { type: 'burn', dur: 61 } },
      { start: 10, end: 19, at: 'handF', off: [18, 0], r: 6, dmg: 6, angle: 28, bkb: 2.6, kbg: 1.6, element: 'fire', effect: { type: 'burn', dur: 61 } },
    ],
  },
  dash: wrench({
    anim: 'dash', total: 38, sfx: { 5: 'swingM' }, friction: 0.45,
    vel: [{ f: 1, vx: 2.8 }, { from: 6, to: 14, vx: 3.0 }],
    hitboxes: [
      { start: 7, end: 15, at: 'wTip', r: 6, dmg: 9, angle: 45, bkb: 3.0, kbg: 2.1 },
      { start: 7, end: 15, at: 'head', r: 7, dmg: 8, angle: 45, bkb: 3.0, kbg: 2.0 },
    ],
  }),

  // Overhead wrench slam.
  fstrong: wrench({
    anim: 'fstrong', total: 54, charge: { frame: 10, max: 60, mult: 0.4 }, sfx: { 15: 'swingL' }, trail: TRAIL(14, 20),
    events: { 19: (f) => { f.fx('rivet:clang', { x: 24, y: 2 }); f.fx('dustLand', { x: 22, y: 0 }); f.sfx('thud', 0.8); f.world.emit({ type: 'shake', amt: 2 }); } },
    hitboxes: [
      { start: 16, end: 19, at: 'wTip', r: 8, dmg: 18, angle: 42, bkb: 3.4, kbg: 6.4 },
      { start: 16, end: 19, at: 'wMid', r: 6, dmg: 15, angle: 42, bkb: 3.2, kbg: 5.6 },
    ],
  }),
  // Spring-loaded boxing glove out of the head hatch.
  ustrong: {
    anim: 'ustrong', total: 50, charge: { frame: 6, max: 60, mult: 0.4 }, sfx: { 9: 'whoosh' },
    events: { 10: (f) => f.sfx('ping', 0.6) },
    hitboxes: [
      { start: 10, end: 15, x: 0, y: 50, r: 9, dmg: 16, angle: 88, bkb: 3.3, kbg: 5.8 },
      { start: 10, end: 15, x: 0, y: 38, r: 7, dmg: 13, angle: 86, bkb: 3.2, kbg: 5.2 },
    ],
  },
  dstrong: wrench({
    anim: 'dstrong', total: 50, charge: { frame: 7, max: 60, mult: 0.4 }, sfx: { 9: 'swingM', 17: 'swingL' },
    hitboxes: [
      { start: 10, end: 13, at: 'wTip', r: 7, dmg: 13, angle: 28, bkb: 3.2, kbg: 5.2 },
      { start: 10, end: 13, at: 'wMid', r: 5, dmg: 12, angle: 28, bkb: 3.2, kbg: 4.6 },
      { start: 18, end: 21, at: 'wTip', r: 7, dmg: 14, angle: 150, bkb: 3.3, kbg: 5.5 },
      { start: 18, end: 21, at: 'wMid', r: 5, dmg: 13, angle: 150, bkb: 3.3, kbg: 4.8 },
    ],
  }),

  // Electric discharge from the chassis.
  nair: {
    anim: 'nair', total: 36, landLag: 8, autocancel: [3, 24], sfx: { 4: 'zap' },
    hitboxes: [
      { start: 5, end: 8, at: 'chest', r: 13, dmg: 9, angle: 45, bkb: 2.8, kbg: 2.6, dir: 'away', element: 'elec' },
      { start: 9, end: 20, at: 'chest', r: 12, dmg: 5, angle: 50, bkb: 2.4, kbg: 1.4, dir: 'away', element: 'elec' },
    ],
  },
  fair: wrench({
    anim: 'fair', total: 36, landLag: 10, autocancel: [4, 24], sfx: { 6: 'swingM' }, trail: TRAIL(6, 12),
    hitboxes: [
      { start: 8, end: 11, at: 'wTip', r: 7, dmg: 11, angle: 40, bkb: 2.8, kbg: 3.6 },
      { start: 8, end: 11, at: 'wMid', r: 5, dmg: 9, angle: 40, bkb: 2.7, kbg: 2.8 },
    ],
  }),
  bair: wrench({
    anim: 'bair', total: 32, landLag: 9, autocancel: [3, 20], sfx: { 6: 'swingM' }, trail: TRAIL(6, 12),
    hitboxes: [
      { start: 8, end: 11, at: 'wTip', r: 7, dmg: 12, angle: 145, bkb: 3.0, kbg: 4.1 },
      { start: 8, end: 11, at: 'wMid', r: 5, dmg: 10, angle: 145, bkb: 2.8, kbg: 3.2 },
    ],
  }),
  uair: wrench({
    anim: 'uair', total: 32, landLag: 7, autocancel: [3, 20], sfx: { 5: 'swingM' }, trail: TRAIL(5, 12),
    hitboxes: [
      { start: 7, end: 12, at: 'wTip', r: 7, dmg: 8, angle: 84, bkb: 2.7, kbg: 2.6 },
      { start: 7, end: 12, at: 'wMid', r: 5, dmg: 7, angle: 84, bkb: 2.6, kbg: 2.4 },
    ],
  }),
  dair: wrench({
    anim: 'dair', total: 42, landLag: 14, autocancel: [5, 32], sfx: { 10: 'swingM' },
    hitboxes: [
      { start: 11, end: 13, at: 'wTip', r: 7, dmg: 12, angle: 275, bkb: 2.4, kbg: 3.8 },
      { start: 14, end: 24, at: 'wTip', r: 6, dmg: 7, angle: 70, bkb: 2.4, kbg: 1.8 },
      { start: 9, end: 24, at: 'wMid', r: 6, dmg: 7, angle: 70, bkb: 2.4, kbg: 1.8 },
      { start: 9, end: 12, at: 'hip', off: [0, -6], r: 7, dmg: 6, angle: 70, bkb: 2.4, kbg: 1.6 },
    ],
  }),

  // RIVET GUN — three quick rivets.
  nspecial: {
    anim: 'nspecial', total: 38, canUse: has(COST.rivet), fallback: 'fizzle',
    gravity: (t) => (t < 24 ? 0.45 : 1),
    onStart: (f) => spend(f, COST.rivet),
    events: {
      9: (f) => fireRivet(f, 0),
      14: (f) => fireRivet(f, 0.35),
      19: (f) => fireRivet(f, -0.35),
    },
    ai: { type: 'projectile', range: [40, 200], air: true },
  },
  // BUZZ DRONE — launch a hovering zapper (or sic the one already out).
  sspecial: {
    anim: 'sspecial', total: 36,
    canUse: (f, w) => has(COST.drone)(f) && !gadget(f, w, 'drone'),
    fallback: 'sic',
    onStart: (f) => spend(f, COST.drone),
    gravity: (t) => (t < 20 ? 0.5 : 1),
    sfx: { 11: 'whoosh' },
    events: {
      12: (f) => {
        const h = f.jointPos('handB');
        f.world.spawn(f, 'drone', { x: h[0] + f.facing * 4, y: h[1] - 4, vx: f.facing * 3.4, vy: -1.4, facing: f.facing });
      },
    },
    ai: { type: 'trap', range: [40, 220], air: true },
  },
  sic: {
    anim: 'sic', total: 28, special: true,
    canUse: (f, w) => has(COST.sic)(f) && !!gadget(f, w, 'drone'),
    fallback: 'fizzle',
    onStart: (f) => spend(f, COST.sic),
    sfx: { 9: 'ping' },
    events: {
      10: (f, w) => {
        const d = gadget(f, w, 'drone');
        if (d) { d.data.sic = 40; d.data.cd = Math.min(d.data.cd, 14); }
      },
    },
  },
  // SENTRY — build a turret (or kick the one standing next to you).
  dspecial: {
    anim: 'dspecial', total: 46, air: 'dspecialAir',
    canUse: (f, w) => has(COST.sentry)(f) && !nearSentry(f, w),
    fallback: 'kick',
    onStart: (f) => spend(f, COST.sentry),
    sfx: { 9: 'land', 16: 'land' },
    events: {
      9: (f) => f.fx('spark', { x: 16, y: 2 }),
      16: (f) => f.fx('spark', { x: 16, y: 2 }),
      20: (f, w) => {
        const old = gadget(f, w, 'sentry');
        if (old) poof(old, w);
        let x = f.x + f.facing * 16;
        const g = f.ground;
        if (g) x = clamp(x, g.x + 5, g.x + g.w - 5);
        w.spawn(f, 'sentry', { x, y: f.y - 1, vx: 0, vy: 0, facing: f.facing });
        f.sfx('ping', 0.8);
        f.fx('dust', { x: 16, y: 0 });
      },
    },
    ai: { type: 'trap', range: [60, 240] },
  },
  kick: {
    anim: 'kick', total: 34, special: true,
    canUse: (f, w) => !!nearSentry(f, w),
    fallback: 'fizzle',
    sfx: { 8: 'swingM' },
    events: {
      9: (f, w) => {
        const s = nearSentry(f, w);
        if (!s) return;
        s.data.kicked = 1; s.data.kickAge = s.age;
        s.facing = f.facing;
        s.vx = f.facing * 4.4; s.vy = -3.4; s.grounded = false; s.plat = null; s.y -= 2;
        f.sfx('hitM', 0.7);
        f.fx('hit', { x: 12, y: 6 });
      },
    },
  },
  // Airborne: drop a proximity mine.
  dspecialAir: {
    anim: 'dspecialAir', total: 34, special: true, grounded: 'dspecial',
    canUse: has(COST.mine), fallback: 'fizzle',
    gravity: (t) => (t < 16 ? 0.4 : 1),
    onStart: (f) => spend(f, COST.mine),
    sfx: { 9: 'ping' },
    events: {
      9: (f, w) => {
        const old = gadget(f, w, 'mine');
        if (old) poof(old, w);
        f.shoot('mine', { x: 0, y: 6, vx: 0.6, vy: -1 });
      },
    },
    ai: { type: 'trap', range: [20, 120], air: true },
  },
  // GYRO LIFT — steady, steerable propeller climb.
  uspecial: {
    anim: 'uspecial', total: 56, limit: 1, helpless: true, ledgeSnap: 8, noDrift: true,
    gravity: (t) => (t < 42 ? 0 : 0.7),
    sfx: { 4: 'whoosh' },
    onStart: (f) => { if (f.vy > 0) f.vy *= 0.3; },
    onFrame: (f, w, t) => {
      if (t < 6) { f.vy = Math.min(f.vy, 0.5); f.vx *= 0.9; return; }
      if (t <= 41) {
        f.setVel(null, t < 10 ? 2.2 + (t - 6) * 0.35 : 3.5);
        f.vx = approach(f.vx, (f.inp ? f.inp.x : 0) * 2.1, 0.22);
        if (t % 6 === 0) f.sfx('whoosh', 0.25);
        if (t % 5 === 0) f.fx('rivet:wash', { x: 0, y: -2 });
      }
    },
    hitboxes: [
      { start: 7, end: 40, at: 'head', off: [0, 11], r: 9, dmg: 1, angle: 88, fixed: 2.6, rehit: 7, group: 0, selfLag: 0, hitlag: 0.4 },
      { start: 41, end: 44, at: 'head', off: [0, 11], r: 11, dmg: 4, angle: 82, bkb: 3.4, kbg: 2.4, group: 1 },
    ],
    ai: { type: 'recovery' },
  },
  // Not enough scrap: sputter.
  fizzle: {
    anim: 'fizzle', total: 30, special: true, air: 'fizzleAir',
    events: {
      4: (f) => { f.fx('spark', { x: -2, y: 36 }); f.sfx('zap', 0.3); },
      10: (f) => f.fx('smoke', { x: -3, y: 38 }),
      16: (f) => f.fx('rivet:fizz', { x: 1, y: 34 }),
    },
  },
  fizzleAir: {
    anim: 'fizzleAir', total: 30, special: true, grounded: 'fizzle', gravity: 0.8,
    events: {
      4: (f) => { f.fx('spark', { x: -2, y: 36 }); f.sfx('zap', 0.3); },
      10: (f) => f.fx('smoke', { x: -3, y: 38 }),
    },
  },

  // Throws with personality
  fthrow: { anim: 'throwf', total: 28, throw: { release: 10, dmg: 8, angle: 38, bkb: 4.2, kbg: 2.6 } },
  bthrow: { anim: 'throwb', total: 30, throw: { release: 12, dmg: 9, angle: 140, bkb: 4.4, kbg: 2.9 } },
  uthrow: {
    anim: 'throwu', total: 34, throw: { release: 12, dmg: 7, angle: 90, bkb: 4.6, kbg: 2.5 },
    events: { 11: (f) => { f.sfx('ping', 0.6); f.sfx('whoosh', 0.5); } },
  },
  dthrow: {
    anim: 'throwd', total: 34, throw: { release: 14, dmg: 6, angle: 72, bkb: 3.6, kbg: 1.6, element: 'fire', effect: { type: 'burn', dur: 61 } },
    events: { 6: (f) => f.sfx('hitFire', 0.4), 10: (f) => f.fx('spark', { x: 10, y: 2 }) },
  },
};

function fireRivet(f, vy) {
  const j = f.joints();
  const h = j.handF;
  f.shoot('rivet', { x: h[0] + 10, y: h[1], vx: 7.2, vy });
  f.sfx('shoot', 0.5);
}
function nearSentry(f, w) {
  const s = gadget(f, w, 'sentry');
  if (!s || s.data.kicked || !f.ground) return null;
  return Math.abs(s.x - f.x) < 30 && Math.abs(s.y - f.y) < 16 ? s : null;
}

// ---------------------------------------------------------------------------
// Projectiles

const projectiles = {
  rivet: {
    r: 3, life: 34, collide: 'die',
    hit: { dmg: 2, angle: 20, bkb: 1.4, kbg: 0.35, hitlag: 0.6 },
    sprite: {
      size: [12, 7], frames: 2, fps: 20,
      draw(L, i) {
        L.line(-4, 0, 1, 0, 's', 2);
        L.ellipse(2, 0, 1.6, 2.6, 'b');
        L.shade('s', 'S', 'w'); L.shade('b', 'B', 'h');
        L.px(-6 - i, 0, 'w'); L.px(-8 + i, 1, 'S');
      },
      outline: 'o',
    },
    onDeath: (p, w) => w.emit({ type: 'fx', name: 'spark', x: p.x, y: p.y, dir: p.facing }),
  },

  drone: {
    r: 6, life: 420, hp: GHP, collide: 'none', reflectable: false, blinkOut: 50,
    data: { cd: 46, charge: 0, hits: 0, sic: 0 },
    onFrame(p, w) {
      const o = p.ownerFighter;
      if (!o || o.dead) { poof(p, w); return; }
      if (gadgetHurt(p, w) && p.data.hits >= 2) { boomSmall(p, w); return; }
      if (p.data.flash > 0) p.data.flash--;
      const t = nearestFoe(o, p.x, p.y, w);
      if (p.age < 26) { p.vx *= 0.9; p.vy *= 0.88; }
      else {
        if (p.data.hy === undefined) p.data.hy = p.y;
        let tx = p.x, ty = p.data.hy;
        if (t) {
          const c = t.center();
          if (p.data.sic > 0) { tx = c[0] - Math.sign(c[0] - p.x) * 30; ty = c[1] - 30; p.data.hy = p.y; }
          else { tx = p.x + clamp(c[0] - p.x, -60, 60) * 0.4; }
        }
        const sp = p.data.sic > 0 ? 2.6 : 0.45;
        p.vx = approach(p.vx, clamp((tx - p.x) * 0.06, -sp, sp), 0.12);
        const bob = Math.sin(p.age * 0.12) * 3;
        p.vy = approach(p.vy, clamp((ty + bob - p.y) * 0.08, -sp, sp), 0.12);
        if (p.data.sic > 0) p.data.sic--;
      }
      if (t) p.facing = t.x >= p.x ? 1 : -1;
      // Zap cycle
      if (p.data.cd > 0) p.data.cd--;
      if (p.data.charge > 0) {
        if (--p.data.charge === 0) {
          if (t) {
            const c = t.center();
            const dx = c[0] - p.x, dy = c[1] - p.y, d = Math.hypot(dx, dy) || 1;
            w.spawn(o, 'zap', { x: p.x + (dx / d) * 6, y: p.y + (dy / d) * 6, vx: (dx / d) * 4.6, vy: (dy / d) * 4.6, facing: p.facing });
            w.emit({ type: 'sfx', name: 'zap', x: p.x, vol: 0.5 });
          }
          p.data.cd = 80;
        }
      } else if (p.data.cd <= 0 && t && p.age > 30) {
        const c = t.center();
        if (Math.hypot(c[0] - p.x, c[1] - p.y) < 130) { p.data.charge = 16; w.emit({ type: 'sfx', name: 'charge', x: p.x, vol: 0.3 }); }
      }
    },
    frame: (p) => (p.data.flash > 0 && p.data.flash % 4 < 2 ? 4 : p.data.charge > 0 ? 5 + (Math.floor(p.age / 3) % 2) : Math.floor(p.age / 2) % 4),
    onDeath: (p, w) => w.emit({ type: 'fx', name: 'spark', x: p.x, y: p.y, dir: 1 }),
    sprite: {
      size: [22, 18], frames: 7, fps: 30, loop: true,
      draw(L, i) {
        const charging = i >= 5, hurt = i === 4;
        // rotor mast + blades
        L.line(0, 3, 0, 6, 'S', 1);
        const sp = [8, 4, 1, 4][i % 4];
        L.line(-8, 7, 8, 7, 'S', 1);
        L.line(-sp, 7, sp, 7, 'w', 1);
        L.px(0, 7, 'b');
        // body: rounded orange pod
        L.ellipse(0, -1, 6, 4.5, hurt ? 'W' : 'n');
        L.rect(-6, -3, 5, -1, hurt ? 'W' : 'n');
        if (!hurt) L.shade('n', 'N', 'm');
        // teal band and little skids
        L.line(-6, -3, 5, -3, 't', 1);
        L.line(-4, -6, -2, -5, 'g', 1); L.line(3, -6, 1, -5, 'g', 1);
        L.line(-5, -7, -1, -7, 'G', 1); L.line(1, -7, 5, -7, 'G', 1);
        // lens eye
        L.disc(3, 0, 2.6, 'b');
        L.rect(2, -1, 4, 1, charging ? 'W' : 'e');
        if (!charging) { L.px(4, 0, 'G'); L.px(2, 1, 'W'); }
        if (charging) {
          const r = i === 5 ? 3.5 : 4.5;
          for (let k = 0; k < 6; k++) { const a = k * 1.05 + i; L.px(3 + Math.cos(a) * r, Math.sin(a) * r, k % 2 ? 'e' : 'W'); }
        }
      },
      outline: 'o',
    },
  },

  zap: {
    r: 4, life: 36, collide: 'die',
    hit: { dmg: 4, angle: 65, bkb: 2.3, kbg: 1.2, element: 'elec', hitlag: 0.8 },
    sprite: {
      size: [12, 12], frames: 3, fps: 20,
      draw(L, i) {
        L.disc(0, 0, 2.5, 'e');
        L.disc(0, 0, 1.2, 'W');
        for (let k = 0; k < 4; k++) {
          const a = k * 1.57 + i * 0.6;
          L.line(Math.cos(a) * 2, Math.sin(a) * 2, Math.cos(a + 0.4) * 5, Math.sin(a + 0.4) * 5, k % 2 ? 'e' : 'W', 1);
        }
      },
      outline: 'E',
    },
    onDeath: (p, w) => w.emit({ type: 'fx', name: 'spark', x: p.x, y: p.y, dir: 1 }),
  },

  sentry: {
    r: 7, life: 600, hp: GHP, gravity: 0.35, maxFall: 5, collide: 'stick', reflectable: false, blinkOut: 60,
    data: { cd: 50, charge: 0, hits: 0, kicked: 0 },
    hit: null,
    onGround(p, w) {
      if (p.data.kicked && p.age - p.data.kickAge > 3) { boom(p, w, SENTRY_BOOM); return true; }
      return false;
    },
    onWall(p, w) { if (p.data.kicked) { boom(p, w, SENTRY_BOOM); return true; } return false; },
    onFrame(p, w) {
      const o = p.ownerFighter;
      if (!o || o.dead) { poof(p, w); return; }
      if (p.data.flash > 0) p.data.flash--;
      if (p.data.kicked) {
        p.hp = GHP;
        // explode on contact with a foe, or after a short flight
        for (const t of w.fighters) {
          if (t === o || t.dead || t.team === o.team || !t.tangible) continue;
          const c = t.center();
          if (Math.abs(c[0] - p.x) < 14 && Math.abs(c[1] - (p.y - 6)) < 18) { boom(p, w, SENTRY_BOOM); return; }
        }
        if (p.age - p.data.kickAge > 50) boom(p, w, SENTRY_BOOM);
        return;
      }
      if (gadgetHurt(p, w) && p.data.hits >= 3) { boomSmall(p, w); return; }
      if (!p.grounded) return;
      if (p.data.cd > 0) p.data.cd--;
      if (p.data.charge > 0) {
        if (--p.data.charge === 0) {
          w.spawn(o, 'bolt', { x: p.x + p.facing * 9, y: p.y - 6, vx: p.facing * 2.5, vy: 0, facing: p.facing });
          w.emit({ type: 'sfx', name: 'shoot', x: p.x, vol: 0.5 });
          p.data.recoil = 6;
          p.data.cd = 72;
        }
      } else if (p.data.cd <= 0) {
        for (const t of w.fighters) {
          if (t === o || !t.alive || t.dead || t.team === o.team) continue;
          const ahead = (t.x - p.x) * p.facing;
          if (ahead > 6 && ahead < 230 && Math.abs(t.y - p.y) < 40) { p.data.charge = 14; break; }
        }
      }
      if (p.data.recoil > 0) p.data.recoil--;
    },
    frame: (p) => {
      if (p.data.kicked) return 6 + (Math.floor(p.age / 3) % 2);
      if (p.data.flash > 0 && p.data.flash % 4 < 2) return 5;
      if (p.data.recoil > 0) return 4;
      if (p.data.charge > 0) return 2 + (Math.floor(p.age / 3) % 2);
      return Math.floor(p.age / 30) % 2;
    },
    sprite: {
      size: [24, 22], frames: 8, fps: 8, origin: [12, 20],
      draw(L, i) {
        const kicked = i >= 6, hurt = i === 5;
        const lift = kicked ? 0 : 0;
        if (kicked) {
          // tumbling, legs folded, sparks
          L.ellipse(0, 7, 6, 6, 't'); L.shade('t', 'T', 'u');
          L.line(-4, 2, 4, 12, 'n', 2);
          L.disc(i === 6 ? 3 : -3, i === 6 ? 9 : 5, 1.5, 'm');
          L.px(i === 6 ? -6 : 6, 13, 'W'); L.px(i === 6 ? 7 : -7, 1, 'h');
          return;
        }
        // tripod legs
        L.line(-2, 4, -7, 0, 'g', 2); L.line(2, 4, 6, 0, 'g', 2); L.line(0, 4, 0, 0, 'G', 2);
        L.line(-8, 0, -6, 0, 'G', 1); L.line(5, 0, 7, 0, 'G', 1);
        // swivel base
        L.rect(-4, 4, 4, 5, 'b'); L.shade('b', 'B', 'h');
        // body: teal box with an orange hazard stripe
        const body = hurt ? 'W' : 't';
        L.rect(-5, 6 + lift, 4, 13 + lift, body);
        L.rect(-6, 7, -6, 12, body); L.rect(5, 8, 5, 12, body);
        if (!hurt) {
          L.shade('t', 'T', 'u');
          L.line(-5, 8, -1, 12, 'n', 1); L.line(-3, 7, 1, 11, 'N', 1);
        }
        // barrel
        const rc = i === 4 ? -2 : 0;
        L.line(5 + rc, 10, 11 + rc, 10, 's', 2); L.px(11 + rc, 11, 'G'); L.px(11 + rc, 10, 'G');
        L.shade('s', 'S', 'w');
        // lens
        L.disc(1, 10, 2.6, 'b');
        L.rect(0, 9, 2, 11, (i === 2 || i === 3) ? 'W' : 'e');
        if (i < 2 || i === 4) { L.px(2, 10, 'G'); L.px(0, 11, 'W'); }
        // charging glow at the muzzle
        if (i === 2) { L.px(13, 10, 'e'); L.px(13, 11, 'e'); }
        if (i === 3) { L.disc(13, 10, 1.6, 'e'); L.px(13, 10, 'W'); }
        if (i === 4) { L.px(12, 12, 'm'); L.px(13, 9, 'm'); }
        // antenna blinker
        L.line(-3, 14, -3, 16, 'S', 1);
        L.px(-3, 17, i === 1 ? 'm' : 'N');
      },
      outline: 'o',
    },
  },

  bolt: {
    r: 4, life: 96, collide: 'none',
    hit: { dmg: 5, angle: 40, bkb: 2.6, kbg: 1.6, element: 'elec', hitlag: 0.8 },
    sprite: {
      size: [16, 8], frames: 2, fps: 12,
      draw(L, i) {
        L.ellipse(1, 0, 4, 2.2, 'e');
        L.ellipse(2, 0, 2, 1.2, 'W');
        L.line(-6, 0, -3, 0, 'E', 1);
        L.px(-6 + i, i ? 1 : -1, 'e');
        L.px(-4 - i, i ? -1 : 1, 'e');
      },
      outline: 'E',
    },
    onDeath: (p, w) => w.emit({ type: 'fx', name: 'spark', x: p.x, y: p.y, dir: 1 }),
  },

  mine: {
    r: 5, life: 540, gravity: 0.25, maxFall: 5, collide: 'stick', armTime: 32, reflectable: false, blinkOut: 60,
    hit: { dmg: 9, angle: 74, bkb: 3.0, kbg: 3.0, element: 'fire', r: 12 },
    onHit: (p, t, w) => { p.data.boomed = 1; },
    onFrame(p, w) {
      const o = p.ownerFighter;
      if (!o || o.dead) { poof(p, w); }
    },
    onDeath(p, w, why) {
      if (p.data.boomed) {
        w.emit({ type: 'fx', name: 'rivet:boom', x: p.x, y: p.y - 3, dir: 1, owner: p.owner, pal: p.pal, char: 'rivet' });
        w.emit({ type: 'sfx', name: 'explode', x: p.x, vol: 0.7 });
        w.emit({ type: 'shake', amt: 2 });
      } else {
        w.emit({ type: 'fx', name: 'smoke', x: p.x, y: p.y - 3, dir: 1 });
      }
    },
    frame: (p) => (p.age < 32 ? 0 : 1 + (Math.floor(p.age / 10) % 2)),
    sprite: {
      size: [14, 10], frames: 3, fps: 6, origin: [7, 7],
      draw(L, i) {
        L.ellipse(0, 2, 5, 3.5, 'g');
        L.rect(-5, 0, 5, 1, 'g');
        L.shade('g', 'G', 's');
        L.line(-6, 0, 6, 0, 'b', 1);
        L.px(-4, 0, 'h'); L.px(0, 0, 'h'); L.px(4, 0, 'h');
        L.line(0, 5, 0, 6, 'S', 1);
        L.disc(0, 6.5, 1.2, i === 0 ? 'N' : i === 1 ? 'm' : 'n');
        if (i === 1) L.px(0, 7, 'W');
      },
      outline: 'o',
    },
  },
};

const SENTRY_BOOM = { r: 22, dmg: 12, angle: 50, bkb: 3.4, kbg: 3.8, lift: 6 };
function boomSmall(p, w) {
  w.emit({ type: 'fx', name: 'rivet:boom', x: p.x, y: p.y - 4, dir: 1, owner: p.owner, pal: p.pal, char: 'rivet' });
  w.emit({ type: 'sfx', name: 'explode', x: p.x, vol: 0.5 });
  p.kill();
}

// ---------------------------------------------------------------------------
// Effects

const fx = {
  gear: {
    size: [14, 18], frames: 6, fps: 14,
    draw(L, i) {
      const y = i * 1.2 - 2;
      const a = i * 0.5;
      for (let k = 0; k < 6; k++) { const q = a + k * 1.047; L.line(0, y, Math.cos(q) * 4.2, y + Math.sin(q) * 4.2, 'b', 2); }
      L.disc(0, y, 2.8, 'b');
      L.shade('b', 'B', 'h');
      L.erase(0, y);
      if (i < 3) { L.px(-5, y + 3, 'W'); L.px(5, y - 2, 'h'); }
    },
    outline: 'o',
  },
  boom: {
    size: [40, 40], frames: 7, fps: 16,
    draw(L, i) {
      const r = [5, 10, 14, 16, 16, 15, 13][i];
      if (i < 5) L.disc(0, 0, r, i < 2 ? 'W' : 'm');
      if (i >= 1 && i < 5) L.disc(0, 0, r - 4, i < 3 ? 'W' : 'n');
      if (i >= 3) for (let y = -20; y <= 20; y++) for (let x = -20; x <= 20; x++) {
        const h = [0, 0, 0, 6, 11, 14, 15][i];
        if (x * x + y * y <= h * h) L.erase(x, y);
      }
      if (i >= 4) for (let k = 0; k < 8; k++) {
        const a = k * 0.785 + 0.3, d = r + 1;
        L.disc(Math.cos(a) * d, Math.sin(a) * d, i < 6 ? 1.5 : 1, i < 6 ? 'g' : 'G');
      }
      for (let k = 0; k < 5; k++) {
        const a = k * 1.256 + 0.6, d = r + 2 + i;
        L.px(Math.cos(a) * d, Math.sin(a) * d, k % 2 ? 'h' : 's');
      }
    },
    outline: false,
  },
  clang: {
    size: [24, 20], frames: 4, fps: 18,
    draw(L, i) {
      const r = [4, 7, 9, 10][i];
      for (let k = 0; k < 7; k++) {
        const a = Math.PI * (0.1 + k * 0.133);
        L.line(Math.cos(a) * (r - 3), Math.sin(a) * (r - 3), Math.cos(a) * r, Math.sin(a) * r, i < 2 ? 'W' : 'h', 1);
      }
      if (i < 2) L.disc(0, 1, 2, 'W');
    },
    outline: false,
  },
  fizz: {
    size: [16, 16], frames: 5, fps: 12,
    draw(L, i) {
      L.disc(0, i, 3 - i * 0.4, 'g');
      L.disc(-2, i + 2, 2 - i * 0.3, 'S');
      if (i < 3) { L.px(3, 3 - i, 'm'); L.px(-4, 1 + i, 'e'); }
    },
    outline: false,
  },
  wash: {
    size: [26, 8], frames: 4, fps: 14,
    draw(L, i) {
      const s = 3 + i * 3;
      L.line(-s, -i, -s + 3, -i, 'w', 1);
      L.line(s - 3, -i, s, -i, 'w', 1);
      if (i < 3) { L.px(-s - 1, -i - 1, 's'); L.px(s + 1, -i - 1, 's'); }
    },
    outline: false,
  },
};

// ---------------------------------------------------------------------------
// Portrait

function portrait(L) {
  const H = -3; // head offset
  // wrench resting on the back shoulder, jaw up in the corner
  L.line(-9, 6, -19, 33, 's', 3);
  L.disc(-20, 36, 5.5, 's');
  for (let y = 38; y <= 43; y++) for (let x = -22; x <= -19; x++) L.erase(x, y);
  L.shade('s', 'S', 'w');
  L.px(-17, 30, 'b'); L.px(-16, 29, 'b');
  // shoulders / chassis
  L.rect(-19, 0, 17, 9, 't');
  L.rect(-17, 10, 15, 12, 't');
  L.rect(-19, 0, -7, 8, 'n');
  L.rect(-1, 0, 11, 6, 'c');
  L.shade('t', 'T', 'u'); L.shade('n', 'N', 'm'); L.shade('c', 'C', 'W');
  // arm stub + shoulder bolt
  L.disc(15, 5, 4, 'g'); L.shade('g', 'G', 's'); L.px(15, 5, 'h');
  for (const [x, y] of [[-17, 7], [-9, 7], [-17, 1], [-9, 1], [1, 5], [9, 5]]) L.px(x, y, 'h');
  L.px(4, 3, 'b'); L.px(5, 3, 'b'); L.px(4, 2, 'B'); // belly gauge
  // head dome
  L.ellipse(-2, 27 + H, 16, 14, 't');
  L.rect(-18, 13 + H, 14, 26 + H, 't');
  L.shade('t', 'T', 'u');
  // riveted patch plate on the dome
  L.rect(-15, 30 + H, -11, 34 + H, 's'); L.shade('s', 'S', 'w');
  for (const [x, y] of [[-15, 34], [-11, 34], [-15, 30], [-11, 30]]) L.px(x, y + H, 'B');
  // paint chips
  L.px(-4, 38 + H, 'c'); L.px(-3, 38 + H, 'C'); L.px(-17, 22 + H, 'c');
  // rivet line along the dome
  for (const x of [-12, -6, 0]) { L.px(x, 39 + H, 'h'); L.px(x, 38 + H, 'B'); }
  for (const y of [16, 22]) { L.px(-16, y + H, 'h'); L.px(-16, y - 1 + H, 'B'); }
  // cream jaw with a grinning speaker grille
  L.rect(-17, 12 + H, 13, 19 + H, 'c');
  L.shade('c', 'C', 'W');
  // speaker-grille grin
  for (let x = -12; x <= 8; x++) {
    const u = (x + 2) / 10;
    const y = 14 + H + Math.round(u * u * 2.4);
    L.px(x, y, 'G'); L.px(x, y + 1, (x + 12) % 3 === 0 ? 'C' : 'g');
  }
  L.px(-13, 17 + H, 'C'); L.px(9, 17 + H, 'C');
  // antenna with lit bulb
  L.line(-6, 40 + H, -7, 44 + H, 'S', 1); L.line(-7, 44 + H, -11, 45 + H, 'S', 1);
  L.disc(-13, 45 + H, 2, 'm'); L.px(-14, 46 + H, 'W'); L.px(-12, 44 + H, 'n');
  // big lens: brass bezel with bolts, glass, iris, pupil, glints
  const lx = 6, ly = 26 + H;
  L.disc(lx, ly, 11, 'b');
  L.shade('b', 'B', 'h');
  for (let k = 0; k < 8; k++) { const q = k * Math.PI / 4 + 0.2; L.px(lx + Math.cos(q) * 9.6, ly + Math.sin(q) * 9.6, k < 4 ? 'h' : 'B'); }
  L.disc(lx, ly, 8.4, 'E');
  L.disc(lx, ly, 7.2, 'e');
  L.disc(lx + 1, ly - 1, 4.2, 'E');
  L.disc(lx + 1, ly - 1, 2.6, 'G');
  L.disc(lx - 3, ly + 3, 1.8, 'W'); L.px(lx + 4, ly - 4, 'W'); L.px(lx + 5, ly - 3, 'w');
  // little eyelid shutter, cocked like a raised brow
  L.line(lx - 8, ly + 9, lx + 5, ly + 11, 'n', 2);
  L.px(lx - 8, ly + 9, 'N'); L.px(lx + 5, ly + 12, 'm');
  // outline everything drawn
  L.buf.outline(L.c('o'));
}

// ---------------------------------------------------------------------------

export default {
  id: 'rivet',
  name: 'Rivet',
  title: 'The Patchwork Mechanic',
  blurb: 'A fussy little repair robot that builds drones, turrets and mines out of scrap. Keep it busy up close, or it will tinker the whole stage into a trap.',
  difficulty: 3,
  palette,
  alts: [
    // rust bucket
    { t: '#c0623a', T: '#80391f', u: '#eda27a', n: '#3aa69b', N: '#237068', m: '#86dcc6', e: '#b6ff5e', E: '#4f9a1f' },
    // midnight shift
    { t: '#4d5a8c', T: '#2f365c', u: '#8f9ccd', c: '#d9d4e8', C: '#9d97b8', n: '#e8c33a', N: '#a3801a', m: '#fff07a', e: '#ff7ad9', E: '#a12d86' },
    // factory fresh
    { t: '#e9e6dc', T: '#a9a495', u: '#ffffff', c: '#3a3f4a', C: '#24272e', n: '#e2373f', N: '#94202a', m: '#ff7f76', e: '#ffd23e', E: '#b7861a' },
    // moss garden
    { t: '#6c8f3c', T: '#43602a', u: '#a9c977', n: '#d9a441', N: '#94661e', m: '#ffd77e', e: '#ffffff', E: '#7dbbd6' },
  ],
  stats: {
    weight: 104, walkSpeed: 1.05, runSpeed: 2.5, airSpeed: 1.9, airAccel: 0.15, gravity: 0.3, fallSpeed: 4.1,
    fastFallSpeed: 6.4, jumpSpeed: 7.1, hopSpeed: 4.7, djumpSpeed: 6.8, jumps: 2, w: 8, h: 30, bodyR: 7, shieldR: 19,
    grabRange: 14,
  },
  rig,
  anims,
  moves,
  projectiles,
  fx,
  portrait,
  portraitBg: ['#2c5a6a', '#122631'],

  onSpawn(f) {
    f.data.scrap = 60;
    f.data.gainT = 0; f.data.spentT = 0;
  },
  onUpdate(f) {
    if (typeof f.data.scrap !== 'number') f.data.scrap = 60;
    if (f.data.scrap < SCRAP_MAX) f.data.scrap = Math.min(SCRAP_MAX, f.data.scrap + 0.06);
    if (f.data.gainT > 0) f.data.gainT--;
    if (f.data.spentT > 0) f.data.spentT--;
  },
  meter(f) {
    const s = scrapOf(f);
    const blink = f.data && f.data.gainT > 0 && f.data.gainT % 4 < 2;
    return { value: s / SCRAP_MAX, color: blink ? '#fff3c4' : s < COST.rivet ? '#d84a3a' : s < COST.sentry ? '#e0a03a' : '#f7d35a' };
  },
};
