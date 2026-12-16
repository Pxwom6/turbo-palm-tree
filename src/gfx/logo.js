// The SKYBREAK title logo: chunky hand-pixelled display letters with a sunrise
// gradient, bevel, dark outline and a lightning crack splitting the word.
// DOM-free (returns a PixBuf) so it can be previewed from Node.

import { PixBuf, hex, mix } from './pixbuf.js';

const GLYPHS = {
  S: ['.#######.', '#########', '###...###', '###......', '####.....', '.#######.', '.....####', '......###', '###...###', '#########', '.#######.'],
  K: ['###...###', '###..####', '###.####.', '#######..', '######...', '#####....', '######...', '#######..', '###.####.', '###..####', '###...###'],
  Y: ['###...###', '###...###', '###...###', '####.####', '.#######.', '..#####..', '...###...', '...###...', '...###...', '...###...', '...###...'],
  B: ['########.', '#########', '###...###', '###...###', '########.', '########.', '###..####', '###...###', '###...###', '#########', '########.'],
  R: ['########.', '#########', '###...###', '###...###', '#########', '########.', '######...', '###.###..', '###..###.', '###...###', '###...###'],
  E: ['#########', '#########', '###......', '###......', '#######..', '#######..', '###......', '###......', '###......', '#########', '#########'],
  A: ['..#####..', '.#######.', '###...###', '###...###', '###...###', '#########', '#########', '###...###', '###...###', '###...###', '###...###'],
};

let cached = null;

// Returns { buf, w, h }. `scale` is the pixel size of one glyph cell.
export function renderLogo(scale = 4) {
  if (cached && cached.scale === scale) return cached;
  const word = 'SKYBREAK';
  const gw = 9 * scale, gh = 11 * scale, gap = Math.round(scale * 1.25);
  const slant = Math.round(gh / 5);            // italic shear
  const pad = scale * 3;
  const W = word.length * gw + (word.length - 1) * gap + slant + pad * 2;
  const H = gh + pad * 2 + scale;
  const fill = new PixBuf(W, H);
  const mark = hex('#ffffff');
  // 1. Letter masks, sheared.
  for (let i = 0; i < word.length; i++) {
    const g = GLYPHS[word[i]];
    const x0 = pad + i * (gw + gap);
    for (let gy = 0; gy < 11; gy++) for (let gx = 0; gx < 9; gx++) {
      if (g[gy][gx] !== '#') continue;
      for (let sy = 0; sy < scale; sy++) {
        const y = pad + gy * scale + sy;
        const sh = Math.round(((gh - (gy * scale + sy)) / gh) * slant);
        fill.rect(x0 + gx * scale + sh, y, scale, 1, mark);
      }
    }
  }
  // 2. The break: a jagged crack that shifts the two halves apart by a pixel.
  const crack = [];
  {
    let x = Math.round(W * 0.47), y = 0;
    const steps = [[-3, 5], [4, 6], [-5, 7], [3, 5], [-4, 8], [5, 6], [-3, 9], [4, 9]];
    crack.push([x, y]);
    for (const [dx, dy] of steps) { x += Math.round(dx * scale / 3); y += Math.round(dy * scale / 3); crack.push([x, y]); if (y > H) break; }
  }
  const crackX = (y) => {
    for (let i = 0; i < crack.length - 1; i++) {
      const [x0, y0] = crack[i], [x1, y1] = crack[i + 1];
      if (y >= y0 && y <= y1) return x0 + ((x1 - x0) * (y - y0)) / Math.max(1, y1 - y0);
    }
    return crack[crack.length - 1][0];
  };
  const split = new PixBuf(W, H);
  for (let y = 0; y < H; y++) {
    const cx = Math.round(crackX(y));
    for (let x = 0; x < W; x++) {
      if (!(fill.get(x, y) >>> 24)) continue;
      if (x < cx - 1) split.set(x, y - 1, mark);         // left half lifts
      else if (x > cx + 1) split.set(x, y + 1, mark);    // right half drops
    }
  }
  // 3. Colour: vertical sunrise gradient with dithering, bevel light and shade.
  const stops = [[0, '#fffbe0'], [0.28, '#ffe27a'], [0.55, '#ffc03a'], [0.8, '#ff8a2a'], [1, '#e8502a']];
  const colAt = (t) => {
    for (let i = 0; i < stops.length - 1; i++) {
      if (t <= stops[i + 1][0]) {
        const u = (t - stops[i][0]) / (stops[i + 1][0] - stops[i][0]);
        return [hex(stops[i][1]), hex(stops[i + 1][1]), u];
      }
    }
    return [hex(stops[stops.length - 1][1]), hex(stops[stops.length - 1][1]), 0];
  };
  const out = new PixBuf(W, H);
  const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!(split.get(x, y) >>> 24)) continue;
    const t = Math.max(0, Math.min(1, (y - pad) / gh));
    const [a, b, u] = colAt(t);
    const th = (BAY[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
    let c = u > th ? b : a;
    const up = split.get(x, y - 1) >>> 24, left = split.get(x - 1, y) >>> 24;
    const down = split.get(x, y + 1) >>> 24, right = split.get(x + 1, y) >>> 24;
    if (!up || !left) c = hex('#ffffff');
    else if (!down || !right) c = mix(c, hex('#8a2a1a'), 0.55);
    out.set(x, y, c);
  }
  // 4. Outline (two passes for a thick keyline) and a cold glint along the crack.
  out.outline(hex('#3a1430'), true);
  out.outline(hex('#1b1120'), true);
  for (let i = 0; i < crack.length - 1; i++) {
    const [x0, y0] = crack[i], [x1, y1] = crack[i + 1];
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let k = 0; k <= n; k++) {
      const x = Math.round(x0 + ((x1 - x0) * k) / n), y = Math.round(y0 + ((y1 - y0) * k) / n);
      if (out.get(x - 2, y) >>> 24 || out.get(x + 2, y) >>> 24) out.set(x, y, hex(k % 5 === 0 ? '#ffffff' : '#7fe3ff'));
    }
  }
  // 5. Drop shadow.
  const final = new PixBuf(W + scale, H + scale);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (out.get(x, y) >>> 24) final.set(x + scale - 1, y + scale - 1, hex('#0b0b1c'));
  final.blit(out, 0, 0);
  cached = { buf: final, w: final.w, h: final.h, scale };
  return cached;
}
