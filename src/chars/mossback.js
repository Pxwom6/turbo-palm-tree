// MOSSBACK — The Old Hill. A hillside woken up: a super-heavy stone golem with
// moss and wildflowers on his back and a slow ember heart.
//
// Unique mechanic — CORE HEAT: taking damage (and landing strong attacks)
// heats the amber core in his chest. When the gauge is full the cracks blaze
// and his next strong attack ERUPTS: an extra fire burst plus ~30% more
// damage and knockback on whatever the fist connects with.

const D2R = Math.PI / 180;
const dirv = (a) => [Math.sin(a * D2R), -Math.cos(a * D2R)];

const palette = {
  o: '#221c1e', // outline: warm near-black
  s: '#8d8b7b', S: '#5f5e56', D: '#3d3b39', i: '#bcb9a2', // stone: base / shade / deep / light
  m: '#5f9a3b', M: '#3a6731', l: '#a5d05a',              // moss: base / shade / light
  p: '#f28fb6', y: '#ffd860',                            // wildflowers
  g: '#ffb63e', G: '#e0621b', w: '#fff3bd',              // core glow: amber / ember / white-hot
  b: '#56aee0', B: '#2c6a9c', r: '#ee7a4a',              // songbird
};

// ---------------------------------------------------------------------------
// Rig

const HEAD = {
  idle: [
    '....lmml....',
    '..lmSsiim...',
    '.Sssssiiii..',
    'SSssiiiiiii.',
    'SsiiiiiiiiiS',
    'SSDDDSsSDDDi',
    'SDgwDSsDgwDs',
    'SSsDDsssDDss',
    '.SssssSssss.',
    '..SSSDDSSS..',
  ],
  atk: [
    '....lmml....',
    '..lmSsiim...',
    '.Sssssiiii..',
    'SSssiiiiiii.',
    'SsDiiiiiiDDS',
    'SDDDDDDsDDDD',
    'SDDwgDDsDwgD',
    'SSsDDsssDDss',
    '.SsDDDDDDDs.',
    '..SSSDDSSS..',
  ],
  hurt: [
    '....lmml....',
    '..lmSsiim...',
    '.Sssssiiii..',
    'SSssiiiiiii.',
    'SsiiiiiiiiiS',
    'SDDsDDDsDsDi',
    'SDDDsDDsDDsD',
    'SSsDDsssDDss',
    '.SsDDDDDDDs.',
    '..SSDDDDSS..',
  ],
  happy: [
    '....lmml....',
    '..lmSsiim...',
    '.Sssssiiii..',
    'SSssiiiiiii.',
    'SsiiiiiiiiiS',
    'SDDDDDDsDDDi',
    'SDgggDDsgggs',
    'SSsssssssssS',
    '.SssDssssDs.',
    '..SSSDDDSS..',
  ],
  sleep: [
    '....lmml....',
    '..lmSsiim...',
    '.Sssssiiii..',
    'SSssiiiiiii.',
    'SsiiiiiiiiiS',
    'SDDDDDDsDDDi',
    'SDsDDDDsDsDs',
    'SSsDDsssDDss',
    '.SssssSssss.',
    '..SSSDDSSS..',
  ],
};

const torso = {
  hip: [11, 21], neck: [18, 9], shF: [13, 11], shB: [6, 8], lgF: [14, 20], lgB: [8, 20],
  grid: [
    '.......mlllm..........',
    '.....mmllllllm........',
    '...mmmllpllllmm.......',
    '..mmmmlllllyllmmii....',
    '.Mmmmmmlllllllmmsiii..',
    '.MmmmymmmmmmmmMsssiii.',
    'MMmmmmmmmpmmMMSsssssi.',
    'MMMmmmmmmmMMSSsssssssi',
    'DMMMmmyMMMSSssssssssis',
    'DMMMMMMSSSssssiissssis',
    'DSMMDSSgssssssssssssis',
    'DSSMSswGsssssssDssssis',
    'DSSSsgGssssiisssssssis',
    '.DSSSGsgsssssssssssis.',
    '.DDSGgssGsssDssssssis.',
    '..DSSSssGsssssssssss..',
    '..DDSSSsssssssssssS...',
    '...DDSSSSssssDsssSS...',
    '...DDDSSSSSsssSSSS....',
    '....DDDSSSSSSSSSD.....',
    '.....DDDDSSSSSSDD.....',
    '.......DDDDDDDD.......',
  ],
};

// Pose-space position of a torso-grid pixel (follows lean like the grid).
function torsoPt(j, gx, gy) {
  const s = Math.sin(j.lean * D2R), c = Math.cos(j.lean * D2R);
  const dx = gx - torso.hip[0], dy = torso.hip[1] - gy;
  return [j.hip[0] + dx + dy * s, j.hip[1] + dy * c];
}

// Enormous stone arms: boulder shoulder, thick forearm, huge fist.
function drawArm(L, j, side) {
  const front = side === 'F';
  const base = front ? 's' : 'S', sh = front ? 'S' : 'D', hi = front ? 'i' : 's';
  const a = j['sh' + side], e = j['el' + side], h = j['hand' + side];
  const d = dirv(j['fore' + side]), n = [-d[1], d[0]];
  const c = [h[0] + d[0] * 2, h[1] + d[1] * 2];
  L.taper(a[0], a[1], e[0], e[1], base, 5, 5);
  L.taper(e[0], e[1], h[0], h[1], base, 5, 7);
  L.disc(Math.round(c[0]), Math.round(c[1]), 4.4, base);
  L.disc(Math.round(a[0]), Math.round(a[1]), 3.4, base);
  L.shade(base, sh, hi);
  // wrist seam, knuckle ridge and a crack along the forearm
  for (let k = -3; k <= 3; k++) L.px(h[0] - d[0] * 0.5 + n[0] * k, h[1] - d[1] * 0.5 + n[1] * k, sh);
  for (const k of [-2, 0, 2]) L.px(c[0] + d[0] * 3 + n[0] * k, c[1] + d[1] * 3 + n[1] * k, 'D');
  L.px(c[0] + d[0] * 1 - n[0] * 2, c[1] + d[1] * 1 - n[1] * 2, hi);
  const m = [(e[0] + h[0]) / 2, (e[1] + h[1]) / 2];
  L.px(m[0] + n[0], m[1] + n[1], 'D'); L.px(m[0] + n[0] + d[0], m[1] + n[1] + d[1], 'D'); L.px(m[0] - d[0], m[1] - d[1], 'D');
  if (front) {
    // moss cap on the shoulder boulder
    L.px(a[0] - 2, a[1] + 3, 'M'); L.px(a[0] - 1, a[1] + 4, 'm'); L.px(a[0], a[1] + 4, 'l');
    L.px(a[0] + 1, a[1] + 4, 'm'); L.px(a[0] - 1, a[1] + 3, 'm'); L.px(a[0], a[1] + 3, 'm');
    L.px(a[0] + 2, a[1] + 3, 'M'); L.px(a[0] + 1, a[1] + 3, 'l'); L.px(a[0] - 3, a[1] + 2, 'M');
    L.px(a[0], a[1] + 5, 'y');
  } else {
    L.px(a[0] - 1, a[1] + 3, 'M'); L.px(a[0], a[1] + 3, 'M'); L.px(a[0] + 1, a[1] + 3, 'M');
  }
}

const ex = (p, k, d) => (p.extra && p.extra[k] !== undefined ? p.extra[k] : d);

const rig = {
  hipH: 16,
  torso,
  head: { at: [3, 9], frames: HEAD },
  armF: { len: [9, 9], w: [6, 7], col: ['s', 's'], sh: ['S', 'S'], hi: ['i', null], hand: { d: 8, col: 's', sh: 'S' } },
  armB: { len: [9, 9], w: [6, 7], col: ['S', 'S'], sh: ['D', 'D'], hand: { d: 8, col: 'S', sh: 'D' } },
  legF: { len: [7, 7], w: [7, 6], col: ['s', 's'], sh: ['S', 'S'], hi: ['i', null], foot: { len: 5, d: 5, col: 's', sh: 'S' } },
  legB: { len: [7, 7], w: [7, 6], col: ['S', 'S'], sh: ['D', 'D'], foot: { len: 5, d: 5, col: 'S', sh: 'D' } },
  draw: {
    armF: (L, j) => drawArm(L, j, 'F'),
    armB: (L, j) => drawArm(L, j, 'B'),
  },
  extras: [
    {
      // Moss strands hanging off the back of the hump; they swing with motion.
      name: 'vines', z: 'back',
      draw(L, j, p) {
        const sway = ex(p, 'sway', 0);
        const roots = [[1, 7, 7, 'p'], [3, 11, 5, 'y'], [0, 10, 6, null]];
        for (const [gx, gy, len, fl] of roots) {
          const r = torsoPt(j, gx, gy);
          const a = (-8 - sway) * D2R;
          let x = r[0], y = r[1];
          for (let k = 0; k < len; k++) {
            const bend = a * (1 + k * 0.15);
            x += Math.sin(bend) * 1; y -= Math.cos(bend) * 1;
            L.px(x, y, k < 2 ? 'm' : 'M');
            if (k < len - 2) L.px(x + 1, y, 'M');
          }
          if (fl) L.px(x, y - 1, fl);
        }
      },
    },
    {
      // Wildflowers and grass tufts growing on top of the hump.
      name: 'flowers', z: 'mid',
      draw(L, j, p) {
        const sway = ex(p, 'sway', 0) * 0.5;
        const stems = [[6, 0, 3, 'y'], [9, 0, 4, 'p'], [11, 1, 2, null], [4, 2, 2, 'w'], [2, 3, 3, null]];
        for (const [gx, gy, h, fl] of stems) {
          const b = torsoPt(j, gx, gy);
          const tx = b[0] + Math.round(sway * h * 0.12), ty = b[1] + h;
          L.line(b[0], b[1] + 1, tx, ty, fl ? 'M' : 'm', 1);
          if (fl) {
            L.px(tx, ty + 1, fl); L.px(tx - 1, ty, fl); L.px(tx + 1, ty, fl);
            L.px(tx, ty, fl === 'y' ? 'G' : 'y');
          } else L.px(tx + 1, ty - 1, 'l');
        }
      },
    },
    {
      // A held boulder (Boulder Heave): centred over the two hands.
      name: 'boulder', z: 'front',
      draw(L, j, p) {
        const r = ex(p, 'boulder', 0);
        if (r < 1) return;
        const cx = (j.handF[0] + j.handB[0]) / 2, cy = Math.max(j.handF[1], j.handB[1]) + r - 1;
        drawRock(L, Math.round(cx), Math.round(cy), r);
      },
    },
    {
      // Songbird that likes to perch on the hump. bird = [visible, dx, dy, flying]
      name: 'bird', z: 'front',
      draw(L, j, p) {
        const bd = ex(p, 'bird', null);
        if (!bd || bd[0] < 0.5) return;
        const base = torsoPt(j, 7, -1);
        const x = Math.round(base[0] + bd[1]), y = Math.round(base[1] + bd[2]);
        const flap = bd[3] > 0.5 ? (Math.floor(Math.abs(bd[1] + bd[2]) / 2) % 2) + 1 : 0;
        drawBird(L, x, y, flap, bd[3] > 0.5 && bd[1] > 0 ? 1 : 1);
      },
    },
    {
      // Butterfly for the victory / taunt. fly = [visible, x, y]
      name: 'butterfly', z: 'front', outline: 'D',
      draw(L, j, p) {
        const b = ex(p, 'fly', null);
        if (!b || b[0] < 0.5) return;
        const x = Math.round(b[1]), y = Math.round(b[2]);
        const open = Math.floor(Math.abs(b[1] * 0.7 + b[2])) % 2 === 0;
        L.px(x, y, 'D'); L.px(x, y + 1, 'D');
        if (open) { L.px(x - 1, y + 1, 'p'); L.px(x - 2, y + 2, 'p'); L.px(x - 1, y + 2, 'y'); L.px(x + 1, y + 1, 'p'); L.px(x + 2, y + 2, 'p'); L.px(x + 1, y + 2, 'y'); L.px(x - 1, y, 'p'); L.px(x + 1, y, 'p'); }
        else { L.px(x - 1, y + 1, 'p'); L.px(x - 1, y + 2, 'y'); L.px(x + 1, y + 1, 'p'); L.px(x + 1, y + 2, 'p'); }
      },
    },
  ],
  stand: {
    hip: [0, -1], lean: 10,
    armF: [26, 10], armB: [2, 14],
    legF: { to: [6, 0] }, legB: { to: [-6, 0] },
    extra: { sway: 0, boulder: 0, bird: [0, 0, 0, 0], fly: [0, 0, 0] },
  },
};

function drawRock(L, cx, cy, r) {
  L.ellipse(cx, cy, r + 0.6, r - 0.4, 's');
  L.px(cx - r, cy + 1, 's'); L.px(cx + r - 1, cy + r - 1, 's');
  L.shade('s', 'S', 'i');
  // moss cap and cracks
  for (let x = -r + 2; x <= r - 2; x++) L.px(cx + x, cy + r - 1 - (Math.abs(x) > r - 3 ? 1 : 0), x % 3 === 0 ? 'l' : 'm');
  L.px(cx - 1, cy, 'D'); L.px(cx, cy - 1, 'D'); L.px(cx + 1, cy - 2, 'D');
  L.px(cx + 2, cy + 1, 'D');
}

function drawBird(L, x, y, flap) {
  // body faces forward (+x)
  L.px(x - 1, y, 'b'); L.px(x, y, 'b'); L.px(x + 1, y, 'r');
  L.px(x - 1, y + 1, 'B'); L.px(x, y + 1, 'b'); L.px(x + 1, y + 1, 'b'); L.px(x + 2, y + 1, 'b');
  L.px(x + 1, y + 2, 'b'); L.px(x + 2, y + 2, 'b');
  L.px(x + 3, y + 1, 'y');
  L.px(x - 2, y + 1, 'B'); L.px(x - 3, y + 2, 'B');
  if (flap === 1) { L.px(x - 1, y + 2, 'B'); L.px(x - 1, y + 3, 'B'); L.px(x, y + 3, 'b'); L.px(x - 2, y + 4, 'B'); }
  else if (flap === 2) { L.px(x - 1, y - 1, 'B'); L.px(x, y - 1, 'B'); L.px(x - 1, y - 2, 'B'); }
  else { L.px(x, y - 1, 'D'); L.px(x - 1, y + 1, 'B'); }
}

// ---------------------------------------------------------------------------
// Animations

const EX0 = { sway: 0, boulder: 0, bird: [0, 0, 0, 0], fly: [0, 0, 0] };
const STAND = {
  hip: [0, -1], lean: 10, head: [0, 0], headFrame: 'idle', headFlip: false, rot: 0, sx: 1, sy: 1,
  armF: [26, 10], armB: [2, 14], legF: { to: [6, 0] }, legB: { to: [-6, 0] },
  extra: { ...EX0 },
};
const AIR = {
  hip: [0, 1], lean: 8, head: [0, 0], headFrame: 'idle', headFlip: false, rot: 0, sx: 1, sy: 1,
  armF: [70, 40], armB: [-40, 40], legF: [30, -40], legB: [-20, -30],
  extra: { ...EX0, sway: 20 },
};
const sw = (v) => ({ extra: { sway: v } });

const anims = {
  // ----------------------------------------------------------- base overrides
  idle: {
    loop: true, dur: 240, step: 6, keys: [
      { t: 0, ...STAND },
      { t: 30, ease: 'io', hip: [0, -2], armF: [28, 13], armB: [0, 17], extra: { sway: 6 } },
      { t: 60, ease: 'io', hip: [0, -1], armF: [26, 10], armB: [2, 14], extra: { sway: 0 } },
      // a songbird drops in from behind...
      { t: 96, extra: { bird: [1, -26, 20, 1] } },
      { t: 114, ease: 'out', extra: { bird: [1, 0, 0, 1] } },
      { t: 116, headFrame: 'happy', extra: { bird: [1, 0, 0, 0] } },
      { t: 132, ease: 'io', hip: [0, -2], head: [0, 1], extra: { sway: 5, bird: [1, 0, 0, 0] } },
      { t: 140, extra: { bird: [1, 2, 0, 0] } },
      { t: 160, ease: 'io', hip: [0, -1], head: [0, 0], extra: { sway: 0, bird: [1, 2, 0, 0] } },
      { t: 176, extra: { bird: [1, 3, 0, 0] } },
      // ...and flits off again
      { t: 182, headFrame: 'idle', extra: { bird: [1, 3, 1, 1] } },
      { t: 206, ease: 'in', extra: { bird: [1, 34, 26, 1] } },
      { t: 208, extra: { bird: [0, 0, 0, 0] } },
      { t: 240, ease: 'io', ...STAND },
    ],
  },
  walk: {
    loop: true, dur: 56, step: 7, keys: [
      { t: 0, ...STAND, lean: 12, hip: [0, -2], legF: { to: [7, 0] }, legB: { to: [-7, 0] }, armF: [-4, 18], armB: [14, 14], extra: { sway: -6 } },
      { t: 14, ease: 'io', hip: [0, 0], legF: { to: [1, 0] }, legB: { to: [0, 4] }, armF: [6, 14], armB: [4, 16], extra: { sway: 4 } },
      { t: 28, ease: 'io', hip: [0, -2], legF: { to: [-7, 0] }, legB: { to: [7, 0] }, armF: [26, 12], armB: [-14, 18], extra: { sway: -6 } },
      { t: 42, ease: 'io', hip: [0, 0], legF: { to: [0, 4] }, legB: { to: [1, 0] }, armF: [10, 14], armB: [-2, 16], extra: { sway: 4 } },
      { t: 56, ease: 'io', hip: [0, -2], legF: { to: [7, 0] }, legB: { to: [-7, 0] }, armF: [-4, 18], armB: [14, 14], extra: { sway: -6 } },
    ],
  },
  run: {
    loop: true, dur: 32, step: 4, keys: [
      { t: 0, ...STAND, lean: 24, hip: [1, -3], legF: { to: [10, 0] }, legB: { to: [-9, 3] }, armF: [-30, 50], armB: [45, 40], extra: { sway: -24 } },
      { t: 8, ease: 'io', hip: [1, 0], legF: { to: [1, 0] }, legB: { to: [-2, 6] }, armF: [10, 40], armB: [10, 40], extra: { sway: -14 } },
      { t: 16, ease: 'io', hip: [1, -3], legF: { to: [-9, 3] }, legB: { to: [10, 0] }, armF: [50, 40], armB: [-30, 50], extra: { sway: -24 } },
      { t: 24, ease: 'io', hip: [1, 0], legF: { to: [-2, 6] }, legB: { to: [1, 0] }, armF: [10, 40], armB: [10, 40], extra: { sway: -14 } },
      { t: 32, ease: 'io', hip: [1, -3], legF: { to: [10, 0] }, legB: { to: [-9, 3] }, armF: [-30, 50], armB: [45, 40], extra: { sway: -24 } },
    ],
  },
  skid: {
    dur: 12, keys: [
      { t: 0, ...STAND, lean: -12, hip: [-2, -3], legF: { to: [10, 0] }, legB: { to: [-3, 0] }, armF: [70, 30], armB: [50, 40], extra: { sway: 20 } },
      { t: 12, ease: 'out', lean: -4, hip: [-1, -2], extra: { sway: 6 } },
    ],
  },
  crouch: {
    dur: 8, keys: [
      { t: 0, ...STAND },
      { t: 8, ease: 'out', hip: [0, -6], lean: 22, armF: [30, 30], armB: [10, 40], head: [1, -1], legF: { to: [8, 0] }, legB: { to: [-8, 0] }, extra: { sway: 4 } },
    ],
  },
  jumpsquat: {
    dur: 6, keys: [
      { t: 0, ...STAND },
      { t: 6, ease: 'out', hip: [0, -6], lean: 20, armF: [-20, 30], armB: [-30, 30], sx: 1.08, sy: 0.92, legF: { to: [7, 0] }, legB: { to: [-7, 0] } },
    ],
  },
  jump: {
    loop: true, dur: 16, step: 8, keys: [
      { t: 0, ...AIR, lean: 4, armF: [92, 34], armB: [-128, -20], legF: [60, -90], legB: [10, -60], extra: { sway: 30 } },
      { t: 8, armF: [96, 32], armB: [-132, -18], legF: [56, -86], extra: { sway: 34 } },
      { t: 16, armF: [92, 34], armB: [-128, -20], legF: [60, -90], extra: { sway: 30 } },
    ],
  },
  fall: {
    loop: true, dur: 16, step: 8, keys: [
      { t: 0, ...AIR, lean: 2, armF: [76, 54], armB: [-96, -30], legF: [20, -20], legB: [-15, -15], extra: { sway: -10 } },
      { t: 8, armF: [80, 52], armB: [-102, -28], legF: [16, -16], extra: { sway: -14 } },
      { t: 16, armF: [76, 54], armB: [-96, -30], legF: [20, -20], extra: { sway: -10 } },
    ],
  },
  djump: {
    dur: 20, keys: [
      { t: 0, ...AIR, hip: [0, 2], lean: 14, armF: [40, 30], armB: [30, 30], legF: [60, -100], legB: [40, -90], sx: 0.94, sy: 1.08, extra: { sway: 40 } },
      { t: 8, ease: 'out', armF: [100, 40], armB: [-160, -10], legF: [30, -40], legB: [-20, -30], lean: 4, sx: 1, sy: 1, extra: { sway: 20 } },
      { t: 20, armF: [92, 34], armB: [-128, -20], legF: [60, -90], legB: [10, -60] },
    ],
  },
  land: {
    dur: 10, keys: [
      { t: 0, ...STAND, hip: [0, -6], lean: 22, armF: [40, 30], armB: [20, 30], sx: 1.12, sy: 0.88, legF: { to: [8, 0] }, legB: { to: [-8, 0] }, extra: { sway: -20 } },
      { t: 10, ease: 'out', ...STAND },
    ],
  },
  hurt: {
    dur: 14, keys: [
      { t: 0, ...STAND, headFrame: 'hurt', lean: -16, hip: [-2, -1], head: [-1, 1], armF: [70, 50], armB: [-60, -20], legF: { to: [8, 0] }, legB: { to: [-8, 0] }, extra: { sway: 30 } },
      { t: 14, ease: 'out', lean: -8, hip: [-1, -1], armF: [50, 40], extra: { sway: 10 } },
    ],
  },
  hurt2: {
    dur: 14, keys: [
      { t: 0, ...STAND, headFrame: 'hurt', lean: 26, hip: [1, -4], head: [1, -1], armF: [-10, 20], armB: [-30, 20], extra: { sway: -20 } },
      { t: 14, ease: 'out', lean: 18, hip: [0, -3], extra: { sway: -5 } },
    ],
  },
  tumble: {
    loop: true, dur: 36, step: 3, keys: [
      { t: 0, ...AIR, headFrame: 'hurt', armF: [140, 30], armB: [-130, -30], legF: [50, -60], legB: [-30, -40], rot: 0, extra: { sway: 40 } },
      { t: 36, rot: -360 },
    ],
  },
  shield: {
    dur: 6, keys: [
      { t: 0, ...STAND },
      { t: 6, ease: 'out', headFrame: 'atk', hip: [0, -3], lean: 16, head: [0, -1], armF: [40, 115], armB: [60, 105], legF: { to: [8, 0] }, legB: { to: [-8, 0] } },
    ],
  },
  roll: {
    dur: 24, keys: [
      { t: 0, ...STAND, hip: [0, -6], lean: 30, legF: [85, -130], legB: [70, -125], armF: [70, 100], armB: [50, 100], rot: 0, pivot: [0, 14], headFrame: 'atk', extra: { sway: 40 } },
      { t: 18, rot: 360 },
      { t: 24, rot: 360, hip: [0, -3], legF: { to: [6, 0] }, legB: { to: [-6, 0] }, lean: 16, armF: [26, 10], armB: [2, 14] },
    ],
  },
  spotdodge: {
    dur: 22, keys: [
      { t: 0, ...STAND },
      { t: 4, ease: 'out', hip: [0, -8], lean: 40, head: [1, -2], armF: [40, 110], armB: [30, 110], legF: { to: [8, 0] }, legB: { to: [-8, 0] }, headFrame: 'sleep', sx: 1.06, sy: 0.92 },
      { t: 16, hip: [0, -8] },
      { t: 22, ease: 'io', ...STAND },
    ],
  },
  airdodge: {
    dur: 26, keys: [
      { t: 0, ...AIR, lean: 30, legF: [80, -120], legB: [60, -110], armF: [70, 110], armB: [50, 110], headFrame: 'sleep' },
      { t: 20, lean: 34 },
      { t: 26, ease: 'out', ...AIR },
    ],
  },
  ledge: {
    loop: true, dur: 48, step: 12, keys: [
      { t: 0, ...STAND, lean: 4, hip: [0, 0], armF: [172, 6], armB: [164, 10], legF: [14, -22], legB: [-6, -14], head: [0, -1], extra: { sway: 0 } },
      { t: 24, ease: 'io', legF: [8, -16], legB: [-12, -10], extra: { sway: 6 } },
      { t: 48, ease: 'io', legF: [14, -22], legB: [-6, -14], extra: { sway: 0 } },
    ],
  },
  ledgeup: {
    dur: 24, keys: [
      { t: 0, ...STAND, lean: 4, hip: [0, 0], armF: [172, 6], armB: [164, 10], legF: [14, -22], legB: [-6, -14] },
      { t: 11, ease: 'in', lean: 24, armF: [120, 60], armB: [110, 60], legF: [70, -100], legB: [30, -60] },
      { t: 12, ease: 'step', hip: [0, -6], lean: 26, legF: { to: [6, 0] }, legB: { to: [-6, 0] }, armF: [30, 30], armB: [10, 30] },
      { t: 24, ease: 'out', ...STAND },
    ],
  },
  grab: {
    dur: 40, keys: [
      { t: 0, ...STAND },
      { t: 5, ease: 'out', lean: 2, armF: [50, 60], armB: [40, 70], headFrame: 'atk' },
      { t: 9, ease: 'in', lean: 24, hip: [3, -3], armF: [88, 4], armB: [82, 8], legF: { to: [10, 0] } },
      { t: 14, lean: 26 },
      { t: 40, ease: 'io', ...STAND },
    ],
  },
  grabhold: {
    loop: true, dur: 24, step: 12, keys: [
      { t: 0, ...STAND, lean: 14, hip: [1, -2], armF: [80, 20], armB: [70, 26], headFrame: 'atk' },
      { t: 12, armF: [78, 22], armB: [68, 28] },
      { t: 24, armF: [80, 20], armB: [70, 26] },
    ],
  },
  grabbed: {
    loop: true, dur: 16, step: 8, keys: [
      { t: 0, ...AIR, headFrame: 'hurt', lean: -8, armF: [30, 20], armB: [-40, 10], legF: [18, -30], legB: [-12, -22] },
      { t: 8, legF: [10, -20], legB: [-18, -30] },
      { t: 16, legF: [18, -30], legB: [-12, -22] },
    ],
  },
  // Throws: lifted overhead and slammed.
  throwf: {
    dur: 38, keys: [
      { t: 0, ...STAND, lean: 14, hip: [1, -2], armF: [80, 20], armB: [70, 26], headFrame: 'atk' },
      { t: 10, ease: 'out', lean: -14, hip: [-2, 0], armF: [178, 10], armB: [172, 14], extra: { sway: 20 } },
      { t: 15, ease: 'in', lean: 30, hip: [4, -5], armF: [60, 10], armB: [54, 14], legF: { to: [11, 0] }, sx: 1.06, sy: 0.94, extra: { sway: -30 } },
      { t: 24, sx: 1, sy: 1 },
      { t: 38, ease: 'io', ...STAND },
    ],
  },
  throwb: {
    dur: 40, keys: [
      { t: 0, ...STAND, lean: 14, hip: [1, -2], armF: [80, 20], armB: [70, 26], headFrame: 'atk' },
      { t: 8, ease: 'out', lean: 22, armF: [60, 30], armB: [50, 30], hip: [2, -4] },
      { t: 14, ease: 'in', lean: -6, armF: [178, 6], armB: [172, 8], hip: [0, 0], headFlip: true },
      { t: 18, ease: 'in', lean: -24, armF: [250, 10], armB: [244, 12], hip: [-3, -3], extra: { sway: 30 } },
      { t: 28, lean: -20 },
      { t: 40, ease: 'io', ...STAND },
    ],
  },
  throwu: {
    dur: 38, keys: [
      { t: 0, ...STAND, lean: 14, hip: [1, -2], armF: [80, 20], armB: [70, 26], headFrame: 'atk' },
      { t: 8, ease: 'out', hip: [0, -7], lean: 24, armF: [40, 20], armB: [34, 24] },
      { t: 13, ease: 'in', hip: [0, 2], lean: -6, armF: [176, 4], armB: [170, 6], sx: 0.94, sy: 1.08, extra: { sway: 30 } },
      { t: 22, sx: 1, sy: 1 },
      { t: 38, ease: 'io', ...STAND },
    ],
  },
  throwd: {
    dur: 40, keys: [
      { t: 0, ...STAND, lean: 14, hip: [1, -2], armF: [80, 20], armB: [70, 26], headFrame: 'atk' },
      { t: 8, ease: 'out', lean: -10, armF: [170, 20], armB: [160, 24], hip: [0, 1] },
      { t: 14, ease: 'in', lean: 40, hip: [3, -8], armF: [40, 10], armB: [34, 14], sx: 1.1, sy: 0.9, legF: { to: [9, 0] }, legB: { to: [-8, 0] }, extra: { sway: -30 } },
      { t: 24, sx: 1, sy: 1 },
      { t: 40, ease: 'io', ...STAND },
    ],
  },
  helpless: {
    loop: true, dur: 16, step: 8, keys: [
      { t: 0, ...AIR, headFrame: 'hurt', armF: [100, 40], armB: [-150, 20], legF: [15, -20], legB: [-15, -20], extra: { sway: 40 } },
      { t: 8, armF: [106, 44], armB: [-158, 24], extra: { sway: 46 } },
      { t: 16, armF: [100, 40], armB: [-150, 20], extra: { sway: 40 } },
    ],
  },
  dizzy: {
    loop: true, dur: 60, step: 6, keys: [
      { t: 0, ...STAND, headFrame: 'hurt', lean: -6, hip: [-1, -3], armF: [6, 10], armB: [-6, 10], head: [-1, -1] },
      { t: 30, ease: 'io', lean: 22, hip: [1, -3], head: [1, -1], extra: { sway: -12 } },
      { t: 60, ease: 'io', lean: -6, hip: [-1, -3], head: [-1, -1], extra: { sway: 0 } },
    ],
  },
  win: {
    loop: true, dur: 96, step: 6, keys: [
      { t: 0, ...STAND, headFrame: 'happy', lean: 0, hip: [0, 0], armF: [100, 40], armB: [-10, 20], extra: { fly: [1, 30, 50] } },
      { t: 24, ease: 'io', armF: [104, 36], extra: { fly: [1, 22, 40] } },
      { t: 48, ease: 'io', armF: [100, 40], hip: [0, -1], extra: { fly: [1, 19, 32], sway: 6 } },
      { t: 72, ease: 'io', extra: { fly: [1, 26, 44], sway: 0 } },
      { t: 96, ease: 'io', armF: [100, 40], hip: [0, 0], extra: { fly: [1, 30, 50] } },
    ],
  },
  lose: {
    loop: true, dur: 48, step: 8, keys: [
      { t: 0, ...STAND, headFrame: 'sleep', lean: 26, hip: [0, -5], head: [1, -2], armF: [0, 10], armB: [-4, 10], legF: { to: [8, 0] }, legB: { to: [-8, 0] }, extra: { sway: -6 } },
      { t: 24, ease: 'io', hip: [0, -6], extra: { sway: -2 } },
      { t: 48, ease: 'io', hip: [0, -5], extra: { sway: -6 } },
    ],
  },
  // Taunt: pats the moss on his shoulder, a flower bobs happily.
  taunt: {
    dur: 72, keys: [
      { t: 0, ...STAND },
      { t: 10, ease: 'io', headFrame: 'happy', lean: 2, armF: [150, 110], head: [-1, 0] },
      { t: 18, armF: [146, 118], extra: { sway: 10 } },
      { t: 24, armF: [152, 108], extra: { sway: -6 } },
      { t: 30, armF: [146, 118], extra: { sway: 10 } },
      { t: 36, armF: [152, 108], extra: { sway: -6 } },
      { t: 42, armF: [146, 118], extra: { sway: 10 } },
      { t: 56, ease: 'io', armF: [150, 110], extra: { sway: 0 } },
      { t: 72, ease: 'io', ...STAND },
    ],
  },
  // Entrance: a mossy boulder that unfolds and wakes up.
  entrance: {
    dur: 60, keys: [
      { t: 0, ...STAND, headFrame: 'sleep', hip: [0, -9], lean: 60, head: [2, -3], armF: [20, 110], armB: [10, 110], legF: { to: [5, 0] }, legB: { to: [-5, 0] }, extra: { sway: 0 } },
      { t: 20, hip: [0, -9] },
      { t: 36, ease: 'io', hip: [0, -2], lean: 4, head: [0, 0], armF: [60, 60], armB: [-40, 40], sx: 0.96, sy: 1.05 },
      { t: 40, headFrame: 'idle', sx: 1, sy: 1 },
      { t: 60, ease: 'io', ...STAND },
    ],
  },
};


// Attack animations. Big bodies sell weight with long anticipation, a
// 2-3 frame strike and a held follow-through before an 'io' recovery.
const attackAnims = {
  // --- ground normals
  jab: {
    dur: 22, keys: [
      { t: 0, ...STAND },
      { t: 4, ease: 'out', headFrame: 'atk', lean: 4, hip: [-1, -1], armF: [-20, 70], armB: [20, 20] },
      { t: 6, ease: 'in', lean: 20, hip: [2, -2], armF: [82, 4], armB: [-10, 20], legF: { to: [9, 0] }, extra: { sway: -10 } },
      { t: 11, armF: [86, 4] },
      { t: 22, ease: 'io', ...STAND },
    ],
  },
  jab2: {
    dur: 32, keys: [
      { t: 0, ...STAND, headFrame: 'atk', lean: 20, hip: [2, -2], armF: [86, 4], legF: { to: [9, 0] } },
      { t: 5, ease: 'out', lean: -6, hip: [0, 0], armF: [170, 30], armB: [-40, 30], extra: { sway: 16 } },
      { t: 9, ease: 'in', lean: 26, hip: [3, -4], armF: [62, 8], armB: [10, 20], sx: 1.05, sy: 0.95, extra: { sway: -20 } },
      { t: 12, armF: [52, 8], sx: 1, sy: 1 },
      { t: 18, armF: [50, 10] },
      { t: 32, ease: 'io', ...STAND },
    ],
  },
  ftilt: {
    dur: 36, keys: [
      { t: 0, ...STAND },
      { t: 7, ease: 'out', headFrame: 'atk', lean: -4, hip: [-3, 0], armF: [-50, 80], armB: [40, 30], legB: { to: [-8, 0] }, extra: { sway: 14 } },
      { t: 10, ease: 'in', lean: 26, hip: [4, -3], armF: [88, 0], armB: [-30, 30], legF: { to: [12, 0] }, legB: { to: [-8, 0] }, extra: { sway: -24 } },
      { t: 14, armF: [90, 0], lean: 28 },
      { t: 22, lean: 24 },
      { t: 36, ease: 'io', ...STAND },
    ],
  },
  utilt: {
    dur: 36, keys: [
      { t: 0, ...STAND },
      { t: 6, ease: 'out', headFrame: 'atk', lean: 22, hip: [0, -4], armF: [40, 70], armB: [-20, 20] },
      { t: 9, ease: 'in', lean: 2, hip: [0, 0], armF: [140, 10], extra: { sway: 16 } },
      { t: 12, armF: [196, 10], lean: -10 },
      { t: 15, armF: [212, 12], lean: -12 },
      { t: 22, armF: [214, 12] },
      { t: 36, ease: 'io', ...STAND },
    ],
  },
  dtilt: {
    dur: 32, keys: [
      { t: 0, ...STAND, hip: [0, -5], lean: 24, armF: [20, 40], armB: [10, 40], legF: { to: [8, 0] }, legB: { to: [-8, 0] } },
      { t: 6, ease: 'out', headFrame: 'atk', armF: [-20, 60], lean: 20 },
      { t: 9, ease: 'in', armF: [52, 24], lean: 34, hip: [3, -8], legF: { to: [11, 0] }, extra: { sway: -16 } },
      { t: 13, armF: [70, 16] },
      { t: 18, armF: [72, 16] },
      { t: 32, ease: 'io', ...STAND },
    ],
  },
  dash: {
    dur: 44, keys: [
      { t: 0, ...STAND, lean: 22, hip: [1, -3], armF: [-30, 50], armB: [30, 30], legF: { to: [9, 0] }, legB: { to: [-9, 2] } },
      { t: 6, ease: 'out', headFrame: 'atk', lean: 10, hip: [-1, -2], armF: [20, 110], armB: [-40, 40], extra: { sway: 10 } },
      { t: 9, ease: 'in', lean: 38, hip: [6, -4], armF: [40, 120], armB: [-60, 30], legF: { to: [13, 0] }, legB: { to: [-10, 3] }, extra: { sway: -30 } },
      { t: 20, lean: 34, hip: [5, -4] },
      { t: 28, lean: 26, legB: { to: [-6, 0] } },
      { t: 44, ease: 'io', ...STAND },
    ],
  },

  // --- strong attacks
  // Hill-Splitter: both fists raised overhead and brought down like a landslide.
  fstrong: {
    dur: 60, keys: [
      { t: 0, ...STAND },
      { t: 10, ease: 'out', headFrame: 'atk', lean: -16, hip: [-3, 1], armF: [176, 30], armB: [166, 36], legF: { to: [9, 0] }, legB: { to: [-8, 0] }, extra: { sway: 24 } },
      { t: 15, lean: -12, armF: [168, 26], armB: [160, 30] },
      { t: 18, ease: 'in', lean: 32, hip: [5, -5], armF: [78, 6], armB: [72, 10], legF: { to: [13, 0] }, sx: 1.06, sy: 0.94, extra: { sway: -30 } },
      { t: 21, armF: [56, 6], armB: [52, 10], lean: 36, sx: 1, sy: 1 },
      { t: 34, lean: 34 },
      { t: 60, ease: 'io', ...STAND },
    ],
  },
  // Uprooting: scoops low with both fists and heaves them skyward.
  ustrong: {
    dur: 56, keys: [
      { t: 0, ...STAND },
      { t: 8, ease: 'out', headFrame: 'atk', hip: [0, -8], lean: 30, armF: [12, 20], armB: [6, 24], legF: { to: [8, 0] }, legB: { to: [-8, 0] }, sx: 1.06, sy: 0.94, extra: { sway: -10 } },
      { t: 14, ease: 'in', hip: [0, 0], lean: 4, armF: [120, 10], armB: [112, 14], sx: 1, sy: 1 },
      { t: 17, hip: [0, 2], lean: -10, armF: [178, 4], armB: [172, 8], sx: 0.95, sy: 1.06, extra: { sway: 30 } },
      { t: 20, armF: [186, 4], armB: [180, 6], sx: 1, sy: 1 },
      { t: 32, armF: [184, 4] },
      { t: 56, ease: 'io', ...STAND },
    ],
  },
  // Fault Line: pounds the ground on both sides at once.
  dstrong: {
    dur: 58, keys: [
      { t: 0, ...STAND },
      { t: 9, ease: 'out', headFrame: 'atk', hip: [0, 1], lean: 0, armF: [168, 20], armB: [-168, -20], extra: { sway: 20 } },
      { t: 15, hip: [0, 2], armF: [174, 14], armB: [-174, -14] },
      { t: 18, ease: 'in', hip: [0, -7], lean: 8, armF: [56, 24], armB: [-56, -24], legF: { to: [9, 0] }, legB: { to: [-9, 0] }, sx: 1.08, sy: 0.92, extra: { sway: -20 } },
      { t: 21, armF: [50, 28], armB: [-50, -28], sx: 1, sy: 1 },
      { t: 36, hip: [0, -6] },
      { t: 58, ease: 'io', ...STAND },
    ],
  },

  // --- aerials
  // Rockfall Roll: curls into a boulder and tumbles.
  nair: {
    dur: 40, keys: [
      { t: 0, ...AIR },
      { t: 5, ease: 'out', headFrame: 'atk', lean: 30, legF: [80, -120], legB: [70, -120], armF: [90, 100], armB: [70, 100], rot: 0 },
      { t: 26, rot: 360 },
      { t: 40, ease: 'io', ...AIR, rot: 360 },
    ],
  },
  fair: {
    dur: 46, keys: [
      { t: 0, ...AIR },
      { t: 9, ease: 'out', headFrame: 'atk', lean: -14, armF: [190, 24], armB: [176, 30], legF: [40, -60], extra: { sway: 40 } },
      { t: 14, ease: 'in', lean: 22, armF: [86, 8], armB: [76, 12] },
      { t: 17, lean: 28, armF: [40, 8], armB: [34, 12], extra: { sway: -20 } },
      { t: 28, armF: [34, 8] },
      { t: 46, ease: 'io', ...AIR },
    ],
  },
  bair: {
    dur: 38, keys: [
      { t: 0, ...AIR },
      { t: 6, ease: 'out', headFrame: 'atk', headFlip: true, lean: 16, armB: [-10, 100], armF: [60, 60] },
      { t: 10, ease: 'in', lean: -18, armB: [-96, -4], armF: [100, 30], legF: [50, -50], legB: [-50, -20], extra: { sway: 40 } },
      { t: 16, armB: [-100, -2] },
      { t: 26, headFlip: false },
      { t: 38, ease: 'io', ...AIR },
    ],
  },
  uair: {
    dur: 36, keys: [
      { t: 0, ...AIR },
      { t: 6, ease: 'out', headFrame: 'atk', armF: [110, 40], armB: [-110, -40], lean: 4 },
      { t: 10, ease: 'in', armF: [172, 2], armB: [-186, 2], lean: -4, extra: { sway: 40 } },
      { t: 16, armF: [174, 2], armB: [-186, 2] },
      { t: 36, ease: 'io', ...AIR },
    ],
  },
  dair: {
    dur: 50, keys: [
      { t: 0, ...AIR },
      { t: 9, ease: 'out', headFrame: 'atk', lean: -8, armF: [170, 30], armB: [164, 34], legF: [60, -90], legB: [40, -80], extra: { sway: 40 } },
      { t: 15, ease: 'in', lean: 16, hip: [0, -5], armF: [6, 0], armB: [0, 4], legF: [50, -70], legB: [30, -60], sy: 1.06, sx: 0.95 },
      { t: 18, sx: 1, sy: 1 },
      { t: 32, armF: [8, 0] },
      { t: 50, ease: 'io', ...AIR },
    ],
  },

  // --- specials
  // Boulder Heave: tear a boulder out of the hillside and lob it.
  nspecial: {
    dur: 58, keys: [
      { t: 0, ...STAND },
      { t: 9, ease: 'out', headFrame: 'atk', hip: [0, -8], lean: 40, armF: [14, 10], armB: [8, 14], legF: { to: [9, 0] }, legB: { to: [-9, 0] } },
      { t: 13, hip: [0, -9], lean: 42, armF: [10, 8], armB: [4, 12], extra: { boulder: 2 } },
      { t: 22, ease: 'io', hip: [0, 0], lean: -6, armF: [172, 22], armB: [166, 26], extra: { boulder: 6, sway: 20 } },
      { t: 27, lean: -14, armF: [190, 26], armB: [184, 30] },
      { t: 28, extra: { boulder: 6 } },
      { t: 30, ease: 'in', lean: 26, hip: [4, -3], armF: [104, 10], armB: [96, 14], legF: { to: [12, 0] }, extra: { boulder: 0, sway: -24 } },
      { t: 40, armF: [100, 12] },
      { t: 58, ease: 'io', ...STAND },
    ],
  },
  nspecialAir: {
    dur: 46, keys: [
      { t: 0, ...AIR },
      { t: 6, ease: 'out', headFrame: 'atk', armF: [160, 20], armB: [150, 26], lean: -6, extra: { boulder: 5, sway: 30 } },
      { t: 14, lean: -12, armF: [178, 26], armB: [170, 30], extra: { boulder: 5 } },
      { t: 18, ease: 'in', lean: 26, armF: [64, 10], armB: [58, 12], extra: { boulder: 0, sway: -20 } },
      { t: 28, armF: [60, 10] },
      { t: 46, ease: 'io', ...AIR },
    ],
  },
  // Landslide: an armoured shoulder charge.
  sspecial: {
    dur: 76, keys: [
      { t: 0, ...STAND },
      { t: 10, ease: 'out', headFrame: 'atk', lean: -8, hip: [-3, -2], armF: [-40, 70], armB: [-50, 50], legF: { to: [8, 0] }, legB: { to: [-7, 0] }, extra: { sway: 20 } },
      { t: 13, ease: 'in', lean: 40, hip: [5, -5], armF: [30, 125], armB: [-60, 40], legF: { to: [11, 1] }, legB: { to: [-11, 3] }, extra: { sway: -40 } },
      { t: 19, legF: { to: [-3, 4] }, legB: { to: [10, 0] }, hip: [5, -3] },
      { t: 25, legF: { to: [11, 1] }, legB: { to: [-11, 3] }, hip: [5, -5] },
      { t: 31, legF: { to: [-3, 4] }, legB: { to: [10, 0] }, hip: [5, -3] },
      { t: 37, legF: { to: [11, 1] }, legB: { to: [-11, 3] }, hip: [5, -5] },
      { t: 43, ease: 'out', lean: 18, hip: [1, -7], armF: [60, 60], armB: [20, 40], legF: { to: [13, 0] }, legB: { to: [-8, 0] }, extra: { sway: 10 } },
      { t: 58, lean: 16, hip: [0, -6] },
      { t: 76, ease: 'io', ...STAND },
    ],
  },
  // Upheaval: a stone pillar erupts beneath him.
  uspecial: {
    dur: 52, keys: [
      { t: 0, ...STAND, headFrame: 'atk', hip: [0, -6], lean: 24, armF: [-20, 40], armB: [-30, 40], legF: { to: [8, 0] }, legB: { to: [-8, 0] }, sx: 1.08, sy: 0.92 },
      { t: 8, hip: [0, -8], sx: 1.1, sy: 0.9 },
      { t: 10, ease: 'in', hip: [0, 2], lean: -2, armF: [168, 8], armB: [160, 12], legF: [10, -10], legB: [-10, -14], sx: 0.92, sy: 1.1, extra: { sway: 50 } },
      { t: 18, sx: 1, sy: 1 },
      { t: 30, armF: [176, 4], armB: [170, 6] },
      { t: 52, ease: 'io', ...AIR, headFrame: 'hurt' },
    ],
  },
  // Tremor: stamp the ground and send a shockwave rolling both ways.
  dspecial: {
    dur: 54, keys: [
      { t: 0, ...STAND },
      { t: 9, ease: 'out', headFrame: 'atk', lean: -8, hip: [-1, 2], legF: [80, -70], armF: [70, 60], armB: [-70, 40], extra: { sway: 16 } },
      { t: 15, hip: [-1, 3], legF: [90, -80], armF: [80, 60] },
      { t: 18, ease: 'in', hip: [1, -6], lean: 16, legF: { to: [9, 0] }, armF: [20, 40], armB: [-20, 40], sx: 1.1, sy: 0.9, extra: { sway: -30 } },
      { t: 24, sx: 1, sy: 1 },
      { t: 36, hip: [0, -5] },
      { t: 54, ease: 'io', ...STAND },
    ],
  },
  dspecialAir: {
    dur: 70, keys: [
      { t: 0, ...AIR },
      { t: 7, ease: 'out', headFrame: 'atk', hip: [0, 3], lean: -6, legF: [70, -100], legB: [50, -90], armF: [150, 30], armB: [-150, -30], extra: { sway: 20 } },
      { t: 11, ease: 'in', hip: [0, 0], lean: 6, legF: [8, 0], legB: [-8, 0], armF: [130, 30], armB: [-130, -30], sx: 0.94, sy: 1.08, extra: { sway: 60 } },
      { t: 70, sx: 0.94, sy: 1.08 },
    ],
  },
  dspecialLand: {
    dur: 34, keys: [
      { t: 0, ...STAND, headFrame: 'atk', hip: [0, -8], lean: 18, armF: [60, 30], armB: [-50, 20], legF: { to: [9, 0] }, legB: { to: [-9, 0] }, sx: 1.14, sy: 0.86, extra: { sway: -40 } },
      { t: 8, ease: 'out', sx: 1, sy: 1 },
      { t: 34, ease: 'io', ...STAND },
    ],
  },
};
Object.assign(anims, attackAnims);

// ---------------------------------------------------------------------------
// Core Heat

const HEAT_PER_PCT = 1.6;    // gauge gained per % taken (≈ 62 % to fill)
const STRONG_HEAT = 10;      // gauge gained when a strong attack lands
const ERUPT_MULT = 1.25;

function addHeat(f, w, n) {
  const d = f.data;
  if (!d || d.hot || !(n > 0)) return;
  d.heat = Math.min(100, (d.heat || 0) + n);
  if (d.heat >= 100) {
    d.hot = true; d.heat = 100;
    f.flash = 14;
    f.sfx('buff', 0.8);
    f.fx('mossback:flare', { x: -1, y: 26 });
    if (w) w.emit({ type: 'shake', amt: 2 });
  }
}

// Strong attacks remember whether they started hot.
function strongStart(f) { f.moveData.erupt = !!(f.data && f.data.hot); f.moveData.boosted = []; f.moveData.burstMemo = new Set(); }

// The eruption itself: a fire burst at (x, y) pose space. Consumes the heat.
function erupt(f, w, x, y, r) {
  const md = f.moveData;
  if (!md || !md.erupt || md.erupted) return;
  md.erupted = true;
  f.data.hot = false; f.data.heat = 0;
  // the burst shares a memo with the fist so it never overrides the fist's (boosted) launch
  md.burstMemo = md.burstMemo || new Set();
  w.burst(f, { x: f.x + f.facing * x, y: f.y - y, r, dmg: 6, angle: 55, bkb: 3.4, kbg: 3.0, element: 'fire', memo: md.burstMemo });
  f.fx('mossback:erupt', { x, y });
  f.sfx('explode', 1);
  w.emit({ type: 'shake', amt: 6 });
  f.flash = 6;
}

function strongHit(f, t, hb, w) {
  if (!t) return;
  const md = f.moveData || {};
  if (md.burstMemo) md.burstMemo.add(t.id);
  if (md.erupted && md.boosted && !md.boosted.includes(t.id)) {
    md.boosted.push(t.id);
    const base = typeof hb.dmg === 'number' ? hb.dmg : 10;
    const extra = base * (ERUPT_MULT - 1) * (f.chargeMult || 1) * (f.dmgRatio || 1);
    t.pct += extra; t.tally.taken += extra; f.tally.dealt += extra;
    if (t.state === 'hitstun') {
      t.kbx *= ERUPT_MULT; t.kby *= ERUPT_MULT; t.launchK *= ERUPT_MULT;
      t.hitstun = Math.round(t.hitstun * 1.2);
    }
  }
  addHeat(f, w, STRONG_HEAT);
}

// ---------------------------------------------------------------------------
// Moves

const STONE = { element: 'stone' };
const strong = (extra) => ({ onStart: strongStart, onHit: strongHit, ...extra });

const moves = {
  jab: {
    anim: 'jab', total: 22, sfx: { 4: 'swingM' }, next: { from: 10, move: 'jab2' },
    hitboxes: [
      { start: 6, end: 8, at: 'handF', r: 7, dmg: 4, angle: 70, bkb: 1.8, kbg: 0.5, ...STONE },
      { start: 6, end: 8, at: 'elF', r: 5, dmg: 4, angle: 70, bkb: 1.8, kbg: 0.5, ...STONE },
    ],
  },
  jab2: {
    anim: 'jab2', total: 32, sfx: { 7: 'swingL' },
    events: { 10: (f) => f.fx('dust', { x: 18, y: 0 }) },
    hitboxes: [
      { start: 8, end: 11, at: 'handF', r: 8, dmg: 7, angle: 55, bkb: 3.0, kbg: 2.0, ...STONE },
      { start: 8, end: 11, at: 'elF', r: 6, dmg: 6, angle: 55, bkb: 2.9, kbg: 1.9, ...STONE },
    ],
  },
  ftilt: {
    anim: 'ftilt', total: 36, sfx: { 8: 'swingL' },
    hitboxes: [
      { start: 10, end: 13, at: 'handF', r: 8, dmg: 11, angle: 36, bkb: 2.9, kbg: 2.5, ...STONE },
      { start: 10, end: 13, at: 'elF', r: 7, dmg: 9, angle: 36, bkb: 2.8, kbg: 2.3, ...STONE },
    ],
  },
  utilt: {
    anim: 'utilt', total: 36, sfx: { 8: 'swingL' },
    hitboxes: [
      { start: 9, end: 15, at: 'handF', r: 9, dmg: 10, angle: 88, bkb: 3.0, kbg: 2.3, ...STONE },
      { start: 9, end: 12, at: 'elF', r: 7, dmg: 8, angle: 92, bkb: 2.9, kbg: 2.1, ...STONE },
    ],
  },
  dtilt: {
    anim: 'dtilt', total: 32, sfx: { 7: 'swingM' },
    events: { 10: (f) => f.fx('dust', { x: 20, y: 0 }) },
    hitboxes: [
      { start: 9, end: 13, at: 'handF', r: 8, dmg: 9, angle: 22, bkb: 2.8, kbg: 1.9, ...STONE },
      { start: 9, end: 13, at: 'elF', r: 6, dmg: 8, angle: 22, bkb: 2.7, kbg: 1.8, ...STONE },
    ],
  },
  dash: {
    anim: 'dash', total: 44, sfx: { 8: 'swingL' }, friction: 0.45,
    vel: [{ f: 1, vx: 2.4 }, { from: 9, to: 18, vx: 3.0 }],
    armor: [{ start: 9, end: 16, heavy: 4 }],
    onFrame: (f, w, t) => { if (t >= 9 && t <= 18 && t % 4 === 1) f.fx('dust', { x: -6, y: 0 }); },
    hitboxes: [
      { start: 9, end: 17, at: 'shF', r: 10, dmg: 12, angle: 42, bkb: 3.0, kbg: 2.3, ...STONE },
      { start: 9, end: 17, at: 'chest', r: 9, dmg: 11, angle: 42, bkb: 3.0, kbg: 2.2, ...STONE },
    ],
  },

  fstrong: strong({
    anim: 'fstrong', total: 60, charge: { frame: 10, max: 60, mult: 0.4 }, sfx: { 16: 'swingL' },
    armor: [{ start: 6, end: 17, heavy: 6 }],
    events: {
      18: (f, w) => { erupt(f, w, 26, 10, 20); },
      20: (f, w) => { f.fx('dustLand', { x: 28, y: 0 }); f.fx('rocks', { x: 26, y: 2 }); w.emit({ type: 'shake', amt: 3 }); },
    },
    hitboxes: [
      { start: 18, end: 21, at: 'handF', r: 10, dmg: 19, angle: 40, bkb: 3.4, kbg: 6.4, ...STONE },
      { start: 18, end: 21, at: 'elF', r: 8, dmg: 16, angle: 40, bkb: 3.3, kbg: 5.6, ...STONE },
    ],
  }),
  ustrong: strong({
    anim: 'ustrong', total: 56, charge: { frame: 8, max: 60, mult: 0.4 }, sfx: { 13: 'swingL' },
    armor: [{ start: 9, end: 15, heavy: 5 }],
    events: { 14: (f, w) => { erupt(f, w, 10, 40, 20); } },
    hitboxes: [
      { start: 14, end: 16, at: 'handF', r: 11, dmg: 16, angle: 86, bkb: 3.2, kbg: 6.0, ...STONE },
      { start: 17, end: 21, at: 'handF', r: 11, dmg: 17, angle: 90, bkb: 3.3, kbg: 6.2, ...STONE },
      { start: 14, end: 21, at: 'elF', r: 8, dmg: 14, angle: 88, bkb: 3.2, kbg: 5.4, ...STONE },
    ],
  }),
  dstrong: strong({
    anim: 'dstrong', total: 58, charge: { frame: 9, max: 60, mult: 0.4 }, sfx: { 15: 'swingL' },
    armor: [{ start: 5, end: 16, heavy: 6 }],
    events: {
      18: (f, w) => {
        erupt(f, w, 0, 6, 30);
        f.fx('dustLand', { x: 20, y: 0 }); f.fx('dustLand', { x: -20, y: 0 });
        f.fx('rocks', { x: 20, y: 2 }); f.fx('rocks', { x: -20, y: 2 });
        f.sfx('thud', 0.9); w.emit({ type: 'shake', amt: 4 });
      },
    },
    hitboxes: [
      { start: 18, end: 21, at: 'handF', r: 10, dmg: 16, angle: 32, bkb: 3.3, kbg: 6.0, ...STONE },
      { start: 18, end: 21, at: 'handB', r: 10, dmg: 16, angle: 148, bkb: 3.3, kbg: 6.0, ...STONE },
      { start: 18, end: 20, x: 0, y: 4, r: 9, dmg: 12, angle: 80, bkb: 3.2, kbg: 4.0, ...STONE },
    ],
  }),

  nair: {
    anim: 'nair', total: 40, landLag: 11, autocancel: [4, 32], sfx: { 6: 'whoosh' },
    hitboxes: [
      { start: 6, end: 10, at: 'chest', r: 14, dmg: 11, angle: 45, bkb: 2.9, kbg: 3.2, dir: 'away', ...STONE },
      { start: 11, end: 24, at: 'chest', r: 13, dmg: 7, angle: 50, bkb: 2.6, kbg: 2.0, dir: 'away', ...STONE },
    ],
  },
  fair: {
    anim: 'fair', total: 46, landLag: 16, autocancel: [5, 36], sfx: { 12: 'swingL' },
    hitboxes: [
      { start: 14, end: 17, at: 'handF', r: 10, dmg: 15, angle: 42, bkb: 3.0, kbg: 4.8, ...STONE },
      { start: 14, end: 17, at: 'elF', r: 8, dmg: 12, angle: 45, bkb: 2.8, kbg: 3.6, ...STONE },
      { start: 18, end: 22, at: 'handF', r: 8, dmg: 9, angle: 60, bkb: 2.6, kbg: 2.4, group: 0, ...STONE },
    ],
  },
  bair: {
    anim: 'bair', total: 38, landLag: 13, autocancel: [4, 28], sfx: { 8: 'swingL' },
    hitboxes: [
      { start: 10, end: 13, at: 'handB', r: 10, dmg: 14, angle: 140, bkb: 3.0, kbg: 4.2, ...STONE },
      { start: 10, end: 13, at: 'elB', r: 7, dmg: 11, angle: 140, bkb: 2.9, kbg: 3.4, ...STONE },
      { start: 14, end: 18, at: 'handB', r: 8, dmg: 8, angle: 140, bkb: 2.6, kbg: 2.2, ...STONE },
    ],
  },
  uair: {
    anim: 'uair', total: 36, landLag: 11, autocancel: [4, 26], sfx: { 8: 'swingM' },
    events: { 10: (f) => { f.fx('spark', { x: 0, y: 56 }); f.sfx('thud', 0.6); } },
    hitboxes: [
      { start: 9, end: 13, x: 0, y: 54, r: 11, dmg: 12, angle: 88, bkb: 2.8, kbg: 3.6, ...STONE },
      { start: 8, end: 12, at: 'handF', r: 8, dmg: 9, angle: 80, bkb: 2.7, kbg: 3.0, ...STONE },
      { start: 8, end: 12, at: 'handB', r: 8, dmg: 9, angle: 100, bkb: 2.7, kbg: 3.0, ...STONE },
    ],
  },
  dair: {
    anim: 'dair', total: 50, landLag: 19, autocancel: [6, 40], sfx: { 13: 'swingL' },
    // hangs in the air for the wind-up, then the double hammer comes down
    gravity: (t) => (t < 15 ? 0.2 : 1),
    onStart: (f) => { if (f.vy > 1) f.vy = 1; },
    onFrame: (f, w, t) => { if (t < 15) { f.fastfall = false; if (f.vy > 1.2) f.vy = 1.2; } },
    hitboxes: [
      { start: 15, end: 18, at: 'handF', off: [0, -3], r: 10, dmg: 14, angle: 274, bkb: 2.4, kbg: 4.0, ...STONE },
      { start: 15, end: 18, at: 'handB', off: [0, -3], r: 9, dmg: 13, angle: 274, bkb: 2.4, kbg: 4.0, ...STONE },
      { start: 19, end: 26, at: 'handF', off: [0, -3], r: 8, dmg: 8, angle: 70, bkb: 2.4, kbg: 2.0, ...STONE },
    ],
  },

  // Boulder Heave
  nspecial: {
    anim: 'nspecial', total: 58, air: 'nspecialAir', sfx: { 12: 'thud', 27: 'swingL' },
    events: {
      12: (f, w) => { f.fx('rocks', { x: 10, y: 2 }); f.fx('dustLand', { x: 10, y: 0 }); w.emit({ type: 'shake', amt: 2 }); },
      30: (f) => { f.shoot('boulder', { x: 14, y: 34, vx: 4.4, vy: 1.6 }); },
    },
    ai: { type: 'projectile', range: [50, 200] },
  },
  nspecialAir: {
    anim: 'nspecialAir', total: 46, special: true, gravity: (t) => (t < 18 ? 0.6 : 1), sfx: { 16: 'swingL' },
    events: {
      6: (f) => { f.fx('rocks', { x: -4, y: 34 }); },
      18: (f) => { f.shoot('boulder', { x: 14, y: 22, vx: 2.6, vy: -2.4, data: { air: 1 } }); },
    },
  },

  // Landslide
  sspecial: {
    anim: 'sspecial', total: 76, limit: 1, noDrift: true, keepSpeed: true,
    gravity: (t) => (t < 11 ? 0.4 : t <= 40 ? 0.12 : 0.8),
    armor: [{ start: 11, end: 40, heavy: 999 }],
    sfx: { 11: 'dash', 13: 'whoosh' },
    onStart: (f) => { f.moveData.air = !f.ground; if (!f.ground) f.vy = Math.min(f.vy, -1.2); },
    onFrame: (f, w, t) => {
      const md = f.moveData;
      if (t < 11) f.vx *= 0.8;
      else if (t <= 40 && !md.hit) {
        f.vx = f.facing * (f.ground ? 4.3 : 3.4);
        if (!f.ground && f.vy > 1.2) f.vy = 1.2;
        if (f.ground && t % 3 === 0) f.fx('dust', { x: -8, y: 0, dir: -f.facing });
        if (t % 6 === 0) w.emit({ type: 'shake', amt: 1 });
      } else {
        f.vx *= f.ground ? 0.84 : 0.95;
        if (!f.ground && t >= 48) f.endMove(); // shorter endlag in the air (not helpless)
      }
    },
    onHit: (f) => { f.moveData.hit = true; f.vx = f.facing * 0.6; },
    hitboxes: [
      { start: 12, end: 40, at: 'shF', r: 11, dmg: 14, angle: 38, bkb: 3.8, kbg: 4.4, ...STONE },
      { start: 12, end: 40, at: 'chest', r: 10, dmg: 13, angle: 38, bkb: 3.6, kbg: 4.2, ...STONE },
    ],
    ai: { type: 'rush', range: [30, 150], recovery: 'side' },
  },

  // Upheaval
  uspecial: {
    anim: 'uspecial', total: 52, limit: 1, helpless: true, ledgeSnap: 11, noDrift: true,
    gravity: (t) => (t < 9 ? 0.12 : t < 26 ? 0.46 : 1),
    armor: [{ start: 6, end: 24, heavy: 10 }],
    onStart: (f) => { f.vx *= 0.4; if (!f.ground && f.vy > 1) f.vy = 1; },
    onFrame: (f, w, t) => {
      const md = f.moveData;
      if (t > 9 && t < 24 && md.tx !== undefined) {
        // steer toward a point just outside the ledge rather than under the stage lip
        f.vx = Math.max(-1.3, Math.min(1.3, (md.tx - f.x) / 10));
      } else if (t >= 24 && !f.ground) f.airDrift(0.45);
    },
    events: {
      9: (f, w) => {
        w.spawn(f, 'pillar', { x: f.x, y: f.y - 18, facing: f.facing });
        f.vx = f.vx * 0.5 + f.facing * 0.9;
        const l = nearLedge(f, w);
        if (l) f.moveData.tx = l.x + l.side * (f.stats.w + 3);
        f.setVel(null, 10);
        f.sfx('thud'); f.sfx('explode', 0.5);
        if (f.ground) { f.fx('rocks', { x: 0, y: 2 }); f.fx('dustLand', { x: 0, y: 0 }); }
        w.emit({ type: 'shake', amt: 3 });
      },
    },
    hitboxes: [
      { start: 12, end: 26, at: 'head', r: 10, dmg: 5, angle: 80, bkb: 2.8, kbg: 1.6, ...STONE },
    ],
    ai: { type: 'recovery' },
  },

  // Tremor
  dspecial: {
    anim: 'dspecial', total: 54, air: 'dspecialAir', sfx: { 7: 'swingM', 18: 'thud' },
    events: { 18: (f, w) => tremor(f, w, 3.0, false) },
    hitboxes: [
      { start: 18, end: 20, at: 'footF', r: 9, dmg: 9, angle: 80, bkb: 3.0, kbg: 2.4, ...STONE },
    ],
    ai: { type: 'trap', range: [24, 170] },
  },
  dspecialAir: {
    anim: 'dspecialAir', total: 70, special: true, noDrift: true,
    gravity: (t) => (t < 11 ? 0.3 : 0),
    sfx: { 10: 'whoosh' },
    onStart: (f) => { f.vy = Math.min(f.vy, -2.2); f.vx *= 0.4; },
    onFrame: (f, w, t) => { if (t >= 11) { f.vy = 8.6; f.vx *= 0.9; if (t % 3 === 0) f.fx('mossback:ember', { x: 0, y: 40 }); } },
    onLand: (f, w) => { f.startMove('dspecialLand'); return true; },
    hitboxes: [
      { start: 11, end: 69, at: 'footF', r: 9, dmg: 11, angle: 280, bkb: 2.4, kbg: 3.4, ...STONE },
      { start: 11, end: 69, at: 'hip', r: 10, dmg: 9, angle: 280, bkb: 2.4, kbg: 3.0, ...STONE },
    ],
  },
  dspecialLand: {
    anim: 'dspecialLand', total: 34, special: true,
    onStart: (f, w) => { tremor(f, w, 3.4, true); },
    hitboxes: [
      { start: 1, end: 3, x: 0, y: 6, r: 18, dmg: 10, angle: 70, bkb: 3.2, kbg: 3.0, ...STONE },
    ],
  },

  // Grab & throws: being manhandled by a boulder.
  grab: {
    anim: 'grab', total: 40, grab: { start: 9, end: 12, x: 24, y: 18, r: 9 },
  },
  fthrow: {
    anim: 'throwf', total: 38,
    events: { 15: (f, w) => { f.fx('dustLand', { x: 18, y: 0 }); w.emit({ type: 'shake', amt: 3 }); f.sfx('thud'); } },
    throw: { release: 15, dmg: 10, angle: 38, bkb: 4.4, kbg: 2.6, ...STONE },
  },
  bthrow: {
    anim: 'throwb', total: 40, sfx: { 12: 'whoosh' },
    throw: { release: 18, dmg: 11, angle: 140, bkb: 4.4, kbg: 3.0, ...STONE },
  },
  uthrow: {
    anim: 'throwu', total: 38, sfx: { 11: 'whoosh' },
    throw: { release: 13, dmg: 9, angle: 88, bkb: 4.7, kbg: 2.4, ...STONE },
  },
  dthrow: {
    anim: 'throwd', total: 40,
    events: { 14: (f, w) => { f.fx('dustLand', { x: 16, y: 0 }); f.fx('rocks', { x: 16, y: 2 }); w.emit({ type: 'shake', amt: 4 }); f.sfx('thud'); } },
    throw: { release: 14, dmg: 8, angle: 76, bkb: 3.8, kbg: 1.8, ...STONE },
  },
};

// The ledge Mossback is recovering toward (below its lip and fairly close), if any.
function nearLedge(f, w) {
  const ls = (w && w.stage && w.stage.ledges) || [];
  let best = null, bd = 70;
  for (const l of ls) {
    if (!l || f.y < l.y - 4) continue;
    const d = Math.abs(f.x - l.x);
    if (d < bd && (f.x - l.x) * l.side > -12) { bd = d; best = l; }
  }
  return best;
}

// Tremor: two shockwaves that slide along the floor in opposite directions.
function tremor(f, w, speed, big) {
  if (!f.ground) return;
  for (const d of [1, -1]) {
    w.spawn(f, 'quake', { x: f.x + d * 10, y: f.y - 1, vx: d * speed, vy: 0, facing: d, data: { big: big ? 1 : 0 } });
  }
  f.fx('dustLand', { x: 0, y: 0 }); f.fx('rocks', { x: 8, y: 1 }); f.fx('rocks', { x: -8, y: 1 });
  f.sfx('thud', 1);
  w.emit({ type: 'shake', amt: big ? 6 : 4 });
}

// ---------------------------------------------------------------------------
// Projectiles

function shatter(p, w, why) {
  w.emit({ type: 'fx', name: 'rocks', x: p.x, y: p.y, dir: p.facing });
  w.emit({ type: 'fx', name: 'dustLand', x: p.x, y: p.y + 3, dir: p.facing });
  w.emit({ type: 'sfx', name: 'thud', x: p.x, vol: 0.8 });
  const o = p.ownerFighter;
  if (o && why !== 'hit' && why !== 'expire') {
    w.burst(o, { x: p.x, y: p.y, r: 15, dmg: 4, angle: 70, bkb: 2.4, kbg: 1.4, element: 'stone', memo: new Set() });
  }
}

const projectiles = {
  boulder: {
    r: 7, life: 170, gravity: 0.26, maxFall: 7.5, collide: 'bounce', bounce: 0.45, hp: 2, minBreak: 6,
    hit: (p) => (p.data.b
      ? { dmg: 9, angle: 50, bkb: 3.0, kbg: 2.4, element: 'stone' }
      : { dmg: 13, angle: 42, bkb: 3.3, kbg: 3.4, element: 'stone' }),
    onGround(p, w, pl) {
      if (p.data.b || p.data.air) { p.kill(); return true; }
      p.data.b = 1;
      p.y = pl.y - p.r * 0.5;
      p.vy = -Math.max(2.6, Math.abs(p.vy) * 0.45);
      p.vx *= 0.75;
      p.hitMemo = new Map();
      w.emit({ type: 'fx', name: 'dustLand', x: p.x, y: pl.y, dir: 1 });
      w.emit({ type: 'sfx', name: 'thud', x: p.x, vol: 0.8 });
      w.emit({ type: 'shake', amt: 2 });
      return true;
    },
    onWall(p) { p.kill(); return true; },
    onDeath(p, w, why) { shatter(p, w, why); },
    frame: (p) => Math.floor(p.age / 5) % 4,
    sprite: {
      size: [20, 20], frames: 4, fps: 12, outline: 'o',
      draw(L, i) {
        // rolling boulder: the moss cap and cracks rotate by quarter turns
        L.ellipse(0, 0, 7.4, 6.6, 'S');
        L.ellipse(-1, 1, 6, 5.2, 's');
        L.ellipse(-2, 2, 2.6, 2, 'i');
        const rot = (x, y) => { const c = [[1, 0], [0, 1], [-1, 0], [0, -1]][i], s2 = [[0, 1], [-1, 0], [0, -1], [1, 0]][i]; return [x * c[0] + y * s2[0], x * c[1] + y * s2[1]]; };
        for (const [x, y, k] of [[-3, 5, 'm'], [-2, 6, 'l'], [-1, 6, 'm'], [0, 6, 'm'], [1, 5, 'M'], [2, 5, 'm'], [-4, 4, 'M'], [0, 7, 'p']]) {
          const [a, b] = rot(x, y); L.px(a, b, k);
        }
        for (const [x, y] of [[2, -1], [3, -2], [3, -3], [-1, -3], [-2, -4]]) { const [a, b] = rot(x, y); L.px(a, b, 'D'); }
      },
    },
  },
  pillar: {
    r: 15, life: 34, collide: 'none', hp: Infinity, destructible: false, reflectable: false, pierce: true,
    hit: (p) => (p.age <= 7 ? { dmg: 10, angle: 84, bkb: 3.8, kbg: 3.6, element: 'stone' } : null),
    onDeath(p, w) { w.emit({ type: 'fx', name: 'rocks', x: p.x, y: p.y + 8, dir: 1 }); },
    frame: (p) => (p.age < 2 ? 0 : p.age < 4 ? 1 : p.age < 22 ? 2 : p.age < 27 ? 3 : p.age < 31 ? 4 : 5),
    sprite: {
      size: [24, 44], frames: 6, fps: 10, outline: 'o',
      draw(L, i) {
        // a rough stone column; y up, origin centre, base at y = -20
        const h = [12, 30, 38, 34, 22, 10][i];
        const base = -20;
        const top = base + h;
        L.poly([[-7, base], [7, base], [6, top - 2], [3, top], [-2, top + 1], [-6, top - 1]], 'S');
        L.poly([[-6, base], [4, base], [3, top - 2], [0, top - 1], [-5, top - 2]], 's');
        L.line(-4, base, -4, top - 3, 'i', 1);
        for (let y = base + 4; y < top - 2; y += 7) { L.px(-1, y, 'D'); L.px(0, y + 1, 'D'); L.px(3, y + 3, 'D'); }
        L.px(-1, top, 'm'); L.px(0, top, 'l'); L.px(1, top, 'm'); L.px(-2, top - 1, 'M');
        if (i >= 3) for (const [x, y] of [[-8, top - 4], [8, top - 8], [-7, top + 3], [6, top + 2]]) L.px(x, y, 'S');
        if (i <= 2) { L.rect(-10, base, 10, base + 2, 'S'); L.rect(-9, base + 1, -6, base + 3, 's'); L.rect(6, base + 1, 9, base + 3, 's'); }
      },
    },
  },
  quake: {
    r: 6, life: 46, gravity: 0.6, maxFall: 6, collide: 'slide', landOnPass: true,
    hp: Infinity, destructible: false, reflectable: false, pierce: true,
    onFrame(p, w) {
      if (p.age > 3 && !p.grounded) { p.kill(); return; }
      if (p.age % 4 === 0) w.emit({ type: 'fx', name: 'dust', x: p.x, y: p.y + 3, dir: p.facing });
      if (!p.data.memo) p.data.memo = [];
      const o = p.ownerFighter;
      for (const t of w.fighters) {
        if (!t || t.dead || !t.tangible || t.team === p.team || !t.ground) continue;
        if (p.data.memo.includes(t.id)) continue;
        if (Math.abs(t.x - p.x) > t.stats.w + 6 || Math.abs(t.y - (p.y + 3)) > 8) continue;
        p.data.memo.push(t.id);
        const big = p.data.big;
        w.applyHit(o, t, {
          dmg: big ? 8 : 6, angle: 84, bkb: 1.8, kbg: big ? 1.8 : 1.4, element: 'stone',
          effect: { type: 'root', dur: big ? 30 : 24 },
        }, { x: p.x, y: p.y }, p);
      }
    },
    frame: (p) => Math.floor(p.age / 3) % 4,
    blinkOut: 8,
    sprite: {
      size: [22, 16], frames: 4, fps: 15, outline: 'o',
      draw(L, i) {
        // a rolling ridge of earth and rock chunks, travelling right
        const hs = [[4, 6, 5, 3], [5, 4, 6, 3], [6, 5, 4, 3], [5, 6, 4, 3]][i];
        for (let k = 0; k < 4; k++) {
          const x = -6 + k * 4, h = hs[k];
          L.poly([[x - 2, -4], [x + 3, -4], [x + 2, -4 + h], [x, -3 + h]], k % 2 ? 'S' : 's');
          L.px(x, -4 + h - 1, 'i');
        }
        L.rect(-9, -5, 8, -4, 'D');
        L.px(-8 + i * 2, 2 + (i % 2), 'S'); L.px(6 - i, 4 - (i % 2), 's');
      },
    },
  },
};

// ---------------------------------------------------------------------------
// Effects

const fx = {
  ember: {
    size: [7, 9], frames: 5, fps: 14, loop: false,
    draw(L, i) {
      const k = ['w', 'g', 'g', 'G', 'G'][i];
      L.px(0, i, k); if (i < 3) L.px(0, i + 1, 'G');
      if (i < 2) L.px(1, i, 'g');
    },
    outline: false,
  },
  flare: {
    size: [40, 40], frames: 6, fps: 18, loop: false,
    draw(L, i) {
      const r = [4, 8, 12, 15, 17, 18][i];
      L.ring(0, 0, r, i < 3 ? 'w' : 'g');
      if (i < 4) L.ring(0, 0, r - 1, 'g');
      if (i < 2) L.disc(0, 0, 3, 'w');
      for (let k = 0; k < 8; k++) {
        const a = k * Math.PI / 4 + 0.2;
        L.px(Math.round(Math.cos(a) * (r + 2)), Math.round(Math.sin(a) * (r + 2)), i < 4 ? 'g' : 'G');
      }
    },
    outline: false,
  },
  erupt: {
    size: [48, 48], frames: 7, fps: 16, loop: false,
    draw(L, i) {
      const r = [6, 11, 15, 18, 19, 19, 18][i];
      if (i < 5) {
        L.disc(0, 0, r, i < 2 ? 'g' : 'G');
        L.disc(0, 1, r - 4, i < 3 ? 'w' : 'g');
      }
      if (i >= 3) for (let y = -24; y <= 24; y++) for (let x = -24; x <= 24; x++) {
        const d = x * x + y * y, ir = [0, 0, 0, 10, 14, 17, 18][i];
        if (d <= ir * ir) L.erase(x, y);
      }
      for (let k = 0; k < 10; k++) {
        const a = k * 0.63 + i * 0.2, d = r + 2 + (k % 3);
        L.px(Math.round(Math.cos(a) * d), Math.round(Math.sin(a) * d), k % 2 ? 'g' : 'G');
        if (i >= 4) L.px(Math.round(Math.cos(a) * (d - 3)), Math.round(Math.sin(a) * (d - 3)), 'D');
      }
    },
    outline: false,
  },
};

// ---------------------------------------------------------------------------
// Portrait: 48x48 bust, origin bottom-centre (y up). Light from the top-left.

function portrait(L) {
  const E = (x, y, rx, ry, k) => L.ellipse(x, y, rx, ry, k);
  const P = (pts, k) => { for (const [x, y] of pts) L.px(x, y, k); };
  const flower = (x, y, k) => { L.px(x, y + 1, k); L.px(x - 1, y, k); L.px(x + 1, y, k); L.px(x, y - 1, k); L.px(x, y, k === 'y' ? 'G' : 'y'); };

  // --- shoulders: a boulder mantle, moss on top
  E(0, 1, 28, 15, 'o');
  E(0, 1, 27, 14, 'S');
  E(-3, 3, 23, 11, 's');
  E(-12, 8, 8, 4, 'i');
  P([[-20, 4], [-19, 3], [-18, 1], [19, 7], [20, 6], [21, 4], [12, 3], [13, 2]], 'D');
  const moss = (cx, cy, rx, ry) => {
    E(cx, cy, rx + 1, ry + 1, 'o'); E(cx, cy, rx, ry, 'M'); E(cx - 1, cy + 1, rx - 2, ry - 1, 'm'); E(cx - 3, cy + ry - 1, rx * 0.4, 1, 'l');
    for (let x = -rx + 2; x <= rx - 2; x += 4) { E(cx + x, cy + ry - 1, 1.6, 1.4, 'm'); L.px(cx + x - 1, cy + ry, 'l'); L.px(cx + x + 1, cy + ry + 1, 'o'); }
    L.px(cx + rx - 3, cy - ry, 'M'); L.px(cx - rx + 3, cy - ry, 'M');
  };
  moss(-18, 12, 10, 4); moss(-8, 10, 5, 3); moss(19, 11, 8, 3);
  P([[-27, 9], [-25, 8], [-10, 9], [9, 9], [24, 8], [26, 7]], 'M');
  flower(-14, 15, 'p'); flower(-22, 13, 'y'); flower(21, 13, 'p'); L.px(-9, 13, 'w'); L.px(12, 12, 'y');
  // ember core showing in a chest crack under the chin
  const crack = [[1, 0], [2, 1], [2, 2], [3, 3], [2, 4], [3, 5], [4, 6]];
  for (const [x, y] of crack) { L.px(x - 1, y, 'G'); L.px(x, y, 'g'); L.px(x + 1, y, 'G'); }
  P([[2, 2], [2, 3]], 'w'); P([[6, 2], [7, 1], [8, 1], [-2, 3], [-3, 2]], 'G');

  // --- head: a big craggy block, lit from the top-left
  E(1, 28, 17, 15.5, 'o');
  E(1, 28, 16, 14.5, 'S');
  E(-1, 29.5, 14.5, 13, 's');
  E(-6, 36, 7, 4.5, 'i');
  P([[-12, 33], [-13, 31], [-11, 35], [-3, 41], [-1, 42]], 'i');
  // chipped, craggy contour
  P([[-16, 34], [-15, 35], [-16, 33], [17, 34], [16, 36], [17, 33], [-17, 24], [18, 25]], 'o');
  P([[-15, 34], [16, 34], [15, 35]], 'S');
  L.erase(-17, 34); L.erase(18, 34);
  P([[-17, 20], [-17, 19], [-16, 18]], 'S'); P([[-18, 20], [-18, 19], [-17, 18]], 'o');
  // facets and cracks
  P([[9, 39], [10, 38], [11, 37], [11, 36], [12, 35]], 'S');
  P([[-2, 39], [-1, 38], [-1, 37], [0, 36]], 'S');
  P([[14, 31], [15, 30], [14, 22], [15, 21], [-14, 22], [-13, 21]], 'D');
  // heavy brow shelf, slightly arched, overhanging the eyes
  L.poly([[-15, 29], [-6, 31], [1, 30], [8, 31], [17, 29], [17, 26], [8, 27], [1, 26], [-6, 27], [-15, 26]], 's');
  for (let x = -14; x <= 15; x++) {
    const top = x < -6 ? 29 + Math.round((x + 15) / 4) : x < 1 ? 31 : x < 8 ? 30 + (x >= 5 ? 1 : 0) : 31 - Math.round((x - 8) / 4);
    L.px(x, top, x < 6 ? 'i' : 's');
    L.px(x, top + 1, x < 4 ? 'S' : 'D');
  }
  for (let x = -14; x <= 16; x++) { L.px(x, 26, 'D'); L.px(x, 27, x > 10 ? 'S' : 's'); }
  // deep sockets in the brow's shadow
  L.rect(-13, 22, 15, 25, 'S');
  E(-6, 24, 5, 2.6, 'D');
  E(8, 24, 5, 2.6, 'D');
  L.rect(-11, 25, 13, 25, 'D');
  // warm glowing eyes: the focal point
  for (const ex0 of [-6, 8]) {
    E(ex0, 24, 2.8, 1.6, 'G');
    E(ex0, 24, 1.7, 1.1, 'g');
    L.px(ex0, 24, 'w'); L.px(ex0 - 1, 24, 'w'); L.px(ex0 - 1, 25, 'g');
  }
  // nose: a blunt wedge of rock
  L.poly([[0, 25], [3, 25], [4, 18], [-1, 18]], 's');
  P([[0, 24], [0, 23], [-1, 22], [-1, 21], [-1, 20]], 'i');
  P([[3, 24], [4, 23], [4, 22], [4, 21], [4, 20], [5, 19]], 'S');
  L.line(-1, 17, 5, 17, 'D', 1); L.px(-2, 18, 'o'); L.px(6, 18, 'o');
  // cheeks
  E(-9, 19, 3.5, 2, 's'); P([[-11, 20], [-10, 20], [-9, 21]], 'i');
  E(11, 19, 3, 2, 'S');
  // a gentle, wide smile
  L.line(-7, 13, 9, 13, 'D', 1);
  P([[-8, 14], [-9, 15], [10, 14], [11, 15]], 'D');
  L.line(-6, 12, 8, 12, 'S', 1);
  L.line(-5, 11, 7, 11, 's', 1);
  // moss cap on the crown with a flower and a sprout
  E(1, 41, 12, 4, 'o'); E(1, 41, 11, 3, 'M'); E(0, 42, 9, 2.2, 'm'); E(-3, 43, 4, 1, 'l');
  for (const [x, len] of [[-9, 2], [8, 2], [11, 4]]) { L.line(x, 38, x, 38 - len, 'M', 1); L.px(x + 1, 38, 'M'); }
  L.px(10, 33, 'm'); L.px(-9, 35, 'm');
  L.line(4, 43, 5, 45, 'M', 1); flower(5, 46, 'p');
  L.line(-4, 44, -5, 45, 'M', 1); L.px(-6, 46, 'l'); L.px(-4, 46, 'l');
  flower(-8, 42, 'y');
  // songbird on the shoulder moss
  drawBird(L, -21, 17, 0);
  L.buf.outline(L.c('o'));
}

// ---------------------------------------------------------------------------

export default {
  id: 'mossback',
  name: 'Mossback',
  title: 'The Old Hill',
  blurb: 'A hillside that woke up and wandered off. Slow, gentle and enormous - until the ember in his chest starts to glow.',
  difficulty: 2,
  palette,
  alts: [
    // Basalt: blue-black rock, teal lichen, cold blue core
    { s: '#5d5e6c', S: '#3e3f4d', D: '#272733', i: '#8d8ea2', m: '#3f8f86', M: '#285f5b', l: '#7fd1c0', p: '#c9a0ff', y: '#9ff0ff', g: '#7fe0ff', G: '#2a8cff', w: '#e8fbff', b: '#f2d35a', B: '#b08a2a', r: '#ffffff' },
    // Sandstone: desert ochre, dry sage, red-hot core
    { s: '#c49a6c', S: '#8f6a48', D: '#5b3f2e', i: '#ebcb9d', m: '#8a9a4a', M: '#5e6a32', l: '#c6d174', p: '#ff7a9a', y: '#fff0a0', g: '#ff6a4a', G: '#c22d2d', w: '#ffd8b8' },
    // Frost granite: snowcapped, violet core
    { s: '#a7b2bf', S: '#717d8e', D: '#465062', i: '#e0e8f0', m: '#e8f2f8', M: '#a9bfd4', l: '#ffffff', p: '#9fd6ff', y: '#d0f0ff', g: '#c58bff', G: '#7a3fd0', w: '#f3e2ff', b: '#d84a4a', B: '#8c2a2a', r: '#ffd0a0' },
    // Autumn: russet leaves on old grey stone
    { s: '#7f776b', S: '#56514a', D: '#36322f', i: '#aca392', m: '#c8642c', M: '#8a3a22', l: '#f0a040', p: '#ffd35a', y: '#e84a3a', g: '#ffc85a', G: '#e07a1a' },
  ],
  stats: {
    weight: 124, walkSpeed: 0.85, runSpeed: 2.0, groundAccel: 0.3, friction: 0.34,
    airSpeed: 1.6, airAccel: 0.11, airFriction: 0.035, gravity: 0.42, fallSpeed: 5.4, fastFallSpeed: 7.8,
    jumpSpeed: 7.9, hopSpeed: 5.0, djumpSpeed: 7.4, jumps: 2, jumpSquat: 6,
    w: 10, h: 40, bodyR: 9, shieldR: 27, landLag: 6, rollSpeed: 2.6, airDodgeSpeed: 3.6,
    grabRange: 22, ledgeReach: [12, 34],
  },
  hurt: [
    { at: 'head', r: 6 },
    { at: 'chest', r: 10 },
    { at: 'hip', r: 9 },
    { at: 'kneeF', r: 4.5 },
    { at: 'kneeB', r: 4.5 },
  ],
  rig,
  anims,
  moves,
  projectiles,
  fx,
  portrait,
  portraitBg: ['#7a5f86', '#2a2038'],

  onSpawn(f) {
    f.data.heat = 0; f.data.hot = false; f.data.lastPct = f.pct || 0;
  },
  onUpdate(f, w) {
    const d = f.data;
    if (!d) return;
    if (d.lastPct === undefined) d.lastPct = f.pct;
    const delta = f.pct - d.lastPct;
    d.lastPct = f.pct;
    if (delta > 0) addHeat(f, w, delta * HEAT_PER_PCT);
    if (d.hot && !f.dead && w.frame % 7 === 0) {
      const k = (w.frame / 7) % 5;
      f.fx('mossback:ember', { x: -4 + k * 2, y: 22 + (k % 3) * 3 });
    }
  },
  meter(f) {
    const d = f.data || {};
    const hot = !!d.hot;
    const t = f.world ? f.world.frame : 0;
    return { value: (d.heat || 0) / 100, color: hot ? (Math.floor(t / 6) % 2 ? '#fff3bd' : '#ffb63e') : '#e0621b' };
  },
  // Blazing core cracks while the heat is full.
  overlay(f, R) {
    const d = f.data;
    if (!d || !d.hot || f.dead || f.invisible || f.state === 'respawn') return;
    let j;
    try { j = f.joints(); } catch (e) { return; }
    if (!j || !j.hip) return;
    const t = f.world ? f.world.frame : 0;
    const pulse = 0.5 + 0.5 * Math.sin(t * 0.25);
    const P = (gx, gy) => { const p = torsoPt(j, gx, gy); return [f.x + f.facing * p[0] * (f.scale || 1), f.y - p[1] * (f.scale || 1)]; };
    const c = P(8, 13);
    R.rect(c[0] - 6, c[1] - 6, 13, 13, '#ff7a1a', 0.10 + 0.08 * pulse);
    R.rect(c[0] - 4, c[1] - 4, 9, 9, '#ffb63e', 0.16 + 0.14 * pulse);
    const pts = [[8, 10], [7, 11], [6, 12], [5, 13], [6, 14], [5, 15], [8, 14], [9, 15], [10, 13]];
    for (const [gx, gy] of pts) {
      const q = P(gx, gy);
      R.rect(q[0], q[1], 1, 1, pulse > 0.5 ? '#fff3bd' : '#ffd060', 0.85);
    }
  },
};
