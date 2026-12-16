// Shared effect library: hit sparks, dust, rings, shards... all procedural
// pixel sprites (DOM-free SpriteDefs), plus the particle recipes that say how
// each named effect event turns into moving sprites.

export const ELEMENT_COLORS = {
  normal: ['#ffffff', '#ffe66d', '#ff9f1c'],
  slash: ['#ffffff', '#d8f3ff', '#7fd4ff'],
  fire: ['#fff3b0', '#ffb238', '#ff5a1f'],
  ice: ['#ffffff', '#bdf0ff', '#5ac8fa'],
  elec: ['#ffffff', '#fff36b', '#6be3ff'],
  dark: ['#f0c8ff', '#b05cff', '#5b2a9e'],
  light: ['#ffffff', '#fff6c8', '#ffd86b'],
  plant: ['#f4ffd0', '#9be564', '#3fa34d'],
  water: ['#ffffff', '#9fe3ff', '#3b8ef0'],
  wind: ['#ffffff', '#d9fff2', '#8be0c0'],
  stone: ['#fff1d6', '#d9b48f', '#8c6a4f'],
};

// Player slot colours (P1..P4) used for HUD, indicators and KO blasts.
export const SLOT_COLORS = ['#ff4d5a', '#4d9bff', '#ffd23f', '#4ee07a'];
export const SLOT_DARK = ['#8f1f2e', '#1f4a8f', '#96740f', '#1c7a3c'];

function star(L, r, c, arms = 4, rotate = 0) {
  for (let k = 0; k < arms; k++) {
    const a = rotate + (k / arms) * Math.PI * 2;
    L.line(0, 0, Math.cos(a) * r, Math.sin(a) * r, c, 1);
  }
}

// Burst-style hit spark. size 0/1/2.
export function hitSpark(size, cols) {
  const R = [7, 11, 17][size];
  const S = R * 2 + 6;
  return {
    size: [S, S], frames: 6, fps: 30, loop: false,
    draw(L, i) {
      const t = i / 5;
      const [c0, c1, c2] = cols;
      if (i === 0) { L.disc(0, 0, R * 0.45, c0); return; }
      const r = R * (0.5 + 0.5 * t);
      // spikes
      const arms = size === 0 ? 4 : 8;
      for (let k = 0; k < arms; k++) {
        const a = (k / arms) * Math.PI * 2 + (size ? 0.2 : 0.78);
        const long = k % 2 === 0 ? r : r * 0.62;
        const inner = long * (0.15 + t * 0.75);
        L.line(Math.cos(a) * inner, Math.sin(a) * inner, Math.cos(a) * long, Math.sin(a) * long, i < 3 ? c0 : c1, i < 2 && size ? 2 : 1);
      }
      // core / ring
      if (i <= 2) { L.disc(0, 0, R * (0.42 - i * 0.1), c1); L.disc(0, 0, R * (0.3 - i * 0.1), c0); }
      else if (size > 0) L.ring(0, 0, r * 0.7, i < 5 ? c1 : c2);
      if (i >= 4) {
        for (let k = 0; k < arms; k += 2) {
          const a = (k / arms) * Math.PI * 2 + 0.2;
          L.px(Math.cos(a) * r, Math.sin(a) * r, c2);
        }
      }
    },
  };
}

// Slash arc spark for cutting hits.
export function slashSpark(size, cols) {
  const R = [9, 13, 19][size];
  const S = R * 2 + 4;
  return {
    size: [S, S], frames: 5, fps: 30, loop: false,
    draw(L, i) {
      const [c0, c1, c2] = cols;
      const len = R * (0.5 + i * 0.15);
      const w = Math.max(1, 3 - i);
      L.line(-len * 0.7, -len * 0.7, len * 0.7, len * 0.7, i < 2 ? c0 : i < 4 ? c1 : c2, w);
      if (size > 0 && i < 4) L.line(-len * 0.5, len * 0.5, len * 0.5, -len * 0.5, i < 2 ? c1 : c2, Math.max(1, w - 1));
      if (i < 2) L.disc(0, 0, 2, c0);
    },
  };
}

export const FX_SPRITES = {
  dust: {
    size: [12, 10], frames: 5, fps: 15, loop: false,
    draw(L, i) {
      const r = [2, 3, 3.5, 3, 2][i];
      const c = i < 3 ? '#e8e4d8' : '#b9b3a6';
      L.disc(-2 + i * 0.5, i * 0.6 - 1, r, c);
      if (i < 4) L.disc(2, -1 + i * 0.4, r * 0.7, '#cfc9bb');
      if (i >= 3) { L.erase(0, 0); L.erase(-1, 1); L.erase(2, 0); }
    },
  },
  ring: {
    size: [34, 12], frames: 5, fps: 20, loop: false,
    draw(L, i) {
      const rx = 5 + i * 3, ry = 1.5 + i * 0.7;
      const c = i < 3 ? '#ffffff' : '#c8d8f0';
      for (let k = 0; k < 40; k++) {
        const a = (k / 40) * Math.PI * 2;
        if (i >= 3 && k % 3 === 0) continue;
        L.px(Math.cos(a) * rx, Math.sin(a) * ry, c);
      }
    },
  },
  spark: {
    size: [9, 9], frames: 4, fps: 20, loop: false,
    draw(L, i) { star(L, [2, 4, 4, 3][i], i < 2 ? '#ffffff' : '#ffe66d', 4, 0); if (i > 1) L.erase(0, 0); },
  },
  mote: {
    size: [3, 3], frames: 3, fps: 10, loop: false,
    draw(L, i) { L.px(0, 0, ['#ffffff', '#ffe66d', '#ff9f1c'][i]); },
  },
  shard: {
    size: [7, 7], frames: 4, fps: 12, loop: true,
    draw(L, i) {
      const pts = [[[-2, -2], [2, 0], [-1, 2]], [[-2, 1], [1, -2], [2, 2]], [[-2, 0], [2, -2], [1, 2]], [[-1, -2], [2, 1], [-2, 2]]][i];
      L.poly(pts, '#bdf0ff'); L.px(0, 0, '#ffffff');
    },
  },
  shieldShard: {
    size: [7, 7], frames: 4, fps: 12, loop: true,
    draw(L, i) {
      const pts = [[[-2, -2], [2, 0], [-1, 2]], [[-2, 1], [1, -2], [2, 2]], [[-2, 0], [2, -2], [1, 2]], [[-1, -2], [2, 1], [-2, 2]]][i];
      L.poly(pts, '#ff8fd0'); L.px(0, 0, '#ffffff');
    },
  },
  flame: {
    size: [9, 11], frames: 5, fps: 14, loop: false,
    draw(L, i) {
      const h = [3, 4, 4, 3, 2][i];
      L.ellipse(0, -1, 2.4 - i * 0.3, h, i < 3 ? '#ff5a1f' : '#c23b22');
      if (i < 4) L.ellipse(0, -2, 1.3, h * 0.55, '#ffb238');
      if (i < 2) L.px(0, -2, '#fff3b0');
    },
  },
  poison: {
    size: [7, 7], frames: 4, fps: 10, loop: false,
    draw(L, i) { L.ring(0, 0, 1 + i * 0.6, i < 2 ? '#c77dff' : '#7b2cbf'); if (i === 0) L.px(0, 0, '#e0aaff'); },
  },
  heal: {
    size: [9, 9], frames: 5, fps: 12, loop: false,
    draw(L, i) {
      const c = i < 3 ? '#b9ffb0' : '#4ee07a';
      L.line(-2, 0, 2, 0, c, 1); L.line(0, -2, 0, 2, c, 1);
      if (i < 2) L.px(0, 0, '#ffffff');
    },
  },
  smoke: {
    size: [14, 14], frames: 6, fps: 12, loop: false,
    draw(L, i) {
      const r = [3, 4, 5, 5, 4, 3][i];
      const c = ['#f0ece6', '#d8d2c8', '#b8b2aa', '#989088', '#787068', '#585048'][i];
      L.disc(0, 0, r, c);
      if (i > 2) { L.disc(1, 1, r - 2, '#00000000'); for (let y = -1; y <= 2; y++) for (let x = -1; x <= 2; x++) if ((x - 1) * (x - 1) + (y - 1) * (y - 1) <= (r - 3) * (r - 3)) L.erase(x, y); }
    },
  },
  trail: {
    size: [10, 10], frames: 5, fps: 20, loop: false,
    draw(L, i) {
      const r = [3.5, 3, 2.5, 2, 1][i];
      L.disc(0, 0, r, i < 2 ? '#ffffff' : i < 4 ? '#d0d8f0' : '#8088a8');
    },
  },
  cross: {
    size: [25, 25], frames: 5, fps: 24, loop: false,
    draw(L, i) {
      const r = [5, 9, 11, 11, 10][i];
      const c = i < 2 ? '#ffffff' : i < 4 ? '#bdf0ff' : '#5ac8fa';
      star(L, r, c, 4, 0); star(L, r * 0.6, c, 4, Math.PI / 4);
      if (i < 3) L.disc(0, 0, 3 - i, '#ffffff');
      if (i >= 3) { for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) if (Math.abs(x) + Math.abs(y) < (i - 1) * 2) L.erase(x, y); }
    },
  },
  chargeMote: {
    size: [5, 5], frames: 4, fps: 16, loop: false,
    draw(L, i) { L.px(0, 0, i < 2 ? '#ffffff' : '#ffe66d'); if (i < 2) { L.px(1, 0, '#ffe66d'); L.px(-1, 0, '#ffe66d'); L.px(0, 1, '#ffe66d'); L.px(0, -1, '#ffe66d'); } },
  },
  halo: {
    size: [40, 16], frames: 6, fps: 12, loop: false,
    draw(L, i) {
      const rx = 16 - i * 0.5, ry = 5;
      for (let k = 0; k < 48; k++) {
        const a = (k / 48) * Math.PI * 2;
        if ((k + i) % (i > 3 ? 2 : 6) === 0) continue;
        L.px(Math.cos(a) * rx, Math.sin(a) * ry, i < 4 ? '#fff6c8' : '#ffd86b');
      }
    },
  },
  star: {
    size: [9, 9], frames: 4, fps: 10, loop: true,
    draw(L, i) {
      const c = '#ffe66d';
      star(L, i % 2 ? 3 : 2, c, 4, i % 2 ? 0 : Math.PI / 4);
      L.px(0, 0, '#ffffff');
    },
  },
  leaf: {
    size: [7, 5], frames: 4, fps: 8, loop: true,
    draw(L, i) {
      const s = [[-2, 0, 2, 0], [-2, -1, 2, 1], [-1, -1, 1, 1], [-2, 1, 2, -1]][i];
      L.line(s[0], s[1], s[2], s[3], '#9be564', 2); L.px(s[2], s[3], '#3fa34d');
    },
  },
  droplet: {
    size: [5, 7], frames: 3, fps: 10, loop: true,
    draw(L, i) { L.line(0, -1, 0, 1, '#9fe3ff', 1); L.px(0, -2 + i % 2, '#ffffff'); },
  },
  bolt: {
    size: [11, 15], frames: 4, fps: 20, loop: false,
    draw(L, i) {
      const c = i < 2 ? '#ffffff' : '#fff36b';
      const z = i % 2 ? 1 : -1;
      L.line(-2 * z, 6, 2 * z, 2, c, 1); L.line(2 * z, 2, -1 * z, -1, c, 1); L.line(-1 * z, -1, 2 * z, -6, c, 1);
    },
  },
  rock: {
    size: [7, 7], frames: 4, fps: 12, loop: true,
    draw(L, i) { L.disc(0, 0, 2.2, '#8c6a4f'); L.px(i % 2 ? -1 : 1, -1, '#d9b48f'); L.px(0, 1, '#5c4433'); },
  },
};

// Recipes: how a named fx event becomes particles.
// Each recipe returns a list of particle spawn descriptions:
//   { sprite, x, y, vx, vy, g (gravity), life (frames), flip, element, size, z }
// `rnd` is a visual-only random function (0..1).
export const FX_RECIPES = {
  hit(e, rnd) {
    const el = e.element || 'normal', size = e.size || 0;
    const out = [{ sprite: (el === 'slash' ? 'slash' : 'hit') + ':' + el + ':' + size, x: e.x, y: e.y, flip: e.dir < 0 }];
    const n = [2, 5, 9][size];
    const sub = el === 'ice' ? 'shard' : el === 'plant' ? 'leaf' : el === 'water' ? 'droplet' : el === 'stone' ? 'rock' : el === 'elec' ? 'bolt' : el === 'fire' ? 'flame' : 'mote';
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2, s = 1 + rnd() * (1.5 + size);
      out.push({ sprite: sub, x: e.x, y: e.y, vx: Math.cos(a) * s + e.dir * 0.8, vy: Math.sin(a) * s - 0.8, g: sub === 'flame' || sub === 'bolt' ? 0 : 0.12, life: 14 + rnd() * 12, tint: sub === 'mote' ? el : null });
    }
    return out;
  },
  dust: (e, rnd) => [{ sprite: 'dust', x: e.x, y: e.y - 3, vx: e.dir * (0.4 + rnd() * 0.4), vy: -0.2, flip: e.dir < 0 }],
  dustLand: (e) => [
    { sprite: 'dust', x: e.x - 5, y: e.y - 3, vx: -0.9, vy: -0.1, flip: true },
    { sprite: 'dust', x: e.x + 5, y: e.y - 3, vx: 0.9, vy: -0.1 },
  ],
  jumpRing: (e) => [{ sprite: 'ring', x: e.x, y: e.y - 2 }],
  spark: (e) => [{ sprite: 'spark', x: e.x, y: e.y }],
  shieldHit: (e, rnd) => {
    const out = [{ sprite: 'cross', x: e.x, y: e.y }];
    for (let i = 0; i < 3; i++) out.push({ sprite: 'mote', x: e.x, y: e.y, vx: (rnd() - 0.5) * 3, vy: -rnd() * 2, g: 0.1, life: 14 });
    return out;
  },
  parry: (e) => [{ sprite: 'cross', x: e.x, y: e.y }, { sprite: 'hit:light:1', x: e.x, y: e.y }],
  shieldBreak: (e, rnd) => {
    const out = [{ sprite: 'hit:dark:2', x: e.x, y: e.y }];
    for (let i = 0; i < 14; i++) {
      const a = rnd() * Math.PI * 2, s = 1.5 + rnd() * 3;
      out.push({ sprite: 'shieldShard', x: e.x, y: e.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1.5, g: 0.15, life: 30 + rnd() * 20 });
    }
    return out;
  },
  iceBreak: (e, rnd) => {
    const out = [];
    for (let i = 0; i < 10; i++) {
      const a = rnd() * Math.PI * 2, s = 1 + rnd() * 2.5;
      out.push({ sprite: 'shard', x: e.x + (rnd() - 0.5) * 10, y: e.y + (rnd() - 0.5) * 16, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1, g: 0.15, life: 26 + rnd() * 16 });
    }
    return out;
  },
  charge: (e, rnd) => {
    const out = [];
    for (let i = 0; i < 3; i++) {
      const a = rnd() * Math.PI * 2, d = 16 + rnd() * 8;
      out.push({ sprite: 'chargeMote', x: e.x + Math.cos(a) * d, y: e.y + Math.sin(a) * d, vx: -Math.cos(a) * d / 14, vy: -Math.sin(a) * d / 14, life: 14 });
    }
    return out;
  },
  flame: (e, rnd) => [{ sprite: 'flame', x: e.x + (rnd() - 0.5) * 10, y: e.y + (rnd() - 0.5) * 12, vy: -0.5 }],
  poison: (e, rnd) => [{ sprite: 'poison', x: e.x + (rnd() - 0.5) * 10, y: e.y + (rnd() - 0.5) * 12, vy: -0.4 }],
  heal: (e, rnd) => [0, 1, 2].map(() => ({ sprite: 'heal', x: e.x + (rnd() - 0.5) * 16, y: e.y + (rnd() - 0.5) * 16, vy: -0.6 })),
  smoke: (e, rnd) => [{ sprite: 'smoke', x: e.x, y: e.y, vx: (rnd() - 0.5) * 0.6, vy: -0.4 }],
  trail: (e) => [{ sprite: 'trail', x: e.x, y: e.y, z: 'back' }],
  respawn: (e) => [{ sprite: 'halo', x: e.x, y: e.y + 2 }, { sprite: 'hit:light:1', x: e.x, y: e.y - 18 }],
  star: (e, rnd) => [{ sprite: 'star', x: e.x, y: e.y, vx: (rnd() - 0.5) * 2, vy: -1 - rnd(), g: 0.08, life: 30 }],
  leaf: (e, rnd) => [0, 1, 2].map(() => ({ sprite: 'leaf', x: e.x, y: e.y, vx: (rnd() - 0.5) * 3, vy: -1 - rnd() * 1.5, g: 0.06, life: 40 })),
  splash: (e, rnd) => [0, 1, 2, 3, 4].map(() => ({ sprite: 'droplet', x: e.x, y: e.y, vx: (rnd() - 0.5) * 3, vy: -1.5 - rnd() * 2, g: 0.15, life: 30 })),
  bolt: (e) => [{ sprite: 'bolt', x: e.x, y: e.y }],
  rocks: (e, rnd) => [0, 1, 2, 3].map(() => ({ sprite: 'rock', x: e.x, y: e.y, vx: (rnd() - 0.5) * 4, vy: -1.5 - rnd() * 2.5, g: 0.18, life: 34 })),
};

// Resolve a sprite key like 'hit:fire:2' into a SpriteDef.
export function fxSpriteDef(key) {
  if (FX_SPRITES[key]) return FX_SPRITES[key];
  const [kind, el, size] = key.split(':');
  const cols = ELEMENT_COLORS[el] || ELEMENT_COLORS.normal;
  if (kind === 'hit') return hitSpark(+size || 0, cols);
  if (kind === 'slash') return slashSpark(+size || 0, cols);
  return null;
}
