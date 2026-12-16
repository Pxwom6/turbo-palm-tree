// Character portraits and stock icons (DOM-free).
//
// A character may provide:
//   portrait: (L, pal) => {...}   procedural 48x48 bust. L is a Layer whose
//                                 origin is the bottom-centre (x right, y up).
//   portrait: [...48 rows]        or a hand-pixelled 48x48 grid
//   portraitBg: ['#top', '#bottom']  backdrop colours
// Without one, the portrait is an enlarged crop of the idle sprite.

import { PixBuf, hex, resolvePalette, gridSize } from './pixbuf.js';
import { Layer, drawPose, prepRig, samplePose, resolvedPalette } from './rig.js';

export const PORTRAIT = 48;

export function renderPortrait(ch, palIdx = 0) {
  const palSrc = ch.palettes[palIdx] || ch.palettes[0];
  const pal = resolvePalette(palSrc);
  const out = new PixBuf(PORTRAIT, PORTRAIT);
  const bg = ch.portraitBg || ['#3a3f6b', '#1c1f3a'];
  out.ditherGradient(0, 0, PORTRAIT, PORTRAIT, [[0, bg[0]], [1, bg[1]]]);
  // subtle diagonal sheen
  const sheen = hex(bg[0]);
  for (let y = 0; y < PORTRAIT; y++) for (let x = 0; x < PORTRAIT; x++) {
    if (((x + y) % 12) === 0 && y < 30) out.set(x, y, sheen);
  }
  const layer = new PixBuf(PORTRAIT, PORTRAIT);
  if (typeof ch.portrait === 'function') {
    ch.portrait(new Layer(layer, pal, PORTRAIT / 2, PORTRAIT - 1), pal);
  } else if (Array.isArray(ch.portrait)) {
    const g = ch.portrait;
    for (let y = 0; y < g.length; y++) for (let x = 0; x < g[y].length; x++) {
      const c = pal[g[y][x]];
      if (c !== undefined && g[y][x] !== '.') layer.set(x, y, c);
    }
  } else {
    // Auto: 2x crop of the idle pose centred on the head.
    const R = prepRig(ch.rig);
    const pose = samplePose(ch.rig, ch.anims.idle, 0);
    const { buf, joints } = drawPose(ch.rig, resolvedPalette(palSrc), pose);
    const hx = R.frame.ox + joints.head[0], hy = R.frame.oy - joints.head[1];
    for (let y = 0; y < PORTRAIT; y++) for (let x = 0; x < PORTRAIT; x++) {
      const sx = Math.round(hx + 2 + (x - PORTRAIT / 2) / 2), sy = Math.round(hy + 5 + (y - PORTRAIT / 2) / 2);
      const c = buf.get(sx, sy);
      if (c >>> 24) layer.set(x, y, c);
    }
  }
  out.blit(layer, 0, 0);
  return out;
}

// 12x12 stock icon: the idle head, centred.
export function renderIcon(ch, palIdx = 0) {
  const pal = resolvePalette(ch.palettes[palIdx] || ch.palettes[0]);
  const S = 14;
  const out = new PixBuf(S, S);
  const g = ch.icon || ch.rig.head.frames.idle;
  const [w, h] = gridSize(g);
  const ox = Math.floor((S - w) / 2), oy = Math.floor((S - h) / 2);
  for (let y = 0; y < h; y++) for (let x = 0; x < g[y].length; x++) {
    const c = pal[g[y][x]];
    if (c !== undefined && g[y][x] !== '.') out.set(ox + x, oy + y, c);
  }
  out.outline(pal.o !== undefined ? pal.o : hex('#141018'));
  return out;
}
