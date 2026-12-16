// SpriteDef baking (DOM-free). A SpriteDef describes a small animated sprite:
//
//   { size: [w, h], frames: n, fps: 12, loop: true,
//     draw(L, i, n) { ... },        // procedural: L is a Layer, origin = centre
//     grids: [[...rows], ...],      // or: hand-pixelled grids, one per frame
//     origin: [ax, ay],             // optional anchor pixel (default: centre)
//     outline: 'o' | '#hex' | false }
//
// Used for projectiles, character effects and the shared effect library.

import { PixBuf, hex, resolvePalette, gridSize } from './pixbuf.js';
import { Layer } from './rig.js';

export function bakeSprite(def, palette = {}) {
  const pal = palette.__resolved ? palette : resolvePalette(palette);
  let w, h, n;
  if (def.grids) {
    n = def.grids.length;
    w = 0; h = 0;
    for (const g of def.grids) { const [gw, gh] = gridSize(g); w = Math.max(w, gw); h = Math.max(h, gh); }
    w += 2; h += 2;
  } else {
    [w, h] = def.size || [16, 16];
    n = def.frames || 1;
  }
  const ax = def.origin ? def.origin[0] + (def.grids ? 1 : 0) : Math.floor(w / 2);
  const ay = def.origin ? def.origin[1] + (def.grids ? 1 : 0) : Math.floor(h / 2);
  const frames = [];
  for (let i = 0; i < n; i++) {
    const buf = new PixBuf(w, h);
    const L = new Layer(buf, pal, ax, ay);
    if (def.grids) {
      const g = def.grids[i];
      for (let gy = 0; gy < g.length; gy++) for (let gx = 0; gx < g[gy].length; gx++) {
        const ch = g[gy][gx];
        if (ch === '.' || ch === ' ') continue;
        const c = pal[ch];
        if (c !== undefined) buf.set(gx + 1, gy + 1, c);
      }
    } else if (def.draw) {
      def.draw(L, i, n);
    }
    if (def.outline) buf.outline(L.c(def.outline));
    frames.push(buf);
  }
  return { frames, w, h, ax, ay, fps: def.fps || 12, loop: def.loop !== false, additive: !!def.additive };
}

export { hex };
