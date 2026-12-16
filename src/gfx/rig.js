// Pixel puppet rig.
//
// A fighter is drawn from a handful of hand-pixelled grids (head frames, torso)
// plus procedurally rasterised limbs, weapon and per-character "extras" (capes,
// tails, wings...). A *pose* positions the joints; the rig rasterises a pose
// into a PixBuf with per-part outlines and returns the joint positions, which
// the engine also uses to place hitboxes and hurtboxes.
//
// POSE SPACE: x = forward (the way the fighter faces), y = UP, in pixels,
// relative to the origin = centre of the feet on the ground.
// ANGLES: degrees. 0 = pointing straight down, 90 = forward, 180 = straight up,
// -90 = backward. Positive rotation therefore swings down → forward → up.

import {
  PixBuf, hex, resolvePalette, compositeOutlined, autoShade, rotated, squashed, gridSize,
} from './pixbuf.js';

export const FRAME = { w: 112, h: 96, ox: 56, oy: 78 };

const D2R = Math.PI / 180;
const dirv = (a) => [Math.sin(a * D2R), -Math.cos(a * D2R)];

// ---------------------------------------------------------------------------
// Layer: drawing context handed to rig parts. Coordinates are POSE SPACE and
// colours are palette keys (single chars from the character palette) or '#hex'.

export class Layer {
  constructor(buf, pal, ox, oy) {
    this.buf = buf; this.pal = pal; this.ox = ox; this.oy = oy;
  }
  c(k) {
    if (typeof k === 'number') return k;
    if (k && k[0] === '#') return hex(k);
    const v = this.pal[k];
    return v === undefined ? 0xffff00ff : v;
  }
  X(x) { return this.ox + Math.round(x); }
  Y(y) { return this.oy - Math.round(y); }
  px(x, y, k) { this.buf.set(this.X(x), this.Y(y), this.c(k)); return this; }
  erase(x, y) { this.buf.set(this.X(x), this.Y(y), 0); return this; }
  line(x0, y0, x1, y1, k, d = 1) {
    this.buf.line(this.X(x0), this.Y(y0), this.X(x1), this.Y(y1), this.c(k), d); return this;
  }
  taper(x0, y0, x1, y1, k, d0, d1) {
    this.buf.taper(this.X(x0), this.Y(y0), this.X(x1), this.Y(y1), this.c(k), d0, d1); return this;
  }
  disc(x, y, r, k) { this.buf.ellipse(this.ox + x, this.oy - y, r, r, this.c(k)); return this; }
  ellipse(x, y, rx, ry, k) { this.buf.ellipse(this.ox + x, this.oy - y, rx, ry, this.c(k)); return this; }
  ring(x, y, r, k) { this.buf.ring(this.ox + x, this.oy - y, r, this.c(k)); return this; }
  // Filled rectangle spanning two pose-space corners (inclusive).
  rect(x0, y0, x1, y1, k) {
    const ax = this.X(Math.min(x0, x1)), bx = this.X(Math.max(x0, x1));
    const ay = this.Y(Math.max(y0, y1)), by = this.Y(Math.min(y0, y1));
    this.buf.rect(ax, ay, bx - ax + 1, by - ay + 1, this.c(k)); return this;
  }
  poly(pts, k) {
    this.buf.poly(pts.map((p) => [this.ox + p[0], this.oy - p[1]]), this.c(k)); return this;
  }
  // Stamp a grid so that grid pixel (ax, ay) lands on pose-space (x, y).
  stamp(grid, x, y, { ax = 0, ay = 0, flip = false } = {}) {
    const bx = this.X(x), by = this.Y(y);
    for (let gy = 0; gy < grid.length; gy++) {
      const row = grid[gy];
      for (let gx = 0; gx < row.length; gx++) {
        const ch = row[gx];
        if (ch === '.' || ch === ' ') continue;
        const c = this.pal[ch];
        if (c === undefined) continue;
        this.buf.set(flip ? bx - (gx - ax) : bx + (gx - ax), by + (gy - ay), c);
      }
    }
    return this;
  }
  // Auto-shade every pixel of colour `k`: lower/back rim → sh, upper/front rim → hi.
  shade(k, sh, hi) {
    autoShade(this.buf, this.c(k), sh ? this.c(sh) : 0, hi ? this.c(hi) : 0); return this;
  }
}

// ---------------------------------------------------------------------------
// Rig normalisation

function limbDefaults(l, fallback) {
  const o = { ...fallback, ...l };
  o.len = o.len || [7, 7];
  o.w = o.w || [3, 3];
  o.col = o.col || ['a', 'a'];
  o.sh = o.sh || [null, null];
  o.hi = o.hi || [null, null];
  return o;
}

function backLimb(front, back) {
  if (back && back.col) return limbDefaults(back, front);
  // Derive: back limbs are drawn flat in the front limb's shade colour.
  const o = { ...front, ...(back || {}) };
  o.col = front.sh.map((s, i) => s || front.col[i]);
  o.sh = [null, null]; o.hi = [null, null];
  if (front.hand) o.hand = { ...front.hand, col: front.hand.sh || front.hand.col, sh: null, ...(back && back.hand) };
  if (front.foot) o.foot = { ...front.foot, col: front.foot.sh || front.foot.col, sh: null, ...(back && back.foot) };
  return o;
}

const prepped = new WeakMap();
export function prepRig(rig) {
  let r = prepped.get(rig);
  if (r) return r;
  r = { ...rig };
  r.frame = { ...FRAME, ...(rig.frame || {}) };
  r.outline = rig.outline || 'o';
  r.armF = limbDefaults(rig.armF || {});
  r.armB = backLimb(r.armF, rig.armB);
  r.legF = limbDefaults(rig.legF || {});
  r.legB = backLimb(r.legF, rig.legB);
  const t = rig.torso;
  const [tw, th] = gridSize(t.grid);
  r.torso = {
    ...t,
    hip: t.hip || [Math.floor(tw / 2), th - 1],
    neck: t.neck || [Math.floor(tw / 2), 0],
  };
  r.torso.shF = t.shF || [r.torso.neck[0] + 2, 1];
  r.torso.shB = t.shB || [r.torso.neck[0] - 2, 1];
  r.torso.lgF = t.lgF || [r.torso.hip[0] + 1, r.torso.hip[1]];
  r.torso.lgB = t.lgB || [r.torso.hip[0] - 1, r.torso.hip[1]];
  const hf = rig.head.frames;
  const [hw, hh] = gridSize(hf.idle);
  r.head = {
    ...rig.head,
    at: rig.head.at || [Math.floor(hw / 2), hh - 1],
  };
  r.head.center = rig.head.center || [hw / 2 - r.head.at[0], hh / 2];
  r.head.r = rig.head.r || Math.max(3, Math.min(hw, hh) / 2 - 0.5);
  const legLen = r.legF.len[0] + r.legF.len[1];
  r.hipH = rig.hipH || Math.round(legLen * 0.92) + 2;
  r.pivot = rig.pivot || [0, r.hipH + 4];
  r.extras = rig.extras || [];
  r.stand = rig.stand || {};
  if (!rig.order) {
    const ex = (z) => r.extras.filter((e) => (e.z || 'back') === z).map((e) => 'x:' + e.name);
    const wHand = r.weapon ? (r.weapon.hand || 'F') : null;
    r.order = [
      ...ex('back'),
      ...(wHand === 'B' ? ['weapon'] : []), 'armB', 'legB', 'torso', 'legF',
      ...ex('mid'), 'head', ...ex('face'),
      ...(wHand === 'F' ? ['weapon'] : []), 'armF',
      ...ex('front'),
    ];
  }
  prepped.set(rig, r);
  return r;
}

// ---------------------------------------------------------------------------
// Pose solving

function footDiam(l) { return l.foot ? (l.foot.d || 3) : 2; }
function ankleH(l) { return 1 + Math.floor(footDiam(l) / 2); }

// Two-bone IK. Returns [upperAngle, relBend] in rig angle space.
function ik(S, T, l1, l2, bend) {
  let dx = T[0] - S[0], dy = T[1] - S[1];
  let d = Math.hypot(dx, dy);
  const dmax = l1 + l2 - 0.01, dmin = Math.abs(l1 - l2) + 0.01;
  if (d < 1e-6) { dx = 0; dy = -1; d = 1; }
  const dc = Math.min(dmax, Math.max(dmin, d));
  const th = Math.atan2(dy, dx);
  const ca = Math.min(1, Math.max(-1, (l1 * l1 + dc * dc - l2 * l2) / (2 * l1 * dc)));
  const al = Math.acos(ca);
  const pu = th - bend * al;
  const ex = S[0] + l1 * Math.cos(pu), ey = S[1] + l1 * Math.sin(pu);
  const tx = S[0] + (dx / d) * dc, ty = S[1] + (dy / d) * dc;
  const pf = Math.atan2(ty - ey, tx - ex);
  let b = (pf - pu) / D2R;
  while (b > 180) b -= 360;
  while (b <= -180) b += 360;
  return [pu / D2R + 90, b];
}

function torsoAnchor(R, hip, lean, a) {
  const s = Math.sin(lean * D2R), c = Math.cos(lean * D2R);
  const dx = a[0] - R.torso.hip[0], dy = R.torso.hip[1] - a[1];
  return [hip[0] + dx + Math.round(dy * s), hip[1] + Math.round(dy * c)];
}

// Resolve a limb spec (FK array or IK {to}) into FK angles [a, b].
function limbAngles(spec, S, limb, kind, def) {
  if (Array.isArray(spec)) return spec;
  if (spec && spec.to) {
    const bend = spec.bend !== undefined ? spec.bend : (kind === 'leg' ? -1 : 1);
    const T = kind === 'leg' ? [spec.to[0], spec.to[1] + ankleH(limb)] : spec.to;
    return ik(S, T, limb.len[0], limb.len[1], bend);
  }
  return def;
}

// Solve a pose into joint positions. Does not rasterise anything.
export function solvePose(rig, pose) {
  const R = prepRig(rig);
  const p = pose || {};
  const hipOff = p.hip || [0, 0];
  const lean = p.lean || 0;
  const hip = [hipOff[0], R.hipH + hipOff[1]];
  const T = R.torso;
  const neck = torsoAnchor(R, hip, lean, T.neck);
  const shF = torsoAnchor(R, hip, lean, T.shF);
  const shB = torsoAnchor(R, hip, lean, T.shB);
  const lgF = torsoAnchor(R, hip, lean, T.lgF);
  const lgB = torsoAnchor(R, hip, lean, T.lgB);
  const ho = p.head || [0, 0];
  const headAt = [neck[0] + ho[0], neck[1] + ho[1]];
  const head = [headAt[0] + R.head.center[0], headAt[1] + R.head.center[1]];
  const chest = [(hip[0] + neck[0]) / 2, (hip[1] + neck[1]) / 2];

  const j = { hip, neck, chest, headAt, head, shF, shB, lgF, lgB, lean };

  const arm = (side) => {
    const L = R['arm' + side], S = side === 'F' ? shF : shB;
    const ang = limbAngles(p['arm' + side], S, L, 'arm', side === 'F' ? [20, 30] : [-15, 30]);
    const d1 = dirv(ang[0]), d2 = dirv(ang[0] + ang[1]);
    const el = [S[0] + d1[0] * L.len[0], S[1] + d1[1] * L.len[0]];
    const hand = [el[0] + d2[0] * L.len[1], el[1] + d2[1] * L.len[1]];
    j['el' + side] = el; j['hand' + side] = hand;
    j['armAng' + side] = ang; j['fore' + side] = ang[0] + ang[1];
  };
  arm('F'); arm('B');

  const leg = (side) => {
    const L = R['leg' + side], S = side === 'F' ? lgF : lgB;
    const spec = p['leg' + side];
    const ang = limbAngles(spec, S, L, 'leg', [side === 'F' ? 10 : -10, -10]);
    const d1 = dirv(ang[0]), d2 = dirv(ang[0] + ang[1]);
    const knee = [S[0] + d1[0] * L.len[0], S[1] + d1[1] * L.len[0]];
    const foot = [knee[0] + d2[0] * L.len[1], knee[1] + d2[1] * L.len[1]];
    let fa = p['foot' + side];
    if (fa === undefined) fa = (spec && spec.to) ? 90 : Math.max(35, Math.min(110, ang[0] + ang[1] + 62));
    const fl = L.foot ? (L.foot.len || 4) : 0;
    const fd = dirv(fa);
    j['knee' + side] = knee; j['foot' + side] = foot;
    j['toe' + side] = [foot[0] + fd[0] * fl, foot[1] + fd[1] * fl];
    j['legAng' + side] = ang; j['footAng' + side] = fa;
  };
  leg('F'); leg('B');

  if (R.weapon) {
    const side = R.weapon.hand || 'F';
    const hand = j['hand' + side];
    const rel = p.weapon !== undefined ? p.weapon : (R.weapon.rest || 0);
    const wa = j['fore' + side] + rel;
    const d = dirv(wa), len = R.weapon.len || 12;
    j.wAng = wa; j.wBase = hand;
    j.wTip = [hand[0] + d[0] * len, hand[1] + d[1] * len];
    j.wMid = [hand[0] + d[0] * len * 0.55, hand[1] + d[1] * len * 0.55];
  }

  // Whole-body rotation and squash apply to the joints as well.
  const rot = p.rot || 0;
  const sx = p.sx === undefined ? 1 : p.sx, sy = p.sy === undefined ? 1 : p.sy;
  if (rot || sx !== 1 || sy !== 1) {
    const pv = p.pivot || R.pivot;
    const cs = Math.cos(-rot * D2R), sn = Math.sin(-rot * D2R);
    for (const k in j) {
      const v = j[k];
      if (!Array.isArray(v) || k.startsWith('armAng') || k.startsWith('legAng')) continue;
      let x = v[0], y = v[1];
      if (rot) {
        const dx = x - pv[0], dy = y - pv[1];
        x = pv[0] + dx * cs - dy * sn; y = pv[1] + dx * sn + dy * cs;
      }
      j[k] = [x * sx, y * sy];
    }
    if (j.wAng !== undefined) j.wAng += rot;
  }
  return j;
}

// ---------------------------------------------------------------------------
// Rasterising

function drawLimb(L, limb, a, b, c) {
  // a → b is the upper segment, b → c the lower.
  const [c0, c1] = limb.col;
  L.line(a[0], a[1], b[0], b[1], c0, limb.w[0]);
  L.line(b[0], b[1], c[0], c[1], c1, limb.w[1]);
  if (limb.sh[0] || limb.hi[0]) L.shade(c0, limb.sh[0], limb.hi[0]);
  if (c1 !== c0 && (limb.sh[1] || limb.hi[1])) L.shade(c1, limb.sh[1], limb.hi[1]);
}

function drawTorso(L, R, j) {
  const T = R.torso, g = T.grid;
  const s = Math.sin(j.lean * D2R), c = Math.cos(j.lean * D2R);
  const bx = L.X(j.hip0[0]), by = L.Y(j.hip0[1]);
  // Rows are sheared (and slightly compressed) to fake rotation while keeping
  // the hand-placed pixels crisp. Draw bottom-up so upper rows win overlaps.
  for (let gy = g.length - 1; gy >= 0; gy--) {
    const row = g[gy];
    const dy = T.hip[1] - gy;
    const ox = Math.round(dy * s), oy = Math.round(dy * c);
    for (let gx = 0; gx < row.length; gx++) {
      const ch = row[gx];
      if (ch === '.' || ch === ' ') continue;
      const col = L.pal[ch];
      if (col === undefined) continue;
      L.buf.set(bx + (gx - T.hip[0]) + ox, by - oy, col);
    }
  }
}

const scratch = new Map();
function getScratch(w, h, n) {
  const key = w + 'x' + h + ':' + n;
  let b = scratch.get(key);
  if (!b) { b = new PixBuf(w, h); scratch.set(key, b); }
  return b;
}

// Rasterise a pose. Returns { buf, joints }.
export function drawPose(rig, palette, pose) {
  const R = prepRig(rig);
  const pal = palette.__resolved ? palette : resolvePalette(palette);
  const p = pose || {};
  const { w, h, ox, oy } = R.frame;
  const rot = p.rot || 0;
  const sx = p.sx === undefined ? 1 : p.sx, sy = p.sy === undefined ? 1 : p.sy;

  // Solve without the global transform for drawing; transform the raster after.
  const flat = (rot || sx !== 1 || sy !== 1) ? { ...p, rot: 0, sx: 1, sy: 1 } : p;
  const j = solvePose(rig, flat);
  j.hip0 = j.hip;

  let out = new PixBuf(w, h);
  const layer = getScratch(w, h, 0);
  const L = new Layer(layer, pal, ox, oy);
  const hide = p.hide || [];
  const olDefault = pal[R.outline] !== undefined ? pal[R.outline] : hex('#141018');

  for (const part of R.order) {
    if (hide.includes(part) || (part.startsWith('x:') && hide.includes(part.slice(2)))) continue;
    layer.clear();
    let ol = olDefault;
    if (part === 'torso') {
      if (R.draw && R.draw.torso) R.draw.torso(L, j, p, R); else drawTorso(L, R, j);
    } else if (part === 'head') {
      const frames = R.head.frames;
      const g = frames[p.headFrame] || frames.idle;
      if (R.draw && R.draw.head) R.draw.head(L, j, p, R, g);
      else L.stamp(g, j.headAt[0], j.headAt[1], { ax: R.head.at[0], ay: R.head.at[1], flip: !!p.headFlip });
    } else if (part === 'armF' || part === 'armB') {
      const s = part[3], limb = R[part];
      if (R.draw && R.draw[part]) R.draw[part](L, j, p, R);
      else {
        drawLimb(L, limb, j['sh' + s], j['el' + s], j['hand' + s]);
        if (limb.hand) {
          const hd = limb.hand, hp = j['hand' + s];
          L.line(hp[0], hp[1], hp[0], hp[1], hd.col, hd.d || 3);
          if (hd.sh) L.shade(hd.col, hd.sh, hd.hi);
        }
      }
    } else if (part === 'legF' || part === 'legB') {
      const s = part[3], limb = R[part];
      if (R.draw && R.draw[part]) R.draw[part](L, j, p, R);
      else {
        drawLimb(L, limb, j['lg' + s], j['knee' + s], j['foot' + s]);
        if (limb.foot) {
          const ft = limb.foot, a = j['foot' + s], b = j['toe' + s];
          L.line(a[0], a[1], b[0], b[1], ft.col, ft.d || 3);
          if (ft.sh) L.shade(ft.col, ft.sh, ft.hi);
        }
      }
    } else if (part === 'weapon') {
      if (!R.weapon || !R.weapon.draw) continue;
      R.weapon.draw(L, j.wBase[0], j.wBase[1], j.wAng, p, j);
      if (R.weapon.outline === false) ol = 0;
      else if (R.weapon.outline) ol = L.c(R.weapon.outline);
    } else if (part.startsWith('x:')) {
      const ex = R.extras.find((e) => e.name === part.slice(2));
      if (!ex) continue;
      ex.draw(L, j, p, R);
      if (ex.outline === false) ol = 0;
      else if (ex.outline) ol = L.c(ex.outline);
    }
    compositeOutlined(out, layer, ol);
  }

  if (rot) {
    const pv = p.pivot || R.pivot;
    out = rotated(out, rot, ox + pv[0], oy - pv[1]);
  }
  if (sx !== 1 || sy !== 1) out = squashed(out, sx, sy, ox, oy);

  const joints = (rot || sx !== 1 || sy !== 1) ? solvePose(rig, p) : j;
  return { buf: out, joints };
}

// ---------------------------------------------------------------------------
// Animation
//
// anim = { dur, loop?, step?, keys: [{ t, ease?, ...poseFields }, ...] }
//  * `t` is in game frames (60 per second). Keys must be sorted by t.
//  * Keys CARRY FORWARD: each key starts from the previous key's full pose and
//    only overrides the fields it lists. The first key starts from rig.stand.
//  * `ease` describes how the pose arrives at this key from the previous one:
//    'lin' (default) | 'in' | 'out' | 'io' | 'step' (hold previous, then snap).
//  * For looping anims the pose wraps from the last key back to the first at
//    t = dur (give an explicit final key at t = dur to control the wrap).

const STEP_FIELDS = new Set(['headFrame', 'headFlip', 'hide', 'pivot', 'ease', 't', 'fx']);

function mergePose(base, over) {
  const o = { ...base };
  for (const k in over) {
    if (k === 't' || k === 'ease') continue;
    if (k === 'extra') o.extra = { ...(base.extra || {}), ...over.extra };
    else o[k] = over[k];
  }
  return o;
}

const animCache = new WeakMap();
function resolveKeys(rig, anim) {
  let c = animCache.get(anim);
  if (c && c.rig === rig) return c.keys;
  const R = prepRig(rig);
  let cur = mergePose({}, R.stand);
  const keys = [];
  for (const k of anim.keys) {
    cur = mergePose(cur, k);
    const pose = cur;
    // Precompute FK angles for every limb so IK↔FK keys can blend.
    const j = solvePose(rig, { ...pose, rot: 0, sx: 1, sy: 1 });
    keys.push({
      t: k.t || 0, ease: k.ease || 'lin', pose,
      fk: { armF: j.armAngF, armB: j.armAngB, legF: j.legAngF, legB: j.legAngB },
      foot: { F: j.footAngF, B: j.footAngB },
    });
  }
  animCache.set(anim, { rig, keys });
  return keys;
}

const EASE = {
  lin: (t) => t,
  in: (t) => t * t,
  out: (t) => 1 - (1 - t) * (1 - t),
  io: (t) => (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t)),
  step: (t) => (t >= 1 ? 1 : 0),
};

const lerp = (a, b, t) => a + (b - a) * t;
function lerpVal(a, b, t) {
  if (a === undefined) return b;
  if (b === undefined) return a;
  if (typeof a === 'number' && typeof b === 'number') return lerp(a, b, t);
  if (Array.isArray(a) && Array.isArray(b)) return a.map((v, i) => lerp(v, b[i] === undefined ? v : b[i], t));
  return t < 1 ? a : b;
}

function blendPoses(A, B, t) {
  const a = A.pose, b = B.pose;
  const o = {};
  const names = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of names) {
    if (STEP_FIELDS.has(k)) { o[k] = t < 1 ? a[k] : b[k]; continue; }
    if (k === 'extra') {
      o.extra = {};
      const ea = a.extra || {}, eb = b.extra || {};
      for (const e of new Set([...Object.keys(ea), ...Object.keys(eb)])) o.extra[e] = lerpVal(ea[e], eb[e], t);
      continue;
    }
    if (k === 'armF' || k === 'armB' || k === 'legF' || k === 'legB') {
      const va = a[k], vb = b[k];
      const ikA = va && !Array.isArray(va) && va.to, ikB = vb && !Array.isArray(vb) && vb.to;
      if (ikA && ikB) {
        o[k] = { to: lerpVal(va.to, vb.to, t), bend: t < 1 ? va.bend : vb.bend };
        if (o[k].bend === undefined) delete o[k].bend;
      } else {
        o[k] = lerpVal(A.fk[k], B.fk[k], t);
      }
      continue;
    }
    if (k === 'footF' || k === 'footB') continue; // handled below
    o[k] = lerpVal(a[k], b[k], t);
  }
  // Explicit foot angles only when either key sets one.
  for (const s of ['F', 'B']) {
    const k = 'foot' + s;
    if (a[k] !== undefined || b[k] !== undefined) o[k] = lerp(A.foot[s], B.foot[s], t);
  }
  return o;
}

// Pose of `anim` at game frame f.
export function samplePose(rig, anim, f) {
  const keys = resolveKeys(rig, anim);
  const dur = anim.dur || (keys.length ? keys[keys.length - 1].t : 1) || 1;
  if (anim.loop) f = ((f % dur) + dur) % dur;
  else f = Math.max(0, Math.min(f, dur));
  if (keys.length === 1) return keys[0].pose;
  let i = 0;
  while (i < keys.length - 1 && keys[i + 1].t <= f) i++;
  const A = keys[i];
  let B, span;
  if (i === keys.length - 1) {
    if (!anim.loop || A.t >= dur) return A.pose;
    B = keys[0]; span = dur - A.t;
  } else {
    B = keys[i + 1]; span = B.t - A.t;
  }
  if (f < A.t) return A.pose;
  const u = span <= 0 ? 1 : (f - A.t) / span;
  if (u <= 0) return A.pose;
  const e = (EASE[B.ease] || EASE.lin)(u);
  if (e <= 0) return A.pose;
  return blendPoses(A, B, e);
}

export function animDur(anim) {
  return anim.dur || anim.keys[anim.keys.length - 1].t || 1;
}

// Joint table for an anim frame (cached; pure math, no raster).
const jointCache = new WeakMap();
export function jointsAt(rig, anim, f) {
  let c = jointCache.get(anim);
  if (!c || c.rig !== rig) { c = { rig, map: new Map() }; jointCache.set(anim, c); }
  const dur = animDur(anim);
  f = anim.loop ? ((Math.floor(f) % dur) + dur) % dur : Math.max(0, Math.min(Math.floor(f), dur));
  let j = c.map.get(f);
  if (!j) { j = solvePose(rig, samplePose(rig, anim, f)); c.map.set(f, j); }
  return j;
}

// Rasterise every visual frame of an anim. Consecutive identical poses share
// one buffer. Returns { frames: [PixBuf], step, dur, loop }.
export function bakeAnim(rig, palette, anim) {
  const pal = palette.__resolved ? palette : markResolved(resolvePalette(palette));
  const dur = animDur(anim);
  const step = anim.step || (anim.loop ? 4 : 2);
  const n = anim.loop ? Math.max(1, Math.ceil(dur / step)) : Math.floor(dur / step) + 1;
  const frames = [];
  let lastKey = null, lastBuf = null;
  for (let i = 0; i < n; i++) {
    const pose = samplePose(rig, anim, Math.min(i * step, anim.loop ? dur - 0.001 : dur));
    const key = JSON.stringify(pose);
    if (key === lastKey) { frames.push(lastBuf); continue; }
    lastBuf = drawPose(rig, pal, pose).buf;
    lastKey = key;
    frames.push(lastBuf);
  }
  return { frames, step, dur, loop: !!anim.loop };
}

export function markResolved(pal) {
  Object.defineProperty(pal, '__resolved', { value: true, enumerable: false });
  return pal;
}

export function resolvedPalette(palette) {
  return palette.__resolved ? palette : markResolved(resolvePalette(palette));
}
