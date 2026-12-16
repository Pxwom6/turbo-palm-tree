// Engine, roster and stage tests:  node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../src/engine/world.js';
import { CPU } from '../src/engine/ai.js';
import { MOVE_SLOTS } from '../src/engine/chardef.js';
import { loadRoster, ROSTER_IDS } from '../src/chars/index.js';
import { loadStages, STAGE_IDS } from '../src/stages/index.js';
import { groundBelow } from '../src/engine/stage.js';
import { makeArtKit } from '../src/gfx/stageart.js';
import { renderPortrait } from '../src/gfx/portrait.js';
import { jointsAt } from '../src/gfx/rig.js';
import { MOVELISTS } from '../src/chars/movelists.js';

const silence = console.warn; console.warn = () => {};
const roster = await loadRoster(ROSTER_IDS);
const stages = await loadStages(STAGE_IDS);
console.warn = silence;
const brann = roster.find((c) => c.id === 'brann');
const plaza = stages.find((s) => s.id === 'plaza');

function runCpuMatch(a, b, stage, seed, maxFrames, level = 7) {
  const w = new World({ stage, players: [{ char: a, palette: 0, cpu: level }, { char: b, palette: 1, cpu: level }], rules: { stocks: 2, hazards: true }, seed });
  const cpus = w.fighters.map((f, i) => new CPU(f, level, seed * 3 + i));
  while (!w.over && w.frame < maxFrames) {
    w.step(cpus.map((c) => c.think(w)));
    for (const f of w.fighters) {
      if (!Number.isFinite(f.x) || !Number.isFinite(f.y) || !Number.isFinite(f.pct)) throw new Error(`non-finite state for ${f.char.id} at frame ${w.frame} (${f.state})`);
    }
  }
  return w;
}

test('roster: all twelve fighters load', () => {
  assert.equal(roster.length, 12, `only ${roster.length} fighters loaded: ${roster.map((c) => c.id)}`);
});

test('stages: all twelve stages load', () => {
  assert.equal(stages.length, 12, `only ${stages.length} stages loaded`);
});

for (const ch of roster) {
  test(`fighter ${ch.id}: definition is complete`, () => {
    for (const k of ['id', 'name', 'title', 'blurb']) assert.ok(ch[k], `missing ${k}`);
    assert.ok(ch.palettes.length >= 4, 'needs at least 3 alternate colours');
    assert.ok(ch.portrait, 'needs a hand-made portrait');
    assert.ok(MOVELISTS[ch.id] && MOVELISTS[ch.id].specials.length === 4, 'needs a how-to-play move list');
    for (const slot of MOVE_SLOTS) {
      const m = ch.moves[slot];
      assert.ok(m, `missing move ${slot}`);
      assert.ok(ch.anims[m.anim], `move ${slot} uses missing anim ${m.anim}`);
    }
    for (const [name, m] of Object.entries(ch.moves)) {
      if (m.anim) assert.ok(ch.anims[m.anim], `move ${name}: anim ${m.anim} missing`);
      if (m.next) assert.ok(ch.moves[m.next.move], `move ${name}: next → ${m.next.move} missing`);
      if (m.fallback) assert.ok(ch.moves[m.fallback], `move ${name}: fallback ${m.fallback} missing`);
      if (m.counter && m.counter.move) assert.ok(ch.moves[m.counter.move], `move ${name}: counter move missing`);
      for (const hb of m.hitboxes) {
        assert.ok(hb.r > 0, `move ${name}: hitbox radius`);
        assert.ok(hb.start <= hb.end, `move ${name}: hitbox window`);
      }
    }
  });
  test(`fighter ${ch.id}: every animation frame solves to finite joints`, () => {
    for (const [name, a] of Object.entries(ch.anims)) {
      const dur = a.dur || a.keys[a.keys.length - 1].t || 1;
      for (let f = 0; f <= dur; f += 3) {
        const j = jointsAt(ch.rig, a, f);
        for (const k of ['hip', 'head', 'handF', 'footF']) assert.ok(Number.isFinite(j[k][0]) && Number.isFinite(j[k][1]), `${name}@${f}: ${k}`);
      }
    }
  });
  test(`fighter ${ch.id}: portrait renders for every palette`, () => {
    for (let p = 0; p < ch.palettes.length; p++) {
      const b = renderPortrait(ch, p);
      assert.equal(b.w, 48);
    }
  });
}

for (const st of stages) {
  test(`stage ${st.id}: geometry and art`, () => {
    const w = new World({ stage: st, players: [], rules: { hazards: true } });
    for (const [i, s] of w.stage.spawns.entries()) assert.ok(groundBelow(w.stage, s[0], s[1] - 1, 4), `spawn ${i} not on ground`);
    for (let f = 0; f < 1800; f++) w.step([]);
    const art = st.art(makeArtKit(st.seed || 7));
    assert.ok(art.layers.length >= 5, 'too few art layers');
  });
}

test('determinism: identical seeds give identical matches', () => {
  const a = runCpuMatch(brann, brann, plaza, 42, 1500);
  const b = runCpuMatch(brann, brann, plaza, 42, 1500);
  assert.deepEqual(a.fighters.map((f) => [f.x, f.y, f.pct, f.stocks]), b.fighters.map((f) => [f.x, f.y, f.pct, f.stocks]));
});

test('knockback grows with damage and shrinks with weight', () => {
  const launch = (pct, weight) => {
    const w = new World({ stage: plaza, players: [{ char: brann }, { char: brann }], seed: 1 });
    const [a, t] = w.fighters;
    t.pct = pct; t.stats.weight = weight; t.state = 'idle'; t.ground = w.stage.platforms[0];
    w.applyHit(a, t, { dmg: 10, angle: 45, bkb: 3, kbg: 5 }, { x: t.x - 5, y: t.y - 20 });
    return Math.hypot(t.kbx, t.kby);
  };
  assert.ok(launch(120, 100) > launch(20, 100));
  assert.ok(launch(100, 80) > launch(100, 130));
});

for (const ch of roster) {
  test(`soak: ${ch.id} vs brann CPU match stays sane`, () => {
    const st = stages[(ROSTER_IDS.indexOf(ch.id) + 1) % stages.length];
    runCpuMatch(ch, brann, st, 7 + ROSTER_IDS.indexOf(ch.id), 60 * 90);
  });
}
