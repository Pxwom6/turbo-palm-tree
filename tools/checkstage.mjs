#!/usr/bin/env node
// Validate a stage: geometry sanity, art sanity, and CPU matches with hazards on.
//
//   node tools/checkstage.mjs <stageId> [--n 3] [--chars brann,brann] [--quick]
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeArtKit } from '../src/gfx/stageart.js';
import { World } from '../src/engine/world.js';
import { loadCharacter } from '../src/engine/chardef.js';
import { groundBelow } from '../src/engine/stage.js';
import { runMatch } from './sim.mjs';

const args = process.argv.slice(2);
const id = args.find((a) => !a.startsWith('--'));
const opt = (name, def) => { const i = args.indexOf('--' + name); return i < 0 ? def : (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true); };
if (!id) { console.error('usage: node tools/checkstage.mjs <stageId> [--n 3] [--quick]'); process.exit(1); }
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const def = (await import(pathToFileURL(path.join(root, 'src/stages', id + '.js')).href)).default;

const errors = [], warns = [];
const err = (m) => errors.push(m), warn = (m) => warns.push(m);

for (const k of ['id', 'name', 'blurb', 'music', 'platforms', 'art']) if (!def[k]) err(`missing field: ${k}`);
if (def.id !== id) err(`id "${def.id}" does not match the file name`);

const world = new World({ stage: def, players: [], rules: { hazards: true } });
const st = world.stage;
const b = st.blast, c = st.camera;
if (!(b.l < c.l && b.r > c.r && b.t < c.t && b.b > c.b)) err('camera bounds must lie inside the blast zone');
if (b.r - b.l < 600 || b.r - b.l > 1100) warn(`blast zone width ${b.r - b.l} is unusual (plaza is 860)`);
if (-b.t < 240 || -b.t > 380) warn(`top blast zone ${b.t} is unusual (plaza is -300)`);
if (!st.platforms.some((p) => p.type === 'solid')) err('no solid platform');
if (st.spawns.length < 4) err('need 4 spawn points');
st.spawns.forEach((s, i) => {
  const g = groundBelow(st, s[0], s[1] - 1, 4);
  if (!g) err(`spawn ${i + 1} (${s}) is not standing on a platform`);
});
if (st.respawn[1] > -60) warn('respawn point is low; it should hover well above the stage');
if (!st.ledges.length) warn('no grabbable ledges');
const ids = st.platforms.map((p) => p.id).filter(Boolean);
if (new Set(ids).size !== ids.length) err('duplicate platform ids');

// Moving platforms: speed sanity over a long window.
let maxSp = 0;
for (let f = 0; f < 3600; f++) {
  world.step([]);
  for (const p of st.platforms) maxSp = Math.max(maxSp, Math.hypot(p.dx, p.dy));
  for (const p of st.platforms) if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) { err(`platform ${p.id} has a non-finite position at frame ${f}`); break; }
  if (errors.length) break;
}
if (maxSp > 3.2) warn(`a platform moves ${maxSp.toFixed(1)} px/frame — riders may be thrown (keep under ~2.5)`);

// Art
let art = null;
try {
  art = def.art(makeArtKit(def.seed || 7));
  if (!art.layers || art.layers.length < 5) warn('fewer than 5 art layers — add depth (sky, far, mid, stage, foreground)');
  let px = 0;
  for (const L of art.layers) {
    const bufs = L.frames || [L.buf];
    for (const bf of bufs) { if (!bf || !bf.px) { err('layer without a pixel buffer'); continue; } px += bf.w * bf.h; }
    if (L.follow && !ids.includes(L.follow)) err(`layer follows unknown platform id "${L.follow}"`);
  }
  if (px > 9e6) warn(`art uses ${(px / 1e6).toFixed(1)} Mpx of buffers — keep under ~9 Mpx`);
  if (!art.layers.some((L) => (L.z || 'back') === 'front')) warn('no foreground layer');
  // every pass platform and moving platform should have a layer following it
  for (const p of st.platforms) {
    if ((p.move || p.type === 'pass') && p.id && !art.layers.some((L) => L.follow === p.id) && !def.draw) warn(`platform "${p.id}" has no art layer following it`);
  }
} catch (e) { err('art() threw: ' + (e.stack || e)); }

console.log(`${def.name} (${id}) — ${st.platforms.length} platforms, ${st.ledges.length} ledges, blast ${b.l},${b.t} → ${b.r},${b.b}, ${art ? art.layers.length : 0} layers` +
  `${def.update ? ', hazards' : ''}${st.platforms.some((p) => p.move) ? ', moving platforms' : ''}`);

if (!opt('quick') && !errors.length) {
  const [ca, cb] = String(opt('chars', 'brann,brann')).split(',');
  const A = await loadCharacter(ca), B = await loadCharacter(cb);
  const n = +opt('n', 3);
  let timeouts = 0, sds = 0, kos = 0, t = 0;
  for (let i = 0; i < n; i++) {
    const r = await runMatch({ chars: [A, B], stage: def, level: 7, seed: 1000 + i * 77, stocks: 3 });
    if (r.timeout) timeouts++;
    t += r.frames / 60;
    for (const f of r.world.fighters) { sds += f.tally.sds; kos += f.tally.kos; }
    for (const pr of r.problems) err('simulation problem: ' + pr);
  }
  console.log(`matches (CPU lv7, hazards on): ${n} played, ${timeouts} timeouts, avg ${(t / n).toFixed(0)}s, KOs ${kos}, self-destructs ${sds}`);
  if (timeouts) warn(`${timeouts}/${n} CPU matches timed out — the layout may be hard for CPUs to fight on`);
  if (sds > kos) warn('CPUs self-destruct more often than they KO — check the layout for traps the AI cannot handle');
}

if (warns.length) { console.log('\nWARNINGS:'); for (const w of warns) console.log('  - ' + w); }
if (errors.length) { console.log('\nERRORS:'); for (const e of errors) console.log('  - ' + e); process.exit(1); }
console.log(`\nOK (${warns.length} warnings)`);
