// Stage select: thumbnails (generated lazily, one per frame), details panel,
// hazards toggle, random. Starts the match and routes to results.

import {
  UI, VW, VH, drawText, textWidth, panel, backdrop, header, footer, hintKeys, drawWrapped, wrapIdx,
  stageThumb, hasThumb,
} from './widgets.js';
import { logical } from './app.js';

// Shorten a label to fit: drop a leading THE, then trailing words.
function fitLabel(t, maxW) {
  if (textWidth(t) <= maxW) return t;
  t = t.replace(/^THE /, '');
  const words = t.split(' ');
  while (words.length > 1 && textWidth(words.join(' ')) > maxW) words.pop();
  return words.join(' ');
}

const TW = 104, TH = 58, GX = 112, GY = 70, COLS = 4;

export class StageSelectScene {
  // opts: { players, training, back(), onPick(stageId) }
  constructor(app, opts) {
    this.app = app; this.opts = opts; this.t = 0;
    this.stages = app.game.stages;
    const last = app.session.stageId;
    this.sel = Math.max(0, this.stages.findIndex((s) => s.id === (opts.training ? 'plaza' : last)));
    this.cells = this.stages.length + 1; // + random
  }
  enter(game) { game.audio.music('select'); }
  cellRect(i) {
    const x0 = 14, y0 = 34;
    return [x0 + (i % COLS) * GX, y0 + Math.floor(i / COLS) * GY, TW, TH];
  }
  update(game) {
    this.t++;
    // Generate one missing thumbnail per frame.
    const missing = this.stages.find((s) => !hasThumb(s));
    if (missing) { try { stageThumb(missing); } catch (e) { console.warn('thumb', missing.id, e); } }
    const m = game.input.menu();
    const n = this.cells;
    if (m.left) { this.sel = wrapIdx(this.sel - 1, n); game.audio.sfx('move'); }
    if (m.right) { this.sel = wrapIdx(this.sel + 1, n); game.audio.sfx('move'); }
    if (m.up) { this.sel = this.sel - COLS >= 0 ? this.sel - COLS : this.sel; game.audio.sfx('move'); }
    if (m.down) { this.sel = Math.min(n - 1, this.sel + COLS); game.audio.sfx('move'); }
    if (m.alt2 || game.clicked(468, 272, 158, 14)) { const r = game.settings.rules; r.hazards = !r.hazards; game.save(); game.audio.sfx('move'); }
    let pick = m.ok || m.start;
    for (let i = 0; i < n; i++) {
      const [x, y, w, h] = this.cellRect(i);
      if (game.pointer.moved && game.hover(x, y, w, h) && this.sel !== i) { this.sel = i; game.audio.sfx('move'); }
      if (game.clicked(x, y, w, h)) { this.sel = i; pick = true; }
    }
    if (pick) { this.go(game); return; }
    if (m.back || (game.input.escape && !game.input.prevEscape) || game.clicked(4, 2, 60, 20)) {
      game.audio.sfx('back');
      if (this.opts.back) this.opts.back(); else this.app.go('menu');
    }
  }
  go(game) {
    game.audio.sfx('confirm');
    let st = this.stages[this.sel];
    if (!st) st = this.stages[Math.floor(Math.random() * this.stages.length)];
    this.app.session.stageId = this.sel < this.stages.length ? st.id : this.app.session.stageId;
    if (this.opts.onPick) { this.opts.onPick(st.id); return; }
    const players = this.opts.players;
    const app = this.app;
    const rules = this.opts.training ? { stocks: 99, time: 0, hazards: false } : { ...game.settings.rules };
    const params = { players, stageId: st.id, rules, training: !!this.opts.training };
    const back = () => app.go(this.opts.training ? 'training' : 'versus');
    const onEnd = (result) => {
      app.go('results', { result, players, stageId: st.id, rematch: () => app.startMatch(params, onEnd, back), stageSelect: () => app.go('stage', this.opts) });
    };
    app.startMatch(params, onEnd, back);
  }
  draw(game) {
    const ctx = logical(game);
    backdrop(ctx, this.t, { a: '#121a2c', b: '#16203a', c: '#1a2442' });
    header(ctx, 'CHOOSE A STAGE', this.opts.training ? 'TRAINING' : 'VERSUS');
    drawText(ctx, '\x01', 70, 9, { color: UI.dim });
    const n = this.cells;
    for (let i = 0; i < n; i++) {
      const [x, y, w, h] = this.cellRect(i);
      const sel = i === this.sel;
      const st = this.stages[i];
      panel(ctx, x, y, w, h, { border: sel ? UI.gold : UI.line, fill: '#10101c', sheen: false });
      if (st) {
        if (hasThumb(st)) {
          ctx.imageSmoothingEnabled = true;
          ctx.drawImage(stageThumb(st), x, y, w, h);
          ctx.imageSmoothingEnabled = false;
        } else drawText(ctx, '...', x + w / 2, y + h / 2 - 4, { align: 'center', color: UI.dim });
        if (!sel) { ctx.fillStyle = 'rgba(10,10,20,0.35)'; ctx.fillRect(x, y, w, h); }
        ctx.fillStyle = 'rgba(10,10,20,0.75)'; ctx.fillRect(x, y + h - 11, w, 11);
        drawText(ctx, fitLabel(st.name.toUpperCase(), w - 6), x + 3, y + h - 9, { color: sel ? UI.gold : '#ffffff' });
      } else {
        drawText(ctx, '?', x + w / 2, y + 12, { scale: 4, align: 'center', color: UI.gold });
        drawText(ctx, 'RANDOM', x + w / 2, y + h - 12, { align: 'center', color: '#ffffff' });
      }
      if (sel) {
        const p = Math.floor(this.t / 8) % 2;
        ctx.fillStyle = UI.gold; ctx.fillRect(x - 3 - p, y - 3 - p, 6, 2); ctx.fillRect(x - 3 - p, y - 3 - p, 2, 6);
        ctx.fillRect(x + w - 3 + p, y + h + 1 + p, 6, 2); ctx.fillRect(x + w + 1 + p, y + h - 3 + p, 2, 6);
      }
    }
    // Details
    const px = 466, py = 34, pw = 162, ph = 230;
    panel(ctx, px, py, pw, ph, { border: UI.gold });
    const st = this.stages[this.sel];
    if (st) {
      if (hasThumb(st)) { ctx.imageSmoothingEnabled = true; ctx.drawImage(stageThumb(st), px + 6, py + 6, pw - 12, Math.round((pw - 12) * 9 / 16)); ctx.imageSmoothingEnabled = false; }
      let y = py + 98;
      y += drawWrapped(ctx, st.name.toUpperCase(), px + 8, y, pw - 16, { color: UI.gold, lh: 10 }) + 4;
      y += drawWrapped(ctx, st.blurb || '', px + 8, y, pw - 16, { color: UI.soft, lh: 10 }) + 8;
      const feats = [];
      if (st.update) feats.push('HAZARDS');
      if (st.platforms.some((p) => p.move)) feats.push('MOVING PLATFORMS');
      if (st.platforms.some((p) => p.friction !== undefined && p.friction < 1)) feats.push('SLIPPERY GROUND');
      if (st.platforms.filter((p) => (p.type || 'solid') === 'solid').length > 1) feats.push('MULTI-LEVEL');
      for (const f of feats) { drawText(ctx, '\x07 ' + f, px + 8, y, { color: '#7fe3ff' }); y += 10; }
    } else {
      drawText(ctx, 'RANDOM', px + 8, py + 10, { scale: 2, color: UI.gold });
      drawWrapped(ctx, 'Any of the ' + this.stages.length + ' stages.', px + 8, py + 34, pw - 16, { color: UI.soft });
    }
    // Hazard toggle
    const hz = game.settings.rules.hazards;
    panel(ctx, 468, 272, 158, 14, { fill: hz ? '#3a2a10' : '#1a1a2c', border: hz ? UI.hot : UI.line, shadow: false });
    drawText(ctx, 'STAGE HAZARDS: ' + (hz ? 'ON' : 'OFF'), 547, 275, { align: 'center', color: hz ? UI.gold : UI.dim });
    // Rules summary
    const r = game.settings.rules;
    const rules = this.opts.training ? 'TRAINING: ENDLESS' : (r.stocks + ' STOCK' + (r.stocks > 1 ? 'S' : '')) + (r.time ? '  \x07  ' + r.time + ' MIN' : '');
    drawText(ctx, rules, 547, 296, { align: 'center', color: UI.soft });
    const hk = hintKeys(game, this.app.lastDevice);
    footer(ctx, [[hk.ok, 'FIGHT!'], [hk.back, 'BACK'], [hk.alt2, 'HAZARDS ON/OFF']]);
  }
}
