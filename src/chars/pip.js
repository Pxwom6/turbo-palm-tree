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
  hip: [8, 11], neck: [9, 0], shF: [9, 3], shB: [5, 3], lgF: [10, 11], lgB: [6, 11],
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
  armF: { len: [5, 4], w: [4, 3], col: ['n', 'n'], sh: ['N', 'N'], hand: { d: 5, col: 'r', sh: 'R' } },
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
      L.taper(bx, by, hx + d[0] * 16, hy + d[1] * 16, 'i', 7, 1);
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
    armF: [-30, 16], armB: [-44, 8],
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
  armF: [-30, 16], armB: [-44, 8], legF: { to: [3, 0] }, legB: { to: [-3, 0] }, weapon: 0,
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
      { t: 36, ease: 'io', hip: [0, 0], sy: 1, sx: 1, armF: [-30, 16], armB: [-44, 8], extra: { sw: 0.5 } },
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
      { t: 0, ...AIR, sy: 1.06, sx: 0.95, armF: [100, -10], armB: [-100, 10], legF: [10, -10], legB: [-10, -5], extra: { ...AIR.extra, scarf: -165, sw: 0 } },
      { t: 8, armF: [112, -20], armB: [-112, 20], extra: { sw: 0.5 } },
      { t: 16, armF: [100, -10], armB: [-100, 10], extra: { sw: 1 } },
    ],
  },
  fall: {
    loop: true, dur: 16, step: 4, keys: [
      { t: 0, ...AIR, armF: [196, 10], armB: [150, 10], legF: [25, -15], legB: [-20, -10], extra: { ...AIR.extra, scarf: 170, sw: 0 } },
      { t: 8, armF: [204, 14], armB: [158, 14], legF: [18, -10], legB: [-25, -15], extra: { sw: 0.5 } },
      { t: 16, armF: [196, 10], armB: [150, 10], legF: [25, -15], legB: [-20, -10], extra: { sw: 1 } },
    ],
  },
  // Double jump: frantic flapping — he really thinks he can fly.
  djump: {
    dur: 20, keys: [
      { t: 0, ...AIR, headFrame: 'atk', armF: [200, 0], armB: [150, 0], legF: [10, -30], legB: [-10, -30], sy: 1.1, sx: 0.92, extra: { ...AIR.extra, scarf: -170, sw: 0 } },
      { t: 3, armF: [95, 0], armB: [-95, 0], sy: 1, sx: 1 },
      { t: 6, armF: [200, 0], armB: [150, 0], extra: { sw: 0.3 } },
      { t: 9, armF: [95, 0], armB: [-95, 0] },
      { t: 12, armF: [200, 0], armB: [150, 0], extra: { sw: 0.6 } },
      { t: 15, armF: [100, 0], armB: [-100, 0] },
      { t: 20, ease: 'io', headFrame: 'idle', armF: [110, -15], armB: [-110, 15], extra: { sw: 1 } },
    ],
  },
  land: {
    dur: 8, keys: [
      { t: 0, ...STAND, sy: 0.78, sx: 1.2, armF: [80, 10], armB: [-80, -10], extra: { scarf: -30 } },
      { t: 8, ease: 'out', sy: 1, sx: 1, armF: [-30, 16], armB: [-44, 8], extra: { scarf: -120 } },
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
      { t: 0, ...AIR, headFrame: 'hurt', armF: [150, 30], armB: [-150, -30], legF: [40, -20], legB: [-30, -20], rot: 0, pivot: [0, 14], extra: { ...AIR.extra, scarf: 150, sw: 0 } },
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
      { t: 24, rot: 360, sy: 1, legF: { to: [3, 0] }, legB: { to: [-3, 0] }, armF: [-30, 16], armB: [-44, 8] },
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
      { t: 0, ...AIR, headFrame: 'hurt', armF: [200, 10], armB: [150, 10], legF: [15, -10], legB: [-15, -10], extra: { ...AIR.extra, scarf: 175, sw: 0 } },
      { t: 4, armF: [105, 10], armB: [-105, -10] },
      { t: 8, armF: [200, 10], armB: [150, 10], extra: { sw: 0.5 } },
      { t: 12, armF: [105, 10], armB: [-105, -10] },
      { t: 16, armF: [200, 10], armB: [150, 10], extra: { sw: 1 } },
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
      { t: 0, ...STAND, headFrame: 'happy', hip: [0, 0], sy: 0.86, sx: 1.12, armF: [190, -10], armB: [-60, -30], extra: { scarf: -60, sw: 0 } },
      { t: 8, ease: 'out', hip: [0, 6], sy: 1.08, sx: 0.94, armF: [200, 0], armB: [-90, -20], extra: { scarf: -150, sw: 0.25 } },
      { t: 16, ease: 'in', hip: [0, 0], sy: 0.86, sx: 1.12, armF: [190, -10], extra: { scarf: -60, sw: 0.5 } },
      { t: 20, armB: [175, 0], armF: [-60, -30], sy: 1 },
      { t: 28, ease: 'out', hip: [0, 6], sy: 1.08, sx: 0.94, extra: { scarf: -150, sw: 0.75 } },
      { t: 36, ease: 'in', hip: [0, 0], sy: 0.86, sx: 1.12, extra: { scarf: -60, sw: 1 } },
      { t: 40, armF: [190, -10], armB: [-60, -30], sy: 1, sx: 1 },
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

// ----- attack animations
const HOLD = (t, extra = {}) => ({ t, ...extra });

Object.assign(anims, {
  // Rapid mitten jabs: left, right, then a flurry capped by a frosty haymaker.
  jab: {
    dur: 16, keys: [
      { t: 0, ...STAND },
      { t: 2, ease: 'out', lean: -6, armF: [30, 80], hip: [-1, 0], extra: { scarf: -100 } },
      { t: 4, ease: 'in', headFrame: 'atk', lean: 12, hip: [2, 0], armF: [92, 0], armB: [-60, 20], legF: { to: [5, 0] }, extra: { scarf: -150, sw: 0.3 } },
      HOLD(8, { armF: [90, 4] }),
      { t: 16, ease: 'io', ...STAND },
    ],
  },
  jab2: {
    dur: 18, keys: [
      { t: 0, ...STAND, headFrame: 'atk', lean: 10, hip: [2, 0], armF: [80, 10], armB: [-40, 40] },
      { t: 2, ease: 'out', lean: 4, armF: [0, 40], armB: [20, 80] },
      { t: 5, ease: 'in', lean: 16, hip: [3, 0], armB: [94, 0], armF: [-50, 30], legF: { to: [6, 0] }, extra: { scarf: -150, sw: 0.5 } },
      HOLD(9, { armB: [92, 4] }),
      { t: 18, ease: 'io', ...STAND },
    ],
  },
  jab3: {
    dur: 40, keys: [
      { t: 0, ...STAND, headFrame: 'atk', lean: 14, hip: [2, 0], armB: [90, 0], armF: [0, 60], extra: { scarf: -140 } },
      { t: 3, armF: [95, 0], armB: [10, 70], lean: 16, extra: { sw: 0.2 } },
      { t: 6, armF: [20, 70], armB: [92, 0], extra: { sw: 0.4 } },
      { t: 9, armF: [88, 0], armB: [10, 70], lean: 18, extra: { sw: 0.6 } },
      { t: 12, armF: [20, 70], armB: [98, 0], extra: { sw: 0.8 } },
      { t: 15, armF: [100, 0], armB: [10, 70], extra: { sw: 1 } },
      { t: 18, armF: [20, 70], armB: [90, 0], extra: { sw: 1.2 } },
      { t: 21, ease: 'out', lean: -12, hip: [-2, 0], armF: [-110, 50], armB: [60, 60], sy: 0.94, extra: { scarf: -90 } },
      { t: 25, ease: 'in', lean: 24, hip: [4, 0], armF: [94, 0], armB: [-90, 0], sy: 1.04, legF: { to: [8, 0] }, extra: { scarf: -165, sw: 1.5 } },
      HOLD(30, { armF: [92, 2] }),
      { t: 40, ease: 'io', ...STAND },
    ],
  },
  // Headbutt: rock back, then throw the whole round head forward.
  ftilt: {
    dur: 28, keys: [
      { t: 0, ...STAND },
      { t: 5, ease: 'out', lean: -20, hip: [-2, 0], head: [-1, 0], armF: [-70, 10], armB: [-80, 10], sy: 1.05, extra: { scarf: -70 } },
      { t: 8, ease: 'in', headFrame: 'atk', lean: 26, hip: [3, 0], head: [3, -1], armF: [-60, 0], armB: [-75, 0], legF: { to: [7, 0] }, sy: 0.96, extra: { scarf: -170, sw: 0.4 } },
      HOLD(14, { lean: 24 }),
      { t: 28, ease: 'io', ...STAND },
    ],
  },
  // Beak peck straight up.
  utilt: {
    dur: 24, keys: [
      { t: 0, ...STAND },
      { t: 4, ease: 'out', hip: [0, -1], sy: 0.86, sx: 1.1, lean: 10, head: [0, -1], armF: [-30, 20], armB: [-50, 20] },
      { t: 6, ease: 'in', headFrame: 'atk', hip: [0, 2], sy: 1.12, sx: 0.9, lean: -14, head: [0, 2], armF: [-80, 0], armB: [-95, 0], extra: { scarf: -40, sw: 0.4 } },
      HOLD(12, { head: [0, 2] }),
      { t: 24, ease: 'io', ...STAND },
    ],
  },
  // Slide kick along the floor.
  dtilt: {
    dur: 24, keys: [
      { t: 0, ...STAND },
      { t: 3, ease: 'out', hip: [-1, -1], sy: 0.86, lean: -12, legF: [60, -60], armF: [40, 60] },
      { t: 5, ease: 'in', headFrame: 'atk', lean: -26, hip: [2, -1], legF: [94, 0], footF: 100, armF: [-100, 0], armB: [-110, 0], sy: 0.9, extra: { scarf: -60, sw: 0.4 } },
      HOLD(11, { legF: [92, 0] }),
      { t: 24, ease: 'io', ...STAND },
    ],
  },
  // Dash attack: a long, fast belly slide.
  dash: {
    dur: 38, keys: [
      { t: 0, ...STAND, lean: 18, hip: [1, -1], armF: [-120, 20], armB: [-130, 20], sy: 0.9, headFrame: 'atk' },
      { t: 3, ease: 'out', lean: 30, hip: [2, 1], sy: 1.08, sx: 0.94, armF: [170, 0], armB: [-170, 0] },
      { t: 6, ease: 'in', ...BELLY, extra: { ...BELLY.extra, sw: 0 } },
      { t: 12, armF: [-6, 0], legF: [16, -4], extra: { sw: 0.5 } },
      { t: 20, armF: [-14, 0], legF: [6, -4], extra: { sw: 1 } },
      { t: 28, extra: { sw: 1.5 } },
      { t: 38, ease: 'io', ...STAND },
    ],
  },
  // Haymaker: winds the mitten all the way back, then everything goes into it.
  fstrong: {
    dur: 50, keys: [
      { t: 0, ...STAND },
      { t: 7, ease: 'out', headFrame: 'atk', lean: -18, hip: [-2, 0], armF: [-140, 50], armB: [60, 40], sx: 0.94, sy: 1.04, legF: { to: [4, 0] }, legB: { to: [-5, 0] }, extra: { scarf: -60 } },
      HOLD(10, { armF: [-146, 54], lean: -20 }),
      { t: 14, ease: 'in', lean: 24, hip: [4, 0], armF: [92, 0], armB: [-90, 0], sx: 1.08, sy: 0.95, legF: { to: [9, 0] }, legB: { to: [-4, 0] }, extra: { scarf: -170, sw: 0.4 } },
      HOLD(18, { armF: [95, 0] }),
      HOLD(32, { lean: 20, sx: 1, sy: 1 }),
      { t: 50, ease: 'io', ...STAND },
    ],
  },
  // Snow geyser uppercut: squat, then rocket both mittens skyward.
  ustrong: {
    dur: 44, keys: [
      { t: 0, ...STAND },
      { t: 6, ease: 'out', hip: [0, -2], sy: 0.78, sx: 1.18, lean: 8, armF: [-20, 100], armB: [-30, 100], headFrame: 'atk' },
      { t: 9, ease: 'in', hip: [0, 5], sy: 1.16, sx: 0.88, lean: -6, armF: [178, 0], armB: [170, 0], legF: [10, -10], legB: [-10, -10], extra: { scarf: -20, sw: 0.4 } },
      HOLD(15, { hip: [0, 6] }),
      { t: 22, ease: 'in', hip: [0, 0], sy: 0.84, sx: 1.12, legF: { to: [3, 0] }, legB: { to: [-3, 0] }, armF: [120, 20], armB: [110, 20] },
      { t: 28, sy: 1, sx: 1 },
      { t: 44, ease: 'io', ...STAND },
    ],
  },
  // Spinning flipper sweep: low, hits in front then behind.
  dstrong: {
    dur: 46, keys: [
      { t: 0, ...STAND },
      { t: 6, ease: 'out', hip: [0, -2], sy: 0.8, sx: 1.16, armF: [-80, 60], armB: [80, 60], headFrame: 'atk' },
      { t: 9, ease: 'in', armF: [96, 0], armB: [-96, 0], sy: 0.78, sx: 1.2, extra: { scarf: -60, sw: 0.3 } },
      HOLD(12, { armF: [98, 0] }),
      { t: 13, ease: 'step', headFlip: true, armF: [-96, 0], armB: [96, 0], extra: { scarf: 60 } },
      { t: 16, armF: [-98, 0], extra: { sw: 0.7 } },
      HOLD(26, { headFlip: true }),
      { t: 30, ease: 'step', headFlip: false, extra: { scarf: -100 } },
      { t: 46, ease: 'io', ...STAND },
    ],
  },
  // Aerials
  nair: {
    dur: 30, keys: [
      { t: 0, ...AIR, headFrame: 'atk', armF: [92, 0], armB: [-92, 0], legF: [40, -40], legB: [-30, -40], pivot: [0, 13], rot: 0 },
      { t: 4, rot: 0 },
      { t: 12, rot: 360, extra: { sw: 0.5 } },
      { t: 20, rot: 720, extra: { sw: 1 } },
      { t: 30, ease: 'io', ...AIR, pivot: [0, 13], rot: 720 },
    ],
  },
  fair: {
    dur: 30, keys: [
      { t: 0, ...AIR },
      { t: 4, ease: 'out', headFrame: 'atk', lean: -12, armF: [175, 0], armB: [165, 0], legF: [-10, -10], legB: [-20, -10], extra: { scarf: -100 } },
      { t: 7, ease: 'in', lean: 16, armF: [70, 0], armB: [62, 0], legF: [40, -30], extra: { scarf: -170, sw: 0.4 } },
      { t: 10, armF: [45, 0], armB: [40, 0] },
      HOLD(16, { armF: [42, 0] }),
      { t: 30, ease: 'io', ...AIR },
    ],
  },
  bair: {
    dur: 28, keys: [
      { t: 0, ...AIR },
      { t: 4, ease: 'out', headFlip: true, lean: 12, armF: [80, 40], extra: { scarf: -170 } },
      { t: 7, ease: 'in', headFrame: 'atk', lean: -16, armF: [-102, 0], armB: [-60, 0], legF: [40, -30], legB: [-60, -20], extra: { scarf: 120, sw: 0.4 } },
      HOLD(12, { armF: [-100, 0] }),
      { t: 20, ease: 'step', headFlip: false },
      { t: 28, ease: 'io', ...AIR },
    ],
  },
  uair: {
    dur: 26, keys: [
      { t: 0, ...AIR },
      { t: 3, ease: 'out', armF: [70, 40], armB: [-70, 40], sy: 0.92 },
      { t: 6, ease: 'in', headFrame: 'atk', armF: [172, 0], armB: [188, 0], sy: 1.1, sx: 0.92, extra: { scarf: -30, sw: 0.4 } },
      HOLD(12, { armF: [176, 0], armB: [184, 0] }),
      { t: 26, ease: 'io', ...AIR },
    ],
  },
  dair: {
    dur: 34, keys: [
      { t: 0, ...AIR },
      { t: 5, ease: 'out', sy: 0.86, armF: [160, 0], armB: [-160, 0], legF: [70, -90], legB: [50, -90], extra: { scarf: -150 } },
      { t: 8, ease: 'in', headFrame: 'atk', sy: 1.12, sx: 0.92, armF: [140, 20], armB: [-140, -20], legF: [4, 0], legB: [-4, 0], footF: 100, footB: 80, extra: { scarf: 175, sw: 0.4 } },
      HOLD(20, { extra: { sw: 0.8 } }),
      { t: 34, ease: 'io', ...AIR },
    ],
  },

  // Specials
  sspecial: {
    dur: 44, keys: [
      { t: 0, ...STAND },
      { t: 5, ease: 'out', headFrame: 'atk', lean: -12, hip: [0, 2], sy: 1.12, sx: 0.9, armF: [170, 0], armB: [-170, 0], extra: { scarf: -60 } },
      { t: 8, ease: 'in', ...BELLY, extra: { ...BELLY.extra, sw: 0 } },
      { t: 14, armF: [-4, 0], legF: [20, -4], legB: [-16, -4], extra: { sw: 0.5 } },
      { t: 20, armF: [-14, 0], legF: [0, -4], legB: [4, -4], extra: { sw: 1 } },
      { t: 26, armF: [-4, 0], legF: [20, -4], legB: [-16, -4], extra: { sw: 1.5 } },
      { t: 34, armF: [-14, 0], legF: [6, -4], legB: [-6, -4], extra: { sw: 2 } },
      { t: 44, ease: 'io', ...STAND },
    ],
  },
  sspecialAir: {
    dur: 34, keys: [
      { t: 0, ...AIR, headFrame: 'atk', sy: 0.9, armF: [170, 0], armB: [-170, 0] },
      { t: 5, ease: 'in', ...BELLY, pivot: [0, 12], extra: { ...BELLY.extra, sw: 0 } },
      { t: 12, armF: [-4, 0], legF: [20, -4], extra: { sw: 0.5 } },
      { t: 20, armF: [-14, 0], legF: [6, -4], extra: { sw: 1 } },
      { t: 34, ease: 'io', ...AIR },
    ],
  },
  dspecial: {
    dur: 34, keys: [
      { t: 0, ...STAND },
      { t: 5, ease: 'out', hip: [0, -2], sy: 0.8, sx: 1.16, armF: [70, 110], armB: [60, 110], headFrame: 'hurt', head: [0, -1], extra: { scarf: -80, amp: 4 } },
      { t: 8, ease: 'in', sy: 1.14, sx: 0.9, hip: [0, 1], armF: [140, 0], armB: [-140, 0], legF: { to: [5, 0] }, legB: { to: [-5, 0] }, headFrame: 'atk', head: [0, 0], extra: { scarf: -170, amp: 12, sw: 0.4 } },
      HOLD(14, { armF: [146, 0], armB: [-146, 0] }),
      { t: 34, ease: 'io', ...STAND },
    ],
  },
  dspecialAir: {
    dur: 72, keys: [
      { t: 0, ...AIR },
      { t: 4, ease: 'out', headFrame: 'atk', sy: 0.9, armF: [4, 0], armB: [-8, 0], legF: [80, -110], legB: [60, -110], weapon: 0, extra: { ...AIR.extra, ice: 2, scarf: -110 } },
      HOLD(11, { sy: 0.88 }),
      { t: 13, ease: 'in', sy: 1.12, sx: 0.92, extra: { scarf: 178, sw: 0.5 } },
      { t: 30, extra: { sw: 1.5 } },
      { t: 50, extra: { sw: 2.5 } },
      { t: 72, extra: { sw: 3.5 } },
    ],
  },
  counterhit: undefined,
});
delete anims.counterhit;

// Snowball: same timeline, three sizes of ball (anim is swapped while packing).
function snowAnim(size) {
  return {
    dur: 40, keys: [
      { t: 0, ...STAND },
      { t: 4, ease: 'out', hip: [0, -1], sy: 0.9, lean: 18, armF: [40, 40], armB: [30, 40], extra: { scarf: -100 } },
      { t: 8, armF: [62, 50], armB: [50, 54], extra: { ball: 1, sw: 0.2 } },
      { t: 12, headFrame: 'atk', armF: [70, 60], armB: [58, 66], extra: { ball: size, sw: 0.4 } },
      { t: 16, ease: 'out', lean: -14, hip: [-1, 0], sy: 1.04, armF: [195, 20], armB: [-70, 0], extra: { scarf: -60, sw: 0.6 } },
      { t: 19, ease: 'in', lean: 20, hip: [3, 0], sy: 0.96, armF: [84, 0], armB: [-90, 0], legF: { to: [7, 0] }, extra: { ball: 0, scarf: -165, sw: 0.8 } },
      HOLD(26, { armF: [70, 0] }),
      { t: 40, ease: 'io', ...STAND },
    ],
  };
}
anims.nspecial = snowAnim(1);
anims.nspecial2 = snowAnim(2);
anims.nspecial3 = snowAnim(3);

// Ice Rocket: riding a big icicle firework. Three tilts for steering.
function rocketAnim(r) {
  const RIDE = { headFrame: 'atk', armF: [178, 0], armB: [170, 0], weapon: 0, legF: [14, -10], legB: [-12, -10], pivot: [0, 16] };
  return {
    dur: 52, keys: [
      { t: 0, ...STAND, hip: [0, -2], sy: 0.84, sx: 1.14, armF: [120, 40], armB: [100, 40], extra: { scarf: -80 } },
      { t: 6, ease: 'out', ...RIDE, sy: 1.06, sx: 0.95, rot: 0, extra: { ...EX, ice: 1, scarf: -10, sw: 0 } },
      { t: 10, ease: 'in', rot: r, sy: 1, sx: 1, extra: { sw: 0.5 } },
      { t: 16, legF: [-10, -10], legB: [12, -10], extra: { sw: 1 } },
      { t: 22, legF: [14, -10], legB: [-12, -10], extra: { sw: 1.5 } },
      { t: 28, legF: [-10, -10], legB: [12, -10], extra: { sw: 2 } },
      { t: 34, legF: [14, -10], legB: [-12, -10], extra: { sw: 2.5 } },
      { t: 37, ease: 'step', extra: { ice: 0 } },
      { t: 44, ease: 'out', rot: 0, armF: [150, 10], armB: [-150, -10] },
      { t: 52, ease: 'io', ...AIR },
    ],
  };
}
anims.uspecial = rocketAnim(22);
anims.uspecialF = rocketAnim(48);
anims.uspecialB = rocketAnim(-6);

// Throws
Object.assign(anims, {
  throwf: {
    dur: 28, keys: [
      { t: 0, ...STAND, lean: 8, armF: [90, 10], armB: [80, 15], headFrame: 'atk' },
      { t: 5, ease: 'out', lean: -22, hip: [-2, 0], head: [-1, 0] },
      { t: 9, ease: 'in', lean: 26, hip: [3, 0], head: [3, -1], armF: [-60, 0], armB: [-70, 0], legF: { to: [7, 0] }, extra: { scarf: -170, sw: 0.5 } },
      HOLD(16, { lean: 22 }),
      { t: 28, ease: 'io', ...STAND },
    ],
  },
  throwb: {
    dur: 30, keys: [
      { t: 0, ...STAND, lean: 8, armF: [90, 10], armB: [80, 15], headFrame: 'atk', pivot: [0, 12], rot: 0 },
      { t: 10, ease: 'in', rot: -200, armF: [100, 0], armB: [100, 0], extra: { sw: 0.5 } },
      { t: 12, ease: 'step', rot: 0, headFlip: true, lean: -20, armF: [-100, 0], armB: [-90, 0], extra: { scarf: 60 } },
      HOLD(20, { lean: -16 }),
      { t: 22, ease: 'step', headFlip: false },
      { t: 30, ease: 'io', ...STAND },
    ],
  },
  throwu: {
    dur: 28, keys: [
      { t: 0, ...STAND, lean: 8, armF: [90, 10], armB: [80, 15], headFrame: 'atk' },
      { t: 5, ease: 'out', hip: [0, -2], sy: 0.82, sx: 1.15, lean: 14 },
      { t: 9, ease: 'in', hip: [0, 3], sy: 1.14, sx: 0.9, lean: -14, head: [0, 4], armF: [176, 0], armB: [168, 0], extra: { scarf: -30, sw: 0.5 } },
      HOLD(16, { head: [0, 4] }),
      { t: 28, ease: 'io', ...STAND },
    ],
  },
  throwd: {
    dur: 30, keys: [
      { t: 0, ...STAND, lean: 8, armF: [90, 10], armB: [80, 15], headFrame: 'atk' },
      { t: 6, ease: 'out', hip: [0, 6], sy: 1.1, armF: [170, 0], armB: [-170, 0], legF: [10, -10], legB: [-10, -10] },
      { t: 10, ease: 'in', ...BELLY, rot: 80, pivot: [0, 6], extra: { ...BELLY.extra, sw: 0.4 } },
      HOLD(18, { rot: 80 }),
      { t: 30, ease: 'io', ...STAND },
    ],
  },
});

// ---------------------------------------------------------------------------
// CHILL — per-target frost stacks.

const CHILL_MAX = 3, CHILL_MELT = 360;

function chillTable(f) {
  if (!f.data.chill || typeof f.data.chill !== 'object') f.data.chill = {};
  return f.data.chill;
}

// Called whenever an ice-element hit from Pip lands on `t`.
function addChill(f, t, n = 1) {
  if (!f || !t || t === f || !f.data || t.dead || !f.char || f.char.id !== 'pip') return;
  if (t.team === f.team) return;
  const tab = chillTable(f);
  const s = tab[t.id] || (tab[t.id] = { n: 0, t: 0 });
  s.t = 0;
  if (s.n >= CHILL_MAX) {
    s.n = 0;
    f.data.freezes = (f.data.freezes || 0) + 1;
    if (t.state === 'frozen' || t.launchK >= 5.5) {
      // Already flying (or already an ice cube): the frost shatters for bonus damage.
      t.pct += 4; t.tally.taken += 4; f.tally.dealt += 4;
      f.world.emit({ type: 'fx', name: 'iceBreak', x: t.x, y: t.y - t.stats.h * 0.5, dir: 1 });
      f.sfx('freeze', 0.8);
    } else {
      t.applyEffect('freeze', 24, f);
    }
    return;
  }
  s.n = Math.min(CHILL_MAX, s.n + n);
  f.world.emit({ type: 'fx', name: 'pip:flake', x: t.x, y: t.y - t.stats.h - 4, dir: 1, owner: f.id, char: 'pip', pal: f.pal });
}
const chillOnHit = (n) => (f, t) => addChill(f, t, n);

function maxChill(f) {
  let m = 0;
  const tab = f.data && f.data.chill;
  if (!tab) return 0;
  for (const k in tab) if (tab[k].n > m) m = tab[k].n;
  return m;
}

function overStage(f, w) {
  const st = w && w.stage;
  if (!st) return true;
  for (const p of st.platforms) if (f.x >= p.x - 6 && f.x <= p.x + p.w + 6 && p.y >= f.y - 2) return true;
  return false;
}

// ---------------------------------------------------------------------------
// Moves

const ICE = { element: 'ice' };
const SB = [null,
  { r: 4, dmg: 5, angle: 45, bkb: 2.3, kbg: 1.4, element: 'ice' },
  { r: 6, dmg: 8, angle: 45, bkb: 2.8, kbg: 2.4, element: 'ice' },
  { r: 8, dmg: 12, angle: 42, bkb: 3.3, kbg: 3.6, element: 'ice' },
];

const moves = {
  jab: {
    anim: 'jab', total: 16, sfx: { 3: 'swingS' }, next: { from: 6, move: 'jab2' },
    hitboxes: [
      { start: 3, end: 5, at: 'handF', r: 5, dmg: 2.5, angle: 70, bkb: 1.4, kbg: 0.3 },
      { start: 3, end: 5, at: 'elF', r: 4, dmg: 2.5, angle: 70, bkb: 1.4, kbg: 0.3 },
    ],
  },
  jab2: {
    anim: 'jab2', total: 18, sfx: { 4: 'swingS' }, next: { from: 7, move: 'jab3' },
    hitboxes: [
      { start: 4, end: 6, at: 'handB', r: 5, dmg: 2.5, angle: 70, bkb: 1.5, kbg: 0.3 },
      { start: 4, end: 6, at: 'chest', off: [6, 0], r: 4, dmg: 2.5, angle: 70, bkb: 1.5, kbg: 0.3 },
    ],
  },
  jab3: {
    anim: 'jab3', total: 40, sfx: { 3: 'swingS', 9: 'swingS', 15: 'swingS', 24: 'swingM' },
    events: { 25: (f) => { f.fx('pip:frost', { x: 13, y: 12 }); } },
    hitboxes: [
      { start: 3, end: 19, x: 11, y: 12, r: 7, dmg: 1, angle: 20, fixed: 1.2, rehit: 4, group: 0, hitlag: 0.5, selfLag: 1 },
      { start: 25, end: 27, at: 'handF', r: 6, dmg: 4, angle: 40, bkb: 3.0, kbg: 2.2, group: 1, ...ICE },
    ],
    onHit: (f, t, hb) => { if (hb.element === 'ice') addChill(f, t, 1); },
  },
  ftilt: {
    anim: 'ftilt', total: 28, sfx: { 6: 'swingM' },
    hitboxes: [
      { start: 7, end: 10, at: 'head', off: [2, 0], r: 6.5, dmg: 8, angle: 38, bkb: 2.7, kbg: 2.4 },
    ],
  },
  utilt: {
    anim: 'utilt', total: 24, sfx: { 5: 'swingS' },
    hitboxes: [
      { start: 5, end: 9, at: 'head', off: [3, 5], r: 6, dmg: 7, angle: 88, bkb: 2.8, kbg: 2.1 },
      { start: 5, end: 7, at: 'head', off: [0, 0], r: 6, dmg: 6, angle: 85, bkb: 2.7, kbg: 1.9 },
    ],
  },
  dtilt: {
    anim: 'dtilt', total: 24, sfx: { 4: 'swingS' }, vel: [{ from: 4, to: 7, vx: 2.4 }],
    hitboxes: [
      { start: 5, end: 9, at: 'toeF', r: 5, dmg: 6, angle: 22, bkb: 2.6, kbg: 1.6 },
      { start: 5, end: 9, at: 'footF', r: 4, dmg: 6, angle: 22, bkb: 2.6, kbg: 1.6 },
    ],
  },
  dash: {
    anim: 'dash', total: 38, sfx: { 3: 'whoosh' }, friction: 1.3,
    vel: [{ f: 5, vx: 4.6 }],
    onFrame: (f, w, t) => { if (t >= 6 && t <= 24 && t % 4 === 1) f.fx('pip:frost', { x: -6, y: 2 }); },
    hitboxes: [
      { start: 6, end: 12, at: 'head', r: 7, dmg: 9, angle: 40, bkb: 3.0, kbg: 2.2 },
      { start: 13, end: 24, at: 'head', r: 6, dmg: 6, angle: 50, bkb: 2.6, kbg: 1.6 },
    ],
  },
  fstrong: {
    anim: 'fstrong', total: 50, charge: { frame: 8, max: 60, mult: 0.4 }, sfx: { 12: 'swingL' },
    events: { 14: (f) => { f.fx('pip:frostpunch', { x: 16, y: 12 }); f.sfx('freeze', 0.4); } },
    hitboxes: [
      { start: 13, end: 16, at: 'handF', r: 7, dmg: 17, angle: 38, bkb: 3.4, kbg: 6.4, ...ICE },
      { start: 13, end: 16, at: 'elF', r: 5, dmg: 14, angle: 40, bkb: 3.2, kbg: 5.6, ...ICE },
    ],
    onHit: chillOnHit(1),
  },
  ustrong: {
    anim: 'ustrong', total: 44, charge: { frame: 6, max: 60, mult: 0.4 }, sfx: { 8: 'swingL' },
    events: { 10: (f) => f.fx('pip:frost', { x: 2, y: 34 }) },
    hitboxes: [
      { start: 9, end: 13, at: 'handF', r: 7, dmg: 15, angle: 88, bkb: 3.3, kbg: 6.0 },
      { start: 9, end: 13, at: 'handB', r: 6, dmg: 14, angle: 88, bkb: 3.2, kbg: 5.6 },
      { start: 8, end: 10, at: 'head', r: 7, dmg: 11, angle: 85, bkb: 3.0, kbg: 4.2 },
    ],
  },
  dstrong: {
    anim: 'dstrong', total: 46, charge: { frame: 6, max: 60, mult: 0.4 }, sfx: { 8: 'swingM', 13: 'swingL' },
    hitboxes: [
      { start: 9, end: 11, at: 'handF', r: 6.5, dmg: 13, angle: 28, bkb: 3.2, kbg: 5.6, group: 0 },
      { start: 9, end: 11, at: 'elF', r: 5, dmg: 12, angle: 28, bkb: 3.1, kbg: 5.0, group: 0 },
      { start: 14, end: 16, at: 'handF', r: 6.5, dmg: 13, angle: 152, bkb: 3.2, kbg: 5.8, group: 1 },
      { start: 14, end: 16, at: 'elF', r: 5, dmg: 12, angle: 152, bkb: 3.1, kbg: 5.2, group: 1 },
    ],
  },

  nair: {
    anim: 'nair', total: 30, landLag: 7, autocancel: [3, 24], sfx: { 4: 'swingM', 12: 'swingS' },
    hitboxes: [
      { start: 5, end: 9, at: 'chest', r: 9.5, dmg: 8, angle: 45, bkb: 2.8, kbg: 2.8, dir: 'away' },
      { start: 10, end: 19, at: 'chest', r: 8.5, dmg: 5, angle: 50, bkb: 2.4, kbg: 1.8, dir: 'away' },
    ],
  },
  fair: {
    anim: 'fair', total: 30, landLag: 9, autocancel: [3, 22], sfx: { 5: 'swingM' },
    hitboxes: [
      { start: 6, end: 9, at: 'handF', r: 6.5, dmg: 9, angle: 40, bkb: 2.8, kbg: 3.6, ...ICE },
      { start: 6, end: 9, at: 'elF', r: 5, dmg: 9, angle: 40, bkb: 2.7, kbg: 3.2, ...ICE },
    ],
    onHit: chillOnHit(1),
  },
  bair: {
    anim: 'bair', total: 28, landLag: 9, autocancel: [3, 20], sfx: { 5: 'swingM' },
    hitboxes: [
      { start: 7, end: 10, at: 'handF', r: 6.5, dmg: 11, angle: 145, bkb: 3.0, kbg: 4.1, ...ICE },
      { start: 7, end: 10, at: 'elF', r: 5, dmg: 9, angle: 145, bkb: 2.8, kbg: 3.6, ...ICE },
    ],
    onHit: chillOnHit(1),
  },
  uair: {
    anim: 'uair', total: 26, landLag: 7, autocancel: [3, 18], sfx: { 4: 'swingS' },
    hitboxes: [
      { start: 5, end: 9, at: 'handF', r: 7, dmg: 8, angle: 85, bkb: 2.6, kbg: 2.9, ...ICE },
      { start: 5, end: 9, at: 'handB', r: 6, dmg: 7, angle: 85, bkb: 2.6, kbg: 2.6, ...ICE },
    ],
    onHit: chillOnHit(1),
  },
  dair: {
    anim: 'dair', total: 34, landLag: 13, autocancel: [4, 26], sfx: { 7: 'swingM' },
    // A ground-pound: a tiny hang in the air, then a stomp.
    vel: [{ from: 0, to: 6, vy: -0.4 }, { f: 7, vy: -5 }],
    hitboxes: [
      { start: 8, end: 11, at: 'footF', r: 7, dmg: 11, angle: 275, bkb: 2.4, kbg: 3.8 },
      { start: 8, end: 11, at: 'footB', r: 6, dmg: 11, angle: 275, bkb: 2.4, kbg: 3.8 },
      { start: 12, end: 20, at: 'footF', r: 6, dmg: 7, angle: 70, bkb: 2.4, kbg: 1.8 },
      { start: 8, end: 20, at: 'hip', r: 6, dmg: 6, angle: 70, bkb: 2.4, kbg: 1.6 },
    ],
  },

  // SNOWBALL — hold special to pack it bigger, release to lob it.
  nspecial: {
    anim: 'nspecial', total: 40, sfx: { 6: 'swingS', 17: 'swingM' }, gravity: 0.6, drift: 0.4,
    onStart: (f, w) => {
      f.moveData.pack = 0; f.moveData.size = 1;
      // CPUs cannot hold the button through this hook: plan a pack time instead.
      if (f.cpu) {
        const o = f.nearestOpponent();
        const d = o ? Math.abs(o.x - f.x) : 0;
        f.moveData.cpuPack = d > 140 ? (w.rng.chance(0.5) ? 54 : 26) : d > 80 ? (w.rng.chance(0.5) ? 26 : 0) : 0;
      }
    },
    onFrame: (f, w, t) => {
      const md = f.moveData;
      if (t === 12) {
        const held = f.held('special') || (f.cpu && md.cpuPack > md.pack);
        if (held && md.pack < 72) {
          md.pack++;
          f.mf = 11;
          const size = md.pack >= 50 ? 3 : md.pack >= 22 ? 2 : 1;
          if (size !== md.size) {
            md.size = size; f.flash = 4; f.sfx('charge', 0.5);
            f.fx('pip:flake', { x: 9, y: 12 });
          }
          if (md.pack % 9 === 1) f.fx('pip:frost', { x: 8, y: 6 });
          f.setAnim(size === 1 ? 'nspecial' : 'nspecial' + size, 0); f.af = f.mf;
        }
      }
      if (t === 19) {
        const s = md.size || 1;
        const v = [null, [3.9, 2.9], [3.3, 2.7], [2.8, 2.4]][s];
        f.shoot('snowball', { x: 10, y: 22, vx: v[0], vy: v[1], data: { size: s } });
        f.sfx('shoot', 0.6);
      }
    },
    ai: { type: 'projectile', range: [50, 210], air: true },
  },

  // BELLY ROCKET — flop and rocket along the ground; jump-cancel after a few frames.
  sspecial: {
    anim: 'sspecial', total: 44, edgeSlide: true, friction: 0.55, air: 'sspecialAir', iasa: 18,
    sfx: { 6: 'whoosh', 8: 'dash' },
    vel: [{ from: 0, to: 4, vx: 0.6 }, { f: 8, vx: 6.0 }],
    onFrame: (f, w, t) => {
      if (t >= 8 && t <= 34 && t % 3 === 0) f.fx('pip:frost', { x: -8, y: 2 });
      if (!f.ground && t > 8 && t < 30) f.vx *= 0.99;
    },
    hitboxes: [
      { start: 8, end: 16, at: 'head', r: 7, dmg: 9, angle: 35, bkb: 3.1, kbg: 2.5 },
      { start: 17, end: 32, at: 'head', r: 6, dmg: 6, angle: 42, bkb: 2.6, kbg: 1.8 },
    ],
    ai: { type: 'rush', range: [30, 150], recovery: 'side' },
  },
  sspecialAir: {
    anim: 'sspecialAir', total: 34, special: true, limit: 1, landLag: 10, noDrift: true,
    gravity: (t) => (t < 5 ? 0.1 : t < 20 ? 0.15 : 1), sfx: { 4: 'dash' },
    onStart: (f) => { f.usedMoves.sspecial = 1; f.fastfall = false; },
    vel: [{ from: 0, to: 4, vx: 0.4, vy: 0.4 }, { f: 5, vx: 5.4, vy: 1.4 }],
    onFrame: (f, w, t) => { if (t >= 5 && t <= 20 && t % 3 === 0) f.fx('pip:frost', { x: -8, y: 10 }); },
    hitboxes: [
      { start: 5, end: 16, at: 'head', r: 7, dmg: 8, angle: 40, bkb: 3.0, kbg: 2.2 },
    ],
  },

  // ICE ROCKET — ride an icicle firework diagonally up; steer left/right.
  uspecial: {
    anim: 'uspecial', total: 52, limit: 1, helpless: true, ledgeSnap: 10, noDrift: true,
    gravity: (t) => (t < 10 ? 0.25 : t <= 36 ? 0 : 1), sfx: { 5: 'swingM', 9: 'whoosh' },
    vel: [{ f: 1, vx: 0, vy: 1.6 }],
    onStart: (f) => { f.moveData.ang = 22; f.fastfall = false; },
    onFrame: (f, w, t) => {
      const md = f.moveData;
      if (t >= 10 && t <= 36) {
        const steer = (f.inp ? f.inp.x : 0) * f.facing;
        if (Math.abs(steer) > 0.3) md.ang = Math.max(-14, Math.min(60, (md.ang || 22) + Math.sign(steer) * 2.6));
        const sp = t < 14 ? 3 + (t - 10) * 0.6 : 5.4;
        const a = (md.ang || 22) * D2R;
        f.vx = Math.sin(a) * sp * f.facing; f.vy = -Math.cos(a) * sp;
        if (f.ground && f.vy < 0) f.leaveGround();
        const want = md.ang < 9 ? 'uspecialB' : md.ang < 35 ? 'uspecial' : 'uspecialF';
        f.setAnim(want, 0); f.af = f.mf;
        if (t % 3 === 0) f.fx('pip:frost', { x: -Math.sin(a) * 4, y: 22 - Math.cos(a) * 6 });
      }
      if (t === 37) {
        const tip = f.jointPos('wTip');
        f.vx *= 0.3; f.vy = -1;
        const p = w.spawn(f, 'shatter', { x: tip[0], y: tip[1], vx: 0, vy: 0, facing: f.facing, data: { big: 1 } });
        void p;
        f.fx('pip:shards', { world: true, x: tip[0], y: tip[1] });
        f.sfx('freeze', 0.7);
      }
    },
    hitboxes: [
      { start: 10, end: 35, at: 'wTip', r: 6, dmg: 2, angle: 80, fixed: 3.0, rehit: 6, group: 0, hitlag: 0.5, selfLag: 1 },
      { start: 10, end: 35, at: 'chest', r: 6, dmg: 2, angle: 85, fixed: 3.0, rehit: 6, group: 0, hitlag: 0.5, selfLag: 1 },
    ],
    ai: { type: 'recovery' },
  },

  // COLD SNAP — frosty burst around the body: +2 chill, light push.
  dspecial: {
    anim: 'dspecial', total: 34, air: 'dspecialAir', sfx: { 4: 'charge', 8: 'freeze' },
    events: { 8: (f) => f.fx('pip:snap', { x: 0, y: 12 }) },
    hitboxes: [
      { start: 8, end: 10, at: 'chest', r: 16, dmg: 4, angle: 30, bkb: 2.4, kbg: 0.8, dir: 'away', ...ICE },
    ],
    onHit: chillOnHit(2),
    ai: { type: 'attack' },
  },
  // ICICLE DROP — stall, then plunge on an icicle; shatters on landing.
  dspecialAir: {
    anim: 'dspecialAir', total: 72, special: true, limit: 1, landLag: 16, drift: 0.35,
    gravity: (t) => (t < 12 ? 0 : 1.4), sfx: { 3: 'charge', 12: 'whoosh' },
    canUse: (f, w) => !f.cpu || overStage(f, w),
    fallback: 'nair',
    vel: [{ from: 0, to: 11, vx: 0, vy: 0.35 }, { f: 12, vy: -6 }],
    events: { 12: (f) => { f.fastfall = true; } },
    onFrame: (f, w, t) => { if (t > 12 && t % 4 === 0) f.fx('pip:frost', { x: 0, y: 26 }); },
    onLand: (f, w) => {
      w.spawn(f, 'shatter', { x: f.x, y: f.y - 4, vx: 0, vy: 0, facing: f.facing, data: { big: 0 } });
      f.fx('pip:shards', { x: 0, y: 4 });
      f.sfx('freeze', 0.8);
      w.emit({ type: 'shake', amt: 2 });
      return false;
    },
    hitboxes: [
      { start: 12, end: 24, at: 'wTip', r: 6, dmg: 11, angle: 280, bkb: 2.4, kbg: 3.6, ...ICE },
      { start: 12, end: 24, at: 'wMid', r: 6, dmg: 11, angle: 280, bkb: 2.4, kbg: 3.6, ...ICE },
      { start: 25, end: 71, at: 'wTip', r: 5.5, dmg: 7, angle: 65, bkb: 2.6, kbg: 2.0, ...ICE },
      { start: 25, end: 71, at: 'hip', r: 6, dmg: 7, angle: 65, bkb: 2.6, kbg: 2.0, ...ICE },
    ],
    onHit: chillOnHit(1),
  },

  grab: { anim: 'grab', total: 30, grab: { start: 6, end: 8, x: 11, y: 10, r: 7 } },
  fthrow: { anim: 'throwf', total: 28, throw: { release: 9, dmg: 8, angle: 38, bkb: 4.2, kbg: 2.4 } },
  bthrow: { anim: 'throwb', total: 30, throw: { release: 12, dmg: 9, angle: 145, bkb: 4.4, kbg: 2.7 } },
  uthrow: { anim: 'throwu', total: 28, throw: { release: 9, dmg: 7, angle: 88, bkb: 4.6, kbg: 2.4 } },
  dthrow: {
    anim: 'throwd', total: 30,
    throw: { release: 11, dmg: 6, angle: 72, bkb: 3.6, kbg: 1.5, element: 'ice', onRelease: (f, t) => addChill(f, t, 1) },
  },
};

// ---------------------------------------------------------------------------
// Projectiles & effects

function iceOwner(p) {
  const o = p.ownerFighter;
  return o && o.char && o.char.id === 'pip' ? o : null;
}

const projectiles = {
  snowball: {
    r: 5, life: 110, gravity: 0.17, maxFall: 6, collide: 'die', data: { size: 1 },
    hit: (p) => SB[Math.max(1, Math.min(3, p.data.size | 0))],
    onSpawn: (p) => { const s = Math.max(1, Math.min(3, p.data.size | 0)); p.r = SB[s].r; p.hp = s; },
    onHit: (p, t, w, res) => { if (res === 'hit' || res === 'armor') addChill(iceOwner(p), t, 1); },
    onDeath: (p, w) => w.emit({ type: 'fx', name: 'pip:puff', x: p.x, y: p.y, dir: 1, char: 'pip', owner: p.owner }),
    frame: (p) => Math.max(0, Math.min(2, (p.data.size | 0) - 1)) * 2 + (Math.floor(p.age / 6) % 2),
    sprite: {
      size: [20, 20], frames: 6, fps: 10, outline: 'o',
      draw(L, i) {
        const s = Math.floor(i / 2) + 1, spin = i % 2;
        const r = [0, 3.5, 5.5, 7.5][s];
        L.disc(0, 0, r, 'w');
        L.shade('w', 'g', null);
        L.px(-Math.round(r * 0.45), Math.round(r * 0.45), 'w');
        // packed lumps and ice chips that tumble as it spins
        const a = spin ? 0.8 : 2.3;
        L.px(Math.round(Math.cos(a) * r * 0.55), Math.round(Math.sin(a) * r * 0.55), 'i');
        if (s > 1) { L.px(Math.round(Math.cos(a + 2.4) * r * 0.5), Math.round(Math.sin(a + 2.4) * r * 0.5), 'I'); L.px(Math.round(Math.cos(a + 4) * r * 0.6), Math.round(Math.sin(a + 4) * r * 0.6), 'g'); }
        if (s > 2) { L.px(1, -2, 'i'); L.px(-3, 1, 'w'); L.px(Math.round(r * 0.6), -1, 'g'); }
      },
    },
  },
  // One-shot ice burst (Ice Rocket's shatter, Icicle Drop's landing): a short
  // piercing hitbox so that it can add chill when it lands.
  shatter: {
    r: 13, life: 4, collide: 'none', pierce: true, destructible: false, reflectable: false,
    hit: (p) => (p.data.big
      ? { r: 15, dmg: 6, angle: 78, bkb: 3.4, kbg: 3.4, element: 'ice' }
      : { r: 16, dmg: 5, angle: 60, bkb: 2.8, kbg: 2.2, element: 'ice' }),
    onHit: (p, t, w, res) => { if (res === 'hit' || res === 'armor') addChill(iceOwner(p), t, 1); },
    alpha: () => 0,
    sprite: { size: [4, 4], frames: 1, fps: 1, draw(L) { L.px(0, 0, 'i'); }, outline: false },
  },
};

const fx = {
  // Snow puff when a snowball breaks.
  puff: {
    size: [24, 24], frames: 5, fps: 14, loop: false, outline: false,
    draw(L, i) {
      const r = [3, 6, 8, 9, 9][i];
      for (let k = 0; k < 8; k++) {
        const a = k * 0.785 + i * 0.2, d = r;
        const x = Math.round(Math.cos(a) * d), y = Math.round(Math.sin(a) * d);
        if (i < 4) L.disc(x, y, [2, 2, 1.5, 1, 0][i], k % 2 ? 'w' : 'g');
        else L.px(x, y, 'g');
      }
      if (i < 2) L.disc(0, 0, 3 - i, 'w');
    },
  },
  // Ice shards flying apart.
  shards: {
    size: [40, 40], frames: 6, fps: 15, loop: false, outline: 'j',
    draw(L, i) {
      const d = 3 + i * 3;
      for (let k = 0; k < 7; k++) {
        const a = k * 0.9 + 0.3, c = Math.cos(a), s = Math.sin(a);
        const x = c * d, y = s * d;
        if (i < 5) L.line(x, y, x + c * (3 - i * 0.4), y + s * (3 - i * 0.4), k % 2 ? 'i' : 'w', 1);
        else L.px(x, y, 'I');
      }
      if (i < 2) { L.disc(0, 0, 4 - i * 2, 'w'); }
    },
  },
  // Cold Snap: a ring of frost spikes bursting out.
  snap: {
    size: [44, 44], frames: 6, fps: 16, loop: false, outline: false,
    draw(L, i) {
      const r = [5, 10, 14, 16, 17, 18][i];
      L.ring(0, 0, r, i < 3 ? 'w' : 'i');
      if (i < 4) L.ring(0, 0, r - 1, 'I');
      for (let k = 0; k < 8; k++) {
        const a = k * 0.785 + 0.39, c = Math.cos(a), s = Math.sin(a);
        if (i < 5) L.line(c * (r - 3), s * (r - 3), c * (r + 2), s * (r + 2), k % 2 ? 'i' : 'w', 1);
      }
      if (i < 2) L.disc(0, 0, 4, 'w');
    },
  },
  // Frost spray behind slides / around strong attacks.
  frost: {
    size: [12, 12], frames: 5, fps: 14, loop: false, outline: false,
    draw(L, i) {
      const pts = [[0, 0], [-2, 1], [1, 2], [-1, -2], [2, -1]];
      for (let k = 0; k < pts.length - i; k++) L.px(pts[k][0] * (1 + i * 0.6), pts[k][1] * (1 + i * 0.6) + i, k === 0 ? 'w' : (k % 2 ? 'i' : 'I'));
    },
  },
  // Big icy flash on the haymaker.
  frostpunch: {
    size: [30, 30], frames: 5, fps: 16, loop: false, outline: 'j',
    draw(L, i) {
      const r = [4, 7, 9, 10, 10][i];
      if (i < 3) L.disc(0, 0, r - 2, i === 0 ? 'w' : 'i');
      for (let k = 0; k < 6; k++) {
        const a = k * 1.047 + 0.5, c = Math.cos(a), s = Math.sin(a);
        L.line(c * (r - 2), s * (r - 2), c * (r + 2), s * (r + 2), k % 2 ? 'w' : 'I', 1);
      }
      if (i >= 2) L.disc(0, 0, r - 4, '#00000000');
    },
  },
  // Snowflake popping over a newly chilled foe.
  flake: {
    size: [11, 11], frames: 6, fps: 12, loop: false, outline: 'j',
    draw(L, i) {
      if (i >= 5) { L.px(0, 0, 'i'); return; }
      const r = i < 1 ? 2 : 3;
      L.line(-r, 0, r, 0, 'w', 1); L.line(0, -r, 0, r, 'w', 1);
      L.px(-r + 1, -r + 1, 'i'); L.px(r - 1, r - 1, 'i'); L.px(-r + 1, r - 1, 'i'); L.px(r - 1, -r + 1, 'i');
    },
  },
};

// ---------------------------------------------------------------------------
// Portrait

// Each portrait part is drawn on its own layer and composited with a crisp
// dark outline, like the in-game rig parts.
function portraitPart(L, draw, outline = 'o') {
  const B = L.buf, tmp = new B.constructor(B.w, B.h);
  const T = new L.constructor(tmp, L.pal, L.ox, L.oy);
  draw(T);
  const s = tmp.px, d = B.px, w = B.w, h = B.h, oc = outline ? L.c(outline) : 0;
  if (oc) {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (s[i] >>> 24) continue;
      if ((x > 0 && s[i - 1] >>> 24) || (x < w - 1 && s[i + 1] >>> 24) || (y > 0 && s[i - w] >>> 24) || (y < h - 1 && s[i + w] >>> 24)) d[i] = oc;
    }
  }
  for (let i = 0; i < s.length; i++) if (s[i] >>> 24) d[i] = s[i];
}

function portrait(L) {
  // drifting snowflakes in the backdrop
  for (const [x, y] of [[-20, 40], [-15, 44], [19, 42], [21, 30], [-21, 22], [14, 46]]) {
    L.px(x, y, 'w'); L.px(x - 1, y, 'i'); L.px(x + 1, y, 'i'); L.px(x, y - 1, 'i'); L.px(x, y + 1, 'i');
  }
  // scarf tail hanging behind the shoulder
  portraitPart(L, (T) => {
    T.poly([[-15, 15], [-9, 14], [-13, 0], [-20, 0]], 'r');
    T.shade('r', 'R', 'q');
    T.line(-17, 7, -11, 8, 'w', 2); T.line(-18, 2, -12, 3, 'g', 1);
  });
  // body: navy shoulders, cream belly
  portraitPart(L, (T) => {
    T.ellipse(0, 2, 20, 12, 'n');
    T.shade('n', 'N', 'v');
    T.ellipse(4, 0, 13, 11, 'c');
    T.line(6, 9, 10, 8, 'w', 1); T.px(11, 7, 'w');
    T.shade('c', 'C', null);
  });
  // scarf wrap
  portraitPart(L, (T) => {
    T.ellipse(0, 15, 17, 4.5, 'r');
    T.shade('r', 'R', 'q');
    for (const x of [-12, -5, 2, 9]) { T.line(x, 11, x + 3, 19, 'w', 2); T.px(x + 1, 11, 'g'); }
  });
  // head
  portraitPart(L, (T) => {
    T.ellipse(1, 30, 15, 14, 'n');
    T.shade('n', 'N', 'v');
    // light catching the top-left of the crown
    for (let k = 0; k < 9; k++) T.px(-10 + k, 38 + Math.round(Math.sin(k / 8 * Math.PI) * 4), 'v');
    // cream face mask with a navy widow's peak between the eyes
    T.ellipse(4, 26, 11, 10, 'c');
    T.ellipse(-3, 30, 5, 6, 'c');
    T.ellipse(11, 30, 4, 6, 'c');
    T.poly([[2, 37], [7, 37], [4, 31]], 'n');
    T.shade('c', 'C', null);
    // eyes: big, glossy
    for (const ex of [-3, 8]) {
      T.rect(ex, 25, ex + 2, 30, 'o');
      T.rect(ex + 1, 29, ex + 2, 30, 'w');
      T.px(ex, 25, 'j'); T.px(ex + 1, 25, 'j');
    }
    // fierce brows (inner ends down)
    T.line(-6, 35, 0, 33, 'N', 2);
    T.line(14, 35, 8, 33, 'N', 2);
    // rosy cheeks
    T.rect(-6, 22, -4, 23, 'k'); T.rect(12, 22, 14, 23, 'k');
  });
  // beak
  portraitPart(L, (T) => {
    T.poly([[0, 24], [10, 24], [5, 15]], 'b');
    T.line(1, 23, 9, 23, 'y', 1); T.line(3, 22, 6, 22, 'y', 1);
    T.line(4, 17, 7, 18, 'B', 1); T.px(8, 21, 'B'); T.px(7, 20, 'B');
    T.px(3, 23, 'B'); T.px(7, 23, 'B');
  });
  // earmuffs + band
  portraitPart(L, (T) => {
    for (let k = 0; k <= 12; k++) {
      const a = (100 + k * 6.5) * Math.PI / 180;
      T.line(1 + Math.cos(a) * 14, 30 + Math.sin(a) * 14, 1 + Math.cos(a + 0.12) * 14, 30 + Math.sin(a + 0.12) * 14, 'R', 2);
    }
  });
  portraitPart(L, (T) => {
    T.ellipse(-13, 27, 5, 6, 'r');
    for (const [x, y] of [[-17, 30], [-18, 26], [-16, 22], [-10, 32], [-9, 22]]) T.px(x, y, 'r');
    T.shade('r', 'R', 'q');
    T.px(-15, 30, 'w'); T.px(-14, 31, 'q'); T.px(-16, 29, 'q');
  });
  // the mitten, raised and ready
  portraitPart(L, (T) => {
    T.ellipse(16, 9, 6, 6.5, 'r');
    T.ellipse(11, 11, 2, 2.5, 'r');
    T.shade('r', 'R', 'q');
    T.line(11, 2, 21, 2, 'w', 2); T.line(12, 1, 20, 1, 'g', 1);
    // ice crust on the knuckles
    for (const [x, y, k] of [[14, 15, 'i'], [16, 16, 'w'], [18, 15, 'i'], [20, 13, 'I'], [17, 14, 'I'], [12, 14, 'i']]) T.px(x, y, k);
  });
}

export default {
  id: 'pip',
  name: 'Pip',
  title: 'The Frostbite Kid',
  blurb: 'A tiny, very loud penguin with a big scarf and bigger mittens. Slides everywhere, stacks chill on foes and freezes them solid.',
  difficulty: 2,
  palette,
  alts: [
    // Emperor: charcoal, gold scarf
    { n: '#3a3a46', N: '#24242e', v: '#5c5c6e', r: '#f0b432', R: '#a8701c', q: '#ffe07a', k: '#ffb08a' },
    // Glacier: teal back, blue scarf
    { n: '#21656e', N: '#133f47', v: '#3a8f94', r: '#3f7fe0', R: '#24489a', q: '#8ab8ff' },
    // Berry: plum back, green scarf
    { n: '#5a2e6e', N: '#3a1a4a', v: '#7e4c94', r: '#4cb04a', R: '#256a33', q: '#9be07a', b: '#ffc23a', B: '#d0861a', y: '#ffe68a' },
  ],
  stats: {
    weight: 86, walkSpeed: 1.0, runSpeed: 2.9, groundAccel: 0.38, friction: 0.12,
    airSpeed: 1.95, airAccel: 0.17, gravity: 0.33, fallSpeed: 4.4, fastFallSpeed: 6.8,
    jumpSpeed: 7.0, hopSpeed: 4.6, djumpSpeed: 7.6, jumps: 2,
    w: 7, h: 27, bodyR: 6, shieldR: 17, grabRange: 12, ledgeReach: [10, 28], rollSpeed: 3.1,
  },
  hurt: [
    { at: 'head', r: 6.5 },
    { at: 'chest', r: 6.5 },
    { at: 'hip', r: 5.5 },
  ],
  rig,
  anims,
  moves,
  projectiles,
  fx,
  portrait,
  portraitBg: ['#8fd3ff', '#2a4f9a'],

  onSpawn(f) { f.data.chill = {}; f.data.freezes = 0; },
  onUpdate(f, w) {
    const tab = f.data && f.data.chill;
    if (!tab) return;
    for (const k of Object.keys(tab)) {
      const s = tab[k], t = w.fighters[+k];
      s.t++;
      if (!t || t.dead || s.t > CHILL_MELT || s.n <= 0) delete tab[k];
    }
  },
  meter(f) {
    const m = maxChill(f);
    const blink = m >= CHILL_MAX && Math.floor(((f.world && f.world.frame) || 0) / 6) % 2;
    return { value: m / CHILL_MAX, color: blink ? '#ffffff' : '#7ec8f2' };
  },
  overlay(f, R) {
    const tab = f.data && f.data.chill;
    if (!tab || !f.world) return;
    const fr = f.world.frame || 0;
    for (const k of Object.keys(tab)) {
      const s = tab[k], t = f.world.fighters[+k];
      if (!t || t.dead || t.invisible || s.n <= 0) continue;
      if (s.t > CHILL_MELT - 90 && Math.floor(fr / 5) % 2) continue; // melting: blink
      const y = Math.round(t.y - t.stats.h * (t.scale || 1) - 7);
      const x0 = Math.round(t.x) - 10;
      for (let i = 0; i < CHILL_MAX; i++) {
        const x = x0 + i * 7, on = i < s.n;
        const col = on ? (s.n >= CHILL_MAX && fr % 12 < 6 ? '#ffffff' : '#c4ecff') : '#3f86cc';
        R.rect(x + 1, y - 1, 3, 7, '#161a36', on ? 0.9 : 0.5);
        R.rect(x - 1, y + 1, 7, 3, '#161a36', on ? 0.9 : 0.5);
        R.rect(x + 2, y, 1, 5, col, on ? 1 : 0.6);
        R.rect(x, y + 2, 5, 1, col, on ? 1 : 0.6);
        if (on) { R.rect(x + 2, y + 2, 1, 1, '#ffffff'); }
      }
    }
  },
};
