// THE GILDED GULL — a galleon broken on a reef under a huge full moon.
//
// WORLD SPACE: x → right, y → DOWN. The main deck's top is y = 0.
//
// Layout: the stern half of the wreck is the playfield. A raised quarterdeck
// (left, 30 px higher, solid wall) sits at the stern; the main deck runs to the
// snapped-off bow end on the right. A pass-through yard on the snapped main
// mast hangs over the left half, a hanging cargo net over the right half.
//
// Hazard — THE DEEP ONE: every ~16–20 s a giant tentacle rises behind one half
// of the main deck, sways ~90 frames as a telegraph (splash sfx, bubbles,
// shadow on the deck), then slams across that half (one swing, shared memo,
// 14 %, launches up-and-away at 62°; measured no-DI KO thresholds: 100 % for
// the floatiest fighter, ~120–145 % for most), rests and withdraws.
// The quarterdeck and the platform over the other half are always safe.

const QD = { x: -195, y: -30, w: 90, h: 90 };    // quarterdeck (stern), wall at x = -105
const DECK = { x: -105, y: 0, w: 300, h: 60 };   // main deck, broken end at x = 195
const YARD = { x: -58, y: -75, w: 80 };          // snapped main mast's yard
const NET = { x: 95, y: -62, w: 70 };            // hanging cargo net

// Tentacle geometry
const T_LEN = 156, T_N = 50, T_R0 = 15, T_R1 = 3;
const BASES = { '-1': 180, '1': -88 };           // side +1 = left half (swings right), -1 = right half (swings left)
const BASE_Y = 6;
const HZ = { bkb: 4, kbg: 4.0, angle: 62 };   // slam knockback (tuned: the lightest fighter survives to ~95 %)
// Event timeline (frames relative to the start of the event)
const K_RISE = 30, K_SLAM0 = 96, K_SLAM1 = 110, K_REST = 158, K_END = 200;

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const D2R = Math.PI / 180;

// Body angle (deg) and emergence for event frame k.
function tentacleState(k, side) {
  const sw = Math.sin(k * 0.075);
  let body, root, emerge = 1, curl = -38, wave = 14;
  if (k < K_RISE) { emerge = smooth(0, K_RISE, k); body = -90 + sw * 8; root = body; }
  else if (k < K_SLAM0 - 12) { body = -88 + sw * 12; root = -90 + sw * 5; }
  else if (k < K_SLAM0) { const u = smooth(K_SLAM0 - 12, K_SLAM0, k); body = -88 + sw * 12 + (-112 - (-88 + sw * 12)) * u; root = -95 - 10 * u; curl = -38 - 14 * u; }
  else if (k < K_SLAM1) { const u = (k - K_SLAM0) / (K_SLAM1 - K_SLAM0); const e = u * u; body = -112 + 115 * e; root = -105 + 35 * e; curl = -52 + 30 * e; wave = 14 * (1 - u); }
  else if (k < K_REST) { const tw = Math.sin((k - K_SLAM1) * 0.2) * Math.max(0, 1 - (k - K_SLAM1) / 30); body = 3 + tw * 2; root = -70; curl = -22 + tw * 8; wave = 2; }
  else { const u = smooth(K_REST, K_END, k); emerge = 1 - u; body = 3 - 60 * u; root = -70 - 15 * u; curl = -22 - 10 * u; wave = 4; }
  return { body, root, emerge, curl, wave, k };
}

// Disc chain along the tentacle: [{x, y, r, nx, ny}]
function tentaclePose(side, k) {
  const s = tentacleState(k, side);
  const bx = BASES[side], by = BASE_Y + (1 - s.emerge) * 170;
  const out = [];
  const ds = T_LEN / T_N;
  let x = bx, y = by;
  for (let i = 0; i <= T_N; i++) {
    const a = i * ds, f = a / T_LEN;
    const th = (s.root + (s.body - s.root) * smooth(0, 26, a) + s.curl * smooth(0.62, 1, f) + s.wave * f * Math.sin(a * 0.05 - k * 0.13)) * D2R;
    const dx = Math.cos(th) * side, dy = Math.sin(th);
    out.push({ x, y, r: T_R0 + (T_R1 - T_R0) * f, nx: -dy * side, ny: dx * side });
    x += dx * ds; y += dy * ds;
  }
  return out;
}

export default {
  id: 'wreck',
  name: 'The Gilded Gull',
  blurb: 'She broke her back on the reef. Something below still wants the rest.',
  music: 'wreck',
  seed: 23,
  blast: { l: -425, r: 425, t: -300, b: 220 },
  camera: { l: -320, r: 320, t: -250, b: 140 },
  spawns: [[-60, 0], [120, 0], [-150, -30], [40, 0]],
  respawn: [0, -150],
  platforms: [
    { id: 'quarterdeck', ...QD, type: 'solid', ledges: 'left' },
    { id: 'deck', ...DECK, type: 'solid', ledges: 'right' },
    { id: 'yard', ...YARD, type: 'pass' },
    { id: 'net', ...NET, type: 'pass' },
  ],

  init(world) {
    world.stageData = { next: 560 + Math.floor(world.rng.next() * 240), ev: null, last: 0, t: 0 };
  },

  update(world, t) {
    const sd = world.stageData;
    sd.t = t;
    if (!sd.ev && t >= sd.next) {
      // Prefer alternating halves, but keep it unpredictable.
      let side = world.rng.next() < 0.5 ? 1 : -1;
      if (side === sd.last && world.rng.next() < 0.6) side = -side;
      sd.last = side;
      sd.ev = { side, t0: t, memo: new Set() };
      const bx = BASES[side];
      world.emit({ type: 'sfx', name: 'splash', x: bx });
      world.emit({ type: 'fx', name: 'splash', x: bx, y: 96, dir: 1 });
    }
    const ev = sd.ev;
    if (!ev) return;
    const k = t - ev.t0, bx = BASES[ev.side];
    // Telegraph: bubbles and spray, a second splash cue
    if (k < K_SLAM0 && k % 9 === 0) world.emit({ type: 'fx', name: 'splash', x: bx + (world.rng.next() - 0.5) * 30, y: k < K_RISE ? 96 : -2, dir: 1 });
    if (k === 48) world.emit({ type: 'sfx', name: 'splash', x: bx });
    // The slam: one swing, sampled at sub-steps so nothing slips between frames.
    if (k >= K_SLAM0 && k <= K_SLAM1) {
      for (const sub of [-0.66, -0.33, 0]) {
        const pose = tentaclePose(ev.side, k + sub);
        const st = tentacleState(k + sub, ev.side);
        if (st.body < -86) continue; // still leaning back over the quarterdeck: harmless
        for (let i = 2; i < pose.length; i += 3) {
          const p = pose[i];
          if (p.y > 2) continue;
          world.hazard({ x: p.x, y: p.y, r: p.r + 2, dmg: 14, angle: HZ.angle, bkb: HZ.bkb, kbg: HZ.kbg, element: 'water', dir: ev.side > 0 ? 'right' : 'left', memo: ev.memo });
        }
      }
    }
    if (k === K_SLAM1) {
      world.emit({ type: 'sfx', name: 'thud', x: bx + ev.side * 80 });
      world.emit({ type: 'shake', amt: 6 });
      for (let i = 0; i < 5; i++) world.emit({ type: 'fx', name: 'splash', x: bx + ev.side * (30 + i * 26), y: -4, dir: 1 });
    }
    if (k >= K_END) { sd.ev = null; sd.next = ev.t0 + 960 + Math.floor(world.rng.next() * 240); }
  },

  draw(world, R, z) {
    if (z !== 'back') return;
    const sd = world.stageData, ev = sd && sd.ev;
    if (!ev) return;
    const k = sd.t - ev.t0, side = ev.side, bx = BASES[side];
    // Bubbles boiling up at the waterline behind the hull
    if (k < K_SLAM0 + 10) {
      for (let i = 0; i < 9; i++) {
        const life = 40, ph = (k + i * 13) % life;
        const xx = bx + ((i * 37) % 44) - 22 + Math.sin((k + i * 9) * 0.15) * 2, yy = 100 - ph * 0.45;
        const r = 1 + (i % 3);
        R.rect(xx - r, yy - r, r * 2, r * 2, '#9fdcdc', 0.55 * (1 - ph / life));
        R.rect(xx - r + 1, yy - r, 1, 1, '#e8f6f2', 0.8 * (1 - ph / life));
      }
    }
    const pose = tentaclePose(side, k);
    const vis = (p) => p.y - p.r < 3;
    // Outline pass then fill pass, so the overlapping discs read as one tube.
    for (const p of pose) if (vis(p)) { const r = Math.round(p.r) + 1; R.sprite('to' + r, p.x - r, p.y - r); }
    for (const p of pose) if (vis(p)) { const r = Math.round(p.r); R.sprite('tf' + r, p.x - r, p.y - r); }
    // Suckers along the inner side
    for (let i = 3; i < pose.length - 1; i += 2) {
      const p = pose[i]; if (!vis(p)) continue;
      const d = p.r - 2.2, sx = Math.round(p.x + p.nx * d), sy = Math.round(p.y + p.ny * d);
      const s = p.r > 7 ? 2 : 1;
      R.rect(sx - 1, sy - 1, s + 1, s + 1, '#7a5068');
      R.rect(sx - 1, sy - 1, s, s, '#c9a3b4');
    }
    // Drips while raised
    if (k < K_SLAM0) {
      for (let i = 0; i < 4; i++) {
        const p = pose[8 + i * 8]; if (!p) continue;
        const ph = (k * 2 + i * 23) % 50;
        R.rect(p.x + (i % 2 ? 2 : -3), p.y + p.r + ph * 0.8, 1, 2, '#9fdcdc', 0.8 * (1 - ph / 50));
      }
    }
    // Re-draw the hull top over the tentacle root so it rises from behind the ship.
    const rail = k < K_SLAM0;
    const cap = (side > 0 ? 'capL' : 'capR') + (rail ? 'r' : '');
    R.sprite(cap, side > 0 ? -112 : 30, rail ? -16 : 0);
    // Warning shadow on the threatened half of the deck
    if (k < K_SLAM1) {
      const a = (k < K_RISE ? k / K_RISE : 1) * (0.62 + 0.22 * Math.sin(k * 0.3));
      const x0 = side > 0 ? bx : bx - T_LEN, w = T_LEN;
      R.rect(x0 + 2, 1, w - 4, 5, '#120a1e', a);
      R.rect(x0 + 10, 0, w - 20, 1, '#120a1e', a * 0.6);
      // sea water sloshing over the threatened planks
      for (let i = 0; i < 9; i++) { const xx = x0 + ((i * 31 + k * (side > 0 ? 1.1 : -1.1) + w * 4) % w); R.rect(xx, 2 + (i % 2) * 2, 5 + (i % 3) * 2, 1, '#9fdcdc', Math.min(1, a * 1.4)); }
    }
  },

  // ---------------------------------------------------------------------------
  art(A) {
    const { hex, mix, rnd } = A;
    const layers = [];
    const C = {
      sky0: '#050817', sky1: '#0a1129', sky2: '#111d3d', sky3: '#1b2e57', sky4: '#284a74', sky5: '#3c6886',
      moon0: '#f4f1dc', moon1: '#d8d9c4', moon2: '#aeb9b6', halo: '#5d8ea4',
      sea0: '#071324', sea1: '#0c2036', sea2: '#123049', sea3: '#1a445d', sea4: '#286474', glint: '#9fdcdc', foam: '#dff3ee',
      rock0: '#080d1a', rock1: '#111a2c', rock2: '#1e2d43', rock3: '#3a5568',
      wood0: '#140d10', wood1: '#2a1b17', wood2: '#40291f', wood3: '#5e3f2a', wood4: '#80603f', woodHi: '#a89a80',
      gold0: '#4e4022', gold1: '#7f6c35', gold2: '#b89d55', gold3: '#e3d08e',
      sail0: '#3c4856', sail1: '#5f6d7a', sail2: '#8a97a0', sail3: '#b9c0bc',
      iron: '#262b36', lamp0: '#ff9a3c', lamp1: '#ffd27a', lamp2: '#fff4c8',
      tent0: '#160e24', tent1: '#352148', tent2: '#563867', tent3: '#7d5c8a', tent4: '#a888ad',
      barn: '#8d9a98', weed: '#24493f', weed2: '#3f6e58',
    };
    const H = {}; for (const k in C) H[k] = hex(C[k]);
    const FOG = hex('#1b2e57');
    const fog = (c, t) => mix(typeof c === 'number' ? c : hex(c), FOG, t);

    // Layer placement helper: put a layer so its buffer point (bx,by) lands on
    // logical screen point (sx,sy) when the camera is at (0,-55), zoom 0.8.
    const place = (p, sx, sy, bx = 0, by = 0) => {
      const s = 1 - 0.2 * Math.min(p, 1.3);
      return [Math.round((sx - 320) / s - bx), Math.round((sy - 180) / s - 55 * p - by)];
    };
    const HORIZON = 178; // screen row of the sea horizon
    const MOON_X = 478, MOON_Y = 84, MOON_R = 40;

    // ---- 1. Sky ------------------------------------------------------------
    const sky = A.sky(640, 360, [[0, C.sky0], [0.18, C.sky1], [0.36, C.sky2], [0.46, C.sky3], [0.5, C.sky4]]);
    // halo around the moon
    A.glow(sky, MOON_X, MOON_Y, 120, mix(H.sky1, H.sky2, 0.6), 0.9);
    A.glow(sky, MOON_X, MOON_Y, 92, C.sky2, 0.85);
    A.glow(sky, MOON_X, MOON_Y, 68, mix(H.sky2, H.sky3, 0.6), 0.8);
    A.glow(sky, MOON_X, MOON_Y, 54, C.sky3, 0.7);
    A.glow(sky, MOON_X, MOON_Y, 46, mix(H.sky3, H.halo, 0.5), 0.5);
    for (let i = 0; i < 160; i++) {
      const x = Math.floor(rnd() * 640), y = Math.floor(rnd() * (HORIZON - 20));
      if (Math.hypot(x - MOON_X, y - MOON_Y) < 120) continue;
      const big = rnd() < 0.08;
      const c = rnd() < 0.5 ? '#cfe3ff' : rnd() < 0.5 ? '#8fb3d0' : '#ffffff';
      sky.set(x, y, hex(c));
      if (big) { sky.set(x - 1, y, hex('#4a6a90')); sky.set(x + 1, y, hex('#4a6a90')); sky.set(x, y - 1, hex('#4a6a90')); sky.set(x, y + 1, hex('#4a6a90')); }
    }
    // The moon: limb shading, maria, craters
    for (let y = -MOON_R; y <= MOON_R; y++) for (let x = -MOON_R; x <= MOON_R; x++) {
      const d = Math.hypot(x, y) / MOON_R;
      if (d > 1) continue;
      let c = H.moon0;
      const m = A.fbm((x + 50) * 0.06, (y + 50) * 0.07, 5, 3);
      if (m > 0.6) c = H.moon2; else if (m > 0.52) c = H.moon1;
      // limb darkening toward lower-left
      const lim = d + (-x - y) / MOON_R * 0.18;
      if (lim > 0.97) c = H.moon2; else if (lim > 0.9 && c === H.moon0) c = H.moon1;
      sky.set(MOON_X + x, MOON_Y + y, c);
    }
    for (const [cx, cy, r] of [[-14, 12, 4], [10, -18, 3], [18, 14, 5], [-22, -10, 2], [4, 26, 2], [-6, -4, 2]]) {
      sky.ring(MOON_X + cx, MOON_Y + cy, r, H.moon2);
      sky.set(MOON_X + cx + 1, MOON_Y + cy - r, H.moon0);
    }
    // horizon haze
    sky.ditherGradient(0, HORIZON - 26, 640, 30, [[0, C.sky4], [1, C.sky5]]);
    // re-dither top of haze into the sky to avoid a hard edge
    for (let y = HORIZON - 34; y < HORIZON - 26; y++) for (let x = 0; x < 640; x++) if (A.bayer(x, y) < (y - (HORIZON - 34)) / 9) sky.set(x, y, H.sky4);
    layers.push({ buf: sky, x: -320, y: -180, parallax: 0 });

    // ---- 2. Moonlit cloud wisps (slow drift) -----------------------------
    const wisp = A.buf(900, 120);
    const wispAt = (cx, cy, w, h) => {
      for (let i = 0; i < 6; i++) {
        const ex = cx + (rnd() - 0.5) * w * 0.7, ey = cy + (rnd() - 0.5) * h * 0.6, rx = w * (0.18 + rnd() * 0.22), ry = h * (0.25 + rnd() * 0.25);
        wisp.ellipse(ex, ey + 1, rx, ry, hex('#16264a'));
      }
      for (let i = 0; i < 5; i++) {
        const ex = cx + (rnd() - 0.5) * w * 0.6, ey = cy - h * 0.2 + (rnd() - 0.5) * h * 0.3, rx = w * (0.1 + rnd() * 0.14), ry = h * 0.18;
        wisp.ellipse(ex, ey, rx, ry, hex('#22375f'));
      }
      // silver lining on top edges
      for (let x = Math.floor(cx - w); x < cx + w; x++) for (let y = 1; y < wisp.h; y++) {
        if ((wisp.get(x, y) >>> 24) && !(wisp.get(x, y - 1) >>> 24)) { wisp.set(x, y, hex('#4f7898')); break; }
      }
    };
    wispAt(120, 60, 110, 18); wispAt(330, 34, 80, 12); wispAt(560, 78, 140, 16); wispAt(790, 46, 90, 14); wispAt(470, 100, 60, 8);
    layers.push({ buf: wisp, x: -450, y: -165, parallax: 0.02, repeatX: true, drift: 0.025, alpha: 0.85 });

    // ---- 3. Far sea with a glittering moon path (animated) --------------
    const SEA_W = 720, SEA_H = 300, SEA_MX = 518;
    const seaBase = A.buf(SEA_W, SEA_H);
    seaBase.ditherGradient(0, 0, SEA_W, SEA_H, [[0, C.sky5], [0.03, C.sea4], [0.12, C.sea3], [0.32, C.sea2], [0.6, C.sea1], [1, C.sea0]]);
    for (let y = 2; y < SEA_H; y++) {
      const f = 0.35 / (1 + y * 0.06);
      for (let x = 0; x < SEA_W; x++) {
        const n = A.noise(x * f, y * 0.9, 31);
        if (n > 0.78) seaBase.set(x, y, mix(seaBase.get(x, y), H.sea4, 0.6));
        else if (n < 0.18) seaBase.set(x, y, mix(seaBase.get(x, y), H.sea0, 0.5));
      }
    }
    const seaFrames = [];
    for (let fr = 0; fr < 4; fr++) {
      const b = seaBase.clone();
      for (let y = 0; y < SEA_H; y++) {
        const hw = 5 + y * 0.42;
        for (let x = Math.floor(SEA_MX - hw * 1.4); x <= SEA_MX + hw * 1.4; x++) {
          const dx = Math.abs(x - SEA_MX) / hw;
          const n = A.noise(x * (0.5 / (1 + y * 0.03)), y * 1.3 + fr * 7.3, 77 + fr);
          const p = Math.pow(Math.max(0, 1 - dx * 0.75), 1.6) * (y < 4 ? 1.4 : 1);
          if (n * p > 0.42) b.set(x, y, n * p > 0.62 ? H.foam : n * p > 0.5 ? H.glint : H.sea4);
        }
      }
      // tiny bright glints scattered across the far sea
      for (let i = 0; i < 60; i++) {
        const y = Math.floor(rnd() * 120), x = Math.floor(rnd() * SEA_W);
        if ((i + fr) % 3 === 0) b.rect(x, y, 2, 1, H.sea4);
      }
      seaFrames.push(b);
    }
    {
      const [lx, ly] = place(0.05, 0, HORIZON);
      layers.push({ frames: seaFrames, fps: 3, x: lx - 40, y: ly, parallax: 0.05 });
    }

    // ---- 4. Far headland with a lighthouse and sweeping beam -------------
    const LH_W = 340, LH_H = 130, LHX = 132, LHY = 92; // lamp position in buffer
    const head = A.buf(LH_W, LH_H);
    // headland silhouette sitting on the horizon (row LH_H-1)
    for (let x = 0; x < LH_W; x++) {
      const t = x / LH_W;
      const env = Math.min(1, x / 30, (LH_W - 1 - x) / 70);
      let top = LH_H - 1 - (3 + Math.max(0, Math.sin(t * Math.PI * 1.05 - 0.1)) * 18 + A.fbm(x * 0.05, 3, 9, 3) * 10) * env;
      if (x > 100 && x < 165) top = Math.min(top, LH_H - 28 - A.noise(x * 0.3, 1, 4) * 3);
      for (let y = Math.max(0, Math.round(top)); y < LH_H; y++) head.set(x, y, fog(y - top < 2 ? C.rock3 : C.rock1, 0.45));
    }
    // tower
    const ty0 = LHY + 4;
    for (let y = ty0; y < LH_H - 26; y++) {
      const w = 3 + Math.round((y - ty0) * 0.12);
      for (let x = -w; x <= w; x++) {
        let c = x > w - 2 ? '#9aa8b0' : x < -w + 2 ? '#4d5a6c' : '#7b8896';
        if (((y - ty0) / 6 | 0) % 2 === 1) c = x > w - 2 ? '#6d5f66' : '#4a3f4c';
        head.set(LHX + x, y, fog(c, 0.3));
      }
    }
    head.rect(LHX - 5, LHY + 3, 11, 2, fog('#3a4350', 0.2));
    head.rect(LHX - 3, LHY - 3, 7, 6, hex('#fff1b8'));
    head.rect(LHX - 4, LHY - 5, 9, 2, fog('#3a4350', 0.2));
    head.set(LHX, LHY - 6, fog('#3a4350', 0.2));
    // keeper's cottage window
    head.rect(LHX + 10, LH_H - 31, 10, 5, fog(C.rock2, 0.3));
    head.set(LHX + 13, LH_H - 29, H.lamp1);
    const beamFrames = [];
    const NB = 16;
    for (let fr = 0; fr < NB; fr++) {
      const b = head.clone();
      const ph = (fr / NB) * Math.PI * 2;
      const c = Math.cos(ph), facing = Math.sin(ph);
      const len = Math.abs(c) * 240, dir = Math.sign(c) || 1;
      if (len > 8) {
        for (let i = 4; i < len; i++) {
          const half = 1 + i * 0.07;
          const a = (1 - i / len) * 0.55;
          for (let yy = -Math.ceil(half); yy <= half; yy++) {
            const edge = Math.abs(yy) / half;
            const aa = a * (1 - edge * 0.6);
            if (aa > A.bayer(LHX + dir * i, LHY + yy) * 0.9) b.blend(LHX + dir * i, LHY + yy - Math.round(i * 0.03), hex('#f6e8a8'), 0.35 + aa * 0.4);
          }
        }
      }
      if (facing > 0.6) { A.glow(b, LHX, LHY, 6 + facing * 9, '#fff4c8', facing); b.rect(LHX - 3, LHY - 3, 7, 6, H.lamp2); }
      beamFrames.push(b);
    }
    {
      const [lx, ly] = place(0.07, 20, HORIZON + 1, 0, LH_H);
      layers.push({ frames: beamFrames, fps: 5, x: lx, y: ly, parallax: 0.07 });
    }

    // ---- 5/6. Wave bands drifting at two depths ---------------------------
    const waveBand = (w, h, spacing0, grow, cols, seed, density) => {
      const b = A.buf(w, h);
      let y = 2, row = 0;
      while (y < h) {
        const len0 = 4 + row * 1.2;
        let x = Math.floor(A.noise(row, 1, seed) * 30);
        while (x < w) {
          const len = Math.round(len0 * (0.6 + A.noise(x * 0.1, row, seed) * 0.9));
          if (A.noise(x * 0.05, row * 1.7, seed + 3) < density) {
            for (let i = 0; i < len; i++) {
              const yy = y + Math.round(Math.sin((i / len) * Math.PI) * -1.2);
              b.set(x + i, yy, cols[0]);
              b.set(x + i, yy + 1, cols[1]);
            }
          }
          x += len + 6 + Math.floor(A.noise(x, row, seed + 9) * 20);
        }
        y += Math.round(spacing0 + row * grow);
        row++;
      }
      return b;
    };
    {
      const wb1 = waveBand(800, 220, 4, 0.7, [fog(C.sea4, 0.15), fog(C.sea1, 0.1)], 41, 0.55);
      const [lx, ly] = place(0.12, 0, HORIZON + 8);
      layers.push({ buf: wb1, x: lx, y: ly, parallax: 0.12, repeatX: true, drift: 0.035 });
      const wb2 = waveBand(800, 200, 9, 1.6, [H.sea4, H.sea0], 57, 0.5);
      for (let i = 0; i < 260; i++) { const x = Math.floor(rnd() * 800), y = Math.floor(rnd() * 200); if (wb2.get(x, y) === H.sea4 && rnd() < 0.4) wb2.set(x, y, H.glint); }
      const [lx2, ly2] = place(0.22, 0, HORIZON + 40);
      layers.push({ buf: wb2, x: lx2, y: ly2, parallax: 0.22, repeatX: true, drift: -0.05 });
    }

    // ---- 7. Reef rocks breaking the surface ------------------------------
    const reef = A.buf(980, 120);
    const rockAt = (cx, base, w, h, seed, foamOn = true) => {
      for (let x = -w; x <= w; x++) {
        const t = x / w;
        const n = A.fbm((cx + x) * 0.09, seed, seed, 3);
        const top = Math.round(base - h * Math.pow(1 - t * t, 0.6) * (0.55 + 0.6 * n) - (A.noise((cx + x) * 0.5, seed, 3) > 0.7 ? 2 : 0));
        for (let y = top; y < base; y++) {
          const slopeR = A.fbm((cx + x + 2) * 0.09, seed, seed, 3) < n;
          let c = H.rock1;
          if (y - top < 2 && (slopeR || x > 0)) c = H.rock3;
          else if (x > w * 0.25 && y - top < 6) c = H.rock2;
          else if (x < -w * 0.3) c = H.rock0;
          reef.set(cx + x, y, fog(c, 0.32));
        }
      }
      if (foamOn) for (let x = -w - 6; x <= w + 6; x++) {
        const n = A.noise((cx + x) * 0.3, seed, 12);
        if (n > 0.35) reef.set(cx + x, base, fog(C.foam, 0.35));
        if (n > 0.6) reef.set(cx + x, base + 1, fog(C.glint, 0.4));
        if (n > 0.75 && x % 3 === 0) reef.set(cx + x, base - 1, fog(C.foam, 0.3));
      }
    };
    rockAt(70, 74, 46, 40, 1); rockAt(132, 76, 22, 20, 2); rockAt(190, 68, 12, 9, 3); rockAt(18, 78, 20, 22, 9);
    rockAt(300, 62, 8, 6, 4); rockAt(560, 66, 10, 7, 5); rockAt(650, 76, 34, 26, 6); rockAt(700, 72, 16, 30, 7); rockAt(760, 66, 12, 10, 8);
    {
      const [lx, ly] = place(0.3, -20, HORIZON + 46, 0, 70);
      layers.push({ buf: reef, x: lx, y: ly, parallax: 0.3 });
    }

    // ---- 8. The broken bow on the reef, with the gilded gull figurehead ---
    const BOW_W = 210, BOW_H = 170;
    const bow = A.buf(BOW_W, BOW_H);
    {
      const ft = 0.34; // fog amount
      const WL = 150;  // waterline row
      const x0 = 16, x1 = 132;
      const deckY = (x) => 112 - (x - x0) * 0.42 - Math.pow(Math.max(0, x - 90) / 42, 2) * 14;
      const stemX = (y) => x1 + 4 + Math.pow(Math.max(0, (WL - y)) / (WL - deckY(x1)), 1.6) * 30; // curved stem
      // hull planking between deck line and the curved stem / waterline
      for (let y = 0; y < WL; y++) for (let x = x0; x < BOW_W; x++) {
        const dTop = deckY(Math.min(x, x1));
        if (y < dTop || x > stemX(y)) continue;
        if (x > x1 && y < deckY(x1)) continue;
        const d = y - dTop;
        let c = Math.floor((y - 20) / 5) % 2 ? C.wood2 : C.wood3;
        if ((y + 1000) % 5 === 4) c = C.wood1;
        if (d < 2) c = C.wood4;
        else if (d < 6) c = C.wood1;
        if (d === 3 && x % 4) c = C.gold1;
        if (x > stemX(y) - 2) c = C.wood4; // moonlit stem edge
        if (y > WL - 16) c = (x * 7 + y * 3) % 5 ? C.wood1 : C.weed;
        bow.set(x, y, fog(c, ft));
      }
      // torn end on the left, ribs sticking up
      for (let y = 40; y < WL; y++) { const j = Math.round(A.noise(3, y * 0.4, 8) * 14); for (let x = 0; x < x0 + j; x++) bow.set(x, y, 0); if (bow.get(x0 + j + 1, y) >>> 24) bow.set(x0 + j, y, fog(C.wood4, ft)); }
      for (let i = 0; i < 4; i++) { const rx = x0 + 4 + i * 8; const ry = deckY(rx) - 14 + i * 2; bow.line(rx, ry, rx + 4, WL, fog(C.wood1, ft), 3); bow.line(rx + 1, ry, rx + 4, WL - 20, fog(C.wood4, ft), 1); }
      // bow rail posts
      for (let x = x0 + 34; x < x1 - 2; x += 6) bow.rect(x, Math.round(deckY(x)) - 6, 1, 6, fog(C.wood3, ft + 0.1));
      for (let x = x0 + 34; x < x1; x++) bow.set(x, Math.round(deckY(x)) - 7, fog(C.wood4, ft));
      // foremast stump and bowsprit
      const fx = 80, fy = Math.round(deckY(fx));
      bow.line(fx, fy, fx - 3, fy - 52, fog(C.wood2, ft), 4);
      bow.line(fx + 1, fy, fx - 2, fy - 52, fog(C.wood4, ft), 1);
      for (let i = 0; i < 4; i++) bow.set(fx - 3 + i, fy - 53 + (i % 2) * 2, fog(C.woodHi, ft));
      const bsx = x1 + 2, bsy = Math.round(deckY(x1)) - 1;
      bow.line(bsx - 8, bsy + 3, 206, 10, fog(C.wood2, ft), 3);
      bow.line(bsx - 8, bsy + 2, 206, 9, fog(C.wood4, ft), 1);
      // stay from the mast stump to the bowsprit and a dangling broken line
      for (let i = 0; i <= 60; i++) { const t = i / 60; bow.set(Math.round(fx - 2 + (200 - fx + 2) * t), Math.round(fy - 50 + (14 - fy + 50) * t + Math.sin(t * Math.PI) * 6), fog('#5e4c38', ft)); }
      for (let i = 0; i < 26; i++) bow.set(Math.round(180 + Math.sin(i * 0.3) * 2), 20 + i, fog('#5e4c38', ft + 0.05));
      // torn foresail draped on the stump
      bow.poly([[fx - 2, fy - 48], [fx - 18, fy - 22], [fx - 10, fy - 12], [fx - 7, fy - 26], [fx + 1, fy - 16]], fog(C.sail1, ft + 0.05));
      bow.line(fx - 2, fy - 48, fx - 17, fy - 23, fog(C.sail2, ft), 1);
      // the gilded gull figurehead under the bowsprit, wings swept back along the stem
      const gx = x1 + 22, gy = bsy + 18;
      const G0 = fog(C.gold0, 0.12), G1 = fog(C.gold1, 0.1), G2 = fog(C.gold2, 0.08), G3 = fog(C.gold3, 0.05);
      bow.poly([[gx + 2, gy - 2], [gx - 22, gy - 20], [gx - 36, gy - 26], [gx - 26, gy - 14], [gx - 34, gy - 12], [gx - 20, gy - 5], [gx - 28, gy], [gx - 4, gy + 5]], G1);
      for (let i = 0; i < 4; i++) bow.line(gx - 8 - i * 7, gy - 3 - i * 4, gx - 14 - i * 7, gy - i * 3, G0, 1);
      bow.line(gx + 2, gy - 3, gx - 35, gy - 25, G3, 1);
      bow.poly([[gx, gy + 3], [gx - 18, gy + 14], [gx - 30, gy + 22], [gx - 14, gy + 18], [gx - 22, gy + 26], [gx - 6, gy + 14]], G0);
      bow.ellipse(gx + 2, gy + 1, 8, 5, G1);
      bow.ellipse(gx + 3, gy - 1, 6, 2.5, G2);
      bow.ellipse(gx + 11, gy - 6, 4.5, 3.5, G2);
      bow.set(gx + 10, gy - 8, G3); bow.set(gx + 11, gy - 9, G3); bow.set(gx + 12, gy - 9, G3);
      bow.set(gx + 13, gy - 7, hex('#1a1410'));
      bow.poly([[gx + 15, gy - 7], [gx + 23, gy - 4], [gx + 15, gy - 4]], G3);
      // barnacles near the waterline
      for (let i = 0; i < 40; i++) { const x = x0 + 10 + Math.floor(rnd() * 150), y = WL - 22 + Math.floor(rnd() * 20); if (bow.get(x, y) >>> 24) bow.set(x, y, fog(C.barn, 0.4)); }
      // reef under it + foam ring
      for (let x = 0; x < BOW_W; x++) {
        const top = WL - 4 - Math.round(A.fbm(x * 0.07, 9, 13, 3) * 16) + (x < 10 || x > 190 ? 8 : 0);
        for (let y = top; y < WL + 6; y++) if (!(bow.get(x, y) >>> 24) || y > WL - 2) bow.set(x, y, fog(y - top < 2 ? C.rock3 : y - top < 5 ? C.rock2 : C.rock1, ft));
        const n = A.noise(x * 0.25, 1, 19);
        if (n > 0.3) bow.set(x, WL + 6, fog(C.foam, 0.28)); if (n > 0.55) bow.set(x, WL + 7, fog(C.glint, 0.35));
        if (n > 0.7) bow.set(x, WL + 5, fog(C.foam, 0.3));
      }
    }
    {
      const [lx, ly] = place(0.45, 462, HORIZON + 78, 0, 156);
      layers.push({ buf: bow, x: lx, y: ly, parallax: 0.45 });
    }

    // ---- 9. Masts, rigging, sails and deck props (behind the fighters) ----
    const PX = -215, PY = -200;
    const props = A.buf(430, 200);
    const px = (x) => x - PX, py = (y) => y - PY;
    const rope = (b, x0, y0, x1, y1, sag, c, hi) => {
      const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0));
      for (let i = 0; i <= n; i++) {
        const t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * sag;
        b.set(Math.round(x), Math.round(y), c);
        if (hi && i % 4 === 0) b.set(Math.round(x), Math.round(y) - 1, hi);
      }
    };
    const ROPE = fog('#5e4c38', 0.2), ROPEH = fog('#8a7558', 0.2);
    // shrouds of the main mast (behind the sail)
    for (const [tx, ty] of [[-100, -2], [-90, -2], [-80, -2], [46, -2], [56, -2], [66, -2]]) rope(props, px(-18), py(-150), px(tx), py(ty), 0, fog('#4a3c2e', 0.3));
    for (let k = 1; k < 9; k++) { // ratlines
      const t = k / 9;
      rope(props, px(-18 + (-100 + 18) * t), py(-150 + 148 * t), px(-18 + (-80 + 18) * t), py(-150 + 148 * t), 1, fog('#4a3c2e', 0.35));
      rope(props, px(-18 + (46 + 18) * t), py(-150 + 148 * t), px(-18 + (66 + 18) * t), py(-150 + 148 * t), 1, fog('#4a3c2e', 0.35));
    }
    // main mast, snapped at the top
    {
      const mx = px(-22);
      for (let y = py(-168); y < py(0); y++) {
        for (let i = 0; i < 8; i++) props.set(mx + i, y, hex(i < 2 ? C.wood1 : i > 5 ? C.wood4 : i === 5 ? C.wood3 : C.wood2));
        if (y % 7 === 0) props.set(mx + 3 + (y % 3), y, H.wood1);
      }
      for (let i = 0; i < 8; i++) { const j = Math.round(A.noise(i * 0.9, 0, 44) * 10); for (let y = py(-172); y < py(-168) + j - 4; y++) props.set(mx + i, y, 0); props.set(mx + i, py(-168) + j - 4, H.woodHi); }
      for (const by of [-150, -120, -40, -22]) { props.rect(mx - 1, py(by), 10, 2, hex(C.iron)); props.set(mx + 8, py(by), hex('#5a6372')); }
      // mast top lifts to the yardarms
      rope(props, mx + 4, py(-140), px(-56), py(-76), 0, ROPE);
      rope(props, mx + 4, py(-140), px(20), py(-76), 0, ROPE);
    }
    // tattered main sail hanging from the yard
    {
      const sx0 = px(-54), sx1 = px(18), sy0 = py(-69);
      for (let x = sx0; x <= sx1; x++) {
        const t = (x - sx0) / (sx1 - sx0);
        const len = 30 + Math.round(Math.sin(t * Math.PI) * 8 + (A.noise(x * 0.35, 1, 61) - 0.5) * 18 - (t > 0.7 ? (t - 0.7) * 50 : 0));
        for (let y = 0; y < len; y++) {
          const hole = A.fbm(x * 0.12, y * 0.12, 63, 2) > 0.66 && y > 6;
          if (hole) continue;
          const fold = Math.sin(t * Math.PI * 4.2 + y * 0.03);
          let c = fold > 0.55 ? C.sail2 : fold < -0.5 ? C.sail0 : C.sail1;
          if ((x - sx0) % 14 === 0) c = C.sail0; // seams
          if (y >= len - 2) c = C.sail0;
          if (y < 2) c = C.sail2;
          props.set(x, sy0 + y, fog(c, 0.12));
        }
      }
      // loose sheet lines
      rope(props, sx0 + 2, sy0 + 34, px(-92), py(-2), 6, ROPE);
      rope(props, sx1 - 4, sy0 + 26, px(44), py(-2), 4, ROPE);
    }
    // mizzen mast on the quarterdeck with a lateen spar and the lantern arm
    {
      const mx = px(-178);
      for (let y = py(-132); y < py(-30); y++) for (let i = 0; i < 6; i++) props.set(mx + i, y, hex(i < 2 ? C.wood1 : i > 3 ? C.wood4 : C.wood2));
      for (let i = 0; i < 6; i++) { const j = Math.round(A.noise(i, 3, 45) * 6); for (let y = py(-134); y < py(-132) + j - 2; y++) props.set(mx + i, y, 0); props.set(mx + i, py(-132) + j - 2, H.woodHi); }
      props.line(px(-200), py(-70), px(-130), py(-124), H.wood2, 3);
      props.line(px(-200), py(-71), px(-130), py(-125), H.wood3, 1);
      // furled sail along the spar
      for (let i = 0; i < 60; i++) { const t = i / 60, x = px(-196 + 62 * t), y = py(-70 - 50 * t) + 2; props.rect(x, y, 2, 3 + ((i % 7) < 3 ? 1 : 0), fog(i % 5 ? C.sail1 : C.sail0, 0.15)); }
      // lantern arm
      props.rect(px(-176), py(-100), 22, 2, H.wood3);
      props.set(px(-155), py(-99), H.iron);
      rope(props, mx + 3, py(-126), px(-196), py(-30), 0, ROPE);
    }
    // ship's wheel on the quarterdeck
    {
      const wx = px(-134), wy = py(-46);
      props.rect(wx - 2, wy, 5, 16, H.wood2); props.rect(wx + 1, wy, 1, 16, H.wood3);
      props.ring(wx, wy, 8, H.wood3); props.ring(wx, wy, 7, H.wood2);
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; props.line(wx, wy, wx + Math.cos(a) * 11, wy + Math.sin(a) * 11, H.wood3, 1); props.set(Math.round(wx + Math.cos(a) * 11), Math.round(wy + Math.sin(a) * 11), H.wood4); }
      props.rect(wx - 1, wy - 1, 3, 3, H.gold2);
    }
    // cargo derrick on the right: post, boom, topping lift, hook
    {
      const dx = px(176);
      for (let y = py(-152); y < py(0); y++) for (let i = 0; i < 6; i++) props.set(dx + i, y, hex(i < 2 ? C.wood1 : i > 3 ? C.wood4 : C.wood2));
      props.rect(dx - 1, py(-154), 8, 3, H.iron);
      props.line(dx + 2, py(-112), px(120), py(-134), H.wood2, 4);
      props.line(dx + 2, py(-114), px(120), py(-136), H.wood4, 1);
      rope(props, dx + 3, py(-152), px(121), py(-135), 3, ROPE);
      rope(props, px(124), py(-133), px(130), py(-112), 0, ROPE);
      // block and hook
      props.rect(px(128), py(-114), 5, 6, H.wood3); props.rect(px(129), py(-113), 3, 1, H.wood4);
      props.ring(px(130), py(-104), 3, hex('#5a6372'));
      for (const by of [-60, -100]) props.rect(dx - 1, py(by), 8, 2, H.iron);
      // a torn pennant on the post
      props.poly([[dx + 6, py(-150)], [dx + 22, py(-147)], [dx + 14, py(-145)], [dx + 20, py(-142)], [dx + 6, py(-142)]], fog('#6e3a3a', 0.25));
    }
    // back railing (bulwark) along the far side of the main deck and quarterdeck
    const railCol = fog(C.wood2, 0.25), railHi = fog(C.wood4, 0.3);
    {
      const railSeg = (xa, xb, base, hgt) => {
        for (let x = xa; x < xb; x++) {
          const broken = A.noise(x * 0.06, base, 71) > 0.72;
          if (!broken) { props.set(px(x), py(base - hgt), railHi); props.set(px(x), py(base - hgt + 1), railCol); }
          if ((x - xa) % 9 === 0 && !(broken && A.noise(x, 2, 72) > 0.4)) { props.rect(px(x), py(base - hgt), 2, hgt, railCol); props.set(px(x) + 1, py(base - hgt + 2), railHi); }
        }
      };
      railSeg(-104, 192, 0, 13);
      railSeg(-194, -106, -30, 11);
    }
    // deck clutter: capstan, barrels, crates under the net, a cannon
    {
      const cx = px(22);
      props.rect(cx - 6, py(-12), 13, 12, H.wood2); props.rect(cx - 6, py(-12), 13, 2, H.wood4); props.rect(cx + 4, py(-10), 2, 10, H.wood3);
      for (let i = 0; i < 4; i++) props.rect(cx - 9 + i * 6, py(-14), 2, 3, H.wood3);
      const barrel = (x, base) => {
        for (let y = 0; y < 13; y++) { const w = 5 + (y > 2 && y < 10 ? 1 : 0); for (let i = -w; i <= w; i++) props.set(px(x) + i, py(base) - 13 + y, hex(i > w - 2 ? C.wood4 : i < -w + 2 ? C.wood1 : C.wood3)); }
        for (const hy of [2, 10]) props.rect(px(x) - 6, py(base) - 13 + hy, 13, 1, H.iron);
      };
      barrel(80, 0); barrel(93, 0); barrel(87, -13);
      props.rect(px(126), py(-14), 16, 14, H.wood2); props.frame(px(126), py(-14), 16, 14, H.wood1); props.line(px(126), py(-14), px(141), py(-1), H.wood1, 1);
      props.rect(px(127), py(-14), 14, 1, H.wood4);
      // cannon on a carriage pointing aft
      props.rect(px(-74), py(-6), 16, 5, H.wood2); props.ellipse(px(-70), py(-1), 3, 3, H.wood1); props.ellipse(px(-62), py(-1), 3, 3, H.wood1);
      props.rect(px(-82), py(-10), 22, 5, H.iron); props.rect(px(-82), py(-10), 22, 1, hex('#4a5262')); props.rect(px(-84), py(-11), 3, 7, H.iron);
      // coiled rope
      props.ellipse(px(-44), py(-2), 7, 2.5, ROPE); props.ellipse(px(-44), py(-3), 5, 1.6, ROPEH); props.ellipse(px(-44), py(-3), 2, 0.8, ROPE);
    }
    // a couple of gulls perched on the snapped mast tops
    const gull = (x, y, flip) => {
      const g = ['..aa.....', '.abbaa...', 'cbbbbbaa.', '..cbbbbbd', '...e.e...'];
      const pal = { a: hex('#d9dfdc'), b: hex('#aab4b4'), c: hex('#e8a040'), d: hex('#3c4656'), e: hex('#c08040') };
      for (let r = 0; r < g.length; r++) for (let c = 0; c < g[r].length; c++) { const ch = g[r][c]; if (pal[ch]) props.set(x + (flip ? 8 - c : c), y + r, pal[ch]); }
    };
    gull(px(-23), py(-172) - 4, false);
    gull(px(174), py(-154) - 5, true);
    layers.push({ buf: props, x: PX, y: PY, parallax: 1 });

    // ---- 10. The hull: quarterdeck + main deck (collision art) -----------
    const DXO = -215, DYO = -40;
    const hull = A.buf(430, 180);
    const hx = (x) => x - DXO, hy = (y) => y - DYO;
    const topAt = (x) => (x < -105 ? -30 : 0);
    const botAt = (x) => {
      let b = 122;
      if (x < -150) b = 122 - Math.pow((-150 - x) / 48, 2) * 72;
      if (x > 150) b = 122 - ((x - 150) / 45) * 34 - Math.round(A.noise(x * 0.4, 5, 81) * 10);
      return b;
    };
    for (let x = -198; x < 195; x++) {
      const top = topAt(x), bot = botAt(x);
      // break at the bow end: deck flush to x = 194, hull below splinters a bit inward
      const brk = x > 186 ? Math.round(A.noise(4, x * 0.7, 82) * 6) : 0;
      for (let y = top; y < bot; y++) {
        const d = y - top;
        if (x > 186 && y > 8 && x > 194 - brk - (y > 40 ? (y - 40) * 0.25 : 0)) continue;
        if (x < -195 && y > 50) continue;
        let c;
        if (d === 0) c = H.woodHi;
        else if (d < 6) {
          c = d === 1 ? H.wood4 : (d === 3 ? H.wood2 : H.wood3);
          const seg = Math.floor((x + (d > 3 ? 7 : 0) + 200) / 23);
          if ((x + (d > 3 ? 7 : 0) + 200) % 23 === 0) c = H.wood1;
          else if (A.noise(seg, d, 83) > 0.7 && d !== 3) c = H.wood4;
        } else if (d === 6) c = H.wood0;
        else if (d < 12) { c = d === 7 ? H.wood3 : H.wood1; if (d === 9) c = (x % 5 === 0) ? H.gold0 : H.gold1; if (d === 8 && x % 3 === 0) c = H.gold2; }
        else {
          const st = Math.floor((y + 40) / 5), r = (y + 40) % 5;
          const tone = A.noise(st, Math.floor((x + st * 13) / 40), 84);
          c = tone > 0.55 ? H.wood3 : H.wood2;
          if (r === 0) c = H.wood1; else if (r === 1 && tone > 0.4) c = H.wood4;
          if (((x + st * 17) % 37) === 0) c = H.wood1;
          if (A.noise(x * 0.4, y * 1.3, 85) > 0.78) c = H.wood1;
          if (y >= 26 && y < 31) c = y === 26 ? H.wood3 : H.wood1; // main wale
          if (y >= 52 && y < 56) c = y === 52 ? H.wood2 : H.wood0; // lower wale
        }
        hull.set(hx(x), hy(y), c);
      }
    }
    // quarterdeck bulkhead face: a clear vertical wall, lit by the moon
    for (let y = -30; y < 6; y++) {
      hull.set(hx(-106), hy(y), H.wood4); hull.set(hx(-107), hy(y), H.wood3); hull.set(hx(-108), hy(y), H.wood3); hull.set(hx(-109), hy(y), H.wood1);
      if (y > -24 && y < 0 && y % 6 === 0) hull.set(hx(-107), hy(y), H.gold2);
    }
    hull.rect(hx(-110), hy(-30), 5, 1, H.woodHi);
    // stern gallery windows on the castle side
    for (let i = 0; i < 3; i++) {
      const wx = hx(-180 + i * 24), wy = hy(-17);
      hull.rect(wx - 1, wy - 1, 12, 11, H.gold1); hull.rect(wx - 1, wy - 1, 12, 1, H.gold3); hull.rect(wx - 1, wy - 1, 1, 11, H.gold2);
      hull.rect(wx, wy, 10, 9, i === 1 ? hex('#3a2a1a') : hex('#0b0f1c'));
      hull.rect(wx + 4, wy, 1, 9, H.gold0); hull.rect(wx, wy + 4, 10, 1, H.gold0);
      if (i === 1) { hull.rect(wx + 1, wy + 1, 3, 3, hex('#6a4a24')); hull.set(wx + 2, wy + 2, H.lamp0); }
      else { hull.set(wx + 7, wy + 1, hex('#6d8fa8')); hull.set(wx + 8, wy + 2, hex('#3d5a70')); }
      hull.rect(wx - 2, wy + 10, 14, 2, H.gold0);
    }
    // name board
    hull.rect(hx(-188), hy(35), 78, 11, H.wood1);
    hull.rect(hx(-188), hy(35), 78, 1, H.gold2); hull.rect(hx(-188), hy(45), 78, 1, H.gold0);
    A.drawText(hull, 'GILDED GULL', hx(-149), hy(37), H.gold2, { align: 'center' });
    // gunports along the main deck
    for (const gx of [-80, -48, -16, 16, 48, 80, 112]) {
      const x = hx(gx), y = hy(14);
      hull.rect(x - 1, y - 1, 11, 10, H.wood1);
      hull.rect(x, y, 9, 8, hex('#0a0810'));
      if (gx === -16 || gx === 80) { hull.rect(x + 3, y + 2, 7, 4, H.iron); hull.rect(x + 8, y + 2, 2, 4, hex('#4a5262')); }
      else if (gx === 48) { hull.line(x - 1, y + 9, x + 3, y + 18, H.wood3, 3); } // hanging lid
      else { hull.rect(x, y, 9, 8, H.wood2); hull.rect(x, y, 9, 1, H.wood4); hull.rect(x + 4, y, 1, 8, H.wood1); }
    }
    // chainwales with deadeyes where the shrouds meet the hull
    for (const [xa, xb] of [[-102, -76], [42, 70]]) {
      hull.rect(hx(xa), hy(12), xb - xa, 2, H.wood1); hull.rect(hx(xa), hy(12), xb - xa, 1, H.wood4);
      for (let x = xa + 2; x < xb - 1; x += 8) {
        hull.rect(hx(x), hy(9), 3, 3, H.wood3); hull.set(hx(x) + 1, hy(10), H.wood0); hull.set(hx(x) + 2, hy(9), H.woodHi);
        hull.line(hx(x) + 1, hy(14), hx(x) + 1, hy(25), H.iron, 1); hull.set(hx(x) + 1, hy(25), hex('#5a6372'));
      }
    }
    // big torn hole near the broken end, ribs inside
    {
      const cx = 160, cy = 50;
      for (let y = 30; y < 82; y++) for (let x = 132; x < 186; x++) {
        const dx = (x - cx) / 26, dy = (y - cy) / 22;
        const n = A.noise(x * 0.35, y * 0.35, 88) * 0.5;
        const d = dx * dx + dy * dy;
        if (d < 1 - n) hull.set(hx(x), hy(y), (x - 136) % 11 < 3 ? H.wood1 : hex('#07060c'));
        else if (d < 1.18 - n && (hull.get(hx(x), hy(y)) >>> 24)) hull.set(hx(x), hy(y), (x + y) % 2 ? H.wood4 : H.woodHi);
      }
    }
    // splinter teeth on the broken end face (moonlit)
    for (let y = 8; y < 90; y += 3) { const l = 1 + Math.round(A.noise(y * 0.3, 1, 89) * 3); hull.rect(hx(193 - l), hy(y), l + 2, 1, H.wood4); hull.set(hx(194 + 1), hy(y), H.woodHi); }
    // barnacles and weed toward the waterline
    for (let i = 0; i < 260; i++) {
      const x = -190 + Math.floor(rnd() * 380), y = 62 + Math.floor(Math.pow(rnd(), 0.6) * 50);
      if (!(hull.get(hx(x), hy(y)) >>> 24) || y > botAt(x) - 2) continue;
      hull.set(hx(x), hy(y), hex(C.barn)); if (rnd() < 0.5) hull.set(hx(x) + 1, hy(y), hex('#5a6766')); if (rnd() < 0.3) hull.set(hx(x), hy(y) - 1, hex('#b5c0bc'));
    }
    for (let i = 0; i < 34; i++) {
      let x = -185 + Math.floor(rnd() * 370), y = 74 + Math.floor(rnd() * 16);
      const len = 6 + Math.floor(rnd() * 18);
      for (let k = 0; k < len; k++) { if (rnd() < 0.3) x += rnd() < 0.5 ? -1 : 1; if (hull.get(hx(x), hy(y + k)) >>> 24) hull.set(hx(x), hy(y + k), k % 4 ? H.weed : H.weed2); }
    }
    // wet dark lower hull and moon-rim on the stern curve
    A.shadeBelow(hull, 0, hy(70), 430, 60, '#0d1a24', 0, 0.8);
    for (let y = -30; y < 60; y++) { if (hull.get(hx(-198), hy(y)) >>> 24) hull.set(hx(-198), hy(y), H.wood1); }
    // warm lantern spill on the quarterdeck castle
    A.glow(hull, hx(-156), hy(-36), 26, '#7a4a2a', 0.35);
    // re-assert the deck top edges so they line up exactly with collision
    for (let x = -198; x < -105; x++) hull.set(hx(x), hy(-30), H.woodHi);
    for (let x = -105; x < 195; x++) hull.set(hx(x), hy(0), H.woodHi);
    layers.push({ buf: hull, x: DXO, y: DYO, parallax: 1 });

    // ---- 11. Yard (pass platform) -----------------------------------------
    {
      const w = YARD.w + 4, b = A.buf(w, 16);
      for (let x = 0; x < w; x++) {
        const t = Math.abs(x - w / 2) / (w / 2);
        const th = Math.round(6 - t * 2);
        for (let y = 0; y < th; y++) b.set(x, y, y === 0 ? H.woodHi : y === 1 ? H.wood4 : y === th - 1 ? H.wood1 : H.wood3);
      }
      for (const bx of [8, 22, w - 23, w - 9]) { b.rect(bx, 0, 2, 6, H.iron); b.set(bx, 0, hex('#6a7382')); }
      // footrope sagging under the yard
      for (let x = 2; x < w - 2; x++) b.set(x, 9 + Math.round(Math.sin((x / w) * Math.PI) * 4), ROPE);
      for (const sx of [14, w / 2 | 0, w - 15]) b.rect(sx, 6, 1, 6, ROPE);
      // collision top is the very first row
      for (let x = 2; x < w - 2; x++) b.set(x, 0, H.woodHi);
      layers.push({ buf: b, x: YARD.x - 2, y: YARD.y, parallax: 1, follow: 'yard' });
    }

    // ---- 12. Hanging cargo net (pass platform) ---------------------------
    {
      const w = NET.w, b = A.buf(w + 8, 104), ox = 4, TOPY = 60; // platform top at row TOPY
      // ropes up to the hook (hook at world (130,-104) → buffer)
      const hkx = 130 - NET.x + ox, hky = TOPY - (NET.y - -101);
      for (const ax of [2, 20, w - 20, w - 2]) rope(b, ox + ax, TOPY + 2, hkx, hky, 0, ROPE, ROPEH);
      // crates and a cask bundled in the net
      b.rect(ox + 2, TOPY + 3, 30, 16, H.wood3); b.frame(ox + 2, TOPY + 3, 30, 16, H.wood1); b.line(ox + 2, TOPY + 3, ox + 31, TOPY + 18, H.wood2, 1);
      b.rect(ox + 33, TOPY + 3, 22, 20, H.wood2); b.frame(ox + 33, TOPY + 3, 22, 20, H.wood1); b.rect(ox + 33, TOPY + 3, 22, 1, H.wood4);
      for (let y = 0; y < 16; y++) { const ww = 6 + (y > 2 && y < 13 ? 1 : 0); for (let i = -ww; i <= ww; i++) b.set(ox + 62 + i, TOPY + 4 + y, hex(i > ww - 2 ? C.wood4 : i < -ww + 2 ? C.wood1 : C.wood3)); }
      b.rect(ox + 56, TOPY + 6, 13, 1, H.iron); b.rect(ox + 56, TOPY + 16, 13, 1, H.iron);
      // the plank lid on top (the walkable surface)
      b.rect(ox, TOPY, w, 3, H.wood3); b.rect(ox, TOPY, w, 1, H.woodHi); b.rect(ox, TOPY + 2, w, 1, H.wood1);
      for (let x = 10; x < w; x += 12) b.set(ox + x, TOPY + 1, H.wood1);
      // net mesh wrapped around the bundle, bulging below
      for (let x = -2; x < w + 2; x++) {
        const bulge = TOPY + 22 + Math.round(Math.sin(((x + 2) / (w + 4)) * Math.PI) * 9);
        for (let y = TOPY + 3; y < bulge; y++) if ((x + y) % 6 === 0 || (x - y + 120) % 6 === 0) b.set(ox + x, y, ROPEH);
        b.set(ox + x, bulge, ROPE);
      }
      b.rect(ox + w / 2 - 1, TOPY + 31, 2, 6, ROPE);
      layers.push({ buf: b, x: NET.x - ox, y: NET.y - TOPY, parallax: 1, follow: 'net' });
    }

    // ---- 13. Swinging lantern (frames) ------------------------------------
    {
      const N = 12, frames = [];
      const pivX = 24, pivY = 2;
      for (let i = 0; i < N; i++) {
        const b = A.buf(48, 48);
        const a = Math.sin((i / N) * Math.PI * 2) * 0.2;
        const L = 13, lx = pivX + Math.sin(a) * L, ly = pivY + Math.cos(a) * L;
        A.glow(b, lx, ly + 5, 17, '#ffb04a', 0.38);
        A.glow(b, lx, ly + 5, 9, '#ffd27a', 0.55);
        b.line(pivX, pivY, lx, ly, hex('#3a3236'), 1);
        b.rect(lx - 3, ly, 7, 2, H.iron);
        b.rect(lx - 3, ly + 2, 7, 7, H.lamp1); b.rect(lx - 2, ly + 3, 5, 5, H.lamp2);
        b.rect(lx - 3, ly + 2, 1, 7, H.gold1); b.rect(lx + 3, ly + 2, 1, 7, H.gold1); b.rect(lx, ly + 2, 1, 7, H.gold0);
        b.rect(lx - 2, ly + 9, 5, 2, H.iron); b.set(lx, ly + 11, H.iron);
        b.set(lx, ly - 1, H.gold2);
        frames.push(b);
      }
      layers.push({ frames, fps: 6, x: -155 - pivX, y: -99 - pivY, parallax: 1 });
    }

    // ---- 14. Near water lapping at the hull (front, translucent) ---------
    {
      const W = 960, frames = [];
      for (let f = 0; f < 4; f++) {
        const b = A.buf(W, 56);
        for (let x = 0; x < W; x++) {
          const crest = 6 + Math.round(Math.sin(x * 0.045 + f * Math.PI / 2) * 1.6 + Math.sin(x * 0.13 - f * 0.9) * 1.0);
          for (let y = crest; y < 56; y++) {
            const d = y - crest;
            let c = d < 1 ? hex('#cfeae6dd') : d < 2 ? hex('#5fa6b0cc') : d < 10 ? hex('#1a445dbb') : hex('#0c2036cc');
            if (d >= 2 && A.noise(x * 0.09 + f * 2.1, y * 0.6, 91) > 0.74) c = hex('#286474bb');
            b.set(x, y, c);
          }
          if (A.noise(x * 0.2 + f * 3.3, 0, 92) > 0.68) b.set(x, crest - 1, hex('#dff3eecc'));
        }
        frames.push(b);
      }
      layers.push({ frames, fps: 3, x: -W / 2, y: 92, parallax: 1, z: 'front', repeatX: true, drift: 0.08 });
    }

    // ---- 15. Foreground wet rocks (bottom corners) -----------------------
    const fgRock = (w, h, seed, flip) => {
      const b = A.buf(w, h);
      for (let x = 0; x < w; x++) {
        const t = flip ? x / w : 1 - x / w;
        const top = Math.round(h * (0.15 + 0.85 * Math.pow(t, 1.3)) - A.fbm(x * 0.05, seed, seed, 3) * 30 + 14);
        for (let y = Math.max(0, top); y < h; y++) {
          let c = '#04070f';
          if (y - top < 2) c = '#2d4658';
          else if (y - top < 5 && A.noise(x * 0.3, y * 0.3, seed) > 0.5) c = '#152234';
          else if (A.noise(x * 0.2, y * 0.2, seed + 1) > 0.78) c = '#0b1220';
          b.set(x, y, hex(c));
        }
        if (A.noise(x * 0.4, 1, seed + 2) > 0.8) b.set(x, Math.max(0, top) + 3, hex('#7fb8c4'));
      }
      // foam licking the rock
      for (let x = 0; x < w; x++) { const y = h - 52 + Math.round(Math.sin(x * 0.2) * 2); if (A.noise(x * 0.3, 7, seed) > 0.35) { b.set(x, y, hex('#dff3ee')); if (x % 2) b.set(x, y + 1, hex('#8fd0d8')); } }
      return b;
    };
    {
      const l = fgRock(190, 150, 3, true);
      const [lx, ly] = place(1.25, -6, 262);
      layers.push({ buf: l, x: lx, y: ly, parallax: 1.25, z: 'front' });
      const r = fgRock(230, 140, 7, false);
      const [rx, ry] = place(1.25, 478, 282);
      layers.push({ buf: r, x: rx, y: ry, parallax: 1.25, z: 'front' });
    }

    // ---- 16. Foreground rope silhouettes (top corners) -------------------
    {
      const b = A.buf(1000, 150);
      const S = hex('#03060d'), SH = hex('#1c2a3c');
      const fr = (x0, y0, x1, y1, sag, th) => {
        const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0));
        for (let i = 0; i <= n; i++) {
          const t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * sag;
          b.rect(Math.round(x), Math.round(y), th, th, S);
          if (i % 5 === 0) b.set(Math.round(x) + th - 1, Math.round(y), SH);
        }
      };
      // left: a heavy line and a block hanging from it
      fr(-10, 6, 260, -4, 70, 3);
      fr(0, 30, 180, -6, 26, 2);
      fr(118, 60, 118, 112, 0, 2);
      b.ellipse(118, 118, 6, 9, S); b.rect(117, 110, 3, 4, S); b.set(113, 114, SH); b.set(113, 118, SH); b.set(114, 122, SH); b.ellipse(118, 118, 2, 2, SH); b.ellipse(118, 118, 1, 1, S);
      fr(118, 134, 124, 150, 0, 2);
      // right: torn rope ladder dangling
      fr(1010, 0, 760, 4, 40, 3);
      for (const lx of [880, 902]) fr(lx, 34, lx + 6, 140, 0, 2);
      for (let k = 0; k < 7; k++) { const y = 50 + k * 13; if (k !== 4) fr(880 + k * 0.4, y, 904 + k * 0.6, y + 1, 0, 2); }
      const [lx, ly] = place(1.35, 0, -10);
      layers.push({ buf: b, x: lx, y: ly, parallax: 1.35, z: 'front' });
    }

    // ---- Sprites: tentacle discs and hull caps ----------------------------
    const sprites = {};
    for (let r = 2; r <= 17; r++) {
      const f = A.buf(r * 2 + 1, r * 2 + 1), o = A.buf(r * 2 + 1, r * 2 + 1);
      for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
        const d = Math.hypot(x, y);
        if (d > r + 0.3) continue;
        o.set(x + r, y + r, H.tent0);
        const l = (x * 0.55 - y * 0.8) / r;
        let c = l > 0.55 ? H.tent3 : l > -0.05 ? H.tent2 : H.tent1;
        if (l > 0.75 && d < r - 1) c = H.tent4;
        if (d > r - 1 && l < 0.2) c = H.tent1;
        f.set(x + r, y + r, c);
      }
      sprites['tf' + r] = f; sprites['to' + r] = o;
    }
    const capOf = (wx, wy, w, h) => {
      const b = A.buf(w, h);
      for (const [src, ox, oy] of [[props, PX, PY], [hull, DXO, DYO]]) {
        b.blit(src, 0, 0, { sx: Math.max(0, wx - ox), sy: Math.max(0, wy - oy), sw: Math.min(w, src.w - (wx - ox)), sh: Math.min(h, src.h - (wy - oy)) });
      }
      return b;
    };
    // without rail: deck surface + hull side; with rail: also the back railing
    const capHull = (wx, w) => { const b = A.buf(w, 22); b.blit(hull, 0, 0, { sx: wx - DXO, sy: 0 - DYO, sw: w, sh: 22 }); return b; };
    sprites.capL = capHull(-112, 170);
    sprites.capR = capHull(30, 170);
    const capRail = (wx, w) => {
      const b = A.buf(w, 38);
      // only the railing from the props layer (rows above the deck), then the hull
      for (let y = 0; y < 16; y++) for (let x = 0; x < w; x++) {
        const c = props.get(wx - PX + x, -16 - PY + y);
        if ((c >>> 24) && (c === railCol || c === railHi)) b.set(x, y, c);
      }
      b.blit(hull, 0, 16, { sx: wx - DXO, sy: 0 - DYO, sw: w, sh: 22 });
      // keep the quarterdeck wall in front too
      b.blit(hull, 0, 0, { sx: wx - DXO, sy: -16 - DYO, sw: Math.max(0, -105 - wx), sh: 16 });
      return b;
    };
    void capOf;
    sprites.capLr = capRail(-112, 170);
    sprites.capRr = capRail(30, 170);

    return {
      bg: C.sky1,
      layers,
      sprites,
      ambient: [
        { type: 'mote', rate: 5, colors: ['#9fdcdc', '#cfeae6', '#6fb0c0'] },
        { type: 'mote', rate: 2, colors: ['#dff3ee'], z: 'front' },
        { type: 'bubble', rate: 1.5, colors: ['#8fd0d8'] },
      ],
    };
  },
};
