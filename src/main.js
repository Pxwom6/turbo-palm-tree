// Boot, main loop and scene management.

import { Input } from './core/input.js';
import { loadSettings, saveSettings } from './core/settings.js';
import { Renderer, VW, VH } from './gfx/renderer.js';
import { AudioEngine } from './audio/audio.js';
import { loadRoster, ROSTER_IDS, allCharacters } from './chars/index.js';
import { loadStages, STAGE_IDS, allStages } from './stages/index.js';
import { MatchScene } from './ui/match.js';
import { drawText } from './gfx/text.js';

class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.settings = loadSettings();
    this.input = new Input(this.settings);
    this.renderer = new Renderer(canvas);
    this.ctx = this.renderer.ctx;
    this.audio = new AudioEngine(this.settings);
    this.scene = null;
    this.frame = 0;
    this.acc = 0; this.last = 0;
    this.errors = [];
    window.addEventListener('resize', () => this.renderer.resize());
    const unlock = () => this.audio.resume();
    window.addEventListener('keydown', unlock); window.addEventListener('pointerdown', unlock);
    window.addEventListener('gamepadconnected', unlock);
    // Pointer (mouse / touch) in logical 640x360 coordinates, for menus.
    this.pointer = { x: -1, y: -1, down: false, click: false, moved: false, used: false, _click: false, _moved: false };
    const toLogical = (e) => {
      const r = canvas.getBoundingClientRect();
      this.pointer.x = ((e.clientX - r.left) / r.width) * VW;
      this.pointer.y = ((e.clientY - r.top) / r.height) * VH;
    };
    canvas.addEventListener('pointermove', (e) => { toLogical(e); this.pointer._moved = true; this.pointer.used = true; });
    canvas.addEventListener('pointerdown', (e) => { toLogical(e); this.pointer.down = true; this.pointer._click = true; this.pointer.used = true; canvas.focus(); });
    window.addEventListener('pointerup', () => { this.pointer.down = false; });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  // Pointer helpers for menus (logical coordinates).
  hover(x, y, w, h) { const p = this.pointer; return p.used && p.x >= x && p.x < x + w && p.y >= y && p.y < y + h; }
  clicked(x, y, w, h) { return this.pointer.click && this.hover(x, y, w, h); }
  save() { saveSettings(this.settings); }
  setScene(scene) {
    if (this.scene && this.scene.leave) this.scene.leave(this);
    this.scene = scene;
    if (scene.enter) scene.enter(this);
  }
  tick() {
    this.frame++;
    this.input.poll();
    this.pointer.click = this.pointer._click; this.pointer._click = false;
    this.pointer.moved = this.pointer._moved; this.pointer._moved = false;
    if (this.scene) this.scene.update(this);
    this.audio.update();
  }
  draw() {
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.imageSmoothingEnabled = false;
    if (this.scene) this.scene.draw(this);
  }
  run() {
    const STEP = 1000 / 60;
    const loop = (now) => {
      if (!this.last) this.last = now;
      this.acc += Math.min(100, now - this.last);
      this.last = now;
      let n = 0;
      while (this.acc >= STEP && n < 4) { this.tick(); this.acc -= STEP; n++; }
      if (n === 4) this.acc = 0;
      this.draw();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
}

async function boot() {
  const canvas = document.getElementById('game');
  const game = new Game(canvas);
  window.__game = game;
  window.__errors = game.errors;
  window.addEventListener('error', (e) => game.errors.push(String(e.message)));
  window.addEventListener('unhandledrejection', (e) => game.errors.push(String(e.reason && e.reason.message || e.reason)));

  const q = new URLSearchParams(location.search);
  // Loading splash
  const ctx = game.ctx, k = game.renderer.k;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.fillStyle = '#0b0b14'; ctx.fillRect(0, 0, VW, VH);
  drawText(ctx, 'SKYBREAK', VW / 2, VH / 2 - 14, { scale: 3, align: 'center', color: '#ffd23f' });
  drawText(ctx, 'LOADING...', VW / 2, VH / 2 + 20, { align: 'center', color: '#8a8aa0' });

  if (q.get('debug') === 'match') {
    // Developer entry: ?debug=match&chars=brann,brann&stage=plaza&cpu=5,5&t=300&hit=1&pal=0,1&seed=3
    const ids = (q.get('chars') || 'brann,brann').split(',');
    const stageId = q.get('stage') || 'plaza';
    await loadRoster([...new Set(ids)]);
    await loadStages([stageId]);
    const cpu = (q.get('cpu') || '5,5,5,5').split(',').map(Number);
    const pal = (q.get('pal') || '').split(',').map((v) => (v === '' ? null : Number(v)));
    const players = ids.map((id, i) => ({
      charId: id, palette: pal[i] !== null && pal[i] !== undefined && !Number.isNaN(pal[i]) ? pal[i] : ids.indexOf(id) === i ? 0 : ids.slice(0, i).filter((x) => x === id).length,
      cpu: cpu[i] === undefined ? 5 : cpu[i], device: cpu[i] === 0 ? (i === 0 ? 'kb1' : 'kb2') : null, slot: i,
    }));
    game.setScene(new MatchScene({
      players, stageId, seed: Number(q.get('seed') || 5),
      rules: { stocks: Number(q.get('stocks') || 3), time: Number(q.get('time') || 0), hazards: q.get('hazards') !== '0' },
      fastForward: Number(q.get('t') || 0), hitboxes: q.get('hit') === '1', training: q.get('training') === '1',
      onEnd: () => {}, onQuit: () => {},
    }));
    if (q.get('freeze') === '1') {
      // Advance until the world exists, draw once, then stop.
      const wait = () => { game.tick(); game.draw(); if (game.scene.phase === 'fight') { game.draw(); window.__ready = true; } else setTimeout(wait, 0); };
      wait();
      return;
    }
    game.run();
    window.__ready = true;
    return;
  }

  await Promise.all([loadRoster(ROSTER_IDS), loadStages(STAGE_IDS)]);
  game.roster = allCharacters(); game.stages = allStages();
  const { startApp } = await import('./ui/app.js');
  startApp(game, q);
  game.run();
  window.__ready = true;
}

boot().catch((e) => { console.error(e); (window.__errors = window.__errors || []).push(String(e && e.stack || e)); });
