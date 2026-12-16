# Skybreak

An original 2D platform fighter for the browser: twelve fighters, twelve stages,
up to four players (keyboard, gamepads, touch) or CPUs. Every sprite, portrait,
background, sound effect and music track is generated in code at startup —
there are no image or audio files.

## Play

* **Single file:** `npm install && npm run build`, then open `dist/skybreak.html`
  in any modern browser (it works straight from disk, offline).
* **From source:** serve the folder with any static server and open `index.html`,
  e.g. `npm start` (uses `http-server`) or `python3 -m http.server`.

## Controls

| Action | Keys (WASD) | Keys (arrows) | Gamepad |
|---|---|---|---|
| Move | W A S D | arrow keys | left stick / d-pad |
| Attack | J or F | Num1 or , | A |
| Special | K or G | Num2 or . | B |
| Strong attack | L or H | Num3 or / | right stick |
| Jump | Space | Num0 or Right Shift | X / Y |
| Shield / dodge | Left Shift or T | Num4 or M | RB / LT |
| Grab | U or Y | Num5 or N | LB / RT |
| Taunt | 1 | Num9 | Select |
| Pause | Enter / Esc | Num Enter | Start |

Keys can be rebound in **Options**. Menus also work with the mouse. On phones
and tablets an on-screen stick and buttons appear during fights.

Attack + direction = tilts, Strong + direction (or the right stick) = charged
strong attacks, Special + direction = the four specials. Shield + direction
rolls or dodges; Grab then a direction throws.

## Modes

* **Versus** — 2–4 players in any mix of humans and CPUs (levels 1–9), stocks
  or timed, hazards on/off.
* **Arcade** — seven battles on a randomised ladder: duels, a two-on-one, your
  own rival, and a giant at the end. Clears are recorded per difficulty.
* **Training** — endless stock, a dummy that stands still or fights back at any
  level, hitbox display, combo counter.
* **How to play** — controls, rules, defence and a page for each fighter.

## Development

```
npm test                                   # engine, roster, stage and browser end-to-end tests
node tools/checkchar.mjs <fighter>         # frame data, KO %, reach, recovery, CPU matches
node tools/checkstage.mjs <stage>          # geometry, art and CPU matches with hazards
node tools/sheet.mjs <fighter> --moves --hit   # sprite sheet PNG with hitboxes
node tools/stageshot.mjs <stage> --col     # stage art + collision PNG
node tools/sim.mjs <a> <b> --n 5           # headless CPU matches
node tools/shot.mjs "?debug=match&chars=brann,sable&stage=forge&cpu=6,6&t=600&freeze=1" out.png
npm run build                              # dist/skybreak.html
```

The engine is a deterministic 60 Hz simulation (`src/engine`), separate from
rendering (`src/gfx`), audio (`src/audio`) and menus (`src/ui`). Fighters are
pixel-art puppets: hand-pixelled head and torso grids plus procedurally drawn
limbs, posed by keyframes and baked into sprite atlases when a match loads.
See `docs/CHARACTER_GUIDE.md` and `docs/STAGE_GUIDE.md` to add your own.
