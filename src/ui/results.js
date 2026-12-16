// Results: winner celebration + per-player stats, then rematch / select.

import {
  UI, VW, VH, drawText, panel, backdrop, header, footer, hintKeys, drawFighter, drawPortrait, drawIcon,
  wrapIdx, clamp, SLOT_COLORS, SLOT_DARK,
} from './widgets.js';
import { logical } from './app.js';

export class ResultsScene {
  // opts: { result, rematch(), stageSelect(), title, items: [{label, fn}] }
  constructor(app, opts) {
    this.app = app; this.opts = opts; this.t = 0;
    const r = opts.result;
    this.r = r;
    const byId = (id) => app.game.roster.find((c) => c.id === id);
    this.rows = r.fighters.map((f) => ({ ...f, ch: byId(f.charId) }));
    // Placement: winner (or winning team) first, then stocks left, then lower damage.
    this.rows.sort((a, b) => {
      const aw = r.winner === a.id || (r.winTeam >= 0 && a.team === r.winTeam) ? 1 : 0;
      const bw = r.winner === b.id || (r.winTeam >= 0 && b.team === r.winTeam) ? 1 : 0;
      return (bw - aw) || (b.stocks - a.stocks) || (b.tally.kos - a.tally.kos) || (a.pct - b.pct);
    });
    this.winner = r.winner >= 0 ? this.rows.find((x) => x.id === r.winner) : null;
    this.items = opts.items || [
      { label: 'REMATCH', fn: () => opts.rematch && opts.rematch() },
      { label: 'CHANGE STAGE', fn: () => opts.stageSelect && opts.stageSelect() },
      { label: 'CHARACTER SELECT', fn: () => app.go('versus') },
      { label: 'MAIN MENU', fn: () => app.go('menu') },
    ];
    this.sel = 0;
    // Record play counts.
    const stats = app.game.settings.stats || (app.game.settings.stats = {});
    for (const f of r.fighters) if (!f.cpu) stats[f.charId] = (stats[f.charId] || 0) + 1;
    app.game.save();
  }
  enter(game) { game.audio.music('results'); }
  update(game) {
    this.t++;
    if (this.t < 30) return;
    const m = game.input.menu();
    const n = this.items.length;
    if (m.up) { this.sel = wrapIdx(this.sel - 1, n); game.audio.sfx('move'); }
    if (m.down) { this.sel = wrapIdx(this.sel + 1, n); game.audio.sfx('move'); }
    let pick = m.ok || m.start;
    this.items.forEach((it, i) => {
      const [x, y, w, h] = this.itemRect(i);
      if (game.pointer.moved && game.hover(x, y, w, h)) this.sel = i;
      if (game.clicked(x, y, w, h)) { this.sel = i; pick = true; }
    });
    if (pick) { game.audio.sfx('confirm'); this.items[this.sel].fn(); }
    else if (m.back) { game.audio.sfx('back'); this.app.go('menu'); }
  }
  itemRect(i) { return [36, 236 + i * 20, 150, 16]; }
  draw(game) {
    const ctx = logical(game);
    const w = this.winner;
    const col = w ? SLOT_COLORS[w.slot % 4] : '#8a8aa0';
    backdrop(ctx, this.t, w ? { a: '#141428', b: mixHex(SLOT_DARK[w.slot % 4], '#141428', 0.65), c: mixHex(SLOT_DARK[w.slot % 4], '#141428', 0.8) } : {});
    header(ctx, this.opts.title || 'RESULTS', this.r.timeUp ? 'TIME UP' : '');
    // Winner showcase (left)
    const sx = 112, floor = 214;
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(sx, floor + 2, 64, 8, 0, 0, Math.PI * 2); ctx.fill();
    // light rays
    ctx.save(); ctx.translate(sx, floor - 60); ctx.globalAlpha = 0.12;
    for (let k = 0; k < 10; k++) { ctx.rotate(Math.PI / 5 + this.t * 0.0005); ctx.fillStyle = col; ctx.fillRect(0, -6, 200, 12); }
    ctx.restore(); ctx.globalAlpha = 1;
    if (w && w.ch) {
      drawFighter(ctx, w.ch, w.palette, 'win', this.t, sx, floor, 3);
      const label = w.cpu ? 'CPU WINS!' : 'P' + (w.slot + 1) + ' WINS!';
      const s = this.t < 10 ? 4 - Math.floor(this.t / 5) : 2;
      drawText(ctx, w.ch.name.toUpperCase(), sx, 34, { scale: 2, align: 'center', color: '#ffffff', outline: '#10101a' });
      drawText(ctx, label, sx, 54, { scale: s, align: 'center', color: col, outline: '#10101a' });
    } else {
      drawText(ctx, 'NO CONTEST', sx, 100, { scale: 2, align: 'center', color: '#ffffff', outline: '#10101a' });
    }
    // Stats table (right)
    const tx = 232, ty = 36, tw = 396;
    const cols = [['KOS', 'kos'], ['FALLS', 'falls'], ['SDS', 'sds'], ['DEALT', 'dealt'], ['TAKEN', 'taken'], ['COMBO', 'maxCombo']];
    panel(ctx, tx, ty, tw, 30 + this.rows.length * 40, {});
    cols.forEach(([h], i) => drawText(ctx, h, tx + 170 + i * 38, ty + 8, { align: 'center', color: UI.dim }));
    this.rows.forEach((row, i) => {
      const y = ty + 22 + i * 40;
      const appear = clamp((this.t - 10 - i * 8) / 10, 0, 1);
      if (appear <= 0) return;
      ctx.globalAlpha = appear;
      const c = SLOT_COLORS[row.slot % 4];
      ctx.fillStyle = i === 0 && w ? hexA(c, 0.18) : 'rgba(255,255,255,0.03)'; ctx.fillRect(tx + 4, y, tw - 8, 36);
      ctx.fillStyle = c; ctx.fillRect(tx + 4, y, 3, 36);
      drawText(ctx, String(i + 1), tx + 16, y + 10, { scale: 2, align: 'center', color: i === 0 ? UI.gold : UI.soft });
      if (row.ch) drawPortrait(ctx, row.ch, row.palette, tx + 28, y + 2, 32, { border: c });
      drawText(ctx, row.ch ? row.ch.name.toUpperCase() : row.charId, tx + 66, y + 7, { color: '#ffffff' });
      drawText(ctx, row.cpu ? 'CPU LV' + row.cpu : 'P' + (row.slot + 1), tx + 66, y + 19, { color: c });
      if (row.ch) for (let s = 0; s < Math.min(row.stocks, 5); s++) drawIcon(ctx, row.ch, row.palette, tx + 100 + s * 10, y + 18, 10);
      cols.forEach(([, key], k) => {
        let v = row.tally[key] || 0;
        if (key === 'dealt' || key === 'taken') v = Math.round(v) + '%';
        drawText(ctx, String(v), tx + 170 + k * 38, y + 13, { align: 'center', color: '#ffffff' });
      });
      ctx.globalAlpha = 1;
    });
    // Menu
    this.items.forEach((it, i) => {
      const [x, y, bw, bh] = this.itemRect(i);
      const sel = i === this.sel;
      panel(ctx, x, y, bw, bh, { border: sel ? UI.gold : UI.line, fill: sel ? '#2a2a46' : UI.panel, shadow: false });
      drawText(ctx, (sel ? '\x02 ' : '') + it.label, x + 8, y + 4, { color: sel ? UI.gold : UI.soft });
    });
    const frames = this.r.frames || 0;
    const secs = Math.floor(frames / 60);
    drawText(ctx, 'MATCH TIME ' + Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0'), 620, 330, { align: 'right', color: UI.dim });
    const hk = hintKeys(game, this.app.lastDevice);
    footer(ctx, [[hk.ok, 'SELECT'], [hk.back, 'MAIN MENU']]);
  }
}

function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
function mixHex(a, b, t) {
  const x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16);
  const ch = (s) => Math.round(((x >> s) & 255) * (1 - t) + ((y >> s) & 255) * t);
  return '#' + [16, 8, 0].map((s) => ch(s).toString(16).padStart(2, '0')).join('');
}
