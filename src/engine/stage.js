// Stage runtime: collision geometry, ledges, moving platforms.
//
// WORLD SPACE: x → right, y → DOWN, pixels. By convention the main floor's top
// surface is at y = 0 and the stage is centred on x = 0.

export const DEFAULT_BLAST = { l: -430, r: 430, t: -300, b: 230 };
export const DEFAULT_CAMERA = { l: -330, r: 330, t: -250, b: 150 };

export function finalizeStage(def) {
  const st = {
    id: def.id, name: def.name, def,
    blast: { ...DEFAULT_BLAST, ...(def.blast || {}) },
    camera: { ...DEFAULT_CAMERA, ...(def.camera || {}) },
    spawns: def.spawns || [[-90, 0], [90, 0], [-40, 0], [40, 0]],
    respawn: def.respawn || [0, -130],
    platforms: [],
    ledges: [],
    frame: 0,
  };
  for (const p of def.platforms) {
    const plat = {
      id: p.id || null,
      x: p.x, y: p.y, w: p.w, h: p.h || (p.type === 'pass' ? 6 : 40),
      type: p.type || 'solid',
      friction: p.friction === undefined ? 1 : p.friction,
      ledges: p.ledges === undefined ? (p.type || 'solid') === 'solid' : p.ledges,
      move: p.move || null,   // (frame) => [x, y] absolute position
      bx: p.x, by: p.y, dx: 0, dy: 0,
      data: p.data || null,
    };
    st.platforms.push(plat);
    if (plat.ledges && plat.type === 'solid') {
      if (plat.ledges === true || plat.ledges === 'left') st.ledges.push({ plat, side: -1, x: plat.x, y: plat.y, user: null });
      if (plat.ledges === true || plat.ledges === 'right') st.ledges.push({ plat, side: 1, x: plat.x + plat.w, y: plat.y, user: null });
    }
  }
  return st;
}

// Advance moving platforms; records per-frame deltas so riders can be carried.
export function updateStage(st, frame) {
  st.frame = frame;
  for (const p of st.platforms) {
    if (!p.move) { p.dx = 0; p.dy = 0; continue; }
    const [nx, ny] = p.move(frame, p);
    p.dx = nx - p.x; p.dy = ny - p.y;
    p.x = nx; p.y = ny;
  }
  for (const l of st.ledges) {
    l.x = l.side < 0 ? l.plat.x : l.plat.x + l.plat.w;
    l.y = l.plat.y;
  }
}

// Is there solid ground directly below (x, y) within `maxDist`? Returns the
// platform or null. Used by AI and projectiles.
export function groundBelow(st, x, y, maxDist = 9999, includePass = true) {
  let best = null, bestY = Infinity;
  for (const p of st.platforms) {
    if (p.type === 'pass' && !includePass) continue;
    if (x < p.x || x > p.x + p.w) continue;
    if (p.y >= y - 0.5 && p.y - y <= maxDist && p.y < bestY) { best = p; bestY = p.y; }
  }
  return best;
}

// Does the point lie inside any solid platform?
export function pointInSolid(st, x, y) {
  for (const p of st.platforms) {
    if (p.type !== 'solid') continue;
    if (x >= p.x && x <= p.x + p.w && y >= p.y && y <= p.y + p.h) return p;
  }
  return null;
}
