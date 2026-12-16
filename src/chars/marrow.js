// MARROW — the Drowned Captain. Skeleton sea-captain: cutlass, anchor-on-a-chain,
// powder kegs and a skull that does not stay on his shoulders.
//
// Unique mechanic — LOOSE SKULL: nspecial throws his own skull, which bounces
// and bites on its own; nspecial again recalls it (it flies straight home,
// hitting anything in the way). While it is out he is headless (every
// animation has a headless twin, `name~`) and his strong attacks lose their
// sweetspot. HUD meter = the skull's remaining time.

import { baseAnims } from '../gfx/anims.js';
import { samplePose, solvePose } from '../gfx/rig.js';

const palette = {
  o: '#16182a', // outline: deep sea ink
  b: '#e6dcc0', B: '#a89a7a', W: '#fffbea', // bone
  n: '#2c3d6b', N: '#1b2547', m: '#4d68a8', // navy coat
  g: '#4ff0b8', G: '#d4fff0', q: '#1f9c86', // ghost-light
  r: '#a5532e', R: '#5e2e20', u: '#d9844a', // rust (anchor, peg, belt)
  y: '#d0a64c', Y: '#8a6b2c', // tarnished brass
  s: '#b9c2c0', S: '#6b7275', // cutlass steel / chain
  h: '#3a3240', H: '#221c28', j: '#5a4c5e', // hat felt / dark
};

const D2R = Math.PI / 180;
const dirv = (a) => [Math.sin(a * D2R), -Math.cos(a * D2R)];
const ex = (p, k, d) => ((p && p.extra && p.extra[k] !== undefined) ? p.extra[k] : d);

// ---------------------------------------------------------------------------
// Head: skull in a barnacled tricorn. Faces right; 15 x 14.
const HAT = [
  '......jhhh.....',
  '....jjhhhhhh...',
  '.y.jhhhWhhhhh.y',
  'yh.hhhhBhhqhh.hy',
  'yhhhhhhhhhhhhhy',
  '.YHHHHHHHHHHHY.',
];
const head = {
  at: [6, 13],
  frames: {
    idle: [
      ...HAT,
      '...BbbbbbbqbB..',
      '..BbbbbbbbbBbW.',
      '..BbbbbbHobGgo.',
      '..BbbbbbHHbggo.',
      '...BbbbbbbbHbb.',
      '...BBbWbWbWbW..',
      '....BoWoWoWo...',
      '.....BBbbbb....',
    ],
    atk: [
      ...HAT,
      '...BbbbbbbqbBg.',
      '..BbbbbbbbbBgGg',
      '..BbbbbbHobGGgg',
      '..BbbbbbHHbggo.',
      '...BbbbbbbbHbb.',
      '...BBbWbWbWbW..',
      '....BooooooooW.',
      '.....BbWbWbWb..',
    ],
    hurt: [
      ...HAT,
      '...BbbbbbbbbB..',
      '..BbbbbbbbbBbW.',
      '..BbbbbbHobbqo.',
      '..BbbbbbHHbooo.',
      '...BbbbbbbbHbb.',
      '...BBbWbWbWb...',
      '....BooooooW...',
      '....BoooooooW..',
      '.....BBbbbbbb..',
    ],
    cackle: [
      ...HAT,
      '...BbbbbbbqbB..',
      '..BbbbbbbbbBbW.',
      '..BbbbbbHobggo.',
      '..BbbbbbHHbGgo.',
      '...BbbbbbbbHbb.',
      '...BBbWbWbWbW..',
      '....Booooooooo.',
      '....BoooooooW..',
      '.....BbWbWbW...',
    ],
  },
};
const SKULL = head.frames.idle;

// Torso: open navy coat over a rib cage, brass buttons, rust belt. 11 x 12.
const torso = {
  hip: [5, 11], neck: [6, 0], shF: [7, 2], shB: [3, 2], lgF: [6, 11], lgB: [4, 11],
  grid: [
    '..NNn.b....',
    '.NmnnNbbn..',
    '.NmnNbbbbWn',
    '.NmnNHHHHbn',
    '.NnnNbbbbby',
    '.NnnNHHHHbn',
    '.NnnNbbbbby',
    '.NnnnNHHbnn',
    '.NnnnnNbBnn',
    '.RrrrrryYrR',
    '.NnnnnnnnnN',
    '..NnnnnnnN.',
  ],
};

// ---------------------------------------------------------------------------
// Drawing helpers shared by the rig, projectiles and portrait.

// Small ship's anchor. (x, y) = crown (bottom of the shank), a = direction the
// shank points (rig angle: 180 = up). k = scale.
function drawAnchor(L, x, y, a, k = 1) {
  const u = dirv(a), v = [u[1], -u[0]];
  const P = (lx, ly) => [x + v[0] * lx * k + u[0] * ly * k, y + v[1] * lx * k + u[1] * ly * k];
  const ln = (p, q, c, d) => { const A = P(p[0], p[1]), B = P(q[0], q[1]); L.line(A[0], A[1], B[0], B[1], c, d); };
  // arms curling up into flukes
  ln([0, 0], [-3, 0.5], 'r', 2); ln([-3, 0.5], [-5, 2.5], 'r', 2); ln([-5, 2.5], [-5.5, 4], 'r', 1);
  ln([0, 0], [3, 0.5], 'r', 2); ln([3, 0.5], [5, 2.5], 'r', 2); ln([5, 2.5], [5.5, 4], 'r', 1);
  ln([-6.5, 3], [-5, 5], 'R', 1); ln([6.5, 3], [5, 5], 'u', 1);
  // shank
  ln([0, 0], [0, 10], 'r', 2);
  ln([0.6, 1], [0.6, 9], 'u', 1);
  // stock
  ln([-3, 8], [3, 8], 'R', 1);
  // ring
  const rp = P(0, 12);
  L.ring(Math.round(rp[0]), Math.round(rp[1]), 1, 'Y');
}

// Chain of alternating links between two pose-space points.
function drawChain(L, x0, y0, x1, y1) {
  const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0)));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    L.px(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, (i >> 1) % 2 ? 'S' : 's');
  }
}

// Wide rusty cutlass with a brass shell guard. Edge faces "down" of the
// blade direction, the blade sweeps back toward the spine near the tip.
function drawCutlass(L, hx, hy, ang) {
  const d = dirv(ang), n = [d[1], -d[0]]; // n = edge side
  const P = (a, b) => [hx + d[0] * a + n[0] * b, hy + d[1] * a + n[1] * b];
  const ln = (a0, b0, a1, b1, c, w = 1) => { const A = P(a0, b0), B = P(a1, b1); L.line(A[0], A[1], B[0], B[1], c, w); };
  // grip + pommel
  ln(-2, 0, 1, 0, 'R', 1);
  // blade body
  const tp = (a0, b0, a1, b1, w0, w1, c = 's') => { const A = P(a0, b0), B = P(a1, b1); L.taper(A[0], A[1], B[0], B[1], c, w0, w1); };
  tp(2, 0.3, 11, 0.6, 2, 3);
  tp(11, 0.6, 16, 0.4, 3, 4);
  tp(16, 0.4, 19, -0.8, 4, 2);
  // spine (dark, rust-flecked) and edge gleam
  ln(2, -0.8, 18, -1.6, 'S', 1);
  for (const a of [6, 12]) { const p = P(a, -0.9); L.px(p[0], p[1], 'r'); }
  ln(5, 1.4, 16, 2.0, 'W', 1);
  // brass shell guard + knuckle bow
  ln(1, -1.5, 1, 2.4, 'y', 1);
  ln(1, 2.4, -2, 2.4, 'Y', 1);
  const pm = P(-3, 0); L.px(pm[0], pm[1], 'y');
}

// Skull + hat grid stamped at (x, y) = grid centre.
function drawSkull(L, x, y, frame = SKULL, flip = false) {
  L.stamp(frame, x, y, { ax: 7, ay: 7, flip });
}

// ---------------------------------------------------------------------------
// Rig

const rig = {
  hipH: 19,
  torso, head,
  armF: { len: [7, 7], w: [2, 2], col: ['n', 'b'], sh: ['N', 'B'], hi: ['m', 'W'], hand: { d: 3, col: 'b', sh: 'B' } },
  armB: { len: [7, 7], w: [2, 2], col: ['N', 'B'], sh: [null, null], hi: [null, null], hand: { d: 3, col: 'B' } },
  legF: { len: [9, 9], w: [3, 2], col: ['h', 'r'], sh: ['H', 'R'], hi: ['j', 'u'], foot: { len: 1, d: 2, col: 'y', sh: 'Y' } },
  legB: { len: [9, 9], w: [3, 2], col: ['H', 'B'], sh: [null, null], hi: [null, null], foot: { len: 4, d: 3, col: 'h' } },
  weapon: {
    hand: 'F', len: 20, rest: 60,
    draw(L, hx, hy, ang) { drawCutlass(L, hx, hy, ang); },
  },
  extras: [
    // Torn coat tails: hem = swing angle (0 hangs, negative streams back), wave = flutter phase.
    {
      name: 'hem', z: 'back',
      draw(L, j, p) {
        const a = ex(p, 'hem', -12), wv = ex(p, 'wave', 0);
        const lean = j.lean * D2R;
        const top = [j.hip[0] - 5 * Math.cos(lean), j.hip[1] + 1];
        const topF = [j.hip[0] + 1, j.hip[1] + 1];
        const dn = dirv(a);
        const len = 14;
        const bot = [top[0] + dn[0] * len, top[1] + dn[1] * len];
        const botF = [topF[0] + dn[0] * (len - 4) * 0.9, topF[1] + dn[1] * (len - 4)];
        L.poly([top, topF, botF, bot], 'n');
        L.taper(top[0], top[1], bot[0], bot[1], 'N', 2, 2);
        // torn hem: erase a ragged zig-zag along the bottom edge
        const steps = 7;
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const bx = bot[0] + (botF[0] - bot[0]) * t, by = bot[1] + (botF[1] - bot[1]) * t;
          const cut = Math.round(1.5 + 1.5 * Math.sin(i * 2.1 + wv));
          for (let c = 0; c < cut; c++) L.erase(bx - dn[0] * c, by - dn[1] * c);
        }
        L.shade('n', 'N', 'm');
      },
    },
    // Anchor slung across the back on its chain (anchor: 1 = on back, 0 = gone).
    {
      name: 'anchor', z: 'back',
      draw(L, j, p) {
        if (ex(p, 'anchor', 1) < 0.5) return;
        const sw = ex(p, 'aswing', 0);
        // slung down the back: flukes at the small of the back, ring at the shoulder
        const a = 180 - j.lean + sw;
        const bx = j.hip[0] - 8, by = j.hip[1] + 3;
        drawAnchor(L, bx, by, a, 1.2);
        const r = dirv(a);
        drawChain(L, bx + r[0] * 15, by + r[1] * 15, j.neck[0] - 1, j.neck[1] - 1);
      },
    },
    // The neck stump while headless: a flickering ghost-light wisp.
    {
      name: 'stump', z: 'mid',
      draw(L, j, p) {
        const s = ex(p, 'stump', 0);
        if (s < 0.99) return;
        const fl = ex(p, 'wave', 0);
        const x = j.neck[0], y = j.neck[1];
        L.px(x, y + 1, 'b'); L.px(x, y + 2, 'B');
        const h = 3 + Math.round(1.5 + 1.5 * Math.sin(fl * 1.7));
        L.taper(x, y + 2, x - 1 - Math.round(Math.sin(fl)), y + 2 + h, 'g', 3, 1);
        L.px(x, y + 3, 'G');
      },
      outline: 'q',
    },
    // Skull held in the back hand (taunt, toss wind-up, catches). held: 1 = show.
    {
      name: 'held', z: 'front',
      draw(L, j, p) {
        if (ex(p, 'held', 0) < 0.99) return;
        const hp = j.handB;
        const lift = ex(p, 'hatLift', 0);
        const fr = head.frames[ex(p, 'heldFace', 0) > 0.5 ? 'cackle' : 'idle'];
        if (lift > 0.5) {
          // the hat comes off the skull to be tipped
          L.stamp(fr.slice(5), hp[0], hp[1] + 4, { ax: 7, ay: 0 });
          L.stamp(HAT, hp[0] + 1, hp[1] + 4 + Math.round(lift), { ax: 7, ay: 4 });
        } else {
          L.stamp(fr, hp[0], hp[1] + 4, { ax: 7, ay: 5 });
        }
      },
    },
    // Anchor in hand on a short chain (fstrong swing, bair whip). whip > 0 shows it.
    {
      name: 'whip', z: 'front',
      draw(L, j, p) {
        const w = ex(p, 'whip', 0);
        if (w < 0.5) return;
        const a = ex(p, 'whipAng', 90), len = ex(p, 'whipLen', 12);
        const hand = ex(p, 'whipHand', 0) > 0.5 ? j.handB : j.handF;
        const d = dirv(a);
        const ax = hand[0] + d[0] * len, ay = hand[1] + d[1] * len;
        drawChain(L, hand[0], hand[1], ax, ay);
        drawAnchor(L, ax + d[0] * 14, ay + d[1] * 14, a + 180, 1.2);
      },
    },
  ],
  stand: {
    hip: [0, -1], lean: 5,
    armF: [50, 35], armB: [-18, 28],
    legF: { to: [5, 0] }, legB: { to: [-4, 0] },
    weapon: 45,
    extra: { hem: -12, wave: 0, anchor: 1, stump: 0, held: 0, hatLift: 0, heldFace: 0, whip: 0, whipAng: 90, whipLen: 12, whipHand: 0, aswing: 0 },
  },
};

// ---------------------------------------------------------------------------
// Animations. Keys carry forward; STAND / AIR are full poses.

const EX0 = { hem: -12, wave: 0, anchor: 1, stump: 0, held: 0, hatLift: 0, heldFace: 0, whip: 0, whipAng: 90, whipLen: 12, whipHand: 0, aswing: 0 };
const STAND = {
  hip: [0, -1], lean: 5, head: [0, 0], headFrame: 'idle', headFlip: false, rot: 0, sx: 1, sy: 1, hide: [],
  armF: [50, 35], armB: [-18, 28], legF: { to: [5, 0] }, legB: { to: [-4, 0] },
  weapon: 45, extra: { ...EX0 },
};
const AIR = {
  hip: [0, 1], lean: 3, head: [0, 0], headFrame: 'idle', headFlip: false, rot: 0, sx: 1, sy: 1, hide: [],
  armF: [70, 40], armB: [-60, 40], legF: [28, -40], legB: [-18, -30],
  weapon: 40, extra: { ...EX0, hem: -40, wave: 2 },
};
const X = (o) => ({ extra: { ...o } }); // partial extra helper (keys merge extras)
const T = 6.283;

const myAnims = {
  // --- movement & flavour overrides
  idle: {
    loop: true, dur: 64, step: 8, keys: [
      { t: 0, ...STAND },
      { t: 32, ease: 'io', hip: [0, -2], lean: 7, armF: [53, 38], armB: [-20, 32], ...X({ hem: -8, wave: 3, aswing: 4 }) },
      { t: 64, ease: 'io', ...STAND, ...X({ ...EX0, wave: T }) },
    ],
  },
  walk: {
    loop: true, dur: 40, step: 5, keys: [
      { t: 0, ...STAND, lean: 8, hip: [0, -2], legF: { to: [7, 0] }, legB: { to: [-6, 0] }, armF: [44, 40], armB: [-32, 30], ...X({ ...EX0, hem: -20, wave: 0 }) },
      { t: 10, hip: [0, -1], legF: { to: [1, 0] }, legB: { to: [-1, 4] }, armF: [52, 36], armB: [-14, 30], ...X({ hem: -14, wave: 1.6, aswing: 3 }) },
      { t: 20, hip: [0, -3], legF: { to: [-6, 0] }, legB: { to: [7, 0] }, armF: [60, 32], armB: [4, 30], ...X({ hem: -20, wave: 3.1, aswing: 0 }) },
      { t: 30, hip: [0, -1], legF: { to: [-1, 4] }, legB: { to: [1, 0] }, armF: [52, 36], armB: [-14, 30], ...X({ hem: -14, wave: 4.7, aswing: -3 }) },
      { t: 40, hip: [0, -2], legF: { to: [7, 0] }, legB: { to: [-6, 0] }, armF: [44, 40], armB: [-32, 30], ...X({ hem: -20, wave: T, aswing: 0 }) },
    ],
  },
  run: {
    loop: true, dur: 24, step: 3, keys: [
      { t: 0, ...STAND, lean: 20, hip: [1, -3], legF: { to: [10, 1] }, legB: { to: [-9, 5] }, armF: [-40, 50], armB: [55, 60], weapon: -120, ...X({ ...EX0, hem: -60, wave: 0, aswing: -6 }) },
      { t: 6, hip: [1, -1], legF: { to: [0, 0] }, legB: { to: [-3, 8] }, armF: [-25, 50], armB: [30, 60], ...X({ hem: -52, wave: 1.6, aswing: 0 }) },
      { t: 12, hip: [1, -3], legF: { to: [-9, 5] }, legB: { to: [10, 1] }, armF: [-10, 50], armB: [-20, 50], ...X({ hem: -62, wave: 3.1, aswing: 6 }) },
      { t: 18, hip: [1, -1], legF: { to: [-3, 8] }, legB: { to: [0, 0] }, armF: [-25, 50], armB: [20, 60], ...X({ hem: -52, wave: 4.7, aswing: 0 }) },
      { t: 24, hip: [1, -3], legF: { to: [10, 1] }, legB: { to: [-9, 5] }, armF: [-40, 50], armB: [55, 60], ...X({ hem: -60, wave: T, aswing: -6 }) },
    ],
  },
  jump: {
    loop: true, dur: 16, step: 8, keys: [
      { t: 0, ...AIR, lean: 2, legF: [45, -80], legB: [-5, -55], armF: [125, 30], weapon: 35, armB: [-70, 40], ...X({ ...EX0, hem: -6, wave: 0 }) },
      { t: 8, armF: [130, 26], ...X({ hem: -2, wave: 3 }) },
      { t: 16, armF: [125, 30], ...X({ hem: -6, wave: T }) },
    ],
  },
  fall: {
    loop: true, dur: 16, step: 8, keys: [
      { t: 0, ...AIR, lean: 0, legF: [22, -25], legB: [-18, -30], armF: [105, 40], weapon: 30, armB: [-115, -20], ...X({ ...EX0, hem: -125, wave: 0 }) },
      { t: 8, armF: [112, 36], armB: [-122, -24], legF: [18, -20], ...X({ hem: -135, wave: 3 }) },
      { t: 16, armF: [105, 40], armB: [-115, -20], legF: [22, -25], ...X({ hem: -125, wave: T }) },
    ],
  },
  shield: {
    dur: 4, keys: [
      { t: 0, ...STAND },
      { t: 4, ease: 'out', hip: [0, -4], lean: 10, armF: [70, 80], weapon: 25, armB: [50, 90], head: [0, -1], legF: { to: [6, 0] }, legB: { to: [-6, 0] }, ...X({ hem: -6 }) },
    ],
  },
  ledge: {
    loop: true, dur: 48, step: 12, keys: [
      { t: 0, ...STAND, lean: 4, hip: [0, 0], armF: [172, 6], armB: [166, 8], weapon: -58, legF: [14, -22], legB: [-6, -14], head: [0, -1], ...X({ ...EX0, hem: 4, wave: 0 }) },
      { t: 24, ease: 'io', legF: [8, -16], legB: [-12, -10], ...X({ hem: 8, wave: 3 }) },
      { t: 48, ease: 'io', legF: [14, -22], legB: [-6, -14], ...X({ hem: 4, wave: T }) },
    ],
  },
  hurt: {
    dur: 12, keys: [
      { t: 0, ...STAND, headFrame: 'hurt', lean: -22, hip: [-2, -1], head: [-1, 0], armF: [100, 40], weapon: 60, armB: [-90, -30], legF: { to: [6, 0] }, legB: { to: [-6, 0] }, ...X({ ...EX0, hem: 20, wave: 2 }) },
      { t: 12, ease: 'out', lean: -12, hip: [-1, -1], ...X({ hem: 0, wave: 4 }) },
    ],
  },
  win: {
    loop: true, dur: 48, step: 6, keys: [
      { t: 0, ...STAND, headFrame: 'cackle', lean: -4, armF: [150, 20], weapon: 20, armB: [-20, 100], hip: [0, 0], legF: { to: [6, 0] }, legB: { to: [-5, 0] }, ...X({ ...EX0, hem: -20, wave: 0 }) },
      { t: 12, headFrame: 'idle', armF: [158, 14], hip: [0, 1], ...X({ hem: -26, wave: 1.6 }) },
      { t: 24, headFrame: 'cackle', armF: [150, 20], hip: [0, 0], ...X({ hem: -20, wave: 3.1 }) },
      { t: 36, headFrame: 'idle', armF: [158, 14], hip: [0, 1], ...X({ hem: -26, wave: 4.7 }) },
      { t: 48, headFrame: 'cackle', armF: [150, 20], hip: [0, 0], ...X({ hem: -20, wave: T }) },
    ],
  },
  lose: {
    loop: true, dur: 48, step: 8, keys: [
      { t: 0, ...STAND, headFrame: 'hurt', lean: 18, hip: [0, -6], head: [1, -2], armF: [20, 10], weapon: -40, armB: [10, 20], legF: { to: [7, 0] }, legB: { to: [-7, 2] }, ...X({ ...EX0, hem: -4 }) },
      { t: 24, ease: 'io', hip: [0, -7], head: [1, -3], ...X({ hem: -2, wave: 3 }) },
      { t: 48, ease: 'io', hip: [0, -6], head: [1, -2], ...X({ hem: -4, wave: T }) },
    ],
  },
  // Taunt: lifts his own skull off, tips the hat with it, cackles, puts it back.
  taunt: {
    dur: 84, keys: [
      { t: 0, ...STAND },
      { t: 8, ease: 'out', armB: [-172, 20], lean: 0, headFrame: 'atk', armF: [30, 30], weapon: 10 },
      { t: 11, armB: [-176, 16] },
      { t: 12, hide: ['head'], ...X({ held: 1, stump: 1 }) },
      { t: 24, ease: 'io', armB: [96, 12], armF: [40, 20], weapon: 30, lean: -2, ...X({ held: 1, stump: 1, wave: 2 }) },
      { t: 34, ease: 'out', armB: [104, 8], ...X({ hatLift: 6, wave: 3 }) },
      { t: 44, ease: 'in', armB: [96, 12], ...X({ hatLift: 0, heldFace: 1, wave: 4 }) },
      { t: 50, armB: [100, 14], ...X({ heldFace: 0, wave: 5 }) },
      { t: 56, ...X({ heldFace: 1, wave: 6 }) },
      { t: 62, ...X({ heldFace: 0, wave: 7 }) },
      { t: 72, ease: 'io', armB: [-176, 16], armF: [30, 30], ...X({ wave: 8 }) },
      { t: 73, hide: [], headFrame: 'idle', ...X({ held: 0, stump: 0 }) },
      { t: 84, ease: 'io', ...STAND },
    ],
  },
  entrance: {
    dur: 40, keys: [
      { t: 0, ...STAND, hip: [0, -9], lean: 24, sx: 1.15, sy: 0.75, headFrame: 'hurt', armF: [10, 20], armB: [-10, 20], ...X({ ...EX0, hem: 10 }) },
      { t: 14, ease: 'out', sx: 1, sy: 1, hip: [0, -4], lean: 10, headFrame: 'cackle' },
      { t: 26, ease: 'io', hip: [0, 0], lean: -2, armF: [140, 20], weapon: 30, headFrame: 'atk', ...X({ hem: -30, wave: 3 }) },
      { t: 40, ease: 'io', ...STAND },
    ],
  },

  // --- ground normals
  jab: {
    dur: 18, keys: [
      { t: 0, ...STAND },
      { t: 2, headFrame: 'atk', armF: [20, 75], weapon: 70, lean: 2 },
      { t: 4, ease: 'in', armF: [86, 6], weapon: 8, lean: 12, hip: [2, -2], ...X({ hem: -22 }) },
      { t: 8, armF: [94, 2], weapon: 4 },
      { t: 18, ease: 'io', ...STAND },
    ],
  },
  jab2: {
    dur: 26, keys: [
      { t: 0, ...STAND, headFrame: 'atk', armF: [94, 2], weapon: 4, lean: 12, hip: [2, -2] },
      { t: 4, armF: [40, 30], weapon: -40, lean: 16, ...X({ hem: -10 }) },
      { t: 7, ease: 'in', armF: [140, 15], weapon: 15, lean: 0, hip: [2, 0], ...X({ hem: -30 }) },
      { t: 12, armF: [156, 10], weapon: 22 },
      { t: 26, ease: 'io', ...STAND },
    ],
  },
  ftilt: {
    dur: 32, keys: [
      { t: 0, ...STAND },
      { t: 5, ease: 'out', headFrame: 'atk', lean: -8, hip: [-2, -1], armF: [150, 30], weapon: 30, ...X({ hem: -4, aswing: 6 }) },
      { t: 8, ease: 'in', armF: [92, 4], weapon: 4, lean: 18, hip: [3, -2], legF: { to: [10, 0] }, ...X({ hem: -40, aswing: -6 }) },
      { t: 10, armF: [62, 4], weapon: -6 },
      { t: 18, armF: [52, 6], weapon: -8, lean: 16 },
      { t: 32, ease: 'io', ...STAND },
    ],
  },
  utilt: {
    dur: 32, keys: [
      { t: 0, ...STAND },
      { t: 4, ease: 'out', headFrame: 'atk', armF: [60, 30], weapon: -20, lean: 12, hip: [0, -3] },
      { t: 8, ease: 'in', armF: [160, 6], weapon: 8, lean: -2, hip: [0, 0], ...X({ hem: -30 }) },
      { t: 11, armF: [212, 6], weapon: 10, lean: -8 },
      { t: 18, armF: [220, 6] },
      { t: 32, ease: 'io', ...STAND },
    ],
  },
  // Peg-leg kick.
  dtilt: {
    dur: 26, keys: [
      { t: 0, ...STAND, hip: [0, -4], lean: 10 },
      { t: 3, headFrame: 'atk', hip: [-1, -5], lean: -4, legF: [40, -100], armF: [-20, 60], weapon: 60, armB: [-40, 40] },
      { t: 6, ease: 'in', hip: [-1, -5], lean: -16, legF: [64, 0], footF: 100, ...X({ hem: -26 }) },
      { t: 11, legF: [66, 0] },
      { t: 26, ease: 'io', ...STAND },
    ],
  },
  dash: {
    dur: 38, keys: [
      { t: 0, ...STAND, headFrame: 'atk', lean: 22, hip: [2, -3], armF: [-30, 60], weapon: 60, ...X({ hem: -50 }) },
      { t: 7, ease: 'in', lean: 28, hip: [5, -4], armF: [88, 2], weapon: -4, legF: { to: [11, 0] }, legB: { to: [-10, 0] }, ...X({ hem: -70, wave: 2 }) },
      { t: 18, lean: 26, ...X({ hem: -60, wave: 4 }) },
      { t: 38, ease: 'io', ...STAND },
    ],
  },

  // --- strong attacks
  // Anchor swing: unslings the anchor and brings it down over the top.
  fstrong: {
    dur: 50, keys: [
      { t: 0, ...STAND },
      { t: 4, ease: 'out', headFrame: 'atk', armB: [-150, 10], lean: -4, ...X({ anchor: 0, whip: 1, whipHand: 1, whipAng: -150, whipLen: 3 }) },
      { t: 9, ease: 'out', armB: [-120, 10], lean: -16, hip: [-3, -1], armF: [20, 40], weapon: 60, ...X({ whipAng: -110, whipLen: 6, hem: 0 }) },
      { t: 13, ease: 'in', armB: [-190, 0], lean: -6, ...X({ whipAng: -185, whipLen: 8, hem: -20 }) },
      { t: 16, ease: 'in', armB: [-250, 0], lean: 20, hip: [4, -4], legF: { to: [11, 0] }, legB: { to: [-8, 0] }, ...X({ whipAng: -265, whipLen: 10, hem: -55 }) },
      { t: 19, armB: [-290, 0], lean: 26, ...X({ whipAng: -318, whipLen: 7, hem: -60 }) },
      { t: 22, armB: [-300, 0], ...X({ whipAng: -332, whipLen: 5 }) },
      { t: 31, lean: 24, ...X({ whipAng: -334, hem: -40 }) },
      { t: 42, ease: 'io', armB: [-150, 10], lean: 2, hip: [0, -1], legF: { to: [5, 0] }, legB: { to: [-4, 0] }, ...X({ whipAng: -170, whipLen: 2 }) },
      { t: 46, ...STAND },
      { t: 50, ...STAND },
    ],
  },
  ustrong: {
    dur: 46, keys: [
      { t: 0, ...STAND },
      { t: 6, ease: 'out', headFrame: 'atk', hip: [0, -6], lean: 16, armF: [20, 30], weapon: -20, ...X({ hem: -6 }) },
      { t: 10, ease: 'in', hip: [0, 2], lean: -4, armF: [176, 4], weapon: 6, legF: { to: [3, 0] }, legB: { to: [-3, 0] }, ...X({ hem: 10 }) },
      { t: 13, armF: [206, 4], weapon: 10, lean: -8 },
      { t: 22, armF: [210, 4] },
      { t: 46, ease: 'io', ...STAND },
    ],
  },
  dstrong: {
    dur: 50, keys: [
      { t: 0, ...STAND },
      { t: 6, ease: 'out', headFrame: 'atk', hip: [0, -5], lean: 10, armF: [-20, 40], weapon: -10 },
      { t: 10, ease: 'in', armF: [62, 6], weapon: 26, hip: [1, -8], lean: 22, legF: { to: [8, 0] }, ...X({ hem: -40 }) },
      { t: 13, armF: [72, 6] },
      { t: 18, ease: 'in', armF: [-80, -8], weapon: -4, lean: -6, hip: [-1, -7], headFlip: true, ...X({ hem: 20 }) },
      { t: 24, armF: [-90, -8] },
      { t: 34, headFlip: false },
      { t: 50, ease: 'io', ...STAND },
    ],
  },

  // --- aerials
  // Bone rattle: every joint shakes loose for a moment.
  nair: {
    dur: 38, step: 2, keys: [
      { t: 0, ...AIR },
      { t: 4, ease: 'out', headFrame: 'cackle', armF: [110, -30], weapon: 20, armB: [-110, 30], legF: [70, -20], legB: [-60, -10], sx: 1.08, sy: 1.08, ...X({ hem: -90 }) },
      { t: 6, hip: [1, 2], rot: 6, armF: [120, -20], armB: [-100, 20], ...X({ hem: -70, wave: 1 }) },
      { t: 8, hip: [-1, 0], rot: -6, armF: [100, -36], armB: [-120, 36], ...X({ hem: -100, wave: 2 }) },
      { t: 10, hip: [1, 2], rot: 6, armF: [120, -20], armB: [-100, 20], ...X({ hem: -70, wave: 3 }) },
      { t: 12, hip: [-1, 0], rot: -6, armF: [100, -36], armB: [-120, 36], ...X({ hem: -100, wave: 4 }) },
      { t: 14, hip: [1, 2], rot: 6, armF: [120, -20], armB: [-100, 20], ...X({ hem: -70, wave: 5 }) },
      { t: 16, hip: [-1, 0], rot: -6, armF: [100, -36], armB: [-120, 36], ...X({ hem: -100, wave: 6 }) },
      { t: 18, hip: [0, 1], rot: 0, headFrame: 'atk', armF: [80, -10], armB: [-80, 10], legF: [50, -40], legB: [-40, -30] },
      { t: 21, ease: 'in', armF: [130, -10], armB: [-130, 10], legF: [90, -20], legB: [-80, -10], sx: 1.12, sy: 1.12, ...X({ hem: -140 }) },
      { t: 26, sx: 1, sy: 1 },
      { t: 38, ease: 'io', ...AIR },
    ],
  },
  fair: {
    dur: 34, keys: [
      { t: 0, ...AIR },
      { t: 5, ease: 'out', headFrame: 'atk', armF: [168, 20], weapon: 25, lean: -8, ...X({ hem: -20 }) },
      { t: 8, ease: 'in', armF: [70, 10], weapon: 0, lean: 18, ...X({ hem: -70 }) },
      { t: 11, armF: [24, 8], weapon: -10 },
      { t: 18, armF: [16, 10] },
      { t: 34, ease: 'io', ...AIR },
    ],
  },
  // Chain whip: the anchor lashes out behind him.
  bair: {
    dur: 36, keys: [
      { t: 0, ...AIR },
      { t: 5, ease: 'out', headFrame: 'atk', headFlip: true, lean: 8, armB: [10, 40], ...X({ anchor: 0, whip: 1, whipHand: 1, whipAng: 60, whipLen: 3 }) },
      { t: 9, ease: 'in', lean: -14, armB: [-80, 0], legF: [50, -40], ...X({ whipAng: -60, whipLen: 10, hem: 20 }) },
      { t: 11, armB: [-95, 0], ...X({ whipAng: -95, whipLen: 14 }) },
      { t: 14, armB: [-100, 0], ...X({ whipAng: -110, whipLen: 14 }) },
      { t: 22, headFlip: false, armB: [-60, 20], ...X({ whipAng: -40, whipLen: 6 }) },
      { t: 28, ...X({ whip: 1, whipAng: -10, whipLen: 2 }) },
      { t: 30, ...X({ whip: 0, anchor: 1 }) },
      { t: 36, ease: 'io', ...AIR },
    ],
  },
  uair: {
    dur: 30, keys: [
      { t: 0, ...AIR },
      { t: 4, ease: 'out', headFrame: 'atk', armF: [100, 10], weapon: 10 },
      { t: 8, ease: 'in', armF: [178, 4], weapon: 8, lean: -4 },
      { t: 11, armF: [234, 6], weapon: 14 },
      { t: 16, armF: [244, 6] },
      { t: 30, ease: 'io', ...AIR },
    ],
  },
  // Peg-leg stomp.
  dair: {
    dur: 44, keys: [
      { t: 0, ...AIR },
      { t: 5, ease: 'out', headFrame: 'atk', hip: [0, 4], legF: [100, -130], legB: [-30, -60], armF: [150, 20], weapon: 30, armB: [-150, 20], lean: -4, ...X({ hem: -150 }) },
      { t: 9, ease: 'in', hip: [0, -3], legF: [2, 0], footF: 10, legB: [-40, -50], lean: 2, armF: [120, 30], armB: [-120, 30], ...X({ hem: -170 }) },
      { t: 22, legF: [4, 0] },
      { t: 44, ease: 'io', ...AIR },
    ],
  },

  // --- specials
  // Skull toss: plucks his skull off and lobs it.
  nspecial: {
    dur: 38, keys: [
      { t: 0, ...STAND },
      { t: 5, ease: 'out', armB: [-172, 18], lean: 0, headFrame: 'atk' },
      { t: 8, hide: ['head'], armB: [-150, 30], lean: -10, hip: [-2, -1], ...X({ held: 1, stump: 1, heldFace: 1 }) },
      { t: 12, ease: 'out', armB: [-110, 40], lean: -14 },
      { t: 15, ease: 'in', armB: [100, 0], lean: 14, hip: [3, -2], legF: { to: [9, 0] }, ...X({ held: 0, stump: 1, wave: 2 }) },
      { t: 24, armB: [96, 10], lean: 12, ...X({ wave: 4 }) },
      { t: 38, ease: 'io', ...STAND, hide: ['head'], ...X({ ...EX0, stump: 1, wave: 6 }) },
    ],
  },
  // Recall: beckons the skull home.
  recall: {
    dur: 30, keys: [
      { t: 0, ...STAND, hide: ['head'], ...X({ ...EX0, stump: 1 }) },
      { t: 5, ease: 'out', armB: [80, 20], lean: -6, ...X({ wave: 2 }) },
      { t: 10, armB: [70, 100], ...X({ wave: 4 }) },
      { t: 14, armB: [80, 30], ...X({ wave: 6 }) },
      { t: 18, armB: [70, 100], ...X({ wave: 8 }) },
      { t: 30, ease: 'io', ...STAND, hide: ['head'], ...X({ ...EX0, stump: 1, wave: 10 }) },
    ],
  },
  // Anchor hook: hurls the anchor straight ahead on its chain.
  sspecial: {
    dur: 46, keys: [
      { t: 0, ...STAND },
      { t: 4, ease: 'out', headFrame: 'atk', armB: [-160, 10], lean: -4, ...X({ anchor: 0, whip: 1, whipHand: 1, whipAng: -160, whipLen: 2 }) },
      { t: 9, ease: 'out', armB: [-110, 20], lean: -12, hip: [-2, -2], ...X({ whipAng: -230, whipLen: 6 }) },
      { t: 12, ease: 'in', armB: [92, 0], lean: 16, hip: [3, -3], legF: { to: [10, 0] }, legB: { to: [-8, 0] }, ...X({ whip: 0, hem: -40 }) },
      { t: 30, armB: [90, 0], lean: 12, ...X({ hem: -20, wave: 3 }) },
      { t: 38, ease: 'io', armB: [60, 40], lean: 6, hip: [0, -1], legF: { to: [5, 0] }, legB: { to: [-4, 0] }, ...X({ wave: 5 }) },
      { t: 40, ...X({ anchor: 1 }) },
      { t: 46, ease: 'io', ...STAND },
    ],
  },
  // Powder keg: crouch, plant the keg, ride the blast.
  uspecial: {
    dur: 50, keys: [
      { t: 0, ...STAND, hip: [0, -7], lean: 18, armB: [30, 40], armF: [20, 60], weapon: 60, headFrame: 'atk' },
      { t: 9, hip: [0, -8], lean: 20 },
      { t: 12, ease: 'out', hip: [0, 2], lean: -4, legF: [50, -100], legB: [20, -80], armF: [160, 20], weapon: 20, armB: [-160, 20], headFrame: 'hurt', ...X({ hem: 0, wave: 2 }) },
      { t: 30, legF: [30, -50], legB: [-10, -40], headFrame: 'cackle', ...X({ hem: -10, wave: 5 }) },
      { t: 50, ease: 'io', ...AIR, headFrame: 'idle' },
    ],
  },
  // Dead man's tide: cutlass into the deck, ghost water both ways.
  dspecial: {
    dur: 46, keys: [
      { t: 0, ...STAND },
      { t: 7, ease: 'out', headFrame: 'atk', armF: [160, 10], weapon: 170, lean: -6, hip: [0, 0], ...X({ hem: -6 }) },
      { t: 12, ease: 'in', armF: [28, 6], weapon: -34, lean: 28, hip: [2, -8], legF: { to: [9, 0] }, legB: { to: [-7, 0] }, ...X({ hem: -30 }) },
      { t: 28, lean: 26 },
      { t: 46, ease: 'io', ...STAND },
    ],
  },
  // Air version: diving cutlass plunge.
  dspecialAir: {
    dur: 48, keys: [
      { t: 0, ...AIR },
      { t: 6, ease: 'out', headFrame: 'atk', armF: [170, 10], weapon: 175, legF: [70, -110], legB: [40, -90], lean: -6, ...X({ hem: -150 }) },
      { t: 10, ease: 'in', armF: [8, 0], weapon: -8, lean: 16, legF: [-20, -20], legB: [-35, -10], ...X({ hem: 170, wave: 2 }) },
      { t: 40, ...X({ hem: 175, wave: 10 }) },
      { t: 48, ease: 'io', ...AIR },
    ],
  },

  // --- throws
  throwf: {
    dur: 28, keys: [
      { t: 0, ...STAND, lean: -8, hip: [-2, -1], armF: [60, 70], weapon: 70, armB: [70, 40] },
      { t: 8, ease: 'in', lean: 26, hip: [3, -2], armF: [96, 4], weapon: 0, armB: [100, 6], legF: { to: [9, 0] }, ...X({ hem: -50 }) },
      { t: 16, lean: 22 },
      { t: 28, ease: 'io', ...STAND },
    ],
  },
  throwu: {
    dur: 30, keys: [
      { t: 0, ...STAND, lean: 14, hip: [0, -4], armB: [80, 30], armF: [50, 40] },
      { t: 6, ease: 'out', lean: -18, hip: [-1, -5], headFrame: 'atk' },
      { t: 10, ease: 'in', lean: 10, hip: [1, 1], head: [1, 3], headFrame: 'cackle', armB: [170, 10], ...X({ hem: 10 }) },
      { t: 18, head: [0, 0] },
      { t: 30, ease: 'io', ...STAND },
    ],
  },
  throwd: {
    dur: 30, keys: [
      { t: 0, ...STAND, lean: -4, armB: [70, 40] },
      { t: 6, ease: 'out', legF: [60, -100], hip: [0, 1], lean: -10, headFrame: 'atk' },
      { t: 10, ease: 'in', legF: [40, -20], footF: 120, hip: [0, -3], lean: 12, ...X({ hem: -30 }) },
      { t: 18, lean: 10 },
      { t: 30, ease: 'io', ...STAND },
    ],
  },
};

// Every animation gets a headless twin (`name~`) used while the skull is out:
// the head is hidden and a ghost-light wisp burns on the neck stump.
function withHeadless(table) {
  const out = { ...table };
  for (const [name, a] of Object.entries(table)) {
    out[name + '~'] = {
      ...a,
      keys: a.keys.map((k) => ({ ...k, hide: [...(k.hide || []).filter((h) => h !== 'head'), 'head'], extra: { ...(k.extra || {}), stump: 1, held: 0 } })),
    };
  }
  return out;
}
const anims = withHeadless({ ...baseAnims(rig), ...myAnims });

// Where the swung anchor's flukes are at frame f of an animation (pose space).
function anchorAt(animName, f) {
  const pose = samplePose(rig, anims[animName], f);
  const j = solvePose(rig, pose);
  const e = pose.extra || {};
  const hand = e.whipHand > 0.5 ? j.handB : j.handF;
  const d = dirv(e.whipAng === undefined ? 90 : e.whipAng);
  const L = (e.whipLen === undefined ? 12 : e.whipLen) + 12;
  return [Math.round(hand[0] + d[0] * L), Math.round(hand[1] + d[1] * L)];
}
function anchorBoxes(animName, from, to, hb) {
  const out = [];
  for (let f = from; f <= to; f++) {
    const [x, y] = anchorAt(animName, f);
    out.push({ ...hb, start: f, end: f, x, y });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Loose skull bookkeeping

const SKULL_TIME = 240; // frames the skull roams before it comes home by itself
const skullOf = (f, w) => {
  if (!f || !f.data || !f.data.skullOut || !w) return null;
  for (const p of w.projectiles) if (p.name === 'skull' && p.owner === f.id && !p.dead && p.data.id === f.data.skullId) return p;
  return null;
};
const isHeadless = (f) => !!(f && f.data && f.data.skullOut);
function headHome(f, w, x, y) {
  if (!f || !f.data) return;
  f.data.skullOut = false;
  f.data.skullT = 1;
  if (typeof f.anim === 'string' && f.anim.endsWith('~')) f.anim = f.anim.slice(0, -1);
  f.flash = Math.max(f.flash || 0, 6);
  f.sfx('ping', 0.7);
  if (w) w.emit({ type: 'fx', name: 'marrow:glint', x: x === undefined ? f.x : x, y: y === undefined ? f.y - f.stats.h + 6 : y, dir: f.facing, owner: f.id, char: 'marrow' });
}

// Sour copy of a strong attack used while headless: every sweetspot is
// demoted to sour damage / knockback.
function headlessVariant(m) {
  const v = { ...m, canUse: undefined, fallback: undefined };
  v.hitboxes = m.hitboxes.map((h) => (h.sweet ? { ...h, sweet: false, dmg: Math.round(h.dmg * 0.72), kbg: +(h.kbg * 0.72).toFixed(2), bkb: h.bkb - 0.2 } : { ...h }));
  return v;
}

// ---------------------------------------------------------------------------
// Moves

const SLASH = { element: 'slash' };
const TRAIL = (start, end) => ({ tip: 'wTip', base: 'wBase', col: 'g', start, end });
const sign = (v) => (v > 0 ? 1 : v < 0 ? -1 : 0);

const moves = {
  jab: {
    anim: 'jab', total: 18, sfx: { 3: 'swingS' }, trail: TRAIL(3, 8),
    next: { from: 8, move: 'jab2' },
    hitboxes: [
      { start: 4, end: 6, at: 'wTip', r: 5, dmg: 3, angle: 70, bkb: 1.6, kbg: 0.4, ...SLASH },
      { start: 4, end: 6, at: 'wMid', r: 5, dmg: 3, angle: 70, bkb: 1.6, kbg: 0.4, ...SLASH },
    ],
  },
  jab2: {
    anim: 'jab2', total: 26, sfx: { 5: 'swingM' }, trail: TRAIL(5, 12),
    hitboxes: [
      { start: 6, end: 9, at: 'wTip', r: 6, dmg: 5, angle: 48, bkb: 2.8, kbg: 1.7, ...SLASH },
      { start: 6, end: 9, at: 'wMid', r: 5, dmg: 5, angle: 48, bkb: 2.8, kbg: 1.7, ...SLASH },
    ],
  },
  ftilt: {
    anim: 'ftilt', total: 30, sfx: { 6: 'swingM' }, trail: TRAIL(5, 13),
    hitboxes: [
      { start: 8, end: 11, at: 'wTip', r: 6, dmg: 10, angle: 36, bkb: 2.8, kbg: 2.4, ...SLASH },
      { start: 8, end: 11, at: 'wMid', r: 6, dmg: 9, angle: 36, bkb: 2.7, kbg: 2.2, ...SLASH },
    ],
  },
  utilt: {
    anim: 'utilt', total: 32, sfx: { 6: 'swingM' }, trail: TRAIL(5, 14),
    hitboxes: [
      { start: 7, end: 8, at: 'shF', r: 7, dmg: 6, angle: 84, bkb: 2.7, kbg: 1.8 },
      { start: 7, end: 12, at: 'wTip', r: 6, dmg: 8, angle: 86, bkb: 2.9, kbg: 2.2, ...SLASH },
      { start: 7, end: 12, at: 'wMid', r: 6, dmg: 7, angle: 86, bkb: 2.8, kbg: 2.0, ...SLASH },
    ],
  },
  dtilt: {
    anim: 'dtilt', total: 26, sfx: { 4: 'swingS' },
    hitboxes: [
      { start: 6, end: 9, at: 'footF', r: 5, dmg: 8, angle: 28, bkb: 2.7, kbg: 1.6 },
      { start: 6, end: 9, at: 'kneeF', r: 4, dmg: 6, angle: 28, bkb: 2.6, kbg: 1.5 },
    ],
  },
  dash: {
    anim: 'dash', total: 38, sfx: { 5: 'swingM' }, friction: 0.5, trail: TRAIL(5, 14),
    vel: [{ f: 1, vx: 3.1 }, { from: 6, to: 12, vx: 2.9 }],
    hitboxes: [
      { start: 7, end: 14, at: 'wTip', r: 6, dmg: 10, angle: 45, bkb: 3.0, kbg: 2.2, ...SLASH },
      { start: 7, end: 14, at: 'wMid', r: 6, dmg: 9, angle: 45, bkb: 3.0, kbg: 2.0, ...SLASH },
    ],
  },

  // Anchor swing — slow, his big kill move. Sweetspot = the flukes.
  fstrong: {
    anim: 'fstrong', total: 50, charge: { frame: 9, max: 60, mult: 0.4 }, sfx: { 4: 'whoosh', 14: 'swingL' },
    canUse: (f) => !isHeadless(f), fallback: 'fstrong_nh',
    events: { 20: (f) => { f.fx('dustLand', { x: 26, y: 0 }); f.sfx('thud', 0.8); } },
    hitboxes: [
      ...anchorBoxes('fstrong', 16, 21, { r: 9, dmg: 19, angle: 38, bkb: 3.5, kbg: 6.6, element: 'stone', sweet: true, group: 0 }),
      { start: 16, end: 20, at: 'handB', r: 7, dmg: 13, angle: 40, bkb: 3.2, kbg: 4.8, group: 0 },
    ],
  },
  ustrong: {
    anim: 'ustrong', total: 46, charge: { frame: 6, max: 60, mult: 0.4 }, sfx: { 9: 'swingL' }, trail: TRAIL(8, 15),
    canUse: (f) => !isHeadless(f), fallback: 'ustrong_nh',
    hitboxes: [
      { start: 9, end: 10, at: 'shF', r: 7, dmg: 10, angle: 88, bkb: 3.0, kbg: 4.0 },
      { start: 10, end: 14, at: 'wTip', r: 8, dmg: 16, angle: 88, bkb: 3.3, kbg: 6.0, ...SLASH, sweet: true },
      { start: 10, end: 14, at: 'wMid', r: 7, dmg: 13, angle: 88, bkb: 3.1, kbg: 4.8, ...SLASH },
    ],
  },
  dstrong: {
    anim: 'dstrong', total: 50, charge: { frame: 6, max: 60, mult: 0.4 }, sfx: { 8: 'swingM', 16: 'swingL' }, trail: TRAIL(8, 22),
    canUse: (f) => !isHeadless(f), fallback: 'dstrong_nh',
    hitboxes: [
      { start: 10, end: 12, at: 'wTip', r: 7, dmg: 14, angle: 30, bkb: 3.3, kbg: 5.6, ...SLASH, sweet: true },
      { start: 10, end: 12, at: 'wMid', r: 6, dmg: 12, angle: 30, bkb: 3.2, kbg: 4.4, ...SLASH },
      { start: 18, end: 20, at: 'wTip', r: 7, dmg: 15, angle: 150, bkb: 3.3, kbg: 5.8, ...SLASH, sweet: true },
      { start: 18, end: 20, at: 'wMid', r: 6, dmg: 13, angle: 150, bkb: 3.3, kbg: 4.6, ...SLASH },
    ],
  },

  nair: {
    anim: 'nair', total: 38, landLag: 8, autocancel: [4, 28], sfx: { 4: 'swingS', 10: 'swingS', 20: 'swingM' },
    events: { 5: (f) => f.sfx('thud', 0.4) },
    hitboxes: [
      { start: 5, end: 17, at: 'chest', r: 13, dmg: 1.5, angle: 80, fixed: 1.8, rehit: 4, group: 0, hitlag: 0.5, selfLag: 1 },
      { start: 20, end: 23, at: 'chest', r: 15, dmg: 6, angle: 45, bkb: 2.8, kbg: 2.8, dir: 'away', group: 1 },
    ],
  },
  fair: {
    anim: 'fair', total: 34, landLag: 10, autocancel: [4, 22], sfx: { 6: 'swingM' }, trail: TRAIL(5, 13),
    hitboxes: [
      { start: 8, end: 11, at: 'wTip', r: 6, dmg: 11, angle: 42, bkb: 2.8, kbg: 3.4, ...SLASH },
      { start: 8, end: 11, at: 'wMid', r: 6, dmg: 10, angle: 42, bkb: 2.7, kbg: 2.8, ...SLASH },
    ],
  },
  bair: {
    anim: 'bair', total: 36, landLag: 11, autocancel: [3, 26], sfx: { 7: 'whoosh' },
    hitboxes: [
      ...anchorBoxes('bair', 9, 14, { r: 7, dmg: 12, angle: 145, bkb: 3.0, kbg: 4.4, element: 'stone', group: 0 }),
      { start: 9, end: 13, at: 'handB', r: 5, dmg: 7, angle: 140, bkb: 2.6, kbg: 2.4, group: 0 },
    ],
  },
  uair: {
    anim: 'uair', total: 30, landLag: 8, autocancel: [3, 20], sfx: { 5: 'swingM' }, trail: TRAIL(4, 13),
    hitboxes: [
      { start: 6, end: 11, at: 'wTip', r: 6, dmg: 9, angle: 82, bkb: 2.6, kbg: 2.6, ...SLASH },
      { start: 6, end: 11, at: 'wMid', r: 6, dmg: 7, angle: 82, bkb: 2.5, kbg: 2.4, ...SLASH },
    ],
  },
  dair: {
    anim: 'dair', total: 42, landLag: 15, autocancel: [5, 30], sfx: { 7: 'swingM' },
    vel: [{ f: 8, vy: -3 }],
    // A brief hitch before the stomp (cancels fast-fall until the leg drives down).
    gravity: (t) => (t < 8 ? 0.6 : 1),
    onFrame: (f, w, t) => { if (t < 8) { f.fastfall = false; f.vy = Math.min(f.vy, 1.6); } },
    hitboxes: [
      { start: 9, end: 11, at: 'footF', off: [0, -3], r: 7, dmg: 12, angle: 275, bkb: 2.4, kbg: 3.8 },
      { start: 12, end: 20, at: 'footF', off: [0, -2], r: 6, dmg: 8, angle: 70, bkb: 2.5, kbg: 2.0 },
      { start: 9, end: 20, at: 'kneeF', r: 5, dmg: 7, angle: 70, bkb: 2.4, kbg: 1.8 },
    ],
  },

  // SKULL TOSS — throws his own skull; while it is out nspecial recalls it.
  nspecial: {
    anim: 'nspecial', total: 38, sfx: { 6: 'grab', 14: 'swingM' },
    canUse: (f) => !isHeadless(f), fallback: 'recall',
    events: {
      15: (f, w) => {
        const id = (f.data.skullSeq = (f.data.skullSeq || 0) + 1);
        const hp = f.jointPos('handB');
        const p = w.spawn(f, 'skull', { x: hp[0], y: hp[1] - 4, vx: f.facing * (2.9 + Math.abs(f.vx) * 0.3), vy: f.ground ? -3.6 : -2.6, facing: f.facing, data: { id, mode: 'out', t: 0, hop: 20, rt: 0 } });
        if (p) { f.data.skullOut = true; f.data.skullId = id; f.data.skullT = 1; }
      },
    },
    ai: { type: 'projectile', range: [40, 190] },
  },
  recall: {
    anim: 'recall', total: 30, special: true, iasa: 18, sfx: { 4: 'whoosh' },
    onStart: (f, w) => {
      const p = skullOf(f, w);
      if (p && p.data.mode === 'out') { p.data.mode = 'return'; p.data.rt = 0; p.hitMemo = new Map(); }
      f.fx('marrow:glint', { x: 4, y: f.stats.h - 4 });
    },
  },

  // ANCHOR HOOK — anchor on a chain, straight ahead. Tip pulls foes in; in the
  // air it latches onto a ledge and reels Marrow to it.
  sspecial: {
    anim: 'sspecial', total: 46, limit: 1, anchorMove: true, noDrift: true,
    gravity: (t) => (t < 12 ? 0.25 : 0.45), sfx: { 3: 'grab', 11: 'whoosh' },
    events: {
      12: (f, w) => {
        const hp = f.jointPos('handB');
        // Thrown flat on the ground. In the air it is aimed (within a cone)
        // at a ledge in reach that faces him, else slightly upward.
        let vx = 7.5, vy = 0;
        if (!f.ground) {
          vx = 7.1; vy = -2.0;
          let best = null, bd = 1e9;
          for (const l of w.stage.ledges) {
            if (l.side !== -f.facing) continue;
            const dx = (l.x - hp[0]) * f.facing, dy = l.y - hp[1];
            if (dx < 10 || dx > 92 || dy < -60 || dy > 24) continue;
            const ang = Math.atan2(-dy, dx);
            if (ang < -0.35 || ang > 0.8) continue;
            const d = Math.hypot(dx, dy);
            if (d < bd) { bd = d; best = ang; }
          }
          if (best !== null) { vx = Math.cos(best) * 7.6; vy = -Math.sin(best) * 7.6; }
        }
        f.moveData.anchor = w.spawn(f, 'anchor', { x: hp[0] + f.facing * 4, y: hp[1], vx: f.facing * vx, vy, facing: f.facing, data: { phase: 'out', t: 0 } });
      },
    },
    onStart: (f) => { if (!f.ground) { f.vy = Math.min(f.vy, 0.5); f.vx *= 0.5; } },
    onFrame: (f, w, t) => {
      const md = f.moveData;
      // Reeling toward a ledge the anchor bit into.
      if (md.reel) {
        const l = md.reel;
        md.reelT = (md.reelT || 0) + 1;
        const tx = l.x + l.side * 8, ty = l.y + 24;
        const dx = tx - f.x, dy = ty - f.y, d = Math.hypot(dx, dy) || 1;
        const sp = Math.min(7, d);
        f.vx = (dx / d) * sp; f.vy = (dy / d) * sp;
        if (t % 3 === 0) f.fx('spark', { x: 0, y: 20 });
        if (d < 14 || md.reelT > 26) {
          if (!f.tryLedge(true)) { md.reel = null; f.vy = -2; f.endMove(); }
        }
        return;
      }
      // Dragging a hooked foe in.
      const tg = md.pull;
      if (tg) {
        if (tg.dead || tg.state !== 'hitstun') { md.pull = null; md.iasaSet = true; f.moveData.iasa = t + 2; return; }
        const want = f.x + f.facing * 16;
        const dx = want - tg.x;
        tg.kbx = 0; tg.vx = 0;
        if (!tg.ground) { tg.kby = 0; tg.vy = Math.min(tg.vy, 0.4); }
        const step = Math.sign(dx) * Math.min(Math.abs(dx), 7);
        tg.x += step;
        tg.hitstun = Math.max(tg.hitstun, 14);
        md.pullT = (md.pullT || 0) + 1;
        if (Math.abs(dx) <= 7 || md.pullT > 18) { md.pull = null; f.moveData.iasa = t + 3; }
      }
    },
    onEnd: (f) => { const a = f.moveData && f.moveData.anchor; if (a && !a.dead) a.kill(); },
    onInterrupt: (f) => { const a = f.moveData && f.moveData.anchor; if (a && !a.dead) a.kill(); },
    ai: { type: 'rush', range: [40, 85], recovery: 'side' },
  },

  // POWDER KEG — plants a keg, rides the blast up. Costs him 3%.
  uspecial: {
    anim: 'uspecial', total: 50, limit: 1, helpless: true, ledgeSnap: 14, drift: 0.45,
    gravity: (t) => (t < 11 ? 0.12 : t < 28 ? 0.5 : 1),
    sfx: { 2: 'grab', 4: 'charge' },
    events: {
      2: (f, w) => { f.moveData.keg = w.spawn(f, 'keg', { x: f.x + f.facing * 2, y: f.y - 5, vx: 0, vy: 0, facing: f.facing, data: { t: 0 } }); },
      11: (f, w) => {
        f.pct += 3; f.tally.taken += 3;
        f.vy = -8.6; f.vx = f.facing * 0.7 + f.inp.x * 0.7; f.leaveGround(); f.moveAir = true;
      },
    },
    onStart: (f) => {
      if (Math.abs(f.inp.x) > 0.3) f.facing = f.inp.x > 0 ? 1 : -1;
      if (!f.ground) { f.vy = Math.min(f.vy, 0.6); f.vx *= 0.6; }
    },
    hitboxes: [
      { start: 11, end: 18, at: 'chest', r: 9, dmg: 4, angle: 84, bkb: 3.0, kbg: 1.4, element: 'fire' },
    ],
    ai: { type: 'recovery' },
  },

  // DEAD MAN'S TIDE — ghost waves surge both ways along the ground.
  dspecial: {
    anim: 'dspecial', total: 46, air: 'dspecialAir', sfx: { 6: 'swingM', 12: 'splash' },
    events: {
      12: (f, w) => {
        f.fx('splash', { x: 12, y: 0 });
        f.shoot('tide', { x: 12, y: 6, vx: 3.3 });
        f.shoot('tide', { x: -8, y: 6, vx: -3.3, facing: -f.facing });
        w.emit({ type: 'shake', amt: 1.5 });
      },
    },
    hitboxes: [
      { start: 12, end: 14, at: 'wTip', r: 6, dmg: 6, angle: 70, bkb: 2.6, kbg: 1.6, ...SLASH },
    ],
    ai: { type: 'projectile', range: [10, 110] },
  },
  dspecialAir: {
    anim: 'dspecialAir', total: 48, special: true, landLag: 16, noDrift: true, limit: 1,
    gravity: (t) => (t < 10 ? 0.2 : 0), sfx: { 5: 'whoosh', 10: 'swingL' },
    vel: [{ f: 1, vx: 0.6, vy: 2.0 }, { from: 10, to: 40, vx: 2.2, vy: -7.2 }],
    onLand: (f, w) => {
      f.fx('splash', { x: 8, y: 0 });
      f.shoot('tide', { x: 10, y: 6, vx: 2.8, data: { short: 1 } });
      f.shoot('tide', { x: -6, y: 6, vx: -2.8, facing: -f.facing, data: { short: 1 } });
      w.emit({ type: 'shake', amt: 2 });
    },
    hitboxes: [
      { start: 10, end: 15, at: 'wTip', r: 7, dmg: 10, angle: 280, bkb: 2.4, kbg: 3.2, ...SLASH },
      { start: 16, end: 40, at: 'wTip', r: 6, dmg: 7, angle: 60, bkb: 2.8, kbg: 2.2, ...SLASH },
      { start: 10, end: 40, at: 'chest', r: 6, dmg: 5, angle: 60, bkb: 2.6, kbg: 1.6 },
    ],
  },

  // Throws
  fthrow: { anim: 'throwf', total: 28, throw: { release: 9, dmg: 8, angle: 38, bkb: 4.2, kbg: 2.6 } },
  bthrow: { anim: 'throwb', total: 30, throw: { release: 11, dmg: 10, angle: 140, bkb: 4.4, kbg: 3.0 } },
  uthrow: {
    anim: 'throwu', total: 30, throw: { release: 10, dmg: 7, angle: 88, bkb: 4.4, kbg: 2.4, element: 'dark' },
    events: { 10: (f) => f.sfx('thud', 0.7) },
  },
  dthrow: {
    anim: 'throwd', total: 30, throw: { release: 10, dmg: 6, angle: 72, bkb: 3.6, kbg: 1.6 },
    events: { 10: (f) => { f.fx('dustLand', { x: 10, y: 0 }); f.sfx('thud', 0.7); } },
  },
};
moves.fstrong_nh = headlessVariant(moves.fstrong);
moves.ustrong_nh = headlessVariant(moves.ustrong);
moves.dstrong_nh = headlessVariant(moves.dstrong);

// ---------------------------------------------------------------------------
// Projectiles

const PROJ_PAL = palette; // sprites use palette keys, alts recolour them

const projectiles = {
  // The loose skull. Physics are hand-rolled so the return trip ignores terrain.
  skull: {
    r: 6, life: 100000, collide: 'none', pierce: true, reflectable: false, destructible: false,
    data: { mode: 'out', t: 0, hop: 20, rt: 0 },
    hit: (p) => (p.data.mode === 'out'
      ? { dmg: 3, angle: 72, bkb: 2.0, kbg: 0.9, element: 'dark', rehit: 45, group: 0, r: 7, sfx: 'hitS' }
      : { dmg: 6, angle: 30, bkb: 3.0, kbg: 1.7, element: 'dark', group: 1, r: 8 }),
    onFrame(p, w) {
      const d = p.data;
      const o = p.ownerFighter;
      if (!o || o.dead || !o.data || o.data.skullId !== d.id || !o.data.skullOut) { p.kill(); return; }
      d.t++;
      if (d.mode === 'out') {
        o.data.skullT = Math.max(0, 1 - d.t / SKULL_TIME);
        const st = w.stage;
        if (d.t >= SKULL_TIME || p.y > st.blast.b - 50 || p.x < st.blast.l + 20 || p.x > st.blast.r - 20) { d.mode = 'return'; d.rt = 0; p.hitMemo = new Map(); }
      }
      if (d.mode === 'out') {
        p.vy = Math.min(p.vy + 0.28, 5);
        if (!d.ground) p.vx *= 0.992;
        const nx = p.x + p.vx, ny = p.y + p.vy;
        let landed = false;
        for (const pl of w.stage.platforms) {
          if (nx < pl.x || nx > pl.x + pl.w) continue;
          const top = pl.y - (p.r - 1);
          if (p.vy >= 0 && p.y <= top + 1 && ny >= top) {
            if (pl.type === 'pass' && p.y > top + 1) continue;
            p.y = top; landed = true;
            p.x += pl.dx || 0;
            if (p.vy > 1.6) { p.vy = -p.vy * 0.5; if (p.vy < -1.2) w.emit({ type: 'sfx', name: 'land', x: p.x, vol: 0.3 }); }
            else p.vy = 0;
            break;
          }
          if (pl.type === 'solid' && ny > pl.y + 2 && ny < pl.y + pl.h && (p.x < pl.x || p.x > pl.x + pl.w)) { p.vx = -p.vx * 0.6; p.facing = -p.facing; }
        }
        d.ground = landed && p.vy === 0;
        if (d.ground) {
          p.vx *= 0.8;
          if (--d.hop <= 0) {
            const t = o.nearestOpponent();
            const dir = t ? (sign(t.x - p.x) || p.facing) : p.facing;
            const dist = t ? Math.abs(t.x - p.x) : 60;
            p.facing = dir;
            p.vx = dir * Math.min(2.6, 0.9 + dist * 0.025);
            p.vy = -3.7;
            d.hop = 32;
            w.emit({ type: 'sfx', name: 'zap', x: p.x, vol: 0.25 });
          }
        }
      } else {
        // Flying home, straight through everything.
        d.rt++;
        const tgt = o.jointPos('neck');
        const dx = tgt[0] - p.x, dy = tgt[1] - 6 - p.y, dist = Math.hypot(dx, dy) || 1;
        if (dist < 9 || d.rt > 200) { p.kill(); headHome(o, w, p.x, p.y); return; }
        const sp = Math.min(dist, 5.5 + d.rt * 0.12);
        p.vx = (dx / dist) * sp; p.vy = (dy / dist) * sp;
        if (Math.abs(dx) > 1) p.facing = sign(dx);
      }
      // Keep the owner headless on screen (this runs after fighter updates).
      if (typeof o.anim === 'string' && !o.anim.endsWith('~') && o.char.anims[o.anim + '~']) o.anim += '~';
    },
    onHit(p, t, w, res) {
      if (p.data.mode === 'out') { p.vy = -2.4; p.vx = -(sign(p.vx) || p.facing) * 0.8; p.data.hop = 24; }
      void t; void w; void res;
    },
    sprite: {
      size: [20, 18], frames: 4, fps: 8,
      draw(L, i) {
        const fr = i % 2 ? head.frames.cackle : SKULL;
        L.stamp(fr, 0, (i >= 2 ? 1 : 0) + 1, { ax: 7, ay: 7 });
      },
      outline: 'o',
    },
    frame: (p) => {
      const d = p.data;
      if (d.mode === 'return') return 1 + 2 * (Math.floor(p.age / 3) % 2);
      return (Math.floor(p.age / 7) % 2) + (d.ground ? 0 : 2);
    },
    overlay(p, R) {
      if (p.data.mode !== 'return') return;
      const o = p.ownerFighter;
      const pal = o ? o.char.palettes[o.pal] || palette : palette;
      R.line(p.x - p.vx * 2, p.y - p.vy * 2 - 1, p.x - p.vx * 6, p.y - p.vy * 6 - 1, pal.g, 3, 0.45);
      R.line(p.x - p.vx * 6, p.y - p.vy * 6 - 1, p.x - p.vx * 10, p.y - p.vy * 10 - 1, pal.q, 2, 0.3);
    },
  },

  // The thrown anchor (chain drawn by the character overlay).
  anchor: {
    r: 6, life: 70, collide: 'none', pierce: true, reflectable: false, destructible: false,
    data: { phase: 'out', t: 0 },
    hit: (p) => {
      if (p.data.phase !== 'out') return null;
      const o = p.ownerFighter;
      return { dmg: 8, angle: 12, fixed: 2.6, stun: 16, element: 'stone', dir: o && o.x < p.x ? 'left' : 'right', r: 7 };
    },
    onFrame(p, w) {
      const d = p.data, o = p.ownerFighter;
      if (!o || o.dead || o.state !== 'attack' || !o.move || !o.move.anchorMove) { p.kill(); return; }
      d.t++;
      if (d.phase === 'out') {
        // Ledge tether (airborne only): bite into a ledge that faces him.
        if (!o.ground) {
          for (const l of w.stage.ledges) {
            if (l.user && l.user !== o) continue;
            if (l.side !== -o.facing) continue;
            if (Math.hypot(p.x - l.x, p.y - l.y) < 22) {
              d.phase = 'latched'; p.x = l.x + l.side * 2; p.y = l.y + 2; p.vx = 0; p.vy = 0;
              o.moveData.reel = l;
              w.emit({ type: 'fx', name: 'spark', x: l.x, y: l.y, dir: -l.side });
              w.emit({ type: 'sfx', name: 'ledge', x: l.x });
              return;
            }
          }
        }
        if (d.t >= 11) d.phase = 'back';
      }
      if (d.phase === 'latched') { p.vx = 0; p.vy = 0; return; }
      if (d.phase === 'back') {
        const hp = o.jointPos('handB');
        const dx = hp[0] - p.x, dy = hp[1] - p.y, dist = Math.hypot(dx, dy) || 1;
        if (dist < 9) { p.kill(); return; }
        const sp = Math.min(dist, 8.5);
        p.vx = (dx / dist) * sp; p.vy = (dy / dist) * sp;
      }
    },
    onHit(p, t, w, res) {
      const o = p.ownerFighter;
      p.data.phase = 'back';
      if (res === 'hit' && o && o.state === 'attack' && o.move && o.move.anchorMove && t && !t.dead) {
        o.moveData.pull = t; o.moveData.pullT = 0;
        w.emit({ type: 'sfx', name: 'grab', x: t.x });
      }
    },
    sprite: {
      size: [20, 20], frames: 1, fps: 1,
      draw(L) { drawAnchor(L, 6, 0, -90, 1.15); },
      outline: 'o',
    },
  },

  // Powder keg: sits for a moment, then blows.
  keg: {
    r: 4, life: 10, collide: 'none',
    onExpire(p, w) {
      const o = p.ownerFighter;
      w.burst(o, { x: p.x, y: p.y, r: 24, dmg: 9, angle: 82, bkb: 4.0, kbg: 3.0, element: 'fire' });
      w.emit({ type: 'fx', name: 'marrow:boom', x: p.x, y: p.y, dir: 1, owner: p.owner, char: 'marrow' });
      w.emit({ type: 'fx', name: 'smoke', x: p.x, y: p.y, dir: 1 });
      w.emit({ type: 'sfx', name: 'explode', x: p.x });
      w.emit({ type: 'shake', amt: 4 });
    },
    sprite: {
      size: [13, 15], frames: 2, fps: 12,
      draw(L, i) {
        L.ellipse(0, -1, 4, 5, 'r');
        L.rect(-4, -4, 3, -3, 'R');
        L.line(-4, 2, 4, 2, 'Y', 1); L.line(-4, -4, 4, -4, 'Y', 1);
        L.line(-2, -5, -2, 3, 'u', 1);
        L.line(1, 4, 2, 6, 'S', 1);
        L.px(2 + i, 6 + i, i ? 'G' : 'y'); L.px(3, 7 - i, 'W');
      },
      outline: 'o',
    },
  },

  // Ghost tide: a low surging wave that slides along the ground.
  tide: {
    r: 6, life: 40, collide: 'none', pierce: true, destructible: false,
    data: { short: 0 },
    hit: { dmg: 6, angle: 35, bkb: 2.6, kbg: 1.6, element: 'water', r: 7 },
    onSpawn(p, w) {
      if (p.data.short) p.life = 24;
      // Snap to the ground under the spawn point.
      let best = null;
      for (const pl of w.stage.platforms) {
        if (p.x < pl.x || p.x > pl.x + pl.w) continue;
        if (pl.y >= p.y - 2 && (!best || pl.y < best.y)) best = pl;
      }
      if (best && best.y - p.y < 20) { p.data.plat = best; p.y = best.y - 6; } else p.kill();
    },
    onFrame(p, w) {
      const pl = p.data.plat;
      if (!pl) { p.kill(); return; }
      p.y = pl.y - 6;
      const nx = p.x + p.vx;
      if (nx < pl.x || nx > pl.x + pl.w) {
        w.emit({ type: 'fx', name: 'splash', x: p.x, y: pl.y, dir: sign(p.vx) || 1 });
        p.kill();
      }
    },
    sprite: {
      size: [24, 20], frames: 4, fps: 12,
      draw(L, i) {
        const h = [7, 9, 10, 9][i];
        const base = -8;
        // mound of ghost water, higher toward the front
        for (let x = -11; x <= 9; x++) {
          const t = (x + 11) / 20;
          const top = base + Math.round(h * Math.sin(t * Math.PI * 0.85) + (x > 2 ? 1 : 0));
          for (let y = base; y <= top; y++) L.px(x, y, y > top - 2 ? 'g' : 'q');
        }
        // curling lip over a hollow face
        for (let y = base; y <= base + h - 3; y++) for (let x = 6; x <= 10; x++) {
          if (((x - 9) * (x - 9)) / 9 + ((y - base - 1) * (y - base - 1)) / ((h - 3) * (h - 3)) <= 1) L.erase(x, y);
        }
        L.line(2, base + h, 8, base + h - 1, 'G', 1); L.px(9, base + h - 2, 'G'); L.px(10, base + h - 3, 'W');
        L.px(-4, base + h - 3, 'G'); L.px(-8 + i, base + 2 + (i % 2), 'G');
        // spray
        L.px(-10 - (i % 2), base + 4 + i, 'g'); L.px(5 + i, base + h + 2, 'G');
      },
      outline: 'q',
    },
    alpha: (p) => (p.life - p.age < 8 ? (p.life - p.age) / 8 : 0.9),
  },
};
void PROJ_PAL;

// ---------------------------------------------------------------------------
// Character effects

const fx = {
  boom: {
    size: [40, 40], frames: 6, fps: 15, loop: false,
    draw(L, i) {
      const r = [5, 10, 14, 16, 17, 17][i];
      if (i < 5) L.disc(0, 0, r, i < 2 ? 'y' : i < 3 ? 'u' : 'r');
      if (i > 0 && i < 5) L.disc(0, 0, r - 4, i < 3 ? 'W' : 'y');
      if (i >= 2) for (let y = -20; y <= 20; y++) for (let x = -20; x <= 20; x++) {
        const rr = [0, 0, 7, 11, 14, 16][i];
        if (x * x + y * y <= rr * rr) L.erase(x, y);
      }
      if (i >= 2) for (let k = 0; k < 8; k++) {
        const a = k * 0.785 + i * 0.2, dd = r + 1;
        L.disc(Math.round(Math.cos(a) * dd), Math.round(Math.sin(a) * dd), i < 4 ? 2 : 1, k % 2 ? 'R' : 'S');
      }
    },
    outline: false,
  },
  glint: {
    size: [17, 17], frames: 5, fps: 15, loop: false,
    draw(L, i) {
      const r = [2, 5, 7, 6, 3][i];
      L.line(-r, 0, r, 0, 'g', 1); L.line(0, -r, 0, r, 'g', 1);
      L.line(-r * 0.6, -r * 0.6, r * 0.6, r * 0.6, 'q', 1); L.line(-r * 0.6, r * 0.6, r * 0.6, -r * 0.6, 'q', 1);
      L.disc(0, 0, i < 3 ? 1 : 0, 'G');
    },
    outline: false,
  },
};

// ---------------------------------------------------------------------------
// Portrait (48 x 48, origin bottom-centre, y up)

function portrait(L) {
  // Image-space helpers: x 0..47 right, y 0..47 down.
  const px = (x, y, k) => L.px(x - 24, 47 - y, k);
  const hl = (x0, x1, y, k) => { for (let x = x0; x <= x1; x++) px(x, y, k); };
  const line = (x0, y0, x1, y1, k, d = 1) => L.line(x0 - 24, 47 - y0, x1 - 24, 47 - y1, k, d);
  const ell = (cx, cy, rx, ry, k) => L.ellipse(cx - 24, 47 - cy, rx, ry, k);
  const poly = (pts, k) => L.poly(pts.map(([x, y]) => [x - 24, 47 - y]), k);
  const get = (x, y) => L.buf.get(L.X(x - 24), L.Y(47 - y));
  const isK = (x, y, k) => get(x, y) === L.c(k);
  // Shade a colour region: pixels whose (dx,dy) neighbour is outside become k.
  const rim = (base, k, dx, dy, x0 = 0, x1 = 47, y0 = 0, y1 = 47) => {
    const hit = [];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (!isK(x, y, base)) continue;
      const n = get(x + dx, y + dy);
      if (!(n >>> 24)) hit.push([x, y]);
    }
    for (const [x, y] of hit) px(x, y, k);
  };

  // --- anchor flukes peeking up behind the left shoulder
  const arc = [[1, 26], [2, 29], [4, 31], [7, 32], [10, 31], [12, 29], [13, 26]];
  for (let i = 0; i < arc.length - 1; i++) line(arc[i][0], arc[i][1], arc[i + 1][0], arc[i + 1][1], 'r', 2);
  for (let i = 1; i < arc.length - 2; i++) line(arc[i][0], arc[i][1] - 1, arc[i + 1][0], arc[i + 1][1] - 1, 'u', 1);
  poly([[0, 27], [1, 22], [4, 27]], 'r'); px(1, 23, 'u');
  poly([[10, 27], [13, 22], [15, 27]], 'R');
  line(7, 33, 7, 37, 'r', 3); px(6, 34, 'u');
  // --- coat & shoulders
  poly([[0, 47], [1, 41], [7, 37], [15, 35], [33, 35], [41, 37], [47, 41], [47, 47]], 'n');
  rim('n', 'm', 0, -1, 0, 24, 30, 47);
  rim('n', 'N', 0, 1);
  for (let y = 40; y <= 47; y++) for (let x = 33; x <= 47; x++) if (isK(x, y, 'n') && (x + y) % 3 !== 0) px(x, y, 'N');
  // high collar
  poly([[12, 37], [13, 30], [17, 33], [18, 38]], 'n');
  poly([[36, 37], [35, 30], [31, 33], [30, 38]], 'N');
  line(13, 30, 17, 33, 'm', 1);
  // open front: rib cage
  poly([[18, 37], [30, 37], [29, 47], [19, 47]], 'H');
  for (const y of [38, 41, 44, 47]) { hl(19, 29, y, 'b'); hl(19, 29, y + 1, y > 45 ? 'b' : 'B'); }
  for (const y of [38, 41, 44, 47]) { px(19, y, 'W'); px(20, y, 'W'); }
  for (let y = 37; y <= 47; y++) { px(24, y, y % 3 === 1 ? 'B' : 'W'); }
  // lapels + brass buttons
  line(18, 37, 18, 47, 'N', 2); line(30, 37, 30, 47, 'N', 2);
  for (const [x, y] of [[16, 40], [16, 44], [32, 40], [32, 44]]) { px(x, y, 'y'); px(x + 1, y, 'Y'); px(x, y + 1, 'Y'); }
  // chain strap over the left shoulder
  for (let i = 0; i < 9; i++) px(7 + i, 37 + Math.round(i * 0.4), i % 2 ? 'S' : 's');

  // --- neck
  hl(22, 26, 34, 'B'); hl(22, 26, 35, 'b'); hl(23, 25, 36, 'B');

  // --- skull
  ell(23, 22, 12, 11, 'b');
  ell(25, 29, 8, 5, 'b');
  ell(31, 25, 3, 3, 'b');
  rim('b', 'W', -1, 0, 0, 30, 0, 31);
  rim('b', 'W', 0, -1, 0, 30, 0, 31);
  rim('b', 'B', 1, 0);
  rim('b', 'B', 0, 1);
  // temple shadow (right side, away from the light)
  for (let y = 16; y <= 31; y++) for (let x = 30; x <= 36; x++) if (isK(x, y, 'b') && (x * 3 + y) % 4 === 0) px(x, y, 'B');
  // far socket: dark, cracked
  ell(17, 23, 3, 3, 'H'); ell(17, 23, 2, 2, 'o');
  px(15, 26, 'o'); px(14, 27, 'o'); px(14, 28, 'B'); px(13, 29, 'B');
  // near socket with the ghost-light eye
  ell(28, 22, 4, 4, 'H'); ell(28, 22, 3, 3, 'o');
  ell(28, 22, 2, 2, 'g');
  hl(27, 29, 22, 'G'); hl(28, 28, 21, 'G'); px(28, 23, 'G'); px(27, 21, 'W');
  px(32, 23, 'q'); px(30, 26, 'q'); px(31, 25, 'q'); px(24, 22, 'q'); px(24, 23, 'q');
  // crack above the lit socket, ghost-light leaking through it
  px(31, 18, 'o'); px(32, 17, 'o'); px(32, 16, 'o'); px(33, 15, 'o'); px(32, 18, 'q'); px(33, 16, 'g');
  // nose cavity
  hl(24, 25, 26, 'o'); hl(23, 26, 27, 'o'); hl(24, 25, 28, 'o'); px(23, 26, 'B'); px(26, 26, 'B');
  // cheekbone highlight
  hl(19, 21, 27, 'W'); px(30, 27, 'W');
  // teeth: upper row, gap, lower row
  hl(17, 32, 30, 'o');
  for (let x = 17; x <= 32; x++) px(x, 31, (x - 17) % 3 === 2 ? 'o' : 'W');
  hl(18, 31, 32, 'o');
  for (let x = 19; x <= 30; x++) px(x, 33, (x - 19) % 3 === 2 ? 'o' : 'b');
  hl(20, 29, 34, 'B');
  px(17, 31, 'B'); px(32, 31, 'B');

  // --- tricorn hat: crown behind, two upturned brim panels meeting in a front point
  ell(24, 8, 13, 6, 'h');
  rim('h', 'j', 0, -1, 0, 30, 0, 14);
  rim('h', 'j', -1, 0, 0, 30, 0, 14);
  rim('h', 'H', 1, 0, 24, 47, 0, 14);
  poly([[1, 4], [24, 12], [24, 20], [17, 18], [6, 13]], 'h');
  poly([[47, 4], [24, 12], [24, 20], [31, 18], [42, 13]], 'H');
  // light on the left panel, folds and seam
  for (let x = 3; x <= 22; x++) { const y = Math.round(4 + (x - 1) * 8 / 23) + 1; px(x, y, 'j'); if (x > 8) px(x, y + 1, 'j'); }
  line(24, 12, 24, 20, 'o');
  for (let x = 30; x <= 44; x++) { const y = Math.round(4 + (47 - x) * 8 / 23) + 2; if ((x & 1) === 0) px(x, y, 'h'); }
  // brass edging along the turned-up brim
  line(1, 4, 24, 12, 'y'); line(24, 12, 47, 4, 'Y');
  px(1, 4, 'W'); px(12, 8, 'W');
  line(6, 13, 17, 18, 'H'); line(42, 13, 31, 18, 'o');
  // barnacles on the crown + weed hanging from the brim
  for (const [x, y, r] of [[15, 5, 1], [19, 7, 0], [30, 4, 1], [33, 6, 0]]) {
    if (r) { hl(x - 1, x + 1, y, 'b'); px(x, y, 'o'); px(x - 1, y - 1, 'W'); px(x, y - 1, 'b'); hl(x - 1, x + 1, y + 1, 'B'); px(x + 2, y + 1, 'B'); }
    else { px(x, y, 'W'); px(x + 1, y, 'B'); px(x, y + 1, 'B'); }
  }
  ell(17, 23, 3, 3, 'H'); ell(17, 23, 2, 2, 'o'); hl(16, 18, 20, 'B');
  line(40, 12, 41, 15, 'q'); line(41, 15, 40, 18, 'q'); px(41, 19, 'q'); px(41, 20, 'g');

  // brim shadow across the top of the skull
  for (let x = 11; x <= 37; x++) for (let y = 13; y <= 21; y++) {
    const edge = 20 - Math.abs(x - 24) * 0.55;
    if ((isK(x, y, 'b') || isK(x, y, 'W')) && y <= edge + 1) px(x, y, 'B');
  }

  L.buf.outline(L.c('o'));
}

export default {
  id: 'marrow',
  name: 'Marrow',
  title: 'The Drowned Captain',
  blurb: 'A skeleton captain who went down with his ship and came back up anyway. Hooks foes with his anchor and lets his own skull do the biting.',
  difficulty: 2,
  palette,
  alts: [
    { n: '#7a2333', N: '#4a1420', m: '#b04050', g: '#ffb347', G: '#fff0c0', q: '#c0601c' },
    { b: '#c4c0d2', B: '#7d7992', W: '#eeeaf8', n: '#1f3a3a', N: '#102222', m: '#356060', g: '#c07bff', G: '#f0dcff', q: '#7a3fc0', h: '#2a2a2a', H: '#161616', j: '#444444' },
    { n: '#d8d0b8', N: '#9c937a', m: '#f4eedc', h: '#2c3d6b', H: '#1b2547', j: '#4d68a8', g: '#5cc8ff', G: '#e0f6ff', q: '#2a7ac0', y: '#f0c850', Y: '#a8801c' },
    { n: '#2f5a3a', N: '#1a3622', m: '#4f8a5a', g: '#ff5a5a', G: '#ffe0d8', q: '#a02a3a', r: '#7a6a5a', R: '#4a3e34', u: '#a8987e' },
  ],
  stats: {
    weight: 94, walkSpeed: 1.1, runSpeed: 2.7, airSpeed: 2.0, gravity: 0.34, fallSpeed: 4.7,
    jumpSpeed: 7.4, hopSpeed: 4.9, djumpSpeed: 6.9, jumps: 2, w: 7, h: 40, ledgeReach: [12, 32],
  },
  rig,
  anims,
  moves,
  projectiles,
  fx,
  portrait,
  portraitBg: ['#2f5f73', '#0e1a2e'],
  hurt: [
    { at: 'head', r: 5.5, off: [0, -1] },
    { at: 'chest', r: 6 },
    { at: 'hip', r: 6 },
    { at: 'kneeF', r: 3.5 },
    { at: 'kneeB', r: 3.5 },
  ],
  icon: [
    '..jhhhhh....',
    '.yhhWhhhhy..',
    'yYHHHHHHHYy.',
    '.BbbbbbbbbB.',
    '.BbbbHobGgo.',
    '.BbbbHHbggo.',
    '..BbbbbbHb..',
    '..BbWbWbWb..',
    '...BoWoWo...',
    '....BBbb....',
  ],

  onSpawn(f) {
    f.data.skullOut = false; f.data.skullId = 0; f.data.skullT = 1; f.data.skullSeq = f.data.skullSeq || 0;
  },
  onUpdate(f, w) {
    if (typeof f.anim === 'string' && f.anim.endsWith('~')) f.anim = f.anim.slice(0, -1);
    if (f.data.skullOut && !skullOf(f, w)) headHome(f, w);
  },
  onHurt(f) {
    // Stay headless through the hit frame (the engine resets the anim to '').
    if (isHeadless(f) && f.state === 'hitstun' && f.anim === '') {
      const a = (f.hurtAnim || 'hurt') + '~';
      if (f.char.anims[a]) { f.anim = a; f.af = 0; }
    }
  },
  meter(f) {
    if (isHeadless(f)) return { value: f.data.skullT === undefined ? 1 : f.data.skullT, color: (f.char.palettes[f.pal] || palette).g };
    return { value: 1, color: (f.char.palettes[f.pal] || palette).b };
  },
  // The anchor's chain, from his back hand to the thrown anchor.
  overlay(f, R) {
    if (f.dead || f.state !== 'attack' || !f.move || !f.move.anchorMove || !f.world) return;
    let a = null;
    for (const p of f.world.projectiles) if (p.name === 'anchor' && p.owner === f.id && !p.dead) { a = p; break; }
    if (!a) return;
    const pal = f.char.palettes[f.pal] || palette;
    const h = f.jointPos('handB');
    const ex0 = a.x - a.facing * 9, ey0 = a.y;
    R.line(h[0], h[1], ex0, ey0, pal.o, 3);
    const n = Math.max(1, Math.round(Math.hypot(ex0 - h[0], ey0 - h[1]) / 2));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      R.rect(Math.round(h[0] + (ex0 - h[0]) * t), Math.round(h[1] + (ey0 - h[1]) * t), 1, 1, i % 2 ? pal.S : pal.s);
    }
  },
};
