// Shared menu drawing helpers. Everything draws in logical 640x360 space on a
// context already scaled by the renderer's pixel factor.

import { drawText, textWidth } from '../gfx/text.js';
import { bakeAnimPreview, getPortrait, toCanvas } from '../gfx/bake.js';
import { SLOT_COLORS, SLOT_DARK } from '../gfx/fxlib.js';
import { renderLogo } from '../gfx/logo.js';
import { VW, VH } from '../gfx/renderer.js';
import { DEFAULT_KEYS, keyName } from '../core/input.js';

export { drawText, textWidth, SLOT_COLORS, SLOT_DARK, VW, VH };

export const UI = {
  ink: '#10101a', panel: '#1a1a2c', panel2: '#24243c', line: '#3a3a5c',
  text: '#ffffff', dim: '#8a8aa0', soft: '#c8c8e0', gold: '#ffd23f', hot: '#ff8c1a', cyan: '#7fe3ff',
};

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const wrapIdx = (i, n) => ((i % n) + n) % n;

// Framed panel with a 1px keyline, optional accent border.
export function panel(ctx, x, y, w, h, o = {}) {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  if (o.shadow !== false) { ctx.fillStyle = 'rgba(6,6,14,0.55)'; ctx.fillRect(x + 2, y + 3, w, h); }
  ctx.fillStyle = UI.ink; ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = o.border || UI.line; ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = o.fill || UI.panel; ctx.fillRect(x, y, w, h);
  if (o.sheen !== false) { ctx.fillStyle = 'rgba(255,255,255,0.045)'; ctx.fillRect(x, y, w, Math.min(h, Math.max(2, Math.floor(h * 0.4)))); }
}

// Animated dark backdrop: drifting diagonal bands + sparse twinkling pixels.
export function backdrop(ctx, t, o = {}) {
  const a = o.a || '#14142a', b = o.b || '#1a1a34', c = o.c || '#20203e';
  ctx.fillStyle = a; ctx.fillRect(0, 0, VW, VH);
  const off = (t * 0.25) % 48;
  for (let i = -8; i < 24; i++) {
    const x = i * 48 + off;
    ctx.fillStyle = i % 2 ? b : c;
    ctx.beginPath();
    ctx.moveTo(x, 0); ctx.lineTo(x + 24, 0); ctx.lineTo(x + 24 - 140, VH); ctx.lineTo(x - 140, VH);
    ctx.closePath(); ctx.fill();
  }
  // twinkles
  for (let i = 0; i < 46; i++) {
    const sx = (i * 137.5 + Math.floor(t * (0.05 + (i % 5) * 0.02))) % VW;
    const sy = (i * 71.3 + (i % 7) * 19) % VH;
    const tw = Math.sin(t * 0.05 + i * 1.7);
    if (tw > 0.2) { ctx.fillStyle = i % 3 ? 'rgba(255,255,255,0.22)' : 'rgba(127,227,255,0.3)'; ctx.fillRect(Math.round(sx), Math.round(sy), 1, 1); }
  }
  // vignette bars
  ctx.fillStyle = 'rgba(8,8,18,0.45)'; ctx.fillRect(0, 0, VW, 26); ctx.fillRect(0, VH - 22, VW, 22);
}

// Screen title bar + footer hint line.
export function header(ctx, title, sub) {
  ctx.fillStyle = UI.ink; ctx.fillRect(0, 0, VW, 24);
  ctx.fillStyle = UI.gold; ctx.fillRect(0, 24, VW, 1);
  drawText(ctx, title, 12, 6, { scale: 2, color: UI.gold, shadow: '#5a3a08' });
  if (sub) drawText(ctx, sub, VW - 12, 9, { align: 'right', color: UI.dim });
}
export function footer(ctx, hints) {
  ctx.fillStyle = UI.ink; ctx.fillRect(0, VH - 18, VW, 18);
  ctx.fillStyle = UI.line; ctx.fillRect(0, VH - 19, VW, 1);
  let x = 10;
  for (const [key, label] of hints) {
    const kw = textWidth(key) + 6;
    ctx.fillStyle = UI.panel2; ctx.fillRect(x, VH - 15, kw, 11);
    ctx.fillStyle = UI.line; ctx.fillRect(x, VH - 5, kw, 1);
    drawText(ctx, key, x + 3, VH - 13, { color: UI.gold });
    x += kw + 4;
    x += drawText(ctx, label, x, VH - 13, { color: UI.soft }) + 12;
  }
}

// Key labels for a device's menu actions (used in footers).
export function hintKeys(game, device) {
  const pad = device && device.startsWith('pad');
  if (pad) return { ok: 'A', back: 'B', alt: 'X', alt2: 'Y', start: 'START' };
  if (device === 'touch') return { ok: 'A', back: 'B', alt: 'S', alt2: 'SH', start: 'START' };
  const id = device === 'kb2' ? 'kb2' : 'kb1';
  const b = (game.settings.keys && game.settings.keys[id]) || DEFAULT_KEYS[id];
  return { ok: keyName(b.attack[0]), back: keyName(b.special[0]), alt: keyName(b.strong[0]), alt2: keyName(b.shield[0]), start: id === 'kb1' ? 'ENTER' : 'NUM ENTER' };
}

// Animated fighter sprite. (x, y) = feet position. `t` = frames since the
// animation started. Returns nothing; safe if the character failed to bake.
export function drawFighter(ctx, ch, pal, anim, t, x, y, scale = 1, flip = false, alpha = 1) {
  let p;
  try { p = bakeAnimPreview(ch, pal, anim); } catch (e) { return; }
  const n = p.canvases.length;
  let i = Math.floor(t / p.step);
  i = p.loop ? wrapIdx(i, n) : clamp(i, 0, n - 1);
  const cv = p.canvases[i];
  const w = p.w * scale, h = p.h * scale;
  ctx.globalAlpha = alpha;
  if (flip) {
    ctx.save(); ctx.translate(Math.round(x), Math.round(y - p.oy * scale)); ctx.scale(-1, 1);
    ctx.drawImage(cv, Math.round(-p.ox * scale), 0, w, h); ctx.restore();
  } else ctx.drawImage(cv, Math.round(x - p.ox * scale), Math.round(y - p.oy * scale), w, h);
  ctx.globalAlpha = 1;
}
export function animLength(ch, pal, anim) { try { return bakeAnimPreview(ch, pal, anim).dur; } catch (e) { return 60; } }

export function drawPortrait(ctx, ch, pal, x, y, size = 48, o = {}) {
  let p;
  try { p = getPortrait(ch, pal); } catch (e) { p = null; }
  if (o.frame !== false) { ctx.fillStyle = UI.ink; ctx.fillRect(x - 2, y - 2, size + 4, size + 4); ctx.fillStyle = o.border || UI.line; ctx.fillRect(x - 1, y - 1, size + 2, size + 2); }
  if (p) { if (o.flip) { ctx.save(); ctx.translate(x + size, y); ctx.scale(-1, 1); ctx.drawImage(p.portrait, 0, 0, size, size); ctx.restore(); } else ctx.drawImage(p.portrait, x, y, size, size); }
  else { ctx.fillStyle = UI.panel2; ctx.fillRect(x, y, size, size); }
  if (o.dim) { ctx.fillStyle = 'rgba(10,10,20,' + o.dim + ')'; ctx.fillRect(x, y, size, size); }
}
export function drawIcon(ctx, ch, pal, x, y, size = 14) {
  try { ctx.drawImage(getPortrait(ch, pal).icon, x, y, size, size); } catch (e) { /* ignore */ }
}

let logoCanvas = null;
export function drawLogo(ctx, cx, y, scale = 1, alpha = 1) {
  if (!logoCanvas) logoCanvas = toCanvas(renderLogo(4).buf);
  const w = logoCanvas.width * scale, h = logoCanvas.height * scale;
  ctx.globalAlpha = alpha;
  ctx.drawImage(logoCanvas, Math.round(cx - w / 2), Math.round(y), w, h);
  ctx.globalAlpha = 1;
  return h;
}

// Vertical list menu state helper.
export class ListMenu {
  constructor(items, sel = 0) { this.items = items; this.sel = sel; this.t = 0; }
  update(m, audio) {
    this.t++;
    const n = this.items.length;
    if (m.up) { this.sel = wrapIdx(this.sel - 1, n); this.t = 0; audio.sfx('move'); }
    if (m.down) { this.sel = wrapIdx(this.sel + 1, n); this.t = 0; audio.sfx('move'); }
    return this.items[this.sel];
  }
}

// Word-wrap helper for the bitmap font.
export function wrap(text, maxW) {
  const out = [];
  for (const para of String(text).split('\n')) {
    let line = '';
    for (const word of para.split(' ')) {
      const test = line ? line + ' ' + word : word;
      if (textWidth(test) > maxW && line) { out.push(line); line = word; } else line = test;
    }
    out.push(line);
  }
  return out;
}
export function drawWrapped(ctx, text, x, y, maxW, o = {}) {
  const lines = wrap(text, maxW);
  lines.forEach((l, i) => drawText(ctx, l, x, y + i * (o.lh || 10), o));
  return lines.length * (o.lh || 10);
}

// ---------------------------------------------------------------------------
// Stage art outside a match: a panning backdrop and cached thumbnails.
import { getStageArt, buildStageArt, disposeStageArt } from '../gfx/renderer.js';
import { layerPlacement } from '../gfx/stagelayers.js';
import { finalizeStage } from '../engine/stage.js';

const stageCache = new Map();
function finalStage(def) { let s = stageCache.get(def.id); if (!s) { s = finalizeStage(def); stageCache.set(def.id, s); } return s; }

// Draw a stage's layers onto ctx (already scaled to logical pixels) with a
// camera { x, y, zoom }. `frame` drives drift/bob.
export function drawStageLayers(ctx, def, cam, frame, z = 'back', world = null, artIn = null) {
  const art = artIn || getStageArt(def);
  const st = finalStage(def);
  for (const L of art.layers) {
    if ((L.z || 'back') !== z) continue;
    if (world && L.visible && !L.visible(world)) continue;
    const cv = L.canvases ? L.canvases[Math.floor(frame / (60 / (L.fps || 8))) % L.canvases.length] : L.canvas;
    if (L.alpha !== undefined) ctx.globalAlpha = L.alpha;
    for (const pl of layerPlacement(L, cv, cam, st, frame, VW, VH, world)) {
      const x0 = Math.round(pl.x), y0 = Math.round(pl.y);
      const w = Math.round(cv.width * pl.scale), h = Math.round(cv.height * pl.scale);
      if (x0 + w < 0 || y0 + h < 0 || x0 > VW || y0 > VH) continue;
      ctx.drawImage(cv, x0, y0, w, h);
    }
    ctx.globalAlpha = 1;
  }
  return art;
}
export function drawStageBackdrop(ctx, def, cam, frame) {
  const art = getStageArt(def);
  ctx.fillStyle = art.bg || '#101018'; ctx.fillRect(0, 0, VW, VH);
  drawStageLayers(ctx, def, cam, frame, 'back');
  drawStageLayers(ctx, def, cam, frame, 'front');
}

const thumbs = new Map();
// 160x90 thumbnail canvas of a stage (generated on first request).
export function stageThumb(def) {
  let t = thumbs.get(def.id);
  if (t) return t;
  const big = document.createElement('canvas'); big.width = VW; big.height = VH;
  const bctx = big.getContext('2d'); bctx.imageSmoothingEnabled = false;
  const st = finalStage(def);
  const c = st.camera;
  const zoom = Math.max(VW / (c.r - c.l), VH / (c.b - c.t), 0.8);
  // Build the art just for this picture and release it straight away.
  const art = buildStageArt(def);
  const cam = { x: (c.l + c.r) / 2, y: Math.max(c.t + VH / 2 / zoom, Math.min(c.b - VH / 2 / zoom, -60)), zoom };
  bctx.fillStyle = art.bg || '#101018'; bctx.fillRect(0, 0, VW, VH);
  drawStageLayers(bctx, def, cam, 0, 'back', null, art);
  drawStageLayers(bctx, def, cam, 0, 'front', null, art);
  disposeStageArt(art);
  t = document.createElement('canvas'); t.width = 160; t.height = 90;
  const tctx = t.getContext('2d');
  tctx.imageSmoothingEnabled = true; tctx.imageSmoothingQuality = 'high';
  tctx.drawImage(big, 0, 0, 160, 90);
  big.width = 0; big.height = 0;
  thumbs.set(def.id, t);
  return t;
}
export function hasThumb(def) { return thumbs.has(def.id); }
