# Skybreak — stage authoring guide

A stage is **one file**: `src/stages/<id>.js`, default-exporting a plain object.
`src/stages/plaza.js` is the reference — read it, `src/gfx/stageart.js` (the art kit) and
`src/gfx/stagelayers.js` first. All art is original and drawn procedurally into pixel
buffers; no external images, no borrowed locations from existing games.

```
node tools/stageshot.mjs <id> --out scratch/<id>.png              # whole stage as the camera sees it
node tools/stageshot.mjs <id> --col --frame 600                   # + collision, ledges, spawns, blast zone
node tools/stageshot.mjs <id> --zoom 1.4 --cam -120,-40           # close-up for checking detail
node tools/checkstage.mjs <id>                                    # validation + CPU matches with hazards
node tools/shot.mjs "?debug=match&chars=brann,brann&stage=<id>&cpu=6,6&t=900&freeze=1" scratch/<id>-game.png
```

**Look at the PNGs** (Read tool), at several frames if anything moves, and zoomed in.

## Coordinates and scale

World space: x → right, y → **down**, pixels. The main floor's top surface is y = 0 and
the stage is centred on x = 0. Fighters are ~36 px tall and ~14 px wide, jump ~75 px high
(double jump ~150), run ~2.7 px/frame. The screen is 640×360 logical pixels; the camera
zooms between ~0.8× and 1.7×.

## Stage object

```js
export default {
  id, name, blurb, music: '<id>',            // music track id = stage id
  seed: 7,                                   // art RNG seed
  blast:  { l, r, t, b },                    // KO boundary (plaza: -430, 430, -300, 230)
  camera: { l, r, t, b },                    // camera limits, inside the blast zone
  spawns: [[x, y] ×4], respawn: [x, y],      // spawns must stand on platforms; respawn hovers above
  platforms: [
    { id, x, y, w, h, type: 'solid' },       // solid block: walls, ceiling, grabbable ledges at both top corners
    { id, x, y, w, type: 'pass' },           // thin pass-through platform
    // options: friction (1 normal, 0.25 ice), ledges: true|false|'left'|'right',
    //          move: (frame, plat) => [x, y]   absolute position each frame (keep ≤ 2 px/frame, smooth)
  ],
  init(world) {},                            // set up world.stageData
  update(world, t) {},                       // hazards & events; only runs when the Hazards rule is on
  draw(world, R, z) {},                      // dynamic visuals; z = 'back' (behind fighters) | 'front'
  art(A) { return { bg: '#hex', layers: [...], sprites: {...}, ambient: [...] }; },
};
```

### Layout rules

* Main floor 300–420 px wide for standard stages; a couple of pass platforms 55–75 px
  above the surface they hang over (jumpable), 60–90 px wide. Leave room to fight.
* Blast zones roughly: sides 215–260 px beyond the floor edges, top −280…−330, bottom
  +200…+240. Walk-off stages (floor extends past the blast zone) are allowed but rare.
* Solid platforms need `h` ≥ 24 so nothing tunnels through. The engine supports
  rectangles only — fake slopes with art, not collision.
* Every layout must be recoverable: a fighter knocked off should be able to reach a ledge.
* Collision must match the art: what looks solid is solid, platform tops line up to the pixel.

### Hazards

`update(world, t)` runs once per frame (t = frames since GO). Tools:

* `world.hazard({ x, y, r, dmg, angle, bkb, kbg, element, effect, dir: 'away', memo })` —
  a one-frame hit circle that hits everybody. Keep the same `memo: new Set()` across the
  frames of one "swing" so each fighter is hit once.
* `world.spawn(null, def, { x, y, vx, vy })` — a stage-owned projectile (falling rock,
  rolling barrel, lightning orb…). `def` is a projectile def (see CHARACTER_GUIDE §6) with
  its own `name` (unique string), `palette: { key: '#hex' }` and `sprite`.
* `world.emit({ type: 'fx', name, x, y, dir: 1 })` (names: hit dust dustLand spark smoke
  flame splash bolt rocks star leaf …), `world.emit({ type: 'sfx', name, x })`,
  `world.emit({ type: 'shake', amt: 4 })`.
* `world.rng` for randomness — **never Math.random in `update`** (determinism).
* `world.stageData` for state; `world.fighters` (`f.x, f.y, f.vx, f.vy, f.ground, f.alive`)
  for wind/conveyor pushes (`f.vx += …` while `f.ground === thatPlatform`).

Hazards must be **fair**: telegraphed at least 60 frames ahead (visible warning art +
sound), avoidable, on a readable rhythm, never able to KO below ~80 %, and leaving most of
the stage safe most of the time. With hazards off the stage must still be fun.

### Art

`art(A)` gets the kit from `src/gfx/stageart.js`: `A.buf(w,h)`, `A.sky`, `A.stars`,
`A.cloud`, `A.cloudBank`, `A.ridge`, `A.blockFill(buf,x,y,w,h,'stone'|'brick'|'wood'|'metal'|'dirt'|'ice',cols,rnd)`,
`A.grassTop`, `A.thinPlatform`, `A.shadeBelow`, `A.speckle`, `A.glow`, `A.noise`, `A.fbm`,
`A.rnd` (seeded), `A.hex`, `A.mix`, `A.drawText`, plus the `PixBuf` drawing methods
(`set, get, rect, line, ellipse, ring, poly, blit, ditherGradient, outline …`).
Use `A.rnd`, not Math.random, so the stage looks the same every time.

A layer: `{ buf | frames:[buf…] + fps, x, y, parallax, z: 'back'|'front', repeatX, drift,
follow: 'platformId', bob: {amp, period}, alpha, visible(world), offset(world) }`.
`x, y` = world position of the buffer's top-left at camera origin; parallax 0 = fixed sky,
0.1–0.5 = distance, 1 = the playfield, > 1 = foreground.

`sprites: { name: buf | { frames:[buf…], fps } }` are drawn from `draw(world, R, z)` with
`R.sprite(name, x, y, { frame, flip, alpha })` (top-left at world x, y); `R.rect(x, y, w, h,
'#hex', alpha)` and `R.line(x0, y0, x1, y1, '#hex', width, alpha)` draw world-space pixels.
Use them for hazard telegraphs, machinery, anything driven by `world.stageData`.
`R.frame` is the render frame counter.

`ambient: [{ type: 'mote'|'snow'|'rain'|'ember'|'leaf'|'firefly'|'bubble'|'wind'|'spark',
rate, colors: ['#hex'], z, wind }]`.

Quality bar — this is what "detailed" means here:

* A real sense of place with **at least 6 layers of depth**: sky with a gradient and
  celestial/atmospheric detail, 2–3 parallax background layers with recognisable shapes
  (not just noise), the playfield with textured, shaded, readable surfaces, background
  props on the playfield, a foreground layer, ambient particles.
* A deliberate limited palette (≈ 16–28 colours) with a clear mood and value structure:
  the playfield and fighters must read clearly against the background (background lower
  contrast / more desaturated than the play layer; platform tops get a bright highlight edge).
* Hand-placed detail: cracks, rivets, moss, signs, windows with lights, cables, vines,
  wear. Small animated touches (flickering light, drifting clouds, a turning gear) via
  `frames` layers, `drift`, `bob` or `draw`.
* No giant flat fills, no pure noise textures, no obvious tiling seams, no banding
  (use `ditherGradient` / `A.sky`). Total buffer area ≲ 9 Mpx.

## Definition of done

1. `node tools/checkstage.mjs <id>` prints `OK`; warnings understood or fixed.
2. You looked at: the full-stage shot, a `--col` shot (collision matches art exactly),
   two zoomed shots, shots at 2–3 different `--frame`s if anything moves, and an in-game
   screenshot via `tools/shot.mjs` — and fixed what looked wrong.
3. Only `src/stages/<id>.js` was edited. No git commands. Scratch output goes in `scratch/`.
