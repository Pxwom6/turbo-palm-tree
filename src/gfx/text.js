// Canvas text drawing with the bitmap font. Strings are rasterised once into
// small cached canvases (per text/colour/style) and then blitted.

import { PixBuf, hex } from './pixbuf.js';
import { drawText as bufText, textWidth, FONT_H } from './font.js';
import { toCanvas } from './bake.js';

const cache = new Map();
let cacheCount = 0;

function getTextCanvas(text, color, outline, shadow) {
  const key = text + '|' + color + '|' + outline + '|' + shadow;
  let c = cache.get(key);
  if (c) return c;
  if (cacheCount > 1500) { cache.clear(); cacheCount = 0; }
  const w = textWidth(text) + 2, h = FONT_H + 3;
  const buf = new PixBuf(Math.max(1, w), h);
  const opts = {};
  if (outline) opts.outline = hex(outline);
  if (shadow) opts.shadow = hex(shadow);
  bufText(buf, text, 1, 1, hex(color), opts);
  c = toCanvas(buf);
  cache.set(key, c); cacheCount++;
  return c;
}

// Draw text at logical coordinates (x, y) on a context whose transform maps
// logical pixels to device pixels. opts: { color, scale, align, outline, shadow, alpha }
export function drawText(ctx, text, x, y, opts = {}) {
  text = String(text);
  const scale = opts.scale || 1;
  const c = getTextCanvas(text, opts.color || '#ffffff', opts.outline || '', opts.shadow || '');
  const w = (c.width - 2) * scale;
  let dx = x;
  if (opts.align === 'center') dx = x - w / 2;
  else if (opts.align === 'right') dx = x - w;
  const prev = ctx.globalAlpha;
  if (opts.alpha !== undefined) ctx.globalAlpha = prev * opts.alpha;
  ctx.drawImage(c, Math.round(dx - scale), Math.round(y - scale), c.width * scale, c.height * scale);
  ctx.globalAlpha = prev;
  return w;
}

export { textWidth, FONT_H };
