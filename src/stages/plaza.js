// SKYBREAK PLAZA — a ruined sky-temple courtyard drifting above the dawn clouds.
// Reference stage: a wide main floor with three thin platforms.
//
// WORLD SPACE: x → right, y → DOWN. The main floor's top is y = 0, centre x = 0.

const FLOOR = { x: -190, y: 0, w: 380, h: 46 };

export default {
  id: 'plaza',
  name: 'Skybreak Plaza',
  blurb: 'The old courtyard still floats. Three ledges, no tricks.',
  music: 'plaza',
  blast: { l: -430, r: 430, t: -300, b: 230 },
  camera: { l: -330, r: 330, t: -260, b: 140 },
  spawns: [[-110, 0], [110, 0], [-40, 0], [40, 0]],
  respawn: [0, -150],
  platforms: [
    { id: 'floor', ...FLOOR, type: 'solid' },
    { id: 'left', x: -138, y: -60, w: 78, type: 'pass' },
    { id: 'right', x: 60, y: -60, w: 78, type: 'pass' },
    { id: 'top', x: -40, y: -116, w: 80, type: 'pass' },
  ],

  // Visuals. Layer x/y = where the layer's top-left sits in world space when
  // the camera is at the origin; `parallax` < 1 scrolls slower (0 = fixed).
  art(A) {
    const { hex, rnd } = A;
    const layers = [];

    // Sky
    const skyBuf = A.sky(640, 360, [
      [0, '#1d2b53'], [0.3, '#3b4a8f'], [0.55, '#8a6bb0'], [0.75, '#f08a7a'], [0.9, '#ffc56b'], [1, '#ffe9a8'],
    ]);
    A.stars(skyBuf, 70, rnd, ['#ffffff', '#cfe3ff'], 120);
    // rising sun
    A.glow(skyBuf, 430, 300, 70, '#ffd98a', 0.9);
    skyBuf.ellipse(430, 300, 26, 26, hex('#fff3c4'));
    layers.push({ buf: skyBuf, x: -320, y: -180, parallax: 0 });

    // Far cloud sea
    const far = A.cloudBank(720, 90, 16, ['#ffd9b8', '#f2a88f', '#c57a8f'], rnd, { minW: 50, maxW: 120 });
    layers.push({ buf: far, x: -360, y: 60, parallax: 0.08, repeatX: true, drift: 0.04 });

    // Distant floating islets
    const isl = A.buf(700, 200);
    const islet = (cx, cy, w, h) => {
      for (let x = -w; x <= w; x++) {
        const t = x / w;
        const depth = Math.round(h * Math.pow(1 - t * t, 0.7) * (0.75 + 0.25 * A.noise(cx + x * 0.3, cy, 9)));
        for (let y = 0; y < depth; y++) isl.set(cx + x, cy + y, hex(y < 2 ? '#7fae8a' : y < depth * 0.5 ? '#6a5f8f' : '#4b426f'));
      }
      // tiny ruin
      isl.rect(cx - 3, cy - 9, 2, 9, hex('#8f86b0')); isl.rect(cx + 4, cy - 6, 2, 6, hex('#8f86b0')); isl.rect(cx - 4, cy - 10, 4, 1, hex('#b3abd0'));
    };
    islet(90, 80, 34, 30); islet(250, 40, 22, 20); islet(520, 70, 40, 36); islet(640, 120, 18, 16);
    layers.push({ buf: isl, x: -350, y: -150, parallax: 0.2, bob: { amp: 2, period: 420 } });

    // Mid clouds
    const mid = A.cloudBank(800, 110, 12, ['#fff1dc', '#ffcfa8', '#e09a94'], rnd, { minW: 60, maxW: 140 });
    layers.push({ buf: mid, x: -400, y: 70, parallax: 0.35, repeatX: true, drift: 0.1 });

    // --- The island itself (parallax 1) ---------------------------------
    const W = 440, H = 200, OX = 30; // buffer origin: floor.x - OX
    const b = A.buf(W, H);
    const TOP = 70;                   // y of floor top inside the buffer
    // Rocky underside tapering to a point
    for (let x = 0; x < FLOOR.w; x++) {
      const t = (x / (FLOOR.w - 1)) * 2 - 1;
      const depth = Math.round(26 + 86 * Math.pow(1 - Math.abs(t), 0.8) * (0.7 + 0.3 * A.fbm(x * 0.06, 2, 4)));
      for (let y = 0; y < depth; y++) {
        const n = A.fbm(x * 0.09, y * 0.12, 21, 3);
        let c = '#5d5577';
        if (n > 0.58) c = '#746c93'; else if (n < 0.42) c = '#463f60';
        if (y > depth - 3) c = '#35304b';
        b.set(OX + x, TOP + y, hex(c));
      }
    }
    // Carved stone course along the top
    A.blockFill(b, OX, TOP, FLOOR.w, 18, 'stone', ['#8d86ad', '#746c93', '#aaa3c8', '#4b446a'], rnd);
    b.rect(OX, TOP + 18, FLOOR.w, 1, hex('#3b3556'));
    // Hanging roots
    for (let i = 0; i < 14; i++) {
      const x = OX + 20 + Math.floor(rnd() * (FLOOR.w - 40));
      let y = TOP + 30 + Math.floor(rnd() * 30), len = 8 + Math.floor(rnd() * 22), xx = x;
      for (let k = 0; k < len; k++) { if (rnd() < 0.3) xx += rnd() < 0.5 ? -1 : 1; if (b.get(xx, y + k) >>> 24 || k > 0) b.set(xx, y + k, hex(k % 5 === 0 ? '#3f7d5a' : '#2f5d48')); }
    }
    // Mossy grass cap
    A.grassTop(b, OX, TOP, FLOOR.w, ['#a8e07a', '#5fb35f', '#3a7f4c'], rnd, { depth: 3 });
    A.shadeBelow(b, OX, TOP + 40, FLOOR.w, 90, '#2a2540', 0, 0.55);
    layers.push({ buf: b, x: FLOOR.x - OX, y: FLOOR.y - TOP, parallax: 1 });

    // Background ruins standing on the floor (behind the fighters)
    const ruins = A.buf(420, 150);
    const column = (x, h, broken) => {
      const base = 150;
      ruins.rect(x - 2, base - 5, 14, 5, hex('#6f6890'));
      for (let y = 0; y < h; y++) {
        const yy = base - 5 - y - 1;
        ruins.rect(x, yy, 10, 1, hex('#7d769f'));
        ruins.set(x, yy, hex('#5a5379')); ruins.set(x + 1, yy, hex('#6b648c'));
        ruins.set(x + 7, yy, hex('#9a93bd')); ruins.set(x + 4, yy, hex('#6b648c'));
        if (y % 14 === 13) ruins.rect(x, yy, 10, 1, hex('#5a5379'));
      }
      if (!broken) { ruins.rect(x - 3, base - 5 - h - 5, 16, 5, hex('#8d86ad')); ruins.rect(x - 3, base - 5 - h - 5, 16, 1, hex('#aaa3c8')); }
      else { for (let k = 0; k < 10; k++) for (let yy = 0; yy < Math.abs(Math.sin(k * 2.1)) * 6; yy++) ruins.set(x + k, base - 5 - h - 1 - yy, hex('#7d769f')); }
      // ivy
      for (let k = 0; k < h * 0.5; k++) if (A.noise(x * 3.3, k * 0.4, 8) > 0.55) ruins.set(x + 2 + (k % 3), base - 8 - k, hex('#4f9a5c'));
    };
    column(40, 96, false); column(118, 58, true); column(292, 70, true); column(370, 104, false);
    // arch between the two tall columns' tops (fragment)
    for (let x = 37; x < 110; x++) { const y = 150 - 5 - 96 - 6 - Math.round(Math.sin(((x - 37) / 146) * Math.PI) * 10); if (x < 96) { ruins.rect(x, y, 1, 5, hex('#8d86ad')); ruins.set(x, y, hex('#aaa3c8')); } }
    layers.push({ buf: ruins, x: -210, y: -150, parallax: 0.86 });

    // Thin platforms: floating slabs with chains of light
    const slab = () => {
      const p = A.thinPlatform(78, ['#d8d2f2', '#9a93bd', '#6f6890', '#3b3556'], { h: 7, supports: false });
      // glowing rune under the slab
      const g = A.buf(78, 16); g.blit(p, 0, 0);
      for (let x = 30; x < 48; x++) g.set(x, 8 + Math.round(Math.abs(x - 39) * 0.35), hex('#7fe3ff'));
      g.set(39, 10, hex('#e8fbff')); g.set(39, 12, hex('#7fe3ff')); g.set(39, 14, hex('#3b8ef0'));
      return g;
    };
    layers.push({ buf: slab(), x: -138, y: -60, parallax: 1, follow: 'left' });
    layers.push({ buf: slab(), x: 60, y: -60, parallax: 1, follow: 'right' });
    const topSlab = slab();
    layers.push({ buf: topSlab, x: -39, y: -116, parallax: 1, follow: 'top' });

    // Foreground grass tufts in front of the fighters' feet
    const tufts = A.buf(FLOOR.w, 8);
    for (let i = 0; i < 46; i++) {
      const x = Math.floor(rnd() * FLOOR.w), h = 2 + Math.floor(rnd() * 4);
      for (let k = 0; k < h; k++) tufts.set(x + (k > 2 ? 1 : 0), 7 - k, hex(k > h - 2 ? '#c8f29a' : '#5fb35f'));
    }
    layers.push({ buf: tufts, x: FLOOR.x, y: -6, parallax: 1, z: 'front' });

    // Near clouds drifting in front, low on the screen
    const near = A.cloudBank(900, 80, 7, ['#ffffff', '#ffe3c8', '#f0b3a4'], rnd, { minW: 90, maxW: 170 });
    layers.push({ buf: near, x: -450, y: 150, parallax: 1.25, repeatX: true, drift: 0.22, z: 'front', alpha: 0.9 });

    return {
      bg: '#1d2b53',
      layers,
      ambient: [{ type: 'mote', rate: 5, colors: ['#fff3c4', '#ffd98a'] }],
    };
  },
};
