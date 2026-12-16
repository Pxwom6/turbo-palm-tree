// Pixel-art helpers for building stage backdrops and platform art (DOM-free).
// Stage files call these from their `art(A)` function; A is this module plus
// a seeded random generator.

import { PixBuf, hex, mix, bayer, unpack, pack } from './pixbuf.js';
import { RNG } from '../core/rng.js';
import { drawText } from './font.js';

export { PixBuf, hex, mix, bayer, drawText };

export function makeArtKit(seed = 7) {
  const rng = new RNG(seed);
  const rnd = () => rng.next();
  return {
    PixBuf, hex, mix, bayer, rng, rnd, drawText,
    buf: (w, h) => new PixBuf(w, h),
    noise, fbm, sky, stars, cloud, cloudBank, ridge, blockFill, grassTop, thinPlatform, shadeBelow,
    speckle, glow, vline: (b, x, y, h, c) => b.rect(x, y, 1, h, hex(c)), hline: (b, x, y, w, c) => b.rect(x, y, w, 1, hex(c)),
  };
}

// --- noise -----------------------------------------------------------------
function hash(x, y, s) {
  let h = (x * 374761393 + y * 668265263 + s * 1442695041) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
export function noise(x, y, seed = 0) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi, seed), b = hash(xi + 1, yi, seed), c = hash(xi, yi + 1, seed), d = hash(xi + 1, yi + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x, y, seed = 0, oct = 4) {
  let s = 0, a = 0.5, f = 1, n = 0;
  for (let i = 0; i < oct; i++) { s += noise(x * f, y * f, seed + i * 17) * a; n += a; a *= 0.5; f *= 2; }
  return s / n;
}

// --- sky -------------------------------------------------------------------
// Dithered vertical gradient. stops: [[t, '#hex'], ...]
export function sky(w, h, stops) {
  const b = new PixBuf(w, h);
  b.ditherGradient(0, 0, w, h, stops);
  return b;
}

export function stars(buf, n, rnd, cols = ['#ffffff', '#cfe3ff', '#ffe9b8'], maxY = buf.h) {
  for (let i = 0; i < n; i++) {
    const x = Math.floor(rnd() * buf.w), y = Math.floor(rnd() * maxY);
    const c = hex(cols[Math.floor(rnd() * cols.length)]);
    buf.set(x, y, c);
    if (rnd() < 0.12) { buf.set(x - 1, y, c); buf.set(x + 1, y, c); buf.set(x, y - 1, c); buf.set(x, y + 1, c); }
  }
}

// A puffy cloud with a flat-ish underside. cols = [light, mid, shadow]
export function cloud(buf, cx, cy, w, h, cols, rnd) {
  const [c0, c1, c2] = cols.map(hex);
  const lumps = Math.max(3, Math.round(w / 9));
  const parts = [];
  for (let i = 0; i < lumps; i++) {
    const t = lumps === 1 ? 0.5 : i / (lumps - 1);
    const px = cx - w / 2 + t * w;
    const r = (h * 0.35 + rnd() * h * 0.3) * (0.55 + 0.45 * Math.sin(t * Math.PI));
    parts.push([px, cy - r * 0.5, r]);
  }
  for (const [px, py, r] of parts) buf.ellipse(px, py + 1.5, r * 1.15, r, c2);
  for (const [px, py, r] of parts) buf.ellipse(px, py, r * 1.1, r * 0.9, c1);
  for (const [px, py, r] of parts) buf.ellipse(px + r * 0.15, py - r * 0.3, r * 0.75, r * 0.55, c0);
  // flatten the base
  const base = Math.round(cy + h * 0.12);
  for (let y = base; y < base + h; y++) for (let x = Math.floor(cx - w); x < cx + w; x++) buf.set(x, y, 0);
  for (let x = Math.floor(cx - w); x < cx + w; x++) if (buf.get(x, base - 1) >>> 24) buf.set(x, base - 1, c2);
}

// A whole band of clouds across a buffer.
export function cloudBank(w, h, n, cols, rnd, { minW = 30, maxW = 80 } = {}) {
  const b = new PixBuf(w, h);
  for (let i = 0; i < n; i++) {
    const cw = minW + rnd() * (maxW - minW);
    cloud(b, rnd() * w, h * (0.35 + rnd() * 0.5), cw, cw * (0.3 + rnd() * 0.15), cols, rnd);
  }
  return b;
}

// Mountain / hill silhouette filling from a noisy ridge line down to the
// bottom of the buffer. cols = [fill, shade, highlight?]
export function ridge(buf, baseY, amp, cols, seed, { freq = 0.02, jag = 0, snow = null, snowLine = 0.35 } = {}) {
  const [c0, c1, c2] = cols.map(hex);
  const sn = snow ? hex(snow) : 0;
  for (let x = 0; x < buf.w; x++) {
    let n = fbm(x * freq, seed * 3.1, seed, 4);
    if (jag) n += (Math.abs(((x * freq * 6 + seed) % 2) - 1) - 0.5) * jag;
    const top = Math.round(baseY - n * amp);
    for (let y = Math.max(0, top); y < buf.h; y++) {
      const d = y - top;
      let c = c0;
      // light from the upper-right: shade where the ridge rises to the right
      const nR = fbm((x + 3) * freq, seed * 3.1, seed, 4);
      if (nR > n + 0.004 && d < amp * 0.6) c = c1;
      else if (c2 && nR < n - 0.006 && d < 3) c = c2;
      if (sn && d < amp * snowLine * (0.6 + 0.4 * noise(x * 0.2, 0, seed)) && n > 0.5) c = d < 2 || nR <= n ? sn : mix(sn, c1, 0.4);
      buf.set(x, y, c);
    }
  }
}

// Random single-pixel speckles of colour over existing opaque pixels.
export function speckle(buf, x, y, w, h, col, density, rnd) {
  const c = hex(col);
  const n = Math.round(w * h * density);
  for (let i = 0; i < n; i++) {
    const px = x + Math.floor(rnd() * w), py = y + Math.floor(rnd() * h);
    if (buf.get(px, py) >>> 24) buf.set(px, py, c);
  }
}

// Soft dithered glow disc (for lamps, moons, lava light).
export function glow(buf, cx, cy, r, col, strength = 1) {
  const c = hex(col);
  for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
    const d = Math.hypot(x - cx, y - cy) / r;
    if (d > 1) continue;
    if ((1 - d) * strength > bayer(x, y)) buf.set(x, y, c);
  }
}

// --- platform bodies --------------------------------------------------------
// Fill a rectangle with a material pattern.
//  style: 'stone' | 'brick' | 'wood' | 'metal' | 'dirt' | 'ice' | 'plain'
//  cols: [base, shade, highlight, line]
export function blockFill(buf, x, y, w, h, style, cols, rnd = Math.random) {
  const [c0, c1, c2, c3] = cols.map(hex);
  buf.rect(x, y, w, h, c0);
  if (style === 'brick' || style === 'stone') {
    const bh = style === 'brick' ? 6 : 8;
    for (let row = 0, yy = y; yy < y + h; row++, yy += bh) {
      buf.rect(x, yy, w, 1, c3);
      const bw = style === 'brick' ? 12 : 10 + Math.floor(rnd() * 10);
      let xx = x + (row % 2 ? Math.floor(bw / 2) : 0) - bw;
      while (xx < x + w) {
        const ww = style === 'brick' ? bw : 8 + Math.floor(rnd() * 12);
        if (xx >= x) for (let k = 1; k < bh && yy + k < y + h; k++) buf.set(xx, yy + k, c3);
        // per-block tone variation + bevel
        const tone = rnd();
        for (let by = 1; by < bh && yy + by < y + h; by++) for (let bx = 1; bx < ww; bx++) {
          const px = xx + bx, py = yy + by;
          if (px < x || px >= x + w) continue;
          if (tone < 0.25) buf.set(px, py, c1);
          if (by === 1 && tone >= 0.25) buf.set(px, py, c2);
          if (by === bh - 1 && tone >= 0.25) buf.set(px, py, c1);
        }
        xx += ww;
      }
    }
  } else if (style === 'wood') {
    const pw = 14;
    for (let xx = x; xx < x + w; xx += pw) {
      buf.rect(xx, y, 1, h, c3);
      for (let yy = y; yy < y + h; yy++) {
        if (rnd() < 0.3) buf.rect(xx + 2 + Math.floor(rnd() * (pw - 6)), yy, 2 + Math.floor(rnd() * 4), 1, c1);
      }
      buf.rect(xx + 1, y, 1, h, c2);
    }
    buf.rect(x, y, w, 1, c2);
  } else if (style === 'metal') {
    const pw = 24;
    for (let xx = x; xx < x + w; xx += pw) {
      buf.rect(xx, y, 1, h, c3);
      buf.rect(xx + 1, y, 1, h, c2);
      for (let yy = y + 3; yy < y + h; yy += 10) { buf.set(xx + 3, yy, c3); buf.set(xx + pw - 3, yy, c3); buf.set(xx + 3, yy - 1, c2); buf.set(xx + pw - 3, yy - 1, c2); }
    }
    for (let yy = y + 12; yy < y + h; yy += 14) { buf.rect(x, yy, w, 1, c3); buf.rect(x, yy + 1, w, 1, c1); }
    buf.rect(x, y, w, 1, c2);
  } else if (style === 'dirt') {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) {
      const n = fbm(xx * 0.15, yy * 0.15, 11, 3);
      if (n > 0.6) buf.set(xx, yy, c2); else if (n < 0.42) buf.set(xx, yy, c1);
    }
    for (let i = 0; i < w * h * 0.01; i++) {
      const px = x + Math.floor(rnd() * w), py = y + Math.floor(rnd() * h);
      buf.rect(px, py, 2, 1, c3);
    }
  } else if (style === 'ice') {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) {
      const n = fbm(xx * 0.08 + yy * 0.05, yy * 0.1, 5, 2);
      if (n > 0.62) buf.set(xx, yy, c2); else if (n < 0.4) buf.set(xx, yy, c1);
    }
    for (let i = 0; i < w * h * 0.004; i++) {
      const px = x + Math.floor(rnd() * w), py = y + Math.floor(rnd() * h), l = 3 + Math.floor(rnd() * 6);
      for (let k = 0; k < l; k++) buf.set(px + k, py + k, c3);
    }
    buf.rect(x, y, w, 1, c2);
  }
}

// Grass (or moss / snow) cap along the top edge of a block.
// cols = [light, mid, dark]
export function grassTop(buf, x, y, w, cols, rnd, { depth = 4, blades = true } = {}) {
  const [c0, c1, c2] = cols.map(hex);
  for (let xx = x; xx < x + w; xx++) {
    const d = depth + Math.floor(noise(xx * 0.4, 0, 3) * 3);
    for (let k = 0; k < d; k++) buf.set(xx, y + k, k === 0 ? c0 : k < d - 1 ? c1 : c2);
    if (blades && rnd() < 0.35) { buf.set(xx, y - 1, c0); if (rnd() < 0.4) buf.set(xx, y - 2, c1); }
  }
}

// Darken the lower part of a region with a dither ramp (fake ambient shadow).
export function shadeBelow(buf, x, y, w, h, col, from = 0, to = 1) {
  const c = hex(col);
  for (let yy = 0; yy < h; yy++) {
    const t = from + (to - from) * (h <= 1 ? 1 : yy / (h - 1));
    for (let xx = 0; xx < w; xx++) {
      if (!(buf.get(x + xx, y + yy) >>> 24)) continue;
      if (t > bayer(x + xx, y + yy)) buf.set(x + xx, y + yy, c);
    }
  }
}

// A thin one-way platform plank. cols = [top highlight, body, shade, outline]
export function thinPlatform(w, cols, { h = 6, supports = true } = {}) {
  const [c0, c1, c2, c3] = cols.map(hex);
  const b = new PixBuf(w, h + (supports ? 4 : 0));
  b.rect(0, 0, w, h, c3);
  b.rect(1, 1, w - 2, h - 2, c1);
  b.rect(1, 1, w - 2, 1, c0);
  b.rect(1, h - 2, w - 2, 1, c2);
  for (let x = 8; x < w - 4; x += 12) b.rect(x, 2, 1, h - 3, c2);
  if (supports) {
    for (const sx of [3, w - 6]) { b.rect(sx, h, 3, 3, c3); b.rect(sx + 1, h, 1, 2, c2); }
  }
  return b;
}

export { unpack, pack };
