// VESPER — the Dusk Moth. A floaty aerial trickster: five flutter jumps, a slow
// lingering dust cloud, a steerable dive and a teleport made of moths.
// Unique mechanic: HEX MARK. dspecial brands a foe with a moon sigil; using it
// again while the mark lives detonates it wherever the victim is, harder the
// more damage Vesper has dealt to them since marking.

const D2R = Math.PI / 180;
const dv = (a) => [Math.sin(a * D2R), -Math.cos(a * D2R)];
const lerp = (a, b, t) => a + (b - a) * t;
const X = (p, k, d) => { const v = p && p.extra && p.extra[k]; return v === undefined ? d : v; };

const palette = {
  o: '#24142f', // outline (deep plum)
  f: '#eee0c0', F: '#bfa384', W: '#fffbeb', // cream fur: base / shade / highlight
  s: '#d8cde8', S: '#a493c0', // pale lilac skin / shade
  e: '#1b0f2e', v: '#6a56a8', // glossy eye / eye sheen
  p: '#6a4a9c', P: '#432f6b', q: '#9573c6', // twilight dress
  k: '#2e2247', // stockings
  w: '#8d5f9f', m: '#5b3b77', M: '#caa7d8', // wings
  t: '#45cdb9', T: '#1d7d7b', // teal eye-spots
  g: '#f4cd5e', G: '#b3842e', // moon gold
};

// ---------------------------------------------------------------------------
// Head: fluffy fur cap, a pale little face and one huge glossy eye (plus the
// far eye peeking past the profile).

const head = {
  at: [5, 10],
  frames: {
    idle: [
      '...fWWff....',
      '.ffWWfffff..',
      'FfWffffffff.',
      'FFffsfsffsf.',
      'FFfsseeeses.',
      'FFfssWeeses.',
      '.FFsseevses.',
      '..FSsssssS..',
      '...SSsssSs..',
      '....SSsss...',
      '.....SSS....',
    ],
    blink: [
      '...fWWff....',
      '.ffWWfffff..',
      'FfWffffffff.',
      'FFffsfsffsf.',
      'FFfssssssss.',
      'FFfsseeesee.',
      '.FFSsssssss.',
      '..FSsssssS..',
      '...SSsssSs..',
      '....SSsss...',
      '.....SSS....',
    ],
    atk: [
      '...fWWff....',
      '.ffWWfffff..',
      'FfWffffffff.',
      'FFffsfsffsf.',
      'FFfssooooo..',
      'FFfssWeeses.',
      '.FFsseevses.',
      '..FSsssssS..',
      '...SSssoos..',
      '....SSsss...',
      '.....SSS....',
    ],
    hurt: [
      '...fWWff....',
      '.ffWWfffff..',
      'FfWffffffff.',
      'FFffsfsffsf.',
      'FFfsseesses.',
      'FFfsssseese.',
      '.FFsseessss.',
      '..FSsssssS..',
      '...SSssoos..',
      '....SSsos...',
      '.....SSS....',
    ],
    smile: [
      '...fWWff....',
      '.ffWWfffff..',
      'FfWffffffff.',
      'FFffsfsffsf.',
      'FFfssssssss.',
      'FFfsssesses.',
      '.FFssesesse.',
      '..FSsssssS..',
      '...SSsSoSs..',
      '....SSsss...',
      '.....SSS....',
    ],
    blow: [
      '...fWWff....',
      '.ffWWfffff..',
      'FfWffffffff.',
      'FFffsfsffsf.',
      'FFfssssssss.',
      'FFfsseeesee.',
      '.FFSsssssss.',
      '..FSssssssW.',
      '...SSssssoo.',
      '....SSsssoo.',
      '.....SSS....',
    ],
  },
};

// Slim bodice; the skirt and the ruff are extras so they can move.
const torso = {
  hip: [4, 7], neck: [4, 0], shF: [6, 2], shB: [2, 2], lgF: [5, 7], lgB: [3, 7],
  grid: [
    '...ppp...',
    '..qpppP..',
    '.qqpppPP.',
    '.qppgpPP.',
    '..qpGpP..',
    '..qppPP..',
    '...pPP...',
    '..GggGG..',
  ],
};

// --- extras ----------------------------------------------------------------

function wingPoly(B, ang, len, wid, round) {
  const d = dv(ang), n = [d[1], -d[0]];
  const at = (u, s) => [B[0] + d[0] * len * u + n[0] * wid * s, B[1] + d[1] * len * u + n[1] * wid * s];
  return round
    ? [at(0, 0.2), at(0.35, 0.95), at(0.75, 1), at(1, 0.35), at(0.95, -0.35), at(0.55, -0.7), at(0.15, -0.45)]
    : [at(0, 0.25), at(0.4, 0.9), at(0.85, 0.85), at(1, 0.2), at(0.9, -0.35), at(0.5, -0.55), at(0.1, -0.35)];
}
function eyespot(L, x, y, big) {
  if (big) {
    L.disc(x, y, 2.2, 'g');
    L.disc(x, y, 1.5, 't');
    L.px(x, y, 'e'); L.px(x - 1, y + 1, 'W');
  } else {
    L.disc(x, y, 1.2, 'T');
    L.px(x, y, 't');
  }
}

function drawWings(L, j, p) {
  const open = X(p, 'wing', 0), flap = X(p, 'flap', 0);
  const B = [lerp(j.neck[0], j.hip[0], 0.2) - 1.5, lerp(j.neck[1], j.hip[1], 0.2)];
  const aF = lerp(-28, -128, open) + flap;
  const aH = lerp(-42, -70, open) + flap * 0.55;
  const lenF = lerp(18, 21, open), lenH = lerp(11, 13, open);
  const wF = lerp(5.2, 7.2, open), wH = lerp(4.2, 5.6, open);
  // far pair (peeks past the near pair, darker)
  L.poly(wingPoly([B[0] + 2, B[1] + 1], aF + 16, lenF - 2, wF - 1, false), 'm');
  L.poly(wingPoly([B[0] + 2, B[1]], aH + 14, lenH - 1, wH - 1, true), 'm');
  // near pair
  L.poly(wingPoly(B, aH, lenH, wH, true), 'w');
  L.poly(wingPoly(B, aF, lenF, wF, false), 'w');
  L.shade('w', 'm', 'M');
  // pale outer margin and a dark scallop band on the forewing
  const dF = dv(aF), nF = [dF[1], -dF[0]];
  for (let u = 0.55; u <= 0.95; u += 0.1) {
    L.px(B[0] + dF[0] * lenF * u + nF[0] * wF * 0.55, B[1] + dF[1] * lenF * u + nF[1] * wF * 0.55, 'M');
  }
  L.line(B[0] + dF[0] * 3, B[1] + dF[1] * 3, B[0] + dF[0] * lenF * 0.8 - nF[0], B[1] + dF[1] * lenF * 0.8 - nF[1], 'm', 1);
  // eye-spots
  eyespot(L, B[0] + dF[0] * lenF * 0.62 + nF[0] * wF * 0.15, B[1] + dF[1] * lenF * 0.62 + nF[1] * wF * 0.15, true);
  const dH = dv(aH), nH = [dH[1], -dH[0]];
  eyespot(L, B[0] + dH[0] * lenH * 0.6 + nH[0] * wH * 0.2, B[1] + dH[1] * lenH * 0.6 + nH[1] * wH * 0.2, false);
}

function drawSkirt(L, j, p) {
  const sw = X(p, 'skirt', 0);
  let dx = j.hip[0] - j.neck[0], dy = j.hip[1] - j.neck[1];
  const m = Math.hypot(dx, dy) || 1; dx /= m; dy /= m;
  const top = [j.hip[0] - dx * 1.5, j.hip[1] - dy * 1.5];
  const kc = [(j.kneeF[0] + j.kneeB[0]) / 2, (j.kneeF[1] + j.kneeB[1]) / 2];
  const len = 9;
  let hem = [j.hip[0] + dx * len, j.hip[1] + dy * len];
  hem = [hem[0] * 0.65 + kc[0] * 0.35 + sw, hem[1] * 0.65 + kc[1] * 0.35 + Math.abs(sw) * 0.25];
  const ux = hem[0] - top[0], uy = hem[1] - top[1], ul = Math.hypot(ux, uy) || 1;
  const nx = -uy / ul, ny = ux / ul;
  const tw = 3.2, hw = 6.5;
  L.poly([
    [top[0] + nx * tw, top[1] + ny * tw], [hem[0] + nx * hw, hem[1] + ny * hw],
    [hem[0] - nx * hw, hem[1] - ny * hw], [top[0] - nx * tw, top[1] - ny * tw],
  ], 'p');
  L.shade('p', 'P', 'q');
  // scalloped dark hem band with tiny gold stars
  for (let i = -6; i <= 6; i++) {
    const t = i / hw;
    const x = hem[0] + nx * hw * t, y = hem[1] + ny * hw * t;
    L.px(x - ux / ul * 0.6, y - uy / ul * 0.6, 'P');
    if ((i & 1) === 0) L.px(x, y, 'P');
  }
  L.px(hem[0] - ux / ul * 2 + nx * 2, hem[1] - uy / ul * 2 + ny * 2, 'g');
  L.px(hem[0] - ux / ul * 3 - nx * 3, hem[1] - uy / ul * 3 - ny * 3, 'g');
}

function drawRuff(L, j) {
  const x = j.neck[0], y = j.neck[1] - 0.5;
  L.ellipse(x, y, 6, 2.2, 'f');
  for (const [ox, oy] of [[-6, -0.5], [-4.2, -2], [-2, -2.6], [0.2, -2.8], [2.4, -2.4], [4.4, -1.6], [6, 0]]) L.disc(x + ox, y + oy, 1.5, 'f');
  L.shade('f', 'F', 'W');
}

// Feathery (comb-like) antennae: a curling stalk with barbs that widen and
// then taper toward the tip.
// Feathery (comb-like) antennae: a curling stalk with dense barbs that widen
// and then taper toward the tip, so each reads as a little plume.
function drawAntenna(L, x0, y0, a0, curl, sway, n) {
  let x = x0, y = y0, a = a0 + sway;
  const pts = [[x, y]];
  for (let s = 0; s < n; s++) { const d = dv(a); x += d[0] * 1.5; y += d[1] * 1.5; pts.push([x, y]); a += curl - sway * 0.1; }
  for (let i = 2; i < pts.length; i++) {
    const [px, py] = pts[i], [qx, qy] = pts[i - 1];
    const dx = px - qx, dy = py - qy, m = Math.hypot(dx, dy) || 1, nx = -dy / m, ny = dx / m;
    const u = i / pts.length;
    const w = 0.6 + Math.sin(u * Math.PI) * 1.5;
    L.line(px - nx * w, py - ny * w, px + nx * w, py + ny * w, 'F', 1);
    L.px(px + nx * w * 0.6, py + ny * w * 0.6, 'f');
  }
  for (let i = 1; i < pts.length; i++) L.line(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], 'G', 1);
}
function drawAntennae(L, j, p) {
  const sway = X(p, 'ant', 0);
  const hx = j.head[0], hy = j.head[1] + 4.5;
  drawAntenna(L, hx - 1, hy, 186, 7, sway, 7);
  drawAntenna(L, hx + 2, hy, 168, -9, sway, 7);
}

const rig = {
  hipH: 15,
  torso, head,
  armF: { len: [5, 5], w: [3, 2], col: ['p', 'p'], sh: ['P', 'P'], hi: ['q', null], hand: { d: 2, col: 's', sh: 'S' } },
  legF: { len: [7, 7], w: [2, 2], col: ['k', 'k'], foot: { len: 3, d: 2, col: 'P' } },
  weapon: {
    hand: 'F', len: 13, rest: 30,
    draw(L, hx, hy, ang) {
      const d = dv(ang), n = [d[1], -d[0]];
      L.line(hx - d[0], hy - d[1], hx + d[0] * 9, hy + d[1] * 9, 'G', 1);
      L.px(hx + d[0] * 9, hy + d[1] * 9, 't');
      // crescent moon head
      const cx = hx + d[0] * 11.5, cy = hy + d[1] * 11.5;
      for (let yy = -4; yy <= 4; yy++) for (let xx = -4; xx <= 4; xx++) {
        const o = xx * xx + yy * yy <= 9.6;
        const ix = xx - n[0] * 1.7, iy = yy - n[1] * 1.7;
        const inn = ix * ix + iy * iy <= 6.2;
        if (o && !inn) L.px(cx + xx, cy + yy, (xx * -n[0] + yy * -n[1]) > 1.6 ? 'W' : 'g');
      }
    },
  },
  extras: [
    { name: 'wings', z: 'back', draw: drawWings },
    { name: 'skirt', z: 'mid', draw: drawSkirt },
    { name: 'ruff', z: 'face', draw: drawRuff },
    { name: 'antennae', z: 'face', draw: drawAntennae },
  ],
  order: ['x:wings', 'armB', 'legB', 'legF', 'torso', 'x:skirt', 'head', 'x:ruff', 'x:antennae', 'weapon', 'armF'],
  stand: {
    hip: [0, -1], lean: 3,
    armF: [30, 75], armB: [-15, 35],
    legF: { to: [2, 0] }, legB: { to: [-3, 0] },
    weapon: 30, extra: { wing: 0, flap: 0, ant: 0, skirt: 0 },
  },
};

// ---------------------------------------------------------------------------
// Animations

const STAND = {
  hip: [0, -1], lean: 3, head: [0, 0], headFrame: 'idle', headFlip: false, rot: 0, sx: 1, sy: 1,
  armF: [30, 75], armB: [-15, 35], legF: { to: [2, 0] }, legB: { to: [-3, 0] },
  weapon: 30, extra: { wing: 0, flap: 0, ant: 0, skirt: 0 },
};
const AIR = {
  hip: [0, 1], lean: 6, head: [0, 0], headFrame: 'idle', headFlip: false, rot: 0, sx: 1, sy: 1,
  armF: [50, 60], armB: [-40, 40], legF: [12, -35], legB: [-8, -20],
  weapon: 30, extra: { wing: 1, flap: 0, ant: -12, skirt: -1.5 },
};
const W = (wing, flap, ant, skirt) => ({ extra: { wing, flap, ant: ant || 0, skirt: skirt || 0 } });

const anims = {
  // --- base overrides
  idle: {
    loop: true, dur: 72, step: 6, keys: [
      { t: 0, ...STAND },
      { t: 18, ease: 'io', hip: [0, -2], armF: [32, 78], ...W(0.08, -6, 6, 0.6) },
      { t: 30, headFrame: 'blink' },
      { t: 34, headFrame: 'idle' },
      { t: 36, ease: 'io', hip: [0, -1], ...W(0, 0, -4, 0) },
      { t: 54, ease: 'io', hip: [0, -2], armF: [28, 72], ...W(0.1, -8, 8, -0.6) },
      { t: 72, ease: 'io', ...STAND },
    ],
  },
  walk: {
    loop: true, dur: 44, step: 4, keys: [
      { t: 0, ...STAND, lean: 5, legF: { to: [5, 0] }, legB: { to: [-5, 0] }, armF: [10, 80], armB: [15, 30], hip: [0, -2], ...W(0.05, 0, -6, -1) },
      { t: 11, legF: { to: [0, 0] }, legB: { to: [0, 3] }, armF: [22, 78], armB: [0, 30], hip: [0, -1], ...W(0.1, -6, 0, 0) },
      { t: 22, legF: { to: [-5, 0] }, legB: { to: [5, 0] }, armF: [34, 76], armB: [-15, 30], hip: [0, -2], ...W(0.05, 0, 6, 1) },
      { t: 33, legF: { to: [0, 3] }, legB: { to: [0, 0] }, armF: [22, 78], armB: [0, 30], hip: [0, -1], ...W(0.1, -6, 0, 0) },
      { t: 44, legF: { to: [5, 0] }, legB: { to: [-5, 0] }, armF: [10, 80], armB: [15, 30], hip: [0, -2], ...W(0.05, 0, -6, -1) },
    ],
  },
  run: {
    loop: true, dur: 24, step: 3, keys: [
      { t: 0, ...STAND, lean: 18, legF: { to: [8, 1] }, legB: { to: [-8, 4] }, armF: [60, 40], armB: [-60, 30], weapon: 50, hip: [1, -2], ...W(0.4, 20, -20, -3) },
      { t: 6, legF: { to: [0, 0] }, legB: { to: [-2, 6] }, hip: [1, -1], ...W(0.45, -5, -24, -2) },
      { t: 12, legF: { to: [-8, 4] }, legB: { to: [8, 1] }, hip: [1, -2], ...W(0.4, 20, -20, -3) },
      { t: 18, legF: { to: [-2, 6] }, legB: { to: [0, 0] }, hip: [1, -1], ...W(0.45, -5, -24, -2) },
      { t: 24, legF: { to: [8, 1] }, legB: { to: [-8, 4] }, hip: [1, -2], ...W(0.4, 20, -20, -3) },
    ],
  },
  skid: {
    dur: 10, keys: [
      { t: 0, ...STAND, lean: -14, hip: [-2, -2], legF: { to: [7, 0] }, legB: { to: [-2, 0] }, armF: [80, 30], armB: [40, 40], ...W(0.6, -30, 20, 3) },
      { t: 10, ease: 'out', lean: -6, hip: [-1, -1], ...W(0.2, 0, 8, 1) },
    ],
  },
  crouch: {
    dur: 6, keys: [
      { t: 0, ...STAND },
      { t: 6, ease: 'out', hip: [0, -6], lean: 16, armF: [40, 80], armB: [10, 70], head: [1, -1], legF: { to: [4, 0] }, legB: { to: [-4, 0] }, ...W(0, 10, 10, 1) },
    ],
  },
  jumpsquat: {
    dur: 4, keys: [
      { t: 0, ...STAND },
      { t: 4, ease: 'out', hip: [0, -4], lean: 10, armF: [-20, 50], armB: [-40, 40], ...W(0.4, 30, 10, 1) },
    ],
  },
  jump: {
    loop: true, dur: 16, step: 4, keys: [
      { t: 0, ...AIR, legF: [30, -70], legB: [-5, -45], armF: [140, 20], armB: [-60, 40], ...W(1, -30, -14, -2) },
      { t: 8, ease: 'io', ...W(1, 35, -8, -1) },
      { t: 16, ease: 'io', ...W(1, -30, -14, -2) },
    ],
  },
  fall: {
    loop: true, dur: 24, step: 4, keys: [
      { t: 0, ...AIR, ...W(1, -12, -16, -2.5) },
      { t: 12, ease: 'io', armF: [56, 56], legF: [16, -38], ...W(1, 18, -10, -1.5) },
      { t: 24, ease: 'io', ...W(1, -12, -16, -2.5) },
    ],
  },
  djump: {
    dur: 10, keys: [
      { t: 0, ...AIR, legF: [40, -80], legB: [10, -60], armF: [150, 10], armB: [-30, 30], ...W(1, -55, -20, -3) },
      { t: 5, ease: 'in', ...W(1, 60, -6, 0), sy: 1.05 },
      { t: 10, ease: 'out', ...W(1, 0, -12, -2), sy: 1 },
    ],
  },
  land: {
    dur: 8, keys: [
      { t: 0, ...STAND, hip: [0, -5], lean: 12, armF: [-20, 40], armB: [-40, 30], sx: 1.06, sy: 0.94, ...W(0.5, 30, 16, 2) },
      { t: 8, ease: 'out', ...STAND },
    ],
  },
  hurt: {
    dur: 14, keys: [
      { t: 0, ...STAND, headFrame: 'hurt', lean: -22, hip: [-2, -1], head: [-1, 0], armF: [80, 40], armB: [-90, -20], legF: { to: [4, 0] }, legB: { to: [-5, 0] }, weapon: 60, ...W(0.7, -40, 30, 3) },
      { t: 14, ease: 'out', lean: -12, hip: [-1, -1], ...W(0.3, 0, 12, 1) },
    ],
  },
  hurt2: {
    dur: 14, keys: [
      { t: 0, ...STAND, headFrame: 'hurt', lean: 24, hip: [1, -3], head: [1, -1], armF: [10, 20], armB: [-30, 20], weapon: 10, ...W(0.6, 40, -20, -2) },
      { t: 14, ease: 'out', lean: 14, hip: [0, -2], ...W(0.2, 0, -8, -1) },
    ],
  },
  tumble: {
    loop: true, dur: 32, step: 4, keys: [
      { t: 0, ...AIR, headFrame: 'hurt', lean: -10, legF: [50, -60], legB: [-30, -40], armF: [140, 20], armB: [-130, -20], rot: 0, ...W(0.7, -40, 20, 2) },
      { t: 16, rot: -180, ...W(0.7, 40, -20, -2) },
      { t: 32, rot: -360, ...W(0.7, -40, 20, 2) },
    ],
  },
  helpless: {
    loop: true, dur: 20, step: 5, keys: [
      { t: 0, ...AIR, headFrame: 'hurt', lean: 4, legF: [12, -18], legB: [-12, -18], armF: [150, -20], armB: [-150, 20], ...W(0.55, -20, 20, -3) },
      { t: 10, ease: 'io', armF: [158, -24], armB: [-158, 24], ...W(0.55, 15, 26, -2) },
      { t: 20, ease: 'io', armF: [150, -20], armB: [-150, 20], ...W(0.55, -20, 20, -3) },
    ],
  },
  shield: {
    dur: 4, keys: [
      { t: 0, ...STAND },
      { t: 4, ease: 'out', hip: [0, -3], lean: 8, armF: [80, 90], armB: [60, 100], weapon: 80, head: [0, -1], legF: { to: [4, 0] }, legB: { to: [-4, 0] }, ...W(0.15, 40, 14, 1) },
    ],
  },
  roll: {
    dur: 24, keys: [
      { t: 0, ...STAND, hip: [0, -6], lean: 20, legF: [85, -125], legB: [70, -120], armF: [60, 100], armB: [50, 100], rot: 0, pivot: [0, 11], ...W(0, 30, 10, 0) },
      { t: 18, rot: 360 },
      { t: 24, rot: 360, hip: [0, -3], legF: { to: [2, 0] }, legB: { to: [-3, 0] }, lean: 10, armF: [30, 75], armB: [-15, 35], ...W(0.2, 0, 0, 0) },
    ],
  },
  spotdodge: {
    dur: 22, keys: [
      { t: 0, ...STAND },
      { t: 4, ease: 'out', lean: -20, hip: [-2, -3], armF: [100, 90], armB: [80, 80], weapon: 60, head: [-1, -1], ...W(0.05, 70, 20, 0) },
      { t: 16, lean: -18 },
      { t: 22, ease: 'io', ...STAND },
    ],
  },
  airdodge: {
    dur: 26, keys: [
      { t: 0, ...AIR, lean: 18, legF: [75, -110], legB: [55, -100], armF: [100, 90], armB: [80, 90], ...W(0.1, 80, 10, 0) },
      { t: 20, lean: 22 },
      { t: 26, ease: 'out', ...AIR },
    ],
  },
  ledge: {
    loop: true, dur: 48, step: 12, keys: [
      { t: 0, ...STAND, lean: 4, hip: [0, 0], armF: [172, 6], armB: [166, 8], legF: [10, -16], legB: [-6, -10], head: [0, -1], weapon: 10, ...W(0.5, -10, 10, -1) },
      { t: 24, ease: 'io', legF: [6, -12], legB: [-10, -8], ...W(0.5, 12, 16, 0) },
      { t: 48, ease: 'io', legF: [10, -16], legB: [-6, -10], ...W(0.5, -10, 10, -1) },
    ],
  },
  ledgeup: {
    dur: 24, keys: [
      { t: 0, ...STAND, lean: 4, armF: [172, 6], armB: [166, 8], legF: [10, -16], legB: [-6, -10], weapon: 10, ...W(0.5, -10, 10, -1) },
      { t: 11, ease: 'in', lean: 20, armF: [120, 60], armB: [110, 60], legF: [70, -100], legB: [30, -60], ...W(1, 40, -10, -2) },
      { t: 12, ease: 'step', hip: [0, -6], lean: 20, legF: { to: [3, 0] }, legB: { to: [-3, 0] }, armF: [20, 40], armB: [0, 40], ...W(0.6, -20, 0, 1) },
      { t: 24, ease: 'out', ...STAND },
    ],
  },
  win: {
    loop: true, dur: 48, step: 6, keys: [
      { t: 0, ...STAND, headFrame: 'smile', hip: [0, 4], lean: -2, legF: [8, -24], legB: [-10, -14], armF: [118, 30], weapon: 20, armB: [-50, 60], ...W(1, -20, -10, -2) },
      { t: 24, ease: 'io', hip: [0, 7], armF: [128, 24], weapon: 40, ...W(1, 25, -4, -1) },
      { t: 48, ease: 'io', hip: [0, 4], armF: [118, 30], weapon: 20, ...W(1, -20, -10, -2) },
    ],
  },
  lose: {
    loop: true, dur: 40, step: 8, keys: [
      { t: 0, ...STAND, headFrame: 'blink', lean: 8, armF: [10, 20], armB: [5, 20], weapon: 150, head: [0, -1], ...W(0, 4, 40, 0) },
      { t: 20, ease: 'io', armF: [12, 24], ...W(0, 8, 46, 0) },
      { t: 40, ease: 'io', armF: [10, 20], ...W(0, 4, 40, 0) },
    ],
  },
  taunt: {
    dur: 70, keys: [
      { t: 0, ...STAND },
      { t: 10, ease: 'out', headFrame: 'smile', lean: -4, armF: [120, 30], weapon: 20, armB: [-60, 60], ...W(1, -40, -14, 1) },
      { t: 22, ease: 'io', armF: [138, 20], weapon: -40, ...W(1, 0, -6, 0) },
      { t: 34, ease: 'io', armF: [120, 30], weapon: 60, ...W(1, -40, -14, 1) },
      { t: 46, ease: 'io', armF: [138, 20], weapon: -40, ...W(1, 0, -6, 0) },
      { t: 70, ease: 'io', ...STAND },
    ],
  },
  entrance: {
    dur: 44, keys: [
      { t: 0, ...STAND, hip: [0, -6], lean: 16, armF: [60, 100], armB: [60, 100], ...W(0, 90, 30, 0), sx: 1.05, sy: 0.95 },
      { t: 16, ease: 'out', sx: 1, sy: 1 },
      { t: 26, ease: 'out', hip: [0, -1], lean: -4, headFrame: 'smile', armF: [140, 20], ...W(1, -40, -10, 0) },
      { t: 44, ease: 'io', ...STAND },
    ],
  },

  // --- ground normals
  jab: {
    dur: 16, keys: [
      { t: 0, ...STAND },
      { t: 2, headFrame: 'atk', armF: [10, 100], weapon: 60, lean: 0 },
      { t: 4, ease: 'in', armF: [80, 8], weapon: 0, lean: 10, hip: [2, -1], ...W(0.1, -10, -10, -1) },
      { t: 8, armF: [86, 6] },
      { t: 16, ease: 'io', ...STAND },
    ],
  },
  jab2: {
    dur: 18, keys: [
      { t: 0, ...STAND, headFrame: 'atk', armF: [86, 6], weapon: 0, lean: 10, hip: [2, -1] },
      { t: 3, armF: [40, 40], weapon: -40, lean: 6, ...W(0.2, 20, 0, 0) },
      { t: 5, ease: 'in', armF: [112, 8], weapon: 24, lean: 12, hip: [3, -1], ...W(0.4, -30, -14, -1) },
      { t: 10, armF: [118, 8], weapon: 28 },
      { t: 18, ease: 'io', ...STAND },
    ],
  },
  jab3: {
    dur: 36, keys: [
      { t: 0, ...STAND, headFrame: 'atk', armF: [118, 8], weapon: 28, lean: 12, hip: [2, -1] },
      { t: 3, ease: 'in', armF: [75, 10], weapon: 10, ...W(0.5, -30, -14, -2) },
      { t: 6, armF: [95, -10], weapon: -10, ...W(0.6, 20, -6, -1) },
      { t: 9, armF: [70, 15], weapon: 15, ...W(0.5, -30, -14, -2) },
      { t: 12, armF: [100, -12], weapon: -15, ...W(0.6, 20, -6, -1) },
      { t: 15, armF: [72, 12], weapon: 12, ...W(0.5, -30, -14, -2) },
      { t: 17, armF: [-10, 60], weapon: 40, lean: 0 },
      { t: 20, ease: 'in', armF: [100, 0], weapon: 0, lean: 18, hip: [4, -2], legF: { to: [6, 0] }, ...W(0.8, 40, -20, -3) },
      { t: 26, armF: [104, 0] },
      { t: 36, ease: 'io', ...STAND },
    ],
  },
  ftilt: {
    dur: 28, keys: [
      { t: 0, ...STAND },
      { t: 5, headFrame: 'atk', lean: -6, hip: [-1, -1], armF: [-50, 40], weapon: -30, ...W(0.3, 30, 10, 1) },
      { t: 8, ease: 'in', armF: [70, 10], weapon: 10, lean: 16, hip: [3, -2], legF: { to: [7, 0] }, ...W(0.5, -30, -16, -2) },
      { t: 10, armF: [115, 10], weapon: 25 },
      { t: 15, armF: [122, 10] },
      { t: 28, ease: 'io', ...STAND },
    ],
  },
  utilt: {
    dur: 30, keys: [
      { t: 0, ...STAND },
      { t: 3, headFrame: 'atk', armF: [20, 60], weapon: -20, lean: 10, hip: [0, -2], ...W(0.3, 30, 0, 0) },
      { t: 6, ease: 'in', armF: [140, 10], weapon: 20, lean: 0, hip: [0, -1], ...W(0.8, -40, -10, 0) },
      { t: 9, armF: [158, 10], weapon: 24 },
      { t: 11, armF: [120, 20], weapon: 0, ...W(0.6, 10, -4, 0) },
      { t: 13, ease: 'in', armF: [196, 8], weapon: 20, lean: -8, hip: [0, 0], ...W(1, -80, -20, 0) },
      { t: 18, armF: [202, 8] },
      { t: 30, ease: 'io', ...STAND },
    ],
  },
  dtilt: {
    dur: 22, keys: [
      { t: 0, ...STAND, hip: [0, -6], lean: 18, armF: [20, 40], weapon: 20, legF: { to: [4, 0] }, legB: { to: [-4, 0] } },
      { t: 3, headFrame: 'atk', armF: [0, 50], weapon: 10 },
      { t: 5, ease: 'in', armF: [70, 6], weapon: 20, hip: [2, -7], lean: 26, legF: { to: [8, 0] }, ...W(0.3, 30, -10, -1) },
      { t: 9, armF: [76, 6] },
      { t: 22, ease: 'io', ...STAND },
    ],
  },
  dash: {
    dur: 34, keys: [
      { t: 0, ...STAND, headFrame: 'atk', lean: 24, hip: [2, 1], armF: [-30, 60], weapon: 60, legF: [30, -40], legB: [-30, -30], ...W(1, -50, -20, -3) },
      { t: 4, ease: 'in', ...W(1, 40, -20, -3), armF: [85, 5], weapon: 5 },
      { t: 7, ...W(1, -40, -20, -3) },
      { t: 10, ...W(1, 40, -20, -3) },
      { t: 13, ...W(1, -40, -20, -3) },
      { t: 15, armF: [40, 60], weapon: -40 },
      { t: 17, ease: 'in', armF: [120, 10], weapon: 20, ...W(1, 50, -10, -2) },
      { t: 22, hip: [0, -1], legF: { to: [3, 0] }, legB: { to: [-4, 0] } },
      { t: 34, ease: 'io', ...STAND },
    ],
  },

  // --- strong attacks
  fstrong: {
    dur: 52, keys: [
      { t: 0, ...STAND },
      { t: 8, ease: 'out', headFrame: 'atk', lean: -16, hip: [-3, 0], armF: [175, 30], armB: [-70, 40], weapon: 30, legF: { to: [5, 0] }, legB: { to: [-6, 0] }, ...W(1, -50, 20, 2) },
      { t: 13, armF: [168, 30], weapon: 20, lean: -10 },
      { t: 15, ease: 'in', lean: 28, hip: [5, -4], armF: [70, 8], armB: [-80, 30], weapon: 10, legF: { to: [11, 0] }, ...W(0.2, 60, -30, -3) },
      { t: 18, armF: [40, 8], weapon: 6 },
      { t: 32, lean: 26 },
      { t: 52, ease: 'io', ...STAND },
    ],
  },
  ustrong: {
    dur: 46, keys: [
      { t: 0, ...STAND },
      { t: 6, ease: 'out', headFrame: 'atk', hip: [0, -6], lean: 14, armF: [-45, 25], weapon: -60, ...W(1, 60, 20, 1) },
      { t: 10, ease: 'in', hip: [0, 1], lean: -6, armF: [176, 4], weapon: 6, legF: { to: [2, 0] }, legB: { to: [-2, 0] }, ...W(1, -90, -24, -1) },
      { t: 13, ...W(1, -110, -24, -1) },
      { t: 22, armF: [180, 2] },
      { t: 46, ease: 'io', ...STAND },
    ],
  },
  dstrong: {
    dur: 48, keys: [
      { t: 0, ...STAND },
      { t: 6, ease: 'out', headFrame: 'atk', hip: [0, -6], lean: 12, armF: [-50, 30], weapon: -50, legF: { to: [4, 0] }, legB: { to: [-5, 0] }, ...W(0.6, 50, 10, 1) },
      { t: 10, ease: 'in', armF: [62, 4], weapon: 20, hip: [1, -8], lean: 22, legF: { to: [8, 0] }, ...W(0.6, 50, 10, 1) },
      { t: 13, armF: [70, 4] },
      { t: 16, ease: 'in', lean: 4, hip: [-1, -7], ...W(1, 110, -10, 3) },
      { t: 20, ...W(1, 120, -10, 3) },
      { t: 30, ...W(0.6, 60, 0, 1) },
      { t: 48, ease: 'io', ...STAND },
    ],
  },

  // --- aerials
  nair: {
    dur: 36, keys: [
      { t: 0, ...AIR, headFrame: 'atk', legF: [40, -70], legB: [20, -60], armF: [95, 5], weapon: 5, rot: 0, ...W(1, -40, -20, -2) },
      { t: 4, ease: 'out', ...W(1, 40, -20, -2) },
      { t: 22, rot: 360, ...W(1, 40, -20, -2) },
      { t: 26, rot: 360, armF: [120, 10] },
      { t: 36, ease: 'io', ...AIR, rot: 360 },
    ],
  },
  fair: {
    dur: 34, keys: [
      { t: 0, ...AIR },
      { t: 5, headFrame: 'atk', armF: [170, 20], weapon: 25, lean: -6, ...W(1, -40, -10, -1) },
      { t: 8, ease: 'in', armF: [70, 10], weapon: 10, lean: 16, ...W(1, 30, -20, -2) },
      { t: 11, armF: [20, 10], weapon: -4 },
      { t: 18, armF: [12, 10] },
      { t: 34, ease: 'io', ...AIR },
    ],
  },
  bair: {
    dur: 32, keys: [
      { t: 0, ...AIR },
      { t: 5, ease: 'out', headFrame: 'atk', headFlip: false, lean: 14, armF: [60, 40], ...W(1, -60, 10, 1) },
      { t: 8, ease: 'in', lean: -12, legF: [60, -40], legB: [-60, -20], ...W(1, 70, -20, -2) },
      { t: 12, ...W(1, 80, -20, -2) },
      { t: 22, ease: 'io', lean: 0 },
      { t: 32, ease: 'io', ...AIR },
    ],
  },
  uair: {
    dur: 32, keys: [
      { t: 0, ...AIR },
      { t: 3, headFrame: 'atk', armF: [110, 10], weapon: 10, ...W(1, 20, -10, -1) },
      { t: 6, ease: 'in', armF: [170, 4], weapon: 0, lean: -4, ...W(1, -40, -20, -2) },
      { t: 9, armF: [192, 4], weapon: 50 },
      { t: 12, armF: [160, 4], weapon: -50 },
      { t: 15, armF: [192, 4], weapon: 50 },
      { t: 16, armF: [150, 10], weapon: -20 },
      { t: 18, ease: 'in', armF: [190, 4], weapon: 6, lean: -6, ...W(1, -70, -20, -2) },
      { t: 22, armF: [194, 4] },
      { t: 32, ease: 'io', ...AIR },
    ],
  },
  dair: {
    dur: 42, keys: [
      { t: 0, ...AIR },
      { t: 8, ease: 'out', headFrame: 'atk', armF: [150, 30], weapon: 20, legF: [40, -70], legB: [20, -60], hip: [0, 2], ...W(1, -60, -10, -1) },
      { t: 12, armF: [140, 30], weapon: 30 },
      { t: 14, ease: 'in', armF: [0, 0], weapon: 0, lean: 6, legF: [5, -10], legB: [-5, -10], hip: [0, 0], ...W(0.1, 30, 20, 0) },
      { t: 24, armF: [4, 0] },
      { t: 42, ease: 'io', ...AIR },
    ],
  },

  // --- specials
  nspecial: {
    dur: 40, keys: [
      { t: 0, ...STAND },
      { t: 8, ease: 'out', headFrame: 'blink', lean: -10, hip: [-1, 0], armF: [60, 110], weapon: 60, armB: [-30, 60], ...W(0.4, -20, 14, 1) },
      { t: 12, headFrame: 'blow' },
      { t: 14, ease: 'in', lean: 12, hip: [2, -1], armF: [70, 60], weapon: 30, ...W(0.7, 30, -20, -2) },
      { t: 26, armF: [72, 58] },
      { t: 40, ease: 'io', ...STAND },
    ],
  },
  sspecial: {
    dur: 46, keys: [
      { t: 0, ...STAND, headFrame: 'atk', hip: [0, -2], pivot: [0, 20] },
      { t: 6, ease: 'out', lean: -16, hip: [-1, 2], armF: [160, 20], weapon: 20, legF: [20, -40], legB: [-10, -30], ...W(1, -70, 14, 0) },
      { t: 9, ease: 'in', rot: 72, lean: 0, hip: [0, 0], armF: [178, 0], weapon: 0, armB: [-10, 10], legF: [-6, 4], legB: [-16, 8], ...W(0.05, 10, -40, -4) },
      { t: 20, rot: 66, ...W(0.12, -10, -44, -3) },
      { t: 32, rot: 72, ...W(0.05, 10, -40, -4) },
      { t: 38, ease: 'out', rot: 0, lean: 10, armF: [60, 60], weapon: 30, legF: [12, -35], legB: [-8, -20], ...W(1, -30, -10, -1) },
      { t: 46, ease: 'io', ...AIR, pivot: [0, 20] },
    ],
  },
  diveback: {
    dur: 22, keys: [
      { t: 0, ...AIR, headFrame: 'smile', lean: -20, armF: [140, 20], ...W(1, -60, 10, 1) },
      { t: 6, ease: 'io', ...W(1, 50, -10, -1) },
      { t: 12, ease: 'io', ...W(1, -40, -10, -1) },
      { t: 22, ease: 'io', ...AIR },
    ],
  },
  uspecial: {
    dur: 42, keys: [
      { t: 0, ...STAND, headFrame: 'blink', hip: [0, -4], lean: 10, armF: [70, 100], armB: [60, 100], weapon: 70, ...W(0.3, 100, 30, 0), sx: 1, sy: 1 },
      { t: 5, ease: 'in', sx: 0.8, sy: 1.15, ...W(0.1, 120, 40, 0) },
      { t: 15, ease: 'step', ...AIR, headFrame: 'atk', armF: [160, 10], armB: [-150, 10], weapon: 10, sx: 1.1, sy: 0.92, ...W(1, -60, -24, -3) },
      { t: 20, ease: 'out', sx: 1, sy: 1, ...W(1, 30, -14, -2) },
      { t: 28, ease: 'io', ...W(1, -20, -10, -2) },
      { t: 42, ease: 'io', armF: [150, -20], armB: [-150, 20], headFrame: 'idle', ...W(0.6, 10, 10, -2) },
    ],
  },
  dspecial: {
    dur: 34, keys: [
      { t: 0, ...STAND },
      { t: 5, ease: 'out', headFrame: 'atk', lean: -8, hip: [-1, -1], armF: [140, 40], weapon: 30, ...W(0.5, -30, 10, 1) },
      { t: 9, ease: 'in', lean: 14, hip: [2, -2], armF: [88, 4], weapon: -4, legF: { to: [6, 0] }, ...W(0.8, 30, -16, -2) },
      { t: 18, armF: [90, 4], weapon: 4 },
      { t: 34, ease: 'io', ...STAND },
    ],
  },
  hexburst: {
    dur: 30, keys: [
      { t: 0, ...STAND, headFrame: 'atk' },
      { t: 4, ease: 'out', lean: -4, armF: [40, 100], weapon: 60, ...W(0.6, 20, 10, 0) },
      { t: 7, ease: 'in', lean: -8, armF: [178, 4], weapon: 0, hip: [0, 0], ...W(1, -60, -20, -1) },
      { t: 16, armF: [176, 6] },
      { t: 30, ease: 'io', ...STAND },
    ],
  },
  throwu: {
    dur: 28, keys: [
      { t: 0, ...STAND, lean: 8, hip: [0, -4], armF: [70, 40], armB: [60, 40] },
      { t: 8, ease: 'in', lean: -4, hip: [0, 2], armF: [176, 4], armB: [170, 6], ...W(1, -70, -20, -2) },
      { t: 16, lean: -4, ...W(1, 20, -10, 0) },
      { t: 28, ease: 'io', ...STAND },
    ],
  },
  throwd: {
    dur: 30, keys: [
      { t: 0, ...STAND, lean: 4, armF: [100, 40], weapon: 60 },
      { t: 8, ease: 'io', headFrame: 'blow', armF: [60, 100], weapon: 80, lean: 18, ...W(0.5, 30, -10, 0) },
      { t: 18, armF: [40, 100] },
      { t: 30, ease: 'io', ...STAND },
    ],
  },
};

// ---------------------------------------------------------------------------
// Hex Mark helpers

const MARK_TIME = 480;

function markVictim(f, world) {
  const m = f.data && f.data.mark;
  if (!m) return null;
  const v = world.fighters[m.id];
  if (!v || v.dead || !v.alive || v === f) return null;
  return v;
}

function hexPower(f) {
  const m = f.data && f.data.mark;
  return m ? Math.min(1, m.dealt / 40) : 0;
}

function brand(f, t, world) {
  if (!t || t === f || t.dead) return;
  f.data.mark = { id: t.id, t: MARK_TIME, dealt: 0, prev: t.pct };
  const c = t.center();
  f.fx('vesper:sigil', { world: true, x: c[0], y: c[1] - 4 });
  f.sfx('ping', 0.7);
  void world;
}

function detonate(f, world) {
  const v = markVictim(f, world);
  const m = f.data.mark;
  f.data.mark = null;
  if (!v || !m) { f.sfx('whoosh', 0.4); return; }
  const k = Math.min(1, m.dealt / 40);
  const c = v.center();
  world.burst(f, {
    x: c[0], y: c[1], r: 15 + k * 8,
    dmg: 4 + k * 12, angle: 48, bkb: 2.2 + k * 1.1, kbg: 2.0 + k * 4.0,
    element: 'dark', dir: v.x >= f.x ? 'right' : 'left', hitlag: 1.2,
  });
  f.fx('vesper:hexboom', { world: true, x: c[0], y: c[1] });
  f.sfx(k > 0.6 ? 'explode' : 'zap', 0.5 + k * 0.5);
  if (k > 0.6) world.emit({ type: 'shake', amt: 3 + k * 3 });
}

// Teleport target: step back along the path until clear of solid terrain;
// a spot just under a floor surface is lifted onto it.
function clearSpot(f, world, x0, y0, x1, y1) {
  const st = world.stage, w = f.stats.w, h = f.stats.h;
  const inside = (x, y) => {
    for (const p of st.platforms) {
      if (p.type !== 'solid') continue;
      if (x + w > p.x && x - w < p.x + p.w && y > p.y + 1 && y - h < p.y + p.h) return p;
    }
    return null;
  };
  for (let k = 1; k >= 0; k -= 0.1) {
    const x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k;
    const p = inside(x, y);
    if (!p) return [x, y];
    if (y - p.y <= 18 && !inside(x, p.y - 0.5)) return [x, p.y - 0.5];
  }
  return [x0, y0];
}

// ---------------------------------------------------------------------------
// Moves

const TRAIL = (start, end) => ({ tip: 'wTip', base: 'wMid', col: 'g', start, end });
const DARK = { element: 'dark' };

const moves = {
  jab: {
    anim: 'jab', total: 16, sfx: { 3: 'swingS' }, next: { from: 7, move: 'jab2' },
    hitboxes: [
      { start: 3, end: 5, at: 'wTip', r: 5, dmg: 2, angle: 78, bkb: 1.6, kbg: 0.3 },
      { start: 3, end: 5, at: 'handF', r: 4, dmg: 2, angle: 78, bkb: 1.6, kbg: 0.3 },
    ],
  },
  jab2: {
    anim: 'jab2', total: 18, sfx: { 4: 'swingS' }, next: { from: 8, move: 'jab3' }, trail: TRAIL(3, 8),
    hitboxes: [
      { start: 4, end: 6, at: 'wTip', r: 5, dmg: 2, angle: 80, bkb: 1.7, kbg: 0.3 },
      { start: 4, end: 6, at: 'wMid', r: 5, dmg: 2, angle: 80, bkb: 1.7, kbg: 0.3 },
    ],
  },
  // Moonlit flurry: rapid wand pokes, then a flick.
  jab3: {
    anim: 'jab3', total: 36, sfx: { 3: 'swingS', 9: 'swingS', 15: 'swingS', 19: 'swingM' }, trail: TRAIL(18, 24),
    hitboxes: [
      { start: 3, end: 15, at: 'wTip', r: 6, dmg: 1, angle: 70, fixed: 2.0, rehit: 4, group: 0, hitlag: 0.5, selfLag: 1 },
      { start: 3, end: 15, at: 'wMid', r: 5, dmg: 1, angle: 70, fixed: 2.0, rehit: 4, group: 0, hitlag: 0.5, selfLag: 1 },
      { start: 19, end: 22, at: 'wTip', r: 7, dmg: 3, angle: 40, bkb: 2.6, kbg: 1.6, group: 1, ...DARK },
      { start: 19, end: 22, at: 'wMid', r: 6, dmg: 3, angle: 40, bkb: 2.6, kbg: 1.6, group: 1, ...DARK },
    ],
  },
  ftilt: {
    anim: 'ftilt', total: 28, sfx: { 6: 'swingM' }, trail: TRAIL(7, 13),
    hitboxes: [
      { start: 7, end: 10, at: 'wTip', r: 6, dmg: 7, angle: 36, bkb: 2.7, kbg: 2.2 },
      { start: 7, end: 10, at: 'wMid', r: 5, dmg: 6, angle: 36, bkb: 2.6, kbg: 2.0 },
    ],
  },
  utilt: {
    anim: 'utilt', total: 30, sfx: { 5: 'swingS', 12: 'swingM' }, trail: TRAIL(5, 18),
    hitboxes: [
      { start: 6, end: 9, at: 'wTip', r: 6, dmg: 3, angle: 96, bkb: 2.4, kbg: 0.4, group: 0 },
      { start: 6, end: 9, at: 'wMid', r: 6, dmg: 3, angle: 96, bkb: 2.4, kbg: 0.4, group: 0 },
      { start: 13, end: 16, at: 'wTip', r: 7, dmg: 4, angle: 88, bkb: 2.8, kbg: 2.0, group: 1 },
      { start: 13, end: 16, at: 'head', off: [0, 6], r: 8, dmg: 4, angle: 88, bkb: 2.8, kbg: 2.0, group: 1 },
    ],
  },
  dtilt: {
    anim: 'dtilt', total: 22, sfx: { 4: 'swingS' }, trail: TRAIL(4, 9),
    hitboxes: [
      { start: 5, end: 7, at: 'wTip', r: 5, dmg: 5, angle: 24, bkb: 2.5, kbg: 1.5 },
      { start: 5, end: 7, at: 'wMid', r: 5, dmg: 4, angle: 24, bkb: 2.4, kbg: 1.4 },
    ],
  },
  // Flit: a fluttering skip forward, wings beating, ends in a wand flick.
  dash: {
    anim: 'dash', total: 34, friction: 0.35, sfx: { 3: 'whoosh', 16: 'swingM' }, trail: TRAIL(16, 21),
    vel: [{ f: 1, vx: 3.4 }, { from: 2, to: 13, vx: 3.0 }],
    hitboxes: [
      { start: 4, end: 13, at: 'chest', off: [5, 0], r: 9, dmg: 1.5, angle: 60, fixed: 2.4, rehit: 4, group: 0, hitlag: 0.5, selfLag: 1 },
      { start: 17, end: 20, at: 'wTip', r: 7, dmg: 4, angle: 55, bkb: 2.9, kbg: 2.0, group: 1 },
      { start: 17, end: 20, at: 'chest', off: [8, 0], r: 7, dmg: 4, angle: 55, bkb: 2.9, kbg: 2.0, group: 1 },
    ],
  },

  // Crescent Slam — the honest kill move.
  fstrong: {
    anim: 'fstrong', total: 52, charge: { frame: 8, max: 60, mult: 0.4 }, sfx: { 14: 'swingL' }, trail: TRAIL(14, 20),
    events: { 17: (f) => { f.fx('vesper:moonflash', { x: 26, y: 8 }); f.sfx('zap', 0.5); } },
    hitboxes: [
      { start: 16, end: 19, at: 'wTip', r: 8, dmg: 16, angle: 38, bkb: 3.4, kbg: 6.4, ...DARK },
      { start: 16, end: 19, at: 'wMid', r: 7, dmg: 14, angle: 38, bkb: 3.2, kbg: 5.8, ...DARK },
    ],
  },
  // Wing Clap — both wings snap shut overhead.
  ustrong: {
    anim: 'ustrong', total: 46, charge: { frame: 6, max: 60, mult: 0.4 }, sfx: { 9: 'swingL' },
    events: { 11: (f) => f.fx('vesper:motes', { x: 0, y: 44 }) },
    hitboxes: [
      { start: 10, end: 14, at: 'head', off: [-2, 12], r: 11, dmg: 13, angle: 88, bkb: 3.3, kbg: 5.6, element: 'wind' },
      { start: 10, end: 14, at: 'wTip', r: 7, dmg: 12, angle: 85, bkb: 3.2, kbg: 5.2, element: 'wind' },
      { start: 9, end: 10, at: 'chest', off: [6, 4], r: 7, dmg: 8, angle: 90, bkb: 3.0, kbg: 3.0, element: 'wind' },
    ],
  },
  // Dusk Sweep — wand in front, then the wings sweep behind.
  dstrong: {
    anim: 'dstrong', total: 48, charge: { frame: 6, max: 60, mult: 0.4 }, sfx: { 9: 'swingM', 15: 'swingL' }, trail: TRAIL(9, 14),
    hitboxes: [
      { start: 10, end: 13, at: 'wTip', r: 7, dmg: 12, angle: 28, bkb: 3.2, kbg: 5.0 },
      { start: 10, end: 13, at: 'wMid', r: 6, dmg: 11, angle: 28, bkb: 3.2, kbg: 4.6 },
      { start: 16, end: 19, at: 'hip', off: [-16, -4], r: 9, dmg: 12, angle: 150, bkb: 3.3, kbg: 5.2, element: 'wind' },
    ],
  },

  // Moth Waltz — a fluttering spin that drags foes along.
  nair: {
    anim: 'nair', total: 36, landLag: 6, autocancel: [3, 28], sfx: { 4: 'whoosh', 22: 'swingM' },
    hitboxes: [
      { start: 5, end: 20, at: 'chest', r: 13, dmg: 1.5, angle: 70, fixed: 2.2, rehit: 5, group: 0, hitlag: 0.5, selfLag: 1, element: 'wind' },
      { start: 22, end: 25, at: 'chest', r: 13, dmg: 3, angle: 45, bkb: 2.8, kbg: 2.2, group: 1, dir: 'away' },
    ],
  },
  fair: {
    anim: 'fair', total: 34, landLag: 8, autocancel: [4, 22], sfx: { 6: 'swingM' }, trail: TRAIL(6, 13),
    hitboxes: [
      { start: 7, end: 11, at: 'wTip', r: 7, dmg: 8, angle: 48, bkb: 2.7, kbg: 3.0 },
      { start: 7, end: 11, at: 'wMid', r: 6, dmg: 7, angle: 48, bkb: 2.6, kbg: 2.6 },
    ],
  },
  // Wing Buffet — her strongest aerial.
  bair: {
    anim: 'bair', total: 32, landLag: 10, autocancel: [3, 22], sfx: { 7: 'swingL' },
    hitboxes: [
      { start: 8, end: 11, at: 'chest', off: [-15, 4], r: 10, dmg: 11, angle: 145, bkb: 3.0, kbg: 4.6, element: 'wind' },
      { start: 8, end: 11, at: 'chest', off: [-6, 0], r: 7, dmg: 9, angle: 145, bkb: 2.8, kbg: 3.4, element: 'wind' },
    ],
  },
  uair: {
    anim: 'uair', total: 32, landLag: 7, autocancel: [3, 24], sfx: { 5: 'swingS', 10: 'swingS', 16: 'swingM' }, trail: TRAIL(5, 20),
    hitboxes: [
      { start: 6, end: 15, at: 'wTip', r: 7, dmg: 1.5, angle: 90, fixed: 2.6, rehit: 4, group: 0, hitlag: 0.5, selfLag: 1 },
      { start: 6, end: 15, at: 'head', off: [0, 5], r: 7, dmg: 1.5, angle: 90, fixed: 2.6, rehit: 4, group: 0, hitlag: 0.5, selfLag: 1 },
      { start: 17, end: 19, at: 'wTip', r: 8, dmg: 4, angle: 84, bkb: 2.8, kbg: 2.6, group: 1 },
      { start: 17, end: 19, at: 'head', off: [0, 5], r: 8, dmg: 4, angle: 84, bkb: 2.8, kbg: 2.6, group: 1 },
    ],
  },
  // Pin Drop — wings fold and the wand stabs straight down. Small sweet spot spikes.
  dair: {
    anim: 'dair', total: 42, landLag: 14, autocancel: [5, 32], sfx: { 13: 'swingM' },
    gravity: (t) => (t < 13 ? 0.45 : 1.2),
    vel: [{ f: 13, vy: -3.2 }],
    // she hangs in the air for a beat (even out of a fast-fall), then drops
    onFrame: (f, w, t) => { if (t < 13) { f.fastfall = false; if (f.vy > 0.6) f.vy = 0.6; } },
    hitboxes: [
      { start: 14, end: 16, at: 'wTip', r: 5, dmg: 10, angle: 278, bkb: 2.4, kbg: 3.8, ...DARK },
      { start: 14, end: 24, at: 'wMid', r: 5, dmg: 6, angle: 70, bkb: 2.4, kbg: 1.8 },
      { start: 17, end: 24, at: 'wTip', r: 5, dmg: 6, angle: 70, bkb: 2.4, kbg: 1.8 },
    ],
  },

  // Throws
  fthrow: { anim: 'throwf', total: 28, throw: { release: 9, dmg: 7, angle: 38, bkb: 4.0, kbg: 2.4, element: 'wind' } },
  bthrow: { anim: 'throwb', total: 30, throw: { release: 11, dmg: 8, angle: 140, bkb: 4.2, kbg: 2.6 } },
  uthrow: {
    anim: 'throwu', total: 28, throw: { release: 9, dmg: 6, angle: 90, bkb: 4.2, kbg: 2.2, element: 'wind' },
    events: { 9: (f) => f.fx('vesper:motes', { x: 6, y: 36 }) },
  },
  // Sleep-dust: a puff to the face that slows the victim.
  dthrow: {
    anim: 'throwd', total: 30, throw: { release: 11, dmg: 5, angle: 76, bkb: 3.4, kbg: 1.4, effect: { type: 'slow', dur: 120 } },
    events: { 10: (f) => f.fx('vesper:motes', { x: 12, y: 18 }) },
  },

  // LULLABY DUST — a slow lingering cloud of moondust. Two at most.
  nspecial: {
    anim: 'nspecial', total: 40, sfx: { 14: 'whoosh' },
    events: {
      14: (f, w) => {
        const mine = w.projectiles.filter((p) => p.owner === f.id && p.name === 'dust' && !p.dead);
        while (mine.length >= 2) { const old = mine.shift(); old.life = Math.min(old.life, old.age + 12); old.data.fading = true; }
        f.shoot('dust', { x: 15, y: 24, vx: f.ground ? 1.5 : 1.8, vy: 0 });
      },
    },
    ai: { type: 'projectile', range: [20, 130], air: true },
  },

  // FLUTTER DIVE — tuck the wings and swoop; hold up/down to bend the path.
  sspecial: {
    anim: 'sspecial', total: 46, limit: 1, noDrift: true, gravity: 0, edgeSlide: true, keepSpeed: false, friction: 0.15,
    landLag: 12, ledgeSnap: 12, sfx: { 8: 'whoosh' },
    onStart: (f) => { f.moveData.vy = 0; },
    onFrame: (f, w, t) => {
      if (t < 8) { f.vx *= 0.8; f.vy = t < 4 ? -1.2 : -0.4; return; }
      if (t === 8) { f.vx = f.facing * 5.0; f.vy = 1.0; }
      if (t > 8 && t <= 32) {
        const steer = f.inp.y; // -1 up, +1 down
        const target = 0.45 + steer * 2.6;
        f.vy += Math.max(-0.35, Math.min(0.35, target - f.vy));
        const sp = Math.abs(f.vx);
        f.vx = f.facing * Math.max(3.6, sp - 0.04);
        if (t % 3 === 0) f.fx('vesper:motes', { x: -10, y: 18 });
      }
      if (t > 32) { f.vx *= 0.92; f.vy = Math.min(f.vy + 0.12, 1.6); }
    },
    onHit: (f, t, hb, w) => {
      f.moveData.hit = true;
      f.startMove('diveback');
    },
    // A whiffed dive leaves her wings spent: no more flutter jumps, and fully
    // helpless if Moonrise is already used. A hit flutters her back instead.
    onEnd: (f) => {
      if (f.ground || f.state !== 'attack' || (f.moveData && f.moveData.hit)) return;
      f.jumpsUsed = f.stats.jumps;
      if ((f.usedMoves.uspecial || 0) >= 1) f.setState('helpless');
    },
    hitboxes: [
      { start: 9, end: 32, at: 'chest', r: 9, dmg: 8, angle: 42, bkb: 3.0, kbg: 3.0, element: 'wind' },
      { start: 9, end: 32, at: 'wTip', r: 6, dmg: 8, angle: 42, bkb: 3.0, kbg: 3.0, element: 'wind' },
    ],
    ai: { type: 'rush', range: [30, 130], recovery: 'side', air: true },
  },
  diveback: {
    anim: 'diveback', total: 22, special: true, noDrift: false, drift: 0.6,
    vel: [{ f: 0, vx: -1.6, vy: 3.2 }],
    gravity: 0.6,
  },

  // MOONRISE — dissolve into moths and reappear in the held direction.
  uspecial: {
    anim: 'uspecial', total: 42, limit: 1, helpless: true, ledgeSnap: 16, drift: 0.6, landLag: 14,
    gravity: (t) => (t < 15 ? 0 : t < 24 ? 0.3 : 0.8),
    vel: [{ from: 0, to: 14, vx: 0, vy: 0 }],
    onStart: (f) => {
      const ix = f.inp.x, iy = f.inp.y;
      f.moveData.dir = Math.hypot(ix, iy) > 0.5 ? [ix, iy] : [0, -1];
    },
    onFrame: (f, w, t) => {
      if (t <= 1) { const ix = f.inp.x, iy = f.inp.y; if (Math.hypot(ix, iy) > 0.5) f.moveData.dir = [ix, iy]; }
      if (t === 2 || t === 8) f.fx('vesper:moths', { x: 0, y: 18 });
      if (t === 5) { f.invisible = true; f.intang = Math.max(f.intang, 13); f.sfx('whoosh', 0.7); }
      if (t === 15) {
        const d = f.moveData.dir || [0, -1];
        let a = Math.atan2(d[1], d[0]);
        a = Math.round(a / (Math.PI / 4)) * (Math.PI / 4);
        const ux = Math.cos(a), uy = Math.sin(a);
        const D = 84;
        const [nx, ny] = clearSpot(f, w, f.x, f.y, f.x + ux * D, f.y + uy * D);
        f.x = nx; f.y = ny; f.px = nx; f.py = ny;
        f.ground = null; f.moveAir = true;
        if (Math.abs(ux) > 0.3) f.facing = ux > 0 ? 1 : -1;
        f.vx = ux * 1.6; f.vy = uy * 1.6 - 0.6;
        f.invisible = false;
        w.burst(f, { x: f.x, y: f.y - f.stats.h * 0.5, r: 15, dmg: 5, angle: 80, bkb: 3.2, kbg: 2.4, element: 'dark' });
        f.fx('vesper:moths', { x: 0, y: 18 });
        f.fx('vesper:sigil', { x: 0, y: 17 });
        f.sfx('zap', 0.6);
      }
    },
    onLand: (f) => f.mf < 16, // keep dissolving if she touches down mid-teleport
    onEnd: (f) => { f.invisible = false; },
    onInterrupt: (f) => { f.invisible = false; },
    ai: { type: 'recovery' },
  },

  // HEX MARK — a short wand gesture that brands a foe with a moon sigil.
  dspecial: {
    anim: 'dspecial', total: 34, canUse: (f, w) => !markVictim(f, w), fallback: 'hexburst',
    sfx: { 8: 'swingS' }, trail: TRAIL(8, 13), landLag: 8,
    events: { 9: (f) => f.fx('vesper:spark', { x: 18, y: 20 }) },
    onHit: (f, t, hb, w) => brand(f, t, w),
    hitboxes: [
      { start: 9, end: 12, at: 'wTip', r: 9, dmg: 2, angle: 70, bkb: 0, kbg: 0, noFlinch: true, hitlag: 0.6, ...DARK },
      { start: 9, end: 12, at: 'wMid', r: 6, dmg: 2, angle: 70, bkb: 0, kbg: 0, noFlinch: true, hitlag: 0.6, ...DARK },
    ],
    ai: { type: 'attack', air: true, trigger: (f, w) => { const m = f.data && f.data.mark; return !!(m && markVictim(f, w) && (m.dealt >= 26 || (m.dealt >= 12 && m.t < 90))); } },
  },
  // ...and the detonation, used automatically while a mark is active.
  hexburst: {
    anim: 'hexburst', total: 30, special: true, landLag: 8, sfx: { 4: 'charge' },
    events: { 7: (f, w) => detonate(f, w) },
  },
};

// ---------------------------------------------------------------------------
// Projectiles and effects

const projectiles = {
  dust: {
    r: 13, life: 150, hp: 2, collide: 'none', pierce: true, reflectable: true,
    hit: (p) => (p.data.fading ? null : { dmg: 1, angle: 80, fixed: 1.6, rehit: 20, hitlag: 0.4, element: 'light', effect: { type: 'slow', dur: 110 } }),
    onFrame: (p) => {
      p.vx *= 0.975;
      p.vy = Math.sin(p.age / 14) * 0.22 - 0.05;
    },
    alpha: (p) => Math.max(0.25, Math.min(0.95, (p.life - p.age) / 40, p.age / 6)),
    frame: (p) => {
      const left = p.life - p.age, b = Math.floor(p.age / 8);
      if (left < 18 || p.data.fading) return 6 + (b & 1);
      if (left < 45) return 4 + (b & 1);
      return b % 4;
    },
    sprite: {
      size: [38, 32], frames: 8, fps: 8, outline: false,
      draw(L, i) {
        const fade = i >= 6 ? 2 : i >= 4 ? 1 : 0;
        const ph = (i % 4) * 1.57;
        const puffs = [[-8, 0, 6.5], [0, 4, 8], [8, -1, 6.5], [-1, -5, 6], [4, 7, 4.5], [-6, 6, 3.5]];
        if (fade < 2) {
          for (const [x, y, r] of puffs) L.disc(x + Math.round(Math.sin(ph + x) * 0.8), y, r - fade * 1.5, fade ? 'm' : 'w');
          for (const [x, y, r] of puffs) L.disc(x - 1, y + 1, (r - fade * 1.5) * 0.6, fade ? 'w' : 'M');
          if (!fade) L.disc(-2, 4, 2, 'W');
        }
        // glittering motes
        for (let k = 0; k < 9; k++) {
          const a = ph * 0.6 + k * 0.7;
          const d = 4 + ((k * 5) % 9);
          const x = Math.cos(a) * d * 1.2, y = Math.sin(a) * d * 0.8;
          L.px(x, y, k % 3 === 0 ? 'W' : k % 3 === 1 ? 'g' : 't');
        }
      },
    },
    onDeath: (p, w) => w.emit({ type: 'fx', name: 'spark', x: p.x, y: p.y, dir: 1 }),
  },
};

const fx = {
  sigil: {
    size: [30, 30], frames: 6, fps: 15, loop: false, outline: false,
    draw(L, i) {
      const r = [3, 6, 9, 11, 12, 13][i];
      L.ring(0, 0, r, i < 4 ? 'g' : 'G');
      if (i < 5) L.ring(0, 0, Math.max(1, r - 3), 't');
      for (let k = 0; k < 6; k++) {
        const a = k * 1.047 + i * 0.25;
        L.px(Math.cos(a) * (r + 1), Math.sin(a) * (r + 1), 'W');
      }
      if (i < 3) { L.disc(0, 0, 2.5, 'g'); L.disc(1, 1, 2, '#00000000'); for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) if ((x - 1) * (x - 1) + (y - 1) * (y - 1) <= 3) L.erase(x, y); }
    },
  },
  hexboom: {
    size: [48, 48], frames: 7, fps: 16, loop: false, outline: false,
    draw(L, i) {
      const r = [5, 10, 15, 18, 20, 21, 22][i];
      if (i < 5) {
        L.disc(0, 0, r, i < 2 ? 'v' : 'P');
        L.disc(0, 0, r * 0.65, i < 3 ? 'e' : 'm');
        if (i < 2) L.disc(0, 0, r * 0.3, 'W');
      }
      if (i >= 2) for (let y = -24; y <= 24; y++) for (let x = -24; x <= 24; x++) if (x * x + y * y <= (r - [0, 0, 6, 5, 4, 3, 2][i]) ** 2 && i >= 4) L.erase(x, y);
      L.ring(0, 0, r + 1, i < 5 ? 'g' : 'G');
      for (let k = 0; k < 8; k++) {
        const a = k * 0.785 + 0.3;
        const d = r + 2 + (i & 1);
        L.px(Math.cos(a) * d, Math.sin(a) * d, k & 1 ? 't' : 'W');
      }
    },
  },
  moonflash: {
    size: [30, 30], frames: 5, fps: 15, loop: false, outline: false,
    draw(L, i) {
      const r = [5, 9, 11, 12, 12][i];
      for (let y = -13; y <= 13; y++) for (let x = -13; x <= 13; x++) {
        const o = x * x + y * y <= r * r;
        const inn = (x + r * 0.45) * (x + r * 0.45) + y * y <= (r * 0.85) ** 2;
        if (o && !inn) L.px(x, y, i < 2 ? 'W' : i < 4 ? 'g' : 'G');
      }
      if (i < 3) for (let k = 0; k < 5; k++) L.px(r + 2, -6 + k * 3, 't');
    },
  },
  moths: {
    size: [40, 40], frames: 8, fps: 14, loop: false, outline: false,
    draw(L, i) {
      const pts = [[-6, 2], [5, 5], [0, -6], [8, -3], [-8, -5], [2, 9]];
      for (let k = 0; k < pts.length; k++) {
        const s = 1 + i * 0.45;
        const x = pts[k][0] * s + Math.sin(i * 1.3 + k) * 2, y = pts[k][1] * s - i * 1.2;
        const up = (i + k) & 1;
        if (i > 6 && k & 1) continue;
        L.px(x, y, 'e');
        L.px(x - 1, y + (up ? 1 : 0), k % 3 ? 'M' : 'w'); L.px(x + 1, y + (up ? 1 : 0), k % 3 ? 'M' : 'w');
        if (!up) { L.px(x - 2, y, 'M'); L.px(x + 2, y, 'M'); }
        if (k === 1) L.px(x, y + 1, 't');
      }
    },
  },
  motes: {
    size: [20, 20], frames: 6, fps: 12, loop: false, outline: false,
    draw(L, i) {
      for (let k = 0; k < 7; k++) {
        const a = k * 0.9 + i * 0.3, d = 2 + i * 1.3 + (k % 3);
        if (i > 3 && k % 2) continue;
        L.px(Math.cos(a) * d, Math.sin(a) * d + i * 0.5, k % 3 === 0 ? 'W' : k % 3 === 1 ? 'g' : 'M');
      }
    },
  },
  spark: {
    size: [16, 16], frames: 4, fps: 15, loop: false, outline: false,
    draw(L, i) {
      const r = [2, 4, 5, 6][i];
      L.line(-r, 0, r, 0, i < 2 ? 'W' : 'g', 1); L.line(0, -r, 0, r, i < 2 ? 'W' : 'g', 1);
      if (i < 3) L.disc(0, 0, 1, 't');
    },
  },
};

// ---------------------------------------------------------------------------
// Portrait: a hand-lit 48×48 bust. Parts are drawn on separate layers and
// outlined individually so overlaps keep their dark edges.

function part(L, fn) {
  const B = new L.buf.constructor(L.buf.w, L.buf.h);
  const P = new L.constructor(B, L.pal, L.ox, L.oy);
  fn(P);
  B.outline(L.c('o'));
  L.buf.blit(B, 0, 0);
}

function portrait(L) {
  // wings
  part(L, (P) => {
    for (const s of [-1, 1]) {
      P.poly([[s * 3, 14], [s * 10, 30], [s * 17, 43], [s * 23, 44], [s * 23, 33], [s * 20, 22], [s * 12, 13]], 'w');
      P.poly([[s * 4, 12], [s * 16, 15], [s * 23, 10], [s * 23, 2], [s * 16, 0], [s * 8, 4]], 'w');
    }
    P.shade('w', 'm', 'M');
    for (const s of [-1, 1]) {
      // pale margins
      for (let y = 34; y <= 43; y++) P.px(s * 22, y, 'M');
      P.line(s * 18, 43, s * 21, 44, 'M', 1);
      // dark vein bands
      P.line(s * 6, 18, s * 18, 38, 'm', 1);
      P.line(s * 9, 9, s * 21, 6, 'm', 1);
      // eye-spots
      P.disc(s * 16, 31, 3.6, 'g'); P.disc(s * 16, 31, 2.8, 'T'); P.disc(s * 16, 31, 2, 't');
      P.disc(s * 16, 31, 1, 'e'); P.px(s * 16 - 1, 32, 'W');
      P.disc(s * 17, 6, 2.2, 'T'); P.disc(s * 17, 6, 1.2, 't'); P.px(s * 17, 6, 'e');
    }
  });
  // feathery antennae: narrow plumes with chevron barbs, curling outward
  part(L, (P) => {
    for (const sd of [-1, 1]) {
      const N = 24, pts = [];
      for (let k = 0; k <= N; k++) {
        const u = k / N;
        pts.push([sd * (2.5 + u * 4 + u * u * 9), 35 + u * 11.5 - u * u * 1.5]);
      }
      const nrm = (k) => {
        const [x, y] = pts[k], [qx, qy] = pts[k - 1];
        const dx = x - qx, dy = y - qy, m = Math.hypot(dx, dy) || 1;
        return [dx / m, dy / m, -dy / m, dx / m];
      };
      const wid = (k) => 0.4 + Math.sin((k / N) * Math.PI * 0.92) * 2.3;
      for (let k = 3; k <= N; k++) {
        const [, , nx, ny] = nrm(k), [x, y] = pts[k], wd = wid(k);
        P.line(x - nx * wd, y - ny * wd, x + nx * wd, y + ny * wd, 'F', 1);
      }
      for (let k = 5; k <= N - 2; k += 3) {
        const [tx, ty, nx, ny] = nrm(k), [x, y] = pts[k], wd = wid(k);
        for (const side of [-1, 1]) P.line(x, y, x + nx * wd * side + tx * 1.5, y + ny * wd * side + ty * 1.5, side === -sd ? 'F' : 'f', 1);
        P.px(x + nx * wd * -sd, y + ny * wd * -sd, 'G');
      }
      for (let k = 1; k <= N; k++) P.line(pts[k - 1][0], pts[k - 1][1], pts[k][0], pts[k][1], 'G', 1);
      P.px(pts[N][0], pts[N][1], 'g');
    }
  });
  // dress / shoulders
  part(L, (P) => {
    P.ellipse(0, 0, 14, 9, 'p');
    P.shade('p', 'P', 'q');
    P.line(-4, 0, -7, 7, 'q', 1);
    P.disc(0, 3, 2, 'g'); P.px(-1, 4, 'W'); P.px(1, 2, 'G');
  });
  // head: pale face under a fluffy cap
  part(L, (P) => {
    P.ellipse(0, 22, 9, 9, 's');
    P.poly([[-5, 16], [5, 16], [1.5, 12.5], [-1.5, 12.5]], 's');
    // light from the top-left: shade the right cheek and jaw
    for (let y = 12; y <= 30; y++) for (let x = -9; x <= 9; x++) {
      const dx = x / 8.5, dy = (y - 22) / 9;
      if (dx * dx + dy * dy <= 1.05 && (dx * 0.8 - dy * 0.6) > 0.62) P.px(x, y, 'S');
    }
    P.ellipse(-9.5, 23, 2.6, 6, 'f');
    P.ellipse(9.5, 23, 2.6, 6, 'f');
    P.ellipse(0, 32, 10.5, 5.5, 'f');
    for (const [x, y] of [[-7, 35], [-3, 37], [1.5, 37.5], [6, 35.5]]) P.disc(x, y, 2.2, 'f');
    for (const x of [-7, -3.5, 0, 3.5, 7]) P.disc(x, 28 - Math.abs(x) * 0.15, 2.1, 'f');
    P.shade('f', 'F', 'W');
    // fur strands
    P.px(-6, 27, 's'); P.px(-5, 26, 's');
    // fur volume: shadowed right side, lit top-left clumps
    P.line(9, 33, 10, 30, 'F', 1); P.line(7, 35, 9, 33, 'F', 1); P.line(10, 26, 10, 20, 'F', 1); P.line(9, 29, 9, 27, 'F', 1);
    P.line(-8, 34, -5, 37, 'W', 1); P.px(-9, 31, 'W'); P.px(-10, 26, 'W'); P.px(-10, 25, 'W');
    P.line(-5, 35, -2, 33, 'F', 1); P.line(3, 35, 6, 32, 'F', 1); P.px(-6, 36, 'W'); P.px(-4, 36, 'W');
  });
  // big glossy eyes with heavy, dreamy lids
  for (const sd of [-1, 1]) {
    const cx = sd * 3.8;
    L.ellipse(cx, 21, 2.7, 3.7, 'o');
    L.ellipse(cx, 21, 2.2, 3.2, 'e');
    L.line(cx - 2, 18, cx + 2, 18, 'v', 1); L.px(cx + 1, 19, 'v');
    L.px(cx - 1, 23, 'W'); L.px(cx - 1, 22, 'W'); L.px(cx, 23, 'W'); L.px(cx + 1, 20, 'W');
    L.line(cx - 3, 24.5, cx + 2, 25, 'o', 1);
    L.px(sd * 6.5, 17, 'M');
  }
  // small sly smile
  L.px(-1, 15, 'S'); L.px(0, 14, 'o'); L.px(1, 14, 'o'); L.px(2, 15, 'S');
  // fluffy ruff collar: puffs along an arc around the chin, scalloped hem
  part(L, (P) => {
    const C = [];
    for (let k = -4; k <= 4; k++) { const a = k * 0.36; C.push([Math.sin(a) * 13, 9.5 - Math.cos(a) * 2.5 + Math.abs(k) * 0.9]); }
    for (const [x, y] of C) P.disc(x, y, 3.3, 'f');
    P.ellipse(0, 10.5, 11, 3, 'f');
    // notches between the lower puffs so the hem scallops
    for (let k = 0; k < C.length - 1; k++) {
      const x = (C[k][0] + C[k + 1][0]) / 2, y = (C[k][1] + C[k + 1][1]) / 2 - 3.2;
      P.erase(x, y); P.erase(x, y + 1);
    }
    P.shade('f', 'F', 'W');
    for (let k = 0; k < C.length - 1; k++) {
      const x = (C[k][0] + C[k + 1][0]) / 2, y = (C[k][1] + C[k + 1][1]) / 2;
      P.line(x, y - 1, x, y + 1, 'F', 1);
    }
  });
  // wand crescent peeking from the right
  part(L, (P) => {
    P.line(15, 0, 19, 13, 'G', 2);
    for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) {
      const o = x * x + y * y <= 20;
      const inn = (x - 2) * (x - 2) + (y - 1) * (y - 1) <= 13;
      if (o && !inn) P.px(19 + x, 18 + y, x < -2 && y > 0 ? 'W' : 'g');
    }
    P.px(19, 13, 't');
  });
}

// ---------------------------------------------------------------------------

export default {
  id: 'vesper',
  name: 'Vesper',
  title: 'The Dusk Moth',
  blurb: 'A moth witch who floats where others fall. Dusts foes with lullabies, brands them with a moon hex, and lets it bloom when they least expect it.',
  difficulty: 3,
  palette,
  alts: [
    // Lunar green
    { w: '#a3d49a', m: '#5c9268', M: '#e3f5d0', t: '#f29a5a', T: '#a5532b', p: '#2f5d63', P: '#1d3c45', q: '#4f8a8a', k: '#1d2c38' },
    // Rosy maple
    { w: '#f0a0b8', m: '#b25e7c', M: '#fde0c8', p: '#c4466e', P: '#82284a', q: '#e57a98', t: '#ffe35a', T: '#b8901c', f: '#fff1b0', F: '#d6bb62', k: '#5a1f38' },
    // Ashen night
    { w: '#55536a', m: '#2e2c3c', M: '#9a98ae', p: '#2a2838', P: '#17151f', q: '#4a475e', t: '#e8505e', T: '#8a1f30', f: '#dcdae6', F: '#9a98aa', g: '#cdd6ea', G: '#7d88a3', s: '#c9c3d6', S: '#8f88a3' },
  ],
  stats: {
    weight: 86, walkSpeed: 1.0, runSpeed: 2.25, groundAccel: 0.36, airSpeed: 2.4, airAccel: 0.2,
    gravity: 0.24, fallSpeed: 3.4, fastFallSpeed: 5.4,
    jumpSpeed: 6.4, hopSpeed: 4.2, djumpSpeed: 4.7, jumps: 5,
    w: 6, h: 34, bodyR: 5.5, shieldR: 18, ledgeReach: [14, 36],
  },
  rig,
  anims,
  moves,
  projectiles,
  fx,
  portrait,
  portraitBg: ['#4a3470', '#140c24'],
  icon: [
    '.G........G.',
    '..G.ffff.G..',
    '...fWWfff...',
    '..fWffffff..',
    '.ffssssssff.',
    '.fsWessWesf.',
    '.fseesseesf.',
    '.fsevssevsf.',
    '..ssssSsss..',
    '..fWfffffF..',
    '.fffffffffF.',
    '..F.F.F.F...',
  ],

  onSpawn(f) { f.data.mark = null; },
  onUpdate(f, world) {
    // Safety: never stay invisible outside Moonrise.
    if (f.invisible && !(f.state === 'attack' && f.move === world.fighters[f.id].char.moves.uspecial)) f.invisible = false;
    const m = f.data.mark;
    if (!m) return;
    const v = markVictim(f, world);
    if (!v) { f.data.mark = null; return; }
    const d = v.pct - m.prev;
    if (d > 0 && v.lastHitBy === f.id) m.dealt += d;
    m.prev = v.pct;
    if (--m.t <= 0) {
      f.data.mark = null;
      const c = v.center();
      world.emit({ type: 'fx', name: 'smoke', x: c[0], y: v.y - v.stats.h - 10, dir: 1 });
    }
  },
  meter(f) {
    const m = f.data && f.data.mark;
    if (!m || f.dead) return { value: 0, color: '#45cdb9' };
    const k = hexPower(f);
    const mix = (a, b) => Math.round(a + (b - a) * k).toString(16).padStart(2, '0');
    return { value: m.t / MARK_TIME, color: '#' + mix(0x45, 0xf4) + mix(0xcd, 0xcd) + mix(0xb9, 0x5e) };
  },
  // The moon sigil hovering over the marked foe.
  overlay(f, R) {
    const m = f.data && f.data.mark;
    if (!m || f.dead || !f.world) return;
    const v = markVictim(f, f.world);
    if (!v) return;
    if (m.t < 90 && Math.floor(m.t / 4) % 2) return;
    const pal = f.char.palettes[f.pal] || f.char.palettes[0];
    const fr = f.world.frame;
    const cx = Math.round(v.x), cy = Math.round(v.y - v.stats.h - 27 + Math.sin(fr / 12) * 1.5);
    const k = hexPower(f);
    // dark backing
    R.rect(cx - 6, cy - 6, 13, 13, pal.o, 0.35);
    // rotating ring of dots
    for (let i = 0; i < 10; i++) {
      const a = i * 0.628 + fr * 0.05;
      const x = Math.round(cx + Math.cos(a) * 6), y = Math.round(cy + Math.sin(a) * 6);
      R.rect(x, y, 1, 1, i % 5 === 0 ? pal.W : (k > 0.5 ? pal.g : pal.t), 0.95);
    }
    // crescent
    for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) {
      if (x * x + y * y <= 9.5 && (x - 1.6) * (x - 1.6) + (y + 0.6) * (y + 0.6) > 5.5) R.rect(cx + x, cy + y, 1, 1, (x < -1 && y < 0) ? pal.W : pal.g, 1);
    }
    // power grows: extra glints
    if (k > 0.25) R.rect(cx + 4, cy - 4, 1, 1, pal.W, 0.5 + k * 0.5);
    if (k > 0.75) R.rect(cx - 5, cy + 3, 1, 1, pal.W, 1);
  },
};
