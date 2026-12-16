// DUSTY — The Tumbleweed Kid. An armadillo drifter of the badlands with a
// banded shell, a sun-bleached hat and a chunky six-chamber cork popper.
//
// Unique mechanic — SIX CHAMBERS: neutral special fires one shot per press
// and spends ammo. The sixth (last) shot is a DEADEYE: bigger, faster and it
// really launches. Empty = a harmless *click*. Ammo only comes back with the
// down special RELOAD ROLL. HUD meter = ammo / 6, with tiny cylinder pips
// over his hat whenever the count changes.

const D2R = Math.PI / 180;
const MAX_AMMO = 6;

const palette = {
  o: '#2a1a1f', // outline (dark plum-brown)
  s: '#cf9a73', S: '#93603f', c: '#f3e4c0', // hide (skin) / shade / cream highlight
  a: '#c57b52', A: '#87473a', i: '#eab183', // shell: terracotta / shade / highlight
  h: '#e6d6ae', H: '#a38d66', // sun-bleached hat / shade (highlight = c)
  t: '#4e9a92', T: '#2c615f', // faded teal poncho stripe
  C: '#c4ac85', // cream poncho shade
  n: '#cc3a3c', N: '#86222d', // neckerchief
  l: '#7a4a2c', L: '#4a2b1d', // leather boots, grip, hat band
  y: '#e6b64a', Y: '#9b6a22', w: '#fff5d2', // brass / brass shade / glint
  e: '#1c1013', // eye
};

// ---------------------------------------------------------------------------
// Head (15 x 12, facing right). The hat is a separate extra so it can tip,
// fly and spin; the ears are re-stamped over the crown so they poke through.

const EAR_ROWS = 4;
const HAT_ROW = 3; // head row under hat row 0
const head = {
  at: [4, 13],
  frames: {
    idle: [
      '..cs.....cs......',
      '.scsS...scsS.....',
      '.scsS...scsS.....',
      '.scsS...sSsS.....',
      '.sssS...ssS......',
      '..ssS..sss.......',
      '..sssssssss......',
      '.sssssssssss.....',
      '.ssssssssssss....',
      'Sssssssssssssc...',
      'SsssssSeeSssccccS',
      'SSsssssssssssssse',
      '.SSssssSSoSSSSSS.',
      '..SSSSS..........',
    ],
    atk: [
      '..cs.....cs......',
      '.scsS...scsS.....',
      '.scsS...scsS.....',
      '.scsS...sSsS.....',
      '.sssS...ssS......',
      '..ssS..sss.......',
      '..sssssssss......',
      '.sssssssssss.....',
      '.ssssssssssss....',
      'Sssssssssssssc...',
      'SsssssSewsssccccS',
      'SSsssssssssssssse',
      '.SSssssSoooSSSSS.',
      '..SSSSS..........',
    ],
    hurt: [
      '.cs.......cs.....',
      'scsS....scsS.....',
      'scsS....scsS.....',
      '.scsS...sSsS.....',
      '.sssS...ssS......',
      '..ssS..sss.......',
      '..sssssssss......',
      '.sssssssssss.....',
      '.ssssssssssss....',
      'Sssssssssssssc...',
      'SssssSoooSsccccS.',
      'SSsssssssssssssse',
      '.SSsssSooooSSSS..',
      '..SSSSSoo........',
    ],
    blink: [
      '..cs.....cs......',
      '.scsS...scsS.....',
      '.scsS...scsS.....',
      '.scsS...sSsS.....',
      '.sssS...ssS......',
      '..ssS..sss.......',
      '..sssssssss......',
      '.sssssssssss.....',
      '.ssssssssssss....',
      'Sssssssssssssc...',
      'SsssssSSSSssccccS',
      'SSsssssssssssssse',
      '.SSssssSSoSSSSSS.',
      '..SSSSS..........',
    ],
  },
};

// Hat grids (16 wide). Column 7 sits over head column 5, row 0 over head row HAT_ROW.
const HATS = [
  [ // 0: on the head
    '......hhh.......',
    '....hhcHhhh.....',
    '....hchhhhh.....',
    '....lllllll.....',
    'hhohhhhhhhhhhhhh',
    '.HHHHHHHHHHHHHH.',
  ],
  [ // 1: tipped back (cocky)
    '.......hhh......',
    '.....hhcHhhh....',
    '....hchhhhhH....',
    '...llllllllH..hh',
    'hhhhhhhhhhhhhhh.',
    'HHhHHHHHHHHHH...',
    '.HHH............',
  ],
  [ // 2: edge-on / spinning (seen from above)
    '...hhhhhhhhhh...',
    '.hhhcchhhhhhhhh.',
    'hhcHHlllllllHhhh',
    'hhHHHhhohhhHHHhh',
    '.hhhhhhhhhhhhhH.',
    '...HHHHHHHHHH...',
  ],
  [ // 3: pulled down over the eyes
    '................',
    '.....hhhh.......',
    '...hhcHhhhh.....',
    '...hchhhhhhh....',
    '...llllllll.....',
    'hhhhhhhhhhhhhhhh',
    '.HHHoHHHHHHHHHHH',
  ],
];

// Torso (10 x 8): neckerchief and striped poncho. The shell extra covers
// the back half of it.
const torso = {
  hip: [4, 7], neck: [4, 0], shF: [6, 2], shB: [3, 2], lgF: [5, 7], lgB: [3, 7],
  grid: [
    '...nnnnN..',
    '..tnnnnnt.',
    '.ttcnNNctt',
    '.cccccNccc',
    'tttttttttt',
    'TnnnnnnnnT',
    'tttttttttt',
    'cTcTcTcTcT',
  ],
};

// ---------------------------------------------------------------------------
// Procedural parts

// Shell dome over the back: banded middle, scaled shields front and rear,
// lit from the upper back.
function drawShell(L, j, p) {
  const ex = p.extra || {};
  const hip = j.hip, neck = j.neck;
  let ux = neck[0] - hip[0], uy = neck[1] - hip[1];
  const ln = Math.hypot(ux, uy) || 1; ux /= ln; uy /= ln;
  const bx = -uy, by = ux; // toward the back
  const U = 8.6, V = 6.2 + (ex.shell || 0);
  const cx = Math.round((hip[0] + neck[0]) / 2 + bx * 1.6 + ux * 0.6);
  const cy = Math.round((hip[1] + neck[1]) / 2 + by * 1.6 + uy * 0.6);
  const band = (u) => Math.floor((u + 4.2) / 2.1);
  for (let y = -13; y <= 13; y++) for (let x = -13; x <= 13; x++) {
    const u = x * ux + y * uy, v = x * bx + y * by;
    if (v < -3.2) continue;
    const vv = Math.max(0, v);
    const e = (u * u) / (U * U) + (vv * vv) / (V * V);
    if (e > 1) continue;
    const nu = u / U, nv = vv / V;
    const nz = Math.sqrt(Math.max(0, 1 - nu * nu - nv * nv));
    const Nx = ux * nu + bx * nv, Ny = uy * nu + by * nv;
    const lit = Nx * -0.5 + Ny * 0.62 + nz * 0.6;
    let tone = lit > 0.78 ? 2 : lit > 0.3 ? 1 : 0;
    const rim = e > 0.72 && v > 0;
    if (u > -U + 3.4 && u < U - 3.2) {
      // flexible bands
      if (band(u) !== band(u + 1)) tone -= 1;
    } else {
      // shields: little scutes
      const sxi = Math.round(u * 1.0), syi = Math.round(v * 1.0);
      if (((sxi + 2 * syi) % 3 + 3) % 3 === 0 && !rim) tone -= 1;
    }
    if (v < -1.5) tone = Math.min(tone, 0);
    L.px(cx + x, cy + y, tone >= 2 ? 'i' : tone === 1 ? 'a' : tone === 0 ? 'A' : 'L');
  }
}

// The curled ball: bands that rotate with `spin`, fixed lighting, ear tips,
// tail and a flash of red neckerchief so the roll reads.
function drawBall(L, cx, cy, R, spin) {
  const a = -spin * D2R;
  const ca = Math.cos(a), sa = Math.sin(a);
  const Ri = Math.ceil(R);
  // little features that orbit with the spin
  const feat = (ang, d) => [cx + Math.cos(a + ang) * d, cy + Math.sin(a + ang) * d];
  const [tx, ty] = feat(Math.PI * 0.95, R + 0.6);
  L.line(cx + Math.cos(a + Math.PI * 0.95) * (R - 2), cy + Math.sin(a + Math.PI * 0.95) * (R - 2), tx, ty, 'A', 2);
  const TONES = ['L', 'A', 'a', 'i'];
  const toneAt = (x, y) => {
    const nx = x / R, ny = y / R, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
    const lit = -0.5 * nx + 0.62 * ny + 0.6 * nz;
    return lit > 0.72 ? 3 : lit > 0.2 ? 2 : 1;
  };
  const R2 = R * R + 0.6;
  for (let y = -Ri; y <= Ri; y++) for (let x = -Ri; x <= Ri; x++) {
    if (x * x + y * y > R2) continue;
    L.px(cx + x, cy + y, TONES[toneAt(x, y)]);
  }
  // local (q along the roll axis, w across it) → pose space
  const toXY = (q, w) => [Math.round(q * ca - w * sa), Math.round(q * sa + w * ca)];
  // six flexible bands: meridian seams, darker than the plate they cut
  for (let k = -2; k <= 2; k++) {
    const u = k * 0.3;
    for (let w = -R; w <= R; w += 0.4) {
      const half = Math.sqrt(Math.max(0, R * R - w * w));
      const [x, y] = toXY(u * half, w);
      if (x * x + y * y > R * R - 0.5) continue;
      L.px(cx + x, cy + y, TONES[toneAt(x, y) - 1]);
    }
  }
  // scutes on the two shields
  for (const [q, w] of [[0.87, 0.0], [0.9, 0.42], [0.9, -0.42], [-0.87, 0.0], [-0.9, 0.42], [-0.9, -0.42], [0.95, 0.75], [-0.95, -0.75]]) {
    const half = Math.sqrt(Math.max(0, 1 - w * w)) * R;
    const [x, y] = toXY(q * half * 0.92, w * R * 0.92);
    L.px(cx + x, cy + y, TONES[Math.max(0, toneAt(x, y) - 1)]);
  }
  // ear tips and kerchief poke out of the seam
  const [ex1, ey1] = feat(0.15, R + 0.2);
  L.px(ex1, ey1, 's'); L.px(ex1 + Math.cos(a + 0.15), ey1 + Math.sin(a + 0.15), 'S');
  const [ex2, ey2] = feat(0.45, R - 0.2);
  L.px(ex2, ey2, 's');
  const [kx, ky] = feat(-0.5, R - 0.6);
  L.px(kx, ky, 'n'); L.px(kx + Math.cos(a - 0.5) * 0.9, ky + Math.sin(a - 0.5) * 0.9, 'n');
  const [sx2, sy2] = feat(-1.1, R - 1);
  L.px(sx2, sy2, 'y');
}

// Hat placement: head grid column 5 / row 2 → hat column 7 / row 0.
function hatOrigin(j, p) {
  const ex = p.extra || {};
  const hv = ex.hat || [0, 0, 0];
  const flip = !!p.headFlip;
  const hx = j.headAt[0] + (flip ? -1 : 1) * (5 - head.at[0]) + hv[0] * (flip ? -1 : 1);
  const hy = j.headAt[1] + (head.at[1] - HAT_ROW) + hv[1];
  return { hx, hy, frame: Math.max(0, Math.min(HATS.length - 1, Math.round(hv[2] || 0))), flip, hv };
}

function drawHat(L, j, p) {
  const { hx, hy, frame, flip, hv } = hatOrigin(j, p);
  L.stamp(HATS[frame], hx, hy, { ax: 7, ay: 0, flip });
  // ears poke through the crown while the hat sits on the head
  if (Math.abs(hv[0]) + Math.abs(hv[1]) < 1.5 && frame !== 2) {
    const g = head.frames[p.headFrame] || head.frames.idle;
    L.stamp(g.slice(0, EAR_ROWS), j.headAt[0], j.headAt[1], { ax: head.at[0], ay: head.at[1], flip });
    // re-stamping the ears also redraws a sliver of skull; patch it with crown
  }
}

function drawTail(L, j, p) {
  const ex = p.extra || {};
  const hip = j.hip, neck = j.neck;
  let ux = neck[0] - hip[0], uy = neck[1] - hip[1];
  const ln = Math.hypot(ux, uy) || 1; ux /= ln; uy /= ln;
  const bx = -uy, by = ux;
  const x0 = hip[0] + bx * 5 - ux * 1.5, y0 = hip[1] + by * 5 - uy * 1.5;
  const a1 = (ex.tail === undefined ? -40 : ex.tail) * D2R;
  const x1 = x0 + Math.sin(a1) * 4.5, y1 = y0 - Math.cos(a1) * 4.5;
  const a2 = a1 - 0.6;
  const x2 = x1 + Math.sin(a2) * 3.5, y2 = y1 - Math.cos(a2) * 3.5;
  L.taper(x0, y0, x1, y1, 'a', 3, 2);
  L.taper(x1, y1, x2, y2, 'a', 2, 1);
  // bands
  L.px((x0 + x1) / 2, (y0 + y1) / 2, 'A');
  L.px(x1, y1, 'A');
  L.px((x1 + x2) / 2 + 0.4, (y1 + y2) / 2, 'A');
  L.px(x0 - 0.5, y0 + 0.8, 'i');
}

function drawSpur(L, j, side) {
  const f = j['foot' + side], t = j['toe' + side];
  let dx = t[0] - f[0], dy = t[1] - f[1];
  const ln = Math.hypot(dx, dy) || 1; dx /= ln; dy /= ln;
  const x = f[0] - dx * 2, y = f[1] - dy * 2 + 0.5;
  L.px(x, y, 'Y');
  L.px(x - dx, y - dy, 'y'); L.px(x, y + 1, 'y'); L.px(x, y - 1, 'y');
}

// Chunky six-chamber cork popper. Barrel axis sits two pixels above the grip.
function drawGun(L, hx, hy, ang, p) {
  const ex = (p && p.extra) || {};
  const r = ang * D2R;
  const dx = Math.sin(r), dy = -Math.cos(r);
  const nx = -dy, ny = dx; // "up" side of the gun when it points forward
  const P = (t, n) => [hx + dx * t + nx * n, hy + dy * t + ny * n];
  const ln = (t0, n0, t1, n1, k, d = 1) => { const A = P(t0, n0), B = P(t1, n1); L.line(A[0], A[1], B[0], B[1], k, d); };
  // grip (leather) down-back from the frame
  ln(0, 1, -1.5, -2, 'l', 2);
  ln(-1.5, -2.5, -1.5, -2.5, 'L', 1);
  // frame + hammer
  ln(-1, 2, 2, 2, 'Y', 2);
  ln(-2, 3.5, -2, 3.5, 'Y', 1);
  // stubby toy barrel with a flared muzzle
  ln(3, 2.5, 7, 2.5, 'y', 3);
  ln(3, 1.5, 7, 1.5, 'Y', 1);
  ln(4, 3.5, 5.5, 3.5, 'w', 1);
  ln(8, 1, 8, 4, 'Y', 2);
  ln(8, 3, 8, 3.5, 'y', 1);
  // fat six-chamber cylinder
  const C = P(2, 2.5);
  const cx = Math.round(C[0]), cy = Math.round(C[1]);
  L.disc(cx, cy, 2.5, 'y');
  L.px(cx, cy, 'Y');
  L.px(cx + Math.round(nx * 1.5), cy + Math.round(ny * 1.5), 'L');
  L.px(cx - Math.round(nx * 1.5), cy - Math.round(ny * 1.5), 'L');
  L.px(cx + Math.round(dx * 1.5), cy + Math.round(dy * 1.5), 'Y');
  L.px(cx - Math.round(dx * 1.5 - nx), cy - Math.round(dy * 1.5 - ny), 'w');
  // trigger guard
  ln(1, 0, 2, 0.5, 'Y', 1);
  // cork in the muzzle
  if (ex.cork === undefined || ex.cork > 0.5) {
    ln(9, 2.5, 10, 2.5, 'S', 2);
    const K = P(9.5, 3.5); L.px(K[0], K[1], 'c');
  }
}

function drawFlash(L, j, p) {
  const ex = p.extra || {};
  const s = ex.flash || 0;
  if (s < 0.5 || !j.wTip) return;
  const r = j.wAng * D2R;
  const dx = Math.sin(r), dy = -Math.cos(r);
  const nx = -dy, ny = dx;
  const mx = j.wBase[0] + dx * 10 + nx * 2.5, my = j.wBase[1] + dy * 10 + ny * 2.5;
  const big = s > 1.5;
  const len = big ? 11 : 5;
  L.taper(mx, my, mx + dx * len, my + dy * len, 'y', big ? 7 : 4, 1);
  L.taper(mx, my, mx + dx * len * 0.7, my + dy * len * 0.7, 'w', big ? 4 : 2, 1);
  L.line(mx, my, mx + (dx + nx) * len * 0.5, my + (dy + ny) * len * 0.5, 'n', 1);
  L.line(mx, my, mx + (dx - nx) * len * 0.5, my + (dy - ny) * len * 0.5, 'n', 1);
  if (big) {
    L.disc(Math.round(mx + dx * 3), Math.round(my + dy * 3), 4, 'y');
    L.disc(Math.round(mx + dx * 3), Math.round(my + dy * 3), 2, 'w');
    for (let k = 0; k < 6; k++) {
      const q = k * 1.047 + 0.3;
      L.px(mx + dx * 3 + Math.cos(q) * 7, my + dy * 3 + Math.sin(q) * 7, k % 2 ? 'n' : 'y');
    }
  }
}

const BALL_R = 9;
const rig = {
  hipH: 11,
  torso, head,
  armF: { len: [4, 4], w: [3, 3], col: ['t', 's'], sh: ['T', 'S'], hi: [null, null], hand: { d: 3, col: 's', sh: 'S' } },
  legF: { len: [5, 5], w: [4, 3], col: ['s', 'l'], sh: ['S', 'L'], foot: { len: 4, d: 3, col: 'l', sh: 'L' } },
  weapon: { hand: 'F', len: 10, rest: 20, draw: drawGun },
  extras: [
    { name: 'tail', z: 'back', draw: drawTail },
    { name: 'spurB', z: 'back', outline: false, draw: (L, j) => drawSpur(L, j, 'B') },
    { name: 'shell', z: 'mid', draw: drawShell },
    { name: 'spurF', z: 'mid', outline: false, draw: (L, j) => drawSpur(L, j, 'F') },
    { name: 'hat', z: 'face', draw: drawHat },
    {
      name: 'ball', z: 'front',
      draw(L, j, p) {
        const ex = p.extra || {};
        if (!(ex.ball > 0.5)) return;
        drawBall(L, Math.round(j.hip[0]), Math.round(j.hip[1]), ex.ball, ex.spin || 0);
      },
    },
    { name: 'flash', z: 'front', outline: false, draw: drawFlash },
  ],
  stand: {
    hip: [0, 0], lean: 10,
    armF: [14, 40], armB: [-18, 40], legF: { to: [3, 0] }, legB: { to: [-3, 0] },
    weapon: 20,
    extra: { tail: -40, hat: [0, 0, 0], ball: 0, spin: 0, cork: 1, flash: 0, shell: 0 },
  },
};

// ---------------------------------------------------------------------------
// Animations

const BODY = ['head', 'torso', 'armF', 'armB', 'legF', 'legB', 'weapon', 'shell', 'tail', 'hat', 'spurF', 'spurB'];
const EX0 = { tail: -40, hat: [0, 0, 0], ball: 0, spin: 0, cork: 1, flash: 0, shell: 0 };
const STAND = {
  hip: [0, 0], lean: 10, head: [0, 0], headFrame: 'idle', headFlip: false, rot: 0, sx: 1, sy: 1, hide: [],
  armF: [14, 40], armB: [-18, 40], legF: { to: [3, 0] }, legB: { to: [-3, 0] },
  weapon: 20, extra: { ...EX0 },
};
const AIR = {
  hip: [0, 1], lean: 6, head: [0, 0], headFrame: 'idle', headFlip: false, rot: 0, sx: 1, sy: 1, hide: [],
  armF: [40, 50], armB: [-50, 40], legF: [30, -50], legB: [-20, -30],
  weapon: 20, extra: { ...EX0, tail: -70 },
};
// Curled into the shell. Skeleton is folded so hurtboxes stay inside the ball.
const BALL = {
  hip: [0, -2], lean: 60, head: [-5, -9], headFrame: 'hurt', hide: BODY,
  armF: [100, 100], armB: [80, 100], legF: [100, -150], legB: [70, -140],
  extra: { ball: BALL_R },
};

const anims = {
  // --- base overrides
  idle: {
    loop: true, dur: 96, step: 8, keys: [
      { t: 0, ...STAND },
      { t: 24, ease: 'io', hip: [0, -1], armF: [16, 44], armB: [-20, 44], extra: { tail: -34 } },
      { t: 48, ease: 'io', ...STAND },
      { t: 64, ease: 'io', hip: [0, -1], weapon: 30, extra: { tail: -46 } },
      { t: 80, headFrame: 'blink' },
      { t: 88, headFrame: 'idle' },
      { t: 96, ease: 'io', ...STAND },
    ],
  },
  walk: {
    loop: true, dur: 36, step: 4, keys: [
      { t: 0, ...STAND, lean: 14, legF: { to: [4, 0] }, legB: { to: [-4, 0] }, armF: [-10, 40], armB: [20, 30], hip: [0, -1], extra: { ...EX0, tail: -30 } },
      { t: 9, legF: { to: [0, 0] }, legB: { to: [0, 2] }, armF: [5, 40], armB: [5, 30], hip: [0, 0], lean: 12, extra: { tail: -44 } },
      { t: 18, legF: { to: [-4, 0] }, legB: { to: [4, 0] }, armF: [22, 40], armB: [-14, 30], hip: [0, -1], lean: 14, extra: { tail: -30 } },
      { t: 27, legF: { to: [0, 2] }, legB: { to: [0, 0] }, armF: [5, 40], armB: [5, 30], hip: [0, 0], lean: 12, extra: { tail: -44 } },
      { t: 36, legF: { to: [4, 0] }, legB: { to: [-4, 0] }, armF: [-10, 40], armB: [20, 30], hip: [0, -1], lean: 14, extra: { tail: -30 } },
    ],
  },
  run: {
    loop: true, dur: 20, step: 2, keys: [
      { t: 0, ...STAND, lean: 30, hip: [1, -1], legF: { to: [6, 1] }, legB: { to: [-6, 3] }, armF: [-50, 70], armB: [50, 60], weapon: 0, extra: { ...EX0, tail: -80, hat: [-1, 0, 1] } },
      { t: 5, legF: { to: [1, 0] }, legB: { to: [-2, 4] }, hip: [1, 0], armF: [0, 70], armB: [0, 60], extra: { tail: -70 } },
      { t: 10, legF: { to: [-6, 3] }, legB: { to: [6, 1] }, hip: [1, -1], armF: [50, 60], armB: [-50, 70], extra: { tail: -82 } },
      { t: 15, legF: { to: [-2, 4] }, legB: { to: [1, 0] }, hip: [1, 0], armF: [0, 70], armB: [0, 60], extra: { tail: -70 } },
      { t: 20, legF: { to: [6, 1] }, legB: { to: [-6, 3] }, hip: [1, -1], armF: [-50, 70], armB: [50, 60], extra: { tail: -80 } },
    ],
  },
  skid: {
    dur: 10, keys: [
      { t: 0, ...STAND, lean: -16, hip: [-2, -2], legF: { to: [7, 0] }, legB: { to: [-2, 0] }, armF: [70, 30], armB: [50, 30], extra: { ...EX0, tail: -10, hat: [1, 0, 3] } },
      { t: 10, ease: 'out', lean: -6, hip: [-1, -1] },
    ],
  },
  crouch: {
    dur: 6, keys: [
      { t: 0, ...STAND },
      { t: 6, ease: 'out', hip: [0, -4], lean: 30, armF: [30, 70], armB: [10, 80], head: [1, -1], extra: { tail: -80, shell: 1 } },
    ],
  },
  jump: {
    loop: true, dur: 16, step: 8, keys: [
      { t: 0, ...AIR, legF: [60, -100], legB: [10, -70], armF: [100, 30], weapon: 10, armB: [-70, 40], extra: { ...EX0, tail: -120 } },
      { t: 8, legF: [55, -95], legB: [6, -65], armF: [96, 34], extra: { tail: -112 } },
      { t: 16, legF: [60, -100], legB: [10, -70], armF: [100, 30], extra: { tail: -120 } },
    ],
  },
  fall: {
    loop: true, dur: 16, step: 8, keys: [
      { t: 0, ...AIR, lean: 0, legF: [20, -30], legB: [-20, -20], armF: [70, 50], weapon: 30, armB: [-120, -20], extra: { ...EX0, tail: -20, hat: [0, 1, 1] } },
      { t: 8, armF: [76, 48], armB: [-126, -22], extra: { tail: -14, hat: [0, 2, 1] } },
      { t: 16, armF: [70, 50], armB: [-120, -20], extra: { tail: -20, hat: [0, 1, 1] } },
    ],
  },
  // Double jump: a quick curl-and-pop.
  djump: {
    dur: 20, keys: [
      { t: 0, ...AIR, ...BALL, hip: [0, 0], extra: { ...EX0, ball: BALL_R, spin: 0 } },
      { t: 12, extra: { spin: 300 } },
      { t: 14, ease: 'step', ...AIR, extra: { ...EX0, tail: -120 }, legF: [60, -100], legB: [10, -70], armF: [140, 20] },
      { t: 20, legF: [55, -95] },
    ],
  },
  land: {
    dur: 8, keys: [
      { t: 0, ...STAND, hip: [0, -3], lean: 22, armF: [-20, 40], armB: [-40, 30], sx: 1.1, sy: 0.9, extra: { ...EX0, tail: -90, hat: [0, -1, 0] } },
      { t: 8, ease: 'out', ...STAND },
    ],
  },
  hurt: {
    dur: 12, keys: [
      { t: 0, ...STAND, headFrame: 'hurt', lean: -20, hip: [-2, 0], head: [-1, 0], armF: [80, 40], armB: [-80, -20], legF: { to: [4, 0] }, legB: { to: [-5, 0] }, extra: { ...EX0, tail: 10, hat: [-1, 2, 1] } },
      { t: 12, ease: 'out', lean: -10, hip: [-1, 0], extra: { hat: [0, 1, 1] } },
    ],
  },
  hurt2: {
    dur: 12, keys: [
      { t: 0, ...STAND, headFrame: 'hurt', lean: 30, hip: [1, -2], head: [1, -1], armF: [10, 20], armB: [-30, 20], extra: { ...EX0, tail: -100, hat: [1, -1, 3] } },
      { t: 12, ease: 'out', lean: 18, hip: [0, -1] },
    ],
  },
  tumble: {
    loop: true, dur: 32, step: 4, keys: [
      { t: 0, ...AIR, headFrame: 'hurt', lean: -10, legF: [50, -60], legB: [-30, -40], armF: [140, 20], armB: [-130, -20], rot: 0, extra: { ...EX0, tail: 20, hat: [-2, 3, 1] } },
      { t: 32, rot: -360 },
    ],
  },
  // Hunkers behind the shell.
  shield: {
    dur: 4, keys: [
      { t: 0, ...STAND },
      { t: 4, ease: 'out', hip: [-1, -4], lean: 38, head: [1, -2], headFrame: 'blink', armF: [20, 90], armB: [10, 90], weapon: -30, extra: { tail: -100, shell: 1.2, hat: [0, -1, 3] } },
    ],
  },
  roll: {
    dur: 24, keys: [
      { t: 0, ...STAND, ...BALL, extra: { ...EX0, ball: BALL_R, spin: 0 } },
      { t: 18, extra: { spin: 540 } },
      { t: 20, ease: 'step', ...STAND, hip: [0, -3], lean: 24, extra: { ...EX0, hat: [0, -1, 0] } },
      { t: 24, ease: 'out', ...STAND },
    ],
  },
  spotdodge: {
    dur: 22, keys: [
      { t: 0, ...STAND, hip: [0, -3], lean: 30 },
      { t: 3, ease: 'step', ...BALL, extra: { ...EX0, ball: BALL_R, spin: 0 } },
      { t: 10, extra: { spin: -20 } },
      { t: 16, extra: { spin: 0 } },
      { t: 17, ease: 'step', ...STAND, hide: [], hip: [0, -3], lean: 26, headFrame: 'idle', extra: { ...EX0 } },
      { t: 22, ease: 'out', ...STAND },
    ],
  },
  airdodge: {
    dur: 26, keys: [
      { t: 0, ...AIR, ...BALL, hip: [0, 0], extra: { ...EX0, ball: BALL_R, spin: 0 } },
      { t: 20, extra: { spin: 200 } },
      { t: 21, ease: 'step', ...AIR, extra: { ...EX0, tail: -60 } },
      { t: 26, ease: 'out', ...AIR },
    ],
  },
  ledge: {
    loop: true, dur: 48, step: 12, keys: [
      { t: 0, ...STAND, lean: 6, armF: [172, 6], armB: [164, 10], legF: [10, -20], legB: [-8, -12], weapon: -60, head: [0, -1], extra: { ...EX0, tail: -10 } },
      { t: 24, ease: 'io', legF: [4, -14], legB: [-14, -8], extra: { tail: 0 } },
      { t: 48, ease: 'io', legF: [10, -20], legB: [-8, -12], extra: { tail: -10 } },
    ],
  },
  ledgeup: {
    dur: 24, keys: [
      { t: 0, ...STAND, lean: 6, armF: [172, 6], armB: [164, 10], legF: [10, -20], legB: [-8, -12], weapon: -60 },
      { t: 11, ease: 'in', lean: 24, armF: [120, 60], armB: [110, 60], legF: [70, -100], legB: [30, -60] },
      { t: 12, ease: 'step', hip: [0, -4], lean: 28, legF: { to: [3, 0] }, legB: { to: [-3, 0] }, armF: [20, 40], armB: [0, 40], weapon: 20 },
      { t: 24, ease: 'out', ...STAND },
    ],
  },
  grab: {
    dur: 30, keys: [
      { t: 0, ...STAND },
      { t: 6, ease: 'in', lean: 26, hip: [2, -2], armF: [60, 30], armB: [86, 6], weapon: 0, legF: { to: [6, 0] } },
      { t: 10, lean: 28 },
      { t: 30, ease: 'io', ...STAND },
    ],
  },
  grabhold: {
    loop: true, dur: 24, step: 12, keys: [
      { t: 0, ...STAND, lean: 16, hip: [1, -1], armF: [40, 30], armB: [80, 12], weapon: 30 },
      { t: 12, armB: [78, 14], weapon: 36 },
      { t: 24, armB: [80, 12], weapon: 30 },
    ],
  },
  helpless: {
    loop: true, dur: 16, step: 8, keys: [
      { t: 0, ...AIR, headFrame: 'hurt', lean: 8, legF: [15, -20], legB: [-15, -20], armF: [150, -20], armB: [-150, 20], extra: { ...EX0, tail: 10, hat: [0, 3, 1] } },
      { t: 8, armF: [158, -24], armB: [-158, 24], extra: { hat: [0, 4, 1] } },
      { t: 16, armF: [150, -20], armB: [-150, 20], extra: { hat: [0, 3, 1] } },
    ],
  },
  dizzy: {
    loop: true, dur: 48, step: 6, keys: [
      { t: 0, ...STAND, headFrame: 'hurt', lean: -12, hip: [-1, -2], armF: [10, 10], armB: [-10, 10], head: [-1, -1], extra: { ...EX0, hat: [0, -1, 3] } },
      { t: 24, ease: 'io', lean: 16, hip: [1, -2], head: [1, -1] },
      { t: 48, ease: 'io', lean: -12, hip: [-1, -2], head: [-1, -1] },
    ],
  },
  win: {
    loop: true, dur: 64, step: 4, keys: [
      { t: 0, ...STAND, lean: 2, armF: [150, 30], weapon: 10, armB: [150, 40], extra: { ...EX0, hat: [1, 0, 1], tail: -20 } },
      { t: 16, ease: 'io', weapon: 190 },
      { t: 32, ease: 'io', weapon: 370, hip: [0, -1] },
      { t: 48, ease: 'io', weapon: 190 },
      { t: 64, ease: 'io', weapon: 10, hip: [0, 0] },
    ],
  },
  lose: {
    loop: true, dur: 48, step: 8, keys: [
      { t: 0, ...STAND, hip: [0, -3], lean: 24, armF: [10, 20], armB: [-10, 20], weapon: -10, head: [0, -1], headFrame: 'blink', extra: { ...EX0, hat: [0, -1, 3], tail: -95 } },
      { t: 24, ease: 'io', hip: [0, -4], lean: 26 },
      { t: 48, ease: 'io', hip: [0, -3], lean: 24 },
    ],
  },
  // Twirls the popper, then blows the smoke off the barrel.
  taunt: {
    dur: 72, keys: [
      { t: 0, ...STAND },
      { t: 6, ease: 'out', armF: [70, 40], weapon: 0 },
      { t: 14, weapon: 360 },
      { t: 22, weapon: 720 },
      { t: 30, ease: 'out', armF: [100, 70], weapon: 0, headFrame: 'blink', head: [1, 0] },
      { t: 56, armF: [104, 66] },
      { t: 62, headFrame: 'atk', extra: { hat: [0, 0, 1] } },
      { t: 72, ease: 'io', ...STAND },
    ],
  },
  // Rolls in as a ball and pops open.
  entrance: {
    dur: 48, keys: [
      { t: 0, ...STAND, ...BALL, extra: { ...EX0, ball: BALL_R, spin: 0 } },
      { t: 28, ease: 'out', extra: { spin: 900 } },
      { t: 30, ease: 'step', ...STAND, hip: [0, -3], lean: 20, extra: { ...EX0, hat: [0, 8, 2] } },
      { t: 38, ease: 'in', extra: { hat: [0, 0, 0] }, hip: [0, 0], lean: 10 },
      { t: 48, ease: 'io', ...STAND, headFrame: 'atk' },
    ],
  },

  // --- ground normals
  jab: {
    dur: 16, keys: [
      { t: 0, ...STAND },
      { t: 2, headFrame: 'atk', armF: [150, 40], weapon: 60, lean: 4 },
      { t: 4, ease: 'in', armF: [70, 20], weapon: 70, lean: 18, hip: [1, -1] },
      { t: 8, armF: [60, 20] },
      { t: 16, ease: 'io', ...STAND },
    ],
  },
  jab2: {
    dur: 20, keys: [
      { t: 0, ...STAND, headFrame: 'atk', armF: [60, 20], weapon: 70, lean: 18, hip: [1, -1] },
      { t: 3, armF: [20, 60], weapon: 40, lean: 12 },
      { t: 5, ease: 'in', armF: [110, 10], weapon: -100, lean: 16 },
      { t: 10, armF: [116, 6] },
      { t: 20, ease: 'io', ...STAND },
    ],
  },
  jab3: {
    dur: 30, keys: [
      { t: 0, ...STAND, headFrame: 'atk', armF: [116, 6], weapon: -100, lean: 16 },
      { t: 4, armF: [40, 100], weapon: 0, lean: 2, hip: [-1, 0] },
      { t: 7, ease: 'in', armF: [88, 2], weapon: 0, lean: 24, hip: [3, -1], legF: { to: [6, 0] }, extra: { flash: 1, tail: -70 } },
      { t: 10, extra: { flash: 0 } },
      { t: 16, armF: [86, 4] },
      { t: 30, ease: 'io', ...STAND },
    ],
  },
  // Spur kick.
  ftilt: {
    dur: 28, keys: [
      { t: 0, ...STAND },
      { t: 4, headFrame: 'atk', lean: -8, legF: [-30, 60], hip: [-1, 0], armF: [60, 30], armB: [40, 40], extra: { tail: -10 } },
      { t: 7, ease: 'in', lean: -18, legF: [90, 0], footF: 100, hip: [-1, 0], armF: [-30, 40], armB: [-50, 30], extra: { tail: -60 } },
      { t: 12, legF: [92, 0] },
      { t: 28, ease: 'io', ...STAND },
    ],
  },
  // Hat trick: flips the hat overhead with the barrel and catches it.
  utilt: {
    dur: 32, keys: [
      { t: 0, ...STAND },
      { t: 4, headFrame: 'atk', hip: [0, -2], lean: 14, armF: [60, 40], weapon: 30 },
      { t: 7, ease: 'in', hip: [0, 1], lean: -4, armF: [170, 10], weapon: 0, extra: { hat: [2, 8, 2] } },
      { t: 10, extra: { hat: [0, 14, 2] } },
      { t: 13, extra: { hat: [-2, 16, 1] } },
      { t: 18, ease: 'out', extra: { hat: [-1, 12, 2] }, armF: [160, 20] },
      { t: 24, ease: 'in', extra: { hat: [0, 0, 0] }, armF: [100, 40] },
      { t: 32, ease: 'io', ...STAND },
    ],
  },
  // Low tail swipe: spins around so the tail sweeps the floor.
  dtilt: {
    dur: 26, keys: [
      { t: 0, ...STAND, hip: [0, -4], lean: 30, armF: [30, 70], armB: [10, 80], extra: { ...EX0, tail: -80 } },
      { t: 3, headFrame: 'atk', hip: [1, -5], lean: 40 },
      { t: 4, ease: 'step', sx: -1, hip: [3, -5], lean: 46, extra: { tail: -40 } },
      { t: 6, ease: 'in', extra: { tail: -100 } },
      { t: 10, extra: { tail: -110 } },
      { t: 14, extra: { tail: -80 } },
      { t: 16, ease: 'step', sx: 1, hip: [0, -4], lean: 30 },
      { t: 26, ease: 'io', ...STAND },
    ],
  },
  // Ball-form dash attack.
  dash: {
    dur: 34, keys: [
      { t: 0, ...STAND, lean: 34, hip: [2, -2], armF: [-30, 60], extra: { ...EX0, tail: -90 } },
      { t: 4, ease: 'step', ...BALL, extra: { ...EX0, ball: BALL_R, spin: 0 } },
      { t: 18, extra: { spin: 400 } },
      { t: 22, extra: { spin: 470 } },
      { t: 23, ease: 'step', ...STAND, hide: [], hip: [0, -3], lean: 24, headFrame: 'idle', extra: { ...EX0, hat: [0, -1, 1] } },
      { t: 34, ease: 'io', ...STAND },
    ],
  },

  // --- strong attacks
  // Shell slam: turns his back and drives the shell forward.
  fstrong: {
    dur: 52, keys: [
      { t: 0, ...STAND },
      { t: 4, headFrame: 'atk', hip: [-1, -2], lean: 20, armF: [-20, 40] },
      { t: 6, ease: 'step', sx: -1, hip: [3, -3], lean: 40, head: [0, -1], extra: { tail: -100, shell: 1 } },
      { t: 8, hip: [5, -3], lean: 44 },
      { t: 13, ease: 'in', hip: [-4, -1], lean: 54, legF: { to: [-1, 0] }, legB: { to: [-8, 0] }, extra: { shell: 2 } },
      { t: 16, hip: [-6, -1], lean: 58 },
      { t: 26, hip: [-5, -1], lean: 54 },
      { t: 36, ease: 'io', hip: [1, -2], lean: 30, legF: { to: [3, 0] }, legB: { to: [-3, 0] }, extra: { shell: 0 } },
      { t: 38, ease: 'step', sx: 1, hip: [0, -2], lean: 20, head: [0, 0], extra: { tail: -50 } },
      { t: 52, ease: 'io', ...STAND },
    ],
  },
  // Powder flash: jams the popper skyward and lets a fistful of powder go.
  ustrong: {
    dur: 46, keys: [
      { t: 0, ...STAND },
      { t: 6, ease: 'out', headFrame: 'atk', hip: [0, -4], lean: 22, armF: [-40, 30], weapon: -20, extra: { tail: -90 } },
      { t: 10, ease: 'in', hip: [0, 1], lean: -6, armF: [172, 4], weapon: 4, legF: { to: [2, 0] }, legB: { to: [-3, 0] }, extra: { flash: 2, tail: -20, hat: [0, 1, 1] } },
      { t: 16, extra: { flash: 0 } },
      { t: 24, armF: [176, 2] },
      { t: 46, ease: 'io', ...STAND },
    ],
  },
  // Spur spin: low split kick in front, flips, kicks behind.
  dstrong: {
    dur: 48, keys: [
      { t: 0, ...STAND },
      { t: 6, ease: 'out', headFrame: 'atk', hip: [0, -5], lean: 24, armF: [30, 60], legF: { to: [2, 0] } },
      { t: 10, ease: 'in', hip: [-2, -6], lean: -10, legF: [86, 0], footF: 100, armF: [-60, 30], armB: [-80, 20] },
      { t: 14, legF: [88, 0] },
      { t: 16, ease: 'step', sx: -1, hip: [2, -6], lean: 10 },
      { t: 18, ease: 'in', hip: [-2, -6], lean: -10, legF: [86, 0] },
      { t: 22, legF: [88, 0] },
      { t: 30, ease: 'step', sx: 1, hip: [0, -5], lean: 20, legF: { to: [3, 0] } },
      { t: 48, ease: 'io', ...STAND },
    ],
  },

  // --- aerials
  nair: {
    dur: 34, keys: [
      { t: 0, ...AIR, lean: 30, armF: [120, 60] },
      { t: 4, ease: 'step', ...BALL, hip: [0, 0], extra: { ...EX0, ball: BALL_R, spin: 0 } },
      { t: 22, extra: { spin: 720 } },
      { t: 24, ease: 'step', ...AIR, extra: { ...EX0, tail: -70 } },
      { t: 34, ease: 'io', ...AIR },
    ],
  },
  // Barrel swipe: an overhead arc with the popper.
  fair: {
    dur: 32, keys: [
      { t: 0, ...AIR },
      { t: 5, headFrame: 'atk', armF: [170, 30], weapon: 10, lean: -8, extra: { tail: -120 } },
      { t: 8, ease: 'in', armF: [90, 10], weapon: 0, lean: 16 },
      { t: 11, armF: [30, 10], weapon: 0, lean: 18, extra: { tail: -60 } },
      { t: 16, armF: [24, 12] },
      { t: 32, ease: 'io', ...AIR },
    ],
  },
  // Shell bump backwards.
  bair: {
    dur: 32, keys: [
      { t: 0, ...AIR },
      { t: 4, headFrame: 'atk', lean: 30, hip: [1, 1], legF: [60, -80], legB: [40, -70], extra: { tail: -40, hat: [0, 0, 3] } },
      { t: 7, ease: 'in', lean: -38, hip: [-2, 1], head: [1, 0], extra: { shell: 2.2, tail: -150 } },
      { t: 12, lean: -42 },
      { t: 20, extra: { shell: 0 } },
      { t: 32, ease: 'io', ...AIR },
    ],
  },
  // Gun twirl overhead.
  uair: {
    dur: 30, keys: [
      { t: 0, ...AIR },
      { t: 4, headFrame: 'atk', armF: [100, 20], weapon: 0, lean: 4 },
      { t: 7, ease: 'in', armF: [165, 5], weapon: -60 },
      { t: 13, armF: [180, 0], weapon: 160 },
      { t: 16, armF: [175, 0], weapon: 260 },
      { t: 30, ease: 'io', ...AIR, weapon: 380 },
    ],
  },
  // Shell drop: stalls, curls and plummets.
  dair: {
    dur: 44, keys: [
      { t: 0, ...AIR, lean: -10, armF: [150, 20], legF: [50, -80], legB: [30, -60], extra: { tail: -150 } },
      { t: 6, ease: 'step', ...BALL, hip: [0, 0], extra: { ...EX0, ball: BALL_R, spin: 0 } },
      { t: 34, extra: { spin: 160 } },
      { t: 36, ease: 'step', ...AIR, extra: { ...EX0, tail: -70 } },
      { t: 44, ease: 'io', ...AIR },
    ],
  },

  // --- specials
  nspecial: {
    dur: 26, keys: [
      { t: 0, ...STAND },
      { t: 3, headFrame: 'atk', armF: [40, 30], weapon: 20, lean: 6 },
      { t: 5, ease: 'in', armF: [86, 4], weapon: 0, lean: 2, hip: [-1, 0], extra: { tail: -30 } },
      { t: 6, armF: [92, 0], extra: { flash: 1, cork: 0 } },
      { t: 8, armF: [104, 0], lean: -4, extra: { flash: 0 } },
      { t: 12, armF: [88, 4], lean: 2 },
      { t: 26, ease: 'io', ...STAND },
    ],
  },
  // Fanning: the off hand slaps the hammer for rapid follow-ups.
  fan: {
    dur: 20, keys: [
      { t: 0, ...STAND, headFrame: 'atk', armF: [88, 4], weapon: 0, lean: 2, armB: [70, 60], extra: { ...EX0, cork: 0 } },
      { t: 3, ease: 'in', armB: [100, 20] },
      { t: 4, armF: [94, 0], extra: { flash: 1 } },
      { t: 6, armF: [102, 0], lean: -4, armB: [60, 60], extra: { flash: 0 } },
      { t: 10, armF: [88, 4], lean: 2 },
      { t: 20, ease: 'io', ...STAND },
    ],
  },
  // Deadeye: squints down the sights, then the big one.
  deadeye: {
    dur: 46, keys: [
      { t: 0, ...STAND },
      { t: 4, ease: 'out', headFrame: 'blink', armF: [80, 8], weapon: 2, armB: [70, 40], lean: 2, hip: [-1, -1], legF: { to: [5, 0] }, legB: { to: [-5, 0] } },
      { t: 12, armF: [84, 6], headFrame: 'atk' },
      { t: 15, ease: 'step', armF: [86, 4], extra: { flash: 2, cork: 0 } },
      { t: 17, ease: 'out', armF: [128, 0], weapon: 10, lean: -16, hip: [-3, 0], extra: { flash: 2, tail: 0, hat: [-1, 1, 1] } },
      { t: 19, extra: { flash: 0 } },
      { t: 22, ease: 'out', armF: [140, 0] },
      { t: 32, armF: [110, 10], lean: -4 },
      { t: 46, ease: 'io', ...STAND },
    ],
  },
  // Empty: *click*... and a long look down the barrel.
  click: {
    dur: 36, keys: [
      { t: 0, ...STAND },
      { t: 3, headFrame: 'atk', armF: [86, 4], weapon: 0 },
      { t: 6, armF: [90, 2], extra: { cork: 0 } },
      { t: 12, ease: 'io', headFrame: 'blink', armF: [60, 90], weapon: 40, lean: 16, head: [1, -1] },
      { t: 26, armF: [62, 92], weapon: 44 },
      { t: 36, ease: 'io', ...STAND },
    ],
  },
  // Tumble: curl, then roll forward as a ball.
  sspecial: {
    dur: 48, keys: [
      { t: 0, ...STAND, hip: [-1, -3], lean: 30, armF: [-20, 60], headFrame: 'atk', extra: { ...EX0, tail: -90 } },
      { t: 5, ease: 'step', ...BALL, extra: { ...EX0, ball: BALL_R, spin: -30 } },
      { t: 8, extra: { spin: 0 } },
      { t: 34, extra: { spin: 1100 } },
      { t: 40, ease: 'out', extra: { spin: 1180 } },
      { t: 41, ease: 'step', ...STAND, hide: [], hip: [0, -3], lean: 24, headFrame: 'idle', extra: { ...EX0, hat: [0, -1, 1] } },
      { t: 48, ease: 'io', ...STAND },
    ],
  },
  tumblebounce: {
    dur: 34, keys: [
      { t: 0, ...STAND, ...BALL, extra: { ...EX0, ball: BALL_R, spin: 0 } },
      { t: 20, ease: 'out', extra: { spin: -300 } },
      { t: 22, ease: 'step', ...AIR, headFrame: 'hurt', extra: { ...EX0, hat: [-1, 2, 1] } },
      { t: 34, ease: 'io', ...STAND },
    ],
  },
  // Blast hop: drops a lit stick, curls up and rides the bang.
  uspecial: {
    dur: 50, keys: [
      { t: 0, ...STAND, hip: [0, -3], lean: 34, armF: [20, 20], armB: [40, 30], weapon: 40, headFrame: 'atk', extra: { ...EX0, tail: -90 } },
      { t: 4, armB: [10, 10] },
      { t: 7, ease: 'step', ...BALL, extra: { ...EX0, ball: BALL_R, spin: 0 } },
      { t: 12, extra: { spin: -40 } },
      { t: 30, ease: 'out', extra: { spin: 680 } },
      { t: 32, ease: 'step', ...AIR, headFrame: 'hurt', lean: -6, armF: [150, -10], armB: [-150, 20], legF: [20, -30], extra: { ...EX0, hat: [0, 5, 2] } },
      { t: 40, ease: 'out', extra: { hat: [0, 1, 1] } },
      { t: 50, ease: 'io', ...AIR, headFrame: 'hurt', extra: { ...EX0, hat: [0, 1, 1] } },
    ],
  },
  // Reload roll forward.
  dspecial: {
    dur: 38, keys: [
      { t: 0, ...STAND, hip: [0, -3], lean: 28, headFrame: 'atk', extra: { ...EX0, tail: -90 } },
      { t: 3, ease: 'step', ...BALL, extra: { ...EX0, ball: BALL_R, spin: 0 } },
      { t: 20, extra: { spin: 400 } },
      { t: 22, ease: 'step', ...STAND, hide: [], hip: [0, -3], lean: 16, headFrame: 'blink', armF: [70, 80], armB: [70, 80], weapon: 90, extra: { ...EX0, cork: 0 } },
      { t: 26, armF: [72, 70], weapon: 100 },
      { t: 28, armF: [80, 40], weapon: 0, headFrame: 'atk', extra: { cork: 1 } },
      { t: 31, armF: [90, 20], weapon: 360 },
      { t: 38, ease: 'io', ...STAND },
    ],
  },
  reloadback: {
    dur: 38, keys: [
      { t: 0, ...STAND, hip: [0, -3], lean: 28, headFrame: 'atk', extra: { ...EX0, tail: -90 } },
      { t: 3, ease: 'step', ...BALL, extra: { ...EX0, ball: BALL_R, spin: 0 } },
      { t: 20, extra: { spin: -400 } },
      { t: 22, ease: 'step', ...STAND, hide: [], hip: [0, -3], lean: 16, headFrame: 'blink', armF: [70, 80], armB: [70, 80], weapon: 90, extra: { ...EX0, cork: 0 } },
      { t: 26, armF: [72, 70], weapon: 100 },
      { t: 28, armF: [80, 40], weapon: 0, headFrame: 'atk', extra: { cork: 1 } },
      { t: 31, armF: [90, 20], weapon: 360 },
      { t: 38, ease: 'io', ...STAND },
    ],
  },

  // --- throws
  throwf: {
    dur: 28, keys: [
      { t: 0, ...STAND, lean: 4, hip: [-1, 0], armF: [150, 40], weapon: 60, armB: [80, 12] },
      { t: 7, ease: 'in', lean: 26, hip: [2, -2], armF: [60, 20], weapon: 70, armB: [100, 6], legF: { to: [6, 0] } },
      { t: 14, lean: 22 },
      { t: 28, ease: 'io', ...STAND },
    ],
  },
  throwb: {
    dur: 34, keys: [
      { t: 0, ...STAND, lean: 16, hip: [1, -1], armF: [40, 30], armB: [80, 12] },
      { t: 6, ease: 'step', ...BALL, extra: { ...EX0, ball: BALL_R, spin: 0 } },
      { t: 14, extra: { spin: -330 } },
      { t: 16, ease: 'step', ...STAND, hide: [], headFrame: 'atk', hip: [-1, -2], lean: -20, armF: [-60, 30], armB: [-90, 10], extra: { ...EX0, tail: 0 } },
      { t: 24, lean: -14 },
      { t: 34, ease: 'io', ...STAND },
    ],
  },
  throwu: {
    dur: 34, keys: [
      { t: 0, ...STAND, lean: 12, hip: [0, -3], armF: [40, 30], armB: [70, 40] },
      { t: 7, ease: 'in', lean: -6, hip: [0, 1], armB: [176, 4], armF: [120, 30] },
      { t: 12, armF: [168, 6], weapon: 4, headFrame: 'atk' },
      { t: 16, extra: { flash: 1, cork: 0 } },
      { t: 19, extra: { flash: 0 } },
      { t: 34, ease: 'io', ...STAND },
    ],
  },
  throwd: {
    dur: 34, keys: [
      { t: 0, ...STAND, lean: 18, armF: [40, 30], armB: [80, 12] },
      { t: 6, ease: 'out', hip: [0, 6], lean: -20, legF: [40, -60], legB: [20, -50], headFrame: 'atk', extra: { shell: 1 } },
      { t: 10, ease: 'in', hip: [-1, -4], lean: -36, legF: { to: [5, 0] }, legB: { to: [-2, 0] }, extra: { shell: 2 } },
      { t: 16, lean: -30 },
      { t: 34, ease: 'io', ...STAND },
    ],
  },
};

// ---------------------------------------------------------------------------
// Ammo helpers

const ammo = (f) => (f && f.data && typeof f.data.ammo === 'number' ? f.data.ammo : MAX_AMMO);
function spendShot(f) {
  if (!f.data) f.data = {};
  f.data.ammo = Math.max(0, ammo(f) - 1);
  f.data.pipT = 70;
}
function muzzle(f) {
  // Pose-space muzzle position from the current joints.
  const j = f.joints();
  if (!j || !j.wBase || j.wAng === undefined) return [16, 17];
  const r = j.wAng * D2R, dx = Math.sin(r), dy = -Math.cos(r);
  return [j.wBase[0] + dx * 10 - dy * 2.5, j.wBase[1] + dy * 10 + dx * 2.5];
}
function fireCork(f, w) {
  const m = muzzle(f);
  spendShot(f);
  f.shoot('cork', { x: m[0] + 2, y: m[1], vx: 6.8 });
  f.fx('dusty:pop', { x: m[0] + 2, y: m[1] });
  f.sfx('shoot', 0.7);
}

// ---------------------------------------------------------------------------
// Moves

const BALL_HB = (start, end, o) => ({ start, end, at: 'hip', r: BALL_R + 1, ...o });
const GUN = (start, end, o) => [
  { start, end, at: 'wTip', r: 5, ...o },
  { start, end, at: 'handF', r: 4, ...o, dmg: Math.max(1, (o.dmg || 1) - 1) },
];

const moves = {
  jab: {
    anim: 'jab', total: 16, sfx: { 3: 'swingS' },
    next: { from: 7, move: 'jab2' },
    hitboxes: GUN(4, 6, { dmg: 3, angle: 60, bkb: 1.6, kbg: 0.4 }),
  },
  jab2: {
    anim: 'jab2', total: 20, sfx: { 4: 'swingS' },
    next: { from: 8, move: 'jab3' },
    hitboxes: GUN(5, 7, { dmg: 3, angle: 60, bkb: 1.7, kbg: 0.4 }),
  },
  jab3: {
    anim: 'jab3', total: 30, sfx: { 6: 'swingM' },
    events: { 7: (f) => { const m = muzzle(f); f.fx('dusty:puff', { x: m[0] + 3, y: m[1] }); f.sfx('thud', 0.6); } },
    hitboxes: [
      { start: 7, end: 9, at: 'wTip', r: 6, dmg: 5, angle: 38, bkb: 2.8, kbg: 1.7 },
      { start: 7, end: 9, at: 'handF', r: 5, dmg: 4, angle: 38, bkb: 2.8, kbg: 1.6 },
    ],
  },
  ftilt: {
    anim: 'ftilt', total: 28, sfx: { 5: 'swingM' },
    events: { 8: (f) => { const j = f.joints(); f.fx('spark', { x: j.toeF[0] + 2, y: j.toeF[1] }); } },
    hitboxes: [
      { start: 7, end: 10, at: 'toeF', r: 5, dmg: 9, angle: 36, bkb: 2.7, kbg: 2.4 },
      { start: 7, end: 10, at: 'kneeF', r: 4, dmg: 7, angle: 36, bkb: 2.6, kbg: 2.2 },
    ],
  },
  utilt: {
    anim: 'utilt', total: 32, sfx: { 6: 'whoosh' },
    hitboxes: [
      { start: 6, end: 9, at: 'wTip', r: 6, dmg: 6, angle: 88, bkb: 2.8, kbg: 1.8 },
      { start: 7, end: 9, x: 7, y: 33, r: 7, dmg: 7, angle: 86, bkb: 2.9, kbg: 2.1 },
      { start: 10, end: 15, x: 4, y: 40, r: 8, dmg: 7, angle: 86, bkb: 2.9, kbg: 2.1 },
    ],
  },
  dtilt: {
    anim: 'dtilt', total: 26, sfx: { 5: 'swingS' },
    hitboxes: [
      { start: 6, end: 9, x: 12, y: 3, r: 6, dmg: 7, angle: 28, bkb: 2.6, kbg: 1.7 },
      { start: 6, end: 9, x: 5, y: 4, r: 5, dmg: 6, angle: 28, bkb: 2.6, kbg: 1.6 },
    ],
  },
  dash: {
    anim: 'dash', total: 34, friction: 0.4, sfx: { 4: 'dash' },
    vel: [{ f: 1, vx: 2.6 }, { from: 4, to: 14, vx: 3.6 }, { f: 18, vx: 1.2 }],
    onFrame: (f, w, t) => { if (t >= 4 && t <= 16 && t % 4 === 0 && f.ground) f.fx('dust', { x: -6, y: 0, dir: -f.facing }); },
    hitboxes: [
      BALL_HB(5, 9, { dmg: 9, angle: 50, bkb: 3.0, kbg: 2.2 }),
      BALL_HB(10, 16, { dmg: 7, angle: 55, bkb: 2.8, kbg: 1.8 }),
    ],
  },

  fstrong: {
    anim: 'fstrong', total: 52, charge: { frame: 8, max: 60, mult: 0.4 }, sfx: { 6: 'whoosh', 13: 'swingL' },
    armor: [{ start: 10, end: 18, heavy: 4.5 }],
    events: { 15: (f) => { f.fx('dustLand', { x: 14, y: 0 }); f.fx('dusty:thump', { x: 14, y: 12 }); } },
    hitboxes: [
      { start: 14, end: 18, at: 'chest', off: [6, 0], r: 9, dmg: 18, angle: 38, bkb: 3.4, kbg: 6.3 },
      { start: 14, end: 18, at: 'hip', off: [5, 0], r: 7, dmg: 15, angle: 38, bkb: 3.2, kbg: 5.6 },
    ],
  },
  ustrong: {
    anim: 'ustrong', total: 46, charge: { frame: 6, max: 60, mult: 0.4 }, sfx: { 9: 'swingL', 10: 'explode' },
    events: { 10: (f) => { const m = muzzle(f); f.fx('dusty:boom', { x: m[0], y: m[1] + 8 }); } },
    hitboxes: [
      { start: 10, end: 15, at: 'wTip', off: [0, 8], r: 11, dmg: 16, angle: 88, bkb: 3.3, kbg: 5.8, element: 'fire' },
      { start: 10, end: 15, at: 'wTip', r: 7, dmg: 14, angle: 88, bkb: 3.2, kbg: 5.4, element: 'fire' },
      { start: 9, end: 11, at: 'shF', r: 7, dmg: 10, angle: 90, bkb: 3.0, kbg: 3.6 },
    ],
  },
  dstrong: {
    anim: 'dstrong', total: 48, charge: { frame: 6, max: 60, mult: 0.4 }, sfx: { 9: 'swingM', 17: 'swingL' },
    hitboxes: [
      { start: 10, end: 13, at: 'toeF', r: 6, dmg: 14, angle: 28, bkb: 3.2, kbg: 5.3 },
      { start: 10, end: 13, at: 'kneeF', r: 5, dmg: 12, angle: 28, bkb: 3.1, kbg: 4.6 },
      { start: 18, end: 21, at: 'toeF', r: 6, dmg: 15, angle: 150, bkb: 3.3, kbg: 5.6 },
      { start: 18, end: 21, at: 'kneeF', r: 5, dmg: 12, angle: 150, bkb: 3.1, kbg: 4.6 },
    ],
  },

  nair: {
    anim: 'nair', total: 34, landLag: 7, autocancel: [3, 24], sfx: { 4: 'whoosh' },
    hitboxes: [
      BALL_HB(5, 10, { dmg: 9, angle: 45, bkb: 2.7, kbg: 2.6, dir: 'away' }),
      BALL_HB(11, 21, { dmg: 6, angle: 45, bkb: 2.4, kbg: 1.8, dir: 'away' }),
    ],
  },
  fair: {
    anim: 'fair', total: 32, landLag: 9, autocancel: [3, 22], sfx: { 6: 'swingM' },
    hitboxes: [
      { start: 8, end: 11, at: 'wTip', r: 6, dmg: 10, angle: 40, bkb: 2.8, kbg: 3.4 },
      { start: 8, end: 11, at: 'handF', r: 5, dmg: 8, angle: 40, bkb: 2.7, kbg: 2.8 },
    ],
  },
  bair: {
    anim: 'bair', total: 32, landLag: 9, autocancel: [3, 22], sfx: { 6: 'swingM' },
    hitboxes: [
      { start: 7, end: 11, at: 'chest', off: [-7, 0], r: 8, dmg: 12, angle: 145, bkb: 3.0, kbg: 4.3 },
      { start: 12, end: 16, at: 'chest', off: [-6, 0], r: 7, dmg: 8, angle: 145, bkb: 2.7, kbg: 2.6 },
    ],
  },
  uair: {
    anim: 'uair', total: 30, landLag: 7, autocancel: [3, 20], sfx: { 6: 'swingM' },
    hitboxes: [
      { start: 7, end: 15, at: 'wTip', r: 6, dmg: 8, angle: 84, bkb: 2.6, kbg: 2.8 },
      { start: 7, end: 15, at: 'handF', r: 6, dmg: 7, angle: 84, bkb: 2.5, kbg: 2.5 },
    ],
  },
  dair: {
    anim: 'dair', total: 44, landLag: 16, autocancel: [3, 38], sfx: { 6: 'whoosh' },
    gravity: (t) => (t < 8 ? 0.15 : 1),
    vel: [{ from: 0, to: 4, vy: 0.4 }, { f: 9, vy: -6.4 }],
    events: { 9: (f) => f.sfx('swingL', 0.7) },
    onLand: (f, w) => {
      if (f.mf >= 9 && f.mf <= 34) {
        w.burst(f, { x: f.x, y: f.y - 4, r: 14, dmg: 4, angle: 70, bkb: 2.6, kbg: 1.8, element: 'stone' });
        f.fx('dustLand', { x: 0, y: 0 }); f.fx('dusty:thump', { x: 0, y: 6 });
        w.emit({ type: 'shake', amt: 2 });
        f.sfx('thud');
      }
      return false;
    },
    hitboxes: [
      BALL_HB(10, 13, { dmg: 11, angle: 275, bkb: 2.4, kbg: 3.9 }),
      BALL_HB(14, 34, { dmg: 7, angle: 65, bkb: 2.5, kbg: 2.0 }),
    ],
  },

  // QUICKDRAW — one cork per press. Press again to fan the hammer.
  nspecial: {
    anim: 'nspecial', total: 26, iasa: 20,
    canUse: (f) => ammo(f) >= 2, fallback: 'deadeye',
    next: { from: 10, move: 'fan', btn: 'special' },
    gravity: 0.5,
    events: { 6: (f, w) => fireCork(f, w) },
    ai: { type: 'projectile', range: [40, 250], air: true },
  },
  fan: {
    anim: 'fan', total: 20, special: true, iasa: 16,
    canUse: (f) => ammo(f) >= 2, fallback: 'deadeye',
    next: { from: 8, move: 'fan', btn: 'special' },
    gravity: 0.5,
    events: { 4: (f, w) => fireCork(f, w) },
  },
  // The sixth chamber: DEADEYE.
  deadeye: {
    anim: 'deadeye', total: 46, special: true,
    canUse: (f) => ammo(f) >= 1, fallback: 'click',
    gravity: (t) => (t < 22 ? 0.3 : 1),
    events: {
      8: (f) => { const m = muzzle(f); f.fx('dusty:glint', { x: m[0] - 4, y: m[1] + 2 }); f.sfx('ping', 0.8); },
      15: (f, w) => {
        const m = muzzle(f);
        spendShot(f);
        f.shoot('deadeye', { x: m[0] + 4, y: m[1], vx: 10.5 });
        f.fx('dusty:boom', { x: m[0] + 6, y: m[1] });
        f.sfx('explode', 0.8); f.sfx('shoot', 1);
        w.emit({ type: 'shake', amt: 3 });
        f.addVel(-1.6, 0);
      },
    },
  },
  click: {
    anim: 'click', total: 36, special: true,
    // CPUs know to reload instead of dry-firing.
    canUse: (f) => !f.cpu, fallback: 'reloadback',
    events: {
      6: (f) => { const m = muzzle(f); f.fx('dusty:click', { x: m[0] - 6, y: m[1] + 4 }); f.sfx('ping', 0.35); f.data.pipT = 90; },
    },
  },

  // TUMBLE — curl up and barrel forward as an armoured ball.
  sspecial: {
    anim: 'sspecial', total: 48, limit: 1, friction: 0.5,
    gravity: (t) => (t < 5 ? 0.3 : t < 32 ? 0 : 1), noDrift: true,
    armor: [{ start: 6, end: 32, heavy: 4.2 }],
    sfx: { 5: 'dash', 6: 'whoosh' },
    vel: [{ from: 0, to: 4, vx: 0.6, vy: 0 }, { from: 6, to: 30, vx: 5.4, vy: 0 }, { f: 32, vx: 1.6 }],
    onFrame: (f, w, t) => { if (t >= 6 && t <= 30 && t % 3 === 0 && f.ground) f.fx('dust', { x: -6, y: 0, dir: -f.facing }); },
    onShield: (f, t, hb, w) => {
      if (f.moveData.bounced) return;
      f.moveData.bounced = true;
      f.startMove('tumblebounce');
    },
    onLand: (f) => f.mf < 32,
    hitboxes: [
      BALL_HB(6, 29, { dmg: 2.5, angle: 20, fixed: 3.2, rehit: 6, group: 0, hitlag: 0.6, selfLag: 1 }),
      BALL_HB(30, 33, { dmg: 4, angle: 42, bkb: 3.2, kbg: 2.6, group: 1 }),
    ],
    ai: { type: 'rush', range: [30, 130], recovery: 'side' },
  },
  tumblebounce: {
    anim: 'tumblebounce', total: 34, special: true, friction: 0.2,
    gravity: (t) => (t < 4 ? 0.4 : 1), noDrift: true,
    vel: [{ f: 0, vx: -2.8, vy: 3.6 }],
    onStart: (f) => { f.sfx('thud', 0.8); },
  },

  // BLAST HOP — the recovery. Dynamite under foot; the bang hurts foes.
  uspecial: {
    anim: 'uspecial', total: 50, limit: 1, helpless: true, ledgeSnap: 16, drift: 0.65,
    gravity: (t) => (t < 13 ? 0.12 : t < 26 ? 0.42 : 1),
    armor: [{ start: 8, end: 22 }],
    vel: [{ from: 0, to: 12, vy: 0 }, { f: 13, vx: 1.2, vy: 7.8 }],
    events: {
      3: (f) => { f.shoot('dynamite', { x: 3, y: 2, vx: 0.3, vy: 0 }); f.sfx('charge', 0.4); },
      13: (f, w) => { f.sfx('explode'); w.emit({ type: 'shake', amt: 4 }); },
    },
    onFrame: (f, w, t) => { if (t >= 14 && t <= 26 && t % 3 === 0) f.fx('smoke', { x: 0, y: -2 }); },
    hitboxes: [
      BALL_HB(14, 24, { dmg: 4, angle: 85, bkb: 2.6, kbg: 2.0 }),
    ],
    ai: { type: 'recovery' },
  },

  // RELOAD ROLL — evasive roll (intangible mid-roll) that refills the cylinder.
  dspecial: {
    anim: 'dspecial', total: 38, limit: 1, friction: 0.6,
    canUse: (f) => f.fwd > 0.3, fallback: 'reloadback',
    invuln: [{ start: 6, end: 15 }],
    gravity: 0.7, noDrift: true,
    vel: [{ from: 3, to: 18, vx: 3.8 }, { f: 21, vx: 0.4 }],
    sfx: { 3: 'dodge' },
    events: { 28: (f) => reload(f) },
  },
  reloadback: {
    anim: 'reloadback', total: 38, limit: 1, special: true, friction: 0.6,
    invuln: [{ start: 6, end: 15 }],
    gravity: 0.7, noDrift: true,
    vel: [{ from: 3, to: 18, vx: -3.8 }, { f: 21, vx: -0.4 }],
    sfx: { 3: 'dodge' },
    events: { 28: (f) => reload(f) },
  },

  // --- throws
  fthrow: { anim: 'throwf', total: 28, throw: { release: 8, dmg: 8, angle: 40, bkb: 4.2, kbg: 2.5 } },
  bthrow: { anim: 'throwb', total: 34, sfx: { 6: 'whoosh' }, throw: { release: 15, dmg: 10, angle: 140, bkb: 4.4, kbg: 3.0 } },
  uthrow: {
    anim: 'throwu', total: 34, throw: { release: 8, dmg: 6, angle: 90, bkb: 4.4, kbg: 2.0 },
    events: {
      16: (f) => {
        if (ammo(f) <= 0) { f.sfx('ping', 0.3); return; }
        const m = muzzle(f);
        spendShot(f);
        f.shoot('cork', { x: m[0], y: m[1] + 2, vx: 0, vy: 7.5 });
        f.fx('dusty:pop', { x: m[0], y: m[1] + 2 });
        f.sfx('shoot', 0.7);
      },
    },
  },
  dthrow: {
    anim: 'throwd', total: 34, sfx: { 10: 'thud' },
    throw: { release: 11, dmg: 6, angle: 78, bkb: 3.6, kbg: 1.6 },
  },
};

function reload(f) {
  if (!f.data) f.data = {};
  f.data.ammo = MAX_AMMO;
  f.data.pipT = 90;
  f.data.reloadT = 20;
  f.sfx('buff', 0.7);
  f.fx('dusty:reload', { x: 8, y: 20 });
}

// ---------------------------------------------------------------------------
// Projectiles and effects

const projectiles = {
  cork: {
    r: 3, life: 46, collide: 'die', blinkOut: 12,
    // Strong up close, fades with distance.
    hit: (p) => ({ dmg: p.age < 18 ? 4 : 3, angle: 30, bkb: p.age < 18 ? 1.5 : 1.0, kbg: 0.5, hitlag: 0.7 }),
    onFrame: (p) => { if (p.age > 20) { p.vx *= 0.985; } },
    sprite: {
      size: [10, 7], frames: 2, fps: 20,
      draw(L, i) {
        L.ellipse(0, 0, 2.5, 1.6, 'h');
        L.px(2, 0, 'c'); L.px(2, 1, 'c');
        L.px(-2, -1, 'H'); L.px(-1, -1, 'H');
        L.px(-3 - i, 0, 'c');
        L.px(-4 - i, 0, 'C');
      },
      outline: 'o',
    },
    onDeath: (p, w) => w.emit({ type: 'fx', name: 'spark', x: p.x, y: p.y, dir: p.facing }),
  },
  deadeye: {
    r: 6, life: 40, collide: 'die', pierce: false,
    hit: { dmg: 12, angle: 32, bkb: 3.5, kbg: 4.6, element: 'fire', hitlag: 1.3 },
    reflectable: true,
    sprite: {
      size: [26, 13], frames: 3, fps: 20,
      draw(L, i) {
        // streak
        L.taper(-12, 0, -2, 0, 'n', 1, 5);
        L.taper(-10 + i, 0, -1, 0, 'y', 1, 3);
        // brass slug
        L.ellipse(3, 0, 5, 3, 'Y');
        L.ellipse(3, 1, 4, 2, 'y');
        L.px(5, 1, 'w'); L.px(6, 1, 'w'); L.px(7, 0, 'w');
        L.px(-1, -2, 'N');
      },
      outline: 'o',
    },
    onFrame: (p, w) => { if (p.age % 3 === 0) w.emit({ type: 'fx', name: 'flame', x: p.x - p.vx, y: p.y, dir: p.facing }); },
    onDeath: (p, w) => {
      w.emit({ type: 'fx', name: 'hit', x: p.x, y: p.y, dir: p.facing, size: 1, element: 'fire' });
    },
  },
  dynamite: {
    r: 3, life: 11, gravity: 0.15, maxFall: 3, collide: 'stick', destructible: false,
    sprite: {
      size: [12, 14], frames: 4, fps: 24,
      draw(L, i) {
        L.rect(-1, -5, 1, 2, 'n');
        L.rect(-1, -5, -1, 2, 'N');
        L.px(1, 2, 'c'); L.px(0, 2, 'c');
        L.line(0, 3, 1 + (i % 2), 5, 'L', 1);
        L.px(1 + (i % 2), 6, i % 2 ? 'w' : 'y');
        if (i > 1) { L.px(2 + (i % 2), 6, 'y'); L.px(1, 7, 'w'); }
      },
      outline: 'o',
    },
    onExpire: (p, w) => {
      const owner = p.ownerFighter;
      w.burst(owner, { x: p.x, y: p.y - 6, r: 20, dmg: 9, angle: 72, bkb: 3.3, kbg: 3.4, element: 'fire' });
      w.emit({ type: 'fx', name: 'dusty:boom', x: p.x, y: p.y - 8, dir: 1, owner: p.owner, char: 'dusty' });
      w.emit({ type: 'fx', name: 'rocks', x: p.x, y: p.y, dir: 1 });
    },
  },
};

const fx = {
  pop: {
    size: [14, 12], frames: 4, fps: 24,
    draw(L, i) {
      const r = [2, 3, 4, 4][i];
      if (i < 2) { L.disc(0, 0, r, 'y'); L.disc(0, 0, r - 1, 'w'); }
      else { L.ring(0, 0, r, 'c'); L.px(r + 1, 0, 'C'); L.px(0, r + 1, 'C'); }
    },
    outline: false, loop: false,
  },
  puff: {
    size: [16, 14], frames: 5, fps: 18,
    draw(L, i) {
      const r = [2, 3, 4, 5, 5][i];
      L.disc(i, 0, r, i < 3 ? 'c' : 'C');
      if (i < 4) L.disc(i - 1, 1, r - 2, i < 2 ? 'w' : 'c');
      if (i >= 3) { L.erase(i + 1, 0); L.erase(i + 2, -1); }
    },
    outline: false, loop: false,
  },
  boom: {
    size: [34, 34], frames: 7, fps: 20,
    draw(L, i) {
      const r = [5, 9, 12, 13, 13, 12, 10][i];
      if (i < 5) {
        L.disc(0, 0, r, i < 2 ? 'w' : i < 4 ? 'y' : 'n');
        L.disc(0, 1, Math.max(0, r - 3), i < 2 ? 'y' : i < 4 ? 'w' : 'y');
      }
      if (i >= 3) {
        const hole = [0, 0, 0, 5, 8, 10, 10][i];
        for (let y = -15; y <= 15; y++) for (let x = -15; x <= 15; x++) if (x * x + y * y <= hole * hole) L.erase(x, y);
        for (let k = 0; k < 8; k++) {
          const a = k * 0.785 + 0.4, d = r;
          L.disc(Math.round(Math.cos(a) * d), Math.round(Math.sin(a) * d), i < 6 ? 2 : 1, i < 5 ? 'C' : 'H');
        }
      }
    },
    outline: false, loop: false,
  },
  thump: {
    size: [30, 16], frames: 5, fps: 18,
    draw(L, i) {
      const w = [4, 8, 11, 13, 14][i];
      for (let k = -1; k <= 1; k += 2) {
        L.line(k * 3, 0, k * w, 2 + i, i < 3 ? 'c' : 'C', 1);
        L.line(k * 2, 3, k * (w - 2), 5 + i, 'C', 1);
      }
      if (i < 2) L.disc(0, 0, 3 - i, 'w');
    },
    outline: false, loop: false,
  },
  glint: {
    size: [13, 13], frames: 5, fps: 18,
    draw(L, i) {
      const r = [2, 5, 6, 4, 2][i];
      L.line(-r, 0, r, 0, 'w', 1); L.line(0, -r, 0, r, 'w', 1);
      L.px(0, 0, 'y');
      if (i > 0 && i < 4) { L.px(1, 1, 'y'); L.px(-1, -1, 'y'); L.px(1, -1, 'y'); L.px(-1, 1, 'y'); }
    },
    outline: false, loop: false,
  },
  click: {
    size: [16, 12], frames: 6, fps: 12,
    draw(L, i) {
      // a tiny wisp of dust and a "tik" mark
      L.px(0, i, 'C'); L.px(1, i + 1, 'C'); L.px(-1, i + 2, 'H');
      if (i < 3) { L.line(3, 3, 5, 5, 'w', 1); L.line(5, 2, 7, 3, 'w', 1); }
    },
    outline: false, loop: false,
  },
  reload: {
    size: [16, 16], frames: 8, fps: 20,
    draw(L, i) {
      // a spinning six-chamber cylinder
      for (let k = 0; k < 6; k++) {
        const a = k * 1.047 + i * 0.5;
        const x = Math.round(Math.cos(a) * 4), y = Math.round(Math.sin(a) * 4);
        L.disc(x, y, 1, 'y');
        L.px(x, y, 'w');
      }
      L.px(0, 0, 'Y');
    },
    outline: 'o', loop: false,
  },
};

// ---------------------------------------------------------------------------
// Portrait: 48x48 bust, three-quarter view. Each part is drawn on its own
// layer and outlined so the forms separate cleanly.

function part(L, fn) {
  const B = new L.buf.constructor(L.buf.w, L.buf.h);
  const P = new L.constructor(B, L.pal, L.ox, L.oy);
  fn(P);
  const o = L.c('o'), s = B.px, d = L.buf.px, w = B.w, h = B.h;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (s[i] >>> 24) continue;
    if ((x > 0 && s[i - 1] >>> 24) || (x < w - 1 && s[i + 1] >>> 24) || (y > 0 && s[i - w] >>> 24) || (y < h - 1 && s[i + w] >>> 24)) d[i] = o;
  }
  for (let i = 0; i < s.length; i++) if (s[i] >>> 24) d[i] = s[i];
}

// Lambert tone for a pixel on a sphere-ish blob (light from the top-left).
function tone3(x, y, cx, cy, r, keys, bias = 0) {
  const nx = (x - cx) / r, ny = (y - cy) / r;
  const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
  const lit = -0.55 * nx + 0.55 * ny + 0.62 * nz + bias;
  return lit > 0.78 ? keys[2] : lit > 0.3 ? keys[1] : keys[0];
}
function fillShaded(P, inside, x0, x1, y0, y1, cx, cy, r, keys, bias) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (inside(x, y)) P.px(x, y, tone3(x, y, cx, cy, r, keys, bias));
}

function portrait(L) {
  // --- shell dome behind the shoulder: overlapping banded plates
  {
    const cx = -12, cy = 17, r = 17;
    for (let k = 5; k >= 0; k--) {
      const bx = cx - 10 + k * 4.3;
      const half = Math.sqrt(Math.max(4, r * r - (bx - cx) ** 2));
      part(L, (P) => {
        for (let y = Math.floor(cy - half); y <= Math.ceil(cy + half); y++) for (let x = Math.floor(bx - 4); x <= Math.ceil(bx + 4); x++) {
          const e = ((x - bx) ** 2) / 13 + ((y - cy) ** 2) / (half * half);
          if (e > 1) continue;
          let t = tone3(x, y, cx, cy, r + 2, ['A', 'a', 'i']);
          if (x - bx < -1.5 && t === 'a') t = 'i';
          if (x - bx > 1.8) t = t === 'i' ? 'a' : 'A';
          if (((x * 3 + y * 5) % 11 === 0) && e < 0.6) t = 'A';
          P.px(x, y, t);
        }
      });
    }
  }
  // --- poncho shoulders
  part(L, (P) => {
    P.poly([[-21, 0], [24, 0], [22, 9], [14, 14], [-6, 15], [-17, 10]], 't');
    for (let y = 0; y <= 15; y++) for (let x = -21; x <= 24; x++) {
      if (!(P.buf.get(P.X(x), P.Y(y)) >>> 24)) continue;
      let k = 't';
      if (y === 3 || y === 4) k = 'c';
      else if (y === 7) k = 'n';
      else if (y === 10 || y === 11) k = 'c';
      const shade = x > 12 - y * 0.3;
      if (shade) k = k === 't' ? 'T' : k === 'c' ? 'C' : 'N';
      if (y === 0 && x % 2 === 0) k = 'C';
      P.px(x, y, k);
    }
  });
  // --- neck and neckerchief
  part(L, (P) => {
    P.poly([[-8, 13], [9, 13], [7, 17], [-6, 17]], 'S');
    P.poly([[-10, 15], [11, 15], [9, 11], [3, 4], [-3, 11]], 'n');
    P.line(-9, 14, 10, 14, 'N', 1);
    P.line(4, 6, 8, 11, 'N', 1);
    P.line(-8, 14, -4, 12, 'c', 1);
    P.px(1, 12, 'N'); P.px(2, 13, 'N');
  });
  // --- far ear, behind the crown
  part(L, (P) => {
    P.poly([[3, 36], [7, 47], [10, 47], [10, 36]], 's');
    P.line(6, 38, 8, 45, 'S', 1);
    P.line(9, 37, 9, 46, 'S', 1);
  });
  // --- head: round cranium, long tapering snout pointing right
  part(L, (P) => {
    const cx = -3, cy = 26;
    const inHead = (x, y) => ((x - cx) ** 2) / 90 + ((y - cy) ** 2) / 72 <= 1;
    // snout: top edge (2,29)->(19,21), bottom edge (2,18)->(19,17)
    const top = (x) => 29 - (x - 2) * (8 / 17), bot = (x) => 18 - (x - 2) * (1 / 17);
    fillShaded(P, inHead, -13, 7, 16, 35, cx, cy, 9, ['S', 's', 'c'], -0.05);
    for (let x = 1; x <= 19; x++) for (let y = Math.round(bot(x)); y <= Math.round(top(x)); y++) {
      const v = (y - bot(x)) / Math.max(1, top(x) - bot(x));
      P.px(x, y, v > 0.72 ? 'c' : v > 0.22 ? 's' : 'S');
    }
    // nose
    P.rect(19, 18, 20, 21, 'e');
    P.px(20, 21, 'S'); P.px(19, 21, 'e'); P.px(20, 18, 'S');
    P.px(19, 20, 'S');
    // cheek scutes
    for (const [x, y] of [[-9, 29], [-6, 31], [-10, 25], [-7, 27], [-3, 32], [-11, 21], [-4, 29]]) P.px(x, y, 'S');
    // jaw shadow + wry mouth (corner hitched up toward the cheek)
    P.line(4, 18, 15, 17, 'o', 1);
    P.px(3, 19, 'o'); P.px(2, 20, 'o');
    P.px(1, 20, 'S');
    P.line(-6, 17, 1, 18, 'S', 1);
    // the squint: slice of eye under a heavy lid, with a glint
    P.line(-1, 26, 5, 26, 'c', 1);
    P.line(0, 27, 5, 27, 'c', 1);
    P.rect(2, 26, 3, 27, 'e');
    P.px(3, 27, 'w');
    P.line(-2, 28, 6, 28, 'o', 1);      // heavy upper lid line
    P.line(-1, 29, 6, 29, 'S', 1);      // lid fold
    P.line(-1, 25, 5, 25, 'S', 1);      // lower lid
    P.px(6, 27, 'o'); P.px(-2, 27, 'S');
    P.line(-3, 31, 3, 30, 'S', 1);      // furrowed brow
  });
  // --- hat crown, tipped back on the head
  part(L, (P) => {
    P.poly([[-15, 33], [5, 37], [4, 43], [-1, 45], [-6, 43], [-11, 45], [-15, 41]], 'h');
    for (let y = 33; y <= 46; y++) for (let x = -16; x <= 6; x++) {
      if (!(P.buf.get(P.X(x), P.Y(y)) >>> 24)) continue;
      if (x > -1 + (y - 38) * 0.2) P.px(x, y, 'H');
      else if (x < -12) P.px(x, y, 'c');
    }
    P.line(-6, 38, -5, 43, 'H', 1);   // pinch dent
    P.line(-15, 34, 5, 38, 'l', 2);   // leather band
    P.px(-2, 36, 'y');
  });
  // --- near ear poking through a hole in the crown
  part(L, (P) => {
    P.poly([[-11, 38], [-15, 47], [-11, 47], [-6, 39]], 's');
    P.line(-11, 41, -13, 46, 'c', 1);
    P.line(-9, 40, -11, 46, 'S', 1);
  });
  // --- brim, tipped back: the front edge lifts, the bullet hole shows
  part(L, (P) => {
    const cx = -4, cy = 34, rx = 18, ry = 3.6, rot = 0.2;
    const cs = Math.cos(rot), sn = Math.sin(rot);
    for (let y = 26; y <= 42; y++) for (let x = -24; x <= 16; x++) {
      const dx = x - cx, dy = y - cy;
      const u = dx * cs + dy * sn, v = -dx * sn + dy * cs;
      const e = (u * u) / (rx * rx) + (v * v) / (ry * ry);
      if (e > 1) continue;
      let k = v > 0.8 ? 'c' : v > -1.2 ? 'h' : 'H';
      if (e > 0.75 && v < 0) k = 'H';
      P.px(x, y, k);
    }
    // crown seam on the brim
    P.line(-14, 33, 4, 37, 'H', 1);
    // bullet hole near the back edge
    P.erase(-17, 31); P.erase(-16, 31);
    P.px(-18, 31, 'H');
  });
}

// ---------------------------------------------------------------------------

export default {
  id: 'dusty',
  name: 'Dusty',
  title: 'The Tumbleweed Kid',
  blurb: 'A squinting armadillo drifter with a six-shot cork popper and a shell built for rolling. Count your shots: the sixth one bites.',
  difficulty: 2,
  palette,
  alts: [
    // Midnight rider
    { a: '#5d6278', A: '#373a4f', i: '#8d93ad', h: '#3d3346', H: '#241c2c', c: '#e6dcc8', C: '#b9ad97', t: '#c8553d', T: '#86331f', n: '#e8c547', N: '#a3801d' },
    // Prairie rose
    { a: '#c98a95', A: '#8b5262', i: '#efbcc2', h: '#f0ead8', H: '#b3a98f', t: '#6d9b4a', T: '#3f6430', n: '#3a6ec2', N: '#22457f', l: '#5a3a2a', L: '#36231a' },
    // Sunbaked
    { a: '#a7642d', A: '#6a3a1c', i: '#d9954f', s: '#c99c6c', S: '#8e623f', h: '#6e4a30', H: '#45301f', t: '#d6a63f', T: '#94711f', n: '#2f8d86', N: '#1c5955' },
  ],
  stats: {
    weight: 101, walkSpeed: 1.1, runSpeed: 2.65, airSpeed: 1.95, gravity: 0.37, fallSpeed: 5.0, fastFallSpeed: 7.6,
    jumpSpeed: 7.3, hopSpeed: 4.8, djumpSpeed: 6.8, jumps: 2, w: 7, h: 30, bodyR: 6, shieldR: 18,
    ledgeReach: [10, 28],
  },
  rig,
  anims,
  moves,
  projectiles,
  fx,
  portrait,
  portraitBg: ['#8cc3cf', '#34406e'],
  icon: [
    '..s......s..',
    '.scs....scs.',
    '.scs.hh.scs.',
    '.hhhhhhhhh..',
    'hHhhhhhhhhhh',
    '.HHHHHHHHHH.',
    '.sssSeesss..',
    '.ssssssscccs',
    '.SssssssssSe',
    '..SSSssSSSS.',
    '...nnnnN....',
    '..tnnnNtt...',
  ],
  hurt: [
    { at: 'head', r: 5 },
    { at: 'chest', r: 6 },
    { at: 'hip', r: 6 },
    { at: 'kneeF', r: 3.5 },
    { at: 'kneeB', r: 3.5 },
  ],

  onSpawn(f) {
    f.data.ammo = MAX_AMMO;
    f.data.pipT = 0;
    f.data.reloadT = 0;
  },
  onUpdate(f) {
    if (!f.data) return;
    if (typeof f.data.ammo !== 'number') f.data.ammo = MAX_AMMO;
    if (f.data.pipT > 0) f.data.pipT--;
    if (f.data.reloadT > 0) f.data.reloadT--;
  },
  meter(f) {
    const n = ammo(f);
    return { value: n / MAX_AMMO, color: n === 1 ? '#ff5a3c' : n === 0 ? '#6b5a4a' : '#e6b64a' };
  },
  // Tiny six-chamber cylinder over the hat whenever the count changes.
  overlay(f, R) {
    if (!f || !f.data || f.dead) return;
    const n = ammo(f);
    const show = f.data.pipT > 0 || (n === 0 && f.state === 'attack');
    if (!show) return;
    const t = f.data.pipT;
    const alpha = t > 0 ? Math.min(1, t / 20) : 0.8;
    const cx = Math.round(f.x), cy = Math.round(f.y - f.stats.h - 9);
    R.rect(cx - 5, cy - 5, 10, 10, '#2a1a1f', alpha * 0.85);
    const spin = f.data.reloadT > 0 ? f.data.reloadT * 0.35 : 0;
    for (let k = 0; k < MAX_AMMO; k++) {
      const a = -Math.PI / 2 + k * (Math.PI / 3) + spin;
      const x = Math.round(cx + Math.cos(a) * 3), y = Math.round(cy + Math.sin(a) * 3);
      const loaded = k < n;
      const col = loaded ? (n === 1 ? '#ff5a3c' : '#e6b64a') : '#5a4636';
      R.rect(x - 1, y - 1, 2, 2, col, alpha);
    }
    R.rect(cx, cy, 1, 1, '#9b6a22', alpha);
  },
};
