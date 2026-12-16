// PIP — The Frostbite Kid. A small, round, very loud penguin brawler with a
// long striped scarf, fluffy earmuffs and ice-crusted mittens.
//
// Unique mechanic — CHILL: every ice-element hit Pip lands puts a chill stack
// on that victim (tracked per target in f.data.chill, shown as snowflake pips
// over their head). At 3 stacks the next ice hit FREEZES them solid and clears
// the stacks (a hit that already launches hard SHATTERS the frost for bonus
// damage instead, so kill moves stay kill moves). Stacks melt after ~6 s
// without a fresh one.

const D2R = Math.PI / 180;
const dirv = (a) => [Math.sin(a * D2R), -Math.cos(a * D2R)];

const palette = {
  o: '#161a36', // outline: deep navy, not black
  n: '#2c3a72', N: '#1d2650', v: '#4a5fa8', // navy back: base / shade / light
  c: '#fbf0d6', C: '#d8c39a', // cream belly + face / shade (light = w)
  b: '#ff9a2e', B: '#cf5a1a', y: '#ffd05a', // beak & feet: base / shade / light
  r: '#e23a44', R: '#94203a', q: '#ff7a6e', // scarf + mittens red: base / shade / light
  w: '#ffffff', g: '#c8cde6', // wool white / wool shade (also eye glint)
  i: '#c4ecff', I: '#7ec8f2', j: '#3f86cc', // ice: light / mid / deep
  k: '#ff8fae', // rosy cheek
};

// ---------------------------------------------------------------------------
// Head: navy cap, cream face, fierce brows, chunky beak, ice-blue earmuff.
// 16 x 12, neck pixel at [6, 11]. Faces right.

const HEAD = {
  idle: [
    '.....RRvvn......',
    '...vvvRvnnnn....',
    '..vvnnRnnnnnn...',
    '.vvnnnRnnNnnnn..',
    '.vnnnRnnncNNNcn.',
    'nnnnrqrnccowccc.',
    'nnnrqqqrccooccc.',
    'Nnnrqqqrccoocyyb',
    'NnnRrqrRccccbbbB',
    '.NnnRRRnckkccBB.',
    '.NNnnncccccccC..',
    '..NNNnccccccCC..',
    '....NNNCCCCC....',
  ],
  blink: [
    '.....RRvvn......',
    '...vvvRvnnnn....',
    '..vvnnRnnnnnn...',
    '.vvnnnRnnNnnnn..',
    '.vnnnRnnncNNNcn.',
    'nnnnrqrnccccccc.',
    'nnnrqqqrccccccc.',
    'Nnnrqqqrccoocyyb',
    'NnnRrqrRccccbbbB',
    '.NnnRRRnckkccBB.',
    '.NNnnncccccccC..',
    '..NNNnccccccCC..',
    '....NNNCCCCC....',
  ],
  atk: [
    '.....RRvvn......',
    '...vvvRvnnnn....',
    '..vvnnRnnnnnn...',
    '.vvnnnRnnnnnnn..',
    '.vnnnRnnnNNccnn.',
    'nnnnrqrnccNNNcc.',
    'nnnrqqqrccoowcc.',
    'Nnnrqqqrccooccyb',
    'NnnRrqrRcccccRRB',
    '.NnnRRRnckkcRbbB',
    '.NNnnncccccccBB.',
    '..NNNnccccccCC..',
    '....NNNCCCCC....',
  ],
  hurt: [
    '.....RRvvn......',
    '...vvvRvnnnn....',
    '..vvnnRnnnNNn...',
    '.vvnnnRnnnnnNn..',
    '.vnnnRnnnccccnn.',
    'nnnnrqrnccocccc.',
    'nnnrqqqrcccoccc.',
    'Nnnrqqqrccocccyb',
    'NnnRrqrRcccccRRB',
    '.NnnRRRnckkcRRbB',
    '.NNnnncccccccBB.',
    '..NNNnccccccCC..',
    '....NNNCCCCC....',
  ],
  happy: [
    '.....RRvvn......',
    '...vvvRvnnnn....',
    '..vvnnRnnnnnn...',
    '.vvnnnRnnnnnnn..',
    '.vnnnRnnnccccnn.',
    'nnnnrqrncccocc..',
    'nnnrqqqrccoccoc.',
    'Nnnrqqqrccccccyb',
    'NnnRrqrRccccRRRB',
    '.NnnRRRnkkkcRbbB',
    '.NNnnncccccccBB.',
    '..NNNnccccccCC..',
    '....NNNCCCCC....',
  ],
};

// Belly-slide head: the head grid turned 90 degrees counter-clockwise so that
// once the whole body is rotated flat (rot ~84) Pip still looks where he goes.
function rotCCW(g) {
  const H = g.length, W = Math.max(...g.map((r) => r.length));
  const out = [];
  for (let y = 0; y < W; y++) {
    let row = '';
    for (let x = 0; x < H; x++) row += g[x][W - 1 - y] || '.';
    out.push(row);
  }
  return out;
}
HEAD.slide = rotCCW(HEAD.atk);
HEAD.slideIdle = rotCCW(HEAD.idle);
const HEAD_AT = { slide: [12, 9], slideIdle: [12, 9] };

function drawHead(L, j, p, R, g) {
  const at = HEAD_AT[p.headFrame] || R.head.at;
  L.stamp(g, j.headAt[0], j.headAt[1], { ax: at[0], ay: at[1], flip: !!p.headFlip });
}

const torso = {
  hip: [8, 11], neck: [9, 0], shF: [6, 3], shB: [3, 3], lgF: [10, 11], lgB: [6, 11],
  grid: [
    '.....nnnccc......',
    '...vnnnccccccc...',
    '..vnnnccccccccc..',
    '.vnnnnccccccwccc.',
    '.nnnnccccccccwcc.',
    'vnnnncccccccccccc',
    'nnnnncccccccccccc',
    'nnnnncccccccccccC',
    'NnnnnCccccccccCC.',
    '.NNnnnCcccccCCC..',
    '..NNNnCCCCCCC....',
    '....NNNNCCC......',
  ],
};

// Flipper + chunky red mitten with a wool cuff and an ice crust on the knuckles.
function drawFlipper(L, j, side) {
  const front = side === 'F';
  const s = j['sh' + side], e = j['el' + side], h = j['hand' + side];
  const fl = front ? 'n' : 'N';
  L.taper(s[0], s[1], e[0], e[1], fl, 4, 3);
  L.taper(e[0], e[1], h[0], h[1], fl, 3, 3);
  if (front) L.shade('n', 'N', 'v');
  const d = dirv(j['fore' + side]), nx = -d[1], ny = d[0];
  const mx = Math.round(h[0] + d[0] * 1.6), my = Math.round(h[1] + d[1] * 1.6);
  // mitten
  L.disc(mx, my, 2.6, front ? 'r' : 'R');
  L.px(mx - nx * 2.4 - d[0] * 0.5, my - ny * 2.4 - d[1] * 0.5, front ? 'r' : 'R'); // thumb nub
  if (front) L.shade('r', 'R', 'q');
  // cuff
  L.line(h[0] - nx * 2, h[1] - ny * 2, h[0] + nx * 2, h[1] + ny * 2, front ? 'w' : 'g', 1);
  // ice crust on the knuckles
  L.px(mx + d[0] * 2.4 + nx * 1, my + d[1] * 2.4 + ny * 1, 'i');
  L.px(mx + d[0] * 2.6 - nx * 0.6, my + d[1] * 2.6 - ny * 0.6, front ? 'w' : 'I');
  L.px(mx + d[0] * 1.5 + nx * 2.2, my + d[1] * 1.5 + ny * 2.2, 'I');
}

// Stubby leg hidden under the belly + big orange paddle foot.
function drawLeg(L, j, side) {
  const front = side === 'F';
  const a = j['lg' + side], k = j['knee' + side], f = j['foot' + side], t = j['toe' + side];
  L.line(a[0], a[1], k[0], k[1], 'N', 3);
  L.line(k[0], k[1], f[0], f[1], front ? 'b' : 'B', 2);
  L.taper(f[0], f[1], t[0], t[1], front ? 'b' : 'B', 3, 3);
  if (front) L.shade('b', 'B', 'y');
  // toe splits
  const d = [t[0] - f[0], t[1] - f[1]], m = Math.hypot(d[0], d[1]) || 1;
  L.px(t[0] + d[0] / m, t[1] + d[1] / m, front ? 'b' : 'B');
}

// Scarf: a red/white striped band around the neck...
function scarfAxis(j) {
  const ux = j.neck[0] - j.hip[0], uy = j.neck[1] - j.hip[1], m = Math.hypot(ux, uy) || 1;
  return [ux / m, uy / m];
}
// ...and a long tail that trails behind and ripples (pose.extra.scarf = base
// angle, extra.sw = wave phase 0..1, extra.sl = length scale).
function drawScarfTail(L, j, p) {
  const ex = p.extra || {};
  const base = ex.scarf !== undefined ? ex.scarf : -120;
  const ph = (ex.sw || 0) * Math.PI * 2;
  const amp = ex.amp !== undefined ? ex.amp : 12;
  const len = ex.sl !== undefined ? ex.sl : 1;
  const [ux, uy] = scarfAxis(j);
  // knot at the back of the neck
  let x = j.neck[0] - uy * 4 - ux, y = j.neck[1] + ux * 4 - uy;
  const n = Math.max(3, Math.round(7 * len));
  const pts = [[x, y]];
  for (let k = 0; k < n; k++) {
    const a = base + Math.sin(ph - k * 0.8) * amp * (0.3 + k / n) + k * 7;
    const d = dirv(a);
    x += d[0] * 2.3; y += d[1] * 2.3;
    pts.push([x, y]);
  }
  for (let k = 0; k < n; k++) {
    const [x0, y0] = pts[k], [x1, y1] = pts[k + 1];
    const col = (Math.floor(k / 2) % 2) ? 'w' : 'r';
    L.line(x0, y0, x1, y1, col, k < n - 2 ? 3 : 2);
  }
  L.shade('r', 'R', 'q');
  L.shade('w', 'g', null);
  // fringe
  const [lx, ly] = pts[n], [px, py] = pts[n - 1];
  const dx = lx - px, dy = ly - py, m = Math.hypot(dx, dy) || 1;
  const fx = dx / m, fy = dy / m;
  for (const s of [-1, 1]) {
    L.px(lx + fx * 1.5 + fy * s, ly + fy * 1.5 - fx * s, 'r');
    L.px(lx + fx * 2.5 + fy * s * 1.3, ly + fy * 2.5 - fx * s * 1.3, 'R');
  }
  L.px(lx + fx * 1.6, ly + fy * 1.6, 'w');
}
function drawScarfWrap(L, j) {
  const [ux, uy] = scarfAxis(j);
  const nx = uy, ny = -ux; // forward-pointing normal
  const cx = j.neck[0] - ux * 0.5, cy = j.neck[1] - uy * 0.5;
  L.line(cx - nx * 5, cy - ny * 5, cx + nx * 5, cy + ny * 5, 'r', 3);
  L.shade('r', 'R', 'q');
  for (const s of [-3, 1, 4]) {
    L.line(cx + nx * s - ux, cy + ny * s - uy, cx + nx * s + ux, cy + ny * s + uy, s === 4 ? 'g' : 'w', 1);
  }
  L.px(cx - nx * 5 + ux * 0, cy - ny * 5, 'R');
}

// Snowball being packed between the mittens (pose.extra.ball = size 0..3).
function drawBall(L, j, p) {
  const s = (p.extra && p.extra.ball) || 0;
  if (s <= 0.2) return;
  const r = [0, 2.2, 3.6, 5][Math.round(Math.min(3, s))];
  const hx = (j.handF[0] + j.handB[0]) / 2, hy = (j.handF[1] + j.handB[1]) / 2;
  const d = dirv(j.foreF || 90);
  const cx = Math.round(hx + d[0] * 2.5), cy = Math.round(hy + d[1] * 2.5 + 1);
  L.disc(cx, cy, r, 'w');
  L.shade('w', 'g', null);
  L.px(cx - Math.round(r * 0.4), cy + Math.round(r * 0.4), 'w');
  if (r > 3) { L.px(cx + 1, cy - 1, 'i'); L.px(cx - 2, cy - 2, 'g'); }
}

const rig = {
  hipH: 4,
  torso,
  head: { at: [6, 12], frames: HEAD },
  armF: { len: [4, 3], w: [4, 3], col: ['n', 'n'], sh: ['N', 'N'], hand: { d: 5, col: 'r', sh: 'R' } },
  legF: { len: [2, 2], w: [3, 2], col: ['N', 'b'], sh: ['N', 'B'], foot: { len: 5, d: 3, col: 'b', sh: 'B' } },
  // The "weapon" is Pip's big icicle — only drawn when pose.extra.ice is set
  // (Ice Rocket, Icicle Drop). It gives the specials proper wTip hitboxes.
  weapon: {
    hand: 'F', len: 16, rest: 0,
    draw(L, hx, hy, ang, p) {
      const mode = (p.extra && p.extra.ice) || 0;
      if (!mode) return;
      const d = dirv(ang), nx = -d[1], ny = d[0];
      const bx = hx - d[0] * 3, by = hy - d[1] * 3;
      L.taper(bx, by, hx + d[0] * 16, hy + d[1] * 16, 'i', 6, 1);
      L.shade('i', 'I', 'w');
      L.line(bx + d[0] * 3 - nx * 1.5, by + d[1] * 3 - ny * 1.5, bx + d[0] * 11 - nx * 0.5, by + d[1] * 11 - ny * 0.5, 'j', 1);
      L.line(bx + d[0] * 2 + nx * 1.5, by + d[1] * 2 + ny * 1.5, bx + d[0] * 9 + nx * 0.8, by + d[1] * 9 + ny * 0.8, 'w', 1);
      // frosty base rim
      L.line(bx - nx * 3, by - ny * 3, bx + nx * 3, by + ny * 3, 'I', 2);
      if (mode === 1) {
        // rocket exhaust: sparkling frost blasting out of the base
        const ph = Math.round(((p.extra && p.extra.sw) || 0) * 4) % 2;
        for (let k = 0; k < 4; k++) {
          const t = 3 + k * 2.6, w = 1 + k * 0.9;
          const off = ((k + ph) % 2 ? 1 : -1) * w * 0.6;
          L.px(bx - d[0] * t + nx * off, by - d[1] * t + ny * off, k < 2 ? 'w' : 'i');
          L.px(bx - d[0] * t - nx * off * 0.5, by - d[1] * t - ny * off * 0.5, k < 1 ? 'i' : 'I');
        }
      }
    },
  },
  extras: [
    { name: 'scarf', z: 'back', draw: drawScarfTail },
    { name: 'wrap', z: 'face', draw: drawScarfWrap },
    { name: 'ball', z: 'front', draw: drawBall },
  ],
  draw: {
    head: drawHead,
    armF: (L, j) => drawFlipper(L, j, 'F'),
    armB: (L, j) => drawFlipper(L, j, 'B'),
    legF: (L, j) => drawLeg(L, j, 'F'),
    legB: (L, j) => drawLeg(L, j, 'B'),
  },
  stand: {
    hip: [0, 0], lean: 0,
    armF: [-22, 14], armB: [-40, 6],
    legF: { to: [3, 0] }, legB: { to: [-3, 0] },
    weapon: 0,
    extra: { scarf: -120, sw: 0, amp: 12, sl: 1, ball: 0, ice: 0 },
  },
};

// ---------------------------------------------------------------------------
// Animations

const EX = { scarf: -120, sw: 0, amp: 12, sl: 1, ball: 0, ice: 0 };
const STAND = {
  hip: [0, 0], lean: 0, head: [0, 0], headFrame: 'idle', headFlip: false, rot: 0, sx: 1, sy: 1,
  armF: [-22, 14], armB: [-40, 6], legF: { to: [3, 0] }, legB: { to: [-3, 0] }, weapon: 0,
  footF: undefined, footB: undefined, pivot: undefined,
  extra: { ...EX },
};
const AIR = {
  hip: [0, 1], lean: 0, head: [0, 0], headFrame: 'idle', headFlip: false, rot: 0, sx: 1, sy: 1,
  armF: [70, 20], armB: [-70, -20], legF: [20, -20], legB: [-15, -15], weapon: 0,
  footF: undefined, footB: undefined, pivot: undefined,
  extra: { ...EX, scarf: -140, amp: 7 },
};
// Belly-slide pose (run, dash attack, belly rocket): flat on the belly, head first.
const BELLY = {
  hip: [0, 0], lean: 0, rot: 84, pivot: [0, 8], head: [0, 0], headFrame: 'slide',
  armF: [-14, 0], armB: [-24, 0], legF: [6, -4], legB: [-6, -4], footF: -40, footB: -50,
  extra: { ...EX, scarf: -10, amp: 8 },
};

const anims = {
  // ----- base overrides
  idle: {
    loop: true, dur: 72, step: 6, keys: [
      { t: 0, ...STAND },
      { t: 18, ease: 'io', hip: [0, -1], sy: 0.96, sx: 1.04, armF: [32, 36], armB: [-30, -26], extra: { sw: 0.25 } },
      { t: 36, ease: 'io', hip: [0, 0], sy: 1, sx: 1, armF: [-22, 14], armB: [-40, 6], extra: { sw: 0.5 } },
      { t: 48, headFrame: 'blink' },
      { t: 52, headFrame: 'idle' },
      { t: 54, ease: 'io', hip: [0, -1], sy: 0.96, sx: 1.04, extra: { sw: 0.75 } },
      { t: 72, ease: 'io', hip: [0, 0], sy: 1, sx: 1, extra: { sw: 1 } },
    ],
  },
  // Waddle: rock side to side on stiff little steps, flippers out for balance.
  walk: {
    loop: true, dur: 32, step: 4, keys: [
      { t: 0, ...STAND, lean: -8, hip: [0, 0], armF: [55, 10], armB: [-60, -10], legF: { to: [4, 0] }, legB: { to: [-2, 2] }, extra: { sw: 0 } },
      { t: 8, ease: 'io', lean: 0, hip: [0, 1], legF: { to: [2, 0] }, legB: { to: [-2, 0] }, armF: [45, 10], armB: [-50, -10], extra: { sw: 0.25 } },
      { t: 16, ease: 'io', lean: 8, hip: [0, 0], legF: { to: [3, 2] }, legB: { to: [-1, 0] }, armF: [55, 10], armB: [-60, -10], extra: { sw: 0.5 } },
      { t: 24, ease: 'io', lean: 0, hip: [0, 1], legF: { to: [2, 0] }, legB: { to: [-2, 0] }, armF: [45, 10], armB: [-50, -10], extra: { sw: 0.75 } },
      { t: 32, ease: 'io', lean: -8, hip: [0, 0], legF: { to: [4, 0] }, legB: { to: [-2, 2] }, armF: [55, 10], armB: [-60, -10], extra: { sw: 1 } },
    ],
  },
  // The run is a belly slide: flippers swept back, feet kicking.
  run: {
    loop: true, dur: 24, step: 4, keys: [
      { t: 0, ...STAND, ...BELLY, extra: { ...BELLY.extra, sw: 0 } },
      { t: 6, legF: [16, -4], legB: [-12, -4], footF: -20, footB: -60, armF: [-6, 0], extra: { sw: 0.25 } },
      { t: 12, legF: [-2, -4], legB: [4, -4], footF: -50, footB: -30, armF: [-14, 0], hip: [0, 1], extra: { sw: 0.5 } },
      { t: 18, legF: [12, -4], legB: [-10, -4], footF: -25, footB: -55, armF: [-8, 0], hip: [0, 0], extra: { sw: 0.75 } },
      { t: 24, legF: [6, -4], legB: [-6, -4], footF: -40, footB: -50, armF: [-14, 0], extra: { sw: 1 } },
    ],
  },
  skid: {
    dur: 10, keys: [
      { t: 0, ...STAND, lean: -18, hip: [-1, 0], armF: [120, 10], armB: [100, 10], legF: { to: [6, 0] }, legB: { to: [0, 0] }, headFrame: 'hurt', extra: { scarf: -20, sw: 0.3 } },
      { t: 10, ease: 'out', lean: -6, hip: [0, 0], armF: [60, 20], extra: { scarf: -50, sw: 0.6 } },
    ],
  },
  crouch: {
    dur: 6, keys: [
      { t: 0, ...STAND },
      { t: 6, ease: 'out', hip: [0, -2], sy: 0.84, sx: 1.12, armF: [40, 60], armB: [-30, -40], head: [0, -1], extra: { scarf: -60 } },
    ],
  },
  jumpsquat: {
    dur: 4, keys: [
      { t: 0, ...STAND },
      { t: 4, ease: 'out', sy: 0.8, sx: 1.16, armF: [-40, 20], armB: [-60, 10], extra: { scarf: -50 } },
    ],
  },
  jump: {
    loop: true, dur: 16, step: 4, keys: [
      { t: 0, ...AIR, sy: 1.08, sx: 0.94, armF: [150, -10], armB: [-150, 10], legF: [10, -10], legB: [-10, -5], extra: { ...AIR.extra, scarf: -165, sw: 0 } },
      { t: 8, armF: [140, -20], armB: [-140, 20], extra: { sw: 0.5 } },
      { t: 16, armF: [150, -10], armB: [-150, 10], extra: { sw: 1 } },
    ],
  },
  fall: {
    loop: true, dur: 16, step: 4, keys: [
      { t: 0, ...AIR, armF: [120, 10], armB: [-120, -10], legF: [25, -15], legB: [-20, -10], extra: { ...AIR.extra, scarf: 170, sw: 0 } },
      { t: 8, armF: [128, 10], armB: [-128, -10], legF: [18, -10], legB: [-25, -15], extra: { sw: 0.5 } },
      { t: 16, armF: [120, 10], armB: [-120, -10], legF: [25, -15], legB: [-20, -10], extra: { sw: 1 } },
    ],
  },
  // Double jump: frantic flapping — he really thinks he can fly.
  djump: {
    dur: 20, keys: [
      { t: 0, ...AIR, headFrame: 'atk', armF: [160, 0], armB: [-160, 0], legF: [10, -30], legB: [-10, -30], sy: 1.1, sx: 0.92, extra: { ...AIR.extra, scarf: -170, sw: 0 } },
      { t: 3, armF: [70, 0], armB: [-70, 0], sy: 1, sx: 1 },
      { t: 6, armF: [160, 0], armB: [-160, 0], extra: { sw: 0.3 } },
      { t: 9, armF: [70, 0], armB: [-70, 0] },
      { t: 12, armF: [160, 0], armB: [-160, 0], extra: { sw: 0.6 } },
      { t: 15, armF: [90, 0], armB: [-90, 0] },
      { t: 20, ease: 'io', headFrame: 'idle', armF: [140, -20], armB: [-140, 20], extra: { sw: 1 } },
    ],
  },
  land: {
    dur: 8, keys: [
      { t: 0, ...STAND, sy: 0.78, sx: 1.2, armF: [80, 10], armB: [-80, -10], extra: { scarf: -30 } },
      { t: 8, ease: 'out', sy: 1, sx: 1, armF: [-22, 14], armB: [-40, 6], extra: { scarf: -120 } },
    ],
  },
  hurt: {
    dur: 12, keys: [
      { t: 0, ...STAND, headFrame: 'hurt', lean: -20, hip: [-1, 0], head: [-1, 0], sx: 0.9, sy: 1.08, armF: [140, 20], armB: [-150, -10], legF: { to: [4, 0] }, legB: { to: [-4, 0] }, extra: { scarf: 10 } },
      { t: 12, ease: 'out', lean: -12, sx: 1, sy: 1, armF: [120, 20], extra: { scarf: -30 } },
    ],
  },
  hurt2: {
    dur: 12, keys: [
      { t: 0, ...STAND, headFrame: 'hurt', lean: 20, hip: [1, -1], head: [1, -1], sx: 1.12, sy: 0.88, armF: [-30, 20], armB: [-60, 10], extra: { scarf: -100 } },
      { t: 12, ease: 'out', lean: 12, sx: 1, sy: 1, extra: { scarf: -80 } },
    ],
  },
  tumble: {
    loop: true, dur: 32, step: 4, keys: [
      { t: 0, ...AIR, headFrame: 'hurt', armF: [150, 30], armB: [-150, -30], legF: [40, -20], legB: [-30, -20], rot: 0, extra: { ...AIR.extra, scarf: 150, sw: 0 } },
      { t: 32, rot: -360, extra: { sw: 1 } },
    ],
  },
  // Shield: duck behind both mittens.
  shield: {
    dur: 4, keys: [
      { t: 0, ...STAND },
      { t: 4, ease: 'out', hip: [0, -1], sy: 0.9, sx: 1.08, lean: 6, armF: [100, 70], armB: [80, 80], head: [0, -1], extra: { scarf: -55 } },
    ],
  },
  roll: {
    dur: 24, keys: [
      { t: 0, ...STAND, hip: [0, -1], sy: 0.9, armF: [60, 80], armB: [40, 80], legF: [40, -60], legB: [20, -60], rot: 0, pivot: [0, 10], extra: { scarf: -60, sw: 0 } },
      { t: 18, rot: 360, extra: { sw: 1 } },
      { t: 24, rot: 360, sy: 1, legF: { to: [3, 0] }, legB: { to: [-3, 0] }, armF: [-22, 14], armB: [-40, 6] },
    ],
  },
  spotdodge: {
    dur: 22, keys: [
      { t: 0, ...STAND },
      { t: 4, ease: 'out', hip: [0, -3], sy: 0.7, sx: 1.25, head: [0, -2], headFrame: 'hurt', armF: [90, 60], armB: [-90, -60] },
      { t: 16, sy: 0.72 },
      { t: 22, ease: 'io', ...STAND },
    ],
  },
  airdodge: {
    dur: 26, keys: [
      { t: 0, ...AIR, sy: 0.9, sx: 1.05, armF: [80, 80], armB: [60, 80], legF: [60, -60], legB: [40, -60] },
      { t: 20, sy: 0.92 },
      { t: 26, ease: 'out', ...AIR },
    ],
  },
  // Hanging from the ledge by both mittens, feet paddling.
  ledge: {
    loop: true, dur: 40, step: 10, keys: [
      { t: 0, ...STAND, lean: 6, armF: [175, 0], armB: [168, 0], legF: [10, -10], legB: [-15, -10], head: [0, -1], headFrame: 'atk', extra: { scarf: 5, sw: 0, amp: 4 } },
      { t: 20, ease: 'io', legF: [-10, -10], legB: [10, -10], extra: { sw: 0.5 } },
      { t: 40, ease: 'io', legF: [10, -10], legB: [-15, -10], extra: { sw: 1 } },
    ],
  },
  ledgeup: {
    dur: 24, keys: [
      { t: 0, ...STAND, lean: 6, armF: [175, 0], armB: [168, 0], legF: [10, -10], legB: [-15, -10], headFrame: 'atk', extra: { scarf: 5 } },
      { t: 11, ease: 'in', lean: 30, armF: [120, 40], armB: [110, 40], legF: [70, -80], legB: [40, -60], sy: 0.9 },
      { t: 12, ease: 'step', hip: [0, -2], lean: 20, legF: { to: [3, 0] }, legB: { to: [-3, 0] }, armF: [40, 40], armB: [-20, 40], sy: 0.85, sx: 1.12 },
      { t: 24, ease: 'out', ...STAND },
    ],
  },
  grab: {
    dur: 30, keys: [
      { t: 0, ...STAND },
      { t: 3, lean: -8, armF: [20, 60], armB: [-10, 60] },
      { t: 6, ease: 'in', lean: 14, hip: [2, 0], armF: [92, 0], armB: [85, 0], headFrame: 'atk', legF: { to: [6, 0] } },
      { t: 12, lean: 16 },
      { t: 30, ease: 'io', ...STAND },
    ],
  },
  grabhold: {
    loop: true, dur: 24, step: 12, keys: [
      { t: 0, ...STAND, lean: 8, hip: [1, 0], armF: [90, 10], armB: [80, 15], headFrame: 'atk' },
      { t: 12, armF: [88, 14], armB: [78, 18] },
      { t: 24, armF: [90, 10], armB: [80, 15] },
    ],
  },
  grabbed: {
    loop: true, dur: 16, step: 8, keys: [
      { t: 0, ...AIR, headFrame: 'hurt', lean: -10, armF: [120, 30], armB: [-140, 20], legF: [20, -10], legB: [-10, -10] },
      { t: 8, armF: [140, 20], armB: [-120, 30], legF: [5, -10], legB: [-25, -10] },
      { t: 16, armF: [120, 30], armB: [-140, 20], legF: [20, -10], legB: [-10, -10] },
    ],
  },
  helpless: {
    loop: true, dur: 16, step: 4, keys: [
      { t: 0, ...AIR, headFrame: 'hurt', armF: [160, 10], armB: [-160, -10], legF: [15, -10], legB: [-15, -10], extra: { ...AIR.extra, scarf: 175, sw: 0 } },
      { t: 4, armF: [100, 10], armB: [-100, -10] },
      { t: 8, armF: [160, 10], armB: [-160, -10], extra: { sw: 0.5 } },
      { t: 12, armF: [100, 10], armB: [-100, -10] },
      { t: 16, armF: [160, 10], armB: [-160, -10], extra: { sw: 1 } },
    ],
  },
  dizzy: {
    loop: true, dur: 48, step: 6, keys: [
      { t: 0, ...STAND, headFrame: 'hurt', lean: -14, armF: [60, 40], armB: [-60, -40], head: [-1, 0], extra: { sw: 0 } },
      { t: 24, ease: 'io', lean: 14, head: [1, 0], extra: { sw: 0.5 } },
      { t: 48, ease: 'io', lean: -14, head: [-1, 0], extra: { sw: 1 } },
    ],
  },
  // Victory: hop-hop-hop with both mittens punching the sky.
  win: {
    loop: true, dur: 40, step: 4, keys: [
      { t: 0, ...STAND, headFrame: 'happy', hip: [0, 0], sy: 0.86, sx: 1.12, armF: [150, -20], armB: [-60, -30], extra: { scarf: -60, sw: 0 } },
      { t: 8, ease: 'out', hip: [0, 6], sy: 1.08, sx: 0.94, armF: [175, 0], armB: [-90, -20], extra: { scarf: -150, sw: 0.25 } },
      { t: 16, ease: 'in', hip: [0, 0], sy: 0.86, sx: 1.12, armF: [150, -20], extra: { scarf: -60, sw: 0.5 } },
      { t: 20, armB: [175, 0], armF: [-60, -30], sy: 1 },
      { t: 28, ease: 'out', hip: [0, 6], sy: 1.08, sx: 0.94, extra: { scarf: -150, sw: 0.75 } },
      { t: 36, ease: 'in', hip: [0, 0], sy: 0.86, sx: 1.12, extra: { scarf: -60, sw: 1 } },
      { t: 40, armF: [150, -20], armB: [-60, -30], sy: 1, sx: 1 },
    ],
  },
  lose: {
    loop: true, dur: 48, step: 8, keys: [
      { t: 0, ...STAND, headFrame: 'hurt', lean: 14, head: [1, -2], armF: [10, 10], armB: [-10, 10], sy: 0.94, extra: { scarf: -20, amp: 3, sw: 0 } },
      { t: 24, ease: 'io', armF: [14, 14], extra: { sw: 0.5 } },
      { t: 48, ease: 'io', armF: [10, 10], extra: { sw: 1 } },
    ],
  },
  // Taunt: puffs up and squawks, mittens up like a boxer.
  taunt: {
    dur: 60, keys: [
      { t: 0, ...STAND },
      { t: 6, ease: 'out', lean: -10, sy: 0.9, sx: 1.1, armF: [60, 100], armB: [40, 100] },
      { t: 10, ease: 'in', lean: 8, sy: 1.12, sx: 0.92, headFrame: 'atk', armF: [110, 60], armB: [100, 70], hip: [0, 2], extra: { scarf: -120, sw: 0.3 } },
      { t: 16, armF: [100, 90], armB: [120, 50], hip: [0, 1] },
      { t: 22, armF: [120, 50], armB: [100, 90], extra: { sw: 0.6 } },
      { t: 28, armF: [100, 90], armB: [120, 50] },
      { t: 34, armF: [120, 50], armB: [100, 90], extra: { sw: 0.9 } },
      { t: 44, headFrame: 'happy', sy: 1, sx: 1, hip: [0, 0] },
      { t: 60, ease: 'io', ...STAND },
    ],
  },
  entrance: {
    dur: 40, keys: [
      { t: 0, ...STAND, ...BELLY, headFrame: 'happy' },
      { t: 14, headFrame: 'happy' },
      { t: 22, ease: 'out', rot: 0, hip: [0, 4], head: [0, 0], sy: 1.1, sx: 0.9, armF: [160, 0], armB: [-160, 0], legF: { to: [3, 0] }, legB: { to: [-3, 0] }, footF: 90, footB: 90, extra: { scarf: -150 } },
      { t: 30, ease: 'in', hip: [0, 0], sy: 0.8, sx: 1.2 },
      { t: 40, ease: 'io', ...STAND },
    ],
  },
};

export default {
  id: 'pip',
  name: 'Pip',
  title: 'The Frostbite Kid',
  blurb: 'A tiny, very loud penguin with a big scarf and bigger mittens. Slides everywhere, stacks chill on foes and freezes them solid.',
  difficulty: 2,
  palette,
  alts: [],
  stats: {},
  rig,
  anims,
  moves: {},
};
