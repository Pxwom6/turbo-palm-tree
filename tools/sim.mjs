#!/usr/bin/env node
// Headless CPU-vs-CPU matches. Usage:
//   node tools/sim.mjs <charA> <charB> [--stage plaza] [--n 5] [--level 7] [--stocks 3] [--max 28800] [--verbose]
// Prints per-match results plus sanity checks (NaN positions, stalls).
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { World } from '../src/engine/world.js';
import { CPU } from '../src/engine/ai.js';
import { loadCharacter } from '../src/engine/chardef.js';

const args = process.argv.slice(2);
const pos = args.filter((a, i) => !a.startsWith('--') && !(args[i - 1] || '').startsWith('--'));
const opt = (n, d) => { const i = args.indexOf('--' + n); return i < 0 ? d : (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true); };
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

export async function runMatch({ chars, stage, level = 7, stocks = 3, seed = 1, max = 60 * 60 * 8, levels }) {
  const w = new World({ stage, players: chars.map((c, i) => ({ char: c, palette: i, cpu: (levels && levels[i]) || level })), rules: { stocks }, seed });
  const cpus = w.fighters.map((f, i) => new CPU(f, (levels && levels[i]) || level, seed * 31 + i));
  let problems = [];
  while (!w.over && w.frame < max) {
    w.step(cpus.map((c) => c.think(w)));
    for (const f of w.fighters) {
      if (!Number.isFinite(f.x) || !Number.isFinite(f.y) || !Number.isFinite(f.pct)) { problems.push(`NaN on ${f.char.id} at frame ${w.frame} state ${f.state}`); w.over = true; }
    }
  }
  return { world: w, frames: w.frame, winner: w.winner, timeout: !w.over || w.frame >= max, problems };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const a = await loadCharacter(pos[0] || 'brann'), b = await loadCharacter(pos[1] || pos[0] || 'brann');
  const stage = (await import(pathToFileURL(path.join(root, 'src/stages', opt('stage', 'plaza') + '.js')).href)).default;
  const n = +opt('n', 5);
  const wins = [0, 0]; let timeouts = 0;
  for (let i = 0; i < n; i++) {
    const r = await runMatch({ chars: [a, b], stage, level: +opt('level', 7), stocks: +opt('stocks', 3), seed: i + 1, max: +opt('max', 28800) });
    if (r.timeout) timeouts++; else if (r.winner >= 0) wins[r.winner]++;
    const fs = r.world.fighters;
    console.log(`match ${i + 1}: ${r.timeout ? 'TIMEOUT' : 'winner ' + fs[r.winner]?.char.id + ' (P' + (r.winner + 1) + ')'}  ${(r.frames / 60).toFixed(0)}s  ` +
      fs.map((f) => `${f.char.id}: stocks ${f.stocks} dealt ${f.tally.dealt.toFixed(0)} KOs ${f.tally.kos} SDs ${f.tally.sds}`).join(' | '));
    for (const p of r.problems) console.log('  PROBLEM:', p);
  }
  console.log(`\n${a.id} ${wins[0]} - ${wins[1]} ${b.id}   timeouts ${timeouts}`);
}
