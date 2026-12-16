// THISTLE — The Briar Gardener. A walking thistle with a thorny vine whip for
// an arm. Trapper / stage control: she plants seeds that grow into snapvines,
// then makes the whole garden bloom at once.
//
// Unique mechanic — THE GARDEN: Seed Spit (nspecial) lobs a seed that plants
// itself wherever it lands. After ~1 s the sprout grows into a SNAPVINE that
// roots and poisons the first foe who touches it, then withers. Two at a time
// (planting a third replaces the oldest), ~12 s each, one hit destroys them.
// Full Bloom (dspecial) detonates every planted seed in a burst of thorns.
// HUD gauge = seeds planted / 2.

const D2R = Math.PI / 180;
const dirv = (a) => [Math.sin(a * D2R), -Math.cos(a * D2R)];
const approach = (v, t, s) => (v < t ? Math.min(t, v + s) : Math.max(t, v - s));

const palette = {
  o: '#2b1231', // outline: deep plum
  p: '#c8409c', P: '#86246f', q: '#f58fd2', // thistle bloom: base / shade / light
  g: '#86c23e', G: '#4f8a2c', l: '#c4e86a', // bulb face greens
  m: '#3d9a55', M: '#25663c', n: '#72c66a', // leaves & woven stems
  t: '#8f5c35', T: '#5b3621', u: '#c08a52', // thorn / root brown
  y: '#ffd94a', Y: '#e59a1c',               // pollen
  e: '#e9ff4f', w: '#ffffff',               // eye glow, sparkle
  k: '#5a1840',                             // mouth interior
};

// ---------------------------------------------------------------------------
// Rig

const head = {
  at: [6, 10],
  frames: {
    idle: [
      '..l...l..l..',
      '.lgl.lgllgl.',
      '.lgggggggggG',
      'lgggGgggGGGG',
      '.ggwegggweeG',
      'Gggeogggeeo.',
      '.Gggggggggo.',
      '.Ggggggooog.',
      '..Ggooogwg..',
      '...GGgggGG..',
      '....GGGG....',
    ],
    atk: [
      '..l...l..l..',
      '.lgl.lgllgl.',
      '.lgggggggggG',
      'lgggoggooGGG',
      '.gggeggGeeoG',
      'Gggeoggeeoo.',
      '.GgggggggggG',
      '.Ggokkkkkko.',
      '..Ggkwkwko..',
      '...GGooooG..',
      '....GGGG....',
    ],
    hurt: [
      '..l...l..l..',
      '.lgl.lgllgl.',
      '.lgggggggggG',
      'lggoggggoggG',
      '.gggoggoogoG',
      'Gggoggggoog.',
      '.GgggggggggG',
      '.Ggggokkogg.',
      '..Gggokkog..',
      '...GGgoogG..',
      '....GGGG....',
    ],
    smug: [
      '..l...l..l..',
      '.lgl.lgllgl.',
      '.lgggggggggG',
      'lgggggggggGG',
      '.ggoGgggoooG',
      'Gggggggggg..',
      '.Gggggggggo.',
      '.Ggggggooog.',
      '..Ggooogwg..',
      '...GGgggGG..',
      '....GGGG....',
    ],
    spit: [
      '..l...l..l..',
      '.lgl.lgllgl.',
      '.lgggggggggG',
      'lgggGgggGGGG',
      '.ggwegggweeG',
      'Gggeogggeeo.',
      '.Ggggggggggl',
      '.Ggggggggkol',
      '..Ggggggoko.',
      '...GGgggGG..',
      '....GGGG....',
    ],
    blink: [
      '..l...l..l..',
      '.lgl.lgllgl.',
      '.lgggggggggG',
      'lgggggggggGG',
      '.ggggggggggG',
      'GggoogggoooG',
      '.Gggggggggo.',
      '.Ggggggooog.',
      '..Ggooogwg..',
      '...GGgggGG..',
      '....GGGG....',
    ],
  },
};

const torso = {
  hip: [4, 8], neck: [4, 0], shF: [6, 2], shB: [2, 2], lgF: [5, 8], lgB: [3, 8],
  grid: [
    '...mMm...',
    '..nmMmm..',
    '.nmMmmMm.',
    '.mmmMmMm.',
    '..mMmMm..',
    '..mmMmM..',
    '..MmmMm..',
    '..mMmmM..',
    '..MmMmM..',
  ],
};

// --- extras ---------------------------------------------------------------

// A broad pointed leaf from (x, y) along rig angle `a`, length `len`, half-width `hw`.
function leaf(L, x, y, a, len, hw, col = 'm', sh = 'M', hi = 'n') {
  const d = dirv(a), nx = -d[1], ny = d[0];
  const mx = x + d[0] * len * 0.45, my = y + d[1] * len * 0.45;
  const tx = x + d[0] * len, ty = y + d[1] * len;
  L.poly([[x, y], [mx + nx * hw, my + ny * hw], [tx, ty], [mx - nx * hw, my - ny * hw]], col);
  // shaded half and a highlight along the upper edge
  L.poly([[x, y], [mx - nx * hw, my - ny * hw], [tx, ty]], sh);
  L.line(x + d[0] * 2, y + d[1] * 2, tx - d[0] * 2, ty - d[1] * 2, hi, 1);
}

function drawBloom(L, j, p) {
  const ex = p.extra || {};
  const sway = ex.bloom || 0;
  const puff = ex.puffy === undefined ? 1 : ex.puffy;
  const flip = p.headFlip ? -1 : 1;
  const bx = j.head[0] - 0.5 * flip, by = j.headAt[1] + 8.5;
  // filaments fanning upward
  const n = 11;
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1) - 0.5;
    const a = 180 + u * 150 * puff - sway * 0.6 * flip + (flip < 0 ? 0 : 0);
    const len = (8.5 - Math.abs(u) * 4 + ((i % 2) ? 1.2 : 0)) * (0.75 + 0.25 * puff);
    const d = dirv(a);
    const back = i % 2 === 1;
    L.line(bx, by, bx + d[0] * len * flip, by + d[1] * len, back ? 'P' : 'p', 2);
    if (!back) L.px(bx + d[0] * (len + 0.6) * flip, by + d[1] * (len + 0.6), u < 0.15 ? 'q' : 'p');
  }
  L.ellipse(bx - sway * 0.08 * flip, by + 3.5, 6, 4, 'p');
  // shading: deep magenta at the base / back, light on the upper left
  L.ellipse(bx + 2 * flip, by + 1, 5, 1.5, 'P');
  L.px(bx - 3 * flip, by + 6, 'q'); L.px(bx - 2 * flip, by + 7, 'q'); L.px(bx - 4 * flip, by + 5, 'q');
  L.px(bx, by + 8, 'q'); L.px(bx + 3 * flip, by + 7, 'q');
  L.px(bx + 4 * flip, by + 4, 'P'); L.px(bx + 5 * flip, by + 3, 'P'); L.px(bx + 2 * flip, by + 3, 'P');
  L.px(bx - 1 * flip, by + 5, 'q'); L.px(bx - 5 * flip, by + 3, 'q');
  L.line(bx - 5 * flip, by + 1, bx + 5 * flip, by + 1, 'P', 1);
}

function drawSkirt(front) {
  return (L, j, p) => {
    const f = (p.extra && p.extra.skirt) || 0;
    const [hx, hy] = j.hip;
    const lean = j.lean || 0;
    if (front) {
      leaf(L, hx + 1, hy + 1, 32 + lean + f * 58, 10 + f, 3.2);
      leaf(L, hx - 1, hy + 1, 4 + lean + f * 30, 9, 3);
    } else {
      leaf(L, hx - 1, hy + 1, -30 + lean - f * 60, 10 + f, 3.2, 'M', 'M', 'm');
      leaf(L, hx + 2, hy + 2, 58 + lean + f * 40, 8, 2.6, 'M', 'M', 'm');
    }
  };
}

function drawPad(front) {
  return (L, j, p) => {
    const w = (p.extra && p.extra.pad) || 0;
    const s = front ? j.shF : j.shB;
    if (front) leaf(L, s[0] - 1, s[1] + 1, 112 + (j.lean || 0) + w, 8, 2.6);
    else leaf(L, s[0] + 1, s[1] + 1, -112 + (j.lean || 0) - w, 7, 2.4, 'M', 'M', 'm');
  };
}

// Dandelion puff carried during the up special.
function drawPuff(L, j, p) {
  const s = (p.extra && p.extra.puff) || 0;
  if (s <= 0.05) return;
  const h = j.handB;
  const top = [h[0] + 1, h[1] + 4 + 6 * s];
  L.line(h[0], h[1], top[0], top[1], 'n', 1);
  const r = Math.max(1, 6 * s);
  L.disc(top[0], top[1] + r * 0.6, r, 'w');
  for (let k = 0; k < 12; k++) {
    const a = k * 30 + 15;
    const d = dirv(a);
    L.px(top[0] + d[0] * (r + 1), top[1] + r * 0.6 + d[1] * (r + 1), 'w');
  }
  L.disc(top[0] + 1, top[1] + r * 0.4, Math.max(1, r * 0.35), 'y');
}

// Root feet: a stem thigh, a bark shin and a gnarled foot that splits into roots.
function drawLeg(side) {
  return (L, j, p, R) => {
    const limb = R['leg' + side];
    const a = j['lg' + side], k = j['knee' + side], f = j['foot' + side], t = j['toe' + side];
    const back = side === 'B';
    const bark = back ? 'T' : 't';
    L.line(a[0], a[1], k[0], k[1], back ? 'M' : 'm', limb.w[0]);
    L.taper(k[0], k[1], f[0], f[1], bark, 3, 2);
    const fa = j['footAng' + side] || 90;
    const df = dirv(fa), dd = dirv(fa - 50), db = dirv(fa - 165);
    // forward root toe, a downward root and a heel root
    L.taper(f[0], f[1], t[0], t[1], bark, 2, 1);
    L.px(t[0] + df[0], t[1] + df[1], back ? 'T' : 'u');
    L.line(f[0], f[1], f[0] + dd[0] * 2, f[1] + dd[1] * 2, bark, 1);
    L.line(f[0], f[1], f[0] + db[0] * 3, f[1] + db[1] * 3, 'T', 1);
    if (!back) {
      L.shade('m', 'M', 'n');
      // bark grain highlight
      L.px((k[0] + f[0]) / 2 - 0.5, (k[1] + f[1]) / 2, 'u');
    }
  };
}

// The vine whip. `extra.curl` (0 straight … 1 coiled) and `extra.wave` (ripple
// phase) shape it; when straight its tip matches the wTip joint used by hitboxes.
function drawVine(L, hx, hy, ang, p) {
  const ex = p.extra || {};
  const curl = ex.curl === undefined ? 0 : ex.curl;
  const wave = ex.wave || 0;
  const len = 30 * (1 - 0.3 * Math.abs(curl));
  let a = ang, x = hx, y = hy;
  const pts = [[x, y]];
  for (let s = 1; s <= len; s++) {
    a += curl * (2 + s * 0.85);
    const d = dirv(a);
    x += d[0]; y += d[1];
    pts.push([x, y, a]);
  }
  // ripple
  if (wave) {
    for (let i = 1; i < pts.length; i++) {
      const pt = pts[i], d = dirv(pt[2]);
      const o = Math.sin(i * 0.38 - wave) * 1.6 * (i / pts.length);
      pt[0] += -d[1] * o; pt[1] += d[0] * o;
    }
  }
  for (let i = 1; i < pts.length; i++) {
    const w = i < pts.length * 0.45 ? 2 : 1;
    L.line(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], 'm', w);
  }
  // thorns, alternating sides
  for (let i = 4; i < pts.length - 2; i += 4) {
    const pt = pts[i], d = dirv(pt[2]);
    const sd = (i / 4) % 2 ? 1 : -1;
    const w = i < pts.length * 0.45 ? 1.6 : 1.1;
    L.px(pt[0] - d[1] * w * sd + d[0] * 0.6, pt[1] + d[0] * w * sd + d[1] * 0.6, 't');
  }
  // highlight along the thick part
  for (let i = 2; i < pts.length * 0.4; i += 3) L.px(pts[i][0], pts[i][1] + 0.4, 'n');
  // barbed bud at the tip: the sweet spot
  const tp = pts[pts.length - 1];
  L.disc(tp[0], tp[1], 1, 'p');
  L.px(tp[0], tp[1] + 1, 'q');
  const d = dirv(tp[2]);
  L.px(tp[0] + d[0] * 2, tp[1] + d[1] * 2, 'u');
  L.px(tp[0] - d[1] * 2, tp[1] + d[0] * 2, 't');
  L.px(tp[0] + d[1] * 2, tp[1] - d[0] * 2, 't');
}

const rig = {
  hipH: 13,
  frame: { w: 144, h: 108, ox: 72, oy: 84 },
  torso, head,
  armF: { len: [6, 6], w: [2, 2], col: ['m', 'm'], sh: ['M', 'M'], hi: ['n', null], hand: { d: 2, col: 'M', sh: null } },
  armB: { len: [5, 5], w: [2, 2], col: ['M', 'M'], hand: { d: 3, col: 'm', sh: null } },
  legF: { len: [7, 6], w: [3, 3], col: ['m', 't'], sh: ['M', 'T'], foot: { len: 4, d: 2, col: 't', sh: 'T' } },
  legB: { len: [7, 6], w: [3, 3], col: ['M', 'T'], foot: { len: 4, d: 2, col: 'T' } },
  weapon: { hand: 'F', len: 30, rest: 10, draw: drawVine },
  extras: [
    { name: 'skirtB', z: 'back', draw: drawSkirt(false) },
    { name: 'padB', z: 'back', draw: drawPad(false) },
    { name: 'bloom', z: 'mid', draw: drawBloom },
    { name: 'skirt', z: 'mid', draw: drawSkirt(true) },
    { name: 'puff', z: 'front', draw: drawPuff },
    { name: 'pad', z: 'front', draw: drawPad(true) },
  ],
  draw: { legF: drawLeg('F'), legB: drawLeg('B') },
  stand: {
    hip: [0, 0], lean: 4,
    armF: [28, 40], armB: [-22, 40],
    legF: { to: [4, 0] }, legB: { to: [-4, 0] },
    weapon: 10,
    extra: { skirt: 0.1, bloom: 0, pad: 0, curl: 1, wave: 0, puff: 0, puffy: 1 },
  },
};

// ---------------------------------------------------------------------------
// Animations

const STAND = {
  hip: [0, 0], lean: 4, head: [0, 0], headFrame: 'idle', headFlip: false, rot: 0,
  armF: [28, 40], armB: [-22, 40], legF: { to: [4, 0] }, legB: { to: [-4, 0] },
  weapon: 10, extra: { skirt: 0.1, bloom: 0, pad: 0, curl: 1, wave: 0, puff: 0, puffy: 1 },
};
const AIR = {
  hip: [0, 1], lean: 2, head: [0, 0], headFrame: 'idle', headFlip: false, rot: 0,
  armF: [50, 40], armB: [-70, 30], legF: [20, -30], legB: [-18, -20],
  weapon: 20, extra: { skirt: 0.55, bloom: 8, pad: 6, curl: 0.8, wave: 0, puff: 0, puffy: 1 },
};
const X = (o) => ({ extra: o });

const anims = {
  idle: {
    loop: true, dur: 72, step: 6, keys: [
      { t: 0, ...STAND },
      { t: 18, ease: 'io', hip: [0, -1], armF: [32, 44], extra: { skirt: 0.16, bloom: -4, pad: -3, curl: 0.95 } },
      { t: 36, ease: 'io', hip: [0, 0], armF: [26, 38], extra: { skirt: 0.08, bloom: 2, pad: 2, curl: 1.05 } },
      { t: 54, ease: 'io', hip: [0, -1], armF: [30, 42], extra: { skirt: 0.14, bloom: -2, pad: -1, curl: 1 } },
      { t: 72, ease: 'io', ...STAND },
    ],
  },
  walk: {
    loop: true, dur: 44, step: 4, keys: [
      { t: 0, ...STAND, lean: 6, legF: { to: [5, 0] }, legB: { to: [-5, 0] }, armF: [10, 40], armB: [10, 40], hip: [0, -1], extra: { skirt: 0.2, bloom: 4, curl: 0.9 } },
      { t: 11, legF: { to: [0, 0] }, legB: { to: [0, 3] }, armF: [22, 40], armB: [-5, 40], hip: [0, 0], extra: { skirt: 0.1, bloom: 2 } },
      { t: 22, legF: { to: [-5, 0] }, legB: { to: [5, 0] }, armF: [36, 40], armB: [-25, 40], hip: [0, -1], extra: { skirt: 0.2, bloom: 4, curl: 1.0 } },
      { t: 33, legF: { to: [0, 3] }, legB: { to: [0, 0] }, armF: [22, 40], armB: [-5, 40], hip: [0, 0], extra: { skirt: 0.1, bloom: 2 } },
    ],
  },
  run: {
    loop: true, dur: 28, step: 4, keys: [
      { t: 0, ...STAND, lean: 16, legF: { to: [7, 1] }, legB: { to: [-6, 3] }, armF: [-70, -20], armB: [50, 60], weapon: -10, hip: [1, -1], extra: { skirt: 0.45, bloom: 14, pad: 8, curl: -0.35, wave: 0 } },
      { t: 7, legF: { to: [1, 0] }, legB: { to: [-2, 5] }, hip: [1, 0], armF: [-76, -20], extra: { skirt: 0.35, curl: -0.42, wave: 2 } },
      { t: 14, legF: { to: [-6, 3] }, legB: { to: [7, 1] }, armF: [-70, -20], armB: [30, 60], hip: [1, -1], extra: { skirt: 0.45, curl: -0.35, wave: 4 } },
      { t: 21, legF: { to: [-2, 5] }, legB: { to: [1, 0] }, hip: [1, 0], armF: [-76, -20], extra: { skirt: 0.35, curl: -0.42, wave: 6 } },
      { t: 28, legF: { to: [7, 1] }, legB: { to: [-6, 3] }, armF: [-70, -20], hip: [1, -1], extra: { skirt: 0.45, curl: -0.35, wave: 8 } },
    ],
  },
  jump: {
    loop: true, dur: 24, step: 6, keys: [
      { t: 0, ...AIR, legF: [40, -70], legB: [-10, -40], armF: [120, 30], armB: [-120, 20], extra: { skirt: 0.8, bloom: 14, pad: 10, curl: 0.6, wave: 0 } },
      { t: 12, ease: 'io', extra: { skirt: 0.95, bloom: 18, pad: 14, curl: 0.55, wave: 3 } },
      { t: 24, ease: 'io', extra: { skirt: 0.8, bloom: 14, pad: 10, curl: 0.6, wave: 6 } },
    ],
  },
  fall: {
    loop: true, dur: 32, step: 8, keys: [
      { t: 0, ...AIR, armF: [70, 50], armB: [-100, 30], extra: { skirt: 0.7, bloom: -10, pad: -6, curl: 0.7, wave: 0 } },
      { t: 16, ease: 'io', armF: [76, 46], armB: [-108, 28], extra: { skirt: 0.85, bloom: -14, pad: -10, curl: 0.65, wave: 3 } },
      { t: 32, ease: 'io', armF: [70, 50], armB: [-100, 30], extra: { skirt: 0.7, bloom: -10, pad: -6, curl: 0.7, wave: 6 } },
    ],
  },
  djump: {
    dur: 22, keys: [
      { t: 0, ...AIR, legF: [70, -110], legB: [50, -100], armF: [150, 20], armB: [-150, 10], rot: 0, extra: { skirt: 1, bloom: 20, pad: 12, curl: 0.5 } },
      { t: 16, ease: 'out', rot: -360 },
      { t: 22, rot: -360, legF: [40, -70], legB: [-10, -40], armF: [120, 30], armB: [-120, 20], extra: { skirt: 0.8, bloom: 14 } },
    ],
  },
  hurt: {
    dur: 14, keys: [
      { t: 0, ...STAND, headFrame: 'hurt', lean: -20, hip: [-2, -1], head: [-1, 0], armF: [100, 30], armB: [-90, -20], weapon: 30, legF: { to: [5, 0] }, legB: { to: [-6, 0] }, extra: { skirt: 0.6, bloom: -20, pad: -12, curl: 0.4 } },
      { t: 14, ease: 'out', lean: -10, hip: [-1, -1], extra: { skirt: 0.3, bloom: -8, curl: 0.8 } },
    ],
  },
  hurt2: {
    dur: 14, keys: [
      { t: 0, ...STAND, headFrame: 'hurt', lean: 22, hip: [1, -3], head: [1, -1], armF: [10, 30], armB: [-40, 20], weapon: 0, extra: { skirt: 0.5, bloom: 18, pad: 10, curl: 0.6 } },
      { t: 14, ease: 'out', lean: 12, hip: [0, -2], extra: { skirt: 0.25, bloom: 8, curl: 0.9 } },
    ],
  },
  tumble: {
    loop: true, dur: 32, step: 4, keys: [
      { t: 0, ...AIR, headFrame: 'hurt', legF: [50, -60], legB: [-30, -40], armF: [140, 20], armB: [-130, -20], rot: 0, extra: { skirt: 1, bloom: -20, pad: 10, curl: 0.2, wave: 0 } },
      { t: 32, rot: -360, extra: { skirt: 1, bloom: -20, pad: 10, curl: 0.2, wave: 8 } },
    ],
  },
  shield: {
    dur: 6, keys: [
      { t: 0, ...STAND },
      { t: 6, ease: 'out', hip: [0, -3], lean: 10, armF: [60, 110], armB: [70, 90], weapon: 40, head: [0, -1], extra: { skirt: 0.35, bloom: 6, pad: -10, curl: 1.1 } },
    ],
  },
  ledge: {
    loop: true, dur: 48, step: 12, keys: [
      { t: 0, ...STAND, lean: 4, hip: [0, 0], armF: [172, 6], armB: [160, 14], weapon: -10, legF: [14, -22], legB: [-6, -14], head: [0, -1], extra: { skirt: 0.0, bloom: -6, pad: 4, curl: -0.9 } },
      { t: 24, ease: 'io', legF: [8, -16], legB: [-12, -10], extra: { skirt: 0.06, bloom: -2 } },
      { t: 48, ease: 'io', legF: [14, -22], legB: [-6, -14], extra: { skirt: 0.0, bloom: -6 } },
    ],
  },
  ledgeup: {
    dur: 24, keys: [
      { t: 0, ...STAND, lean: 4, armF: [172, 6], armB: [160, 14], weapon: -10, legF: [14, -22], legB: [-6, -14], extra: { skirt: 0, bloom: -6, curl: -0.9 } },
      { t: 11, ease: 'in', lean: 20, armF: [120, 60], armB: [110, 60], legF: [70, -100], legB: [30, -60], extra: { skirt: 0.6, bloom: 10, curl: 0.5 } },
      { t: 12, ease: 'step', hip: [0, -5], lean: 22, legF: { to: [4, 0] }, legB: { to: [-4, 0] }, armF: [20, 40], armB: [0, 40] },
      { t: 24, ease: 'out', ...STAND },
    ],
  },
  // Tuck into a leafy ball and tumble.
  roll: {
    dur: 24, keys: [
      { t: 0, ...STAND, hip: [0, -4], lean: 40, head: [1, -2], legF: [80, -120], legB: [60, -110], armF: [70, 110], armB: [50, 110], rot: 0, pivot: [0, 18], sy: 0.82, sx: 1.05, extra: { curl: 1.7, skirt: 1.1, pad: 20, bloom: 10 } },
      { t: 18, rot: 360 },
      { t: 24, ease: 'out', ...STAND, rot: 360, pivot: [0, 18], sx: 1, sy: 1 },
    ],
  },
  land: {
    dur: 8, keys: [
      { t: 0, ...STAND, hip: [0, -4], lean: 16, armF: [60, 30], armB: [-60, 30], sx: 1.1, sy: 0.9, extra: { skirt: 0.9, bloom: -16, pad: 10, curl: 0.8, puffy: 1.15 } },
      { t: 8, ease: 'out', ...STAND, sx: 1, sy: 1 },
    ],
  },
  grab: {
    dur: 34, keys: [
      { t: 0, ...STAND },
      { t: 5, ease: 'out', lean: -4, armF: [-40, 60], weapon: -40, extra: { curl: 0.3, wave: 0 } },
      { t: 9, ease: 'in', lean: 14, hip: [2, -1], armF: [88, 4], weapon: 2, legF: { to: [7, 0] }, extra: { curl: 0, wave: 4, skirt: 0.3 } },
      { t: 14, armF: [90, 4], extra: { curl: 0, wave: 6 } },
      { t: 22, ease: 'io', armF: [60, 40], weapon: 20, lean: 8, extra: { curl: 0.6 } },
      { t: 34, ease: 'io', ...STAND },
    ],
  },
  grabhold: {
    loop: true, dur: 24, step: 12, keys: [
      { t: 0, ...STAND, lean: 6, hip: [1, -1], armF: [80, 20], weapon: 60, armB: [40, 60], extra: { curl: 1.3, skirt: 0.15 } },
      { t: 12, armF: [82, 18], extra: { curl: 1.35 } },
      { t: 24, armF: [80, 20], extra: { curl: 1.3 } },
    ],
  },
  helpless: {
    loop: true, dur: 24, step: 6, keys: [
      { t: 0, ...AIR, headFrame: 'hurt', armF: [150, -20], armB: [-150, 20], legF: [15, -20], legB: [-15, -20], extra: { skirt: 0.9, bloom: -14, pad: 10, curl: 0.4, wave: 0 } },
      { t: 12, ease: 'io', armF: [158, -24], armB: [-158, 24], extra: { skirt: 1, bloom: -18, wave: 4 } },
      { t: 24, ease: 'io', armF: [150, -20], armB: [-150, 20], extra: { skirt: 0.9, bloom: -14, wave: 8 } },
    ],
  },
  win: {
    loop: true, dur: 48, step: 6, keys: [
      { t: 0, ...STAND, headFrame: 'smug', lean: -4, armF: [110, -10], weapon: -30, armB: [-20, 100], extra: { curl: 1.0, wave: 0, bloom: -6, skirt: 0.2, pad: -4 } },
      { t: 24, ease: 'io', hip: [0, 1], armF: [118, -14], extra: { curl: 1.2, wave: 4, bloom: 6, skirt: 0.35, pad: 4 } },
      { t: 48, ease: 'io', hip: [0, 0], armF: [110, -10], extra: { curl: 1.0, wave: 8, bloom: -6, skirt: 0.2, pad: -4 } },
    ],
  },
  lose: {
    loop: true, dur: 48, step: 8, keys: [
      { t: 0, ...STAND, headFrame: 'hurt', lean: 14, hip: [0, -2], head: [1, -1], armF: [10, 20], armB: [-10, 20], extra: { curl: 1.4, bloom: 24, puffy: 0.6, skirt: 0, pad: -12 } },
      { t: 24, ease: 'io', hip: [0, -3], extra: { bloom: 28, puffy: 0.55 } },
      { t: 48, ease: 'io', hip: [0, -2], extra: { bloom: 24, puffy: 0.6 } },
    ],
  },
  taunt: {
    dur: 70, keys: [
      { t: 0, ...STAND },
      { t: 8, ease: 'out', headFrame: 'blink', lean: -4, armF: [85, 0], weapon: -30, armB: [-20, 110], extra: { curl: 1.5, wave: 0 } },
      { t: 20, ease: 'io', headFrame: 'smug', armF: [92, -4], extra: { curl: 0.6, wave: 4, bloom: 6, skirt: 0.25 } },
      { t: 32, ease: 'io', armF: [85, 0], extra: { curl: 1.5, wave: 8, bloom: -6, skirt: 0.1 } },
      { t: 44, ease: 'io', armF: [92, -4], extra: { curl: 0.6, wave: 12, bloom: 6, skirt: 0.25 } },
      { t: 56, ease: 'io', armF: [85, 0], extra: { curl: 1.5, wave: 16, bloom: 0 } },
      { t: 70, ease: 'io', ...STAND },
    ],
  },
  entrance: {
    dur: 44, keys: [
      { t: 0, ...STAND, hip: [0, -9], lean: 20, sx: 1.2, sy: 0.5, armF: [10, 10], armB: [-10, 10], extra: { skirt: 0.9, bloom: 0, puffy: 0.3, curl: 1.6 } },
      { t: 16, ease: 'out', sx: 0.9, sy: 1.15, hip: [0, 0], lean: 0, extra: { skirt: 0.5, puffy: 1.2 } },
      { t: 26, ease: 'io', sx: 1, sy: 1, extra: { skirt: 0.2, puffy: 1 } },
      { t: 44, ease: 'io', ...STAND },
    ],
  },
};

// --- attack animations ------------------------------------------------------

Object.assign(anims, {
  jab: {
    dur: 18, keys: [
      { t: 0, ...STAND },
      { t: 3, ease: 'out', headFrame: 'atk', lean: -2, armF: [10, 90], weapon: 20, extra: { curl: 0.6 } },
      { t: 5, ease: 'in', lean: 12, hip: [2, -1], armF: [85, 5], weapon: 40, extra: { curl: 1.1 } },
      { t: 9, armF: [88, 2] },
      { t: 18, ease: 'io', ...STAND },
    ],
  },
  jab2: {
    dur: 26, keys: [
      { t: 0, ...STAND, headFrame: 'atk', lean: 12, hip: [2, -1], armF: [85, 5], weapon: 40, extra: { curl: 1.1 } },
      { t: 4, ease: 'out', lean: -4, armF: [150, 40], weapon: 40, extra: { curl: 0.3, wave: 0 } },
      { t: 7, ease: 'in', lean: 14, armF: [80, 10], weapon: 0, extra: { curl: 0, wave: 3 } },
      { t: 10, armF: [70, 10], weapon: -6, extra: { curl: 0.05, wave: 5 } },
      { t: 26, ease: 'io', ...STAND },
    ],
  },
  ftilt: {
    dur: 38, keys: [
      { t: 0, ...STAND },
      { t: 6, ease: 'out', headFrame: 'atk', lean: -10, hip: [-2, 0], armF: [-80, -10], weapon: -20, extra: { curl: 0.35, wave: 0, pad: -10, bloom: 10 } },
      { t: 10, ease: 'in', lean: 16, hip: [3, -2], armF: [86, 2], weapon: 2, legF: { to: [8, 0] }, extra: { curl: 0, wave: 3, pad: 10, bloom: -12, skirt: 0.35 } },
      { t: 13, armF: [90, 0], weapon: 4, extra: { wave: 6 } },
      { t: 20, ease: 'io', armF: [70, 20], weapon: 20, extra: { curl: 0.3, wave: 8 } },
      { t: 38, ease: 'io', ...STAND },
    ],
  },
  utilt: {
    dur: 36, keys: [
      { t: 0, ...STAND },
      { t: 5, ease: 'out', headFrame: 'atk', lean: 10, hip: [0, -2], armF: [60, 10], weapon: 10, extra: { curl: 0.3, wave: 0 } },
      { t: 9, ease: 'in', lean: -2, hip: [0, 0], armF: [150, 4], weapon: 6, extra: { curl: 0, wave: 3, bloom: 10 } },
      { t: 12, armF: [200, 4], weapon: 10, lean: -10, extra: { wave: 5, bloom: 16 } },
      { t: 16, armF: [230, 6], weapon: 14, extra: { wave: 7 } },
      { t: 36, ease: 'io', ...STAND },
    ],
  },
  dtilt: {
    dur: 32, keys: [
      { t: 0, ...STAND, hip: [0, -4], lean: 18, armF: [30, 40] },
      { t: 4, ease: 'out', headFrame: 'atk', armF: [-80, 0], weapon: 0, extra: { curl: -0.3, wave: 0, skirt: 0.3 } },
      { t: 8, ease: 'in', hip: [2, -5], lean: 26, armF: [72, 4], weapon: 6, legF: { to: [8, 0] }, extra: { curl: 0, wave: 3 } },
      { t: 11, armF: [78, 4], weapon: 8, extra: { wave: 6 } },
      { t: 32, ease: 'io', ...STAND },
    ],
  },
  dash: {
    dur: 40, keys: [
      { t: 0, ...STAND, headFrame: 'atk', lean: 20, hip: [0, -4], armF: [-60, 40], armB: [60, 60], extra: { curl: 1.3, skirt: 0.6 } },
      { t: 6, ease: 'in', lean: 30, hip: [3, -6], rot: 0, legF: [70, -120], legB: [60, -110], armF: [80, 110], armB: [70, 110], pivot: [0, 13], extra: { skirt: 1, curl: 1.6 } },
      { t: 22, rot: 360 },
      { t: 26, rot: 360, hip: [1, -3], lean: 14, legF: { to: [5, 0] }, legB: { to: [-5, 0] }, armF: [60, 40], armB: [-20, 40], extra: { skirt: 0.3, curl: 1 } },
      { t: 40, ease: 'io', ...STAND, rot: 360 },
    ],
  },
  fstrong: {
    dur: 52, keys: [
      { t: 0, ...STAND },
      { t: 9, ease: 'out', headFrame: 'atk', lean: -16, hip: [-3, -1], armF: [200, 20], weapon: -15, armB: [60, 40], extra: { curl: 0.15, wave: 0, bloom: 18, pad: -14, skirt: 0.3 } },
      { t: 12, armF: [215, 10], extra: { wave: 2 } },
      { t: 15, ease: 'in', lean: 22, hip: [5, -3], armF: [80, 2], weapon: 2, armB: [-60, 40], legF: { to: [10, 0] }, legB: { to: [-6, 0] }, extra: { curl: 0, wave: 5, bloom: -18, pad: 14, skirt: 0.6 } },
      { t: 18, armF: [92, 0], weapon: 2, extra: { wave: 8 } },
      { t: 28, lean: 20, armF: [86, 6], extra: { wave: 10 } },
      { t: 56, ease: 'io', ...STAND },
    ],
  },
  ustrong: {
    dur: 50, keys: [
      { t: 0, ...STAND },
      { t: 8, ease: 'out', headFrame: 'atk', hip: [0, -4], lean: 14, armF: [140, 30], armB: [-150, 20], weapon: 20, legF: [60, -60], extra: { curl: 1.4, bloom: 10, skirt: 0.4 } },
      { t: 13, ease: 'in', hip: [1, -6], lean: 20, armF: [40, 60], armB: [-40, 60], legF: { to: [8, 0] }, extra: { curl: 1.2, bloom: -14, skirt: 0.7 } },
      { t: 20, hip: [1, -5], lean: 18, extra: { skirt: 0.5 } },
      { t: 50, ease: 'io', ...STAND },
    ],
  },
  dstrong: {
    dur: 52, keys: [
      { t: 0, ...STAND },
      { t: 8, ease: 'out', headFrame: 'atk', hip: [0, -5], lean: 6, armF: [160, 30], weapon: 10, extra: { curl: 0.4, wave: 0, skirt: 0.4 } },
      { t: 11, ease: 'in', hip: [1, -6], lean: 20, armF: [70, 4], weapon: 8, legF: { to: [8, 0] }, extra: { curl: 0, wave: 3, skirt: 0.7 } },
      { t: 15, armF: [80, 2], extra: { wave: 6 } },
      { t: 17, armF: [190, 4], weapon: 0, lean: 2, extra: { wave: 8, curl: 0.1 } },
      { t: 20, ease: 'in', headFlip: true, lean: -12, armF: [286, -2], weapon: -6, hip: [-1, -6], extra: { wave: 9, skirt: 0.9, bloom: 12, curl: 0 } },
      { t: 24, armF: [278, -2], extra: { wave: 11 } },
      { t: 36, headFlip: false, extra: { curl: 0.4 } },
      { t: 52, ease: 'io', ...STAND },
    ],
  },
  nair: {
    dur: 36, keys: [
      { t: 0, ...AIR, headFrame: 'atk', legF: [70, -100], legB: [50, -90], armF: [100, 40], armB: [-100, 40], extra: { skirt: 0.6, curl: 1.4, pad: 10 } },
      { t: 6, rot: 0, extra: { skirt: 1.2 } },
      { t: 24, rot: -360, extra: { skirt: 1.25, pad: 20 } },
      { t: 36, ease: 'io', ...AIR, rot: -360 },
    ],
  },
  fair: {
    dur: 36, keys: [
      { t: 0, ...AIR },
      { t: 6, ease: 'out', headFrame: 'atk', lean: -10, armF: [170, 20], weapon: 10, extra: { curl: 0.2, wave: 0, bloom: 12 } },
      { t: 9, ease: 'in', lean: 16, armF: [80, 4], weapon: 2, extra: { curl: 0, wave: 4, bloom: -14 } },
      { t: 12, armF: [50, 4], weapon: 2, extra: { wave: 7 } },
      { t: 18, armF: [40, 10], extra: { wave: 9 } },
      { t: 36, ease: 'io', ...AIR },
    ],
  },
  bair: {
    dur: 34, keys: [
      { t: 0, ...AIR },
      { t: 6, ease: 'out', headFrame: 'atk', headFlip: true, lean: 10, armF: [60, 20], weapon: 10, extra: { curl: 0.2, wave: 0 } },
      { t: 9, ease: 'in', lean: -14, armF: [-88, -2], weapon: -2, legF: [50, -40], extra: { curl: 0, wave: 4, bloom: 14, skirt: 0.9 } },
      { t: 14, armF: [-92, 0], extra: { wave: 7 } },
      { t: 22, headFlip: false, extra: { curl: 0.3 } },
      { t: 34, ease: 'io', ...AIR },
    ],
  },
  uair: {
    dur: 34, keys: [
      { t: 0, ...AIR },
      { t: 5, ease: 'out', headFrame: 'atk', armF: [-60, 20], weapon: 0, extra: { curl: 0.1, wave: 0 } },
      { t: 8, ease: 'in', armF: [-160, 4], weapon: 0, lean: 4, extra: { curl: 0, wave: 3 } },
      { t: 12, armF: [-200, 4], extra: { wave: 6 } },
      { t: 15, armF: [-250, 4], extra: { wave: 8 } },
      { t: 34, ease: 'io', ...AIR },
    ],
  },
  dair: {
    dur: 44, keys: [
      { t: 0, ...AIR },
      { t: 8, ease: 'out', headFrame: 'atk', hip: [0, 3], lean: 30, legF: [100, -140], legB: [80, -130], armF: [60, 120], armB: [50, 120], extra: { skirt: 1.3, pad: 30, curl: 1.8, bloom: 10, puffy: 0.6 } },
      { t: 11, ease: 'in', lean: 10, rot: 0, pivot: [0, 18], sx: 1.05, sy: 0.95, legF: [30, -40], legB: [-20, -40], extra: { skirt: 1.4, pad: 40, puffy: 1.25 } },
      { t: 24, rot: 360, extra: { skirt: 1.3 } },
      { t: 30, ease: 'out', rot: 360 },
      { t: 44, ease: 'io', ...AIR, rot: 360, sx: 1, sy: 1 },
    ],
  },

  nspecial: {
    dur: 32, keys: [
      { t: 0, ...STAND },
      { t: 7, ease: 'out', headFrame: 'atk', lean: -16, head: [-1, 1], hip: [-1, 0], armB: [-60, 60], extra: { bloom: 16, puffy: 1.2 } },
      { t: 10, ease: 'in', headFrame: 'spit', lean: 18, head: [2, -1], hip: [2, -1], armF: [60, 40], extra: { bloom: -16, puffy: 0.9 } },
      { t: 17, lean: 14 },
      { t: 32, ease: 'io', ...STAND },
    ],
  },
  sspecial: {
    dur: 48, keys: [
      { t: 0, ...STAND },
      { t: 10, ease: 'out', headFrame: 'atk', lean: -14, hip: [-3, -1], armF: [-120, 30], weapon: -30, legF: { to: [6, 0] }, extra: { curl: 1.6, bloom: 14, pad: -14 } },
      { t: 13, ease: 'in', lean: 18, hip: [4, -2], armF: [88, 0], weapon: 0, legF: { to: [10, 0] }, legB: { to: [-6, 0] }, extra: { curl: 0, wave: 6, bloom: -18, pad: 14, skirt: 0.6 } },
      { t: 20, armF: [90, 0], extra: { wave: 12 } },
      { t: 30, ease: 'io', lean: 10, armF: [60, 30], extra: { curl: 0.5 } },
      { t: 48, ease: 'io', ...STAND },
    ],
  },
  uspecial: {
    dur: 96, keys: [
      { t: 0, ...STAND, headFrame: 'atk', hip: [0, -5], lean: 12, armB: [100, 60], extra: { puff: 0.2, skirt: 0.4 } },
      { t: 8, ease: 'out', hip: [0, 1], lean: -2, armB: [175, 0], armF: [40, 50], legF: [10, -20], legB: [-10, -10], extra: { puff: 1, skirt: 0.9, bloom: -8 } },
      { t: 30, ease: 'io', legF: [20, -30], legB: [-5, -20], extra: { skirt: 0.7, bloom: 6, curl: 0.9 } },
      { t: 52, ease: 'io', legF: [5, -10], legB: [-15, -10], extra: { skirt: 0.9, bloom: -6, curl: 1.1 } },
      { t: 74, ease: 'io', legF: [20, -30], legB: [-5, -20], extra: { skirt: 0.7, bloom: 6, curl: 0.9 } },
      { t: 86, ease: 'io', extra: { puff: 0.8 } },
      { t: 96, ease: 'in', ...AIR, headFrame: 'hurt', armB: [-100, 30], extra: { puff: 0, skirt: 0.9 } },
    ],
  },
  dspecial: {
    dur: 42, keys: [
      { t: 0, ...STAND },
      { t: 8, ease: 'out', headFrame: 'atk', hip: [0, -4], lean: 18, armF: [20, 90], armB: [20, 90], extra: { bloom: 0, puffy: 0.6, skirt: 0.0, curl: 1.4 } },
      { t: 13, ease: 'in', headFrame: 'smug', hip: [0, 1], lean: -6, armF: [125, 0], weapon: 10, armB: [-140, 20], extra: { puffy: 1.45, skirt: 1.0, pad: 24, curl: -0.6, wave: 4 } },
      { t: 24, extra: { puffy: 1.35, skirt: 0.8, wave: 9 } },
      { t: 42, ease: 'io', ...STAND },
    ],
  },
  throwf: {
    dur: 32, keys: [
      { t: 0, ...STAND, lean: 6, armF: [80, 20], weapon: 60, extra: { curl: 1.3 } },
      { t: 8, ease: 'out', lean: -14, hip: [-2, 0], armF: [-40, 30], weapon: 20, extra: { curl: 0.6 } },
      { t: 12, ease: 'in', lean: 22, hip: [3, -2], armF: [100, 4], weapon: 4, legF: { to: [8, 0] }, extra: { curl: 0, wave: 4 } },
      { t: 20, armF: [110, 4], extra: { wave: 7 } },
      { t: 32, ease: 'io', ...STAND },
    ],
  },
  throwb: {
    dur: 34, keys: [
      { t: 0, ...STAND, lean: 6, armF: [80, 20], weapon: 60, extra: { curl: 1.3 } },
      { t: 6, ease: 'out', lean: 14, armF: [120, 20], weapon: 30, extra: { curl: 0.5 } },
      { t: 12, ease: 'in', lean: -20, hip: [-3, -1], headFlip: true, armF: [-110, 10], weapon: 0, extra: { curl: 0, wave: 4, bloom: 14 } },
      { t: 20, armF: [-120, 10], extra: { wave: 8 } },
      { t: 24, headFlip: false },
      { t: 34, ease: 'io', ...STAND },
    ],
  },
  throwu: {
    dur: 32, keys: [
      { t: 0, ...STAND, lean: 6, armF: [80, 20], weapon: 60, extra: { curl: 1.3 } },
      { t: 7, ease: 'out', hip: [0, -4], lean: 14, armF: [40, 30], weapon: 30, extra: { curl: 0.7 } },
      { t: 11, ease: 'in', hip: [0, 1], lean: -6, armF: [176, 4], weapon: 4, extra: { curl: 0, wave: 4, bloom: -10 } },
      { t: 20, armF: [180, 4], extra: { wave: 8 } },
      { t: 32, ease: 'io', ...STAND },
    ],
  },
  throwd: {
    dur: 34, keys: [
      { t: 0, ...STAND, lean: 6, armF: [80, 20], weapon: 60, extra: { curl: 1.3 } },
      { t: 7, ease: 'out', lean: -6, hip: [0, 1], armF: [160, 20], weapon: 30, extra: { curl: 0.6 } },
      { t: 12, ease: 'in', lean: 30, hip: [2, -5], armF: [40, 10], weapon: 10, extra: { curl: 0.3, skirt: 0.6 } },
      { t: 20, lean: 26 },
      { t: 34, ease: 'io', ...STAND },
    ],
  },
});

// ---------------------------------------------------------------------------
// Garden helpers

// All of a fighter's planted seeds (sprouts and grown snapvines), oldest first.
function garden(f, w) {
  const out = [];
  if (!f || !w) return out;
  for (const p of w.projectiles) {
    if (!p.dead && p.owner === f.id && p.name === 'seed' && p.data.planted) out.push(p);
  }
  out.sort((a, b) => a.data.plantedAt - b.data.plantedAt);
  return out;
}
const GROW = 60;          // frames from planting to a grown snapvine
const VINE_LIFE = 720;    // frames a planted seed lives
const grown = (p, w) => p.data.planted && w.frame - p.data.plantedAt >= GROW;

function emitFx(w, p, name, extra = {}) {
  w.emit({ type: 'fx', name: 'thistle:' + name, x: p.x, y: p.y, dir: p.facing || 1, owner: p.owner, ...extra });
}

const PLANT = { element: 'plant' };
const POISON = (dur) => ({ element: 'plant', effect: { type: 'poison', dur } });
const TRAIL = (start, end) => ({ tip: 'wTip', base: 'wMid', col: 'n', start, end });

// ---------------------------------------------------------------------------
// Moves

const moves = {
  jab: {
    anim: 'jab', total: 18, sfx: { 4: 'swingS' },
    next: { from: 9, move: 'jab2' },
    hitboxes: [
      { start: 5, end: 7, at: 'handF', off: [2, 0], r: 5, dmg: 3, angle: 70, bkb: 1.6, kbg: 0.4, ...PLANT },
      { start: 5, end: 7, at: 'elF', r: 4, dmg: 3, angle: 70, bkb: 1.6, kbg: 0.4 },
    ],
  },
  jab2: {
    anim: 'jab2', total: 26, sfx: { 6: 'swingM' }, trail: TRAIL(5, 12),
    hitboxes: [
      { start: 7, end: 10, at: 'wTip', r: 6, dmg: 5, angle: 45, bkb: 2.8, kbg: 1.5, ...PLANT },
      { start: 7, end: 10, at: 'wMid', r: 5, dmg: 4, angle: 50, bkb: 2.6, kbg: 1.2, ...PLANT },
    ],
  },
  ftilt: {
    anim: 'ftilt', total: 35, sfx: { 8: 'swingM' }, trail: TRAIL(8, 15),
    hitboxes: [
      { start: 10, end: 12, at: 'wTip', r: 7, dmg: 11, angle: 36, bkb: 2.8, kbg: 2.5, ...PLANT },
      { start: 10, end: 12, at: 'wMid', r: 6, dmg: 8, angle: 40, bkb: 2.5, kbg: 1.8 },
      { start: 10, end: 12, at: 'handF', r: 6, dmg: 7, angle: 40, bkb: 2.4, kbg: 1.6 },
    ],
  },
  utilt: {
    anim: 'utilt', total: 36, sfx: { 7: 'swingM' }, trail: TRAIL(7, 16),
    hitboxes: [
      { start: 9, end: 15, at: 'wTip', r: 7, dmg: 9, angle: 84, bkb: 2.9, kbg: 2.2, ...PLANT },
      { start: 9, end: 15, at: 'wMid', r: 6, dmg: 7, angle: 88, bkb: 2.7, kbg: 1.9 },
    ],
  },
  dtilt: {
    anim: 'dtilt', total: 32, sfx: { 6: 'swingS' }, trail: TRAIL(6, 12),
    hitboxes: [
      { start: 8, end: 11, at: 'wTip', r: 6, dmg: 7, angle: 25, bkb: 2.6, kbg: 1.6, ...POISON(120) },
      { start: 8, end: 11, at: 'wMid', r: 5, dmg: 5, angle: 70, bkb: 2.4, kbg: 1.4 },
    ],
  },
  dash: {
    anim: 'dash', total: 40, sfx: { 6: 'whoosh' }, friction: 0.35,
    vel: [{ f: 1, vx: 2.6 }, { from: 6, to: 20, vx: 3.0 }],
    hitboxes: [
      { start: 7, end: 12, at: 'chest', r: 11, dmg: 9, angle: 48, bkb: 3.0, kbg: 2.1, ...PLANT },
      { start: 13, end: 20, at: 'chest', r: 10, dmg: 6, angle: 60, bkb: 2.6, kbg: 1.6, ...PLANT },
    ],
  },
  fstrong: {
    anim: 'fstrong', total: 52, charge: { frame: 9, max: 60, mult: 0.4 }, sfx: { 12: 'swingL' }, trail: TRAIL(13, 20),
    events: { 16: (f) => { f.fx('thistle:crack', { x: 46, y: 18 }); f.sfx('zap', 0.4); } },
    hitboxes: [
      { start: 15, end: 18, at: 'wTip', r: 8, dmg: 17, angle: 38, bkb: 3.4, kbg: 6.3, ...PLANT, sfx: 'hitSlashL' },
      { start: 15, end: 18, at: 'wMid', r: 7, dmg: 15, angle: 40, bkb: 3.3, kbg: 6.0 },
      { start: 15, end: 17, at: 'handF', r: 6, dmg: 13, angle: 42, bkb: 3.2, kbg: 5.5 },
    ],
  },
  ustrong: {
    anim: 'ustrong', total: 50, charge: { frame: 8, max: 60, mult: 0.4 }, sfx: { 12: 'thud' },
    events: { 13: (f) => { f.fx('thistle:spike', { x: 26, y: 0 }); f.fx('dust', { x: 26, y: 0 }); f.sfx('rocks', 0.7); } },
    hitboxes: [
      { start: 14, end: 16, x: 26, y: 8, r: 9, dmg: 16, angle: 86, bkb: 3.3, kbg: 5.8, ...PLANT },
      { start: 16, end: 21, x: 26, y: 26, r: 8, dmg: 13, angle: 88, bkb: 3.2, kbg: 5.2, ...PLANT },
    ],
  },
  dstrong: {
    anim: 'dstrong', total: 52, charge: { frame: 8, max: 60, mult: 0.4 }, sfx: { 10: 'swingM', 18: 'swingL' }, trail: TRAIL(10, 26),
    hitboxes: [
      { start: 12, end: 15, at: 'wTip', r: 7, dmg: 14, angle: 28, bkb: 3.2, kbg: 5.2, ...PLANT },
      { start: 12, end: 15, at: 'wMid', r: 6, dmg: 13, angle: 30, bkb: 3.2, kbg: 5.3 },
      { start: 20, end: 23, at: 'wTip', r: 7, dmg: 15, angle: 150, bkb: 3.3, kbg: 5.5, ...PLANT },
      { start: 20, end: 23, at: 'wMid', r: 6, dmg: 13, angle: 150, bkb: 3.2, kbg: 5.4 },
    ],
  },

  nair: {
    anim: 'nair', total: 33, landLag: 7, autocancel: [4, 28], sfx: { 6: 'whoosh', 14: 'swingS' },
    hitboxes: [
      { start: 7, end: 13, at: 'hip', r: 13, dmg: 5, angle: 60, bkb: 2.0, kbg: 0.8, group: 0, ...PLANT },
      { start: 15, end: 22, at: 'hip', r: 14, dmg: 8, angle: 45, bkb: 2.9, kbg: 2.7, group: 1, dir: 'away', ...PLANT },
    ],
  },
  fair: {
    anim: 'fair', total: 32, landLag: 10, autocancel: [4, 24], sfx: { 7: 'swingM' }, trail: TRAIL(7, 14),
    hitboxes: [
      { start: 9, end: 12, at: 'wTip', r: 7, dmg: 12, angle: 40, bkb: 2.9, kbg: 3.5, ...PLANT },
      { start: 9, end: 12, at: 'wMid', r: 6, dmg: 9, angle: 45, bkb: 2.7, kbg: 2.5 },
    ],
  },
  bair: {
    anim: 'bair', total: 32, landLag: 10, autocancel: [4, 22], sfx: { 7: 'swingL' }, trail: TRAIL(7, 15),
    hitboxes: [
      { start: 9, end: 13, at: 'wTip', r: 7, dmg: 12, angle: 145, bkb: 3.0, kbg: 4.5, ...PLANT },
      { start: 9, end: 13, at: 'wMid', r: 6, dmg: 10, angle: 145, bkb: 2.9, kbg: 3.8 },
    ],
  },
  uair: {
    anim: 'uair', total: 30, landLag: 7, autocancel: [3, 22], sfx: { 6: 'swingM' }, trail: TRAIL(6, 16),
    hitboxes: [
      { start: 8, end: 15, at: 'wTip', r: 7, dmg: 10, angle: 82, bkb: 2.8, kbg: 3.4, ...PLANT },
      { start: 8, end: 15, at: 'wMid', r: 6, dmg: 8, angle: 84, bkb: 2.5, kbg: 2.0 },
    ],
  },
  dair: {
    anim: 'dair', total: 40, landLag: 14, autocancel: [5, 34], sfx: { 9: 'swingM' },
    events: { 11: (f) => f.fx('thistle:thorns', { x: 0, y: 12 }) },
    // Curl up and hang for a beat, then drop as a spiked ball.
    onFrame: (f, w, t) => {
      if (t < 11) { f.fastfall = false; f.vy = Math.min(f.vy, t < 6 ? 0.6 : 1.2); }
      else if (t === 11) f.vy = Math.max(f.vy, 3.6);
    },
    hitboxes: [
      { start: 11, end: 13, at: 'hip', off: [0, -12], r: 10, dmg: 11, angle: 275, bkb: 2.4, kbg: 3.8, ...POISON(160) },
      { start: 11, end: 24, at: 'hip', off: [0, -4], r: 12, dmg: 7, angle: 60, bkb: 2.5, kbg: 2.0, ...POISON(100) },
    ],
  },

  grab: {
    anim: 'grab', total: 34, grab: { start: 9, end: 13, x: 30, y: 18, r: 8 },
  },
  fthrow: {
    anim: 'throwf', total: 32, sfx: { 11: 'swingL' },
    throw: { release: 13, dmg: 8, angle: 35, bkb: 4.4, kbg: 2.6, element: 'plant' },
  },
  bthrow: {
    anim: 'throwb', total: 34, sfx: { 11: 'swingL' },
    throw: { release: 13, dmg: 10, angle: 140, bkb: 4.5, kbg: 2.9, element: 'plant' },
  },
  uthrow: {
    anim: 'throwu', total: 32, sfx: { 10: 'swingM' },
    throw: { release: 12, dmg: 7, angle: 88, bkb: 4.6, kbg: 2.3, element: 'plant' },
  },
  // Down throw: slams the foe into the dirt and leaves a seed planted at their feet.
  dthrow: {
    anim: 'throwd', total: 34, sfx: { 12: 'thud' },
    throw: {
      release: 13, dmg: 6, angle: 72, bkb: 3.8, kbg: 1.7, element: 'plant',
      onRelease(f, t, w) {
        if (!f || !f.ground || !w) return;
        const p = f.shoot('seed', { x: 14, y: 2, vx: 0, vy: 0 });
        if (p) { p.vy = 1; p.data.quiet = true; }
      },
    },
  },

  // SEED SPIT — lob a seed that plants itself wherever it lands.
  nspecial: {
    anim: 'nspecial', total: 32, sfx: { 10: 'shoot' },
    events: {
      10: (f) => {
        const fwd = f.inp ? f.inp.x * f.facing : 0;
        const vx = 2.5 + (fwd > 0.3 ? 1.3 : fwd < -0.3 ? -1.2 : 0);
        const h = f.jointPos('head');
        f.world.spawn(f, 'seed', { x: h[0] + f.facing * 6, y: h[1] + 3, vx: vx * f.facing + f.vx * 0.3, vy: f.ground ? -4.4 : -2.6, facing: f.facing });
        f.fx('thistle:pollen', { x: 10, y: 24 });
      },
    },
    ai: { type: 'trap', range: [120, 210] },
  },

  // VINE LASH — a very long whip crack; in the air the tip tethers to ledges.
  sspecial: {
    anim: 'sspecial', total: 42, limit: 1, friction: 0.6, noDrift: true, ledgeSnap: 26,
    gravity: (mf) => (mf < 10 ? 0.25 : mf < 26 ? 0 : 0.8), sfx: { 12: 'swingL', 14: 'zap' },
    onStart: (f) => { if (!f.ground) { f.vy = Math.min(f.vy, 1); f.vx *= 0.6; } },
    onFrame: (f, w, t) => {
      const md = f.moveData;
      if (t === 14) f.fx('thistle:crack', { x: 92, y: 22 });
      if (md.latch) { reel(f, w, md); return; }
      if (!f.ground && t >= 13 && t <= 19) {
        const l = findLedge(f, w);
        if (l) { md.latch = l; md.latchT = t; f.sfx('grab', 0.7); }
      }
    },
    hitboxes: [
      { start: 13, end: 16, x: 22, y: 22, r: 6, dmg: 5, angle: 45, bkb: 2.4, kbg: 1.6, group: 0 },
      { start: 13, end: 16, x: 36, y: 22, r: 6, dmg: 5, angle: 45, bkb: 2.4, kbg: 1.6, group: 0 },
      { start: 14, end: 17, x: 50, y: 22, r: 6, dmg: 6, angle: 42, bkb: 2.5, kbg: 1.9, group: 0 },
      { start: 14, end: 17, x: 64, y: 22, r: 6, dmg: 6, angle: 42, bkb: 2.5, kbg: 1.9, group: 0 },
      { start: 15, end: 18, x: 77, y: 22, r: 7, dmg: 8, angle: 40, bkb: 2.8, kbg: 2.8, group: 0, ...PLANT },
      { start: 15, end: 18, x: 90, y: 22, r: 8, dmg: 13, angle: 38, bkb: 3.2, kbg: 4.4, group: 0, ...PLANT, sfx: 'hitSlashL' },
    ],
    ai: { type: 'projectile', range: [55, 95], recovery: 'side' },
  },

  // DANDELION DRIFT — float upward under a dandelion puff, steering freely.
  uspecial: {
    anim: 'uspecial', total: 96, limit: 1, helpless: true, ledgeSnap: 10, noDrift: true, gravity: 0,
    sfx: { 6: 'whoosh' },
    onStart: (f) => { f.vy = Math.min(f.vy, 0); f.fastfall = false; },
    onFrame: (f, w, t) => {
      if (t < 6) { f.vy = approach(f.vy, 0.5, 0.5); f.vx *= 0.9; return; }
      if (t === 6) { f.vy = -4.2; f.leaveGround(); f.fx('thistle:pollen', { x: 0, y: 40 }); }
      if (t > 6 && t < 86) {
        f.vy = approach(f.vy, -1.9, 0.18);
        f.vx = approach(f.vx, (f.inp ? f.inp.x : 0) * 2.3, 0.22);
        if (t % 9 === 0) f.fx('thistle:fluff', { x: -2 + (t % 18 ? 4 : -2), y: 46, extra: { vx: -f.facing * 0.3, vy: 0.5, life: 40 } });
        if (t > 20 && f.down) { f.endMove(); return; }
      } else if (t >= 86) {
        f.vy = approach(f.vy, 2, 0.25);
        f.vx = approach(f.vx, (f.inp ? f.inp.x : 0) * 1.5, 0.1);
      }
    },
    onLand: (f) => { if (f.mf > 10) { f.endMove(); return false; } return true; },
    hitboxes: [
      { start: 7, end: 84, at: 'handB', off: [1, 9], r: 10, dmg: 1.5, angle: 90, fixed: 2.2, rehit: 14, element: 'plant', selfLag: 0, hitlag: 0.5 },
    ],
    ai: { type: 'recovery' },
  },

  // FULL BLOOM — every planted seed bursts into thorns; otherwise a pollen puff.
  dspecial: {
    anim: 'dspecial', total: 42, sfx: { 6: 'charge' },
    onStart: (f, w) => { f.charge = garden(f, w).length ? 0 : 1; },
    events: {
      13: (f, w) => {
        const g = garden(f, w);
        if (!g.length) {
          f.fx('thistle:pollencloud', { x: 0, y: 18 }); f.sfx('whoosh', 0.6);
          return;
        }
        f.sfx('explode', 0.8);
        for (const p of g) {
          const big = grown(p, w);
          w.burst(f, {
            x: p.x, y: p.y - 10, r: big ? 22 : 15, dmg: big ? 12 : 7, angle: 80,
            bkb: big ? 3.4 : 2.8, kbg: big ? 4.6 : 2.4, element: 'plant',
            effect: { type: 'poison', dur: big ? 180 : 100 },
          });
          emitFx(w, p, big ? 'bloomburst' : 'bloomsmall', { y: p.y - 8 });
          p.data.burst = true;
          p.kill();
        }
      },
    },
    hitboxes: [
      { start: 13, end: 18, at: 'chest', r: 17, dmg: 3, angle: 70, bkb: 1.6, kbg: 0.6, minCharge: 1, dir: 'away', ...POISON(120) },
    ],
    ai: { type: 'attack' },
  },
};

// Vine Lash tether: the first ledge (facing Thistle) the lash passes near.
function findLedge(f, w) {
  if (!w || !w.stage || !w.stage.ledges) return null;
  const h = f.jointPos('handF');
  const tx = f.x + f.facing * 96, ty = f.y - 22;
  for (const l of w.stage.ledges) {
    if (l.side !== -f.facing) continue;
    if (l.user && l.user !== f && l.user.state === 'ledge') continue;
    // segment-to-point distance
    const dx = tx - h[0], dy = ty - h[1];
    const L2 = dx * dx + dy * dy || 1;
    let u = ((l.x - h[0]) * dx + (l.y - h[1]) * dy) / L2;
    u = Math.max(0, Math.min(1, u));
    const d = Math.hypot(l.x - (h[0] + dx * u), l.y - (h[1] + dy * u));
    if (d <= 24) return l;
  }
  return null;
}

function reel(f, w, md) {
  const l = md.latch;
  if (!l || (l.user && l.user !== f && l.user.state === 'ledge')) { md.latch = null; return; }
  const tx = l.x + l.side * 8, ty = l.y + 26;
  const dx = tx - f.x, dy = ty - f.y, d = Math.hypot(dx, dy);
  if (d < 12 || f.mf - md.latchT > 34) {
    md.latch = null;
    if (d < 30 && f.tryLedge(true)) return;
    f.vx *= 0.3; f.vy = Math.min(f.vy, 0);
    return;
  }
  const sp = Math.min(7, 2 + (f.mf - md.latchT) * 0.8);
  f.vx = (dx / d) * sp; f.vy = (dy / d) * sp;
}

// ---------------------------------------------------------------------------
// Projectiles

const SEED_HIT = { dmg: 3, angle: 60, bkb: 1.6, kbg: 0.5, element: 'plant', r: 5 };
const VINE_HIT = { dmg: 5, angle: 90, bkb: 0, kbg: 0, element: 'plant', effect: { type: 'root', dur: 50 }, r: 10, sfx: 'hitSlash' };

const projectiles = {
  seed: {
    r: 3, life: 240, hp: 1, gravity: 0.2, maxFall: 5, collide: 'stick',
    data: { planted: false, plantedAt: 0 },
    hit: (p) => {
      if (!p.data.planted) return SEED_HIT;
      return p.world && grown(p, p.world) ? VINE_HIT : null;
    },
    onGround(p, w) {
      if (p.data.planted) return false;
      p.data.planted = true;
      p.data.plantedAt = w.frame;
      p.life = p.age + VINE_LIFE;
      p.vx = 0;
      // Two at a time: planting a third withers the oldest.
      const owner = p.ownerFighter;
      if (owner) {
        const g = garden(owner, w).filter((q) => q !== p);
        while (g.length >= 2) {
          const old = g.shift();
          emitFx(w, old, 'wither');
          old.kill();
        }
      }
      emitFx(w, p, 'sprout');
      if (!p.data.quiet) w.emit({ type: 'sfx', name: 'ping', x: p.x, vol: 0.4 });
      return false;
    },
    onWall(p) { p.x -= p.vx; p.vx = 0; return true; },
    onFrame(p, w) {
      if (p.data.planted) {
        const owner = p.ownerFighter;
        if (!owner || owner.char.id !== 'thistle') { p.kill(); return; }
        if (w.frame - p.data.plantedAt === GROW) {
          emitFx(w, p, 'grow');
          w.emit({ type: 'sfx', name: 'ping', x: p.x, vol: 0.3 });
        }
      }
    },
    onHit(p, t, w, res) {
      if (!p.data.planted || !t) return;
      if (res === 'hit' || res === 'armor') {
        t.applyEffect('poison', 150, p.ownerFighter);
        if (!t.ground) t.vy = Math.max(t.vy, 2.5);
      }
    },
    onDeath(p, w, why) {
      if (p.data.burst) return;
      if (p.data.planted) emitFx(w, p, 'wither');
      else if (why === 'hit') w.emit({ type: 'fx', name: 'leaf', x: p.x, y: p.y, dir: 1 });
    },
    blinkOut: 60,
    // 0-1 flight, 2 sprout, 3 growing, 4-5 grown snapvine
    frame(p) {
      const w = p.world;
      if (!p.data.planted) return Math.floor(p.age / 6) % 2;
      const a = (w ? w.frame : 0) - p.data.plantedAt;
      if (a < GROW - 14) return 2;
      if (a < GROW) return 3;
      return 4 + (Math.floor(a / 20) % 2);
    },
    sprite: {
      size: [22, 30], frames: 6, fps: 8, origin: [11, 25], outline: 'o',
      draw(L, i) {
        if (i < 2) {
          // thistle seed: brown kernel with a white pappus tuft
          L.ellipse(0, 0, 1.6, 1.2, 't'); L.px(-1, 0, 'u');
          const s = i ? 1 : -1;
          L.line(-1, 1, -4, 4 + s, 'w', 1); L.line(0, 1, -1, 5, 'w', 1); L.line(1, 1, 3, 4 - s, 'w', 1);
          L.px(-4, 5 + s, 'w'); L.px(3, 5 - s, 'w');
          return;
        }
        if (i === 2) {
          // sprout: two little leaves on a stub
          L.line(0, 0, 0, 3, 'm', 1);
          L.ellipse(-2, 4, 2, 1, 'n'); L.ellipse(2, 4, 2, 1, 'm');
          L.px(-1, 0, 'T'); L.px(1, 0, 'T'); L.px(0, 0, 'T');
          return;
        }
        if (i === 3) {
          // growing: curled tendril unfurling
          L.line(0, 0, 0, 6, 'm', 2);
          L.line(0, 6, 2, 9, 'm', 1); L.px(3, 9, 'm'); L.px(3, 8, 'm');
          L.ellipse(-3, 3, 2, 1, 'n'); L.ellipse(3, 2, 2, 1, 'm');
          L.px(1, 4, 't'); L.px(-1, 7, 't');
          L.px(-1, 0, 'T'); L.px(1, 0, 'T');
          return;
        }
        // grown snapvine: a thorny coiled stalk crowned with a spiky bud
        const sw = i === 4 ? 0 : 1;
        // roots
        L.line(-3, 0, 3, 0, 'T', 1); L.px(-4, 0, 'T'); L.px(4, 0, 'T');
        // stalk with S-curve
        L.line(0, 0, -1, 5, 'm', 3);
        L.line(-1, 5, 1 + sw, 10, 'm', 2);
        L.line(1 + sw, 10, 0 + sw, 14, 'm', 2);
        L.px(-2, 2, 'M'); L.px(-2, 3, 'M'); L.px(0, 8, 'M'); L.px(sw, 12, 'M');
        L.px(1, 2, 'n'); L.px(2 + sw, 9, 'n');
        // thorns
        L.px(-3, 4, 't'); L.px(2, 6, 't'); L.px(-1, 9, 't'); L.px(3 + sw, 12, 't');
        // leaves
        L.ellipse(-4, 6, 2.5, 1, 'm'); L.px(-6, 7, 'n');
        L.ellipse(4, 3, 2.5, 1, 'M');
        // the bud: green spiky cup with a magenta tuft
        const bx = sw, by = 16;
        L.ellipse(bx, by, 3, 2.5, 'g'); L.px(bx - 1, by + 1, 'l'); L.px(bx + 2, by - 1, 'G');
        L.px(bx - 4, by + 1, 'g'); L.px(bx + 4, by + 1, 'g');
        L.line(bx - 2, by + 2, bx - 3, by + 4, 'p', 1); L.line(bx, by + 2, bx, by + 5, 'q', 1); L.line(bx + 2, by + 2, bx + 3, by + 4, 'p', 1);
        L.px(bx - 1, by + 3, 'P'); L.px(bx + 1, by + 3, 'P');
      },
    },
  },
};

// ---------------------------------------------------------------------------
// Effects

const fx = {
  sprout: {
    size: [16, 12], frames: 4, fps: 14, loop: false, origin: [8, 10], outline: false,
    draw(L, i) {
      const r = [2, 4, 6, 7][i];
      for (let k = -1; k <= 1; k += 2) { L.px(k * r, 1 + (i > 1 ? 1 : 0), i < 2 ? 'u' : 't'); L.px(k * (r - 2), 2 + i * 0.5, 'T'); }
      if (i < 3) L.px(0, 2 + i, 'n');
    },
  },
  grow: {
    size: [20, 26], frames: 5, fps: 14, loop: false, origin: [10, 22], outline: false,
    draw(L, i) {
      const r = [3, 5, 7, 8, 9][i];
      for (let k = 0; k < 6; k++) {
        const a = k * 60 + i * 12, d = dirv(a);
        L.px(d[0] * r, 16 + d[1] * r * 0.8, i < 3 ? 'q' : 'p');
      }
      if (i < 2) L.disc(0, 16, 2 - i, 'w');
    },
  },
  wither: {
    size: [16, 20], frames: 5, fps: 12, loop: false, origin: [8, 18], outline: false,
    draw(L, i) {
      const h = [10, 7, 4, 2, 1][i];
      L.line(0, 0, i, h, 'T', 1);
      L.px(-2 - i, h - 2 - i, 'u'); L.px(2 + i, h - 3 - i, 't'); L.px(-1, h + i - 4, 'P');
    },
  },
  bloomburst: {
    size: [56, 56], frames: 6, fps: 16, loop: false, outline: false,
    draw(L, i) {
      const r = [6, 12, 17, 21, 23, 24][i];
      if (i < 4) {
        L.disc(0, 0, r, i < 2 ? 'q' : 'p');
        L.disc(0, 0, Math.max(0, r - 4), i < 1 ? 'w' : i < 3 ? 'p' : 'P');
      }
      if (i >= 2) for (let y = -27; y <= 27; y++) for (let x = -27; x <= 27; x++) if (x * x + y * y <= (r - [0, 0, 8, 6, 4, 2][i]) ** 2) L.erase(x, y);
      for (let k = 0; k < 10; k++) {
        const a = k * 36 + (k % 2) * 12, d = dirv(a);
        const r0 = r * 0.6, r1 = r + 3;
        L.line(d[0] * r0, d[1] * r0, d[0] * r1, d[1] * r1, i < 4 ? 't' : 'T', 1);
        if (i < 5) L.px(d[0] * (r1 + 1), d[1] * (r1 + 1), 'u');
      }
      if (i >= 3) for (let k = 0; k < 6; k++) { const d = dirv(k * 60 + 30); L.px(d[0] * r * 0.8, d[1] * r * 0.8, 'y'); }
    },
  },
  bloomsmall: {
    size: [36, 36], frames: 5, fps: 16, loop: false, outline: false,
    draw(L, i) {
      const r = [4, 8, 12, 14, 15][i];
      if (i < 3) L.disc(0, 0, r, i < 1 ? 'q' : 'p');
      if (i >= 1) for (let y = -17; y <= 17; y++) for (let x = -17; x <= 17; x++) if (x * x + y * y <= (r - 3) ** 2) L.erase(x, y);
      for (let k = 0; k < 8; k++) {
        const d = dirv(k * 45 + 20);
        L.line(d[0] * r * 0.7, d[1] * r * 0.7, d[0] * (r + 2), d[1] * (r + 2), 't', 1);
      }
    },
  },
  pollen: {
    size: [16, 16], frames: 5, fps: 14, loop: false, outline: false,
    draw(L, i) {
      for (let k = 0; k < 7; k++) {
        const a = k * 51 + 10, d = dirv(a), r = 2 + i * 1.6 + (k % 3);
        L.px(d[0] * r, d[1] * r, i < 3 ? (k % 2 ? 'y' : 'Y') : 'Y');
      }
    },
  },
  pollencloud: {
    size: [48, 44], frames: 7, fps: 14, loop: false, outline: false,
    draw(L, i) {
      const r = [6, 11, 15, 18, 20, 21, 22][i];
      for (let k = 0; k < 22; k++) {
        const a = k * 47 + (k % 4) * 11, d = dirv(a);
        const rr = r * (0.55 + (k % 5) * 0.11);
        const c = i > 4 ? 'Y' : (k % 3 ? 'y' : 'q');
        L.px(d[0] * rr, d[1] * rr, c);
        if (i < 4 && k % 2) L.px(d[0] * rr + 1, d[1] * rr, c);
      }
      if (i < 3) L.disc(0, 0, 3 - i, 'y');
    },
  },
  fluff: {
    size: [7, 7], frames: 4, fps: 6, outline: false,
    draw(L, i) {
      L.px(0, 0, 'w'); L.px(-1, 1, 'w'); L.px(1, 1, 'w'); L.px(0, -1 - (i % 2), 'u');
      if (i % 2) L.px(0, 2, 'w');
    },
  },
  crack: {
    size: [20, 20], frames: 4, fps: 18, loop: false, outline: false,
    draw(L, i) {
      const r = [3, 6, 8, 9][i];
      for (let k = 0; k < 8; k++) {
        const d = dirv(k * 45);
        L.line(d[0] * (r - 3), d[1] * (r - 3), d[0] * r, d[1] * r, i < 2 ? 'w' : 'l', 1);
      }
      if (i < 2) L.disc(0, 0, 2 - i, 'l');
    },
  },
  thorns: {
    size: [36, 30], frames: 4, fps: 16, loop: false, outline: false,
    draw(L, i) {
      const r = [8, 12, 14, 15][i];
      for (let k = 0; k < 9; k++) {
        const a = -80 + k * 20, d = dirv(a);
        L.line(d[0] * (r - 4), d[1] * (r - 4), d[0] * r, d[1] * r, i < 3 ? 'u' : 'T', 1);
      }
    },
  },
  spike: {
    size: [24, 46], frames: 7, fps: 20, loop: false, origin: [12, 44], outline: 'o',
    draw(L, i) {
      const h = [6, 16, 30, 36, 34, 24, 10][i];
      const w = [4, 5, 5, 5, 5, 4, 3][i];
      L.poly([[-w, 0], [w, 0], [1, h], [0, h + 1]], 't');
      L.poly([[1, 0], [w, 0], [1, h]], 'T');
      L.line(-w + 2, 2, -1, h - 4, 'u', 1);
      // side barbs
      for (let k = 1; k < 4; k++) {
        const y = (h * k) / 4.5;
        if (y < 3) continue;
        const ww = w * (1 - y / h) + 1;
        L.px(-ww - 1, y + 1, 't'); L.px(ww + 1, y - 1, 'T');
      }
      // dirt
      L.line(-w - 4, 0, w + 4, 0, 'T', 2);
      L.px(-w - 5, 1, 'u'); L.px(w + 5, 2, 't');
      if (i >= 2 && i <= 4) { L.px(0, h + 1, 'q'); L.px(-1, h, 'p'); }
    },
  },
};

// ---------------------------------------------------------------------------
// Portrait

function portrait(L) {
  const inE = (x, y, cx, cy, rx, ry) => ((x - cx) * (x - cx)) / (rx * rx) + ((y - cy) * (y - cy)) / (ry * ry) <= 1;
  // --- shoulders: woven stem body with broad leaf pads
  L.ellipse(0, 3, 14, 8, 'm');
  for (let y = -4; y <= 11; y++) for (let x = -15; x <= 15; x++) {
    if (!inE(x, y, 0, 3, 14, 8)) continue;
    const weave = ((x + y * 2) % 6 + 6) % 6;
    if (weave === 0) L.px(x, y, 'M');
    else if (weave === 1 && x < 2) L.px(x, y, 'n');
    if (x > 7 && weave < 3) L.px(x, y, 'M');
  }
  leaf(L, -8, 9, -118, 17, 5.5, 'M', 'M', 'm');
  leaf(L, 9, 9, 116, 18, 5.5, 'm', 'M', 'n');
  L.rect(-3, 7, 3, 12, 'M'); L.rect(-3, 9, -1, 12, 'm');

  // --- the bloom: a dense dome of magenta filaments, tufted at the rim
  const BX = 1, BY = 31;
  L.ellipse(BX, BY + 6, 14, 8, 'p');
  for (let k = 0; k < 29; k++) {
    const u = k / 28 - 0.5;
    const d = dirv(180 + u * 166);
    const len = 14 + (k % 2) * 1.8 - Math.abs(u) * 4;
    const c = u > 0.18 ? 'P' : 'p';
    L.line(BX + d[0] * 5, BY + d[1] * 5, BX + d[0] * len, BY + d[1] * len, c, 2);
  }
  for (let k = 0; k < 29; k += 2) {
    const u = k / 28 - 0.5;
    const d = dirv(180 + u * 166);
    const len = 14 + 1.8 - Math.abs(u) * 4;
    if (u < 0.1) L.line(BX + d[0] * (len - 4), BY + d[1] * (len - 4), BX + d[0] * len, BY + d[1] * len, u < -0.1 ? 'q' : 'p', 1);
    L.px(BX + d[0] * (len + 1), BY + d[1] * (len + 1), u < 0.1 ? 'q' : 'p');
  }
  // strand shading inside the dome: light upper-left, deep magenta lower-right
  for (let y = BY; y <= BY + 18; y++) for (let x = -14; x <= 16; x++) {
    if (!inE(x, y, BX, BY + 6, 13, 7)) continue;
    const v = (x - BX) * 0.5 - (y - BY - 6) * 0.8;
    const strand = ((x * 2 + y) % 5 + 5) % 5 === 0;
    if (v > 3.5 || (strand && v > -1)) L.px(x, y, 'P');
    else if (v < -4.5 && !strand) L.px(x, y, 'q');
  }
  // --- bulb face
  const FY = 21;
  L.ellipse(0, FY, 13, 11, 'g');
  for (let y = FY - 12; y <= FY + 12; y++) for (let x = -14; x <= 14; x++) {
    if (!inE(x, y, 0, FY, 13, 11)) continue;
    const v = x * 0.55 - (y - FY) * 0.75;
    if (v > 6.5) L.px(x, y, 'G');
    else if (v < -7.5) L.px(x, y, 'l');
  }
  // bract scales cupping the bloom (pointing up, overlapping its base)
  for (let k = -5; k <= 5; k++) {
    const x = k * 2.4 + 0.5, y = FY + 11 - Math.abs(k) * 0.9;
    const c = k < 0 ? 'l' : k < 3 ? 'g' : 'G';
    L.poly([[x - 2, y - 2], [x + 2, y - 2], [x, y + 3]], c);
    L.px(x, y + 3, c);
    L.px(x + 1, y - 1, k < 0 ? 'g' : 'G');
  }
  for (let k = -4; k <= 5; k++) { const x = k * 2.4 - 0.7, y = FY + 9 - Math.abs(k) * 0.9; L.px(x, y, 'G'); }
  // scale chevrons on the lower bulb
  for (const [x, y] of [[-10, FY - 5], [-7, FY - 9], [9, FY - 6], [6, FY - 9], [11, FY - 1], [-12, FY - 1]]) {
    L.px(x, y, 'G'); L.px(x - 1, y + 1, 'G'); L.px(x + 1, y + 1, 'G'); L.px(x, y + 1, x < 0 ? 'l' : 'g');
  }
  // pollen caught in the bloom
  for (const [x, y] of [[-6, 40], [-2, 43], [3, 39], [-9, 36], [6, 42]]) L.px(x, y, 'y');
  L.px(-5, 41, 'Y');
  // spiky side bracts
  L.poly([[-12, FY + 3], [-18, FY + 6], [-12, FY]], 'g'); L.px(-17, FY + 5, 'l');
  L.poly([[12, FY + 3], [18, FY + 6], [12, FY]], 'G');
  L.poly([[-12, FY - 4], [-16, FY - 6], [-11, FY - 1]], 'G');
  L.poly([[12, FY - 4], [16, FY - 6], [11, FY - 1]], 'G');
  // eyes: glowing yellow-green, heavy mischievous lids
  eyeP(L, -5, FY + 1); eyeP(L, 6, FY + 1);
  // brows tilted down toward the middle
  L.line(-9, FY + 6, -3, FY + 5, 'o', 1); L.line(3, FY + 5, 10, FY + 7, 'o', 1);
  // crooked grin with a little fang
  L.line(-6, FY - 5, -3, FY - 7, 'o', 1); L.line(-3, FY - 7, 4, FY - 7, 'o', 1); L.line(4, FY - 7, 9, FY - 4, 'o', 1);
  L.line(-3, FY - 6, 5, FY - 6, 'k', 1); L.line(5, FY - 5, 7, FY - 5, 'k', 1);
  L.px(-1, FY - 6, 'w'); L.px(4, FY - 6, 'w');
  L.px(-7, FY - 4, 'o'); L.px(10, FY - 3, 'o');
  // cheeks
  L.px(-9, FY - 3, 'q'); L.px(-10, FY - 3, 'P'); L.px(10, FY - 1, 'P');
  // dark tinted outline around the whole bust
  L.buf.outline(L.c('o'));
}

function leafP(L, x, y, a, len, hw, col, sh, hi) { leaf(L, x, y, a, len, hw, col, sh, hi); }

function eyeP(L, x, y) {
  L.ellipse(x, y, 3, 3, 'o');
  L.ellipse(x, y, 2, 2, 'e');
  L.px(x + 1, y - 1, 'o'); L.px(x + 1, y, 'o'); L.px(x + 2, y - 1, 'o'); L.px(x + 1, y - 2, 'o');
  L.px(x - 1, y + 1, 'w'); L.px(x - 2, y, 'l');
  // heavy upper lid
  L.line(x - 3, y + 2, x + 3, y + 2, 'G', 1);
  L.line(x - 3, y + 3, x + 3, y + 3, 'o', 1);
}

// ---------------------------------------------------------------------------

export default {
  id: 'thistle',
  name: 'Thistle',
  title: 'The Briar Gardener',
  blurb: 'A patient, prickly gardener who plants snapvines and waits for you to step on them. Long whip, long memory.',
  difficulty: 3,
  palette,
  alts: [
    // Winter frost: icy blue bloom, sage leaves
    { p: '#5fa6e8', P: '#33599e', q: '#bfe6ff', g: '#9cc7a0', G: '#5d8c6b', l: '#d8f0d0', m: '#4f8f86', M: '#2f5f5c', n: '#8cc7b8', y: '#e8f6ff', Y: '#9cc8e8', e: '#fff07a', k: '#1c3058' },
    // Autumn: rust bloom, golden leaves
    { p: '#e0662f', P: '#a33a1e', q: '#ffb070', g: '#c8b443', G: '#8c7a26', l: '#f0e08a', m: '#b4892d', M: '#7a5a1c', n: '#e0c060', t: '#6a3e26', T: '#40241a', u: '#a26a42', e: '#ffffff', k: '#5a2010' },
    // Moonlit: white bloom, deep teal body
    { o: '#14182b', p: '#e6e2f4', P: '#a39cc4', q: '#ffffff', g: '#3d8f8a', G: '#245e63', l: '#7cc8b8', m: '#2a6a74', M: '#1a4452', n: '#4ea0a0', y: '#d0c0ff', Y: '#9a86e0', e: '#ff7ae0', k: '#2a1240' },
  ],
  stats: {
    weight: 94, walkSpeed: 1.0, runSpeed: 2.3, groundAccel: 0.36, airSpeed: 1.85, airAccel: 0.14,
    gravity: 0.27, fallSpeed: 3.8, fastFallSpeed: 6.3, jumpSpeed: 7.0, hopSpeed: 4.6, djumpSpeed: 6.6,
    jumps: 2, w: 7, h: 38, bodyR: 6, grabRange: 30,
  },
  rig,
  anims,
  moves,
  projectiles,
  fx,
  portrait,
  portraitBg: ['#3b4f86', '#171a34'],
  onSpawn(f) { f.data.bloomPulse = 0; },
  meter(f) {
    const n = f && f.world ? garden(f, f.world).length : 0;
    return { value: n / 2, color: n >= 2 ? '#f58fd2' : '#ffd94a' };
  },
  // While the lash is out (and while reeling to a ledge) draw the long vine.
  overlay(f, R) {
    if (!f || f.state !== 'attack' || !f.move || f.move.name !== 'sspecial') return;
    const t = f.mf, md = f.moveData || {};
    const pal = (f.char.palettes && f.char.palettes[f.pal]) || palette;
    const h = f.jointPos('wTip');
    let ex, ey;
    if (md.latch) { ex = md.latch.x; ey = md.latch.y; }
    else {
      let reach;
      if (t < 13) return;
      if (t <= 16) reach = 30 + (t - 12) * 16;
      else if (t <= 22) reach = 94;
      else if (t <= 30) reach = 94 - (t - 22) * 9;
      else return;
      ex = f.x + f.facing * reach; ey = f.y - 22;
      const dx0 = (ex - h[0]) * f.facing;
      if (dx0 <= 0) return;
    }
    vineLine(R, h[0], h[1], ex, ey, pal, t);
  },
};

function vineLine(R, x0, y0, x1, y1, pal, t) {
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
  const nx = -(y1 - y0) / n, ny = (x1 - x0) / n;
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const o = Math.sin(u * 9 - t * 0.9) * 1.2 * Math.sin(u * Math.PI);
    pts.push([Math.round(x0 + (x1 - x0) * u + nx * o), Math.round(y0 + (y1 - y0) * u + ny * o)]);
  }
  for (const p of pts) R.rect(p[0] - 1, p[1] - 1, 3, 3, pal.o);
  for (const p of pts) R.rect(p[0], p[1], 1, 1, pal.m);
  for (let i = 3; i < pts.length - 2; i += 5) {
    const s = (i / 5) % 2 ? 1 : -1;
    R.rect(Math.round(pts[i][0] + nx * 2 * s), Math.round(pts[i][1] + ny * 2 * s), 1, 1, pal.t);
  }
  const e = pts[pts.length - 1];
  R.rect(e[0] - 2, e[1] - 2, 5, 5, pal.o);
  R.rect(e[0] - 1, e[1] - 1, 3, 3, pal.p);
  R.rect(e[0] - 1, e[1] - 1, 1, 1, pal.q);
}
