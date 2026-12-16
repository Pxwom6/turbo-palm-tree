// Browser-side baking: PixBufs → canvases / atlases.

import { bakeAnim, prepRig, resolvedPalette } from './rig.js';
import { bakeSprite } from './sprites.js';
import { fxSpriteDef } from './fxlib.js';
import { renderPortrait, renderIcon } from './portrait.js';

export function toCanvas(buf) {
  const c = document.createElement('canvas');
  c.width = buf.w; c.height = buf.h;
  const ctx = c.getContext('2d');
  const img = new ImageData(new Uint8ClampedArray(buf.px.buffer.slice(buf.px.byteOffset, buf.px.byteOffset + buf.px.byteLength)), buf.w, buf.h);
  ctx.putImageData(img, 0, 0);
  return c;
}

// Pack trimmed frames into one atlas canvas.
class AtlasBuilder {
  constructor(width = 1024) {
    this.width = width; this.x = 1; this.y = 1; this.rowH = 0; this.items = [];
  }
  add(buf) {
    const b = buf.bounds();
    if (!b) return { sx: 0, sy: 0, sw: 0, sh: 0, bx: 0, by: 0 };
    if (this.x + b.w + 1 > this.width) { this.x = 1; this.y += this.rowH + 1; this.rowH = 0; }
    const rec = { sx: this.x, sy: this.y, sw: b.w, sh: b.h, bx: b.x, by: b.y };
    this.items.push({ buf, b, rec });
    this.x += b.w + 1; this.rowH = Math.max(this.rowH, b.h);
    return rec;
  }
  build() {
    const h = this.y + this.rowH + 1;
    const canvas = document.createElement('canvas');
    canvas.width = this.width; canvas.height = Math.max(1, h);
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(canvas.width, canvas.height);
    const dst = new Uint32Array(img.data.buffer);
    for (const { buf, b, rec } of this.items) {
      for (let y = 0; y < b.h; y++) {
        const srow = (b.y + y) * buf.w + b.x, drow = (rec.sy + y) * canvas.width + rec.sx;
        for (let x = 0; x < b.w; x++) dst[drow + x] = buf.px[srow + x];
      }
    }
    ctx.putImageData(img, 0, 0);
    return canvas;
  }
}

const charCache = new Map();

// Bake every animation of a character/palette. Returns a generator so the
// caller can spread the work across frames (yielding progress 0..1).
export function* bakeCharacterSteps(ch, palIdx = 0) {
  const key = ch.id + ':' + palIdx;
  if (charCache.has(key)) { const hit = charCache.get(key); charCache.delete(key); charCache.set(key, hit); yield 1; return hit; }
  const palSrc = ch.palettes[palIdx] || ch.palettes[0];
  const pal = resolvedPalette({ ...palSrc });
  const R = prepRig(ch.rig);
  const atlas = new AtlasBuilder(1024);
  const anims = {};
  const names = Object.keys(ch.anims);
  const seen = new Map();
  for (let i = 0; i < names.length; i++) {
    const a = bakeAnim(ch.rig, pal, ch.anims[names[i]]);
    const frames = a.frames.map((buf) => {
      let r = seen.get(buf);
      if (!r) { r = atlas.add(buf); seen.set(buf, r); }
      return r;
    });
    anims[names[i]] = { frames, step: a.step, dur: a.dur, loop: a.loop };
    yield (i + 1) / (names.length + 1);
  }
  // Projectiles and character fx
  const sprites = {};
  for (const [n, def] of Object.entries(ch.projectiles || {})) {
    if (def.sprite) sprites['p:' + n] = bakeSpriteCanvas(def.sprite, palSrc);
  }
  for (const [n, def] of Object.entries(ch.fx || {})) sprites['fx:' + n] = bakeSpriteCanvas(def, palSrc);
  const out = {
    atlas: atlas.build(), anims, sprites,
    ox: R.frame.ox, oy: R.frame.oy,
    portrait: toCanvas(renderPortrait(ch, palIdx)),
    icon: toCanvas(renderIcon(ch, palIdx)),
  };
  charCache.set(key, out);
  // Keep only the most recently used bakes (each atlas is a few megabytes).
  while (charCache.size > 8) charCache.delete(charCache.keys().next().value);
  yield 1;
  return out;
}

export function bakeCharacter(ch, palIdx = 0) {
  const it = bakeCharacterSteps(ch, palIdx);
  let r = it.next();
  while (!r.done) r = it.next();
  return r.value;
}
export function getBakedCharacter(ch, palIdx = 0) { return charCache.get(ch.id + ':' + palIdx) || bakeCharacter(ch, palIdx); }

const portraitCache = new Map();
export function getPortrait(ch, palIdx = 0) {
  const key = ch.id + ':' + palIdx;
  let c = portraitCache.get(key);
  if (!c) { c = { portrait: toCanvas(renderPortrait(ch, palIdx)), icon: toCanvas(renderIcon(ch, palIdx)) }; portraitCache.set(key, c); }
  return c;
}

// A baked sprite: frames laid out in one horizontal strip canvas.
export function bakeSpriteCanvas(def, palette) {
  const s = bakeSprite(def, palette || {});
  const c = document.createElement('canvas');
  c.width = s.w * s.frames.length; c.height = s.h;
  const ctx = c.getContext('2d');
  s.frames.forEach((f, i) => ctx.drawImage(toCanvas(f), i * s.w, 0));
  return { canvas: c, w: s.w, h: s.h, ax: s.ax, ay: s.ay, n: s.frames.length, fps: s.fps, loop: s.loop, additive: s.additive, spin: def.spin || 0 };
}

const fxCache = new Map();
export function getFxSprite(key) {
  let s = fxCache.get(key);
  if (s === undefined) {
    const def = fxSpriteDef(key);
    s = def ? bakeSpriteCanvas(def, {}) : null;
    fxCache.set(key, s);
  }
  return s;
}

// Light-weight preview bake of a single animation (menus): untrimmed frame
// canvases, cached per character/palette/animation.
const previewCache = new Map();
export function bakeAnimPreview(ch, palIdx, name) {
  const key = ch.id + ':' + palIdx + ':' + name;
  let p = previewCache.get(key);
  if (p) return p;
  const anim = ch.anims[name] || ch.anims.idle;
  const pal = resolvedPalette({ ...(ch.palettes[palIdx] || ch.palettes[0]) });
  const R = prepRig(ch.rig);
  const a = bakeAnim(ch.rig, pal, anim);
  const seen = new Map();
  const canvases = a.frames.map((buf) => { let c = seen.get(buf); if (!c) { c = toCanvas(buf); seen.set(buf, c); } return c; });
  p = { canvases, step: a.step, dur: a.dur, loop: a.loop, ox: R.frame.ox, oy: R.frame.oy, w: R.frame.w, h: R.frame.h };
  previewCache.set(key, p);
  return p;
}
