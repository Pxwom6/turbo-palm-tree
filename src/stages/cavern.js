// GLIMMER HOLLOW — a vast crystal cavern lit by bioluminescence.
//
// A rock shelf hangs over an underground lake, two crystal slabs bob above
// it, a small slab floats under a great rock mass that juts down from the
// cavern roof (a solid ceiling: launched fighters bounce off its underside),
// and an old mine lift rises and sinks beyond the right end of the shelf.
//
// WORLD SPACE: x → right, y → DOWN. The shelf's top is y = 0, centre x = 0.

const SHELF = { x: -165, y: 0, w: 330, h: 40 };
const ROOT1 = { x: -120, y: 40, w: 240, h: 36 };   // stepped underside (solid, no ledges)
const ROOT2 = { x: -70, y: 76, w: 140, h: 44 };
const CEIL = { x: -60, y: -332, w: 120, h: 180 };  // underside at y = -152
const SLAB = { w: 70, y: -60, lx: -140, rx: 70, amp: 3, period: 300 };
const TOP = { x: -28, y: -102, w: 56 };
const LIFT = { x: 192, w: 44, top: -60, bot: 56, pause: 80, travel: 200, phase: 60 };
const CAM = { l: -320, r: 350, t: -260, b: 150 };
const SHEAVE = { x: 230, y: -176, r: 16 };         // the lift's pulley wheel

function ease(u) { return (1 - Math.cos(Math.PI * u)) / 2; }
// Lift height: pause at the top, glide down, pause at the bottom, glide up.
function liftY(f) {
  const cyc = 2 * (LIFT.pause + LIFT.travel);
  let t = (((f + LIFT.phase) % cyc) + cyc) % cyc;
  if (t < LIFT.pause) return LIFT.top;
  t -= LIFT.pause;
  if (t < LIFT.travel) return Math.round(LIFT.top + (LIFT.bot - LIFT.top) * ease(t / LIFT.travel));
  t -= LIFT.travel;
  if (t < LIFT.pause) return LIFT.bot;
  t -= LIFT.pause;
  return Math.round(LIFT.bot + (LIFT.top - LIFT.bot) * ease(t / LIFT.travel));
}
function bobY(f, ph) { return Math.round(SLAB.y + SLAB.amp * Math.sin((f / SLAB.period) * Math.PI * 2 + ph)); }

// Deterministic hash for draw()-time effects.
function h01(a, b) {
  let h = (a * 374761393 + b * 668265263) | 0;
  h = (h ^ (h >>> 13)) * 1274126177; h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

// Crystal tips that twinkle (world space; `on` = platform they ride).
const TWINKLES = [
  [-150, -27], [-147, -19], [118, -22], [124, -14], [30, -10], [-86, -12], [151, -13],
  [-18, -205], [6, -212], [-3, -196], [-36, -166], [44, -174],
  [-110, -50, 'slabL'], [-92, -48, 'slabL'], [96, -50, 'slabR'], [112, -48, 'slabR'], [0, -96, 'top'],
  [-131, 26], [99, 18], [-44, 60], [52, 96],
];
// Water drips: [x, from y, to y]
const DRIPS = [[-45, -152, 0], [-6, -152, -102], [38, -152, 0], [-104, 76, 240], [96, 76, 240], [-30, 120, 260], [152, 40, 240]];

export default {
  id: 'cavern',
  name: 'Glimmer Hollow',
  blurb: 'Deep under the mountain the crystals hum. Mind your head.',
  music: 'cavern',
  seed: 23,
  blast: { l: -400, r: 430, t: -300, b: 220 },
  camera: CAM,
  spawns: [[-110, 0], [110, 0], [-45, 0], [45, 0]],
  respawn: [0, -112],
  platforms: [
    { id: 'shelf', ...SHELF, type: 'solid' },
    { id: 'root1', ...ROOT1, type: 'solid', ledges: false },
    { id: 'root2', ...ROOT2, type: 'solid', ledges: false },
    { id: 'ceiling', ...CEIL, type: 'solid', ledges: false },
    { id: 'slabL', x: SLAB.lx, y: SLAB.y, w: SLAB.w, type: 'pass', move: (f, p) => [p.bx, bobY(f, 0)] },
    { id: 'slabR', x: SLAB.rx, y: SLAB.y, w: SLAB.w, type: 'pass', move: (f, p) => [p.bx, bobY(f, Math.PI)] },
    { id: 'top', ...TOP, type: 'pass' },
    { id: 'lift', x: LIFT.x, y: LIFT.top, w: LIFT.w, type: 'pass', move: (f, p) => [p.bx, liftY(f)] },
  ],

  draw(world, R, z) {
    const f = world.frame;
    if (z !== 'back') return;
    const plat = (id) => world.stage.platforms.find((p) => p.id === id);
    // --- mine lift: ropes, sheave, counterweight --------------------------
    const ly = plat('lift').y;
    const travel = ly - LIFT.top;
    R.line(SHEAVE.x - SHEAVE.r, SHEAVE.y, SHEAVE.x - SHEAVE.r, ly - 21, '#2a1f24', 1);
    R.line(SHEAVE.x - SHEAVE.r + 1, SHEAVE.y, SHEAVE.x - SHEAVE.r + 1, ly - 21, '#6b5446', 1);
    const cwY = -10 - travel;
    R.line(SHEAVE.x + SHEAVE.r, SHEAVE.y, SHEAVE.x + SHEAVE.r, cwY, '#2a1f24', 1);
    R.line(SHEAVE.x + SHEAVE.r - 1, SHEAVE.y, SHEAVE.x + SHEAVE.r - 1, cwY, '#6b5446', 1);
    R.sprite('cw', SHEAVE.x + SHEAVE.r - 5, cwY);
    const rot = travel / SHEAVE.r; // radians the wheel has turned
    R.sprite('sheave', SHEAVE.x - 18, SHEAVE.y - 18, { frame: Math.floor((((rot / (Math.PI / 2)) % 1) + 1) % 1 * 6) });
    // --- crystal twinkles ---------------------------------------------------
    TWINKLES.forEach((t, i) => {
      const per = 170 + (i * 53) % 140;
      const k = (f + i * 97) % per;
      if (k >= 20) return;
      let x = t[0], y = t[1];
      if (t[2]) { const p = plat(t[2]); x += p.x - p.bx; y += p.y - p.by; }
      R.sprite('twinkle', x - 3, y - 3, { frame: Math.min(4, Math.floor(k / 4)) });
    });
    // --- drips from the rock: a bead swells, falls, splashes ---------------
    DRIPS.forEach(([x, y0, y1], i) => {
      const per = 230 + i * 41;
      const k = (f + i * 131) % per;
      const grow = 110;
      if (k < grow) {
        R.rect(x, y0, 1, 1, '#7fd8ff', 0.5 + 0.5 * (k / grow));
        if (k > grow * 0.6) R.rect(x, y0 + 1, 1, 1, '#c8f4ff', 0.9);
        return;
      }
      const tt = k - grow;
      const y = y0 + 1 + 0.12 * tt * tt;
      if (y < y1) { R.rect(x, y, 1, 2, '#bff0ff', 0.85); return; }
      const ts = tt - Math.sqrt((y1 - y0 - 1) / 0.12);
      if (y1 < 200 && ts < 10) {
        const s = Math.floor(ts / 3) + 1;
        R.rect(x - s, y1 - 1 - (ts < 5 ? 1 : 0), 1, 1, '#9fe6ff', 1 - ts / 10);
        R.rect(x + s, y1 - 1 - (ts < 5 ? 1 : 0), 1, 1, '#9fe6ff', 1 - ts / 10);
      }
    });
  },

  art(A) {
    const { rnd } = A;
    const H = A.hex, mix = A.mix, bay = A.bayer;
    const layers = [];
    const sprites = {};

    // ---------------------------------------------------------------- palette
    const BG = '#07060f';
    const CY = ['#0c3a52', '#1777a0', '#3cc8e8', '#c2f8ff'];
    const VI = ['#2c1658', '#6236b0', '#a476ee', '#eedfff'];
    const RO = ['#4e1440', '#b03478', '#f07ab4', '#ffd8ea'];
    const AM = ['#5a2a10', '#d27a22', '#ffc860', '#fff2c0'];
    const ROCK = ['#0d0b1c', '#16132b', '#201b3c', '#2b2550', '#3a3268', '#4d4588'];
    const WOOD = ['#1e1416', '#3a2622', '#5e3c2e', '#8a5e42'];
    const IRON = ['#1a1a28', '#34344a', '#5a5a78', '#8e8eb0'];
    // dimmed version of a palette for distant layers (atmospheric perspective)
    const dim = (pal, t) => pal.map((c) => mix(H(c), H(BG), t));

    // ---------------------------------------------------------------- helpers
    // Visible extent of a layer with parallax p over every camera the game can use.
    const ext = (p, pad = 6) => {
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const zoom of [0.8, 0.955, 1.2, 1.7]) {
        const s = 1 + (zoom - 1) * Math.min(p, 1.3);
        const hw = 320 / zoom, hh = 180 / zoom;
        const cxs = zoom < 0.9 ? [0, 15] : CAM.r - CAM.l <= hw * 2 ? [(CAM.l + CAM.r) / 2] : [CAM.l + hw, CAM.r - hw];
        const cys = zoom < 0.9 ? [-60, -55] : CAM.b - CAM.t <= hh * 2 ? [(CAM.t + CAM.b) / 2] : [CAM.t + hh, CAM.b - hh];
        for (const cx of cxs) for (const cy of cys) {
          x0 = Math.min(x0, -320 / s + cx * p); x1 = Math.max(x1, 320 / s + cx * p);
          y0 = Math.min(y0, -180 / s + cy * p); y1 = Math.max(y1, 180 / s + cy * p);
        }
      }
      return { x: Math.floor(x0 - pad), y: Math.floor(y0 - pad), w: Math.ceil(x1 - x0 + pad * 2), h: Math.ceil(y1 - y0 + pad * 2) };
    };
    // A background layer designed in "default screen" coordinates (camera at
    // (15,-55), zoom 0.955): u(sx), v(sy) map screen pixels to buffer pixels.
    const mk = (p) => {
      const E = ext(p), sc = 1 + (0.955 - 1) * p;
      const b = A.buf(E.w, E.h);
      return { p, E, b, u: (sx) => Math.round((sx - 320) / sc + 15 * p - E.x), v: (sy) => Math.round((sy - 180) / sc - 55 * p - E.y) };
    };
    // Coloured light: dithered tint of existing pixels towards `col`.
    const light = (b, cx, cy, r, col, k = 1, amt = 0.4) => {
      const c = H(col);
      for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(b.h - 1, cy + r); y++) {
        for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(b.w - 1, cx + r); x++) {
          const d = Math.hypot(x - cx, y - cy) / r;
          if (d >= 1) continue;
          const px = b.px[y * b.w + x];
          if (!(px >>> 24)) continue;
          if ((1 - d) * (1 - d) * k * 1.6 > bay(x, y)) b.px[y * b.w + x] = mix(px, c, amt);
        }
      }
    };
    // Faint halo in the air (only on empty pixels).
    const halo = (b, cx, cy, r, col, k = 0.5) => {
      const c = H(col);
      for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(b.h - 1, cy + r); y++) {
        for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(b.w - 1, cx + r); x++) {
          const d = Math.hypot(x - cx, y - cy) / r;
          if (d >= 1 || (b.px[y * b.w + x] >>> 24)) continue;
          if ((1 - d) * (1 - d) * k > bay(x, y)) b.px[y * b.w + x] = c;
        }
      }
    };
    // One hexagonal crystal shard from base (bx,by), `ang` radians from vertical.
    // pal = [dark, mid, light, white]
    const shard = (b, bx, by, len, wid, ang, pal) => {
      const c = pal.map(H);
      const dx = Math.sin(ang), dy = -Math.cos(ang), nx = -dy, ny = dx;
      const P = (s, t) => [bx + dx * s + nx * t, by + dy * s + ny * t];
      if (wid < 4) {
        b.line(...P(0, 0), ...P(len, 0), c[1], Math.max(1, Math.round(wid)));
        b.line(...P(len * 0.3, 0), ...P(len, 0), c[2]);
        b.set(...P(len, 0), c[3]);
        return;
      }
      const hw = wid / 2, sh = len - hw * 1.3;
      b.poly([P(0, -hw), P(sh, -hw), P(len, 0), P(sh, hw), P(0, hw)], c[1]);
      b.poly([P(0, -hw), P(sh, -hw), P(len, 0), P(sh, -hw * 0.15), P(0, -hw * 0.15)], c[2]);
      b.poly([P(0, hw * 0.4), P(sh, hw * 0.4), P(len, 0), P(sh, hw), P(0, hw)], c[0]);
      b.line(...P(1, -hw + 0.5), ...P(sh, -hw + 0.5), c[3]);
      b.line(...P(sh * 0.35, -hw * 0.15), ...P(len - 1, 0), c[3]);
      b.set(...P(len, 0), c[3]);
      // inner flaw
      const fl = sh * (0.3 + 0.4 * ((bx * 7 + by * 3) % 10) / 10);
      b.set(...P(fl, hw * 0.1), c[3]);
    };
    // A fan of shards.
    const cluster = (b, x, y, size, pal, { n = 5, spread = 0.75, dir = 0, rr = rnd, wide = 0.3 } = {}) => {
      const items = [];
      for (let i = 0; i < n; i++) {
        const t = n === 1 ? 0 : (i / (n - 1)) * 2 - 1;
        const ang = dir + t * spread + (rr() - 0.5) * 0.3;
        const len = size * (1 - Math.abs(t) * 0.5) * (0.7 + rr() * 0.35);
        const wid = Math.max(2, len * (wide + rr() * 0.08));
        const off = t * size * 0.22;
        items.push({ ang, len, wid, x: x + off * Math.cos(dir), y: y + off * Math.sin(dir) });
      }
      items.sort((a, b2) => b2.len - a.len);
      for (const s of items) shard(b, s.x, s.y, s.len, s.wid, s.ang, pal);
      return items;
    };
    // Textured rock over every opaque pixel of `mask`, written into dst at (ox, oy).
    const texRock = (dst, mask, ox, oy, ramp, o = {}) => {
      const R = ramp.map(H), n = R.length;
      const top = H(o.top || ramp[n - 1]), top2 = H(o.top2 || ramp[n - 2]);
      const rim = o.rim ? H(o.rim) : R[0];
      const seed = o.seed || 1, fq = o.freq || 0.07, st = o.strata || 9;
      const base = o.base === undefined ? Math.floor(n / 2) - 1 : o.base;
      const W = mask.w, Hh = mask.h, m = mask.px;
      const has = (x, y) => x >= 0 && y >= 0 && x < W && y < Hh && (m[y * W + x] >>> 24) !== 0;
      for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
        if (!(m[y * W + x] >>> 24)) continue;
        let c;
        if (!has(x, y - 1)) c = top;
        else if (!has(x, y - 2) && !o.thinTop) c = top2;
        else if (!has(x, y + 1)) c = rim;
        else if (!has(x + 1, y)) c = R[0];
        else if (!has(x - 1, y)) c = R[Math.min(n - 1, base + 2)];
        else {
          const wob = A.fbm(x * 0.018, y * 0.01, seed + 7, 2) * 26;
          const band = (y + wob) / st, bi = Math.floor(band), fr = band - bi;
          let idx = base + ((((bi * 7 + seed) % 3) + 3) % 3 === 0 ? -1 : 0);
          const nn = A.fbm(x * fq, y * fq * 1.7, seed, 3);
          if (nn > 0.6) idx++; else if (nn < 0.4) idx--;
          if (fr < 1.2 / st && A.noise(x * 0.12, bi, seed) > 0.38) idx = 0;
          else if (fr < 2.2 / st && A.noise(x * 0.12, bi, seed) > 0.38) idx = Math.min(idx + 1, n - 2);
          c = R[Math.max(0, Math.min(n - 2, idx))];
        }
        dst.set(ox + x, oy + y, c);
      }
    };
    // Glittering ore vein: a wavy thread of crystal colour across rock pixels.
    const vein = (b, x0, y0, len, cols, rr = rnd) => {
      let x = x0, y = y0;
      const C = cols.map(H);
      for (let i = 0; i < len; i++) {
        x += 1; if (rr() < 0.35) y += rr() < 0.5 ? -1 : 1;
        if (b.get(x, y) >>> 24) b.set(x, y, rr() < 0.12 ? C[2] : C[rr() < 0.5 ? 0 : 1]);
        if (rr() < 0.08 && (b.get(x, y - 1) >>> 24)) b.set(x, y - 1, C[1]);
      }
    };
    // A hanging lantern with flicker frames. Returns { frames, fps }.
    const lanternFrames = (glowR, scale = 1, order = [0, 1, 2, 3, 2, 1, 3, 0]) => {
      const S = glowR * 2 + 1, c = glowR;
      const base = [];
      for (let k = 0; k < 4; k++) {
        const b = A.buf(S, S);
        const g = [0.55, 0.7, 0.85, 0.62][k];
        A.glow(b, c, c + 1, glowR, '#4a2a18', g);
        A.glow(b, c, c + 1, glowR * 0.6, '#8a4a1c', g);
        if (scale >= 1) {
          b.rect(c - 2, c - 2, 5, 6, H(IRON[1]));
          b.rect(c - 1, c - 1, 3, 4, H(k === 2 ? AM[3] : AM[2]));
          b.set(c, c, H(AM[3]));
          b.rect(c - 2, c - 3, 5, 1, H(IRON[2]));
          b.set(c, c - 4, H(IRON[2]));
          b.rect(c - 1, c + 4, 3, 1, H(IRON[1]));
        } else {
          b.rect(c - 1, c, 2, 2, H(k === 2 ? AM[3] : AM[2]));
          b.set(c, c - 1, H(IRON[2]));
        }
        base.push(b);
      }
      return order.map((i) => base[i]);
    };
    const lantern = (x, y, p, glowR, scale, fpsSeed) => {
      const order = [[0, 1, 2, 3, 2, 1, 3, 0], [2, 3, 1, 0, 1, 2, 0, 3], [1, 0, 3, 2, 3, 0, 2, 1]][fpsSeed % 3];
      layers.push({ frames: lanternFrames(glowR, scale, order), fps: 5 + (fpsSeed % 3), x: x - glowR, y: y - glowR, parallax: p });
    };

    // =============================================================== L0: void
    const sky = A.sky(640, 360, [[0, '#040309'], [0.3, '#08071a'], [0.7, '#0f0c25'], [1, '#0a0a1d']]);
    A.glow(sky, 150, 230, 170, '#0b1230', 0.55);
    A.glow(sky, 500, 170, 190, '#120c2b', 0.55);
    A.glow(sky, 330, 320, 130, '#0b1426', 0.5);
    layers.push({ buf: sky, x: -320, y: -180, parallax: 0 });

    // ============================================== L1: far chamber (p 0.12)
    {
      const L = mk(0.12), b = L.b, { u, v } = L;
      const m = A.buf(b.w, b.h), mc = H('#ffffff');
      // far roof with stalactites
      for (let x = 0; x < b.w; x++) {
        const bot = v(20) + Math.round(A.fbm(x * 0.03, 1, 41, 3) * 40);
        m.rect(x, 0, 1, bot, mc);
      }
      for (let i = 0; i < 26; i++) {
        const x = Math.floor(rnd() * b.w), len = 14 + rnd() * 50, w = 3 + rnd() * 6;
        m.poly([[x - w, v(30)], [x + w, v(30)], [x + 0.5, v(30) + len + 20]], mc);
      }
      // far floor
      for (let x = 0; x < b.w; x++) {
        const top = v(268) - Math.round(A.fbm(x * 0.025, 3, 43, 3) * 50);
        m.rect(x, top, 1, b.h - top, mc);
      }
      for (let i = 0; i < 18; i++) {
        const x = Math.floor(rnd() * b.w), len = 20 + rnd() * 50, w = 4 + rnd() * 7;
        m.poly([[x - w, v(270)], [x + w, v(270)], [x + 0.5, v(250) - len]], mc);
      }
      // great columns where stalactite met stalagmite
      for (const [sx, w] of [[70, 34], [250, 20], [455, 26], [590, 44]]) {
        for (let y = 0; y < b.h; y++) {
          const t = y / b.h;
          const ww = w * (0.45 + 0.55 * Math.pow(Math.abs(t - 0.52) * 2, 1.6)) + A.noise(y * 0.08, sx, 5) * 5;
          m.rect(u(sx) - ww / 2, y, ww, 1, mc);
        }
      }
      texRock(b, m, 0, 0, ['#09081a', '#0d0b20', '#110e27', '#151230', '#1b173c'], { seed: 3, strata: 14, top: '#1e1a40', top2: '#181534', freq: 0.05 });
      // dim far crystals glowing on the floor
      const far = [[120, 252, CY], [330, 258, VI], [520, 250, RO], [210, 262, CY], [612, 246, VI]];
      for (const [sx, sy, pal] of far) {
        halo(b, u(sx), v(sy) - 8, 30, mix(H(pal[1]), H(BG), 0.82), 0.6);
        cluster(b, u(sx), v(sy), 14 + rnd() * 10, dim(pal, 0.62), { n: 4, spread: 0.6 });
      }
      layers.push({ buf: b, x: L.E.x, y: L.E.y, parallax: L.p });
    }

    // ============================== L2: distant scaffolds and bridges (p 0.26)
    {
      const L = mk(0.26), b = L.b, { u, v } = L;
      const m = A.buf(b.w, b.h), mc = H('#ffffff');
      // left cliff, right cliff, a central spire, low ridge
      for (let x = 0; x < b.w; x++) {
        const sx = (x - u(0)) * (640 / (u(640) - u(0)));
        let top = Infinity;
        if (sx < 160) top = Math.min(top, v(150) + Math.round(A.fbm(x * 0.06, 0, 51, 3) * 10) + Math.max(0, sx - 140) * 2);
        if (sx > 470) top = Math.min(top, v(128) + Math.round(A.fbm(x * 0.06, 2, 52, 3) * 10) + Math.max(0, 490 - sx) * 2);
        const sp = Math.abs(sx - 236);
        if (sp < 14) top = Math.min(top, v(170) + sp * sp * 0.25);
        const sp2 = Math.abs(sx - 404);
        if (sp2 < 12) top = Math.min(top, v(160) + sp2 * sp2 * 0.3);
        top = Math.min(top, v(282) - Math.round(A.fbm(x * 0.03, 5, 53, 3) * 22));
        if (top < b.h) m.rect(x, top, 1, b.h - top, mc);
      }
      texRock(b, m, 0, 0, ['#0c0a1e', '#120f29', '#181433', '#1f1a40', '#27214f'], { seed: 7, strata: 11, top: '#3a3268', top2: '#2a2452' });
      A.shadeBelow(b, 0, v(190), b.w, v(300) - v(190), '#0c0a1e', 0, 0.8);
      const W = dim(WOOD, 0.35);
      // rope bridge with sag (catenary-ish)
      const bridge = (x0, y0, x1, y1, sag) => {
        let prev = null;
        for (let x = x0; x <= x1; x++) {
          const t = (x - x0) / (x1 - x0);
          const y = Math.round(y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * sag);
          b.set(x, y, W[2]); if (x % 3 === 0) b.set(x, y + 1, W[1]);
          const hy = Math.round(y - 7 + Math.sin(t * Math.PI) * -1);
          b.set(x, hy, W[1]);
          if (x % 6 === 0) b.line(x, hy, x, y, W[1]);
          prev = [x, y];
        }
        return prev;
      };
      bridge(u(150), v(150), u(232), v(172), 9);
      bridge(u(408), v(162), u(478), v(130), 8);
      // scaffold tower on the right cliff
      const scaff = (sx0, sx1, syTop, syBot) => {
        const x0 = u(sx0), x1 = u(sx1), y0 = v(syTop), y1 = v(syBot);
        for (const x of [x0, x1, Math.round((x0 + x1) / 2)]) b.rect(x, y0, 2, y1 - y0, W[1]);
        for (let y = y0; y < y1 - 4; y += 16) {
          b.rect(x0 - 2, y, x1 - x0 + 6, 2, W[2]);
          b.line(x0, y + 2, Math.round((x0 + x1) / 2), y + 16, W[0]);
          b.line(x1, y + 2, Math.round((x0 + x1) / 2), y + 16, W[0]);
        }
        // ladder
        for (let y = y0; y < y1; y += 3) b.rect(x1 + 4, y, 4, 1, W[1]);
        b.rect(x1 + 4, y0, 1, y1 - y0, W[2]); b.rect(x1 + 8, y0, 1, y1 - y0, W[2]);
        // roof
        b.poly([[x0 - 5, y0], [x1 + 7, y0], [Math.round((x0 + x1) / 2) + 1, y0 - 8]], W[1]);
      };
      scaff(520, 552, 62, 130);
      scaff(70, 94, 96, 152);
      // winch wheel and hanging bucket line
      b.ring(u(536), v(56), 4, W[2]);
      b.line(u(560), v(70), u(600), v(250), W[0]);
      // tiny miners' huts glow
      b.rect(u(24), v(138), 14, 12, W[1]); b.poly([[u(22), v(138)], [u(40), v(138)], [u(31), v(130)]], W[2]);
      b.rect(u(29), v(142), 3, 4, H('#e0a040'));
      b.rect(u(590), v(116), 16, 12, W[1]); b.poly([[u(588), v(116)], [u(608), v(116)], [u(598), v(107)]], W[2]);
      b.rect(u(595), v(120), 3, 4, H('#e0a040')); b.rect(u(600), v(120), 3, 4, H('#c08030'));
      // a few distant crystals
      cluster(b, u(300), v(262), 18, dim(CY, 0.45), { n: 4 });
      cluster(b, u(446), v(258), 22, dim(VI, 0.45), { n: 5 });
      cluster(b, u(170), v(270), 14, dim(RO, 0.45), { n: 3 });
      layers.push({ buf: b, x: L.E.x, y: L.E.y, parallax: L.p });
      // lanterns on the scaffolds and bridges (flicker)
      const lx = (sx) => L.E.x + u(sx), lyy = (sy) => L.E.y + v(sy);
      for (const [sx, sy, i] of [[150, 146, 0], [232, 166, 1], [478, 126, 2], [536, 78, 0], [552, 110, 1], [82, 112, 2], [408, 157, 1]]) {
        lantern(lx(sx), lyy(sy), L.p, 6, 0, i);
      }
    }

    // ===================== L3: giant crystals over the underground lake (p 0.42)
    {
      const L = mk(0.42), b = L.b, { u, v } = L;
      const WL = v(296); // waterline
      const m = A.buf(b.w, b.h), mc = H('#ffffff');
      for (let x = 0; x < b.w; x++) {
        const sx = (x - u(0)) * (640 / (u(640) - u(0)));
        let top = Infinity;
        if (sx < 215) top = v(250) + Math.round(A.fbm(x * 0.05, 0, 61, 3) * 18 - 9) + Math.round(Math.max(0, sx - 150) * 0.9);
        if (sx > 420) top = Math.min(top, v(246) + Math.round(A.fbm(x * 0.05, 2, 62, 3) * 18 - 9) + Math.round(Math.max(0, 490 - sx) * 0.9));
        if (top < WL) m.rect(x, top, 1, WL - top, mc);
      }
      texRock(b, m, 0, 0, ['#0e0c20', '#15122c', '#1d1939', '#262048', '#302a5a'], { seed: 11, strata: 10, top: '#4a4282', top2: '#352e64' });
      A.shadeBelow(b, 0, v(262), b.w, WL - v(262), '#0e0c20', 0, 0.6);
      // halos behind the giants
      halo(b, u(84), v(170), 110, '#0f2236', 0.55);
      halo(b, u(84), v(170), 60, '#14304a', 0.5);
      halo(b, u(566), v(180), 110, '#1a1236', 0.55);
      halo(b, u(566), v(180), 60, '#24184a', 0.5);
      halo(b, u(476), v(230), 50, '#2a1030', 0.5);
      // the giants
      const CYb = dim(CY, 0.18), VIb = dim(VI, 0.18), ROb = dim(RO, 0.2);
      const rr = A.rnd;
      cluster(b, u(84), v(256), 175, CYb, { n: 7, spread: 0.55, wide: 0.2, rr });
      cluster(b, u(30), v(262), 60, CYb, { n: 4, spread: 0.5, dir: -0.4, rr });
      cluster(b, u(168), v(262), 64, ROb, { n: 4, spread: 0.6, dir: 0.25, rr });
      cluster(b, u(568), v(252), 160, VIb, { n: 7, spread: 0.6, wide: 0.22, rr });
      cluster(b, u(478), v(262), 76, ROb, { n: 5, spread: 0.6, dir: -0.2, rr });
      cluster(b, u(630), v(262), 58, CYb, { n: 4, spread: 0.5, dir: 0.35, rr });
      // coloured light on the rock around them
      light(b, u(84), v(250), 120, CY[1], 1, 0.35);
      light(b, u(168), v(262), 60, RO[1], 1, 0.35);
      light(b, u(568), v(250), 120, VI[1], 1, 0.35);
      light(b, u(478), v(262), 60, RO[1], 1, 0.35);
      light(b, u(630), v(262), 60, CY[1], 1, 0.3);
      // glints on rock
      A.speckle(b, 0, v(240), b.w, WL - v(240), '#6a8ad8', 0.003, rnd);
      const above = b.clone();
      layers.push({ buf: b, x: L.E.x, y: L.E.y, parallax: L.p });

      // ---- the lake: reflections that ripple (frames) -----------------------
      const LH = b.h - WL;
      const frames = [];
      const w0 = H('#070816'), w1 = H('#0a1228'), w2 = H('#0f1c38');
      for (let k = 0; k < 4; k++) {
        const lb = A.buf(b.w, LH);
        for (let d = 0; d < LH; d++) {
          const t = d / LH;
          for (let x = 0; x < b.w; x++) {
            const wv = Math.sin(d * 0.55 + k * Math.PI / 2 + x * 0.02) * Math.min(2.5, 0.5 + d * 0.08);
            const sx = Math.round(x + wv);
            const sy = WL - 1 - Math.round(d * 1.15);
            const src = sy >= 0 ? above.get(sx, sy) : 0;
            let c = t + bay(x, d) * 0.35 > 0.55 ? w0 : (t + bay(x, d) * 0.3 > 0.22 ? w1 : w2);
            if ((src >>> 24) && !(d % 3 === 2 && ((x + k * 3) >> 2) % 2 === 0)) c = mix(src, c, 0.45 + t * 0.4);
            lb.px[d * b.w + x] = c;
          }
        }
        // shimmer dashes
        for (let i = 0; i < b.w * LH * 0.004; i++) {
          const x = Math.floor(h01(i * 3 + k * 7919, 17) * b.w), d = Math.floor(h01(i * 5, 23 + k) * LH);
          const c = h01(i, 99) < 0.5 ? '#2f6f9a' : '#4a3a8a';
          lb.rect(x, d, 2 + Math.floor(h01(i, 7) * 4), 1, H(c));
        }
        for (let x = 0; x < b.w; x++) if ((x + k * 2) % 7 < 4) lb.set(x, 0, H('#2a4c74'));
        frames.push(lb);
      }
      layers.push({ frames, fps: 4, x: L.E.x, y: L.E.y + WL, parallax: L.p });
    }

    // ================================== L4: giant glowing mushrooms (p 0.62)
    {
      const L = mk(0.62), b = L.b, { u, v } = L;
      const m = A.buf(b.w, b.h), mc = H('#ffffff');
      for (let x = 0; x < b.w; x++) {
        const sx = (x - u(0)) * (640 / (u(640) - u(0)));
        let top = Infinity;
        if (sx < 118) top = v(222) + Math.round(A.fbm(x * 0.07, 0, 71, 3) * 14) + Math.round(Math.max(0, sx - 70) * 1.6);
        if (sx > 528) top = Math.min(top, v(214) + Math.round(A.fbm(x * 0.07, 2, 72, 3) * 14) + Math.round(Math.max(0, 576 - sx) * 1.6));
        if (top < b.h) m.rect(x, top, 1, b.h - top, mc);
      }
      texRock(b, m, 0, 0, ['#0f0d22', '#17142f', '#1f1b3e', '#29234e', '#342d62'], { seed: 13, strata: 9, top: '#544b92', top2: '#3c3570' });
      A.shadeBelow(b, 0, v(240), b.w, v(360) - v(240), '#0f0d22', 0, 0.9);
      const shroom = (sx, syBase, syCap, rx, ry, capPal, spot, gill, lean) => {
        const x0 = u(sx), yb = v(syBase), yc = v(syCap);
        // stem
        for (let y = yc; y <= yb; y++) {
          const t = (y - yc) / (yb - yc);
          const cx = x0 + Math.sin(t * Math.PI) * lean;
          const w = rx * 0.16 + t * t * rx * 0.12;
          for (let x = Math.round(cx - w); x <= Math.round(cx + w); x++) {
            const f = (x - (cx - w)) / (2 * w);
            b.set(x, y, H(f < 0.25 ? '#6e6aa0' : f < 0.7 ? '#4a4678' : '#2c2950'));
          }
          if (y % 5 === 0) b.set(Math.round(cx - w * 0.2), y, H('#8e8ac0'));
        }
        // skirt ring
        b.ellipse(x0 + Math.sin(0.3 * Math.PI) * lean, yc + (yb - yc) * 0.25, rx * 0.25, 2, H('#7a76ae'));
        // gills (glowing underside)
        b.ellipse(x0, yc, rx, ry * 0.35, H(gill[0]));
        for (let i = -rx; i <= rx; i += 3) b.line(x0, yc + 1, x0 + i, yc + Math.round(ry * 0.25), H(gill[1]));
        // cap dome
        for (let y = -ry; y <= 0; y++) {
          const hw = rx * Math.sqrt(1 - (y / ry) * (y / ry));
          for (let x = Math.round(-hw); x <= Math.round(hw); x++) {
            const sh = x / rx - y / ry * 0.4;
            let c = capPal[1];
            if (sh < -0.35) c = capPal[2]; else if (sh > 0.55 || y > -2) c = capPal[0];
            if (y === Math.round(-ry) || (y < 0 && Math.abs(Math.abs(x) - hw) < 1)) c = capPal[0];
            b.set(x0 + x, yc + y, H(c));
          }
        }
        b.rect(x0 - rx, yc, rx * 2 + 1, 1, H(gill[1]));
        // glowing spots
        for (let i = 0; i < rx * 0.45; i++) {
          const a = rnd() * Math.PI, r = 0.35 + rnd() * 0.55;
          const px = Math.round(x0 + Math.cos(a) * rx * r), py = Math.round(yc - Math.sin(a) * ry * r) - 1;
          b.set(px, py, H(spot[0])); if (rnd() < 0.5) { b.set(px + 1, py, H(spot[1])); b.set(px, py + 1, H(spot[1])); }
        }
        light(b, x0, yc + ry, rx * 1.6, gill[1], 1.1, 0.35);
        halo(b, x0, yc, rx * 1.5, mix(H(gill[1]), H(BG), 0.82), 0.6);
      };
      shroom(40, 236, 118, 46, 20, ['#0b2f3c', '#12505e', '#1f7a84'], ['#8ff8e8', '#3cc8c0'], ['#2aa0b0', '#7ff8ff'], 6);
      shroom(100, 246, 176, 20, 10, ['#2a1650', '#4a2a80', '#6a48b0'], ['#f0a8ff', '#a476ee'], ['#7040c0', '#c8a0ff'], -3);
      shroom(14, 250, 196, 14, 7, ['#2a1650', '#4a2a80', '#6a48b0'], ['#f0a8ff', '#a476ee'], ['#7040c0', '#c8a0ff'], 2);
      shroom(604, 230, 104, 52, 22, ['#2a1650', '#4a2a80', '#6a48b0'], ['#ffc0e8', '#f07ab4'], ['#9040b0', '#e8a8ff'], -7);
      shroom(548, 236, 168, 22, 10, ['#0b2f3c', '#12505e', '#1f7a84'], ['#8ff8e8', '#3cc8c0'], ['#2aa0b0', '#7ff8ff'], 3);
      // small crystals on the outcrops
      cluster(b, u(76), v(226), 16, dim(CY, 0.1), { n: 4 });
      cluster(b, u(578), v(218), 18, dim(RO, 0.1), { n: 4 });
      layers.push({ buf: b, x: L.E.x, y: L.E.y, parallax: L.p });
    }

    // ========================== L5: near roof, side walls, ore veins (p 0.84)
    {
      const L = mk(0.84), b = L.b, { u, v } = L;
      const m = A.buf(b.w, b.h), mc = H('#ffffff');
      const stal = [];
      for (let x = 0; x < b.w; x++) {
        const sx = (x - u(0)) * (640 / (u(640) - u(0)));
        // roof
        const bot = v(10) + Math.round(A.fbm(x * 0.04, 1, 81, 3) * 26) + Math.round(Math.max(0, 1 - Math.abs(sx - 320) / 200) * -6);
        m.rect(x, 0, 1, Math.max(0, bot), mc);
        // side walls
        if (sx < 24) { const r = v(40) + Math.round(A.fbm(0, x * 0.02, 82, 2) * 10); m.rect(x, 0, 1, b.h, mc); void r; }
        if (sx > 618) m.rect(x, 0, 1, b.h, mc);
      }
      // wall edges wobble
      for (let y = 0; y < b.h; y++) {
        const el = u(24) + Math.round((A.fbm(y * 0.03, 0, 83, 3) - 0.5) * 30);
        const er = u(618) + Math.round((A.fbm(y * 0.03, 4, 84, 3) - 0.5) * 30);
        m.rect(0, y, Math.max(0, el), 1, mc);
        m.rect(er, y, b.w - er, 1, mc);
        if (el < u(24)) m.rect(el, y, u(24) - el, 1, 0);
        if (er > u(618)) m.rect(u(618), y, er - u(618), 1, 0);
      }
      // stalactites
      for (const [sx, len, w] of [[40, 70, 9], [78, 40, 6], [118, 96, 10], [160, 38, 5], [196, 60, 7], [228, 26, 4],
        [408, 34, 5], [440, 72, 8], [486, 44, 6], [520, 100, 11], [566, 52, 7], [600, 78, 9]]) {
        const x = u(sx), y0 = v(14);
        m.poly([[x - w, y0], [x + w, y0], [x + w * 0.35, y0 + len * 0.6], [x + 0.5, y0 + len]], mc);
        stal.push([x, y0 + len]);
      }
      texRock(b, m, 0, 0, ['#0a0918', '#110e24', '#181431', '#201b40', '#2a2452', '#3a3270'], { seed: 17, strata: 8, top: '#2a2452', top2: '#201b40', rim: '#2a3a70' });
      // ore veins + glitter
      for (let i = 0; i < 18; i++) {
        const left = i % 2 === 0;
        const x = left ? Math.floor(rnd() * u(30)) : u(612) + Math.floor(rnd() * (b.w - u(612)));
        vein(b, x - 30, Math.floor(rnd() * b.h), 60, i % 3 === 0 ? VI : i % 3 === 1 ? CY : RO);
      }
      for (let i = 0; i < 10; i++) vein(b, Math.floor(rnd() * b.w), Math.floor(rnd() * v(26)), 50, i % 2 ? CY : VI);
      A.speckle(b, 0, 0, b.w, b.h, CY[2], 0.0016, rnd);
      A.speckle(b, 0, 0, b.w, b.h, VI[2], 0.0012, rnd);
      A.speckle(b, 0, 0, b.w, b.h, RO[2], 0.0008, rnd);
      // glow-worm threads hanging from the roof
      for (let i = 0; i < 34; i++) {
        const sx = 30 + rnd() * 580;
        if (sx > 250 && sx < 390) continue;
        const x = u(sx);
        let y = 0; while (y < b.h && (m.get(x, y) >>> 24)) y++;
        const len = 8 + Math.floor(rnd() * 46);
        for (let k = 0; k < len; k++) {
          if (k % 4 === 0) b.set(x, y + k, H(k % 8 === 0 ? '#9ff8ff' : '#3cc8e8'));
          else if (rnd() < 0.5) b.set(x, y + k, H('#123a52'));
        }
        b.set(x, y + len, H('#c2f8ff'));
      }
      // drips frozen as tiny highlights at stalactite tips
      for (const [x, y] of stal) { b.set(x, y + 1, H('#7fd8ff')); }
      // wall crystals
      cluster(b, u(18), v(250), 30, CY, { n: 5, dir: 0.9, spread: 0.6 });
      cluster(b, u(626), v(150), 26, VI, { n: 4, dir: -1.0, spread: 0.6 });
      cluster(b, u(620), v(300), 22, RO, { n: 4, dir: -0.8, spread: 0.6 });
      light(b, u(18), v(250), 50, CY[1], 1, 0.4);
      light(b, u(626), v(150), 46, VI[1], 1, 0.4);
      light(b, u(620), v(300), 40, RO[1], 1, 0.4);
      layers.push({ buf: b, x: L.E.x, y: L.E.y, parallax: L.p });
      // roof lanterns are mining lamps on the wall scaffolds
      lantern(L.E.x + u(30), L.E.y + v(120), L.p, 9, 1, 1);
      lantern(L.E.x + u(612), L.E.y + v(96), L.p, 9, 1, 2);
    }

    // ============================================ playfield: lift scaffold
    {
      const X0 = 176, Y0 = -196, b = A.buf(90, 430);
      const W = WOOD.map(H), I = IRON.map(H);
      const post = (x) => {
        b.rect(x - X0, -170 - Y0, 4, b.h, W[1]);
        b.rect(x - X0, -170 - Y0, 1, b.h, W[2]);
        b.rect(x - X0 + 3, -170 - Y0, 1, b.h, W[0]);
        for (let y = -160; y < 240; y += 23) b.set(x - X0 + 1, y - Y0, W[3]);
      };
      // X bracing between the posts (behind the cage)
      for (let y = -150; y < 240; y += 46) {
        b.line(188 - X0, y - Y0, 252 - X0, y + 46 - Y0, W[0], 2);
        b.line(252 - X0, y - Y0, 188 - X0, y + 46 - Y0, W[0], 2);
        b.rect(186 - X0, y - Y0, 70, 2, W[1]);
        b.rect(186 - X0, y - Y0, 70, 1, W[2]);
      }
      post(184); post(254);
      // guide rails for the cage
      b.rect(190 - X0, -170 - Y0, 1, b.h, I[1]);
      b.rect(238 - X0, -170 - Y0, 1, b.h, I[1]);
      // headframe cap and sheave bracket
      b.rect(180 - X0, -172 - Y0, 82, 5, W[1]);
      b.rect(180 - X0, -172 - Y0, 82, 1, W[3]);
      b.rect(180 - X0, -168 - Y0, 82, 1, W[0]);
      b.poly([[222 - X0, -172 - Y0], [238 - X0, -172 - Y0], [230 - X0, -180 - Y0]], I[1]);
      b.line(184 - X0, -167 - Y0, 230 - X0, -178 - Y0, W[1], 2);
      b.line(258 - X0, -167 - Y0, 230 - X0, -178 - Y0, W[1], 2);
      // depth: darken toward the abyss
      A.shadeBelow(b, 0, 40 - Y0, b.w, b.h - (40 - Y0), '#0a0816', 0, 0.85);
      layers.push({ buf: b, x: X0, y: Y0, parallax: 1 });
      lantern(184, -132, 1, 12, 1, 0);
    }

    // ============================================ playfield: main shelf
    {
      const OX = SHELF.x, OY = 0, b = A.buf(SHELF.w, 124);
      const m = A.buf(b.w, b.h), mc = H('#ffffff');
      for (const r of [SHELF, ROOT1, ROOT2]) m.rect(r.x - OX, r.y - OY, r.w, r.h, mc);
      texRock(b, m, 0, 0, ROCK, { seed: 5, strata: 8, top: '#b4adf0', top2: '#7a72c0', rim: '#24506e', base: 2 });
      // top plane: a bright walkable band
      for (let x = 0; x < b.w; x++) {
        b.set(x, 1, H('#7a72c0'));
        b.set(x, 2, H((x + Math.floor(A.noise(x * 0.3, 0, 9) * 3)) % 9 === 0 ? '#3a3268' : '#5a52a0'));
        b.set(x, 3, H(bay(x, 3) < 0.5 ? '#3a3268' : '#4d4588'));
      }
      // tier lips: lit edge on the top of each lower step (the step's face, under the overhang)
      for (const r of [ROOT1, ROOT2]) {
        for (let x = r.x - OX; x < r.x - OX + r.w; x++) b.set(x, r.y - OY, H(ROCK[0]));
        for (let x = r.x - OX; x < r.x - OX + r.w; x++) if (bay(x, 1) < 0.5) b.set(x, r.y - OY + 1, H(ROCK[1]));
      }
      // undersides of each step catch cyan lake light
      for (const r of [SHELF, ROOT1, ROOT2]) {
        const y = r.y + r.h - 1 - OY;
        for (let x = r.x - OX; x < r.x - OX + r.w; x++) {
          if (!(m.get(x, y + 1) >>> 24)) { b.set(x, y, H('#2a6488')); if (bay(x, y) < 0.5) b.set(x, y - 1, H('#1c3e5c')); }
        }
      }
      // embedded crystals in the faces
      const emb = [[-131, 30, CY, 12, -0.5], [-60, 22, VI, 9, 0.4], [99, 20, RO, 10, 0.5], [138, 30, CY, 8, -0.3],
        [-44, 64, VI, 12, -0.2], [52, 100, CY, 13, 0.3], [20, 66, RO, 8, -0.6], [-96, 58, CY, 9, 0.5], [-10, 108, VI, 9, 0]];
      for (const [x, y, pal, s, dir] of emb) {
        light(b, x - OX, y - OY - 4, s * 2.2, pal[1], 1, 0.45);
        cluster(b, x - OX, y - OY, s, pal, { n: 3, dir, spread: 0.55 });
      }
      // ore veins and glitter
      for (let i = 0; i < 14; i++) vein(b, Math.floor(rnd() * b.w) - 30, 8 + Math.floor(rnd() * 110), 30 + Math.floor(rnd() * 40), [VI, CY, RO][i % 3].slice(1));
      A.speckle(b, 0, 6, b.w, 118, CY[2], 0.002, rnd);
      A.speckle(b, 0, 6, b.w, 118, VI[2], 0.0015, rnd);
      // bioluminescent lichen on the top edge, with fringes down the face
      for (let x = 0; x < b.w; x++) {
        const n = A.fbm(x * 0.05, 0, 31, 3);
        if (n > 0.57) {
          b.set(x, 0, H(n > 0.63 ? '#9ff8e0' : '#5fe0c8'));
          b.set(x, 1, H('#2b9a92'));
          if (A.noise(x * 0.7, 2, 32) > 0.62) { const len = 2 + Math.floor(A.noise(x, 3, 33) * 6); for (let k = 2; k < 2 + len; k++) b.set(x, k, H(k === 1 + len ? '#5fe0c8' : '#1f6e70')); }
        }
      }
      // carved survey marks near the left edge (invented miners' glyphs)
      const gx = 18, gy = 14, gc = H('#c08a3a'), gd = H('#5a3a1a');
      const glyphs = [[[0, 0, 0, 5], [0, 0, 3, 0], [0, 3, 2, 3]], [[1, 0, 1, 5], [0, 5, 3, 5], [3, 1, 3, 3]], [[0, 0, 3, 5], [3, 0, 0, 5]], [[0, 2, 3, 2], [1, 0, 1, 5], [3, 0, 3, 5]]];
      glyphs.forEach((g, i) => { for (const [a, c1, d, e] of g) { b.line(gx + i * 6 + a + 1, gy + c1 + 1, gx + i * 6 + d + 1, gy + e + 1, gd); b.line(gx + i * 6 + a, gy + c1, gx + i * 6 + d, gy + e, gc); } });
      // chain bolts for the hanging lanterns under the shelf
      for (const [x, y] of [[-100, 76], [144, 40]]) b.set(x - OX, y - 1 - OY, H(IRON[2]));
      layers.push({ buf: b, x: OX, y: OY, parallax: 1 });
      // hanging lanterns under the shelf
      const chainL = A.buf(1, 16); for (let k = 0; k < 16; k++) chainL.set(0, k, H(k % 2 ? IRON[1] : IRON[2]));
      layers.push({ buf: chainL, x: -100, y: 76, parallax: 1 });
      layers.push({ buf: chainL, x: 144, y: 40, parallax: 1 });
      lantern(-100, 96, 1, 14, 1, 2);
      lantern(144, 60, 1, 14, 1, 1);
    }

    // ============================================ playfield: ceiling rock mass
    {
      const b = A.buf(CEIL.w, CEIL.h);
      const m = A.buf(b.w, b.h).clear(H('#ffffff'));
      texRock(b, m, 0, 0, ROCK, { seed: 9, strata: 9, top: ROCK[2], top2: ROCK[2], rim: '#8a62d8', base: 2 });
      // side rims lit from the crystals in the room
      for (let y = 0; y < b.h; y++) {
        if (bay(0, y) < 0.7) b.set(0, y, H('#3a3268'));
        b.set(b.w - 1, y, H(ROCK[0]));
      }
      // underside: violet light from the geode, cyan bounce beneath
      for (let x = 0; x < b.w; x++) {
        b.set(x, b.h - 1, H(x % 11 === 3 ? '#c8a0ff' : '#8a62d8'));
        b.set(x, b.h - 2, H(bay(x, 1) < 0.6 ? '#4a3290' : ROCK[3]));
        if (bay(x, 2) < 0.3) b.set(x, b.h - 3, H('#352a70'));
      }
      // fade upward into the dark roof
      for (let y = 0; y < 90; y++) for (let x = 0; x < b.w; x++) {
        if ((1 - y / 90) * 1.1 > bay(x, y)) b.set(x, y, H(y < 40 ? '#0a0918' : ROCK[0]));
      }
      // the geode: a cracked-open crystal cavity in the rock face
      const gx = 60, gy = 128, grx = 30, gry = 17;
      b.ellipse(gx, gy, grx + 3, gry + 3, H(ROCK[4]));
      b.ellipse(gx, gy, grx + 1, gry + 1, H('#6a5aa8'));
      b.ellipse(gx, gy, grx, gry, H('#1a0e3a'));
      halo(b, gx, gy, grx, '#2a1660', 1);
      // crystals growing inward from the rim
      const rrr = A.rnd;
      for (let i = 0; i < 22; i++) {
        const a = (i / 22) * Math.PI * 2 + rrr() * 0.2;
        const px = gx + Math.cos(a) * grx * 0.95, py = gy + Math.sin(a) * gry * 0.95;
        const ang = Math.atan2(Math.cos(a) * -1, Math.sin(a) * 1) ;
        // direction toward the centre: vector (-cos a, -sin a); shard() wants angle from vertical (up)
        const dir = Math.atan2(-Math.cos(a), Math.sin(a));
        void ang;
        const pal = i % 5 === 0 ? RO : VI;
        shard(b, px, py, 8 + rrr() * 9, 3 + rrr() * 3, dir, pal);
      }
      cluster(b, gx - 2, gy + 6, 13, CY, { n: 4, spread: 0.5, rr: rrr });
      b.set(gx - 3, gy - 6, H('#ffffff'));
      light(b, gx, gy, 52, VI[2], 1, 0.3);
      // crack lines radiating from the geode
      for (const [dx, dy] of [[-1, -1.4], [1.3, -0.9], [-1.5, 0.5], [1.1, 1]]) {
        let x = gx + dx * grx, y = gy + dy * gry;
        for (let k = 0; k < 16; k++) { x += dx * 1.2 + (rrr() - 0.5); y += dy * 0.8 + (rrr() - 0.5); b.set(Math.round(x), Math.round(y), H(ROCK[0])); }
      }
      // smaller clusters in the face
      cluster(b, 18, 172, 10, RO, { n: 3, dir: 0.4, rr: rrr });
      cluster(b, 104, 166, 9, CY, { n: 3, dir: -0.5, rr: rrr });
      for (let i = 0; i < 5; i++) vein(b, Math.floor(rrr() * 80) - 20, 92 + Math.floor(rrr() * 80), 50, [VI, CY][i % 2].slice(1), rrr);
      A.speckle(b, 0, 90, b.w, 90, VI[2], 0.004, rrr);
      layers.push({ buf: b, x: CEIL.x, y: CEIL.y, parallax: 1 });
    }

    // ============================== playfield props on the shelf (behind fighters)
    {
      const OX = -170, OY = -48, b = A.buf(340, 48);
      const Y = (y) => y - OY, X = (x) => x - OX;
      const rr = A.rnd;
      // crystal clusters standing on the floor
      const props = [[-150, CY, 28, 6], [-86, VI, 13, 4], [30, RO, 11, 3], [118, VI, 24, 5], [151, CY, 14, 4]];
      for (const [x, pal, s, n] of props) {
        halo(b, X(x), Y(-s * 0.5), s * 1.3, mix(H(pal[1]), H(BG), 0.7), 0.7);
        cluster(b, X(x), Y(0), s, pal, { n, spread: 0.6, rr });
        // base rubble
        for (let k = -4; k <= 4; k++) if (rr() < 0.6) b.set(X(x + k), Y(-1), H(ROCK[4]));
      }
      // small glowing mushrooms
      const mini = (x, h, r, cap, glow) => {
        b.rect(X(x), Y(-h), 1, h, H('#8e8ac0'));
        b.ellipse(X(x), Y(-h), r, Math.max(1, r * 0.55), H(cap));
        b.rect(X(x) - r + 1, Y(-h) + 1, 2 * r - 1, 1, H(glow));
        b.set(X(x) - 1, Y(-h) - 1, H(glow));
      };
      mini(-124, 5, 3, '#12505e', '#7ff8ff'); mini(-120, 3, 2, '#12505e', '#7ff8ff'); mini(-117, 6, 3, '#4a2a80', '#c8a0ff');
      mini(92, 4, 3, '#4a2a80', '#e8a8ff'); mini(96, 6, 3, '#12505e', '#7ff8ff');
      // miners' signpost with painted glyph board
      const sx = -62;
      b.rect(X(sx), Y(-30), 2, 30, H(WOOD[2])); b.rect(X(sx) + 1, Y(-30), 1, 30, H(WOOD[1]));
      b.rect(X(sx) - 12, Y(-30), 26, 11, H(WOOD[1]));
      b.rect(X(sx) - 12, Y(-30), 26, 1, H(WOOD[3]));
      b.rect(X(sx) - 12, Y(-20), 26, 1, H(WOOD[0]));
      b.rect(X(sx) - 11, Y(-25), 24, 1, H(WOOD[0]));
      const pc = H(AM[2]);
      // invented glyphs: arrow + "pick" mark + three dots
      b.line(X(sx) - 9, Y(-27), X(sx) - 4, Y(-27), pc); b.line(X(sx) - 6, Y(-29), X(sx) - 4, Y(-27), pc); b.line(X(sx) - 6, Y(-25), X(sx) - 4, Y(-27), pc);
      b.line(X(sx) - 1, Y(-28), X(sx) + 3, Y(-24), pc); b.line(X(sx) - 1, Y(-24), X(sx) + 2, Y(-28), pc);
      b.set(X(sx) + 6, Y(-26), pc); b.set(X(sx) + 8, Y(-26), pc); b.set(X(sx) + 10, Y(-26), pc);
      b.rect(X(sx) - 10, Y(-23), 3, 2, H(CY[2])); b.rect(X(sx) - 5, Y(-23), 7, 1, pc); b.rect(X(sx) + 4, Y(-23), 6, 1, pc);
      // crate + pickaxe + ore bucket near the lift end
      const cx = 56;
      b.rect(X(cx), Y(-12), 14, 12, H(WOOD[1])); b.frame(X(cx), Y(-12), 14, 12, H(WOOD[0]));
      b.rect(X(cx) + 1, Y(-11), 12, 1, H(WOOD[3])); b.line(X(cx) + 1, Y(-11), X(cx) + 12, Y(-2), H(WOOD[2]));
      b.line(X(cx) + 16, Y(-1), X(cx) + 22, Y(-16), H(WOOD[2]));
      b.line(X(cx) + 18, Y(-18), X(cx) + 26, Y(-14), H(IRON[3])); b.set(X(cx) + 18, Y(-17), H(IRON[2]));
      b.rect(X(cx) - 8, Y(-6), 6, 6, H(IRON[1])); b.rect(X(cx) - 8, Y(-6), 6, 1, H(IRON[2]));
      b.set(X(cx) - 7, Y(-7), H(VI[2])); b.set(X(cx) - 5, Y(-7), H(CY[2])); b.set(X(cx) - 6, Y(-8), H(RO[2]));
      // lamp post at the lift landing
      b.rect(X(160), Y(-40), 2, 40, H(WOOD[1])); b.rect(X(160), Y(-40), 1, 40, H(WOOD[2]));
      b.rect(X(156), Y(-40), 10, 2, H(WOOD[2]));
      b.set(X(164), Y(-38), H(IRON[2]));
      layers.push({ buf: b, x: OX, y: OY, parallax: 1 });
      lantern(164, -31, 1, 12, 1, 0);
    }

    // ============================================ floating crystal slabs
    const slab = (w, pal) => {
      const b = A.buf(w + 4, 30);
      const c = pal.map(H);
      // underside crystal growth (inverted cluster)
      const rr = A.rnd;
      cluster(b, 2 + w / 2, 6, 22, pal, { n: 6, spread: 0.75, dir: Math.PI, rr, wide: 0.28 });
      cluster(b, 2 + w * 0.22, 6, 11, pal, { n: 3, spread: 0.5, dir: Math.PI + 0.3, rr });
      cluster(b, 2 + w * 0.8, 6, 12, pal, { n: 3, spread: 0.5, dir: Math.PI - 0.3, rr });
      // the slab itself
      b.rect(2, 0, w, 7, c[1]);
      for (let x = 2; x < w + 2; x++) {
        const f = (x * 5) % 17;
        if (f < 5) b.rect(x, 2, 1, 4, c[2]); else if (f > 12) b.rect(x, 2, 1, 4, c[0]);
      }
      b.rect(2, 0, w, 1, H('#ffffff'));
      b.rect(2, 1, w, 1, c[3]);
      b.rect(2, 6, w, 1, c[0]);
      b.rect(2, 0, 1, 7, c[2]); b.rect(w + 1, 0, 1, 7, c[0]);
      b.rect(3, 2, 1, 1, c[3]); b.rect(w - 4, 3, 2, 1, c[3]);
      return b;
    };
    layers.push({ buf: slab(SLAB.w, CY), x: SLAB.lx - 2, y: SLAB.y, parallax: 1, follow: 'slabL' });
    layers.push({ buf: slab(SLAB.w, RO), x: SLAB.rx - 2, y: SLAB.y, parallax: 1, follow: 'slabR' });
    layers.push({ buf: slab(TOP.w, VI), x: TOP.x - 2, y: TOP.y, parallax: 1, follow: 'top' });

    // ============================================ mine lift cage
    {
      const b = A.buf(48, 32), W = WOOD.map(H), I = IRON.map(H);
      const dy = 22; // deck top row in the buffer
      // bail
      b.line(3, dy, 22, 2, I[2]); b.line(44, dy, 23, 2, I[2]);
      b.line(4, dy, 22, 3, I[1]); b.line(43, dy, 23, 3, I[1]);
      b.rect(21, 0, 4, 3, I[2]); b.set(22, 1, 0); b.set(23, 1, 0);
      // corner posts
      b.rect(2, dy - 10, 2, 10, I[1]); b.rect(44, dy - 10, 2, 10, I[1]);
      b.rect(2, dy - 10, 44, 1, I[2]);
      // deck
      b.rect(2, dy, 44, 6, W[2]);
      for (let x = 2; x < 46; x += 7) b.rect(x, dy + 1, 1, 4, W[1]);
      b.rect(2, dy, 44, 1, H('#d0a070'));
      b.rect(2, dy + 5, 44, 2, I[1]); b.rect(2, dy + 5, 44, 1, I[2]);
      for (let x = 4; x < 46; x += 8) b.set(x, dy + 5, I[3]);
      b.rect(6, dy + 7, 36, 2, I[0]);
      // small lamp hanging on the cage
      b.rect(5, dy - 8, 3, 4, H(AM[2])); b.set(6, dy - 7, H(AM[3])); b.rect(5, dy - 9, 3, 1, I[2]);
      layers.push({ buf: b, x: LIFT.x - 2, y: LIFT.top - dy, parallax: 1, follow: 'lift' });
    }

    // ============================================ sprites
    {
      // sheave wheel, 6 frames over a quarter turn (4 spokes)
      const frames = [];
      for (let k = 0; k < 6; k++) {
        const b = A.buf(36, 36), c = 18, r = SHEAVE.r;
        b.disc(c, c, r + 1, H(IRON[0]));
        b.disc(c, c, r, H(IRON[1]));
        b.disc(c, c, r - 3, 0);
        b.ring(c, c, r - 1, H(IRON[2]));
        for (let s = 0; s < 4; s++) {
          const a = (s / 4) * Math.PI * 2 + (k / 6) * (Math.PI / 2);
          b.line(c, c, c + Math.cos(a) * (r - 2), c + Math.sin(a) * (r - 2), H(IRON[2]), 2);
        }
        b.disc(c, c, 3, H(IRON[2])); b.set(c - 1, c - 1, H(IRON[3]));
        b.set(c - r + 2, c - r + 6, H(IRON[3]));
        frames.push(b);
      }
      sprites.sheave = { frames, fps: 1 };
      const cw = A.buf(10, 18);
      cw.rect(0, 2, 10, 16, H(IRON[1])); cw.rect(0, 2, 10, 1, H(IRON[2])); cw.rect(0, 17, 10, 1, H(IRON[0]));
      cw.rect(1, 6, 8, 1, H(IRON[0])); cw.rect(1, 11, 8, 1, H(IRON[0])); cw.rect(4, 0, 2, 2, H(IRON[2]));
      cw.rect(1, 3, 1, 13, H(IRON[3]));
      sprites.cw = cw;
      // twinkle star (5 frames)
      const tw = [];
      for (const s of [1, 2, 3, 2, 1]) {
        const b = A.buf(7, 7);
        b.set(3, 3, H('#ffffff'));
        for (let k = 1; k <= s; k++) { const c = H(k === s ? '#9fe6ff' : '#e8fbff'); b.set(3 - k, 3, c); b.set(3 + k, 3, c); b.set(3, 3 - k, c); b.set(3, 3 + k, c); }
        tw.push(b);
      }
      sprites.twinkle = { frames: tw, fps: 15 };
    }

    // ============================================ foreground
    {
      // dark stalagmites in the bottom corners, a glowing crystal cluster bottom-left
      const b = A.buf(220, 120);
      const m = A.buf(b.w, b.h), mc = H('#ffffff');
      for (const [x, w, hgt] of [[18, 26, 100], [58, 18, 64], [90, 12, 38], [-4, 20, 80]]) {
        m.poly([[x - w, b.h], [x + w, b.h], [x + w * 0.3, b.h - hgt * 0.7], [x + 1, b.h - hgt]], mc);
      }
      m.rect(0, b.h - 16, 140, 16, mc);
      texRock(b, m, 0, 0, ['#030208', '#06050e', '#0a0816', '#0f0c20'], { seed: 21, strata: 12, top: '#2a2a5a', top2: '#100d22' });
      cluster(b, 120, b.h - 12, 44, CY, { n: 6, spread: 0.6, dir: 0.25 });
      cluster(b, 148, b.h - 8, 22, VI, { n: 4, spread: 0.5, dir: 0.5 });
      light(b, 120, b.h - 20, 60, CY[1], 1.1, 0.45);
      layers.push({ buf: b, x: -365, y: 90, parallax: 1.3, z: 'front' });
      const b2 = A.buf(160, 110);
      const m2 = A.buf(b2.w, b2.h);
      for (const [x, w, hgt] of [[130, 24, 96], [96, 14, 58], [160, 22, 80], [62, 9, 30]]) {
        m2.poly([[x - w, b2.h], [x + w, b2.h], [x - w * 0.2, b2.h - hgt * 0.7], [x, b2.h - hgt]], mc);
      }
      m2.rect(40, b2.h - 12, 120, 12, mc);
      texRock(b2, m2, 0, 0, ['#030208', '#06050e', '#0a0816', '#0f0c20'], { seed: 22, strata: 12, top: '#3a2050', top2: '#100d22' });
      cluster(b2, 74, b2.h - 10, 18, RO, { n: 3, spread: 0.5, dir: -0.4 });
      light(b2, 74, b2.h - 14, 34, RO[1], 1, 0.4);
      layers.push({ buf: b2, x: 250, y: 92, parallax: 1.3, z: 'front' });
      // stalactites framing the top corners
      const t = A.buf(150, 70), mt = A.buf(150, 70);
      for (let x = 0; x < 150; x++) mt.rect(x, 0, 1, 8 + Math.round(A.fbm(x * 0.05, 0, 91, 3) * 12) - x / 10, mc);
      for (const [x, w, len] of [[12, 12, 66], [40, 8, 42], [66, 6, 30], [90, 4, 18]]) mt.poly([[x - w, 0], [x + w, 0], [x + w * 0.3, len * 0.6], [x, len]], mc);
      texRock(t, mt, 0, 0, ['#030208', '#06050e', '#0a0816', '#0f0c20'], { seed: 23, strata: 12, top: '#0a0816', top2: '#0a0816', rim: '#1d2a50' });
      layers.push({ buf: t, x: -370, y: -265, parallax: 1.2, z: 'front' });
      const t2 = A.buf(150, 70);
      t2.blit(t, 0, 0, { flipX: true });
      layers.push({ buf: t2, x: 240, y: -270, parallax: 1.2, z: 'front' });
      // a few crystal-moss tufts along the front lip of the shelf
      const tufts = A.buf(SHELF.w, 5);
      for (let i = 0; i < 22; i++) {
        const x = Math.floor(rnd() * SHELF.w), h = 1 + Math.floor(rnd() * 3);
        for (let k = 0; k < h; k++) tufts.set(x + (k === 2 ? 1 : 0), 4 - k, H(k === h - 1 ? '#9ff8e0' : '#2b9a92'));
      }
      layers.push({ buf: tufts, x: SHELF.x, y: -2, parallax: 1, z: 'front' });
    }

    return {
      bg: BG,
      layers,
      sprites,
      ambient: [
        { type: 'mote', rate: 4, colors: ['#9ff8ff', '#c8a0ff', '#ffc0e0'] },
        { type: 'ember', rate: 3, colors: ['#3cc8e8', '#a476ee', '#7ff8ff'] },
        { type: 'firefly', rate: 1.2, colors: ['#ffd27a', '#b8ff9a'], z: 'back' },
        { type: 'mote', rate: 0.6, colors: ['#9ff8ff'], z: 'front' },
      ],
    };
  },
};
