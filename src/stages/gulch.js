// DUSTDEVIL GULCH — a frontier mining outpost on a sandstone mesa at sunset.
//
// Layout: one broad flat mesa top (solid, sheer cliffs that run below the
// blast zone), a water-tower lid on the left (pass), the tin porch roof of the
// Bent Nail Mercantile on the right (pass) and a plank hung from the mine
// headframe in the middle (pass). A mine-cart rail runs the full length of the
// mesa between two timbered adits.
//
// Hazard — RUNAWAY MINE CART: every 14–18 s the bell over one adit clangs and
// its red lamp flashes for 80 frames, then an ore cart bursts out of that adit
// and rattles across the whole mesa top at 4 px/frame before tipping off the
// far cliff. Any jump or platform avoids it.
//
// WORLD SPACE: x → right, y → DOWN. The mesa top is y = 0, centre x = 0.

const MESA = { x: -175, y: 0, w: 350, h: 300 };
const TOWER = { x: -132, y: -64, w: 74 };
const PORCH = { x: 62, y: -54, w: 80 };
const HANG = { x: -36, y: -120, w: 72 };
const ADIT = 159;            // adit portal centres at ±ADIT
const CART_Y = -7;           // projectile centre height while rolling
const WARN = 80;             // telegraph length (frames)
const CART_SPEED = 4;

// Reference camera used to lay out the background in screen terms.
const REF_ZOOM = 0.8, REF_CY = -60;
const ly = (sy, p) => (sy - 180) / (1 + (REF_ZOOM - 1) * p) + REF_CY * p;
const lx = (sx, p) => (sx - 320) / (1 + (REF_ZOOM - 1) * p);

// ---------------------------------------------------------------- the cart
const CART_HB = { dmg: 11, angle: 52, bkb: 3.6, kbg: 4.0, r: 12, element: 'normal', sfx: 'hitL' };

function drawCart(buf, i, hx) {
  const C = (c) => hx(c);
  // ore load
  const ore = [[7, 6, 3], [12, 5, 4], [17, 5, 3], [22, 6, 3], [10, 3, 2], [16, 2, 3], [20, 3, 2]];
  for (const [x, y, r] of ore) buf.ellipse(x + 1, y + 1, r, r - 0.5, C('#55505e'));
  for (const [x, y, r] of ore) buf.ellipse(x, y, r - 0.5, r - 1, C('#8f8aa0'));
  buf.set(13, 3, C('#ffe08a')); buf.set(18, 2, C('#ffe08a')); buf.set(8, 5, C('#f0b04a')); buf.set(21, 4, C('#f0b04a'));
  buf.set(12, 4, C('#c8c4d4')); buf.set(17, 3, C('#c8c4d4'));
  // tub (tapered)
  for (let y = 9; y <= 18; y++) {
    const inset = Math.round((y - 9) * 0.35);
    for (let x = 3 + inset; x <= 28 - inset; x++) {
      let c = '#7a3f3a';
      if (y === 9 || y === 10) c = '#9c5a44';
      if (x === 3 + inset) c = '#55303a';
      if (x === 28 - inset) c = '#4a2534';
      if (y === 18) c = '#3a2238';
      buf.set(x, y, C(c));
    }
  }
  // rim
  buf.rect(1, 7, 30, 2, C('#55505e')); buf.rect(1, 7, 30, 1, C('#c8c4d4'));
  buf.set(0, 8, C('#2e2a36')); buf.set(31, 8, C('#2e2a36'));
  // iron bands, rivets
  for (const bx of [8, 15, 23]) { buf.rect(bx, 9, 2, 9, C('#3a2a30')); buf.set(bx, 11, C('#d89a6a')); buf.set(bx, 15, C('#d89a6a')); }
  buf.rect(4, 13, 24, 1, C('#5e2e3a'));
  // stencilled number plate
  buf.rect(11, 11, 3, 3, C('#e8d8b8')); buf.set(12, 12, C('#3a2238'));
  // chassis
  buf.rect(5, 19, 22, 2, C('#2e2a36'));
  // wheels with spinning spokes
  const a0 = (i / 4) * (Math.PI / 2);
  for (const wx of [9, 22]) {
    const wy = 21;
    buf.ellipse(wx, wy, 4.4, 4.4, C('#1f1a26'));
    buf.ellipse(wx, wy, 3.4, 3.4, C('#55505e'));
    for (let k = 0; k < 2; k++) {
      const a = a0 + k * Math.PI / 2;
      buf.line(wx - Math.cos(a) * 3, wy - Math.sin(a) * 3, wx + Math.cos(a) * 3, wy + Math.sin(a) * 3, C('#a8a3b5'));
    }
    buf.set(wx, wy, C('#e8e4f0'));
    buf.set(wx - 2, wy - 3, C('#8f8aa0'));
  }
}

function makeCartDef() {
  const cache = {};
  const hx = (c) => cache[c] || (cache[c] = hexLocal(c));
  return {
    name: 'gulch_cart',
    r: 12, life: 240, collide: 'none', pierce: true,
    hp: Infinity, destructible: false, reflectable: false,
    hit: (p) => (p.data.off ? null : CART_HB),
    data: { off: false },
    palette: {},
    sprite: {
      size: [32, 26], frames: 4, fps: 16,
      draw(L, i) { drawCart(L.buf, i, hx); },
      outline: false,
    },
    frame: (p) => Math.floor(p.age / 2) % 4,
    onFrame(p, w) {
      if (!p.data.off && Math.abs(p.x) > MESA.w / 2 + 2) {
        p.data.off = true;
        w.emit({ type: 'fx', name: 'rocks', x: Math.sign(p.x) * (MESA.w / 2), y: 0, dir: Math.sign(p.vx) });
      }
      if (p.data.off) { p.vy = Math.min(p.vy + 0.35, 7); p.vx *= 0.99; }
      else if (p.age % 5 === 0) w.emit({ type: 'fx', name: p.age % 10 ? 'dust' : 'spark', x: p.x - Math.sign(p.vx) * 10, y: 3, dir: -Math.sign(p.vx) });
    },
  };
}

function hexLocal(c) {
  let s = c[0] === '#' ? c.slice(1) : c;
  const r = parseInt(s.slice(0, 2), 16), g = parseInt(s.slice(2, 4), 16), b = parseInt(s.slice(4, 6), 16);
  return ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
}

const CART = makeCartDef();

// ------------------------------------------------------------------- stage
export default {
  id: 'gulch',
  name: 'Dustdevil Gulch',
  blurb: 'Last stop on the mesa. Mind the rails when the bell rings.',
  music: 'gulch',
  seed: 23,
  blast: { l: -415, r: 415, t: -300, b: 220 },
  camera: { l: -320, r: 320, t: -250, b: 140 },
  spawns: [[-110, 0], [110, 0], [-36, 0], [36, 0]],
  respawn: [0, -165],
  platforms: [
    { id: 'mesa', ...MESA, type: 'solid' },
    { id: 'tower', ...TOWER, type: 'pass' },
    { id: 'porch', ...PORCH, type: 'pass' },
    { id: 'hang', ...HANG, type: 'pass' },
  ],

  init(world) {
    world.stageData = { phase: 'idle', next: 600 + Math.floor(world.rng.next() * 240), side: 1, t0: 0, lastSide: 0 };
  },

  update(world, t) {
    const S = world.stageData;
    if (S.phase === 'idle' && t >= S.next) {
      // Mostly alternate ends, sometimes repeat: readable but not rote.
      S.side = S.lastSide ? (world.rng.next() < 0.7 ? -S.lastSide : S.lastSide) : (world.rng.next() < 0.5 ? -1 : 1);
      S.phase = 'warn'; S.t0 = t;
      world.emit({ type: 'sfx', name: 'ping', x: S.side * ADIT });
    } else if (S.phase === 'warn') {
      const k = t - S.t0;
      if (k === 26 || k === 52) world.emit({ type: 'sfx', name: 'ping', x: S.side * ADIT });
      if (k >= WARN) {
        S.phase = 'run'; S.t0 = t;
        const x = S.side * (ADIT - 2);
        world.spawn(null, CART, { x, y: CART_Y, vx: -S.side * CART_SPEED, vy: 0, facing: -S.side, data: { off: false } });
        world.emit({ type: 'sfx', name: 'thud', x });
        world.emit({ type: 'fx', name: 'smoke', x, y: -10, dir: -S.side });
        world.emit({ type: 'shake', amt: 2 });
      }
    } else if (S.phase === 'run') {
      if (t - S.t0 >= 110) {
        S.phase = 'idle'; S.lastSide = S.side;
        S.next = t + 840 + Math.floor(world.rng.next() * 240) - WARN - 110;
      }
    }
  },

  draw(world, R, z) {
    if (z !== 'back') return;
    const S = world.stageData || {};
    const f = world.frame;
    for (const s of [-1, 1]) {
      const active = (S.phase === 'warn' || S.phase === 'run') && S.side === s;
      const k = active ? f - (S.phase === 'warn' ? 0 : 0) : 0;
      const on = active && (S.phase === 'run' || Math.floor(k / 8) % 2 === 0);
      // bell (swings while ringing)
      let bf = 0;
      if (active && S.phase === 'warn') bf = [1, 0, 2, 0][Math.floor(f / 5) % 4];
      R.sprite('bell', s * ADIT - 4, -40, { frame: bf });
      // lamp
      const lx0 = s * (ADIT - 15) - 3;
      R.sprite(on ? 'lampOn' : 'lampOff', lx0, -27);
      if (on) {
        const cx = lx0 + 3, cy = -21;
        for (const [r, a] of [[13, 0.08], [9, 0.14], [5, 0.22]]) R.rect(cx - r, cy - r * 0.8, r * 2, r * 1.6, '#ff6a3a', a);
        // red wash along the rail in the direction of travel
        R.rect(Math.min(cx, cx - s * 40), 0, 40, 2, '#ff5a3c', 0.35);
      }
    }
  },

  art(A) {
    const { rnd } = A;
    const cache = {};
    const H = (c) => cache[c] || (cache[c] = A.hex(c));
    const layers = [];
    const sprites = {};

    // ---- palette ---------------------------------------------------------
    const P = {
      sky0: '#1f1436', sky1: '#3a1d4f', sky2: '#6a2a62', sky3: '#a83f6b', sky4: '#d9605f', sky5: '#f08a4e', sky6: '#f9b55a', sky7: '#ffd88a',
      sun0: '#fff4cc', sun1: '#ffd36e',
      far0: '#c0607a', far1: '#a9506f', farRim: '#eb9480',
      mid0: '#8a3f68', mid1: '#74355f', midRim: '#e08070', midDk: '#5a2a55',
      near0: '#5e2a52', near1: '#4a2248', nearRim: '#e6825a', nearTeal: '#2f4a5a', nearDk: '#381a3c',
      can0: '#3e1d40', can1: '#2e1735', canRim: '#c46450', canTeal: '#24384a',
      rim: '#ffd890', top: '#eaa060', topDk: '#c87a48', s0: '#d27a4a', s1: '#bc6440', s2: '#a6523a', s3: '#8c4436', s4: '#6a3236', s5: '#4a2534', deep: '#2a1d34',
      wood0: '#f2d6a2', wood1: '#c89c6c', wood2: '#8f6a4e', wood3: '#5e4140', wood4: '#3a2a30',
      iron0: '#c8c4d4', iron1: '#8f8aa0', iron2: '#55505e', iron3: '#2e2a36',
      lamp: '#ff5a3c', glow: '#ffe08a', cact0: '#7aa070', cact1: '#4f7a5f', cact2: '#2f5048', sage: '#93a88a', sageDk: '#5f7466',
    };

    // ---- 1. sky (fixed) --------------------------------------------------
    const sky = A.sky(640, 360, [
      [0, P.sky0], [0.16, P.sky1], [0.32, P.sky2], [0.45, P.sky3], [0.54, P.sky4], [0.6, P.sky5], [0.65, P.sky6], [0.7, P.sky7], [1, P.sky6],
    ]);
    A.stars(sky, 46, rnd, ['#cbb2e0', '#8f6fae', '#ffe9c8'], 70);
    const SUNX = 300, SUNY = 214, SUNR = 66;
    A.glow(sky, SUNX, SUNY, 150, P.sky6, 0.45);
    A.glow(sky, SUNX, SUNY, 110, P.sky7, 0.55);
    A.glow(sky, SUNX, SUNY, 84, '#ffe6a8', 0.6);
    for (let y = -SUNR; y <= SUNR; y++) {
      const hw = Math.sqrt(SUNR * SUNR - y * y);
      const t = (y + SUNR) / (2 * SUNR);
      for (let x = Math.ceil(-hw); x <= hw; x++) {
        const edge = hw - Math.abs(x) < 1.2;
        sky.set(SUNX + x, SUNY + y, H(edge ? P.sun1 : t * 1.3 - 0.35 > A.bayer(x, y) ? P.sun1 : P.sun0));
      }
    }
    layers.push({ buf: sky, x: -320, y: -180, parallax: 0 });

    // ---- 2. cloud streaks across the sun ----------------------------------
    const clouds = A.buf(960, 190);
    const streak = (cx, cy, len, th, body, lit) => {
      for (let x = -len / 2; x <= len / 2; x++) {
        const t = (x + len / 2) / len;
        const h = th * Math.pow(Math.sin(t * Math.PI), 0.6) * (0.75 + 0.5 * A.noise(cx + x * 0.08, cy, 4));
        const top = Math.round(cy - h * 0.6), bot = Math.round(cy + h * 0.4);
        for (let y = top; y <= bot; y++) clouds.set(cx + x, y, H(y >= bot - (h > 2.5 ? 1 : 0) ? lit : body));
      }
    };
    for (let i = 0; i < 26; i++) {
      const cy = 18 + Math.floor(rnd() * 150);
      const lowT = cy / 170;
      const body = lowT > 0.62 ? '#7a3060' : lowT > 0.35 ? '#5e2a5a' : '#3f1f4c';
      const lit = lowT > 0.62 ? '#ffb070' : lowT > 0.35 ? '#e8707a' : '#a8507a';
      streak(Math.floor(rnd() * 960), cy, 60 + rnd() * 200, 2 + rnd() * 4, body, lit);
    }
    layers.push({ buf: clouds, x: lx(0, 0.03) - 160, y: ly(40, 0.03), parallax: 0.03, repeatX: true, drift: 0.035 });

    // ---- helpers for buttes -----------------------------------------------
    // Flat-topped butte: cliff down from the cap, then a talus slope.
    const butte = (b, cx, base, topW, h, cols, seed, { rimSide = 0, strata = null, talus = 0.45 } = {}) => {
      const [c0, c1, cr, cs] = cols.map(H);
      const cliffH = h * (1 - talus);
      const spread = h * talus * 1.4;
      const x0 = Math.floor(cx - topW / 2 - spread - 4), x1 = Math.ceil(cx + topW / 2 + spread + 4);
      for (let x = x0; x <= x1; x++) {
        const d = Math.max(0, Math.abs(x - cx) - topW / 2);
        let top;
        if (d <= 2 + A.noise(x * 0.3, seed, seed) * 3) top = base - h + Math.round(A.noise(x * 0.12, seed, seed + 3) * 2.5);
        else if (d < spread) top = base - cliffH * (1 - d / spread) * 0.9 - (h - cliffH) * 0 + (d > spread * 0.25 ? 0 : 0);
        else top = base + 2;
        // cliff portion: anything within the cap width +2 goes straight down to talus
        if (d > 2 && d < spread) top = Math.round(base - cliffH * Math.pow(1 - d / spread, 1.6) + A.noise(x * 0.4, seed, 5) * 2);
        top = Math.round(top);
        for (let y = Math.max(0, top); y < Math.min(b.h, base + 1); y++) {
          let c = c0;
          const dd = y - top;
          if (strata && dd > 1 && ((y + Math.round(A.noise(x * 0.05, 0, seed) * 4)) % strata) === 0) c = cs;
          const side = x < cx ? -1 : 1;
          if (rimSide && side === rimSide && d > 0 && Math.abs(x - cx) - topW / 2 < 3 + dd * 0.2 && dd < cliffH) c = cr;
          if (dd === 0) c = cr;
          if (side !== rimSide && d > 2 && dd < 3) c = c1;
          b.set(x, y, c);
        }
      }
    };

    // ---- 3. far mesas (haze) -----------------------------------------------
    {
      const p = 0.07, W = 1000, Hh = 220, base = 34;
      const b = A.buf(W, Hh);
      b.ditherGradient(0, base, W, Hh - base, [[0, P.far0], [0.25, P.far1], [1, P.mid1]]);
      const fs = [[60, 70, 16], [210, 40, 10], [330, 110, 22], [520, 60, 12], [640, 90, 26], [800, 50, 14], [900, 120, 18]];
      for (const [cx, w, h] of fs) butte(b, cx, base, w, h, [P.far0, P.far1, P.farRim, P.far1], cx, { rimSide: cx < 500 ? 1 : -1, talus: 0.35 });
      layers.push({ buf: b, x: lx(0, p) - 500, y: ly(214 - base, p), parallax: p, repeatX: true });
    }

    // ---- 4. mid buttes, rail trestle, train ----------------------------------
    {
      const p = 0.17, W = 900, Hh = 240, base = 70;
      const OX = -450;               // buffer x of layer-space 0 is -OX
      const back = A.buf(W, Hh), fore = A.buf(W, Hh);
      back.ditherGradient(0, base - 2, W, Hh - base + 2, [[0, P.mid0], [0.2, P.mid1], [1, P.midDk]]);
      // two buttes the railway tunnels through (drawn in the fore buffer)
      const LB = 330, RB = 620;
      butte(fore, LB, base, 120, 58, [P.mid0, P.mid1, P.midRim, P.mid1], 11, { rimSide: 1, strata: 7 });
      butte(fore, RB, base, 90, 64, [P.mid0, P.mid1, P.midRim, P.mid1], 12, { rimSide: -1, strata: 7 });
      butte(back, 120, base, 80, 40, [P.mid0, P.mid1, P.midRim, P.mid1], 13, { rimSide: 1, strata: 6 });
      butte(back, 800, base, 60, 34, [P.mid0, P.mid1, P.midRim, P.mid1], 14, { rimSide: -1, strata: 6 });
      // trestle between them
      const deckY = base - 30;
      const tL = LB + 60, tR = RB - 46;
      for (let x = tL - 6; x <= tR + 6; x++) { back.set(x, deckY, H(P.midRim)); back.set(x, deckY + 1, H(P.nearDk)); back.set(x, deckY + 2, H(P.nearDk)); }
      for (let x = tL; x <= tR; x += 14) {
        back.line(x, deckY + 2, x - 4, base, H(P.nearDk)); back.line(x, deckY + 2, x + 4, base, H(P.nearDk));
        if (x + 14 <= tR) { back.line(x, deckY + 4, x + 14, base - 4, H(P.near1)); back.line(x + 14, deckY + 4, x, base - 4, H(P.near1)); }
      }
      for (let y = deckY + 10; y < base; y += 9) for (let x = tL; x <= tR; x++) back.set(x, y, H(P.near1));
      // tunnel mouths on the fore buttes
      for (const [mx, dir] of [[tL - 6, 1], [tR + 6, -1]]) {
        for (let y = deckY - 7; y <= deckY; y++) for (let x = 0; x < 6; x++) fore.set(mx - dir * x, y, 0);
        fore.rect(Math.min(mx, mx - dir * 6), deckY - 8, 7, 1, H(P.midRim));
      }
      // carve the fore buttes so the train can be seen going into the tunnel (mouth already cleared)
      layers.push({ buf: back, x: lx(0, p) + OX, y: ly(230 - base, p), parallax: p });

      // tiny steam train (frames: smoke puffs drift)
      const trainFrames = [];
      for (let fi = 0; fi < 4; fi++) {
        const tb = A.buf(96, 34);
        const ty = 26; // rail level in the train buffer
        const dk = H('#2a1630'), rimc = H('#f0a070'), win = H(P.glow);
        // cars (trailing left), loco at right
        for (let c = 0; c < 3; c++) {
          const x = 8 + c * 15;
          tb.rect(x, ty - 7, 13, 6, dk); tb.rect(x, ty - 7, 13, 1, rimc);
          tb.set(x + 3, ty - 5, win); tb.set(x + 6, ty - 5, win); tb.set(x + 9, ty - 5, win);
          tb.set(x + 2, ty - 1, dk); tb.set(x + 10, ty - 1, dk);
        }
        tb.rect(53, ty - 6, 8, 5, dk); tb.rect(53, ty - 6, 8, 1, rimc);             // tender
        tb.rect(62, ty - 6, 15, 5, dk); tb.rect(62, ty - 6, 15, 1, rimc);           // boiler
        tb.rect(62, ty - 10, 6, 5, dk); tb.rect(62, ty - 10, 6, 1, rimc); tb.set(64, ty - 8, win); // cab
        tb.rect(73, ty - 10, 2, 4, dk);                                              // stack
        tb.rect(72, ty - 11, 4, 1, dk);
        tb.line(77, ty - 1, 80, ty, dk);                                             // cowcatcher
        tb.set(77, ty - 5, win);                                                     // headlamp
        for (let x = 64; x < 77; x += 4) tb.set(x + (fi % 2), ty - 1, rimc);       // wheels glint
        // smoke: puffs trailing back and up
        for (let k = 0; k < 9; k++) {
          const age = k + fi / 4;
          const px = 73 - age * 7.5, py = ty - 13 - age * 1.6 - Math.sin(age * 1.3) * 1.2;
          const r = 1.6 + age * 0.45;
          const col = k < 3 ? '#e8b8b0' : k < 6 ? '#c08898' : '#9a6a88';
          tb.ellipse(px, py, r, r * 0.8, H(col));
          tb.set(Math.round(px - r * 0.3), Math.round(py - r * 0.5), H(k < 4 ? '#fff0d8' : '#d8a8a8'));
        }
        trainFrames.push(tb);
      }
      const TRAIN_PERIOD = 2600, TRAIN_RUN = 1100, TRAIN_V = 0.3;
      const trainX0 = lx(0, p) + OX + tL - 120; // buffer-left position at start of the run
      layers.push({
        frames: trainFrames, fps: 6, x: trainX0, y: ly(230 - base, p) + deckY - 26, parallax: p,
        visible: (w) => (w.frame % TRAIN_PERIOD) < TRAIN_RUN,
        offset: (w) => [Math.floor((w.frame % TRAIN_PERIOD) * TRAIN_V), 0],
      });
      layers.push({ buf: fore, x: lx(0, p) + OX, y: ly(230 - base, p), parallax: p });
    }

    // ---- 5. near buttes, telegraph line, windmill ----------------------------
    const cactus = (b, x, base, h, cols, arms = 2) => {
      const [c0, c1, c2] = cols.map(H);
      // trunk
      for (let y = 0; y < h; y++) { b.rect(x - 1, base - y, 3, 1, c1); b.set(x - 1, base - y, c2); b.set(x, base - y, y % 3 ? c1 : c0); }
      b.rect(x - 1, base - h, 3, 1, c0); b.set(x, base - h - 1, H('#f0a0b0'));
      // crooked arms ending in round pads
      for (let a = 0; a < arms; a++) {
        const s = a % 2 ? 1 : -1, ay = base - Math.round(h * (0.35 + 0.22 * a)), len = 3 + (a % 2) * 1;
        b.rect(s > 0 ? x + 2 : x - len - 1, ay, len, 2, c1);
        const ax = s > 0 ? x + 1 + len : x - len - 1;
        b.rect(ax, ay - Math.round(h * 0.3), 2, Math.round(h * 0.3) + 2, c1);
        b.set(s > 0 ? ax + 1 : ax, ay - Math.round(h * 0.3), c0);
        b.ellipse(ax + 0.5, ay - Math.round(h * 0.3) - 1, 1.6, 1.2, c0);
      }
    };
    {
      const p = 0.32, W = 820, Hh = 300;
      const OX = 410, top = 110; // buffer row 0 ↔ screen y=top at the reference camera
      const b = A.buf(W, Hh);
      const base = 200 - top + 75; // ground line in buffer
      b.ditherGradient(0, 100, W, Hh - 100, [[0, P.mid1], [0.25, P.near0], [1, P.nearDk]]);
      // big formations: left butte, right butte with a hoodoo, low ridge in middle
      const strataButte = (cx, w, h, rimSide, seed) => {
        butte(b, cx, base, w, h, [P.near0, P.near1, P.nearRim, P.near1], seed, { rimSide, strata: 9, talus: 0.4 });
      };
      strataButte(90, 150, 120, 1, 31);
      strataButte(250, 60, 70, 1, 32);
      strataButte(700, 120, 130, -1, 33);
      strataButte(560, 50, 60, -1, 34);
      // hoodoo spire
      for (let y = 0; y < 60; y++) {
        const w = 3 + Math.round(2 * Math.sin(y * 0.25) + (y > 50 ? (y - 50) * 0.8 : 0));
        for (let x = -w; x <= w; x++) b.set(610 + x, base - 60 + y, H(x === -w ? P.nearRim : x > w - 2 ? P.near1 : P.near0));
      }
      b.ellipse(610, base - 62, 7, 3, H(P.near1)); b.rect(604, base - 65, 12, 1, H(P.nearRim));
      // teal shadow wash at the foot of the formations
      for (let y = base - 30; y < base + 6; y++) for (let x = 0; x < W; x++) {
        const c = b.get(x, y);
        if (c === H(P.near1) && (y - (base - 30)) / 36 > A.bayer(x, y)) b.set(x, y, H(P.nearTeal));
      }
      // desert plain in front: rows of scrub dots, a dry wash
      for (let y = base; y < Hh; y++) for (let x = 0; x < W; x++) {
        const n = A.fbm(x * 0.03, y * 0.12, 41, 3);
        if (n > 0.62) b.set(x, y, H(P.near1));
        if (n < 0.3 && y > base + 6) b.set(x, y, H(P.nearTeal));
      }
      for (let i = 0; i < 140; i++) {
        const x = Math.floor(rnd() * W), y = base + 2 + Math.floor(rnd() * (Hh - base - 4));
        b.rect(x, y, 2, 1, H(P.sageDk)); b.set(x, y - 1, H(P.sage));
      }
      // telegraph line receding: poles with cross-arms and sagging wires
      const poles = [];
      for (let i = 0; i < 9; i++) {
        const x = 30 + i * 98, py = base + 18 - i * 0, ph = 34;
        poles.push([x, py - ph]);
        b.rect(x, py - ph, 2, ph, H(P.nearDk)); b.set(x, py - ph, H(P.nearRim));
        b.rect(x - 5, py - ph + 3, 12, 1, H(P.nearDk)); b.set(x - 5, py - ph + 2, H(P.nearRim)); b.set(x + 6, py - ph + 2, H(P.nearRim));
      }
      for (let i = 0; i + 1 < poles.length; i++) {
        for (const off of [-4, 5]) {
          const [x0, y0] = poles[i], [x1] = poles[i + 1];
          for (let x = x0 + off; x <= x1 + off; x++) {
            const t = (x - x0 - off) / (x1 - x0);
            b.set(x, Math.round(y0 + 2 + Math.sin(t * Math.PI) * 6), H('#2a1630'));
          }
        }
      }
      // windmill pump: lattice tower, tank, tail vane
      const WX = 196, WB = base + 6, WH = 52;
      for (let y = 0; y < WH; y++) {
        const half = 7 - Math.round(y * 0.1);
        b.set(WX - half, WB - y, H(P.nearDk)); b.set(WX + half, WB - y, H(P.nearDk));
        if (y % 10 === 0) for (let x = -half; x <= half; x++) b.set(WX + x, WB - y, H(P.nearDk));
      }
      for (let y = 0; y < WH - 4; y += 10) { b.line(WX - 7 + Math.round(y * 0.1), WB - y, WX + 6 - Math.round((y + 10) * 0.1), WB - y - 10, H(P.nearDk)); }
      b.rect(WX + 2, WB - WH - 2, 14, 2, H(P.nearDk)); b.poly([[WX + 14, WB - WH - 7], [WX + 22, WB - WH - 6], [WX + 22, WB - WH + 2], [WX + 14, WB - WH + 1]], H(P.nearDk));
      b.rect(WX + 14, WB - WH - 7, 8, 1, H(P.nearRim));
      b.rect(WX - 22, WB - 12, 12, 12, H(P.nearDk)); b.rect(WX - 22, WB - 12, 12, 1, H(P.nearRim)); // stock tank
      // cacti on the plain
      cactus(b, 300, base + 10, 16, [P.near0, P.nearDk, P.nearDk], 2);
      cactus(b, 470, base + 14, 12, [P.near0, P.nearDk, P.nearDk], 1);
      cactus(b, 760, base + 18, 20, [P.near0, P.nearDk, P.nearDk], 3);
      const L5y = ly(top, p);
      layers.push({ buf: b, x: lx(0, p) - OX, y: L5y, parallax: p });

      // windmill wheel (animated)
      const wheel = [];
      for (let fi = 0; fi < 6; fi++) {
        const wb = A.buf(25, 25);
        for (let k = 0; k < 12; k++) {
          const a = (k / 12) * Math.PI * 2 + (fi / 6) * (Math.PI * 2 / 12);
          wb.line(12 + Math.cos(a) * 3, 12 + Math.sin(a) * 3, 12 + Math.cos(a + 0.12) * 11, 12 + Math.sin(a + 0.12) * 11, H(k % 3 ? P.nearDk : '#5a2a50'));
          wb.set(Math.round(12 + Math.cos(a + 0.12) * 11), Math.round(12 + Math.sin(a + 0.12) * 11), H(P.nearRim));
        }
        wb.ring(12, 12, 8, H(P.nearDk));
        wb.ellipse(12, 12, 1.6, 1.6, H(P.nearRim));
        wheel.push(wb);
      }
      layers.push({ frames: wheel, fps: 10, x: lx(0, p) - OX + WX - 12, y: L5y + WB - WH - 13, parallax: p });
    }

    // ---- 6. the gulch below: canyon floor, road, tumbleweed --------------------
    {
      const p = 0.55, W = 820, Hh = 260;
      const OX = 410, top = 250;
      const b = A.buf(W, Hh);
      const ground = (x) => 14 + Math.round(A.fbm(x * 0.012, 3, 51, 3) * 22 - 6);
      for (let x = 0; x < W; x++) {
        const g = ground(x);
        for (let y = g; y < Hh; y++) {
          const d = y - g;
          const n = A.fbm(x * 0.05, y * 0.09, 52, 3);
          let c = P.can0;
          if (d < 1) c = P.canRim;
          else if (d < 3) c = P.near1;
          else if (n > 0.6) c = P.near1;
          else if (n < 0.36) c = P.can1;
          if (d > 40 && (d - 40) / 60 > A.bayer(x, y)) c = n < 0.45 ? P.canTeal : P.can1;
          b.set(x, y, H(c));
        }
      }
      // rocky outcrops at both sides
      for (const [cx, w, h, rs] of [[70, 110, 70, 1], [760, 120, 80, -1]]) butte(b, cx, 40, w, h, [P.can0, P.can1, P.canRim, P.can1], cx, { rimSide: rs, strata: 8, talus: 0.5 });
      // wagon road with ruts
      for (let x = 0; x < W; x++) {
        const y = 46 + Math.round(Math.sin(x * 0.006) * 6);
        for (let k = 0; k < 5; k++) b.set(x, y + k, H(k === 0 || k === 4 ? P.can1 : '#5a2a4a'));
        if (x % 3 === 0) { b.set(x, y + 1, H(P.can0)); b.set(x, y + 3, H(P.can0)); }
      }
      // sagebrush and boulders
      for (let i = 0; i < 70; i++) {
        const x = Math.floor(rnd() * W), y = 30 + Math.floor(rnd() * 140);
        if (rnd() < 0.5) { b.ellipse(x, y, 3, 2, H(P.sageDk)); b.set(x - 1, y - 2, H(P.sage)); b.set(x + 1, y - 1, H(P.sage)); }
        else { b.ellipse(x, y, 2.5, 1.8, H(P.can1)); b.set(x - 1, y - 1, H(P.canRim)); }
      }
      cactus(b, 140, 60, 22, [P.cact2, P.can1, P.can1], 2);
      cactus(b, 640, 74, 26, [P.cact2, P.can1, P.can1], 3);
      cactus(b, 700, 58, 14, [P.cact2, P.can1, P.can1], 1);
      // bleached ox-cart wreck by the road
      b.ellipse(232, 52, 6, 6, H(P.can1)); b.ring(232, 52, 6, H('#8a6a6a')); b.line(226, 52, 238, 52, H('#8a6a6a')); b.line(232, 46, 232, 58, H('#8a6a6a'));
      b.rect(236, 47, 18, 3, H('#6a4a5a'));
      layers.push({ buf: b, x: lx(0, p) - OX, y: ly(top, p), parallax: p });

      // tumbleweed bouncing along the road now and then
      const tw = [];
      for (let fi = 0; fi < 4; fi++) {
        const t = A.buf(13, 13);
        for (let k = 0; k < 16; k++) {
          const a = k * 2.4 + fi * (Math.PI / 8);
          t.line(6 + Math.cos(a) * 5.5, 6 + Math.sin(a) * 5.5, 6 + Math.cos(a + 2.2) * 5, 6 + Math.sin(a + 2.2) * 5, H(k % 2 ? '#b08a6a' : '#7a5a52'));
        }
        tw.push(t);
      }
      const TW_PERIOD = 1500, TW_RUN = 900;
      layers.push({
        frames: tw, fps: 10, x: lx(0, p) - OX - 20, y: ly(top, p) + 36, parallax: p,
        visible: (w) => (w.frame + 400) % TW_PERIOD < TW_RUN,
        offset: (w) => { const k = (w.frame + 400) % TW_PERIOD; return [k * 0.95, -Math.abs(Math.sin(k * 0.06)) * 7 + Math.sin(k * 0.006) * 6]; },
      });
    }

    // ---- 7. the mesa (playfield) -----------------------------------------------
    {
      const W = MESA.w, Hh = 200;
      const b = A.buf(W, Hh);
      const bandCols = [P.s0, P.s1, P.s2, P.s1, P.s3, P.s0, P.s2, P.s1, P.s3, P.s2];
      // band boundaries
      const bounds = []; let yy = 8;
      while (yy < Hh + 20) { const hgt = 6 + Math.floor(rnd() * 12); bounds.push(yy); yy += hgt; }
      const bandAt = (y) => { let i = 0; while (i + 1 < bounds.length && bounds[i + 1] <= y) i++; return i; };
      const darkSteps = [H(P.s4), H(P.s5), H(P.deep)];
      for (let x = 0; x < W; x++) {
        const wob = Math.round(A.fbm(x * 0.02, 1, 61, 3) * 6 - 3);
        for (let y = 7; y < Hh; y++) {
          const yb = y + wob;
          const bi = bandAt(yb);
          let c = H(bandCols[bi % bandCols.length]);
          const inBand = yb - bounds[bi];
          if (inBand === 0) c = H(P.s4);                 // seam shadow
          else if (inBand === 1 && bi % 3 !== 2) c = H(P.top); // resistant lip lit from above
          // grainy cross-bedding
          const n = A.noise(x * 0.25, yb * 0.6, 62 + bi);
          if (n > 0.8 && inBand > 1) c = H(P.s3);
          // depth: shade down into violet shadow
          const t = (y - 30) / 150;
          if (t > 0) {
            const lvl = t * 3 + (A.bayer(x, y) - 0.5) * 0.9;
            if (lvl >= 1) c = darkSteps[Math.min(2, Math.floor(lvl) - 1)];
            else if (lvl > 0.55 && A.bayer(x, y) > 0.5) c = H(P.s4);
          }
          b.set(x, y, c);
        }
      }
      // rim light on both cliff edges (backlit by the sun)
      for (let y = 7; y < 90; y++) {
        const k = y < 30 ? 2 : y < 60 ? 1 : (y < 90 && A.bayer(0, y) > 0.5 ? 1 : 0);
        for (let i = 0; i < k; i++) { b.set(i, y, H(P.top)); b.set(W - 1 - i, y, H(P.topDk)); }
      }
      // desert varnish streaks and fissures
      for (let i = 0; i < 26; i++) {
        const x = 6 + Math.floor(rnd() * (W - 12)), len = 12 + Math.floor(rnd() * 40);
        for (let k = 0; k < len; k++) if ((1 - k / len) * 0.8 > A.bayer(x, 8 + k)) { b.set(x, 8 + k, H(P.s4)); if (k < len * 0.5) b.set(x + 1, 8 + k, H(P.s3)); }
      }
      for (let i = 0; i < 9; i++) {
        let x = 10 + Math.floor(rnd() * (W - 20)), y = 10 + Math.floor(rnd() * 50);
        const len = 20 + Math.floor(rnd() * 50);
        for (let k = 0; k < len; k++) {
          b.set(x, y, H(P.s5)); b.set(x - 1, y, H(P.s3));
          y++; if (rnd() < 0.35) x += rnd() < 0.5 ? -1 : 1;
          if (rnd() < 0.04) { // little branch
            let bx = x, by = y; for (let j = 0; j < 6; j++) { b.set(bx, by, H(P.s5)); bx += rnd() < 0.5 ? 1 : -1; by++; }
          }
        }
      }
      // boarded-up old shaft in the cliff face
      {
        const sx = 80, sy = 46;
        b.rect(sx, sy, 22, 20, H(P.deep));
        b.rect(sx - 2, sy - 3, 26, 3, H(P.wood2)); b.rect(sx - 2, sy - 3, 26, 1, H(P.wood1));
        b.rect(sx - 2, sy, 3, 22, H(P.wood3)); b.rect(sx + 21, sy, 3, 22, H(P.wood3));
        for (const [y0, y1] of [[2, 6], [9, 7], [14, 15]]) b.line(sx + 1, sy + y0, sx + 20, sy + y1, H(P.wood2), 2);
        b.line(sx + 1, sy + 3, sx + 20, sy + 7, H(P.wood1));
        A.drawText(b, 'X', sx + 9, sy + 9, H(P.lamp));
      }
      // timber shoring & a lantern hook near the right
      {
        const sx = 250, sy = 30;
        b.rect(sx, sy, 3, 36, H(P.wood3)); b.rect(sx, sy, 1, 36, H(P.wood2));
        b.rect(sx + 20, sy + 6, 3, 30, H(P.wood3)); b.rect(sx + 20, sy + 6, 1, 30, H(P.wood2));
        b.line(sx + 2, sy + 4, sx + 21, sy + 10, H(P.wood3), 2);
      }
      // small cliff-dwelling cactus and dry roots
      cactus(b, 180, 60, 9, [P.cact0, P.cact1, P.cact2], 1);
      for (let i = 0; i < 10; i++) {
        let x = 10 + Math.floor(rnd() * (W - 20)), y = 8;
        const len = 4 + Math.floor(rnd() * 9);
        for (let k = 0; k < len; k++) { b.set(x, y + k, H(P.wood3)); if (rnd() < 0.3) x += rnd() < 0.5 ? 1 : -1; }
      }
      // --- top surface: rim, sand, rails
      for (let x = 0; x < W; x++) {
        b.set(x, 0, H(P.rim));
        for (let y = 1; y < 7; y++) {
          const n = A.noise(x * 0.4, y * 0.9, 63);
          b.set(x, y, H(n > 0.72 ? P.rim : n < 0.25 ? P.topDk : P.top));
        }
        b.set(x, 7, H(P.s3));
      }
      // ties
      const RL = 175 - 168, RR = 175 + 168;
      for (let x = RL; x < RR; x += 9) { b.rect(x, 2, 5, 5, H(P.wood3)); b.rect(x, 2, 5, 1, H(P.wood2)); }
      // rails: far (y2) and near (y5)
      for (let x = RL; x < RR; x++) {
        b.set(x, 2, H(P.iron1)); b.set(x, 3, H(P.iron3));
        b.set(x, 5, H(P.iron0)); b.set(x, 6, H(P.iron2));
      }
      // pebbles on the sand
      for (let i = 0; i < 60; i++) { const x = Math.floor(rnd() * W); if (b.get(x, 1) === H(P.top)) b.set(x, 1, H(P.topDk)); }
      // crumbled edge pixels (inside the collision box only)
      for (const ex of [0, W - 1]) for (let y = 1; y < 7; y++) if (rnd() < 0.4) b.set(ex, y, H(P.topDk));
      layers.push({ buf: b, x: MESA.x, y: MESA.y, parallax: 1 });
    }

    // ---- 8. buildings & props on the mesa (behind the fighters) -------------------
    const OXp = 180, OYp = 180;
    const pb = A.buf(360, 182);
    const X = (x) => x + OXp, Y = (y) => y + OYp;
    const R_ = (x, y, w, h, c) => pb.rect(X(x), Y(y), w, h, H(c));
    const S_ = (x, y, c) => pb.set(X(x), Y(y), H(c));
    const L_ = (x0, y0, x1, y1, c, d = 1) => pb.line(X(x0), Y(y0), X(x1), Y(y1), H(c), d);

    // adits with rock humps
    for (const s of [-1, 1]) {
      const cx = s * ADIT;
      for (let dx = -16; dx <= 16; dx++) {
        const x = cx + dx;
        if (Math.abs(x) > 172) continue;
        const prof = Math.sqrt(Math.max(0, 1 - (dx / 16.5) ** 2));
        const h = Math.round(38 * Math.pow(prof, 0.7) + A.noise(x * 0.3, 2, 71) * 3);
        for (let y = -h; y < 0; y++) {
          const d = y + h;
          let c = (y + 200 + Math.round(A.noise(x * 0.1, 0, 72) * 3)) % 7 === 0 ? P.s4 : P.s2;
          if (d === 0) c = P.top; else if (d === 1) c = P.s1;
          if (dx * -s > 10 && d > 2) c = P.s3;
          S_(x, y, c);
        }
      }
      // timber portal
      R_(cx - 9, -24, 18, 24, '#140b1c');
      for (let y = -24; y < 0; y++) { const t = (y + 24) / 24; if (t > 0.6 && A.bayer(cx, y) < (t - 0.6) * 1.6) R_(cx - 9, y, 18, 1, '#24142c'); }
      R_(cx - 6, -1, 12, 1, P.iron2); R_(cx - 7, -3, 14, 1, P.iron3);   // rails disappearing inside
      for (const px of [cx - 12, cx + 9]) { R_(px, -26, 3, 26, P.wood2); R_(px, -26, 1, 26, P.wood1); R_(px + 2, -26, 1, 26, P.wood3); }
      R_(cx - 14, -30, 28, 4, P.wood2); R_(cx - 14, -30, 28, 1, P.wood0); R_(cx - 14, -27, 28, 1, P.wood3);
      S_(cx - 12, -28, P.iron1); S_(cx + 11, -28, P.iron1);
      // lamp bracket arm (lamp itself drawn in draw())
      L_(cx - s * 12, -24, cx - s * 16, -28, P.iron3);
      R_(Math.min(cx - s * 16, cx - s * 12), -29, 5, 1, P.iron3);
      // bell yoke on the header
      R_(cx - 1, -36, 2, 6, P.iron3); R_(cx - 5, -37, 10, 1, P.iron2);
      // sign: crossed picks painted on a board
      R_(cx - 6, -22 - 14, 0, 0, P.wood1);
    }

    // water tower (platform = lid at y -64, x -132..-58)
    {
      const x0 = TOWER.x, x1 = TOWER.x + TOWER.w - 1, cx = (x0 + x1) / 2;
      // legs
      const legs = [[x0 + 5, x0 + 1, 3, P.wood2], [x1 - 7, x1 - 3, 3, P.wood2], [x0 + 16, x0 + 14, 2, P.wood3], [x1 - 18, x1 - 16, 2, P.wood3]];
      for (const [tx, bx, w, c] of legs.slice(2)) L_(tx, -38, bx, -1, c, w);
      L_(x0 + 16, -30, x1 - 16, -14, P.wood4); L_(x1 - 16, -30, x0 + 16, -14, P.wood4);
      for (const [tx, bx, w, c] of legs.slice(0, 2)) { L_(tx, -38, bx, -1, c, w); L_(tx - 1, -38, bx - 1, -1, P.wood1); }
      L_(x0 + 5, -34, x1 - 6, -6, P.wood3, 2); L_(x1 - 6, -34, x0 + 4, -6, P.wood3, 2);
      R_(x0 + 3, -20, TOWER.w - 8, 2, P.wood3); R_(x0 + 3, -20, TOWER.w - 8, 1, P.wood2);
      // ladder on the left leg
      for (let y = -62; y < 0; y++) { S_(x0 - 3, y, P.wood3); S_(x0 + 1, y, P.wood3); if ((y & 3) === 0) R_(x0 - 3, y, 5, 1, P.wood2); }
      // tank body: vertical staves, cylinder shading, hoops
      const tx0 = x0 + 3, tx1 = x1 - 3;
      for (let x = tx0; x <= tx1; x++) {
        const u = (x - tx0) / (tx1 - tx0) * 2 - 1;
        for (let y = -58; y < -38; y++) {
          let c = P.wood1;
          const sh = Math.abs(u) + (y > -44 ? 0.25 : 0);
          if (sh > 0.92) c = P.wood3; else if (sh > 0.66 && A.bayer(x, y) < (sh - 0.66) * 3) c = P.wood2; else if (u > -0.5 && u < -0.1 && y < -50) c = P.wood0;
          if ((x - tx0) % 5 === 0) c = sh > 0.6 ? P.wood3 : P.wood2;
          S_(x, y, c);
        }
      }
      for (const hy of [-55, -48, -41]) { R_(tx0, hy, tx1 - tx0 + 1, 1, P.iron3); for (let x = tx0 + 3; x < tx1; x += 11) S_(x, hy - 1, P.iron1); }
      R_(tx0 + 1, -38, tx1 - tx0 - 1, 1, P.wood4);
      A.drawText(pb, 'WATER', X(cx) - 15, Y(-53), H('#f4e2c0'));
      R_(cx - 16, -46, 32, 1, P.wood2); // paint wear
      // spout & chute
      R_(x1 - 12, -38, 3, 8, P.iron2); L_(x1 - 11, -30, x1 + 2, -22, P.iron2, 2); S_(x1 + 2, -21, '#9fd8e8');
      // trough & barrel under the tower
      R_(x0 + 10, -8, 22, 8, P.wood3); R_(x0 + 10, -8, 22, 1, P.wood1); R_(x0 + 12, -7, 18, 2, '#4f7a8a'); R_(x0 + 13, -7, 6, 1, '#9fd8e8');
      for (let y = -15; y < 0; y++) { const w = 9 + (y > -13 && y < -2 ? 1 : 0); R_(x1 - 22 - (w - 9), y, w, 1, (y === -11 || y === -4) ? P.iron3 : P.wood2); S_(x1 - 21, y, P.wood1); }
      R_(x1 - 22, -16, 9, 1, P.wood0);
    }

    // general store (porch roof platform at y -54, x 62..141)
    {
      const x0 = PORCH.x + 2, x1 = PORCH.x + PORCH.w - 3;
      // false front facade
      const fx0 = x0 - 2, fx1 = x1 + 1, ftop = -98;
      for (let y = ftop; y < -54; y++) for (let x = fx0; x <= fx1; x++) {
        let c = (y - ftop) % 4 === 0 ? P.wood2 : P.wood1;
        if ((y - ftop) % 4 === 1 && A.noise(x * 0.3, y, 81) > 0.6) c = P.wood0;
        if (x === fx0 || x === fx1) c = P.wood3;
        S_(x, y, c);
      }
      // stepped top + cornice
      R_(fx0 + 16, ftop - 6, fx1 - fx0 - 31, 6, P.wood1);
      for (let y = ftop - 6; y < ftop; y++) if ((y - ftop) % 4 === 0) R_(fx0 + 16, y, fx1 - fx0 - 31, 1, P.wood2);
      R_(fx0 + 14, ftop - 8, fx1 - fx0 - 27, 2, P.wood3); R_(fx0 + 14, ftop - 8, fx1 - fx0 - 27, 1, P.wood0);
      R_(fx0 - 1, ftop - 2, 17, 2, P.wood3); R_(fx1 - 15, ftop - 2, 17, 2, P.wood3);
      R_(fx0 - 1, ftop - 2, 17, 1, P.wood0); R_(fx1 - 15, ftop - 2, 17, 1, P.wood0);
      // hand-painted sign board
      const bx0 = fx0 + 5, by0 = ftop + 2, bw = fx1 - fx0 - 9, bh = 26;
      R_(bx0, by0, bw, bh, P.s4); R_(bx0, by0, bw, 1, P.s3); R_(bx0, by0 + bh - 1, bw, 1, P.s5);
      A.drawText(pb, 'BENT NAIL', X((fx0 + fx1) / 2), Y(by0 + 3), H(P.wood0), { align: 'center', shadow: H(P.s5) });
      A.drawText(pb, 'MERCANTILE', X((fx0 + fx1) / 2), Y(by0 + 14), H('#ffc870'), { align: 'center', shadow: H(P.s5) });
      // little painted nail motif at the sign corners
      for (const sx of [bx0 + 2, bx0 + bw - 3]) { S_(sx, by0 + 3, P.iron1); S_(sx, by0 + 4, P.iron1); S_(sx, by0 + 5, P.iron2); }
      // wall in porch shade
      for (let y = -54; y < 0; y++) for (let x = x0; x <= x1; x++) S_(x, y, (y + 54) % 4 === 0 ? P.wood4 : (y < -50 ? P.wood4 : P.wood3));
      // windows with warm interior
      for (const wx of [x0 + 5, x1 - 22]) {
        R_(wx - 1, -38, 20, 22, P.wood2); R_(wx, -37, 18, 20, '#ffb860');
        for (let y = -37; y < -17; y++) if ((y + 37) / 20 > A.bayer(wx, y) + 0.3) R_(wx, y, 18, 1, '#e88a48');
        // goods silhouettes: bottles, jars, a lamp
        for (let k = 0; k < 6; k++) R_(wx + 1 + k * 3, -24 - (k % 3), 2, 4 + (k % 3), '#6a3236');
        R_(wx, -26, 18, 1, '#6a3236');
        R_(wx + 8, -36, 2, 3, '#fff0b0');
        R_(wx + 8, -37, 1, 20, P.wood3); R_(wx, -28, 18, 1, P.wood3);
        R_(wx - 1, -16, 20, 2, P.wood2); R_(wx - 1, -16, 20, 1, P.wood0);
      }
      // door
      const dx = Math.round((x0 + x1) / 2) - 6;
      R_(dx - 1, -32, 14, 32, P.wood2); R_(dx, -31, 12, 31, P.wood4);
      R_(dx + 1, -30, 4, 12, P.wood3); R_(dx + 7, -30, 4, 12, P.wood3); R_(dx + 1, -16, 4, 13, P.wood3); R_(dx + 7, -16, 4, 13, P.wood3);
      R_(dx + 1, -30, 4, 1, '#e88a48'); R_(dx + 7, -30, 4, 1, '#e88a48');
      S_(dx + 10, -15, P.glow);
      R_(dx - 2, -33, 16, 1, P.wood1);
      // notices pinned beside the door
      for (const [nx, ny, w, h] of [[dx - 8, -30, 5, 7], [dx - 7, -21, 5, 6], [dx + 15, -28, 5, 7]]) {
        R_(nx, ny, w, h, '#e8dcc0'); R_(nx, ny, w, 1, '#fff4dc');
        R_(nx + 1, ny + 2, w - 2, 1, '#8a6a5a'); R_(nx + 1, ny + 4, w - 3, 1, '#8a6a5a');
        S_(nx + 2, ny, P.lamp);
      }
      // porch posts and boardwalk edge
      for (const px of [x0 - 1, x1 - 1]) { R_(px, -50, 3, 50, P.wood1); R_(px, -50, 1, 50, P.wood0); R_(px + 2, -50, 1, 50, P.wood3); }
      R_(x0 - 2, -2, x1 - x0 + 4, 2, P.wood2); R_(x0 - 2, -2, x1 - x0 + 4, 1, P.wood0);
      // stock out front: barrels, crate, sacks
      const barrel = (bx, by) => {
        for (let y = -13; y < 0; y++) {
          const w = y > -11 && y < -2 ? 10 : 9, o = w === 10 ? 0 : 0;
          for (let x = 0; x < w; x++) {
            const u = x / (w - 1) * 2 - 1;
            S_(bx + x - o, by + y, Math.abs(u) > 0.75 ? P.wood3 : u < -0.2 ? P.wood0 : P.wood1);
          }
          if (y === -11 || y === -3) R_(bx, by + y, w, 1, P.iron3);
        }
        R_(bx + 1, by - 13, 7, 1, P.wood2);
      };
      barrel(x0 - 16, 0); barrel(x0 - 26, 0);
      R_(x0 - 21, -24, 9, 11, P.wood2); R_(x0 - 21, -24, 9, 1, P.wood0); L_(x0 - 21, -24, x0 - 13, -14, P.wood3); L_(x0 - 13, -24, x0 - 21, -14, P.wood3); // crate on top
      R_(x1 - 13, -10, 12, 10, P.wood2); R_(x1 - 13, -10, 12, 1, P.wood0); R_(x1 - 13, -5, 12, 1, P.wood3); R_(x1 - 8, -10, 1, 10, P.wood3);
      pb.ellipse(X(x1 - 20), Y(-4), 4, 4, H('#c8a878')); pb.ellipse(X(x1 - 21), Y(-6), 2.5, 2, H('#e8d4a8'));
    }

    // hitching rail between headframe and store
    R_(18, -12, 2, 12, P.wood2); R_(38, -12, 2, 12, P.wood2); R_(16, -12, 26, 2, P.wood1); R_(16, -12, 26, 1, P.wood0);
    S_(26, -10, P.iron1); L_(26, -10, 25, -6, '#c8a878');

    // mine headframe (hang platform at y -120 between the posts)
    {
      const postL = [[-48, 0], [-41, -154]], postR = [[48, 0], [41, -154]];
      for (const [[bx, by], [tx, ty]] of [[postL[0], postL[1]], [postR[0], postR[1]]]) {
        L_(bx, by - 1, tx, ty, P.wood3, 4); L_(bx + (bx < 0 ? -1 : 1), by - 1, tx + (bx < 0 ? -1 : 1), ty, P.wood2);
        L_(bx - (bx < 0 ? 1 : -1) * 0, by - 1, tx, ty, P.wood2);
      }
      // side kickers to the ground
      L_(-44, -60, -64, -1, P.wood3, 2); L_(44, -60, 64, -1, P.wood3, 2);
      // horizontal girts
      for (const gy of [-40, -92]) { const k = 7 * (-gy / 154); R_(-46 + k, gy, 92 - 2 * k, 2, P.wood3); R_(-46 + k, gy, 92 - 2 * k, 1, P.wood2); }
      // cross beam + knee braces
      R_(-50, -159, 100, 6, P.wood2); R_(-50, -159, 100, 1, P.wood0); R_(-50, -154, 100, 1, P.wood4);
      L_(-41, -138, -26, -153, P.wood3, 2); L_(41, -138, 26, -153, P.wood3, 2);
      for (const bx of [-44, -30, 30, 44]) S_(bx, -156, P.iron1);
      // sheave A-frame
      L_(-9, -159, -2, -172, P.wood3, 2); L_(9, -159, 2, -172, P.wood3, 2);
      // hanging ropes to the plank ends
      for (const rx of [HANG.x + 4, HANG.x + HANG.w - 5]) { for (let y = -153; y < -120; y++) S_(rx, y, (y & 1) ? '#c8a878' : '#a0805e'); }
      // hoist rope from the sheave
      for (let y = -162; y < -120; y++) S_(6, y, '#8a6a4e');
      // lantern hung from the beam
      R_(-22, -152, 1, 4, P.iron3); R_(-24, -148, 5, 6, P.iron3); R_(-23, -147, 3, 4, P.glow); R_(-24, -149, 5, 1, P.iron2);
    }
    layers.push({ buf: pb, x: -OXp, y: -OYp, parallax: 1 });

    // headframe sheave wheel (animated)
    {
      const fr = [];
      for (let fi = 0; fi < 4; fi++) {
        const w = A.buf(25, 25);
        w.ellipse(12, 12, 11, 11, H(P.iron3)); w.ellipse(12, 12, 9, 9, 0);
        w.ring(12, 12, 11, H(P.iron2)); w.ring(12, 12, 10, H(P.iron3));
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2 + (fi / 4) * (Math.PI / 3);
          w.line(12, 12, 12 + Math.cos(a) * 9.5, 12 + Math.sin(a) * 9.5, H(P.iron2));
        }
        // rim highlight (top-left, sunlit)
        for (let k = 0; k < 14; k++) { const a = Math.PI * 1.05 + k * 0.08; w.set(Math.round(12 + Math.cos(a) * 11), Math.round(12 + Math.sin(a) * 11), H(P.iron0)); }
        w.ellipse(12, 12, 2, 2, H(P.iron1)); w.set(12, 12, H(P.iron3));
        fr.push(w);
      }
      layers.push({ frames: fr, fps: 6, x: -12, y: -184, parallax: 1 });
    }

    // store windows flicker (lamplight)
    {
      const fr = [];
      for (let fi = 0; fi < 3; fi++) {
        const w = A.buf(4, 4);
        const c = ['#fff0b0', '#ffd890', '#fff8d8'][fi];
        w.rect(1, 0, 2, 3, H(c)); if (fi !== 1) w.set(1, 3, H('#ffc870'));
        fr.push(w);
      }
      layers.push({ frames: fr, fps: 5, x: PORCH.x + 2 + 5 + 7, y: -37, parallax: 1 });
      layers.push({ frames: [fr[2], fr[0], fr[1]], fps: 4, x: PORCH.x + PORCH.w - 3 - 22 + 7, y: -37, parallax: 1 });
    }

    // ---- 9. pass platforms (follow layers) --------------------------------------
    {
      // water-tower lid: planks with a bright top edge
      const w = TOWER.w, b = A.buf(w, 8);
      b.rect(0, 0, w, 6, H(P.wood1)); b.rect(0, 0, w, 1, H(P.wood0));
      for (let x = 6; x < w; x += 7) b.rect(x, 1, 1, 4, H(P.wood2));
      b.rect(0, 4, w, 1, H(P.wood2)); b.rect(0, 5, w, 1, H(P.wood3)); b.rect(2, 6, w - 4, 1, H(P.wood4));
      b.set(0, 0, H(P.wood1)); b.set(w - 1, 0, H(P.wood1));
      // hatch
      b.rect(30, 1, 10, 3, H(P.wood2)); b.rect(30, 1, 10, 1, H(P.wood0)); b.set(35, 2, H(P.iron1));
      // conical cap stub (vent) behind? keep the walking surface clean
      layers.push({ buf: b, x: TOWER.x, y: TOWER.y, parallax: 1, follow: 'tower' });
    }
    {
      // tin porch roof: corrugated, a bit rusty, with a wooden fascia
      const w = PORCH.w, b = A.buf(w, 9);
      for (let x = 0; x < w; x++) {
        b.set(x, 0, H('#f2ece0'));
        for (let y = 1; y < 4; y++) b.set(x, y, H(x % 3 === 0 ? '#8a8496' : '#b8b2c0'));
      }
      for (const [rx, rw] of [[12, 9], [44, 6], [63, 11]]) for (let x = rx; x < rx + rw; x++) for (let y = 1; y < 4; y++) if (A.noise(x * 0.5, y, 91) > 0.4) b.set(x, y, H(y === 1 ? '#d88a5a' : '#b0603c'));
      b.rect(0, 4, w, 3, H(P.wood2)); b.rect(0, 4, w, 1, H(P.wood1)); b.rect(0, 7, w, 1, H(P.wood4));
      for (let x = 4; x < w; x += 12) b.set(x, 5, H(P.iron1));
      layers.push({ buf: b, x: PORCH.x, y: PORCH.y, parallax: 1, follow: 'porch' });
    }
    {
      // hung plank stage with iron straps
      const w = HANG.w, b = A.buf(w, 8);
      b.rect(0, 0, w, 6, H(P.wood1)); b.rect(0, 0, w, 1, H(P.wood0));
      for (let x = 9; x < w; x += 10) b.rect(x, 1, 1, 5, H(P.wood2));
      b.rect(0, 5, w, 1, H(P.wood3)); b.rect(1, 6, w - 2, 1, H(P.wood4));
      for (const sx of [3, w - 6]) { b.rect(sx, 0, 3, 7, H(P.iron2)); b.set(sx + 1, 0, H(P.iron0)); b.set(sx + 1, 3, H(P.iron0)); }
      b.rect(33, 0, 6, 1, H(P.iron1));
      layers.push({ buf: b, x: HANG.x, y: HANG.y, parallax: 1, follow: 'hang' });
    }

    // ---- 10. foreground ---------------------------------------------------------
    {
      // sagebrush, fence corner and a sun-bleached skull in the bottom corners
      const mk = (flip) => {
        const b = A.buf(190, 90);
        const sage = (cx, cy, r) => {
          for (let i = 0; i < r * 9; i++) {
            const a = rnd() * Math.PI, d = rnd() * r;
            const x = cx + Math.cos(a) * d * 1.3, y = cy - Math.sin(a) * d;
            b.ellipse(x, y, 1.6, 1.2, H(rnd() < 0.3 ? '#3a4a48' : '#2a3036'));
          }
          for (let i = 0; i < r * 4; i++) { const a = rnd() * Math.PI, d = rnd() * r * 0.9; b.set(cx + Math.cos(a) * d * 1.3, cy - Math.sin(a) * d - 1, H(rnd() < 0.5 ? '#7a8a78' : '#c87a50')); }
        };
        // fence posts with rails
        const postsX = [26, 74, 122];
        for (const px of postsX) { b.rect(px, 30 + (px % 7), 5, 60, H('#2a1d2a')); b.rect(px, 30 + (px % 7), 1, 60, H('#a8705a')); }
        for (const ry of [42, 58]) { b.line(20, ry + 2, 132, ry - 4, H('#2a1d2a'), 3); b.line(20, ry + 1, 132, ry - 5, H('#a8705a')); }
        b.line(120, 54, 160, 80, H('#2a1d2a'), 3);
        sage(40, 90, 22); sage(96, 92, 16); sage(150, 92, 26); sage(10, 88, 14);
        // skull on the post
        b.ellipse(77, 28, 4, 3, H('#e8d8c0')); b.rect(75, 30, 5, 3, H('#d0bca0')); b.set(76, 28, H('#2a1d2a')); b.set(79, 28, H('#2a1d2a'));
        b.line(73, 27, 67, 23, H('#e8d8c0')); b.line(81, 27, 87, 23, H('#e8d8c0')); b.set(67, 22, H('#e8d8c0')); b.set(87, 22, H('#e8d8c0'));
        if (!flip) return b;
        const f = A.buf(b.w, b.h); f.blit(b, 0, 0, { flipX: true }); return f;
      };
      layers.push({ buf: mk(false), x: -420, y: 112, parallax: 1.3, z: 'front' });
      const right = A.buf(150, 70);
      // right corner: a lone saguaro-ish cactus and brush
      cactus(right, 100, 70, 52, [P.cact1, '#1f3530', '#1f3530'], 3);
      for (let i = 0; i < 160; i++) { const a = rnd() * Math.PI, d = rnd() * 30; right.ellipse(60 + Math.cos(a) * d * 1.5, 70 - Math.sin(a) * d * 0.7, 1.6, 1.2, H(rnd() < 0.3 ? '#3a4a48' : '#2a3036')); }
      for (let y = 10; y < 70; y++) { const xx = 100; if (right.get(xx - 2, y) >>> 24) right.set(xx - 2, y, H('#a8705a')); }
      layers.push({ buf: right, x: 250, y: 132, parallax: 1.3, z: 'front' });
      // drifting dust veil low over the cliff face
      const dust = A.buf(700, 60);
      for (let i = 0; i < 18; i++) {
        const cx = rnd() * 700, cy = 10 + rnd() * 40, len = 60 + rnd() * 140;
        for (let x = -len / 2; x < len / 2; x++) {
          const t = Math.abs(x) / (len / 2);
          const th = (1 - t * t) * 3;
          for (let y = -th; y < th; y++) if ((1 - t) * 0.7 > A.bayer(cx + x, cy + y)) dust.set(cx + x, cy + y, H('#f0c090'));
        }
      }
      layers.push({ buf: dust, x: -350, y: 30, parallax: 1.1, repeatX: true, drift: 0.5, z: 'front', alpha: 0.28 });
    }

    // ---- sprites for draw(): bell & lamp ----------------------------------------------
    {
      const bell = [];
      for (const ang of [0, -0.35, 0.35]) {
        const b = A.buf(9, 9);
        const cx = 4, cy = 1;
        for (let y = 0; y < 7; y++) {
          const hw = 1 + y * 0.45 + (y > 4 ? 0.6 : 0);
          for (let x = -hw; x <= hw; x++) {
            const rx = Math.round(cx + x + Math.sin(ang) * y), ry = cy + y;
            b.set(rx, ry, H(x < -hw + 1 ? '#ffd86a' : x > hw - 1.2 ? '#8a5a2a' : '#d8a040'));
          }
        }
        b.set(Math.round(cx + Math.sin(ang) * 8), 8, H('#5a3a1a'));
        bell.push(b);
      }
      sprites.bell = { frames: bell, fps: 8 };
      const lamp = (on) => {
        const b = A.buf(7, 9);
        b.rect(1, 0, 5, 1, H(P.iron3)); b.rect(0, 1, 7, 1, H(P.iron2));
        b.rect(1, 2, 5, 5, H(P.iron3)); b.rect(2, 3, 3, 3, H(on ? '#ff8a5a' : '#7a2a2a')); if (on) b.set(3, 3, H('#fff0c0'));
        b.rect(1, 7, 5, 1, H(P.iron2)); b.set(3, 8, H(P.iron3));
        return b;
      };
      sprites.lampOff = lamp(false); sprites.lampOn = lamp(true);
    }

    return {
      bg: P.nearDk,
      layers,
      sprites,
      ambient: [
        { type: 'mote', rate: 4, colors: ['#f0c090', '#d8a070', '#ffe0b0'] },
        { type: 'wind', rate: 0.6, colors: ['#f0c8a0'], wind: 3.5, z: 'front' },
      ],
    };
  },
};
