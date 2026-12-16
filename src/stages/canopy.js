// ELDERBOUGH CANOPY — a village in the crown of an impossibly large tree at
// golden hour. A plank deck across a colossal bough, a shelf-mushroom ledge on
// the left, a hanging woven leaf pad on the right and a rope-hung basket lift
// gliding along a sagging cable overhead. No hazards.
//
// WORLD SPACE: x → right, y → DOWN. The deck's top is y = 0, centre x = 0.

const DECK = { x: -170, y: 0, w: 340, h: 48 };
const SHROOM = { x: -150, y: -48, w: 68 };
const PAD = { x: 72, y: -74, w: 78 };

// Basket lift: the basket's centre follows x = A·sin(2πf/P) (max ≈ 1.03 px/frame)
// and the rim rides a shallow parabola (the cable sags in the middle). The cable
// itself is the same parabola raised by CABLE_L, so the ropes keep their length.
const LIFT_W = 56, LIFT_A = 118, LIFT_P = 720, LIFT_Y = -150, LIFT_SAG = 10, CABLE_L = 66;
const liftCX = (f) => LIFT_A * Math.sin((f / LIFT_P) * Math.PI * 2);
const pathY = (x) => LIFT_Y + LIFT_SAG * (1 - (x / LIFT_A) * (x / LIFT_A));
const cableY = (x) => pathY(x) - CABLE_L;
const ANCHOR_X = 206; // the cable's end pulleys sit at ±ANCHOR_X

// Swaying lanterns drawn from draw(): hook point, string length, phase.
const LANTERNS = [
  { x: -95, y: -57, len: 7, ph: 0.0 },
  { x: 57, y: -57, len: 7, ph: 2.1 },
  { x: 111, y: -66, len: 9, ph: 4.0 },
];

const C = {
  // canopy shadows → foliage
  sh0: '#0e1f22', sh1: '#15303a', sh2: '#1d4344', sh3: '#285548',
  lf0: '#386c50', lf1: '#4f8a57', lf2: '#7aae5c', lf3: '#bcd870',
  // haze / mist / sky
  hz0: '#5f8669', hz1: '#88a67a', hz2: '#b9bd84', hz3: '#e3d394',
  // golden light
  g0: '#fff3c2', g1: '#ffd77e', g2: '#f0a948', g3: '#c86a2c', g4: '#8a3f22',
  // wood / bark
  w0: '#22171a', w1: '#3f2a25', w2: '#634130', w3: '#8c5d3a', w4: '#b8844f', w5: '#e6b56e',
  // rope
  r0: '#d7b377', r1: '#8f6c45',
};

export default {
  id: 'canopy',
  name: 'Elderbough Canopy',
  blurb: 'A treetop village at golden hour. Ride the basket, mind the drop.',
  music: 'canopy',
  seed: 11,
  blast: { l: -400, r: 400, t: -300, b: 215 },
  camera: { l: -315, r: 315, t: -255, b: 135 },
  spawns: [[-110, 0], [110, 0], [-42, 0], [42, 0]],
  respawn: [0, -92],
  platforms: [
    { id: 'deck', ...DECK, type: 'solid' },
    { id: 'shroom', ...SHROOM, type: 'pass' },
    { id: 'pad', ...PAD, type: 'pass' },
    {
      id: 'lift', x: -LIFT_W / 2, y: pathY(0), w: LIFT_W, type: 'pass',
      move: (f) => { const cx = liftCX(f); return [cx - LIFT_W / 2, pathY(cx)]; },
    },
  ],

  draw(world, R, z) {
    if (z !== 'back') return;
    const f = world.frame;
    const lift = world.stage.platforms.find((p) => p.id === 'lift');
    const cx = lift.x + LIFT_W / 2, cy = cableY(cx);
    // basket bridle ropes up to the trolley hook
    R.line(lift.x + 4, lift.y + 1, cx, cy + 8, C.r1);
    R.line(lift.x + LIFT_W - 5, lift.y + 1, cx, cy + 8, C.r1);
    R.line(lift.x + 4, lift.y + 1, cx - 1, cy + 8, C.r0, 1, 0.35);
    // trolley pulley rolling on the cable (4 spokes: 8 frames cover 90°)
    const q = (Math.PI / 2) / 8;
    R.sprite('trolley', Math.round(cx) - 8, Math.round(cy) - 14, { frame: Math.floor(cx / 6 / q) });
    // the two end pulleys turn with the haul rope (6 spokes: 8 frames cover 60°)
    const q2 = (Math.PI / 3) / 8;
    const fr = Math.floor(cx / 9 / q2);
    R.sprite('wheel', -ANCHOR_X - 11, Math.round(cableY(-ANCHOR_X)) - 21, { frame: fr });
    R.sprite('wheel', ANCHOR_X - 11, Math.round(cableY(ANCHOR_X)) - 21, { frame: -fr, flip: true });
    // lanterns: hooks on posts / under the pad, plus one under the basket that
    // lags behind the lift's motion like a real pendulum
    const hang = (hx, hy, len, ang, ph) => {
      const lx = hx + Math.sin(ang) * len, ly = hy + Math.cos(ang) * len;
      R.line(hx, hy, lx, ly, C.w1);
      R.sprite('lantern', Math.round(lx) - 7, Math.round(ly) - 4, { frame: Math.floor(f / 7 + ph * 3) });
    };
    for (const L of LANTERNS) hang(L.x, L.y, L.len, 0.16 * Math.sin(f * 0.035 + L.ph) + 0.05 * Math.sin(f * 0.011 + L.ph * 2), L.ph);
    hang(cx, lift.y + 15, 6, 0.35 * (cx / LIFT_A) + 0.05 * Math.sin(f * 0.05), 1.3);
  },

  art(A) {
    const { hex, rnd, mix, noise, fbm, bayer } = A;
    const P = {};
    for (const k in C) P[k] = hex(C[k]);
    const layers = [];
    const sprites = {};

    // ---------------------------------------------------------- helpers
    // Erase opaque pixels with an ordered-dither ramp between rows y0 → y1
    // (so a layer dissolves into the mist below it).
    const fadeOut = (b, y0, y1) => {
      for (let y = Math.max(0, y0); y < b.h; y++) {
        const t = y >= y1 ? 1 : (y - y0) / (y1 - y0);
        for (let x = 0; x < b.w; x++) if (t > bayer(x, y)) b.set(x, y, 0);
      }
    };
    // Recolour opaque pixels towards a haze colour with a dither ramp (aerial perspective).
    const hazeRamp = (b, y0, y1, col, from, to) => {
      const c = hex(col);
      for (let y = Math.max(0, y0); y < Math.min(b.h, y1); y++) {
        const t = from + (to - from) * ((y - y0) / Math.max(1, y1 - y0));
        for (let x = 0; x < b.w; x++) if ((b.get(x, y) >>> 24) && t > bayer(x + 1, y + 2)) b.set(x, y, c);
      }
    };
    // A tall tree trunk with vertical bark grooves, lit from the left.
    // cols = [base, shade, dark, rim]
    const trunk = (b, cx, top, bot, w, cols, seed, { taper = 0.15, wob = 0.08, groove = 0.64 } = {}) => {
      const [c0, c1, c2, c3] = cols.map(hex);
      for (let y = Math.max(0, top); y < Math.min(b.h, bot); y++) {
        const t = (y - top) / Math.max(1, bot - top);
        const ww = w * (1 - taper * (1 - t)) * (1 + 0.05 * Math.sin(y * 0.04 + seed));
        const off = Math.sin(y * 0.011 + seed * 1.7) * w * wob;
        const l = Math.round(cx - ww / 2 + off), r = Math.round(cx + ww / 2 + off);
        for (let x = l; x <= r; x++) {
          const u = (x - l) / Math.max(1, r - l);
          const g = noise((x - l) * 0.5 + seed * 13, y * 0.03, seed);
          let c = c0;
          if (u > 0.6) c = c1;
          if (u > 0.85) c = c2;
          if (g > groove) c = u > 0.5 ? c2 : c1;
          else if (u < 0.1 || (u < 0.2 && g < 0.3)) c = c3;
          b.set(x, y, c);
        }
      }
    };
    // A side branch: tapering limb.
    const limb = (b, x0, y0, x1, y1, d0, d1, cols) => {
      const [c0, c1, c3] = cols.map(hex);
      b.taper(x0, y0 + 1, x1, y1 + 1, c1, d0, d1);
      b.taper(x0, y0, x1, y1, c0, Math.max(1, d0 - 1), Math.max(1, d1 - 1));
      b.taper(x0, y0 - Math.floor(d0 / 3), x1, y1 - Math.floor(d1 / 3), c3, 1, 1);
    };
    // Leaf clump. cols = [dark, mid, light, highlight]
    const clump = (b, cx, cy, r, cols, { tips = true } = {}) => {
      const [c0, c1, c2, c3] = cols.map(hex);
      const n = 3 + Math.round(r / 4);
      const parts = [];
      for (let i = 0; i < n; i++) {
        const a = rnd() * Math.PI * 2, d = rnd() * r * 0.6;
        parts.push([cx + Math.cos(a) * d * 1.3, cy + Math.sin(a) * d * 0.7, r * (0.35 + rnd() * 0.3)]);
      }
      for (const [x, y, rr] of parts) b.ellipse(x, y + 1, rr * 1.25, rr * 0.95, c0);
      for (const [x, y, rr] of parts) b.ellipse(x - rr * 0.15, y - rr * 0.2, rr * 1.05, rr * 0.72, c1);
      for (const [x, y, rr] of parts) b.ellipse(x - rr * 0.35, y - rr * 0.45, rr * 0.6, rr * 0.38, c2);
      for (const [x, y, rr] of parts) if (rr > 3) { b.set(x - rr * 0.5, y - rr * 0.6, c3); b.set(x - rr * 0.4, y - rr * 0.6, c3); }
      if (tips) for (let i = 0; i < r * 2.5; i++) {
        const [x, y, rr] = parts[Math.floor(rnd() * parts.length)];
        const a = rnd() * Math.PI * 2;
        const px = Math.round(x + Math.cos(a) * rr * 1.3), py = Math.round(y + Math.sin(a) * rr * 1.0);
        if (!(b.get(px, py) >>> 24)) { b.set(px, py, a > 0 && a < Math.PI ? c0 : c1); if (rnd() < 0.4) b.set(px + (Math.cos(a) > 0 ? 1 : -1), py + 1, c0); }
      }
    };
    // A small lit window (warm light, dark frame, cross mullion).
    const windowLit = (b, x, y, w, h, frameCol, cols = [C.g1, C.g2]) => {
      b.rect(x - 1, y - 1, w + 2, h + 2, hex(frameCol));
      b.ditherGradient(x, y, w, h, [[0, cols[0]], [1, cols[1]]]);
      if (w >= 4) b.rect(x + Math.floor(w / 2), y, 1, h, hex(frameCol));
      if (h >= 4) b.rect(x, y + Math.floor(h / 2), w, 1, hex(frameCol));
    };
    // Tree-house wrapped onto a trunk: ring deck, walls, peaked roof, windows.
    const hut = (b, x, y, w, hgt, cols, { roof = 'peak', lit = 2 } = {}) => {
      const [wall, wallSh, roofC, roofSh, deck, dark] = cols.map(hex);
      const deckW = w + 16;
      b.rect(x - 8, y, deckW, 2, deck);
      b.rect(x - 8, y + 2, deckW, 1, dark);
      for (let k = 0; k < 3; k++) b.line(x - 6 + k * Math.floor(deckW / 2.5), y + 3, x - 2 + k * Math.floor(deckW / 3.5), y + 10, dark);
      b.rect(x, y - hgt, w, hgt, wall);
      b.rect(x + Math.floor(w * 0.65), y - hgt, Math.ceil(w * 0.35), hgt, wallSh);
      for (let yy = y - hgt + 2; yy < y; yy += 3) b.rect(x, yy, w, 1, mix(wall, dark, 0.35));
      const rh = Math.round(w * 0.55);
      if (roof === 'peak') {
        b.poly([[x - 3, y - hgt + 1], [x + w / 2, y - hgt - rh], [x + w + 3, y - hgt + 1]], roofC);
        b.poly([[x + w / 2, y - hgt - rh], [x + w + 3, y - hgt + 1], [x + w / 2, y - hgt + 1]], roofSh);
        b.line(x - 3, y - hgt + 1, x + w / 2, y - hgt - rh, mix(roofC, P.g1, 0.35));
      } else {
        b.ellipse(x + w / 2, y - hgt, w / 2 + 3, rh * 0.8, roofC);
        b.ellipse(x + w / 2 + w * 0.2, y - hgt, w * 0.3, rh * 0.7, roofSh);
        b.rect(x - 4, y - hgt + 1, w + 8, 20, 0);
        b.rect(x, y - hgt, w, 1, dark);
      }
      for (let i = 0; i < lit; i++) {
        const wx = x + 2 + Math.round((i + 0.5) * (w - 4) / lit) - 2;
        windowLit(b, wx, y - hgt + Math.round(hgt * 0.3), 3, 3, C.w1);
      }
      b.rect(x, y - hgt, w, hgt, 0) && null;
    };
    // Rope bridge between (x0,y0) and (x1,y1) with a sag.
    const bridge = (b, x0, y0, x1, y1, sag, cols) => {
      const [plank, rope, dark] = cols.map(hex);
      const n = Math.abs(x1 - x0);
      let lastY = null;
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const x = Math.round(x0 + (x1 - x0) * t);
        const y = Math.round(y0 + (y1 - y0) * t + sag * 4 * t * (1 - t));
        const hy = Math.round(y0 + (y1 - y0) * t + sag * 0.6 * 4 * t * (1 - t)) - 6;
        b.set(x, y, i % 3 === 0 ? dark : plank);
        b.set(x, y + 1, dark);
        b.set(x, hy, rope);
        if (i % 6 === 0) for (let yy = hy + 1; yy < y; yy++) b.set(x, yy, rope);
        lastY = y;
      }
      return lastY;
    };
    // Tiny background lantern with a dithered glow.
    const tinyLantern = (b, x, y, r, glowCol, body = C.g1) => {
      A.glow(b, x, y + 1, r, glowCol, 0.55);
      b.set(x, y - 2, P.w0);
      b.rect(x - 1, y - 1, 3, 3, hex(body));
      b.set(x, y, P.g0);
    };
    // Seamlessly tileable horizontal mist wisps (single colour, dithered).
    const mistBand = (w, h, col, seed, dens = 0.5) => {
      const b = A.buf(w, h), c = hex(col);
      for (let y = 0; y < h; y++) {
        const v = 1 - Math.abs(y - h / 2) / (h / 2);
        for (let x = 0; x < w; x++) {
          const t = x / w;
          const n = fbm(x * 0.012, y * 0.09, seed, 3) * (1 - t) + fbm((x - w) * 0.012, y * 0.09, seed, 3) * t;
          const val = v * v * (n * 1.6 - 0.25) * dens * 2;
          if (val > bayer(x, y)) b.set(x, y, c);
        }
      }
      return b;
    };

    const leafCols = [C.sh2, C.sh3, C.lf0, C.lf1];

    // ------------------------------------------------------------ 1. sky
    const skyB = A.sky(640, 360, [
      [0, C.sh1], [0.16, C.sh3], [0.34, C.hz0], [0.5, C.hz2], [0.62, C.hz3], [0.7, '#f6e0a0'],
      [0.8, C.hz2], [0.9, C.hz1], [1, C.hz0],
    ]);
    A.glow(skyB, 190, 236, 120, C.hz3, 0.85);
    A.glow(skyB, 190, 236, 60, '#f6e0a0', 0.9);
    A.glow(skyB, 190, 236, 26, C.g0, 1);
    skyB.ellipse(190, 236, 12, 12, P.g0);
    // dark canopy ceiling: soft-edged foliage masses hanging across the top
    for (let x = 0; x < 640; x++) {
      const d = 28 + 34 * fbm(x * 0.012, 3, 41, 4) + 14 * Math.max(0, Math.sin(x * 0.02 + 1));
      for (let y = 0; y < d + 6; y++) {
        if (y < d) skyB.set(x, y, y < d - 5 ? P.sh1 : P.sh2);
        else if ((d + 6 - y) / 6 > bayer(x, y)) skyB.set(x, y, P.sh2);
      }
    }
    // a few bright gaps in the leaf ceiling
    for (let i = 0; i < 26; i++) {
      const x = Math.floor(rnd() * 640), y = 6 + Math.floor(rnd() * 26);
      skyB.ellipse(x, y, 1 + rnd() * 2.5, 1 + rnd() * 1.5, rnd() < 0.5 ? P.hz2 : P.hz1);
    }
    layers.push({ buf: skyB, x: -320, y: -180, parallax: 0 });

    // ------------------------------------------- 2. far trunks in the haze
    const far = A.buf(820, 420); // world x -410, y -240
    const farCols = ['#8fa77c', '#7f9a73', '#738f6c', '#c8c58c'];
    for (const [cx, w, s] of [[40, 22, 1], [120, 14, 2], [205, 30, 3], [330, 18, 4], [470, 36, 5], [560, 12, 6], [640, 26, 7], [760, 20, 8], [800, 14, 9]]) {
      trunk(far, cx, 0, 420, w, farCols, s, { taper: 0.05 });
      // branches fork up into the canopy
      const side = s % 2 ? 1 : -1;
      limb(far, cx, 120 + s * 9, cx + side * (30 + w), 50 + s * 5, Math.max(3, w / 3), 2, [farCols[1], farCols[2], farCols[3]]);
    }
    for (let i = 0; i < 22; i++) clump(far, rnd() * 820, 20 + rnd() * 50, 18 + rnd() * 18, ['#6f8d6c', '#7e9b74', '#93ad80', '#b9c38c'], { tips: false });
    // a far bridge and huts as pale silhouettes
    bridge(far, 205, 210, 330, 205, 10, ['#6f8a6a', '#6f8a6a', '#66805f']);
    hut(far, 458, 170, 22, 13, ['#7d9772', '#728c69', '#6d8766', '#66805f', '#6f8a6a', '#5f7a5c'], { lit: 2 });
    hazeRamp(far, 200, 420, C.hz2, 0, 0.6);
    fadeOut(far, 300, 410);
    layers.push({ buf: far, x: -410, y: -240, parallax: 0.1 });

    // -------------------------------------------------- 3. god-rays
    const rays = A.buf(860, 470); // world x -430, y -250
    const rayC = P.g0;
    const ox = 60, oy = -120; // rays fan out from the low sun up-left
    const beams = [[0.42, 0.035], [0.55, 0.05], [0.66, 0.025], [0.78, 0.06], [0.93, 0.03], [1.05, 0.045], [1.18, 0.02]];
    for (let y = 0; y < rays.h; y++) for (let x = 0; x < rays.w; x++) {
      const a = Math.atan2(y - oy, x - ox), d = Math.hypot(x - ox, y - oy);
      let v = 0;
      for (const [ba, bw] of beams) v = Math.max(v, 1 - Math.abs(a - ba) / bw);
      if (v <= 0) continue;
      const fade = Math.min(1, d / 200) * Math.max(0, 1 - d / 900);
      if (v * fade * 0.9 > bayer(x, y)) rays.set(x, y, rayC);
    }
    layers.push({ buf: rays, x: -430, y: -250, parallax: 0.16, alpha: 0.22 });

    // -------------------------------------------------- 4. mist band (far)
    layers.push({ buf: mistBand(900, 80, C.hz3, 61, 0.55), x: -450, y: 30, parallax: 0.2, repeatX: true, drift: 0.05, alpha: 0.55 });

    // --------------------------- 5. middle trunks: tree-houses & rope bridges
    const mid = A.buf(880, 440); // world x -440, y -250
    const midCols = [C.hz0, '#52786a', '#466b60', C.hz3];
    const mids = [[70, 38, 11], [250, 28, 12], [430, 50, 13], [640, 32, 14], [800, 44, 15]];
    for (const [cx, w, s] of mids) trunk(mid, cx, 0, 440, w, midCols, s, { taper: 0.08 });
    limb(mid, 250, 150, 320, 95, 8, 3, [C.hz0, '#466b60', C.hz3]);
    limb(mid, 640, 120, 560, 70, 9, 3, [C.hz0, '#466b60', C.hz3]);
    limb(mid, 70, 90, 10, 40, 8, 3, [C.hz0, '#466b60', C.hz3]);
    for (let i = 0; i < 26; i++) clump(mid, rnd() * 880, 10 + rnd() * 70, 16 + rnd() * 20, ['#3f6656', '#4d7560', '#6a8f6a', '#a6b67c']);
    clump(mid, 325, 92, 16, ['#3f6656', '#4d7560', '#6a8f6a', '#a6b67c']);
    clump(mid, 555, 68, 18, ['#3f6656', '#4d7560', '#6a8f6a', '#a6b67c']);
    const midHut = ['#86745a', '#6c6050', '#9a5f3e', '#7a4c36', '#6e5a45', '#3d4c44'];
    hut(mid, 410, 200, 34, 20, midHut, { lit: 2 });
    hut(mid, 236, 260, 24, 15, midHut, { roof: 'dome', lit: 1 });
    hut(mid, 625, 150, 26, 16, midHut, { lit: 2 });
    hut(mid, 785, 238, 30, 17, midHut, { roof: 'dome', lit: 2 });
    bridge(mid, 95, 228, 222, 262, 12, ['#7a6a50', '#a08a60', '#4c4a40']);
    bridge(mid, 262, 262, 405, 202, 10, ['#7a6a50', '#a08a60', '#4c4a40']);
    bridge(mid, 460, 202, 618, 152, 8, ['#7a6a50', '#a08a60', '#4c4a40']);
    bridge(mid, 662, 152, 776, 240, 14, ['#7a6a50', '#a08a60', '#4c4a40']);
    for (const [x, y] of [[150, 248], [330, 238], [535, 185], [720, 210], [200, 252], [590, 165]]) tinyLantern(mid, x, y + 2, 5, C.g1, C.g2);
    hazeRamp(mid, 220, 440, C.hz1, 0, 0.55);
    fadeOut(mid, 330, 430);
    layers.push({ buf: mid, x: -440, y: -250, parallax: 0.3 });

    // -------------------------------------------------- 6. mist band (mid)
    layers.push({ buf: mistBand(900, 70, C.hz2, 77, 0.6), x: -450, y: 60, parallax: 0.38, repeatX: true, drift: 0.09, alpha: 0.5 });

    // ---------------------- 7. near trunks (flickering lanterns: 3 frames)
    const near = A.buf(940, 470); // world x -470, y -270
    const nearCols = ['#2f5a50', C.sh3, C.sh2, '#a9b377'];
    trunk(near, 60, 0, 470, 70, nearCols, 21, { taper: 0.06 });
    trunk(near, 870, 0, 470, 82, nearCols, 22, { taper: 0.06 });
    trunk(near, 205, 0, 470, 26, nearCols, 23, { taper: 0.1 });
    trunk(near, 740, 0, 470, 30, nearCols, 24, { taper: 0.1 });
    limb(near, 95, 140, 190, 80, 12, 4, ['#2f5a50', C.sh2, '#a9b377']);
    limb(near, 830, 110, 760, 60, 12, 4, ['#2f5a50', C.sh2, '#a9b377']);
    for (let i = 0; i < 18; i++) clump(near, rnd() * 940, 6 + rnd() * 60, 20 + rnd() * 20, [C.sh1, C.sh2, C.sh3, '#5d8a5e']);
    clump(near, 190, 78, 22, [C.sh1, C.sh2, C.sh3, '#5d8a5e']);
    clump(near, 760, 58, 22, [C.sh1, C.sh2, C.sh3, '#5d8a5e']);
    const nearHut = ['#7a5a40', '#5c4434', '#8f4a2c', '#6a3624', '#5a4232', C.sh1];
    hut(near, 30, 250, 52, 28, nearHut, { lit: 3 });
    hut(near, 838, 196, 56, 30, nearHut, { roof: 'dome', lit: 3 });
    bridge(near, 112, 250, 196, 290, 10, ['#6e5038', '#b08a58', C.sh1]);
    bridge(near, 214, 290, 728, 246, 26, ['#6e5038', '#b08a58', C.sh1]);
    bridge(near, 752, 246, 822, 196, 8, ['#6e5038', '#b08a58', C.sh1]);
    // hanging lantern strings along the long bridge
    const nearLamps = [];
    for (let i = 1; i < 10; i++) {
      const t = i / 10, x = Math.round(214 + (728 - 214) * t);
      const y = Math.round(290 + (246 - 290) * t + 26 * 0.6 * 4 * t * (1 - t)) - 6;
      nearLamps.push([x, y + 5]);
      near.set(x, y + 1, P.w1); near.set(x, y + 2, P.w1);
    }
    nearLamps.push([40, 232], [70, 232], [850, 176], [880, 176], [196, 275], [760, 228]);
    hazeRamp(near, 260, 470, C.hz1, 0, 0.45);
    fadeOut(near, 360, 465);
    const nearFrames = [0, 1, 2].map((k) => {
      const b = near.clone();
      nearLamps.forEach(([x, y], i) => tinyLantern(b, x, y, 6 + ((i + k) % 3 === 0 ? 2 : (i + k) % 3 === 1 ? 1 : 0), C.g2, k === 2 && i % 2 ? C.g2 : C.g1));
      return b;
    });
    layers.push({ frames: nearFrames, fps: 5, x: -470, y: -270, parallax: 0.55 });

    // ----------------------- 8. the great mossy trunk behind the deck
    const TW = 330, TH = 440, TX = -165, TY = -400; // world origin of the buffer
    const T = A.buf(TW, TH);
    const tl = (wx) => wx - TX, tt = (wy) => wy - TY;
    {
      const cx = tl(0);
      for (let y = 0; y < TH; y++) {
        const wy = y + TY;
        const hw = 112 + 6 * Math.sin(wy * 0.02) + (wy > -60 ? Math.pow((wy + 60) / 100, 2) * 40 : 0);
        const off = Math.sin(wy * 0.008) * 4;
        const l = Math.round(cx - hw + off), r = Math.round(cx + hw + off);
        for (let x = Math.max(0, l); x <= Math.min(TW - 1, r); x++) {
          const u = (x - l) / (r - l);
          const g = noise((x - l) * 0.22, y * 0.022, 31) * 0.7 + noise((x - l) * 0.6, y * 0.05, 32) * 0.3;
          let c = '#4e4035';
          if (u > 0.45) c = '#41362f';
          if (u > 0.72) c = '#2f2a2a';
          if (u > 0.9) c = '#232026';
          if (g > 0.6) c = u > 0.5 ? '#1f1c22' : '#2f2a2a';
          else if (g < 0.3 && u < 0.6) c = '#6a5440';
          if (u < 0.05 || (u < 0.12 && g < 0.42)) c = '#9c7c50';
          if (u < 0.02) c = '#c79c5a';
          T.set(x, y, hex(c));
        }
      }
      // moss: on the upper-left sides of the bark ridges and in patches
      for (let y = 1; y < TH; y++) for (let x = 0; x < TW; x++) {
        if (!(T.get(x, y) >>> 24)) continue;
        const m = fbm(x * 0.05, y * 0.04, 37, 3);
        if (m > 0.6 && !(T.get(x, y - 1) >>> 24 === 0)) {
          const lit = x < cx;
          T.set(x, y, m > 0.68 ? (lit ? P.lf1 : P.lf0) : (lit ? P.lf0 : P.sh3));
          if (m > 0.72 && lit && (x + y) % 3 === 0) T.set(x, y, P.lf2);
        }
      }
      // carved doorway (sill hidden behind the deck)
      const dx = cx, dTop = tt(-58), dBot = tt(26), dw = 17;
      for (let y = dTop - 6; y < dBot; y++) for (let x = dx - dw - 5; x <= dx + dw + 5; x++) {
        const ry = y - (dTop + dw);
        const inArch = (yy, rr) => (yy >= 0 ? Math.abs(x - dx) <= rr : Math.hypot(x - dx, yy) <= rr);
        if (inArch(ry, dw + 5) && !inArch(ry, dw + 2)) T.set(x, y, (x + y) % 5 === 0 ? P.w2 : (x < dx ? P.w4 : P.w3));
        else if (inArch(ry, dw + 2) && !inArch(ry, dw)) T.set(x, y, P.w1);
      }
      // warm interior: gradient + glimpse of a spiral stair
      for (let y = dTop; y < dBot; y++) for (let x = dx - dw; x <= dx + dw; x++) {
        const ry = y - (dTop + dw);
        if (!(ry >= 0 ? true : Math.hypot(x - dx, ry) <= dw - 0.5)) continue;
        if (Math.abs(x - dx) > dw) continue;
        const t = (y - dTop) / (dBot - dTop);
        const glowT = 1 - Math.min(1, Math.hypot((x - dx) / dw, (y - dTop - 30) / 40));
        let c = t < 0.35 ? (glowT > bayer(x, y) ? P.g1 : P.g2) : glowT * 0.9 > bayer(x, y) ? P.g2 : P.g3;
        T.set(x, y, c);
      }
      for (let k = 0; k < 7; k++) { // stair treads curling up the inside wall
        const sy = dTop + 58 - k * 7, sx = dx + 9 - k * 3;
        T.rect(sx - 6, sy, 10, 2, P.g4); T.rect(sx - 6, sy, 10, 1, P.g3);
      }
      // glyph carvings around the arch (invented runes)
      const glyph = (gx, gy, k) => {
        const c = P.w5;
        if (k % 3 === 0) { T.set(gx, gy, c); T.set(gx, gy + 1, c); T.set(gx, gy + 2, c); T.set(gx + 1, gy, c); }
        else if (k % 3 === 1) { T.set(gx, gy, c); T.set(gx + 1, gy + 1, c); T.set(gx, gy + 2, c); }
        else { T.set(gx, gy + 1, c); T.set(gx + 1, gy, c); T.set(gx + 1, gy + 2, c); T.set(gx + 1, gy + 1, c); }
      };
      for (let k = 0; k < 13; k++) {
        const a = Math.PI + (k / 12) * Math.PI;
        glyph(Math.round(dx + Math.cos(a) * (dw + 3.5)) - 1, Math.round(dTop + dw + Math.sin(a) * (dw + 3.5)) - 1, k);
      }
      for (let y = dTop + dw + 4; y < tt(0); y += 6) { glyph(dx - dw - 5, y, y); glyph(dx + dw + 4, y, y + 1); }
      // round window above the door
      const rwx = dx, rwy = tt(-100);
      T.ellipse(rwx, rwy, 10, 10, P.w1); T.ellipse(rwx, rwy, 9, 9, P.w3); T.ellipse(rwx, rwy, 7, 7, P.g2);
      T.ellipse(rwx - 1, rwy - 1, 5, 5, P.g1);
      T.rect(rwx - 7, rwy, 15, 1, P.w1); T.rect(rwx, rwy - 7, 1, 15, P.w1);
      // small arched windows higher up
      for (const [wx, wy] of [[-62, -190], [48, -262], [-20, -330]]) {
        const x0 = tl(wx), y0 = tt(wy);
        T.ellipse(x0 + 3, y0, 5, 5, P.w1); T.rect(x0 - 2, y0, 11, 10, P.w1);
        T.ellipse(x0 + 3, y0, 3, 3, P.g1); T.ditherGradient(x0, y0, 7, 8, [[0, C.g1], [1, C.g2]]);
        T.rect(x0 + 3, y0 - 3, 1, 11, P.w1);
        T.rect(x0 - 3, y0 + 10, 13, 2, P.w3); T.rect(x0 - 3, y0 + 10, 13, 1, P.w4);
      }
      // spiral stair planks winding up the trunk (left side going up, right side higher)
      const stair = (x0, y0, x1, y1, n) => {
        for (let i = 0; i <= n; i++) {
          const t = i / n, x = Math.round(x0 + (x1 - x0) * t), y = Math.round(y0 + (y1 - y0) * t);
          T.rect(x - 5, y, 11, 2, P.w2); T.rect(x - 5, y, 11, 1, P.w4); T.set(x - 4, y + 2, P.w1); T.set(x + 4, y + 2, P.w1);
        }
        for (let i = 0; i <= n * 6; i++) { // rope hand-line
          const t = i / (n * 6), x = Math.round(x0 + (x1 - x0) * t), y = Math.round(y0 + (y1 - y0) * t) - 9 + Math.round(Math.sin(t * n * Math.PI) * 1.5);
          T.set(x, y, P.r1);
        }
      };
      stair(tl(-40), tt(-20), tl(-95), tt(-120), 9);
      stair(tl(-95), tt(-150), tl(-30), tt(-225), 8);
      stair(tl(25), tt(-240), tl(90), tt(-300), 7);
      // a carved sign board by the door with invented lettering
      const sx = tl(36), sy = tt(-44);
      T.rect(sx, sy, 22, 9, P.w1); T.rect(sx + 1, sy + 1, 20, 7, P.w3); T.rect(sx + 1, sy + 1, 20, 1, P.w4);
      for (let k = 0; k < 5; k++) glyph(sx + 3 + k * 4, sy + 3, k + 2);
      T.set(sx + 2, sy - 1, P.r1); T.set(sx + 19, sy - 1, P.r1); T.line(sx + 2, sy - 1, sx + 11, sy - 5, P.r1); T.line(sx + 19, sy - 1, sx + 11, sy - 5, P.r1);
      // hanging moss strands from bark ledges
      for (let i = 0; i < 40; i++) {
        let x = Math.floor(rnd() * TW), y = Math.floor(rnd() * (TH - 140));
        if (!(T.get(x, y) >>> 24) || Math.abs(x - dx) < dw + 8 && y > tt(-120)) continue;
        const len = 4 + Math.floor(rnd() * 14);
        for (let k = 0; k < len; k++) { if (T.get(x, y + k) >>> 24) T.set(x, y + k, k < 2 ? P.lf1 : P.lf0); if (rnd() < 0.2) x += rnd() < 0.5 ? 1 : -1; }
      }
      // fade into the mist far below the deck
      hazeRamp(T, tt(40), TH, C.hz0, 0, 0.7);
      fadeOut(T, tt(60), TH);
    }
    const trunkLamps = [[-70, -86], [70, -86], [-62, -172], [48, -244]];
    const trunkFrames = [0, 1, 2].map((k) => {
      const b = T.clone();
      trunkLamps.forEach(([wx, wy], i) => {
        const x = tl(wx), y = tt(wy);
        b.line(x, y - 9, x, y - 4, P.w0);
        b.rect(x - 3, y - 10, 7, 1, P.w1);
        A.glow(b, x, y + 1, 9 + ((i + k) % 3), C.g2, 0.45);
        b.rect(x - 2, y - 4, 5, 1, P.w0); b.rect(x - 2, y - 3, 5, 6, P.g2); b.rect(x - 1, y - 3, 3, 6, P.g1); b.set(x, y - 1, P.g0); b.rect(x - 2, y + 3, 5, 1, P.w0);
      });
      return b;
    });
    layers.push({ frames: trunkFrames, fps: 5, x: TX, y: TY, parallax: 0.92 });

    // ------------------------------- 9. deck props, cable, ropes (parallax 1)
    const PX = -300, PY = -320;
    const props = A.buf(600, 330);
    const px = (wx) => wx - PX, py = (wy) => wy - PY;
    // overhead cable: same parabola as the basket path, raised by CABLE_L
    for (let wx = -ANCHOR_X; wx <= ANCHOR_X; wx++) {
      const y = py(Math.round(cableY(wx)));
      props.set(px(wx), y, P.r0); props.set(px(wx), y + 1, P.r1); props.set(px(wx), y + 2, P.w1);
      if (wx % 4 === 0) props.set(px(wx), y + 1, P.r0);
    }
    // the cable's anchor posts: crooked limbs reaching in from the canopy corners
    for (const s of [-1, 1]) {
      const ax = s * ANCHOR_X, ay = Math.round(cableY(ax)) - 10;
      const lc = [C.w2, C.w1, C.w4];
      limb(props, px(s * 300), py(-322), px(ax + s * 8), py(ay - 6), 16, 9, lc);
      limb(props, px(ax + s * 8), py(ay - 6), px(ax + s * 2), py(ay + 2), 9, 7, lc);
      // iron bracket holding the pulley axle
      props.rect(px(ax) - 2, py(ay) - 4, 5, 6, P.w0);
      // cable continues up over the wheel and down to a counterweight
      props.line(px(ax + s * 10), py(ay + 2), px(ax + s * 11), py(ay + 44), P.r1);
      props.rect(px(ax + s * 11) - 3, py(ay + 44), 7, 8, P.w1); props.rect(px(ax + s * 11) - 2, py(ay + 45), 5, 1, P.w3);
      clump(props, px(s * 262), py(-300), 22, leafCols);
      clump(props, px(ax + s * 18), py(ay - 16), 12, leafCols);
    }
    // leaf pad suspension ropes (they vanish up into the foliage)
    props.line(px(PAD.x + 3), py(PAD.y), px(PAD.x + 18), py(-320), P.r1);
    props.line(px(PAD.x + PAD.w - 4), py(PAD.y), px(PAD.x + PAD.w - 20), py(-320), P.r1);
    // the gnarled upright limb that carries the shelf mushroom
    {
      const lc = [C.w2, C.w1, C.w4];
      const sxw = SHROOM.x - 6;
      for (let wy = -104; wy < 0; wy++) {
        const t = (wy + 104) / 104;
        const hw = 5 + t * 3 + (wy > -10 ? (wy + 10) * 0.6 : 0);
        const off = Math.round(Math.sin(wy * 0.06) * 2);
        for (let x = Math.round(-hw); x <= Math.round(hw); x++) {
          const u = (x + hw) / (2 * hw);
          let c = u < 0.2 ? P.w4 : u < 0.6 ? P.w2 : P.w1;
          if (noise(x * 0.6 + 3, wy * 0.08, 51) > 0.68) c = P.w1;
          props.set(px(sxw + x + off), py(wy), c);
        }
      }
      limb(props, px(sxw), py(-96), px(sxw - 18), py(-128), 5, 2, lc);
      limb(props, px(sxw + 1), py(-100), px(sxw + 14), py(-122), 4, 2, lc);
      clump(props, px(sxw - 20), py(-130), 11, [C.sh3, C.lf0, C.lf1, C.lf2]);
      clump(props, px(sxw + 15), py(-124), 9, [C.sh3, C.lf0, C.lf1, C.lf2]);
      // a couple of tiny decorative shelf fungi lower down
      for (const [wy, w] of [[-22, 7], [-78, 6]]) {
        props.ellipse(px(sxw - 6), py(wy), w, 3, P.g3); props.rect(px(sxw - 6 - w), py(wy) + 1, w * 2 + 1, 3, 0);
        props.rect(px(sxw - 6 - w + 1), py(wy) - 2, w * 2 - 1, 1, P.g2);
        props.rect(px(sxw - 6 - w + 1), py(wy) + 1, w * 2 - 1, 1, P.w5);
      }
    }
    // rope railing along the back edge of the deck
    const posts = [-128, -64, 18, 84, 138];
    for (const x of posts) {
      props.rect(px(x) - 1, py(-18), 3, 18, P.w1); props.rect(px(x) - 1, py(-18), 1, 18, P.w3);
      props.rect(px(x) - 2, py(-19), 5, 2, P.w2); props.rect(px(x) - 2, py(-19), 5, 1, P.w4);
    }
    for (let i = 0; i + 1 < posts.length; i++) {
      const a = posts[i], b2 = posts[i + 1];
      for (let x = a + 2; x < b2 - 1; x++) {
        const t = (x - a) / (b2 - a), y = -15 + Math.round(5 * 4 * t * (1 - t));
        props.set(px(x), py(y), P.r1);
        if (x % 3 === 0) props.set(px(x), py(y) - 1, P.r0);
      }
    }
    // lantern posts (crooks)
    for (const L of LANTERNS.slice(0, 2)) {
      const bx = L.x - 9;
      props.rect(px(bx) - 1, py(L.y - 3), 3, -(L.y - 3), P.w1); props.rect(px(bx) - 1, py(L.y - 3), 1, -(L.y - 3), P.w3);
      props.rect(px(bx) - 1, py(L.y - 4), 11, 2, P.w1); props.rect(px(bx), py(L.y - 4), 9, 1, P.w3);
      props.rect(px(L.x) - 1, py(L.y - 2), 2, 2, P.w0);
      props.line(px(bx + 1), py(L.y + 2), px(bx + 5), py(L.y - 2), P.w1);
      props.rect(px(bx) - 3, py(-3), 7, 3, P.w1); props.rect(px(bx) - 3, py(-3), 7, 1, P.w2);
    }
    // barrels, a crate, a rope coil and a planter of sun-orange flowers
    const barrel = (x, y) => {
      props.ellipse(px(x), py(y - 7), 6, 7, P.w2);
      props.rect(px(x) - 6, py(y - 13), 13, 13, P.w2);
      props.rect(px(x) - 6, py(y - 13), 3, 13, P.w3); props.rect(px(x) - 5, py(y - 13), 1, 13, P.w4);
      props.rect(px(x) + 4, py(y - 13), 3, 13, P.w1);
      for (const yy of [y - 11, y - 3]) props.rect(px(x) - 6, py(yy), 13, 1, P.w0);
      props.rect(px(x) - 5, py(y - 14), 11, 1, P.w3);
    };
    barrel(122, 0); barrel(136, 0);
    props.rect(px(110), py(-26), 16, 12, P.w1); props.rect(px(111), py(-25), 14, 10, P.w3);
    props.line(px(111), py(-25), px(124), py(-16), P.w2); props.rect(px(111), py(-25), 14, 1, P.w4);
    props.ellipse(px(-24), py(-3), 7, 3, P.r1); props.ellipse(px(-24), py(-4), 5, 2, P.r0); props.ellipse(px(-24), py(-4), 2, 1, P.r1);
    props.rect(px(-138), py(-8), 14, 8, P.w2); props.rect(px(-138), py(-8), 14, 1, P.w4); props.rect(px(-126), py(-8), 2, 8, P.w1);
    for (let i = 0; i < 7; i++) {
      const fx = -136 + i * 2, fy = -10 - (i % 3) * 2;
      props.line(px(fx), py(-8), px(fx), py(fy), P.lf0);
      props.set(px(fx), py(fy) - 1, i % 2 ? P.g2 : P.g1); props.set(px(fx) + 1, py(fy) - 1, P.g3);
    }
    layers.push({ buf: props, x: PX, y: PY, parallax: 1 });

    // --------------------------------- 10. the deck and the colossal bough
    const DX = -200, DY = -10, TOP = 10;
    const deck = A.buf(400, 230);
    const dl = (wx) => wx - DX;
    {
      const x0 = dl(DECK.x), x1 = dl(DECK.x + DECK.w) - 1, cx = (x0 + x1) / 2;
      // bough body: rounded underside, radial bark grooves, lit from upper-left
      const D = 150, B0 = TOP + 16;
      const gcx = cx - 30, gcy = TOP - 90;
      for (let y = B0; y < B0 + D; y++) {
        const d = (y - B0) / D;
        const hw = 168 * Math.pow(Math.max(0, 1 - Math.pow(d, 2.4)), 0.5) * (1 - 0.05 * d);
        const off = Math.round(-d * d * 30);
        const l = Math.round(cx - hw + off), r = Math.round(cx + hw + off);
        for (let x = l; x <= r; x++) {
          const u = (x - l) / Math.max(1, r - l);
          const ang = Math.atan2(y - gcy, x - gcx), dist = Math.hypot(x - gcx, y - gcy);
          const g = noise(ang * 60, dist * 0.04, 71) * 0.75 + noise(ang * 160, dist * 0.1, 72) * 0.25;
          const lightv = (1 - u) * 0.7 + (1 - d) * 0.5;
          let c = lightv > 0.85 ? '#7a5a40' : lightv > 0.62 ? '#5e4535' : lightv > 0.42 ? '#44342e' : '#2e2529';
          if (g > 0.62) c = lightv > 0.7 ? '#4a372f' : '#231d22';
          else if (g < 0.28 && lightv > 0.55) c = '#93704c';
          if ((u < 0.025 || (u < 0.05 && g < 0.45)) && d < 0.8) c = '#c7954f';
          if (d > 0.82) c = mix(hex(c), hex('#1d2a2c'), 0.5) >>> 0;
          deck.set(x, y, typeof c === 'number' ? c : hex(c));
        }
      }
      // knot holes
      for (const [kx, ky, kr] of [[cx - 80, B0 + 40, 6], [cx + 70, B0 + 26, 4], [cx - 10, B0 + 92, 5]]) {
        deck.ellipse(kx, ky, kr + 2, kr * 0.8 + 2, hex('#93704c')); deck.ellipse(kx + 1, ky + 1, kr + 1, kr * 0.8 + 1, hex('#2e2529'));
        deck.ellipse(kx + 1, ky + 1, kr - 1, kr * 0.6, hex('#140f14'));
      }
      // moss on the shoulders of the bough + hanging moss beards
      for (let x = x0; x <= x1; x++) for (let y = B0; y < B0 + 70; y++) {
        if (!(deck.get(x, y) >>> 24)) continue;
        const m = fbm(x * 0.07, y * 0.09, 81, 3);
        const edgeT = (y - B0) / 70;
        if (m - edgeT * 0.25 > 0.55) deck.set(x, y, m > 0.66 ? P.lf1 : m > 0.6 ? P.lf0 : P.sh3);
      }
      for (let i = 0; i < 34; i++) {
        const x = Math.round(x0 + 14 + rnd() * (x1 - x0 - 28));
        let y = B0 + 2;
        while (y < 228 && deck.get(x, y + 1) >>> 24) y++;
        y -= Math.floor(rnd() * 6);
        const len = 6 + Math.floor(rnd() * 26);
        let xx = x;
        for (let k = 0; k < len; k++) { deck.set(xx, y + k, k < len * 0.3 ? P.lf0 : k < len - 2 ? P.sh3 : P.sh2); if (rnd() < 0.25) xx += rnd() < 0.5 ? -1 : 1; }
      }
      // dangling roots / vines below the tip
      for (let i = 0; i < 9; i++) {
        let x = Math.round(cx - 60 + rnd() * 100 - 20), y = B0 + D - 30 + Math.floor(rnd() * 18);
        if (!(deck.get(x, y) >>> 24)) continue;
        const len = 20 + Math.floor(rnd() * 30);
        for (let k = 0; k < len; k++) { deck.set(x, y + k, k % 6 === 5 ? P.lf0 : P.sh2); if (k % 5 === 0 && rnd() < 0.5) x += rnd() < 0.5 ? -1 : 1; if (k % 9 === 4) deck.set(x + 1, y + k, P.lf1); }
      }
      // ambient occlusion under the deck boards
      A.shadeBelow(deck, x0, B0, x1 - x0 + 1, 8, '#231d22', 0.7, 0);
      deck.ellipse(cx, B0 + 1, 120, 2, 0) && null;

      // planks: top walking strip, plank end-grain fascia, lashed log beam
      const top = TOP;
      deck.rect(x0, top, x1 - x0 + 1, 1, P.w5);              // bright top edge = y 0
      deck.rect(x0, top + 1, x1 - x0 + 1, 3, P.w4);
      for (let x = x0; x <= x1; x++) if (noise(x * 0.3, 1, 91) > 0.62) deck.set(x, top + 2, P.w3);
      // plank ends (the boards run toward the viewer)
      let x = x0;
      let k = 0;
      while (x <= x1) {
        const w = Math.min(x1 - x + 1, 9 + Math.floor(rnd() * 4));
        const tone = rnd();
        const body = tone < 0.3 ? P.w2 : P.w3, hi = tone < 0.3 ? P.w3 : P.w4;
        deck.rect(x, top + 4, w, 6, body);
        deck.rect(x, top + 4, w, 1, hi);
        deck.rect(x, top + 9, w, 1, P.w1);
        deck.rect(x, top + 4, 1, 6, P.w0);
        deck.set(x + Math.floor(w / 2), top + 6, P.w1);            // end-grain ring
        deck.set(x + Math.floor(w / 2) + 1, top + 7, P.w2);
        if (k % 3 === 1) { deck.set(x + 2, top + 5, hex('#cfc6b0')); }  // peg
        deck.set(x, top + 1, P.w3); deck.set(x, top + 2, P.w3);   // seam on the walking strip
        x += w; k++;
      }
      deck.rect(x1, top + 1, 1, 9, P.w1);
      // the main beam (a trimmed log) lashed to the bough
      deck.rect(x0, top + 10, x1 - x0 + 1, 8, P.w2);
      deck.rect(x0, top + 10, x1 - x0 + 1, 1, P.w1);
      deck.rect(x0, top + 11, x1 - x0 + 1, 1, P.w4);
      deck.rect(x0, top + 12, x1 - x0 + 1, 1, P.w3);
      deck.rect(x0, top + 16, x1 - x0 + 1, 2, P.w1);
      for (let xx = x0; xx <= x1; xx++) if (noise(xx * 0.12, 5, 93) > 0.6) deck.set(xx, top + 14, P.w1);
      deck.rect(x0, top + 10, 2, 8, P.w4); deck.rect(x1 - 1, top + 10, 2, 8, P.w1);
      for (let lx = x0 + 22; lx < x1 - 10; lx += 54) {        // rope lashings
        for (let yy = top + 9; yy <= top + 20; yy++) {
          deck.rect(lx, yy, 5, 1, (yy % 2) ? P.r0 : P.r1);
          deck.set(lx, yy, P.r1); deck.set(lx + 4, yy, P.w0);
        }
      }
      // hanging lantern hooks / little bunting of leaves under the beam
      for (let gx = x0 + 6; gx < x1 - 6; gx += 6) {
        const gy = top + 18 + Math.round(Math.sin((gx - x0) / (x1 - x0) * Math.PI * 5) * 1.5 + 2);
        if ((gx / 6) % 2 === 0) { deck.set(gx, gy, P.lf1); deck.set(gx, gy + 1, P.lf0); deck.set(gx + 1, gy + 1, P.lf2); }
        else { deck.set(gx, gy, P.g2); deck.set(gx, gy + 1, P.g3); }
      }
    }
    layers.push({ buf: deck, x: DX, y: DY, parallax: 1 });

    // --------------------------------- 11. pass platforms + basket lift
    // Shelf mushroom: flat lit cap, banded rim, gills beneath.
    {
      const w = SHROOM.w, b = A.buf(w + 2, 20);
      for (let x = 0; x < w; x++) {
        const t = x / (w - 1);
        const thick = Math.round(5 + 9 * Math.sqrt(Math.max(0, 1 - Math.pow(t * 1.02, 3))) * (1 - 0.25 * t));
        for (let y = 0; y < thick; y++) {
          let c = P.g2;
          if (y === 0) c = P.g0;
          else if (y === 1) c = P.g1;
          else if (y < 4) c = (x + y) % 7 === 0 ? P.g1 : P.g2;
          else c = ((y + Math.floor(x * 0.1)) % 4 === 0) ? P.g4 : P.g3;
          if (y === thick - 1) c = P.g4;
          if (x === w - 1 || (x === w - 2 && y > 0)) c = y < 3 ? P.g2 : P.g4;
          b.set(x, y, c);
        }
        // gills underneath, receding toward the stem
        const gl = Math.round((1 - t) * 4);
        for (let y = thick; y < thick + gl; y++) b.set(x, y, x % 2 ? hex('#efd9a6') : hex('#b9946a'));
      }
      for (const [sx, sy] of [[12, 2], [30, 3], [48, 2], [22, 1], [58, 2]]) { b.set(sx, sy, P.g0); b.set(sx + 1, sy, P.g1); }
      layers.push({ buf: b, x: SHROOM.x, y: SHROOM.y, parallax: 1, follow: 'shroom' });
    }
    // Woven leaf pad: lens of woven fronds with leaf tips and knotted rope ends.
    {
      const w = PAD.w, b = A.buf(w + 6, 16);
      for (let x = 0; x < w; x++) {
        const t = (x / (w - 1)) * 2 - 1;
        const th = Math.round(4 + 6 * Math.sqrt(Math.max(0, 1 - t * t)));
        for (let y = 0; y < th; y++) {
          let c = ((x + y * 2) % 6 < 3) ? P.lf1 : P.lf0;
          if (((x - y * 2) % 8 + 8) % 8 === 0) c = P.sh3;
          if (y === 0) c = P.lf3; else if (y === 1) c = (x % 4 === 0) ? P.lf1 : P.lf2;
          if (y === th - 1) c = P.sh2;
          b.set(x + 3, y, c);
        }
      }
      // leaf tips sticking out around the rim
      for (let i = 0; i < 16; i++) {
        const x = 4 + Math.floor((i / 15) * (w - 4));
        const t = ((x - 3) / (w - 1)) * 2 - 1;
        const th = Math.round(4 + 6 * Math.sqrt(Math.max(0, 1 - t * t)));
        b.set(x, th, P.lf0); b.set(x + (i % 2 ? 1 : -1), th + 1, P.sh3);
      }
      for (const ex of [0, 1, 2, w + 3, w + 4, w + 5]) { b.set(ex, 2, P.lf0); b.set(ex, 3, P.sh3); }
      for (const ex of [3, w]) { b.rect(ex, 1, 3, 3, P.r1); b.set(ex + 1, 1, P.r0); }
      layers.push({ buf: b, x: PAD.x - 3, y: PAD.y, parallax: 1, follow: 'pad' });
    }
    // Wicker basket (rim = standing surface).
    {
      const w = LIFT_W, b = A.buf(w, 18);
      for (let y = 0; y < 18; y++) {
        const inset = y < 3 ? 0 : Math.round(Math.pow((y - 3) / 14, 2) * 6);
        for (let x = inset; x < w - inset; x++) {
          let c;
          if (y === 0) c = P.w5;
          else if (y < 3) c = (x + y) % 3 === 0 ? P.r1 : P.r0;     // braided rim
          else if (y === 16 || y === 17) c = P.w1;
          else {
            const cell = (Math.floor(x / 3) + Math.floor((y - 3) / 3)) % 2;
            c = cell ? P.w4 : P.w3;
            if ((x % 3 === 0 && cell) || ((y - 3) % 3 === 0 && !cell)) c = P.w2;
            if (x - inset < 2) c = cell ? P.w5 : P.w4;               // lit side
            if (x > w - inset - 4) c = P.w2;
            if (x > w - inset - 2) c = P.w1;
          }
          b.set(x, y, c);
        }
      }
      b.rect(0, 3, w, 1, P.w1);
      layers.push({ buf: b, x: -LIFT_W / 2, y: pathY(0), parallax: 1, follow: 'lift' });
    }

    // ------------------- 12. low mist drifting under the deck (depth)
    layers.push({ buf: mistBand(1000, 60, C.hz1, 91, 0.7), x: -500, y: 120, parallax: 0.85, repeatX: true, drift: 0.14, alpha: 0.6 });

    // ------------------------------- 13. foreground: framing branches
    const fgL = A.buf(320, 230); // world x -470, y -340
    const fgCols = [C.sh0, C.sh1, C.sh2, '#4e7a52'];
    limb(fgL, -10, 30, 210, 42, 22, 8, [C.sh1, C.sh0, '#6d6a44']);
    limb(fgL, 120, 38, 175, 90, 7, 3, [C.sh1, C.sh0, '#6d6a44']);
    for (const [x, y, r] of [[30, 30, 34], [110, 40, 26], [190, 44, 20], [175, 96, 14], [60, 70, 22], [16, 110, 20]]) clump(fgL, x, y, r, fgCols);
    for (let i = 0; i < 8; i++) { // dangling leaf strands
      let x = 10 + Math.floor(rnd() * 70), y = 80;
      const len = 40 + Math.floor(rnd() * 90);
      for (let k = 0; k < len; k++) { fgL.set(x, y + k, P.sh1); if (k % 7 === 3) { fgL.set(x - 1, y + k, P.sh2); fgL.set(x - 2, y + k + 1, P.sh2); fgL.set(x + 1, y + k + 1, P.sh1); } if (rnd() < 0.15) x += rnd() < 0.5 ? -1 : 1; }
    }
    layers.push({ buf: fgL, x: -470, y: -340, parallax: 1.1, z: 'front' });
    const fgR = A.buf(320, 230); // world x 150, y -340
    limb(fgR, 330, 20, 120, 36, 22, 8, [C.sh1, C.sh0, '#6d6a44']);
    limb(fgR, 200, 30, 150, 80, 7, 3, [C.sh1, C.sh0, '#6d6a44']);
    for (const [x, y, r] of [[300, 26, 34], [220, 38, 26], [140, 40, 22], [150, 84, 14], [270, 72, 22], [306, 112, 18]]) clump(fgR, x, y, r, fgCols);
    for (let i = 0; i < 8; i++) {
      let x = 250 + Math.floor(rnd() * 66), y = 80;
      const len = 40 + Math.floor(rnd() * 90);
      for (let k = 0; k < len; k++) { fgR.set(x, y + k, P.sh1); if (k % 7 === 3) { fgR.set(x - 1, y + k, P.sh2); fgR.set(x + 1, y + k + 1, P.sh2); } if (rnd() < 0.15) x += rnd() < 0.5 ? -1 : 1; }
    }
    layers.push({ buf: fgR, x: 150, y: -340, parallax: 1.1, z: 'front' });
    // bottom corners: out-of-focus leaves rising from below
    const fgB = A.buf(1100, 90);
    for (const [x, y, r] of [[30, 70, 40], [100, 80, 28], [1000, 74, 34], [1070, 66, 40], [940, 86, 24]]) clump(fgB, x, y, r, [C.sh0, C.sh0, C.sh1, C.sh2], { tips: true });
    layers.push({ buf: fgB, x: -550, y: 150, parallax: 1.3, z: 'front' });

    // ------------------------------------------------------- sprites
    // Lantern: 15×15, body at the top centre with a dithered glow; 4 flicker frames.
    sprites.lantern = {
      fps: 8,
      frames: [0, 1, 2, 3].map((k) => {
        const b = A.buf(15, 17);
        const gr = [6.5, 7.5, 6, 7][k];
        for (let y = 0; y < 17; y++) for (let x = 0; x < 15; x++) {
          const d = Math.hypot(x - 7, y - 8) / gr;
          if (d < 1) b.set(x, y, hex(C.g1 + (d < 0.6 ? '55' : '30')));
        }
        b.rect(6, 3, 3, 1, P.w0);
        b.rect(5, 4, 5, 8, P.w1);
        b.rect(6, 4, 3, 8, k === 2 ? P.g2 : P.g1);
        b.rect(5, 5, 5, 1, P.g3); b.rect(5, 10, 5, 1, P.g3);
        b.set(7, 7, P.g0); b.set(7, 8, k % 2 ? P.g0 : P.g1);
        b.rect(5, 12, 5, 1, P.w0); b.set(7, 13, P.w1);
        return b;
      }),
    };
    // Trolley pulley: 17×22, wheel r=6 centred (8,8); cable runs at row 14.
    sprites.trolley = {
      fps: 8,
      frames: [...Array(8)].map((_, k) => {
        const b = A.buf(17, 22);
        b.ellipse(8, 8, 6.5, 6.5, P.w1); b.ellipse(8, 8, 5.5, 5.5, P.w3); b.ellipse(8, 8, 4, 4, P.w2);
        const a0 = (k / 8) * (Math.PI / 2);
        for (let s = 0; s < 4; s++) { const a = a0 + s * Math.PI / 2; b.line(8, 8, 8 + Math.cos(a) * 5, 8 + Math.sin(a) * 5, P.w4); }
        b.set(8 + Math.round(Math.cos(a0 + 0.4) * 5), 8 + Math.round(Math.sin(a0 + 0.4) * 5), P.w5);
        b.rect(7, 7, 3, 3, P.w0); b.set(8, 8, P.w4);
        // hanger plates in front of the cable down to the hook
        b.rect(7, 9, 3, 10, P.w0); b.rect(8, 9, 1, 9, hex('#6b6a72'));
        b.ring(8, 20, 1.5, P.w0);
        return b;
      }),
    };
    // End pulley: 23×23 wheel with 6 spokes.
    sprites.wheel = {
      fps: 8,
      frames: [...Array(8)].map((_, k) => {
        const b = A.buf(23, 23);
        b.ellipse(11, 11, 10, 10, P.w0); b.ellipse(11, 11, 9, 9, P.w3); b.ellipse(11, 11, 7.5, 7.5, P.w1);
        b.ellipse(11, 11, 6.5, 6.5, 0);
        const a0 = (k / 8) * (Math.PI / 3);
        for (let s = 0; s < 6; s++) { const a = a0 + s * Math.PI / 3; b.line(11, 11, 11 + Math.cos(a) * 8, 11 + Math.sin(a) * 8, P.w2); }
        b.ellipse(11, 11, 2.5, 2.5, P.w0); b.set(11, 11, P.w4);
        for (let i = 0; i < 12; i++) { const a = a0 * 2 + i * Math.PI / 6; b.set(Math.round(11 + Math.cos(a) * 9.5), Math.round(11 + Math.sin(a) * 9.5), i % 2 ? P.w4 : P.w2); }
        return b;
      }),
    };

    return {
      bg: C.hz0,
      layers,
      sprites,
      ambient: [
        { type: 'leaf', rate: 0.8, colors: [C.lf1, C.lf2, C.g2, C.lf0] },
        { type: 'firefly', rate: 2.2, colors: [C.g0, C.lf3, C.g1] },
        { type: 'mote', rate: 3, colors: [C.g0, C.hz3] },
      ],
    };
  },
};
