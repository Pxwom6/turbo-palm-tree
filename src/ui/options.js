// Options, Rules, Controls (key rebinding) and Sound Test screens.

import {
  UI, VW, VH, drawText, panel, backdrop, header, footer, hintKeys, wrapIdx, clamp, drawWrapped,
} from './widgets.js';
import { DEFAULT_KEYS, ACTIONS, keyName } from '../core/input.js';
import { logical } from './app.js';

// A list of rows: { label, value(): string, left(), right(), ok(), desc }
class SettingsList {
  constructor(app, title, rows, opts = {}) {
    this.app = app; this.title = title; this.rows = rows; this.sel = 0; this.t = 0; this.opts = opts;
  }
  enter(game) { if (this.opts.music !== false) game.audio.music('menu'); }
  rowRect(i) { return [120, 40 + i * 22, 400, 18]; }
  update(game) {
    this.t++;
    if (this.capturing) return;
    const m = game.input.menu();
    const n = this.rows.length;
    if (m.up) { this.sel = wrapIdx(this.sel - 1, n); game.audio.sfx('move'); }
    if (m.down) { this.sel = wrapIdx(this.sel + 1, n); game.audio.sfx('move'); }
    const row = this.rows[this.sel];
    if (m.left && row.left) { row.left(); game.audio.sfx('move'); game.save(); }
    if (m.right && row.right) { row.right(); game.audio.sfx('move'); game.save(); }
    if ((m.ok || m.start) && (row.ok || row.right)) { game.audio.sfx('confirm'); (row.ok || row.right)(); game.save(); }
    this.rows.forEach((r, i) => {
      const [x, y, w, h] = this.rowRect(i);
      if (game.pointer.moved && game.hover(x, y, w, h)) this.sel = i;
      if (game.clicked(x, y, w, h)) {
        this.sel = i;
        const onLeftHalf = game.pointer.x < x + w - 90;
        if (r.ok) r.ok(); else if (onLeftHalf && r.left) r.left(); else if (r.right) r.right();
        game.audio.sfx('confirm'); game.save();
      }
    });
    if (m.back || (game.input.escape && !game.input.prevEscape) || game.clicked(4, 2, 60, 20)) { game.audio.sfx('back'); this.back(); }
  }
  back() { if (this.opts.back) this.opts.back(); else this.app.go('menu', { sel: this.opts.menuSel }); }
  draw(game) {
    const ctx = logical(game);
    backdrop(ctx, this.t, this.opts.bg);
    header(ctx, this.title, this.opts.sub || '');
    drawText(ctx, '\x01', 70, 9, { color: UI.dim });
    this.rows.forEach((r, i) => {
      const [x, y, w, h] = this.rowRect(i);
      const sel = i === this.sel;
      if (r.gap) return;
      panel(ctx, x, y, w, h, { border: sel ? UI.gold : UI.line, fill: sel ? '#2a2a46' : UI.panel, shadow: false });
      drawText(ctx, r.label, x + 10, y + 5, { color: sel ? '#ffffff' : UI.soft });
      if (r.value) {
        const v = r.value();
        const vx = x + w - 50;
        if (r.left) drawText(ctx, '\x01', vx - 40, y + 5, { color: sel ? UI.gold : UI.dim });
        if (r.right) drawText(ctx, '\x02', vx + 40, y + 5, { color: sel ? UI.gold : UI.dim });
        drawText(ctx, v, vx, y + 5, { align: 'center', color: sel ? UI.gold : '#ffffff' });
        if (r.bar !== undefined) {
          const b = r.bar();
          ctx.fillStyle = '#10101a'; ctx.fillRect(x + w - 180, y + 7, 92, 4);
          ctx.fillStyle = sel ? UI.gold : '#6a6a90'; ctx.fillRect(x + w - 180, y + 7, Math.round(92 * b), 4);
        }
      } else if (r.ok) drawText(ctx, '\x02', x + w - 12, y + 5, { color: sel ? UI.gold : UI.dim });
    });
    const d = this.rows[this.sel] && this.rows[this.sel].desc;
    if (d) { panel(ctx, 120, VH - 52, 400, 26, { shadow: false }); drawWrapped(ctx, d, 128, VH - 48, 384, { color: UI.soft }); }
    if (this.extraDraw) this.extraDraw(ctx, game);
    const hk = hintKeys(game, this.app.lastDevice);
    footer(ctx, [[hk.ok, 'SELECT'], ['\x01\x02', 'CHANGE'], [hk.back, 'BACK']]);
  }
}

const onOff = (v) => (v ? 'ON' : 'OFF');

export class OptionsScene extends SettingsList {
  constructor(app) {
    const s = app.game.settings, g = app.game;
    const vol = (k) => ({
      value: () => Math.round(s[k] * 10) + '', bar: () => s[k],
      left: () => { s[k] = clamp(Math.round(s[k] * 10 - 1) / 10, 0, 1); g.audio.setVolumes(); if (k === 'sfx') g.audio.sfx('hitM'); },
      right: () => { s[k] = clamp(Math.round(s[k] * 10 + 1) / 10, 0, 1); g.audio.setVolumes(); if (k === 'sfx') g.audio.sfx('hitM'); },
    });
    super(app, 'OPTIONS', [
      { label: 'MUSIC VOLUME', ...vol('music'), desc: 'Volume of the soundtrack.' },
      { label: 'EFFECTS VOLUME', ...vol('sfx'), desc: 'Volume of hits, swings and menu sounds.' },
      { label: 'SCREEN SHAKE', value: () => onOff(s.shake !== false), left: () => { s.shake = !(s.shake !== false); }, right: () => { s.shake = !(s.shake !== false); }, desc: 'Camera shake on heavy hits and KOs.' },
      { label: 'SHOW HITBOXES', value: () => onOff(!!s.hitboxes), left: () => { s.hitboxes = !s.hitboxes; }, right: () => { s.hitboxes = !s.hitboxes; }, desc: 'Draw attack and body hitboxes during matches (also in the pause menu).' },
      { label: 'TAP JUMP (WASD)', value: () => onOff(s.tapJump.kb1), left: () => { s.tapJump.kb1 = !s.tapJump.kb1; }, right: () => { s.tapJump.kb1 = !s.tapJump.kb1; }, desc: 'Jump by pressing UP as well as the jump key (left keyboard layout).' },
      { label: 'TAP JUMP (ARROWS)', value: () => onOff(s.tapJump.kb2), left: () => { s.tapJump.kb2 = !s.tapJump.kb2; }, right: () => { s.tapJump.kb2 = !s.tapJump.kb2; }, desc: 'Jump by pressing UP as well as the jump key (arrow-key layout).' },
      { label: 'CONTROLS: KEYS WASD', ok: () => app.go('controls', { device: 'kb1' }), desc: 'Rebind the left-hand keyboard layout (player one by default).' },
      { label: 'CONTROLS: KEYS ARROWS', ok: () => app.go('controls', { device: 'kb2' }), desc: 'Rebind the arrow-key keyboard layout (a second player on the same keyboard).' },
      { label: 'SOUND TEST', ok: () => app.go('soundtest'), desc: 'Listen to every track and sound effect.' },
      { label: 'RESET ARCADE RECORDS', ok: () => { s.records = {}; s.stats = {}; g.audio.sfx('back'); }, desc: 'Forget arcade clears and play counts.' },
    ], { menuSel: 'options' });
  }
}

export class RulesScene extends SettingsList {
  constructor(app) {
    const s = app.game.settings, r = s.rules;
    const TIMES = [0, 2, 3, 4, 5, 7, 10];
    super(app, 'RULES', [
      { label: 'STOCKS', value: () => String(r.stocks), left: () => { r.stocks = wrapIdx(r.stocks - 2, 9) + 1; }, right: () => { r.stocks = (r.stocks % 9) + 1; }, desc: 'Lives per player. Lose them all and you are out.' },
      { label: 'TIME LIMIT', desc: 'When time runs out, most stocks wins; ties go to the lower damage.' },
      { label: 'STAGE HAZARDS', value: () => onOff(r.hazards), left: () => { r.hazards = !r.hazards; }, right: () => { r.hazards = !r.hazards; }, desc: 'Lava spouts, falling icicles, runaway carts and friends.' },
      { label: 'DEFAULT CPU LEVEL', value: () => String(s.cpuLevel || 4), left: () => { s.cpuLevel = wrapIdx((s.cpuLevel || 4) - 2, 9) + 1; }, right: () => { s.cpuLevel = ((s.cpuLevel || 4) % 9) + 1; }, desc: 'Strength of newly added CPU players (1 = gentle, 9 = merciless).' },
    ], { menuSel: 'rules' });
    // The engine takes rules.time in seconds; show minutes.
    const row = this.rows[1];
    row.value = () => (r.time ? Math.round(r.time / 60) + ' MIN' : 'NONE');
    const step = (d) => { const i = TIMES.indexOf(Math.round(r.time / 60)); r.time = TIMES[wrapIdx((i < 0 ? 0 : i) + d, TIMES.length)] * 60; };
    row.left = () => step(-1); row.right = () => step(1);
  }
}

const ACTION_LABELS = { left: 'LEFT', right: 'RIGHT', up: 'UP', down: 'DOWN', attack: 'ATTACK', special: 'SPECIAL', strong: 'STRONG ATTACK', jump: 'JUMP', shield: 'SHIELD / DODGE', grab: 'GRAB', taunt: 'TAUNT' };

export class ControlsScene extends SettingsList {
  constructor(app, opts) {
    const g = app.game, s = g.settings, id = opts.device || 'kb1';
    const keys = () => { if (!s.keys) s.keys = {}; if (!s.keys[id]) s.keys[id] = structuredClone(DEFAULT_KEYS[id]); return s.keys[id]; };
    const rows = ACTIONS.map((a) => ({
      label: ACTION_LABELS[a],
      value: () => (keys()[a] || []).map(keyName).join(' / ') || '-',
      ok: () => this.capture(a),
    }));
    rows.push({ label: 'RESET TO DEFAULTS', ok: () => { if (s.keys) delete s.keys[id]; g.audio.sfx('back'); } });
    super(app, 'CONTROLS', rows, { back: () => app.go('options'), sub: id === 'kb1' ? 'KEYS WASD' : 'KEYS ARROWS' });
    this.device = id; this.keys = keys;
  }
  rowRect(i) { return [100, 32 + i * 21, 440, 17]; }
  capture(action) {
    const g = this.app.game;
    this.capturing = action;
    g.input.capture = (code) => {
      this.capturing = null;
      if (code === 'Escape') return;
      const k = this.keys();
      // Remove the key from any other action of this layout, then bind it first.
      for (const a of ACTIONS) k[a] = (k[a] || []).filter((c) => c !== code);
      k[action] = [code, ...(k[action] || [])].slice(0, 2);
      g.save(); g.audio.sfx('confirm');
    };
  }
  update(game) {
    if (this.capturing) { this.t++; return; }
    super.update(game);
  }
  extraDraw(ctx) {
    if (!this.capturing) return;
    ctx.fillStyle = 'rgba(8,8,16,0.7)'; ctx.fillRect(0, 0, VW, VH);
    panel(ctx, VW / 2 - 130, VH / 2 - 30, 260, 60, { border: UI.gold });
    drawText(ctx, 'PRESS A KEY FOR', VW / 2, VH / 2 - 20, { align: 'center', color: UI.soft });
    drawText(ctx, ACTION_LABELS[this.capturing], VW / 2, VH / 2 - 6, { scale: 2, align: 'center', color: UI.gold });
    drawText(ctx, 'ESC TO CANCEL', VW / 2, VH / 2 + 16, { align: 'center', color: UI.dim });
  }
}

export class SoundTestScene extends SettingsList {
  constructor(app) {
    super(app, 'SOUND TEST', [{ label: 'LOADING...' }], { back: () => { app.game.audio.music('menu'); app.go('options'); }, music: false });
    this.track = 0; this.sfx = 0;
    import('../audio/audio.js').then((mod) => {
      const tracks = mod.TRACKS || [];
      const sfx = mod.SFX_NAMES || ['hitS', 'hitM', 'hitL', 'ko'];
      const g = app.game;
      this.rows = [
        { label: 'MUSIC', value: () => (tracks[this.track] ? (tracks[this.track].title || tracks[this.track].id).toUpperCase() : '-'),
          left: () => { this.track = wrapIdx(this.track - 1, tracks.length); }, right: () => { this.track = wrapIdx(this.track + 1, tracks.length); },
          ok: () => tracks[this.track] && g.audio.music(tracks[this.track].id), desc: 'LEFT/RIGHT to choose, OK to play.' },
        { label: 'STOP MUSIC', ok: () => g.audio.music(null) },
        { label: 'SOUND EFFECT', value: () => String(sfx[this.sfx] || '-').toUpperCase(),
          left: () => { this.sfx = wrapIdx(this.sfx - 1, sfx.length); g.audio.sfx(sfx[this.sfx]); }, right: () => { this.sfx = wrapIdx(this.sfx + 1, sfx.length); g.audio.sfx(sfx[this.sfx]); },
          ok: () => g.audio.sfx(sfx[this.sfx]), desc: 'LEFT/RIGHT to step through effects.' },
      ];
    }).catch(() => {});
  }
}
