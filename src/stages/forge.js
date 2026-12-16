// EMBERFALL FOUNDRY — a colossal foundry built into a volcano's throat.
// A riveted iron-and-basalt deck hangs on chains over a lava channel; two
// chain-hung grates at the sides and a high catwalk in the middle.
//
// Hazard: LAVA SPOUTS. Every ~11–14 s one of three vents (world.rng) boils and
// glows for 80 frames ('charge' sfx), then a lava column erupts for 50 frames:
//   vent 0: an iron spout pipe just beyond the LEFT edge (x = -210)
//   vent 1: the narrow grated gap in the centre of the deck (x = 0)
//   vent 2: an iron spout pipe just beyond the RIGHT edge (x = 210)
// Fire, ~12 %, strong upward launch that only KOs past ~110 %.
//
// WORLD SPACE: x → right, y → DOWN. The main floor's top is y = 0, centre x = 0.

const FLOOR = { x: -180, y: 0, w: 360, h: 44 };
const GRATE_L = { x: -150, y: -62, w: 70 };
const GRATE_R = { x: 80, y: -62, w: 70 };
const CATWALK = { x: -46, y: -124, w: 92 };

// Vents: x, mouth y (column base), top y of the column, half width.
const VENTS = [
  { x: -210, base: 108, top: -122, hw: 11 },
  { x: 0, base: 0, top: -98, hw: 9 },
  { x: 210, base: 108, top: -122, hw: 11 },
];
const WARN = 80, ERUPT = 50, COOL = 36;

// Palette (deep umber + charcoal iron vs. lava light).
const P = {
  void: '#0c0605', soot: '#160c09', um0: '#21130e', um1: '#2f1b12', um2: '#442717', um3: '#5e341c',
  ir0: '#121013', ir1: '#1e1a1d', ir2: '#302a2c', ir3: '#463e3e', ir4: '#655a56', irHi: '#9b8b7e', stHi: '#d8c4a6',
  ba0: '#19131a', ba1: '#271f24', ba2: '#372c2e', ba3: '#4d3f3c',
  lv0: '#480d07', lv1: '#851d0b', lv2: '#c2390e', lv3: '#ee6714', lv4: '#ff9d2e', lv5: '#ffd468', lv6: '#fff3c6',
  rim: '#ff7a2c', rimD: '#9c4019', ash: '#5b4840',
};

function ventGeom(i) { return VENTS[i]; }

export default {
  id: 'forge',
  name: 'Emberfall Foundry',
  blurb: 'A foundry in a volcano\'s throat. Mind the vents when they start to boil.',
  music: 'forge',
  seed: 31,
  blast: { l: -420, r: 420, t: -300, b: 222 },
  camera: { l: -340, r: 340, t: -262, b: 176 },
  spawns: [[-112, 0], [112, 0], [-56, 0], [56, 0]],
  respawn: [0, -176],
  platforms: [
    { id: 'floor', ...FLOOR, type: 'solid' },
    { id: 'grateL', ...GRATE_L, type: 'pass' },
    { id: 'grateR', ...GRATE_R, type: 'pass' },
    { id: 'catwalk', ...CATWALK, type: 'pass' },
  ],

  init(world) {
    world.stageData.forge = { phase: 'idle', t: 0, next: 420 + Math.floor(world.rng.next() * 120), vent: -1, last: -1, memo: null, top: 0 };
  },

  update(world) {
    const S = world.stageData.forge;
    if (!S) return;
    S.t++;
    if (S.phase === 'idle') {
      if (S.t >= S.next) {
        let v = Math.floor(world.rng.next() * 3);
        if (v === S.last && world.rng.next() < 0.6) v = (v + 1 + Math.floor(world.rng.next() * 2)) % 3;
        S.vent = v; S.last = v; S.phase = 'warn'; S.t = 0;
        const g = ventGeom(v);
        world.emit({ type: 'sfx', name: 'charge', x: g.x });
      }
      return;
    }
    const g = ventGeom(S.vent);
    if (S.phase === 'warn') {
      if (S.t % 9 === 0) world.emit({ type: 'fx', name: S.t % 18 === 0 ? 'smoke' : 'flame', x: g.x + (world.rng.next() - 0.5) * g.hw * 1.6, y: g.base - 4, dir: 1 });
      if (S.t === 44) world.emit({ type: 'sfx', name: 'charge', x: g.x });
      if (S.t >= WARN) {
        S.phase = 'erupt'; S.t = 0; S.memo = new Set(); S.top = g.base;
        world.emit({ type: 'sfx', name: 'explode', x: g.x });
        world.emit({ type: 'shake', amt: 3 });
      }
      return;
    }
    if (S.phase === 'erupt') {
      // Column shoots up over ~8 frames, holds, then the hit lane closes.
      const k = Math.min(1, S.t / 8);
      S.top = g.base + (g.top - g.base) * k;
      for (let y = g.base - 6; y >= S.top - 2; y -= 11) {
        const h = Math.max(0, -y); // height above the floor top
        world.hazard({
          x: g.x, y, r: g.hw, dmg: 12, element: 'fire', angle: 86, dir: 'away',
          bkb: 4.4 - h * 0.006, kbg: 3.6, memo: S.memo, sfx: 'hitFire',
        });
      }
      if (S.t % 6 === 0) world.emit({ type: 'fx', name: 'flame', x: g.x + (world.rng.next() - 0.5) * g.hw * 2, y: S.top + world.rng.next() * (g.base - S.top), dir: 1 });
      if (S.t % 16 === 8) world.emit({ type: 'sfx', name: 'hitFire', x: g.x });
      if (S.t >= ERUPT) { S.phase = 'cool'; S.t = 0; }
      return;
    }
    if (S.phase === 'cool') {
      if (S.t % 10 === 0) world.emit({ type: 'fx', name: 'smoke', x: g.x, y: g.base - 6, dir: 1 });
      if (S.t >= COOL) {
        S.phase = 'idle'; S.t = 0;
        // 11–14 s between eruption starts.
        S.next = 660 + Math.floor(world.rng.next() * 181) - WARN - ERUPT - COOL;
      }
    }
  },

  draw(world, R, z) {
    const S = world.stageData.forge;
    if (!S || S.vent < 0 || S.phase === 'idle') return;
    const g = ventGeom(S.vent);
    const f = world.frame;
    if (z === 'back') {
      if (S.phase === 'warn') {
        const k = S.t / WARN;
        // A shimmering heat lane marks exactly where the column will rise.
        const pulse = 0.5 + 0.5 * Math.sin(f * (0.18 + k * 0.25));
        R.rect(g.x - g.hw, g.top, g.hw * 2, g.base - g.top, P.lv3, (0.05 + 0.12 * k) * (0.6 + 0.4 * pulse));
        R.rect(g.x - 2, g.top, 4, g.base - g.top, P.lv4, (0.04 + 0.1 * k) * pulse);
        for (let i = 0; i < 4; i++) {
          const yy = g.base - ((f * (1.5 + k * 2) + i * 37) % (g.base - g.top));
          R.rect(g.x - g.hw + ((i * 7 + f) % (g.hw * 2)), yy, 1, 3, P.lv5, 0.35 * k);
        }
        R.sprite('boil', g.x - 14, g.base - 9, { frame: Math.floor(f / 5), alpha: 0.55 + 0.45 * k });
      } else if (S.phase === 'erupt' || S.phase === 'cool') {
        const top = S.phase === 'erupt' ? Math.round(S.top) : Math.round(g.top + (g.base - g.top) * Math.min(1, S.t / 14));
        const fr = Math.floor(f / 3);
        if (top < g.base - 2) {
          const alpha = S.phase === 'cool' ? Math.max(0, 1 - S.t / 16) : 1;
          if (alpha > 0) {
            R.rect(g.x - g.hw - 5, top, g.hw * 2 + 10, g.base - top, P.lv3, 0.18 * alpha);
            for (let y = g.base - 16; y > top - 16; y -= 16) R.sprite('column', g.x - 11, y, { frame: fr, alpha });
            R.sprite('crown', g.x - 17, top - 12, { frame: fr, alpha });
          }
        }
        if (S.phase === 'erupt' || S.t < 20) R.sprite('splash', g.x - 18, g.base - 9, { frame: fr });
        if (S.phase === 'cool') {
          for (let i = 0; i < 5; i++) {
            const t = S.t + i * 5, x = g.x + ((i * 13) % 22) - 11, y = g.top + 10 + t * t * 0.12 + i * 8;
            if (y < g.base) R.rect(x, y, 2, 2, i % 2 ? P.lv4 : P.lv3, Math.max(0, 1 - S.t / COOL));
          }
        }
      }
    }
  },

  art(A) {
    const { hex, rnd, mix, bayer, fbm, noise } = A;
    const C = {};
    for (const k in P) C[k] = hex(P[k]);
    const layers = [];
    const sprites = {};
    const TAU = Math.PI * 2;

    // ---- helpers -------------------------------------------------------
    // Ordered-dither between two packed colours (t in 0..1).
    const dith = (x, y, a, b, t) => (t > bayer(x, y) ? b : a);
    // Chain of alternating links along a line, lit from below.
    const chain = (b, x0, y0, x1, y1, cols = [C.ir1, C.ir3, C.rimD, C.ir0]) => {
      const [body, hi, rim, dark] = cols;
      const len = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / len, uy = (y1 - y0) / len;
      const step = 6;
      for (let s = 0, i = 0; s < len; s += step, i++) {
        const cx = x0 + ux * s, cy = y0 + uy * s;
        if (i % 2 === 0) {
          // face-on oval link
          for (let v = -3; v <= 3; v++) for (let u = -5; u <= 5; u++) {
            const e = (u * u) / 25 + (v * v) / 9;
            if (e > 1.05) continue;
            const inner = (u * u) / 9 + (v * v) / 2.2 < 1;
            const px = Math.round(cx + ux * u - uy * v), py = Math.round(cy + uy * u + ux * v);
            if (inner) continue;
            const side = -uy * v * 0 + (ux * v); // >0 → lower side when chain hangs vertically
            let c = body;
            const wy = uy * u + ux * v; // world-space down offset from link centre
            if (wy > 1.5) c = rim; else if (wy < -1.5) c = hi;
            if (e > 0.85 && wy <= 1.5) c = dark;
            void side;
            b.set(px, py, c);
          }
        } else {
          // edge-on link: a short bar
          for (let u = -4; u <= 4; u++) for (let v = -1; v <= 1; v++) {
            const px = Math.round(cx + ux * u - uy * v * 0.9), py = Math.round(cy + uy * u + ux * v * 0.9);
            b.set(px, py, v === 0 ? hi : v > 0 ? (Math.abs(ux) > 0.5 ? rim : body) : body);
          }
        }
      }
    };
    // Plain hanging rod.
    const rod = (b, x, y0, y1, w = 2) => {
      b.rect(x, y0, w, y1 - y0, C.ir1);
      b.rect(x, y0, 1, y1 - y0, C.ir3);
    };
    // A gear rotated by `ang`. cols: [body, shade, hi, rim, dark]
    const gear = (b, cx, cy, R, teeth, ang, cols, { spokes = 6, holes = true } = {}) => {
      const [body, shade, hi, rim, dark] = cols;
      const th = Math.max(3, Math.round(R * 0.11)), root = R - th, inner = root - Math.max(4, R * 0.14), hub = R * 0.2;
      for (let y = Math.floor(cy - R - 1); y <= cy + R + 1; y++) for (let x = Math.floor(cx - R - 1); x <= cx + R + 1; x++) {
        const dx = x - cx, dy = y - cy, r = Math.hypot(dx, dy);
        if (r > R + 0.5) continue;
        const a = Math.atan2(dy, dx);
        let ph = (((a - ang) / TAU) * teeth) % 1; if (ph < 0) ph += 1;
        const edge = ph < 0.08 || (ph > 0.42 && ph < 0.5) ? root + th * 0.5 : ph < 0.5 ? R : root;
        if (r > edge + 0.4) continue;
        let c = body;
        if (holes && r > hub + 3 && r < inner - 1) {
          const sa = (((a - ang) / TAU) * spokes) % 1;
          const s = sa < 0 ? sa + 1 : sa;
          const sw = (R * 0.07) / (r * TAU / spokes) + 0.06;
          if (s > sw && s < 1 - sw) continue; // hole between spokes
        }
        const ny = dy / (r || 1), nx = dx / (r || 1);
        if (r > edge - 1.6) c = ny > 0.25 ? rim : ny < -0.4 ? hi : shade;
        else if (Math.abs(r - inner) < 1.2 || Math.abs(r - hub) < 1) c = dark;
        else if (r < hub) c = r < hub * 0.45 ? dark : (nx + ny > 0.3 ? shade : body);
        else if (holes && r > hub && r < inner) c = ny > 0.5 ? mix(body, rim, 0.35) : body;
        b.set(x, y, c);
      }
    };

    // ==== 1. Cavern backdrop (fixed) ===================================
    const sky = A.sky(640, 360, [
      [0, P.void], [0.35, P.soot], [0.62, P.um0], [0.8, P.um1], [0.92, '#4a2114'], [1, '#64260f'],
    ]);
    // Ragged cavern roof silhouette with stalactites.
    for (let x = 0; x < 640; x++) {
      const h = 18 + fbm(x * 0.02, 0.5, 3, 3) * 46 + Math.max(0, (noise(x * 0.11, 2, 4) - 0.62)) * 120;
      for (let y = 0; y < h; y++) sky.set(x, y, y > h - 2 ? hex('#2a1610') : C.void);
    }
    layers.push({ buf: sky, x: -320, y: -180, parallax: 0 });

    // ==== 2. Far cavern wall: strata, cracks, lava falls (p 0.12) =====
    const FW = 820, FH = 460, FX = -410, FY = -300;
    const far = A.buf(FW, FH);
    const bandCols = [C.um0, C.um1, hex('#26150f'), C.um1, C.um2, hex('#36201a'), C.um1];
    for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) {
      // wall top edge: an irregular overhang line
      const topY = 40 + fbm(x * 0.008, 3.3, 8, 3) * 90;
      if (y < topY) continue;
      const s = y + (fbm(x * 0.005, 1.3, 5, 3) - 0.5) * 90 + (fbm(x * 0.04, y * 0.02, 6, 2) - 0.5) * 7;
      const band = Math.floor(s / 13), bf = s / 13 - band;
      const hsh = ((band * 2654435761) >>> 0) % bandCols.length;
      let c = bandCols[hsh];
      if (bf > 0.86) c = mix(c, C.rimD, 0.28);      // lower lips catch the lava light
      else if (bf < 0.1) c = mix(c, C.void, 0.45);  // shadowed seams
      // fissures
      const fn = fbm(x * 0.03, y * 0.03, 12, 3);
      if (Math.abs(fn - 0.5) < 0.008 && y > 120) c = mix(C.lv1, C.um2, 0.4);
      // darken towards the roof, warm towards the lava
      const ty = (y - topY) / (FH - topY);
      if (ty < 0.3 && (0.3 - ty) * 3 > bayer(x, y)) c = mix(c, C.void, 0.55);
      if (y > FH * 0.72 && ((y - FH * 0.72) / (FH * 0.28)) * 0.7 > bayer(x, y)) c = mix(c, C.lv0, 0.55);
      far.set(x, y, c);
    }
    // Far lava lake glow along the bottom.
    for (let y = FH - 40; y < FH; y++) for (let x = 0; x < FW; x++) {
      const t = (y - (FH - 40)) / 40;
      if (t * 1.1 > bayer(x, y)) far.set(x, y, t > 0.7 ? C.lv2 : C.lv1);
    }
    // Crack mouths that the falls pour from.
    const fallXs = [118, 300, 588, 724];
    for (const fx of fallXs) {
      const fy = 90 + Math.floor(fbm(fx * 0.008, 3.3, 8, 3) * 90) + 30;
      far.ellipse(fx, fy, 9, 4, C.void);
      far.ellipse(fx, fy + 1, 6, 2, C.lv1);
    }
    layers.push({ buf: far, x: FX, y: FY, parallax: 0.12 });
    // Animated lava falls.
    for (let i = 0; i < fallXs.length; i++) {
      const fx = fallXs[i];
      const fy = 90 + Math.floor(fbm(fx * 0.008, 3.3, 8, 3) * 90) + 31;
      const fh = FH - fy - 30, fw = i % 2 ? 8 : 12;
      const frames = [];
      for (let f = 0; f < 4; f++) {
        const b = A.buf(fw + 10, fh + 8);
        for (let y = 0; y < fh; y++) {
          const spread = 1 + y * 0.012;
          const wob = Math.round(Math.sin(y * 0.05 + i) * 1.5);
          for (let x = 0; x < fw + 10; x++) {
            const u = (x - (fw + 10) / 2 - wob) / ((fw / 2) * spread);
            if (Math.abs(u) > 1) continue;
            const n = noise(x * 0.6, (y + (3 - f) * 6) * 0.18 + 0, 40 + i);
            const v = (1 - u * u) * 0.75 + n * 0.45;
            let c = v > 0.95 ? C.lv5 : v > 0.72 ? C.lv4 : v > 0.5 ? C.lv3 : v > 0.32 ? C.lv2 : C.lv1;
            if (y > fh * 0.55 && ((y - fh * 0.55) / fh) * 1.4 > bayer(x, y)) c = v > 0.7 ? C.lv3 : C.lv1;
            b.set(x, y, c);
          }
        }
        // splash cloud at the foot
        for (let k = 0; k < 10; k++) {
          const a = rnd() * Math.PI, r = 3 + rnd() * 5;
          b.set((fw + 10) / 2 + Math.cos(a) * r * 1.6, fh + 2 - Math.sin(a) * r * 0.6, k % 3 ? C.lv2 : C.lv4);
        }
        frames.push(b);
      }
      layers.push({ frames, fps: 8, x: FX + fx - (fw + 10) / 2, y: FY + fy, parallax: 0.12 });
    }

    // ==== 3. Machinery silhouettes (p 0.3) ==============================
    const MW = 860, MH = 480, MX = -430, MY = -300;
    const mid = A.buf(MW, MH);
    const sil = [hex('#1a0f0c'), hex('#22140f'), hex('#3a2015'), hex('#7a3418'), hex('#0f0807')]; // body, shade, hi, rim, dark
    // overhead gantry beam
    mid.rect(0, 52, MW, 12, sil[0]); mid.rect(0, 52, MW, 1, sil[2]); mid.rect(0, 63, MW, 1, sil[3]);
    for (let x = 4; x < MW; x += 22) { mid.set(x, 55, sil[2]); mid.set(x, 60, sil[2]); }
    for (let x = 0; x < MW; x += 44) { mid.line(x, 64, x + 22, 76, sil[0], 2); mid.line(x + 44, 64, x + 22, 76, sil[0], 2); }
    mid.rect(0, 76, MW, 3, sil[0]); mid.rect(0, 78, MW, 1, sil[3]);
    // hanging chains & hooks from the gantry
    const hook = (x, y) => {
      mid.rect(x - 1, y, 3, 6, sil[0]);
      for (let a = 0; a <= 200; a += 8) {
        const t = (a / 180) * Math.PI;
        mid.rect(Math.round(x + 1 + Math.cos(t) * 6), Math.round(y + 12 + Math.sin(t) * 6), 2, 2, a > 100 ? sil[3] : sil[0]);
      }
      mid.rect(x - 6, y + 7, 2, 5, sil[0]);
    };
    for (const [x, len] of [[150, 120], [262, 70], [500, 150], [612, 96], [790, 60]]) {
      chain(mid, x, 79, x, 79 + len, [sil[0], sil[2], sil[3], sil[4]]);
      hook(x, 79 + len);
    }
    // a bundle of ingots hanging from the 500 hook
    for (let r = 0; r < 3; r++) for (let k = 0; k < 4 - r; k++) {
      const ix = 486 + k * 8 + r * 4, iy = 252 - r * 5;
      mid.rect(ix, iy, 7, 5, sil[1]); mid.rect(ix, iy, 7, 1, sil[2]); mid.rect(ix, iy + 4, 7, 1, sil[3]);
    }
    // Crucible on a yoke, tipped, pouring (right side)
    {
      const cx = 690, cy = 200;
      chain(mid, cx - 28, 79, cx - 22, cy - 30, [sil[0], sil[2], sil[3], sil[4]]);
      chain(mid, cx + 28, 79, cx + 22, cy - 30, [sil[0], sil[2], sil[3], sil[4]]);
      mid.line(cx - 30, cy - 30, cx + 30, cy - 30, sil[0], 3);
      mid.line(cx - 26, cy - 30, cx - 26, cy, sil[0], 2); mid.line(cx + 26, cy - 30, cx + 26, cy, sil[0], 2);
      // tilted bucket polygon
      const ang = -0.38, ca = Math.cos(ang), sa = Math.sin(ang);
      const rot = (x, y) => [cx + x * ca - y * sa, cy + x * sa + y * ca];
      mid.poly([rot(-30, -14), rot(30, -14), rot(22, 30), rot(-22, 30)], sil[0]);
      mid.poly([rot(-33, -18), rot(33, -18), rot(33, -12), rot(-33, -12)], sil[2]);
      // molten surface visible in the tipped mouth
      mid.poly([rot(-28, -17), rot(26, -17), rot(26, -14), rot(-28, -14)], C.lv2);
      for (let k = -24; k < 24; k += 3) { const [px, py] = rot(k, -16); mid.set(px, py, C.lv4); }
      // rim light on underside
      for (let k = -22; k <= 22; k++) { const [px, py] = rot(k, 30); mid.set(px, py, sil[3]); mid.set(px, py - 1, sil[3]); }
      mid.disc(cx, cy, 4, sil[2]);
    }
    // Piston housing (left side) — rod is its own moving layer below.
    const PX = 92;
    mid.rect(PX - 22, 260, 44, 170, sil[0]);
    mid.rect(PX - 22, 260, 2, 170, sil[2]); mid.rect(PX + 19, 260, 3, 170, sil[1]);
    for (const fy of [258, 300, 360, 420]) { mid.rect(PX - 26, fy, 52, 6, sil[1]); mid.rect(PX - 26, fy + 5, 52, 1, sil[3]); for (let k = -22; k <= 22; k += 7) mid.set(PX + k, fy + 2, sil[2]); }
    // big pipe runs
    const pipe = (pts, w) => {
      for (let i = 0; i + 1 < pts.length; i++) {
        const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
        mid.line(x0, y0, x1, y1, sil[0], w);
        if (y0 === y1) { mid.line(x0, y0 + w / 2 - 1, x1, y1 + w / 2 - 1, sil[3]); mid.line(x0, y0 - w / 2 + 1, x1, y1 - w / 2 + 1, sil[2]); }
        else mid.line(x0 - w / 2 + 1, y0, x1 - w / 2 + 1, y1, sil[2]);
      }
      for (const [x, y] of pts) mid.disc(x, y, w / 2 + 2, sil[1]);
    };
    pipe([[200, 480], [200, 300], [330, 300], [330, 79]], 12);
    pipe([[860, 330], [770, 330], [770, 480]], 14);
    pipe([[560, 79], [560, 140], [420, 140], [420, 79]], 8);
    layers.push({ buf: mid, x: MX, y: MY, parallax: 0.3 });

    // Piston rod + crosshead, pumping slowly (offset layer).
    const pr = A.buf(40, 200);
    pr.rect(14, 0, 12, 200, sil[0]); pr.rect(14, 0, 2, 200, sil[2]); pr.rect(24, 0, 2, 200, sil[1]);
    pr.rect(4, 150, 32, 16, sil[0]); pr.rect(4, 150, 32, 2, sil[2]); pr.rect(4, 164, 32, 2, sil[3]);
    for (let k = 7; k < 36; k += 8) pr.set(k, 157, sil[2]);
    layers.push({ buf: pr, x: MX + PX - 20, y: MY + 110, parallax: 0.3, offset: (w) => [0, Math.round(Math.sin(w.frame * 0.035) * 22)] });

    // Turning gears (left) — rotation frames loop one tooth.
    {
      const N = 6, gw = 300, gh = 260;
      const g1 = { x: 108, y: 140, R: 92, t: 24 }, g2 = { x: 222, y: 52, R: 44, t: 11 };
      const gcols = [hex('#24150f'), hex('#1b100c'), hex('#43261a'), hex('#8a3c1a'), hex('#0e0706')];
      const frames = [];
      for (let f = 0; f < N; f++) {
        const b = A.buf(gw, gh);
        gear(b, g1.x, g1.y, g1.R, g1.t, (f / N) * (TAU / g1.t), gcols, { spokes: 6 });
        gear(b, g2.x, g2.y, g2.R, g2.t, -(f / N) * (TAU / g2.t) + 0.14, gcols, { spokes: 5 });
        frames.push(b);
      }
      layers.push({ frames, fps: 4, x: MX + 150, y: MY + 128, parallax: 0.3 });
      // a gear on the right too, half-hidden behind the crucible's chains
      const frames2 = [];
      for (let f = 0; f < N; f++) {
        const b = A.buf(150, 150);
        gear(b, 75, 75, 70, 18, -(f / N) * (TAU / 18), gcols, { spokes: 4 });
        frames2.push(b);
      }
      layers.push({ frames: frames2, fps: 3, x: MX + 560, y: MY + 300, parallax: 0.3 });
    }

    // Molten pour from the crucible (animated).
    {
      const frames = [];
      for (let f = 0; f < 4; f++) {
        const b = A.buf(12, 260);
        for (let y = 0; y < 260; y++) {
          const w = y < 6 ? 3 : 2;
          const x0 = 5 + Math.round(Math.sin(y * 0.08) * 0.6);
          for (let x = 0; x < w; x++) {
            const n = noise(x, (y + f * 5) * 0.3, 77);
            b.set(x0 + x, y, n > 0.6 ? C.lv5 : n > 0.35 ? C.lv4 : C.lv3);
          }
        }
        frames.push(b);
      }
      layers.push({ frames, fps: 10, x: MX + 690 - 37, y: MY + 186, parallax: 0.3 });
    }

    // ==== 4. The great furnace (p 0.45) =================================
    const UW = 340, UH = 300, UX = -170, UY = -250;
    const mouth = { cx: 170, cy: 250, rx: 92, ry: 112 }; // arch: top at cy - ry
    const inMouth = (x, y) => y <= mouth.cy + 30 && ((x - mouth.cx) ** 2) / (mouth.rx ** 2) + (Math.min(0, y - mouth.cy) ** 2) / (mouth.ry ** 2) <= 1;
    // Interior glow frames (pulsing).
    {
      const N = 6, frames = [];
      for (let f = 0; f < N; f++) {
        const k = 0.5 - 0.5 * Math.cos((f / N) * TAU); // 0..1..0
        const b = A.buf(UW, UH);
        for (let y = 0; y < UH; y++) for (let x = 0; x < UW; x++) {
          if (!inMouth(x, y)) continue;
          const d = Math.hypot((x - mouth.cx) / mouth.rx, (y - (mouth.cy + 10)) / (mouth.ry * 0.95));
          const fl = fbm(x * 0.05, y * 0.03 + f * 0.25, 91, 3);
          let v = (1 - d) * (0.85 + 0.3 * k) + (fl - 0.5) * 0.6;
          const cols = [C.lv0, C.lv1, C.lv2, C.lv3, C.lv4, C.lv5];
          const q = Math.max(0, Math.min(cols.length - 1.001, v * 5.2));
          const i0 = Math.floor(q);
          b.set(x, y, dith(x, y, cols[i0], cols[Math.min(cols.length - 1, i0 + 1)], q - i0));
        }
        // coal bed silhouette with hot cracks
        for (let x = mouth.cx - mouth.rx; x < mouth.cx + mouth.rx; x++) {
          const h = 14 + Math.round(fbm(x * 0.09, 0, 5, 2) * 16);
          for (let y = 0; y < h; y++) {
            const yy = mouth.cy + 30 - y;
            if (!inMouth(x, yy)) continue;
            const n = noise(x * 0.3, yy * 0.3, 15);
            b.set(x, yy, y === h - 1 ? (k > 0.5 ? C.lv5 : C.lv4) : n > 0.7 ? (k > 0.4 ? C.lv4 : C.lv3) : n > 0.55 ? C.lv1 : C.lv0);
          }
        }
        frames.push(b);
      }
      layers.push({ frames: [0, 1, 2, 3, 4, 5].map((i) => frames[i]), fps: 5, x: UX, y: UY, parallax: 0.45 });
    }
    // Housing: brick dome, voussoir arch, iron bands, flues.
    {
      const fb = A.buf(UW, UH);
      const domeTop = 40;
      for (let y = domeTop; y < UH; y++) for (let x = 0; x < UW; x++) {
        const dx = (x - UW / 2) / (UW / 2), dy = (y - UH) / (UH - domeTop);
        if (dx * dx + dy * dy * 0.95 > 1) continue;
        if (inMouth(x, y)) continue;
        // bricks
        const row = Math.floor(y / 6), off = row % 2 ? 6 : 0;
        const bx = Math.floor((x + off) / 12);
        let c = ((bx * 7 + row * 3) % 5 === 0) ? hex('#2c1913') : hex('#33201a');
        if (y % 6 === 0 || (x + off) % 12 === 0) c = hex('#1a0f0c');
        // glow from the mouth spilling onto the bricks
        const d = Math.hypot(x - mouth.cx, (y - mouth.cy) * 0.9);
        const gl = Math.max(0, 1 - (d - mouth.rx) / 60);
        if (gl > 0 && gl * 0.9 > bayer(x, y) && !(y % 6 === 0 || (x + off) % 12 === 0)) c = mix(c, C.rimD, 0.6);
        // shade upper dome
        if ((1 - (y - domeTop) / 120) * 0.8 > bayer(x, y)) c = mix(c, C.void, 0.5);
        fb.set(x, y, c);
      }
      // voussoir ring around the arch
      for (let a = Math.PI; a <= TAU + 0.001; a += 0.005) {
        for (let r = 0; r < 14; r++) {
          const x = Math.round(mouth.cx + Math.cos(a) * (mouth.rx + r)), y = Math.round(mouth.cy + Math.sin(a) * (mouth.ry + r));
          const seg = Math.floor(((a - Math.PI) / Math.PI) * 15);
          const sa = (((a - Math.PI) / Math.PI) * 15) % 1;
          let c = seg % 2 ? hex('#3f2619') : hex('#4a2c1b');
          if (sa < 0.07) c = hex('#1a0f0c');
          if (r < 2) c = mix(c, C.lv3, 0.55); else if (r < 4) c = mix(c, C.rimD, 0.5);
          if (r === 13) c = hex('#1a0f0c');
          fb.set(x, y, c);
        }
      }
      // jambs
      for (const sx of [-1, 1]) {
        const x0 = mouth.cx + sx * (mouth.rx + 7);
        for (let y = mouth.cy; y < UH; y++) for (let k = -7; k <= 6; k++) {
          const x = Math.round(x0 + k);
          let c = (Math.floor(y / 10) % 2) ? hex('#3f2619') : hex('#4a2c1b');
          if (y % 10 === 0) c = hex('#1a0f0c');
          if ((sx < 0 && k > 3) || (sx > 0 && k < -3)) c = mix(c, C.lv3, 0.45);
          fb.set(x, y, c);
        }
      }
      // keystone
      fb.poly([[mouth.cx - 9, mouth.cy - mouth.ry - 16], [mouth.cx + 9, mouth.cy - mouth.ry - 16], [mouth.cx + 6, mouth.cy - mouth.ry + 2], [mouth.cx - 6, mouth.cy - mouth.ry + 2]], hex('#5a3420'));
      fb.rect(mouth.cx - 9, mouth.cy - mouth.ry - 16, 18, 1, hex('#73452a'));
      // iron hoops across the dome with rivets
      for (const hy of [92, 150]) {
        for (let x = 0; x < UW; x++) {
          if (!(fb.get(x, hy) >>> 24) || inMouth(x, hy)) continue;
          fb.set(x, hy - 1, C.ir3); fb.set(x, hy, C.ir1); fb.set(x, hy + 1, C.ir1); fb.set(x, hy + 2, C.ir0);
          if (x % 9 === 0) fb.set(x, hy, C.ir4);
        }
      }
      // flues rising off the top
      for (const [fx, fw] of [[110, 22], [222, 18]]) {
        fb.rect(fx, 0, fw, 70, C.ir1); fb.rect(fx, 0, 2, 70, C.ir3); fb.rect(fx + fw - 3, 0, 3, 70, C.ir0);
        for (const yy of [8, 34, 60]) { fb.rect(fx - 2, yy, fw + 4, 4, C.ir2); fb.rect(fx - 2, yy, fw + 4, 1, C.ir4); }
      }
      // small inspection ports glowing on the dome flanks
      for (const [px, py] of [[52, 210], [288, 210]]) {
        fb.disc(px, py, 7, C.ir1); fb.disc(px, py, 4, C.lv2); fb.disc(px - 1, py - 1, 2, C.lv4);
        fb.rect(px - 7, py, 15, 1, C.ir0); fb.rect(px, py - 7, 1, 15, C.ir0);
      }
      layers.push({ buf: fb, x: UX, y: UY, parallax: 0.45 });
    }

    // ==== 5. Heat shimmer bands (p 0.55, translucent, drifting) ========
    {
      const b = A.buf(720, 300);
      for (let i = 0; i < 7; i++) {
        const by = 20 + i * 40 + Math.floor(rnd() * 12), ph = rnd() * TAU, amp = 1.5 + rnd() * 2;
        for (let x = 0; x < 720; x++) {
          const y = by + Math.round(Math.sin((x / 720) * TAU * 6 + ph) * amp);
          if (noise(x * 0.05, i, 61) > 0.42) b.set(x, y, i % 2 ? C.lv3 : C.lv2);
        }
      }
      layers.push({ buf: b, x: -360, y: -230, parallax: 0.55, repeatX: true, drift: 0.12, alpha: 0.16 });
    }

    // ==== 6. Near pillars & overhead girder (p 0.75) ===================
    {
      const NW = 980, NH = 560, NX = -490, NY = -320;
      const b = A.buf(NW, NH);
      const pil = [hex('#1d1517'), hex('#2a2023'), hex('#463634'), hex('#a8461c'), hex('#0e0a0b')];
      const ibeam = (x, w) => {
        b.rect(x, 0, w, NH, pil[0]);
        b.rect(x, 0, 4, NH, pil[1]); b.rect(x + w - 4, 0, 4, NH, pil[1]);
        b.rect(x + 3, 0, 1, NH, pil[2]); b.rect(x + w - 1, 0, 1, NH, pil[4]);
        b.rect(x + w / 2 - 2, 0, 4, NH, pil[4]);
        for (let y = 20; y < NH; y += 30) {
          b.line(x + 4, y, x + w / 2 - 2, y + 15, pil[1], 2); b.line(x + w - 4, y, x + w / 2 + 2, y + 15, pil[1], 2);
          b.set(x + 2, y, pil[2]); b.set(x + w - 3, y, pil[2]);
        }
        // rim light from below: lower part warms
        for (let y = NH - 150; y < NH; y++) for (let xx = x; xx < x + w; xx++) {
          const t = (y - (NH - 150)) / 150;
          if (b.get(xx, y) >>> 24 && (xx === x || xx === x + w - 1) && t * 1.2 > bayer(xx, y)) b.set(xx, y, pil[3]);
        }
      };
      ibeam(30, 34); ibeam(NW - 64, 34);
      // overhead girder
      b.rect(0, 26, NW, 16, pil[0]); b.rect(0, 26, NW, 1, pil[2]); b.rect(0, 41, NW, 1, pil[3]);
      for (let x = 0; x < NW; x += 8) b.set(x + 2, 30, pil[2]);
      for (let x = 0; x < NW; x += 36) { b.line(x, 42, x + 18, 58, pil[0], 2); b.line(x + 36, 42, x + 18, 58, pil[0], 2); }
      b.rect(0, 58, NW, 4, pil[0]); b.rect(0, 61, NW, 1, pil[3]);
      // corner gussets
      for (const gx of [64, NW - 64]) {
        const s = gx < NW / 2 ? 1 : -1;
        b.poly([[gx, 62], [gx + s * 40, 62], [gx, 102]], pil[1]);
        b.line(gx, 102, gx + s * 40, 62, pil[3]);
      }
      layers.push({ buf: b, x: NX, y: NY, parallax: 0.75 });
    }

    // ==== 7. Lava channel far below (p 1, animated) ======================
    const LX = -460, LY = 118, LW = 920, LH = 110;
    {
      const N = 6, frames = [];
      for (let f = 0; f < N; f++) {
        const th = (f / N) * TAU, cs = Math.cos(th) * 1.4, sn = Math.sin(th) * 1.4;
        const b = A.buf(LW, LH);
        for (let x = 0; x < LW; x++) {
          const surf = 14 + Math.round(Math.sin(x * 0.045 + th) * 1.6 + Math.sin(x * 0.013 - th) * 2);
          for (let y = surf; y < LH; y++) {
            const d = y - surf;
            const n = fbm(x * 0.03 + cs, d * 0.09 + sn, 23, 3);
            const crust = fbm(x * 0.018 - cs * 0.6, d * 0.05 + sn * 0.6, 29, 3);
            let c;
            if (crust > 0.6) c = crust > 0.66 ? C.lv0 : C.lv1;          // cooled crust rafts
            else {
              const v = n + (d < 3 ? 0.35 : 0) - d * 0.004;
              c = v > 0.72 ? C.lv5 : v > 0.6 ? C.lv4 : v > 0.48 ? C.lv3 : v > 0.38 ? C.lv2 : C.lv1;
              if (Math.abs(crust - 0.58) < 0.015) c = C.lv5;           // bright seams round the rafts
            }
            if (d === 0) c = crust > 0.6 ? C.lv2 : C.lv6;
            // depth fades into the dark
            if (d > 40 && ((d - 40) / 60) > bayer(x, y)) c = mix(c, C.lv0, 0.7);
            b.set(x, y, c);
          }
        }
        // a few bubbles popping
        for (let k = 0; k < 9; k++) {
          const bx = Math.floor(noise(k * 3.1, 0, 3) * LW), ph = (f + k) % N;
          const sy = 14 + Math.round(Math.sin(bx * 0.045 + th) * 1.6 + Math.sin(bx * 0.013 - th) * 2);
          if (ph < 2) b.ring(bx, sy - 1, 1 + ph, C.lv5);
          else if (ph === 2) { b.set(bx - 2, sy - 3, C.lv4); b.set(bx + 2, sy - 4, C.lv4); }
        }
        frames.push(b);
      }
      layers.push({ frames, fps: 6, x: LX, y: LY, parallax: 1 });
    }
    // heat glow hanging over the lava
    {
      const b = A.buf(LW, 48);
      for (let y = 0; y < 48; y++) for (let x = 0; x < LW; x++) if ((y / 48) ** 1.6 * 0.9 > bayer(x, y)) b.set(x, y, C.lv2);
      layers.push({ buf: b, x: LX, y: LY - 34, parallax: 1, alpha: 0.35 });
    }

    // ==== 8. Spout pipes at the edge vents (p 1) ========================
    for (const v of [VENTS[0], VENTS[2]]) {
      const b = A.buf(40, 60);
      const cx = 20, top = 0; // mouth at buffer y = 0 → world y = v.base - 2
      // flared mouth
      b.rect(cx - 13, top, 26, 5, C.ir1); b.rect(cx - 13, top, 26, 1, C.irHi); b.rect(cx - 12, top + 1, 24, 1, C.ir4);
      b.rect(cx - 9, top + 1, 18, 2, C.lv1); b.rect(cx - 7, top + 1, 14, 1, C.lv2);
      b.rect(cx - 13, top + 4, 26, 1, C.ir0);
      // pipe body
      for (let y = top + 5; y < 60; y++) {
        b.rect(cx - 9, y, 18, 1, C.ir2);
        b.set(cx - 9, y, C.ir0); b.set(cx - 8, y, C.ir4); b.set(cx - 7, y, C.ir3);
        b.set(cx + 7, y, C.ir1); b.set(cx + 8, y, C.ir0);
        b.set(cx + 6, y, dith(cx + 6, y, C.ir1, C.rim, (y - 5) / 55));
        b.set(cx - 9, y, dith(cx - 9, y, C.ir0, C.rimD, (y - 20) / 40));
      }
      // flanges with bolts
      for (const fy of [16, 40]) {
        b.rect(cx - 11, fy, 22, 4, C.ir2); b.rect(cx - 11, fy, 22, 1, C.ir4); b.rect(cx - 11, fy + 3, 22, 1, C.rimD);
        for (let k = -9; k <= 9; k += 6) b.set(cx + k, fy + 1, C.irHi);
      }
      // scorched streaks
      for (let k = 0; k < 6; k++) b.rect(cx - 5 + k * 2, 6, 1, 3 + ((k * 5) % 7), C.ir1);
      layers.push({ buf: b, x: v.x - 20, y: v.base - 2, parallax: 1 });
    }

    // ==== 9. Chains holding everything up (p 1, behind) ================
    {
      const CW = 900, CH = 380, CX0 = -450, CY0 = -340; // covers y -340 .. 40
      const b = A.buf(CW, CH);
      const at = (x, y) => [x - CX0, y - CY0];
      // great diagonal chains from the deck's ends into the cavern walls
      for (const s of [-1, 1]) {
        const [x0, y0] = at(s * 176, 18), [x1, y1] = at(s * 440, -330);
        chain(b, x0, y0, x1, y1, [C.ir1, C.ir3, C.rimD, C.ir0]);
      }
      // grate chains
      for (const g of [GRATE_L, GRATE_R]) {
        for (const ex of [g.x + 6, g.x + g.w - 7]) { const [x0, y0] = at(ex, g.y - 2), [, y1] = at(ex, -340); chain(b, x0, y1, x0, y0, [C.ir1, C.ir3, C.rimD, C.ir0]); }
      }
      // catwalk hangers: paired rods
      for (const ex of [CATWALK.x + 8, CATWALK.x + CATWALK.w - 10]) { const [x0, y0] = at(ex, CATWALK.y), [, y1] = at(ex, -340); rod(b, x0, y1, y0, 2); }
      layers.push({ buf: b, x: CX0, y: CY0, parallax: 1 });
    }

    // ==== 10. The main deck (p 1) =======================================
    {
      const OX = 24, TOP = 10, W = FLOOR.w + OX * 2, H = 130;
      const b = A.buf(W, H);
      const X0 = OX, X1 = OX + FLOOR.w; // collision edges in buffer space
      // --- basalt mass: columnar prisms
      let cx = X0;
      const cols = [];
      while (cx < X1) { const w = 7 + Math.floor(rnd() * 6); cols.push([cx, Math.min(w, X1 - cx)]); cx += w; }
      for (const [x, w] of cols) {
        const t = ((x + w / 2 - X0) / FLOOR.w) * 2 - 1;
        const depth = Math.round(FLOOR.h + (54 + rnd() * 10) * Math.pow(Math.max(0, 1 - Math.abs(t)), 0.9) * (0.75 + 0.25 * fbm(x * 0.05, 1, 4, 2)) + (Math.abs(t) > 0.97 ? 0 : rnd() * 5));
        const bot = TOP + Math.max(FLOOR.h, depth);
        const joints = [];
        for (let y = TOP + 22 + Math.floor(rnd() * 10); y < bot - 8; y += 10 + Math.floor(rnd() * 12)) joints.push(y);
        for (let y = TOP + 20; y < bot; y++) {
          // pointed hexagonal end
          const fromBot = bot - y;
          const inset = fromBot < 4 ? 4 - fromBot : 0;
          for (let xx = x + Math.floor(inset * 0.7); xx < x + w - Math.ceil(inset * 0.7); xx++) {
            const lx = xx - x;
            let c = C.ba2;
            if (lx === 0) c = C.ba0;
            else if (lx === 1) c = C.ba3;
            else if (lx >= w - 2) c = C.ba1;
            if (joints.includes(y)) c = C.ba0; else if (joints.includes(y - 1)) c = lx > 1 && lx < w - 2 ? C.ba3 : c;
            // lava light from below
            const warm = (y - TOP - 30) / 70;
            if (warm > 0 && warm * 0.65 > bayer(xx, y) && c !== C.ba0) c = mix(c, C.rimD, 0.55);
            if (fromBot < 3) c = fromBot === 0 ? C.rim : mix(C.rimD, C.rim, 0.4);
            if (xx < X0 || xx >= X1) continue;
            b.set(xx, y, c);
          }
        }
      }
      A.speckle(b, X0, TOP + 22, FLOOR.w, 80, '#211a1f', 0.03, rnd);
      // --- girder band (y 10..21 below top)
      const GY = TOP + 10;
      b.rect(X0, GY, FLOOR.w, 12, C.ir1);
      for (let x = X0; x < X1; x += 24) {
        b.rect(x, GY, 2, 12, C.ir2); b.set(x, GY, C.ir4);
        b.line(x + 2, GY + 2, x + 23, GY + 10, C.ir3); b.line(x + 2, GY + 10, x + 23, GY + 2, C.ir2);
        b.line(x + 2, GY + 3, x + 23, GY + 11, C.ir0);
      }
      b.rect(X0, GY, FLOOR.w, 2, C.ir3); b.rect(X0, GY, FLOOR.w, 1, C.ir4);
      b.rect(X0, GY + 11, FLOOR.w, 2, C.ir2); b.rect(X0, GY + 12, FLOOR.w, 1, C.rimD);
      for (let x = X0 + 4; x < X1; x += 8) { b.set(x, GY + 1, C.irHi); b.set(x, GY + 11, C.ir4); }
      // --- deck plates (top 10 px)
      for (let y = TOP; y < TOP + 10; y++) b.rect(X0, y, FLOOR.w, 1, y === TOP ? C.stHi : y === TOP + 1 ? C.irHi : y === TOP + 9 ? C.ir0 : y === TOP + 8 ? C.ir2 : C.ir3);
      for (let x = X0; x < X1; x++) {
        for (let y = TOP + 2; y < TOP + 8; y++) {
          const n = fbm(x * 0.12, y * 0.3, 51, 2);
          if (n > 0.64) b.set(x, y, C.ir4); else if (n < 0.33) b.set(x, y, C.ir2);
        }
      }
      for (let x = X0 + 44; x < X1 - 10; x += 46) { b.rect(x, TOP + 1, 1, 8, C.ir0); b.rect(x + 1, TOP + 2, 1, 7, C.ir4); }
      for (let x = X0 + 5; x < X1; x += 9) { b.set(x, TOP + 4, C.stHi); b.set(x + 1, TOP + 5, C.ir1); b.set(x, TOP + 5, C.ir2); }
      // scorch marks & wear
      for (let i = 0; i < 9; i++) {
        const sx = X0 + 10 + Math.floor(rnd() * (FLOOR.w - 20)), sw = 6 + Math.floor(rnd() * 12);
        for (let k = 0; k < sw; k++) if (rnd() < 0.7) b.set(sx + k, TOP + 6 + Math.floor(rnd() * 2), C.um2);
      }
      // --- centre grate (the vent's gap), x -14..14
      const gx0 = X0 + FLOOR.w / 2 - 14, gx1 = X0 + FLOOR.w / 2 + 14;
      b.rect(gx0 - 2, TOP, 2, 10, C.ir1); b.rect(gx1, TOP, 2, 10, C.ir1);
      for (let x = gx0; x < gx1; x++) {
        const bar = (x - gx0) % 5 < 3;
        for (let y = TOP; y < TOP + 22; y++) {
          if (bar && y < TOP + 9) b.set(x, y, y === TOP ? C.stHi : y === TOP + 1 ? C.ir4 : (x - gx0) % 5 === 0 ? C.ir3 : C.ir2);
          else if (!bar && y < TOP + 9) b.set(x, y, y === TOP ? C.ir1 : dith(x, y, C.lv1, C.lv3, (y - TOP) / 9));
          else b.set(x, y, dith(x, y, C.lv2, C.lv1, Math.abs(x - (gx0 + 14)) / 16));
        }
      }
      b.rect(gx0 - 2, TOP + 9, 32, 1, C.ir0);
      // vent collar below the grate
      b.rect(gx0 - 4, TOP + 22, 36, 6, C.ir2); b.rect(gx0 - 4, TOP + 22, 36, 1, C.ir4); b.rect(gx0 - 4, TOP + 27, 36, 1, C.rimD);
      for (let k = 0; k < 36; k += 6) b.set(gx0 - 2 + k, TOP + 24, C.irHi);
      // intake pipe from the vent down towards the lava
      for (let y = TOP + 28; y < H; y++) {
        b.rect(gx0 + 2, y, 24, 1, C.ir1);
        b.set(gx0 + 2, y, C.ir0); b.set(gx0 + 3, y, C.ir3); b.set(gx0 + 25, y, dith(gx0 + 25, y, C.ir0, C.rim, (y - TOP - 28) / 60));
        b.set(gx0 + 24, y, dith(gx0 + 24, y, C.ir1, C.rimD, (y - TOP - 40) / 60));
      }
      for (const fy of [TOP + 58, TOP + 92]) { b.rect(gx0, fy, 28, 3, C.ir2); b.rect(gx0, fy, 28, 1, C.ir4); b.rect(gx0, fy + 2, 28, 1, C.rimD); }
      // --- iron end caps: the deck's side walls (collision walls)
      for (const [ex, s] of [[X0, 1], [X1 - 6, -1]]) {
        b.rect(ex, TOP, 6, FLOOR.h, C.ir2);
        b.rect(s > 0 ? ex : ex + 5, TOP, 1, FLOOR.h, s > 0 ? C.ir4 : C.ir0);
        b.rect(ex, TOP, 6, 1, C.stHi);
        for (let y = TOP + 4; y < TOP + FLOOR.h - 2; y += 7) { b.set(ex + 2, y, C.irHi); b.set(ex + 3, y + 1, C.ir0); }
        b.rect(ex, TOP + FLOOR.h - 1, 6, 1, C.rimD);
        // anchor bracket for the big chain
        const bx = s > 0 ? ex - 6 : ex + 6;
        b.rect(bx, TOP + 4, 6, 12, C.ir2); b.rect(bx, TOP + 4, 6, 1, C.ir4); b.rect(bx, TOP + 15, 6, 1, C.rimD);
        b.ring(bx + 3, TOP + 9, 2, C.ir0);
      }
      // ledge corners: bright caps
      b.set(X0, TOP, C.lv6); b.set(X1 - 1, TOP, C.lv6);
      layers.push({ buf: b, x: FLOOR.x - OX, y: FLOOR.y - TOP, parallax: 1 });
    }

    // ==== 11. Props on the deck (behind fighters) ======================
    {
      const b = A.buf(FLOOR.w, 30);
      const base = 30; // deck top
      // anvil
      const anvil = (x) => {
        b.rect(x + 4, base - 6, 10, 6, C.ir1); b.rect(x + 2, base - 2, 14, 2, C.ir2);
        b.rect(x, base - 11, 22, 5, C.ir2); b.rect(x, base - 11, 22, 1, C.irHi); b.rect(x + 18, base - 10, 7, 2, C.ir2); b.set(x + 24, base - 10, C.ir4);
        b.rect(x, base - 7, 22, 1, C.rimD);
      };
      anvil(26);
      // quench trough with glowing water/oil
      b.rect(300, base - 9, 34, 9, C.ir1); b.rect(300, base - 9, 34, 1, C.ir4); b.rect(302, base - 8, 30, 2, hex('#3a2a2a'));
      b.rect(303, base - 8, 6, 1, C.ash); b.rect(300, base - 1, 34, 1, C.ir0);
      for (let x = 304; x < 332; x += 9) { b.rect(x, base - 6, 1, 6, C.ir2); }
      // ingot stack
      for (let r = 0; r < 3; r++) for (let k = 0; k < 3 - r; k++) {
        const ix = 62 + k * 9 + r * 4, iy = base - 5 - r * 4;
        b.rect(ix, iy, 8, 4, hex('#8a5a2a')); b.rect(ix, iy, 8, 1, hex('#d29a4a')); b.rect(ix, iy + 3, 8, 1, hex('#5a3418'));
      }
      // tongs leaning on a rack
      b.rect(268, base - 22, 2, 22, C.ir2); b.rect(282, base - 22, 2, 22, C.ir2); b.rect(266, base - 22, 20, 2, C.ir3);
      b.line(272, base - 20, 276, base - 1, C.ir3); b.line(276, base - 20, 273, base - 1, C.ir2);
      b.line(279, base - 21, 280, base - 1, C.ir3);
      // pressure gauge on a pipe stub
      b.rect(240, base - 14, 4, 14, C.ir2); b.disc(242, base - 18, 5, C.ir1); b.disc(242, base - 18, 3, hex('#c8b89a'));
      b.line(242, base - 18, 244, base - 20, C.lv1); b.set(242, base - 18, C.ir0);
      // coal bucket
      b.rect(108, base - 8, 12, 8, C.ir1); b.rect(108, base - 8, 12, 1, C.ir3);
      for (let k = 0; k < 10; k++) b.set(109 + k, base - 9 - (k % 3 === 0 ? 1 : 0), k % 4 ? C.ir0 : C.lv1);
      layers.push({ buf: b, x: FLOOR.x, y: -30, parallax: 1 });
    }

    // ==== 12. Hanging grates & catwalk (follow their platforms) =======
    const grate = (w) => {
      const b = A.buf(w, 14);
      b.rect(0, 0, w, 2, C.ir3); b.rect(0, 0, w, 1, C.stHi); b.rect(1, 1, w - 2, 1, C.irHi);
      for (let y = 2; y < 9; y++) for (let x = 0; x < w; x++) {
        const d1 = (x + y) % 6 === 0, d2 = (x - y + 60) % 6 === 0;
        if (d1 || d2) b.set(x, y, d1 ? C.ir3 : C.ir2);
      }
      b.rect(0, 2, 2, 8, C.ir2); b.rect(w - 2, 2, 2, 8, C.ir1);
      b.rect(0, 9, w, 2, C.ir2); b.rect(0, 10, w, 1, C.rimD); b.rect(2, 11, w - 4, 1, C.rim);
      for (let x = 4; x < w - 2; x += 8) b.set(x, 9, C.ir4);
      // chain shackles at the ends
      for (const ex of [6, w - 7]) { b.rect(ex - 2, 0, 5, 3, C.ir1); b.set(ex, 0, C.ir4); }
      b.rect(w / 2 - 2, 11, 4, 3, C.ir1); b.set(w / 2 - 1, 13, C.rim);
      return b;
    };
    layers.push({ buf: grate(GRATE_L.w), x: GRATE_L.x, y: GRATE_L.y, parallax: 1, follow: 'grateL' });
    layers.push({ buf: grate(GRATE_R.w), x: GRATE_R.x, y: GRATE_R.y, parallax: 1, follow: 'grateR' });
    {
      const w = CATWALK.w, b = A.buf(w, 24);
      b.rect(0, 0, w, 4, C.ir3); b.rect(0, 0, w, 1, C.stHi); b.rect(0, 1, w, 1, C.irHi); b.rect(0, 3, w, 1, C.ir1);
      for (let x = 3; x < w; x += 7) b.set(x, 2, C.ir1);
      // truss under the walk
      b.rect(2, 4, w - 4, 1, C.ir1); b.rect(2, 12, w - 4, 2, C.ir2); b.rect(2, 13, w - 4, 1, C.rimD);
      for (let x = 2; x < w - 2; x += 11) { b.line(x, 5, x + 5, 12, C.ir2); b.line(x + 11, 5, x + 6, 12, C.ir2); }
      // hanging work lamp
      b.rect(w / 2, 14, 1, 4, C.ir1); b.rect(w / 2 - 3, 18, 7, 2, C.ir2); b.rect(w / 2 - 2, 20, 5, 1, C.lv5); b.set(w / 2, 21, C.lv4);
      layers.push({ buf: b, x: CATWALK.x, y: CATWALK.y, parallax: 1, follow: 'catwalk' });
      // lamp glow (translucent)
      const gl = A.buf(40, 26);
      A.glow(gl, 20, 4, 18, P.lv4, 0.55);
      layers.push({ buf: gl, x: CATWALK.x + w / 2 - 20, y: CATWALK.y + 17, parallax: 1, alpha: 0.25, follow: 'catwalk' });
    }

    // ==== 13. Foreground silhouettes (front) ============================
    {
      const b = A.buf(1100, 640);
      const ox = 550, oy = 330; // buffer coords of the layer's world origin
      const fg = [hex('#0b0606'), hex('#170d0b'), hex('#7a3016'), hex('#c45a1c')];
      // bottom-left: big elbow pipe with a valve wheel
      const pipeSeg = (x0, y0, x1, y1, r) => {
        const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0));
        for (let i = 0; i <= n; i++) {
          const x = x0 + ((x1 - x0) * i) / n, y = y0 + ((y1 - y0) * i) / n;
          b.disc(x, y, r, fg[0]);
        }
      };
      pipeSeg(ox - 560, oy + 170, ox - 380, oy + 170, 22);
      pipeSeg(ox - 380, oy + 170, ox - 380, oy + 330, 22);
      b.disc(ox - 380, oy + 170, 26, fg[0]);
      // rim light on top-inner edges
      for (let x = ox - 560; x < ox - 380; x++) { b.set(x, oy + 148, fg[2]); }
      for (let y = oy + 170; y < oy + 330; y++) b.set(ox - 358, y, (y % 3) ? fg[2] : fg[3]);
      for (const fx of [ox - 470, ox - 430]) { b.rect(fx, oy + 144, 6, 52, fg[1]); b.rect(fx, oy + 144, 6, 1, fg[3]); }
      // valve wheel
      b.ring(ox - 380, oy + 132, 16, fg[0]); b.ring(ox - 380, oy + 132, 15, fg[0]); b.ring(ox - 380, oy + 132, 17, fg[2]);
      for (let a = 0; a < 5; a++) b.line(ox - 380, oy + 132, ox - 380 + Math.cos((a / 5) * TAU) * 15, oy + 132 + Math.sin((a / 5) * TAU) * 15, fg[0], 2);
      b.rect(ox - 382, oy + 134, 4, 14, fg[0]);
      // bottom-right: rock bank with a slag heap
      for (let x = ox + 330; x < 1100; x++) {
        const h = 70 + fbm(x * 0.02, 0, 81, 3) * 90 + (x - ox - 330) * 0.35;
        for (let y = Math.floor(640 - h); y < 640; y++) b.set(x, y, y < 640 - h + 2 ? fg[2] : fg[0]);
      }
      // top-left & top-right hanging chains with hooks
      chain(b, ox - 430, 0, ox - 430, oy - 250, [fg[0], fg[1], fg[2], fg[0]]);
      chain(b, ox + 470, 0, ox + 470, oy - 210, [fg[0], fg[1], fg[2], fg[0]]);
      for (const [hx, hy] of [[ox - 430, oy - 250], [ox + 470, oy - 210]]) {
        for (let a = 0; a <= 200; a += 6) { const t = (a / 180) * Math.PI; b.rect(Math.round(hx + Math.cos(t) * 9), Math.round(hy + 14 + Math.sin(t) * 9), 3, 3, a > 90 ? fg[2] : fg[0]); }
        b.rect(hx - 1, hy, 3, 8, fg[0]);
      }
      // top-right steam pipe
      pipeSeg(ox + 620, oy - 300, ox + 380, oy - 300, 14);
      pipeSeg(ox + 380, oy - 300, ox + 380, oy - 340, 14);
      for (let x = ox + 380; x < ox + 620; x++) b.set(x, oy - 286, fg[2]);
      layers.push({ buf: b, x: -ox, y: -oy, parallax: 1.3, z: 'front' });
    }

    // ==== Hazard sprites ================================================
    // Lava column segment (22×16), flowing upward, tiles vertically.
    {
      const frames = [];
      for (let f = 0; f < 4; f++) {
        const b = A.buf(22, 16);
        for (let y = 0; y < 16; y++) for (let x = 0; x < 22; x++) {
          const u = (x - 10.5) / 11;
          const ph = ((y + f * 4) / 16) * TAU;
          const n = fbm(x * 0.28 + Math.cos(ph) * 1.3, Math.sin(ph) * 1.3, 33, 2);
          if (Math.abs(u) > 0.82 + (n - 0.5) * 0.45) continue;
          const v = (1 - u * u) * 0.8 + (n - 0.5) * 0.7;
          b.set(x, y, v > 0.78 ? C.lv6 : v > 0.62 ? C.lv5 : v > 0.45 ? C.lv4 : v > 0.25 ? C.lv3 : v > 0.1 ? C.lv2 : C.lv1);
        }
        frames.push(b);
      }
      sprites.column = { frames, fps: 12 };
    }
    // Crown of the column (34×20)
    {
      const frames = [];
      for (let f = 0; f < 4; f++) {
        const b = A.buf(34, 22);
        b.ellipse(17, 14, 9, 7, C.lv3); b.ellipse(17, 15, 6, 6, C.lv4); b.ellipse(17, 16, 3, 4, C.lv5);
        for (let k = 0; k < 9; k++) {
          const a = Math.PI + (k / 8) * Math.PI + (f * 0.3), r = 7 + ((k * 5 + f * 3) % 7);
          const x = 17 + Math.cos(a) * r * 1.2, y = 14 + Math.sin(a) * r;
          b.disc(x, y, k % 3 === 0 ? 2 : 1, k % 2 ? C.lv4 : C.lv3);
        }
        b.rect(6, 21, 22, 1, C.lv3);
        frames.push(b);
      }
      sprites.crown = { frames, fps: 12 };
    }
    // Splash at the vent mouth (36×12)
    {
      const frames = [];
      for (let f = 0; f < 4; f++) {
        const b = A.buf(36, 12);
        b.ellipse(18, 10, 15, 3, C.lv2); b.ellipse(18, 10, 10, 2, C.lv4);
        for (let k = 0; k < 8; k++) {
          const s = k % 2 ? 1 : -1, d = 8 + ((k * 3 + f * 2) % 9);
          b.rect(18 + s * d, 8 - ((k + f) % 4) * 2, 2, 2, k % 3 ? C.lv3 : C.lv5);
        }
        frames.push(b);
      }
      sprites.splash = { frames, fps: 12 };
    }
    // Boiling telegraph at the vent mouth (28×10)
    {
      const frames = [];
      for (let f = 0; f < 4; f++) {
        const b = A.buf(28, 10);
        b.ellipse(14, 8, 12, 2, C.lv2); b.ellipse(14, 8, 8, 1, C.lv3);
        for (let k = 0; k < 4; k++) {
          const bx = 4 + ((k * 7 + f * 3) % 20), ph = (f + k) % 4;
          if (ph < 3) b.ring(bx, 7 - ph * 2, 1 + (ph > 0 ? 1 : 0), ph === 2 ? C.lv5 : C.lv4);
          else { b.set(bx - 2, 1, C.lv4); b.set(bx + 2, 2, C.lv3); }
        }
        frames.push(b);
      }
      sprites.boil = { frames, fps: 10 };
    }

    return {
      bg: P.void,
      layers,
      sprites,
      ambient: [
        { type: 'ember', rate: 7, colors: [P.lv3, P.lv4, P.lv5, P.lv2] },
        { type: 'ember', rate: 2, colors: [P.lv4, P.lv5], z: 'front' },
        { type: 'mote', rate: 2, colors: [P.ash, '#7a5f52'] },
      ],
    };
  },
};
