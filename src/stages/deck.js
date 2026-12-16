// THE STORMRUNNER — the open top deck of a great airship racing through a
// thunderstorm. The ship flies to the RIGHT (bow = +x, stern = -x).
//
// Playfield: the main deck (solid), the wheelhouse roof (pass, stern side),
// a cargo-crane boom (pass, bow side) and two escort skiffs that rise and fall
// out of phase just beyond each end of the deck (moving pass platforms).
//
// Hazards: LIGHTNING RODS (one of two rods charges ~75 frames, then a bolt
// column strikes it) and GUSTS (telegraphed wind that nudges airborne
// fighters sternward for two seconds).
//
// WORLD SPACE: x → right, y → DOWN. The deck's top is y = 0, centre x = 0.

const DECK = { x: -170, y: 0, w: 340, h: 40 };
const BRIDGE = { x: -152, y: -60, w: 82 };          // wheelhouse roof
const CRANE = { x: 72, y: -72, w: 76 };             // crane boom
const SKIFF = { w: 56, y: 8, lx: -276, rx: 220, amp: 22, period: 400 };
const RODS = [-40, 52];                             // lightning rod x positions
const ROD_TOP = -97;                                // spike tip
const CHARGE = 75, STRIKE_HIT = 8, STRIKE_END = 46;
const GUST_WARN = 100, GUST_BLOW = 120;
const TAU = Math.PI * 2;

const skiffPos = (f, side) => {
  const ph = side < 0 ? 0 : Math.PI;
  const bx = side < 0 ? SKIFF.lx : SKIFF.rx;
  return [
    bx + Math.round(Math.sin((f / 1500) * TAU + ph) * 4),
    SKIFF.y + Math.round(Math.sin((f / SKIFF.period) * TAU + ph) * SKIFF.amp),
  ];
};

// Cheap integer hash → [0, 1) for deterministic visual randomness.
function h1(n) {
  let h = Math.imul((n | 0) ^ 0x9e3779b9, 0x85ebca6b);
  h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

// Sheet lightning inside the clouds: returns which far-cloud variant is lit
// on this frame (0..2), or -1. Purely a function of the frame number.
const FLICK = [1, 1, 1, 0, 0, 1, 1, 1, 1, 0, 0, 0, 1, 1];
function sheet(frame) {
  const chunk = Math.floor(frame / 190), off = frame - chunk * 190;
  if (h1(chunk * 7 + 3) > 0.6) return -1;
  const d = off - (12 + Math.floor(h1(chunk * 13 + 5) * 140));
  if (d < 0 || d >= FLICK.length || !FLICK[d]) return -1;
  return Math.floor(h1(chunk * 31 + 1) * 3);
}

function strikeFlash(world) {
  const r = world.stageData && world.stageData.rod;
  if (!r || r.phase !== 'strike') return false;
  const k = world.frame - r.f1;
  return k < 4 || (k >= 7 && k < 10);
}

export default {
  id: 'deck',
  name: 'The Stormrunner',
  blurb: 'Full steam into the thunderhead. Mind the rods.',
  music: 'deck',
  seed: 41,
  blast: { l: -445, r: 445, t: -300, b: 230 },
  camera: { l: -350, r: 350, t: -260, b: 150 },
  spawns: [[-110, 0], [110, 0], [-12, 0], [20, 0]],
  respawn: [6, -150],
  platforms: [
    { id: 'deck', ...DECK, type: 'solid' },
    { id: 'bridge', ...BRIDGE, type: 'pass' },
    { id: 'crane', ...CRANE, type: 'pass' },
    { id: 'skiffL', x: SKIFF.lx, y: SKIFF.y, w: SKIFF.w, type: 'pass', move: (f) => skiffPos(f, -1) },
    { id: 'skiffR', x: SKIFF.rx, y: SKIFF.y, w: SKIFF.w, type: 'pass', move: (f) => skiffPos(f, 1) },
  ],

  init(world) {
    world.stageData = {
      rod: { phase: 'idle', next: 540, i: 0, f0: -999, f1: -999, memo: null, seed: 1 },
      gust: { phase: 'idle', next: 1320, f0: -999, f1: -999 },
    };
  },

  update(world, t) {
    const S = world.stageData, rng = world.rng;
    // ---- lightning rods -------------------------------------------------
    const rod = S.rod;
    if (rod.phase === 'idle' && t >= rod.next) {
      rod.phase = 'charge'; rod.t0 = t; rod.f0 = world.frame;
      rod.i = rng.int(0, 1);
      rod.next = t + rng.int(780, 1020);                  // every 13–17 s
      world.emit({ type: 'sfx', name: 'charge', x: RODS[rod.i] });
    }
    if (rod.phase === 'charge') {
      const k = t - rod.t0, rx = RODS[rod.i];
      if (k === 45) world.emit({ type: 'sfx', name: 'charge', x: rx });
      if (k % 10 === 0 && k > 20) world.emit({ type: 'fx', name: 'spark', x: rx + rng.range(-5, 5), y: ROD_TOP + rng.range(0, 30), dir: 1 });
      if (k >= CHARGE) {
        rod.phase = 'strike'; rod.t1 = t; rod.f1 = world.frame;
        rod.memo = new Set(); rod.seed = rng.int(1, 999999);
        world.emit({ type: 'sfx', name: 'zap', x: rx });
        world.emit({ type: 'sfx', name: 'explode', x: rx });
        world.emit({ type: 'shake', amt: 6 });
        world.emit({ type: 'fx', name: 'bolt', x: rx, y: ROD_TOP + 4, dir: 1 });
        world.emit({ type: 'fx', name: 'bolt', x: rx, y: -14, dir: -1 });
        world.emit({ type: 'fx', name: 'spark', x: rx - 8, y: -3, dir: -1 });
        world.emit({ type: 'fx', name: 'spark', x: rx + 8, y: -3, dir: 1 });
      }
    }
    if (rod.phase === 'strike') {
      const k = t - rod.t1, rx = RODS[rod.i];
      if (k < STRIKE_HIT) {
        for (let y = -12; y >= -320; y -= 22) {
          world.hazard({ x: rx, y, r: 12, dmg: 13, angle: 84, bkb: 3.4, kbg: 4.1, element: 'elec', dir: 'away', memo: rod.memo });
        }
      }
      if (k === 10) world.emit({ type: 'fx', name: 'smoke', x: rx, y: -6, dir: 1 });
      if (k >= STRIKE_END) rod.phase = 'idle';
    }

    // ---- gusts ----------------------------------------------------------
    const g = S.gust;
    if (g.phase === 'idle' && t >= g.next) {
      g.phase = 'warn'; g.t0 = t; g.f0 = world.frame;
      g.next = t + rng.int(1440, 1560);                    // every ~25 s
      world.emit({ type: 'sfx', name: 'whoosh', x: 200 });
    }
    if (g.phase === 'warn' && t - g.t0 >= GUST_WARN) {
      g.phase = 'blow'; g.t1 = t; g.f1 = world.frame;
      world.emit({ type: 'sfx', name: 'whoosh', x: 0 });
    }
    if (g.phase === 'blow') {
      for (const f of world.fighters) {
        if (f.dead || f.ground) continue;
        if (f.state === 'ledge' || f.state === 'ledgeup' || f.state === 'respawn' || f.state === 'grabbed') continue;
        if (f.vx > -2.4) f.vx = Math.max(-2.4, f.vx - 0.06);   // sternward nudge
      }
      if ((t - g.t1) % 30 === 0) world.emit({ type: 'sfx', name: 'whoosh', x: -100 });
      if (t - g.t1 >= GUST_BLOW) g.phase = 'idle';
    }
  },

  draw(world, R, z) {
    const S = world.stageData || {};
    const rod = S.rod || { phase: 'idle' }, gust = S.gust || { phase: 'idle' };
    const fr = world.frame;
    // gust strength 0..1 (ramps up during the warning)
    let gs = 0;
    if (gust.phase === 'warn') gs = Math.min(1, (fr - gust.f0) / GUST_WARN);
    else if (gust.phase === 'blow') gs = 1 - Math.max(0, (fr - gust.f1 - GUST_BLOW + 20) / 20);

    if (z === 'back') {
      // Strike flash lights the whole sky behind the ship.
      if (strikeFlash(world)) R.rect(-700, -600, 1400, 1100, '#cfe6ff', 0.16);

      // Overhead lanterns on the envelope keel + deck lanterns.
      const lean = -gs * 0.5;
      const lanterns = [[-200, -189, 9, 0], [-20, -189, 9, 1.7], [170, -189, 9, 3.1], [-73, -53, 6, 0.6], [124, -65, 6, 2.3]];
      for (const [px, py, len, ph] of lanterns) {
        const a = Math.sin(fr * 0.045 + ph) * 0.32 + lean;
        const lx = px + Math.sin(a) * len, ly = py + Math.cos(a) * len;
        R.line(px, py, lx, ly, '#2a2230', 1);
        const fl = 0.28 + 0.06 * Math.sin(fr * 0.31 + ph * 5) + 0.05 * h1(Math.floor(fr / 5) + ph * 100);
        R.sprite('lglow', Math.round(lx) - 12, Math.round(ly) - 7, { alpha: fl });
        R.sprite('lantern', Math.round(lx) - 3, Math.round(ly) - 1);
      }

      // Pennants stream sternward; they snap straight in a gust.
      const pf = gs > 0.6 ? 4 : Math.floor(fr / (gs > 0.25 ? 3 : 6)) % 4;
      R.sprite('pennant', -151 - 36, -104, { frame: pf });
      R.sprite('pennant', 144 - 36, -112, { frame: (pf + 2) % 4 + (pf === 4 ? 2 : 0) });
      R.sprite('streamer', 165 - 24, -38, { frame: gs > 0.6 ? 3 : Math.floor(fr / 5) % 3 });

      // Crane hook swinging under the boom.
      {
        const a = Math.sin(fr * 0.03 + 1) * 0.18 + lean * 0.6;
        const hx = 92 + Math.sin(a) * 22, hy = -65 + Math.cos(a) * 22;
        for (let i = 0; i <= 7; i++) { const t = i / 7; R.rect(Math.round(92 + (hx - 92) * t), Math.round(-65 + (hy + 65) * t), 1, 2, i % 2 ? '#6c6a78' : '#3c3a48'); }
        R.sprite('hook', Math.round(hx) - 3, Math.round(hy));
      }

      // Lightning rod telegraph.
      if (rod.phase === 'charge') {
        const k = fr - rod.f0, rx = RODS[rod.i], p = Math.min(1, k / CHARGE);
        const pulse = 0.5 + 0.5 * Math.sin(k * (0.25 + p * 0.5));
        R.sprite('rodglow', rx - 16, ROD_TOP - 13, { alpha: 0.2 + 0.6 * p * (0.6 + 0.4 * pulse) });
        // crawling sparks down the rod
        for (let s = 0; s < 1 + Math.floor(p * 3); s++) {
          const yy = ROD_TOP + 6 + ((k * 3 + s * 29) % 90);
          R.rect(rx - 1, yy, 3, 2, s % 2 ? '#9ff0ff' : '#ffffff', 0.9);
        }
        // arcs jumping off the tip
        const n = 1 + Math.floor(p * 4);
        for (let a = 0; a < n; a++) {
          if (h1(fr * 5 + a * 17) > 0.25 + p * 0.6) continue;
          let x0 = rx, y0 = ROD_TOP;
          const ang = h1(fr * 3 + a * 41) * TAU, len = 6 + p * 12;
          for (let s = 1; s <= 3; s++) {
            const x1 = rx + Math.cos(ang) * len * s / 3 + (h1(fr + a * 7 + s) - 0.5) * 5;
            const y1 = ROD_TOP + Math.sin(ang) * len * s / 3 + (h1(fr * 2 + a * 9 + s) - 0.5) * 5;
            R.line(x0, y0, x1, y1, s === 1 ? '#ffffff' : '#9ff0ff', 1, 0.9);
            x0 = x1; y0 = y1;
          }
        }
        // danger zone on the deck: a crackling band where the bolt will land
        const zw = 22 + Math.round(p * 6);
        R.rect(rx - zw, -2, zw * 2, 2, '#5fd0ff', 0.25 + 0.45 * p * pulse);
        if (k > CHARGE - 25 && (k >> 1) % 2) R.rect(rx - zw, -1, zw * 2, 1, '#e8fbff', 0.8);
      }

      // The bolt itself.
      if (rod.phase === 'strike') {
        const k = fr - rod.f1, rx = RODS[rod.i];
        if (k < 18) {
          const fade = k < 6 ? 1 : 1 - (k - 6) / 12;
          const pts = [];
          let x = rx + (h1(rod.seed) - 0.5) * 30;
          for (let y = -380; y < ROD_TOP; y += 14) {
            pts.push([x, y]);
            const pull = (rx - x) * Math.min(1, (y + 380) / 260);
            x += pull * 0.35 + (h1(rod.seed + y * 3 + (k >> 2)) - 0.5) * 14;
          }
          pts.push([rx, ROD_TOP]);
          const seg = (c, w, a) => { for (let i = 0; i + 1 < pts.length; i++) R.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], c, w, a); };
          seg('#3a8fd8', 9, 0.22 * fade);
          seg('#5fd0ff', 5, 0.5 * fade);
          seg('#cff6ff', 3, 0.9 * fade);
          seg('#ffffff', 1, fade);
          // forks
          for (let b = 0; b < 3; b++) {
            const i0 = 3 + Math.floor(h1(rod.seed + b * 11) * (pts.length - 6));
            let [bx, by] = pts[i0];
            const dir = h1(rod.seed + b * 5) < 0.5 ? -1 : 1;
            for (let s = 0; s < 4; s++) {
              const nx = bx + dir * (4 + h1(rod.seed + b * 3 + s) * 9), ny = by + 6 + h1(rod.seed + b + s * 13) * 8;
              R.line(bx, by, nx, ny, '#9ff0ff', 1, 0.8 * fade);
              bx = nx; by = ny;
            }
          }
          // conducted down the rod + splash on the deck
          R.rect(rx - 1, ROD_TOP, 3, -ROD_TOP, '#ffffff', fade);
          R.rect(rx - 3, ROD_TOP, 7, -ROD_TOP, '#9ff0ff', 0.45 * fade);
          R.sprite('rodglow', rx - 16, ROD_TOP - 13, { alpha: fade });
          R.sprite('rodglow', rx - 16, -18, { alpha: 0.8 * fade });
          R.rect(rx - 26, -2, 52, 2, '#e8fbff', 0.8 * fade);
        } else {
          // scorched, smoking rod cools down
          const a = Math.max(0, 1 - (k - 18) / 28);
          R.rect(rx - 1, ROD_TOP + 2, 3, 30, '#ff9f3a', 0.5 * a);
          R.rect(rx - 10, -1, 20, 1, '#2a1f22', 0.6 * a);
        }
      }
    }

    if (z === 'front') {
      // Wind streaks: always a few, a torrent before and during a gust.
      const n = 5 + Math.round(gs * 26);
      for (let i = 0; i < n; i++) {
        const sp = 7 + h1(i * 3) * 6 + gs * 5;
        const span = 900;
        const x = 450 - (((h1(i * 7 + 1) * span + fr * sp) % span) + span) % span;
        const y = -260 + h1(i * 11 + 2) * 400 + Math.sin(fr * 0.02 + i) * 4;
        const len = 14 + h1(i * 5) * 30 + gs * 30;
        R.rect(Math.round(x), Math.round(y), Math.round(len), 1, i % 3 ? '#9aa6c8' : '#c8d4ee', 0.18 + gs * 0.3);
      }
    }
  },

  art(A) {
    const { hex, mix, rnd, bayer } = A;
    const layers = [];
    const H = (c) => hex(c);

    // --- palette ------------------------------------------------------------
    const P = {
      sky0: '#0d0f1c', sky1: '#151829', sky2: '#1f2238', sky3: '#2a2b45', sky4: '#353450',
      cl0: '#1b1e31', cl1: '#24273d', cl2: '#2e3149', cl3: '#3a3c57', cl4: '#4a4b68', cl5: '#5d5e7d',
      vio: '#3d3552', vio2: '#4f4566',
      lit0: '#4d5a88', lit1: '#7186b8', lit2: '#a9c4ea', lit3: '#e6f7ff',
      wd0: '#24161a', wd1: '#3b2418', wd2: '#5a3822', wd3: '#7a4f2c', wd4: '#9c6a3a', wd5: '#c08a4e', wd6: '#f0c987',
      br0: '#4a3418', br1: '#8f6a2a', br2: '#c49a3c', br3: '#ecd27a',
      ir0: '#1c1b26', ir1: '#2c2b38', ir2: '#3c3a48', ir3: '#5a586a', ir4: '#7c7a8e',
      lamp0: '#ff9f3a', lamp1: '#ffd86a', lamp2: '#fff2b0',
      cv0: '#262838', cv1: '#323547', cv2: '#3f4256', cv3: '#4d5066', cv4: '#5d6076',
      red0: '#6e2228', red1: '#a8363a', red2: '#d8584a',
      zap0: '#5fd0ff', zap1: '#9ff0ff', zap2: '#e8fbff',
    };

    // --- helpers ------------------------------------------------------------
    // Soft dithered ellipse, only over already-opaque pixels when `onlyOver`.
    const softEllipse = (b, cx, cy, rx, ry, col, strength = 1, onlyOver = true) => {
      const c = H(col);
      for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        const d = Math.hypot((x - cx) / rx, (y - cy) / ry);
        if (d > 1) continue;
        if (onlyOver && !(b.get(x, y) >>> 24)) continue;
        if ((1 - d) * strength * 1.6 > bayer(x, y)) b.set(x, y, c);
      }
    };
    // Puff clouds: draw shadow, body, two highlight passes; wraps for repeatX.
    const renderPuffs = (b, puffs, cols, { sx = 1, wrap = true, hiK = 1 } = {}) => {
      const [sh, body, hi, hi2] = cols;
      const W = b.w;
      const each = (fn) => {
        for (const p of puffs) {
          fn(p, 0);
          if (wrap) { const e = p.r * sx * 1.4; if (p.x - e < 0) fn(p, W); if (p.x + e > W) fn(p, -W); }
        }
      };
      each((p, o) => b.ellipse(p.x + o, p.y + p.r * 0.22, p.r * sx * 1.04, p.r * 0.9, H(sh)));
      each((p, o) => b.ellipse(p.x + o, p.y, p.r * sx, p.r * 0.8, H(body)));
      each((p, o) => softEllipse(b, p.x + o - p.r * 0.12 * sx, p.y - p.r * 0.32, p.r * 0.8 * sx, p.r * 0.52, hi, 0.9 * hiK * (p.lit === undefined ? 1 : p.lit)));
      each((p, o) => { if ((p.lit === undefined ? 1 : p.lit) > 0.55) softEllipse(b, p.x + o - p.r * 0.2 * sx, p.y - p.r * 0.48, p.r * 0.45 * sx, p.r * 0.28, hi2, 0.7 * hiK); });
    };
    // Build a towering cumulonimbus as a list of puffs.
    const tower = (puffs, cx, baseY, w, h, lean = 0.12) => {
      const rows = Math.max(4, Math.round(h / 12));
      for (let i = 0; i < rows; i++) {
        const t = i / (rows - 1);
        let width = w * (0.62 + 0.22 * Math.sin(t * Math.PI)) * (1 - t * 0.35);
        if (t > 0.82) width = w * (0.5 + (t - 0.82) * 6);           // anvil spreading
        const y = baseY - t * h;
        const k = Math.max(2, Math.round(width / 15));
        for (let j = 0; j < k; j++) {
          const u = k === 1 ? 0 : j / (k - 1) - 0.5;
          const r = (9 + rnd() * 9) * (0.7 + w / 260) * (t > 0.82 ? 0.75 : 1);
          puffs.push({ x: cx + u * width + (rnd() - 0.5) * 8 + t * h * lean, y: y + (rnd() - 0.5) * 6, r, lit: 0.3 + t * 0.8 });
        }
      }
    };
    // Mask copy: keep src pixels within a dithered radial falloff of (cx, cy).
    const radialMask = (src, cx, cy, r, wrapW = 0) => {
      const out = A.buf(src.w, src.h);
      for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) {
        const c = src.px[y * src.w + x];
        if (!(c >>> 24)) continue;
        let dx = Math.abs(x - cx); if (wrapW) dx = Math.min(dx, wrapW - dx);
        const d = Math.hypot(dx, (y - cy) * 1.25) / r;
        if (d < 1 && (1 - d) * 1.7 > bayer(x, y)) out.px[y * src.w + x] = c;
      }
      return out;
    };

    // =====================================================================
    // 1. Sky (fixed): dark storm gradient with a faint violet band low down.
    const sky = A.sky(640, 360, [
      [0, P.sky0], [0.3, P.sky1], [0.55, P.sky2], [0.78, P.sky3], [0.92, P.sky4], [1, P.vio],
    ]);
    // faint high cirrus streaks
    for (let i = 0; i < 26; i++) {
      const x = Math.floor(rnd() * 640), y = 20 + Math.floor(rnd() * 160), l = 20 + Math.floor(rnd() * 70);
      for (let k = 0; k < l; k++) if (((k + i) & 3) !== 0 || rnd() < 0.4) sky.set(x + k, y + Math.round(k * 0.06), H(y < 90 ? P.sky1 : P.sky2));
    }
    layers.push({ buf: sky, x: -320, y: -180, parallax: 0 });

    // =====================================================================
    // 2. Far thunderheads (towering cumulonimbus), drifting slowly sternward.
    const FW = 1024, FH = 250;
    const farPuffs = [];
    const towers = [[90, 150, 230], [300, 110, 170], [470, 190, 245], [700, 130, 190], [880, 170, 225]];
    for (const [cx, w, h] of towers) tower(farPuffs, cx, FH - 20, w, h);
    // low filler banks between towers
    for (let i = 0; i < 40; i++) farPuffs.push({ x: rnd() * FW, y: FH - 22 + rnd() * 18, r: 12 + rnd() * 14, lit: 0.2 });
    const far = A.buf(FW, FH);
    renderPuffs(far, farPuffs, [P.cl0, P.cl1, P.cl2, P.cl3]);
    // haze at the base so the towers sit in the storm murk
    A.shadeBelow(far, 0, FH - 60, FW, 60, P.sky3, 0, 0.7);
    const farL = { x: -512, y: -205, parallax: 0.06, repeatX: true, drift: -0.05 };
    layers.push({ buf: far, ...farL });
    // Lit variants for sheet lightning (three flash centres).
    const farLitFull = A.buf(FW, FH);
    renderPuffs(farLitFull, farPuffs, [P.lit0, P.lit1, P.lit2, P.lit3], { hiK: 1.2 });
    const flashAt = [[470, 120], [100, 140], [720, 150]];
    flashAt.forEach(([cx, cy], v) => {
      const lit = radialMask(farLitFull, cx, cy, 120, FW);
      // a forked bolt dropping out of the lit cloud
      if (v !== 1) {
        let x = cx + 10, y = cy + 40;
        const c1 = H(P.lit3), c0 = H(P.lit2);
        while (y < FH) {
          const nx = x + Math.round((rnd() - 0.55) * 10), ny = y + 6 + Math.floor(rnd() * 6);
          lit.line(x, y, nx, ny, c0, 2); lit.line(x, y, nx, ny, c1, 1);
          if (rnd() < 0.2) lit.line(nx, ny, nx + (rnd() < 0.5 ? -8 : 8), ny + 9, c0, 1);
          x = nx; y = ny;
        }
      }
      layers.push({ buf: lit, ...farL, visible: (w) => sheet(w.frame) === v || (v === 0 && strikeFlash(w)) });
    });

    // =====================================================================
    // 3. The escort flagship: a distant airship silhouette with blinking beacon.
    const shipFar = (blink) => {
      const b = A.buf(150, 64);
      b.ellipse(75, 22, 62, 17, H(P.cl1));
      softEllipse(b, 70, 14, 52, 8, P.cl2, 0.8);
      b.rect(16, 21, 118, 1, H(P.cl0));
      for (let x = 30; x < 125; x += 12) for (let y = 7; y < 37; y++) if (b.get(x + Math.round((y - 22) * 0.1), y) >>> 24 && (y & 1)) b.set(x + Math.round((y - 22) * 0.1), y, H(P.cl0));
      // tail fins
      b.poly([[14, 22], [2, 10], [8, 22]], H(P.cl1)); b.poly([[14, 22], [2, 34], [8, 22]], H(P.cl0));
      // gondola + rigging
      for (let x = 50; x < 104; x += 9) b.line(x, 37, x + 4, 45, H(P.cl0));
      b.rect(52, 45, 50, 7, H(P.cl0)); b.rect(56, 52, 40, 3, H(P.cl0));
      for (let x = 58; x < 98; x += 6) b.set(x, 47, H(x % 12 ? '#b08a48' : '#7c6440'));
      b.rect(100, 47, 1, 1, H('#d8b060'));
      // propellers
      b.rect(46, 40, 1, 9, H(P.cl2)); b.rect(106, 40, 1, 9, H(P.cl2));
      if (blink) { b.set(137, 22, H('#ff5040')); b.set(138, 22, H('#ff8a60')); b.set(75, 4, H('#ffffff')); }
      else { b.set(137, 22, H('#6a2a2c')); }
      return b;
    };
    layers.push({ frames: [shipFar(true), shipFar(false), shipFar(false), shipFar(false)], fps: 3, x: -300, y: -188, parallax: 0.13, bob: { amp: 3, period: 360 } });

    // =====================================================================
    // 4. Mid storm banks streaming past.
    const MW = 1100, MH = 150;
    const midPuffs = [];
    for (let band = 0; band < 3; band++) {
      const by = 50 + band * 40;
      for (let i = 0; i < 18; i++) {
        const x = rnd() * MW;
        const n = 3 + Math.floor(rnd() * 4);
        for (let j = 0; j < n; j++) midPuffs.push({ x: x + j * 16 + rnd() * 6, y: by + (rnd() - 0.5) * 12 - Math.sin((j / n) * Math.PI) * 10, r: 9 + rnd() * 10, lit: 0.4 + band * 0.25 });
      }
    }
    const mid = A.buf(MW, MH);
    renderPuffs(mid, midPuffs, [P.cl1, P.cl2, P.cl3, P.cl4], { sx: 1.7 });
    // streaky tails trailing sternward (left)
    for (let i = 0; i < 70; i++) {
      const x = Math.floor(rnd() * MW), y = 40 + Math.floor(rnd() * 100);
      if (!(mid.get(x, y) >>> 24)) continue;
      const l = 12 + Math.floor(rnd() * 40);
      for (let k = 0; k < l; k++) if (!(mid.get(x - k, y) >>> 24) && ((k + y) % 3)) mid.set(x - k, y, H(P.cl1));
    }
    const midL = { x: -550, y: -150, parallax: 0.22, repeatX: true, drift: -0.35 };
    layers.push({ buf: mid, ...midL });
    const midLit = A.buf(MW, MH);
    renderPuffs(midLit, midPuffs, [P.cl3, P.lit0, P.lit1, P.lit2], { sx: 1.7 });
    layers.push({ buf: radialMask(midLit, 300, 70, 260, MW), ...midL, alpha: 0.55, visible: (w) => sheet(w.frame) === 0 || strikeFlash(w) });

    // =====================================================================
    // 5. Rain curtains (slanted sheets), fast.
    const RW = 512, RH = 520;
    const rain = A.buf(RW, RH);
    for (let i = 0; i < 420; i++) {
      const x0 = Math.floor(rnd() * RW), y0 = Math.floor(rnd() * RH), l = 8 + Math.floor(rnd() * 22);
      const col = H(rnd() < 0.3 ? '#8f9abd' : '#6c7497');
      for (let k = 0; k < l; k++) {
        const x = (((x0 - Math.round(k * 0.38)) % RW) + RW) % RW, y = y0 + k;
        if (y < RH) rain.set(x, y, col);
      }
    }
    layers.push({ buf: rain, x: -256, y: -330, parallax: 0.5, repeatX: true, drift: -2.4, alpha: 0.28 });

    // =====================================================================
    // 6. Cloud sea below the ship (two speeds).
    const seaBank = (w, h, n, cols, sx, seedTop) => {
      const b = A.buf(w, h);
      const puffs = [];
      for (let i = 0; i < n; i++) puffs.push({ x: rnd() * w, y: seedTop + rnd() * 16, r: 10 + rnd() * 14, lit: 0.9 });
      // solid floor beneath the puffs
      renderPuffs(b, puffs, cols, { sx });
      for (let x = 0; x < w; x++) {
        let top = h; for (let y = 0; y < h; y++) if (b.get(x, y) >>> 24) { top = y; break; }
        const from = Math.min(top + 6, seedTop + 18);
        for (let y = from; y < h; y++) if (!(b.get(x, y) >>> 24)) b.set(x, y, H(cols[1]));
      }
      A.shadeBelow(b, 0, seedTop + 10, w, h - seedTop - 10, cols[0], 0, 0.8);
      return b;
    };
    const sea1 = seaBank(1200, 150, 70, [P.cl2, P.cl3, P.cl4, P.cl5], 1.9, 24);
    layers.push({ buf: sea1, x: -600, y: 62, parallax: 0.38, repeatX: true, drift: -0.8 });
    const sea2 = seaBank(1300, 120, 46, [P.cl3, P.cl4, P.cl5, '#7a7b98'], 2.3, 30);
    layers.push({ buf: sea2, x: -650, y: 120, parallax: 0.62, repeatX: true, drift: -1.6 });

    // =====================================================================
    // 7. Gas envelope overhead (part of the ship: parallax 1).
    const EX = -350, EY = -362, EW = 700, EH = 178;
    const env = A.buf(EW, EH);
    const ecx = 350, ecy = 78, erx = 336, ery = 96;   // bottom at EY + 174 = -188
    for (let y = 0; y < EH; y++) for (let x = 0; x < EW; x++) {
      const u = (x - ecx) / erx, v = (y - ecy) / ery;
      // slightly pointed nose to the right
      const sq = u * u * (u > 0 ? 1.08 : 1) + v * v;
      if (sq > 1) continue;
      const ang = Math.asin(Math.max(-1, Math.min(1, u / Math.sqrt(Math.max(0.0001, 1 - v * v)))));
      // light from above, lamp-warmth from below near the belly
      let l = 0.55 - v * 0.5 + (A.fbm(x * 0.03, y * 0.05, 5, 3) - 0.5) * 0.35;
      let c = l > 0.82 ? P.cv4 : l > 0.62 ? P.cv3 : l > 0.42 ? P.cv2 : l > 0.24 ? P.cv1 : P.cv0;
      // gore seams converging to the ends
      const g = (ang / (Math.PI / 2)) * 9;
      if (Math.abs(g - Math.round(g)) < 0.05 * (1 + Math.abs(u) * 2)) c = P.cv0;
      // longitudinal rib bands
      const vb = v * 4;
      if (Math.abs(vb - Math.round(vb)) < 0.035) c = P.cv0;
      env.set(x, y, H(c));
    }
    // dithered value transitions on the envelope
    A.shadeBelow(env, 0, 120, EW, 58, P.cv0, 0, 0.9);
    // patches (stitched repairs)
    for (const [px, py, pw, ph, col] of [[150, 120, 26, 18, '#4c4038'], [410, 112, 34, 22, '#3f3a4e'], [560, 128, 20, 16, '#4a3c42'], [260, 140, 22, 14, '#504436'], [92, 96, 18, 22, '#3e3a50']]) {
      for (let y = py; y < py + ph; y++) for (let x = px; x < px + pw; x++) if (env.get(x, y) >>> 24) env.set(x, y, H(col));
      for (let x = px; x < px + pw; x += 2) { env.set(x, py, H('#7a6a58')); env.set(x, py + ph - 1, H('#7a6a58')); }
      for (let y = py; y < py + ph; y += 2) { env.set(px, y, H('#7a6a58')); env.set(px + pw - 1, y, H('#7a6a58')); }
      env.set(px + 2, py + 2, H('#8a7a66'));
    }
    // load net: diagonal cords over the lower half
    for (let k = -30; k < 40; k++) {
      for (let s = 0; s < 2; s++) {
        let x = k * 22, y = 96;
        while (y < EH) {
          if (env.get(x, y) >>> 24 && (x + y) % 3) env.set(x, y, H(P.ir1));
          x += s ? 1 : -1; y += 1;
        }
      }
    }
    // belly rim + warm under-light
    for (let x = 0; x < EW; x++) {
      let bot = -1; for (let y = EH - 1; y > 0; y--) if (env.get(x, y) >>> 24) { bot = y; break; }
      if (bot < 0) continue;
      env.set(x, bot, H(P.ir0));
      if (Math.abs(x - ecx) < 220 && (x & 1)) env.set(x, bot - 1, H('#5a4a44'));
    }
    // stencilled ship's mark on the flank
    A.drawText(env, 'SR-7', 520, 104, H('#62657c'), { scale: 2 });
    layers.push({ buf: env, x: EX, y: EY, parallax: 1 });

    // Keel spar, suspension cables, nacelle outriggers (parallax 1).
    const RGX = -350, RGY = -200, RGW = 700, RGH = 196;
    const rig = A.buf(RGW, RGH);
    const rg = (x, y) => [x - RGX, y - RGY];
    const rline = (x0, y0, x1, y1, c, d = 1) => { const [a, b] = rg(x0, y0), [cc, dd] = rg(x1, y1); rig.line(a, b, cc, dd, H(c), d); };
    // cables from the spar down to the deck rail (behind everything on deck)
    const cables = [[-262, -166], [-226, -150], [-170, -112], [262, 166], [226, 150], [170, 116]];
    for (const [top, bot] of cables) {
      rline(top, -192, bot, -13, '#262434');
      // little highlight beads catching the light
      for (let t = 0.1; t < 1; t += 0.23) { const x = top + (bot - top) * t, y = -192 + 179 * t; const [a, b] = rg(x, y); rig.set(a, b, H('#4a4860')); }
    }
    // short hangers envelope → spar
    for (let x = -300; x <= 300; x += 30) rline(x, -196, x + (x > 0 ? -4 : 4), -191, P.ir1);
    // the keel spar: an iron girder with brass brackets
    {
      const [x0, y0] = rg(-310, -193);
      rig.rect(x0, y0, 620, 5, H(P.ir1));
      rig.rect(x0, y0, 620, 1, H(P.ir3));
      rig.rect(x0, y0 + 4, 620, 1, H(P.ir0));
      for (let x = 0; x < 620; x += 6) rig.set(x0 + x, y0 + 2, H(P.ir2));
      for (let x = 10; x < 620; x += 40) { rig.rect(x0 + x, y0 - 1, 3, 7, H(P.br1)); rig.set(x0 + x, y0 - 1, H(P.br2)); }
    }
    // nacelle outriggers
    for (const s of [-1, 1]) {
      const nx = s * 300;
      rline(nx - s * 40, -192, nx, -170, P.ir2, 2);
      rline(nx - s * 60, -192, nx - s * 6, -170, P.ir1, 1);
      const [a, b] = rg(nx - 18, -176);
      // capsule body
      rig.ellipse(a + 18, b + 7, 19, 7, H(P.ir2));
      rig.ellipse(a + 17, b + 5, 16, 3, H(P.ir3));
      rig.rect(a + 2, b + 11, 32, 2, H(P.ir1));
      rig.rect(a + 8, b + 1, 2, 12, H(P.br1)); rig.rect(a + 24, b + 1, 2, 12, H(P.br1));
      rig.set(a + 8, b + 1, H(P.br3)); rig.set(a + 24, b + 1, H(P.br3));
      for (let k = 0; k < 4; k++) rig.set(a + 12 + k * 3, b + 7, H(k % 2 ? P.lamp0 : P.lamp1));
      // exhaust stub (stern side)
      rig.rect(a - 3, b + 6, 4, 3, H(P.ir1)); rig.set(a - 3, b + 6, H(P.ir3));
      // hub cone (bow side)
      rig.poly([[a + 36, b + 3], [a + 42, b + 7], [a + 36, b + 11]], H(P.br2));
    }
    layers.push({ buf: rig, x: RGX, y: RGY, parallax: 1 });

    // Spinning propellers (side-on) at the nacelle noses.
    const prop = (r, blur) => {
      const frames = [];
      for (let f = 0; f < 4; f++) {
        const b = A.buf(10, r * 2 + 3);
        const cy = r + 1;
        // blur disc
        for (let y = -r; y <= r; y++) if ((y + f) % 2 === 0 && blur) b.set(4, cy + y, H(blur));
        const ang = (f / 4) * Math.PI;
        const l1 = Math.round(Math.cos(ang) * r), l2 = -l1;
        const blade = (l, dx) => { const s = Math.sign(l) || 1; for (let k = 1; k <= Math.abs(l); k++) b.set(4 + dx * (k > Math.abs(l) * 0.6 ? 1 : 0), cy + s * k, H(k > Math.abs(l) - 2 ? P.ir4 : P.ir3)); };
        blade(l1, 1); blade(l2, -1);
        b.rect(3, cy - 1, 3, 3, H(P.br2)); b.set(4, cy - 1, H(P.br3));
        frames.push(b);
      }
      return frames;
    };
    const nacProp = prop(13, '#5a586a');
    layers.push({ frames: nacProp, fps: 24, x: 300 + 24 - 4, y: -169 - 14, parallax: 1 });
    layers.push({ frames: nacProp.map((b) => b), fps: 24, x: -300 + 24 - 4, y: -169 - 14, parallax: 1 });

    // =====================================================================
    // 8. Deck furniture: railing, wheelhouse, crane, lightning rods, cargo.
    const DX = -200, DY = -140, DW = 400, DH = 140;
    const dk = A.buf(DW, DH);
    const at = (x, y) => [x - DX, y - DY];
    const R_ = (x, y, w, h, c) => { const [a, b] = at(x, y); dk.rect(a, b, w, h, H(c)); };
    const S_ = (x, y, c) => { const [a, b] = at(x, y); dk.set(a, b, H(c)); };
    const L_ = (x0, y0, x1, y1, c, d = 1) => { const [a, b] = at(x0, y0), [cc, dd] = at(x1, y1); dk.line(a, b, cc, dd, H(c), d); };

    // back railing along the far side of the deck
    for (let x = -168; x <= 166; x += 14) { R_(x, -12, 2, 12, P.wd1); S_(x, -12, P.wd3); }
    R_(-169, -14, 338, 2, P.br1); R_(-169, -14, 338, 1, P.br2);
    for (let x = -169; x < 169; x++) if ((x & 3) !== 0) S_(x, -7 + (Math.abs(((x + 169) % 14) - 7) > 5 ? 0 : 1), '#4a3428');

    // -- wheelhouse (stern) -----------------------------------------------
    {
      const x0 = -147, x1 = -75, top = -54;
      // walls: vertical boards
      for (let x = x0; x < x1; x++) {
        const board = (x - x0) % 6;
        const c = board === 0 ? P.wd1 : board === 1 ? P.wd4 : (A.noise(x * 0.7, 3, 2) > 0.55 ? P.wd3 : P.wd2 === P.wd2 ? '#6b4428' : P.wd3);
        R_(x, top, 1, -top, c);
      }
      // grain streaks
      for (let i = 0; i < 40; i++) { const x = x0 + 2 + Math.floor(rnd() * (x1 - x0 - 4)), y = top + 3 + Math.floor(rnd() * 46); if ((x - x0) % 6 > 1) R_(x, y, 1, 2 + Math.floor(rnd() * 4), P.wd2); }
      // skirting + top beam
      R_(x0, -5, x1 - x0, 5, P.wd1); R_(x0, -5, x1 - x0, 1, P.wd3);
      R_(x0, top, x1 - x0, 3, P.wd1); R_(x0, top + 3, x1 - x0, 1, '#2a1a14');
      // three arched windows with warm light and the helm wheel behind
      for (let i = 0; i < 3; i++) {
        const wx = x0 + 6 + i * 22, wy = top + 8, ww = 16, wh = 18;
        for (let y = 0; y < wh; y++) for (let x = 0; x < ww; x++) {
          const dx = x - (ww - 1) / 2;
          if (y < 5 && Math.hypot(dx, (5 - y) * 1.5) > ww / 2) continue;
          const t = y / wh;
          const c = t < 0.35 ? P.lamp2 : t < 0.7 ? P.lamp1 : P.lamp0;
          const dith = t > 0.3 && t < 0.42 && ((x + y) & 1) ? P.lamp2 : c;
          S_(wx + x, wy + y, dith);
        }
        // frame + mullions
        for (let y = -1; y <= wh; y++) { S_(wx - 1, wy + y, P.br1); S_(wx + ww, wy + y, P.br1); }
        R_(wx - 1, wy + wh, ww + 2, 2, P.br2); R_(wx - 1, wy + wh + 1, ww + 2, 1, P.br0);
        R_(wx + 7, wy, 2, wh, P.wd1); R_(wx, wy + 9, ww, 1, P.wd1);
        // rain streaks on the glass
        for (let k = 0; k < 3; k++) { const sx = wx + 2 + Math.floor(rnd() * (ww - 4)); for (let y = 6; y < wh - 1; y += 2) S_(sx + Math.floor(y / 6), wy + y, P.lamp0); }
        // window boxes of light spilling on the deck
      }
      // helm wheel silhouette in the middle window
      {
        const [cx, cy] = at(x0 + 6 + 22 + 8, top + 22);
        dk.ring(cx, cy, 6, H(P.wd1)); dk.ring(cx, cy, 5, H(P.wd1));
        for (let a = 0; a < 8; a++) { const ang = (a / 8) * TAU; dk.line(cx, cy, cx + Math.round(Math.cos(ang) * 8), cy + Math.round(Math.sin(ang) * 8), H(P.wd1)); }
        dk.rect(cx - 1, cy, 3, 12, H(P.wd1));
        dk.rect(cx - 1, cy - 1, 3, 3, H(P.br2));
      }
      // door at the stern end with a porthole
      R_(x0 + 2, top + 30, 0, 0, P.wd1);
      // brass corner posts
      for (const x of [x0 - 1, x1 - 1]) { R_(x, top, 2, -top, P.br1); R_(x, top, 1, -top, P.br2); for (let y = top + 4; y < 0; y += 8) S_(x + 1, y, P.br3); }
      // bell on the bow corner
      R_(x1 + 1, top + 12, 3, 1, P.br1);
      const [bx, by] = at(x1 + 4, top + 13);
      dk.ellipse(bx, by + 3, 3, 3, H(P.br2)); dk.rect(bx - 3, by + 3, 7, 3, H(P.br2)); dk.rect(bx - 4, by + 6, 9, 1, H(P.br1)); dk.set(bx - 1, by + 1, H(P.br3)); dk.set(bx, by + 7, H(P.br0));
      // roof slab (the pass platform: top at y = -60)
      const rx0 = BRIDGE.x, rw = BRIDGE.w;
      R_(rx0, -60, rw, 1, P.wd6);
      R_(rx0, -59, rw, 2, P.wd5);
      R_(rx0, -57, rw, 2, P.wd4);
      R_(rx0, -55, rw, 1, P.wd2);
      R_(rx0 + 2, -54, rw - 4, 1, P.wd0);
      for (let x = rx0 + 8; x < rx0 + rw - 4; x += 12) { S_(x, -58, P.wd3); S_(x, -57, P.wd3); }
      for (const x of [rx0, rx0 + rw - 2]) { R_(x, -60, 2, 6, P.br2); S_(x, -60, P.br3); }
      // stovepipe + flagstaff on the roof
      R_(-90, -69, 4, 9, P.ir2); R_(-90, -69, 1, 9, P.ir3); R_(-91, -71, 6, 2, P.ir1);
      R_(-151, -104, 2, 44, P.br1); R_(-151, -104, 1, 44, P.br2);
      const [fx, fy] = at(-150, -106); dk.ellipse(fx, fy, 2, 2, H(P.br2)); dk.set(fx - 1, fy - 1, H(P.br3));
    }

    // -- lightning rods -----------------------------------------------------
    for (const rx of RODS) {
      R_(rx - 5, -3, 11, 3, P.ir2); R_(rx - 5, -3, 11, 1, P.ir3);
      S_(rx - 4, -2, P.br3); S_(rx + 4, -2, P.br3);
      R_(rx - 1, -90, 3, 87, P.br1); R_(rx, -90, 1, 87, P.br2); R_(rx - 1, -90, 1, 87, P.br0);
      // glass insulators
      for (const y of [-26, -58]) { R_(rx - 3, y, 7, 3, '#5f8a9a'); R_(rx - 3, y, 7, 1, '#a8d4e0'); R_(rx - 2, y + 3, 5, 1, '#3c5a68'); }
      // copper coil
      for (let y = -86; y < -64; y++) { const ph = (y & 3); S_(rx - 2 + (ph < 2 ? 0 : 4), y, ph === 1 ? '#e09a5a' : '#b0602e'); }
      // ball + spike
      const [bx, by] = at(rx, -92);
      dk.ellipse(bx, by, 2.5, 2.5, H(P.br2)); dk.set(bx - 1, by - 1, H(P.br3));
      R_(rx, ROD_TOP, 1, 4, P.br3);
      // guy wires
      L_(rx, -70, rx - 14, -1, '#2c2632'); L_(rx, -70, rx + 14, -1, '#2c2632');
    }

    // -- cargo crane (bow) ------------------------------------------------
    {
      // turntable housing
      R_(126, -16, 36, 16, P.ir2); R_(126, -16, 36, 1, P.ir4); R_(126, -15, 1, 15, P.ir3); R_(161, -15, 1, 15, P.ir0);
      for (let x = 129; x < 160; x += 5) S_(x, -13, P.br2);
      const [gx, gy] = at(136, -8);
      dk.ellipse(gx, gy, 5, 5, H(P.br1)); dk.ring(gx, gy, 5, H(P.br2)); dk.set(gx, gy, H(P.br3));
      for (let a = 0; a < 10; a++) { const ang = (a / 10) * TAU; dk.set(gx + Math.round(Math.cos(ang) * 6), gy + Math.round(Math.sin(ang) * 6), H(P.br1)); }
      R_(148, -12, 10, 3, P.ir1); R_(148, -6, 10, 2, P.ir1);
      // lattice post
      R_(139, -110, 2, 94, P.ir2); R_(146, -110, 2, 94, P.ir2);
      R_(139, -110, 1, 94, P.ir3); R_(147, -110, 1, 94, P.ir0);
      for (let y = -108; y < -16; y += 8) { L_(141, y, 145, y + 4, P.ir1); L_(145, y + 4, 141, y + 8, P.ir1); }
      // pulley head
      const [px, py] = at(143, -111);
      dk.ellipse(px, py, 4, 4, H(P.br1)); dk.ring(px, py, 4, H(P.br2)); dk.set(px, py, H(P.br3));
      // counterweight on the bow side
      R_(149, -90, 12, 14, P.ir1); R_(149, -90, 12, 1, P.ir3); R_(150, -84, 10, 1, P.br1);
      L_(148, -86, 160, -86, P.ir2);
      // boom: the pass platform (top at y = -72)
      const bx0 = CRANE.x, bw = CRANE.w;
      R_(bx0, -72, bw, 1, P.br3);
      R_(bx0, -71, bw, 2, P.br2);
      R_(bx0, -69, bw, 1, P.br1);
      R_(bx0 + 1, -64, bw - 2, 2, P.br1); R_(bx0 + 1, -62, bw - 2, 1, P.br0);
      for (let x = bx0 + 2; x < bx0 + bw - 4; x += 8) { L_(x, -68, x + 4, -65, P.ir2); L_(x + 4, -65, x + 8, -68, P.ir2); }
      for (let x = bx0 + 4; x < bx0 + bw; x += 8) S_(x, -70, P.br0);
      R_(bx0, -72, 3, 11, P.br1); R_(bx0, -72, 1, 11, P.br3);
      // tie cable post-top → boom tip
      L_(142, -109, bx0 + 2, -72, '#2c2632');
      L_(142, -108, bx0 + 3, -72, '#3a3442');
      // hook pulley block at x 92
      R_(90, -66, 5, 3, P.ir3);
    }

    // -- small deck cargo ---------------------------------------------------
    {
      // crates under the crane boom
      const crate = (x, y, w, h) => {
        R_(x, y, w, h, P.wd3); R_(x, y, w, 1, P.wd5); R_(x, y + h - 1, w, 1, P.wd1);
        R_(x, y, 1, h, P.wd4); R_(x + w - 1, y, 1, h, P.wd1);
        L_(x + 1, y + 1, x + w - 2, y + h - 2, P.wd2); L_(x + w - 2, y + 1, x + 1, y + h - 2, P.wd2);
        S_(x + 1, y + 1, P.br2); S_(x + w - 2, y + 1, P.br2);
      };
      crate(96, -14, 14, 14); crate(110, -11, 12, 11); crate(100, -24, 11, 10);
      // stencil on a crate
      S_(102, -8, P.wd1); S_(103, -8, P.wd1); S_(104, -7, P.wd1);
      // barrels beside the wheelhouse
      const barrel = (x) => {
        for (let k = 0; k < 9; k++) { const c = k < 2 ? P.wd2 : k < 4 ? P.wd4 : k < 6 ? P.wd3 : P.wd2; R_(x + k, -12, 1, 12, c); }
        R_(x, -10, 9, 1, P.ir2); R_(x, -3, 9, 1, P.ir2); R_(x + 1, -12, 7, 1, P.wd5);
      };
      barrel(-70); barrel(-61);
      // capstan
      R_(4, -9, 12, 9, P.wd3); R_(4, -9, 12, 1, P.wd5); R_(3, -11, 14, 2, P.br1); R_(3, -11, 14, 1, P.br2);
      for (let x = 5; x < 16; x += 3) R_(x, -8, 1, 8, P.wd2);
      R_(2, -2, 16, 2, P.ir2);
      // brass ventilator cowl
      R_(-14, -16, 3, 16, P.br1); R_(-14, -16, 1, 16, P.br2);
      const [vx, vy] = at(-13, -18);
      dk.ellipse(vx + 2, vy, 4, 4, H(P.br2)); dk.ellipse(vx + 3, vy, 2, 3, H(P.ir0)); dk.set(vx, vy - 3, H(P.br3));
      // coiled rope
      const [cx, cy] = at(30, -3);
      dk.ellipse(cx, cy, 7, 3, H('#8a7048')); dk.ellipse(cx, cy, 4, 1.5, H('#5a4630')); dk.ring(cx, cy, 6, H('#a88a5a'));
      // bow jackstaff
      R_(164, -38, 2, 38, P.br1); R_(164, -38, 1, 38, P.br2); S_(164, -39, P.br3);
      // stern lamp post
      R_(-166, -26, 2, 26, P.ir2);
      R_(-168, -32, 6, 6, P.ir1); R_(-167, -31, 4, 4, P.lamp1); S_(-166, -30, P.lamp2);
      // lantern brackets
      L_(-76, -53, -73, -53, P.br1); L_(126, -65, 124, -65, P.br1);
    }
    layers.push({ buf: dk, x: DX, y: DY, parallax: 1 });

    // =====================================================================
    // 9. The hull (the main solid, parallax 1).
    const HX = -205, HY = -2, HW = 410, HHt = 142;
    const hull = A.buf(HW, HHt);
    const hs = (x, y, c) => hull.set(x - HX, y - HY, typeof c === 'number' ? c : H(c));
    const hr = (x, y, w, h, c) => hull.rect(x - HX, y - HY, w, h, H(c));
    const bottom = (x) => {
      const t = (x - DECK.x) / (DECK.w - 1);
      return Math.round(40 + 52 * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(t, 1.12))), 0.62));
    };
    for (let x = DECK.x; x < DECK.x + DECK.w; x++) {
      const bot = bottom(x);
      for (let y = 0; y <= bot; y++) {
        let c;
        if (y >= 10) {
          const strake = Math.floor((y - 10) / 6), sy = (y - 10) % 6;
          const butt = ((x + strake * 23) % 46 + 46) % 46 === 0;
          c = sy === 0 || butt ? P.wd1 : sy === 1 ? P.wd3 : (strake % 2 ? P.wd2 : '#553521');
          if (sy > 1 && A.noise(x * 0.25, y * 0.6, 9) > 0.72) c = P.wd3;
        } else c = P.wd2;
        hs(x, y, c);
      }
    }
    // shade the belly (lit from above), then a cool rim from the clouds below
    for (let x = DECK.x; x < DECK.x + DECK.w; x++) {
      const bot = bottom(x);
      for (let y = 34; y <= bot; y++) {
        const t = (y - 34) / Math.max(1, 60);
        if (t * 1.1 > bayer(x, y)) hs(x, y, t > 0.65 && ((x + y) & 1) ? P.wd0 : '#2e1c1c');
      }
      hs(x, bot, '#4a4566'); hs(x, bot - 1, P.wd0);
    }
    // deck surface band: bright readable top edge
    for (let x = DECK.x; x < DECK.x + DECK.w; x++) {
      hs(x, 0, P.wd6);
      hs(x, 1, P.wd5);
      const seam = ((x - DECK.x) % 18) === 0;
      for (let y = 2; y < 5; y++) hs(x, y, seam ? P.wd2 : (A.noise(x * 0.3, y, 4) > 0.6 ? P.wd5 : P.wd4));
      hs(x, 5, P.wd2); hs(x, 6, P.wd1);
      // brass rub-rail
      hs(x, 7, P.br3); hs(x, 8, P.br2); hs(x, 9, P.br1);
      // lower belt at the bottom of the straight sides
      hs(x, 38, P.br1); hs(x, 39, P.br0);
    }
    for (let x = DECK.x + 6; x < DECK.x + DECK.w; x += 12) { hs(x, 8, P.br0); hs(x, 3, P.wd3); }
    // end bulkheads with brass trim
    for (const ex of [DECK.x, DECK.x + DECK.w - 2]) {
      hr(ex, 0, 2, 40, P.br1); for (let y = 2; y < 40; y += 4) hs(ex + (ex < 0 ? 0 : 1), y, P.br3);
    }
    hr(DECK.x, 0, 1, 40, P.br2);
    // stern gallery windows
    for (let k = 0; k < 2; k++) { hr(DECK.x + 5 + k * 9, 14, 6, 8, P.br1); hr(DECK.x + 6 + k * 9, 15, 4, 6, P.lamp1); hs(DECK.x + 7 + k * 9, 16, P.lamp2); }
    // bow lamp
    hr(DECK.x + DECK.w - 9, 14, 6, 7, P.br1); hr(DECK.x + DECK.w - 8, 15, 4, 5, P.lamp2); hs(DECK.x + DECK.w - 7, 16, '#ffffff');
    // vertical brass straps + rivets
    const straps = [-128, -76, -24, 28, 80, 132];
    for (const sx of straps) {
      const bot = bottom(sx);
      for (let y = 10; y < bot - 2; y++) { hs(sx, y, P.br1); hs(sx + 1, y, P.br2); hs(sx + 2, y, P.br0); }
      for (let y = 12; y < bot - 3; y += 5) hs(sx + 1, y, P.br3);
    }
    // portholes between the straps (main row y 22, lower row y 52)
    const porthole = (cx, cy, r, lit) => {
      for (let y = -r - 1; y <= r + 1; y++) for (let x = -r - 1; x <= r + 1; x++) {
        const d = Math.hypot(x, y);
        if (d > r + 1.2) continue;
        if (d > r - 0.6) hs(cx + x, cy + y, y < 0 ? P.br3 : P.br1);
        else if (lit) hs(cx + x, cy + y, d < r * 0.45 ? P.lamp2 : y > 1 ? P.lamp0 : P.lamp1);
        else hs(cx + x, cy + y, y < -1 && x < 0 ? P.cl3 : P.sky2);
      }
      if (!lit) hs(cx - 1, cy - 1, P.cl5);
      else hs(cx + 1, cy - 1, '#ffffff');
    };
    let pi = 0;
    for (let i = 0; i + 1 < straps.length + 1; i++) {
      const a = i === 0 ? DECK.x + 6 : straps[i - 1] + 3, b = i < straps.length ? straps[i] : DECK.x + DECK.w - 10;
      const n = Math.max(1, Math.floor((b - a) / 17));
      for (let k = 0; k < n; k++) {
        const cx = Math.round(a + (b - a) * (k + 0.5) / n);
        if (Math.abs(cx - (DECK.x + 10)) < 10 || Math.abs(cx - (DECK.x + DECK.w - 6)) < 10) continue;
        porthole(cx, 23, 4, h1(pi * 3 + 7) < 0.62);
        if (bottom(cx) > 62) porthole(cx, 52, 3, h1(pi * 5 + 2) < 0.4);
        pi++;
      }
    }
    // ship's name plate near the bow
    {
      const nx = 88, ny = 41;
      hr(nx - 2, ny - 1, 48, 9, P.wd0); hr(nx - 2, ny - 1, 48, 1, P.br1); hr(nx - 2, ny + 7, 48, 1, P.br0);
      A.drawText(hull, 'STORMRUNNER', nx - HX, ny + 1 - HY, H(P.br2), { spacing: 0 });
    }
    // belly running lights
    for (let x = DECK.x + 24; x < DECK.x + DECK.w - 20; x += 26) hs(x, bottom(x) - 2, (x / 26) & 1 ? P.lamp0 : P.lamp1);
    // keel fin, swept sternward
    {
      const pts = [[66, bottom(66) - 2], [-46, bottom(-46) - 2], [-62, 128], [-30, 133], [-6, 131]];
      hull.poly(pts.map(([x, y]) => [x - HX, y - HY]), H(P.ir2));
      // panel lines and shading
      for (let y = 90; y < 134; y++) for (let x = -70; x < 70; x++) {
        const c = hull.get(x - HX, y - HY);
        if (c !== H(P.ir2)) continue;
        if ((y - 90) % 11 === 0) hs(x, y, P.ir1);
        else if (y > 118 && ((x + y) & 1)) hs(x, y, P.ir1);
      }
      // brass leading edge from the belly to the tip
      hull.line(66 - HX, bottom(66) - 2 - HY, -6 - HX, 131 - HY, H(P.br2), 2);
      hull.line(65 - HX, bottom(66) - 2 - HY, -7 - HX, 131 - HY, H(P.br3), 1);
      for (let k = 0; k < 6; k++) hs(40 - k * 12, 100 + k * 5, P.br2);
      hs(-32, 132, '#ff6040'); hs(-31, 132, '#ff9f60');
    }
    // stern propeller strut + hub housing
    {
      hull.line(-150 - HX, bottom(-150) - 1 - HY, -176 - HX, 62 - HY, H(P.ir2), 3);
      hull.line(-150 - HX, bottom(-150) - 2 - HY, -176 - HX, 60 - HY, H(P.ir3), 1);
      hull.ellipse(-178 - HX, 62 - HY, 5, 4, H(P.br1));
      hull.ellipse(-178 - HX, 61 - HY, 3, 2, H(P.br2));
    }
    // mooring ropes with weights hanging under the belly
    for (const [x, len] of [[-104, 18], [118, 26]]) {
      const y0 = bottom(x);
      for (let k = 0; k < len; k++) hs(x + Math.round(Math.sin(k * 0.2) * 1.2), y0 + k, k % 3 ? '#8a7048' : '#5a4630');
      hr(x - 2, y0 + len, 5, 4, P.ir2); hs(x - 2, y0 + len, P.ir4);
    }
    layers.push({ buf: hull, x: HX, y: HY, parallax: 1 });

    // Stern propeller (pusher, spinning).
    const sternProp = prop(16, '#4a4858');
    layers.push({ frames: sternProp, fps: 20, x: -178 - 9, y: 62 - 17, parallax: 1 });

    // =====================================================================
    // 10. Escort skiffs (moving pass platforms).
    const skiffFrames = (side) => {
      const fr = [];
      const pf = prop(7, '#5a586a');
      for (let f = 0; f < 4; f++) {
        const b = A.buf(72, 42);
        const T = 8, X0 = 8, W = SKIFF.w;
        // hull: deck strip + tapered keel, prow to the right
        for (let x = 0; x < W; x++) {
          const t = x / (W - 1);
          const depth = Math.round(5 + 11 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.05)), 0.7) * (t > 0.82 ? 1 - (t - 0.82) * 3 : 1));
          for (let y = 0; y <= depth + 4; y++) {
            let c = y === 0 ? P.wd6 : y === 1 ? P.wd5 : y < 4 ? P.wd4 : y === 4 ? P.wd1 : y === 5 ? P.br2 : ((y - 6) % 4 === 0 ? P.wd1 : P.wd2);
            if (y > depth + 1) c = P.wd0;
            b.set(X0 + x, T + y, H(c));
          }
          b.set(X0 + x, T + depth + 5, H('#4a4566'));
        }
        for (let x = X0 + 6; x < X0 + W - 4; x += 10) b.set(x, T + 2, H(P.wd2));
        // little portholes
        for (let k = 0; k < 3; k++) { const px = X0 + 14 + k * 11; b.rect(px - 1, T + 8, 3, 3, H(P.br1)); b.set(px, T + 9, H(k === 1 ? P.lamp2 : P.lamp1)); }
        // engine pod under the hull
        b.ellipse(X0 + 18, T + 22, 11, 4, H(P.ir2));
        b.ellipse(X0 + 18, T + 21, 9, 2, H(P.ir3));
        b.rect(X0 + 12, T + 15, 2, 5, H(P.ir1)); b.rect(X0 + 24, T + 15, 2, 5, H(P.ir1));
        b.set(X0 + 26, T + 22, H(P.lamp0));
        // stern fin + bow lamp post (short)
        b.poly([[X0 - 1, T + 2], [X0 - 6, T - 6], [X0 - 3, T + 2]], H(P.red1));
        b.set(X0 - 5, T - 5, H(P.red2));
        b.rect(X0 + W - 3, T - 4, 1, 4, H(P.br1)); b.set(X0 + W - 3, T - 5, H(side < 0 ? '#ff5a4a' : '#5aff8a'));
        // pusher prop at the stern of the pod
        b.blit(pf[f], X0 + 1, T + 13);
        fr.push(b);
      }
      return fr;
    };
    layers.push({ frames: skiffFrames(-1), fps: 20, x: SKIFF.lx - 8, y: SKIFF.y - 8, parallax: 1, follow: 'skiffL' });
    layers.push({ frames: skiffFrames(1), fps: 20, x: SKIFF.rx - 8, y: SKIFF.y - 8, parallax: 1, follow: 'skiffR' });

    // =====================================================================
    // 11. Foreground: rigging silhouettes in the top corners, fast wisps.
    const fgRig = (flip) => {
      const b = A.buf(240, 170);
      const c0 = H('#07080f'), c1 = H('#151726');
      const sag = (x0, y0, x1, y1, d, s) => {
        let px = x0, py = y0;
        for (let i = 1; i <= 40; i++) {
          const t = i / 40, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * s;
          b.line(px, py, x, y, c0, d); px = x; py = y;
        }
      };
      sag(0, 6, 240, -4, 5, 34);
      sag(0, 30, 150, 170, 2, 10);
      sag(30, 0, 210, 170, 1, 6);
      // pulley block on the thick hawser
      b.ellipse(120, 36, 7, 9, c0); b.rect(118, 44, 4, 10, c0); b.ellipse(120, 56, 3, 3, c0);
      b.set(117, 32, c1); b.set(118, 31, c1);
      // highlight edge on the hawser
      for (let x = 2; x < 238; x += 3) { const t = x / 240; b.set(x, Math.round(6 - 10 * t + Math.sin(t * Math.PI) * 34) - 2, c1); }
      if (flip) { const o = A.buf(240, 170); o.blit(b, 0, 0, { flipX: true }); return o; }
      return b;
    };
    layers.push({ buf: fgRig(false), x: -470, y: -350, parallax: 1.2, z: 'front' });
    layers.push({ buf: fgRig(true), x: 230, y: -350, parallax: 1.2, z: 'front' });

    const wisps = A.buf(1600, 70);
    for (let i = 0; i < 26; i++) {
      const cx = rnd() * 1600, cy = 20 + rnd() * 34, w = 40 + rnd() * 110;
      for (let k = 0; k < 5; k++) {
        const x = cx + (k - 2) * w * 0.25, rx = w * (0.35 + rnd() * 0.2), ry = 5 + rnd() * 6;
        softEllipse(wisps, x, cy + (rnd() - 0.5) * 6, rx, ry, k % 2 ? '#8f93b0' : '#a9adc8', 0.9, false);
      }
    }
    layers.push({ buf: wisps, x: -800, y: 158, parallax: 1.3, repeatX: true, drift: -3.2, z: 'front', alpha: 0.5 });
    const wispsHi = A.buf(1600, 50);
    for (let i = 0; i < 12; i++) {
      const cx = rnd() * 1600, cy = 25, w = 60 + rnd() * 120;
      for (let k = 0; k < 4; k++) softEllipse(wispsHi, cx + (k - 1.5) * w * 0.3, cy + (rnd() - 0.5) * 8, w * 0.4, 5 + rnd() * 5, '#7d81a0', 0.8, false);
    }
    layers.push({ buf: wispsHi, x: -800, y: -330, parallax: 1.25, repeatX: true, drift: -2.6, z: 'front', alpha: 0.35 });

    // =====================================================================
    // Sprites for draw(): pennants, lanterns, glows, hook.
    const pennant = (f) => {
      const b = A.buf(36, 11);
      const taut = f === 4;
      const len = taut ? 35 : 30 - (f % 2) * 2;
      for (let i = 0; i < len; i++) {
        const t = i / (len - 1);                 // 0 at the pole → 1 at the tip
        const hh = 3.6 * (1 - t) + 0.8;
        const amp = taut ? 0.2 : 1.8 * t;
        const cy = 5 + Math.sin(t * 5.2 - f * 1.6) * amp;
        const x = 35 - i;
        // swallowtail notch at the tip
        for (let y = Math.round(cy - hh); y <= Math.round(cy + hh); y++) {
          if (t > 0.86 && Math.abs(y - cy) < (t - 0.86) * 20) continue;
          const shade = Math.sin(t * 5.2 - f * 1.6 + 0.8) * amp;
          let c = y <= cy - hh + 1 ? P.red2 : shade > 0.6 ? P.red0 : P.red1;
          if (Math.abs(y - cy) < 0.8 && t < 0.7) c = P.br3;
          b.set(x, y, H(c));
        }
      }
      return b;
    };
    const streamer = (f) => {
      const b = A.buf(24, 7);
      for (let i = 0; i < (f === 3 ? 24 : 20); i++) {
        const t = i / 23, cy = 3 + (f === 3 ? 0 : Math.sin(t * 6 - f * 2.1) * 2 * t);
        b.set(23 - i, Math.round(cy), H(i % 6 < 3 ? P.br3 : P.red1));
        if (t < 0.5) b.set(23 - i, Math.round(cy) + 1, H(i % 6 < 3 ? P.br2 : P.red0));
      }
      return b;
    };
    const lantern = A.buf(7, 11);
    lantern.rect(2, 0, 3, 1, H(P.br1)); lantern.rect(1, 1, 5, 2, H(P.br2)); lantern.set(2, 1, H(P.br3));
    lantern.rect(1, 3, 5, 5, H(P.lamp1)); lantern.rect(2, 4, 3, 3, H(P.lamp2)); lantern.set(3, 5, H('#ffffff'));
    lantern.rect(1, 3, 1, 5, H(P.br1)); lantern.rect(5, 3, 1, 5, H(P.br1)); lantern.rect(3, 3, 1, 5, H(P.lamp0));
    lantern.rect(1, 8, 5, 2, H(P.br1)); lantern.set(3, 10, H(P.br0));
    const glowSprite = (r, col) => { const b = A.buf(r * 2 + 1, r * 2 + 1); A.glow(b, r, r, r, col, 1); return b; };
    const hook = A.buf(7, 10);
    hook.rect(2, 0, 3, 3, H(P.ir3)); hook.set(2, 0, H(P.ir4));
    hook.rect(3, 3, 1, 3, H(P.br1)); hook.set(4, 6, H(P.br2)); hook.set(5, 7, H(P.br2)); hook.set(4, 8, H(P.br1)); hook.set(3, 8, H(P.br1)); hook.set(2, 7, H(P.br1)); hook.set(1, 6, H(P.br2));

    return {
      bg: P.sky0,
      layers,
      sprites: {
        pennant: { frames: [0, 1, 2, 3, 4].map(pennant), fps: 10 },
        streamer: { frames: [0, 1, 2, 3].map(streamer), fps: 10 },
        lantern,
        lglow: glowSprite(12, '#ffcf6a'),
        rodglow: glowSprite(16, '#9ff0ff'),
        hook,
      },
      ambient: [
        { type: 'rain', rate: 34, colors: ['#8f9abd', '#b8c2e0', '#6c7497'], wind: -2.4 },
        { type: 'rain', rate: 10, colors: ['#c8d0ec'], wind: -2.8, z: 'front' },
        { type: 'wind', rate: 2.5, colors: ['#9aa6c8', '#7c86a8'], wind: -7 },
      ],
    };
  },
};
