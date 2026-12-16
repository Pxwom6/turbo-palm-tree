// TEMPLE OF TIDES — an overgrown stepped temple rising out of a jungle lagoon
// at midday. A wide lower terrace with a raised central dais; two carved
// guardian heads at the terrace ends hold up pass-through slabs on serpent
// columns and, now and then, breathe a jet of lagoon water along their half
// of the lower terrace.
//
// WORLD SPACE: x → right, y → DOWN. The terrace top is y = 0, centre x = 0.

const TERR = { x: -190, y: 0, w: 380, h: 40 };   // main solid (lower terrace)
const BASE = { x: -160, y: 40, w: 320, h: 60 };  // foundation under the terrace (no ledges)
const DAIS = { x: -70, y: -28, w: 140, h: 28 };  // raised central dais
const SLAB_W = 82, SLAB_Y = -66;
const SLAB_L = { x: -214, y: SLAB_Y, w: SLAB_W };
const SLAB_R = { x: 132, y: SLAB_Y, w: SLAB_W };

// Guardian heads: mouth (jet origin) and jet extent per side.
const MOUTH_X = 156;           // |x| of the mouth opening
const JET_Y = -11;             // jet centre line
const JET_LEN = MOUTH_X - 70;  // from the mouth to the dais wall
const WATER_Y = 92;            // near lagoon surface (world y)

// Breath timing (frames)
const INHALE = 90, BREATH = 45, REST = 34;

export default {
  id: 'temple',
  name: 'Temple of Tides',
  blurb: 'The old faces still breathe the lagoon. Keep to the high stones.',
  music: 'temple',
  seed: 23,
  blast: { l: -430, r: 430, t: -300, b: 220 },
  camera: { l: -330, r: 330, t: -250, b: 140 },
  spawns: [[-128, 0], [128, 0], [-36, -28], [36, -28]],
  respawn: [0, -150],
  platforms: [
    { id: 'terrace', ...TERR, type: 'solid' },
    { id: 'base', ...BASE, type: 'solid', ledges: false },
    { id: 'dais', ...DAIS, type: 'solid', ledges: false },
    { id: 'slabL', ...SLAB_L, type: 'pass' },
    { id: 'slabR', ...SLAB_R, type: 'pass' },
  ],

  init(world) {
    world.stageData = {
      state: 'idle', t: 0,
      wait: 600 + Math.floor(world.rng.next() * 180),   // first breath after ~10–13 s
      side: world.rng.next() < 0.5 ? -1 : 1,
      memo: null,
    };
  },

  // THE IDOL'S BREATH
  update(world) {
    const sd = world.stageData;
    sd.t++;
    const mx = sd.side * MOUTH_X;
    if (sd.state === 'idle') {
      if (sd.t >= sd.wait) {
        sd.state = 'inhale'; sd.t = 0;
        world.emit({ type: 'sfx', name: 'charge', x: mx });
      }
    } else if (sd.state === 'inhale') {
      if (sd.t % 12 === 0) world.emit({ type: 'fx', name: 'charge', x: mx - sd.side * 4, y: JET_Y });
      if (sd.t === 45) world.emit({ type: 'sfx', name: 'charge', x: mx });
      if (sd.t >= INHALE) {
        sd.state = 'breath'; sd.t = 0; sd.memo = new Set();
        world.emit({ type: 'sfx', name: 'splash', x: mx });
        world.emit({ type: 'sfx', name: 'whoosh', x: mx });
        world.emit({ type: 'shake', amt: 2 });
      }
    } else if (sd.state === 'breath') {
      if (sd.t % 15 === 0) sd.memo = new Set();          // a fresh hit every 15 frames
      const reach = Math.min(1, (sd.t + 1) / 4);           // the jet shoots out over 4 frames
      const dir = -sd.side;                                // travel direction (inward)
      for (let d = 4; d <= JET_LEN * reach; d += 10) {
        world.hazard({
          x: mx + dir * Math.min(d, JET_LEN - 8), y: JET_Y, r: 11,
          dmg: 3.4, angle: 62, bkb: 3.2, kbg: 2.4, element: 'water', sfx: 'splash',
          dir: sd.side < 0 ? 'left' : 'right',               // pushes outward-up
          memo: sd.memo,
        });
      }
      // the jet behind the guardian head, too (fighters standing on the head's spot)
      world.hazard({ x: mx + sd.side * 22, y: JET_Y, r: 12, dmg: 3.4, angle: 62, bkb: 3.2, kbg: 2.4, element: 'water', sfx: 'splash', dir: sd.side < 0 ? 'left' : 'right', memo: sd.memo });
      if (sd.t % 6 === 0) world.emit({ type: 'fx', name: 'splash', x: mx + dir * JET_LEN, y: JET_Y });
      if (sd.t >= BREATH) { sd.state = 'rest'; sd.t = 0; }
    } else if (sd.state === 'rest') {
      if (sd.t >= REST) {
        sd.state = 'idle'; sd.t = 0;
        sd.side = -sd.side;                                // heads alternate
        sd.wait = 720 + Math.floor(world.rng.next() * 240) - (INHALE + BREATH + REST); // 12–16 s cycle
      }
    }
  },

  draw(world, R, z) {
    const sd = world.stageData;
    if (!sd || !sd.state) return;
    const s = sd.side, mx = s * MOUTH_X;
    if (z === 'back') {
      if (sd.state === 'inhale') {
        const k = sd.t / INHALE;
        // jade eyes kindle, pulsing faster as the breath nears
        const pulse = 0.55 + 0.45 * Math.sin(sd.t * (0.15 + k * 0.35));
        R.sprite('eyeGlow', s * 172 - 6, -33, { alpha: Math.min(1, 0.25 + k * 0.9) * pulse + 0.1 });
        // lagoon spray drawn into the open mouth
        for (let i = 0; i < 10; i++) {
          const ph = ((sd.t * (1.2 + k) + i * 13) % 40) / 40;
          const ang = (i * 2.4) % 6.28;
          const d = (1 - ph) * (26 + (i % 3) * 8);
          const px = mx - s * (6 + Math.abs(Math.cos(ang)) * d), py = JET_Y + Math.sin(ang) * d * 0.55;
          R.rect(px, py, 1, 1, i % 3 ? '#9ff0e4' : '#e8fff8', 0.4 + 0.6 * ph);
        }
        R.sprite('mouthGlow', mx - (s < 0 ? 0 : 10), JET_Y - 6, { flip: s > 0, alpha: 0.25 + 0.6 * k });
        // dribble from the lower jaw
        if (sd.t > 30) R.rect(mx - s * 2, JET_Y + 4 + (sd.t % 8), 1, 2, '#9ff0e4', 0.8);
      } else if (sd.state === 'breath' || (sd.state === 'rest' && sd.t < 10)) {
        R.sprite('eyeGlow', s * 172 - 6, -33, { alpha: 1 });
        const fr = sd.state === 'rest' ? 8 + Math.min(3, Math.floor(sd.t / 3)) : sd.t < 4 ? sd.t : 4 + (Math.floor(sd.t / 3) % 4);
        R.sprite('jet', s < 0 ? -MOUTH_X - 2 : MOUTH_X - 118 + 2, JET_Y - 13, { frame: fr, flip: s > 0 });
      } else if (sd.state === 'rest') {
        R.sprite('eyeGlow', s * 172 - 6, -33, { alpha: Math.max(0, 1 - sd.t / REST) });
      }
    } else if (sd.state === 'breath') {
      // spray in front of the fighters near the dais wall
      for (let i = 0; i < 6; i++) {
        const ph = ((sd.t * 2 + i * 7) % 18) / 18;
        const px = -s * 70 + s * (2 + ph * 10 + i), py = JET_Y - 6 - ph * 14 + ph * ph * 16 + (i % 3) * 3;
        R.rect(px, py, 1, 1, i % 2 ? '#e8fff8' : '#9ff0e4', 1 - ph);
      }
    }
  },

  art(A) {
    const { hex, mix, rnd, noise, fbm, bayer } = A;
    const H = (c) => hex(c);
    const layers = [];

    // ---- palette ---------------------------------------------------------
    const P = {
      sky0: '#2c7cc9', sky1: '#4ea2e2', sky2: '#89caee', sky3: '#c2e8ef', sky4: '#e6f7ee',
      cl0: '#ffffff', cl1: '#e3f1f3', cl2: '#b8d3e0', cl3: '#8fb3c9',
      hz0: '#b4dad0', hz1: '#93c3ba', hz2: '#78aba8', hz3: '#5f9294',
      sd0: '#fbe9b6', sd1: '#e8c98c', sd2: '#cfa66b', sd3: '#a87c4c', sd4: '#7a5536', sd5: '#4e3626',
      sh0: '#f0e4c2', sh1: '#d9c8a0', sh2: '#bcab85', sh3: '#9a8f72', sh4: '#7a7864',
      ms0: '#b8d86a', ms1: '#7cb24b', ms2: '#4e8a3c',
      lf0: '#9fd36a', lf1: '#5aa552', lf2: '#367a48', lf3: '#215440', lf4: '#133a30', lf5: '#0b261f',
      w0: '#effffa', w1: '#a6f0e6', w2: '#52d0c8', w3: '#28a6b2', w4: '#18798c', w5: '#105468',
      jd0: '#d2ffe8', jd1: '#5ff0b0', jd2: '#22b886', jd3: '#137058',
      gd0: '#ffe98a', gd1: '#e8b23c', gd2: '#a8701e',
      rt0: '#8a6446', rt1: '#5e402c',
    };
    const c = {}; for (const k in P) c[k] = H(P[k]);

    // ---- helpers ---------------------------------------------------------
    // Towering cumulus: union of discs shaded by the disc normal (sun upper-left).
    const cumulus = (b, cx, baseY, w, h, cols, haze) => {
      const blobs = [];
      const n = Math.round(w / 9) + 8;
      for (let i = 0; i < n; i++) {
        const ty = Math.pow(rnd(), 0.9);
        const spread = w * 0.5 * (1 - ty * 0.65);
        const r = (w * 0.1 + rnd() * w * 0.09) * (1 - ty * 0.4);
        const x = cx + (rnd() * 2 - 1) * spread * 0.85;
        const y = baseY - r * 0.55 - ty * (h - r * 1.3);
        blobs.push([x, y, r]);
      }
      const x0 = Math.max(0, Math.floor(cx - w * 0.75)), x1 = Math.min(b.w, Math.ceil(cx + w * 0.75));
      const y0 = Math.max(0, Math.floor(baseY - h - w * 0.2)), y1 = Math.min(b.h, Math.ceil(baseY));
      const lx = -0.5, ly = -0.8;
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
        let best = -1, bi = -1;
        for (let i = 0; i < blobs.length; i++) {
          const [bx, by, r] = blobs[i];
          const d = 1 - Math.hypot(x - bx, y - by) / r;
          if (d > best) { best = d; bi = i; }
        }
        if (best < 0) continue;
        const [bx, by, r] = blobs[bi];
        const nx = (x - bx) / r, ny = (y - by) / r;
        const v = (y - (baseY - h)) / h;
        let s = (nx * lx + ny * ly) * 0.9 - v * 0.55 + 0.35 + (bayer(x, y) - 0.5) * 0.3;
        if (best < 0.08 && nx * lx + ny * ly < 0) s -= 0.25; // lobe rims
        const col = s > 0.55 ? cols[0] : s > 0.12 ? cols[1] : s > -0.25 ? cols[2] : cols[3];
        const hz = Math.max(0, (y - (baseY - h * 0.35)) / (h * 0.35));
        b.set(x, y, hz * 0.85 > bayer(x, y) ? haze : col);
      }
    };

    // A broad leaf (banana / monstera style) along a drooping midrib.
    const leaf = (b, x0, y0, ang, len, wid, cols, { droop = 0.35, slits = 0.25, rib = true } = {}) => {
      const [cL, cM, cD, cR] = cols;
      const dx = Math.cos(ang), dy = Math.sin(ang);
      const steps = Math.ceil(len * 1.6);
      let px = x0, py = y0;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const x = x0 + dx * len * t, y = y0 + dy * len * t + droop * len * t * t;
        const tx = x - px, ty = y - py; px = x; py = y;
        const tl = Math.hypot(tx, ty) || 1;
        const nx = -ty / tl, ny = tx / tl; // normal
        const hw = wid * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.05)), 0.75);
        const slit = slits && noise(t * 14, 0, (x0 * 7 + y0) | 0) < slits;
        for (let s = -hw; s <= hw; s += 0.5) {
          if (slit && Math.abs(s) > hw * 0.3) continue;
          const sx = Math.round(x + nx * s), sy = Math.round(y + ny * s);
          const up = (ny * s) < 0; // side facing up
          let col = up ? cL : cM;
          if (Math.abs(s) > hw - 1.2) col = cD;
          else if (!up && Math.abs(s) > hw * 0.55) col = cD;
          if (rib && Math.abs(s) < 0.6) col = cR || cL;
          b.set(sx, sy, col);
        }
      }
    };

    // Palm frond: curved rachis with hanging leaflets.
    const frond = (b, x0, y0, ang, len, cols, side = 1) => {
      const [cA, cB, cC] = cols;
      const dx = Math.cos(ang), dy = Math.sin(ang);
      const pts = [];
      for (let i = 0; i <= len; i++) {
        const t = i / len;
        pts.push([x0 + dx * len * t, y0 + dy * len * t + 0.5 * len * t * t]);
      }
      for (let i = 2; i < pts.length - 1; i += 2) {
        const t = i / len, [x, y] = pts[i];
        const ll = (1 - t) * 26 + 6;
        for (const sgn of [-1, 1]) {
          const la = ang + sgn * 0.9 + 0.8 * side * (sgn < 0 ? 0.2 : 0.6);
          const ex = x + Math.cos(la + 0.7) * ll * 0.55 * sgn * side, ey = y + Math.abs(Math.sin(la)) * ll * 0.6 + ll * 0.55;
          b.taper(x, y, ex, ey, sgn > 0 ? cA : cB, 2, 1);
        }
      }
      for (let i = 0; i < pts.length - 1; i++) b.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], cC, i < len * 0.4 ? 2 : 1);
    };

    // Invented glyphs: small cartouches with inner strokes (carved look).
    const glyphs = [];
    for (let g = 0; g < 14; g++) {
      const m = [];
      for (let y = 0; y < 9; y++) m.push(new Array(9).fill(0));
      for (let i = 1; i < 8; i++) { m[0][i] = 1; m[8][i] = 1; m[i][0] = 1; m[i][8] = 1; }
      const parts = [];
      const pool = ['dots', 'bar', 'vbar', 'ring', 'hook', 'wave', 'tri', 'eye', 'steps'];
      parts.push(pool[Math.floor(rnd() * pool.length)]);
      parts.push(pool[Math.floor(rnd() * pool.length)]);
      for (const p of parts) {
        if (p === 'dots') { m[2][2] = m[2][6] = 1; }
        if (p === 'bar') for (let i = 2; i < 7; i++) m[6][i] = 1;
        if (p === 'vbar') for (let i = 2; i < 7; i++) m[i][4] = 1;
        if (p === 'ring') { for (const [a, bq] of [[3, 3], [3, 4], [3, 5], [4, 3], [4, 5], [5, 3], [5, 4], [5, 5]]) m[a][bq] = 1; }
        if (p === 'hook') { m[6][2] = m[6][3] = m[6][4] = m[5][5] = m[4][5] = m[3][4] = 1; }
        if (p === 'wave') { m[4][2] = m[3][3] = m[4][4] = m[3][5] = m[4][6] = 1; }
        if (p === 'tri') { m[6][2] = m[6][3] = m[6][4] = m[6][5] = m[6][6] = m[5][3] = m[5][5] = m[4][4] = 1; }
        if (p === 'eye') { m[4][2] = m[3][3] = m[3][4] = m[3][5] = m[4][6] = m[5][3] = m[5][4] = m[5][5] = 1; m[4][4] = 1; }
        if (p === 'steps') { m[6][2] = m[6][3] = m[5][3] = m[5][4] = m[4][4] = m[4][5] = m[3][5] = m[3][6] = 1; }
      }
      glyphs.push(m);
    }
    const carveGlyph = (b, x, y, gi, dark, light, inlay) => {
      const m = glyphs[gi % glyphs.length];
      for (let gy = 0; gy < 9; gy++) for (let gx = 0; gx < 9; gx++) {
        if (!m[gy][gx]) continue;
        const border = gy === 0 || gy === 8 || gx === 0 || gx === 8;
        b.set(x + gx, y + gy, !border && inlay ? inlay : dark);
        if (!(m[gy + 1] && m[gy + 1][gx + 1])) b.set(x + gx + 1, y + gy + 1, light);
      }
    };

    // =====================================================================
    // 1. SKY (screen-fixed)
    const skyB = A.sky(640, 360, [[0, P.sky0], [0.32, P.sky1], [0.62, P.sky2], [0.84, P.sky3], [1, P.sky4]]);
    // high sun glare, upper left
    A.glow(skyB, 96, 18, 90, P.sky2, 0.8);
    A.glow(skyB, 96, 18, 46, P.sky3, 0.85);
    A.glow(skyB, 96, 18, 22, P.sky4, 1);
    skyB.ellipse(96, 18, 9, 9, c.cl0);
    // cirrus streaks
    for (let i = 0; i < 9; i++) {
      const x = Math.floor(rnd() * 640), y = 20 + Math.floor(rnd() * 120), l = 40 + Math.floor(rnd() * 90);
      for (let k = 0; k < l; k++) {
        const yy = y + Math.round(Math.sin(k * 0.05 + i) * 2 - k * 0.05);
        if (bayer(x + k, yy) < 0.55 * Math.sin((k / l) * Math.PI)) skyB.set(x + k, yy, i % 2 ? c.sky3 : c.sky2);
      }
    }
    layers.push({ buf: skyB, x: -320, y: -180, parallax: 0 });

    // 2. TOWERING CUMULUS on the horizon (very slow drift)
    const cuB = A.buf(1000, 240);
    const cuCols = [c.cl0, c.cl1, c.cl2, c.cl3];
    cumulus(cuB, 120, 236, 170, 200, cuCols, c.sky4);
    cumulus(cuB, 360, 236, 120, 120, cuCols, c.sky4);
    cumulus(cuB, 560, 236, 210, 225, cuCols, c.sky4);
    cumulus(cuB, 800, 236, 140, 150, cuCols, c.sky4);
    cumulus(cuB, 930, 236, 90, 80, cuCols, c.sky4);
    layers.push({ buf: cuB, x: -500, y: -230, parallax: 0.06, repeatX: true, drift: 0.02 });

    // 3. BIRDS — a loose flock wheeling far away
    const birdFrames = [0, 1, 2].map((f) => {
      const b = A.buf(900, 90);
      const r2 = A.rng; void r2;
      for (let i = 0; i < 9; i++) {
        const bx = 60 + ((i * 97) % 780) + (i % 3) * 7, by = 18 + ((i * 37) % 55);
        const ph = (f + i) % 3;
        const col = i % 4 === 0 ? c.hz3 : c.sky0;
        const wy = ph === 0 ? -2 : ph === 1 ? 0 : 1;
        b.set(bx, by, col); b.set(bx + 1, by, col);
        b.line(bx - 3, by + wy, bx, by, col); b.line(bx + 1, by, bx + 4, by + wy, col);
      }
      return b;
    });
    layers.push({ frames: birdFrames, fps: 5, x: -450, y: -215, parallax: 0.12, repeatX: true, drift: 0.12 });

    // 4. FAR VINE-HUNG CLIFFS in haze, with distant tree line and thin falls
    const clB = A.buf(1100, 340);
    {
      const W = clB.w, Hh = clB.h;
      // distant tree line across the whole width
      for (let x = 0; x < W; x++) {
        const top = Math.round(262 - fbm(x * 0.03, 1, 41, 3) * 26 - Math.abs(Math.sin(x * 0.11)) * 4);
        for (let y = top; y < Hh; y++) clB.set(x, y, y < top + 2 ? c.hz0 : (fbm(x * 0.1, y * 0.1, 3, 2) > 0.55 ? c.hz0 : c.hz1));
      }
      // cliff masses on each side (valley shape)
      const cliff = (from, to, outer) => {
        for (let x = from; x < to; x++) {
          const t = outer < from + 1 ? (x - from) / (to - from) : (to - x) / (to - from); // 0 at outer edge → 1 toward centre
          const top = Math.round(20 + t * t * 190 + fbm(x * 0.04, 0, 51, 3) * 30 - 15);
          for (let y = Math.max(0, top); y < 285; y++) {
            const n = fbm(x * 0.05, y * 0.035, 61, 3);
            let col = n > 0.56 ? c.hz1 : n < 0.42 ? c.hz3 : c.hz2;
            if ((y - top) % 37 < 2 && n > 0.45) col = c.hz3; // strata
            if (y - top < 3) col = c.hz0;
            clB.set(x, y, col);
          }
          // canopy fringe on top
          if (noise(x * 0.25, 0, 71) > 0.35) {
            const r = 2 + Math.floor(noise(x * 0.3, 1, 72) * 4);
            clB.ellipse(x, top - 1, r, r * 0.7, c.hz0);
          }
          // hanging vines
          if (noise(x * 0.6, 3, 81) > 0.62) {
            const l = 10 + Math.floor(noise(x * 0.2, 4, 82) * 60);
            for (let k = 0; k < l; k++) if (bayer(x, top + k) < 0.85) clB.set(x, top + 2 + k, k % 7 === 0 ? c.hz0 : c.hz1);
          }
        }
      };
      cliff(0, 430, 0);
      cliff(670, 1100, 1100);
      // thin falls
      for (const [fx, fy] of [[300, 120], [820, 140], [140, 60]]) {
        for (let y = fy; y < 285; y++) for (let k = 0; k < 3; k++) if (bayer(fx + k, y) < 0.8) clB.set(fx + k, y, y % 5 === 0 ? c.cl2 : c.cl1);
        A.glow(clB, fx + 1, 284, 7, P.cl1, 0.7);
      }
      // mist band at the foot of everything
      for (let y = 230; y < Hh; y++) {
        const t = (y - 230) / (Hh - 230);
        for (let x = 0; x < W; x++) if (clB.get(x, y) >>> 24 && t * 0.9 > bayer(x, y)) clB.set(x, y, c.sky4);
      }
    }
    layers.push({ buf: clB, x: -550, y: -230, parallax: 0.18 });

    // 5. THE UPPER SHRINE — stepped temple with the great idol face
    const SW = 520, SH = 250, SCX = 260;
    const shB = A.buf(SW, SH);
    const shrineTiers = [ // [halfWidth, top, bottom]
      [100, 90, 120], [146, 120, 155], [192, 155, 196], [240, 196, 250],
    ];
    {
      const b = shB;
      for (const [hw, top, bot] of shrineTiers) {
        A.blockFill(b, SCX - hw, top, hw * 2, bot - top, 'stone', [P.sh1, P.sh2, P.sh0, P.sh3], rnd);
        b.rect(SCX - hw, top, hw * 2, 2, c.sh0);           // tread
        b.rect(SCX - hw, top + 2, hw * 2, 1, c.sh3);       // shadow under the lip
        b.rect(SCX - hw, top, 1, bot - top, c.sh0);        // lit left edge
        b.rect(SCX + hw - 1, top, 1, bot - top, c.sh3);    // shaded right edge
        // glyph frieze on each tier face
        for (let x = SCX - hw + 6; x < SCX + hw - 14; x += 16) if ((x / 16 | 0) % 2 === 0) carveGlyph(b, x, top + 6, (x * 7) >> 4, c.sh3, c.sh0, null);
        // moss along the tread
        for (let x = SCX - hw; x < SCX + hw; x++) {
          const m = noise(x * 0.12, top, 91);
          if (m > 0.55) { const d = 1 + Math.floor((m - 0.55) * 14); for (let k = 0; k < d; k++) b.set(x, top + k, k === 0 ? c.ms0 : P.ms1 && H('#8fae6a')); }
        }
      }
      // central stair
      const stw = 26;
      for (let y = 92; y < SH; y++) {
        const tread = (y % 4) < 1;
        b.rect(SCX - stw, y, stw * 2, 1, tread ? c.sh0 : (y % 4) === 3 ? c.sh3 : c.sh1);
      }
      // serpent balustrades
      for (const sgn of [-1, 1]) {
        const bx = SCX + sgn * (stw + 3);
        b.rect(bx - 3, 92, 7, SH - 92, c.sh2);
        b.rect(bx - 3, 92, 1, SH - 92, c.sh0);
        b.rect(bx + 3, 92, 1, SH - 92, c.sh4);
        for (let y = 96; y < SH; y += 5) { b.set(bx - 1, y, c.sh3); b.set(bx + 1, y + 2, c.sh3); }
      }
      // shrine house with the IDOL FACE
      const hx0 = SCX - 66, hx1 = SCX + 66, hy0 = 16, hy1 = 92;
      A.blockFill(b, hx0, hy0, hx1 - hx0, hy1 - hy0, 'stone', [P.sh1, P.sh2, P.sh0, P.sh3], rnd);
      b.rect(hx0, hy0, 1, hy1 - hy0, c.sh0); b.rect(hx1 - 1, hy0, 1, hy1 - hy0, c.sh4);
      // face plate
      b.rect(hx0 + 14, 26, 104, 64, c.sh1);
      // headdress: fan of stone plumes + gold disc
      for (let i = -6; i <= 6; i++) {
        const a = -Math.PI / 2 + i * 0.2;
        const x1 = SCX + Math.cos(a) * 34, y1 = 26 + Math.sin(a) * 30;
        b.taper(SCX, 26, x1, y1, i % 2 ? c.sh1 : c.sh0, 3, 6);
        b.set(Math.round(x1), Math.round(y1), c.sh3);
      }
      b.ellipse(SCX, 12, 7, 7, H('#c7b35c'));
      b.ellipse(SCX, 12, 5, 5, H('#e6d27a'));
      b.ellipse(SCX - 1, 11, 2, 2, c.sh0);
      // headband with glyph inlays
      b.rect(hx0 + 10, 24, 112, 9, c.sh2);
      b.rect(hx0 + 10, 24, 112, 1, c.sh0);
      b.rect(hx0 + 10, 32, 112, 1, c.sh4);
      for (let i = 0; i < 6; i++) carveGlyph(b, hx0 + 16 + i * 17, 24, i + 3, c.sh3, c.sh0, null);
      // brow ridge (arched)
      for (let x = hx0 + 18; x < hx1 - 18; x++) {
        const t = (x - SCX) / 50;
        const y = Math.round(40 + t * t * 4);
        b.rect(x, y, 1, 4, c.sh0); b.set(x, y + 4, c.sh3); b.set(x, y + 5, c.sh4);
      }
      // eyes (jade)
      for (const sgn of [-1, 1]) {
        const ex = SCX + sgn * 25, ey = 52;
        b.ellipse(ex, ey, 13, 7, c.sh3);
        b.ellipse(ex, ey, 11, 5.5, c.jd3);
        b.ellipse(ex, ey - 0.5, 9.5, 4.5, c.jd2);
        b.ellipse(ex - 2, ey - 1.5, 5, 2, c.jd1);
        b.set(ex - 4, ey - 2, c.jd0); b.set(ex - 3, ey - 2, c.jd0);
        // cheek scrolls
        for (let k = 0; k < 9; k++) b.set(ex + sgn * (4 + k * 0.6), 62 + Math.round(Math.sin(k * 0.7) * 2), c.sh3);
        // ear spool (gold) — also the side spouts
        const sx = SCX + sgn * 60;
        b.ellipse(sx, 56, 7, 9, c.sh3);
        b.ellipse(sx, 56, 5, 7, H('#c7b35c'));
        b.ellipse(sx, 56, 2.5, 3.5, c.sh4);
      }
      // nose
      b.poly([[SCX - 5, 44], [SCX + 5, 44], [SCX + 11, 68], [SCX - 11, 68]], c.sh0);
      b.poly([[SCX + 1, 46], [SCX + 5, 46], [SCX + 11, 68], [SCX + 2, 68]], c.sh2);
      b.rect(SCX - 11, 68, 23, 2, c.sh3);
      b.set(SCX - 6, 67, c.sh4); b.set(SCX + 6, 67, c.sh4);
      // mouth (the shrine door): dark interior, fangs, lips
      b.rect(SCX - 28, 72, 56, 18, c.sh4);
      b.rect(SCX - 26, 75, 52, 15, H('#4c4a3e'));
      b.rect(SCX - 30, 71, 60, 2, c.sh0);
      for (let i = 0; i < 7; i++) b.poly([[SCX - 24 + i * 8, 73], [SCX - 18 + i * 8, 73], [SCX - 21 + i * 8, 78]], c.sh0);
      b.poly([[SCX - 26, 90], [SCX - 20, 90], [SCX - 23, 84]], c.sh0);
      b.poly([[SCX + 20, 90], [SCX + 26, 90], [SCX + 23, 84]], c.sh0);
      // cracks and creeping moss / vines over the face
      for (let i = 0; i < 5; i++) {
        let x = hx0 + 10 + Math.floor(rnd() * 112), y = 30 + Math.floor(rnd() * 20);
        for (let k = 0; k < 14; k++) { b.set(x, y, c.sh4); x += rnd() < 0.5 ? -1 : 1; y += 1; if (b.get(x, y) === c.jd2) break; }
      }
      for (let x = hx0 - 2; x < hx1 + 2; x++) {
        if (noise(x * 0.3, 5, 93) > 0.5) {
          const l = 3 + Math.floor(noise(x * 0.17, 9, 94) * 30);
          for (let k = 0; k < l; k++) if (!(b.get(x, 16 + k) === c.jd2 || b.get(x, 16 + k) === c.jd1)) b.set(x, 16 + k, k % 6 === 5 ? c.ms0 : H('#8fae6a'));
        }
      }
      // fish spouts at the tier-1 corners
      for (const sgn of [-1, 1]) {
        const fx = SCX + sgn * 98, fy = 96;
        b.ellipse(fx, fy, 7, 5, c.sh2); b.ellipse(fx - sgn, fy - 1, 5, 3, c.sh0);
        b.poly([[fx - sgn * 6, fy], [fx - sgn * 12, fy - 5], [fx - sgn * 12, fy + 5]], c.sh2);
        b.set(fx + sgn * 2, fy - 2, c.jd2); b.rect(fx + sgn * 5, fy, 2, 2, c.sh4);
      }
      // atmospheric haze over the whole shrine (lighter toward the base)
      for (let y = 0; y < SH; y++) {
        const t = 0.12 + 0.4 * (y / SH);
        for (let x = 0; x < SW; x++) {
          const p = b.get(x, y);
          if (!(p >>> 24)) continue;
          if (t > bayer(x, y) + 0.3) b.set(x, y, mix(p, c.sky3, 0.35));
        }
      }
    }
    layers.push({ buf: shB, x: -SCX, y: -206, parallax: 0.4 });

    // 6. WATERFALLS (animated): from the idol's mouth down the stair, and from the fish spouts
    const fallFrames = [0, 1, 2, 3].map((f) => {
      const b = A.buf(SW, SH + 12);
      const stream = (x0, w, y0, y1, seed) => {
        for (let y = y0; y < y1; y++) {
          const spread = Math.min(1, (y - y0) / 20);
          const ww = Math.round(w + spread * 3);
          for (let x = -ww; x <= ww; x++) {
            const n = noise((x0 + x) * 0.5, (y - f * 6) * 0.18, seed);
            let col = n > 0.62 ? c.w0 : n > 0.4 ? c.w1 : c.w2;
            if (Math.abs(x) >= ww - 1) col = n > 0.5 ? c.w1 : c.w3;
            if (Math.abs(x) === ww && bayer(x0 + x, y + f) > 0.5) continue;
            b.set(x0 + x, y, col);
          }
          // spill splashes at each tier lip
          for (const [, top] of shrineTiers) if (y === top) {
            for (let k = -ww - 3; k <= ww + 3; k++) if (noise(k * 0.8, f, seed + 5) > 0.35) b.set(x0 + k, y - 1 - Math.floor(noise(k, f * 3, seed) * 3), c.w0);
          }
        }
        // foam at the lagoon
        for (let k = -w - 8; k <= w + 8; k++) {
          const hh = Math.floor(noise(k * 0.4, f * 1.7, seed + 9) * 5);
          for (let j = 0; j < hh; j++) b.set(x0 + k, y1 - j, j < 2 ? c.w1 : c.w0);
        }
      };
      stream(SCX, 15, 86, SH + 6, 101);
      stream(SCX - 104, 3, 99, SH + 6, 102);
      stream(SCX + 104, 3, 99, SH + 6, 103);
      // haze to match the shrine
      for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
        const p = b.get(x, y); if (!(p >>> 24)) continue;
        if (0.12 + 0.4 * (y / SH) > bayer(x, y) + 0.3) b.set(x, y, mix(p, c.sky3, 0.3));
      }
      return b;
    });
    layers.push({ frames: fallFrames, fps: 10, x: -SCX, y: -206, parallax: 0.4 });

    // 7. THE LAGOON (same depth as the shrine): turquoise, reflections, ripples
    const LW = 1000, LH = 210, LY = 38;   // world y of the lagoon top at camera origin
    const lagFrames = [0, 1, 2].map((f) => {
      const b = A.buf(LW, LH);
      b.ditherGradient(0, 0, LW, LH, [[0, P.w2], [0.25, P.w3], [0.7, P.w4], [1, P.w5]]);
      // reflection of the shrine and falls (flipped, wavy)
      const shY0 = 206 + LY;   // shrine buffer row that meets the water
      for (let y = 0; y < 90; y++) {
        const sy = shY0 - y * 1.1 - 4;
        if (sy < 0) break;
        const off = Math.round(Math.sin(y * 0.45 + f * 2.1) * (1 + y * 0.03));
        for (let x = 0; x < LW; x++) {
          const sx = x - (LW / 2 - SCX) + off;
          const p = shB.get(sx, sy) || fallFrames[f].get(sx, sy);
          if (!(p >>> 24)) continue;
          if (bayer(x, y) < 0.55 - y * 0.004) b.set(x, y, mix(mix(p, c.w3, 0.55), c.w2, 0.2));
        }
      }
      // ripple highlights, sparser far away
      for (let y = 2; y < LH; y++) {
        const dens = 0.012 + (y / LH) * 0.03;
        for (let x = 0; x < LW; x++) {
          const n = noise(x * 0.09 + f * 0.7, y * 0.6, 131);
          if (n > 1 - dens * 6 && (x + y * 3 + f * 5) % 7 < 4) b.set(x, y, y < 40 ? c.w1 : (n > 0.97 ? c.w0 : c.w1));
        }
      }
      // sun glitter path below the sun (upper left)
      for (let i = 0; i < 160; i++) {
        const y = Math.floor(rnd() * LH), x = 270 + Math.floor((rnd() - 0.5) * (30 + y * 0.6));
        if ((i + f) % 3 !== 0) b.rect(x, y, 2, 1, c.w0);
      }
      // shore line glints at the top edge
      for (let x = 0; x < LW; x++) if (noise(x * 0.2, f, 141) > 0.6) b.set(x, 0, c.w0);
      return b;
    });
    layers.push({ frames: lagFrames, fps: 3, x: -LW / 2, y: LY, parallax: 0.4 });

    // 8. MID JUNGLE: giant trunks, huge leaves, banks framing the shrine
    const JW = 1200, JH = 360;
    const jgB = A.buf(JW, JH);
    {
      const b = jgB;
      const leafC = [c.lf1, c.lf2, c.lf3, c.lf0];
      const leafD = [c.lf2, c.lf3, c.lf4, c.lf1];
      const trunk = (x, w, top) => {
        for (let y = top; y < JH; y++) {
          const ww = w + Math.max(0, (y - (JH - 60)) * 0.4);
          const xo = Math.round(Math.sin(y * 0.02 + x) * 3);
          for (let k = -ww; k <= ww; k++) {
            const t = k / ww;
            const col = t < -0.55 ? c.lf2 : t > 0.35 ? c.lf5 : (noise(k * 0.5, y * 0.08, x) > 0.6 ? c.lf3 : c.lf4);
            b.set(x + xo + k, y, col);
          }
        }
        // vines spiralling
        for (let y = top; y < JH; y += 1) {
          const k = Math.round(Math.sin(y * 0.09 + x) * w);
          if (Math.cos(y * 0.09 + x) > 0) b.set(x + k + Math.round(Math.sin(y * 0.02 + x) * 3), y, c.lf1);
        }
      };
      // left cluster
      trunk(60, 14, 0); trunk(170, 9, 40); trunk(330, 6, 110);
      // right cluster
      trunk(1140, 15, 0); trunk(1030, 9, 30); trunk(880, 6, 120);
      // canopy masses at the top corners
      const canopy = (cx, cy, rx, ry) => {
        for (let i = 0; i < 26; i++) {
          const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd());
          const x = cx + Math.cos(a) * rx * d, y = cy + Math.sin(a) * ry * d;
          const r = 10 + rnd() * 16;
          b.ellipse(x, y + 2, r, r * 0.75, c.lf4);
          b.ellipse(x - 1, y, r * 0.9, r * 0.65, c.lf3);
          b.ellipse(x - r * 0.3, y - r * 0.25, r * 0.5, r * 0.35, c.lf2);
        }
      };
      canopy(90, 10, 170, 40); canopy(1110, 0, 170, 45);
      // hanging lianas from the canopies
      for (let i = 0; i < 24; i++) {
        const left = i % 2 === 0;
        const x = left ? 20 + Math.floor(rnd() * 300) : 880 + Math.floor(rnd() * 300);
        const l = 40 + Math.floor(rnd() * 130);
        let xx = x;
        for (let k = 0; k < l; k++) {
          xx = x + Math.round(Math.sin(k * 0.05 + i) * 3);
          b.set(xx, 30 + k, k % 9 === 0 ? c.lf1 : c.lf3);
          if (k % 9 === 0) { b.set(xx + 1, 30 + k, c.lf2); b.set(xx - 1, 31 + k, c.lf2); }
        }
      }
      // big leaves fanning from the clusters (back to front)
      const fan = (bx, by, dir, n, len0) => {
        for (let i = 0; i < n; i++) {
          const ang = dir > 0 ? -1.2 + i * (1.5 / n) + rnd() * 0.15 : Math.PI + 1.2 - i * (1.5 / n) - rnd() * 0.15;
          const len = len0 * (0.7 + rnd() * 0.5);
          leaf(b, bx + (rnd() - 0.5) * 20, by + (rnd() - 0.5) * 10, ang, len, len * 0.2, i % 3 === 0 ? leafD : leafC, { droop: 0.45, slits: 0.3 });
        }
      };
      fan(250, 220, 1, 7, 90); fan(120, 180, 1, 6, 110); fan(330, 270, 1, 5, 70);
      fan(950, 220, -1, 7, 90); fan(1080, 180, -1, 6, 110); fan(870, 270, -1, 5, 70);
      // undergrowth bank meeting the water
      for (let x = 0; x < JW; x++) {
        const centre = Math.abs(x - JW / 2) / (JW / 2); // 0 middle → 1 edges
        const top = Math.round(JH - 30 - centre * centre * 120 - fbm(x * 0.05, 2, 151, 3) * 30);
        if (centre < 0.32) continue;
        for (let y = top; y < JH; y++) b.set(x, y, (y - top) < 2 ? c.lf1 : fbm(x * 0.12, y * 0.12, 152, 2) > 0.55 ? c.lf3 : c.lf4);
      }
      for (let i = 0; i < 40; i++) {
        const left = i % 2 === 0;
        const x = left ? Math.floor(rnd() * 420) : JW - Math.floor(rnd() * 420);
        const y = JH - 40 - Math.floor(rnd() * 90) + Math.floor((Math.abs(x - JW / 2) < 420 ? 60 : 0));
        leaf(b, x, y, left ? -0.5 - rnd() * 0.8 : Math.PI + 0.5 + rnd() * 0.8, 28 + rnd() * 30, 6 + rnd() * 5, i % 3 ? leafC : leafD, { droop: 0.5, slits: 0.2 });
      }
      // a bit of haze on the far parts
      for (let y = 0; y < JH; y++) for (let x = 0; x < JW; x++) {
        const p = b.get(x, y); if (!(p >>> 24)) continue;
        if (bayer(x, y) < 0.18) b.set(x, y, mix(p, c.hz2, 0.45));
      }
    }
    layers.push({ buf: jgB, x: -JW / 2, y: -230, parallax: 0.62 });

    // 9. NEAR WATER around the foundation (animated)
    const NW = 1100, NH = 150;
    const nearFrames = [0, 1, 2, 3].map((f) => {
      const b = A.buf(NW, NH);
      b.ditherGradient(0, 0, NW, NH, [[0, P.w2], [0.18, P.w3], [0.55, P.w4], [1, P.w5]]);
      // wavelets
      for (let y = 0; y < NH; y++) for (let x = 0; x < NW; x++) {
        const n = noise((x + f * 3) * 0.07, y * 0.45, 161);
        if (n > 0.8) b.set(x, y, y < 30 ? c.w1 : c.w2);
        if (n > 0.92 && y < 50) b.set(x, y, c.w0);
      }
      // reflection of the terrace (warm smear) right under the foundation
      const cx = NW / 2;
      for (let y = 1; y < 34; y++) for (let x = cx - 162; x < cx + 162; x++) {
        if (bayer(x + Math.round(Math.sin(y * 0.8 + f * 1.6) * 2), y) < 0.5 - y * 0.012) b.set(x, y, y < 12 ? mix(c.sd3, c.w3, 0.5) : mix(c.sd4, c.w4, 0.5));
      }
      // foam lapping at the stones
      for (let x = cx - 170; x < cx + 170; x++) {
        const h = Math.floor(noise(x * 0.3, f * 1.3, 171) * 4);
        for (let k = 0; k <= h; k++) b.set(x, k, k === 0 ? c.w0 : c.w1);
      }
      for (let x = 0; x < NW; x++) if (noise(x * 0.15, f * 0.9, 172) > 0.66) b.set(x, 0, c.w0);
      return b;
    });

    // 10. THE TEMPLE TERRACE (playfield)
    const OX = 230, OY = 90;               // world (−230, −90) = buffer (0, 0)
    const pf = A.buf(460, 200);
    const X = (x) => x + OX, Y = (y) => y + OY;
    {
      const b = pf;
      // --- foundation ---
      A.blockFill(b, X(BASE.x), Y(BASE.y), BASE.w, BASE.h, 'stone', [P.sd3, P.sd4, P.sd2, P.sd5], rnd);
      for (let y = Y(BASE.y); y < Y(BASE.y + BASE.h); y++) {
        const t = (y - Y(BASE.y)) / BASE.h;
        for (let x = X(BASE.x); x < X(BASE.x + BASE.w); x++) {
          // algae and water stains toward the waterline
          const n = fbm(x * 0.08, y * 0.2, 181, 2);
          if (t > 0.55 && n + (t - 0.55) * 1.1 > 0.85) b.set(x, y, n > 0.62 ? c.lf2 : c.lf3);
          else if (noise(x * 0.9, y * 0.05, 182) > 0.82 && t > 0.1) b.set(x, y, c.sd4);
        }
      }
      A.shadeBelow(b, X(BASE.x), Y(BASE.y), BASE.w, 10, P.sd5, 0.9, 0.2);
      b.rect(X(BASE.x), Y(BASE.y), 1, BASE.h, c.sd2);
      b.rect(X(BASE.x + BASE.w) - 1, Y(BASE.y), 1, BASE.h, c.sd5);
      // drain spouts trickling into the lagoon
      for (const sx of [-110, -20, 60, 128]) {
        b.rect(X(sx) - 3, Y(58), 7, 5, c.sd5); b.rect(X(sx) - 2, Y(59), 5, 3, H('#2e2018'));
        for (let y = Y(62); y < Y(WATER_Y); y++) b.set(X(sx) + (y % 3 === 0 ? 1 : 0), y, y % 4 ? c.w1 : c.w0);
      }

      // --- terrace ---
      const tx0 = X(TERR.x), ty0 = Y(TERR.y), tw = TERR.w;
      // lower big blocks
      A.blockFill(b, tx0, ty0 + 24, tw, 16, 'stone', [P.sd2, P.sd3, P.sd1, P.sd4], rnd);
      // glyph band
      b.rect(tx0, ty0 + 9, tw, 15, c.sd2);
      b.rect(tx0, ty0 + 9, tw, 1, c.sd4);
      b.rect(tx0, ty0 + 10, tw, 1, c.sd3);
      b.rect(tx0, ty0 + 23, tw, 1, c.sd4);
      for (let i = 0, x = tx0 + 5; x < tx0 + tw - 12; x += 14, i++) {
        b.rect(x - 2, ty0 + 11, 13, 12, c.sd3);
        b.rect(x - 1, ty0 + 12, 11, 10, c.sd2);
        carveGlyph(b, x, ty0 + 12, i * 5 + 1, c.sd4, c.sd0, i % 7 === 3 ? c.jd2 : i % 11 === 5 ? c.gd1 : null);
      }
      // cornice course (walking surface)
      A.blockFill(b, tx0, ty0, tw, 9, 'stone', [P.sd1, P.sd2, P.sd0, P.sd3], rnd);
      b.rect(tx0, ty0, tw, 1, c.sd0);
      b.rect(tx0, ty0 + 8, tw, 1, c.sd4);
      // end faces
      b.rect(tx0, ty0, 1, 40, c.sd0);
      b.rect(tx0 + tw - 1, ty0 + 1, 1, 39, c.sd4);
      A.shadeBelow(b, tx0, ty0 + 30, tw, 10, P.sd4, 0, 0.6);
      b.rect(tx0, ty0 + 39, tw, 1, c.sd5);
      // cracks
      for (let i = 0; i < 16; i++) {
        let x = tx0 + 4 + Math.floor(rnd() * (tw - 8)), y = ty0 + 2 + Math.floor(rnd() * 34);
        for (let k = 0; k < 5 + rnd() * 8; k++) { b.set(x, y, c.sd5); b.set(x + 1, y, c.sd3); x += rnd() < 0.5 ? -1 : 1; y += rnd() < 0.7 ? 1 : 0; }
      }

      // --- dais ---
      const dx0 = X(DAIS.x), dy0 = Y(DAIS.y), dw = DAIS.w, dh = DAIS.h;
      A.blockFill(b, dx0, dy0, dw, dh, 'stone', [P.sd1, P.sd2, P.sd0, P.sd3], rnd);
      b.rect(dx0, dy0, dw, 1, c.sd0);
      b.rect(dx0, dy0 + 1, dw, 1, c.sd1);
      b.rect(dx0, dy0 + 5, dw, 1, c.sd4);
      // corner posts
      for (const px of [dx0, dx0 + dw - 9]) {
        b.rect(px, dy0, 9, dh, c.sd2);
        b.rect(px, dy0, 9, 1, c.sd0);
        b.rect(px, dy0, 1, dh, c.sd0);
        b.rect(px + 8, dy0, 1, dh, c.sd4);
        for (let y = dy0 + 8; y < dy0 + dh; y += 6) b.rect(px + 2, y, 5, 1, c.sd3);
      }
      // side glyph panels
      for (let i = 0; i < 3; i++) {
        carveGlyph(b, dx0 + 13 + i * 11, dy0 + 10, 9 + i, c.sd4, c.sd0, null);
        carveGlyph(b, dx0 + dw - 23 - i * 11, dy0 + 10, 9 + i, c.sd4, c.sd0, null);
      }
      // central tide medallion: gold ring, jade wave disc
      const mcx = X(0), mcy = dy0 + 16;
      b.ellipse(mcx, mcy, 11, 9, c.sd4);
      b.ellipse(mcx, mcy, 10, 8, c.gd2);
      b.ellipse(mcx, mcy - 0.5, 9, 7, c.gd1);
      b.ellipse(mcx, mcy, 6.5, 5, c.sd4);
      b.ellipse(mcx, mcy, 5.5, 4, c.jd2);
      for (let k = -5; k <= 5; k++) b.set(mcx + k, mcy + Math.round(Math.sin(k * 0.9) * 1.2), c.jd1);
      b.set(mcx - 3, mcy - 2, c.jd0); b.set(mcx - 2, mcy - 2, c.jd0);
      b.set(mcx - 6, mcy - 6, c.gd0); b.set(mcx - 7, mcy - 5, c.gd0);
      for (let a = 0; a < 8; a++) { const an = a * Math.PI / 4; b.set(Math.round(mcx + Math.cos(an) * 10), Math.round(mcy + Math.sin(an) * 8), c.gd0); }
      // shadow cast by the dais onto the terrace's right side is too subtle at this angle; ground contact line instead
      b.rect(dx0, dy0 + dh - 1, dw, 1, c.sd4);

      // --- moss on the walking surfaces, spilling down the faces ---
      const moss = (x0, y0, w, seed) => {
        for (let x = x0; x < x0 + w; x++) {
          const m = fbm(x * 0.06, seed, seed, 3);
          if (m < 0.5) continue;
          const d = 1 + Math.floor((m - 0.5) * 22);
          for (let k = 0; k < d; k++) b.set(x, y0 + k, k === 0 ? c.ms0 : k < d - 1 ? c.ms1 : c.ms2);
          if (m > 0.6 && noise(x * 0.7, seed, 3) > 0.6) for (let k = d; k < d + 2 + (x % 5); k++) b.set(x, y0 + k, c.ms2);
          if (noise(x * 0.9, seed, 4) > 0.75) b.set(x, y0 - 1, c.ms0);
        }
      };
      moss(tx0, ty0, DAIS.x - TERR.x, 191);
      moss(X(DAIS.x + DAIS.w), ty0, TERR.x + TERR.w - DAIS.x - DAIS.w, 192);
      moss(dx0, dy0, dw, 193);
      // puddles: sky reflected in shallow dips of the top course
      for (const [px, w] of [[-150, 14], [-98, 9], [86, 16], [140, 10], [-30, 8]]) {
        const yy = px > -70 && px < 70 ? dy0 : ty0;
        for (let x = X(px); x < X(px) + w; x++) {
          b.set(x, yy, c.sky3);
          b.set(x, yy + 1, (x + yy) % 3 ? c.w2 : c.sky2);
        }
        b.set(X(px) + 2, yy, c.cl0);
      }
      // roots creeping over the front from the jungle at both ends
      const root = (x, y, len, dir, seed) => {
        let xx = x, yy = y;
        for (let k = 0; k < len; k++) {
          const w = k < len * 0.3 ? 3 : k < len * 0.7 ? 2 : 1;
          for (let j = 0; j < w; j++) b.set(xx + j, yy, j === 0 ? c.rt0 : c.rt1);
          if (noise(k * 0.2, seed, 7) > 0.5) xx += dir; else yy += 1;
          if (k % 2 === 0) yy += 1;
          if (k === Math.floor(len * 0.5) && len > 20) root(xx, yy, Math.floor(len * 0.5), -dir, seed + 1);
        }
      };
      root(tx0 + 2, ty0 + 2, 40, 1, 1); root(tx0 + 12, ty0 + 3, 26, 1, 2);
      root(tx0 + tw - 4, ty0 + 2, 44, -1, 3); root(tx0 + tw - 16, ty0 + 4, 24, -1, 4);
      root(dx0 + dw - 6, dy0 + 2, 20, 1, 5);
      // hanging roots and vines under the terrace overhang
      for (let i = 0; i < 18; i++) {
        const x = tx0 + 4 + Math.floor(rnd() * (tw - 8));
        const under = x < X(BASE.x) || x > X(BASE.x + BASE.w);
        let y = ty0 + 38, l = under ? 10 + Math.floor(rnd() * 30) : 6 + Math.floor(rnd() * 14), xx = x;
        for (let k = 0; k < l; k++) { if (rnd() < 0.25) xx += rnd() < 0.5 ? -1 : 1; b.set(xx, y + k, k % 4 === 0 ? c.ms1 : c.ms2); }
      }
    }

    // Guardian heads + serpent columns (left drawn, right mirrored), on the playfield
    const head = A.buf(48, 72);   // covers world x [-194, -146), y [-68, 4)
    {
      const b = head, gx = (x) => x + 194, gy = (y) => y + 68;
      // pedestal
      b.rect(gx(-192), gy(-6), 40, 6, c.sd3);
      b.rect(gx(-192), gy(-6), 40, 1, c.sd1);
      b.rect(gx(-192), gy(-1), 40, 1, c.sd4);
      // skull block of the head
      b.poly([[gx(-190), gy(-44)], [gx(-162), gy(-44)], [gx(-150), gy(-36)], [gx(-150), gy(-22)], [gx(-160), gy(-20)], [gx(-160), gy(-6)], [gx(-190), gy(-6)]], c.sd2);
      // upper jaw / snout
      b.poly([[gx(-170), gy(-30)], [gx(-150), gy(-34)], [gx(-148), gy(-22)], [gx(-170), gy(-20)]], c.sd1);
      b.rect(gx(-170), gy(-34), 22, 1, c.sd0);
      // lower jaw
      b.poly([[gx(-172), gy(-8)], [gx(-152), gy(-8)], [gx(-150), gy(-3)], [gx(-172), gy(-3)]], c.sd2);
      b.rect(gx(-172), gy(-8), 22, 1, c.sd0);
      // open mouth (dark)
      b.poly([[gx(-170), gy(-20)], [gx(-149), gy(-21)], [gx(-151), gy(-9)], [gx(-170), gy(-8)]], c.sd5);
      b.rect(gx(-170), gy(-18), 18, 8, H('#2e2018'));
      // fangs
      for (const fx of [-164, -158, -153]) { b.poly([[gx(fx), gy(-20)], [gx(fx + 3), gy(-20)], [gx(fx + 1), gy(-15)]], c.sd0); }
      for (const fx of [-161, -155]) { b.poly([[gx(fx), gy(-8)], [gx(fx + 3), gy(-8)], [gx(fx + 1), gy(-12)]], c.sd0); }
      // brow and eye socket
      b.poly([[gx(-178), gy(-40)], [gx(-158), gy(-40)], [gx(-162), gy(-34)], [gx(-176), gy(-34)]], c.sd1);
      b.rect(gx(-178), gy(-40), 20, 1, c.sd0);
      b.ellipse(gx(-169), gy(-30), 4.5, 3.5, c.sd5);
      b.ellipse(gx(-169), gy(-30), 3.5, 2.5, c.jd3);
      b.ellipse(gx(-169), gy(-30.5), 2.5, 1.6, c.jd2);
      b.set(gx(-170), gy(-31), c.jd0);
      // ear spool and scroll
      b.ellipse(gx(-183), gy(-27), 5, 6, c.sd3);
      b.ellipse(gx(-183), gy(-27), 3.5, 4.5, c.gd1);
      b.ellipse(gx(-183), gy(-27), 1.5, 2, c.sd4);
      for (let k = 0; k < 10; k++) b.set(gx(-186) + Math.round(Math.cos(k * 0.6) * (k * 0.4)), gy(-14) + Math.round(Math.sin(k * 0.6) * (k * 0.4)), c.sd4);
      // nostril, lip edges, carved scales on the crown
      b.rect(gx(-152), gy(-32), 2, 2, c.sd4);
      b.rect(gx(-150), gy(-34), 1, 13, c.sd3);
      for (let y = -43; y < -36; y += 3) for (let x = -188; x < -164; x += 4) b.set(gx(x + ((y / 3) & 1) * 2), gy(y), c.sd3);
      // left lit edge / back shade
      b.rect(gx(-190), gy(-44), 1, 38, c.sd0);
      // serpent column (coiled) up to the slab
      for (let y = -60; y < -44; y++) {
        const k = y + 60;
        const xo = Math.round(Math.sin(k * 0.45) * 2);
        b.rect(gx(-180) + xo, gy(y), 14, 1, c.sd2);
        b.set(gx(-180) + xo, gy(y), c.sd0); b.set(gx(-180) + xo + 1, gy(y), c.sd1);
        b.set(gx(-180) + xo + 13, gy(y), c.sd4); b.set(gx(-180) + xo + 12, gy(y), c.sd3);
        if (k % 4 === 0) b.rect(gx(-178) + xo, gy(y), 10, 1, c.sd3);
        if (k % 4 === 2) { b.set(gx(-175) + xo, gy(y), c.sd1); b.set(gx(-170) + xo, gy(y), c.sd1); }
      }
      // capital under the slab
      b.rect(gx(-184), gy(-60), 22, 3, c.sd1);
      b.rect(gx(-184), gy(-60), 22, 1, c.sd0);
      b.rect(gx(-184), gy(-58), 22, 1, c.sd4);
      // moss on the crown and pedestal
      for (let x = -190; x < -160; x++) if (noise(x * 0.4, 2, 201) > 0.45) { b.set(gx(x), gy(-44), c.ms0); b.set(gx(x), gy(-43), c.ms1); if (noise(x, 3, 202) > 0.6) b.set(gx(x), gy(-42), c.ms2); }
      for (let x = -192; x < -152; x++) if (noise(x * 0.3, 5, 203) > 0.5) { b.set(gx(x), gy(-6), c.ms0); b.set(gx(x), gy(-5), c.ms1); }
      // a vine down the column
      for (let k = 0; k < 30; k++) { const x = gx(-172) + Math.round(Math.sin(k * 0.4) * 4); b.set(x, gy(-58) + k, k % 5 === 0 ? c.ms0 : c.lf2); }
    }
    pf.blit(head, X(-194), Y(-68));
    pf.blit(head, X(146), Y(-68), { flipX: true });
    layers.push({ buf: pf, x: -OX, y: -OY, parallax: 1 });
    // near water drawn over the foundation's feet
    layers.push({ frames: nearFrames, fps: 4, x: -NW / 2, y: WATER_Y, parallax: 1 });

    // 11. SLABS carried by the serpent columns (pass-through)
    const slab = (flip) => {
      const b = A.buf(SLAB_W, 14);
      b.rect(0, 0, SLAB_W, 9, c.sd4);
      b.rect(1, 1, SLAB_W - 2, 7, c.sd2);
      b.rect(0, 0, SLAB_W, 1, c.sd0);
      b.rect(1, 1, SLAB_W - 2, 1, c.sd1);
      b.rect(1, 7, SLAB_W - 2, 1, c.sd3);
      for (let i = 0; i < 5; i++) {
        const x = 6 + i * 15;
        b.rect(x, 3, 9, 3, c.sd3);
        b.set(x + 1, 4, c.sd4); b.set(x + 4, 4, i === 2 ? c.jd2 : c.sd4); b.set(x + 7, 4, c.sd4);
        b.rect(x, 6, 9, 1, c.sd1);
      }
      // carved fish-fin brackets underneath
      for (const ex of [3, SLAB_W - 13]) b.poly([[ex, 9], [ex + 10, 9], [ex + 5, 13]], c.sd3);
      b.poly([[30, 9], [52, 9], [46, 12], [36, 12]], c.sd3);
      // moss drips
      for (let x = 0; x < SLAB_W; x++) {
        const m = noise(x * 0.2, flip ? 7 : 3, 211);
        if (m > 0.55) { b.set(x, 0, c.ms0); b.set(x, 1, c.ms1); if (m > 0.68) { b.set(x, 2, c.ms2); b.set(x, 9 + (x % 3), c.ms2); } }
      }
      b.rect(0, 1, 1, 8, c.sd0);
      return flip ? (() => { const o = A.buf(b.w, b.h); o.blit(b, 0, 0, { flipX: true }); return o; })() : b;
    };
    layers.push({ buf: slab(false), x: SLAB_L.x, y: SLAB_Y, parallax: 1, follow: 'slabL' });
    layers.push({ buf: slab(true), x: SLAB_R.x, y: SLAB_Y, parallax: 1, follow: 'slabR' });

    // 12. FOREGROUND: ferns at the terrace lip, palm fronds and hanging vines
    const tuft = A.buf(TERR.w, 8);
    for (let i = 0; i < 40; i++) {
      const x = Math.floor(rnd() * TERR.w);
      if (x > DAIS.x - TERR.x - 4 && x < DAIS.x - TERR.x + DAIS.w + 4) continue;
      const h = 2 + Math.floor(rnd() * 4);
      for (let k = 0; k < h; k++) tuft.set(x + (k > 2 ? (i % 2 ? 1 : -1) : 0), 7 - k, k > h - 2 ? c.ms0 : c.ms1);
      if (rnd() < 0.25) tuft.set(x + 1, 7 - h, i % 2 ? H('#f7f0e0') : c.gd0); // tiny flowers
    }
    layers.push({ buf: tuft, x: TERR.x, y: -6, parallax: 1, z: 'front' });

    const fgCols = [c.lf4, c.lf5, H('#0a1f18')];
    const fgL = A.buf(330, 200);
    frond(fgL, 0, 10, 0.25, 210, fgCols, 1);
    frond(fgL, 0, 0, -0.15, 170, [c.lf3, c.lf4, c.lf5], 1);
    frond(fgL, 0, 30, 0.7, 120, fgCols, 1);
    for (let i = 0; i < 6; i++) {
      const x = 20 + i * 38 + Math.floor(rnd() * 14), l = 40 + Math.floor(rnd() * 120);
      for (let k = 0; k < l; k++) { const xx = x + Math.round(Math.sin(k * 0.06 + i) * 3); fgL.set(xx, k, c.lf5); if (k % 11 === 5) { fgL.set(xx + 1, k, c.lf4); fgL.set(xx + 2, k + 1, c.lf4); } }
    }
    layers.push({ buf: fgL, x: -500, y: -330, parallax: 1.3, z: 'front' });
    const fgR = A.buf(330, 200);
    frond(fgR, 330, 6, Math.PI - 0.25, 200, fgCols, -1);
    frond(fgR, 330, 26, Math.PI - 0.65, 130, [c.lf3, c.lf4, c.lf5], -1);
    for (let i = 0; i < 5; i++) {
      const x = 320 - i * 44 - Math.floor(rnd() * 14), l = 30 + Math.floor(rnd() * 110);
      for (let k = 0; k < l; k++) { const xx = x + Math.round(Math.sin(k * 0.06 + i) * 3); fgR.set(xx, k, c.lf5); if (k % 11 === 5) { fgR.set(xx - 1, k, c.lf4); fgR.set(xx - 2, k + 1, c.lf4); } }
    }
    layers.push({ buf: fgR, x: 170, y: -330, parallax: 1.3, z: 'front' });

    // ---- sprites for the hazard -------------------------------------------
    const eye = A.buf(12, 10);
    A.glow(eye, 6, 5, 6, P.jd1, 0.9);
    eye.ellipse(6, 5, 3, 2, c.jd1);
    eye.ellipse(5.5, 4.5, 1.5, 1, c.jd0);
    const mouthGlow = A.buf(12, 14);
    A.glow(mouthGlow, 2, 7, 9, P.w1, 0.8);
    const jetFrames = [];
    for (let f = 0; f < 12; f++) {
      const b = A.buf(118, 26);
      const grow = f < 4 ? (f + 1) / 4 : 1;
      const fade = f >= 8 ? (f - 7) / 4 : 0;   // dissipating frames 8..11
      const L = Math.round(118 * grow);
      for (let x = 0; x < L; x++) {
        const t = x / 118;
        const cy = 13 + Math.sin(x * 0.18 + f * 1.4) * 0.8;
        const hw = (2.5 + t * 8 + Math.sin(x * 0.45 + f * 2.1) * 1.1) * (1 - fade * 0.4);
        for (let y = 0; y < 26; y++) {
          const d = Math.abs(y - cy) / hw;
          if (d > 1) continue;
          if (fade && bayer(x + f, y) < fade) continue;
          const n = noise(x * 0.3 - f * 3, y * 0.5, 221);
          let col = d < 0.35 ? c.w0 : d < 0.7 ? (n > 0.5 ? c.w0 : c.w1) : (n > 0.45 ? c.w2 : c.w3);
          if (d > 0.85 && bayer(x, y) < 0.4) continue;
          b.set(x, y, col);
        }
        // droplets peeling off
        if ((x * 7 + f * 13) % 23 === 0) { const dy = ((x + f * 5) % 9) - 4; b.set(x, Math.round(cy + Math.sign(dy || 1) * (hw + 2 + Math.abs(dy) * 0.5)), c.w1); }
      }
      // splash against the dais wall
      if (grow === 1 && !fade) for (let k = 0; k < 16; k++) {
        const a = -Math.PI / 2 - 1.2 + (k / 15) * 2.4, r = 5 + ((k * 7 + f * 3) % 7);
        b.set(Math.round(112 + Math.cos(a) * r * 0.6), Math.round(13 + Math.sin(a) * r), k % 2 ? c.w0 : c.w1);
      }
      jetFrames.push(b);
    }

    return {
      bg: P.sky2,
      layers,
      sprites: { eyeGlow: eye, mouthGlow, jet: { frames: jetFrames, fps: 20 } },
      ambient: [
        { type: 'mote', rate: 5, colors: ['#fff6c8', '#f0e08a', '#ffffff'] },
        { type: 'leaf', rate: 0.5, colors: ['#5aa552', '#9fd36a', '#367a48'] },
      ],
    };
  },
};
