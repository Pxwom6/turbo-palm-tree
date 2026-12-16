// LANTERN FESTIVAL BRIDGE — festival night on a great red-lacquered bridge over
// a wide slow river. Fireworks overhead, a riverside town, hundreds of paper
// lanterns rising, and two festival boats bobbing beside the bridge ends.
//
// WORLD SPACE: x → right, y → DOWN. The deck's top is y = 0, centre x = 0.

const DECK = { x: -200, y: 0, w: 400, h: 30 };
const GATE_W = 68;
const GATE_L = { x: -184, y: -62, w: GATE_W };
const GATE_R = { x: 116, y: -62, w: GATE_W };
const TOP = { x: -46, y: -126, w: 92 };
const WATER = 90;                 // river surface (world y) near the bridge
const BOAT_W = 64, BOAT_Y = 66;   // boat deck line (world y) at rest
const BOAT_L_X = -300, BOAT_R_X = 236;
const BOAT_BOB = 8, BOAT_BOB_T = 260, BOAT_DRIFT = 10, BOAT_DRIFT_T = 620;

// Arch under the deck: intrados height at world x (|x| ≤ 130).
const ARCH_HALF = 130;
const intrados = (x) => 30 + 48 * (x / ARCH_HALF) * (x / ARCH_HALF);
// Back-railing top: a gentle arch, not the walking surface.
const railTop = (x) => Math.round(-15 - 9 * (1 - (x / 200) * (x / 200)));

const TAU = Math.PI * 2;
const boatL = (f) => [BOAT_L_X + BOAT_DRIFT * Math.sin((f / BOAT_DRIFT_T) * TAU), BOAT_Y + BOAT_BOB * Math.sin((f / BOAT_BOB_T) * TAU)];
const boatR = (f) => [BOAT_R_X - BOAT_DRIFT * Math.sin((f / BOAT_DRIFT_T) * TAU + 1.3), BOAT_Y + BOAT_BOB * Math.sin((f / BOAT_BOB_T) * TAU + 2.2)];

// Small integer hash → [0, 1) for deterministic draw-time variation.
function h1(a, b = 0) {
  let h = (a * 374761393 + b * 668265263 + 1013904223) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

// Palette ---------------------------------------------------------------------
const C = {
  ink: '#08091c',
  sky0: '#080b22', sky1: '#0f1438', sky2: '#181c4c', sky3: '#272460', sky4: '#432f6c', sky5: '#6a3b6e', sky6: '#8c4a6a',
  hill0: '#1e2354', hill1: '#161b45', hill2: '#11153a',
  town0: '#15153a', town1: '#1d1c48', town2: '#2a2858', town3: '#3b3a70',
  wat0: '#081a2c', wat1: '#0c2638', wat2: '#11344a', wat3: '#1b4e62', wat4: '#2d7480', foam: '#8cc8bc',
  red0: '#3a0c1a', red1: '#681420', red2: '#9c2128', red3: '#cc3a2e', red4: '#f06a48',
  gold0: '#6a3e12', gold1: '#ad7826', gold2: '#e6ae48', gold3: '#fff0a8',
  jade0: '#0d3536', jade1: '#185c52', jade2: '#2c9474', jade3: '#7ad6a6',
  wood0: '#22121c', wood1: '#3a1e26', wood2: '#5e3230', plank: '#8a4636', plankL: '#c4825a',
  stone0: '#1c1e3c', stone1: '#2a2d52', stone2: '#3c406c', stone3: '#585d8a',
  lamp0: '#b8402a', lamp1: '#ff8a3a', lamp2: '#ffc060', lamp3: '#fff0b8',
  moon: '#fff2d0', moon1: '#d8c8a0',
};

const FIREWORK_COLS = [['#ffc060', '#fff0b8'], ['#7ad6a6', '#e8fff0'], ['#ff7a8a', '#ffd0d8'], ['#b89cff', '#f0e8ff'], ['#ff8a3a', '#ffe08a'], ['#8ad0ff', '#ffffff']];

export default {
  id: 'lanterns',
  name: 'Lantern Festival Bridge',
  blurb: 'Fireworks over the river, boats at the bridge ends, and the whole town watching.',
  music: 'lanterns',
  seed: 23,
  blast: { l: -460, r: 460, t: -300, b: 230 },
  camera: { l: -370, r: 370, t: -260, b: 150 },
  spawns: [[-120, 0], [120, 0], [-50, 0], [50, 0]],
  respawn: [0, -175],
  platforms: [
    { id: 'deck', ...DECK, type: 'solid' },
    { id: 'gateL', ...GATE_L, type: 'pass' },
    { id: 'gateR', ...GATE_R, type: 'pass' },
    { id: 'lanterns', ...TOP, type: 'pass' },
    { id: 'boatL', x: boatL(0)[0], y: boatL(0)[1], w: BOAT_W, type: 'pass', move: (f) => boatL(f) },
    { id: 'boatR', x: boatR(0)[0], y: boatR(0)[1], w: BOAT_W, type: 'pass', move: (f) => boatR(f) },
  ],

  // Dynamic visuals: boat reflections/foam on the river and the fireworks show.
  draw(world, R, z) {
    if (z !== 'back') return;
    const f = world.frame;
    // --- boats: wake foam + wobbly reflections -------------------------------
    for (const id of ['boatL', 'boatR']) {
      const p = world.stage.platforms.find((q) => q.id === id);
      if (!p) continue;
      const left = id === 'boatL';
      const above = WATER - p.y; // hull height above water
      for (let k = 0; k < above; k += 2) {
        const wob = Math.round(Math.sin(f * 0.09 + k * 0.7) * 1.5);
        const inset = Math.round(k * 0.35);
        R.rect(p.x - 4 + inset + wob, WATER + 1 + k, BOAT_W + 8 - inset * 2, 1, k < 4 ? '#5a1e2a' : '#2a1428', 0.55);
      }
      // lantern light streak
      const lx = left ? p.x + 54 : p.x + 9;
      const ly = WATER + (WATER - (p.y - 22));
      for (let k = -8; k < 14; k += 3) {
        const w = 1 + ((h1(k, f >> 3) * 3) | 0);
        R.rect(lx - (w >> 1) + Math.round(Math.sin(f * 0.11 + k) * 1.5), Math.min(ly + k, 150), w, 1, k % 2 ? C.lamp1 : C.lamp2, 0.6);
      }
      // foam at the waterline
      for (let x = -6; x < BOAT_W + 6; x += 2) {
        if (h1(x, (f >> 3) + (left ? 0 : 99)) < 0.55) R.rect(p.x + x, WATER, 2, 1, C.foam, 0.7);
      }
      const ph = Math.floor(f / 6) % 6;
      R.rect(p.x - 8 - ph, WATER + 1, 3, 1, C.foam, 0.45);
      R.rect(p.x + BOAT_W + 6 + ph, WATER + 1, 3, 1, C.foam, 0.45);
    }

    // --- fireworks (fake parallax 0.1, high in the sky, dim) -----------------
    const cam = R.cam || { x: 0, y: -60 };
    const PP = 0.1;
    const ox = cam.x * (1 - PP), oy = cam.y * (1 - PP);
    const PERIOD = 62, RISE = 26, LIFE = 84;
    const k1 = Math.floor(f / PERIOD);
    for (let k = k1 - 2; k <= k1; k++) {
      if (k < 0) continue;
      const t0 = k * PERIOD + Math.floor(h1(k, 1) * 22);
      const a = f - t0;
      if (a < 0 || a > RISE + LIFE) continue;
      if (h1(k, 9) < 0.12) continue; // occasional pause in the show
      const cx = Math.round(-300 + h1(k, 2) * 600) + ox;
      const cy = Math.round(-172 + h1(k, 3) * 44) + oy;
      const [c0, c1] = FIREWORK_COLS[Math.floor(h1(k, 4) * FIREWORK_COLS.length)];
      const kind = Math.floor(h1(k, 5) * 3);
      if (a < RISE) {
        // rocket climbing with a short spark trail
        const t = a / RISE;
        const ry = cy + 70 * (1 - t) * (1 - t * 0.4);
        for (let j = 0; j < 5; j++) R.rect(cx + Math.round(Math.sin((a - j) * 0.5) * 0.6), ry + j * 3, 1, 1, j ? c0 : C.lamp3, 0.7 - j * 0.12);
        continue;
      }
      const b = a - RISE;
      const fade = Math.pow(1 - b / LIFE, 1.3) * 0.82;
      const Rmax = 22 + h1(k, 6) * 18;
      const e = b < 34 ? 1 - Math.pow(1 - b / 34, 3) : 1;
      const r = Rmax * e;
      const g = kind === 2 ? 0.012 : 0.006;
      const drop = g * b * b;
      const N = kind === 1 ? 20 : 28;
      const rot = h1(k, 7) * TAU;
      if (b < 4) R.rect(cx - 1, cy - 1, 3, 3, '#ffffff', 0.55);
      for (let i = 0; i < N; i++) {
        if (b > 40 && h1(i * 31 + k, b >> 2) < 0.35) continue; // twinkle out
        const th = rot + (i / N) * TAU;
        const px = cx + Math.cos(th) * r, py = cy + Math.sin(th) * r + drop;
        R.rect(Math.round(px), Math.round(py), 1, 1, b < 18 ? c1 : c0, fade);
        // trailing spark
        const tr = r * (kind === 2 ? 0.7 : 0.82);
        R.rect(Math.round(cx + Math.cos(th) * tr), Math.round(cy + Math.sin(th) * tr + drop * 0.8), 1, 1, c0, fade * 0.45);
        if (kind === 2 && b > 20) R.rect(Math.round(px), Math.round(py) + 2, 1, 1, '#ffc060', fade * 0.5);
      }
      if (kind === 1) {
        // inner ring in the second colour
        for (let i = 0; i < 14; i++) {
          const th = -rot + (i / 14) * TAU;
          R.rect(Math.round(cx + Math.cos(th) * r * 0.5), Math.round(cy + Math.sin(th) * r * 0.5 + drop), 1, 1, c1, fade * 0.9);
        }
      }
    }
  },

  art(A) {
    const { hex, rnd } = A;
    const P = {};
    for (const k in C) P[k] = hex(C[k]);
    const layers = [];
    const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));

    // Dithered translucent halo (pixel-art friendly glow) on any buffer.
    const halo = (b, cx, cy, r, col, a = 0.22) => {
      const c = hex(col);
      for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
        const d = Math.hypot(x - cx, y - cy) / r;
        if (d >= 1) continue;
        if ((1 - d) * 1.1 > A.bayer(x, y)) b.blend(x, y, c, a);
      }
    };
    // Paper lantern. lvl ∈ [0,1] brightness; tint red | gold | jade | white.
    const TINTS = {
      red: [C.red2, C.red3, C.lamp1, C.lamp2, C.lamp3],
      gold: [C.gold1, C.lamp1, C.lamp2, C.lamp3, '#ffffff'],
      jade: [C.jade1, C.jade2, C.jade3, '#c8ffe0', '#ffffff'],
      white: ['#b8a890', '#e8d8b8', '#fff0d0', C.lamp3, '#ffffff'],
    };
    const lantern = (b, cx, top, w, h, lvl = 1, tint = 'red') => {
      const [e, m, i1, i2, core] = TINTS[tint].map(hex);
      const rx = w / 2, ry = (h - 4) / 2, cy = top + 2 + ry;
      if (w <= 5) {
        b.rect(cx - 1, top, 2, 1, P.wood0);
        b.rect(cx - rx + 0.5, top + 1, w, h - 2, m);
        b.rect(cx - rx + 0.5, top + 1, 1, h - 2, e);
        b.rect(cx - 1, top + 2, 2, h - 4, lvl > 0.5 ? i2 : i1);
        if (lvl > 0.8) b.set(cx, top + 2, core);
        b.rect(cx - 1, top + h - 1, 2, 1, P.wood0);
        return;
      }
      b.ellipse(cx - 0.5, cy, rx, ry, e);
      b.ellipse(cx - 0.5, cy, rx - 1, ry - 0.5, m);
      b.ellipse(cx - 0.5, cy, rx * 0.62, ry * 0.8, i1);
      b.ellipse(cx - 0.5, cy, rx * 0.34, ry * 0.5, lvl > 0.5 ? i2 : i1);
      if (lvl > 0.75) b.ellipse(cx - 0.5, cy - 1, rx * 0.15, ry * 0.22, core);
      // ribs
      for (let y = Math.ceil(cy - ry + 2); y < cy + ry - 1; y += 3) {
        const t = (y - cy) / ry, hw = rx * Math.sqrt(Math.max(0, 1 - t * t));
        b.set(Math.round(cx - 0.5 - hw * 0.9), y, e); b.set(Math.round(cx - 0.5 + hw * 0.9), y, e);
      }
      // caps & tassel
      const cw = Math.max(3, Math.round(w * 0.45));
      b.rect(Math.round(cx - cw / 2), top, cw, 2, P.wood1); b.rect(Math.round(cx - cw / 2), top, cw, 1, P.gold1);
      b.rect(Math.round(cx - cw / 2), top + h - 2, cw, 2, P.wood1); b.rect(Math.round(cx - cw / 2), top + h - 1, cw, 1, P.gold0);
      for (let k = 0; k < Math.max(2, h * 0.25); k++) b.set(Math.round(cx - 0.5) , top + h + k, k % 3 === 2 ? P.gold2 : P.red3);
    };

    // ===================================================================== SKY
    const sky = A.sky(640, 360, [
      [0, C.sky0], [0.22, C.sky1], [0.42, C.sky2], [0.58, C.sky3], [0.7, C.sky4], [0.82, C.sky5], [1, C.sky6],
    ]);
    // faint milky band
    for (let x = 0; x < 640; x++) {
      const yc = 150 - x * 0.22;
      for (let y = Math.floor(yc - 26); y < yc + 26; y++) {
        const t = 1 - Math.abs(y - yc) / 26;
        if (t * 0.5 * A.fbm(x * 0.05, y * 0.08, 4, 3) > A.bayer(x, y) && sky.get(x, y) === P.sky1) sky.set(x, y, P.sky2);
      }
    }
    A.stars(sky, 150, rnd, ['#ffffff', '#d8dcff', '#ffe9c0', '#9aa0e0'], 170);
    for (let i = 0; i < 90; i++) { const x = ri(0, 639), y = Math.floor(150 - x * 0.22 + (rnd() - 0.5) * 40); if (sky.get(x, y) !== P.sky0) sky.set(x, y, hex(rnd() < 0.5 ? '#c8ccff' : '#8a90d0')); }
    // crescent moon with a halo
    A.glow(sky, 528, 64, 34, C.sky2, 0.7);
    A.glow(sky, 528, 64, 24, C.sky3, 0.6);
    {
      const m = A.buf(36, 36);
      m.ellipse(18, 18, 13, 13, P.moon);
      for (let y = 0; y < 36; y++) for (let x = 0; x < 36; x++) if (m.get(x, y) && Math.hypot(x - 18, y - 18) > 11.5 && x < 18) m.set(x, y, P.moon1);
      m.ellipse(25, 13, 12, 12, 0);
      m.set(10, 20, P.moon1); m.set(12, 25, P.moon1); m.set(9, 15, P.moon1);
      sky.blit(m, 528 - 18, 64 - 18);
    }
    // long thin cloud streaks lit from below by the town
    const streak = (x, y, w) => {
      for (let i = 0; i < w; i++) {
        const t = i / w, th = Math.round(Math.sin(t * Math.PI) * 3.2);
        for (let k = 0; k < th; k++) sky.set(x + i, y + k, k === th - 1 ? P.sky5 : P.sky4);
        if (th > 1) sky.set(x + i, y, P.sky3);
      }
    };
    streak(40, 176, 150); streak(150, 186, 110); streak(380, 170, 180); streak(500, 182, 120); streak(260, 160, 90);
    layers.push({ buf: sky, x: -320, y: -180, parallax: 0 });

    // =========================================================== HILLS + SPIRE
    const HW = 780, HH = 220;
    const hills = A.buf(HW, HH);
    A.ridge(hills, 120, 70, [C.hill0, C.hill1, C.sky4], 5, { freq: 0.006 });
    // a few distant village lights on the far hills
    for (let i = 0; i < 40; i++) { const x = ri(0, HW - 1); for (let y = 0; y < HH; y++) if (hills.get(x, y)) { if (rnd() < 0.7) hills.set(x, y + ri(6, 40), hex(rnd() < 0.6 ? '#c8803a' : '#ffb860')); break; } }
    const near = A.buf(HW, HH);
    A.ridge(near, 175, 55, [C.hill2, C.ink, C.hill0], 11, { freq: 0.009 });
    // conifer/round tree silhouettes on the near ridge
    for (let x = 4; x < HW; x += ri(5, 11)) {
      let top = 0; while (top < HH && !near.get(x, top)) top++;
      if (top >= HH - 5) continue;
      const hgt = ri(4, 9);
      for (let k = 0; k < hgt; k++) near.rect(x - Math.floor((k / hgt) * 3), top - hgt + k, 1 + 2 * Math.floor((k / hgt) * 3), 1, P.hill2);
    }
    hills.blit(near, 0, 0);
    // THE HERON SPIRE — a slender tiered tower of my own design on the hill.
    {
      const tx = 168;
      let base = 0; while (base < HH && !hills.get(tx, base)) base++;
      base += 4;
      const tiers = [[26, 20], [22, 17], [18, 15], [15, 13], [12, 11], [9, 9]];
      let y = base;
      const body = P.hill2, rim = hex('#3a3a78'), win = hex('#ffb860'), win2 = hex('#ff8a3a');
      for (let i = 0; i < tiers.length; i++) {
        const [w, h] = tiers[i];
        // drum
        hills.rect(tx - w / 2 + 2, y - h, w - 4, h, body);
        hills.rect(tx + w / 2 - 3, y - h, 1, h, rim);
        // windows: a row of lit slits
        for (let wx = tx - w / 2 + 4; wx < tx + w / 2 - 4; wx += 3) if (rnd() < 0.75) hills.rect(wx, y - h + 4, 1, 3, rnd() < 0.7 ? win : win2);
        // flared roof
        const ry = y - h;
        for (let k = 0; k < 4; k++) hills.rect(tx - w / 2 - 3 + k, ry - k, w + 6 - k * 2, 1, k === 3 ? rim : body);
        hills.set(tx - w / 2 - 4, ry - 1, rim); hills.set(tx + w / 2 + 3, ry - 1, rim);
        y = ry - 3;
      }
      // needle with a crescent ring and a beacon
      hills.rect(tx, y - 18, 1, 18, body);
      hills.ring(tx + 0.5, y - 22, 3, rim);
      hills.rect(tx - 1, y - 20, 3, 3, 0);
      hills.set(tx, y - 26, hex('#ffe08a'));
      A.glow(hills, tx, y - 26, 6, '#ff9a4a', 0.5);
      hills.set(tx, y - 26, hex('#fff0b8'));
    }
    layers.push({ buf: hills, x: -390, y: -200, parallax: 0.12 });

    // ============================================= RISING LANTERNS (far field)
    const FH = 300;
    const farField = A.buf(760, FH);
    for (let i = 0; i < 230; i++) {
      const x = ri(0, 759), y = ri(0, FH - 3), dim = rnd();
      const c0 = dim < 0.35 ? hex('#a8502a') : dim < 0.8 ? P.lamp1 : P.lamp2;
      farField.set(x, y, c0); farField.set(x, y + 1, dim < 0.35 ? hex('#7a3a2a') : P.lamp0);
      if (dim > 0.85) { farField.set(x + 1, y, P.lamp1); farField.set(x + 1, y + 1, P.lamp0); farField.set(x, y, P.lamp3); }
    }
    const farSpeed = 0.05;
    layers.push({ buf: farField, x: -380, y: -200, parallax: 0.18, repeatX: true, drift: 0.012, alpha: 0.85, offset: (w) => [0, -((w.frame * farSpeed) % FH)] });
    layers.push({ buf: farField, x: -380, y: -200 + FH, parallax: 0.18, repeatX: true, drift: 0.012, alpha: 0.85, offset: (w) => [0, -((w.frame * farSpeed) % FH)] });

    // ============================================================ FAR TOWN
    const TW = 780, TH = 230, WL = 70;
    const town = A.buf(TW, TH);
    const lights = []; // [x, y, colour, strength] for reflections
    // back row: roofs with curved eaves
    const house = (x, w, base, h, roofC, bodyC, lit) => {
      town.rect(x, base - h, w, h, bodyC);
      const ry = base - h;
      for (let k = 0; k < 5; k++) town.rect(x - 3 + k, ry - k, w + 6 - 2 * k, 1, roofC);
      town.set(x - 4, ry - 1, roofC); town.set(x + w + 3, ry - 1, roofC);
      town.rect(x - 1, ry - 5, w + 2, 1, hex(C.town3));
      for (let wy = ry + 3; wy < base - 3; wy += 6) for (let wx = x + 2; wx < x + w - 3; wx += 5) {
        if (rnd() < lit) {
          const c = rnd() < 0.6 ? C.lamp1 : rnd() < 0.5 ? C.lamp2 : '#c86a3a';
          town.rect(wx, wy, 2, 3, hex(c));
          if (base > 50 && rnd() < 0.4) lights.push([wx, base, c, 0.5]);
        }
      }
    };
    for (let x = -4; x < TW; x += ri(18, 30)) house(x, ri(14, 24), 58, ri(14, 24), P.town1, P.town0, 0.35);
    // a large festival hall with a double roof
    {
      const hx = 330, hw = 70, base = 58;
      town.rect(hx, base - 26, hw, 26, P.town0);
      for (let k = 0; k < 7; k++) town.rect(hx - 8 + k, base - 26 - k, hw + 16 - 2 * k, 1, P.town2);
      town.rect(hx + 12, base - 44, hw - 24, 12, P.town0);
      for (let k = 0; k < 6; k++) town.rect(hx + 5 + k, base - 44 - k, hw - 10 - 2 * k, 1, P.town2);
      town.rect(hx + 4, base - 34, hw - 8, 1, hex(C.town3)); town.rect(hx + 16, base - 50, hw - 32, 1, hex(C.town3));
      for (let wx = hx + 6; wx < hx + hw - 6; wx += 6) town.rect(wx, base - 20, 3, 8, hex(C.lamp1));
      for (let wx = hx + 18; wx < hx + hw - 18; wx += 6) town.rect(wx, base - 40, 2, 5, hex(C.lamp2));
      lights.push([hx + 35, base, C.lamp1, 1]);
    }
    // front row
    for (let x = 6; x < TW; x += ri(26, 44)) {
      if (x > 318 && x < 410) continue;
      house(x, ri(16, 26), 64, ri(8, 14), P.town2, P.town1, 0.55);
    }
    // embankment wall and steps
    town.rect(0, 64, TW, 6, hex('#20224a'));
    town.rect(0, 64, TW, 1, hex('#3e4070'));
    for (let x = 0; x < TW; x += 9) town.rect(x, 65, 1, 5, hex('#181a3c'));
    for (const sx of [120, 470, 690]) for (let k = 0; k < 5; k++) town.rect(sx + k * 2, 65 + k, 10, 1, hex('#2c2e58'));
    // light strings between poles
    const poles = [];
    for (let x = 10; x < TW; x += ri(40, 70)) { poles.push(x); town.rect(x, 44, 1, 20, hex('#2a2850')); }
    const bulbCols = [C.lamp2, C.lamp1, C.jade3, '#ff7a8a', C.lamp3];
    for (let i = 0; i + 1 < poles.length; i++) {
      const x0 = poles[i], x1 = poles[i + 1];
      for (let x = x0; x <= x1; x++) {
        const t = (x - x0) / (x1 - x0), y = Math.round(45 + 6 * 4 * t * (1 - t));
        if ((x - x0) % 4 === 2) { const c = bulbCols[(x >> 2) % bulbCols.length]; town.set(x, y + 1, hex(c)); if (rnd() < 0.25) lights.push([x, 64, c, 0.4]); }
        else town.set(x, y, hex('#24224a'));
      }
    }
    // market stalls with striped awnings, lit counters and crowds
    for (let x = 14; x < TW - 20; x += ri(30, 52)) {
      const w = ri(10, 15), ac = rnd() < 0.6 ? C.red2 : C.jade1;
      for (let k = 0; k < w; k++) { town.set(x + k, 54, hex(k % 4 < 2 ? ac : '#c8b08a')); town.set(x + k, 55, hex(k % 4 < 2 ? ac : '#a89070')); }
      town.rect(x, 56, w, 1, hex('#2a1a2a'));
      town.rect(x + 1, 57, w - 2, 4, hex('#c86a30'));
      town.rect(x + 2, 58, w - 4, 1, hex(C.lamp2));
      town.rect(x, 61, w, 3, hex('#3a2030'));
      town.rect(x, 56, 1, 8, hex('#2a1a2a')); town.rect(x + w - 1, 56, 1, 8, hex('#2a1a2a'));
      lights.push([x + (w >> 1), 64, C.lamp1, 0.9]);
    }
    // crowd silhouettes along the embankment, some with handheld lanterns
    for (let x = 2; x < TW; x += ri(2, 5)) {
      if (rnd() < 0.25) continue;
      const hgt = ri(4, 6), c = rnd() < 0.5 ? hex('#0c0c24') : hex('#12122e');
      town.rect(x, 64 - hgt, 2, hgt, c);
      town.set(x, 64 - hgt - 1, c);
      if (rnd() < 0.12) { town.set(x + 2, 64 - hgt - 2, hex(C.lamp2)); town.set(x + 2, 64 - hgt - 1, hex(C.lamp0)); }
    }
    // water
    town.ditherGradient(0, WL, TW, TH - WL, [[0, '#183a58'], [0.08, '#12304c'], [0.4, C.wat1], [1, C.wat0]]);
    town.rect(0, WL, TW, 1, hex('#284a6a'));
    // distant festival boats moored at the bank
    for (const bx of [60, 250, 520, 640]) {
      town.rect(bx, WL + 2, 16, 2, hex('#1a1030')); town.rect(bx + 2, WL + 4, 12, 1, hex('#1a1030'));
      town.rect(bx + 5, WL - 2, 6, 4, hex('#3a1a30'));
      town.set(bx + 8, WL - 4, hex(C.lamp2)); lights.push([bx + 8, WL + 3, C.lamp2, 0.8]);
    }
    const townFrames = [];
    for (let fr = 0; fr < 4; fr++) {
      const t = town.clone();
      const ph = (fr / 4) * TAU;
      // ripples
      for (let y = WL + 2; y < TH; y += 2) {
        const dens = 0.05 + 0.1 * (1 - (y - WL) / (TH - WL));
        for (let x = 0; x < TW; x += 6) {
          const n = A.noise(x * 0.07 + Math.sin(ph + y * 0.3) * 0.6, y * 0.4, 31);
          if (n > 1 - dens * 3) t.rect(x + Math.round(Math.sin(ph + y) * 2), y, 3 + ((n * 7) | 0), 1, hex(y < WL + 40 ? C.wat3 : C.wat2));
        }
      }
      // light reflections: broken vertical streaks
      for (const [lx, , c, s] of lights) {
        const len = Math.round(10 + s * 40);
        for (let k = 0; k < len; k += 2) {
          const y = WL + 2 + k;
          const wob = Math.round(Math.sin(ph + k * 0.45 + lx) * (1 + k * 0.04));
          const w = 1 + Math.floor(A.noise(lx + k * 0.5, fr * 3.1, 7) * (2 + s * 2));
          if (A.noise(lx * 0.3, k * 0.6 + fr * 1.7, 13) < 0.35 + k / len * 0.3) continue;
          t.rect(lx + wob - (w >> 1), y, w, 1, hex(k < len * 0.4 ? c : mixHex(c, C.wat3, 0.45)));
        }
      }
      // moon path
      for (let k = 0; k < 120; k += 2) {
        const y = WL + 3 + k, cx = 596 + Math.round(Math.sin(ph + k * 0.3) * 2);
        const w = 2 + Math.floor(k * 0.12 * A.noise(k * 0.4, fr * 2.3, 5) * 2);
        if (A.noise(k * 0.5, fr * 1.9, 17) < 0.4) continue;
        t.rect(cx - (w >> 1) + Math.round((A.noise(k, fr, 3) - 0.5) * k * 0.15), y, w, 1, hex(k < 30 ? C.moon1 : '#7a7ab0'));
      }
      townFrames.push(t);
    }
    layers.push({ frames: townFrames, fps: 4, x: -390, y: -63, parallax: 0.25 });

    // ============================================ RIVER CRAFT (mid distance)
    const craft = A.buf(900, 40);
    const smallBoat = (x, y, lit) => {
      craft.rect(x, y, 14, 2, hex('#1a1030')); craft.rect(x + 2, y + 2, 10, 1, hex('#140c26'));
      craft.set(x - 1, y - 1, hex('#1a1030')); craft.set(x + 14, y - 1, hex('#1a1030'));
      craft.rect(x + 3, y - 3, 1, 3, hex('#1a1030'));
      if (lit) { craft.set(x + 5, y - 4, hex(C.lamp2)); craft.set(x + 5, y - 3, hex(C.lamp0)); }
      for (let k = 0; k < 8; k += 2) craft.rect(x + 4 + (k % 4 ? 1 : 0), y + 4 + k, 2, 1, hex(C.lamp1));
      craft.rect(x - 2, y + 3, 18, 1, hex(C.wat3));
    };
    smallBoat(80, 20, true); smallBoat(330, 26, true); smallBoat(560, 18, true); smallBoat(800, 24, false);
    // floating lotus lanterns
    for (let i = 0; i < 26; i++) {
      const x = ri(0, 895), y = ri(14, 36);
      craft.rect(x, y, 3, 1, hex(C.lamp1)); craft.set(x + 1, y - 1, hex(C.lamp3)); craft.set(x - 1, y, hex('#c86a8a')); craft.set(x + 3, y, hex('#c86a8a'));
      craft.set(x + 1, y + 2, hex(C.lamp0)); craft.set(x + 1, y + 4, hex('#8a4a2a'));
    }
    layers.push({ buf: craft, x: -450, y: 14, parallax: 0.42, repeatX: true, drift: 0.04 });

    // =========================================== RISING LANTERNS (near field)
    const nearField = A.buf(760, FH);
    for (let i = 0; i < 46; i++) {
      const x = ri(4, 752), y = ri(4, FH - 8);
      halo(nearField, x + 1, y + 2, 5, C.lamp1, 0.16);
      nearField.rect(x, y, 3, 1, P.wood1);
      nearField.rect(x - 1, y + 1, 5, 3, P.lamp1);
      nearField.rect(x, y + 1, 3, 3, P.lamp2);
      nearField.set(x + 1, y + 2, P.lamp3);
      nearField.rect(x, y + 4, 3, 1, P.lamp0);
    }
    const nearSpeed = 0.11;
    layers.push({ buf: nearField, x: -380, y: -210, parallax: 0.36, repeatX: true, drift: 0.02, offset: (w) => [0, -((w.frame * nearSpeed) % FH)] });
    layers.push({ buf: nearField, x: -380, y: -210 + FH, parallax: 0.36, repeatX: true, drift: 0.02, offset: (w) => [0, -((w.frame * nearSpeed) % FH)] });

    // ============================================================== BRIDGE
    const BX0 = -215, BY0 = -140, BW = 430, BH = 240;
    const br = A.buf(BW, BH);
    const X = (x) => x - BX0, Y = (y) => y - BY0;
    const R = (x, y, w, h, c) => br.rect(X(x), Y(y), w, h, c);
    const S = (x, y, c) => br.set(X(x), Y(y), c);

    // --- underside: spandrel lattice, arch ring, piers, struts ---------------
    for (let x = -ARCH_HALF + 4; x <= ARCH_HALF - 4; x += 12) {
      const yb = Math.round(intrados(x)) - 5;
      R(x, 30, 2, yb - 30, P.wood1); S(x, 30, P.wood2);
      for (let y = 31; y < yb; y++) S(x, y, P.wood2);
    }
    for (let x = -ARCH_HALF; x <= ARCH_HALF; x++) {
      if (intrados(x) - 5 > 37) S(x, 36, P.wood1);
      if (intrados(x) - 5 > 38) S(x, 37, P.wood0);
    }
    // diamond ornaments in the lattice bays
    for (let x = -ARCH_HALF + 10; x <= ARCH_HALF - 10; x += 12) {
      const yb = Math.round(intrados(x)) - 5;
      if (yb - 38 < 8) continue;
      const cy = 38 + Math.round((yb - 38) / 2);
      for (let k = -2; k <= 2; k++) { S(x + k, cy - (2 - Math.abs(k)), P.gold0); S(x + k, cy + (2 - Math.abs(k)), P.gold0); }
    }
    // arch ring
    for (let x = -ARCH_HALF - 2; x <= ARCH_HALF + 2; x++) {
      const yi = Math.round(intrados(Math.max(-ARCH_HALF, Math.min(ARCH_HALF, x))));
      for (let k = 0; k < 6; k++) {
        const y = yi - 6 + k;
        let c = k === 0 ? P.gold1 : k < 3 ? P.red2 : k < 5 ? P.red1 : P.gold0;
        if (k > 0 && k < 5 && ((x + 200) % 10 === 0)) c = P.red0;
        S(x, y, c);
      }
    }
    // piers (stone), with bracket clusters on top
    for (const sgn of [-1, 1]) {
      const px = sgn < 0 ? -160 : 130;
      A.blockFill(br, X(px), Y(46), 30, 56, 'stone', [C.stone1, C.stone0, C.stone2, C.ink], rnd);
      R(px, 46, 1, 56, P.stone3);
      R(px + 29, 46, 1, 56, P.ink);
      // wet band + moss near the waterline
      for (let y = 80; y < 100; y++) for (let x = px; x < px + 30; x++) if (A.bayer(x, y) < (y - 80) / 14) S(x, y, y > 88 ? P.jade0 : P.stone0);
      A.speckle(br, X(px), Y(70), 30, 20, C.jade1, 0.06, rnd);
      // stacked brackets
      const rows = [[30, 38, P.red2], [35, 34, P.red1], [40, 30, P.red2]];
      for (const [y, w, c] of rows) {
        const x0 = px + 15 - w / 2;
        R(x0, y, w, 5, c);
        R(x0, y, w, 1, P.gold1);
        for (let bx = x0 + 2; bx < x0 + w - 2; bx += 6) { R(bx, y + 1, 3, 3, P.gold0); S(bx + 1, y + 1, P.gold2); }
        R(x0, y + 4, w, 1, P.red0);
      }
      // overhang struts out to the deck end
      const ox = sgn < 0 ? -160 : 190, ex = sgn < 0 ? -197 : 197;
      const sx = sgn < 0 ? px : px + 29;
      br.line(X(sx), Y(60), X(ex), Y(31), P.red1, 3);
      br.line(X(sx), Y(59), X(ex), Y(30), P.red2, 1);
      br.line(X(sx), Y(46), X(sx + sgn * 20), Y(31), P.red1, 2);
      R(ex - 1, 30, 3, 3, P.gold1);
      void ox;
    }
    // ambient shadow under the deck
    A.shadeBelow(br, X(-200), Y(30), 400, 70, '#140a1c', 0.15, 0.7);

    // --- back railing (arched) ------------------------------------------------
    for (let x = -194; x <= 194; x++) {
      const t = railTop(x);
      // lattice panel
      for (let y = t + 2; y < -4; y++) {
        const u = x + 400, v = y + 400;
        if ((u + v) % 6 === 0 || (u - v + 600) % 6 === 0) S(x, y, (u + v) % 12 === 0 ? P.jade2 : P.jade1);
      }
      S(x, t, P.red3); S(x, t + 1, P.red2);
      S(x, -4, P.red3); S(x, -3, P.red2); S(x, -2, P.red1); S(x, -1, P.red0);
    }
    const posts = [];
    for (let x = -180; x <= 180; x += 20) posts.push(x);
    for (const x of posts) {
      const t = railTop(x);
      R(x - 1, t - 3, 3, -1 - (t - 3) + 1, P.red2);
      R(x - 1, t - 3, 1, -1 - (t - 3) + 1, P.red3);
      R(x + 1, t - 3, 1, -1 - (t - 3) + 1, P.red0);
      R(x - 2, t - 5, 5, 2, P.gold1); R(x - 2, t - 5, 5, 1, P.gold2);
      S(x, t - 6, P.gold2);
    }
    // newel posts with jade lotus finials
    for (const x of [-199, 195]) {
      R(x, -31, 4, 31, P.red2); R(x, -31, 1, 31, P.red3); R(x + 3, -31, 1, 31, P.red0);
      R(x - 1, -33, 6, 2, P.gold1); R(x - 1, -33, 6, 1, P.gold2);
      R(x - 1, -10, 6, 1, P.gold1);
      R(x, -36, 4, 3, P.jade2); S(x + 1, -37, P.jade3); S(x + 2, -37, P.jade2); S(x + 1, -38, P.jade3);
      S(x, -36, P.jade3);
    }

    // --- central lantern poles + beam (the high platform) ---------------------
    for (const x of [-39, 37]) {
      R(x, -121, 3, 121, P.red1); R(x, -121, 1, 121, P.red2); R(x + 2, -121, 1, 121, P.red0);
      for (const by of [-100, -70, -40]) { R(x - 1, by, 5, 2, P.gold1); S(x - 1, by, P.gold2); }
      R(x - 2, -5, 7, 5, P.stone2); R(x - 2, -5, 7, 1, P.stone3);
    }
    br.line(X(-37), Y(-108), X(-27), Y(-120), P.red1, 1);
    br.line(X(36), Y(-108), X(26), Y(-120), P.red1, 1);
    {
      const y = TOP.y, x0 = TOP.x, w = TOP.w;
      R(x0, y, w, 6, P.red2);
      R(x0, y, w, 1, P.gold2);
      R(x0, y + 1, w, 1, P.red3);
      R(x0, y + 5, w, 1, P.red0);
      R(x0, y + 2, w, 1, P.gold0);
      for (let x = x0 + 8; x < x0 + w - 8; x += 14) { R(x, y + 3, 2, 2, P.gold1); S(x, y + 3, P.gold3); }
      R(x0, y + 1, 3, 5, P.gold1); R(x0 + w - 3, y + 1, 3, 5, P.gold1);
      S(x0, y + 6, P.gold1); S(x0 + w - 1, y + 6, P.gold1);
    }

    // --- strings of lanterns: gate roofs → central poles ---------------------
    const ropeL = [GATE_L.x + GATE_L.w - 2, -59, -40, -112, 12];
    const ropeR = [GATE_R.x + 1, -59, 38, -112, 12];
    const ropePt = ([x0, y0, x1, y1, sag], t) => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + sag * 4 * t * (1 - t)];
    for (const rope of [ropeL, ropeR]) {
      let [px, py] = ropePt(rope, 0);
      for (let i = 1; i <= 40; i++) { const [qx, qy] = ropePt(rope, i / 40); br.line(X(px), Y(py), X(qx), Y(qy), P.wood1); px = qx; py = qy; }
    }

    // --- roofed gate-posts -----------------------------------------------------
    const glyphs = [
      ['1111', '1001', '0110', '1111', '0100', '1010'],
      ['0110', '1111', '0010', '1110', '1001', '0110'],
      ['1010', '1111', '0101', '1111', '0010', '0111'],
      ['0111', '0100', '1111', '0010', '1111', '1001'],
    ];
    const gate = (g, gi) => {
      const x0 = g.x, w = g.w;
      const cols = [x0 + 8, x0 + w - 8];
      for (const cx of cols) {
        R(cx - 2, -47, 5, 47, P.red2); R(cx - 2, -47, 1, 47, P.red3); R(cx + 2, -47, 1, 47, P.red0);
        R(cx - 2, -46, 5, 1, P.gold1); R(cx - 2, -12, 5, 2, P.gold1); S(cx - 2, -12, P.gold2);
        R(cx - 4, -5, 9, 5, P.stone2); R(cx - 4, -5, 9, 1, P.stone3); R(cx + 3, -4, 2, 4, P.stone1);
      }
      // tie beams
      R(cols[0] - 6, -42, cols[1] - cols[0] + 13, 4, P.red2);
      R(cols[0] - 6, -42, cols[1] - cols[0] + 13, 1, P.gold1);
      R(cols[0] - 6, -39, cols[1] - cols[0] + 13, 1, P.red0);
      R(cols[0] - 7, -42, 2, 4, P.gold1); R(cols[1] + 6, -42, 2, 4, P.gold1);
      R(cols[0] + 2, -32, cols[1] - cols[0] - 3, 2, P.red1);
      // plaque with invented glyphs
      const pcx = x0 + w / 2;
      R(pcx - 12, -38, 24, 13, P.gold1);
      R(pcx - 11, -37, 22, 11, P.wood0);
      for (let i = 0; i < 2; i++) {
        const gl = glyphs[(gi * 2 + i) % glyphs.length];
        for (let yy = 0; yy < 6; yy++) for (let xx = 0; xx < 4; xx++) if (gl[yy][xx] === '1') S(pcx - 8 + i * 7 + xx, -35 + yy, P.gold2);
      }
      // roof: ridge (platform top at y = -62), tile face, eaves
      R(x0, -62, w, 1, P.gold2);
      R(x0, -61, w, 1, P.jade2);
      R(x0, -60, w, 1, P.jade0);
      R(x0, -62, 3, 3, P.gold1); R(x0 + w - 3, -62, 3, 3, P.gold1); S(x0, -62, P.gold3); S(x0 + w - 1, -62, P.gold2);
      for (let i = 0; i < 9; i++) {
        const y = -59 + i, ext = 1 + Math.floor(i * 0.9);
        for (let x = x0 - ext; x < x0 + w + ext; x++) {
          const m = (x + 300) % 3;
          let c = m === 0 ? P.jade0 : m === 1 ? P.jade2 : P.jade1;
          if (i === 0) c = P.jade0;
          else if (i % 3 === 0 && m !== 1) c = P.jade0;
          S(x, y, c);
        }
      }
      for (let x = x0 - 9; x < x0 + w + 9; x++) { S(x, -50, P.gold2); S(x, -49, (x & 1) ? P.gold1 : P.red0); S(x, -48, P.red1); S(x, -47, P.red0); }
      // upturned eave tips (below the ridge line)
      for (const [tx, d] of [[x0 - 10, -1], [x0 + w + 9, 1]]) {
        S(tx, -50, P.gold2); S(tx + d, -51, P.jade2); S(tx + d * 2, -52, P.jade3); S(tx + d * 2, -53, P.gold2);
        S(tx, -51, P.jade1);
      }
      // brackets under the eave at the columns
      for (const cx of cols) { R(cx - 4, -47, 9, 2, P.red1); R(cx - 3, -45, 7, 1, P.gold0); }
    };
    gate(GATE_L, 0); gate(GATE_R, 1);

    // --- deck (solid: y 0..30, x -200..200) -----------------------------------
    for (let x = -200; x < 200; x++) {
      S(x, 0, hex('#f2d088'));
      S(x, 1, P.plankL);
      for (let y = 2; y <= 4; y++) S(x, y, P.plank);
      if ((x + 200) % 9 === 0) { S(x, 2, P.wood2); S(x, 3, P.wood2); S(x, 4, P.wood2); }
      S(x, 5, P.wood0);
      S(x, 6, P.gold2); S(x, 7, P.gold1);
      S(x, 8, P.red3);
      for (let y = 9; y < 18; y++) S(x, y, P.red2);
      S(x, 18, P.red1); S(x, 19, P.red1);
      S(x, 20, P.gold1); S(x, 21, P.gold0);
      for (let y = 22; y < 30; y++) S(x, y, y < 25 ? P.red1 : (y < 28 || A.bayer(x, y) > 0.5) ? P.red0 : P.wood0);
    }
    for (let i = 0; i < 160; i++) { const x = ri(-198, 196), y = ri(2, 4); R(x, y, ri(2, 5), 1, (rnd() < 0.5) ? P.wood2 : hex('#a05a44')); }
    // inset panels with bosses and jade diamonds along the fascia
    for (let x = -200 + 12; x < 200 - 12; x += 25) {
      // boss
      R(x - 1, 12, 3, 3, P.gold1); S(x, 12, P.gold3); S(x + 1, 14, P.gold0);
      // panel frame to the right
      const px0 = x + 4, px1 = x + 21;
      if (px1 > 190) continue;
      R(px0, 10, px1 - px0, 1, P.gold0); R(px0, 16, px1 - px0, 1, P.gold0);
      R(px0, 10, 1, 7, P.gold0); R(px1 - 1, 10, 1, 7, P.gold0);
      const mx = (px0 + px1 - 1) >> 1;
      S(mx, 12, P.jade2); S(mx - 1, 13, P.jade2); S(mx + 1, 13, P.jade3); S(mx, 14, P.jade1); S(mx, 13, P.jade3);
      R(px0 + 2, 13, 3, 1, P.red1); R(px1 - 5, 13, 3, 1, P.red1);
    }
    // corbels under the beam
    for (let x = -188; x < 190; x += 25) { R(x, 25, 4, 7, P.red1); R(x, 25, 4, 1, P.gold1); R(x, 31, 4, 1, P.gold0); S(x, 26, P.red2); }
    // beam end caps (the walls of the solid at x = ±200)
    for (const x of [-200, 197]) {
      R(x, 6, 3, 16, P.gold1); R(x, 6, 3, 1, P.gold3); R(x, 21, 3, 1, P.gold0);
      R(x + (x < 0 ? 0 : 2), 7, 1, 14, P.gold2);
      R(x, 22, 3, 8, P.red0); R(x, 29, 3, 1, P.wood0);
      S(x + 1, 13, P.gold3);
    }
    layers.push({ buf: br, x: BX0, y: BY0, parallax: 1 });

    // ======================================= LANTERN LIGHTS (animated layer)
    const lightFrames = [];
    const NF = 6;
    const ropeLanterns = [];
    for (const rope of [ropeL, ropeR]) for (const t of [0.2, 0.42, 0.64, 0.84]) { const [x, y] = ropePt(rope, t); ropeLanterns.push([Math.round(x), Math.round(y)]); }
    const ropeTints = ['red', 'gold', 'red', 'jade', 'red', 'jade', 'red', 'gold'];
    for (let fr = 0; fr < NF; fr++) {
      const b = A.buf(BW, BH);
      const lv = (i) => 0.55 + 0.45 * h1(i * 7 + 3, fr);
      const LX = (x) => X(x), LY = (y) => Y(y);
      // halos first
      const sw = Math.sin((fr / NF) * TAU);
      halo(b, LX(0 + sw), LY(-104), 20, C.lamp1, 0.18);
      halo(b, LX(-24 + sw), LY(-108), 14, C.lamp1, 0.14);
      halo(b, LX(24 + sw), LY(-108), 14, C.lamp1, 0.14);
      for (const [x, y] of ropeLanterns) halo(b, LX(x), LY(y + 6), 7, C.lamp1, 0.16);
      for (const g of [GATE_L, GATE_R]) for (const tx of [g.x - 11, g.x + g.w + 10]) halo(b, LX(tx), LY(-42), 9, C.lamp1, 0.16);
      halo(b, LX(0), LY(40), 12, C.lamp1, 0.2);
      // big lanterns under the beam, swaying gently
      const big = [[-24, 12, 15, 'red'], [0, 16, 20, 'red'], [24, 12, 15, 'red']];
      big.forEach(([x, w, h, tint], i) => {
        const s = Math.round(Math.sin((fr / NF) * TAU + i * 1.4) * 1.2);
        const top = TOP.y + 6;
        b.line(LX(x), LY(top), LX(x + s), LY(top + 4), P.wood0);
        lantern(b, LX(x + s), LY(top + 4), w, h, lv(i), tint);
      });
      // rope lanterns
      ropeLanterns.forEach(([x, y], i) => {
        b.set(LX(x), LY(y + 1), P.wood0);
        lantern(b, LX(x), LY(y + 2), 5, 7, lv(10 + i), ropeTints[i]);
      });
      // gate eave lanterns
      [GATE_L, GATE_R].forEach((g, gi) => {
        [g.x - 11, g.x + g.w + 10].forEach((tx, j) => {
          b.rect(LX(tx), LY(-50), 1, 3, P.wood0);
          lantern(b, LX(tx), LY(-47), 6, 9, lv(20 + gi * 2 + j), j ? 'gold' : 'red');
        });
      });
      // lantern under the arch crown
      b.rect(LX(0), LY(30), 1, 4, P.wood0);
      lantern(b, LX(0), LY(34), 8, 11, lv(30), 'gold');
      lightFrames.push(b);
    }
    layers.push({ frames: lightFrames, fps: 5, x: BX0, y: BY0, parallax: 1 });

    // ================================================================ BOATS
    const BBW = 96, BBH = 64, DY = 30; // boat buffer; deck line at buffer y = DY, platform x 16..80
    const boatFrames = [];
    const boatBase = A.buf(BBW, BBH);
    {
      const b = boatBase;
      const top = (x) => (x < 16 ? DY - Math.round(Math.pow((16 - x) / 10, 1.6) * 5) : x > 79 ? DY - Math.round(Math.pow((x - 79) / 11, 1.6) * 4) : DY);
      const bot = (x) => DY + Math.round(30 * Math.sqrt(Math.max(0, 1 - Math.pow((x - 48) / 44, 2))));
      // lantern pole at the stern (behind the deck line)
      b.rect(76, 2, 1, DY - 2, P.wood1); b.rect(77, 2, 1, DY - 2, P.wood0);
      b.rect(69, 2, 9, 1, P.wood1); b.set(69, 3, P.wood0);
      // pennant
      for (let k = 0; k < 6; k++) b.rect(78, 2 + Math.floor(k / 2), 6 - k, 1, k < 2 ? P.jade2 : P.jade1);
      b.set(76, 1, P.gold2);
      // hull
      for (let x = 5; x < 92; x++) {
        const t0 = top(x), b0 = bot(x);
        for (let y = t0; y < b0; y++) {
          const d = y - t0;
          let c = d === 0 ? P.plankL : d === 1 ? P.gold2 : d < 4 ? P.red3 : d < 6 ? P.red2 : (d % 5 === 0) ? P.wood0 : P.wood1;
          if (d >= 6 && y > b0 - 4) c = P.wood0;
          b.set(x, y, c);
        }
      }
      // deck line highlight (the platform top)
      b.rect(16, DY, 64, 1, hex('#f2d088'));
      // jade wave band
      for (let x = 12; x < 86; x++) {
        const y = DY + 8 + Math.round(Math.sin(x * 0.6) * 1.2);
        if (b.get(x, y)) b.set(x, y, P.jade2);
        if (b.get(x, y + 1) && x % 6 === 0) b.set(x, y + 1, P.jade3);
      }
      // painted gold disc on the bow
      b.ellipse(13, DY + 6, 2, 2, P.gold2); b.set(13, DY + 6, P.red0);
      // carved jade fish on the prow tip
      b.rect(4, DY - 7, 3, 2, P.jade2); b.set(3, DY - 8, P.jade3); b.set(7, DY - 6, P.jade1); b.set(5, DY - 8, P.gold2);
      // festoon of paper flowers under the gunwale
      for (let x = 18; x < 80; x += 6) { b.set(x, DY + 4, P.lamp2); b.set(x + 3, DY + 5, P.red4); }
      // a basket of offerings on the deck (behind fighters' feet)
      b.rect(26, DY - 4, 7, 4, P.wood2); b.rect(26, DY - 4, 7, 1, P.gold1);
      b.set(28, DY - 5, P.red4); b.set(30, DY - 6, P.lamp2); b.set(31, DY - 5, P.jade3);
    }
    for (let fr = 0; fr < 4; fr++) {
      const b = boatBase.clone();
      halo(b, 70, 11, 9, C.lamp1, 0.2);
      b.rect(70, 3, 1, 2, P.wood0);
      lantern(b, 70, 5, 8, 11, 0.55 + 0.45 * h1(fr, 77), 'red');
      boatFrames.push(b);
    }
    const flip = (src) => { const o = A.buf(src.w, src.h); o.blit(src, 0, 0, { flipX: true }); return o; };
    const boatL0 = boatL(0), boatR0 = boatR(0);
    layers.push({ frames: boatFrames, fps: 5, x: boatL0[0] - 16, y: boatL0[1] - DY, parallax: 1, follow: 'boatL' });
    layers.push({ frames: boatFrames.map(flip), fps: 4, x: boatR0[0] - 16, y: boatR0[1] - DY, parallax: 1, follow: 'boatR' });

    // ======================================================= NEAR WATER
    const NWX = -400, NWW = 800, NWH = 68;
    const nwBase = A.buf(NWW, NWH);
    nwBase.ditherGradient(0, 0, NWW, NWH, [[0, C.wat3], [0.06, C.wat2], [0.4, C.wat1], [1, C.wat0]]);
    const nwFrames = [];
    for (let fr = 0; fr < 8; fr++) {
      const b = nwBase.clone();
      const ph = (fr / 8) * TAU;
      const WX = (x) => x - NWX;
      // reflection of the bridge underside (spandrel/deck mass under the arch)
      for (let y = 1; y < NWH; y++) {
        const wy = WATER + y;
        const wob = Math.round(Math.sin(ph + y * 0.45) * (0.6 + y * 0.02));
        for (let x = -200; x < 200; x++) {
          const ax = Math.abs(x);
          let c = 0;
          if (ax <= ARCH_HALF) {
            const yr = 2 * WATER - intrados(x); // mirrored intrados
            if (wy >= yr + 6) c = y > 50 ? P.red0 : P.wood0;
            else if (wy >= yr) c = P.red1;
          } else if (ax <= 160) c = y < 4 ? P.stone0 : P.ink;
          else if (wy >= 2 * WATER - 60 + (ax - 160) * 0.8) c = P.wood0;
          if (!c) continue;
          if (A.bayer(x, y) < 0.18 + (y / NWH) * 0.2) continue; // broken by ripples
          b.set(WX(x + wob), y, c);
        }
      }
      // ripple highlights
      for (let y = 1; y < NWH; y += 2) {
        for (let x = 0; x < NWW; x += 5) {
          const n = A.noise(x * 0.06 + Math.sin(ph + y * 0.25) * 0.8, y * 0.35, 51);
          const th = 0.72 + y * 0.004;
          if (n > th) b.rect(x + Math.round(Math.sin(ph + y * 0.5) * 2), y, 3 + ((n - th) * 30 | 0), 1, y < 14 ? P.wat4 : P.wat3);
        }
      }
      // warm light streaks under the lanterns
      for (const [lx, s] of [[-195, 1], [-107, 0.8], [107, 0.8], [195, 1], [0, 1.2], [-340, 0.6], [330, 0.6]]) {
        const len = Math.round(16 + s * 24);
        for (let k = 0; k < len; k += 2) {
          if (A.noise(lx * 0.2, k * 0.5 + fr * 1.3, 29) < 0.38) continue;
          const w = 1 + Math.floor(A.noise(lx + k, fr * 2.1, 3) * 3);
          b.rect(WX(lx) + Math.round(Math.sin(ph + k * 0.4) * 1.5) - (w >> 1), k + 1, w, 1, k < len * 0.5 ? P.lamp1 : P.lamp0);
        }
      }
      // waterline sparkle
      for (let x = 0; x < NWW; x += 3) if (A.noise(x * 0.3, fr * 1.7, 61) > 0.62) b.set(x, 0, P.wat4);
      // floating lotus lanterns
      for (const [lx, ly, i] of [[-352, 10, 0], [-84, 30, 1], [64, 20, 2], [318, 14, 3], [-240, 40, 4], [250, 46, 5]]) {
        const bob = Math.round(Math.sin(ph + i * 1.7) * 0.8);
        const x = WX(lx), y = ly + bob;
        halo(b, x + 2, y, 6, C.lamp1, 0.18);
        b.rect(x - 1, y + 1, 7, 1, hex('#c8607a')); b.set(x - 2, y, hex('#e88aa0')); b.set(x + 6, y, hex('#e88aa0'));
        b.rect(x + 1, y - 2, 3, 3, P.lamp2); b.set(x + 2, y - 2, P.lamp3); b.set(x + 2, y - 3, P.lamp3);
        b.rect(x, y + 2, 5, 1, P.jade1);
        for (let k = 4; k < 12; k += 3) b.rect(x + 1 + Math.round(Math.sin(ph + k) * 1), y + k, 3, 1, P.lamp0);
      }
      nwFrames.push(b);
    }
    layers.push({ frames: nwFrames, fps: 6, x: NWX, y: WATER, parallax: 1 });

    // ========================================================== FOREGROUND
    // Willow branch drooping from the top-left corner.
    const willowFrames = [];
    {
      const WWd = 170, WHt = 96;
      const strands = [];
      const branch = [];
      for (let i = 0; i <= 60; i++) { const t = i / 60; branch.push([Math.round(-4 + t * 150), Math.round(4 + 10 * t + 6 * Math.sin(t * 3))]); }
      for (let i = 0; i < 22; i++) {
        const t = 0.05 + 0.9 * rnd(), p = branch[Math.floor(t * 60)];
        strands.push({ x: p[0], y: p[1], len: Math.round(30 + (1 - t) * 50 * (0.5 + rnd() * 0.5)), ph: rnd() * TAU });
      }
      for (let fr = 0; fr < 4; fr++) {
        const b = A.buf(WWd, WHt);
        for (let i = 0; i < branch.length - 1; i++) b.line(branch[i][0], branch[i][1], branch[i + 1][0], branch[i + 1][1], P.ink, i < 25 ? 3 : 2);
        for (let i = 0; i < branch.length; i += 3) b.set(branch[i][0], branch[i][1] - 1, hex('#2a2440'));
        for (const s of strands) {
          for (let k = 0; k < s.len; k++) {
            const sway = Math.sin((fr / 4) * TAU + s.ph) * (k / s.len) * 2.2 + (k * k) / (s.len * 14);
            const x = Math.round(s.x + sway), y = s.y + k;
            b.set(x, y, P.ink);
            if (k % 3 === 1) { b.set(x - 1, y + 1, k % 6 === 1 ? hex('#12302e') : P.ink); b.set(x + 1, y + 1, hex('#0e2424')); }
            if (k % 7 === 3) b.set(x + 1, y, hex('#3a3a2a'));
          }
        }
        willowFrames.push(b);
      }
    }
    layers.push({ frames: willowFrames, fps: 3, x: -392, y: -278, parallax: 1.12, z: 'front' });

    // Festival lantern string across the top-right corner.
    {
      const b = A.buf(260, 64);
      const pt = (t) => [Math.round(t * 260), Math.round(4 + 26 * 4 * t * (1 - t) * 0.9 - t * 4)];
      for (let i = 0; i < 260; i++) { const [x, y] = pt(i / 260); b.set(x, y, P.ink); b.set(x, y + 1, P.ink); }
      [0.16, 0.36, 0.56, 0.76, 0.93].forEach((t, i) => {
        const [x, y] = pt(t);
        b.rect(x, y, 1, 3, P.ink);
        halo(b, x, y + 11, 11, C.lamp1, 0.16);
        lantern(b, x, y + 3, i % 2 ? 10 : 12, i % 2 ? 13 : 16, 0.8, i === 2 ? 'jade' : 'red');
      });
      layers.push({ buf: b, x: 150, y: -276, parallax: 1.15, z: 'front' });
    }

    // Reeds and cattails at the bottom corners.
    {
      const b = A.buf(960, 70);
      const reed = (x, h, lean) => {
        for (let k = 0; k < h; k++) {
          const xx = Math.round(x + lean * (k / h) * (k / h) * h * 0.3), y = 69 - k;
          b.set(xx, y, P.ink); if (k < h * 0.6) b.set(xx + 1, y, P.ink);
          if (k > h * 0.3 && rnd() < 0.18) b.set(xx - 1, y, hex('#2a1a24'));
        }
      };
      for (let i = 0; i < 70; i++) {
        const side = i % 2 ? 1 : -1;
        const x = side < 0 ? ri(0, 160) : ri(800, 958);
        const edge = side < 0 ? 160 - x : x - 800; // shorter toward the centre
        reed(x, Math.round(18 + rnd() * 30 * (0.4 + 0.6 * (1 - edge / 160) * 0.5 + 0.3)), (rnd() - 0.5) * 1.6);
      }
      for (const [x, h] of [[40, 52], [70, 44], [118, 38], [842, 40], [890, 50], [930, 46]]) {
        reed(x, h, 0);
        b.rect(x - 1, 69 - h, 3, 8, hex('#2a1418')); b.set(x, 69 - h - 2, P.ink); b.set(x, 69 - h - 1, P.ink);
        b.set(x + 1, 69 - h + 1, hex('#5a2a20'));
      }
      // warm rim light on a few blades
      for (let i = 0; i < 120; i++) { const x = ri(0, 959), y = ri(20, 68); if (b.get(x, y) && !b.get(x + 1, y)) b.set(x, y, hex('#4a2a2a')); }
      layers.push({ buf: b, x: -480, y: 92, parallax: 1.3, z: 'front' });
    }

    return {
      bg: C.sky0,
      layers,
      ambient: [
        { type: 'firefly', rate: 2.2, colors: ['#d8ff9a', '#fff2a0', '#a8f0c0'] },
        { type: 'ember', rate: 1.6, colors: ['#ffb347', '#ff8a3a', '#ffd27a'] },
        { type: 'firefly', rate: 0.5, colors: ['#e8ffb0'], z: 'front' },
      ],
    };
  },
};

// Blend two #hex colours → #hex.
function mixHex(a, b, t) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return '#' + pa.map((v, i) => Math.round(v + (pb[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
