// LOWLIGHT ROOFTOPS — a rain-slicked city at night, fought across two
// neighbouring rooftops with an alley pit between them.
//
// WORLD SPACE: x → right, y → DOWN. The left roof's top is y = 0.
//
// Layout
//   left roof   solid  x -205 … -35   top   0   (brick deco block, water tower)
//   right roof  solid  x   35 … 185   top  16   (concrete office block, HVAC unit)
//   gap         70 px alley between them; both bodies run below the bottom
//               blast zone, so the gap is a pit with walls and inner ledges.
//   tower       pass   catwalk at the foot of the left roof's water tank
//   hvac        pass   grated top of the big condenser on the right roof
//   gondola     pass   window-cleaner's cradle on a cable rig; shuttles across
//               the gap and back, pausing over each roof (≤ 0.9 px/frame).

const LEFT = { x: -205, y: 0, w: 170, h: 320 };
const RIGHT = { x: 35, y: 16, w: 150, h: 304 };
const TOWER = { x: -185, y: -66, w: 70 };
const HVAC = { x: 110, y: -40, w: 60 };
const GOND = { w: 52, y: -56, cl: -62, cr: 62 };      // centre x at each end
const G_PAUSE = 120, G_TRAVEL = 210, G_CYCLE = 2 * (G_PAUSE + G_TRAVEL);

// Overhead cable the gondola trolley rides on (water-tower finial → mast top).
const CABLE_A = [-150, -146], CABLE_B = [178, -170], CABLE_SAG = 9;
function cableY(x) {
  const t = (x - CABLE_A[0]) / (CABLE_B[0] - CABLE_A[0]);
  return CABLE_A[1] + (CABLE_B[1] - CABLE_A[1]) * t + Math.sin(Math.PI * t) * CABLE_SAG;
}

const ease = (u) => u * u * (3 - 2 * u);
function gondolaCentre(frame) {
  const t = ((frame % G_CYCLE) + G_CYCLE) % G_CYCLE;
  let u;
  if (t < G_PAUSE) u = 0;
  else if (t < G_PAUSE + G_TRAVEL) u = ease((t - G_PAUSE) / G_TRAVEL);
  else if (t < 2 * G_PAUSE + G_TRAVEL) u = 1;
  else u = 1 - ease((t - 2 * G_PAUSE - G_TRAVEL) / G_TRAVEL);
  return GOND.cl + (GOND.cr - GOND.cl) * u;
}

// Elevated train: crosses the mid-distance viaduct every TRAIN_PERIOD frames,
// alternating direction.
const TRAIN_PERIOD = 1380, TRAIN_RUN = 520, TRAIN_SPEED = 2.6, TRAIN_LEN = 236;
function trainState(frame) {
  const k = Math.floor((frame + 900) / TRAIN_PERIOD);
  const t = (frame + 900) % TRAIN_PERIOD;
  return { on: t < TRAIN_RUN, dir: k % 2 ? -1 : 1, t };
}

// Steam vents and blinking lights (world space, drawn in draw()).
const VENTS = [[-62, -20], [94, -14], [-196, -15]];
const BEACONS = [[-150, -150, 0], [178, -176, 40]];

// Palette (night indigo / violet, neon magenta + cyan, sodium orange)
const C = {
  ink: '#08061a', night0: '#0c0a26', night1: '#161238', night2: '#221a4e', night3: '#33205f', glow: '#55276f', glow2: '#7a2f78',
  far0: '#1d1a48', far1: '#262257', farLit: '#4c3f78', farSod: '#7a5462',
  mid0: '#181539', mid1: '#231e50', mid2: '#2f2964',
  near0: '#110e2a', near1: '#1b1740',
  brick0: '#2e2558', brick1: '#3a2f6a', brick2: '#4a3d80', mortar: '#1e1940',
  conc0: '#4b4588', conc1: '#655ea9', conc2: '#958ed4', wet: '#cdc8f6',
  tar0: '#2a2550', tar1: '#3a3462',
  steel0: '#34345a', steel1: '#57578a', steel2: '#8f90c0',
  wood0: '#43293f', wood1: '#62404f', wood2: '#87606a',
  mag: '#ff3fae', magL: '#ff9ddc', magD: '#9a2470',
  cyan: '#3eeeff', cyanL: '#c6fcff', cyanD: '#1b7ea6',
  sod: '#ff9a3c', sodL: '#ffd690', sodD: '#a8562c',
  red: '#ff3b4a', glass: '#28366e',
};

export default {
  id: 'rooftops',
  name: 'Lowlight Rooftops',
  blurb: 'Two roofs, one alley, a lot of rain. Mind the gap.',
  music: 'rooftops',
  seed: 23,
  blast: { l: -440, r: 420, t: -300, b: 230 },
  camera: { l: -340, r: 320, t: -255, b: 140 },
  spawns: [[-150, 0], [130, 16], [-95, 0], [78, 16]],
  respawn: [-100, -150],
  platforms: [
    { id: 'left', ...LEFT, type: 'solid' },
    { id: 'right', ...RIGHT, type: 'solid' },
    { id: 'tower', ...TOWER, type: 'pass' },
    { id: 'hvac', ...HVAC, type: 'pass' },
    {
      id: 'gondola', x: GOND.cl - GOND.w / 2, y: GOND.y, w: GOND.w, type: 'pass',
      move: (f) => [Math.round(gondolaCentre(f) - GOND.w / 2), GOND.y],
    },
  ],

  init(world) { world.stageData.rooftops = {}; },

  draw(world, R, z) {
    if (z !== 'back') return;
    const fr = world.frame;
    // Steam from roof vents: soft puffs rising and fanning out with the wind.
    for (let v = 0; v < VENTS.length; v++) {
      const [vx, vy] = VENTS[v];
      for (let i = 0; i < 7; i++) {
        const ph = ((fr * 0.55 + i * 23 + v * 41) % 160) / 160;
        const px = vx - ph * 16 + Math.sin(ph * 7 + i) * 2.5, py = vy - ph * 46;
        const s = 2 + Math.round(ph * 5), a = 0.32 * (1 - ph) * Math.min(1, ph * 6);
        R.rect(px - s / 2, py - s / 2, s, s, '#b9b2e4', a);
        R.rect(px - s / 2 + 1, py - s / 2 - 1, Math.max(1, s - 2), s + 2, '#b9b2e4', a * 0.7);
      }
    }
    // Gondola rig: trolley on the cable, two hanger ropes down to the cradle.
    const g = world.stage.platforms.find((p) => p.id === 'gondola');
    if (g) {
      const cx = g.x + g.w / 2, ty = cableY(cx);
      R.line(g.x + 4, g.y - 14, cx - 4, ty + 4, '#0e0b22', 1);
      R.line(g.x + g.w - 5, g.y - 14, cx + 3, ty + 4, '#0e0b22', 1);
      R.line(g.x + 5, g.y - 14, cx - 3, ty + 4, '#5d5c8e', 1, 0.55);
      R.sprite('trolley', Math.round(cx) - 7, Math.round(ty) - 4);
    }
    // Aviation beacons on the water tower finial and the cable mast.
    for (const [bx, by, off] of BEACONS) {
      const on = ((fr + off) % 96) < 40;
      if (on) { R.rect(bx - 3, by - 3, 7, 7, C.red, 0.18); R.rect(bx - 1, by - 1, 3, 3, C.red, 0.9); R.rect(bx, by - 1, 1, 1, '#ffd0d4'); }
    }
    // Rain splashes on the roof tops (deterministic crowns).
    for (let i = 0; i < 10; i++) {
      const cyc = (fr + i * 13) % 26;
      if (cyc > 6) continue;
      const k = Math.floor((fr + i * 13) / 26) * 10 + i;
      const h = ((k * 2654435761) >>> 0) / 4294967296;
      const onLeft = i % 2 === 0;
      const x = onLeft ? LEFT.x + 4 + h * (LEFT.w - 8) : RIGHT.x + 4 + h * (RIGHT.w - 8);
      const y = onLeft ? LEFT.y : RIGHT.y;
      const a = 0.75 * (1 - cyc / 7);
      if (cyc < 3) R.rect(x, y - 1, 1, 1, '#d6d2ff', a);
      else { R.rect(x - 2, y - 2, 1, 1, '#c6c1f0', a); R.rect(x + 2, y - 2, 1, 1, '#c6c1f0', a); R.rect(x - 1, y - 1, 3, 1, '#9e98d8', a * 0.6); }
    }
  },

  art(A) {
    const { hex, rnd, noise, fbm, mix } = A;
    const layers = [];
    const H = (c) => hex(c);

    // A buffer with horizontal wrap for repeatX layers.
    const wrapBuf = (w, h) => {
      const b = A.buf(w, h);
      b.ws = (x, y, c) => { x = ((x % w) + w) % w; b.set(x, y, c); };
      b.wr = (x, y, ww, hh, c) => { for (let yy = y; yy < y + hh; yy++) for (let xx = x; xx < x + ww; xx++) b.ws(xx, yy, c); };
      b.wg = (x, y) => b.get(((x % w) + w) % w, y);
      return b;
    };

    // NOTE: the browser renderer hands layerPlacement() canvases (no .w), so
    // repeatX layers never draw in-game. Work around it: static layers are
    // simply wide enough for the clamped camera; drifting ones use a doubled
    // tile scrolled by offset() modulo the tile width.
    const drifting = (tile, x, y, parallax, speed, extra = {}) => {
      const b = A.buf(tile.w * 2, tile.h);
      b.blit(tile, 0, 0); b.blit(tile, tile.w, 0);
      return { buf: b, x, y, parallax, offset: (w) => [(w.frame * speed) % tile.w - tile.w, 0], ...extra };
    };

    // Lit-from-below cloud: shadowy top, city-glow underside.
    const litCloud = (b, cx, cy, w, h, cols) => {
      const [top, mid, lit, rim] = cols.map(H);
      const lumps = Math.max(3, Math.round(w / 10));
      const parts = [];
      for (let i = 0; i < lumps; i++) {
        const t = i / (lumps - 1);
        const r = (h * 0.35 + rnd() * h * 0.35) * (0.5 + 0.5 * Math.sin(t * Math.PI));
        parts.push([cx - w / 2 + t * w, cy - r * 0.4, r]);
      }
      const tmp = A.buf(b.w, b.h);
      for (const [px, py, r] of parts) tmp.ellipse(px, py, r * 1.3, r * 0.8, mid);
      const base = Math.round(cy + h * 0.18);
      for (let y = base; y < b.h; y++) for (let x = Math.floor(cx - w); x < cx + w; x++) tmp.set(x, y, 0);
      for (let y = 0; y < tmp.h; y++) for (let x = Math.max(0, Math.floor(cx - w - 4)); x < Math.min(tmp.w, cx + w + 4); x++) {
        if (!(tmp.get(x, y) >>> 24)) continue;
        const up = tmp.get(x, y - 2) >>> 24, dn1 = tmp.get(x, y + 1) >>> 24, dn3 = tmp.get(x, y + 3) >>> 24;
        let c = mid;
        if (!dn1) c = rim; else if (!dn3) c = lit;
        else if (!up && A.bayer(x, y) < 0.6) c = top;
        b.ws ? b.ws(x, y, c) : b.set(x, y, c);
      }
    };

    // ------------------------------------------------------------- 1. sky
    const sky = A.sky(640, 360, [
      [0, C.night0], [0.32, C.night1], [0.58, C.night2], [0.78, C.night3], [0.92, C.glow], [1, C.glow2],
    ]);
    A.stars(sky, 34, rnd, ['#8f88c8', '#c9c4f0', '#6d66a8'], 150);
    // hazy moon high on the right, half lost in cloud
    A.glow(sky, 250, 20, 40, '#2c2463', 0.9);
    A.glow(sky, 250, 20, 24, '#3e3478', 0.8);
    sky.ellipse(250, 20, 11, 11, H('#c8c0ea'));
    sky.ellipse(252, 18, 9, 9, H('#e4defa'));
    for (const [mx, my, r] of [[246, 22, 2], [254, 16, 1.5], [249, 15, 1]]) sky.ellipse(mx, my, r, r, H('#b3abde'));
    layers.push({ buf: sky, x: -320, y: -180, parallax: 0 });

    // ------------------------------------------------ 2. high cloud wrack
    const hiCl = wrapBuf(960, 120);
    for (let i = 0; i < 11; i++) {
      const w = 70 + rnd() * 120;
      litCloud(hiCl, rnd() * 960, 30 + rnd() * 70, w, w * 0.28, ['#1a1544', '#241c55', '#3a2668', '#4e2c72']);
    }
    layers.push(drifting(hiCl, -480, -190, 0.04, 0.035));

    // -------------------------------------------------- 3. far skyline
    const FW = 960, FH = 390, FY = -205;
    const far = wrapBuf(FW, FH);
    const beaconFrames = [0, 1, 2, 3].map(() => wrapBuf(FW, FH));
    const farTops = [];
    {
      let x = 0;
      while (x < FW) {
        const w = 18 + Math.floor(rnd() * 46);
        const tall = rnd() < 0.18;
        const top = Math.round(tall ? 40 + rnd() * 40 : 95 + rnd() * 70);
        farTops.push([x, w, top, tall]);
        x += w - Math.floor(rnd() * 8);
      }
      for (const [x, w, top, tall] of farTops) {
        const body = H(tall ? C.far1 : C.far0);
        far.wr(x, top, w, FH - top, body);
        far.wr(x + w - 2, top, 2, FH - top, H(C.mid1));             // shade side
        // crowns: setbacks, spires, flat tops with tanks
        if (tall) {
          far.wr(x + 3, top - 6, w - 6, 6, body);
          far.wr(x + Math.floor(w / 2) - 1, top - 22, 2, 16, body);
          far.wr(x + Math.floor(w / 2), top - 34, 1, 12, body);
          for (let f = 0; f < 4; f++) {
            const bf = beaconFrames[f];
            const ph = (x * 7) % 4;
            if ((f + ph) % 4 < 2) { bf.ws(x + Math.floor(w / 2), top - 35, H(C.red)); bf.ws(x + Math.floor(w / 2) - 1, top - 35, H('#a02a40')); bf.ws(x + Math.floor(w / 2) + 1, top - 35, H('#a02a40')); }
          }
        } else if (rnd() < 0.4) {
          far.wr(x + 4, top - 7, 6, 7, body); far.wr(x + 5, top - 9, 4, 2, body);
        } else if (rnd() < 0.4) {
          far.wr(x + w - 9, top - 12, 1, 12, body);
          for (let f = 0; f < 4; f++) if ((f + x) % 4 === 1) beaconFrames[f].ws(x + w - 9, top - 13, H(C.red));
        }
        // tiny lit windows: 1px, 3px pitch
        const lit = 0.12 + rnd() * 0.25;
        for (let yy = top + 4; yy < FH - 4; yy += 3) for (let xx = x + 2; xx < x + w - 3; xx += 2 + (tall ? 1 : 0)) {
          const n = noise(xx * 0.3, yy * 0.11, 31);
          if (rnd() < lit * (n > 0.55 ? 2.2 : 0.7)) far.ws(xx, yy, H(rnd() < 0.7 ? C.farSod : C.farLit));
        }
      }
      // city glow haze rising from the streets (bottom of the layer)
      for (let y = FH - 170; y < FH; y++) {
        const t = (y - (FH - 170)) / 170;
        for (let x = 0; x < FW; x++) if (far.get(x, y) >>> 24 && t * 0.75 > A.bayer(x, y)) far.set(x, y, H(t > 0.65 ? '#3b2464' : '#2b2158'));
      }
    }
    layers.push({ buf: far, x: -480, y: FY, parallax: 0.12 });
    layers.push({ frames: beaconFrames, fps: 2, x: -480, y: FY, parallax: 0.12 });

    // -------------------------------------- 4. low cloud lit from below
    const loCl = wrapBuf(1100, 110);
    for (let i = 0; i < 9; i++) {
      const w = 90 + rnd() * 150;
      litCloud(loCl, rnd() * 1100, 40 + rnd() * 50, w, w * 0.22, ['#211a4f', '#2e2160', '#5c2a72', '#8e3a7e']);
    }
    layers.push(drifting(loCl, -550, -150, 0.18, 0.07, { alpha: 0.85 }));

    // ------------------------------------------------ 5. mid skyline
    const MW = 1100, MH = 400, MY = -215;
    const midB = wrapBuf(MW, MH);
    {
      let x = 6;
      while (x < MW) {
        const w = 36 + Math.floor(rnd() * 64);
        const top = Math.round(110 + rnd() * 110);
        const body = H(rnd() < 0.5 ? C.mid1 : C.mid2), shade = H(C.mid0);
        midB.wr(x, top, w, MH - top, body);
        midB.wr(x, top, w, 1, H('#3d3678'));                     // roof lip
        midB.wr(x + w - 3, top + 1, 3, MH - top, shade);
        // floors: 2x2 windows with a lit/dark pattern by floor
        const pitch = 4 + Math.floor(rnd() * 2), fh = 5;
        for (let yy = top + 5; yy < MH - 6; yy += fh) {
          const floorLit = rnd();
          for (let xx = x + 3; xx < x + w - 5; xx += pitch) {
            const r = rnd();
            let c = H(C.near0);
            if (r < floorLit * 0.5) c = H(r < 0.05 ? C.sod : r < 0.25 ? C.sodD : '#6e4038');
            else if (r > 0.97) c = H('#1d5a82');
            midB.wr(xx, yy, 2, 2, c);
          }
        }
        // roof furniture
        const r = rnd();
        if (r < 0.35) {                                          // little water tank
          const tx = x + 6 + Math.floor(rnd() * (w - 20));
          midB.wr(tx, top - 10, 10, 7, shade); midB.wr(tx - 1, top - 11, 12, 1, shade);
          midB.wr(tx + 4, top - 14, 2, 3, shade);
          midB.wr(tx + 1, top - 3, 1, 3, shade); midB.wr(tx + 8, top - 3, 1, 3, shade);
        } else if (r < 0.6) {                                    // antenna
          const ax = x + 4 + Math.floor(rnd() * (w - 8));
          midB.wr(ax, top - 18, 1, 18, shade);
          midB.wr(ax - 3, top - 14, 7, 1, shade); midB.wr(ax - 2, top - 10, 5, 1, shade);
        } else if (r < 0.75) {                                   // vertical neon blade
          const bx = x + 2 + Math.floor(rnd() * (w - 8)), bh = 26 + Math.floor(rnd() * 26), by = top + 6;
          const col = H(rnd() < 0.5 ? C.mag : C.cyan), dim = H(rnd() < 0.5 ? C.magD : C.cyanD);
          midB.wr(bx, by, 5, bh, H(C.near0));
          for (let k = 2; k < bh - 2; k += 4) midB.wr(bx + 1, by + k, 3, 2, (k / 4) % 3 === 1 ? dim : col);
        }
        x += w + Math.floor(rnd() * 10) - 2;
      }
      // ground-level glow
      for (let y = MH - 150; y < MH; y++) {
        const t = (y - (MH - 150)) / 150;
        for (let x = 0; x < MW; x++) {
          const c = midB.get(x, y);
          if (!(c >>> 24)) continue;
          if (t * 0.7 > A.bayer(x + 1, y) && c !== H(C.sod) && c !== H(C.sodL)) midB.set(x, y, H(t > 0.6 ? '#3a2266' : '#2a1f58'));
        }
      }
    }
    layers.push({ buf: midB, x: -550, y: MY, parallax: 0.3 });

    // ------------------------------------------- 6. elevated train line
    const VW_ = 1000, VY = 12;
    const via = wrapBuf(VW_, 120);
    {
      const deck = H('#1c1842'), deck2 = H('#2c2660'), lite = H('#4a4290');
      via.wr(0, 10, VW_, 6, deck);
      via.wr(0, 10, VW_, 1, lite);
      via.wr(0, 15, VW_, 1, H(C.near0));
      for (let x = 0; x < VW_; x += 4) via.ws(x, 12, deck2);                 // rail ties
      for (let x = 0; x < VW_; x += 125) {                                  // trestle piers
        via.wr(x, 16, 6, 104, deck);
        via.wr(x + 5, 16, 1, 104, H(C.near0));
        for (let y = 20; y < 120; y += 16) { via.line ? 0 : 0; for (let k = 0; k < 16; k++) { via.ws(x - 10 + k, y + k, deck); via.ws(x + 16 - k, y + k, deck); } }
      }
      for (let x = 0; x < VW_; x += 9) { via.ws(x, 8, H('#2a2458')); via.ws(x, 9, H('#2a2458')); }  // catenary poles
      via.wr(0, 6, VW_, 1, H('#26214f'));
    }
    layers.push({ buf: via, x: -500, y: VY, parallax: 0.36 });
    // the train itself (one car buffer per direction)
    const train = A.buf(TRAIN_LEN, 16);
    {
      const body = H('#3b3670'), hi = H('#6a63aa'), lo = H('#221d4c'), win = H(C.sodL), win2 = H(C.sod);
      for (let c = 0; c < 3; c++) {
        const x0 = c * 79, w = 76;
        train.rect(x0, 2, w, 11, body);
        train.rect(x0 + 1, 1, w - 2, 1, hi);
        train.rect(x0, 12, w, 1, lo);
        train.rect(x0 + 2, 13, 6, 2, H(C.ink)); train.rect(x0 + w - 8, 13, 6, 2, H(C.ink));
        for (let k = 0; k < 8; k++) {
          const wx = x0 + 5 + k * 9;
          train.rect(wx, 4, 6, 4, k % 3 === 2 ? win2 : win);
          if (rnd() < 0.4) train.rect(wx + 2, 6, 2, 2, H('#6b3a3a'));    // passenger silhouettes
        }
        train.rect(x0, 9, w, 1, H(C.mag));                               // livery stripe
        if (c < 2) train.rect(x0 + w, 5, 3, 5, lo);
      }
      train.rect(TRAIN_LEN - 3, 3, 3, 9, body);
      train.rect(TRAIN_LEN - 2, 9, 2, 2, H(C.cyanL));                    // headlight
      train.rect(0, 9, 2, 2, H(C.red));                                  // tail light
    }
    const trainL = A.buf(TRAIN_LEN, 16); trainL.blit(train, 0, 0, { flipX: true });
    const trainLayer = (buf, dir) => ({
      buf, x: 0, y: VY - 6, parallax: 0.36,
      visible: (w) => { const s = trainState(w.frame); return s.on && s.dir === dir; },
      offset: (w) => {
        const s = trainState(w.frame);
        const x = s.t * TRAIN_SPEED - 760;
        return [dir > 0 ? x : -x - TRAIN_LEN, 0];
      },
    });
    layers.push(trainLayer(train, 1), trainLayer(trainL, -1));

    // --------------------------------------------- 7. big neon sign
    // "LUMAKKA" in magenta tube letters, a cyan ring-and-bolt logo, a chaser
    // arrow underneath. Mounted on a lattice frame atop a mid-distance block.
    const SG = { w: 188, h: 92 };
    const STROKES = {
      L: [[[0, 0], [0, 14], [8, 14]]],
      U: [[[0, 0], [0, 11], [2, 14], [7, 14], [9, 11], [9, 0]]],
      M: [[[0, 14], [0, 0], [5, 8], [10, 0], [10, 14]]],
      A: [[[0, 14], [5, 0], [10, 14]], [[2, 9], [8, 9]]],
      K: [[[0, 0], [0, 14]], [[8, 0], [1, 8]], [[3, 6], [9, 14]]],
    };
    const WORD = 'LUMAKKA';
    const signFrame = (state) => {
      const b = A.buf(SG.w, SG.h);
      const tube = A.buf(SG.w, SG.h);
      // lattice frame & catwalk (behind the letters)
      const fr = H('#120f2c'), fr2 = H('#2a2458');
      for (const lx of [14, 60, 110, 160]) { b.rect(lx, 46, 2, 46, fr); b.rect(lx + 2, 46, 1, 46, fr2); }
      for (let x = 10; x < 176; x += 10) for (let k = 0; k < 10; k++) { b.set(x + k, 58 + k, fr); b.set(x + 10 - k, 58 + k, fr); }
      b.rect(8, 56, 172, 2, fr); b.rect(8, 68, 172, 2, fr); b.rect(8, 56, 172, 1, fr2);
      b.rect(6, 6, 176, 42, H('#0d0b22'));
      b.rect(6, 6, 176, 1, fr2); b.rect(6, 47, 176, 1, fr2);
      // logo: ring + bolt
      const lc = state.logo ? H(C.cyan) : H('#1d3e5a');
      tube.ring(26, 26, 13, lc); tube.ring(26, 26, 12, lc);
      tube.line(29, 15, 21, 27, lc, 2); tube.line(21, 27, 31, 25, lc, 2); tube.line(31, 25, 23, 37, lc, 2);
      // letters
      let x = 46;
      for (let i = 0; i < WORD.length; i++) {
        const ch = WORD[i];
        const on = state.letters[i];
        const col = H(on === 2 ? C.magL : on ? C.mag : '#4a1f4a');
        for (const s of STROKES[ch]) for (let k = 0; k + 1 < s.length; k++) tube.line(x + s[k][0], 13 + s[k][1] * 1.3, x + s[k + 1][0], 13 + s[k + 1][1] * 1.3, col, 2);
        x += ch === 'M' ? 16 : 14;
      }
      // chaser arrow (bulbs) under the word
      for (let k = 0; k < 15; k++) {
        const bx = 50 + k * 8, lit = (k + state.chase) % 3 === 0;
        tube.rect(bx, 41, 2, 2, lit ? H(C.sodL) : H('#5a3a2a'));
      }
      tube.rect(170, 40, 2, 4, H(C.sodD)); tube.rect(172, 41, 2, 2, H(state.chase % 3 === 0 ? C.sodL : '#5a3a2a'));
      // glow halo by dilation of lit tube pixels
      let mask = new Uint8Array(SG.w * SG.h);
      const colAt = new Uint32Array(SG.w * SG.h);
      for (let i = 0; i < tube.px.length; i++) {
        const c = tube.px[i];
        if (!(c >>> 24)) continue;
        const dim = c === H('#4a1f4a') || c === H('#1d3e5a') || c === H('#5a3a2a');
        if (!dim) { mask[i] = 1; colAt[i] = c; }
      }
      for (let it = 2; it <= 5; it++) {
        const next = mask.slice();
        for (let y = 1; y < SG.h - 1; y++) for (let xx = 1; xx < SG.w - 1; xx++) {
          const i = y * SG.w + xx;
          if (mask[i]) continue;
          const n = mask[i - 1] ? i - 1 : mask[i + 1] ? i + 1 : mask[i - SG.w] ? i - SG.w : mask[i + SG.w] ? i + SG.w : -1;
          if (n >= 0) { next[i] = it; colAt[i] = colAt[n]; }
        }
        mask = next;
      }
      for (let y = 0; y < SG.h; y++) for (let xx = 0; xx < SG.w; xx++) {
        const i = y * SG.w + xx, m = mask[i];
        if (m < 2) continue;
        const s = (6 - m) / 6;
        if (s * 0.55 > A.bayer(xx, y)) b.set(xx, y, mix(H('#0d0b22'), colAt[i], 0.45));
      }
      b.blit(tube, 0, 0);
      // a white-hot core on lit tubes
      for (let i = 0; i < tube.px.length; i++) {
        const c = tube.px[i];
        if (c === H(C.mag) && (i % 3 === 0)) b.px[i] = H(C.magL);
        if (c === H(C.cyan) && (i % 3 === 0)) b.px[i] = H(C.cyanL);
      }
      return b;
    };
    const signFrames = [];
    for (let f = 0; f < 12; f++) {
      const letters = WORD.split('').map(() => 1);
      if (f === 5 || f === 7) letters[4] = 0;          // a tired K stutters
      if (f === 6) letters[4] = 2;
      if (f === 10) letters.fill(2);                   // surge
      if (f === 11) { letters.fill(1); letters[1] = 0; }
      signFrames.push(signFrame({ letters, logo: f !== 8, chase: f % 3 }));
    }
    // the dark tower the sign stands on (same depth as the sign)
    {
      const tw = 168, th = 250, t = A.buf(tw, th);
      t.rect(0, 0, tw, th, H('#151231'));
      t.rect(0, 0, tw, 2, H('#2c2662')); t.rect(tw - 5, 2, 5, th, H('#100d27'));
      t.rect(0, 2, tw, 1, H(C.ink));
      for (let yy = 10; yy < th; yy += 9) for (let xx = 6; xx < tw - 10; xx += 7) {
        const r = rnd();
        t.rect(xx, yy, 3, 4, H(r < 0.16 ? '#6e4038' : r < 0.2 ? C.sodD : r > 0.97 ? '#1d5a82' : '#0f0c25'));
      }
      for (let yy = 4; yy < th; yy += 18) t.rect(0, yy, tw - 5, 1, H('#1c1840'));
      A.shadeBelow(t, 0, 90, tw, th - 90, C.ink, 0, 0.8);
      layers.push({ buf: t, x: 74, y: -122, parallax: 0.5 });
    }
    layers.push({ frames: signFrames, fps: 6, x: 64, y: -214, parallax: 0.5 });

    // ------------------------------------- 8. near blocks across the street
    const NW = 1200, NH = 200, NY = 30;
    const near = wrapBuf(NW, NH);
    {
      let x = 0;
      while (x < NW) {
        const w = 70 + Math.floor(rnd() * 90);
        const top = Math.round(20 + rnd() * 60);
        near.wr(x, top, w, NH - top, H(C.near1));
        near.wr(x, top, w, 2, H('#2b2560'));
        near.wr(x, top + 2, w, 1, H(C.near0));
        near.wr(x + w - 4, top + 3, 4, NH - top, H(C.near0));
        // window grid 3x4, with interiors
        for (let yy = top + 8; yy < NH - 6; yy += 11) for (let xx = x + 5; xx < x + w - 8; xx += 8) {
          const r = rnd();
          if (r < 0.32) {
            near.wr(xx, yy, 4, 5, H(r < 0.07 ? C.sod : C.sodD));
            near.wr(xx, yy + 4, 4, 1, H('#6e4038'));
            if (r < 0.15) near.wr(xx + 1, yy + 2, 2, 2, H('#5a2c3c'));
          } else if (r > 0.95) {
            near.wr(xx, yy, 4, 5, H(C.cyanD)); near.ws(xx + 1, yy + 1, H(C.cyan));
          } else {
            near.wr(xx, yy, 4, 5, H('#0d0b22')); near.ws(xx + 3, yy, H('#2b2560'));
          }
        }
        // fire escape zigzag on some façades
        if (rnd() < 0.4) {
          const fx = x + 10 + Math.floor(rnd() * (w - 40));
          for (let yy = top + 16; yy < NH - 10; yy += 22) {
            near.wr(fx, yy, 26, 1, H('#2f2a64'));
            for (let k = 0; k < 20; k++) near.ws(fx + 2 + k, yy + 1 + Math.floor(k * 1.05), H('#08061a'));
            near.wr(fx, yy - 6, 1, 6, H('#08061a')); near.wr(fx + 25, yy - 6, 1, 6, H('#08061a'));
            near.wr(fx, yy - 6, 26, 1, H('#08061a'));
          }
        }
        // rooftop billboard / hotel blade sign
        const r = rnd();
        if (r < 0.3) {
          const bx = x + 8, bw = Math.min(46, w - 16);
          near.wr(bx, top - 20, bw, 14, H('#0d0b22'));
          near.wr(bx + 1, top - 19, bw - 2, 12, H(rnd() < 0.5 ? '#3b1d4f' : '#173250'));
          for (let k = 0; k < bw - 6; k += 3) near.wr(bx + 3 + k, top - 15, 2, 4, H(rnd() < 0.5 ? C.magD : C.cyanD));
          near.wr(bx + 4, top - 6, 1, 6, H(C.ink)); near.wr(bx + bw - 5, top - 6, 1, 6, H(C.ink));
        } else if (r < 0.55) {
          const bx = x + w - 14, col = rnd() < 0.5 ? C.cyan : C.mag;
          near.wr(bx, top + 8, 7, 40, H(C.ink));
          for (let k = 0; k < 5; k++) { near.wr(bx + 2, top + 11 + k * 7, 3, 4, H(col)); near.ws(bx + 3, top + 12 + k * 7, H('#ffffff')); }
        }
        x += w + Math.floor(rnd() * 8);
      }
      for (let y = 50; y < NH; y++) {
        const t = (y - 50) / (NH - 50);
        for (let x = 0; x < NW; x++) if (near.get(x, y) >>> 24 && t * 0.9 > A.bayer(x, y)) near.set(x, y, H(C.near0));
      }
    }
    layers.push({ buf: near, x: -600, y: NY, parallax: 0.58 });

    // ------------------------------------------------- 9. the playfield
    const OX = -300, OY = -40, PW = 560, PH = 300;   // buffer origin in world space
    const pf = A.buf(PW, PH);
    const bx = (x) => x - OX, by = (y) => y - OY;
    // alley between the roofs: a dark back wall far behind
    {
      const ax = bx(LEFT.x + LEFT.w), aw = RIGHT.x - (LEFT.x + LEFT.w), ay = by(52);
      for (let y = ay; y < PH; y++) for (let x = ax; x < ax + aw; x++) {
        const row = (y - ay) % 5 === 0, col = ((x + (Math.floor((y - ay) / 5) % 2) * 4) % 9) === 0;
        let c = row || col ? '#130f2e' : '#1b1640';
        if (fbm(x * 0.2, y * 0.1, 7, 2) > 0.62) c = '#211b4c';
        pf.set(x, y, H(c));
      }
      pf.rect(ax, ay - 3, aw, 3, H('#2a2458')); pf.rect(ax, ay - 3, aw, 1, H('#4a4290')); pf.rect(ax, ay, aw, 1, H(C.ink));
      pf.rect(ax + 50, ay - 9, 1, 6, H('#2a2458')); pf.rect(ax + 47, ay - 9, 7, 1, H('#2a2458'));
      // one lit alley window and an exit lamp
      pf.rect(ax + 40, ay + 22, 9, 12, H('#130f2e'));
      pf.rect(ax + 41, ay + 23, 7, 10, H(C.sodD)); pf.rect(ax + 41, ay + 23, 7, 4, H(C.sod));
      pf.rect(ax + 43, ay + 26, 2, 7, H('#4a2430'));
      pf.rect(ax + 12, ay + 46, 5, 3, H('#1f8f6a')); pf.set(ax + 14, ay + 47, H('#9fffd0'));
      A.glow(pf, ax + 14, ay + 48, 7, '#1f6a5a', 0.5);
      // fire escape on the back wall
      const fe = H('#0a0820'), fe2 = H('#2e2862');
      for (let k = 0; k < 4; k++) {
        const yy = ay + 14 + k * 24;
        pf.rect(ax + 6, yy, 30, 1, fe2); pf.rect(ax + 6, yy + 1, 30, 1, fe);
        pf.rect(ax + 6, yy - 7, 30, 1, fe); pf.rect(ax + 6, yy - 7, 1, 7, fe); pf.rect(ax + 35, yy - 7, 1, 7, fe);
        for (let j = 9; j < 34; j += 3) pf.rect(ax + j, yy - 6, 1, 6, fe);
        const dir = k % 2 ? 1 : -1;
        for (let s = 0; s < 22; s++) pf.set(dir > 0 ? ax + 9 + s : ax + 33 - s, yy + 2 + s, fe);
      }
      // falling into darkness
      A.shadeBelow(pf, ax, ay + 40, aw, 80, C.ink, 0, 1);
      pf.rect(ax, ay + 120, aw, PH - ay - 120, H(C.ink));
    }

    // façade helper: darken with depth
    const deepen = (x, y, w, h) => {
      A.shadeBelow(pf, x, y, w, h, '#14112e', 0, 0.9);
      A.shadeBelow(pf, x, y + Math.floor(h * 0.55), w, Math.ceil(h * 0.45), C.ink, 0, 1);
    };

    // ---- LEFT: brick art-deco block
    {
      const x0 = bx(LEFT.x), y0 = by(LEFT.y), w = LEFT.w;
      // roof deck + coping
      pf.rect(x0, y0, w, 1, H(C.wet));
      pf.rect(x0, y0 + 1, w, 3, H(C.tar1));
      for (let x = x0; x < x0 + w; x++) if (rnd() < 0.25) pf.set(x, y0 + 1 + Math.floor(rnd() * 3), H(C.tar0));
      pf.rect(x0, y0 + 4, w, 5, H(C.conc1));
      pf.rect(x0, y0 + 4, w, 1, H(C.conc2));
      pf.rect(x0, y0 + 8, w, 1, H(C.conc0));
      for (let x = x0 + 14; x < x0 + w; x += 18) pf.rect(x, y0 + 4, 1, 5, H(C.conc0));     // coping joints
      pf.rect(x0, y0 + 9, w, 1, H(C.ink));
      // deco frieze: fluted band with chevrons
      pf.rect(x0, y0 + 10, w, 7, H(C.brick2));
      for (let x = x0 + 2; x < x0 + w - 2; x += 4) { pf.rect(x, y0 + 11, 1, 5, H(C.brick0)); pf.set(x + 1, y0 + 11, H(C.conc1)); }
      for (let x = x0 + 8; x < x0 + w - 8; x += 24) { for (let k = 0; k < 4; k++) { pf.set(x + k, y0 + 12 + k, H(C.sod)); pf.set(x + 7 - k, y0 + 12 + k, H(C.sod)); } }
      pf.rect(x0, y0 + 17, w, 1, H(C.mortar));
      // brick
      A.blockFill(pf, x0, y0 + 18, w, PH - y0 - 18, 'brick', [C.brick1, C.brick0, C.brick2, C.mortar], rnd);
      // pilasters
      for (const px of [x0, x0 + w - 8, x0 + 80]) {
        pf.rect(px, y0 + 18, 8, PH - y0 - 18, H(C.brick2));
        pf.rect(px, y0 + 18, 1, PH - y0 - 18, H(C.conc1));
        pf.rect(px + 7, y0 + 18, 1, PH - y0 - 18, H(C.brick0));
        for (let yy = y0 + 22; yy < PH; yy += 7) pf.rect(px + 1, yy, 6, 1, H(C.brick1));
      }
      // windows: 3 floors visible before the dark swallows them
      const win = (wx, wy, kind) => {
        pf.rect(wx - 1, wy - 2, 14, 2, H(C.conc0));                  // lintel
        pf.rect(wx - 1, wy - 2, 14, 1, H(C.conc1));
        pf.rect(wx, wy, 12, 16, H(C.ink));
        const ix = wx + 1, iy = wy + 1, iw = 10, ih = 14;
        if (kind === 'lit' || kind === 'tv') {
          pf.ditherGradient(ix, iy, iw, ih, [[0, kind === 'tv' ? '#3a6fb0' : C.sodL], [1, kind === 'tv' ? '#1d2f6a' : C.sod]]);
          if (kind === 'lit') { pf.rect(ix, iy, 3, ih, H(C.sodD)); pf.rect(ix + 1, iy + 1, 1, ih - 2, H('#c87a3a')); } // curtain
          if (rnd() < 0.6) { const sx = ix + 4 + Math.floor(rnd() * 3); pf.rect(sx, iy + 6, 3, 8, H('#4a2235')); pf.rect(sx, iy + 4, 3, 3, H('#4a2235')); } // someone home
          else { pf.rect(ix + 6, iy + 9, 3, 5, H('#5a3a2a')); pf.rect(ix + 5, iy + 6, 5, 3, H('#3d6a3a')); }        // plant
        } else {
          pf.ditherGradient(ix, iy, iw, ih, [[0, C.glass], [1, '#141238']]);
          for (let k = 0; k < 6; k++) pf.set(ix + 2 + k, iy + 8 - k, H(kind === 'mag' ? C.magD : C.cyanD)); // neon reflection
          for (let k = 0; k < 3; k++) pf.set(ix + 5 + k, iy + 12 - k, H(kind === 'mag' ? C.magD : C.cyanD));
        }
        pf.rect(ix + Math.floor(iw / 2), iy, 1, ih, H(C.ink));       // mullion
        pf.rect(ix, iy + 6, iw, 1, H(C.ink));
        pf.rect(wx - 2, wy + 16, 16, 2, H(C.conc1)); pf.rect(wx - 2, wy + 17, 16, 1, H(C.conc0)); // sill
      };
      const kinds = ['lit', 'mag', 'lit', 'cyan', 'tv', 'mag', 'lit', 'cyan', 'lit', 'lit', 'mag', 'cyan'];
      let k = 0;
      for (let fl = 0; fl < 4; fl++) for (const wx of [x0 + 14, x0 + 34, x0 + 54, x0 + 94, x0 + 114, x0 + 134]) {
        const wy = y0 + 30 + fl * 30;
        win(wx, wy, kinds[(k++ * 5 + fl) % kinds.length]);
      }
      // AC box hanging under one window, drainpipe down the outer edge
      pf.rect(x0 + 116, y0 + 66, 9, 6, H(C.steel1)); pf.rect(x0 + 116, y0 + 66, 9, 1, H(C.steel2)); pf.rect(x0 + 117, y0 + 68, 7, 1, H(C.steel0)); pf.rect(x0 + 117, y0 + 70, 7, 1, H(C.steel0));
      pf.rect(x0 + 2, y0 + 10, 3, PH - y0, H(C.steel0)); pf.rect(x0 + 2, y0 + 10, 1, PH - y0, H(C.steel1));
      for (let yy = y0 + 20; yy < PH; yy += 22) pf.rect(x0 + 1, yy, 5, 2, H(C.steel1));
      // neon rim light on the inner (alley) wall edge
      pf.rect(x0 + w - 1, y0 + 9, 1, 120, H(C.cyanD));
      for (let yy = y0 + 9; yy < y0 + 129; yy++) if (A.bayer(x0 + w - 2, yy) < 0.35 * (1 - (yy - y0) / 120)) pf.set(x0 + w - 2, yy, H(C.cyanD));
      deepen(x0, y0 + 60, w, PH - y0 - 60);
    }

    // ---- RIGHT: concrete office block with ribbon windows
    {
      const x0 = bx(RIGHT.x), y0 = by(RIGHT.y), w = RIGHT.w;
      pf.rect(x0, y0, w, 1, H(C.wet));
      pf.rect(x0, y0 + 1, w, 3, H(C.tar1));
      for (let x = x0; x < x0 + w; x++) if (rnd() < 0.25) pf.set(x, y0 + 1 + Math.floor(rnd() * 3), H(C.tar0));
      // metal flashing cap
      pf.rect(x0, y0 + 4, w, 4, H(C.steel1));
      pf.rect(x0, y0 + 4, w, 1, H(C.steel2));
      pf.rect(x0, y0 + 7, w, 1, H(C.steel0));
      for (let x = x0 + 10; x < x0 + w; x += 20) pf.set(x, y0 + 5, H(C.steel2));
      pf.rect(x0, y0 + 8, w, 1, H(C.ink));
      // concrete spandrels and glass ribbons
      const cc0 = H('#3e3a78'), cc1 = H('#4d488c'), cc2 = H('#5e58a0');
      pf.rect(x0, y0 + 9, w, PH - y0 - 9, cc1);
      for (let y = y0 + 9; y < PH; y++) for (let x = x0; x < x0 + w; x++) {
        const n = fbm(x * 0.08, y * 0.3, 17, 2);
        if (n > 0.62) pf.set(x, y, cc2); else if (n < 0.36) pf.set(x, y, cc0);
      }
      for (let fl = 0; fl < 6; fl++) {
        const ry = y0 + 18 + fl * 24;
        pf.rect(x0 + 3, ry - 1, w - 6, 1, H(C.ink));
        pf.ditherGradient(x0 + 3, ry, w - 6, 12, [[0, '#2d3f86'], [0.5, C.glass], [1, '#161340']]);
        // office bays
        for (let bay = 0; bay < 7; bay++) {
          const bxx = x0 + 3 + bay * 21;
          const r = ((fl * 7 + bay) * 37) % 11;
          if (r < 3) {
            pf.ditherGradient(bxx + 1, ry, 19, 12, [[0, r === 0 ? '#e6f6ff' : C.cyanL], [1, '#6fb8d8']]);
            pf.rect(bxx + 3, ry + 7, 6, 5, H('#2a4a7a'));                          // desk
            if (r === 1) pf.rect(bxx + 12, ry + 3, 3, 9, H('#22305a'));            // late worker
          } else if (r === 5) {
            pf.ditherGradient(bxx + 1, ry, 19, 12, [[0, C.sodL], [1, C.sod]]);
          } else {
            for (let k = 0; k < 7; k++) pf.set(bxx + 4 + k, ry + 9 - k, H(C.magD));   // magenta glare
          }
          pf.rect(bxx, ry, 1, 12, H('#171436'));
        }
        pf.rect(x0 + 3, ry + 12, w - 6, 1, H(cc2)); pf.rect(x0 + 3, ry + 13, w - 6, 1, H('#2a2660'));
      }
      // rain streaks staining the concrete under each sill
      for (let i = 0; i < 40; i++) {
        const sx = x0 + 3 + Math.floor(rnd() * (w - 6)), sy = y0 + 31 + Math.floor(rnd() * 5) * 24, l = 3 + Math.floor(rnd() * 7);
        pf.rect(sx, sy, 1, l, cc0);
      }
      // corner piers
      pf.rect(x0, y0 + 9, 3, PH, H('#5e58a0')); pf.rect(x0, y0 + 9, 1, PH, H(C.mag));
      pf.rect(x0 + w - 3, y0 + 9, 3, PH, H('#35316c'));
      // magenta rim light on the alley edge
      for (let yy = y0 + 9; yy < y0 + 120; yy++) if (A.bayer(x0 + 1, yy) < 0.5 * (1 - (yy - y0) / 110)) pf.set(x0 + 1, yy, H(C.magD));
      deepen(x0, y0 + 60, w, PH - y0 - 60);
    }
    layers.push({ buf: pf, x: OX, y: OY, parallax: 1 });

    // ------------------------------------------------ 10. roof props
    const PX = -240, PY = -190, PRW = 470, PRH = 210;
    const pr = A.buf(PRW, PRH);
    const qx = (x) => x - PX, qy = (y) => y - PY;
    // LEFT roof: stair bulkhead with a caged lamp, vent gooseneck, dish, antenna
    {
      const x = qx(-118), y = qy(0), w = 40, h = 32;
      pr.rect(x, y - h, w, h, H(C.brick1));
      A.blockFill(pr, x, y - h, w, h, 'brick', [C.brick1, C.brick0, C.brick2, C.mortar], rnd);
      pr.rect(x - 2, y - h - 3, w + 4, 3, H(C.conc1)); pr.rect(x - 2, y - h - 3, w + 4, 1, H(C.wet)); pr.rect(x - 2, y - h, w + 4, 1, H(C.ink));
      pr.rect(x + 22, y - 24, 12, 24, H('#211c48'));                            // door
      pr.rect(x + 23, y - 23, 10, 22, H('#3a3270')); pr.rect(x + 23, y - 23, 10, 1, H('#5a52a0'));
      pr.rect(x + 31, y - 12, 1, 2, H(C.sodL));
      pr.rect(x + 23, y - 20, 4, 5, H(C.sodD)); pr.rect(x + 24, y - 19, 2, 3, H(C.sod));   // wired glass
      pr.rect(x + 25, y - 28, 6, 3, H(C.steel0)); pr.set(x + 28, y - 27, H(C.sodL));
      A.glow(pr, x + 28, y - 26, 9, C.sodD, 0.55);
      pr.rect(x + 26, y - 27, 4, 1, H(C.sodL));
      // sticker / stencil on the wall
      pr.rect(x + 5, y - 22, 12, 7, H('#1d1940')); A.drawText(pr, 'R7', x + 6, y - 22, H(C.conc2));
      // satellite dish on the bulkhead
      const dx = x + 8, dy = y - h - 3;
      pr.rect(dx + 2, dy - 6, 1, 6, H(C.steel0));
      for (let k = 0; k < 9; k++) pr.rect(dx - 2 + k, dy - 10 + Math.round(Math.abs(k - 4) * 0.4) - Math.round(k * 0.5), 1, 3, H(k < 3 ? C.steel2 : C.steel1));
      pr.line(dx + 2, dy - 9, dx + 6, dy - 14, H(C.steel0));
      // TV antenna mast
      const ax = x + 34;
      pr.rect(ax, dy - 34, 1, 34, H(C.steel0));
      for (let k = 0; k < 4; k++) pr.rect(ax - 7 + k, dy - 32 + k * 6, 15 - k * 2, 1, H(C.steel1));
    }
    {
      // gooseneck vent at x -62 and a short stack at the far left
      const gx = qx(-64), gy = qy(0);
      pr.rect(gx, gy - 14, 5, 14, H(C.steel1)); pr.rect(gx, gy - 14, 1, 14, H(C.steel2)); pr.rect(gx + 4, gy - 14, 1, 14, H(C.steel0));
      pr.rect(gx - 4, gy - 19, 9, 5, H(C.steel1)); pr.rect(gx - 4, gy - 19, 9, 1, H(C.steel2)); pr.rect(gx - 4, gy - 15, 3, 2, H(C.ink));
      const sx = qx(-199), sy = qy(0);
      pr.rect(sx, sy - 12, 6, 12, H(C.steel1)); pr.rect(sx, sy - 12, 1, 12, H(C.steel2)); pr.rect(sx - 1, sy - 14, 8, 2, H(C.steel0));
      pr.rect(sx, sy - 6, 6, 1, H(C.steel0));
    }
    // RIGHT roof: skylight, exhaust stack, lattice mast (cable anchor)
    {
      const sx = qx(46), sy = qy(16);
      pr.poly([[sx, sy], [sx + 14, sy - 10], [sx + 28, sy]], H('#1d2a5c'));
      for (let k = 0; k < 14; k++) pr.set(sx + k, sy - Math.round(k * 10 / 14), H(C.steel2));
      for (let k = 0; k < 14; k++) pr.set(sx + 14 + k, sy - 10 + Math.round(k * 10 / 14), H(C.steel0));
      pr.rect(sx + 13, sy - 9, 2, 9, H(C.cyanD)); pr.set(sx + 7, sy - 3, H(C.cyan)); pr.set(sx + 20, sy - 2, H(C.cyan));
      pr.rect(sx - 1, sy - 1, 30, 1, H(C.steel1));
      const ex = qx(91), ey = qy(16);
      pr.rect(ex, ey - 28, 7, 28, H(C.steel1)); pr.rect(ex, ey - 28, 1, 28, H(C.steel2)); pr.rect(ex + 6, ey - 28, 1, 28, H(C.steel0));
      pr.rect(ex - 1, ey - 30, 9, 2, H(C.steel0)); pr.rect(ex - 1, ey - 14, 9, 1, H(C.steel0)); pr.rect(ex - 1, ey - 22, 9, 1, H(C.steel0));
      // mast
      const mx = qx(178), mb = qy(16), mt = qy(-172);
      for (let y = mt; y < mb; y++) {
        const t = (y - mt) / (mb - mt), half = 1 + Math.round(t * 4);
        pr.set(mx - half, y, H(C.steel1)); pr.set(mx + half, y, H(C.steel0));
        if ((y - mt) % 8 === 0) pr.rect(mx - half, y, half * 2 + 1, 1, H(C.steel0));
        const ph = (y - mt) % 8;
        if (ph) pr.set(mx - half + Math.round(ph / 8 * half * 2), y, H('#2a2a4c'));
      }
      pr.rect(mx - 1, mt - 4, 3, 4, H(C.steel1));
      pr.rect(mx - 7, mb - 2, 15, 2, H(C.steel0));
      // guy-wires
      pr.line(mx, mt + 10, mx - 24, mb - 1, H('#2b2a52'));
      pr.line(mx, mt + 40, mx - 40, mb - 1, H('#2b2a52'));
    }
    // overhead cable (static) from the tower finial to the mast
    for (let x = CABLE_A[0]; x <= CABLE_B[0]; x++) {
      const y = Math.round(cableY(x));
      pr.set(qx(x), qy(y), H('#11102a'));
      if (x % 3 === 0) pr.set(qx(x), qy(y) - 1, H('#4a4880'));
    }
    layers.push({ buf: pr, x: PX, y: PY, parallax: 1 });

    // Puddles on the roof decks (animated rain rings).
    const puddleSpots = [[-190, 0, 18], [-152, 0, 22], [-98, 0, 16], [-58, 0, 14], [50, 16, 16], [128, 16, 24], [168, 16, 12]];
    const PDX = -210, PDY = -4, PDW = 400, PDH = 24;
    const puddleBase = A.buf(PDW, PDH);
    for (const [px, py, w] of puddleSpots) {
      const x0 = px - PDX, y0 = py - PDY;
      for (let k = 0; k < w; k++) {
        const t = k / w;
        puddleBase.set(x0 + k, y0 + 1, H(t < 0.3 ? C.cyanD : t < 0.55 ? '#5a4fa8' : C.magD));
        puddleBase.set(x0 + k, y0 + 2, H(t < 0.2 ? '#1a2f6a' : t > 0.75 ? '#5a2068' : '#2f2a70'));
        if (k > 1 && k < w - 2) puddleBase.set(x0 + k, y0 + 3, H('#2a2560'));
      }
      puddleBase.set(x0 + Math.floor(w * 0.35), y0 + 1, H(C.cyanL));
      puddleBase.set(x0 + Math.floor(w * 0.7), y0 + 1, H(C.magL));
    }
    const puddleFrames = [];
    for (let f = 0; f < 6; f++) {
      const b = puddleBase.clone();
      for (const [px, py, w] of puddleSpots) {
        if (rnd() < 0.35) continue;
        const x0 = px - PDX + 2 + Math.floor(rnd() * (w - 4)), y0 = py - PDY + 2;
        b.set(x0, y0, H(C.wet)); b.set(x0 - 1, y0, H('#8f88d0')); b.set(x0 + 1, y0, H('#8f88d0'));
      }
      puddleFrames.push(b);
    }
    layers.push({ frames: puddleFrames, fps: 7, x: PDX, y: PDY, parallax: 1 });

    // ---------------------------------------------- water tower (tower)
    {
      const W = 84, Hh = 150, ox = TOWER.x - 7, oy = TOWER.y - 86;   // top-left in world
      const b = A.buf(W, Hh);
      const lx = (x) => x - ox, ly = (y) => y - oy;
      // legs & bracing (catwalk at y -66, roof at 0)
      const legs = [[-178, C.steel1], [-126, C.steel1], [-166, C.steel0], [-138, C.steel0]];
      for (const [x, c] of legs.slice(2)) b.rect(lx(x), ly(-63), 3, 63, H(c));
      for (const [x, c] of legs.slice(0, 2)) { b.rect(lx(x), ly(-63), 4, 63, H(c)); b.rect(lx(x), ly(-63), 1, 63, H(C.steel2)); }
      for (const yy of [-48, -24]) {
        b.line(lx(-176), ly(yy - 14), lx(-128), ly(yy + 10), H(C.steel0));
        b.line(lx(-128), ly(yy - 14), lx(-176), ly(yy + 10), H(C.steel0));
        b.rect(lx(-177), ly(yy - 14), 52, 1, H(C.steel1));
      }
      // ladder
      for (let y = -63; y < 0; y += 4) b.rect(lx(-124), ly(y), 4, 1, H(C.steel1));
      b.rect(lx(-124), ly(-63), 1, 63, H(C.steel0)); b.rect(lx(-121), ly(-63), 1, 63, H(C.steel0));
      // tank: wooden staves, steel hoops
      const tx0 = lx(-178), tw = 56, tTop = ly(-118), tBot = ly(-68);
      for (let x = 0; x < tw; x++) {
        const t = x / (tw - 1);
        const shade = t < 0.18 ? C.wood2 : t < 0.7 ? C.wood1 : C.wood0;
        for (let y = tTop; y < tBot; y++) b.set(tx0 + x, y, H(shade));
        if (x % 5 === 0) for (let y = tTop; y < tBot; y++) if (noise(x, y * 0.3, 4) > 0.3) b.set(tx0 + x, y, H(C.wood0));
      }
      for (const hy of [tTop + 6, tTop + 18, tTop + 31, tTop + 43]) {
        b.rect(tx0 - 1, hy, tw + 2, 2, H(C.steel0)); b.rect(tx0, hy, tw * 0.25, 1, H(C.steel2));
      }
      // wet sheen + rain streaks down the staves
      for (let i = 0; i < 18; i++) { const sx = tx0 + 2 + Math.floor(rnd() * (tw - 4)), sy = tTop + Math.floor(rnd() * 30); b.rect(sx, sy, 1, 4 + Math.floor(rnd() * 10), H(C.wood0)); }
      // conical roof
      const peakX = lx(-150), peakY = ly(-142);
      b.poly([[tx0 - 3, tTop + 1], [peakX, peakY], [tx0 + tw + 2, tTop + 1]], H(C.wood0));
      for (let y = peakY; y <= tTop; y++) {
        const t = (y - peakY) / (tTop - peakY);
        const half = Math.round(t * (tw / 2 + 3));
        b.set(peakX - half, y, H(C.wood2));
        for (let k = 1; k < half * 0.5; k++) if ((k + y) % 6 === 0) b.set(peakX - half + k, y, H(C.wood1));
      }
      b.rect(tx0 - 3, tTop, tw + 6, 1, H(C.wood2));
      b.rect(peakX, peakY - 6, 1, 6, H(C.steel1));
      // catwalk railing (behind fighters) and deck plank = the platform
      const cy = ly(TOWER.y), cx0 = lx(TOWER.x);
      b.rect(cx0, cy - 10, TOWER.w, 1, H(C.steel1));
      for (let x = 0; x < TOWER.w; x += 7) b.rect(cx0 + x, cy - 10, 1, 10, H(C.steel0));
      b.rect(cx0, cy - 5, TOWER.w, 1, H(C.steel0));
      b.rect(cx0, cy, TOWER.w, 4, H(C.steel1));
      b.rect(cx0, cy, TOWER.w, 1, H(C.wet));
      b.rect(cx0, cy + 3, TOWER.w, 1, H(C.steel0));
      for (let x = 3; x < TOWER.w; x += 6) b.set(cx0 + x, cy + 2, H(C.steel0));
      b.rect(cx0 + 6, cy + 4, 2, 2, H(C.steel0)); b.rect(cx0 + TOWER.w - 8, cy + 4, 2, 2, H(C.steel0));
      // stencilled number
      A.drawText(b, '14', tx0 + 22, tTop + 21, H('#c9a07a'));
      layers.push({ buf: b, x: ox, y: oy, parallax: 1, follow: 'tower' });
    }

    // --------------------------------------------- HVAC condenser (hvac)
    const fanFrames = [];
    {
      const ox = HVAC.x - 2, oy = HVAC.y;
      const b = A.buf(HVAC.w + 4, RIGHT.y - HVAC.y + 1);
      const lx = (x) => x - ox, ly = (y) => y - oy;
      const x0 = lx(HVAC.x), w = HVAC.w;
      // feet
      b.rect(x0 + 4, ly(10), 6, 6, H(C.steel0)); b.rect(x0 + w - 10, ly(10), 6, 6, H(C.steel0));
      b.rect(x0 + 2, ly(14), w - 4, 2, H('#22204a'));
      // cabinet
      b.rect(x0, ly(-36), w, 46, H(C.steel1));
      b.rect(x0, ly(-36), 1, 46, H(C.steel2)); b.rect(x0 + w - 1, ly(-36), 1, 46, H(C.steel0));
      b.rect(x0, ly(9), w, 1, H(C.steel0));
      // louvres on the left half
      for (let y = ly(-30); y < ly(6); y += 3) { b.rect(x0 + 4, y, 22, 1, H(C.steel0)); b.rect(x0 + 4, y + 1, 22, 1, H(C.steel2)); }
      // fan grille ring
      b.ellipse(x0 + 43, ly(-12), 12, 12, H('#1c1b3c'));
      b.ring(x0 + 43, ly(-12), 12, H(C.steel2)); b.ring(x0 + 43, ly(-12), 11, H(C.steel0));
      // warning label + service tag
      b.rect(x0 + 5, ly(-34), 10, 3, H(C.sod)); for (let k = 0; k < 10; k += 3) b.set(x0 + 5 + k, ly(-33), H(C.ink));
      b.rect(x0 + w - 12, ly(2), 8, 5, H('#d8d4f0')); b.rect(x0 + w - 11, ly(4), 6, 1, H(C.steel0));
      // top grate (the platform)
      b.rect(x0 - 2, 0, w + 4, 4, H(C.steel1));
      b.rect(x0 - 2, 0, w + 4, 1, H(C.wet));
      for (let x = 0; x < w + 4; x += 3) b.set(x0 - 2 + x, 2, H(C.steel0));
      b.rect(x0 - 2, 3, w + 4, 1, H(C.steel0));
      b.rect(x0, 4, w, 1, H(C.ink));
      layers.push({ buf: b, x: ox, y: oy, parallax: 1, follow: 'hvac' });
      // fan blades (animated, 6 frames)
      for (let f = 0; f < 6; f++) {
        const fb = A.buf(21, 21);
        for (let k = 0; k < 3; k++) {
          const a = (f / 6) * (Math.PI * 2 / 3) + k * Math.PI * 2 / 3;
          for (let r = 2; r < 10; r++) {
            const px = 10 + Math.cos(a) * r, py = 10 + Math.sin(a) * r;
            fb.set(px, py, H(r > 6 ? C.steel2 : C.steel1));
            fb.set(px + Math.cos(a + 1.57) * 1.5, py + Math.sin(a + 1.57) * 1.5, H(C.steel0));
          }
        }
        fb.ellipse(10, 10, 2, 2, H(C.steel2)); fb.set(10, 10, H(C.steel0));
        for (let y = 0; y < 21; y += 3) for (let x = 0; x < 21; x++) if (Math.hypot(x - 10, y - 10) < 10 && !(fb.get(x, y) >>> 24)) fb.set(x, y, H('#2a2850'));
        fanFrames.push(fb);
      }
      layers.push({ frames: fanFrames, fps: 14, x: HVAC.x + 33, y: -12 - 10 + 0, parallax: 1, follow: 'hvac' });
    }

    // ------------------------------------------------- gondola (moving)
    {
      const w = GOND.w, b = A.buf(w + 6, 22);
      const o = 3, top = 14;            // platform top at buffer row 14
      // stirrups to the hangers
      b.rect(o + 3, 0, 2, top, H(C.steel0)); b.rect(o + w - 5, 0, 2, top, H(C.steel0));
      b.rect(o + 2, 0, 4, 2, H(C.steel1)); b.rect(o + w - 6, 0, 4, 2, H(C.steel1));
      // rail
      b.rect(o, 4, w, 1, H(C.steel2)); b.rect(o, 9, w, 1, H(C.steel1));
      for (let x = 0; x < w; x += 8) b.rect(o + x, 4, 1, top - 4, H(C.steel1));
      b.rect(o + w - 1, 4, 1, top - 4, H(C.steel1));
      // bucket and squeegee on the cradle
      b.rect(o + 14, 8, 6, 6, H(C.cyanD)); b.rect(o + 14, 8, 6, 1, H(C.cyan)); b.rect(o + 15, 6, 4, 1, H(C.steel1));
      b.line(o + 34, 13, o + 40, 5, H(C.sodD)); b.rect(o + 38, 4, 5, 1, H(C.ink));
      // floor plate
      b.rect(o - 2, top, w + 4, 4, H(C.steel1));
      b.rect(o - 2, top, w + 4, 1, H(C.wet));
      b.rect(o - 2, top + 3, w + 4, 1, H(C.steel0));
      // hazard stripe skirt
      for (let x = 0; x < w; x++) b.set(o + x, top + 4, H(((x >> 2) & 1) ? C.sod : C.ink));
      b.rect(o + 6, top + 5, w - 12, 2, H(C.steel0));
      b.rect(o + 20, top + 5, 12, 2, H('#22204a'));
      const g0 = GOND.cl - GOND.w / 2;
      layers.push({ buf: b, x: g0 - o, y: GOND.y - top, parallax: 1, follow: 'gondola' });
    }

    // ------------------------------------------- foreground silhouettes
    const fg = A.buf(900, 140);
    {
      const ink = H('#07051a'), rim = H('#3a1e52');
      // left: TV antenna on a bracket, cables sweeping off-screen
      const ax = 70;
      fg.rect(ax, 0, 3, 120, ink);
      for (let k = 0; k < 6; k++) { const w = 46 - k * 6; fg.rect(ax + 1 - w / 2, 18 + k * 12, w, 2, ink); fg.set(ax + 1 - w / 2, 18 + k * 12, rim); }
      fg.rect(ax - 6, 110, 15, 4, ink);
      for (let x = 0; x < 330; x++) {
        const y1 = Math.round(8 + 50 * Math.pow(x / 330, 1.2) - Math.sin(x / 330 * Math.PI) * 26 + 20 * x / 330);
        fg.set(x, y1, ink); fg.set(x, y1 + 1, ink);
        const y2 = Math.round(2 + Math.sin(x / 330 * Math.PI) * 30);
        if (x < 260) fg.set(x, y2, ink);
      }
      // right: corner of a rusted billboard frame with a hanging cable
      fg.rect(760, 0, 140, 10, ink); fg.rect(760, 10, 4, 60, ink);
      for (let k = 0; k < 40; k++) { fg.set(764 + k, 10 + k, ink); fg.set(765 + k, 10 + k, ink); }
      fg.rect(760, 9, 140, 1, rim);
      for (let x = 800; x < 900; x += 12) fg.rect(x, 10, 2, 6, ink);
      for (let y = 10; y < 96; y++) fg.set(838 + Math.round(Math.sin(y / 14) * 2), y, ink);
      fg.rect(835, 96, 7, 4, ink);
    }
    layers.push({ buf: fg, x: -480, y: -325, parallax: 1.3, z: 'front' });

    // trolley sprite for the cable rig
    const trolley = A.buf(15, 9);
    trolley.ellipse(4, 3, 3, 3, H(C.steel1)); trolley.ellipse(10, 3, 3, 3, H(C.steel1));
    trolley.set(4, 3, H(C.steel0)); trolley.set(10, 3, H(C.steel0));
    trolley.rect(2, 5, 11, 3, H(C.steel0)); trolley.rect(2, 5, 11, 1, H(C.steel2));
    trolley.rect(6, 8, 3, 1, H(C.sod));

    return {
      bg: C.night0,
      layers,
      sprites: { trolley },
      ambient: [
        { type: 'rain', rate: 34, colors: ['#6e76c0', '#959ee0', '#585ca4'], z: 'back', wind: 0.4 },
        { type: 'rain', rate: 7, colors: ['#b9c0f4', '#8890d8'], z: 'front', wind: 0.4 },
        { type: 'mote', rate: 1.2, colors: ['#b9b2e4', '#8e87cf'] },
      ],
    };
  },
};
