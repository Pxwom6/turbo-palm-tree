// GRAND MERIDIAN — inside the movement of an enormous clock tower, behind the
// backlit glass face. A great brass girder bridge, and three level gondolas
// riding the arms of a slowly turning gear like a Ferris wheel.
//
// WORLD SPACE: x → right, y → DOWN. The bridge's top is y = 0, centre x = 0.

const FLOOR = { x: -160, y: 0, w: 320, h: 32 };
const HUB = { x: 0, y: -112 };     // centre of the big gear / gondola orbit
const ORBIT_R = 58;                // radius of the gondola pivots
const ORBIT_T = 900;               // frames per revolution (15 s) → 0.40 px/frame
const PW = 56;                     // gondola width
const PIV = 3;                     // pivot sits 3 px below the gondola's top surface
const GEAR_FRAMES = 80;            // pre-rendered rotation frames over 120°
const GC = 65;                     // centre of the gear sprite inside its frame
const STRIKE = 1800;               // the big hand goes round every 30 s
const TICK = 30;                   // hands tick with every half-swing of the pendulum
const PEND_T = 60;                 // pendulum period (frames)
const PEND_A = 0.2;                // pendulum amplitude (rad)
const PEND_FRAMES = 15;
const BELL_A = 0.34, BELL_FRAMES = 9;
const LAMPS = [-130, -90, -50, 50, 90, 130];
const WAVE_START = 90, WAVE_LEN = 16, WAVE_SPEED = 11;

const TAU = Math.PI * 2;
const orbitAngle = (frame) => (frame / ORBIT_T) * TAU;
function pivot(frame, k) {
  const a = orbitAngle(frame) + (k * TAU) / 3 - Math.PI / 2;
  return [HUB.x + Math.cos(a) * ORBIT_R, HUB.y + Math.sin(a) * ORBIT_R];
}
function gondola(frame, k) {
  const [px, py] = pivot(frame, k);
  return [px - PW / 2, py - PIV];
}
const gearIndex = (frame) => {
  const per = TAU / 3;
  const a = ((orbitAngle(frame) % per) + per) % per;
  return Math.round((a / per) * GEAR_FRAMES) % GEAR_FRAMES;
};
const minuteIndex = (frame) => Math.floor((frame % STRIKE) / TICK);
const hourIndex = (frame) => Math.floor(frame / STRIKE) % 12;
const pendAngle = (frame) => PEND_A * Math.cos((frame / PEND_T) * TAU);
const pendIndex = (frame) => Math.round(((pendAngle(frame) + PEND_A) / (2 * PEND_A)) * (PEND_FRAMES - 1));
function bellAngle(world) {
  const sd = world.stageData;
  if (!sd || sd.strike === undefined) return 0;
  const s = world.frame - sd.strike;
  if (s < 0 || s >= 160) return 0;
  const env = s < WAVE_START ? Math.min(1, s / 16) : Math.max(0, 1 - (s - WAVE_START) / 70);
  return BELL_A * Math.sin((s / 44) * TAU) * env;
}
const bellIndex = (world) => Math.max(0, Math.min(BELL_FRAMES - 1, Math.round(((bellAngle(world) + BELL_A) / (2 * BELL_A)) * (BELL_FRAMES - 1))));

// ---------------------------------------------------------------------------
// Palette (deliberately limited): teal-green shadows, brass/bronze, cream glass.
const P = {
  void: '#081314', ink: '#0c1b1c', deep: '#112526', teal: '#1a3536', teal2: '#24504c', verd: '#3f7a68', verdL: '#7fc0a0',
  out: '#231509', bronzeD: '#4a2e18', bronzeS: '#6e4522', bronze: '#9a6a2e', brass: '#c4923e', gold: '#e3b85a', goldL: '#f6dc8e', cream: '#fff2cc',
  glass0: '#3d5650', glass1: '#6c735c', glass2: '#a39065', glass3: '#d4b67a', glass4: '#f0d9a2',
  brick: '#1e2927', brickS: '#172120', brickH: '#2a3733', brickL: '#111a19', warm: '#3d3a2c',
  dusk0: '#1d3446', dusk1: '#3f4c66', dusk2: '#8c6476', dusk3: '#d98f5c', city: '#142330', lamp: '#ffc46a',
};

// --- generic pixel gear ------------------------------------------------------
// Builds one rotation frame. Levels: 1 recessed web, 2 rim/teeth/spokes, 3 hub, 4 arms.
function gearBuf(A, o) {
  const { R, N, depth = 4, rimW = 6, hubR = 8, spokes = 6, spokeW = 5, rot = 0, web = false,
    arms = 0, armLen = 0, armW = 5, eyeR = 4, pal, armPal, bolts = 0, boltR = 0, holes = 0 } = o;
  const ext = Math.ceil(Math.max(R, arms ? armLen + eyeR : 0)) + 2;
  const S = ext * 2 + 1, c = ext;
  const code = new Uint8Array(S * S);
  const pitch = TAU / N, rimIn = R - depth - rimW;
  const sp = new Float64Array(spokes * 2), hl = new Float64Array(holes * 2), am = new Float64Array(arms * 2);
  for (let s = 0; s < spokes; s++) { const a = rot + (s * TAU) / spokes; sp[2 * s] = Math.cos(a); sp[2 * s + 1] = Math.sin(a); }
  const hr = (rimIn - hubR) * 0.32, hr2 = hr * hr, hm = (hubR + rimIn) / 2;
  for (let s = 0; s < holes; s++) { const a = rot + ((s + 0.5) * TAU) / holes; hl[2 * s] = Math.cos(a) * hm; hl[2 * s + 1] = Math.sin(a) * hm; }
  for (let s = 0; s < arms; s++) { const a = rot + (s * TAU) / arms - Math.PI / 2; am[2 * s] = Math.cos(a); am[2 * s + 1] = Math.sin(a); }
  const ext2 = ext * ext, R2 = R * R, root = R - depth, root2 = root * root, rimIn2 = rimIn * rimIn, hub2 = hubR * hubR;
  const armMax = arms ? armLen + eyeR + 1 : 0, armMax2 = armMax * armMax, eye2 = eyeR * eyeR;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = x - c, dy = y - c, r2 = dx * dx + dy * dy;
    if (r2 > ext2) continue;
    let k = 0;
    if (r2 <= R2) {
      if (r2 > root2) {
        const r = Math.sqrt(r2);
        let u = ((Math.atan2(dy, dx) - rot) / pitch) % 1; if (u < 0) u += 1;
        const du = Math.min(u, 1 - u), t = (r - root) / depth;
        if (du < 0.29 - 0.13 * t) k = 2;
      } else if (r2 >= rimIn2) k = 2;
      else if (r2 < hub2) k = 3;
      else {
        if (web) k = 1;
        const r = Math.sqrt(r2);
        const w2 = (spokeW * (1 + 0.5 * (1 - (r - hubR) / Math.max(1, rimIn - hubR)))) / 2;
        for (let s = 0; s < spokes; s++) {
          const cs = sp[2 * s], sn = sp[2 * s + 1];
          if (dx * cs + dy * sn <= 0) continue;
          if (Math.abs(-dx * sn + dy * cs) < w2) { k = 2; break; }
        }
        if (k === 1) for (let s = 0; s < holes; s++) { const ex = dx - hl[2 * s], ey = dy - hl[2 * s + 1]; if (ex * ex + ey * ey < hr2) k = 0; }
      }
    }
    if (arms && r2 < armMax2) {
      for (let s = 0; s < arms; s++) {
        const cs = am[2 * s], sn = am[2 * s + 1];
        const along = dx * cs + dy * sn, perp = Math.abs(-dx * sn + dy * cs);
        const w = armW * (1 + 0.4 * (1 - along / armLen));
        const ex = dx - cs * armLen, ey = dy - sn * armLen;
        if ((along > hubR - 3 && along < armLen && perp < w / 2) || ex * ex + ey * ey < eye2) { k = 4; break; }
      }
    }
    code[y * S + x] = k;
  }
  const b = A.buf(S, S);
  const H = (s) => A.hex(s);
  const pc = pal.map(H), ac = (armPal || pal).map(H);
  // pal: [outline, deep, shade, base, hi, spec]
  // (non-empty codes lie ≥ 2 px inside the buffer, so neighbours need no bounds checks)
  const S2 = 2 * S + 2;
  for (let i = 0; i < S * S; i++) {
    const k = code[i];
    if (!k) continue;
    const q = k === 4 ? ac : pc;
    let col;
    if (!code[i - 1] || !code[i + 1] || !code[i - S] || !code[i + S]) col = q[0];
    else if (code[i - S - 1] < k || code[i - S2] === 0) col = q[4];
    else if (code[i + S + 1] < k || code[i + S2] === 0) col = q[2];
    else if (code[i - S - 1] > k || code[i - S2] > k) col = q[1];
    else col = k === 1 ? q[2] : q[3];
    b.px[i] = col;
  }
  // hub detail: axle, bolt ring
  b.disc(c, c, 2.5, pc[0]); b.set(c - 1, c - 1, pc[4]);
  if (hubR > 7) for (let s = 0; s < 6; s++) {
    const a = rot + (s * TAU) / 6 + 0.5;
    const bx = Math.round(c + Math.cos(a) * (hubR - 3)), by = Math.round(c + Math.sin(a) * (hubR - 3));
    b.set(bx, by, pc[1]); b.set(bx - 1, by - 1, pc[5] || pc[4]);
  }
  for (let s = 0; s < bolts; s++) {
    const a = rot + (s * TAU) / bolts + pitch / 2;
    const bx = Math.round(c + Math.cos(a) * boltR), by = Math.round(c + Math.sin(a) * boltR);
    b.set(bx, by, pc[1]); b.set(bx + 1, by, pc[1]); b.set(bx, by - 1, pc[5] || pc[4]);
  }
  b.cx = c;
  return b;
}
// Ticking animation frames: `F` frames per tooth pitch.
function gearFrames(A, o, F, dir = 1, phase = 0) {
  const out = [];
  for (let i = 0; i < F; i++) out.push(gearBuf(A, { ...o, rot: phase + dir * (i / F) * (TAU / o.N) }));
  return out;
}

// Invented "Meridian" numerals, 5×7, drawn mirrored (we see the face from behind).
const GLYPHS = [
  ['.###.', '#...#', '#.#.#', '#...#', '.###.', '.....', '#####'],
  ['..#..', '.##..', '..#..', '..#..', '..#..', '..#.#', '..##.'],
  ['###..', '..#..', '..#..', '..###', '..#..', '..#..', '.###.'],
  ['#.#..', '#.#..', '###..', '..#..', '..###', '..#.#', '..###'],
  ['.###.', '#...#', '#....', '#....', '#.##.', '#..#.', '.##..'],
  ['#...#', '#...#', '.#.#.', '..#..', '..#..', '.###.', '..#.#'],
  ['..###', '..#..', '.###.', '#.#..', '..#..', '..#..', '.##..'],
  ['#####', '....#', '...#.', '..#..', '.#.#.', '#...#', '.....'],
  ['..#..', '.#.#.', '#...#', '.#.#.', '..#..', '..#..', '####.'],
  ['.##..', '#..#.', '#..#.', '.###.', '...#.', '..#..', '###..'],
  ['#..#.', '#.#.#', '#.#.#', '##..#', '#.#.#', '#.#.#', '#..#.'],
  ['###.#', '#...#', '###.#', '#...#', '#.###', '.....', '#.#.#'],
];

// Rasterise a shape given in rotated local space into a cropped buffer.
// fn(lx, ly) → colour int or 0, with local "up" = −y. Returns {buf, ox, oy} where
// (ox, oy) is the pivot's position inside the buffer.
function rotated(A, fn, ang, box) {
  const [x0, y0, x1, y1] = box;
  const ca = Math.cos(ang), sa = Math.sin(ang);
  let mnx = Infinity, mny = Infinity, mxx = -Infinity, mxy = -Infinity;
  for (const [lx, ly] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]) {
    const X = lx * ca - ly * sa, Y = lx * sa + ly * ca;
    mnx = Math.min(mnx, X); mxx = Math.max(mxx, X); mny = Math.min(mny, Y); mxy = Math.max(mxy, Y);
  }
  mnx = Math.floor(mnx) - 1; mny = Math.floor(mny) - 1;
  const w = Math.ceil(mxx) + 2 - mnx, h = Math.ceil(mxy) + 2 - mny;
  const b = A.buf(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const X = x + mnx + 0.5, Y = y + mny + 0.5;
    const lx = X * ca + Y * sa, ly = -X * sa + Y * ca;
    const c = fn(lx, ly);
    if (c) b.set(x, y, c);
  }
  return { buf: b, ox: -mnx, oy: -mny };
}

// ---------------------------------------------------------------------------
export default {
  id: 'clockwork',
  name: 'Grand Meridian',
  blurb: 'Behind the great glass face, the hour is always about to strike.',
  music: 'clockwork',
  seed: 11,
  blast: { l: -390, r: 390, t: -320, b: 225 },
  camera: { l: -310, r: 310, t: -275, b: 145 },
  spawns: [[-110, 0], [110, 0], [-40, 0], [40, 0]],
  respawn: [0, -215],
  platforms: [
    { id: 'bridge', ...FLOOR, type: 'solid' },
    ...[0, 1, 2].map((k) => {
      const [x, y] = gondola(0, k);
      return { id: 'gondola' + k, x, y, w: PW, type: 'pass', move: (frame) => gondola(frame, k) };
    }),
  ],

  init(world) {
    world.stageData = { strike: undefined, memo: null };
  },

  // THE HOUR STRIKE: when the big hand reaches the top (every 30 s) the bell
  // tolls and swings for 90 frames, then a shock-ring runs out along the bridge,
  // popping up everybody standing on it (6 %, fixed knockback: never a KO).
  update(world) {
    const sd = world.stageData, f = world.frame;
    if (f > 0 && f % STRIKE === 0) {
      sd.strike = f; sd.memo = new Set();
      world.emit({ type: 'sfx', name: 'ping', x: 0 });
    }
    if (sd.strike === undefined) return;
    const s = f - sd.strike;
    if (s === 30 || s === 60) world.emit({ type: 'sfx', name: 'ping', x: 0 });
    if (s === WAVE_START) {
      world.emit({ type: 'sfx', name: 'thud', x: 0 });
      world.emit({ type: 'shake', amt: 3 });
    }
    if (s >= WAVE_START && s < WAVE_START + WAVE_LEN) {
      const rad = (s - WAVE_START + 1) * WAVE_SPEED;
      if ((s - WAVE_START) % 3 === 0) for (const d of [-1, 1]) {
        const x = d * Math.min(rad, FLOOR.w / 2 - 4);
        world.emit({ type: 'fx', name: 'dust', x, y: 0, dir: d });
      }
      const floor = world.stage.platforms[0];
      for (const fi of world.fighters) {
        if (!fi.alive || fi.ground !== floor || sd.memo.has(fi.id)) continue;
        if (Math.abs(fi.x) > rad) continue;
        const d = Math.sign(fi.x) || 1;
        world.hazard({ x: fi.x - d * 6, y: fi.y - 4, r: 9, dmg: 6, fixed: 5.2, angle: 82, dir: 'away', element: 'light', memo: sd.memo });
      }
    }
  },

  draw(world, R, z) {
    const f = world.frame;
    const sd = world.stageData || {};
    const s = sd.strike === undefined ? -1 : f - sd.strike;
    if (z === 'back') {
      // The great gear and its three gondolas.
      R.sprite('gear', HUB.x - GC, HUB.y - GC, { frame: gearIndex(f) });
      for (const p of world.stage.platforms) if (p.move) R.sprite('gondola', p.x, p.y - 0, { frame: 0 });
      // Gas lamps on the bridge ends: a soft flicker.
      for (const lx of [-146, 146]) {
        const fl = 0.22 + 0.08 * Math.sin(f * 0.21 + lx) + 0.05 * Math.sin(f * 0.53);
        R.rect(lx - 4, -46, 9, 9, P.lamp, fl);
        R.rect(lx - 2, -44, 5, 5, P.cream, fl + 0.2);
      }
      // Strike telegraph: the girder's lamps.
      if (world.rules && world.rules.hazards) {
        const m = f % STRIKE;
        let a = 0, col = P.lamp;
        if (m >= STRIKE - 90 && sd.strike !== undefined || (m >= STRIKE - 90 && f > STRIKE - 90)) a = 0.25 + 0.25 * (Math.floor(f / 10) % 2);
        if (s >= 0 && s < WAVE_START) { a = 0.45 + 0.45 * Math.abs(Math.sin(s * 0.18)) * (0.4 + 0.6 * s / WAVE_START); col = s > 60 ? P.cream : P.lamp; }
        if (s >= WAVE_START && s < WAVE_START + 24) { a = 1 - (s - WAVE_START) / 24; col = P.cream; }
        if (a > 0) for (const lx of LAMPS) {
          R.rect(lx - 2, 15, 5, 5, col, a);
          R.rect(lx - 4, 13, 9, 9, col, a * 0.3);
        }
      }
    } else if (s >= WAVE_START && s < WAVE_START + WAVE_LEN + 8) {
      // Shock-ring running out along the bridge.
      const k = s - WAVE_START, rad = Math.min(FLOOR.w / 2, (k + 1) * WAVE_SPEED);
      const al = Math.max(0, 1 - k / (WAVE_LEN + 8));
      R.rect(-rad, -1, rad * 2, 2, P.cream, al * 0.8);
      R.rect(-rad, 1, rad * 2, 5, P.goldL, al * 0.35);
      for (const d of [-1, 1]) {
        const x = d * rad;
        // a standing ring of light at the wave front, trailing a smaller echo
        R.rect(x - 3, -26, 7, 26, P.goldL, al * 0.25);
        for (const [ox, h, rx, aa] of [[0, 26, 5, 1], [-d * 12, 16, 4, 0.65], [-d * 22, 9, 3, 0.4]]) {
          for (let i = 0; i < 28; i++) {
            const t = (i / 28) * TAU;
            R.rect(x + ox + Math.round(Math.cos(t) * rx), -h / 2 - 1 + Math.round(Math.sin(t) * h / 2), 2, 1, i % 4 ? P.cream : P.goldL, al * aa);
          }
        }
        R.rect(x - 2, -4, 5, 4, P.cream, al);
      }
    }
  },

  art(A) {
    const { hex, rnd, bayer } = A;
    const C = {}; for (const k in P) C[k] = hex(P[k]);
    const layers = [];
    const sprites = {};

    // ===== 1. Back wall: brick, the great glass face, arched windows ============
    const WW = 720, WH = 420, FX = 360, FY = 158, FR = 178;
    const wall = A.buf(WW, WH);
    A.blockFill(wall, 0, 0, WW, WH, 'brick', [P.brick, P.brickS, P.brickH, P.brickL], rnd);
    // glow spill from the face onto the brick, falling off with distance
    for (let y = 0; y < WH; y++) for (let x = 0; x < WW; x++) {
      const d = Math.hypot(x - FX, y - FY) - FR;
      const t = 1 - d / 120;
      if (t > 0 && t * 0.55 > bayer(x, y)) {
        const c = wall.get(x, y);
        wall.set(x, y, c === C.brickL ? C.brickS : c === C.brickS ? C.brick : C.warm);
      }
      // darker toward the bottom of the shaft and the outer edges
      const e = Math.max((y - 260) / 160, (Math.abs(x - FX) - 250) / 140);
      if (e > 0 && e > bayer(x + 1, y + 2)) wall.set(x, y, (x + y) % 2 ? C.void : C.ink);
    }
    // arched windows on both sides, twilight city beyond
    const win = (cx) => {
      const w = 50, top = 46, bot = 236, ar = w / 2;
      const inside = (x, y) => Math.abs(x - cx) <= ar && (y >= top + ar ? y <= bot : Math.hypot(x - cx, y - (top + ar)) <= ar);
      // stone surround
      for (let y = top - 6; y <= bot + 6; y++) for (let x = cx - ar - 6; x <= cx + ar + 6; x++) {
        const o = Math.abs(x - cx) <= ar + 5 && (y >= top + ar ? y <= bot + 5 : Math.hypot(x - cx, y - (top + ar)) <= ar + 5);
        if (o && !inside(x, y)) wall.set(x, y, (y + Math.floor(x / 9)) % 11 === 0 ? C.brickL : x < cx ? C.brickH : C.brick);
      }
      for (let y = top; y <= bot; y++) for (let x = cx - ar; x <= cx + ar; x++) {
        if (!inside(x, y)) continue;
        const t = (y - top) / (bot - top);
        const stops = [[0, C.dusk0], [0.35, C.dusk1], [0.62, C.dusk2], [0.8, C.dusk3]];
        let i = 0; while (i < stops.length - 2 && t > stops[i + 1][0]) i++;
        const [ta, ca] = stops[i], [tb, cb] = stops[Math.min(i + 1, stops.length - 1)];
        const ff = Math.min(1, Math.max(0, (t - ta) / (tb - ta)));
        wall.set(x, y, ff > bayer(x, y) ? cb : ca);
      }
      // city silhouettes
      for (let x = cx - ar; x <= cx + ar; x++) {
        const bh = 18 + Math.floor(A.noise(x * 0.18, cx, 4) * 26) + ((x * 7 + cx) % 13 === 0 ? 14 : 0);
        for (let y = bot - bh; y <= bot; y++) if (inside(x, y)) wall.set(x, y, C.city);
        if (rnd() < 0.5) { const ly = bot - Math.floor(rnd() * (bh - 3)); if (inside(x, ly) && (ly % 3)) wall.set(x, ly, rnd() < 0.7 ? C.lamp : C.dusk3); }
      }
      // a far spire and a first star
      for (let k = 0; k < 30; k++) wall.rect(cx - 6 - Math.floor(k / 10), bot - 44 - k + 30, 1 + Math.floor(k / 10) * 2, 1, C.city);
      wall.set(cx + 9, top + 30, C.cream); wall.set(cx - 12, top + 52, C.glass4);
      // iron tracery
      wall.rect(cx - 1, top + ar, 2, bot - top - ar, C.ink);
      for (const ty of [top + ar + 40, top + ar + 100]) wall.rect(cx - ar, ty, w + 1, 2, C.ink);
      wall.ring(cx, top + ar, ar - 1, C.ink); wall.ring(cx, top + ar, 9, C.ink); wall.ring(cx, top + ar, 8, C.ink);
      // sill
      wall.rect(cx - ar - 8, bot + 6, w + 17, 4, C.brickH); wall.rect(cx - ar - 8, bot + 10, w + 17, 1, C.ink);
    };
    win(86); win(WW - 86);

    // the glass face, seen from inside
    const glassR = [C.glass0, C.glass1, C.glass2, C.glass3, C.glass4, C.cream];
    const rings = [64, 122, 140, 166];
    for (let y = Math.max(0, FY - FR - 20); y < Math.min(WH, FY + FR + 20); y++) for (let x = FX - FR - 20; x < FX + FR + 20; x++) {
      const dx = x - FX, dy = y - FY, r = Math.hypot(dx, dy);
      if (r > FR + 18) continue;
      if (r > FR + 4) { // carved stone voussoir ring
        const a = Math.atan2(dy, dx);
        const seg = Math.floor(((a + Math.PI) / TAU) * 40);
        const edge = Math.abs(((a + Math.PI) / TAU) * 40 - seg - 0.5) > 0.46;
        let c = seg % 2 ? C.brickH : C.warm;
        if (edge || r > FR + 17) c = C.brickL;
        else if (r < FR + 6) c = C.ink;
        else if (dy < 0 && r > FR + 15) c = C.glass1;
        wall.set(x, y, c);
        continue;
      }
      if (r > FR) { wall.set(x, y, r > FR + 3 ? C.bronzeS : C.ink); continue; }
      // glass: bright centre, dimmer rim, slight warm glow in the lower half
      const a = Math.atan2(dy, dx);
      const ring = rings.findIndex((q) => r < q);
      const sector = Math.floor(((a + Math.PI) / TAU) * 12 + 0.5);
      const paneKey = (ring < 0 ? 4 : ring) * 13 + sector;
      const paneT = (A.noise(paneKey * 1.7, 3, 77) - 0.5) * 0.5;
      let lum = 3.75 - Math.pow(r / FR, 1.2) * 3.0 + paneT + (dy > 0 ? -0.25 : 0.05);
      // the city seen dimly through the frosted lower panes
      const cityH = FY + 70 - Math.floor(A.noise(x * 0.07, 5, 9) * 40) - ((x * 13) % 29 === 0 ? 12 : 0);
      if (y > cityH) lum -= 0.9;
      // dust and grime in the lower panes
      lum -= Math.max(0, (dy - 60) / 120) * 0.6;
      lum = Math.max(0, Math.min(5, lum));
      const li = Math.floor(lum), fr = lum - li;
      wall.set(x, y, glassR[Math.min(5, li + (fr > bayer(x, y) ? 1 : 0))]);
    }
    // mullions: rings and radial bars
    for (const rr of rings) for (let k = 0; k < 2; k++) wall.ring(FX, FY, rr + k, C.teal);
    for (const rr of rings) wall.ring(FX, FY, rr - 1, C.ink);
    for (let s = 0; s < 12; s++) {
      const a = ((s + 0.5) / 12) * TAU;
      const sx = Math.sin(a), sy = -Math.cos(a);
      wall.line(FX + sx * 18, FY + sy * 18, FX + sx * FR, FY + sy * FR, C.teal, 2);
    }
    // minute marks and mirrored numerals
    for (let i = 0; i < 60; i++) {
      const a = -(i / 60) * TAU, sx = Math.sin(a), sy = -Math.cos(a);
      const l = i % 5 === 0 ? 7 : 3;
      wall.line(FX + sx * (FR - 4), FY + sy * (FR - 4), FX + sx * (FR - 4 - l), FY + sy * (FR - 4 - l), C.ink, i % 5 === 0 ? 2 : 1);
    }
    for (let n = 0; n < 12; n++) {
      const a = -(n / 12) * TAU, gx = FX + Math.sin(a) * 152, gy = FY - Math.cos(a) * 152;
      const g = GLYPHS[n];
      for (let yy = 0; yy < 7; yy++) for (let xx = 0; xx < 5; xx++) {
        if (g[yy][4 - xx] !== '#') continue; // mirrored
        wall.rect(Math.round(gx - 7 + xx * 3), Math.round(gy - 10 + yy * 3), 3, 3, C.deep);
      }
    }
    // a cracked pane
    let kx = FX + 96, ky = FY - 40;
    for (let i = 0; i < 22; i++) { wall.set(kx, ky, C.glass1); kx += rnd() < 0.6 ? 1 : 0; ky += rnd() < 0.7 ? 1 : -1; }
    // central boss (the hands' arbor, seen from behind)
    wall.disc(FX, FY, 15, C.ink); wall.disc(FX, FY, 12, C.teal); wall.disc(FX, FY, 7, C.ink); wall.ring(FX, FY, 12, C.bronzeS);
    for (let s = 0; s < 8; s++) { const a = (s / 8) * TAU; wall.set(Math.round(FX + Math.cos(a) * 10), Math.round(FY + Math.sin(a) * 10), C.bronze); }
    const WALL_P = 0.08;
    layers.push({ buf: wall, x: -FX, y: -205, parallax: WALL_P });

    // The hands (outside the glass: dark silhouettes, turning counter-clockwise as seen from behind).
    const handFn = (L, wide, orn) => (lx, ly) => {
      const ink = C.deep, edge = C.ink;
      if (Math.hypot(lx, ly) < 7) return Math.hypot(lx, ly) < 3 ? C.teal : ink;
      if (ly > 0) { // counterweight tail
        if (Math.hypot(lx, ly - 18) < (orn ? 6 : 5)) return ink;
        return ly < 18 && Math.abs(lx) < 2 ? ink : 0;
      }
      const t = -ly / L;
      if (t > 1) return 0;
      if (orn) { const d = Math.hypot(lx, ly + L * 0.55); if (d < 9 && d > 5.5) return ink; }
      else { const d = Math.hypot(lx, ly + L * 0.7); if (d < 8 && Math.hypot(lx - 3, ly + L * 0.7) > 6) return ink; }
      let hw = wide * (1 - t * 0.7);
      if (t > 0.86) hw = Math.max(0, 1 - Math.abs(t - 0.9) / 0.1) * (wide + 2);
      if (Math.abs(lx) < hw) return Math.abs(lx) < hw - 1.2 || lx < 0 ? ink : edge;
      return 0;
    };
    const fy0 = -205 + FY, fx0 = -FX + FX; // face centre in layer space
    const mFn = handFn(150, 3.2, true), hFn = handFn(100, 5, false);
    for (let i = 0; i < 60; i++) {
      const r = rotated(A, mFn, -(i / 60) * TAU, [-10, -152, 10, 26]);
      layers.push({ buf: r.buf, x: fx0 - r.ox, y: fy0 - r.oy, parallax: WALL_P, visible: (w) => minuteIndex(w.frame) === i });
    }
    for (let i = 0; i < 12; i++) {
      const r = rotated(A, hFn, -(i / 12) * TAU, [-10, -102, 10, 26]);
      layers.push({ buf: r.buf, x: fx0 - r.ox, y: fy0 - r.oy, parallax: WALL_P, visible: (w) => hourIndex(w.frame) === i });
    }

    // ===== 2. Dusty light shafts from the windows =================================
    const sh = A.buf(760, 420);
    const shaft = (x0, x1, x2, x3) => {
      // quad from window (top) down to the floor (bottom)
      for (let y = 40; y < 420; y++) {
        const t = (y - 40) / 380;
        const xa = x0 + (x2 - x0) * t, xb = x1 + (x3 - x1) * t;
        for (let x = Math.floor(xa); x <= xb; x++) {
          const u = (x - xa) / Math.max(1, xb - xa);
          const dens = (1 - t * 0.8) * Math.sin(u * Math.PI) * (0.55 + 0.25 * Math.sin(u * 17 + t * 3));
          if (dens > bayer(x, y)) sh.set(x, y, C.glass4);
        }
      }
    };
    shaft(90, 140, 280, 420); shaft(620, 670, 340, 480);
    layers.push({ buf: sh, x: -380, y: -215, parallax: 0.12, alpha: 0.22 });

    // ===== 3. Far gears silhouetted against the glass ===============================
    const farPal = [P.teal2, P.ink, P.ink, P.deep, P.teal, P.teal2];
    const farGear = (lx, ly, o, F, dir, phase, fps) => {
      const fr = gearFrames(A, { pal: farPal, ...o }, F, dir, phase);
      layers.push({ frames: fr, fps, x: lx - fr[0].cx, y: ly - fr[0].cx, parallax: 0.25 });
    };
    farGear(-200, -150, { R: 74, N: 30, depth: 6, rimW: 7, hubR: 14, spokes: 5, spokeW: 7 }, 6, 1, 0, 3);
    farGear(-110, -238, { R: 40, N: 16, depth: 6, rimW: 6, hubR: 9, spokes: 4, spokeW: 5 }, 6, -1, 0.1, 3);
    farGear(205, 60, { R: 62, N: 24, depth: 6, rimW: 6, hubR: 12, spokes: 6, spokeW: 6 }, 6, -1, 0, 2);
    farGear(262, -64, { R: 34, N: 14, depth: 5, rimW: 5, hubR: 8, spokes: 3, spokeW: 5 }, 6, 1, 0.2, 2);

    // ===== 4. Mid layer: iron columns, chains & counterweights, bronze gears ===========
    const midPal = [P.ink, P.void, P.bronzeD, P.bronzeS, P.bronze, P.brass];
    const mid = A.buf(900, 520);
    const MX = 450, MY = 300; // layer-space origin inside the buffer
    const column = (cx) => {
      const x = MX + cx - 14;
      mid.rect(x, 0, 28, 520, C.deep);
      mid.rect(x, 0, 2, 520, C.ink); mid.rect(x + 26, 0, 2, 520, C.ink);
      mid.rect(x + 2, 0, 3, 520, C.teal2); mid.rect(x + 21, 0, 5, 520, C.ink);
      mid.rect(x + 11, 0, 6, 520, C.teal);
      for (let y = 6; y < 520; y += 12) { mid.set(x + 6, y, C.verd); mid.set(x + 20, y, C.ink); mid.set(x + 6, y + 1, C.ink); }
      for (let y = 40; y < 520; y += 96) { mid.rect(x - 3, y, 34, 7, C.teal); mid.rect(x - 3, y, 34, 1, C.verd); mid.rect(x - 3, y + 6, 34, 1, C.ink); }
    };
    column(-346); column(346);
    // diagonal braces from the columns
    mid.line(MX - 332, MY - 250, MX - 250, MY - 330, C.deep, 5); mid.line(MX + 332, MY - 250, MX + 250, MY - 330, C.deep, 5);
    layers.push({ buf: mid, x: -MX, y: -MY, parallax: 0.5 });
    const midGear = (lx, ly, o, F, dir, phase, fps) => {
      const fr = gearFrames(A, { pal: midPal, web: true, holes: o.spokes, ...o }, F, dir, phase);
      layers.push({ frames: fr, fps, x: lx - fr[0].cx, y: ly - fr[0].cx, parallax: 0.5 });
    };
    // a meshing pair below the bridge on the left, another on the right up high
    midGear(-190, 92, { R: 44, N: 20, depth: 4, rimW: 5, hubR: 9, spokes: 5, spokeW: 4, bolts: 10, boltR: 36 }, 8, 1, 0, 6);
    midGear(-125, 128, { R: 26, N: 12, depth: 4, rimW: 4, hubR: 6, spokes: 4, spokeW: 3 }, 8, -1, Math.PI / 12, 6);
    midGear(200, -218, { R: 38, N: 18, depth: 4, rimW: 5, hubR: 8, spokes: 6, spokeW: 4, bolts: 9, boltR: 31 }, 8, -1, 0, 5);
    // chains with counterweights, rising and falling slowly
    const chain = (len, weight) => {
      const b = A.buf(22, len + (weight ? 44 : 0));
      for (let y = 0; y < len; y++) {
        const k = y % 8;
        if (Math.floor(y / 8) % 2) { if (k < 7) { b.set(10, y, C.bronzeS); b.set(11, y, C.bronze); } }
        else { if (k === 0 || k === 6) b.rect(9, y, 4, 1, C.bronzeS); else if (k < 6) { b.set(9, y, C.bronze); b.set(12, y, C.bronzeD); } }
      }
      if (weight) {
        const y = len;
        b.rect(10, y, 2, 4, C.bronzeS);
        b.rect(3, y + 4, 16, 38, C.bronzeD);
        b.rect(4, y + 4, 14, 38, C.bronzeS); b.rect(5, y + 4, 4, 38, C.bronze); b.rect(6, y + 4, 1, 38, C.brass);
        b.rect(14, y + 4, 3, 38, C.bronzeD);
        for (const by of [y + 8, y + 36]) { b.rect(3, by, 16, 2, C.bronze); b.rect(3, by, 16, 1, C.gold); }
        b.rect(3, y + 42, 16, 1, C.out);
        A.speckle(b, 4, y + 12, 14, 22, P.verd, 0.06, rnd);
      }
      return b;
    };
    const cw1 = chain(300, true), cw2 = chain(250, true);
    layers.push({ buf: cw1, x: -248, y: -420, parallax: 0.6, offset: (w) => [0, Math.sin((w.frame / 1200) * TAU) * 24] });
    layers.push({ buf: cw2, x: 236, y: -400, parallax: 0.6, offset: (w) => [0, -Math.sin((w.frame / 1200) * TAU) * 24] });
    layers.push({ buf: chain(500, false), x: -222, y: -420, parallax: 0.6, offset: (w) => [0, -((w.frame * 0.04) % 16)] });

    // ===== 5. The bell, high above the gear =========================================
    // the bell's headstock: a short riveted cross-beam braced up into the dark
    const beam = A.buf(160, 60);
    for (const [x0, x1] of [[22, 0], [138, 160]]) { beam.line(x0, 46, x1, 0, C.ink, 6); beam.line(x0, 46, x1, 0, C.teal, 3); }
    A.blockFill(beam, 20, 44, 120, 12, 'metal', [P.teal, P.deep, P.teal2, P.ink], rnd);
    beam.rect(20, 55, 120, 2, C.ink); beam.rect(20, 44, 120, 1, C.verd);
    for (let x = 24; x < 138; x += 8) { beam.set(x, 47, C.verdL); beam.set(x, 52, C.ink); }
    beam.rect(70, 50, 20, 10, C.bronzeD); beam.rect(71, 51, 18, 2, C.bronze); beam.rect(71, 59, 18, 1, C.out);
    layers.push({ buf: beam, x: -80, y: -328, parallax: 0.85 });
    const bellShape = (lx, ly) => {
      // yoke loop
      if (ly < 6) { const d = Math.hypot(lx, ly - 4); return d < 5 && d > 2 ? (lx < 0 ? C.bronze : C.bronzeS) : ly < 0 ? 0 : 0; }
      // clapper (hidden mostly inside)
      const t = (ly - 6) / 40;
      if (t > 1.0 && t < 1.18 && Math.hypot(lx, ly - 49) < 3.2) return lx < 0 ? C.bronze : C.bronzeD;
      if (t < 0 || t > 1) return 0;
      let hw = 8 + 7 * t + 9 * Math.pow(t, 5);
      if (t < 0.12) hw = 8 + 5 * Math.sqrt(t / 0.12) * 1.2 - 3 * (1 - t / 0.12);
      if (Math.abs(lx) > hw) return 0;
      const u = lx / hw;
      if (Math.abs(lx) > hw - 1 || t > 0.97) return C.out;
      if ((t > 0.26 && t < 0.29) || (t > 0.83 && t < 0.87)) return u < -0.3 ? C.goldL : u < 0.4 ? C.gold : C.bronze;
      if (t > 0.33 && t < 0.42 && Math.abs(Math.round(lx) % 4) === 1 && Math.round(ly) % 3) return C.bronzeD;
      let c = u < -0.55 ? C.gold : u < -0.2 ? C.brass : u < 0.35 ? C.bronze : u < 0.75 ? C.bronzeS : C.bronzeD;
      if (A.noise(lx * 0.5 + 9, ly * 0.4, 31) > 0.72 && t > 0.4) c = u < 0 ? C.verd : C.teal2;
      return c;
    };
    for (let i = 0; i < BELL_FRAMES; i++) {
      const ang = -BELL_A + (2 * BELL_A * i) / (BELL_FRAMES - 1);
      const K = 1.3;
      const r = rotated(A, (lx, ly) => bellShape(lx / K, ly / K), ang, [-34, -3, 34, 70]);
      layers.push({ buf: r.buf, x: -r.ox, y: -274 - r.oy, parallax: 0.85, visible: (w) => bellIndex(w) === i });
    }

    // ===== 6. The pendulum, swinging behind/below the bridge ==========================
    const PL = 124;
    const pendShape = (lx, ly) => {
      if (ly < -2) return 0;
      if (ly < PL - 12) {
        if (Math.abs(lx + 2) < 1 || Math.abs(lx - 2) < 1) return lx < 0 ? C.brass : C.bronzeS;
        if (Math.abs(lx) < 4 && Math.abs(ly - PL * 0.55) < 3) return C.bronze;
        return 0;
      }
      const d = Math.hypot(lx, ly - PL);
      if (d > 14) return 0;
      if (d > 13) return C.out;
      if (d > 10.5) return lx + (ly - PL) < -6 ? C.goldL : lx + (ly - PL) > 8 ? C.bronzeS : C.gold;
      if (d > 9.5) return C.bronzeS;
      // engraved sun
      const a = Math.atan2(ly - PL, lx);
      if (d < 3.5) return d < 2 ? C.goldL : C.brass;
      if (d < 8 && Math.abs(((a / TAU) * 12 + 12) % 1 - 0.5) > 0.38) return C.bronzeS;
      return lx + (ly - PL) < -4 ? C.brass : C.bronze;
    };
    for (let i = 0; i < PEND_FRAMES; i++) {
      const ang = -PEND_A + (2 * PEND_A * i) / (PEND_FRAMES - 1);
      const r = rotated(A, pendShape, -ang, [-15, -3, 15, PL + 15]);
      layers.push({ buf: r.buf, x: -r.ox, y: 26 - r.oy, parallax: 0.92, visible: (w) => pendIndex(w.frame) === i });
    }

    // ===== 7. The great girder bridge (parallax 1) ===================================
    const BW = 360, OX = 20, TOP = 56, BH = TOP + 32 + 74;
    const b = A.buf(BW, BH);
    const X0 = OX, X1 = OX + FLOOR.w; // exclusive right edge
    // underside: a bowstring truss of thin verdigris rods (not solid)
    const bot = TOP + 32;
    const curve = (x) => bot + Math.round(34 * Math.sin(((x - (X0 + 36)) / (FLOOR.w - 72)) * Math.PI));
    for (let x = X0 + 36; x <= X1 - 36; x++) { const y = curve(x); b.rect(x, y, 1, 3, C.teal); b.set(x, y, C.teal2); b.set(x, y + 3, C.ink); }
    for (let x = X0 + 56; x < X1 - 40; x += 20) {
      const y = curve(x);
      b.rect(x, bot, 2, y - bot, C.teal); b.set(x, bot, C.ink);
      b.line(x + 1, y, Math.min(X1 - 40, x + 20), bot, C.deep, 1);
    }
    b.disc(X0 + 160, bot + 34, 6, C.teal); b.disc(X0 + 160, bot + 34, 3, C.ink); b.set(X0 + 158, bot + 31, C.verd);
    for (const cx of [X0 + 10, X1 - 11]) { // hanging chains at the ends
      for (let y = bot; y < BH; y++) if (y % 6 < 4) b.set(cx + (y % 12 < 6 ? 0 : 1), y, C.bronzeS);
    }
    A.shadeBelow(b, 0, bot, BW, BH - bot, P.void, 0.1, 0.9);
    // girder body
    b.rect(X0, TOP, FLOOR.w, 32, C.out);
    b.rect(X0, TOP + 8, FLOOR.w, 18, C.ink);
    // Warren truss in the web
    for (let x = X0 + 10; x < X1 - 10; x += 20) {
      const xa = x, xb = x + 10, xc = x + 20;
      b.line(xa, TOP + 24, xb, TOP + 9, C.bronze, 2); b.line(xb, TOP + 9, Math.min(xc, X1 - 10), TOP + 24, C.bronzeS, 2);
      b.line(xa, TOP + 23, xb, TOP + 8, C.brass, 1);
      b.rect(xb, TOP + 8, 1, 17, C.bronzeD);
    }
    // telegraph lamps (dark until the bell is about to strike)
    for (const l of LAMPS) {
      const lx = X0 + 160 + l;
      b.disc(lx, TOP + 17, 3.2, C.bronzeS); b.disc(lx, TOP + 17, 2, C.bronzeD); b.set(lx - 1, TOP + 16, C.dusk2);
    }
    // deck plate
    b.rect(X0, TOP, FLOOR.w, 1, C.cream);
    b.rect(X0, TOP + 1, FLOOR.w, 1, C.goldL);
    b.rect(X0, TOP + 2, FLOOR.w, 4, C.brass);
    b.rect(X0, TOP + 2, FLOOR.w, 1, C.gold);
    b.rect(X0, TOP + 6, FLOOR.w, 1, C.bronzeS);
    for (let x = X0 + 4; x < X1 - 3; x += 8) { b.set(x, TOP + 4, C.bronzeS); b.set(x, TOP + 3, C.goldL); }
    for (let x = X0 + 40; x < X1 - 20; x += 40) { b.rect(x, TOP + 2, 1, 5, C.bronze); }
    // bottom chord
    b.rect(X0, TOP + 25, FLOOR.w, 6, C.bronze);
    b.rect(X0, TOP + 25, FLOOR.w, 1, C.brass);
    b.rect(X0, TOP + 30, FLOOR.w, 1, C.bronzeS);
    for (let x = X0 + 6; x < X1 - 5; x += 10) { b.set(x, TOP + 27, C.bronzeD); b.set(x, TOP + 28, C.bronzeS); b.set(x - 1, TOP + 27, C.gold); }
    b.rect(X0, TOP + 31, FLOOR.w, 1, C.out);
    // verdigris drips beneath rivets
    for (let i = 0; i < 26; i++) {
      const x = X0 + 6 + Math.floor(rnd() * (FLOOR.w - 12)), y0 = rnd() < 0.5 ? TOP + 5 : TOP + 29, l = 1 + Math.floor(rnd() * 3);
      for (let k = 0; k < l; k++) b.set(x, y0 + k, k ? C.teal2 : C.verd);
    }
    // cast end blocks (the bridge's bearings) — exactly the collision walls
    for (const ex of [X0, X1 - 12]) {
      b.rect(ex, TOP, 12, 32, C.out);
      b.rect(ex + 1, TOP + 1, 10, 30, C.bronze);
      b.rect(ex + 1, TOP + 1, 10, 1, C.goldL); b.rect(ex + 1, TOP + 2, 2, 29, C.gold);
      b.rect(ex + 9, TOP + 2, 2, 29, C.bronzeS);
      b.disc(ex + 6, TOP + 16, 3.5, C.bronzeS); b.disc(ex + 6, TOP + 16, 2, C.brass); b.set(ex + 5, TOP + 15, C.cream);
      for (const yy of [TOP + 6, TOP + 26]) { b.set(ex + 6, yy, C.bronzeD); b.set(ex + 5, yy - 1, C.goldL); }
      A.speckle(b, ex + 2, TOP + 20, 8, 10, P.verd, 0.12, rnd);
    }
    // engraved maker's plate in the middle
    const npX = X0 + 160 - 30;
    b.rect(npX - 1, TOP + 9, 62, 14, C.out); b.rect(npX, TOP + 10, 60, 12, C.brass); b.rect(npX, TOP + 10, 60, 1, C.goldL); b.rect(npX, TOP + 21, 60, 1, C.bronzeS);
    A.drawText(b, 'MERIDIAN', npX + 30, TOP + 13, C.bronzeD, { align: 'center' });
    b.set(npX + 2, TOP + 12, C.bronzeS); b.set(npX + 57, TOP + 12, C.bronzeS); b.set(npX + 2, TOP + 19, C.bronzeS); b.set(npX + 57, TOP + 19, C.bronzeS);
    // lamp posts at both ends (background props)
    for (const px of [X0 + 14, X1 - 15]) {
      b.rect(px - 3, TOP - 3, 7, 3, C.teal); b.rect(px - 3, TOP - 3, 7, 1, C.verd);
      b.rect(px, TOP - 38, 1, 36, C.teal); b.rect(px + 1, TOP - 38, 1, 36, C.ink);
      b.rect(px - 3, TOP - 47, 7, 9, C.ink); b.rect(px - 2, TOP - 46, 5, 7, C.lamp); b.rect(px - 1, TOP - 45, 2, 4, C.cream);
      b.rect(px - 4, TOP - 48, 9, 1, C.teal); b.rect(px - 2, TOP - 50, 5, 2, C.teal); b.set(px, TOP - 51, C.verd);
      b.line(px - 6, TOP - 30, px, TOP - 36, C.teal, 1);
    }
    layers.push({ buf: b, x: FLOOR.x - OX, y: FLOOR.y - TOP, parallax: 1 });

    // ===== Sprites: the great gear (80 frames over 120°) and the gondola ===============
    const gearPal = [P.out, P.bronzeD, P.bronzeS, P.bronze, P.brass, P.goldL];
    const armPal = [P.ink, P.deep, P.teal, P.teal2, P.verd, P.verdL];
    const gframes = [];
    for (let i = 0; i < GEAR_FRAMES; i++) {
      gframes.push(gearBuf(A, {
        R: 50, N: 24, depth: 5, rimW: 6, hubR: 13, spokes: 6, spokeW: 5, web: true, holes: 6,
        rot: (i / GEAR_FRAMES) * (TAU / 3), arms: 3, armLen: ORBIT_R, armW: 6, eyeR: 4.5,
        pal: gearPal, armPal, bolts: 12, boltR: 41,
      }));
    }
    if (gframes[0].cx !== GC) throw new Error('gear sprite centre mismatch: ' + gframes[0].cx);
    sprites.gear = { frames: gframes, fps: 1 };

    const gd = A.buf(PW, 18);
    // filigree cradle under the plank: two scrolls meeting at the pivot
    for (let x = 3; x < PW - 3; x++) {
      const t = (x - 3) / (PW - 7), y = 6 + Math.round(Math.sin(t * Math.PI) * 9);
      gd.set(x, y, C.teal2); gd.set(x, y + 1, C.ink);
      if (x % 6 === 4 && y > 8) { gd.rect(x, 7, 1, y - 7, C.teal); gd.set(x + 1, 7, C.ink); }
    }
    for (const sx of [5, PW - 6]) { gd.ring(sx, 9, 2.5, C.teal2); gd.set(sx, 9, C.verd); }
    gd.rect(27, 6, 2, 9, C.teal); gd.disc(28, 15, 2, C.teal2); gd.set(27, 14, C.verdL);
    // the brass plank
    gd.rect(0, 0, PW, 7, C.out);
    gd.rect(1, 1, PW - 2, 1, C.goldL);
    gd.rect(1, 2, PW - 2, 3, C.brass);
    gd.rect(1, 5, PW - 2, 1, C.bronzeS);
    for (let x = 4; x < PW - 3; x += 6) { gd.set(x, 3, C.bronzeS); gd.set(x, 2, C.goldL); }
    gd.rect(1, 0, PW - 2, 1, C.cream);
    gd.set(0, 0, 0); gd.set(PW - 1, 0, 0);
    gd.disc(28, PIV, 4.5, C.out); gd.disc(28, PIV, 3.5, C.bronze); gd.disc(27, PIV - 1, 2, C.gold); gd.set(28, PIV, C.out); gd.set(27, PIV - 1, C.cream);
    gd.rect(24, 0, 9, 1, C.cream);
    sprites.gondola = gd;

    // ===== 8. Foreground: big dark gear teeth at the corners ===========================
    const fgPal = ['#0d1c1d', P.void, P.void, P.void, '#122526', '#18302f'];
    const fgL = gearFrames(A, { pal: fgPal, R: 96, N: 26, depth: 9, rimW: 10, hubR: 18, spokes: 5, spokeW: 9 }, 6, 1, 0, 2);
    layers.push({ frames: fgL, fps: 2, x: -440 - fgL[0].cx, y: 175 - fgL[0].cx, parallax: 1.3, z: 'front' });
    const fgR = gearFrames(A, { pal: fgPal, R: 80, N: 22, depth: 8, rimW: 9, hubR: 15, spokes: 4, spokeW: 8 }, 6, -1, 0, 2);
    layers.push({ frames: fgR, fps: 2, x: 440 - fgR[0].cx, y: -330 - fgR[0].cx, parallax: 1.3, z: 'front' });

    return {
      bg: P.void,
      layers,
      sprites,
      ambient: [
        { type: 'mote', rate: 4, colors: [P.glass4, P.glass3, P.cream] },
        { type: 'mote', rate: 1, colors: [P.goldL], z: 'front' },
      ],
    };
  },
};
