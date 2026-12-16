// PixBuf — a tiny DOM-free pixel rasterizer.
// Everything visual in the game (fighters, stages, effects, fonts) is drawn into
// PixBufs first, so the exact same art code runs in the browser and in Node
// (for tests and PNG previews). Colors are packed little-endian ABGR Uint32.

export function hex(c) {
  if (typeof c === 'number') return c >>> 0;
  if (c == null) return 0;
  let s = c[0] === '#' ? c.slice(1) : c;
  if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
  const r = parseInt(s.slice(0, 2), 16);
  const g = parseInt(s.slice(2, 4), 16);
  const b = parseInt(s.slice(4, 6), 16);
  const a = s.length >= 8 ? parseInt(s.slice(6, 8), 16) : 255;
  return ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
}

export function unpack(c) {
  return [c & 255, (c >>> 8) & 255, (c >>> 16) & 255, (c >>> 24) & 255];
}

export function pack(r, g, b, a = 255) {
  return ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
}

// Linear mix of two packed colors (t = 0 → a, t = 1 → b).
export function mix(a, b, t) {
  const A = unpack(a), B = unpack(b);
  return pack(
    Math.round(A[0] + (B[0] - A[0]) * t),
    Math.round(A[1] + (B[1] - A[1]) * t),
    Math.round(A[2] + (B[2] - A[2]) * t),
    Math.round(A[3] + (B[3] - A[3]) * t),
  );
}

// 4x4 ordered-dither threshold matrix (values 0..15).
const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export function bayer(x, y) {
  return (BAYER4[((y & 3) << 2) | (x & 3)] + 0.5) / 16;
}

// Round brush masks, cached per diameter.
const brushCache = new Map();
function brush(d) {
  let m = brushCache.get(d);
  if (m) return m;
  m = [];
  if (d <= 1) m.push([0, 0]);
  else if (d === 2) m.push([0, 0], [1, 0], [0, 1], [1, 1]);
  else {
    const r = d / 2, c = (d - 1) / 2, lo = -Math.floor(c);
    for (let y = 0; y < d; y++) for (let x = 0; x < d; x++) {
      const dx = x - c, dy = y - c;
      if (dx * dx + dy * dy <= r * r - (d % 2 ? 0.2 : 0.4)) m.push([x + lo, y + lo]);
    }
  }
  brushCache.set(d, m);
  return m;
}

export class PixBuf {
  constructor(w, h) {
    this.w = w | 0;
    this.h = h | 0;
    this.px = new Uint32Array(this.w * this.h);
  }

  clear(c = 0) { this.px.fill(c); return this; }

  clone() {
    const b = new PixBuf(this.w, this.h);
    b.px.set(this.px);
    return b;
  }

  get(x, y) {
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return 0;
    return this.px[y * this.w + x];
  }

  set(x, y, c) {
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.px[y * this.w + x] = c;
  }

  // Alpha-blend a color onto the buffer.
  blend(x, y, c, alpha = 1) {
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const a = ((c >>> 24) / 255) * alpha;
    if (a <= 0) return;
    const i = y * this.w + x;
    const d = this.px[i];
    if (a >= 1 || d >>> 24 === 0) {
      this.px[i] = a >= 1 ? c : pack(c & 255, (c >>> 8) & 255, (c >>> 16) & 255, Math.round(a * 255));
      return;
    }
    const da = (d >>> 24) / 255;
    const oa = a + da * (1 - a);
    const ch = (s) => Math.round((((c >>> s) & 255) * a + ((d >>> s) & 255) * da * (1 - a)) / oa);
    this.px[i] = pack(ch(0), ch(8), ch(16), Math.round(oa * 255));
  }

  rect(x, y, w, h, c) {
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    const x0 = Math.max(0, x), y0 = Math.max(0, y);
    const x1 = Math.min(this.w, x + w), y1 = Math.min(this.h, y + h);
    for (let yy = y0; yy < y1; yy++) {
      const row = yy * this.w;
      for (let xx = x0; xx < x1; xx++) this.px[row + xx] = c;
    }
    return this;
  }

  // Rectangle outline (1px).
  frame(x, y, w, h, c) {
    this.rect(x, y, w, 1, c); this.rect(x, y + h - 1, w, 1, c);
    this.rect(x, y, 1, h, c); this.rect(x + w - 1, y, 1, h, c);
    return this;
  }

  // Line with a round brush of diameter `d`.
  line(x0, y0, x1, y1, c, d = 1) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const b = brush(d);
    const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;
    for (;;) {
      if (d <= 1) this.set(x0, y0, c);
      else for (let i = 0; i < b.length; i++) this.set(x0 + b[i][0], y0 + b[i][1], c);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x0 += sx; }
      if (e2 < dx) { err += dx; y0 += sy; }
    }
    return this;
  }

  // Line whose brush diameter tapers from d0 to d1.
  taper(x0, y0, x1, y1, c, d0, d1) {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const d = Math.max(1, Math.round(d0 + (d1 - d0) * t));
      const x = Math.round(x0 + (x1 - x0) * t), y = Math.round(y0 + (y1 - y0) * t);
      const b = brush(d);
      for (let k = 0; k < b.length; k++) this.set(x + b[k][0], y + b[k][1], c);
    }
    return this;
  }

  // Filled ellipse centered at (cx, cy) with radii rx, ry (may be fractional).
  ellipse(cx, cy, rx, ry, c) {
    if (rx <= 0 || ry <= 0) return this;
    const y0 = Math.ceil(cy - ry), y1 = Math.floor(cy + ry);
    for (let y = y0; y <= y1; y++) {
      const t = (y - cy) / ry;
      const s = 1 - t * t;
      if (s < 0) continue;
      const hw = rx * Math.sqrt(s);
      const xa = Math.ceil(cx - hw - 0.001), xb = Math.floor(cx + hw + 0.001);
      for (let x = xa; x <= xb; x++) this.set(x, y, c);
    }
    return this;
  }

  disc(cx, cy, r, c) { return this.ellipse(cx, cy, r, r, c); }

  // 1px ring.
  ring(cx, cy, r, c) {
    const n = Math.max(8, Math.ceil(r * 7));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      this.set(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), c);
    }
    return this;
  }

  // Filled convex or concave polygon via scanlines. pts = [[x,y], ...]
  poly(pts, c) {
    let minY = Infinity, maxY = -Infinity;
    for (const p of pts) { minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); }
    minY = Math.max(0, Math.round(minY)); maxY = Math.min(this.h - 1, Math.round(maxY));
    const n = pts.length;
    for (let y = minY; y <= maxY; y++) {
      const xs = [];
      const yc = y + 0.0001;
      for (let i = 0; i < n; i++) {
        const a = pts[i], b = pts[(i + 1) % n];
        if ((a[1] <= yc && b[1] > yc) || (b[1] <= yc && a[1] > yc)) {
          xs.push(a[0] + ((yc - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
        }
      }
      xs.sort((p, q) => p - q);
      for (let i = 0; i + 1 < xs.length; i += 2) {
        const xa = Math.round(xs[i]), xb = Math.round(xs[i + 1]);
        for (let x = xa; x <= xb; x++) this.set(x, y, c);
      }
    }
    return this;
  }

  // Vertical gradient with ordered dithering between color stops.
  // stops = [[t, color], ...] with t in 0..1 over the rect height.
  ditherGradient(x, y, w, h, stops, { banded = true } = {}) {
    const cols = stops.map((s) => [s[0], hex(s[1])]);
    for (let yy = 0; yy < h; yy++) {
      const t = h <= 1 ? 0 : yy / (h - 1);
      let i = 0;
      while (i < cols.length - 2 && t > cols[i + 1][0]) i++;
      const a = cols[i], b = cols[Math.min(i + 1, cols.length - 1)];
      const f = b[0] === a[0] ? 0 : Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0])));
      for (let xx = 0; xx < w; xx++) {
        const c = banded ? (f > bayer(x + xx, y + yy) ? b[1] : a[1]) : mix(a[1], b[1], f);
        this.set(x + xx, y + yy, c);
      }
    }
    return this;
  }

  // Draw another PixBuf onto this one (opaque pixels only unless blendAlpha).
  blit(src, dx, dy, { flipX = false, flipY = false, sx = 0, sy = 0, sw = src.w - sx, sh = src.h - sy, alpha = 1, tint = 0 } = {}) {
    dx = Math.round(dx); dy = Math.round(dy);
    for (let y = 0; y < sh; y++) {
      const ty = dy + y;
      if (ty < 0 || ty >= this.h) continue;
      const srow = (sy + (flipY ? sh - 1 - y : y)) * src.w;
      for (let x = 0; x < sw; x++) {
        const tx = dx + x;
        if (tx < 0 || tx >= this.w) continue;
        let c = src.px[srow + sx + (flipX ? sw - 1 - x : x)];
        if (c >>> 24 === 0) continue;
        if (tint) c = tint;
        if (alpha >= 1 && c >>> 24 === 255) this.px[ty * this.w + tx] = c;
        else this.blend(tx, ty, c, alpha);
      }
    }
    return this;
  }

  // Nearest-neighbor scaled copy.
  scaled(k) {
    const out = new PixBuf(Math.round(this.w * k), Math.round(this.h * k));
    for (let y = 0; y < out.h; y++) {
      const sy = Math.min(this.h - 1, Math.floor(y / k));
      for (let x = 0; x < out.w; x++) {
        out.px[y * out.w + x] = this.px[sy * this.w + Math.min(this.w - 1, Math.floor(x / k))];
      }
    }
    return out;
  }

  // Add a 1px outline around all opaque pixels (4-neighborhood, or 8 with corners).
  outline(c, corners = false) {
    const { w, h, px } = this;
    const src = px.slice();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (src[i] >>> 24) continue;
      let hit =
        (x > 0 && src[i - 1] >>> 24) || (x < w - 1 && src[i + 1] >>> 24) ||
        (y > 0 && src[i - w] >>> 24) || (y < h - 1 && src[i + w] >>> 24);
      if (!hit && corners) {
        hit =
          (x > 0 && y > 0 && src[i - w - 1] >>> 24) || (x < w - 1 && y > 0 && src[i - w + 1] >>> 24) ||
          (x > 0 && y < h - 1 && src[i + w - 1] >>> 24) || (x < w - 1 && y < h - 1 && src[i + w + 1] >>> 24);
      }
      if (hit) px[i] = c;
    }
    return this;
  }

  // Replace one exact color with another.
  replace(from, to) {
    const p = this.px;
    for (let i = 0; i < p.length; i++) if (p[i] === from) p[i] = to;
    return this;
  }

  // Bounding box of opaque pixels: {x, y, w, h} or null if empty.
  bounds() {
    let x0 = this.w, y0 = this.h, x1 = -1, y1 = -1;
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (this.px[y * this.w + x] >>> 24) {
        if (x < x0) x0 = x; if (x > x1) x1 = x;
        if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }
    return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  }

  // Raw RGBA bytes (shares memory with the buffer).
  bytes() { return new Uint8ClampedArray(this.px.buffer, this.px.byteOffset, this.px.byteLength); }
}

// ---------------------------------------------------------------------------
// Grid sprites: arrays of strings, one char per pixel, '.' or ' ' = transparent.
// A palette maps chars to '#rrggbb' strings.

export function resolvePalette(pal) {
  const out = {};
  for (const k in pal) out[k] = hex(pal[k]);
  return out;
}

export function gridSize(grid) {
  let w = 0;
  for (const r of grid) w = Math.max(w, r.length);
  return [w, grid.length];
}

// Stamp a grid so that grid pixel (ax, ay) lands on (x, y).
export function stampGrid(buf, grid, pal, x, y, { ax = 0, ay = 0, flipX = false } = {}) {
  x = Math.round(x); y = Math.round(y);
  for (let gy = 0; gy < grid.length; gy++) {
    const row = grid[gy];
    for (let gx = 0; gx < row.length; gx++) {
      const ch = row[gx];
      if (ch === '.' || ch === ' ') continue;
      const c = pal[ch];
      if (c === undefined) continue;
      const px = flipX ? x - (gx - ax) : x + (gx - ax);
      buf.set(px, y + (gy - ay), c);
    }
  }
}

// Convert a grid into a standalone PixBuf.
export function gridToBuf(grid, pal) {
  const [w, h] = gridSize(grid);
  const b = new PixBuf(w, h);
  stampGrid(b, grid, pal, 0, 0);
  return b;
}

// Composite `layer` onto `dst`, adding an outline color around the layer's
// opaque pixels first. This is what gives every body part its own crisp edge.
export function compositeOutlined(dst, layer, outlineCol) {
  const { w, h } = dst;
  const s = layer.px, d = dst.px;
  if (outlineCol) {
    for (let y = 0; y < h; y++) {
      const row = y * w;
      for (let x = 0; x < w; x++) {
        const i = row + x;
        if (s[i] >>> 24) continue;
        if ((x > 0 && s[i - 1] >>> 24) || (x < w - 1 && s[i + 1] >>> 24) ||
            (y > 0 && s[i - w] >>> 24) || (y < h - 1 && s[i + w] >>> 24)) {
          d[i] = outlineCol;
        }
      }
    }
  }
  for (let i = 0; i < s.length; i++) if (s[i] >>> 24) d[i] = s[i];
}

// Automatic 2–3 tone shading for procedurally drawn shapes in a layer.
// Light comes from the upper-front: pixels on the lower/back rim become `sh`,
// pixels on the upper/front rim become `hi` (if given).
export function autoShade(layer, base, sh, hi) {
  const { w, h, px } = layer;
  const src = px.slice();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (src[i] !== base) continue;
    const below = y < h - 1 ? src[i + w] >>> 24 : 0;
    const back = x > 0 ? src[i - 1] >>> 24 : 0;
    if (sh && (!below || !back)) { px[i] = sh; continue; }
    if (hi) {
      const above = y > 0 ? src[i - w] >>> 24 : 0;
      const front = x < w - 1 ? src[i + 1] >>> 24 : 0;
      if (!above || !front) px[i] = hi;
    }
  }
}

// Rotate a buffer about (cx, cy) by `deg` using nearest-neighbor sampling.
export function rotated(src, deg, cx, cy) {
  const out = new PixBuf(src.w, src.h);
  const q = ((deg % 360) + 360) % 360;
  const rad = (-deg * Math.PI) / 180;
  const cs = Math.cos(rad), sn = Math.sin(rad);
  for (let y = 0; y < out.h; y++) for (let x = 0; x < out.w; x++) {
    const dx = x - cx, dy = y - cy;
    let sx, sy;
    if (q === 0) { sx = x; sy = y; }
    else { sx = Math.round(cx + dx * cs - dy * sn); sy = Math.round(cy + dx * sn + dy * cs); }
    if (sx < 0 || sy < 0 || sx >= src.w || sy >= src.h) continue;
    out.px[y * out.w + x] = src.px[sy * src.w + sx];
  }
  return out;
}

// Scale a buffer non-uniformly about an anchor (squash & stretch).
export function squashed(src, sx, sy, ax, ay) {
  // A scale of exactly 0 (e.g. midway through a flip from 1 to -1) would divide by zero.
  if (Math.abs(sx) < 0.2) sx = sx < 0 ? -0.2 : 0.2;
  if (Math.abs(sy) < 0.2) sy = sy < 0 ? -0.2 : 0.2;
  const out = new PixBuf(src.w, src.h);
  for (let y = 0; y < out.h; y++) for (let x = 0; x < out.w; x++) {
    const ux = Math.round(ax + (x - ax) / sx), uy = Math.round(ay + (y - ay) / sy);
    if (ux < 0 || uy < 0 || ux >= src.w || uy >= src.h) continue;
    out.px[y * out.w + x] = src.px[uy * src.w + ux];
  }
  return out;
}
