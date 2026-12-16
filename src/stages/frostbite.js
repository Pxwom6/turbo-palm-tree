// FROSTBITE RIDGE — a glacier summit under a rippling aurora.
//
// WORLD SPACE: x → right, y → DOWN. The main floor's top is y = 0, centre x = 0.
//
// Playfield: one long slab of glossy glacier ice (slippery, friction 0.3)
// capped at both ends by snow-covered rock (normal friction), two pass-through
// ice shelves on frozen columns and a small higher capstone on a rock spire.
//
// Ice vs rock friction: the engine gives each platform a single friction and
// two flush solid segments would make fighters drop into the air for a frame
// at the seam (and CPUs refuse to walk across it). So the floor is ONE solid
// rectangle declared twice — `main` (ice, friction 0.3, owns the ledges) and
// an identical twin `grip` (friction 1, no ledges). A tiny invisible
// stage-owned keeper projectile (spawned in init, so it runs with hazards on
// or off) swaps a grounded fighter's `ground` between the twins depending on
// whether it stands on the ice or on the rock caps. Same geometry → no other
// side effects.
//
// Hazard — ICICLE FALL: big icicles hang from the rock overhangs in the top
// corners (4 fixed slots, never over the centre). Every 9–12 s one slot
// (world.rng) shakes and sheds crumbs for 70 frames with a 'ping' and a
// landing marker, then the icicle drops as a stage projectile (9 %, ice,
// small pop-up), shatters on whatever it hits and regrows ~7 s later.

const MAIN = { x: -212, y: 0, w: 424, h: 48 };
const ICE_HALF = 180;                       // |x| ≤ 180 is ice, beyond is rock
const SLOTS = [
  { x: -166, y: -213 }, { x: -112, y: -221 }, { x: 112, y: -221 }, { x: 166, y: -213 },
];
const SHAKE = 70, REGROW = 420;
const ICW = 13, ICH = 32;                   // hanging icicle sprite size

const P = {
  n0: '#050818', n1: '#0a1230', n2: '#121e4a', n3: '#1b2c60', n4: '#284278', hz: '#3b6290',
  r0: '#12163a', r1: '#1e2450', r2: '#2c3366', r3: '#41497f', r4: '#5d67a2',
  s0: '#f4f6ff', s1: '#d2d7f4', s2: '#a4aad8', s3: '#7379b2',
  i0: '#0b2a50', i1: '#13467a', i2: '#1d6a9c', i3: '#3496c0', i4: '#68cce2', i5: '#b4f0f8', i6: '#eafeff',
  a0: '#b0ffd8', a1: '#4ce6a6', a2: '#1f9c7e', a3: '#8c62e0', a4: '#4b3498',
  w0: '#ffe08a', w1: '#ff963a', w2: '#b4501e',
};

// Falling icicle: a stage-owned projectile with its own palette and sprite.
const ICICLE = {
  name: 'frostbite-icicle',
  r: 7, life: 160, gravity: 0.34, maxFall: 8.5, collide: 'die', landOnPass: true,
  reflectable: false,
  hit: { dmg: 9, angle: 84, bkb: 3.3, kbg: 2.3, element: 'ice', dir: 'away', r: 8, sfx: 'hitIce' },
  palette: { o: '#0b2a50', a: '#1d6a9c', b: '#3496c0', c: '#68cce2', d: '#b4f0f8', e: '#eafeff' },
  sprite: {
    size: [15, 34], frames: 2, fps: 12,
    // pose space: origin = centre, y up. Tip points down.
    draw(L, i) {
      L.poly([[-5, 15], [5, 15], [1, -15], [0, -16], [-1, -15]], 'b');
      L.poly([[-4, 14], [0, 14], [0, -14]], 'c');
      L.poly([[1, 14], [4, 14], [1, -12]], 'a');
      L.line(-3, 13, -1, -6, 'd');
      L.line(-4, 15, 4, 15, 'e');
      L.px(-2, 10 - i * 6, 'e'); L.px(-2, 9 - i * 6, 'e');
      L.line(-5, 16, 5, 16, 'd');
    },
    outline: 'o',
  },
  onDeath(p, w, why) {
    const y = why === 'terrain' ? p.y + 4 : p.y;
    w.emit({ type: 'fx', name: 'iceBreak', x: p.x, y, dir: 1 });
    w.emit({ type: 'fx', name: 'iceBreak', x: p.x, y: y - 6, dir: -1 });
    w.emit({ type: 'sfx', name: 'hitIce', x: p.x });
  },
};

// Invisible helper that gives the rock caps their normal friction (see top).
const KEEPER = {
  name: 'frostbite-grip', r: 0.001, life: Infinity, collide: 'none', hp: Infinity,
  destructible: false, reflectable: false, invisible: () => true,
  onFrame(p, w) {
    const S = w.stageData, ice = S.icePlat, grip = S.gripPlat;
    p.x = 0; p.y = 30; p.vx = 0; p.vy = 0;
    if (!ice || !grip) return;
    for (const f of w.fighters) {
      if (f.ground !== ice && f.ground !== grip) continue;
      f.ground = Math.abs(f.x) > ICE_HALF ? grip : ice;
    }
  },
};

export default {
  id: 'frostbite',
  name: 'Frostbite Ridge',
  blurb: 'Slick glacier ice, rock footholds at the ends — and watch the icicles.',
  music: 'frostbite',
  seed: 23,
  blast: { l: -450, r: 450, t: -310, b: 230 },
  camera: { l: -350, r: 350, t: -270, b: 150 },
  spawns: [[-120, 0], [120, 0], [-45, 0], [45, 0]],
  respawn: [0, -165],
  platforms: [
    { id: 'main', ...MAIN, type: 'solid', friction: 0.3 },
    { id: 'grip', ...MAIN, type: 'solid', friction: 1, ledges: false },
    { id: 'left', x: -150, y: -64, w: 72, type: 'pass' },
    { id: 'right', x: 78, y: -64, w: 72, type: 'pass' },
    { id: 'top', x: -34, y: -124, w: 68, type: 'pass' },
  ],

  init(world) {
    const S = world.stageData;
    S.icePlat = world.stage.platforms.find((p) => p.id === 'main');
    S.gripPlat = world.stage.platforms.find((p) => p.id === 'grip');
    S.slots = SLOTS.map((s) => ({ ...s, state: 'hang', t: 0 }));
    S.timer = 420;
    world.spawn(null, KEEPER, { x: 0, y: 30 });
  },

  update(world) {
    const S = world.stageData;
    for (const s of S.slots) {
      if (s.state === 'shake') {
        s.t++;
        if (s.t === 1 || s.t === 34 || s.t === 58) world.emit({ type: 'sfx', name: 'ping', x: s.x });
        if (s.t >= SHAKE) {
          world.spawn(null, ICICLE, { x: s.x, y: s.y + ICH / 2 + 1, vy: 0.6 });
          world.emit({ type: 'fx', name: 'iceBreak', x: s.x, y: s.y + 2, dir: 1 });
          s.state = 'gone'; s.t = 0;
        }
      } else if (s.state === 'gone') {
        if (++s.t >= REGROW) { s.state = 'hang'; s.t = 0; }
      }
    }
    if (--S.timer <= 0) {
      const ready = S.slots.filter((s) => s.state === 'hang');
      if (ready.length) {
        const s = ready[Math.floor(world.rng.next() * ready.length)];
        s.state = 'shake'; s.t = 0;
        S.timer = 540 + world.rng.int(0, 180);
      } else S.timer = 60;
    }
  },

  draw(world, R, z) {
    if (z !== 'back') return;
    const S = world.stageData;
    const fr = R.frame;
    // The thing in the ice: a slow, faint glint in its eye socket.
    const pulse = 0.5 + 0.5 * Math.sin(fr * 0.021);
    if (pulse > 0.55) R.rect(-12, 92, 1, 1, P.i5, (pulse - 0.55) * 1.6);
    if (pulse > 0.85) { R.rect(-13, 92, 3, 1, P.i4, (pulse - 0.85) * 2); R.rect(-12, 91, 1, 3, P.i4, (pulse - 0.85) * 2); }
    if (!S.slots) return;
    for (const s of S.slots) {
      const x0 = s.x - Math.floor(ICW / 2);
      if (s.state === 'hang') { R.sprite('icicle', x0, s.y, { frame: 0 }); continue; }
      if (s.state === 'shake') {
        const k = s.t / SHAKE;
        const per = k < 0.5 ? 4 : 2;
        const dx = Math.floor(s.t / per) % 2 ? 1 : -1;
        R.sprite('icicle', x0 + dx, s.y, { frame: 0 });
        if (Math.floor(s.t / 6) % 2) R.sprite('icicle', x0 + dx, s.y, { frame: 1, alpha: 0.35 + 0.5 * k });
        // crumbs of snow and ice falling from the root
        for (let c = 0; c < 6; c++) {
          const age = (s.t * 1.6 + c * 11) % 40;
          const cx = s.x + ((c * 7) % 13) - 6 + (c % 2 ? age * 0.05 : -age * 0.04);
          R.rect(Math.round(cx), Math.round(s.y + 2 + age * 1.5 + age * age * 0.03), 1, 1, c % 3 ? P.s0 : P.i5, 1 - age / 40);
        }
        // landing marker on whatever surface lies below
        const gy = groundY(world, s.x, s.y + ICH);
        if (gy !== null) {
          const hw = 3 + Math.round(k * 7);
          const a = 0.25 + 0.45 * k * (Math.floor(s.t / 4) % 2 ? 1 : 0.6);
          R.rect(s.x - hw, gy - 1, hw * 2 + 1, 1, P.i5, a);
          R.rect(s.x - 1, gy - 3, 3, 1, P.i6, a);
        }
        continue;
      }
      // regrowing
      const g = s.t / REGROW;
      if (g > 0.3) R.sprite('icicleGrow', x0, s.y, { frame: Math.min(5, Math.floor((g - 0.3) / 0.7 * 6)) });
    }
  },

  art(A) {
    const { hex, rnd, mix, bayer } = A;
    const layers = [];
    const H = (c) => hex(c);
    const C = {}; for (const k in P) C[k] = hex(P[k]);
    const dither = (a, b, t, x, y) => (t > bayer(x, y) ? b : a);

    // ------------------------------------------------------------ sky
    const sky = A.sky(640, 360, [
      [0, P.n0], [0.22, P.n1], [0.48, P.n2], [0.7, P.n3], [0.86, P.n4], [1, P.hz],
    ]);
    A.stars(sky, 230, rnd, ['#ffffff', '#cfe3ff', '#a9b8ff', '#d8fff0'], 240);
    A.stars(sky, 60, rnd, ['#6f7fc0', '#4f5ea0'], 300);
    // a few bright twinkling stars with cross flares
    for (const [sx, sy] of [[86, 40], [212, 22], [470, 54], [590, 30], [330, 96], [36, 130]]) {
      sky.set(sx, sy, C.s0); sky.set(sx - 1, sy, H('#9fb0ff')); sky.set(sx + 1, sy, H('#9fb0ff'));
      sky.set(sx, sy - 1, H('#9fb0ff')); sky.set(sx, sy + 1, H('#9fb0ff'));
    }
    layers.push({ buf: sky, x: -320, y: -180, parallax: 0 });

    // ------------------------------------------------------------ aurora (animated)
    const AUF = 8;
    const auroraFrame = (i) => {
      const ph = (i / AUF) * Math.PI * 2;
      const b = A.buf(640, 220);
      const curtains = [
        { base: 92, amp: 16, h: 70, cols: [C.a3, C.a4, H('#2e2470')], f1: 0.009, f2: 0.023, s: 1.7, x0: 0, x1: 640, gain: 0.7 },
        { base: 140, amp: 22, h: 92, cols: [C.a0, C.a1, C.a2, H('#2c6a78'), C.a4], f1: 0.011, f2: 0.029, s: 0.3, x0: 40, x1: 620, gain: 1 },
      ];
      for (const cu of curtains) {
        for (let x = cu.x0; x < cu.x1; x++) {
          const u = (x - cu.x0) / (cu.x1 - cu.x0);
          const yb = cu.base + cu.amp * Math.sin(x * cu.f1 + ph + cu.s) + cu.amp * 0.45 * Math.sin(x * cu.f2 - 2 * ph + cu.s * 2);
          const ray = 0.55 + 0.45 * Math.sin(x * 0.19 + 2.4 * Math.sin(x * 0.015 + ph + cu.s));
          const env = Math.pow(Math.sin(u * Math.PI), 0.7) * (0.55 + 0.45 * A.noise(x * 0.012 + Math.cos(ph) * 0.6, Math.sin(ph) * 0.6 + cu.s, 4)) * cu.gain;
          const hgt = cu.h * (0.7 + 0.3 * ray);
          for (let y = Math.floor(yb - hgt); y <= yb + 1; y++) {
            const d = (yb - y) / hgt;
            const inten = env * (0.35 + 0.65 * ray) * (d < 0 ? 0.6 : Math.pow(1 - d, 1.4));
            if (inten <= bayer(x, y) * 1.05) continue;
            const n = cu.cols.length;
            let ci = d < 0.07 ? 0 : d < 0.3 ? 1 : d < 0.6 ? 2 : 3;
            ci = Math.min(n - 1, ci);
            b.set(x, y, cu.cols[ci]);
          }
        }
      }
      return b;
    };
    const aurora = []; for (let i = 0; i < AUF; i++) aurora.push(auroraFrame(i));
    layers.push({ frames: aurora, fps: 3, x: -320, y: -180, parallax: 0, alpha: 0.85 });

    // ------------------------------------------------------------ far peaks
    const far = A.buf(900, 230);
    A.ridge(far, 150, 130, ['#2c3a72', '#232e62', '#4a5a96'], 5, { freq: 0.011, jag: 0.22, snow: '#8d98cc', snowLine: 0.45 });
    layers.push({ buf: far, x: -450, y: -95, parallax: 0.05 });

    // ------------------------------------------------------------ mid peaks
    const mid = A.buf(1000, 240);
    A.ridge(mid, 170, 120, ['#1f285a', '#171f4a', '#3a4884'], 11, { freq: 0.014, jag: 0.35, snow: '#b4bce6', snowLine: 0.5 });
    layers.push({ buf: mid, x: -500, y: -70, parallax: 0.12 });

    // valley mist between the ranges
    const mist = A.cloudBank(1000, 90, 14, ['#46548e', '#35427a', '#28336a'], rnd, { minW: 70, maxW: 160 });
    layers.push({ buf: mist, x: -500, y: 50, parallax: 0.16, repeatX: true, drift: 0.03, alpha: 0.9 });

    // ------------------------------------------------------------ near crag: frozen waterfall + camp
    const NW = 1100, NH = 300;
    const near = A.buf(NW, NH);
    // silhouette: tall crag on the left (waterfall), saddle, lower shoulder on the right (camp)
    const nearTop = new Int16Array(NW);
    for (let x = 0; x < NW; x++) {
      const crag = 40 + 150 * (1 - Math.min(1, Math.abs(x - 330) / 260)) ** 1.4;
      const shoulder = 70 + 60 * (1 - Math.min(1, Math.abs(x - 760) / 220)) ** 1.2;
      const edge = 30 + 40 * (1 - Math.min(1, Math.abs(x - 1060) / 120));
      let h = Math.max(crag, shoulder, edge, 30);
      h += (A.fbm(x * 0.03, 1, 7, 3) - 0.5) * 34 + (Math.abs(((x * 0.09) % 2) - 1) - 0.5) * 6;
      // camp ledge: flatten
      if (x > 690 && x < 800) h = 128 + Math.round((A.noise(x * 0.2, 4, 2) - 0.5) * 2);
      nearTop[x] = Math.round(NH - h);
    }
    for (let x = 0; x < NW; x++) {
      for (let y = nearTop[x]; y < NH; y++) {
        const d = y - nearTop[x];
        const slope = nearTop[Math.min(NW - 1, x + 2)] - nearTop[Math.max(0, x - 2)];
        const n = A.fbm(x * 0.05, y * 0.09, 13, 3);
        let c = n > 0.58 ? H('#262e60') : n < 0.4 ? H('#151a42') : H('#1c2250');
        if (slope > 2 && d < 40) c = H('#151a42');          // faces away from the light
        if (slope < -2 && d < 30 && n > 0.45) c = H('#323a70');
        // snow on gentle tops and ledges
        const snowD = 3 + Math.round(A.noise(x * 0.15, 2, 8) * 5) - Math.abs(slope);
        if (d < snowD) c = d === 0 ? H('#c9d0f0') : d < snowD - 1 ? H('#a3abd6') : H('#6d74aa');
        // snow streaks running down the face
        if (d > 6 && A.noise(x * 0.5, y * 0.04, 17) > 0.8 && slope <= 1) c = H('#5c63a0');
        near.set(x, y, c);
      }
    }
    // frozen waterfall pouring from a notch in the crag
    const wfX = 345, wfTop = nearTop[345] + 6;
    for (let y = wfTop; y < NH; y++) {
      const t = (y - wfTop) / (NH - wfTop);
      const half = 7 + t * 20 + Math.sin(y * 0.11) * 2;
      for (let x = Math.floor(wfX - half); x <= wfX + half; x++) {
        const u = (x - (wfX - half)) / (2 * half);
        const col = Math.floor((x - wfX + 40) / 3);
        const v = A.noise(col * 1.7, y * 0.05, 21);
        let c = v > 0.62 ? H('#9fd6ea') : v > 0.4 ? H('#5fa4c8') : H('#3d78a8');
        if (u < 0.12 || u > 0.88) c = H('#2c5a8c');
        if (u > 0.2 && u < 0.3 && v > 0.5) c = H('#d6f6ff');
        near.set(x, y, c);
      }
      // icicle fringe along the edges
      if (y % 7 === 0) for (let k = 0; k < 4; k++) near.set(Math.round(wfX - half - 1), y + k, H('#3d78a8'));
    }
    // frozen pool mound at the base
    near.ellipse(wfX, NH - 2, 40, 9, H('#5fa4c8'));
    near.ellipse(wfX - 6, NH - 5, 30, 4, H('#9fd6ea'));
    near.rect(wfX - 18, NH - 8, 10, 1, H('#d6f6ff'));
    // the camp on the ledge
    const ledgeY = NH - 128;
    A.glow(near, 735, ledgeY - 6, 34, '#4a3a6a', 0.9);
    A.glow(near, 735, ledgeY - 4, 20, '#8a5a58', 0.8);
    // re-snow the ledge top under the glow
    for (let x = 690; x < 800; x++) { near.set(x, ledgeY, H('#c9d0f0')); near.set(x, ledgeY + 1, H(x > 715 && x < 760 ? '#d8b0a0' : '#a3abd6')); }
    // tent (A-frame), lit from inside
    const tx = 724, ty = ledgeY;
    near.poly([[tx, ty], [tx + 13, ty - 14], [tx + 26, ty]], C.w2);
    near.poly([[tx + 13, ty - 14], [tx + 26, ty], [tx + 15, ty]], H('#7c3a20'));
    near.poly([[tx + 5, ty], [tx + 11, ty - 8], [tx + 13, ty - 8], [tx + 15, ty]], C.w1);
    near.poly([[tx + 8, ty], [tx + 12, ty - 5], [tx + 13, ty]], C.w0);
    near.line(tx + 13, ty - 15, tx + 13, ty - 17, H('#2a2030'));
    near.line(tx - 3, ty, tx + 1, ty - 1, H('#6d74aa')); near.line(tx + 25, ty - 1, tx + 30, ty, H('#6d74aa'));
    near.rect(tx + 1, ty - 1, 24, 1, H('#4a2416'));
    // snow on the tent ridge
    near.line(tx + 9, ty - 10, tx + 13, ty - 14, C.s1); near.line(tx + 13, ty - 14, tx + 17, ty - 10, C.s2);
    // crates, sled, skis, flag pole
    near.rect(tx + 32, ty - 5, 6, 5, H('#4a3040')); near.rect(tx + 32, ty - 5, 6, 1, H('#a3abd6')); near.rect(tx + 34, ty - 4, 1, 4, H('#2e1e2c'));
    near.rect(tx + 39, ty - 3, 4, 3, H('#3a2634')); near.rect(tx + 39, ty - 3, 4, 1, H('#a3abd6'));
    near.line(tx - 14, ty - 1, tx - 4, ty - 1, H('#7c3a20')); near.line(tx - 15, ty - 2, tx - 14, ty - 1, H('#7c3a20'));
    near.rect(tx - 12, ty - 3, 6, 2, H('#3a2634'));
    near.line(tx - 20, ty, tx - 22, ty - 12, H('#8c97c8')); near.line(tx - 18, ty, tx - 19, ty - 12, H('#8c97c8'));
    near.rect(tx + 48, ty - 22, 1, 22, H('#8c97c8'));
    near.set(tx + 48, ty - 23, C.w0);
    // footprints winding off the ledge
    for (let k = 0; k < 9; k++) near.set(tx + 55 + k * 4, ty + 1 + (k % 2), H('#6d74aa'));
    layers.push({ buf: near, x: -550, y: -95, parallax: 0.3 });

    // waterfall glints (animated) and the camp's flag + lantern flicker
    const glints = [];
    for (let i = 0; i < 4; i++) {
      const g = A.buf(60, NH - wfTop);
      for (let k = 0; k < 7; k++) {
        const gy = Math.round(((k * 37 + i * 11) % (NH - wfTop - 4)));
        const half = 7 + (gy / (NH - wfTop)) * 20;
        const gx = 30 + Math.round(((k * 13 + i * 5) % 11 - 5) * half / 6);
        g.set(gx, gy, C.i6); if (k % 2 === i % 2) { g.set(gx, gy + 1, H('#d6f6ff')); g.set(gx, gy - 1, H('#d6f6ff')); }
      }
      glints.push(g);
    }
    layers.push({ frames: glints, fps: 3, x: -550 + wfX - 30, y: -95 + wfTop, parallax: 0.3 });
    const camp = [];
    for (let i = 0; i < 4; i++) {
      const g = A.buf(24, 14);
      // flag (fluttering)
      const wave = [0, 1, 0, -1][i];
      for (let fx = 0; fx < 8; fx++) {
        const yy = 1 + Math.round(Math.sin(fx * 0.8 + i * 1.6) * 0.8) + (fx > 5 ? wave * 0 : 0);
        const len = 4 - Math.floor(fx / 3);
        for (let k = 0; k < len; k++) g.set(13 + fx, yy + k, fx < 2 ? C.w1 : (fx + k) % 3 ? C.w1 : C.w2);
      }
      // lantern by the tent door: flicker
      const on = [1, 0.7, 1, 0.85][i];
      g.set(2, 12, on > 0.8 ? C.w0 : C.w1);
      if (on > 0.8) { g.set(1, 12, C.w2); g.set(3, 12, C.w2); g.set(2, 11, C.w2); }
      camp.push(g);
    }
    layers.push({ frames: camp, fps: 5, x: -550 + tx + 35, y: -95 + ledgeY - 23, parallax: 0.3 });

    // low drifting snow haze in front of the near crag
    const haze = A.buf(900, 60);
    for (let y = 0; y < 60; y++) for (let x = 0; x < 900; x++) {
      const t = (1 - Math.abs(y - 34) / 26) * (0.25 + 0.5 * A.fbm(x * 0.01, y * 0.05, 31, 3));
      if (t > bayer(x, y) + 0.12) haze.set(x, y, H('#3c4a86'));
    }
    layers.push({ buf: haze, x: -450, y: 40, parallax: 0.45, repeatX: true, drift: 0.08, alpha: 0.6 });

    // ------------------------------------------------------------ overhangs with icicle roots
    const overhang = (side) => {
      // buffer spans world x [x0, x0+400), y [-480, -140)
      const OW = 400, OHH = 340, Y0 = -480;
      const x0 = side < 0 ? -480 : 80;
      const b = A.buf(OW, OHH);
      const tipX = side < 0 ? -88 : 88;
      const seed = side < 0 ? 41 : 57;
      const slots = SLOTS.filter((s) => Math.sign(s.x) === side);
      const under = new Float32Array(OW), top = new Float32Array(OW);
      for (let bx = 0; bx < OW; bx++) {
        const wx = x0 + bx;
        const s = side < 0 ? (tipX - wx) / (tipX + 480) : (wx - tipX) / (480 - tipX);
        if (s < 0) { under[bx] = top[bx] = NaN; continue; }
        let u = -226 + 80 * Math.pow(s, 1.7) + (A.fbm(wx * 0.06, 3, seed, 3) - 0.5) * 9 + (s < 0.06 ? (0.06 - s) * -60 : 0);
        for (const sl of slots) {
          const d = Math.abs(wx - sl.x);
          if (d <= 6) u = sl.y; else if (d < 12) u = u + (sl.y - u) * (1 - (d - 6) / 6);
        }
        under[bx] = u;
        top[bx] = -236 - Math.abs(wx - tipX) * 1.05 - A.fbm(wx * 0.05, 9, seed, 3) * 16;
      }
      for (let bx = 0; bx < OW; bx++) {
        if (Number.isNaN(under[bx])) continue;
        const wx = x0 + bx;
        const yt = Math.max(Y0, Math.round(top[bx])), yu = Math.round(under[bx]);
        for (let wy = yt; wy < yu; wy++) {
          const by = wy - Y0;
          const du = yu - 1 - wy, dt = wy - yt;
          const n = A.fbm(wx * 0.045 + wy * 0.02, wy * 0.1, seed + 3, 3);
          let c = n > 0.6 ? C.r2 : n < 0.42 ? C.r0 : C.r1;
          if (A.noise(wx * 0.3, wy * 0.6, seed) > 0.82) c = C.r2;
          // light from above: rim on the upper surface, frost cast from the glacier below
          if (dt < 6 && wy > -470) c = dt === 0 ? C.s0 : dt < 3 ? C.s1 : dt < 5 ? C.s2 : C.s3;
          else if (du === 0) c = C.i4;
          else if (du === 1) c = dither(c, C.i2, 0.6, wx, wy);
          else if (du < 5) c = dither(c, C.r3, 0.3, wx, wy);
          b.set(bx, by, c);
        }
      }
      // cracks
      for (let k = 0; k < 9; k++) {
        let cx = Math.floor(rnd() * OW), cy = Math.floor(rnd() * OHH);
        for (let s = 0; s < 18; s++) {
          if ((b.get(cx, cy) >>> 24) && b.get(cx, cy) !== C.s0 && b.get(cx, cy) !== C.s1) b.set(cx, cy, C.r0);
          cx += rnd() < 0.5 ? 1 : -1; cy += rnd() < 0.7 ? 1 : 0;
        }
      }
      // small decorative icicles along the underside (not at the hazard slots)
      for (let bx = 2; bx < OW - 2; bx++) {
        if (Number.isNaN(under[bx])) continue;
        const wx = x0 + bx;
        if (slots.some((sl) => Math.abs(wx - sl.x) < 10)) continue;
        if (rnd() > 0.14) continue;
        const yu = Math.round(under[bx]) - Y0;
        const len = 2 + Math.floor(rnd() * rnd() * 12);
        for (let k = 0; k < len; k++) {
          b.set(bx, yu + k, k < len - 1 ? C.i3 : C.i5);
          if (k < len * 0.4) b.set(bx + 1, yu + k, C.i2);
        }
        b.set(bx, yu, C.i5);
      }
      // root knobs where the big icicles grow
      for (const sl of slots) {
        const bx = sl.x - x0, by = sl.y - Y0;
        for (let k = -6; k <= 6; k++) { b.set(bx + k, by - 1, C.i4); b.set(bx + k, by - 2, dither(C.r1, C.i2, 0.5, bx + k, by)); }
        b.rect(bx - 4, by - 1, 9, 1, C.i5);
      }
      return { buf: b, x: x0, y: Y0 };
    };
    for (const side of [-1, 1]) {
      const o = overhang(side);
      layers.push({ buf: o.buf, x: o.x, y: o.y, parallax: 1 });
    }

    // ------------------------------------------------------------ rock spire under the capstone + ice columns
    const sp = A.buf(64, 132);       // world x -32..32, y -128..4
    for (let y = 0; y < 132; y++) {
      const wy = y - 128;
      const t = (wy + 118) / 118;              // 0 at the top, 1 at the floor
      const half = 11 + t * t * 12 + (A.noise(y * 0.15, 0, 61) - 0.5) * 4;
      for (let x = Math.floor(32 - half); x <= 32 + half; x++) {
        if (wy < -118) continue;
        const u = (x - (32 - half)) / (2 * half);
        const n = A.fbm(x * 0.12, y * 0.06, 63, 3);
        let c = n > 0.58 ? C.r3 : n < 0.42 ? C.r1 : C.r2;
        if (u < 0.12) c = C.r1; if (u < 0.05) c = C.r0;
        if (u > 0.82) c = C.r3; if (u > 0.93) c = C.r4;
        if (y % 23 < 2 && u > 0.2 && u < 0.9) c = y % 23 === 0 ? C.s2 : C.r0;  // ledges of strata with snow
        sp.set(x, y, c);
      }
    }
    // frost and long icicles clinging to the spire
    for (let k = 0; k < 7; k++) {
      const x = 18 + Math.floor(rnd() * 28), y0 = 12 + Math.floor(rnd() * 90), len = 6 + Math.floor(rnd() * 12);
      for (let i = 0; i < len; i++) { sp.set(x, y0 + i, i < len - 2 ? C.i3 : C.i5); }
    }
    A.shadeBelow(sp, 0, 100, 64, 32, P.r0, 0, 0.5);
    layers.push({ buf: sp, x: -32, y: -128, parallax: 1 });

    const columns = A.buf(MAIN.w, 70); // world x -212..212, y -64..6
    const iceColumn = (cx, y0, y1, w) => {
      for (let y = y0; y < y1; y++) {
        const half = w / 2 + Math.sin(y * 0.4 + cx) * 0.8 + (y > y1 - 10 ? (y - (y1 - 10)) * 0.5 : 0);
        for (let x = Math.floor(cx - half); x <= cx + half; x++) {
          const u = (x - (cx - half)) / (2 * half);
          let c = u < 0.2 ? C.i1 : u < 0.45 ? C.i2 : u < 0.7 ? C.i3 : C.i4;
          if (u > 0.55 && u < 0.7 && (y % 9) < 6) c = C.i5;
          columns.set(x - MAIN.x, y + 64, c);
        }
        if (y % 11 === 3) columns.set(Math.round(cx - half) - 1 - MAIN.x, y + 64, C.i2);
      }
    };
    iceColumn(-138, -58, 2, 7); iceColumn(-92, -58, 2, 5);
    iceColumn(92, -58, 2, 5); iceColumn(138, -58, 2, 7);
    layers.push({ buf: columns, x: MAIN.x, y: -64, parallax: 1, alpha: 0.9 });

    // ------------------------------------------------------------ the glacier slab (playfield)
    const OX = 12, GW = MAIN.w + OX * 2, GH = 212;
    const g = A.buf(GW, GH);
    const depthAt = new Int16Array(GW);
    for (let bx = 0; bx < GW; bx++) {
      const wx = bx - OX + MAIN.x;
      if (Math.abs(wx) > 212) { depthAt[bx] = 0; continue; }
      const t = Math.abs(wx) / 212;
      depthAt[bx] = Math.round(MAIN.h + 150 * Math.pow(Math.max(0, 1 - t * t), 0.9) * (0.82 + 0.18 * A.fbm(wx * 0.04, 5, 71, 3)));
    }
    const rockEdge = (wy, wx) => ICE_HALF - Math.max(0, wy - 5) * 0.62 + (A.noise(wy * 0.25, wx > 0 ? 3 : 7, 73) - 0.5) * 8;
    const isRock = new Uint8Array(GW * GH);
    for (let bx = 0; bx < GW; bx++) {
      const wx = bx - OX + MAIN.x, d = depthAt[bx];
      for (let y = 0; y < d; y++) {
        const ax = Math.abs(wx);
        const rock = y < 5 ? ax > ICE_HALF : ax > rockEdge(y, wx) || y > d - 10 - A.noise(wx * 0.1, 2, 75) * 14;
        isRock[y * GW + bx] = rock ? 1 : 0;
        let c;
        if (rock) {
          const n = A.fbm(wx * 0.07 + y * 0.03, y * 0.12, 77, 3);
          c = n > 0.6 ? C.r3 : n < 0.42 ? C.r1 : C.r2;
          if (A.noise(wx * 0.4, y * 0.9, 79) > 0.85) c = C.r0;
          if (ax > 208) c = ax > 211 ? C.r0 : C.r1;      // outer wall in shadow
        } else {
          const n = A.fbm(wx * 0.025 + y * 0.04, y * 0.07, 81, 3);
          const t = y / 150 + (n - 0.5) * 0.45;
          c = t < 0.08 ? C.i4 : t < 0.2 ? dither(C.i4, C.i3, (t - 0.08) / 0.12, bx, y)
            : t < 0.42 ? dither(C.i3, C.i2, (t - 0.2) / 0.22, bx, y)
            : t < 0.7 ? dither(C.i2, C.i1, (t - 0.42) / 0.28, bx, y) : dither(C.i1, C.i0, Math.min(1, (t - 0.7) / 0.3), bx, y);
          // annual layers: faint wavy strata
          const sw = y + Math.sin(wx * 0.03) * 2.5 + Math.sin(wx * 0.011 + 2) * 4;
          if (y > 6 && Math.abs((sw % 13) - 6) < 0.5 && A.noise(wx * 0.08, y, 83) > 0.35) c = t < 0.3 ? C.i5 : C.i3;
          if (y === 0) c = C.i6; else if (y === 1) c = C.i5;
          else if (y === 2) c = A.noise(wx * 0.12, 0, 85) > 0.55 ? C.i6 : C.i4;
          else if (y === 3 && A.noise(wx * 0.12, 0, 85) > 0.7) c = C.i5;
        }
        g.set(bx, y, c);
      }
    }
    // ice next to the rock walls: darker seam
    for (let y = 3; y < GH; y++) for (let bx = 1; bx < GW - 1; bx++) {
      const i = y * GW + bx;
      if (!(g.get(bx, y) >>> 24) || isRock[i]) continue;
      if (isRock[i - 1] || isRock[i + 1]) g.set(bx, y, C.i1);
    }
    // the creature frozen in the glacier: a colossal horned skull with a trailing spine
    const cr = A.buf(GW, GH);
    const CX = OX - MAIN.x, CY = 0; // buffer coords of world (0, 0)
    const crCol = H('#0a2244');
    const L = (x0, y0, x1, y1, d0, d1) => cr.taper(CX + x0, CY + y0, CX + x1, CY + y1, crCol, d0, d1);
    cr.ellipse(CX + 14, CY + 92, 34, 23, crCol);                       // cranium
    cr.poly([[CX - 8, CY + 78], [CX - 46, CY + 88], [CX - 66, CY + 98], [CX - 64, CY + 108], [CX - 30, CY + 110], [CX + 2, CY + 112]].map(([x, y]) => [x, y]), crCol); // snout
    cr.poly([[CX - 58, CY + 112], [CX - 20, CY + 115], [CX + 16, CY + 114], [CX + 30, CY + 122], [CX - 10, CY + 124], [CX - 52, CY + 119]], crCol); // jaw
    L(-44, 110, -60, 126, 6, 4); L(-60, 126, -76, 130, 4, 3); L(-76, 130, -84, 122, 3, 1);   // tusk
    L(28, 76, 46, 58, 10, 8); L(46, 58, 66, 56, 8, 6); L(66, 56, 76, 68, 6, 4); L(76, 68, 70, 82, 4, 2); // horn
    for (let k = 0; k < 9; k++) {                                     // spine
      const sx = 52 + k * 11, sy = 108 + k * 4 + Math.sin(k * 0.8) * 3;
      cr.ellipse(CX + sx, CY + sy, 5 - k * 0.3, 4 - k * 0.25, crCol);
      L(sx, sy, sx + 2, sy - 7 + k * 0.4, 2, 1);
    }
    for (let k = 0; k < 4; k++) L(56 + k * 16, 116 + k * 5, 50 + k * 16, 138 + k * 4, 2, 1);   // ribs
    // carve the eye socket, nostril and teeth gaps
    cr.ellipse(CX - 8, CY + 92, 7, 6, 0);
    cr.ellipse(CX - 54, CY + 98, 3, 2, 0);
    for (let k = 0; k < 6; k++) { cr.set(CX - 50 + k * 9, CY + 112, 0); cr.set(CX - 50 + k * 9, CY + 113, 0); cr.set(CX - 49 + k * 9, CY + 112, 0); }
    for (let y = 0; y < GH; y++) for (let bx = 0; bx < GW; bx++) {
      const c = cr.get(bx, y);
      if (!(c >>> 24) || isRock[y * GW + bx] || !(g.get(bx, y) >>> 24)) continue;
      const above = cr.get(bx, y - 1) >>> 24, left = cr.get(bx - 1, y) >>> 24, below = cr.get(bx, y + 1) >>> 24;
      let col = bayer(bx, y) < 0.2 ? g.get(bx, y) : C.i0;
      if (!above || !left) col = C.i2;
      else if (!below) col = H('#071c38');
      g.set(bx, y, col);
    }
    // eye socket rim
    g.ring(CX - 8, CY + 92, 7, C.i2);
    // cracks through the ice (light line, dark shadow)
    const cracks = [[-150, 4, 1], [-96, 3, 0], [-40, 6, 1], [18, 3, 0], [70, 4, 1], [132, 5, 0], [-120, 40, 1], [100, 38, 0]];
    for (const [sx, sy, dir] of cracks) {
      let x = CX + sx, y = sy;
      const len = 14 + Math.floor(rnd() * 28);
      for (let k = 0; k < len; k++) {
        if (isRock[y * GW + x] || !(g.get(x, y) >>> 24)) break;
        g.set(x, y, C.i5); g.set(x + 1, y, C.i1);
        if (rnd() < 0.18) { // branch
          let bxp = x, byp = y;
          for (let j = 0; j < 5; j++) { bxp += dir ? 1 : -1; byp += rnd() < 0.6 ? 1 : 0; if (!isRock[byp * GW + bxp]) g.set(bxp, byp, C.i4); }
        }
        y += 1; x += rnd() < 0.45 ? (dir ? 1 : -1) : 0;
      }
    }
    // trapped bubbles
    for (let k = 0; k < 70; k++) {
      const x = OX + 30 + Math.floor(rnd() * (MAIN.w - 60)), y = 8 + Math.floor(rnd() * rnd() * 150);
      if (isRock[y * GW + x] || !(g.get(x, y) >>> 24) || cr.get(x, y) >>> 24) continue;
      const big = rnd() < 0.25;
      if (big) { g.ring(x, y, 2, C.i4); g.set(x - 1, y - 1, C.i6); }
      else { g.set(x, y, C.i5); if (rnd() < 0.5) g.set(x + 1, y - 2, C.i4); }
    }
    // icicles hanging from the underside
    for (let bx = 4; bx < GW - 4; bx++) {
      const d = depthAt[bx];
      if (!d || rnd() > 0.2) continue;
      const len = 2 + Math.floor(rnd() * rnd() * 16);
      const ice = !isRock[(d - 1) * GW + bx];
      for (let k = 0; k < len; k++) g.set(bx, d + k, k === len - 1 ? C.i5 : ice ? C.i3 : (k < 2 ? C.r1 : C.i3));
    }
    // snow caps on the rock ends (top row exactly at y = 0)
    for (let bx = 0; bx < GW; bx++) {
      const wx = bx - OX + MAIN.x, ax = Math.abs(wx);
      if (ax <= ICE_HALF || ax > 212) continue;
      const d = 4 + Math.round(A.noise(wx * 0.3, 1, 87) * 3) + (ax < 186 ? -2 : 0);
      for (let y = 0; y < d; y++) g.set(bx, y, y === 0 ? C.s0 : y < d - 2 ? C.s1 : y < d - 1 ? C.s2 : C.s3);
      if (rnd() < 0.25) for (let y = d; y < d + 2 + Math.floor(rnd() * 4); y++) g.set(bx, y, C.s3);  // drips
      if (ax > 209 && ax <= 212) for (let y = d; y < 30; y++) if (A.noise(wx, y * 0.3, 89) > 0.55) g.set(bx, y, C.s3); // frost on the wall
    }
    // fade the deepest part into the night
    A.shadeBelow(g, 0, 120, GW, GH - 120, P.r0, 0, 0.85);
    layers.push({ buf: g, x: MAIN.x - OX, y: MAIN.y, parallax: 1 });

    // glints on the glossy ice (animated sparkle)
    const sparkle = [];
    for (let i = 0; i < 6; i++) {
      const sb = A.buf(2 * ICE_HALF, 5);
      for (let k = 0; k < 4; k++) {
        const x = Math.floor(((k * 97 + i * 61) % (2 * ICE_HALF - 8)) + 4), y = 1 + ((k + i) % 2);
        sb.set(x, y, C.i6); sb.set(x - 1, y, C.i5); sb.set(x + 1, y, C.i5); if (k % 2) { sb.set(x, y + 1, C.i5); }
      }
      sparkle.push(sb);
    }
    layers.push({ frames: sparkle, fps: 4, x: -ICE_HALF, y: 0, parallax: 1 });

    // ------------------------------------------------------------ pass platforms
    const iceShelf = (w) => {
      const b = A.buf(w, 16);
      for (let x = 0; x < w; x++) {
        const edge = x === 0 || x === w - 1;
        const d = 7 + (x > 2 && x < w - 3 ? Math.round(A.noise(x * 0.3, 3, 91) * 2) : -1);
        for (let y = 0; y < d; y++) {
          let c = y === 0 ? C.i6 : y === 1 ? C.i5 : y < 4 ? C.i4 : y < d - 1 ? C.i3 : C.i1;
          if (edge && y > 0) c = C.i2;
          b.set(x, y, c);
        }
        if (A.noise(x * 0.25, 7, 93) > 0.55) { b.set(x, 0, C.s0); b.set(x, 1, C.s1); }   // snow patches
        if (x > 2 && x < w - 3 && rnd() < 0.25) {
          const len = 1 + Math.floor(rnd() * 7);
          for (let k = 0; k < len; k++) b.set(x, d + k, k === len - 1 ? C.i5 : C.i3);
        }
      }
      b.rect(2, 3, w - 4, 1, H('#86dcec'));
      return b;
    };
    layers.push({ buf: iceShelf(72), x: -150, y: -64, parallax: 1, follow: 'left' });
    layers.push({ buf: iceShelf(72), x: 78, y: -64, parallax: 1, follow: 'right' });
    const cap = A.buf(68, 18);
    for (let x = 0; x < 68; x++) {
      const d = 9 + (x > 3 && x < 64 ? Math.round(A.noise(x * 0.2, 5, 95) * 3) : -2);
      for (let y = 0; y < d; y++) {
        const n = A.noise(x * 0.3, y * 0.4, 97);
        let c = n > 0.6 ? C.r3 : n < 0.4 ? C.r1 : C.r2;
        if (y === d - 1) c = C.r0;
        if (y < 3) c = y === 0 ? C.s0 : y === 1 ? C.s1 : C.s2;
        if (x === 0 || x === 67) c = y < 2 ? C.s1 : C.r0;
        cap.set(x, y, c);
      }
      if (x > 3 && x < 64 && rnd() < 0.22) { const len = 2 + Math.floor(rnd() * 7); for (let k = 0; k < len; k++) cap.set(x, d + k, k === len - 1 ? C.i5 : C.i3); }
    }
    layers.push({ buf: cap, x: -34, y: -124, parallax: 1, follow: 'top' });

    // ------------------------------------------------------------ foreground
    // little snow drifts on the floor edges, in front of the fighters' feet
    const tufts = A.buf(MAIN.w, 6);
    for (let i = 0; i < 40; i++) {
      const side = i % 2 ? 1 : -1;
      const x = Math.round(side < 0 ? rnd() * 44 : MAIN.w - 1 - rnd() * 44);
      const h = 1 + Math.floor(rnd() * 3);
      for (let k = 0; k < h; k++) { tufts.set(x, 5 - k, k === h - 1 ? C.s0 : C.s1); tufts.set(x + 1, 5 - k, C.s2); }
    }
    layers.push({ buf: tufts, x: MAIN.x, y: -6, parallax: 1, z: 'front' });

    // frosted rocks and drifts in the bottom corners
    const fgCorner = (flip) => {
      const b = A.buf(260, 130);
      for (let x = 0; x < 260; x++) {
        const t = x / 259;
        const top = Math.round(30 + 80 * Math.pow(t, 1.5) + (A.fbm(x * 0.05, 1, flip ? 101 : 103, 3) - 0.5) * 26);
        for (let y = Math.max(0, top); y < 130; y++) {
          const d = y - top;
          let c = H('#080a1c');
          if (d < 2) c = H('#7d86c4'); else if (d < 4) c = H('#2c3166');
          else if (d < 7 && A.noise(x * 0.4, y, 105) > 0.5) c = H('#14183a');
          b.set(flip ? 259 - x : x, y, c);
        }
      }
      return b;
    };
    layers.push({ buf: fgCorner(false), x: -560, y: 110, parallax: 1.3, z: 'front' });
    layers.push({ buf: fgCorner(true), x: 300, y: 110, parallax: 1.3, z: 'front' });

    // ------------------------------------------------------------ sprites (hazard)
    const icicle = (len, flash) => {
      const b = A.buf(ICW, ICH);
      const cx = 6;
      for (let y = 0; y < len; y++) {
        const half = Math.max(0, 5.5 * (1 - y / len) ** 0.9);
        for (let x = Math.floor(cx - half); x <= Math.ceil(cx + half); x++) {
          const u = (x - (cx - half)) / (2 * half + 1);
          let c = u < 0.18 ? C.i1 : u < 0.45 ? C.i4 : u < 0.7 ? C.i3 : C.i2;
          if (u > 0.25 && u < 0.38 && y > 2) c = C.i5;
          if (y < 2) c = C.i5;
          if (flash) c = C.i6;
          b.set(x, y, c);
        }
      }
      b.set(cx, len - 1, flash ? C.i6 : C.i5);
      if (!flash) b.outline(H('#0a2448'));
      return b;
    };
    const grow = [];
    for (let i = 0; i < 6; i++) grow.push(icicle(Math.round(6 + (i / 5) * (ICH - 8)), false));

    return {
      bg: P.n2,
      layers,
      sprites: {
        icicle: { frames: [icicle(ICH - 2, false), icicle(ICH - 2, true)], fps: 1 },
        icicleGrow: { frames: grow, fps: 1 },
      },
      ambient: [
        { type: 'snow', rate: 9, colors: [P.s0, P.s1, P.i5], wind: 0.35 },
        { type: 'snow', rate: 3, colors: [P.s0, '#ffffff'], wind: 0.5, z: 'front' },
      ],
    };
  },
};

// Top of the highest surface under (x, y) — for the landing marker.
function groundY(world, x, y) {
  let best = null;
  for (const p of world.stage.platforms) {
    if (x < p.x || x > p.x + p.w || p.y < y) continue;
    if (best === null || p.y < best) best = p.y;
  }
  return best;
}
