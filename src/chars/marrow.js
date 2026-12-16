// MARROW — the Drowned Captain. Skeleton sea-captain: cutlass, anchor-on-a-chain,
// powder kegs and a skull that does not stay on his shoulders.
//
// Unique mechanic — LOOSE SKULL: nspecial throws his own skull, which bounces
// and bites on its own; nspecial again recalls it (it flies straight home,
// hitting anything in the way). While it is out he is headless (every
// animation has a headless twin, `name~`) and his strong attacks lose their
// sweetspot. HUD meter = the skull's remaining time.

import { baseAnims } from '../gfx/anims.js';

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
        // flukes peek over the back shoulder, shank runs down the back
        const a = 32 + j.lean + sw;
        const cx = j.neck[0] - 8, cy = j.neck[1] + 1;
        drawAnchor(L, cx, cy, a, 1.25);
        const r = dirv(a);
        drawChain(L, cx + r[0] * 16, cy + r[1] * 16, j.hip[0] + 2, j.hip[1] + 3);
      },
    },
    // The neck stump while headless: a flickering ghost-light wisp.
    {
      name: 'stump', z: 'mid',
      draw(L, j, p) {
        const s = ex(p, 'stump', 0);
        if (s < 0.5) return;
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
        if (ex(p, 'held', 0) < 0.5) return;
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
        drawAnchor(L, ax + d[0] * 12, ay + d[1] * 12, a + 180, 1);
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

const STAND = {
  hip: [0, -1], lean: 5, head: [0, 0], headFrame: 'idle', headFlip: false, rot: 0, sx: 1, sy: 1,
  armF: [50, 35], armB: [-18, 28], legF: { to: [5, 0] }, legB: { to: [-4, 0] },
  weapon: 45, extra: { hem: -12, wave: 0, anchor: 1, held: 0, hatLift: 0, heldFace: 0, whip: 0, whipLen: 12, aswing: 0 },
};
const AIR = {
  hip: [0, 1], lean: 3, head: [0, 0], headFrame: 'idle', headFlip: false, rot: 0, sx: 1, sy: 1,
  armF: [50, 50], armB: [-50, 40], legF: [28, -40], legB: [-18, -30],
  weapon: 50, extra: { hem: -40, wave: 2, anchor: 1, held: 0, hatLift: 0, heldFace: 0, whip: 0, whipLen: 12, aswing: 0 },
};

const myAnims = {
  idle: {
    loop: true, dur: 64, step: 8, keys: [
      { t: 0, ...STAND },
      { t: 32, ease: 'io', hip: [0, -2], lean: 7, armF: [53, 38], armB: [-20, 32], extra: { hem: -8, wave: 3 } },
      { t: 64, ease: 'io', ...STAND, extra: { ...STAND.extra, wave: 6.28 } },
    ],
  },
};

// Every animation gets a headless twin (`name~`) used while the skull is out.
function withHeadless(table) {
  const out = { ...table };
  for (const [name, a] of Object.entries(table)) {
    out[name + '~'] = {
      ...a,
      keys: a.keys.map((k) => ({ ...k, hide: [...(k.hide || []).filter((h) => h !== 'head'), 'head'], extra: { ...(k.extra || {}), stump: 1 } })),
    };
  }
  return out;
}
const anims = withHeadless({ ...baseAnims(rig), ...myAnims });

const moves = {};

export default {
  id: 'marrow',
  name: 'Marrow',
  title: 'The Drowned Captain',
  blurb: 'A skeleton captain who went down with his ship and came back up anyway. Hooks you with his anchor, bites you with his own skull.',
  difficulty: 2,
  palette,
  alts: [
    { n: '#7a2333', N: '#4a1420', m: '#b04050', g: '#ffb347', G: '#fff0c0', q: '#c0601c' },
    { b: '#c4c0d2', B: '#7d7992', W: '#eeeaf8', n: '#1f3a3a', N: '#102222', m: '#356060', g: '#c07bff', G: '#f0dcff', q: '#7a3fc0', h: '#2a2a2a', H: '#161616', j: '#444444' },
    { n: '#d8d0b8', N: '#9c937a', m: '#f4eedc', h: '#2c3d6b', H: '#1b2547', j: '#4d68a8', g: '#5cc8ff', G: '#e0f6ff', q: '#2a7ac0', y: '#f0c850', Y: '#a8801c' },
    { n: '#2f5a3a', N: '#1a3622', m: '#4f8a5a', g: '#ff5a5a', G: '#ffe0d8', q: '#a02a3a', r: '#7a6a5a', R: '#4a3e34', u: '#a8987e' },
  ],
  stats: {
    weight: 94, walkSpeed: 1.1, runSpeed: 2.6, airSpeed: 1.95, gravity: 0.34, fallSpeed: 4.7,
    jumpSpeed: 7.3, hopSpeed: 4.8, djumpSpeed: 6.8, jumps: 2, w: 7, h: 40, ledgeReach: [12, 32],
  },
  rig,
  anims,
  moves,
  projectiles: {},
  fx: {},
};
