// Arcade: pick a fighter (character select in 'arcade' mode), pick a
// difficulty, then climb a seven-battle ladder ending with a giant.

import {
  UI, VW, VH, drawText, panel, backdrop, header, footer, hintKeys, drawFighter, drawPortrait,
  drawWrapped, wrapIdx, clamp, SLOT_COLORS, drawStageBackdrop,
} from './widgets.js';
import { logical } from './app.js';

export const DIFFICULTIES = [
  { name: 'EASY', level: 2, color: '#4ee07a' },
  { name: 'NORMAL', level: 4, color: '#4d9bff' },
  { name: 'HARD', level: 6, color: '#ffd23f' },
  { name: 'VERY HARD', level: 8, color: '#ff4d5a' },
];

function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

export class ArcadeScene {
  // opts: { player: { charId, palette, device } }
  constructor(app, opts) {
    this.app = app; this.t = 0;
    this.player = opts.player;
    this.state = 'difficulty';
    this.diff = 1;
    this.stage = 0; this.continues = 0; this.frames = 0;
    this.roster = app.game.roster;
    this.pch = this.roster.find((c) => c.id === this.player.charId);
  }
  enter(game) { game.audio.music(this.state === 'clear' ? 'results' : 'select'); this.t = 0; }

  buildLadder() {
    const others = shuffle(this.roster.filter((c) => c.id !== this.player.charId));
    const pick = (i) => others.length ? others[i % others.length] : this.pch;
    const stages = shuffle(this.app.game.stages.filter((s) => s.id !== 'plaza'));
    const st = (i) => (stages.length ? stages[i % stages.length] : this.app.game.stages[0]).id;
    const L = DIFFICULTIES[this.diff].level;
    const palFor = (ch) => (ch.id === this.player.charId ? (this.player.palette + 1) % ch.palettes.length : 0);
    this.ladder = [
      { title: 'BATTLE 1', foes: [pick(0)], stage: st(0), level: L },
      { title: 'BATTLE 2', foes: [pick(1)], stage: st(1), level: L },
      { title: 'BATTLE 3', foes: [pick(2)], stage: st(2), level: L },
      { title: 'DOUBLE TROUBLE', foes: [pick(3), pick(4)], stage: st(3), level: Math.max(1, L - 1) },
      { title: 'BATTLE 5', foes: [pick(5)], stage: st(4), level: Math.min(9, L + 1) },
      { title: 'RIVAL', foes: [this.pch], stage: st(5), level: Math.min(9, L + 1), rival: true },
      { title: 'THE GIANT', foes: [pick(6)], stage: 'plaza', level: Math.min(9, L + 2), giant: true },
    ];
    for (const b of this.ladder) b.pals = b.foes.map((c) => palFor(c));
  }

  update(game) {
    this.t++;
    const m = game.input.menu();
    if (this.state === 'difficulty') {
      const n = DIFFICULTIES.length;
      if (m.up) { this.diff = wrapIdx(this.diff - 1, n); game.audio.sfx('move'); }
      if (m.down) { this.diff = wrapIdx(this.diff + 1, n); game.audio.sfx('move'); }
      let pick = m.ok || m.start;
      DIFFICULTIES.forEach((d, i) => {
        if (game.pointer.moved && game.hover(220, 120 + i * 34, 200, 28)) this.diff = i;
        if (game.clicked(220, 120 + i * 34, 200, 28)) { this.diff = i; pick = true; }
      });
      if (pick) { game.audio.sfx('confirm'); this.buildLadder(); this.state = 'ladder'; this.t = 0; }
      if (m.back || game.clicked(4, 2, 60, 20)) { game.audio.sfx('back'); this.app.go('arcade'); }
      return;
    }
    if (this.state === 'ladder') {
      if (this.t > 30 && (m.ok || m.start || game.pointer.click)) { game.audio.sfx('confirm'); this.fight(); }
      if (m.back) { game.audio.sfx('back'); this.app.go('menu', { sel: 'arcade' }); }
      return;
    }
    if (this.state === 'continue') {
      this.count = Math.max(0, 10 - Math.floor(this.t / 60));
      if (this.t > 20 && (m.ok || m.start || game.pointer.click)) { game.audio.sfx('confirm'); this.continues++; this.state = 'ladder'; this.t = 0; return; }
      if (m.back || (this.t > 20 && this.count === 0)) { game.audio.sfx('back'); this.state = 'gameover'; this.t = 0; game.audio.music(null); }
      if (this.t % 60 === 0 && this.count > 0) game.audio.sfx('count');
      return;
    }
    if (this.state === 'gameover') {
      if (this.t > 60 && (m.ok || m.start || m.back || game.pointer.click)) this.app.go('menu', { sel: 'arcade' });
      return;
    }
    if (this.state === 'clear') {
      if (this.t > 60 && (m.ok || m.start || m.back || game.pointer.click)) { game.audio.sfx('confirm'); this.app.go('menu', { sel: 'arcade' }); }
    }
  }

  fight() {
    const b = this.ladder[this.stage];
    const app = this.app, game = app.game;
    const players = [{ charId: this.player.charId, palette: this.player.palette, device: this.player.device || app.lastDevice, cpu: 0, slot: 0, team: 0, name: 'P1' }];
    b.foes.forEach((ch, i) => players.push({
      charId: ch.id, palette: b.pals[i], cpu: b.level, slot: i + 1, team: 1, name: 'CPU',
      statMods: b.giant ? { weight: ch.stats.weight * 1.45, w: ch.stats.w * 1.5, h: ch.stats.h * 1.6, bodyR: ch.stats.bodyR * 1.5, shieldR: ch.stats.shieldR * 1.6 } : null,
      dmgRatio: b.giant ? 1.15 : 1,
    }));
    const rules = { stocks: b.giant ? 3 : 2, time: 0, hazards: game.settings.rules.hazards };
    const scales = b.giant ? [1, 1.6] : null;
    app.startMatch({ players, stageId: b.stage, rules, scales }, (result) => {
      this.frames += result.frames || 0;
      const won = result.winner === 0;
      if (won) {
        this.stage++;
        if (this.stage >= this.ladder.length) {
          this.state = 'clear';
          const rec = game.settings.records || (game.settings.records = {});
          rec[this.player.charId] = Math.max(rec[this.player.charId] || 0, this.diff + 1);
          game.save();
        } else this.state = 'ladder';
      } else this.state = 'continue';
      this.t = 0;
      app.go(this);
    }, () => app.go('menu', { sel: 'arcade' }));
  }

  draw(game) {
    const ctx = logical(game);
    if (this.state === 'difficulty') return this.drawDifficulty(ctx, game);
    if (this.state === 'ladder') return this.drawLadder(ctx, game);
    if (this.state === 'continue' || this.state === 'gameover') return this.drawContinue(ctx, game);
    if (this.state === 'clear') return this.drawClear(ctx, game);
  }

  drawDifficulty(ctx, game) {
    backdrop(ctx, this.t, { a: '#1a1424', b: '#221a30', c: '#281e38' });
    header(ctx, 'ARCADE', 'CHOOSE A DIFFICULTY');
    drawFighter(ctx, this.pch, this.player.palette, 'idle', this.t, 120, 260, 3);
    drawText(ctx, this.pch.name.toUpperCase(), 120, 280, { scale: 2, align: 'center', color: '#ffffff', outline: '#10101a' });
    const rec = (game.settings.records || {})[this.pch.id] || 0;
    DIFFICULTIES.forEach((d, i) => {
      const sel = i === this.diff;
      const x = 220 + (sel ? 8 : 0), y = 120 + i * 34;
      panel(ctx, x, y, 200, 28, { border: sel ? d.color : UI.line, fill: sel ? '#2a2a46' : UI.panel });
      ctx.fillStyle = d.color; ctx.fillRect(x, y, 4, 28);
      drawText(ctx, d.name, x + 14, y + 8, { scale: 2, color: sel ? '#ffffff' : UI.soft });
      if (rec > i) drawText(ctx, '\x06', x + 184, y + 10, { color: UI.gold });
    });
    drawWrapped(ctx, 'Seven battles. Two stocks each, three for the final one. Lose and you may continue from the same battle.', 440, 124, 180, { color: UI.soft, lh: 11 });
    drawText(ctx, 'CLEARED: ' + (rec ? DIFFICULTIES[rec - 1].name : 'NONE'), 440, 190, { color: UI.gold });
    const hk = hintKeys(game, this.app.lastDevice);
    footer(ctx, [[hk.ok, 'START'], [hk.back, 'BACK']]);
  }

  drawLadder(ctx, game) {
    const b = this.ladder[this.stage];
    const st = game.stages.find((s) => s.id === b.stage);
    if (st) { drawStageBackdrop(ctx, st, { x: Math.sin(this.t / 300) * 60, y: -70, zoom: 1 }, this.t); ctx.fillStyle = 'rgba(10,10,24,0.68)'; ctx.fillRect(0, 0, VW, VH); }
    else backdrop(ctx, this.t);
    header(ctx, 'ARCADE \x07 ' + DIFFICULTIES[this.diff].name, (this.stage + 1) + ' / ' + this.ladder.length);
    // VS splash
    const slide = clamp(this.t / 18, 0, 1);
    const e = 1 - Math.pow(1 - slide, 3);
    drawPortrait(ctx, this.pch, this.player.palette, Math.round(-110 + e * 160), 60, 96, { border: SLOT_COLORS[0] });
    drawText(ctx, this.pch.name.toUpperCase(), Math.round(-62 + e * 160), 162, { align: 'center', color: '#ffffff', outline: '#10101a' });
    b.foes.forEach((ch, i) => {
      const size = b.foes.length > 1 ? 72 : 96;
      const x = Math.round(VW + 10 - e * (170 + i * 84));
      drawPortrait(ctx, ch, b.pals[i], x - (b.foes.length > 1 ? 0 : 0), 60 + (b.foes.length > 1 ? i * 12 : 0), size, { border: '#8a8aa0', flip: true });
      drawText(ctx, (b.rival ? 'RIVAL ' : b.giant ? 'GIANT ' : '') + ch.name.toUpperCase(), x + size / 2, 66 + size + (b.foes.length > 1 ? i * 12 : 0), { align: 'center', color: '#ffffff', outline: '#10101a' });
    });
    if (this.t > 14) {
      const s = this.t < 22 ? 8 - Math.floor((this.t - 14) / 2) : 5;
      drawText(ctx, 'VS', VW / 2, 92, { scale: s, align: 'center', color: UI.gold, outline: '#10101a' });
    }
    drawText(ctx, b.title, VW / 2, 40, { scale: 2, align: 'center', color: '#ffffff', outline: '#10101a' });
    if (st) drawText(ctx, st.name.toUpperCase(), VW / 2, 150, { align: 'center', color: UI.soft, outline: '#10101a' });
    // Ladder strip
    const n = this.ladder.length, cw = 44, x0 = VW / 2 - (n * cw) / 2;
    this.ladder.forEach((r, i) => {
      const x = x0 + i * cw, y = 232;
      const done = i < this.stage, cur = i === this.stage;
      drawPortrait(ctx, r.foes[0], r.pals[0], x + 4, y + (cur ? -6 : 0), 36, { border: cur ? UI.gold : done ? '#4ee07a' : UI.line, dim: done ? 0.6 : i > this.stage ? 0.45 : 0 });
      if (done) drawText(ctx, '\x05', x + 22, y + 12, { align: 'center', color: '#4ee07a', outline: '#10101a' });
      if (r.foes.length > 1) drawText(ctx, 'x2', x + 36, y + 30, { align: 'right', color: '#ffffff', outline: '#10101a' });
      if (r.giant) drawText(ctx, '\x06', x + 36, y + 2, { align: 'right', color: UI.gold, outline: '#10101a' });
    });
    if (this.continues) drawText(ctx, 'CONTINUES ' + this.continues, VW / 2, 286, { align: 'center', color: UI.dim, outline: '#10101a' });
    if (this.t > 30 && Math.floor(this.t / 25) % 2 === 0) drawText(ctx, 'PRESS ' + hintKeys(game, this.app.lastDevice).ok + ' TO FIGHT', VW / 2, 300, { scale: 2, align: 'center', color: '#ffffff', outline: '#10101a' });
  }

  drawContinue(ctx, game) {
    backdrop(ctx, this.t, { a: '#1a0e14', b: '#22121a', c: '#28141e' });
    drawFighter(ctx, this.pch, this.player.palette, 'lose', this.t, VW / 2, 250, 3);
    if (this.state === 'gameover') {
      drawText(ctx, 'GAME OVER', VW / 2, 90, { scale: 4, align: 'center', color: '#ff4d5a', outline: '#10101a' });
      drawText(ctx, 'REACHED ' + this.ladder[this.stage].title, VW / 2, 130, { align: 'center', color: UI.soft });
      return;
    }
    drawText(ctx, 'CONTINUE?', VW / 2, 70, { scale: 4, align: 'center', color: '#ffffff', outline: '#10101a' });
    drawText(ctx, String(this.count === undefined ? 9 : this.count), VW / 2, 110, { scale: 5, align: 'center', color: UI.gold, outline: '#10101a' });
    const hk = hintKeys(game, this.app.lastDevice);
    footer(ctx, [[hk.ok, 'CONTINUE'], [hk.back, 'GIVE UP']]);
  }

  drawClear(ctx, game) {
    backdrop(ctx, this.t, { a: '#1c1a10', b: '#262212', c: '#2e2814' });
    ctx.save(); ctx.translate(VW / 2, 180); ctx.globalAlpha = 0.1;
    for (let k = 0; k < 12; k++) { ctx.rotate(Math.PI / 6 + this.t * 0.0004); ctx.fillStyle = UI.gold; ctx.fillRect(0, -8, 400, 16); }
    ctx.restore(); ctx.globalAlpha = 1;
    drawFighter(ctx, this.pch, this.player.palette, 'win', this.t, VW / 2, 270, 3);
    drawText(ctx, 'ARCADE CLEAR!', VW / 2, 40, { scale: 4, align: 'center', color: UI.gold, outline: '#10101a' });
    drawText(ctx, this.pch.name.toUpperCase() + ' \x07 ' + DIFFICULTIES[this.diff].name, VW / 2, 80, { scale: 2, align: 'center', color: '#ffffff', outline: '#10101a' });
    const secs = Math.floor(this.frames / 60);
    drawText(ctx, 'TIME ' + Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0') + '   CONTINUES ' + this.continues, VW / 2, 104, { align: 'center', color: UI.soft, outline: '#10101a' });
    for (let k = 0; k <= this.diff; k++) drawText(ctx, '\x06', VW / 2 - this.diff * 7 + k * 14, 290, { scale: 2, align: 'center', color: UI.gold, outline: '#10101a' });
  }
}
