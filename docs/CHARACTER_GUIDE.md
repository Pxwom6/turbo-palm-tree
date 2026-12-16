# Skybreak — character authoring guide

A character is **one file**: `src/chars/<id>.js`, default-exporting a plain object.
`src/chars/brann.js` is the reference implementation — read it top to bottom before
writing anything, then read this guide. Everything is original work: no characters,
names, moves, silhouettes or catchphrases borrowed from any existing game or show.

```
node tools/sheet.mjs <id> --base --scale 3 --out scratch/<id>-base.png      # base anims
node tools/sheet.mjs <id> --moves --hit --scale 3 --out scratch/<id>-moves.png  # moves + hitboxes
node tools/sheet.mjs <id> --anims idle,fstrong --scale 4 --out scratch/x.png
node tools/sheet.mjs <id> --portrait --out scratch/<id>-portrait.png        # 48x48 portrait, all palettes
node tools/checkchar.mjs <id>            # static checks, frame data, KO%, reach, recovery, CPU matches
node tools/checkchar.mjs <id> --quick    # skip the CPU matches
node tools/sim.mjs <id> brann --n 4 --level 7      # headless CPU matches
node tools/shot.mjs "?debug=match&chars=<id>,brann&stage=plaza&cpu=6,6&t=600&freeze=1" scratch/<id>-game.png
```

**Look at the PNGs you render** (Read tool). The bar: it must read as deliberate,
appealing pixel art with a strong silhouette — not coloured sticks.

---------------------------------------------------------------------------

## 1. Coordinate systems

* **Pose space** (rig, anims, hitboxes, `f.fx`, `f.shoot`): x = forward (the way the
  fighter faces), y = **up**, origin = centre of the feet on the ground.
* **Angles in poses**: degrees, 0 = straight down, 90 = forward, 180 = up, −90 = back.
  Limb FK is `[upperAngle, relativeBendOfLowerSegment]`.
* **Launch angles** (hitboxes): 0 = forward, 90 = up, 180 = back, 270 = straight down (spike).
* **World space** (projectiles `p.x/p.y/p.vx/p.vy`, `f.x/f.y/f.vx/f.vy`, `world.burst`):
  x → right, y → **down**. `f.y` is the feet. Use `f.facing` (±1) to convert.
* Time is in game frames, 60 per second.
* Sprite frame: 112×96 px, feet origin at (56, 78) → a pose may reach ±55 px
  sideways, 77 px up, 17 px below the feet. `checkchar` warns when a sprite touches the edge.

## 2. File shape

```js
export default {
  id, name, title, blurb,            // blurb: one or two sentences shown on the select screen
  difficulty: 1..3,
  palette,                           // { key: '#rrggbb' } single-character keys; 'o' = outline
  alts: [ {...overrides}, ×3+ ],     // at least 3 alternate colourways (override palette keys)
  stats: { ... },                    // see §7
  rig, anims, moves, projectiles, fx,
  portrait(L, pal) {...},            // REQUIRED hand-made 48×48 bust, see §8
  portraitBg: ['#top', '#bottom'],
  icon: [...rows],                   // optional ≤12×12 grid for the stock icon (default: idle head)
  hurt: [{ at:'head', r }, ...],     // optional custom hurtboxes (default head/chest/hip/knees)
  onSpawn(f, world) {}, onUpdate(f, world) {}, onHurt(f, attacker, hb, world) {}, onDie(f, world, killer) {},
  meter(f) { return { value: 0..1, color: '#hex' } },   // small HUD gauge for a unique resource
  overlay(f, R) {},                  // extra world-space drawing: R.rect(x,y,w,h,'#hex',alpha), R.line(x0,y0,x1,y1,'#hex',width,alpha)
};
```

Per-fighter scratch state lives in `f.data` (reset on every spawn/respawn; initialise in
`onSpawn`). `f.stats` is a per-fighter copy you may modify at runtime (buffs/forms).

## 3. The rig (`rig`)

```js
rig = {
  hipH: 18,                               // hip height above the ground when standing
  torso: { grid: [...rows], hip:[gx,gy], neck:[gx,gy], shF:[gx,gy], shB, lgF, lgB },
  head:  { at:[gx,gy] /* grid pixel that sits on the neck */, frames: { idle, atk, hurt, ...any } },
  armF:  { len:[upper,lower], w:[d0,d1], col:['a','a'], sh:['A','A'], hi:['i',null], hand:{ d:3, col:'b', sh:'B' } },
  legF:  { len:[8,8], w:[4,3], col:['k','b'], sh:['K','B'], foot:{ len:4, d:3, col:'b', sh:'B' } },
  armB / legB: optional (default: front limb drawn in its shade colours),
  weapon: { hand:'F'|'B', len, rest /* default angle rel. to forearm */, draw(L, hx, hy, ang, pose, joints) },
  extras: [{ name, z:'back'|'mid'|'face'|'front', draw(L, joints, pose, R), outline?: false|'key' }],
  stand: { ...default pose },
  draw: { head(L,j,p,R,grid), torso(L,j,p,R), armF(L,j,p,R), ... },   // optional full overrides
  frame: { w, h, ox, oy },                // optional larger sprite frame for big characters
};
```

* Grids are arrays of strings; each char is a palette key, `.` = transparent. Characters
  face **right** in every grid. Heads are typically 10–14 px wide; torsos 8–14 wide.
  Every part is outlined automatically with palette key `o`, so do not draw outlines in grids.
* `L` is a `Layer` (`src/gfx/rig.js`): `px, erase, line(x0,y0,x1,y1,k,diam), taper(...,d0,d1),
  disc, ellipse, ring, rect, poly, stamp(grid,x,y,{ax,ay,flip}), shade(k, shadeKey, hiKey)`.
  Colours are palette keys (so alts recolour everything) or `'#hex'`.
* Joints available to extras/hitboxes: `hip, chest, neck, head, headAt, shF, shB, elF, elB,
  handF, handB, lgF, lgB, kneeF, kneeB, footF, footB, toeF, toeB, wBase, wMid, wTip` (+ `wAng`, `lean`).
* Extras are how a character gets its identity: tails, wings, capes, hats, shells, chains,
  glows. Give them pose parameters through `pose.extra.<name>` (numbers/arrays interpolate
  between keys) so they animate: e.g. a tail that whips during attacks.
* Non-humanoids: use short/zero-width limbs, custom `draw` overrides and extras freely.
  Hit/hurt boxes only care about joints.

## 4. Poses and animations (`anims`)

Pose fields: `hip:[dx,dy]` (offset from standing hip), `lean` (deg, + = forward),
`head:[dx,dy]`, `headFrame`, `headFlip`, `armF/armB/legF/legB` (FK `[a,b]` or IK
`{to:[x,y], bend:±1}` — leg IK targets are the sole of the foot, so `{to:[4,0]}` plants it
on the ground), `footF/footB` (angle), `weapon` (angle relative to the forearm),
`rot` (whole-body spin, deg), `sx, sy` (squash/stretch), `pivot`, `hide:[parts]`,
`extra:{...}`.

```js
anim = { dur, loop?, step?, keys: [{ t, ease?, ...poseFields }] }
```

* Keys **carry forward**: each key inherits the previous key's full pose. Start move
  animations with `{ t: 0, ...STAND }` (or `...AIR` for aerials) and end them back on it.
* `ease`: how the pose arrives at this key — `'lin' | 'in' | 'out' | 'io' | 'step'`.
* Baked every 2 frames (non-loop) or 4 (loop); override with `step`.
* `baseAnims()` (src/gfx/anims.js) generates every non-attack animation from `rig.stand`:
  idle, walk, run, skid, crouch, jumpsquat, jump, fall, djump, land, hurt, hurt2, tumble,
  shield, roll, spotdodge, airdodge, ledge, ledgeup, grab, grabhold, grabbed, throwf/b/u/d,
  helpless, dizzy, win, lose, taunt, entrance. **Override at least idle, win, taunt** and
  any base anim that looks wrong or generic for your body type (check `--base` renders:
  walk, run, jump, fall, hurt, ledge, shield especially).
* Animation principles that make moves read: anticipation (wind-up opposite to the strike),
  a fast 'in'-eased strike over 2–3 frames, overshoot/follow-through held for a few frames,
  then an 'io' recovery. Lean and hip shifts sell weight; move the extras.

## 5. Moves (`moves`)

Required slots: `jab, ftilt, utilt, dtilt, dash, fstrong, ustrong, dstrong, nair, fair,
bair, uair, dair, nspecial, sspecial, uspecial, dspecial`. `grab` and the four throws have
working defaults; override throws to give them personality (`throw: { release, dmg, angle,
bkb, kbg, element, effect, onRelease(f, target, world) }`). Extra move names (jab2,
follow-ups, counter hits…) are free; mark them `special: true` if they are special-move parts.

```js
move = {
  anim, total,                      // total frames; hitbox frames are compared against move frame f.mf
  hitboxes: [ hb, ... ],
  vel: [{ f, vx, vy } | { from, to, vx, vy } | { f, addVx } | { f, stop:true }],   // forward / up speeds
  sfx: { frame: 'name' }, events: { frame: (f, world) => {} },
  onStart(f,w), onFrame(f,w,t), onHit(f,target,hb,w), onShield(f,target,hb,w),
  onLand(f,w) /* return true to keep the move running after landing */, onEnd(f,w), onInterrupt(f,w),
  charge: { frame, max: 60, mult: 0.4 },      // strong attacks: holds at `frame` while the button is held
  next: { from, move, btn:'attack' },         // press again from frame `from` → chain into `move`
  iasa,                                       // first frame the move can be cancelled by any action
  armor: [{ start, end, heavy? }],            // heavy: hits whose knockback K is below this are absorbed (omit = absorbs everything)
  invuln: [{ start, end }],
  landLag, autocancel: [a, b],                // aerials: landing lag, or none when landing outside [a,b]
  gravity: 0..1 | (t, f) => mult, drift: 0..1, noDrift, friction, keepSpeed, edgeSlide,
  limit: 1, fallback: 'move',                 // uses per airtime; what to do instead when exhausted
  canUse(f, w), helpless: true, ledgeSnap: frame,
  air: 'moveName', grounded: 'moveName',      // swap to another move when used airborne / grounded
  counter: { start, end, mult, min, move },   // see Brann's dspecial
  grab: { start, end, x, y, r }, onGrab(f, target, w),   // command grabs: grabbed target is held → throws
  trail: { tip:'wTip', base:'wBase', col:'paletteKey', start, end },   // weapon smear
  ai: { type, range:[min,max], air:true, recovery:'side' },   // CPU hint, see §9
};

hb = {
  start, end,                       // active frames, inclusive
  at: 'jointName', off:[dx,dy]  |  x, y,      // joint-attached or fixed pose-space position
  r, dmg, angle | angle:'auto', bkb, kbg | fixed,   // fixed = set knockback (multi-hit links)
  group, rehit,                     // hitboxes sharing a group hit a target once; rehit = frames between repeats
  element: 'normal|slash|fire|ice|elec|dark|light|plant|water|wind|stone',
  effect: { type: 'burn|poison|freeze|root|slow', dur },
  hitlag, selfLag, shieldDmg, ground:false / air:false (target filter), dir:'away'|'toward',
  wind:[x,y] (push only), reflect:true (returns projectiles), unblockable, minCharge,
  noFlinch, weightless, stun, sfx,
};
```

Fighter API inside hooks: `f.x, f.y, f.vx, f.vy, f.facing, f.ground, f.pct, f.stats, f.state,
f.mf, f.inp {x,y,attack,special,...}, f.held(btn), f.data, f.moveData (per-move scratch),
f.charge, f.setVel(fwd, up), f.addVel(fwd, up), f.shoot(name, {x,y,vx,vy,data}), f.fx(name,
{x,y}), f.sfx(name, vol), f.heal(n), f.applyEffect(type, dur, source), f.jointPos(name) → world
[x,y], f.center(), f.opponents(), f.nearestOpponent(), f.startMove(name), f.endMove(),
f.intang = frames, f.armor, f.flash = frames, f.invisible = bool, f.usedMoves`.
World API: `world.spawn(owner, name, {x,y,vx,vy,facing,data})` (world space),
`world.burst(owner, { x, y, r, dmg, angle, bkb, kbg, element, effect })` (one-frame owned
explosion), `world.projectiles` (each has `owner`, `name`, `x, y, vx, vy, age, life, data, kill()`),
`world.rng` (`next(), range(a,b), int(a,b), chance(p), pick(arr)` — **never use Math.random
in gameplay code**, the simulation must be deterministic), `world.stage`, `world.frame`.

Sound names you may use: `jump djump land dash swingS swingM swingL hitS hitM hitL hitFire
hitElec hitIce hitSlash hitSlashL shieldHit shieldBreak parry grab throw ko respawn ledge
dodge charge shoot explode freeze heal buff zap splash thud whoosh ping` (hit sounds are
chosen automatically from element + strength; use `sfx` in moves for swings and special cues).

## 6. Projectiles and effects

```js
projectiles = { name: {
  r, life, hp, gravity, maxFall, collide: 'die'|'bounce'|'stick'|'slide'|'none', bounce: 0.6,
  landOnPass, hit: { dmg, angle, bkb, kbg, element, effect, r?, rehit?, group? } | (p) => hb | null,
  pierce, armTime, hitsOwner, reflectable, destructible, minBreak,
  onSpawn(p,w), onFrame(p,w), onGround(p,w,plat), onWall(p,w,plat), onHit(p,target,w,result),
  onExpire(p,w), onDeath(p,w,why),          // onGround/onWall: return false to fall back to `collide`
  sprite: { size:[w,h], frames, fps, loop?, draw(L, i, n), outline?: 'key'|false },   // origin = centre
  frame(p) => spriteFrameIndex, alpha(p) => 0..1, blinkOut: frames, overlay(p, R), data: {...defaults},
  // onDeath(p, w, why, attacker): why = 'terrain' | 'expire' | 'hit'; attacker = the fighter whose melee broke it
} }
fx = { name: { size, frames, fps, draw(L,i,n), outline } }      // played with f.fx('<id>:name', {x, y})
```

Character fx sprites loop unless you set `loop: false` — set it for one-shot effects.
A melee swing damages a given projectile at most once (`hp` counts swings).
`world.burst(owner, { ..., onHit(owner, target, result, world) })` reports each fighter it hits.
`world.burst(owner, { ..., memo: new Set([id, ...]) })` skips the fighter ids already in the
set (and records who it hits). A `world.burst` interrupts whoever it hits even at 0 damage — use `effect`/hooks instead of a
zero-damage burst for pure debuffs. `f.moveData.iasa = n` sets a cancel frame for this use of a
move only (e.g. cancel on hit). A move that leaves the ground through `vel` should set
`f.moveAir = true` if it wants aerial landing behaviour.

When a move is cancelled into another (via `iasa`, `next` or `f.startMove`), the first move's
`onEnd` is NOT called — clean up in the new move's `onStart`, or from `onUpdate`.

Shared fx recipes usable by name (no prefix): `hit dust dustLand jumpRing spark shieldHit
parry shieldBreak iceBreak charge flame poison heal smoke trail respawn star leaf splash bolt rocks`.
Traps, turrets, pets, clones, mines and summoned walls are all just long-lived projectiles
with `collide: 'stick'`, `hp`, `onFrame` logic and a hit function.

## 7. Stats and balance

Defaults (`src/engine/chardef.js`): weight 100, walkSpeed 1.15, runSpeed 2.7, groundAccel
.42, friction .30, airSpeed 2.0, airAccel .16, gravity .34, fallSpeed 4.6, fastFallSpeed 7,
jumpSpeed 7.4, hopSpeed 4.9, djumpSpeed 6.9, jumps 2, jumpSquat 4, wallJump false, w 7 (half
width), h 34 (height), bodyR 6, shieldR 20, landLag 4, grabRange 16, ledgeReach [10,30].

Sane ranges: weight 72 (featherweight) … 132 (super heavy); runSpeed 1.9 … 3.6; airSpeed
1.5 … 2.6; gravity .24 (floaty) … .44 (fast faller); fallSpeed 3.4 … 5.6; jumps 2 … 5.
Set `w/h` to the body you drew (h ≈ top of head). Big characters: larger `bodyR`, `shieldR`.

Knockback: `K = (bkb + kbg × pct/100 × wmul) × (0.55 + 0.45 × wmul)`, `wmul = 200/(weight+100)`.
`K ≈ 10` KOs from centre stage; `checkchar` prints the measured KO % for every move.

| class | startup | dmg | bkb | kbg | KO% target (vs weight 100, centre) |
|---|---|---|---|---|---|
| jab (per hit) | 3–6 | 2–5 | 1.5–2.8 | 0.4–1.6 | never |
| tilts | 5–9 | 6–10 | 2.6–3.0 | 1.5–2.6 | > 250 |
| dash attack | 6–10 | 8–11 | 3.0 | 2.0–2.4 | > 250 |
| strongs (uncharged) | 9–18 | 13–19 | 3.2–3.6 | 5.2–6.6 | 100–135 (slow = stronger) |
| aerials | 5–10 | 7–12 | 2.6–3.3 | 2.6–5.4 | 170–300; one "kill" aerial ≈ 170–200 |
| spike (angle 270–285) | 12+ | 10–13 | 2.4 | 3.5–4.5 | — |
| specials | varies | varies | | | a kill special ≈ 110–160 must be slow or risky |
| throws | — | 6–11 | 3.6–4.6 | 1.6–3.0 | one "kill throw" ≈ 190–230 at most |

Heavies hit harder (≈ +10–15 % dmg/kbg) but are slower (more startup/endlag); light
characters the reverse. Total frames ≈ startup + active + 14–30 recovery. Fast moves must
be weak; strong moves must be punishable. Every character needs: a reliable recovery
(`uspecial` normally, `limit: 1`, `helpless: true`, `ledgeSnap`), some answer to
projectiles, and at least one move that reliably connects on a standing target directly
in front, above and below (see the "connects" column).

**Uniqueness is the point.** Each character needs a mechanic no other fighter has
(a resource `meter`, stance, summon, trap, tether, transformation, …) and specials that
play differently — not Brann with different numbers.

## 8. Portrait (required)

`portrait(L, pal)` draws a 48×48 bust on a Layer whose origin is the **bottom-centre**
(x −24…23, y 0…47 up). Draw it by hand with real pixel-art care: 3–4 tone shading, a clear
light direction (top-left), dark outline (`'o'`), eye highlights, personality. It is the
character's avatar on the select screen, HUD and results — it must be *appealing* and far
more detailed than the 12 px in-game head. The portrait layer is not outlined automatically:
finish with `L.buf.outline(L.c('o'))` if you want a keyline. Use palette keys so alternate costumes recolour
it. `portraitBg: ['#top', '#bottom']` picks the backdrop. Check with `--portrait`.

## 9. CPU hints

The CPU derives reach from hitbox data; specials need a hint in `move.ai`:
`{ type:'projectile', range:[50,230] }`, `{ type:'rush', range:[30,110], recovery:'side' }`
(also used to recover horizontally), `{ type:'recovery' }` (uspecial), `{ type:'counter' }`,
`{ type:'trap', range }`, `{ type:'buff', want: (f, world) => bool }` (set-up moves, used when the
opponent is far away; `want` says when it is worth it, e.g. ammo is low), `{ type:'grab' }`,
`{ type:'attack' }` (plain hitbox move); add `air: true` if the special is good in the air.
A hint may carry `trigger: (f, world) => bool` — while true the CPU presses that special at once,
whatever the range (detonate a mark, recall a projectile).
Any hint may carry `want: (f, world) => bool` — the CPU only considers the move while it is true
(e.g. plant a trap only while there is room for one).

## 10. Definition of done

1. `node tools/checkchar.mjs <id>` prints `OK` with no errors; warnings understood/fixed
   (no frame-edge clipping, portrait present, every move connects, recovery "made it" ≥ 3/4).
2. KO % of strongs in 100–135; nothing that isn't a strong/kill special KOs under ~150.
3. CPU matches vs brann: no timeouts, win rate between ~25 % and ~75 %, self-destructs rare.
4. You have *looked at* the base sheet, the move sheet (with `--hit`), the portrait and
   an in-game screenshot, and fixed everything that looked broken, stiff or generic.
5. Only `src/chars/<id>.js` was edited. No git commands. Scratch output goes in `scratch/`.
