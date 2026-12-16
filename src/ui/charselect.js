// Character select for Versus, Training and Arcade.
//
// Every connected device can join by pressing OK. Each human has a cursor on
// the portrait grid and a *target* slot it is choosing for: its own slot, or
// a CPU slot it added. Controls (shown in the footer):
//   OK      pick the hovered fighter for the target (again = next colour)
//   BACK    target CPU → return to own slot; own pick → unpick; else leave
//   ALT     add a CPU (versus) / switch target between your CPUs
//   ALT2    CPU target: change level; own slot: next colour
//   START   all ready → stage select
// The mouse can do all of it: click portraits, slot headers and level arrows.

import {
  UI, VW, VH, drawText, textWidth, panel, backdrop, header, footer, hintKeys, drawFighter, drawPortrait,
  drawWrapped, wrapIdx, clamp, SLOT_COLORS, SLOT_DARK,
} from './widgets.js';
import { DEVICE_NAMES } from '../core/input.js';
import { logical } from './app.js';

const COLS = 6, CELL = 54, PORT = 48;

export class CharSelectScene {
  // opts: { mode: 'versus'|'training'|'arcade', onDone(slots), onBack() }
  constructor(app, opts) {
    this.app = app; this.opts = opts; this.mode = opts.mode || 'versus';
    this.roster = app.game.roster;
    this.t = 0;
    this.maxHumans = this.mode === 'versus' ? 4 : 1;
    const saved = this.mode === 'versus' && app.session.slots;
    this.slots = saved ? saved.map((s) => ({ ...s, anim: 0 })) : [0, 1, 2, 3].map((i) => this.blankSlot(i));
    if (saved) {
      // Drop humans whose device is gone; keep cursors where they were.
      for (const s of this.slots) if (s.type === 'human' && !app.game.input.devices[s.device]) Object.assign(s, this.blankSlot(s.i));
    }
    const n = this.roster.length;
    this.cols = Math.min(COLS, n);
    this.rows = Math.ceil(n / COLS);
    this.cells = n + 1; // + RANDOM
  }
  blankSlot(i) {
    return { i, type: 'off', device: null, char: null, pal: 0, level: this.app.game.settings.cpuLevel || 4, owner: -1, cursor: 0, target: i, anim: 0 };
  }
  enter(game) {
    game.audio.music('select');
    if (!this.slots.some((s) => s.type === 'human')) this.join(this.app.lastDevice || 'kb1');
    if (this.mode === 'training' && !this.slots.some((s) => s.type === 'cpu')) {
      const s = this.slots[1]; Object.assign(s, this.blankSlot(1), { type: 'cpu', owner: 0, level: 0, char: this.randomChar() });
    }
  }

  // ------------------------------------------------------------------ slots
  humans() { return this.slots.filter((s) => s.type === 'human'); }
  join(device) {
    if (this.slots.some((s) => s.type === 'human' && s.device === device)) return null;
    if (this.humans().length >= this.maxHumans) return null;
    // Take the first free slot (or a CPU slot nobody owns).
    const s = this.slots.find((q) => q.type === 'off') || this.slots.find((q) => q.type === 'cpu' && q.owner < 0);
    if (!s) return null;
    const prevCursor = s.cursor;
    Object.assign(s, this.blankSlot(s.i), { type: 'human', device, cursor: prevCursor || 0, target: s.i });
    this.app.game.audio.sfx('select');
    return s;
  }
  leave(s) {
    for (const q of this.slots) if (q.type === 'cpu' && q.owner === s.i) q.owner = -1;
    Object.assign(s, this.blankSlot(s.i));
    this.app.game.audio.sfx('back');
  }
  addCpu(owner) {
    const s = this.slots.find((q) => q.type === 'off');
    if (!s || this.mode !== 'versus') return null;
    Object.assign(s, this.blankSlot(s.i), { type: 'cpu', owner: owner ? owner.i : -1, level: this.app.game.settings.cpuLevel || 4, char: this.randomChar(), anim: 0 });
    s.random = true;
    this.app.game.audio.sfx('select');
    return s;
  }
  randomChar() { return this.app.game.roster.length ? -1 : null; }
  ownedCpus(h) { return this.slots.filter((q) => q.type === 'cpu' && q.owner === h.i); }

  setPick(target, cell) {
    const n = this.roster.length;
    if (cell >= n) { target.char = -1; target.pal = 0; target.anim = 0; this.app.game.audio.sfx('confirm'); return; }
    if (target.char === cell) target.pal = this.nextFreePal(cell, target, target.pal + 1);
    else { target.char = cell; target.pal = this.nextFreePal(cell, target, 0); }
    target.anim = 0;
    this.app.game.audio.sfx('confirm');
  }
  // First palette ≥ start not already used by another slot with the same fighter.
  nextFreePal(cell, me, start) {
    const ch = this.roster[cell];
    const np = ch ? ch.palettes.length : 1;
    for (let k = 0; k < np; k++) {
      const p = (start + k) % np;
      if (!this.slots.some((q) => q !== me && q.type !== 'off' && q.char === cell && q.pal === p)) return p;
    }
    return start % np;
  }

  active() { return this.slots.filter((s) => s.type !== 'off'); }
  ready() {
    const act = this.active();
    const need = this.mode === 'arcade' ? 1 : 2;
    if (act.length < need) return false;
    return act.every((s) => s.char !== null && s.char !== undefined) && this.humans().every((h) => h.target === h.i);
  }

  // ------------------------------------------------------------------ input
  cellRect(c) {
    const n = this.roster.length;
    const gw = this.cols * CELL + CELL * 0.6;
    const x0 = Math.round((VW - gw) / 2), y0 = 32;
    if (c >= n) return [x0 + this.cols * CELL + 4, y0, Math.round(CELL * 0.6) - 4, this.rows * CELL - 6];
    return [x0 + (c % COLS) * CELL, y0 + Math.floor(c / COLS) * CELL, PORT + 2, PORT + 2];
  }
  moveCursor(s, dx, dy) {
    const n = this.roster.length;
    let c = s.cursor;
    if (c >= n) { // on RANDOM
      if (dx < 0) c = Math.min(n - 1, this.cols - 1);
      s.cursor = c; return;
    }
    let col = c % COLS, row = Math.floor(c / COLS);
    if (dx) {
      col += dx;
      const rowLen = Math.min(COLS, n - row * COLS);
      if (col >= rowLen) { s.cursor = n; return; }
      if (col < 0) col = rowLen - 1;
    }
    if (dy) { row = wrapIdx(row + dy, this.rows); col = Math.min(col, Math.min(COLS, n - row * COLS) - 1); }
    s.cursor = row * COLS + col;
  }

  update(game) {
    this.t++;
    const inp = game.input;
    for (const s of this.slots) s.anim++;
    // Joining
    for (const id of inp.connectedDevices()) {
      const d = inp.devices[id];
      if ((d.menu.ok || d.menu.start) && !this.slots.some((s) => s.type === 'human' && s.device === id)) {
        if (this.mode === 'versus' || !this.humans().length) { this.join(id); d.menu.ok = false; d.menu.start = false; }
      }
    }
    // Start
    const startPressed = this.humans().some((h) => inp.devices[h.device] && inp.devices[h.device].menu.start);
    if (startPressed && this.ready()) { this.confirm(game); return; }

    for (const h of this.humans()) {
      const d = inp.devices[h.device];
      if (!d) continue;
      const m = d.menu;
      const tgt = this.slots[h.target];
      if (m.left) { this.moveCursor(h, -1, 0); game.audio.sfx('move'); }
      if (m.right) { this.moveCursor(h, 1, 0); game.audio.sfx('move'); }
      if (m.up) { this.moveCursor(h, 0, -1); game.audio.sfx('move'); }
      if (m.down) { this.moveCursor(h, 0, 1); game.audio.sfx('move'); }
      if (m.ok && !m.start) {
        this.setPick(tgt, h.cursor);
        if (tgt !== h) { h.target = h.i; }
        else if (this.mode === 'training') { const dummy = this.slots.find((q) => q.type === 'cpu'); if (dummy) h.target = dummy.i; }
      } else if (m.ok && m.start && !this.ready()) {
        this.setPick(tgt, h.cursor);
        if (tgt !== h) h.target = h.i;
      }
      if (m.back) {
        if (tgt !== h) { h.target = h.i; game.audio.sfx('back'); }
        else if (h.char !== null) { h.char = null; game.audio.sfx('back'); }
        else if (this.humans().length > 1) this.leave(h);
        else { this.goBack(game); return; }
      }
      if (m.alt) {
        const mine = this.ownedCpus(h);
        if (this.mode === 'versus' && this.slots.some((q) => q.type === 'off')) { const c = this.addCpu(h); if (c) h.target = c.i; }
        else if (mine.length) {
          const idx = mine.findIndex((q) => q.i === h.target);
          h.target = idx + 1 < mine.length ? mine[idx + 1].i : (idx === -1 ? mine[0].i : h.i);
          game.audio.sfx('move');
        }
      }
      if (m.alt2) {
        if (tgt.type === 'cpu') { tgt.level = this.mode === 'training' ? (tgt.level + 1) % 10 : (tgt.level % 9) + 1; game.audio.sfx('move'); }
        else if (tgt.char !== null && tgt.char >= 0) { tgt.pal = this.nextFreePal(tgt.char, tgt, tgt.pal + 1); tgt.anim = 0; game.audio.sfx('move'); }
      }
    }
    if (game.input.escape && !game.input.prevEscape && !this.humans().some((h) => h.device === 'kb1')) { this.goBack(game); return; }
    this.updatePointer(game);
  }

  // Mouse: picks for the first human (joining kb1 if needed).
  updatePointer(game) {
    const p = game.pointer;
    if (!p.used) return;
    let h = this.humans()[0];
    for (let c = 0; c < this.cells; c++) {
      const [x, y, w, hh] = this.cellRect(c);
      if (game.hover(x, y, w, hh) && p.moved && h && h.cursor !== c) { h.cursor = c; }
      if (game.clicked(x, y, w, hh)) {
        if (!h) h = this.join(game.input.touch && game.input.touch.active ? 'touch' : 'kb1');
        if (!h) return;
        h.cursor = c;
        const tgt = this.slots[h.target];
        this.setPick(tgt, c);
        if (tgt !== h) h.target = h.i;
        else if (this.mode === 'training') { const dummy = this.slots.find((q) => q.type === 'cpu'); if (dummy) h.target = dummy.i; }
        return;
      }
    }
    for (const s of this.slots) {
      const r = this.slotRect(s.i);
      // header: toggle OFF/CPU, or make it the target
      if (game.clicked(r.x, r.y, r.w, 14)) {
        if (s.type === 'off' && this.mode === 'versus') { const c = this.addCpu(h); if (c && h) h.target = c.i; }
        else if (s.type === 'cpu' && this.mode === 'versus') { if (h && h.target === s.i) h.target = h.i; Object.assign(s, this.blankSlot(s.i)); game.audio.sfx('back'); }
        return;
      }
      if (s.type === 'cpu') {
        if (game.clicked(r.x + 4, r.y + r.h - 16, 14, 12)) { s.level = this.mode === 'training' ? wrapIdx(s.level - 1, 10) : wrapIdx(s.level - 2, 9) + 1; game.audio.sfx('move'); return; }
        if (game.clicked(r.x + r.w - 18, r.y + r.h - 16, 14, 12)) { s.level = this.mode === 'training' ? (s.level + 1) % 10 : (s.level % 9) + 1; game.audio.sfx('move'); return; }
      }
      if (s.type !== 'off' && game.clicked(r.x, r.y + 14, r.w, r.h - 32)) {
        if (h && s.type === 'cpu') { h.target = h.target === s.i ? h.i : s.i; game.audio.sfx('move'); }
        else if (s.char !== null && s.char >= 0) { s.pal = this.nextFreePal(s.char, s, s.pal + 1); s.anim = 0; game.audio.sfx('move'); }
        return;
      }
    }
    if (this.ready() && game.clicked(VW / 2 - 120, 150, 240, 30)) this.confirm(game);
    if (game.clicked(4, 2, 60, 20)) this.goBack(game);
  }

  goBack(game) {
    game.audio.sfx('back');
    if (this.opts.onBack) this.opts.onBack(); else this.app.go('menu', { sel: this.mode });
  }

  // Resolve random picks and continue.
  confirm(game) {
    game.audio.sfx('confirm');
    const rng = () => Math.random();
    const chosen = this.active().map((s) => {
      let ch = s.char;
      let pal = s.pal;
      if (ch === -1) { ch = Math.floor(rng() * this.roster.length); pal = this.nextFreePal(ch, s, 0); }
      return {
        charId: this.roster[ch].id, palette: pal, slot: s.i,
        cpu: s.type === 'cpu' ? s.level : 0, device: s.type === 'human' ? s.device : null,
        name: s.type === 'cpu' ? 'CPU' : 'P' + (s.i + 1),
      };
    });
    if (this.mode === 'versus') this.app.session.slots = this.slots.map((s) => ({ ...s }));
    if (this.opts.onDone) { this.opts.onDone(chosen, this); return; }
    if (this.mode === 'training') {
      for (const p of chosen) if (p.cpu === 0 && !p.device) p.cpu = 0;
      this.app.go('stage', { players: chosen, training: true, back: () => this.app.go('training') });
    } else {
      this.app.go('stage', { players: chosen, back: () => this.app.go('versus') });
    }
  }

  // ------------------------------------------------------------------- draw
  slotRect(i) { const w = 150, gap = 8, x0 = (VW - (w * 4 + gap * 3)) / 2; return { x: Math.round(x0 + i * (w + gap)), y: 190, w, h: 146 }; }

  draw(game) {
    const ctx = logical(game);
    backdrop(ctx, this.t);
    const title = this.mode === 'arcade' ? 'ARCADE' : this.mode === 'training' ? 'TRAINING' : 'VERSUS';
    header(ctx, title, this.mode === 'versus' ? 'PRESS ' + hintKeys(game, 'kb1').ok + ' / A ON ANY DEVICE TO JOIN' : 'CHOOSE YOUR FIGHTER');
    drawText(ctx, '\x01', 70, 9, { color: UI.dim });

    const n = this.roster.length;
    const records = game.settings.records || {};
    // Grid
    for (let c = 0; c < this.cells; c++) {
      const [x, y, w, h] = this.cellRect(c);
      const hovering = this.humans().filter((q) => q.cursor === c);
      if (c >= n) {
        panel(ctx, x, y, w, h, { border: hovering.length ? '#ffffff' : UI.line, fill: '#20203a' });
        const q = '?';
        drawText(ctx, q, x + w / 2, y + h / 2 - 10, { scale: 3, align: 'center', color: UI.gold });
        drawText(ctx, 'RND', x + w / 2, y + h / 2 + 16, { align: 'center', color: UI.dim });
        continue;
      }
      const ch = this.roster[c];
      const taken = this.slots.filter((s) => s.type !== 'off' && s.char === c);
      const border = hovering.length ? SLOT_COLORS[hovering[0].i] : taken.length ? '#6a6a90' : UI.line;
      drawPortrait(ctx, ch, 0, x + 1, y + 1, PORT, { border });
      if (records[ch.id]) drawText(ctx, '\x06'.repeat(Math.min(4, records[ch.id])), x + 3, y + 2, { color: UI.gold, outline: '#10101a' });
      // name strip on hover
      if (hovering.length) {
        ctx.fillStyle = 'rgba(10,10,20,0.75)'; ctx.fillRect(x + 1, y + PORT - 9, PORT, 10);
        drawText(ctx, ch.name.toUpperCase(), x + 1 + PORT / 2, y + PORT - 8, { align: 'center', color: '#ffffff' });
      }
    }
    // Cursors (hand tokens)
    for (const h of this.humans()) {
      const [x, y, w] = this.cellRect(h.cursor);
      const bob = Math.round(Math.sin(this.t / 8 + h.i) * 1.5);
      const cx = x + w - 8 - h.i * 3, cy = y + 30 + bob + h.i * 4;
      const col = SLOT_COLORS[h.i];
      ctx.fillStyle = '#10101a'; ctx.fillRect(cx - 1, cy - 1, 18, 11);
      ctx.fillStyle = col; ctx.fillRect(cx, cy, 16, 9);
      drawText(ctx, 'P' + (h.i + 1), cx + 8, cy + 1, { align: 'center', color: '#10101a' });
      if (h.target !== h.i) drawText(ctx, '\x02' + (h.target + 1), cx + 20, cy + 1, { color: col, outline: '#10101a' });
    }

    // Info strip for the first human's hovered fighter.
    const h0 = this.humans()[0];
    const ic = h0 ? h0.cursor : -1;
    const iy = 146;
    if (this.ready()) {
      const pulse = 0.6 + 0.4 * Math.sin(this.t / 6);
      ctx.fillStyle = '#10101a'; ctx.fillRect(0, iy + 4, VW, 32);
      ctx.fillStyle = 'rgba(255,210,63,' + pulse.toFixed(2) + ')'; ctx.fillRect(0, iy + 5, VW, 30);
      drawText(ctx, 'READY TO FIGHT!', VW / 2, iy + 9, { scale: 2, align: 'center', color: '#10101a' });
      drawText(ctx, 'PRESS START / ENTER  (OR CLICK)', VW / 2, iy + 25, { align: 'center', color: '#3a2a08' });
    } else if (ic >= 0 && ic < n) {
      const ch = this.roster[ic];
      drawText(ctx, ch.name.toUpperCase(), 40, iy + 4, { scale: 2, color: '#ffffff', shadow: '#0b0b14' });
      const nw = textWidth(ch.name.toUpperCase()) * 2;
      drawText(ctx, (ch.title || '').toUpperCase(), 48 + nw, iy + 10, { color: UI.gold });
      drawWrapped(ctx, ch.blurb || '', 40, iy + 21, VW - 80, { color: UI.soft, lh: 9 });
      // difficulty pips
      const dif = ch.difficulty || 1;
      drawText(ctx, 'DIFFICULTY', VW - 110, iy + 5, { color: UI.dim });
      for (let k = 0; k < 3; k++) drawText(ctx, '\x06', VW - 52 + k * 8, iy + 5, { color: k < dif ? UI.gold : '#3a3a5c' });
    } else if (ic === n) {
      drawText(ctx, 'RANDOM', 40, iy + 8, { scale: 2, color: '#ffffff' });
      drawText(ctx, 'Let fate pick your fighter.', 40, iy + 26, { color: UI.soft });
    }

    // Player panels
    for (const s of this.slots) this.drawSlot(ctx, game, s);

    const hk = hintKeys(game, h0 ? h0.device : 'kb1');
    const hints = [[hk.ok, 'PICK/COLOUR'], [hk.back, 'BACK']];
    if (this.mode === 'versus') hints.push([hk.alt, 'ADD CPU']);
    hints.push([hk.alt2, this.mode === 'training' ? 'DUMMY LEVEL' : 'CPU LV / COLOUR']);
    hints.push([hk.start, 'FIGHT']);
    footer(ctx, hints);
  }

  drawSlot(ctx, game, s) {
    const r = this.slotRect(s.i);
    const col = SLOT_COLORS[s.i], dark = SLOT_DARK[s.i];
    const isTarget = this.humans().some((h) => h.target === s.i && h.i !== s.i);
    if (s.type === 'off') {
      panel(ctx, r.x, r.y, r.w, r.h, { fill: '#15152a', border: '#2a2a44' });
      ctx.fillStyle = '#1c1c34';
      for (let yy = r.y + 4; yy < r.y + r.h - 4; yy += 6) ctx.fillRect(r.x + 4, yy, r.w - 8, 2);
      drawText(ctx, 'P' + (s.i + 1), r.x + r.w / 2, r.y + 40, { scale: 3, align: 'center', color: '#2e2e4c' });
      if (this.mode === 'versus') {
        drawText(ctx, 'PRESS ' + hintKeys(game, 'kb1').ok + ' / A', r.x + r.w / 2, r.y + 80, { align: 'center', color: UI.dim });
        drawText(ctx, 'TO JOIN', r.x + r.w / 2, r.y + 91, { align: 'center', color: UI.dim });
        drawText(ctx, 'CLICK: ADD CPU', r.x + r.w / 2, r.y + 112, { align: 'center', color: '#5a5a78' });
      }
      return;
    }
    panel(ctx, r.x, r.y, r.w, r.h, { border: isTarget ? '#ffffff' : col, fill: '#1a1a30' });
    // header bar
    ctx.fillStyle = s.type === 'cpu' ? '#4a4a64' : col; ctx.fillRect(r.x, r.y, r.w, 14);
    const label = s.type === 'cpu' ? (this.mode === 'training' ? 'DUMMY' : 'CPU') : 'P' + (s.i + 1);
    drawText(ctx, label, r.x + 5, r.y + 4, { color: '#10101a' });
    const sub = s.type === 'human' ? (DEVICE_NAMES[s.device] || s.device.toUpperCase()) : 'P' + (s.i + 1);
    drawText(ctx, sub, r.x + r.w - 5, r.y + 4, { align: 'right', color: s.type === 'cpu' ? '#c8c8e0' : dark });
    // floor glow
    const fy = r.y + r.h - 30;
    const g = ctx.createRadialGradient(r.x + r.w / 2, fy, 2, r.x + r.w / 2, fy, 60);
    g.addColorStop(0, s.type === 'cpu' ? 'rgba(200,200,224,0.18)' : hexA(col, 0.3)); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(r.x, r.y + 14, r.w, r.h - 30);
    ctx.fillStyle = '#0e0e1c'; ctx.fillRect(r.x + 20, fy, r.w - 40, 2);

    if (s.char === null || s.char === undefined) {
      drawText(ctx, '?', r.x + r.w / 2, r.y + 44, { scale: 5, align: 'center', color: '#3a3a5c' });
      drawText(ctx, 'CHOOSE A FIGHTER', r.x + r.w / 2, fy + 6, { align: 'center', color: UI.dim });
    } else if (s.char === -1) {
      drawText(ctx, '?', r.x + r.w / 2, r.y + 40, { scale: 5, align: 'center', color: s.type === 'cpu' ? UI.soft : col });
      drawText(ctx, 'RANDOM', r.x + r.w / 2, fy + 6, { align: 'center', color: '#ffffff' });
    } else {
      const ch = this.roster[s.char];
      const anim = s.anim < 64 ? 'taunt' : 'idle';
      drawFighter(ctx, ch, s.pal, anim, s.anim, r.x + r.w / 2, fy, 2, s.i % 2 === 1);
      if (s.anim < 6) { ctx.fillStyle = 'rgba(255,255,255,' + (1 - s.anim / 6).toFixed(2) + ')'; ctx.fillRect(r.x, r.y + 14, r.w, r.h - 14); }
      drawText(ctx, ch.name.toUpperCase(), r.x + r.w / 2, fy + 5, { align: 'center', color: '#ffffff', outline: '#10101a' });
      // palette dots
      const np = ch.palettes.length;
      for (let k = 0; k < np; k++) {
        ctx.fillStyle = k === s.pal ? '#ffffff' : '#3a3a5c';
        ctx.fillRect(r.x + r.w / 2 - np * 4 + k * 8 + 1, fy + 16, 5, 3);
      }
    }
    if (s.type === 'cpu') {
      const lv = this.mode === 'training' && s.level === 0 ? 'STAND' : 'LV ' + s.level;
      ctx.fillStyle = '#10101a'; ctx.fillRect(r.x + 4, r.y + r.h - 16, r.w - 8, 12);
      drawText(ctx, '\x01', r.x + 8, r.y + r.h - 14, { color: UI.gold });
      drawText(ctx, '\x02', r.x + r.w - 12, r.y + r.h - 14, { color: UI.gold });
      drawText(ctx, lv, r.x + r.w / 2, r.y + r.h - 14, { align: 'center', color: '#ffffff' });
    }
    if (isTarget) {
      const owner = this.humans().find((h) => h.target === s.i);
      drawText(ctx, 'P' + (owner.i + 1) + ' CHOOSING', r.x + r.w / 2, r.y + 18, { align: 'center', color: SLOT_COLORS[owner.i], outline: '#10101a' });
    }
  }
}

function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
