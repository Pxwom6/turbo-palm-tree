// Front end: scene router with fades, title screen and main menu. The other
// screens live in their own modules and are reached through app.go(name, opts).

import {
  UI, VW, VH, drawText, panel, backdrop, header, footer, hintKeys, drawFighter, drawLogo,
  drawPortrait, drawStageBackdrop, drawWrapped, wrapIdx, clamp, SLOT_COLORS,
} from './widgets.js';
import { CharSelectScene } from './charselect.js';
import { StageSelectScene } from './stageselect.js';
import { ResultsScene } from './results.js';
import { OptionsScene, RulesScene, ControlsScene, SoundTestScene } from './options.js';
import { HowToScene } from './howto.js';
import { ArcadeScene } from './arcade.js';
import { MatchScene } from './match.js';

const FADE = 10;

export class App {
  constructor(game, q) {
    this.game = game;
    this.q = q;
    this.scene = null;
    this.next = null;
    this.fade = 0;          // 0..FADE (FADE = black)
    this.fadeDir = 0;
    this.t = 0;
    this.lastDevice = 'kb1';
    // Persistent versus session so returning to character select keeps picks.
    this.session = { slots: null, stageId: null };
  }

  // Switch screens with a short fade. `name` is a scene id or a scene object.
  go(name, opts = {}) {
    const sc = typeof name === 'string' ? this.make(name, opts) : name;
    if (!this.scene || opts.instant) { this.enterScene(sc); return; }
    this.next = sc; this.fadeDir = 1;
  }
  make(name, opts) {
    switch (name) {
      case 'title': return new TitleScene(this);
      case 'menu': return new MainMenuScene(this, opts);
      case 'versus': return new CharSelectScene(this, { mode: 'versus', ...opts });
      case 'training': return new CharSelectScene(this, { mode: 'training', ...opts });
      case 'arcade': return new CharSelectScene(this, {
        mode: 'arcade',
        onDone: (chosen) => this.go(new ArcadeScene(this, { player: chosen[0] })),
        onBack: () => this.go('menu', { sel: 'arcade' }),
      });
      case 'stage': return new StageSelectScene(this, opts);
      case 'results': return new ResultsScene(this, opts);
      case 'options': return new OptionsScene(this, opts);
      case 'rules': return new RulesScene(this, opts);
      case 'controls': return new ControlsScene(this, opts);
      case 'soundtest': return new SoundTestScene(this, opts);
      case 'howto': return new HowToScene(this, opts);
      default: throw new Error('unknown scene ' + name);
    }
  }
  enterScene(sc) {
    if (this.scene && this.scene.leave) this.scene.leave(this.game);
    this.scene = sc;
    if (sc.enter) sc.enter(this.game);
    const tp = this.game.input.touch;
    if (tp) tp.setVisible(sc instanceof MatchScene);
  }

  // Start a match. players: MatchScene players; then(result) is called when it ends.
  startMatch(params, then, onQuit) {
    const app = this;
    const ms = new MatchScene({
      rules: { ...this.game.settings.rules },
      seed: (Date.now() % 100000) + 1,
      ...params,
      onEnd: (result) => then(result),
      onQuit: () => (onQuit ? onQuit() : app.go('menu')),
    });
    this.go(ms);
  }

  // Remember which device is driving the menus (for joining char select).
  noteDevice() {
    const tp = this.game.input.touch;
    if (this.game.pointer.click && tp && tp.active) { this.lastDevice = 'touch'; return; }
    for (const [id, d] of Object.entries(this.game.input.devices)) {
      if (d.menu.ok || d.menu.start) { this.lastDevice = id; return; }
    }
  }

  update(game) {
    this.t++;
    if (this.fadeDir > 0) {
      if (++this.fade >= FADE) { this.enterScene(this.next); this.next = null; this.fadeDir = -1; }
      return;
    }
    if (this.fadeDir < 0) { if (--this.fade <= 0) { this.fade = 0; this.fadeDir = 0; } }
    this.noteDevice();
    if (this.scene) this.scene.update(game);
  }

  draw(game) {
    if (this.scene) this.scene.draw(game);
    if (this.fade > 0) {
      const ctx = game.ctx, k = game.renderer.k;
      ctx.setTransform(k, 0, 0, k, 0, 0);
      ctx.fillStyle = 'rgba(7,7,13,' + (this.fade / FADE).toFixed(3) + ')';
      ctx.fillRect(0, 0, VW, VH);
    }
  }
}

export function startApp(game, q) {
  const app = new App(game, q);
  game.app = app;
  game.setScene(app);
  const start = q.get('screen');
  app.go(start || 'title', { instant: true });
  return app;
}

// Logical-pixel transform helper.
export function logical(game) {
  const k = game.renderer.k;
  game.ctx.setTransform(k, 0, 0, k, 0, 0);
  game.ctx.imageSmoothingEnabled = false;
  return game.ctx;
}

// ---------------------------------------------------------------------------
// Title

class TitleScene {
  constructor(app) {
    this.app = app; this.t = 0;
    this.stage = app.game.stages.find((s) => s.id === 'plaza') || app.game.stages[0];
    this.roster = app.game.roster;
  }
  enter(game) { game.audio.music('title'); }
  update(game) {
    this.t++;
    const m = game.input.menu();
    if (this.t > 20 && (m.ok || m.start || game.input.anyPressed || game.pointer.click)) {
      game.audio.sfx('confirm');
      this.app.go('menu');
    }
  }
  draw(game) {
    const ctx = logical(game);
    const t = this.t;
    if (this.stage) {
      const cam = { x: Math.sin(t / 900) * 120, y: -90 + Math.sin(t / 700) * 12, zoom: 1.05 };
      drawStageBackdrop(ctx, this.stage, cam, t);
    } else backdrop(ctx, t);
    // Darken towards the top for the logo, and the bottom for the parade.
    const g = ctx.createLinearGradient(0, 0, 0, VH);
    g.addColorStop(0, 'rgba(8,8,24,0.75)'); g.addColorStop(0.45, 'rgba(8,8,24,0.15)'); g.addColorStop(1, 'rgba(8,8,24,0.65)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);

    // Logo drops in with a bounce.
    const drop = t < 40 ? Math.round(Math.pow(1 - t / 40, 2) * -120) : Math.round(Math.sin((t - 40) / 30) * 2);
    drawLogo(ctx, VW / 2, 40 + drop, 1);
    drawText(ctx, 'A PLATFORM FIGHTER', VW / 2, 124, { align: 'center', color: '#ffe9a8', outline: '#1b1120', alpha: clamp((t - 30) / 30, 0, 1) });

    // Roster parade along the bottom.
    const n = this.roster.length;
    if (n) {
      const gap = 74, span = n * gap;
      for (let i = 0; i < n; i++) {
        const x = ((i * gap + t * 0.9) % span) - 40;
        if (x < -60 || x > VW + 60) continue;
        drawFighter(ctx, this.roster[i], 0, 'run', t + i * 7, x, 322, 1, false);
      }
    }
    if (t > 50 && Math.floor(t / 30) % 2 === 0) {
      drawText(ctx, 'PRESS START', VW / 2, 214, { scale: 2, align: 'center', color: '#ffffff', outline: '#1b1120' });
    }
    drawText(ctx, 'KEYBOARD, GAMEPAD OR MOUSE', VW / 2, 236, { align: 'center', color: '#c8c8e0', outline: '#1b1120', alpha: clamp((t - 50) / 30, 0, 1) });
    drawText(ctx, 'V1.0', VW - 6, VH - 12, { align: 'right', color: '#8a8aa0', outline: '#1b1120' });
  }
}

// ---------------------------------------------------------------------------
// Main menu

const MENU_ITEMS = [
  { id: 'versus', label: 'VERSUS', color: '#ff4d5a', desc: 'Fight it out with up to four players. Mix humans and CPUs, pick a stage, set your own rules.' },
  { id: 'arcade', label: 'ARCADE', color: '#ffd23f', desc: 'Pick a fighter and climb a ladder of seven battles, ending with a giant. Clear it on every difficulty to earn stars.' },
  { id: 'training', label: 'TRAINING', color: '#4ee07a', desc: 'A quiet stage, a patient dummy and no stocks to lose. Learn combos with hitboxes and damage readouts on.' },
  { id: 'howto', label: 'HOW TO PLAY', color: '#7fe3ff', desc: 'Controls, the rules of launching and recovering, defence, and a guide to every fighter.' },
  { id: 'rules', label: 'RULES', color: '#c58bff', desc: 'Stocks, time limit, stage hazards and default CPU strength.' },
  { id: 'options', label: 'OPTIONS', color: '#4d9bff', desc: 'Volume, screen shake, controls, tap-jump and the sound test.' },
];

class MainMenuScene {
  constructor(app, opts) {
    this.app = app; this.t = 0;
    this.sel = Math.max(0, MENU_ITEMS.findIndex((m) => m.id === opts.sel));
    this.showIdx = 0; this.showT = 0;
    this.roster = app.game.roster;
    this.stage = app.game.stages[(Math.random() * app.game.stages.length) | 0];
  }
  enter(game) { game.audio.music('menu'); }
  update(game) {
    this.t++; this.showT++;
    const m = game.input.menu();
    if (m.up) { this.sel = wrapIdx(this.sel - 1, MENU_ITEMS.length); game.audio.sfx('move'); }
    if (m.down) { this.sel = wrapIdx(this.sel + 1, MENU_ITEMS.length); game.audio.sfx('move'); }
    let pick = m.ok || m.start;
    MENU_ITEMS.forEach((it, i) => {
      const [x, y, w, h] = this.itemRect(i);
      if (game.pointer.moved && game.hover(x, y, w, h) && this.sel !== i) { this.sel = i; game.audio.sfx('move'); }
      if (game.clicked(x, y, w, h)) { this.sel = i; pick = true; }
    });
    if (pick) {
      const it = MENU_ITEMS[this.sel];
      game.audio.sfx('confirm');
      this.app.go(it.id, { from: 'menu' });
      return;
    }
    if (m.back || (game.input.escape && !game.input.prevEscape)) { game.audio.sfx('back'); this.app.go('title'); }
    if (this.showT > 200) { this.showT = 0; this.showIdx = (this.showIdx + 1) % Math.max(1, this.roster.length); }
  }
  itemRect(i) { return [28, 58 + i * 40, 230, 32]; }
  draw(game) {
    const ctx = logical(game);
    const t = this.t;
    if (this.stage) {
      drawStageBackdrop(ctx, this.stage, { x: Math.sin(t / 800) * 140, y: -70, zoom: 1 }, t);
      ctx.fillStyle = 'rgba(10,10,24,0.62)'; ctx.fillRect(0, 0, VW, VH);
    } else backdrop(ctx, t);
    header(ctx, 'MAIN MENU', 'SKYBREAK');
    // Buttons
    MENU_ITEMS.forEach((it, i) => {
      const [x, y, w, h] = this.itemRect(i);
      const sel = i === this.sel;
      const slide = sel ? 10 : 0;
      panel(ctx, x + slide, y, w, h, { border: sel ? it.color : UI.line, fill: sel ? '#262642' : UI.panel });
      ctx.fillStyle = it.color; ctx.fillRect(x + slide, y, 5, h);
      drawText(ctx, it.label, x + slide + 16, y + 9, { scale: 2, color: sel ? '#ffffff' : UI.soft, shadow: '#0b0b14' });
      if (sel) drawText(ctx, '\x02', x + slide + w - 14, y + 12, { color: it.color });
    });
    // Info panel with a showcase fighter.
    const it = MENU_ITEMS[this.sel];
    const px = 300, py = 58, pw = 312, ph = 234;
    panel(ctx, px, py, pw, ph, { border: it.color });
    drawText(ctx, it.label, px + 12, py + 10, { scale: 2, color: it.color, shadow: '#0b0b14' });
    drawWrapped(ctx, it.desc, px + 12, py + 34, pw - 24, { color: UI.soft, lh: 11 });
    const ch = this.roster[this.showIdx];
    if (ch) {
      // floor + fighter
      ctx.fillStyle = '#121222'; ctx.fillRect(px + 8, py + 200, pw - 16, 26);
      ctx.fillStyle = it.color; ctx.globalAlpha = 0.35; ctx.fillRect(px + 8, py + 200, pw - 16, 1); ctx.globalAlpha = 1;
      const anim = this.showT < 70 ? 'taunt' : 'idle';
      drawFighter(ctx, ch, this.showIdx % ch.palettes.length, anim, this.showT, px + pw / 2 + 40, py + 202, 2);
      drawPortrait(ctx, ch, 0, px + 14, py + 160, 32);
      drawText(ctx, ch.name.toUpperCase(), px + 52, py + 164, { color: '#ffffff' });
      drawText(ctx, (ch.title || '').toUpperCase(), px + 52, py + 176, { color: UI.dim });
    }
    const hk = hintKeys(game, this.app.lastDevice);
    footer(ctx, [[hk.ok, 'SELECT'], [hk.back, 'BACK'], ['\x03\x04', 'MOVE']]);
  }
}

export { SLOT_COLORS };
