// OSO — "The Masked Mountain". A big brown bear and the most beloved masked
// wrestler in the sky-circuit. Grappler: short range, the best grab in the
// game, armoured specials, and CROWD HYPE — a meter fed by grabs, throws,
// flexing through hits and taunting. A full meter makes the next throw or
// Bear Hug slam a SHOWSTOPPER (+35% damage and knockback).

const D2R = Math.PI / 180;

const palette = {
  o: '#2a1418', // outline: dark plum-brown
  d: '#3e2216', F: '#6b3c22', f: '#94582f', h: '#bf7d45', // fur: deep / shade / base / light
  T: '#c08a55', t: '#ecc38a', // muzzle & chest: shade / base
  M: '#16807f', m: '#25b8a8', n: '#8af0dc', // mask & cape: shade / base / light
  Y: '#c47f16', y: '#ffcf3f', W: '#fff7dc', // gold: shade / base / shine
  R: '#8f1f2e', r: '#d9363f', // boots & trunks
  b: '#3b2433', // belt leather
  e: '#1d0e12', // eyes / nose
  w: '#e9e4d8', x: '#a8a2b4', // wrist tape
};

// ---------------------------------------------------------------------------
// Rig

const HEAD_TOP = [
  '..fff......fff....',
  '.fhTtf....fhTtf...',
  '.fTtfnnnnnfTtf....',
  '..fmnnnyynnnnmm...',
  '.Mmnnnnnyynnmmmm..',
];
const HEAD_JAW = [
  '.MMmmmmmmmmmTtteee',
  '.fMMMmmmmmTttttttT',
];
const headFrame = (eye, mouth) => [...HEAD_TOP, ...eye, ...HEAD_JAW, ...mouth, '...fFFFFTTTTT.....', '.....FFFFF........'];
const EYE = {
  idle: ['MmymmmmmmyyyYmm...', 'MmYyymmmyWWWey....', 'MmmYyyyyyWWeeyTt..', 'MMmmmYymmyyyymttee'],
  fierce: ['MmymmmmmyyyyYYm...', 'MmYyymmmyWWeee....', 'MmmYyyyyyWWeeyTt..', 'MMmmmYymmyyyymttee'],
  shut: ['MmymmmmmmyyyYmm...', 'MmYyymmmyyyyyy....', 'MmmYyyyyyeeeeyTt..', 'MMmmmYymmyyyymttee'],
};
const MOUTH = {
  smile: ['..fFMMMMTTtttttTe.', '..fFFFFFTTteeeT...'],
  open: ['..fFMMMMTTteeeeeT.', '..fFFFFFTTterrre..'],
  ouch: ['..fFMMMMTTtteeeT..', '..fFFFFFTTterreT..'],
  grin: ['..fFMMMMTTeeeeeeT.', '..fFFFFFTTeWWWe...'],
  grit: ['..fFMMMMTTteeeeeT.', '..fFFFFFTTteWWWe..'],
};

const head = {
  at: [6, 13],
  frames: {
    idle: headFrame(EYE.idle, MOUTH.smile),
    atk: headFrame(EYE.fierce, MOUTH.open),
    hurt: headFrame(EYE.shut, MOUTH.ouch),
    grin: headFrame(EYE.idle, MOUTH.grin),
    flex: headFrame(EYE.fierce, MOUTH.grit),
  },
};

const torso = {
  hip: [8, 17], neck: [9, 1], shF: [10, 3], shB: [4, 3], lgF: [11, 17], lgB: [5, 17],
  grid: [
    '.....ffffff.........',
    '...fffffffftt.......',
    '..fhhhfffffttth.....',
    '.fhhhffffftttttth...',
    '.fhffffffTtttttttf..',
    '.fhfffffftttttttttf.',
    '.ffffffffTttttttttT.',
    '.FfffffffTtttttttttT',
    '.FffffffftttttttttWT',
    '.FfffffffTttttttttTT',
    '.FFffffffTtttttttTT.',
    '.FFffffffTTtttttTT..',
    '..FFfffffTTTTTTTf...',
    '..bbbbbbbbYyyWWyYb..',
    '..bbbbbbbbYyynnyYb..',
    '..bbbbbbbbbYYYYYb...',
    '..RRrrrrrrrrrrrrr...',
    '..RRrrrrrrrrrrrr....',
    '...RRrrrr..rrrr.....',
  ],
};

const lerp2 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const seg = (L, a, b, k, d) => L.line(a[0], a[1], b[0], b[1], k, d);

// A 1px band across a limb segment, `dist` px from `a` toward `b`.
function band(L, a, b, dist, half, k) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
  const ux = dx / l, uy = dy / l, cx = a[0] + ux * dist, cy = a[1] + uy * dist;
  L.line(cx - uy * half, cy + ux * half, cx + uy * half, cy - ux * half, k, 1);
}

function drawArm(L, j, s) {
  const front = s === 'F';
  const fur = front ? 'f' : 'F', tape = front ? 'w' : 'x';
  const sh = j['sh' + s], el = j['el' + s], hd = j['hand' + s];
  seg(L, sh, el, fur, 5);
  seg(L, el, hd, fur, 5);
  L.disc(hd[0], hd[1], 2.6, fur);
  if (front) L.shade('f', 'F', 'h'); else L.shade('F', 'd');
  // wrist tape: two wraps just above the fist
  const l = Math.hypot(hd[0] - el[0], hd[1] - el[1]);
  band(L, el, hd, l - 2.5, 2.4, tape);
  band(L, el, hd, l - 3.5, 2.4, tape);
  band(L, el, hd, l - 3, 2.4, tape);
}

function drawLeg(L, j, s) {
  const front = s === 'F';
  const fur = front ? 'f' : 'F', boot = front ? 'r' : 'R', cuff = front ? 'y' : 'Y';
  const lg = j['lg' + s], kn = j['knee' + s], ft = j['foot' + s], toe = j['toe' + s];
  seg(L, lg, kn, fur, 7);
  if (front) L.shade('f', 'F', null); else L.shade('F', 'd');
  const b0 = lerp2(kn, ft, 0.45);
  seg(L, b0, ft, boot, 6);
  seg(L, ft, toe, boot, 4);
  if (front) L.shade('r', 'R'); else L.shade('R', 'b');
  band(L, b0, ft, -2, 3, cuff);
  band(L, b0, ft, -1.5, 3, cuff);
}

const rig = {
  hipH: 12,
  // legs tuck under the trunks: drawn before the torso
  order: ['x:cape', 'x:tail', 'armB', 'legB', 'legF', 'torso', 'head', 'armF'],
  torso, head,
  armF: { len: [7, 7], w: [6, 5], col: ['f', 'f'], sh: ['F', 'F'], hi: ['h', null], hand: { d: 5, col: 'f', sh: 'F' } },
  legF: { len: [5, 5], w: [7, 6], col: ['f', 'r'], sh: ['F', 'R'], foot: { len: 5, d: 4, col: 'r', sh: 'R' } },
  draw: {
    armF: (L, j) => drawArm(L, j, 'F'),
    armB: (L, j) => drawArm(L, j, 'B'),
    legF: (L, j) => drawLeg(L, j, 'F'),
    legB: (L, j) => drawLeg(L, j, 'B'),
  },
  extras: [
    {
      // Short showman's cape, gold trimmed. extra.cape = hang angle (0 = down,
      // -90 = streaming straight back), extra.flap = ripple amount.
      name: 'cape', z: 'back',
      draw(L, j, p) {
        const e = p.extra || {};
        const a = (e.cape === undefined ? -28 : e.cape) * D2R;
        const fl = e.flap || 0;
        const dx = Math.sin(a), dy = -Math.cos(a); // hang direction
        const nx = Math.cos(a), ny = Math.sin(a);  // across the cape
        const ax = (j.neck[0] + j.shB[0]) / 2 - 1, ay = (j.neck[1] + j.shB[1]) / 2;
        const len = 18, top = 4, bot = 7;
        const P = (along, across, wav = 0) => [ax + dx * along + nx * across + nx * wav, ay + dy * along + ny * across + ny * wav];
        const t1 = P(0, top), t2 = P(0, -top);
        const b1 = P(len - 1, bot), bm = P(len + 1, 0, fl), b2 = P(len, -bot, fl * 0.5);
        const m1 = P(len * 0.55, (top + bot) / 2 + 0.5, -fl * 0.5);
        L.poly([t1, m1, b1, bm, b2, t2], 'm');
        L.shade('m', 'M', 'n');
        L.line(b1[0], b1[1], bm[0], bm[1], 'y', 2);
        L.line(bm[0], bm[1], b2[0], b2[1], 'y', 2);
        L.shade('y', 'Y');
      },
    },
    {
      name: 'tail', z: 'back',
      draw(L, j, p) {
        const wag = (p.extra && p.extra.tail) || 0;
        const s = Math.sin((j.lean || 0) * D2R), c = Math.cos((j.lean || 0) * D2R);
        const x = j.hip[0] - 10 + 3 * s, y = j.hip[1] + 3 * c + wag;
        L.ellipse(x, y, 2.6, 2.2, 'f');
        L.shade('f', 'F', 'h');
      },
    },
  ],
  stand: {
    hip: [0, 0], lean: 4,
    armF: [45, 65], armB: [35, 70],
    legF: { to: [5, 0] }, legB: { to: [-5, 0] },
    extra: { cape: -28, flap: 0, tail: 0 },
  },
};

// ---------------------------------------------------------------------------
// Animations

const STAND = {
  hip: [0, 0], lean: 4, head: [0, 0], headFrame: 'idle', headFlip: false, rot: 0, sx: 1, sy: 1,
  armF: [45, 65], armB: [35, 70], legF: { to: [5, 0] }, legB: { to: [-5, 0] },
  extra: { cape: -28, flap: 0, tail: 0 },
};
const AIR = {
  hip: [0, 0], lean: 2, head: [0, 0], headFrame: 'idle', headFlip: false, rot: 0, sx: 1, sy: 1,
  armF: [70, 50], armB: [-50, 50], legF: [30, -40], legB: [-15, -30],
  extra: { cape: -120, flap: 1, tail: 0 },
};
const HUG = { lean: -8, hip: [-1, 0], armF: [78, 72], armB: [70, 78], headFrame: 'flex' };

const anims = {
  // --- base overrides --------------------------------------------------------
  idle: {
    loop: true, dur: 60, step: 6, keys: [
      { t: 0, ...STAND },
      { t: 15, ease: 'io', hip: [0, -1], armF: [48, 68], armB: [38, 73], extra: { cape: -14, flap: 1, tail: 1 } },
      { t: 30, ease: 'io', hip: [0, 0], lean: 6, armF: [44, 62], armB: [34, 67], extra: { cape: -20, flap: 0, tail: 0 } },
      { t: 45, ease: 'io', hip: [0, -1], armF: [47, 67], armB: [37, 72], extra: { cape: -16, flap: -1, tail: 1 } },
      { t: 60, ease: 'io', ...STAND },
    ],
  },
  walk: {
    loop: true, dur: 44, step: 4, keys: [
      { t: 0, ...STAND, lean: 7, hip: [0, -1], legF: { to: [6, 0] }, legB: { to: [-6, 0] }, armF: [32, 65], armB: [48, 70], extra: { cape: -25, flap: 1, tail: 1 } },
      { t: 11, hip: [0, 0], lean: 5, legF: { to: [0, 0] }, legB: { to: [0, 3] }, armF: [45, 65], armB: [35, 70], extra: { cape: -20, flap: 0, tail: 0 } },
      { t: 22, hip: [0, -1], lean: 7, legF: { to: [-6, 0] }, legB: { to: [6, 0] }, armF: [58, 65], armB: [22, 70], extra: { cape: -25, flap: -1, tail: 1 } },
      { t: 33, hip: [0, 0], lean: 5, legF: { to: [0, 3] }, legB: { to: [0, 0] }, armF: [45, 65], armB: [35, 70], extra: { cape: -20, flap: 0, tail: 0 } },
      { t: 44, hip: [0, -1], lean: 7, legF: { to: [6, 0] }, legB: { to: [-6, 0] }, armF: [32, 65], armB: [48, 70], extra: { cape: -25, flap: 1, tail: 1 } },
    ],
  },
  run: {
    loop: true, dur: 24, step: 3, keys: [
      { t: 0, ...STAND, lean: 16, hip: [1, -1], legF: { to: [8, 1] }, legB: { to: [-7, 4] }, armF: [-40, 80], armB: [55, 80], extra: { cape: -80, flap: 2, tail: 1 } },
      { t: 6, hip: [1, 1], legF: { to: [1, 0] }, legB: { to: [-2, 6] }, armF: [5, 80], armB: [10, 80], extra: { cape: -72, flap: -1, tail: 0 } },
      { t: 12, hip: [1, -1], legF: { to: [-7, 4] }, legB: { to: [8, 1] }, armF: [55, 80], armB: [-40, 80], extra: { cape: -80, flap: 2, tail: 1 } },
      { t: 18, hip: [1, 1], legF: { to: [-2, 6] }, legB: { to: [1, 0] }, armF: [10, 80], armB: [5, 80], extra: { cape: -72, flap: -1, tail: 0 } },
      { t: 24, hip: [1, -1], legF: { to: [8, 1] }, legB: { to: [-7, 4] }, armF: [-40, 80], armB: [55, 80], extra: { cape: -80, flap: 2, tail: 1 } },
    ],
  },
  jump: {
    loop: true, dur: 16, step: 8, keys: [
      { t: 0, ...AIR, lean: 6, legF: [70, -100], legB: [30, -80], armF: [105, 40], armB: [-120, 40], extra: { cape: -20, flap: 1 } },
      { t: 8, armF: [112, 36], armB: [-126, 36], extra: { cape: -26, flap: -1 } },
      { t: 16, armF: [105, 40], armB: [-120, 40], extra: { cape: -20, flap: 1 } },
    ],
  },
  fall: {
    loop: true, dur: 16, step: 8, keys: [
      { t: 0, ...AIR, lean: -2, legF: [25, -30], legB: [-15, -25], armF: [120, 40], armB: [-115, 40], extra: { cape: -118, flap: 2 } },
      { t: 8, armF: [128, 36], armB: [-124, 36], extra: { cape: -126, flap: -2 } },
      { t: 16, armF: [120, 40], armB: [-115, 40], extra: { cape: -118, flap: 2 } },
    ],
  },
  djump: {
    dur: 22, keys: [
      { t: 0, ...AIR, lean: 10, legF: [90, -120], legB: [70, -110], armF: [60, 100], armB: [40, 100], rot: 0, extra: { cape: -60, flap: 1 } },
      { t: 18, rot: 360, extra: { cape: -30 } },
      { t: 22, rot: 360, legF: [70, -100], legB: [30, -80], armF: [105, 40], armB: [-120, 40] },
    ],
  },
  crouch: {
    dur: 6, keys: [
      { t: 0, ...STAND },
      { t: 6, ease: 'out', hip: [0, -4], lean: 18, armF: [40, 80], armB: [20, 85], head: [1, -1], legF: { to: [6, 0] }, legB: { to: [-6, 0] }, extra: { cape: -30 } },
    ],
  },
  land: {
    dur: 8, keys: [
      { t: 0, ...STAND, hip: [0, -4], lean: 14, armF: [-20, 40], armB: [-40, 40], legF: { to: [6, 0] }, legB: { to: [-6, 0] }, sx: 1.1, sy: 0.9, extra: { cape: -60, flap: 2 } },
      { t: 8, ease: 'out', ...STAND },
    ],
  },
  hurt: {
    dur: 12, keys: [
      { t: 0, ...STAND, headFrame: 'hurt', lean: -18, hip: [-2, -1], head: [-1, 0], armF: [80, 40], armB: [-70, -20], legF: { to: [6, 0] }, legB: { to: [-7, 0] }, extra: { cape: 20, flap: 2 } },
      { t: 12, ease: 'out', lean: -10, hip: [-1, 0], extra: { cape: -10, flap: 0 } },
    ],
  },
  hurt2: {
    dur: 12, keys: [
      { t: 0, ...STAND, headFrame: 'hurt', lean: 22, hip: [1, -3], head: [1, -1], armF: [10, 30], armB: [-20, 30], extra: { cape: -60, flap: -2 } },
      { t: 12, ease: 'out', lean: 12, hip: [0, -2] },
    ],
  },
  shield: {
    dur: 4, keys: [
      { t: 0, ...STAND },
      { t: 4, ease: 'out', hip: [0, -3], lean: 10, armF: [110, 150], armB: [95, 150], head: [0, -1], headFrame: 'flex', extra: { cape: -25 } },
    ],
  },
  roll: {
    dur: 24, keys: [
      { t: 0, ...STAND, hip: [0, -5], lean: 24, head: [1, -2], legF: [85, -125], legB: [70, -120], armF: [60, 110], armB: [50, 110], rot: 0, pivot: [0, 16], extra: { cape: -40, flap: 1 } },
      { t: 18, rot: 360, extra: { cape: -60, flap: -1 } },
      { t: 24, rot: 360, hip: [0, -2], head: [0, 0], lean: 10, legF: { to: [5, 0] }, legB: { to: [-5, 0] }, armF: [45, 65], armB: [35, 70], extra: { cape: -28, flap: 0 } },
    ],
  },
  helpless: {
    loop: true, dur: 16, step: 8, keys: [
      { t: 0, ...AIR, headFrame: 'hurt', lean: 6, legF: [20, -30], legB: [-15, -25], armF: [118, -30], armB: [-125, 30], extra: { cape: -130, flap: 2 } },
      { t: 8, armF: [126, -36], armB: [-133, 36], legF: [12, -20], extra: { cape: -138, flap: -2 } },
      { t: 16, armF: [118, -30], armB: [-125, 30], legF: [20, -30], extra: { cape: -130, flap: 2 } },
    ],
  },
  ledge: {
    loop: true, dur: 48, step: 12, keys: [
      { t: 0, ...STAND, lean: 2, hip: [0, 0], armF: [166, 10], armB: [160, 12], legF: [14, -24], legB: [-6, -16], head: [-1, -2], headFrame: 'flex', extra: { cape: 6, flap: 0 } },
      { t: 24, ease: 'io', legF: [8, -16], legB: [-12, -10], extra: { cape: 2, flap: 1 } },
      { t: 48, ease: 'io', legF: [14, -24], legB: [-6, -16], extra: { cape: 6, flap: 0 } },
    ],
  },
  grab: {
    dur: 32, keys: [
      { t: 0, ...STAND },
      { t: 3, ease: 'out', lean: -4, armF: [120, -20], armB: [-90, 10], headFrame: 'atk', extra: { cape: -10 } },
      { t: 6, ease: 'in', lean: 20, hip: [3, -2], armF: [90, 10], armB: [86, 14], legF: { to: [10, 0] }, extra: { cape: -70, flap: 2 } },
      { t: 10, lean: 22 },
      { t: 32, ease: 'io', ...STAND },
    ],
  },
  grabhold: {
    loop: true, dur: 24, step: 12, keys: [
      { t: 0, ...STAND, lean: 8, hip: [1, -1], armF: [86, 12], armB: [78, 18], headFrame: 'grin', extra: { cape: -24, flap: 1 } },
      { t: 12, armF: [84, 14], armB: [76, 20], hip: [1, -2], extra: { cape: -20, flap: -1 } },
      { t: 24, armF: [86, 12], armB: [78, 18], hip: [1, -1], extra: { cape: -24, flap: 1 } },
    ],
  },
  taunt: { // "Can't hear you!" — cups an ear to the crowd, then pumps a fist
    dur: 64, keys: [
      { t: 0, ...STAND },
      { t: 8, ease: 'out', headFrame: 'grin', lean: -8, head: [-1, 0], armF: [60, 40], armB: [150, 145], extra: { cape: -36, flap: 2, tail: 1 } },
      { t: 22, lean: -10, armB: [152, 148], hip: [0, 1], extra: { cape: -40, flap: -2, tail: 0 } },
      { t: 30, ease: 'in', headFrame: 'atk', head: [0, 0], lean: 0, armF: [122, 22], armB: [-40, 60], hip: [0, -1], extra: { cape: -20, flap: 2, tail: 1 } },
      { t: 36, armF: [112, 40], hip: [0, 0] },
      { t: 42, ease: 'in', armF: [124, 18], hip: [0, -1], extra: { cape: -26, flap: -2 } },
      { t: 48, armF: [112, 40], headFrame: 'grin' },
      { t: 64, ease: 'io', ...STAND },
    ],
  },
  win: {
    loop: true, dur: 48, step: 6, keys: [
      { t: 0, ...STAND, headFrame: 'grin', lean: -6, armF: [25, -115], armB: [172, 30], sx: 1.04, legF: { to: [7, 0] }, legB: { to: [-7, 0] }, extra: { cape: -40, flap: 2, tail: 1 } },
      { t: 24, ease: 'io', armB: [176, 50], hip: [0, 1], sx: 1.07, extra: { cape: -48, flap: -2, tail: 0 } },
      { t: 48, ease: 'io', armB: [172, 30], hip: [0, 0], sx: 1.04, extra: { cape: -40, flap: 2, tail: 1 } },
    ],
  },
  lose: {
    loop: true, dur: 40, step: 8, keys: [
      { t: 0, ...STAND, lean: 14, hip: [0, -1], armF: [10, 20], armB: [0, 20], head: [1, -2], headFrame: 'hurt', extra: { cape: 0 } },
      { t: 20, ease: 'io', hip: [0, -2], armF: [12, 24] },
      { t: 40, ease: 'io', hip: [0, -1], armF: [10, 20] },
    ],
  },
  entrance: {
    dur: 50, keys: [
      { t: 0, ...STAND, hip: [0, -5], lean: 20, armF: [-20, 40], armB: [-40, 40], sx: 1.1, sy: 0.9, extra: { cape: -90, flap: 2 } },
      { t: 12, ease: 'out', sx: 1, sy: 1, hip: [0, 0], lean: -4, armF: [100, 85], armB: [-100, -85], headFrame: 'grin', extra: { cape: -40 } },
      { t: 36, armF: [104, 92], armB: [-104, -92] },
      { t: 50, ease: 'io', ...STAND },
    ],
  },

  // --- ground normals -------------------------------------------------------
  jab: {
    dur: 16, keys: [
      { t: 0, ...STAND },
      { t: 3, ease: 'out', headFrame: 'atk', lean: -2, hip: [-1, 0], armF: [155, 30], extra: { cape: -10 } },
      { t: 5, ease: 'in', lean: 12, hip: [2, -1], armF: [72, 18], extra: { cape: -40, flap: 1 } },
      { t: 8, armF: [58, 18] },
      { t: 16, ease: 'io', ...STAND },
    ],
  },
  jab2: {
    dur: 18, keys: [
      { t: 0, ...STAND, headFrame: 'atk', lean: 12, hip: [2, -1], armF: [58, 18] },
      { t: 3, ease: 'out', armB: [160, 30], armF: [20, 70], lean: 6 },
      { t: 5, ease: 'in', armB: [82, 14], lean: 16, hip: [3, -1], extra: { cape: -45, flap: -1 } },
      { t: 9, armB: [70, 16] },
      { t: 18, ease: 'io', ...STAND },
    ],
  },
  jab3: {
    dur: 30, keys: [
      { t: 0, ...STAND, headFrame: 'atk', lean: 16, hip: [3, -1], armB: [70, 16], armF: [20, 70] },
      { t: 5, ease: 'out', lean: -8, hip: [-2, 0], armF: [-30, 100], armB: [-45, 100], extra: { cape: -5 } },
      { t: 8, ease: 'in', lean: 20, hip: [4, -1], armF: [92, 4], armB: [86, 8], legF: { to: [10, 0] }, extra: { cape: -80, flap: 2 } },
      { t: 14, armF: [96, 2] },
      { t: 30, ease: 'io', ...STAND },
    ],
  },
  ftilt: {
    dur: 32, keys: [
      { t: 0, ...STAND },
      { t: 6, ease: 'out', headFrame: 'atk', lean: 16, hip: [-2, -2], armF: [60, 70], armB: [50, 70], extra: { cape: -40 } },
      { t: 9, ease: 'in', lean: -18, hip: [5, -1], armF: [-55, 30], armB: [-65, 30], legF: { to: [10, 0] }, legB: { to: [-3, 0] }, sx: 1.06, extra: { cape: 10, flap: 2 } },
      { t: 14, lean: -20 },
      { t: 32, ease: 'io', ...STAND },
    ],
  },
  utilt: {
    dur: 30, keys: [
      { t: 0, ...STAND },
      { t: 5, ease: 'out', hip: [0, -3], lean: 12, armF: [45, 70], armB: [30, 70], headFrame: 'atk' },
      { t: 8, ease: 'in', hip: [0, 1], lean: -6, armF: [160, 15], armB: [150, 25], extra: { cape: -5, flap: 2 } },
      { t: 11, armF: [182, 0], armB: [176, 2] },
      { t: 16, armF: [185, 0] },
      { t: 30, ease: 'io', ...STAND },
    ],
  },
  dtilt: {
    dur: 26, keys: [
      { t: 0, ...STAND, hip: [0, -4], lean: 22, armF: [30, 60], legF: { to: [6, 0] }, legB: { to: [-6, 0] } },
      { t: 4, ease: 'out', headFrame: 'atk', armF: [-25, 40], extra: { cape: -40 } },
      { t: 7, ease: 'in', armF: [82, 4], hip: [2, -5], lean: 28, legF: { to: [9, 0] }, extra: { cape: -70, flap: 1 } },
      { t: 10, armF: [98, 4] },
      { t: 26, ease: 'io', ...STAND },
    ],
  },
  dash: {
    dur: 40, keys: [
      { t: 0, ...STAND, lean: 18, hip: [2, -2], headFrame: 'atk', extra: { cape: -80, flap: 2 } },
      { t: 5, ease: 'out', hip: [0, -4], lean: 14, armF: [-40, 50], armB: [-50, 50], legF: { to: [5, 0] }, legB: { to: [-5, 0] } },
      { t: 9, ease: 'in', hip: [0, 8], lean: -55, legF: [95, 0], legB: [85, -5], armF: [-125, 30], armB: [-140, 30], extra: { cape: 40, flap: 2 } },
      { t: 16, hip: [1, 8], legF: [98, 0], legB: [88, -5] },
      { t: 24, ease: 'in', hip: [0, -4], lean: -30, legF: { to: [8, 0] }, legB: { to: [-2, 0] }, armF: [-60, 40], armB: [-80, 40], headFrame: 'idle', extra: { cape: 0 } },
      { t: 40, ease: 'io', ...STAND },
    ],
  },

  // --- strong attacks ---------------------------------------------------------
  fstrong: {
    dur: 56, keys: [
      { t: 0, ...STAND },
      { t: 10, ease: 'out', headFrame: 'atk', lean: -12, hip: [-2, 1], armF: [172, 22], armB: [176, 14], extra: { cape: 0, flap: 1 } },
      { t: 14, ease: 'in', armF: [130, 12], armB: [134, 8], lean: 4 },
      { t: 17, ease: 'in', lean: 26, hip: [4, -4], armF: [62, 10], armB: [66, 6], legF: { to: [11, 0] }, extra: { cape: -95, flap: 2 } },
      { t: 19, armF: [42, 10], armB: [46, 6] },
      { t: 32, lean: 24 },
      { t: 56, ease: 'io', ...STAND },
    ],
  },
  ustrong: {
    dur: 50, keys: [
      { t: 0, ...STAND },
      { t: 8, ease: 'out', headFrame: 'atk', hip: [0, -5], lean: 18, armF: [-10, 50], armB: [-20, 50], extra: { cape: -50 } },
      { t: 12, ease: 'in', hip: [0, 2], lean: -8, armF: [168, 6], armB: [160, 10], legF: { to: [3, 0] }, legB: { to: [-3, 0] }, extra: { cape: 0, flap: 2 } },
      { t: 15, armF: [186, 0], armB: [180, 2] },
      { t: 26, armF: [188, 0] },
      { t: 50, ease: 'io', ...STAND },
    ],
  },
  dstrong: {
    dur: 54, keys: [
      { t: 0, ...STAND },
      { t: 8, ease: 'out', headFrame: 'atk', hip: [0, 1], lean: -8, legF: [100, -90], armF: [130, 30], armB: [-110, 30], extra: { cape: -40 } },
      { t: 14, ease: 'in', legF: { to: [8, 0] }, hip: [0, -5], lean: 14, armF: [40, 40], armB: [-30, 40], sx: 1.08, sy: 0.92, extra: { cape: -90, flap: 2 } },
      { t: 18, sx: 1, sy: 1 },
      { t: 30, hip: [0, -4] },
      { t: 54, ease: 'io', ...STAND },
    ],
  },

  // --- aerials -----------------------------------------------------------------
  nair: {
    dur: 36, keys: [
      { t: 0, ...AIR },
      { t: 4, ease: 'out', headFrame: 'atk', armF: [60, 100], armB: [40, 100], legF: [60, -100], legB: [40, -90], extra: { cape: -60 } },
      { t: 7, ease: 'in', armF: [118, 0], armB: [-118, 0], legF: [48, 0], legB: [-48, 0], sx: 1.06, sy: 1.06, extra: { cape: -150, flap: 2 } },
      { t: 18, armF: [114, 0], armB: [-114, 0] },
      { t: 36, ease: 'io', ...AIR },
    ],
  },
  fair: {
    dur: 40, keys: [
      { t: 0, ...AIR },
      { t: 6, ease: 'out', headFrame: 'atk', armF: [172, 22], armB: [176, 14], lean: -12, extra: { cape: -90 } },
      { t: 10, ease: 'in', armF: [68, 10], armB: [72, 6], lean: 20, extra: { cape: -150, flap: 2 } },
      { t: 13, armF: [40, 10], armB: [44, 6] },
      { t: 22, lean: 16 },
      { t: 40, ease: 'io', ...AIR },
    ],
  },
  bair: {
    dur: 32, keys: [
      { t: 0, ...AIR },
      { t: 5, ease: 'out', lean: 18, hip: [1, 0], legF: [60, -90], legB: [40, -80], headFrame: 'atk' },
      { t: 8, ease: 'in', lean: 34, hip: [-4, 1], headFlip: true, legB: [-70, -10], legF: [20, -30], armF: [40, 60], armB: [60, 60], extra: { cape: -170, flap: 2, tail: 2 } },
      { t: 14, lean: 32 },
      { t: 20, headFlip: false },
      { t: 32, ease: 'io', ...AIR },
    ],
  },
  uair: {
    dur: 30, keys: [
      { t: 0, ...AIR },
      { t: 4, ease: 'out', headFrame: 'atk', armF: [100, -10], armB: [-100, 10], lean: 4 },
      { t: 7, ease: 'in', armF: [178, 4], armB: [172, 6], lean: -6, extra: { cape: -100, flap: 2 } },
      { t: 12, armF: [182, 2] },
      { t: 30, ease: 'io', ...AIR },
    ],
  },
  dair: {
    dur: 44, keys: [
      { t: 0, ...AIR },
      { t: 6, ease: 'out', headFrame: 'atk', armF: [170, 40], armB: [-100, 40], lean: -10, legF: [40, -60], extra: { cape: -100 } },
      { t: 11, ease: 'in', armF: [12, 160], armB: [-40, 60], lean: 22, legF: [-20, -60], legB: [-40, -50], extra: { cape: -175, flap: 2 } },
      { t: 28, armF: [10, 162] },
      { t: 44, ease: 'io', ...AIR },
    ],
  },

  // --- specials ----------------------------------------------------------------
  bearhug: {
    dur: 50, keys: [
      { t: 0, ...STAND },
      { t: 5, ease: 'out', headFrame: 'grin', lean: -8, hip: [-2, 0], armF: [125, -25], armB: [-115, 20], extra: { cape: -30, flap: 2 } },
      { t: 11, armF: [128, -28], armB: [-120, 22], extra: { cape: -26, flap: -2 } },
      { t: 14, ease: 'in', headFrame: 'atk', hip: [5, -2], lean: 22, armF: [92, 40], armB: [86, 46], legF: { to: [12, 0] }, extra: { cape: -85, flap: 2 } },
      { t: 18, armF: [90, 60], armB: [84, 64] },
      { t: 30, lean: 18 },
      { t: 50, ease: 'io', ...STAND },
    ],
  },
  hugsqueeze: {
    dur: 34, keys: [
      { t: 0, ...STAND, ...HUG, extra: { cape: -30, flap: 1 } },
      { t: 8, ease: 'io', lean: -12, hip: [-1, 1] },
      { t: 10, ease: 'in', sx: 1.08, sy: 0.95, armF: [74, 82], armB: [66, 88], extra: { cape: -40, flap: -2 } },
      { t: 16, ease: 'out', sx: 1, sy: 1, armF: [78, 72], armB: [70, 78] },
      { t: 20, lean: -14 },
      { t: 22, ease: 'in', sx: 1.1, sy: 0.94, armF: [74, 84], armB: [66, 90], extra: { cape: -46, flap: 2 } },
      { t: 28, ease: 'out', sx: 1, sy: 1, armF: [78, 72], armB: [70, 78] },
      { t: 34, hip: [-1, -2], lean: -6 },
    ],
  },
  hugslam: {
    dur: 46, keys: [
      { t: 0, ...STAND, ...HUG, hip: [-1, -2], lean: -6, pivot: [0, 2], extra: { cape: -30 } },
      { t: 6, ease: 'in', headFrame: 'atk', rot: -30, lean: -10, armF: [140, 40], armB: [132, 44], extra: { cape: 10, flap: 2 } },
      { t: 12, ease: 'in', rot: -62, armF: [175, 20], armB: [168, 24] },
      { t: 16, ease: 'in', rot: -88, armF: [184, 6], armB: [178, 8], sx: 1.06, sy: 0.96, extra: { cape: 40, flap: -2 } },
      { t: 26, sx: 1, sy: 1 },
      { t: 36, ease: 'io', rot: 0, hip: [0, -5], lean: 14, armF: [40, 60], armB: [20, 60], headFrame: 'grin', extra: { cape: -40 } },
      { t: 46, ease: 'io', ...STAND },
    ],
  },
  hugair: {
    dur: 36, keys: [
      { t: 0, ...AIR },
      { t: 6, ease: 'out', headFrame: 'grin', armF: [125, -25], armB: [-115, 20], lean: -6, extra: { cape: -120 } },
      { t: 10, ease: 'in', headFrame: 'atk', armF: [92, 30], armB: [86, 36], lean: 16, extra: { cape: -160, flap: 2 } },
      { t: 14, armF: [90, 50], armB: [84, 54] },
      { t: 36, ease: 'io', ...AIR },
    ],
  },
  lariat: {
    dur: 62, keys: [
      { t: 0, ...STAND },
      { t: 5, ease: 'out', headFrame: 'atk', lean: -6, hip: [-2, -1], armF: [-80, 20], armB: [40, 60], extra: { cape: -20 } },
      { t: 10, ease: 'in', lean: 20, hip: [1, -1], armF: [94, 0], armB: [-40, 70], legF: { to: [8, 1] }, legB: { to: [-7, 4] }, extra: { cape: -88, flap: 2, tail: 1 } },
      { t: 14, hip: [1, 1], legF: { to: [1, 0] }, legB: { to: [-2, 6] }, extra: { cape: -80, flap: -2, tail: 0 } },
      { t: 18, hip: [1, -1], legF: { to: [-7, 4] }, legB: { to: [8, 1] }, extra: { cape: -88, flap: 2, tail: 1 } },
      { t: 22, hip: [1, 1], legF: { to: [-2, 6] }, legB: { to: [1, 0] }, extra: { cape: -80, flap: -2, tail: 0 } },
      { t: 26, hip: [1, -1], legF: { to: [8, 1] }, legB: { to: [-7, 4] }, extra: { cape: -88, flap: 2, tail: 1 } },
      { t: 30, hip: [1, 1], legF: { to: [1, 0] }, legB: { to: [-2, 6] }, extra: { cape: -80, flap: -2, tail: 0 } },
      { t: 34, hip: [1, -1], legF: { to: [-7, 4] }, legB: { to: [8, 1] }, extra: { cape: -88, flap: 2 } },
      { t: 38, ease: 'out', lean: 6, armF: [150, 10], armB: [-60, 40], legF: { to: [9, 0] }, legB: { to: [-6, 0] }, hip: [2, -3], extra: { cape: -30, flap: -2 } },
      { t: 48, lean: 4 },
      { t: 62, ease: 'io', ...STAND },
    ],
  },
  dive: {
    dur: 96, keys: [
      { t: 0, ...STAND, hip: [0, -5], lean: 16, armF: [-30, 40], armB: [-40, 40], headFrame: 'atk', extra: { cape: -60 } },
      { t: 6, ease: 'in', hip: [0, 2], lean: -6, armF: [170, 10], armB: [160, 10], legF: [20, -30], legB: [-10, -20], extra: { cape: 0, flap: 2 } },
      { t: 20, ease: 'out', headFrame: 'grin', armF: [118, -10], armB: [-118, 10], lean: -10, legF: [30, -50], legB: [-20, -40], extra: { cape: -40, flap: -2 } },
      { t: 30, armF: [122, -14], armB: [-122, 14] },
      { t: 38, ease: 'in', headFrame: 'atk', rot: 70, lean: 4, armF: [150, 20], armB: [140, 24], legF: [-10, -20], legB: [-25, -15], extra: { cape: -170, flap: 2 } },
      { t: 60, extra: { cape: -165, flap: -2 } },
      { t: 96, extra: { cape: -170, flap: 2 } },
    ],
  },
  diveland: {
    dur: 30, keys: [
      { t: 0, ...STAND, headFrame: 'hurt', rot: 80, pivot: [0, 8], hip: [0, -6], armF: [150, 20], armB: [140, 24], legF: [-10, -20], legB: [-25, -15], extra: { cape: -40, flap: 2 } },
      { t: 10, armF: [150, 20], extra: { cape: -30, flap: -1 } },
      { t: 20, ease: 'out', rot: 0, hip: [0, -5], lean: 20, headFrame: 'grin', armF: [40, 60], armB: [20, 60], legF: { to: [6, 0] }, legB: { to: [-6, 0] }, extra: { cape: -30 } },
      { t: 30, ease: 'io', ...STAND },
    ],
  },
  flex: {
    dur: 60, keys: [
      { t: 0, ...STAND },
      { t: 5, ease: 'out', headFrame: 'flex', hip: [0, -2], lean: -4, armF: [100, 88], armB: [-100, -88], sx: 1.06, legF: { to: [7, 0] }, legB: { to: [-7, 0] }, extra: { cape: -50, flap: 2 } },
      { t: 15, ease: 'io', sx: 1.02, hip: [0, -1], extra: { cape: -46, flap: -2 } },
      { t: 25, ease: 'io', sx: 1.07, hip: [0, -2], extra: { cape: -52, flap: 2 } },
      { t: 35, ease: 'io', sx: 1.02, hip: [0, -1], extra: { cape: -46, flap: -2 } },
      { t: 44, ease: 'out', sx: 1, hip: [0, -4], lean: 12, armF: [40, 110], armB: [20, 110], extra: { cape: -30 } },
      { t: 48, ease: 'in', headFrame: 'atk', sx: 1.1, sy: 1.04, hip: [0, 0], lean: -8, armF: [125, 40], armB: [-125, -40], extra: { cape: -110, flap: 2 } },
      { t: 52, sx: 1, sy: 1 },
      { t: 60, ease: 'io', ...STAND },
    ],
  },

  // --- throws ------------------------------------------------------------------
  throwf: { // giant swing — the code flips facing at the "side-on" frames
    dur: 60, keys: [
      { t: 0, ...STAND, lean: 8, hip: [1, -1], armF: [86, 12], armB: [78, 18] },
      { t: 6, ease: 'out', lean: 14, hip: [0, -4], armF: [55, 15], armB: [50, 18], headFrame: 'atk' },
      { t: 10, ease: 'in', lean: -14, hip: [0, -1], armF: [96, 0], armB: [92, 0], extra: { cape: -60, flap: 2 } },
      { t: 14, armF: [55, 50], armB: [50, 54], lean: -18, extra: { cape: -90, flap: -2 } },
      { t: 18, armF: [96, 0], armB: [92, 0], lean: -14, extra: { cape: -60, flap: 2 } },
      { t: 22, armF: [55, 50], armB: [50, 54], lean: -18, extra: { cape: -90, flap: -2 } },
      { t: 26, armF: [96, 0], armB: [92, 0], lean: -16, extra: { cape: -70, flap: 2 } },
      { t: 29, armF: [55, 50], armB: [50, 54], lean: -20, extra: { cape: -95, flap: -2 } },
      { t: 32, armF: [96, 0], armB: [92, 0], lean: -18, extra: { cape: -75, flap: 2 } },
      { t: 35, armF: [55, 50], armB: [50, 54], lean: -20, extra: { cape: -95, flap: -2 } },
      { t: 38, armF: [100, 0], armB: [96, 0], lean: -16, extra: { cape: -80, flap: 2 } },
      { t: 42, ease: 'in', armF: [110, -4], armB: [104, 0], lean: 14, hip: [3, -2], legF: { to: [9, 0] }, headFrame: 'grin', extra: { cape: -40, flap: -2 } },
      { t: 48, lean: 12 },
      { t: 60, ease: 'io', ...STAND },
    ],
  },
  throwb: { // bridging suplex
    dur: 50, keys: [
      { t: 0, ...STAND, lean: 8, hip: [1, -1], armF: [86, 12], armB: [78, 18], pivot: [0, 2] },
      { t: 5, ease: 'out', hip: [0, -4], lean: 16, armF: [70, 60], armB: [62, 64], headFrame: 'flex', extra: { cape: -30 } },
      { t: 12, ease: 'in', hip: [0, 0], lean: -8, rot: -45, armF: [160, 30], armB: [152, 32], headFrame: 'atk', extra: { cape: 10, flap: 2 } },
      { t: 18, ease: 'in', rot: -90, armF: [186, 8], armB: [180, 10], sx: 1.06, sy: 0.95, extra: { cape: 50, flap: -2 } },
      { t: 28, sx: 1, sy: 1 },
      { t: 38, ease: 'io', rot: 0, hip: [0, -5], lean: 14, armF: [40, 60], armB: [20, 60], headFrame: 'grin', extra: { cape: -40 } },
      { t: 50, ease: 'io', ...STAND },
    ],
  },
  throwu: { // military press
    dur: 52, keys: [
      { t: 0, ...STAND, lean: 8, hip: [1, -1], armF: [86, 12], armB: [78, 18] },
      { t: 6, ease: 'out', hip: [0, -5], lean: 12, armF: [60, 70], armB: [52, 74], headFrame: 'flex' },
      { t: 12, ease: 'in', hip: [0, 1], lean: -4, armF: [178, 4], armB: [172, 6], headFrame: 'grin', extra: { cape: -10, flap: 2 } },
      { t: 18, ease: 'io', hip: [0, -1], armF: [160, 40], armB: [154, 42], extra: { cape: -14, flap: -2 } },
      { t: 24, ease: 'io', hip: [0, 1], armF: [178, 4], armB: [172, 6], extra: { cape: -10, flap: 2 } },
      { t: 29, ease: 'io', hip: [0, -3], armF: [150, 55], armB: [146, 58], lean: 4 },
      { t: 34, ease: 'in', hip: [0, 2], lean: -6, armF: [184, 0], armB: [178, 2], headFrame: 'atk', extra: { cape: 0, flap: -2 } },
      { t: 40, armF: [186, 0] },
      { t: 52, ease: 'io', ...STAND },
    ],
  },
  throwd: { // belly flop
    dur: 48, keys: [
      { t: 0, ...STAND, lean: 8, hip: [1, -1], armF: [86, 12], armB: [78, 18] },
      { t: 5, ease: 'in', lean: 30, hip: [2, -4], armF: [40, 20], armB: [35, 22], headFrame: 'atk' },
      { t: 13, ease: 'out', hip: [0, 9], lean: -6, armF: [140, 20], armB: [-140, -20], legF: [20, -40], legB: [-10, -30], headFrame: 'grin', extra: { cape: -10, flap: 2 } },
      { t: 18, hip: [0, 10] },
      { t: 24, ease: 'in', rot: 82, pivot: [0, 6], hip: [2, 0], armF: [150, 20], armB: [140, 20], legF: [-10, -20], legB: [-20, -20], headFrame: 'atk', sx: 1.08, sy: 0.92, extra: { cape: -160, flap: -2 } },
      { t: 32, sx: 1, sy: 1 },
      { t: 40, ease: 'out', rot: 0, hip: [0, -5], lean: 18, armF: [40, 60], armB: [20, 60], legF: { to: [6, 0] }, legB: { to: [-6, 0] }, headFrame: 'grin', extra: { cape: -30 } },
      { t: 48, ease: 'io', ...STAND },
    ],
  },
};

// ---------------------------------------------------------------------------
// Crowd Hype

const HYPE_MAX = 100;
function addHype(f, n) {
  if (!f || !f.data) return;
  const before = f.data.hype || 0;
  f.data.hype = Math.min(HYPE_MAX, before + n);
  if (n > 0) f.fx('oso:sparkle', { x: 4, y: f.stats.h + 4 });
  if (before < HYPE_MAX && f.data.hype >= HYPE_MAX) {
    f.flash = 10; f.sfx('buff', 0.9);
    f.fx('oso:showstar', { x: 2, y: 15 });
  }
}
const hypeFull = (f) => !!(f && f.data && (f.data.hype || 0) >= HYPE_MAX);

// Called right after a throw/slam has launched `t`: SHOWSTOPPER if the meter was
// full when the throw started, otherwise feed the meter.
function showOrHype(f, t, w, baseDmg, gain) {
  if (!f || !t) return;
  if (f.moveData && f.moveData.show) {
    const extra = baseDmg * 0.35;
    t.pct += extra; t.tally.taken += extra; f.tally.dealt += extra;
    t.kbx *= 1.35; t.kby *= 1.35; t.launchK *= 1.35;
    t.hitstun = Math.round(t.hitstun * 1.3);
    f.data.hype = 0;
    f.data.showT = 50;
    w.emit({ type: 'shake', amt: 9 });
    w.emit({ type: 'fx', name: 'oso:showstar', x: t.x, y: t.y - t.stats.h * 0.5, dir: f.facing, owner: f.id, pal: f.pal, char: 'oso' });
    w.emit({ type: 'fx', name: 'rocks', x: t.x, y: f.y, dir: 1 });
    f.sfx('explode', 0.9);
  } else addHype(f, gain);
}

// Hold a grabbed fighter at a pose-space point (or by the front hand).
function holdAt(f, t, p) {
  if (!t) return;
  if (p) { t.x = f.x + f.facing * p[0]; t.y = Math.min(f.y, f.y - p[1]); }
  else {
    const h = f.jointPos('handF');
    t.x = h[0] + f.facing * (t.stats.w * 0.6);
    t.y = Math.min(f.y, h[1] + t.stats.h * 0.55);
  }
  t.facing = -f.facing; t.vx = 0; t.vy = 0; t.kbx = 0; t.kby = 0; t.ground = null;
}
function holding(f) { const t = f.grabbing; return t && t.grabbedBy === f && !t.dead ? t : null; }
function releaseHeld(f) {
  const t = f.grabbing;
  if (!t) return;
  f.grabbing = null;
  if (t.grabbedBy === f) t.releaseFromGrab();
}
// Let go and launch the held fighter (like a throw release).
function launchHeld(f, w, hit) {
  const t = holding(f);
  if (!t) return null;
  f.grabbing = null; t.grabbedBy = null;
  const c = t.center();
  w.applyHit(f, t, { element: 'normal', isThrow: true, hitlag: 0.6, ...hit }, { x: c[0], y: c[1] });
  return t;
}

// ---------------------------------------------------------------------------
// Moves

const throwHype = (dmg, gain) => (f, t, w) => showOrHype(f, t, w, dmg, gain);
const showStart = (f) => { f.moveData.show = hypeFull(f); };

const moves = {
  jab: {
    anim: 'jab', total: 16, sfx: { 3: 'swingS' }, next: { from: 7, move: 'jab2' },
    hitboxes: [
      { start: 5, end: 7, at: 'handF', r: 6, dmg: 3, angle: 70, bkb: 1.8, kbg: 0.4 },
      { start: 5, end: 7, at: 'elF', r: 5, dmg: 3, angle: 70, bkb: 1.8, kbg: 0.4 },
    ],
  },
  jab2: {
    anim: 'jab2', total: 18, sfx: { 3: 'swingS' }, next: { from: 8, move: 'jab3' },
    hitboxes: [
      { start: 5, end: 7, at: 'handB', r: 6, dmg: 3, angle: 70, bkb: 1.8, kbg: 0.4 },
      { start: 5, end: 7, at: 'elB', r: 5, dmg: 3, angle: 70, bkb: 1.8, kbg: 0.4 },
    ],
  },
  jab3: {
    anim: 'jab3', total: 30, sfx: { 6: 'swingM' },
    hitboxes: [
      { start: 8, end: 10, at: 'handF', r: 8, dmg: 5, angle: 40, bkb: 2.7, kbg: 1.6 },
      { start: 8, end: 10, at: 'elF', r: 6, dmg: 5, angle: 40, bkb: 2.7, kbg: 1.6 },
    ],
  },
  ftilt: { // belly bump
    anim: 'ftilt', total: 32, sfx: { 7: 'swingM' },
    hitboxes: [
      { start: 9, end: 12, at: 'hip', off: [8, 5], r: 9, dmg: 10, angle: 35, bkb: 2.9, kbg: 2.5 },
      { start: 9, end: 12, at: 'chest', off: [4, 0], r: 7, dmg: 9, angle: 35, bkb: 2.8, kbg: 2.3 },
    ],
  },
  utilt: { // crowd clap
    anim: 'utilt', total: 30, sfx: { 6: 'swingM' },
    hitboxes: [
      { start: 8, end: 12, at: 'handF', r: 8, dmg: 9, angle: 88, bkb: 2.9, kbg: 2.2 },
      { start: 8, end: 12, at: 'handB', r: 7, dmg: 8, angle: 88, bkb: 2.9, kbg: 2.0 },
      { start: 7, end: 9, at: 'head', r: 7, dmg: 7, angle: 85, bkb: 2.7, kbg: 1.8 },
    ],
  },
  dtilt: { // floor sweep
    anim: 'dtilt', total: 26, sfx: { 5: 'swingS' },
    hitboxes: [
      { start: 7, end: 10, at: 'handF', r: 6, dmg: 8, angle: 78, bkb: 2.6, kbg: 1.6 },
      { start: 7, end: 10, at: 'elF', r: 5, dmg: 7, angle: 78, bkb: 2.6, kbg: 1.5 },
    ],
  },
  dash: { // dropkick
    anim: 'dash', total: 40, sfx: { 8: 'whoosh' }, friction: 0.35,
    vel: [{ f: 1, vx: 3.4 }, { from: 9, to: 15, vx: 3.4 }],
    events: { 22: (f) => { f.fx('dustLand', { x: -6, y: 0 }); f.sfx('land', 0.7); } },
    hitboxes: [
      { start: 9, end: 15, at: 'footF', r: 7, dmg: 11, angle: 40, bkb: 3.0, kbg: 2.3 },
      { start: 9, end: 15, at: 'kneeF', r: 6, dmg: 9, angle: 40, bkb: 3.0, kbg: 2.0 },
    ],
  },

  fstrong: { // double axe handle
    anim: 'fstrong', total: 56, charge: { frame: 10, max: 60, mult: 0.4 }, sfx: { 14: 'swingL' },
    armor: [{ start: 4, end: 15, heavy: 4.5 }],
    events: { 18: (f) => { f.fx('oso:quake', { x: 24, y: 0 }); f.world.emit({ type: 'shake', amt: 3 }); } },
    hitboxes: [
      { start: 16, end: 19, at: 'handF', r: 9, dmg: 18, angle: 40, bkb: 3.5, kbg: 6.3 },
      { start: 16, end: 19, at: 'elF', r: 7, dmg: 15, angle: 40, bkb: 3.3, kbg: 5.6 },
    ],
  },
  ustrong: { // sky heave
    anim: 'ustrong', total: 50, charge: { frame: 8, max: 60, mult: 0.4 }, sfx: { 11: 'swingL' },
    armor: [{ start: 3, end: 11, heavy: 4.5 }],
    hitboxes: [
      { start: 12, end: 16, at: 'handF', r: 9, dmg: 16, angle: 88, bkb: 3.4, kbg: 5.8 },
      { start: 12, end: 16, at: 'handB', r: 8, dmg: 15, angle: 88, bkb: 3.3, kbg: 5.4 },
      { start: 11, end: 14, at: 'head', r: 8, dmg: 13, angle: 86, bkb: 3.2, kbg: 4.8 },
    ],
  },
  dstrong: { // ring-shaker stomp
    anim: 'dstrong', total: 54, charge: { frame: 8, max: 60, mult: 0.4 }, sfx: { 12: 'swingM' },
    events: {
      14: (f) => {
        f.fx('oso:quake', { x: 18, y: 0 }); f.fx('oso:quake', { x: -18, y: 0, dir: -f.facing });
        f.sfx('thud'); f.world.emit({ type: 'shake', amt: 4 });
      },
    },
    hitboxes: [
      { start: 14, end: 17, x: 18, y: 5, r: 10, dmg: 15, angle: 30, bkb: 3.3, kbg: 5.4 },
      { start: 14, end: 17, x: -18, y: 5, r: 10, dmg: 15, angle: 150, bkb: 3.3, kbg: 5.4 },
      { start: 14, end: 16, x: 0, y: 4, r: 9, dmg: 13, angle: 80, bkb: 3.2, kbg: 4.6 },
    ],
  },

  nair: { // star splash
    anim: 'nair', total: 36, landLag: 8, autocancel: [4, 24], sfx: { 6: 'swingM' },
    hitboxes: [
      { start: 7, end: 10, at: 'chest', r: 13, dmg: 10, angle: 50, bkb: 2.8, kbg: 2.8, dir: 'away' },
      { start: 11, end: 18, at: 'chest', r: 12, dmg: 6, angle: 50, bkb: 2.4, kbg: 1.6, dir: 'away' },
    ],
  },
  fair: { // air axe handle
    anim: 'fair', total: 40, landLag: 13, autocancel: [4, 26], sfx: { 8: 'swingL' },
    hitboxes: [
      { start: 10, end: 13, at: 'handF', r: 8, dmg: 13, angle: 40, bkb: 3.2, kbg: 4.3 },
      { start: 10, end: 13, at: 'elF', r: 7, dmg: 11, angle: 40, bkb: 3.0, kbg: 4.0 },
    ],
  },
  bair: { // rump bump
    anim: 'bair', total: 32, landLag: 10, autocancel: [3, 20], sfx: { 6: 'swingM' },
    hitboxes: [
      { start: 8, end: 12, at: 'hip', off: [-8, 0], r: 9, dmg: 12, angle: 145, bkb: 3.0, kbg: 4.2 },
      { start: 8, end: 12, at: 'chest', off: [-6, 0], r: 7, dmg: 10, angle: 145, bkb: 2.9, kbg: 3.4 },
    ],
  },
  uair: { // overhead clap
    anim: 'uair', total: 30, landLag: 8, autocancel: [3, 20], sfx: { 5: 'swingM' },
    hitboxes: [
      { start: 7, end: 11, at: 'handF', r: 9, dmg: 9, angle: 85, bkb: 2.7, kbg: 3.0 },
      { start: 7, end: 11, at: 'handB', r: 8, dmg: 8, angle: 85, bkb: 2.7, kbg: 2.8 },
    ],
  },
  dair: { // elbow drop: a showman's hang at the top, then he plummets
    anim: 'dair', total: 44, landLag: 16, autocancel: [5, 32], sfx: { 9: 'swingL' },
    gravity: (t) => (t < 9 ? 0.15 : 1.2),
    vel: [{ f: 1, vy: 0.6 }, { f: 9, vy: -5.5 }],
    hitboxes: [
      { start: 9, end: 13, at: 'elF', r: 7, dmg: 13, angle: 275, bkb: 2.4, kbg: 3.8 },
      { start: 14, end: 26, at: 'elF', r: 7, dmg: 8, angle: 70, bkb: 2.5, kbg: 2.0 },
      { start: 9, end: 26, at: 'hip', r: 9, dmg: 7, angle: 70, bkb: 2.4, kbg: 1.8 },
    ],
  },

  grab: {
    anim: 'grab', total: 32, grab: { start: 5, end: 8, x: 19, y: 18, r: 9 },
    onGrab(f, t) {
      f.move = null; f.animRate = 1; f.setState('grabhold'); f.anim = ''; f.setAnim('grabhold'); f.holdTarget(t);
      addHype(f, 5);
    },
  },
  fthrow: { // giant swing
    anim: 'throwf', total: 60, onStart: showStart,
    events: {
      14: (f) => spin(f), 22: (f) => spin(f), 29: (f) => spin(f), 35: (f) => spin(f),
      10: (f) => f.sfx('whoosh', 0.6),
    },
    throw: { release: 42, dmg: 10, angle: 32, bkb: 4.4, kbg: 2.5, onRelease: throwHype(10, 14) },
  },
  bthrow: { // bridging suplex — the kill throw
    anim: 'throwb', total: 50, onStart: showStart, sfx: { 10: 'whoosh' },
    events: { 18: (f) => { f.fx('oso:quake', { x: -26, y: 0, dir: -f.facing }); f.fx('dustLand', { x: -28, y: 0 }); f.sfx('thud'); f.world.emit({ type: 'shake', amt: 5 }); } },
    throw: { release: 18, dmg: 11, angle: 128, bkb: 4.4, kbg: 3.5, onRelease: throwHype(11, 16) },
  },
  uthrow: { // military press
    anim: 'throwu', total: 52, onStart: showStart, sfx: { 33: 'swingL' },
    throw: { release: 35, dmg: 8, angle: 90, bkb: 4.6, kbg: 2.4, onRelease: throwHype(8, 14) },
  },
  dthrow: { // belly flop
    anim: 'throwd', total: 48, onStart: (f) => { showStart(f); f.moveData.holdAt = [13, 0]; }, sfx: { 12: 'whoosh' },
    events: { 24: (f) => { f.fx('oso:quake', { x: 12, y: 0 }); f.fx('dustLand', { x: 14, y: 0 }); f.sfx('thud'); f.world.emit({ type: 'shake', amt: 4 }); } },
    throw: { release: 24, dmg: 7, angle: 78, bkb: 3.8, kbg: 1.7, onRelease: throwHype(7, 12) },
  },

  // BEAR HUG — slow armoured command grab with long reach.
  nspecial: {
    anim: 'bearhug', total: 50, air: 'hugair', sfx: { 4: 'charge', 13: 'swingM' },
    armor: [{ start: 3, end: 15, heavy: 7.5 }],
    vel: [{ from: 13, to: 16, vx: 2.6 }],
    grab: { start: 14, end: 18, x: 21, y: 18, r: 11 },
    onGrab(f, t) { addHype(f, 8); f.startMove('hugsqueeze'); },
    ai: { type: 'grab' },
  },
  hugsqueeze: {
    anim: 'hugsqueeze', total: 34, special: true,
    onStart(f) { f.moveData.show = hypeFull(f); },
    onFrame(f, w, t) {
      const v = holding(f);
      if (!v) { if (t > 0) f.endMove(); return; }
      holdAt(f, v, [11, 6 + Math.min(t, 8) * 0.5]);
      if (t === 10 || t === 22) {
        const d = 2.5;
        v.pct += d; v.tally.taken += d; f.tally.dealt += d; v.flash = 5; v.lastHitBy = f.id; v.lastHitT = 0;
        f.sfx('hitM'); w.emit({ type: 'fx', name: 'hit', x: v.x, y: v.y - v.stats.h * 0.5, dir: f.facing, size: 1, element: 'normal' });
        w.emit({ type: 'shake', amt: 2 });
        addHype(f, 3);
      }
      if (t >= 33) { const show = f.moveData.show || hypeFull(f); f.startMove('hugslam'); f.moveData.show = show; }
    },
    onEnd: releaseHeld, onInterrupt: releaseHeld,
  },
  hugslam: { // German-style suplex behind
    anim: 'hugslam', total: 46, special: true, sfx: { 5: 'whoosh' },
    onFrame(f, w, t) {
      if (t < 16) {
        const v = holding(f);
        if (!v) return;
        const h = f.joints().handF;
        holdAt(f, v, [h[0] + 3, Math.max(0, h[1] - v.stats.h * 0.45)]);
      } else if (t === 16) {
        const v = launchHeld(f, w, { dmg: 10, angle: 122, bkb: 4.5, kbg: 3.0 });
        f.fx('oso:quake', { x: -28, y: 0, dir: -f.facing }); f.fx('dustLand', { x: -30, y: 0 });
        f.sfx('thud'); w.emit({ type: 'shake', amt: 6 });
        if (v) showOrHype(f, v, w, 10, 14);
      }
    },
    onEnd: releaseHeld, onInterrupt: releaseHeld,
  },
  hugair: { // airborne Bear Hug becomes a crushing clap
    anim: 'hugair', total: 36, special: true, landLag: 12, sfx: { 9: 'swingM' },
    hitboxes: [
      { start: 10, end: 13, at: 'handF', r: 9, dmg: 10, angle: 50, bkb: 2.9, kbg: 3.0 },
      { start: 10, end: 13, at: 'elF', r: 7, dmg: 8, angle: 50, bkb: 2.8, kbg: 2.6 },
    ],
  },

  // LARIAT EXPRESS — an armoured charging clothesline.
  sspecial: {
    anim: 'lariat', total: 62, limit: 1, edgeSlide: true, noDrift: true, ledgeSnap: 22, sfx: { 9: 'dash', 12: 'swingL' },
    armor: [{ start: 8, end: 34, heavy: 9 }],
    gravity: (t) => (t < 34 ? 0.12 : 1),
    onStart(f) {
      f.moveData.air = !f.ground;
      if (!f.ground) { if (f.vy > 0) f.vy *= 0.3; f.moveData.iasa = 40; }
    },
    onFrame(f, w, t) {
      if (t >= 10 && t <= 34) {
        const sp = f.moveData.hit ? 1.4 : f.moveData.air ? 3.1 : 4.1;
        f.vx = f.facing * sp;
        if (f.moveData.air && t < 26) f.vy = Math.min(f.vy, 0.4);
        if (f.ground && t % 4 === 0) f.fx('dust', { x: -6, y: 0, dir: -f.facing });
      } else if (t === 35) f.vx *= f.moveData.air ? 0.7 : 0.4;
      if (f.moveData.air && t >= 40 && !f.ground) f.endMove();
    },
    onHit(f) { f.moveData.hit = true; },
    hitboxes: [
      { start: 10, end: 34, at: 'handF', r: 8, dmg: 13, angle: 32, bkb: 3.5, kbg: 4.4 },
      { start: 10, end: 34, at: 'elF', r: 7, dmg: 13, angle: 32, bkb: 3.5, kbg: 4.4 },
      { start: 10, end: 34, at: 'chest', off: [4, 0], r: 8, dmg: 10, angle: 40, bkb: 3.0, kbg: 3.0 },
    ],
    ai: { type: 'rush', range: [30, 130], recovery: 'side' },
  },

  // TOP-ROPE DIVE — leap, showboat at the apex, crash down as a body press.
  uspecial: {
    anim: 'dive', total: 96, limit: 1, helpless: true, ledgeSnap: 8, noDrift: true,
    gravity: (t) => (t < 6 ? 0 : t < 38 ? 0.6 : 0),
    sfx: { 5: 'jump', 36: 'whoosh' },
    vel: [{ f: 6, vx: 2.2, vy: 7.8 }, { from: 38, to: 95, vy: -6.4 }],
    events: { 6: (f) => { f.moveAir = true; f.fx('dustLand', { x: 0, y: 0 }); } },
    onStart(f) { if (Math.abs(f.inp.x) > 0.3) f.facing = f.inp.x > 0 ? 1 : -1; },
    onFrame(f, w, t) {
      // steerable leap: the dive bends toward the held direction
      if (t >= 6 && Math.abs(f.inp.x) > 0.3) {
        const want = f.inp.x * (t >= 38 ? 2.6 : 2.4);
        const k = t >= 38 ? 0.22 : 0.1;
        f.vx = f.vx < want ? Math.min(want, f.vx + k) : Math.max(want, f.vx - k);
      }
      if (t >= 38 && t % 5 === 0) f.fx('dust', { x: 0, y: 30, dir: -f.facing });
    },
    onLand(f, w) {
      if (f.mf >= 30) {
        w.burst(f, { x: f.x, y: f.y - 6, r: 28, dmg: 8, angle: 70, bkb: 3.2, kbg: 3.4 });
        f.fx('oso:quake', { x: 16, y: 0 }); f.fx('oso:quake', { x: -16, y: 0, dir: -f.facing });
        f.fx('rocks', { x: 0, y: 0 });
        f.sfx('thud'); w.emit({ type: 'shake', amt: 6 });
      }
      f.startMove('diveland');
      return true;
    },
    hitboxes: [
      { start: 6, end: 16, at: 'head', r: 9, dmg: 6, angle: 85, bkb: 3.2, kbg: 2.2 },
      { start: 38, end: 95, at: 'chest', r: 12, dmg: 11, angle: 285, bkb: 2.6, kbg: 3.0, group: 1 },
    ],
    ai: { type: 'recovery' },
  },
  diveland: { anim: 'diveland', total: 30, special: true },

  // FLEX — armoured pose that soaks hits for Hype, then a double-biceps burst.
  dspecial: {
    anim: 'flex', total: 60, sfx: { 4: 'buff' },
    armor: [{ start: 5, end: 44, heavy: 6.5 }],
    onStart(f) { f.moveData.pct = f.pct; f.moveData.absorbed = 0; },
    onFrame(f, w, t) {
      if (f.pct > f.moveData.pct + 0.9 && t >= 5 && t <= 46) {
        f.moveData.absorbed++;
        f.flash = 6;
        addHype(f, 30);
        f.fx('oso:showstar', { x: 0, y: 22 });
        f.sfx('ping', 0.8);
      }
      f.moveData.pct = f.pct;
      if (t === 48) {
        const pow = f.moveData.absorbed > 0;
        w.burst(f, { x: f.x, y: f.y - 22, r: pow ? 26 : 20, dmg: pow ? 11 : 6, angle: 45, bkb: pow ? 3.4 : 2.8, kbg: pow ? 3.6 : 2.2 });
        f.fx('oso:showstar', { x: 0, y: 24 });
        f.sfx(pow ? 'explode' : 'swingL', 0.8);
        if (pow) w.emit({ type: 'shake', amt: 4 });
      }
    },
    ai: { type: 'counter' },
  },
};

function spin(f) {
  f.facing = -f.facing;
  f.fx('dust', { x: 0, y: 0, dir: f.facing });
  if (f.mf > 20) f.sfx('whoosh', 0.5);
}

// ---------------------------------------------------------------------------
// Effects

const fx = {
  quake: {
    loop: false,
    size: [36, 18], frames: 5, fps: 15,
    draw(L, i) {
      const w = [6, 10, 14, 16, 17][i], h = [3, 5, 6, 6, 5][i];
      for (let x = -w; x <= w; x++) {
        const y = -6 + Math.round(h * Math.sqrt(Math.max(0, 1 - (x * x) / (w * w))) * (i < 3 ? 1 : 0.7));
        if (i >= 3 && Math.abs(x) < w - 5) continue;
        L.px(x, y, i < 2 ? 'W' : 't');
        if (i < 4) L.px(x, y - 1, 'T');
      }
      for (let k = 0; k < 4; k++) {
        const x = (k - 1.5) * w * 0.6;
        L.px(x, -6 + h + 2 + (k % 2), 'T');
      }
    },
    outline: false,
  },
  sparkle: {
    loop: false,
    size: [11, 13], frames: 5, fps: 12,
    draw(L, i) {
      const s = [1, 3, 4, 2, 1][i];
      const y = i;
      L.line(-s, y, s, y, i < 3 ? 'W' : 'y', 1);
      L.line(0, y - s, 0, y + s, i < 3 ? 'W' : 'y', 1);
      if (s > 2) { L.px(-1, y - 1, 'y'); L.px(1, y + 1, 'y'); L.px(1, y - 1, 'y'); L.px(-1, y + 1, 'y'); }
    },
    outline: false,
  },
  showstar: {
    loop: false,
    size: [44, 44], frames: 6, fps: 15,
    draw(L, i) {
      const r = [4, 9, 14, 17, 19, 20][i];
      for (let k = 0; k < 8; k++) {
        const a = k * Math.PI / 4 + 0.2;
        const r0 = i < 2 ? 0 : r * 0.55;
        const len = k % 2 ? r * 0.7 : r;
        L.line(Math.cos(a) * r0, Math.sin(a) * r0, Math.cos(a) * len, Math.sin(a) * len, k % 2 ? 'y' : 'W', i < 3 ? 2 : 1);
      }
      if (i < 3) { L.disc(0, 0, [3, 4, 3][i], 'W'); L.ring(0, 0, [4, 6, 6][i], 'y'); }
    },
    outline: false,
  },
};

// ---------------------------------------------------------------------------
// Portrait

// Shaded ellipse: light from the top-left, 4 tones [light, base, shade, deep].
function shadeEllipse(L, cx, cy, rx, ry, tones, clip) {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const nx = (x - cx) / rx, ny = (y - cy) / ry;
      const d = nx * nx + ny * ny;
      if (d > 1) continue;
      if (clip && !clip(x, y)) continue;
      const lit = -0.62 * nx + 0.62 * ny + 0.35 * (1 - d);
      const k = lit > 0.42 ? 0 : lit > -0.05 ? 1 : lit > -0.5 ? 2 : 3;
      L.px(x, y, tones[Math.min(k, tones.length - 1)]);
    }
  }
}
// 1px outline around everything drawn so far on the layer.
function outlineLayer(L, k) {
  const b = L.buf, col = L.c(k), w = b.w, h = b.h;
  const src = b.px.slice();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (src[y * w + x] >>> 24) continue;
    const n = (x > 0 && src[y * w + x - 1] >>> 24) || (x < w - 1 && src[y * w + x + 1] >>> 24) ||
      (y > 0 && src[(y - 1) * w + x] >>> 24) || (y < h - 1 && src[(y + 1) * w + x] >>> 24);
    if (n) b.set(x, y, col);
  }
}

function portrait(L) {
  const FUR = ['h', 'f', 'F', 'd'], MASK = ['n', 'm', 'M', 'M'], TAN = ['t', 't', 'T', 'T'];
  const GOLD = ['W', 'y', 'Y', 'Y'], CAPE = ['n', 'm', 'M', 'M'];
  // --- cape behind the shoulders
  L.poly([[-24, 0], [-24, 13], [-15, 19], [-9, 12], [-12, 0]], 'M');
  L.poly([[23, 0], [23, 12], [15, 19], [9, 12], [12, 0]], 'M');
  L.line(-24, 12, -16, 18, 'm', 2); L.line(23, 11, 16, 18, 'm', 2);
  // --- shoulders & chest
  shadeEllipse(L, 0, 2, 20, 15, FUR);
  shadeEllipse(L, 5, 3, 9, 9, TAN, (x, y) => y < 12);
  L.line(5, 11, 5, 5, 'T', 1); // chest fur parting
  // gold cape clasps
  shadeEllipse(L, -13, 13, 2.5, 2.5, GOLD); shadeEllipse(L, 14, 13, 2.5, 2.5, GOLD);
  // --- championship belt slung over his shoulder
  L.line(-20, 15, 9, -1, 'e', 7);
  L.line(-20, 15, 9, -1, 'b', 5);
  L.line(-19, 13, 8, -2, 'Y', 1);
  shadeEllipse(L, -13, 9, 3, 3.5, GOLD); shadeEllipse(L, -1, 3, 3, 3.5, GOLD);
  shadeEllipse(L, -7, 6, 7.5, 5.5, GOLD);
  L.ring(-7, 6, 4.6, 'Y');
  shadeEllipse(L, -7, 6, 2.2, 1.8, ['W', 'n', 'm', 'M']);
  L.px(-11, 8, 'W'); L.px(-12, 7, 'W');
  L.line(-7, 9, -7, 10, 'Y', 1); L.line(-7, 2, -7, 3, 'Y', 1); L.px(-11, 6, 'Y'); L.px(-3, 6, 'Y');
  // --- head
  shadeEllipse(L, 0, 28, 15, 13, FUR);
  // ears
  for (const [ex, ey] of [[-12, 39], [12, 40]]) {
    shadeEllipse(L, ex, ey, 5, 5, FUR);
    shadeEllipse(L, ex + 0.5, ey - 0.5, 2.6, 2.6, ['t', 'T', 'T', 'F']);
  }
  // cheek tufts
  L.poly([[-15, 24], [-18, 20], [-13, 19]], 'F'); L.poly([[15, 24], [18, 20], [13, 19]], 'F');
  // mask over the crown, cheeks open below the eyes
  shadeEllipse(L, 0, 29, 14.5, 12, MASK, (x, y) => y >= 21 + Math.abs(x) * 0.08 && y <= 40.5);
  // mask seam lines and stitch highlight
  L.line(-13, 22, -9, 21, 'M', 1); L.line(13, 22, 9, 21, 'M', 1);
  L.px(-6, 38, 'W'); L.px(-5, 38, 'n'); L.px(-7, 37, 'n');
  // gold flame trim: tongues licking back from each eye hole
  const flame = (sx) => {
    L.line(sx * 9, 30, sx * 12, 33, 'y', 2); L.line(sx * 12, 33, sx * 13, 36, 'y', 1);
    L.line(sx * 10, 28, sx * 14, 29, 'y', 1); L.px(sx * 14, 30, 'Y');
    L.line(sx * 7, 31, sx * 8, 35, 'y', 1); L.px(sx * 9, 36, 'Y');
  };
  flame(-1); flame(1);
  // forehead crest
  L.poly([[0, 39], [-2, 34], [0, 32], [2, 34]], 'y'); L.px(0, 37, 'W'); L.px(1, 33, 'Y');
  // eye holes ringed in gold, confident eyes
  for (const [ex, wink] of [[-6, false], [6, true]]) {
    shadeEllipse(L, ex, 27, 4.4, 3.6, GOLD);
    if (wink) {
      // a showman's wink: closed lid arc on mask-dark
      shadeEllipse(L, ex, 27, 3.2, 2.5, ['M', 'M', 'M', 'M']);
      L.line(ex - 3, 26, ex - 1, 27.5, 'e', 1); L.line(ex - 1, 27.5, ex + 1, 27.5, 'e', 1); L.line(ex + 1, 27.5, ex + 3, 26, 'e', 1);
    } else {
      shadeEllipse(L, ex, 26.6, 3.1, 2.1, ['W', 'W', 'x', 'x']);
      L.ellipse(ex + 1, 26.4, 1.2, 1.7, 'e');
      L.px(ex + 1, 27, 'W');
      L.line(ex - 3, 28.5, ex + 3, 28.5, 'M', 1); // heavy, confident upper lid
    }
    // cocky brow: the mask dips over the inner corner
    L.line(ex - Math.sign(ex) * 3, 30, ex + Math.sign(ex) * 1, 31, 'M', 1);
  }
  // muzzle
  shadeEllipse(L, 0.5, 18.5, 8.5, 6.5, ['t', 't', 'T', 'T']);
  // big confident grin
  L.ellipse(1, 17, 6.2, 4.2, 'e');
  L.rect(-6, 17, 8, 21, 't');
  L.ellipse(1, 17.2, 6.2, 0.6, 'e');
  L.line(-4, 16, 6, 16, 'W', 1); L.line(-3, 15, 5, 15, 'W', 1);
  L.ellipse(1.5, 13.6, 3, 1.3, '#e0566a');
  L.px(-6, 18, 'e'); L.px(8, 18, 'e'); L.px(-7, 19, 'T'); L.px(9, 19, 'T');
  // nose
  L.ellipse(0.5, 22.5, 3.6, 2.4, 'e');
  L.px(-1, 23, 'x'); L.px(0, 24, 'W');
  L.line(0.5, 20, 0.5, 18, 'e', 1);
  outlineLayer(L, 'o');
}

// ---------------------------------------------------------------------------

export default {
  id: 'oso',
  name: 'Oso',
  title: 'The Masked Mountain',
  blurb: 'The sky-circuit\'s most beloved masked wrestler. Every hold is a show, every throw a crowd-pleaser — and a hyped crowd makes the next one a Showstopper.',
  difficulty: 2,
  palette,
  alts: [
    { m: '#6a34a8', M: '#3c1d66', n: '#b88cf0', y: '#dfe3ee', Y: '#8e94ac', W: '#ffffff', r: '#2f2c40', R: '#17151f', b: '#1d1a26' },
    { f: '#e6e2da', F: '#b3aeb6', h: '#ffffff', d: '#77738a', t: '#f8efe0', T: '#cfc2ac', m: '#e2384c', M: '#8c1c32', n: '#ff8f9c', r: '#2f6fd6', R: '#1b3d8c' },
    { f: '#5e4130', F: '#3c281e', h: '#86604a', d: '#241712', m: '#ff9420', M: '#b0540e', n: '#ffd48c', y: '#46d2ff', Y: '#1a7cb4', W: '#e8fbff', r: '#2a9d5a', R: '#175a35' },
  ],
  stats: {
    weight: 124, walkSpeed: 0.95, runSpeed: 2.2, groundAccel: 0.6, friction: 0.34,
    airSpeed: 1.75, airAccel: 0.13, gravity: 0.38, fallSpeed: 5.2, fastFallSpeed: 7.6,
    jumpSpeed: 7.6, hopSpeed: 4.9, djumpSpeed: 6.9, jumps: 2, jumpSquat: 5,
    w: 9, h: 42, bodyR: 8, shieldR: 25, landLag: 5, rollSpeed: 2.7, grabRange: 22, ledgeReach: [12, 32],
  },
  hurt: [
    { at: 'head', r: 7 },
    { at: 'chest', r: 9 },
    { at: 'hip', r: 8 },
    { at: 'kneeF', r: 4 },
    { at: 'kneeB', r: 4 },
  ],
  rig,
  anims,
  moves,
  projectiles: {},
  fx,
  portrait,
  portraitBg: ['#ff9f4a', '#7a1f45'],
  icon: [
    '.ff....ff...',
    'fTf....fTf..',
    '.fmmnnnmm...',
    'Mmnnnnnnmm..',
    'MyymmmyWem..',
    'MYymmmmyymt.',
    'MMmmmmmTtte.',
    '.MMmmmTtttt.',
    '.fFMMTteett.',
    '..FFTTTTT...',
  ],

  onSpawn(f) {
    f.data.hype = 0; f.data.showT = 0;
    // Throws may pin the victim somewhere other than the hand (belly flop).
    f.holdTarget = (t) => holdAt(f, t, f.state === 'throw' && f.moveData ? f.moveData.holdAt : null);
  },
  onUpdate(f, w) {
    const d = f.data;
    if (d.showT > 0) d.showT--;
    if (f.state === 'taunt' && f.sf === 28) { addHype(f, 10); f.sfx('ping', 0.6); }
    if ((d.hype || 0) >= HYPE_MAX && w.frame % 24 === 0 && !f.dead) f.fx('oso:sparkle', { x: 4, y: 14 });
  },
  meter(f) {
    const h = (f.data && f.data.hype) || 0;
    const full = h >= HYPE_MAX;
    return { value: h / HYPE_MAX, color: full ? ((f.world && f.world.frame % 16 < 8) ? '#fff7dc' : '#ffcf3f') : '#25b8a8' };
  },
  overlay(f, R) {
    if (!f || f.dead || f.invisible || !f.data || (f.data.hype || 0) < HYPE_MAX) return;
    const j = f.joints();
    if (!j || !j.hip) return;
    const x = f.x + f.facing * (j.hip[0] + 3), y = f.y - (j.hip[1] + 2);
    const ph = (f.world ? f.world.frame : 0) % 30;
    const s = ph < 10 ? 2 : ph < 20 ? 4 : 1;
    R.rect(x - 0.5, y - s, 1, s * 2 + 1, '#fff7dc', 0.95);
    R.rect(x - s, y - 0.5, s * 2 + 1, 1, '#fff7dc', 0.95);
    R.rect(x - 2, y - 2, 5, 5, '#ffcf3f', 0.25);
  },
};
