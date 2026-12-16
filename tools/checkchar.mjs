#!/usr/bin/env node
// Validate a character file and print its frame data / balance report.
//
//   node tools/checkchar.mjs <charId> [--quick] [--vs brann] [--n 4]
//
// Exits non-zero if anything is broken. Run this before calling a character done.
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { World } from '../src/engine/world.js';
import { loadCharacter, MOVE_SLOTS } from '../src/engine/chardef.js';
import { blankInput } from '../src/engine/constants.js';
import { bakeAnim, prepRig, animDur, resolvedPalette } from '../src/gfx/rig.js';
import { bakeSprite } from '../src/gfx/sprites.js';
import { renderPortrait, renderIcon } from '../src/gfx/portrait.js';
import { BASE_ANIM_NAMES } from '../src/gfx/anims.js';
import { runMatch } from './sim.mjs';

const args = process.argv.slice(2);
const id = args.find((a, i) => !a.startsWith('--') && !(args[i - 1] || '').startsWith('--'));
const opt = (n, d) => { const i = args.indexOf('--' + n); return i < 0 ? d : (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true); };
if (!id) { console.error('usage: node tools/checkchar.mjs <charId> [--quick]'); process.exit(1); }
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

const errors = [], warns = [];
const err = (m) => errors.push(m), warn = (m) => warns.push(m);

let ch;
try { ch = await loadCharacter(id); } catch (e) { console.error('FAILED TO LOAD:', e.stack || e); process.exit(1); }
const brann = await loadCharacter('brann');
const stage = (await import(pathToFileURL(path.join(root, 'src/stages/plaza.js')).href)).default;
const arena = { id: 'arena', name: 'arena', platforms: [{ x: -190, y: 0, w: 380, h: 46 }], blast: { l: -430, r: 430, t: -300, b: 230 } };
const flat = { id: 'flat', name: 'flat', platforms: [{ x: -1000, y: 0, w: 2000, h: 60 }], blast: { l: -430, r: 430, t: -300, b: 230 } };

// ---- static checks ---------------------------------------------------------
for (const k of ['id', 'name', 'title', 'blurb', 'palette', 'rig']) if (!ch[k]) err(`missing field: ${k}`);
if (ch.id !== id) err(`id "${ch.id}" does not match file name "${id}"`);
if (!ch.alts || ch.alts.length < 3) err('needs at least 3 alternate palettes (alts)');
if (!ch.portrait) warn('no hand-made portrait (falls back to an auto crop)');
const S = ch.stats;
const range = (k, lo, hi) => { if (!(S[k] >= lo && S[k] <= hi)) warn(`stats.${k} = ${S[k]} is outside the usual range ${lo}..${hi}`); };
range('weight', 60, 150); range('runSpeed', 1.6, 4.2); range('airSpeed', 1.2, 3.0); range('gravity', 0.18, 0.5);
range('fallSpeed', 2.6, 6.5); range('jumpSpeed', 5.5, 9.5); range('jumps', 2, 6); range('h', 22, 52); range('w', 5, 13);

// palette keys used by grids
const R = prepRig(ch.rig);
const checkGrid = (g, where) => { for (const row of g) for (const c of row) if (c !== '.' && c !== ' ' && ch.palette[c] === undefined) { err(`${where}: palette key "${c}" is not defined`); return; } };
checkGrid(R.torso.grid, 'torso');
for (const [n, g] of Object.entries(R.head.frames)) checkGrid(g, 'head.' + n);
for (const n of ['idle', 'atk', 'hurt']) if (!R.head.frames[n]) err(`head frame "${n}" missing`);

// animations bake, stay inside the frame
const pal = resolvedPalette({ ...ch.palettes[0] });
let frameCount = 0;
for (const name of Object.keys(ch.anims)) {
  try {
    const b = bakeAnim(ch.rig, pal, ch.anims[name]);
    frameCount += new Set(b.frames).size;
    for (const f of new Set(b.frames)) {
      const bb = f.bounds();
      if (!bb) { err(`anim ${name}: an empty frame`); break; }
      if (bb.x <= 0 || bb.y <= 0 || bb.x + bb.w >= f.w || bb.y + bb.h >= f.h) { warn(`anim ${name}: sprite touches the frame edge (clipped?) — enlarge rig.frame or pull the pose in`); break; }
    }
  } catch (e) { err(`anim ${name} failed to bake: ${e.message}`); }
}
for (const n of BASE_ANIM_NAMES) if (!ch.anims[n]) err(`base anim missing: ${n}`);
for (let i = 1; i < ch.palettes.length; i++) { try { bakeAnim(ch.rig, resolvedPalette({ ...ch.palettes[i] }), ch.anims.idle); } catch (e) { err(`palette ${i} failed: ${e.message}`); } }
try { renderPortrait(ch, 0); renderIcon(ch, 0); } catch (e) { err('portrait/icon failed: ' + e.message); }
for (const [n, d] of Object.entries(ch.projectiles)) { if (d.sprite) { try { bakeSprite(d.sprite, ch.palette); } catch (e) { err(`projectile ${n} sprite failed: ${e.message}`); } } else warn(`projectile ${n} has no sprite`); }
for (const [n, d] of Object.entries(ch.fx)) { try { bakeSprite(d, ch.palette); } catch (e) { err(`fx ${n} sprite failed: ${e.message}`); } }

// moves
for (const slot of MOVE_SLOTS) if (!ch.moves[slot]) err(`move missing: ${slot}`);
for (const [name, m] of Object.entries(ch.moves)) {
  if (!m.anim || !ch.anims[m.anim]) { err(`move ${name}: anim "${m.anim}" not found`); continue; }
  if (!(m.total > 0)) err(`move ${name}: total must be > 0`);
  if (animDur(ch.anims[m.anim]) < m.total - 1 && !ch.anims[m.anim].loop) warn(`move ${name}: anim "${m.anim}" (${animDur(ch.anims[m.anim])}f) is shorter than the move (${m.total}f)`);
  for (const hb of m.hitboxes) {
    if (!(hb.start <= hb.end)) err(`move ${name}: hitbox start > end`);
    if (hb.end >= m.total) warn(`move ${name}: hitbox active until ${hb.end} but move ends at ${m.total}`);
    if (!(hb.r > 0)) err(`move ${name}: hitbox needs r`);
    if (hb.dmg === undefined && !hb.wind) err(`move ${name}: hitbox needs dmg`);
    if (hb.at && !['hip', 'neck', 'chest', 'head', 'headAt', 'shF', 'shB', 'elF', 'elB', 'handF', 'handB', 'lgF', 'lgB', 'kneeF', 'kneeB', 'footF', 'footB', 'toeF', 'toeB', 'wTip', 'wMid', 'wBase'].includes(hb.at)) err(`move ${name}: unknown joint "${hb.at}"`);
    if (hb.fixed === undefined && !hb.wind && hb.bkb === undefined) err(`move ${name}: hitbox needs bkb/kbg (or fixed)`);
  }
  if (m.next && !ch.moves[m.next.move]) err(`move ${name}: next.move "${m.next.move}" not found`);
  if (m.counter && !ch.moves[m.counter.move]) err(`move ${name}: counter.move "${m.counter.move}" not found`);
}

// ---- dynamic checks --------------------------------------------------------
function freshWorld(stageDef = flat, p2 = brann) {
  const w = new World({ stage: stageDef, players: [{ char: ch }, { char: p2, palette: 1 }], rules: { stocks: 99 } });
  for (let i = 0; i < 5; i++) w.step([blankInput(), blankInput()]);
  return w;
}
function place(w, f, x, y, facing, grounded) {
  f.interrupt(); f.reset(x, y, facing);
  if (grounded) { f.ground = w.stage.platforms[0]; f.y = 0; f.state = 'idle'; }
  else { f.state = 'air'; f.jumpsUsed = 1; }
}

// KO percent: launch a Brann-weight dummy from stage centre with this hitbox.
function koPercent(hb) {
  if (hb.fixed !== undefined || hb.wind) return null;
  const dies = (pct) => {
    const w = freshWorld(arena);
    const [a, b] = w.fighters;
    place(w, a, -20, 0, 1, true); place(w, b, 0, 0, -1, true);
    b.pct = pct - (typeof hb.dmg === 'function' ? 10 : hb.dmg);
    w.applyHit(a, b, { ...hb, dmg: typeof hb.dmg === 'function' ? 10 : hb.dmg, effect: null }, { x: -5, y: -18 });
    for (let i = 0; i < 400; i++) { w.step([blankInput(), blankInput()]); if (b.dead) return true; if (i > 10 && Math.hypot(b.kbx, b.kby) < 0.5) break; }
    return false;
  };
  if (!dies(300)) return '>300';
  let lo = 0, hi = 300;
  while (hi - lo > 4) { const mid = (lo + hi) / 2; if (dies(mid)) hi = mid; else lo = mid; }
  return Math.round(hi);
}

// Does the move connect, and for how much? Try a grid of dummy positions.
function connectTest(name) {
  const m = ch.moves[name];
  const air = ['nair', 'fair', 'bair', 'uair', 'dair'].includes(name);
  let best = { dmg: 0 }, hits = 0, tries = 0, crashed = null;
  const offs = [];
  for (const dx of [-70, -40, -24, 0, 14, 24, 40, 70, 110, 160]) for (const dy of [-40, 0, 40]) offs.push([dx, dy]);
  for (const [dx, dy] of offs) {
    tries++;
    try {
      const w = freshWorld();
      const [a, b] = w.fighters;
      if (air) { place(w, a, 0, -120, 1, false); place(w, b, dx, -120 - dy, -1, false); b.stats = { ...b.stats, gravity: 0 }; b.vy = 0; }
      else { place(w, a, 0, 0, 1, true); if (dy === 0) place(w, b, dx, 0, -1, true); else if (dy > 0) { place(w, b, dx, -dy, -1, false); b.stats = { ...b.stats, gravity: 0 }; } else continue; }
      a.startMove(name);
      const inp = { ...blankInput(), y: name.startsWith('u') ? -1 : name.startsWith('d') ? 1 : 0 };
      for (let i = 0; i < Math.max(90, m.total + 60); i++) { w.step([i < 3 ? inp : blankInput(), blankInput()]); if (!Number.isFinite(a.x + a.y + b.x + b.y)) throw new Error('NaN position'); }
      if (b.pct > 0.01) { hits++; if (b.pct > best.dmg) best = { dmg: b.pct, dx, dy }; }
    } catch (e) { crashed = e; }
  }
  return { hits, tries, best, crashed };
}

const rows = [];
if (!errors.length) {
  for (const [name, m] of Object.entries(ch.moves)) {
    const hbs = m.hitboxes.filter((h) => !h.wind);
    const startup = hbs.length ? Math.min(...hbs.map((h) => h.start)) : (m.grab ? m.grab.start : (m.throw ? m.throw.release : '-'));
    const endA = hbs.length ? Math.max(...hbs.map((h) => h.end)) : (m.grab ? m.grab.end : '-');
    let strong = null;
    for (const h of hbs) { const d = typeof h.dmg === 'function' ? 10 : h.dmg; if (!strong || (h.fixed === undefined && ((h.bkb || 0) + (h.kbg || 0)) > ((strong.bkb || 0) + (strong.kbg || 0)))) strong = h; void d; }
    const maxDmg = hbs.length ? Math.max(...hbs.map((h) => (typeof h.dmg === 'function' ? 10 : h.dmg))) : (m.throw ? m.throw.dmg : 0);
    let ko = '-';
    if (strong && strong.fixed === undefined) ko = koPercent(strong);
    else if (m.throw) ko = koPercent({ dmg: m.throw.dmg, angle: m.throw.angle, bkb: m.throw.bkb, kbg: m.throw.kbg });
    let conn = '-';
    if (!m.throw && !opt('quick')) {
      const c = connectTest(name);
      if (c.crashed) err(`move ${name} crashed in simulation: ${c.crashed.stack || c.crashed}`);
      conn = c.hits ? `${c.hits}/${c.tries} (max ${c.best.dmg.toFixed(1)}% at ${c.best.dx},${c.best.dy})` : 'NO HIT';
      if (!c.hits && (hbs.length || m.grab) && !m.counter && name !== 'counterhit' && !m.grab) warn(`move ${name}: never connected in the grid test — check its hitboxes`);
    }
    rows.push({ name, startup, active: endA === '-' ? '-' : `${startup}-${endA}`, total: m.total, dmg: maxDmg, ko, conn });
  }
}

// Recovery: start below and beside the ledge with one jump left.
let recov = [];
if (!errors.length && !opt('quick')) {
  const { CPU } = await import(pathToFileURL(path.join(root, 'src/engine/ai.js')).href);
  for (const [dx, dy] of [[70, 30], [120, 60], [170, 20], [90, 110]]) {
    const w = new World({ stage, players: [{ char: ch }, { char: brann, palette: 1 }], rules: { stocks: 99 } });
    for (let i = 0; i < 5; i++) w.step([blankInput(), blankInput()]);
    const [a] = w.fighters;
    a.reset(-190 - dx, dy, 1); a.state = 'air'; a.jumpsUsed = 1; a.vy = 1;
    const cpu = new CPU(a, 9, 5);
    let ok = false;
    try {
      for (let i = 0; i < 360; i++) { w.step([cpu.think(w), blankInput()]); if (a.dead) break; if (a.ground || a.state === 'ledge') { ok = true; break; } }
    } catch (e) { err('recovery sim crashed: ' + (e.stack || e)); }
    recov.push(`${dx}px out/${dy}px below: ${ok ? 'made it' : 'FELL'}`);
  }
  if (recov.filter((r) => r.includes('made it')).length < 2) warn('recovery looks weak: the CPU failed most recovery scenarios (check uspecial distance and ai hints)');
}

// Matches
let matches = [];
if (!errors.length && !opt('quick')) {
  const n = +opt('n', 4);
  for (const opp of [brann, ch]) {
    let wins = 0, to = 0, frames = 0, sds = 0;
    for (let i = 0; i < n; i++) {
      try {
        const r = await runMatch({ chars: [ch, opp], stage, level: 7, seed: i + 11, max: 60 * 60 * 7 });
        for (const p of r.problems) err('match: ' + p);
        if (r.timeout) to++; else if (r.winner === 0) wins++;
        frames += r.frames; sds += r.world.fighters[0].tally.sds;
      } catch (e) { err(`match vs ${opp.id} crashed: ${e.stack || e}`); break; }
    }
    matches.push(`vs ${opp.id}: ${wins}/${n} wins, ${to} timeouts, avg ${(frames / n / 60).toFixed(0)}s, self-destructs ${sds}`);
    if (to > 0) warn(`matches vs ${opp.id} timed out (${to}) — the character may be unable to KO or the CPU cannot use it`);
    if (opp === brann && sds > n * 2) warn('the CPU self-destructs a lot with this character — check specials that fly off stage (ai hints, limits)');
  }
}

// ---- report ----------------------------------------------------------------
console.log(`\n=== ${ch.name} (${ch.id}) — ${ch.title} ===`);
console.log(`weight ${S.weight}  run ${S.runSpeed}  air ${S.airSpeed}  gravity ${S.gravity}  fall ${S.fallSpeed}  jump ${S.jumpSpeed}  jumps ${S.jumps}  size ${S.w * 2}x${S.h}  unique frames ${frameCount}`);
if (rows.length) {
  console.log('\nmove        startup  active   total  dmg   KO%    connects');
  for (const r of rows) console.log(`${r.name.padEnd(11)} ${String(r.startup).padEnd(8)} ${String(r.active).padEnd(8)} ${String(r.total).padEnd(6)} ${String(r.dmg).padEnd(5)} ${String(r.ko).padEnd(6)} ${r.conn}`);
}
if (recov.length) console.log('\nrecovery: ' + recov.join(' | '));
if (matches.length) console.log('matches (CPU lv7): ' + matches.join(' || '));
if (warns.length) console.log('\nWARNINGS:\n  - ' + warns.join('\n  - '));
if (errors.length) { console.log('\nERRORS:\n  - ' + errors.join('\n  - ')); process.exit(1); }
console.log('\nOK' + (warns.length ? ` (${warns.length} warnings)` : ''));
