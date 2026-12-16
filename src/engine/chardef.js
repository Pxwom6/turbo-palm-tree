// Character definition finalisation: fills in defaults so that character
// files only need to describe what makes them unique.

import { baseAnims } from '../gfx/anims.js';
import { prepRig, animDur } from '../gfx/rig.js';

export const DEFAULT_STATS = {
  weight: 100,        // heavier = launched less far
  walkSpeed: 1.15,    // px / frame
  runSpeed: 2.7,
  groundAccel: 0.42,
  friction: 0.30,     // ground deceleration (stages can scale it, e.g. ice)
  airSpeed: 2.0,      // max horizontal air drift speed
  airAccel: 0.16,
  airFriction: 0.03,
  gravity: 0.34,
  fallSpeed: 4.6,
  fastFallSpeed: 7.0,
  jumpSpeed: 7.4,     // full hop initial speed
  hopSpeed: 4.9,      // short hop
  djumpSpeed: 6.9,
  jumps: 2,           // total jumps including the ground jump
  jumpSquat: 4,       // frames between pressing jump and leaving the ground
  wallJump: false,
  w: 7,               // collision half-width
  h: 34,              // collision height
  bodyR: 6,           // hurtbox radius for chest/hip
  shieldR: 20,        // shield bubble radius
  landLag: 4,         // frames of plain landing lag
  rollSpeed: 3.0,
  airDodgeSpeed: 4.2,
  grabRange: 16,      // how far in front the grab reaches
  ledgeReach: [10, 30], // how far ahead / above the feet the hands can catch a ledge
};

// Default throws (damage/knockback); characters can override any of these.
const DEFAULT_THROWS = {
  fthrow: { anim: 'throwf', total: 28, throw: { release: 9, dmg: 8, angle: 40, bkb: 4.2, kbg: 2.6 } },
  bthrow: { anim: 'throwb', total: 30, throw: { release: 11, dmg: 9, angle: 140, bkb: 4.4, kbg: 2.8 } },
  uthrow: { anim: 'throwu', total: 28, throw: { release: 9, dmg: 7, angle: 88, bkb: 4.6, kbg: 2.4 } },
  dthrow: { anim: 'throwd', total: 28, throw: { release: 10, dmg: 6, angle: 68, bkb: 3.6, kbg: 1.6 } },
};

export const MOVE_SLOTS = [
  'jab', 'ftilt', 'utilt', 'dtilt', 'dash',
  'fstrong', 'ustrong', 'dstrong',
  'nair', 'fair', 'bair', 'uair', 'dair',
  'nspecial', 'sspecial', 'uspecial', 'dspecial',
  'grab', 'fthrow', 'bthrow', 'uthrow', 'dthrow',
];

export function finalizeCharacter(def) {
  if (def.__final) return def;
  const ch = { ...def };
  ch.stats = { ...DEFAULT_STATS, ...(def.stats || {}) };
  ch.palettes = [def.palette, ...(def.alts || []).map((a) => ({ ...def.palette, ...a }))];
  ch.rig = def.rig;
  const R = prepRig(ch.rig);
  ch.anims = { ...baseAnims(ch.rig), ...(def.anims || {}) };
  ch.moves = { ...DEFAULT_THROWS, ...(def.moves || {}) };
  if (!ch.moves.grab) {
    ch.moves.grab = { anim: 'grab', total: 30, grab: { start: 6, end: 8, x: ch.stats.grabRange, y: R.hipH + 6, r: 7 } };
  }
  for (const [name, m] of Object.entries(ch.moves)) {
    m.name = name;
    if (!m.total && m.anim && ch.anims[m.anim]) m.total = animDur(ch.anims[m.anim]);
    m.hitboxes = m.hitboxes || [];
    m.hitboxes.forEach((hb, i) => { if (hb.group === undefined) hb.group = 0; hb.id = i; });
  }
  ch.projectiles = def.projectiles || {};
  ch.fx = def.fx || {};

  // Hurtboxes are circles that follow the skeleton.
  const hurt = def.hurt || [
    { at: 'head', r: R.head.r },
    { at: 'chest', r: ch.stats.bodyR },
    { at: 'hip', r: ch.stats.bodyR },
    { at: 'kneeF', r: 3.5 },
    { at: 'kneeB', r: 3.5 },
  ];
  ch.hurtboxesAt = (j) => hurt.map((hb) => {
    const p = j[hb.at] || j.chest;
    return { x: p[0] + (hb.off ? hb.off[0] : 0), y: p[1] + (hb.off ? hb.off[1] : 0), r: hb.r };
  });
  // Hitbox position in pose space: either fixed {x, y} or attached to a joint
  // {at: 'handF', off: [dx, dy]}.
  ch.hitboxPos = (hb, j) => {
    if (hb.at) {
      const p = j[hb.at] || j.chest;
      return [p[0] + (hb.off ? hb.off[0] : 0), p[1] + (hb.off ? hb.off[1] : 0)];
    }
    return [hb.x || 0, hb.y || 0];
  };
  Object.defineProperty(ch, '__final', { value: true, enumerable: false });
  return ch;
}

// Load a character module by id (works in Node and the browser).
export async function loadCharacter(id) {
  const mod = await import(`../chars/${id}.js`);
  return finalizeCharacter(mod.default);
}
