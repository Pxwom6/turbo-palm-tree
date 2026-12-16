// Shared layer placement maths for stage art (used by the browser renderer
// and the Node preview tool so both show exactly the same thing).
//
// A layer: { buf | frames+fps, x, y, parallax, z, repeatX, drift, follow, bob, alpha }
//   x, y      top-left in world space when the camera is centred on the origin
//   parallax  0 = glued to the screen, 1 = moves with the world, >1 = foreground
//   drift     px/frame of automatic horizontal scrolling (use with repeatX)
//   follow    platform id: the layer rides that (moving) platform
//   bob       { amp, period } gentle vertical float
//   visible   (world) => bool   show/hide dynamically (crumbled platforms, day/night...)
//   offset    (world) => [dx, dy]  dynamic world-space offset
//
// Returns placements in LOGICAL SCREEN space (640x360 at zoom 1): a list of
// { x, y, scale } — top-left position and the scale to draw the buffer at.

export function layerPlacement(L, buf, cam, stage, frame, VW = 640, VH = 360, world = null) {
  const p = L.parallax === undefined ? 1 : L.parallax;
  const scale = 1 + (cam.zoom - 1) * Math.min(p, 1.3);
  let lx = L.x, ly = L.y;
  if (L.follow && stage) {
    const plat = stage.platforms.find((q) => q.id === L.follow);
    if (plat) { lx += plat.x - plat.bx; ly += plat.y - plat.by; }
  }
  if (L.offset && world) { const o = L.offset(world); lx += Math.round(o[0]); ly += Math.round(o[1]); }
  if (L.bob) ly += Math.round(Math.sin((frame / L.bob.period) * Math.PI * 2 + (L.bob.phase || 0)) * L.bob.amp);
  if (L.drift) lx += frame * L.drift;
  // Screen position: world offset from the camera, scaled, centred.
  const sx = (lx - cam.x * p) * scale + VW / 2;
  const sy = (ly - cam.y * p) * scale + VH / 2;
  if (!L.repeatX) return [{ x: sx, y: sy, scale }];
  const w = (buf.w !== undefined ? buf.w : buf.width) * scale; // PixBuf (tools) or canvas (browser)
  if (!(w > 0)) return [{ x: sx, y: sy, scale }];
  const out = [];
  let start = ((sx % w) + w) % w - w;
  for (let x = start; x < VW; x += w) out.push({ x, y: sy, scale });
  return out;
}
