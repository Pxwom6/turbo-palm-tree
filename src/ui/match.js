// The match scene: loading (sprite baking), countdown, the fight, pause, finish.

import { World } from '../engine/world.js';
import { CPU } from '../engine/ai.js';
import { blankInput } from '../engine/constants.js';
import { bakeCharacterSteps } from '../gfx/bake.js';
import { getStageArt, VW, VH } from '../gfx/renderer.js';
import { drawText } from '../gfx/text.js';
import { SLOT_COLORS } from '../gfx/fxlib.js';
import { getCharacter } from '../chars/index.js';
import { getStage } from '../stages/index.js';

const COUNT = 40; // frames per countdown beat

export class MatchScene {
  // params: { players: [{ charId, palette, device, cpu, slot, team, name }], stageId,
  //           rules: { stocks, time, hazards }, mode, seed, onEnd(result), onQuit(), training }
  constructor(params) {
    this.p = params;
    this.phase = 'load';
    this.pauseSel = 0; this.paused = false; this.pauser = null;
    this.endT = 0; this.t = 0;
    this.fast = params.fastForward || 0;
  }

  enter(game) {
    this.game = game;
    const p = this.p;
    this.chars = p.players.map((pl) => getCharacter(pl.charId));
    this.stage = getStage(p.stageId);
    // Baking queue: one generator per unique character/palette.
    const seen = new Set();
    this.bakers = [];
    p.players.forEach((pl, i) => {
      const key = pl.charId + ':' + (pl.palette || 0);
      if (seen.has(key)) return;
      seen.add(key);
      this.bakers.push(bakeCharacterSteps(this.chars[i], pl.palette || 0));
    });
    this.bakeIdx = 0; this.progress = 0;
    this.artReady = false;
  }

  startWorld() {
    const p = this.p, game = this.game;
    this.world = new World({
      stage: this.stage,
      players: p.players.map((pl, i) => ({ char: this.chars[i], palette: pl.palette || 0, cpu: pl.cpu || 0, slot: pl.slot === undefined ? i : pl.slot, team: pl.team, name: pl.name, dmgRatio: pl.dmgRatio, statMods: pl.statMods })),
      rules: p.rules || game.settings.rules,
      seed: p.seed || ((Date.now() & 0xffff) + 1),
      startDelay: p.training ? 30 : COUNT * 3 + 20,
      training: !!p.training,
    });
    if (p.scales) p.scales.forEach((s, i) => { if (s && this.world.fighters[i]) this.world.fighters[i].scale = s; });
    this.cpus = this.world.fighters.map((f, i) => (p.players[i].cpu ? new CPU(f, p.players[i].cpu, (p.seed || 7) * 13 + i) : null));
    game.renderer.begin(this.world);
    game.renderer.opts.hitboxes = !!(p.hitboxes || game.settings.hitboxes);
    game.renderer.opts.shake = game.settings.shake !== false;
    game.audio.music(this.stage.music || this.stage.id);
    this.phase = 'fight';
    if (p.onStart) p.onStart(this);
  }

  inputs() {
    const game = this.game;
    return this.world.fighters.map((f, i) => {
      const pl = this.p.players[i];
      if (pl.inputFn) return pl.inputFn(this.world, f) || blankInput();
      if (this.cpus[i]) return this.cpus[i].think(this.world);
      if (pl.device) return game.input.game(pl.device);
      return blankInput();
    });
  }

  stepWorld() {
    const game = this.game, w = this.world;
    w.step(this.inputs());
    for (const e of w.events) {
      if (e.type === 'sfx') game.audio.sfx(e.name, { vol: e.vol === undefined ? 1 : e.vol, pan: e.x === undefined ? 0 : Math.max(-1, Math.min(1, e.x / 320)) });
    }
    // Countdown beeps
    const f = w.frame;
    if (!this.p.training && f <= w.startDelay + 1) {
      if (f === 1 || f === COUNT + 1 || f === COUNT * 2 + 1) game.audio.sfx('count');
      if (f === COUNT * 3 + 1) game.audio.sfx('go');
    }
    game.renderer.update(w);
    if (this.p.onFrame) this.p.onFrame(this);
  }

  update(game) {
    this.t++;
    if (this.phase === 'load') {
      // Bake for ~10ms per frame to keep the loading bar animating.
      const t0 = performance.now();
      while (this.bakeIdx < this.bakers.length && performance.now() - t0 < (this.fast ? 5000 : 12)) {
        const r = this.bakers[this.bakeIdx].next();
        if (r.done) this.bakeIdx++;
        else this.progress = (this.bakeIdx + r.value) / this.bakers.length;
      }
      if (this.bakeIdx >= this.bakers.length) {
        if (!this.artReady) { getStageArt(this.stage); this.artReady = true; this.progress = 1; return; }
        this.startWorld();
        for (let i = 0; i < this.fast; i++) this.stepWorld();
      }
      return;
    }
    const w = this.world;
    if (this.paused) { this.updatePause(game); return; }
    // Pause
    if (!w.over && w.frame > w.startDelay) {
      for (const pl of this.p.players) {
        if (pl.device && game.input.devices[pl.device].menu.start) { this.paused = true; this.pauser = pl.device; this.pauseSel = 0; game.audio.sfx('select'); return; }
      }
      if (game.input.escape && !game.input.prevEscape) { this.paused = true; this.pauser = null; this.pauseSel = 0; game.audio.sfx('select'); return; }
    }
    if (w.over) {
      this.endT++;
      // Slow motion on the final blow.
      if (this.endT < 50 && this.endT % 3 !== 0) { /* hold */ } else this.stepWorld();
      if (this.endT === 1) game.audio.music(null);
      if (this.endT > 170 || (this.endT > 60 && game.input.menu().ok)) this.finish();
      return;
    }
    this.stepWorld();
  }

  updatePause(game) {
    const m = game.input.menu(this.pauser ? [this.pauser] : undefined);
    const items = this.pauseItems();
    if (m.up) { this.pauseSel = (this.pauseSel + items.length - 1) % items.length; game.audio.sfx('move'); }
    if (m.down) { this.pauseSel = (this.pauseSel + 1) % items.length; game.audio.sfx('move'); }
    if (m.start || m.back || (game.input.escape && !game.input.prevEscape)) { this.paused = false; game.audio.sfx('back'); return; }
    if (m.ok) {
      const it = items[this.pauseSel];
      game.audio.sfx('confirm');
      if (it === 'RESUME') this.paused = false;
      else if (it === 'RESTART') { this.paused = false; this.endT = 0; this.startWorld(); }
      else if (it === 'HITBOXES') { game.renderer.opts.hitboxes = !game.renderer.opts.hitboxes; }
      else if (it === 'RESET DAMAGE') { for (const f of this.world.fighters) f.pct = 0; this.paused = false; }
      else if (it === 'QUIT') { game.audio.music(null); if (this.p.onQuit) this.p.onQuit(); }
    }
  }
  pauseItems() {
    return this.p.training ? ['RESUME', 'RESET DAMAGE', 'HITBOXES', 'RESTART', 'QUIT'] : ['RESUME', 'HITBOXES', 'RESTART', 'QUIT'];
  }

  finish() {
    if (this.done) return;
    this.done = true;
    const w = this.world;
    const result = {
      winner: w.winner, winTeam: w.winTeam, timeUp: !!w.timeUp, frames: w.frame - w.startDelay,
      fighters: w.fighters.map((f, i) => ({ id: f.id, charId: f.char.id, palette: f.pal, slot: f.slot, cpu: f.cpu, team: f.team, stocks: f.stocks, pct: f.pct, tally: { ...f.tally }, device: this.p.players[i].device })),
    };
    if (this.p.onEnd) this.p.onEnd(result);
  }

  draw(game) {
    const ctx = game.ctx, k = game.renderer.k;
    if (this.phase === 'load') {
      ctx.setTransform(k, 0, 0, k, 0, 0);
      ctx.fillStyle = '#0b0b14'; ctx.fillRect(0, 0, VW, VH);
      drawText(ctx, 'LOADING', VW / 2, VH / 2 - 20, { scale: 2, align: 'center', color: '#ffffff' });
      ctx.fillStyle = '#2a2a40'; ctx.fillRect(VW / 2 - 100, VH / 2 + 6, 200, 8);
      ctx.fillStyle = '#ffd23f'; ctx.fillRect(VW / 2 - 99, VH / 2 + 7, Math.round(198 * this.progress), 6);
      if (this.stage) drawText(ctx, this.stage.name.toUpperCase(), VW / 2, VH / 2 + 24, { align: 'center', color: '#8a8aa0' });
      return;
    }
    const w = this.world;
    game.renderer.draw(w);
    ctx.setTransform(k, 0, 0, k, 0, 0);
    // Countdown
    if (!this.p.training && w.frame <= w.startDelay + 40) {
      const f = w.frame;
      let label = null, t = 0;
      if (f <= COUNT * 3) { label = String(3 - Math.floor((f - 1) / COUNT)); t = ((f - 1) % COUNT) / COUNT; }
      else if (f > w.startDelay - 20) { label = 'GO!'; t = (f - (w.startDelay - 20)) / 60; }
      if (label) {
        const sc = label === 'GO!' ? 6 : 7 - Math.floor(t * 3);
        drawText(ctx, label, VW / 2, VH / 2 - 60 - sc * 3, { scale: sc, align: 'center', color: label === 'GO!' ? '#ffd23f' : '#ffffff', outline: '#10101a', alpha: Math.min(1, (1 - t) * 3) });
      }
    }
    if (w.over) {
      const t = this.endT;
      const sc = t < 8 ? 9 - Math.floor(t / 2) : 6;
      drawText(ctx, w.timeUp ? 'TIME!' : 'GAME!', VW / 2, VH / 2 - 70, { scale: sc, align: 'center', color: '#ffffff', outline: '#10101a' });
      if (t > 40 && w.winner >= 0) {
        const f = w.fighters[w.winner];
        drawText(ctx, f.char.name.toUpperCase() + ' WINS', VW / 2, VH / 2 - 10, { scale: 2, align: 'center', color: SLOT_COLORS[f.slot % 4], outline: '#10101a' });
      }
    }
    if (this.p.training) this.drawTraining(ctx);
    if (this.p.drawOverlay) this.p.drawOverlay(this, ctx);
    if (this.paused) this.drawPause(ctx);
  }

  drawTraining(ctx) {
    const w = this.world;
    const a = w.fighters[0];
    drawText(ctx, 'TRAINING', 8, 8, { color: '#ffd23f', outline: '#10101a' });
    drawText(ctx, 'COMBO ' + (a.combo || 0) + '   BEST ' + a.tally.maxCombo, 8, 20, { color: '#ffffff', outline: '#10101a' });
    drawText(ctx, 'DAMAGE DEALT ' + Math.round(a.tally.dealt), 8, 32, { color: '#ffffff', outline: '#10101a' });
    drawText(ctx, 'PAUSE FOR OPTIONS', VW - 8, 8, { color: '#8a8aa0', outline: '#10101a', align: 'right' });
  }

  drawPause(ctx) {
    ctx.fillStyle = 'rgba(8,8,16,0.62)'; ctx.fillRect(0, 0, VW, VH);
    const items = this.pauseItems();
    const h = 44 + items.length * 16;
    const x = VW / 2 - 80, y = VH / 2 - h / 2;
    ctx.fillStyle = '#10101a'; ctx.fillRect(x - 2, y - 2, 164, h + 4);
    ctx.fillStyle = '#ffd23f'; ctx.fillRect(x - 1, y - 1, 162, h + 2);
    ctx.fillStyle = '#1a1a2c'; ctx.fillRect(x, y, 160, h);
    drawText(ctx, 'PAUSED', VW / 2, y + 10, { scale: 2, align: 'center', color: '#ffffff' });
    items.forEach((it, i) => {
      const sel = i === this.pauseSel;
      let label = it;
      if (it === 'HITBOXES') label = 'HITBOXES: ' + (this.game.renderer.opts.hitboxes ? 'ON' : 'OFF');
      if (sel) { ctx.fillStyle = '#2f2f4a'; ctx.fillRect(x + 8, y + 34 + i * 16, 144, 13); }
      drawText(ctx, (sel ? '\x02 ' : '') + label, VW / 2, y + 37 + i * 16, { align: 'center', color: sel ? '#ffd23f' : '#c8c8e0' });
    });
  }

  leave() {}
}
