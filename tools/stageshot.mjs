#!/usr/bin/env node
// Composite a stage's art into a PNG as the game camera would see it.
//
//   node tools/stageshot.mjs <stageId> [options]
//     --cam x,y      camera centre in world space (default 0,-60)
//     --zoom Z       camera zoom (default 0.8 = whole stage; 1 = 640x360 view)
//     --frame N      animation frame for drift/bob/moving platforms (default 0)
//     --col          overlay collision geometry, ledges, spawns and blast zone
//     --scale N      output pixel scale (default 2)
//     --out file.png (default scratch/<id>-stage.png)
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { PixBuf, hex } from '../src/gfx/pixbuf.js';
import { makeArtKit } from '../src/gfx/stageart.js';
import { finalizeStage, updateStage } from '../src/engine/stage.js';
import { layerPlacement } from '../src/gfx/stagelayers.js';
import { drawText } from '../src/gfx/font.js';
import { World } from '../src/engine/world.js';
import { writePNG } from './png.mjs';

const args = process.argv.slice(2);
const id = args.find((a) => !a.startsWith('--'));
const opt = (name, def) => { const i = args.indexOf('--' + name); return i < 0 ? def : (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true); };
if (!id) { console.error('usage: node tools/stageshot.mjs <stageId> [--col] [--zoom 0.8] [--cam 0,-60] [--frame 0]'); process.exit(1); }
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const def = (await import(pathToFileURL(path.join(root, 'src/stages', id + '.js')).href)).default;
const frame = +opt('frame', 0);
// Run the real simulation (no fighters) so moving platforms, hazards and the
// stage's own state are exactly what the game would show on that frame.
const world = new World({ stage: def, players: [], rules: { hazards: true } });
for (let f = 0; f < frame; f++) world.step([]);
const st = world.stage;
void finalizeStage; void updateStage;
const zoom = +opt('zoom', 0.8);
const [cx, cy] = String(opt('cam', '0,-60')).split(',').map(Number);
const VW = Math.round(640 / zoom), VH = Math.round(360 / zoom);
const art = def.art(makeArtKit(def.seed || 7));
const out = new PixBuf(VW, VH).clear(hex(art.bg || '#101018'));
const cam = { x: cx, y: cy, zoom };

function drawLayers(z) {
  for (const L of art.layers) {
    if ((L.z || 'back') !== z) continue;
    if (L.visible && !L.visible(world)) continue;
    const buf = L.frames ? L.frames[Math.floor(frame / (60 / (L.fps || 8))) % L.frames.length] : L.buf;
    for (const pl of layerPlacement(L, buf, cam, st, frame, 640, 360, world)) {
      // Nearest-neighbour scaled blit into the preview buffer (preview space = 1/zoom).
      const k = pl.scale / zoom;
      const dx = pl.x / zoom, dy = pl.y / zoom;
      const dw = Math.round(buf.w * k), dh = Math.round(buf.h * k);
      for (let y = 0; y < dh; y++) {
        const ty = Math.round(dy) + y; if (ty < 0 || ty >= VH) continue;
        const sy = Math.min(buf.h - 1, Math.floor(y / k));
        for (let x = 0; x < dw; x++) {
          const tx = Math.round(dx) + x; if (tx < 0 || tx >= VW) continue;
          const c = buf.px[sy * buf.w + Math.min(buf.w - 1, Math.floor(x / k))];
          if (c >>> 24) out.blend(tx, ty, c, L.alpha === undefined ? 1 : L.alpha);
        }
      }
    }
  }
}
// Minimal stand-in for the renderer API available to stage.draw().
const wsx = (x) => Math.round(x - cx + VW / 2), wsy = (y) => Math.round(y - cy + VH / 2);
const R = {
  frame,
  rect(x, y, w, h, col, alpha = 1) { for (let yy = 0; yy < Math.round(h); yy++) for (let xx = 0; xx < Math.round(w); xx++) out.blend(wsx(x) + xx, wsy(y) + yy, hex(col), alpha); },
  line(x0, y0, x1, y1, col, width = 1, alpha = 1) {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0))), o = Math.floor(width / 2);
    for (let i = 0; i <= n; i++) this.rect(Math.round(x0 + (x1 - x0) * i / n) - o, Math.round(y0 + (y1 - y0) * i / n) - o, width, width, col, alpha);
  },
  sprite(name, x, y, o = {}) {
    const sp = (art.sprites || {})[name]; if (!sp) return;
    const frames = sp.frames || [sp];
    const fr = o.frame === undefined ? Math.floor(frame / (60 / (sp.fps || 8))) % frames.length : ((Math.floor(o.frame) % frames.length) + frames.length) % frames.length;
    const b = frames[fr];
    for (let yy = 0; yy < b.h; yy++) for (let xx = 0; xx < b.w; xx++) {
      const c = b.px[yy * b.w + (o.flip ? b.w - 1 - xx : xx)];
      if (c >>> 24) out.blend(wsx(x) + xx, wsy(y) + yy, c, o.alpha === undefined ? 1 : o.alpha);
    }
  },
};
drawLayers('back');
if (def.draw) def.draw(world, R, 'back');
// Stage-owned objects (hazard projectiles) as simple markers.
for (const p of world.projectiles) out.frame(wsx(p.x - p.r), wsy(p.y - p.r), p.r * 2, p.r * 2, hex('#ff8040'));
if (def.draw) def.draw(world, R, 'front');
drawLayers('front');

if (opt('col')) {
  const sx = (x) => Math.round(x - cx + VW / 2), sy = (y) => Math.round(y - cy + VH / 2);
  for (const p of st.platforms) {
    const c = hex(p.type === 'solid' ? '#ff3050' : '#ffd23f');
    out.frame(sx(p.x), sy(p.y), p.w, p.type === 'solid' ? p.h : 2, c);
    if (p.id) drawText(out, p.id, sx(p.x) + 2, sy(p.y) + 3, c);
  }
  for (const l of st.ledges) out.rect(sx(l.x) - 2, sy(l.y) - 2, 4, 4, hex('#40e080'));
  st.spawns.forEach((s, i) => { out.rect(sx(s[0]) - 1, sy(s[1]) - 36, 2, 36, hex('#4d9bff')); drawText(out, 'P' + (i + 1), sx(s[0]) - 5, sy(s[1]) - 46, hex('#4d9bff')); });
  out.rect(sx(st.respawn[0]) - 12, sy(st.respawn[1]), 24, 2, hex('#ffffff'));
  const b = st.blast; out.frame(sx(b.l), sy(b.t), b.r - b.l, b.b - b.t, hex('#ff00ff'));
  const c = st.camera; out.frame(sx(c.l), sy(c.t), c.r - c.l, c.b - c.t, hex('#00ffff'));
}

const file = opt('out', path.join(root, 'scratch', `${id}-stage.png`));
writePNG(file, out.scaled(+opt('scale', 2)));
console.log('wrote', file, `${VW}x${VH}`);
