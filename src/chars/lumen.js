// LUMEN — the Lamplighter. Orbital mage / setup character.
//
// A slender figure in a midnight-blue lamplighter's coat whose head is an old
// brass street-lantern; the living flame inside is his face. He carries a long
// lamplighter's pole with a hooked, glowing wick-tip.
//
// Unique mechanic — WISPS: KINDLE (nspecial) lights a wisp from his own flame.
// Up to three wisps orbit him (long-lived projectiles pinned to an orbit, each
// on its own phase) and sting anyone who touches them. FLARE (sspecial) fires
// them as gently homing bolts, DAZZLE (dspecial) spends them all on a blinding
// flash. Being KO'd snuffs them out. HUD meter = wisps / 3.

const D2R = Math.PI / 180;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sgn = (v) => (v > 0 ? 1 : v < 0 ? -1 : 0);

const palette = {
  o: '#170f2a', // outline: deep indigo
  u: '#ffe7a3', y: '#d9a145', Y: '#8a5527', // brass: highlight / base / shade
  q: '#3d2236', // lantern glass (dark, warm-tinted)
  g: '#cfe6ff', // glass glint
  r: '#d4421c', f: '#ff9b2f', F: '#ffd862', W: '#fffbe2', // flame: edge / body / bright / white-hot
  v: '#6c84cf', c: '#3a4a92', C: '#232b62', // midnight coat: highlight / base / shade
  k: '#5e4363', K: '#352540', // gloves & boots
  i: '#7b5a4c', I: '#462f2e', // pole wood
  t: '#2d2a47', T: '#1b1830', // trousers
};

// ---------------------------------------------------------------------------
// Head: the lantern. The flame inside is the face. Columns: 2 = left mullion,
// 3-4 = side pane, 5 = mullion, 6-10 = front pane, 11 = right mullion.
const LANTERN_TOP = [
  '......uY.....',
  '.....u..Y....',
  '......yY.....',
  '.....uyyY....',
  '....uyyyyY...',
  '...uyyyyyyY..',
  '..uyyyyyyyyY.',
  '.YYYYYYYYYYYY',
];
const LANTERN_BASE = [
  '.uyyyyyyyyyyY',
  '...YyyyyyyY..',
  '.....yyY.....',
];
const lantern = (glass) => [...LANTERN_TOP, ...glass, ...LANTERN_BASE];

const head = {
  at: [6, 16],
  frames: {
    idle: lantern([
      '..yqqyqqFqgY.',
      '..yqryqfFfqY.',
      '..yqryfWrWfY.',
      '..yqryrWrWrY.',
      '..yqqyrfFfrY.',
      '..yqqyqrfrqY.',
    ]),
    atk: lantern([
      '..yrryqFWFgY.',
      '..yrfyfFFFfY.',
      '..yrfyWrFrWY.',
      '..yrfyrWrWrY.',
      '..yrryfFWFfY.',
      '..yqryrfFfrY.',
    ]),
    hurt: lantern([
      '..yqqyqqqqgY.',
      '..yqqyqqqqqY.',
      '..yqqyqrqqqY.',
      '..yqqyqfrqqY.',
      '..yqqyrWfWrY.',
      '..yqqyqrfrqY.',
    ]),
    calm: lantern([
      '..yqqyqqFqgY.',
      '..yqryqfFfqY.',
      '..yqryfWfWfY.',
      '..yqryWrFrWY.',
      '..yqqyrfFfrY.',
      '..yqqyqrfrqY.',
    ]),
    dim: lantern([
      '..yqqyqqqqgY.',
      '..yqqyqqqqqY.',
      '..yqqyqqrqqY.',
      '..yqqyqrfrqY.',
      '..yqqyrWrWrY.',
      '..yqqyqrrrqY.',
    ]),
  },
};

const torso = {
  hip: [4, 8], neck: [4, 1], shF: [6, 3], shB: [2, 3], lgF: [5, 8], lgB: [3, 8],
  grid: [
    '.Cv......',
    '.Ccv..vc.',
    '.Ccvccvcv',
    'CcccvyvcC',
    'Ccccccvc.',
    '.CcccyvC.',
    '.CccccvC.',
    '.KKKKyKK.',
    '.CcccvccC',
    'CcccCcvcc',
    'CcccCCcvc',
    'Cccc.Ccvc',
    'CCcc.Ccvc',
    'CCc..CCvc',
    'CC....Cc.',
  ],
};

// ---------------------------------------------------------------------------
// The lamplighter's pole: wooden shaft, brass ferrule, a hook and a wick flame
// at the tip. pose.extra.lamp > 0.5 hangs a little lantern from the hook.
const weapon = {
  hand: 'F', len: 26, rest: 70,
  draw(L, hx, hy, ang, p) {
    const r = ang * D2R;
    const dx = Math.sin(r), dy = -Math.cos(r);
    const nx = dy, ny = -dx; // "forward" side normal (forward when the pole is upright)
    const P = (t, s = 0) => [hx + dx * t + nx * s, hy + dy * t + ny * s];
    const ln = (a, b, k, d = 1) => L.line(a[0], a[1], b[0], b[1], k, d);
    ln(P(-13), P(22), 'i', 2);
    L.shade('i', 'I');
    ln(P(-14), P(-12), 'Y', 2);
    ln(P(21), P(24), 'y', 1);
    // the hook curls forward and back down
    ln(P(22, 0), P(23, 2), 'y');
    ln(P(23, 2), P(25, 3), 'y');
    ln(P(25, 3), P(26.5, 2), 'Y');
    // wick flame
    const fl = (p.extra && p.extra.wick) || 0;
    L.px(...P(25), 'f');
    L.px(...P(26), 'F');
    L.px(...P(27), 'W');
    L.px(...P(28), 'F');
    L.px(...P(26, -1), 'f');
    if (fl > 0.5) { L.px(...P(29), 'f'); L.px(...P(27, -1), 'F'); L.px(...P(27, 1), 'f'); }
    if (p.extra && p.extra.lamp > 0.5) {
      const h = P(25, 3);
      const cx = Math.round(h[0]), top = Math.round(h[1]) - 2;
      L.px(cx, top + 1, 'Y');
      L.rect(cx - 2, top, cx + 2, top, 'y');
      L.rect(cx - 2, top - 1, cx + 2, top - 4, 'q');
      L.px(cx - 2, top - 1, 'y'); L.px(cx - 2, top - 2, 'y'); L.px(cx - 2, top - 3, 'y'); L.px(cx - 2, top - 4, 'y');
      L.px(cx + 2, top - 1, 'Y'); L.px(cx + 2, top - 2, 'Y'); L.px(cx + 2, top - 3, 'Y'); L.px(cx + 2, top - 4, 'Y');
      L.px(cx, top - 1, 'F'); L.px(cx, top - 2, 'W'); L.px(cx, top - 3, 'f'); L.px(cx - 1, top - 3, 'f'); L.px(cx + 1, top - 3, 'f');
      L.rect(cx - 2, top - 5, cx + 2, top - 5, 'Y');
    }
  },
};

const ex = (p, k, d) => (p.extra && p.extra[k] !== undefined ? p.extra[k] : d);

const extras = [
  // long coat tails behind the legs
  {
    name: 'tail', z: 'back',
    draw(L, j, p) {
      const a = ex(p, 'tail', -6) * D2R;
      const d = [Math.sin(a), -Math.cos(a)];
      const h = j.hip;
      const t0 = [h[0] - 4, h[1] + 1], t1 = [h[0] + 1, h[1] + 1];
      const b0 = [t0[0] + d[0] * 14, t0[1] + d[1] * 14];
      const b1 = [t1[0] + d[0] * 11, t1[1] + d[1] * 11];
      const m = [(b0[0] + b1[0]) / 2 + d[0], (b0[1] + b1[1]) / 2 + d[1] - 1];
      L.poly([t0, t1, b1, m, b0], 'c');
      L.shade('c', 'C');
    },
  },
  // short shoulder cape
  {
    name: 'cape', z: 'mid',
    draw(L, j, p) {
      const a = ex(p, 'cape', -15) * D2R;
      const d = [Math.sin(a), -Math.cos(a)];
      const n = j.neck;
      const tf = [n[0] + 3, n[1] - 1], tb = [n[0] - 3, n[1]];
      const hb = [tb[0] + d[0] * 9 - 1, tb[1] + d[1] * 9];
      const hf = [tf[0] + d[0] * 6, tf[1] + d[1] * 6];
      const hm = [(hb[0] + hf[0]) / 2 + d[0] * 2, (hb[1] + hf[1]) / 2 + d[1] * 2];
      L.poly([tf, [n[0], n[1] + 1], tb, hb, hm, hf], 'c');
      L.shade('c', 'C', 'v');
      L.px(tf[0], tf[1], 'y');
    },
  },
  // ustrong: a jet of flame from the lantern roof
  {
    name: 'jet', z: 'face', outline: 'r',
    draw(L, j, p) {
      const k = ex(p, 'jet', 0);
      if (k < 0.05) return;
      const bx = j.headAt[0] + 0.5, by = j.headAt[1] + 13;
      const len = 5 + k * 34;
      const wob = Math.round(ex(p, 'flick', 0));
      L.taper(bx, by, bx + wob, by + len, 'f', 6, 1);
      L.taper(bx, by, bx - wob, by + len * 0.8, 'F', 4, 1);
      L.taper(bx, by + 1, bx, by + len * 0.5, 'W', 2, 1);
      L.px(bx - 3, by + len * 0.35, 'f'); L.px(bx + 3, by + len * 0.55, 'f');
    },
  },
  // nair: halo of lantern light
  {
    name: 'halo', z: 'front', outline: false,
    draw(L, j, p) {
      const k = ex(p, 'halo', 0);
      if (k < 0.05) return;
      const c = j.chest, R = Math.round(4 + k * 11);
      L.ring(c[0], c[1], R + 1, 'r');
      L.ring(c[0], c[1], R, 'F');
      L.ring(c[0], c[1], R - 1, 'f');
      const s = ex(p, 'spin', 0) * D2R;
      for (let i = 0; i < 4; i++) {
        const a = s + i * Math.PI / 2;
        L.px(c[0] + Math.cos(a) * R, c[1] + Math.sin(a) * R, 'W');
        L.px(c[0] + Math.cos(a) * (R + 2), c[1] + Math.sin(a) * (R + 2), 'F');
      }
    },
  },
  // beamstep: Lumen reduced to a mote of light
  {
    name: 'orb', z: 'front', outline: 'r',
    draw(L, j, p) {
      if (ex(p, 'orb', 0) < 0.5) return;
      L.disc(0, 20, 5, 'f');
      L.disc(0, 20, 3, 'F');
      L.disc(0, 20, 1, 'W');
      L.px(-7, 21, 'F'); L.px(6, 26, 'f'); L.px(-3, 13, 'f');
    },
  },
];

const rig = {
  hipH: 19,
  frame: { w: 120, h: 128, ox: 60, oy: 96 },
  torso,
  head,
  armF: { len: [7, 6], w: [3, 3], col: ['c', 'c'], sh: ['C', 'C'], hi: ['v', null], hand: { d: 3, col: 'k', sh: 'K' } },
  legF: { len: [9, 8], w: [3, 3], col: ['t', 't'], sh: ['T', 'T'], foot: { len: 4, d: 3, col: 'k', sh: 'K' } },
  weapon,
  extras,
  draw: {
    // Stamp the lantern grid, then let the flame tip flicker with extra.flick.
    head(L, j, p, R, g) {
      const flip = !!p.headFlip, ax = R.head.at[0], ay = R.head.at[1];
      L.stamp(g, j.headAt[0], j.headAt[1], { ax, ay, flip });
      const fl = Math.round(ex(p, 'flick', 0));
      if (!fl || g === R.head.frames.hurt || g === R.head.frames.dim) return;
      const X = (gx) => j.headAt[0] + (flip ? -(gx - ax) : gx - ax), Y = (gy) => j.headAt[1] - (gy - ay);
      L.px(X(8), Y(8), 'q');
      L.px(X(8 + fl), Y(8), 'f');
    },
  },
  stand: {
    hip: [0, -1], lean: 3,
    armF: [30, 80], armB: [-12, 25],
    legF: { to: [3, 0] }, legB: { to: [-3, 0] },
    weapon: 70,
    extra: { cape: -15, tail: -6, flick: 0, jet: 0, halo: 0, orb: 0, lamp: 0, wick: 0 },
  },
};

// ---------------------------------------------------------------------------
// Animations

const X0 = { cape: -15, tail: -6, flick: 0, jet: 0, halo: 0, orb: 0, lamp: 0, wick: 0, spin: 0 };
const STAND = {
  hip: [0, -1], lean: 3, head: [0, 0], headFrame: 'idle', headFlip: false, rot: 0, hide: [],
  armF: [30, 80], armB: [-12, 25], legF: { to: [3, 0] }, legB: { to: [-3, 0] },
  weapon: 70, extra: X0,
};
const AIR = {
  hip: [0, 1], lean: 2, head: [0, 0], headFrame: 'idle', headFlip: false, rot: 0, hide: [],
  armF: [50, 70], armB: [-55, 35], legF: [22, -38], legB: [-14, -28],
  weapon: 40, extra: { ...X0, cape: -40, tail: -30 },
};
// Arm + absolute pole angle → pose fields.
const pole = (a, b, abs) => ({ armF: [a, b], weapon: abs - a - b });

const anims = {
  // --- base overrides
  idle: {
    loop: true, dur: 72, step: 6, keys: [
      { t: 0, ...STAND },
      { t: 18, ease: 'io', extra: { ...X0, flick: 1, cape: -18 } },
      { t: 36, ease: 'io', hip: [0, -2], armF: [32, 82], armB: [-10, 28], extra: { ...X0, flick: 0, cape: -12, tail: -4 } },
      { t: 54, ease: 'io', extra: { ...X0, flick: -1, cape: -16 } },
      { t: 72, ease: 'io', ...STAND },
    ],
  },
  walk: {
    loop: true, dur: 44, step: 4, keys: [
      { t: 0, ...STAND, lean: 5, legF: { to: [5, 0] }, legB: { to: [-5, 0] }, armB: [25, 25], hip: [0, -2], ...pole(20, 85, 172), extra: { ...X0, cape: -26, tail: -14 } },
      { t: 11, legF: { to: [0, 0] }, legB: { to: [0, 3] }, armB: [5, 25], hip: [0, -1], ...pole(26, 82, 176), extra: { ...X0, cape: -22, tail: -10, flick: 1 } },
      { t: 22, legF: { to: [-5, 0] }, legB: { to: [5, 0] }, armB: [-25, 25], hip: [0, -2], ...pole(32, 80, 180), extra: { ...X0, cape: -26, tail: -14 } },
      { t: 33, legF: { to: [0, 3] }, legB: { to: [0, 0] }, armB: [-5, 25], hip: [0, -1], ...pole(26, 82, 176), extra: { ...X0, cape: -22, tail: -10, flick: -1 } },
      { t: 44, legF: { to: [5, 0] }, legB: { to: [-5, 0] }, armB: [25, 25], hip: [0, -2], ...pole(20, 85, 172), extra: { ...X0, cape: -26, tail: -14 } },
    ],
  },
  run: {
    loop: true, dur: 26, step: 2, keys: [
      { t: 0, ...STAND, lean: 14, legF: { to: [9, 1] }, legB: { to: [-9, 4] }, armB: [50, 70], hip: [1, -2], ...pole(25, 30, -112), extra: { ...X0, cape: -75, tail: -55, flick: -1 } },
      { t: 6, legF: { to: [0, 0] }, legB: { to: [-2, 7] }, armB: [10, 70], hip: [1, 0], ...pole(22, 32, -118), extra: { ...X0, cape: -68, tail: -45, flick: -1 } },
      { t: 13, legF: { to: [-9, 4] }, legB: { to: [9, 1] }, armB: [-45, 60], hip: [1, -2], ...pole(25, 30, -112), extra: { ...X0, cape: -78, tail: -58, flick: -1 } },
      { t: 19, legF: { to: [-2, 7] }, legB: { to: [0, 0] }, armB: [-10, 60], hip: [1, 0], ...pole(22, 32, -118), extra: { ...X0, cape: -68, tail: -45, flick: -1 } },
      { t: 26, legF: { to: [9, 1] }, legB: { to: [-9, 4] }, armB: [50, 70], hip: [1, -2], ...pole(25, 30, -112), extra: { ...X0, cape: -75, tail: -55, flick: -1 } },
    ],
  },
  crouch: {
    dur: 6, keys: [
      { t: 0, ...STAND },
      { t: 6, ease: 'out', hip: [0, -7], lean: 16, legF: { to: [5, 0] }, legB: { to: [-5, 0] }, head: [1, -1], ...pole(40, 60, 150), armB: [20, 60], extra: { ...X0, cape: -30, tail: -40 } },
    ],
  },
  jumpsquat: {
    dur: 4, keys: [
      { t: 0, ...STAND },
      { t: 4, ease: 'out', hip: [0, -5], lean: 12, legF: { to: [4, 0] }, legB: { to: [-4, 0] }, ...pole(20, 70, 160), armB: [-40, 40], extra: { ...X0, cape: 0, tail: 5 } },
    ],
  },
  skid: {
    dur: 10, keys: [
      { t: 0, ...STAND, lean: -14, hip: [-2, -3], legF: { to: [8, 0] }, legB: { to: [-2, 0] }, ...pole(70, 30, 140), armB: [40, 40], extra: { ...X0, cape: 10, tail: 15 } },
      { t: 10, ease: 'out', lean: -6, hip: [-1, -1], extra: { ...X0, cape: -5, tail: 0 } },
    ],
  },
  // Roll: tucks the pole in and tumbles.
  roll: {
    dur: 24, keys: [
      { t: 0, ...STAND, hip: [0, -8], lean: 20, legF: [85, -125], legB: [70, -120], ...pole(60, 100, 160), armB: [50, 100], rot: 0, pivot: [0, 14], extra: { ...X0, cape: -40, tail: -30 } },
      { t: 18, rot: 360 },
      { t: 24, rot: 360, hip: [0, -4], legF: { to: [3, 0] }, legB: { to: [-3, 0] }, lean: 10 },
    ],
  },
  // Spotdodge: the flame gutters as he sways back out of reach.
  spotdodge: {
    dur: 22, keys: [
      { t: 0, ...STAND },
      { t: 4, ease: 'out', headFrame: 'dim', lean: -24, hip: [-3, -2], head: [-2, 0], ...pole(10, 60, 150), armB: [-60, 20], extra: { ...X0, cape: 20, tail: 10 } },
      { t: 16, lean: -22 },
      { t: 22, ease: 'io', ...STAND },
    ],
  },
  airdodge: {
    dur: 26, keys: [
      { t: 0, ...AIR, headFrame: 'dim', lean: 16, legF: [70, -110], legB: [50, -100], ...pole(60, 100, 170), armB: [50, 100], extra: { ...X0, cape: -20, tail: -20 } },
      { t: 20, lean: 20 },
      { t: 26, ease: 'out', ...AIR },
    ],
  },
  jump: {
    loop: true, dur: 16, step: 8, keys: [
      { t: 0, ...AIR, legF: [45, -80], legB: [-5, -50], extra: { ...X0, cape: 20, tail: 10 } },
      { t: 8, legF: [42, -76], legB: [-8, -46], extra: { ...X0, cape: 14, tail: 6, flick: 1 } },
      { t: 16, legF: [45, -80], legB: [-5, -50], extra: { ...X0, cape: 20, tail: 10 } },
    ],
  },
  fall: {
    loop: true, dur: 20, step: 5, keys: [
      { t: 0, ...AIR, armB: [-100, 30], ...pole(70, 50, 150), extra: { ...X0, cape: -115, tail: -110, flick: 1 } },
      { t: 10, armB: [-108, 26], ...pole(74, 50, 152), extra: { ...X0, cape: -122, tail: -116, flick: -1 } },
      { t: 20, armB: [-100, 30], ...pole(70, 50, 150), extra: { ...X0, cape: -115, tail: -110, flick: 1 } },
    ],
  },
  // Double jump: a lazy, floaty somersault with the pole held out.
  djump: {
    dur: 22, keys: [
      { t: 0, ...AIR, headFrame: 'atk', legF: [70, -110], legB: [50, -100], ...pole(80, 20, 100), rot: 0, extra: { ...X0, cape: 30, tail: 20, wick: 1 } },
      { t: 18, rot: -360 },
      { t: 22, rot: -360, headFrame: 'idle', legF: [45, -80], legB: [-5, -50], ...pole(50, 70, 140), extra: { ...X0, cape: 20, tail: 10 } },
    ],
  },
  land: {
    dur: 8, keys: [
      { t: 0, ...STAND, hip: [0, -6], lean: 14, sx: 1.06, sy: 0.93, ...pole(40, 60, 150), extra: { ...X0, cape: 10, tail: 10 } },
      { t: 8, ease: 'out', ...STAND, sx: 1, sy: 1 },
    ],
  },
  hurt: {
    dur: 14, keys: [
      { t: 0, ...STAND, headFrame: 'hurt', lean: -20, hip: [-2, -1], head: [-2, 0], armB: [-80, -30], ...pole(80, 30, 140), legF: { to: [5, 0] }, legB: { to: [-5, 0] }, extra: { ...X0, cape: 20, tail: 25 } },
      { t: 14, ease: 'out', lean: -10, hip: [-1, -1], head: [-1, 0] },
    ],
  },
  hurt2: {
    dur: 14, keys: [
      { t: 0, ...STAND, headFrame: 'hurt', lean: 22, hip: [1, -3], head: [2, -1], armB: [-30, 20], ...pole(10, 30, 100), extra: { ...X0, cape: -60, tail: -40 } },
      { t: 14, ease: 'out', lean: 12, hip: [0, -2] },
    ],
  },
  tumble: {
    loop: true, dur: 36, step: 3, keys: [
      { t: 0, ...AIR, headFrame: 'hurt', lean: -10, legF: [50, -60], legB: [-30, -40], armB: [-130, -20], ...pole(140, 20, 200), rot: 0, extra: { ...X0, cape: 60, tail: 40 } },
      { t: 36, rot: -360 },
    ],
  },
  shield: {
    dur: 5, keys: [
      { t: 0, ...STAND },
      { t: 5, ease: 'out', hip: [0, -4], lean: 8, head: [0, -1], ...pole(70, 60, 165), armB: [40, 80], legF: { to: [5, 0] }, legB: { to: [-5, 0] }, extra: { ...X0, cape: -25, tail: -20 } },
    ],
  },
  helpless: {
    loop: true, dur: 16, step: 8, keys: [
      { t: 0, ...AIR, headFrame: 'hurt', armB: [-150, 20], ...pole(150, -20, 160), legF: [15, -20], legB: [-15, -20], extra: { ...X0, cape: -170, tail: -165 } },
      { t: 8, armB: [-158, 24], ...pole(158, -24, 164), extra: { ...X0, cape: -175, tail: -170 } },
      { t: 16, armB: [-150, 20], ...pole(150, -20, 160), extra: { ...X0, cape: -170, tail: -165 } },
    ],
  },
  // Hanging from a ledge one-handed; the pole dangles from the other hand.
  ledge: {
    loop: true, dur: 48, step: 12, keys: [
      { t: 0, ...STAND, lean: 4, hip: [0, 0], armF: [172, 6], armB: [-20, 30], weapon: 176, legF: [14, -22], legB: [-6, -14], head: [0, -1], extra: { ...X0, cape: 5, tail: 5 } },
      { t: 24, ease: 'io', legF: [8, -16], legB: [-12, -10], extra: { ...X0, cape: 0, tail: 0, flick: 1 } },
      { t: 48, ease: 'io', legF: [14, -22], legB: [-6, -14], extra: { ...X0, cape: 5, tail: 5 } },
    ],
  },
  ledgeup: {
    dur: 24, keys: [
      { t: 0, ...STAND, lean: 4, hip: [0, 0], armF: [172, 6], armB: [-20, 30], weapon: 176, legF: [14, -22], legB: [-6, -14], extra: { ...X0, cape: 5, tail: 5 } },
      { t: 11, ease: 'in', lean: 20, armF: [120, 60], armB: [110, 60], legF: [70, -100], legB: [30, -60] },
      { t: 12, ease: 'step', hip: [0, -7], lean: 22, legF: { to: [4, 0] }, legB: { to: [-4, 0] }, ...pole(40, 60, 150), armB: [0, 40] },
      { t: 24, ease: 'out', ...STAND },
    ],
  },
  grab: {
    dur: 30, keys: [
      { t: 0, ...STAND },
      { t: 6, ease: 'in', lean: 18, hip: [2, -2], ...pole(95, 0, 160), armB: [85, 10], legF: { to: [7, 0] }, extra: { ...X0, cape: -50 } },
      { t: 10, lean: 20 },
      { t: 30, ease: 'io', ...STAND },
    ],
  },
  grabhold: {
    loop: true, dur: 24, step: 12, keys: [
      { t: 0, ...STAND, lean: 8, hip: [1, -1], ...pole(88, 8, 165), armB: [76, 14], extra: { ...X0, cape: -25 } },
      { t: 12, ...pole(86, 10, 166), armB: [74, 16], extra: { ...X0, cape: -22, flick: 1 } },
      { t: 24, ...pole(88, 8, 165), armB: [76, 14], extra: { ...X0, cape: -25 } },
    ],
  },
  // fthrow: hooks the foe with the pole and slings them away.
  throwf: {
    dur: 30, keys: [
      { t: 0, ...STAND, lean: -8, hip: [-2, -1], ...pole(60, 40, 120), armB: [60, 60] },
      { t: 6, ease: 'out', lean: -14, ...pole(150, 20, 200), headFrame: 'atk', extra: { ...X0, cape: -10 } },
      { t: 10, ease: 'in', lean: 22, hip: [3, -2], ...pole(85, 5, 95), legF: { to: [7, 0] }, extra: { ...X0, cape: -90, wick: 1 } },
      { t: 18, lean: 20 },
      { t: 30, ease: 'io', ...STAND },
    ],
  },
  // uthrow: toss the foe up into a puff of lantern flame.
  throwu: {
    dur: 34, keys: [
      { t: 0, ...STAND, lean: 8, hip: [0, -4], ...pole(70, 40, 160), armB: [60, 40] },
      { t: 8, ease: 'in', lean: -4, hip: [0, 1], armB: [170, 6], headFrame: 'atk', extra: { ...X0, jet: 0.4 } },
      { t: 12, extra: { ...X0, jet: 1 } },
      { t: 22, extra: { ...X0, jet: 0.3 } },
      { t: 34, ease: 'io', ...STAND },
    ],
  },
  // dthrow: plants the foe and bonks them with the lantern.
  throwd: {
    dur: 32, keys: [
      { t: 0, ...STAND, lean: -12, hip: [-1, 0], head: [-2, 1], headFrame: 'atk', armB: [150, 20] },
      { t: 10, ease: 'in', lean: 36, hip: [3, -7], head: [3, -2], armB: [40, 10], ...pole(40, 60, 140) },
      { t: 18, lean: 32 },
      { t: 32, ease: 'io', ...STAND },
    ],
  },
  dizzy: {
    loop: true, dur: 48, step: 6, keys: [
      { t: 0, ...STAND, headFrame: 'hurt', lean: -12, hip: [-1, -3], head: [-1, -1], ...pole(20, 40, 130) },
      { t: 24, ease: 'io', lean: 14, hip: [1, -3], head: [1, -1], extra: { ...X0, cape: -40 } },
      { t: 48, ease: 'io', lean: -12, hip: [-1, -3], head: [-1, -1], extra: X0 },
    ],
  },
  // Victory: raises the pole and lights the sky.
  win: {
    loop: true, dur: 48, step: 6, keys: [
      { t: 0, ...STAND, headFrame: 'calm', lean: -3, ...pole(150, 15, 178), armB: [-25, 30], extra: { ...X0, wick: 1, cape: -25 } },
      { t: 24, ease: 'io', hip: [0, 0], ...pole(158, 10, 180), extra: { ...X0, wick: 1, cape: -35, flick: 1 } },
      { t: 48, ease: 'io', hip: [0, -1], ...pole(150, 15, 178), extra: { ...X0, wick: 1, cape: -25 } },
    ],
  },
  lose: {
    loop: true, dur: 40, step: 8, keys: [
      { t: 0, ...STAND, headFrame: 'dim', lean: 12, head: [1, -2], hip: [0, -2], ...pole(10, 40, 140), armB: [20, 40], extra: { ...X0, cape: 0, tail: 0 } },
      { t: 20, ease: 'io', head: [1, -3], hip: [0, -3] },
      { t: 40, ease: 'io', head: [1, -2], hip: [0, -2] },
    ],
  },
  // Taunt: a polite bow, tipping the lantern like a hat.
  taunt: {
    dur: 70, keys: [
      { t: 0, ...STAND },
      { t: 12, ease: 'io', headFrame: 'calm', lean: 30, hip: [-1, -3], head: [3, -3], armB: [60, 90], ...pole(-20, 40, 140), extra: { ...X0, cape: -60, tail: -30 } },
      { t: 44, lean: 32, extra: { ...X0, cape: -64, tail: -32, flick: 1 } },
      { t: 58, ease: 'io', ...STAND, headFrame: 'calm' },
      { t: 70, headFrame: 'idle' },
    ],
  },
  // Entrance: the lantern kindles itself.
  entrance: {
    dur: 44, keys: [
      { t: 0, ...STAND, headFrame: 'dim', lean: 14, hip: [0, -4], head: [1, -2] },
      { t: 16, headFrame: 'dim' },
      { t: 18, ease: 'step', headFrame: 'atk', lean: -4, hip: [0, 0], head: [0, 1], extra: { ...X0, wick: 1, jet: 0.4 } },
      { t: 28, extra: { ...X0, jet: 0 } },
      { t: 44, ease: 'io', ...STAND },
    ],
  },

  // --- ground normals
  jab: {
    dur: 20, keys: [
      { t: 0, ...STAND },
      { t: 3, ease: 'out', headFrame: 'atk', lean: -10, hip: [-1, -1], head: [-1, 0], extra: { ...X0, cape: -5 } },
      { t: 6, ease: 'in', lean: 26, hip: [3, -3], head: [3, -2], legF: { to: [6, 0] }, extra: { ...X0, cape: -60, tail: -20 } },
      { t: 10, lean: 24 },
      { t: 20, ease: 'io', ...STAND },
    ],
  },
  jab2: {
    dur: 26, keys: [
      { t: 0, ...STAND, headFrame: 'atk', lean: 22, hip: [3, -3], head: [2, -2], legF: { to: [6, 0] } },
      { t: 4, ease: 'out', lean: 0, hip: [0, -2], head: [0, 0], ...pole(-30, 100, 90) },
      { t: 7, ease: 'in', lean: 14, hip: [3, -2], ...pole(85, 5, 90), legF: { to: [8, 0] }, extra: { ...X0, cape: -70, wick: 1 } },
      { t: 13, ...pole(88, 4, 92) },
      { t: 26, ease: 'io', ...STAND },
    ],
  },
  ftilt: {
    dur: 34, keys: [
      { t: 0, ...STAND },
      { t: 6, ease: 'out', headFrame: 'atk', lean: -8, hip: [-2, -1], ...pole(-40, 40, 205), extra: { ...X0, cape: -30 } },
      { t: 8, ease: 'in', lean: 16, hip: [3, -2], ...pole(70, 10, 95), legF: { to: [8, 0] }, extra: { ...X0, cape: -85, tail: -30, wick: 1 } },
      { t: 10, ...pole(95, 5, 74) },
      { t: 18, ...pole(100, 5, 66) },
      { t: 34, ease: 'io', ...STAND },
    ],
  },
  utilt: {
    dur: 32, keys: [
      { t: 0, ...STAND },
      { t: 5, ease: 'out', headFrame: 'atk', lean: 8, ...pole(60, 30, 70) },
      { t: 8, ease: 'in', lean: -4, ...pole(150, 10, 160), extra: { ...X0, cape: -40, wick: 1 } },
      { t: 11, lean: -10, ...pole(200, 10, 232), extra: { ...X0, cape: -10 } },
      { t: 17, ...pole(205, 10, 238) },
      { t: 32, ease: 'io', ...STAND },
    ],
  },
  dtilt: {
    dur: 28, keys: [
      { t: 0, ...STAND, hip: [0, -6], lean: 22, legF: { to: [5, 0] }, legB: { to: [-5, 0] }, ...pole(30, 50, 130) },
      { t: 4, ease: 'out', headFrame: 'atk', ...pole(-30, 70, -95), extra: { ...X0, cape: -40 } },
      { t: 7, ease: 'in', hip: [2, -8], lean: 26, legF: { to: [8, 0] }, ...pole(60, 20, 76), extra: { ...X0, cape: -70, tail: -35, wick: 1 } },
      { t: 10, ...pole(70, 20, 82) },
      { t: 28, ease: 'io', ...STAND },
    ],
  },
  dash: {
    dur: 38, keys: [
      { t: 0, ...STAND, lean: 20, hip: [1, -3], ...pole(-20, 100, 90), legF: { to: [6, 0] }, legB: { to: [-6, 0] }, extra: { ...X0, cape: -70, tail: -40 } },
      { t: 4, ease: 'out', headFrame: 'atk', ...pole(-45, 120, 90) },
      { t: 8, ease: 'in', lean: 26, hip: [4, -3], ...pole(85, 5, 90), legF: { to: [10, 0] }, legB: { to: [-9, 0] }, extra: { ...X0, cape: -90, tail: -60, wick: 1 } },
      { t: 16, lean: 24 },
      { t: 38, ease: 'io', ...STAND },
    ],
  },

  // --- strong attacks
  // Swinging lantern: a little lamp on the hook, whirled overhead and down.
  fstrong: {
    dur: 56, keys: [
      { t: 0, ...STAND, extra: { ...X0, lamp: 1 } },
      { t: 7, ease: 'out', headFrame: 'atk', lean: -14, hip: [-2, 0], ...pole(165, 20, 205), armB: [120, 60], extra: { ...X0, lamp: 1, cape: -15, tail: 5 } },
      { t: 10, lean: -10, ...pole(160, 20, 195) },
      { t: 13, ease: 'in', lean: 24, hip: [4, -4], ...pole(80, 10, 100), armB: [30, 60], legF: { to: [10, 0] }, extra: { ...X0, lamp: 1, cape: -100, tail: -50, wick: 1 } },
      { t: 16, ...pole(60, 10, 75) },
      { t: 30, lean: 22, ...pole(58, 10, 72) },
      { t: 50, ease: 'io', ...STAND, extra: { ...X0, lamp: 1 } },
      { t: 56, extra: X0 },
    ],
  },
  // Flame jet from the lantern roof.
  ustrong: {
    dur: 50, keys: [
      { t: 0, ...STAND },
      { t: 6, ease: 'out', headFrame: 'calm', hip: [0, -7], lean: 14, head: [0, -2], legF: { to: [5, 0] }, legB: { to: [-5, 0] }, ...pole(40, 60, 150), extra: { ...X0, cape: -40 } },
      { t: 11, ease: 'in', headFrame: 'atk', hip: [0, 2], lean: -4, head: [0, 2], legF: { to: [3, 0] }, legB: { to: [-3, 0] }, armB: [-40, 40], extra: { ...X0, jet: 1, cape: 10, tail: 10, flick: 1 } },
      { t: 15, extra: { ...X0, jet: 1, cape: 14, tail: 10, flick: -1 } },
      { t: 19, extra: { ...X0, jet: 0.9, cape: 10, tail: 8, flick: 1 } },
      { t: 26, extra: { ...X0, jet: 0.2 } },
      { t: 30, extra: X0, headFrame: 'idle' },
      { t: 50, ease: 'io', ...STAND },
    ],
  },
  // Low sweep in front, then behind.
  dstrong: {
    dur: 50, keys: [
      { t: 0, ...STAND },
      { t: 6, ease: 'out', headFrame: 'atk', hip: [0, -4], lean: 6, ...pole(150, 20, 180) },
      { t: 10, ease: 'in', hip: [1, -7], lean: 20, ...pole(60, 20, 75), legF: { to: [8, 0] }, extra: { ...X0, cape: -80, wick: 1 } },
      { t: 13, ...pole(66, 20, 80) },
      { t: 15, ease: 'out', ...pole(170, 10, 190), lean: 4, hip: [0, -5] },
      { t: 18, ease: 'in', headFlip: true, lean: -8, hip: [-1, -6], ...pole(-70, -10, -100), extra: { ...X0, cape: 30, tail: 20, wick: 1 } },
      { t: 24, ...pole(-76, -10, -104) },
      { t: 36, headFlip: false },
      { t: 42, ease: 'io', ...pole(-10, 60, 210), lean: 0, hip: [0, -2] },
      { t: 50, ease: 'io', ...STAND },
    ],
  },

  // --- aerials
  nair: {
    dur: 36, keys: [
      { t: 0, ...AIR, headFrame: 'atk', legF: [50, -90], legB: [20, -70], ...pole(60, 40, 160) },
      { t: 4, ease: 'out', extra: { ...AIR.extra, halo: 0.5, spin: 0 } },
      { t: 6, extra: { ...AIR.extra, halo: 1, spin: 30 } },
      { t: 20, extra: { ...AIR.extra, halo: 1, spin: 200 } },
      { t: 26, ease: 'in', extra: { ...AIR.extra, halo: 0, spin: 260 } },
      { t: 36, ease: 'io', ...AIR },
    ],
  },
  fair: {
    dur: 36, keys: [
      { t: 0, ...AIR },
      { t: 4, ease: 'out', headFrame: 'atk', lean: -8, ...pole(170, 15, 205), extra: { ...AIR.extra, cape: -10 } },
      { t: 7, ease: 'in', lean: 16, ...pole(80, 10, 100), extra: { ...AIR.extra, cape: -80, wick: 1 } },
      { t: 10, ...pole(40, 10, 60) },
      { t: 18, ...pole(36, 10, 55) },
      { t: 36, ease: 'io', ...AIR },
    ],
  },
  bair: {
    dur: 32, keys: [
      { t: 0, ...AIR },
      { t: 4, ease: 'out', headFrame: 'atk', headFlip: true, ...pole(70, 40, 100), extra: { ...AIR.extra, cape: -30 } },
      { t: 7, ease: 'in', lean: -12, ...pole(-80, -10, -90), legF: [40, -40], extra: { ...AIR.extra, cape: 30, tail: 20, wick: 1 } },
      { t: 13, ...pole(-92, -10, -100) },
      { t: 22, headFlip: false },
      { t: 32, ease: 'io', ...AIR },
    ],
  },
  uair: {
    dur: 32, keys: [
      { t: 0, ...AIR },
      { t: 3, ease: 'out', ...pole(100, 0, 80) },
      { t: 6, ease: 'in', headFrame: 'atk', lean: -4, ...pole(165, 5, 175), extra: { ...AIR.extra, wick: 1 } },
      { t: 10, ...pole(215, 5, 240) },
      { t: 16, ...pole(220, 5, 246) },
      { t: 32, ease: 'io', ...AIR },
    ],
  },
  dair: {
    dur: 42, keys: [
      { t: 0, ...AIR },
      { t: 7, ease: 'out', headFrame: 'atk', lean: 4, legF: [60, -90], legB: [40, -80], ...pole(165, 15, 180), extra: { ...AIR.extra, cape: 10 } },
      { t: 12, ease: 'in', lean: 10, hip: [0, 2], ...pole(8, -4, 0), legF: [30, -40], legB: [-10, -30], extra: { ...AIR.extra, cape: 40, tail: 30, wick: 1 } },
      { t: 24, ...pole(6, -4, -2) },
      { t: 42, ease: 'io', ...AIR },
    ],
  },

  // --- specials
  // Kindle: touches the hook to his own flame, then flicks a wisp free.
  kindle: {
    dur: 26, keys: [
      { t: 0, ...STAND },
      { t: 5, ease: 'io', headFrame: 'calm', lean: -4, head: [-1, 0], ...pole(150, 40, 250), armB: [-20, 40], extra: { ...X0, cape: -20 } },
      { t: 8, headFrame: 'atk', extra: { ...X0, cape: -20, wick: 1, flick: 1 } },
      { t: 10, ease: 'in', lean: 12, head: [1, 0], ...pole(95, 10, 115), extra: { ...X0, cape: -70, wick: 1 } },
      { t: 14, ...pole(100, 10, 118) },
      { t: 26, ease: 'io', ...STAND },
    ],
  },
  kindleAir: {
    dur: 26, keys: [
      { t: 0, ...AIR },
      { t: 5, ease: 'io', headFrame: 'calm', lean: -4, ...pole(150, 40, 250), extra: { ...AIR.extra, cape: -20 } },
      { t: 8, headFrame: 'atk', extra: { ...AIR.extra, wick: 1, flick: 1 } },
      { t: 10, ease: 'in', lean: 12, ...pole(95, 10, 115), extra: { ...AIR.extra, cape: -70, wick: 1 } },
      { t: 14, ...pole(100, 10, 118) },
      { t: 26, ease: 'io', ...AIR },
    ],
  },
  // Flare: points the pole and sends wisps off one by one.
  flare: {
    dur: 46, keys: [
      { t: 0, ...STAND },
      { t: 6, ease: 'out', headFrame: 'atk', lean: -6, ...pole(120, 40, 175), extra: { ...X0, cape: -25 } },
      { t: 10, ease: 'in', lean: 12, ...pole(90, 0, 92), extra: { ...X0, cape: -70, wick: 1 } },
      { t: 14, ...pole(80, 10, 100) },
      { t: 17, ...pole(92, 0, 90) },
      { t: 21, ...pole(80, 10, 100) },
      { t: 24, ...pole(92, 0, 90) },
      { t: 30, ...pole(85, 5, 96) },
      { t: 46, ease: 'io', ...STAND },
    ],
  },
  spark: {
    dur: 36, keys: [
      { t: 0, ...STAND },
      { t: 7, ease: 'out', headFrame: 'atk', lean: -6, ...pole(-20, 100, 90), extra: { ...X0, cape: -25 } },
      { t: 10, ease: 'in', lean: 14, hip: [2, -2], ...pole(88, 2, 90), legF: { to: [7, 0] }, extra: { ...X0, cape: -75, wick: 1 } },
      { t: 16, ...pole(90, 2, 92) },
      { t: 36, ease: 'io', ...STAND },
    ],
  },
  // Beamstep: gather, become a streak of light, re-form.
  beamstep: {
    dur: 46, keys: [
      { t: 0, ...STAND, headFrame: 'atk', hip: [0, -5], lean: 10, ...pole(60, 60, 160), extra: { ...X0, wick: 1, cape: -30 } },
      { t: 7, hip: [0, -6], lean: 14, sx: 0.85, sy: 1.12, extra: { ...X0, wick: 1, cape: -40, flick: 1 } },
      { t: 8, ease: 'step', sx: 1, sy: 1, hide: ['armF', 'armB', 'legF', 'legB', 'torso', 'head', 'weapon', 'cape', 'tail'], extra: { ...X0, orb: 1 } },
      { t: 24, ease: 'step', hide: [], ...AIR, headFrame: 'atk', sx: 1.1, sy: 0.9, extra: { ...AIR.extra, wick: 1, cape: 40, tail: 30 } },
      { t: 28, sx: 1, sy: 1 },
      { t: 32, headFrame: 'hurt' },
      { t: 46, ease: 'io', ...AIR, headFrame: 'hurt' },
    ],
  },
  // Dazzle: draws the light in, then blazes.
  dazzle: {
    dur: 40, keys: [
      { t: 0, ...STAND },
      { t: 5, ease: 'out', headFrame: 'calm', hip: [0, -4], lean: 14, head: [0, -1], armB: [60, 90], ...pole(40, 80, 150), extra: { ...X0, cape: -10, tail: -5 } },
      { t: 7, ease: 'in', headFrame: 'atk', hip: [0, 0], lean: -6, head: [0, 1], armB: [-120, 20], ...pole(130, 30, 175), extra: { ...X0, cape: 30, tail: 20, wick: 1, jet: 0.35 } },
      { t: 16, extra: { ...X0, cape: 20, tail: 15, wick: 1, jet: 0.15 } },
      { t: 22, extra: X0 },
      { t: 40, ease: 'io', ...STAND },
    ],
  },
};

// ---------------------------------------------------------------------------
// Wisp bookkeeping

const MAX_WISPS = 3;
const BEAM_SPEED = 7.4, BEAM_FRAMES = 16, BEAM_DIST = BEAM_SPEED * BEAM_FRAMES;
const ORBIT_RX = 26, ORBIT_RY = 15, ORBIT_SPEED = 0.055;

function myWisps(f, w) {
  const out = [];
  if (!f || !w || !f.data) return out;
  for (const p of w.projectiles) {
    if (!p.dead && p.name === 'wisp' && p.data.home === f.id && p.data.token === f.data.token) out.push(p);
  }
  return out;
}
function popAt(w, p, owner) {
  w.emit({ type: 'fx', name: 'lumen:pop', x: p.x, y: p.y, dir: 1, owner });
}
function flameHex(f, key = 'F') {
  const pal = (f.char.palettes && (f.char.palettes[f.pal] || f.char.palettes[0])) || palette;
  return pal[key] || palette[key];
}

function kindle(f, w) {
  const ws = myWisps(f, w);
  const tip = f.jointPos('wTip');
  if (ws.length >= MAX_WISPS) {
    // Full: flare the existing wisps into a wide, hungry orbit.
    f.data.flareT = 150;
    for (const p of ws) p.life = Math.min(p.life + 150, p.age + 840);
    f.sfx('buff', 0.7);
    f.fx('lumen:kindle', { x: 0, y: 30 });
    return;
  }
  const used = new Set(ws.map((p) => p.data.slot));
  let slot = 0;
  while (used.has(slot)) slot++;
  w.spawn(f, 'wisp', { x: tip[0], y: tip[1], vx: 0, vy: 0, facing: f.facing, data: { home: f.id, token: f.data.token, slot } });
  f.fx('lumen:kindle', { world: true, x: tip[0], y: tip[1] });
  f.sfx('ping', 0.8);
}

// Fire the front-most wisp as a homing bolt.
function launchWisp(f, w) {
  const ws = myWisps(f, w);
  if (!ws.length) return;
  let best = ws[0];
  for (const p of ws) if ((p.x - f.x) * f.facing > (best.x - f.x) * f.facing) best = p;
  best.data.launched = true;
  best.kill();
  w.spawn(f, 'bolt', { x: best.x, y: best.y, vx: f.facing * 4.6, vy: -0.4, facing: 1 });
  f.sfx('shoot', 0.8);
}

// Pick the 8-way travel direction for Beamstep (world space, y down).
function beamDir(f, w) {
  if (f.cpu > 0) {
    // CPU: aim for the nearest ledge when off-stage, otherwise straight up.
    let below = false;
    for (const p of w.stage.platforms) if (f.x >= p.x - 4 && f.x <= p.x + p.w + 4 && p.y >= f.y - 2) { below = true; break; }
    if (!below && w.stage.ledges && w.stage.ledges.length) {
      let best = null, bd = Infinity;
      for (const l of w.stage.ledges) { const d = Math.abs(l.x - f.x) + Math.abs(l.y - f.y); if (d < bd) { bd = d; best = l; } }
      // Of the eight directions, take the one whose (collision-clipped) end point lands
      // nearest the spot just outside and below the ledge where the hands catch it.
      const tx = best.x + best.side * 6, ty = best.y + 14;
      const hw = f.stats.w, hh = f.stats.h;
      const blocked = (x, y) => {
        for (const p of w.stage.platforms) {
          if (p.type !== 'solid') continue;
          if (x + hw > p.x && x - hw < p.x + p.w && y > p.y + 2 && y - hh < p.y + (p.h || 0)) return true;
        }
        return false;
      };
      let bestD = null, bs = Infinity;
      for (let k = 0; k < 8; k++) {
        const a = k * Math.PI / 4, d = [Math.cos(a), Math.sin(a)];
        if (d[1] > 0.1) continue; // never zip downward off-stage
        let ex = f.x, ey = f.y, sc = Infinity;
        for (let s2 = 4; s2 <= BEAM_DIST; s2 += 4) {
          const nx = f.x + d[0] * s2, ny = f.y + d[1] * s2;
          if (blocked(nx, ny)) break;
          ex = nx; ey = ny;
          sc = Math.min(sc, Math.hypot(ex - tx, ey - ty)); // the ledge snap can catch it en route
        }
        if (sc < bs) { bs = sc; bestD = d; }
      }
      return bestD || [0, -1];
    }
    return [0, -1];
  }
  const d = f.moveData.dir;
  return d || [0, -1];
}

// ---------------------------------------------------------------------------
// Moves

const LIGHT = { element: 'light' };
const TRAIL = (start, end) => ({ tip: 'wTip', base: 'wBase', col: 'F', start, end });

const moves = {
  // Lantern headbutt
  jab: {
    anim: 'jab', total: 20, sfx: { 4: 'swingS' },
    next: { from: 9, move: 'jab2' },
    hitboxes: [
      { start: 5, end: 7, at: 'head', r: 7, dmg: 3, angle: 70, bkb: 1.8, kbg: 0.4 },
      { start: 5, end: 7, at: 'neck', off: [3, 0], r: 5, dmg: 3, angle: 70, bkb: 1.8, kbg: 0.4 },
    ],
  },
  // Pole shove
  jab2: {
    anim: 'jab2', total: 26, sfx: { 6: 'swingM' }, trail: TRAIL(6, 11),
    hitboxes: [
      { start: 7, end: 10, at: 'wTip', r: 6, dmg: 5, angle: 45, bkb: 2.6, kbg: 1.6, ...LIGHT },
      { start: 7, end: 10, at: 'wMid', r: 5, dmg: 4, angle: 45, bkb: 2.6, kbg: 1.5 },
      { start: 7, end: 10, at: 'handF', r: 6, dmg: 3, angle: 45, bkb: 2.6, kbg: 1.3 },
    ],
  },
  ftilt: {
    anim: 'ftilt', total: 34, sfx: { 7: 'swingM' }, trail: TRAIL(7, 13),
    hitboxes: [
      { start: 8, end: 10, at: 'wTip', r: 7, dmg: 10, angle: 38, bkb: 2.8, kbg: 2.5, ...LIGHT },
      { start: 8, end: 10, at: 'wMid', r: 6, dmg: 7, angle: 38, bkb: 2.6, kbg: 2.1 },
      { start: 8, end: 10, at: 'handF', r: 6, dmg: 6, angle: 38, bkb: 2.6, kbg: 1.8 },
    ],
  },
  utilt: {
    anim: 'utilt', total: 32, sfx: { 6: 'swingM' }, trail: TRAIL(6, 13),
    hitboxes: [
      { start: 8, end: 12, at: 'wTip', r: 7, dmg: 9, angle: 88, bkb: 2.9, kbg: 2.2, ...LIGHT },
      { start: 8, end: 12, at: 'wMid', r: 6, dmg: 7, angle: 95, bkb: 2.7, kbg: 2.0 },
      { start: 8, end: 12, at: 'handF', r: 6, dmg: 6, angle: 95, bkb: 2.7, kbg: 1.7 },
    ],
  },
  dtilt: {
    anim: 'dtilt', total: 28, sfx: { 5: 'swingS' }, trail: TRAIL(5, 11),
    hitboxes: [
      { start: 7, end: 10, at: 'wTip', r: 6, dmg: 8, angle: 25, bkb: 2.6, kbg: 1.7, ...LIGHT },
      { start: 7, end: 10, at: 'wMid', r: 6, dmg: 6, angle: 30, bkb: 2.6, kbg: 1.5 },
      { start: 7, end: 10, at: 'handF', r: 6, dmg: 5, angle: 30, bkb: 2.6, kbg: 1.3 },
    ],
  },
  dash: {
    anim: 'dash', total: 38, sfx: { 6: 'swingM' }, friction: 0.5, trail: TRAIL(7, 14),
    vel: [{ f: 1, vx: 3.0 }, { from: 6, to: 13, vx: 2.6 }],
    hitboxes: [
      { start: 8, end: 14, at: 'wTip', r: 7, dmg: 10, angle: 40, bkb: 3.0, kbg: 2.2, ...LIGHT },
      { start: 8, end: 14, at: 'wMid', r: 6, dmg: 8, angle: 45, bkb: 2.9, kbg: 2.0 },
      { start: 8, end: 14, at: 'handF', r: 6, dmg: 7, angle: 45, bkb: 2.9, kbg: 1.7 },
    ],
  },

  fstrong: {
    anim: 'fstrong', total: 54, charge: { frame: 7, max: 60, mult: 0.4 }, sfx: { 11: 'swingL' }, trail: TRAIL(11, 17),
    events: {
      15: (f) => { const t = f.jointPos('wTip'); f.fx('lumen:burst', { world: true, x: t[0], y: t[1] + 4 }); f.sfx('explode', 0.5); },
    },
    hitboxes: [
      { start: 13, end: 16, at: 'wTip', off: [0, -3], r: 9, dmg: 17, angle: 38, bkb: 3.5, kbg: 6.8, element: 'fire' },
      { start: 13, end: 16, at: 'wMid', r: 6, dmg: 12, angle: 40, bkb: 3.2, kbg: 5.0 },
      { start: 13, end: 16, at: 'handF', r: 6, dmg: 11, angle: 40, bkb: 3.2, kbg: 4.2 },
    ],
  },
  ustrong: {
    anim: 'ustrong', total: 50, charge: { frame: 6, max: 60, mult: 0.4 }, sfx: { 10: 'whoosh', 11: 'hitFire' },
    hitboxes: [
      { start: 11, end: 13, at: 'head', r: 9, dmg: 13, angle: 85, bkb: 3.2, kbg: 5.4, element: 'fire' },
      { start: 11, end: 17, at: 'head', off: [0, 16], r: 9, dmg: 15, angle: 88, bkb: 3.5, kbg: 6.2, element: 'fire' },
      { start: 12, end: 18, at: 'head', off: [0, 30], r: 9, dmg: 14, angle: 88, bkb: 3.4, kbg: 6.0, element: 'fire' },
    ],
  },
  dstrong: {
    anim: 'dstrong', total: 50, charge: { frame: 6, max: 60, mult: 0.4 }, sfx: { 9: 'swingM', 17: 'swingL' }, trail: TRAIL(9, 22),
    hitboxes: [
      { start: 10, end: 13, at: 'wTip', r: 7, dmg: 13, angle: 30, bkb: 3.3, kbg: 5.8, ...LIGHT },
      { start: 10, end: 13, at: 'wMid', r: 6, dmg: 11, angle: 30, bkb: 3.1, kbg: 4.4 },
      { start: 10, end: 13, at: 'handF', r: 6, dmg: 10, angle: 30, bkb: 3.1, kbg: 3.7 },
      { start: 18, end: 21, at: 'wTip', r: 7, dmg: 14, angle: 150, bkb: 3.4, kbg: 6.0, group: 1, ...LIGHT },
      { start: 18, end: 21, at: 'wMid', r: 6, dmg: 12, angle: 150, bkb: 3.2, kbg: 4.6, group: 1 },
      { start: 18, end: 21, at: 'handF', r: 6, dmg: 11, angle: 150, bkb: 3.2, kbg: 3.9, group: 1 },
    ],
  },

  nair: {
    anim: 'nair', total: 36, landLag: 7, autocancel: [4, 28], sfx: { 5: 'whoosh', 14: 'swingS' },
    hitboxes: [
      { start: 6, end: 9, at: 'chest', r: 14, dmg: 5, angle: 70, bkb: 2.2, kbg: 1.0, ...LIGHT },
      { start: 14, end: 19, at: 'chest', r: 15, dmg: 7, angle: 48, bkb: 2.9, kbg: 3.2, group: 1, ...LIGHT },
    ],
  },
  fair: {
    anim: 'fair', total: 36, landLag: 8, autocancel: [4, 24], sfx: { 6: 'swingM' }, trail: TRAIL(6, 13),
    hitboxes: [
      { start: 7, end: 10, at: 'wTip', r: 7, dmg: 13, angle: 45, bkb: 2.9, kbg: 3.9, ...LIGHT },
      { start: 7, end: 10, at: 'wMid', r: 6, dmg: 10, angle: 50, bkb: 2.7, kbg: 2.6 },
      { start: 7, end: 10, at: 'handF', r: 6, dmg: 7, angle: 50, bkb: 2.7, kbg: 2.2 },
    ],
  },
  bair: {
    anim: 'bair', total: 32, landLag: 9, autocancel: [3, 22], sfx: { 5: 'swingM' }, trail: TRAIL(5, 12),
    hitboxes: [
      { start: 7, end: 11, at: 'wTip', r: 7, dmg: 12, angle: 145, bkb: 3.0, kbg: 4.3, ...LIGHT },
      { start: 7, end: 11, at: 'wMid', r: 6, dmg: 10, angle: 145, bkb: 2.8, kbg: 3.0 },
      { start: 7, end: 11, at: 'handF', r: 6, dmg: 8, angle: 145, bkb: 2.8, kbg: 2.5 },
    ],
  },
  uair: {
    anim: 'uair', total: 32, landLag: 7, autocancel: [3, 22], sfx: { 5: 'swingM' }, trail: TRAIL(5, 12),
    hitboxes: [
      { start: 6, end: 10, at: 'wTip', r: 7, dmg: 10, angle: 85, bkb: 2.8, kbg: 3.3, ...LIGHT },
      { start: 6, end: 10, at: 'wMid', r: 6, dmg: 7, angle: 90, bkb: 2.6, kbg: 2.6 },
      { start: 6, end: 10, at: 'handF', r: 6, dmg: 6, angle: 90, bkb: 2.6, kbg: 2.2 },
    ],
  },
  dair: {
    anim: 'dair', total: 42, landLag: 16, autocancel: [5, 32], sfx: { 10: 'swingM' }, trail: TRAIL(10, 14),
    // the hook hangs in the air for a beat, then plunges
    vel: [{ from: 1, to: 11, vy: -0.6 }, { f: 12, vy: -2.4 }],
    hitboxes: [
      { start: 12, end: 14, at: 'wTip', r: 6, dmg: 12, angle: 275, bkb: 2.4, kbg: 4.0, ...LIGHT },
      { start: 15, end: 22, at: 'wTip', r: 5, dmg: 7, angle: 60, bkb: 2.4, kbg: 1.8, ...LIGHT },
      { start: 12, end: 22, at: 'wMid', r: 5, dmg: 6, angle: 60, bkb: 2.4, kbg: 1.6 },
    ],
  },

  fthrow: { anim: 'throwf', total: 30, throw: { release: 10, dmg: 8, angle: 38, bkb: 4.2, kbg: 2.6, element: 'light' } },
  uthrow: {
    anim: 'throwu', total: 34, throw: { release: 11, dmg: 8, angle: 88, bkb: 4.4, kbg: 2.8, element: 'fire' },
    sfx: { 9: 'whoosh' },
  },
  dthrow: { anim: 'throwd', total: 32, throw: { release: 11, dmg: 7, angle: 70, bkb: 3.6, kbg: 1.6 } },

  // KINDLE — light a wisp from his own flame (or flare a full set).
  nspecial: {
    anim: 'kindle', total: 26, sfx: { 4: 'charge' }, air: 'nspecialAir',
    events: { 10: (f, w) => kindle(f, w) },
    ai: { type: 'projectile', range: [40, 340] },
  },
  nspecialAir: {
    anim: 'kindleAir', total: 26, special: true, sfx: { 4: 'charge' }, gravity: 0.6, grounded: 'nspecial',
    events: { 10: (f, w) => kindle(f, w) },
  },
  // FLARE — every orbiting wisp leaves, one after another, as a homing bolt.
  sspecial: {
    anim: 'flare', total: 46, gravity: 0.5, canUse: (f, w) => myWisps(f, w).length > 0, fallback: 'spark',
    events: { 10: launchWisp, 17: launchWisp, 24: launchWisp },
    ai: { type: 'projectile', range: [40, 200] },
  },
  // No wisps: a single short-range spark from the pole tip.
  spark: {
    anim: 'spark', total: 36, special: true, gravity: 0.6, sfx: { 9: 'swingS', 11: 'zap' },
    events: { 11: (f, w) => { const t = f.jointPos('wTip'); w.spawn(f, 'spark', { x: t[0], y: t[1], vx: f.facing * 4.6, vy: 0, facing: f.facing }); } },
  },
  // BEAMSTEP — a straight 8-way zip as a streak of light.
  uspecial: {
    anim: 'beamstep', total: 46, limit: 1, helpless: true, ledgeSnap: 9, noDrift: true, edgeSlide: true,
    gravity: (t) => (t < 8 ? 0.1 : t < 24 ? 0 : 0.7),
    sfx: { 1: 'charge', 8: 'whoosh' },
    onStart(f) { f.vx *= 0.4; f.vy = Math.min(f.vy, 0) * 0.3; f.moveData.trail = []; },
    onFrame(f, w, t) {
      const md = f.moveData;
      if (t <= 7) {
        const ix = f.inp.x, iy = f.inp.y, m = Math.hypot(ix, iy);
        if (m > 0.45) {
          const s = Math.round(Math.atan2(iy, ix) / (Math.PI / 4)) * (Math.PI / 4);
          md.dir = [Math.cos(s), Math.sin(s)];
        }
      }
      if (t === 8) {
        md.d = beamDir(f, w);
        if (Math.abs(md.d[0]) > 0.3) f.facing = sgn(md.d[0]);
        f.intang = Math.max(f.intang, 16);
        if (md.d[1] < -0.1) { f.leaveGround(); f.moveAir = true; }
        f.fx('lumen:burst', { x: 0, y: 20 });
      }
      if (t >= 8 && t <= 23 && md.d) {
        const sp = BEAM_SPEED;
        f.vx = md.d[0] * sp; f.vy = md.d[1] * sp;
        if (f.ground && f.vy > 0) f.vy = 0;
        md.trail.push([f.x, f.y - 20]);
        if (md.trail.length > 7) md.trail.shift();
      }
      if (t === 24 && md.d) {
        f.vx = md.d[0] * 1.6; f.vy = Math.max(-2, md.d[1] * 1.6);
        md.trail = [];
        w.burst(f, { x: f.x, y: f.y - 20, r: 18, dmg: 5, angle: 80, bkb: 3.0, kbg: 2.0, element: 'light' });
        f.fx('lumen:burst', { x: 0, y: 20 });
        f.sfx('zap', 0.7);
      }
    },
    onEnd(f) { if (f.moveData) f.moveData.trail = []; },
    hitboxes: [
      { start: 6, end: 8, at: 'chest', r: 13, dmg: 3, angle: 85, bkb: 2.6, kbg: 1.0, ...LIGHT },
    ],
    ai: { type: 'recovery' },
  },
  // DAZZLE — a flash of lantern-light: reflects, stuns, spends every wisp.
  dspecial: {
    anim: 'dazzle', total: 40, gravity: 0.4, sfx: { 3: 'charge', 7: 'zap' },
    invuln: [{ start: 3, end: 10 }], // the flash is blinding: nothing lands during it
    onStart(f, w) {
      const ws = myWisps(f, w);
      for (const p of ws) { p.data.launched = true; popAt(w, p, f.id); p.kill(); }
      f.charge = ws.length; // read by minCharge below: stronger flash per wisp spent
    },
    events: { 7: (f) => { f.fx('lumen:dazzle' + clamp(f.charge, 0, 3), { x: 0, y: 22 }); f.flash = 4; } },
    hitboxes: [
      { start: 3, end: 16, at: 'chest', r: 24, dmg: 0, fixed: 0, ground: false, air: false, reflect: true },
      { start: 7, end: 10, at: 'chest', r: 40, minCharge: 3, dmg: 12, angle: 65, bkb: 3.6, kbg: 5.6, dir: 'away', ...LIGHT },
      { start: 7, end: 10, at: 'chest', r: 30, minCharge: 2, dmg: 6, angle: 80, fixed: 1.2, stun: 50, dir: 'away', ...LIGHT },
      { start: 7, end: 10, at: 'chest', r: 24, minCharge: 1, dmg: 4, angle: 80, fixed: 1.0, stun: 40, dir: 'away', ...LIGHT },
      { start: 7, end: 10, at: 'chest', r: 19, dmg: 2, angle: 80, fixed: 0.8, stun: 30, dir: 'away', ...LIGHT },
    ],
    ai: { type: 'counter' },
  },
};

// ---------------------------------------------------------------------------
// Projectiles

const wispHit = { dmg: 5, angle: 60, bkb: 2.3, kbg: 1.0, element: 'light', dir: 'away', rehit: 40 };

const projectiles = {
  wisp: {
    r: 5, life: 840, collide: 'none', reflectable: false, destructible: false, blinkOut: 90, pierce: true,
    hit: (p) => (p.age > 10 && !p.data.shy ? wispHit : null),
    // A wisp spends itself on whatever it touches, but merely glances off a shield.
    onHit(p, t, w, res) { if (res !== 'shield') p.kill(); },
    onFrame(p, w) {
      const f = w.fighters[p.data.home];
      if (!f || f.dead || !f.data || f.data.token !== p.data.token) { p.data.launched = true; popAt(w, p, p.owner); p.kill(); return; }
      const k = f.data.flareT > 0 ? 1.7 : 1;
      const a = w.frame * ORBIT_SPEED + p.data.slot * (Math.PI * 2 / 3);
      const cx = f.x, cy = f.y - (f.stats.h || 40) * 0.55;
      const tx = cx + Math.cos(a) * ORBIT_RX * k, ty = cy + Math.sin(a) * ORBIT_RY * k;
      const e = p.age < 16 ? 0.18 : 0.5;
      const nx = p.x + (tx - p.x) * e, ny = p.y + (ty - p.y) * e;
      p.vx = nx - p.x; p.vy = ny - p.y;
      p.data.front = Math.sin(a) > 0;
      // Wisps are timid: they will not strike into a foe's counter-guard.
      p.data.shy = false;
      for (const o of w.fighters) {
        if (o === f || o.dead || o.team === p.team) continue;
        if (o.state === 'attack' && o.move && o.move.counter && Math.abs(o.x - p.x) < 60 && Math.abs(o.y - p.y) < 70) { p.data.shy = true; break; }
      }
      // An orbiting wisp intercepts enemy projectiles that touch it; both are spent.
      if (p.age > 10) {
        for (const q of w.projectiles) {
          if (q === p || q.dead || q.team === p.team || !q.def || !q.def.hit) continue;
          if (q.def.hp === Infinity || q.def.destructible === false) continue;
          if (Math.hypot(q.x - p.x, q.y - p.y) > p.r + (q.r || 4) + 2) continue;
          q.hp = (q.hp || 1) - 1;
          if (q.hp <= 0) { q.dead = true; if (q.def.onDeath) q.def.onDeath(q, w, 'hit', f); }
          w.emit({ type: 'fx', name: 'spark', x: q.x, y: q.y, dir: 1 });
          p.kill();
          break;
        }
      }
    },
    onDeath(p, w) { if (!p.data.launched) popAt(w, p, p.owner); },
    sprite: {
      size: [11, 11], frames: 4, fps: 10,
      draw(L, i) {
        const t = [0, 1, 0, -1][i];
        L.disc(0, -1, 3, 'f');
        L.px(t, 3, 'f'); L.px(0, 2, 'f'); L.px(-t, 4, 'r');
        L.disc(0, -1, 2, 'F');
        L.px(0, -1, 'W'); L.px(0, 0, 'W');
        L.px(-1, -1, 'W');
      },
      outline: 'r',
    },
  },
  bolt: {
    r: 5, life: 80, collide: 'die',
    hit: { dmg: 7, angle: 45, bkb: 2.8, kbg: 2.5, element: 'light' },
    onFrame(p, w) {
      p.facing = 1;
      const o = p.ownerFighter;
      const t = o && o.nearestOpponent ? o.nearestOpponent() : null;
      if (t && p.age < 46 && t.state !== 'respawn') {
        const c = t.center();
        const want = Math.atan2(c[1] - p.y, c[0] - p.x);
        let cur = Math.atan2(p.vy, p.vx);
        let d = want - cur;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        cur += clamp(d, -0.06, 0.06);
        const sp = Math.min(5.4, Math.hypot(p.vx, p.vy) + 0.12);
        p.vx = Math.cos(cur) * sp; p.vy = Math.sin(cur) * sp;
      }
    },
    frame(p) {
      const a = Math.atan2(p.vy, p.vx);
      const di = ((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8;
      return di * 2 + (Math.floor(p.age / 4) % 2);
    },
    onDeath(p, w) { w.emit({ type: 'fx', name: 'lumen:pop', x: p.x, y: p.y, dir: 1, owner: p.owner }); },
    sprite: {
      size: [19, 19], frames: 16, fps: 10,
      draw(L, i) {
        const a = Math.floor(i / 2) * Math.PI / 4, fl = i % 2;
        const dx = Math.cos(a), dy = -Math.sin(a); // layer space is y-up
        L.taper(-dx * (8 + fl), -dy * (8 + fl), 0, 0, 'r', 1, 3);
        L.taper(-dx * 6, -dy * 6, 0, 0, 'f', 1, 3);
        L.disc(0, 0, 3, 'f');
        L.disc(0, 0, 2, 'F');
        L.px(0, 0, 'W'); L.px(Math.round(dx), Math.round(dy), 'W');
      },
      outline: false,
    },
  },
  spark: {
    r: 4, life: 22, collide: 'die', blinkOut: 6,
    hit: { dmg: 5, angle: 50, bkb: 2.4, kbg: 1.6, element: 'light' },
    onDeath(p, w) { w.emit({ type: 'fx', name: 'lumen:pop', x: p.x, y: p.y, dir: 1, owner: p.owner }); },
    sprite: {
      size: [13, 9], frames: 3, fps: 15,
      draw(L, i) {
        L.line(-5, 0, 0, 0, 'f', 1);
        L.line(-3, [0, 1, -1][i], 0, 0, 'F', 1);
        L.disc(1, 0, 2, 'F');
        L.px(1, 0, 'W'); L.px(2, 0, 'W');
        L.px(3, [1, -1, 0][i], 'f');
      },
      outline: 'r',
    },
  },
};

// ---------------------------------------------------------------------------
// Effects

function dazzleFx(R) {
  const S = R * 2 + 10;
  return {
    size: [S, S], frames: 7, fps: 20, loop: false, outline: false,
    draw(L, i) {
      const k = [0.35, 0.7, 1, 1, 1, 1, 1][i];
      const rr = Math.round(R * k);
      if (i === 0) L.disc(0, 0, rr, 'W');
      else if (i < 3) {
        // dithered bloom with a hard bright rim
        for (let y = -rr; y <= rr; y++) for (let x = -rr; x <= rr; x++) {
          const d = Math.hypot(x, y);
          if (d > rr) continue;
          if (d > rr - 2) L.px(x, y, 'W');
          else if ((x + y + i) % 2 === 0 && d > rr * (i === 1 ? 0.2 : 0.55)) L.px(x, y, 'F');
          else if (d <= rr * 0.2 && i === 1) L.px(x, y, 'W');
        }
      } else {
        const th = [0, 0, 0, 3, 2, 2, 1][i];
        for (let y = -rr - 1; y <= rr + 1; y++) for (let x = -rr - 1; x <= rr + 1; x++) {
          const d = Math.hypot(x, y);
          if (d <= rr && d > rr - th) L.px(x, y, i < 5 ? 'F' : 'f');
        }
      }
      for (let n = 0; n < 8; n++) {
        const a = n * Math.PI / 4 + 0.2, d = rr + 2 + i;
        if (i >= 1) L.px(Math.round(Math.cos(a) * d), Math.round(Math.sin(a) * d), i < 4 ? 'W' : 'f');
      }
    },
  };
}

const fx = {
  pop: {
    size: [15, 15], frames: 5, fps: 18, loop: false, outline: false,
    draw(L, i) {
      if (i < 2) { L.disc(0, 0, 2 + i, 'F'); L.px(0, 0, 'W'); }
      const d = 2 + i * 1.6;
      for (let n = 0; n < 6; n++) {
        const a = n * Math.PI / 3 + i * 0.2;
        L.px(Math.round(Math.cos(a) * d), Math.round(Math.sin(a) * d), i < 3 ? 'F' : 'r');
      }
    },
  },
  kindle: {
    size: [17, 21], frames: 6, fps: 15, loop: false, outline: false,
    draw(L, i) {
      const h = [3, 6, 8, 7, 4, 2][i];
      L.ellipse(0, h / 2, Math.max(1, 3 - i * 0.4), h, i < 4 ? 'f' : 'r');
      if (i < 4) L.ellipse(0, h / 2 - 1, 1.5, h * 0.6, 'F');
      if (i < 3) L.px(0, 1, 'W');
      if (i >= 2) { L.px(-4, i + 2, 'F'); L.px(4, i + 4, 'f'); }
    },
  },
  burst: {
    size: [31, 31], frames: 6, fps: 18, loop: false, outline: false,
    draw(L, i) {
      const r = [3, 7, 10, 12, 13, 13][i];
      if (i < 3) { L.disc(0, 0, r, 'F'); L.disc(0, 0, Math.max(1, r - 3), 'W'); }
      else L.ring(0, 0, r, i < 5 ? 'F' : 'f');
      for (let n = 0; n < 8; n++) {
        const a = n * Math.PI / 4, d = r + 2;
        if (i > 0) L.px(Math.round(Math.cos(a) * d), Math.round(Math.sin(a) * d), i < 4 ? 'W' : 'f');
      }
    },
  },
  dazzle0: dazzleFx(17),
  dazzle1: dazzleFx(24),
  dazzle2: dazzleFx(30),
  dazzle3: dazzleFx(40),
};

// ---------------------------------------------------------------------------
// Portrait: a 48x48 bust. Origin bottom-centre, y up.

function portrait(L) {
  const R = (x0, y0, x1, y1, k) => L.rect(x0, y0, x1, y1, k);
  const P = (x, y, k) => L.px(x, y, k);
  const H = (x0, x1, y, k) => L.rect(x0, y, x1, y, k);

  // --- the pole behind the right shoulder, wick glowing at the top
  for (let t = 0; t <= 37; t++) {
    const x = Math.round(12 + t * 0.14), y = t;
    P(x - 1, y, 'o'); P(x + 2, y, 'o');
    P(x, y, 'i'); P(x + 1, y, 'I');
  }
  // brass ferrule
  R(16, 33, 19, 36, 'o'); R(17, 34, 18, 35, 'y'); P(17, 35, 'u'); P(18, 34, 'Y');
  // hook curling forward and down
  for (const [x, y] of [[19, 37], [20, 38], [21, 39], [21, 40], [20, 41]]) { P(x + 1, y, 'o'); P(x, y + 1, 'o'); }
  for (const [x, y] of [[19, 37], [20, 38], [21, 39], [21, 40]]) P(x, y, 'y');
  P(20, 41, 'Y');
  // wick flame
  R(16, 37, 18, 37, 'o'); P(15, 38, 'o'); P(19, 38, 'o'); P(15, 39, 'o'); P(19, 39, 'o'); P(15, 40, 'o'); P(19, 40, 'o');
  P(16, 41, 'o'); P(18, 41, 'o'); P(16, 42, 'o'); P(18, 42, 'o'); P(17, 43, 'o');
  R(16, 38, 18, 39, 'f'); R(16, 40, 18, 40, 'F'); P(17, 41, 'F'); P(17, 42, 'f'); P(17, 39, 'W'); P(17, 40, 'W'); P(16, 38, 'r'); P(18, 38, 'r');
  P(14, 42, 'f'); P(20, 44, 'F'); P(19, 46, 'f');

  // --- shoulders under a short capelet
  L.ellipse(0, -2, 24, 13, 'o');
  L.ellipse(0, -2, 23, 12, 'C');
  L.ellipse(0, 3, 22, 9, 'o');
  L.ellipse(0, 3, 21, 8, 'c');
  // capelet light: top-left rim and a softer band
  for (let x = -20; x <= 20; x++) {
    const top = Math.round(3 + 8 * Math.sqrt(Math.max(0, 1 - (x / 21) ** 2)));
    if (x < 6) P(x, top, 'v');
    if (x < -6) P(x, top - 1, 'v');
  }
  // folds and a soft shadow on the right
  for (const fx0 of [-12, -5, 5, 12]) { P(fx0, 4, 'C'); P(fx0, 3, 'C'); }
  for (let x = 10; x <= 19; x++) P(x, 3 + Math.round((x - 10) * -0.3), 'C');
  // scalloped hem shadow
  for (let x = -18; x <= 18; x += 6) { P(x, -3 + Math.round(Math.abs(x) * 0.05), 'C'); P(x + 1, -4 + Math.round(Math.abs(x) * 0.05), 'C'); }
  // coat front below the capelet, with brass buttons
  R(-3, 0, 3, 1, 'C'); P(-2, 0, 'y'); P(2, 0, 'Y');

  // --- high collar, flaring up either side of the lantern base
  L.poly([[-15, 8], [-7, 8], [-7, 23], [-14, 27]], 'o');
  L.poly([[-14, 9], [-8, 9], [-8, 22], [-13, 25]], 'c');
  R(-13, 10, -12, 23, 'v'); P(-12, 24, 'v');
  R(-8, 10, -8, 20, 'C');
  L.poly([[7, 8], [15, 8], [14, 27], [7, 23]], 'o');
  L.poly([[8, 9], [14, 9], [13, 25], [8, 22]], 'C');
  R(8, 10, 8, 20, 'c'); R(11, 21, 12, 22, 'c');
  // the lantern's warm light catching the collar's inner edges
  P(-9, 21, 'f'); P(-8, 20, 'r'); P(-10, 22, 'F'); P(9, 20, 'r'); P(10, 21, 'f');
  // clasp
  R(-2, 6, 2, 8, 'o'); R(-1, 7, 1, 7, 'y'); P(-1, 7, 'u');

  // --- lantern base (neck socket)
  R(-5, 9, 5, 13, 'o'); R(-4, 10, 4, 12, 'y'); H(-4, -2, 12, 'u'); H(2, 4, 10, 'Y');
  R(-8, 13, 8, 16, 'o'); R(-7, 14, 7, 15, 'y'); H(-7, -3, 15, 'u'); H(3, 7, 14, 'Y');

  // --- glass body
  R(-11, 16, 11, 35, 'o');
  R(-10, 17, 10, 34, 'q');
  // side pane is darker, the flame lights the front pane
  R(-9, 17, -6, 34, '#2a1726');
  // mullions
  R(-11, 16, -10, 35, 'y'); P(-11, 34, 'u'); P(-11, 33, 'u');
  R(-5, 16, -4, 35, 'y'); R(-4, 16, -4, 35, 'Y');
  R(10, 16, 11, 35, 'Y'); R(10, 16, 10, 35, 'y');
  // bottom plate
  R(-12, 15, 12, 16, 'o'); H(-11, 11, 16, 'y'); H(-11, -6, 16, 'u'); H(6, 11, 16, 'Y');

  // --- the flame (face): warm teardrop body with tongues, white-hot eyes
  const cx = 3;
  L.ellipse(cx, 23, 7, 5, 'r');
  L.poly([[cx - 7, 24], [cx + 7, 24], [cx + 4, 31], [cx + 1, 34], [cx + 1, 30], [cx - 2, 33], [cx - 4, 29]], 'r');
  L.ellipse(cx, 23, 6, 4, 'f');
  L.poly([[cx - 6, 24], [cx + 6, 24], [cx + 3, 30], [cx + 1, 33], [cx, 29], [cx - 2, 31], [cx - 3, 28]], 'f');
  // hot core low in the flame, tongues brightening at the tips
  L.ellipse(cx, 21, 4, 2, 'F'); H(cx - 2, cx + 2, 19, 'F');
  P(cx + 1, 32, 'F'); P(cx + 1, 31, 'F'); P(cx + 2, 30, 'F'); P(cx - 2, 30, 'F'); P(cx + 1, 33, 'W');
  // eyes: tall soft ovals, a little dark ring so they read
  for (const ex0 of [cx - 4, cx + 2]) {
    R(ex0, 23, ex0 + 1, 27, 'W'); P(ex0 - 1, 24, 'r'); P(ex0 - 1, 25, 'r'); P(ex0 - 1, 26, 'r');
    P(ex0 + 2, 24, 'r'); P(ex0 + 2, 25, 'r'); P(ex0 + 2, 26, 'r'); P(ex0, 22, 'r'); P(ex0 + 1, 22, 'r'); P(ex0, 28, 'r'); P(ex0 + 1, 28, 'r');
    P(ex0, 27, 'F'); P(ex0 + 1, 23, 'F');
  }
  // small, kind smile of darker flame
  P(cx - 2, 20, 'r'); P(cx - 1, 19, 'r'); P(cx, 19, 'r'); P(cx + 1, 19, 'r'); P(cx + 2, 20, 'r');
  // glow on the side pane
  for (let y = 20; y <= 28; y++) { P(-7 + (y % 2), y, 'r'); if (y > 22 && y < 26) P(-8 + (y % 2), y, 'r'); }
  // glass glints (top-left light)
  P(8, 33, 'g'); P(9, 32, 'g'); P(8, 32, 'g'); P(7, 33, 'g'); P(-9, 33, 'g'); P(-8, 32, 'g');

  // --- roof
  R(-13, 35, 13, 37, 'o'); R(-12, 36, 12, 36, 'Y'); H(-12, -6, 36, 'y');
  L.poly([[-11, 37], [11, 37], [2, 44], [-2, 44]], 'o');
  L.poly([[-10, 38], [10, 38], [1, 43], [-1, 43]], 'y');
  for (let y = 38; y <= 43; y++) { const hw = Math.round(10 - (y - 38) * 1.8); P(-hw, y, 'u'); P(-hw + 1, y, 'u'); P(hw, y, 'Y'); P(hw - 1, y, 'Y'); }
  H(-9, 9, 38, 'Y'); H(-9, -4, 38, 'y');
  // ring handle
  L.ring(0, 45, 2, 'o');
  P(-1, 46, 'u'); P(0, 47, 'y'); P(1, 46, 'Y'); P(-2, 45, 'u'); P(2, 45, 'Y'); P(0, 44, 'Y');
}

export default {
  id: 'lumen',
  name: 'Lumen',
  title: 'The Lamplighter',
  blurb: 'A quiet lantern-headed keeper of the night lamps. Kindles wisps that circle him, then spends them as homing bolts or a blinding flash.',
  difficulty: 3,
  palette,
  alts: [
    // blue flame, ash coat
    { r: '#1f57c9', f: '#3fa6ff', F: '#a6e6ff', W: '#f0ffff', q: '#1b2141', v: '#6e6a8a', c: '#433f5e', C: '#2a2740' },
    // green flame, plum coat
    { r: '#2e8f3a', f: '#6fe05a', F: '#c9ff8a', W: '#f6ffe6', q: '#1d2a22', v: '#7a4d86', c: '#4f2d5c', C: '#321a3c', k: '#4a5a3a', K: '#2c3624' },
    // rose flame, charcoal coat, silver fittings
    { r: '#c2306a', f: '#ff6fa8', F: '#ffc2dc', W: '#fff4fa', q: '#3a1f2f', v: '#5d5f6e', c: '#3a3b47', C: '#24242e', u: '#ffffff', y: '#b9c0cf', Y: '#6c7286' },
    // violet flame, cream coat
    { r: '#6b2fc2', f: '#a970ff', F: '#dcc2ff', W: '#fbf6ff', q: '#231a3a', v: '#e8e0c8', c: '#bfb497', C: '#857a62', t: '#4a4235', T: '#2e2920' },
  ],
  stats: {
    weight: 95, walkSpeed: 1.15, runSpeed: 2.75, airSpeed: 2.0, airAccel: 0.16, gravity: 0.32, fallSpeed: 4.2,
    fastFallSpeed: 6.4, jumpSpeed: 7.0, hopSpeed: 4.6, djumpSpeed: 7.8, jumps: 2, w: 6, h: 40, bodyR: 6,
    ledgeReach: [12, 32],
  },
  rig,
  anims,
  moves,
  projectiles,
  fx,
  portrait,
  portraitBg: ['#323a78', '#0c0e26'],
  icon: [
    '....uY....',
    '...uyyY...',
    '..uyyyyY..',
    '.YYYYYYYY.',
    '.yqyqfqgY.',
    '.yryfFffY.',
    '.yryWfWfY.',
    '.yryWfWfY.',
    '.yqyrfffY.',
    'uyyyyyyyyY',
    '..YyyyyY..',
    '....yY....',
  ],

  onSpawn(f) {
    f.data.token = { gen: 1 }; // identity token: wisps of a previous stock no longer match
    f.data.wisps = 0;
    f.data.flareT = 0;
  },
  onUpdate(f, w) {
    if (!f.data || !f.data.token) return;
    f.data.wisps = myWisps(f, w).length;
    if (f.data.flareT > 0) f.data.flareT--;
  },
  meter(f) {
    return { value: ((f.data && f.data.wisps) || 0) / MAX_WISPS, color: flameHex(f, 'F') };
  },
  // Beamstep's streak of light.
  overlay(f, R) {
    const m = f.move;
    if (!m || f.state !== 'attack' || m.name !== 'uspecial' || !f.moveData || !f.moveData.trail) return;
    const tr = f.moveData.trail;
    if (tr.length < 1 || f.mf < 8 || f.mf > 24) return;
    const pts = [...tr, [f.x, f.y - 20]];
    const c1 = flameHex(f, 'f'), c2 = flameHex(f, 'F'), c3 = flameHex(f, 'W');
    for (let i = 1; i < pts.length; i++) {
      const a = i / pts.length;
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
      R.line(x0, y0, x1, y1, c1, 7, 0.35 * a);
      R.line(x0, y0, x1, y1, c2, 4, 0.7 * a);
      R.line(x0, y0, x1, y1, c3, 2, 0.9 * a);
    }
  },
};
