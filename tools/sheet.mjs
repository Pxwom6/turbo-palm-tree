#!/usr/bin/env node
// Render a character sprite sheet to a PNG so the art can be reviewed.
//
//   node tools/sheet.mjs <charId> [options]
//     --anims a,b,c   only these animations (default: all)
//     --moves         only the animations used by moves
//     --base          only the base (non-move) animations
//     --hit           overlay hitboxes (red) and hurtboxes (green) for moves
//     --scale N       pixel scale (default 3)
//     --max N         max frames shown per animation (default 12)
//     --pal N         alternate palette index (0 = default)
//     --portrait      render the portrait + stock icon instead
//     --out file.png  output path (default: scratch/<id>-sheet.png)
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { PixBuf, hex } from '../src/gfx/pixbuf.js';
import { bakeAnim, jointsAt, prepRig } from '../src/gfx/rig.js';
import { drawText } from '../src/gfx/font.js';
import { writePNG } from './png.mjs';

const args = process.argv.slice(2);
const id = args.find((a) => !a.startsWith('--'));
const opt = (name, def) => {
  const i = args.indexOf('--' + name);
  return i < 0 ? def : (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true);
};
if (!id) { console.error('usage: node tools/sheet.mjs <charId> [--anims a,b] [--hit] [--scale 3] [--out f.png]'); process.exit(1); }

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const { loadCharacter } = await import(pathToFileURL(path.join(root, 'src/engine/chardef.js')).href);
const ch = await loadCharacter(id);
const scale = +opt('scale', 3);
const maxFrames = +opt('max', 12);
const palIdx = +opt('pal', 0);
const out = opt('out', path.join(root, 'scratch', `${id}-sheet.png`));
const pal = ch.palettes[palIdx] || ch.palettes[0];
const R = prepRig(ch.rig);
const { w: FW, h: FH, ox, oy } = R.frame;

if (opt('portrait')) {
  const { renderPortrait, renderIcon } = await import(pathToFileURL(path.join(root, 'src/gfx/portrait.js')).href);
  const n = ch.palettes.length;
  const sheet = new PixBuf((48 + 4) * n + 4 + 20, 48 + 8).clear(hex('#20202c'));
  for (let i = 0; i < n; i++) sheet.blit(renderPortrait(ch, i), 4 + i * 52, 4);
  sheet.blit(renderIcon(ch, 0), 4 + n * 52, 4);
  writePNG(out, sheet.scaled(+opt('scale', 6)));
  console.log('wrote', out);
  process.exit(0);
}

let names = Object.keys(ch.anims);
const moveAnims = new Set(Object.values(ch.moves || {}).map((m) => m.anim).filter(Boolean));
if (opt('anims')) names = String(opt('anims')).split(',');
else if (opt('moves')) names = names.filter((n) => moveAnims.has(n));
else if (opt('base')) names = names.filter((n) => !moveAnims.has(n));

const showHit = !!opt('hit');
const rows = [];
for (const name of names) {
  const anim = ch.anims[name];
  if (!anim) { console.error('no such anim:', name); continue; }
  const baked = bakeAnim(ch.rig, pal, anim);
  let idx = baked.frames.map((_, i) => i);
  if (idx.length > maxFrames) {
    idx = Array.from({ length: maxFrames }, (_, k) => Math.round((k * (baked.frames.length - 1)) / Math.max(1, maxFrames - 1)));
  }
  const moves = Object.entries(ch.moves || {}).filter(([, m]) => m.anim === name);
  rows.push({ name, anim, baked, idx, moves });
}

const cols = Math.max(1, ...rows.map((r) => r.idx.length));
const LABEL = 9;
const sheet = new PixBuf(cols * FW, rows.length * (FH + LABEL)).clear(hex('#20202c'));
const RED = hex('#ff3050'), GRN = hex('#40e080'), GRID = hex('#2a2a3a'), GROUND = hex('#3c3c50');

rows.forEach((row, ri) => {
  const y0 = ri * (FH + LABEL);
  const mv = row.moves.map(([k]) => k).join(',');
  drawText(sheet, `${row.name}${mv && mv !== row.name ? ' (' + mv + ')' : ''}  dur ${row.baked.dur} step ${row.baked.step}`, 2, y0 + 1, hex('#c8c8e0'));
  row.idx.forEach((fi, ci) => {
    const x0 = ci * FW, fy = y0 + LABEL;
    sheet.rect(x0, fy, 1, FH, GRID);
    sheet.rect(x0, fy + oy, FW, 1, GROUND);
    sheet.blit(row.baked.frames[fi], x0, fy);
    const gf = fi * row.baked.step;
    drawText(sheet, String(gf), x0 + 2, fy + FH - 8, hex('#707090'));
    if (showHit) {
      const j = jointsAt(ch.rig, row.anim, gf);
      for (const hb of ch.hurtboxesAt ? ch.hurtboxesAt(j) : []) {
        sheet.ring(x0 + ox + hb.x, fy + oy - hb.y, hb.r, GRN);
      }
      for (const [, m] of row.moves) {
        for (const hb of m.hitboxes || []) {
          // Show the hitbox on the sampled frame nearest to its active window.
          const active = gf >= hb.start && gf <= hb.end;
          const near = !active && Math.abs(gf - hb.start) < row.baked.step && gf > hb.start;
          if (!active && !near) continue;
          const p = ch.hitboxPos(hb, j);
          sheet.ring(x0 + ox + p[0], fy + oy - p[1], hb.r, RED);
        }
      }
    }
  });
});

writePNG(out, sheet.scaled(scale));
console.log(`wrote ${out} (${rows.length} anims)`);
