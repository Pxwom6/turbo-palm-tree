// Match renderer: camera, stage layers, fighters, projectiles, particles, HUD.
// Everything is drawn from baked pixel sprites with smoothing off; world
// coordinates are snapped so all art shares one pixel grid at any zoom.

import { toCanvas, bakeCharacterSteps, getBakedCharacter, getFxSprite, bakeSpriteCanvas } from './bake.js';
import { makeArtKit } from './stageart.js';
import { layerPlacement } from './stagelayers.js';
import { FX_RECIPES, SLOT_COLORS, SLOT_DARK, ELEMENT_COLORS } from './fxlib.js';
import { drawText } from './text.js';
import { jointsAt } from './rig.js';
import { C } from '../engine/constants.js';

export const VW = 640, VH = 360;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

// Stage art is big (several megapixels of canvases per stage), so only the
// two most recently used stages stay in memory.
const stageArtCache = new Map();
const STAGE_ART_KEEP = 2;

// Build a stage's art: run its art() and turn every pixel buffer into a canvas.
// The pixel buffers themselves are dropped afterwards to halve the memory.
export function buildStageArt(def) {
  const art = def.art ? def.art(makeArtKit(def.seed || 7)) : { bg: '#182038', layers: [] };
  for (const L of art.layers) {
    if (L.frames) { L.canvases = L.frames.map(toCanvas); L.frames = null; }
    else { L.canvas = toCanvas(L.buf); L.buf = null; }
  }
  // Named sprites the stage's draw() hook can place freely.
  art.spriteCanvases = {};
  for (const [name, sp] of Object.entries(art.sprites || {})) {
    const frames = sp.frames || [sp];
    art.spriteCanvases[name] = { canvases: frames.map(toCanvas), fps: sp.fps || 8, w: frames[0].w, h: frames[0].h };
  }
  art.sprites = null;
  return art;
}

// Release the canvases of a stage's art right away (don't wait for the GC).
export function disposeStageArt(art) {
  if (!art) return;
  const kill = (c) => { if (c) { c.width = 0; c.height = 0; } };
  for (const L of art.layers) { kill(L.canvas); (L.canvases || []).forEach(kill); L.canvas = null; L.canvases = null; }
  for (const sp of Object.values(art.spriteCanvases || {})) sp.canvases.forEach(kill);
  art.layers = []; art.spriteCanvases = {};
}

export function getStageArt(def) {
  let a = stageArtCache.get(def.id);
  if (a) { stageArtCache.delete(def.id); stageArtCache.set(def.id, a); return a; }
  a = buildStageArt(def);
  stageArtCache.set(def.id, a);
  while (stageArtCache.size > STAGE_ART_KEEP) {
    const oldest = stageArtCache.keys().next().value;
    disposeStageArt(stageArtCache.get(oldest));
    stageArtCache.delete(oldest);
  }
  return a;
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.k = 2;                       // device pixels per logical pixel
    this.cam = { x: 0, y: -60, zoom: 1 };
    this.particles = [];
    this.ambient = [];
    this.blasts = [];
    this.popups = [];
    this.shake = 0; this.shakeX = 0; this.shakeY = 0;
    this.frame = 0;
    this.seed = 1234567;
    this.opts = { hitboxes: false, shake: true, hud: true };
    this.scratch = document.createElement('canvas');
    this.scratch.width = 128; this.scratch.height = 128;
    this.sctx = this.scratch.getContext('2d');
    this.hudShake = [0, 0, 0, 0];
    this.shieldSprites = {};
    this.resize();
  }

  rnd = () => {
    this.seed = (this.seed * 1664525 + 1013904223) >>> 0;
    return this.seed / 4294967296;
  };

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const availW = this.canvas.clientWidth || window.innerWidth, availH = this.canvas.clientHeight || window.innerHeight;
    const k = clamp(Math.ceil(Math.min(availW * dpr / VW, availH * dpr / VH)), 2, 4);
    if (k !== this.k || this.canvas.width !== VW * k) {
      this.k = k;
      this.canvas.width = VW * k; this.canvas.height = VH * k;
    }
    this.ctx.imageSmoothingEnabled = false;
  }

  // Prepare for a new match.
  begin(world) {
    this.particles.length = 0; this.ambient.length = 0; this.blasts.length = 0; this.popups.length = 0;
    this.art = getStageArt(world.stage.def);
    const c = world.stage.camera;
    this.cam = { x: (c.l + c.r) / 2, y: clamp(-60, c.t + VH / 2, c.b - VH / 2), zoom: this.minZoom(world) };
    this.shake = 0;
    this.projSprites = new Map();
    this.lastPct = world.fighters.map(() => 0);
    this.hudShake = world.fighters.map(() => 0);
    // Pre-seed ambient particles so the stage doesn't start empty.
    for (let i = 0; i < 120; i++) this.updateAmbient(world, true);
  }

  minZoom(world) {
    const c = world.stage.camera;
    return Math.max(VW / (c.r - c.l), VH / (c.b - c.t));
  }

  // ----------------------------------------------------------------- update
  update(world) {
    this.frame++;
    for (const e of world.events) this.onEvent(e, world);
    this.updateCamera(world);
    this.updateParticles();
    this.updateAmbient(world, false);
    if (this.shake > 0) {
      const s = this.opts.shake ? this.shake : 0;
      this.shakeX = (this.rnd() - 0.5) * 2 * s; this.shakeY = (this.rnd() - 0.5) * 2 * s;
      this.shake *= 0.86; if (this.shake < 0.3) this.shake = 0;
    } else { this.shakeX = 0; this.shakeY = 0; }
    for (let i = 0; i < world.fighters.length; i++) {
      const f = world.fighters[i];
      if (f.pct > this.lastPct[i] + 0.01) this.hudShake[i] = Math.min(8, 3 + (f.pct - this.lastPct[i]) * 0.4);
      this.lastPct[i] = f.pct;
      if (this.hudShake[i] > 0) this.hudShake[i] *= 0.85;
    }
    for (const b of this.blasts) b.t++;
    this.blasts = this.blasts.filter((b) => b.t < 46);
    for (const p of this.popups) p.t++;
    this.popups = this.popups.filter((p) => p.t < p.life);
  }

  onEvent(e, world) {
    if (e.type === 'shake') { this.shake = Math.max(this.shake, e.amt); return; }
    if (e.type === 'ko') {
      this.blasts.push({ x: e.x, y: e.y, side: e.side, slot: e.slot, t: 0, seed: Math.floor(this.rnd() * 1000) });
      return;
    }
    if (e.type !== 'fx') return;
    const recipe = FX_RECIPES[e.name];
    if (recipe) {
      for (const p of recipe(e, this.rnd)) this.addParticle(p);
      return;
    }
    // Character-defined effect: 'charId:name'
    const ix = e.name.indexOf(':');
    if (ix > 0) {
      const chId = e.name.slice(0, ix), nm = e.name.slice(ix + 1);
      const f = world.fighters.find((q) => q.char.id === chId && (e.owner === undefined || q.id === e.owner)) || world.fighters.find((q) => q.char.id === chId);
      if (!f) return;
      const baked = getBakedCharacter(f.char, f.pal);
      const sp = baked.sprites['fx:' + nm];
      if (sp) this.addParticle({ spriteObj: sp, x: e.x, y: e.y, flip: e.dir < 0, vx: e.vx || 0, vy: e.vy || 0, g: e.g || 0, z: e.z, life: e.life });
    }
  }

  addParticle(p) {
    const sp = p.spriteObj || getFxSprite(p.sprite);
    if (!sp) return;
    const life = p.life || (sp.loop && !p.life ? 30 : Math.ceil((sp.n / sp.fps) * 60));
    this.particles.push({ sp, x: p.x, y: p.y, vx: p.vx || 0, vy: p.vy || 0, g: p.g || 0, t: 0, life, flip: !!p.flip, z: p.z || 'front', tint: p.tint || null });
  }

  updateParticles() {
    const ps = this.particles;
    for (const p of ps) { p.t++; p.x += p.vx; p.y += p.vy; p.vy += p.g; }
    if (ps.length && ps.some((p) => p.t >= p.life)) this.particles = ps.filter((p) => p.t < p.life);
    if (this.particles.length > 600) this.particles.splice(0, this.particles.length - 600);
  }

  // Ambient stage particles (dust motes, embers, snow, rain...).
  updateAmbient(world, warm) {
    const specs = (this.art && this.art.ambient) || [];
    const cb = world.stage.camera;
    for (const s of specs) {
      const area = s.area || { l: cb.l - 40, r: cb.r + 40, t: cb.t - 40, b: cb.b + 40 };
      const rate = (s.rate || 4) / 60;
      let n = Math.floor(rate) + (this.rnd() < rate % 1 ? 1 : 0);
      while (n-- > 0 && this.ambient.length < 260) {
        const cols = s.colors || ['#ffffff'];
        const a = { type: s.type, x: lerp(area.l, area.r, this.rnd()), y: 0, vx: 0, vy: 0, t: 0, life: 300, col: cols[Math.floor(this.rnd() * cols.length)], z: s.z || 'back', ph: this.rnd() * 6.28, size: 1 };
        switch (s.type) {
          case 'snow': a.y = area.t; a.vy = 0.35 + this.rnd() * 0.5; a.vx = -0.15 + (s.wind || 0); a.life = 900; a.size = this.rnd() < 0.3 ? 2 : 1; break;
          case 'rain': a.y = area.t; a.vy = 6 + this.rnd() * 2; a.vx = -1.5 + (s.wind || 0); a.life = 120; break;
          case 'ember': a.y = area.b; a.vy = -(0.4 + this.rnd() * 0.8); a.vx = (this.rnd() - 0.5) * 0.4; a.life = 260; break;
          case 'leaf': a.y = area.t; a.vy = 0.4 + this.rnd() * 0.4; a.vx = -0.5 - this.rnd() * 0.5; a.life = 900; a.size = 2; break;
          case 'firefly': a.y = lerp(area.t, area.b, this.rnd()); a.life = 400; break;
          case 'bubble': a.y = area.b; a.vy = -(0.3 + this.rnd() * 0.4); a.life = 500; break;
          case 'wind': a.y = lerp(area.t, area.b, this.rnd()); a.vx = (s.wind || 3) * (0.8 + this.rnd() * 0.5); a.life = 200; a.x = (s.wind || 3) > 0 ? area.l : area.r; break;
          case 'spark': a.y = lerp(area.t, area.b, this.rnd()); a.vy = 0.6 + this.rnd(); a.vx = (this.rnd() - 0.5); a.life = 40; break;
          default: a.y = lerp(area.t, area.b, this.rnd()); a.vy = -(0.05 + this.rnd() * 0.12); a.vx = (this.rnd() - 0.5) * 0.15; a.life = 500; // mote
        }
        if (warm) { a.t = Math.floor(this.rnd() * a.life * 0.8); a.x += a.vx * a.t; a.y += a.vy * a.t; }
        this.ambient.push(a);
      }
    }
    if (warm) return;
    for (const a of this.ambient) {
      a.t++;
      a.x += a.vx + (a.type === 'snow' || a.type === 'leaf' || a.type === 'mote' ? Math.sin(a.t * 0.03 + a.ph) * 0.25 : 0);
      a.y += a.vy + (a.type === 'firefly' ? Math.sin(a.t * 0.05 + a.ph) * 0.3 : 0);
      if (a.type === 'firefly') a.x += Math.cos(a.t * 0.021 + a.ph) * 0.35;
    }
    this.ambient = this.ambient.filter((a) => a.t < a.life && a.y < cb.b + 80 && a.y > cb.t - 80);
  }

  updateCamera(world) {
    const st = world.stage, cb = st.camera;
    let l = Infinity, r = -Infinity, t = Infinity, b = -Infinity, n = 0;
    for (const f of world.fighters) {
      if (f.dead) continue;
      // Clamp tracked points to the camera bounds so off-screen fighters don't drag the view.
      const fx = clamp(f.x, cb.l + 40, cb.r - 40), fy = clamp(f.y, cb.t + 70, cb.b - 20);
      l = Math.min(l, fx); r = Math.max(r, fx); t = Math.min(t, fy - f.stats.h); b = Math.max(b, fy); n++;
    }
    let tx, ty, tz;
    const zmin = this.minZoom(world);
    if (!n) { tx = (cb.l + cb.r) / 2; ty = -60; tz = zmin; }
    else {
      // Frame the action in the area above the HUD strip at the bottom.
      tx = (l + r) / 2; ty = (t + b) / 2 + 6;
      const zx = VW / (r - l + 250), zy = (VH - 34) / (b - t + 190);
      tz = clamp(Math.min(zx, zy), zmin, 1.7);
    }
    const cam = this.cam;
    cam.zoom = lerp(cam.zoom, tz, tz < cam.zoom ? 0.09 : 0.035);
    const hw = VW / 2 / cam.zoom, hh = VH / 2 / cam.zoom;
    tx = cb.r - cb.l <= hw * 2 ? (cb.l + cb.r) / 2 : clamp(tx, cb.l + hw, cb.r - hw);
    ty = cb.b - cb.t <= hh * 2 ? (cb.t + cb.b) / 2 : clamp(ty, cb.t + hh, cb.b - hh);
    cam.x = lerp(cam.x, tx, 0.1); cam.y = lerp(cam.y, ty, 0.1);
  }

  // ------------------------------------------------------------------- draw
  // World → device coordinates.
  sx(x) { return Math.round((x - this.cam.x) * this.S + this.W / 2 + this.shakeX * this.k); }
  sy(y) { return Math.round((y - this.cam.y) * this.S + this.H / 2 + this.shakeY * this.k); }

  draw(world) {
    const ctx = this.ctx, k = this.k;
    this.W = this.canvas.width; this.H = this.canvas.height;
    this.S = k * this.cam.zoom;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;
    ctx.fillStyle = (this.art && this.art.bg) || '#101018';
    ctx.fillRect(0, 0, this.W, this.H);

    this.drawLayers(world, 'back');
    if (world.stage.def.draw) world.stage.def.draw(world, this, 'back');
    this.drawAmbient('back');
    this.drawParticles('back');
    this.drawBlasts();
    // Fighters: back-to-front by id, grabbed fighters behind grabbers.
    const order = [...world.fighters].sort((a, b) => (a.state === 'grabbed' ? -1 : 0) - (b.state === 'grabbed' ? -1 : 0));
    for (const f of order) this.drawFighter(f, world);
    this.drawProjectiles(world);
    this.drawParticles('front');
    if (world.stage.def.draw) world.stage.def.draw(world, this, 'front');
    this.drawLayers(world, 'front');
    this.drawAmbient('front');
    if (this.opts.hitboxes) this.drawBoxes(world);
    this.drawIndicators(world);
    this.drawOffscreen(world);
    if (this.opts.hud) this.drawHUD(world);
  }

  drawLayers(world, z) {
    const ctx = this.ctx, k = this.k;
    for (const L of this.art.layers) {
      if ((L.z || 'back') !== z) continue;
      if (L.visible && !L.visible(world)) continue;
      const cv = L.canvases ? L.canvases[Math.floor(this.frame / (60 / (L.fps || 8))) % L.canvases.length] : L.canvas;
      if (L.alpha !== undefined) ctx.globalAlpha = L.alpha;
      const shakeMul = L.parallax === undefined ? 1 : Math.min(1, L.parallax);
      for (const pl of layerPlacement(L, cv, this.cam, world.stage, world.frame, VW, VH, world)) {
        const x0 = Math.round((pl.x + this.shakeX * shakeMul) * k), y0 = Math.round((pl.y + this.shakeY * shakeMul) * k);
        const x1 = Math.round((pl.x + this.shakeX * shakeMul + cv.width * pl.scale) * k), y1 = Math.round((pl.y + this.shakeY * shakeMul + cv.height * pl.scale) * k);
        if (x1 < 0 || y1 < 0 || x0 > this.W || y0 > this.H) continue;
        ctx.drawImage(cv, x0, y0, x1 - x0, y1 - y0);
      }
      ctx.globalAlpha = 1;
    }
  }

  drawAmbient(z) {
    const ctx = this.ctx, S = this.S;
    for (const a of this.ambient) {
      if (a.z !== z) continue;
      const fade = Math.min(1, a.t / 20, (a.life - a.t) / 30);
      if (fade <= 0) continue;
      let alpha = fade;
      if (a.type === 'firefly') alpha *= 0.5 + 0.5 * Math.sin(a.t * 0.12 + a.ph);
      if (a.type === 'ember') alpha *= 0.6 + 0.4 * Math.sin(a.t * 0.3 + a.ph);
      ctx.globalAlpha = clamp(alpha, 0, 1);
      ctx.fillStyle = a.col;
      const x = this.sx(Math.round(a.x)), y = this.sy(Math.round(a.y));
      const px = Math.max(1, Math.round(S));
      if (a.type === 'rain') ctx.fillRect(x, y, px, px * 5);
      else if (a.type === 'wind') ctx.fillRect(x, y, px * 6, px);
      else ctx.fillRect(x, y, px * a.size, px * a.size);
    }
    ctx.globalAlpha = 1;
  }

  drawSprite(sp, frame, wx, wy, flip, alpha = 1) {
    const ctx = this.ctx, S = this.S;
    const x = this.sx(Math.round(wx)), y = this.sy(Math.round(wy));
    const w = Math.round(sp.w * S), h = Math.round(sp.h * S);
    if (alpha !== 1) ctx.globalAlpha = alpha;
    if (flip) {
      ctx.save();
      ctx.translate(x + Math.round(sp.ax * S), y - Math.round(sp.ay * S));
      ctx.scale(-1, 1);
      ctx.drawImage(sp.canvas, frame * sp.w, 0, sp.w, sp.h, 0, 0, w, h);
      ctx.restore();
    } else {
      ctx.drawImage(sp.canvas, frame * sp.w, 0, sp.w, sp.h, x - Math.round(sp.ax * S), y - Math.round(sp.ay * S), w, h);
    }
    if (alpha !== 1) ctx.globalAlpha = 1;
  }

  drawParticles(z) {
    for (const p of this.particles) {
      if (p.z !== z) continue;
      const sp = p.sp;
      let fr = Math.floor((p.t * sp.fps) / 60);
      fr = sp.loop ? fr % sp.n : Math.min(sp.n - 1, fr);
      const fade = p.life - p.t < 6 ? (p.life - p.t) / 6 : 1;
      this.drawSprite(sp, fr, p.x, p.y, p.flip, sp.loop ? fade : 1);
    }
  }

  // KO blast: streaks of the victim's colour bursting in from the screen edge.
  drawBlasts() {
    const ctx = this.ctx;
    for (const b of this.blasts) {
      const t = b.t / 46;
      const dir = b.side === 'l' ? [1, 0] : b.side === 'r' ? [-1, 0] : b.side === 't' ? [0, 1] : [0, -1];
      const ox = this.sx(clamp(b.x, this.cam.x - VW / this.cam.zoom / 2, this.cam.x + VW / this.cam.zoom / 2));
      const oy = this.sy(clamp(b.y, this.cam.y - VH / this.cam.zoom / 2, this.cam.y + VH / this.cam.zoom / 2));
      let s = b.seed;
      const r = () => { s = (s * 16807 + 11) % 2147483647; return (s % 1000) / 1000; };
      const px = this.k * 2;
      for (let i = 0; i < 16; i++) {
        const spread = (r() - 0.5) * 1.5;
        const dx = dir[0] * Math.cos(spread) - dir[1] * Math.sin(spread), dy = dir[0] * Math.sin(spread) + dir[1] * Math.cos(spread);
        const len = (180 + r() * 380) * this.k * Math.min(1, t * 3.5);
        const start = len * Math.max(0, t * 1.6 - 0.4);
        const wid = Math.max(1, Math.round((3 + r() * 9) * (1 - t)));
        ctx.fillStyle = i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? SLOT_COLORS[b.slot % 4] : '#ffe66d';
        ctx.globalAlpha = clamp(1.3 - t * 1.3, 0, 1);
        // stepped rectangles along the ray for a chunky look
        for (let d = start; d < len; d += px * 3) {
          const x = Math.round((ox + dx * d) / px) * px, y = Math.round((oy + dy * d) / px) * px;
          const w = Math.round(wid * (1 - d / (len + 1)) + 1) * px;
          ctx.fillRect(x - w / 2, y - w / 2, w, w);
        }
      }
      ctx.globalAlpha = 1;
    }
  }

  drawFighter(f, world) {
    if (f.dead) return;
    if (f.invisible) { if (f.char.overlay) f.char.overlay(f, this); return; }
    const ctx = this.ctx, S = this.S;
    const baked = getBakedCharacter(f.char, f.pal);
    const anim = baked.anims[f.anim] || baked.anims.idle;
    let fi = Math.floor(f.af / anim.step);
    fi = anim.loop ? ((fi % anim.frames.length) + anim.frames.length) % anim.frames.length : clamp(fi, 0, anim.frames.length - 1);
    const fr = anim.frames[fi];
    let wx = Math.round(f.x), wy = Math.round(f.y);
    if (f.shake > 0) wx += (f.shake % 2 ? 1 : -1) * Math.min(2, 1 + Math.floor(f.shake / 5));

    // Respawn platform
    if (f.state === 'respawn') this.drawRespawnPlatform(wx, wy, f.slot);

    // Sword / limb trails
    if (f.state === 'attack' && f.move && f.move.trail) this.drawTrail(f, f.move.trail);

    const sc = f.scale || 1;
    const dw = Math.round(fr.sw * S * sc), dh = Math.round(fr.sh * S * sc);
    const top = this.sy(wy) + Math.round((fr.by - baked.oy) * S * sc);
    let alpha = 1;
    if (f.intang > 0) alpha = 0.55;
    else if (f.invuln > 0 && Math.floor(world.frame / 3) % 2 === 0) alpha = 0.6;
    if (f.state === 'helpless' && Math.floor(world.frame / 4) % 2 === 0) alpha = 0.75;

    // Tint flashes: white on hit, colour for status.
    let tint = null, tintA = 0;
    if (f.flash > 0) { tint = '#ffffff'; tintA = Math.min(0.9, f.flash * 0.22); }
    else if (f.state === 'frozen') { tint = '#8fdcff'; tintA = 0.6; }
    else if (f.status.burn && Math.floor(world.frame / 4) % 2) { tint = '#ff6a00'; tintA = 0.35; }
    else if (f.status.poison && Math.floor(world.frame / 6) % 2) { tint = '#b05cff'; tintA = 0.35; }
    else if (f.state === 'attack' && f.charge > 0 && Math.floor(f.charge / 4) % 2) { tint = '#ffe66d'; tintA = 0.4; }
    else if (f.armor > 0 && Math.floor(world.frame / 3) % 2) { tint = '#ffffff'; tintA = 0.18; }

    let src = baked.atlas, ssx = fr.sx, ssy = fr.sy;
    if (tint && fr.sw > 0) {
      const sc2 = this.sctx;
      if (this.scratch.width < fr.sw || this.scratch.height < fr.sh) { this.scratch.width = Math.max(this.scratch.width, fr.sw); this.scratch.height = Math.max(this.scratch.height, fr.sh); }
      sc2.globalCompositeOperation = 'source-over'; sc2.globalAlpha = 1;
      sc2.clearRect(0, 0, fr.sw, fr.sh);
      sc2.drawImage(baked.atlas, fr.sx, fr.sy, fr.sw, fr.sh, 0, 0, fr.sw, fr.sh);
      sc2.globalCompositeOperation = 'source-atop'; sc2.globalAlpha = tintA; sc2.fillStyle = tint;
      sc2.fillRect(0, 0, fr.sw, fr.sh);
      src = this.scratch; ssx = 0; ssy = 0;
    }
    if (fr.sw > 0) {
      ctx.globalAlpha = alpha;
      if (f.facing > 0) {
        const left = this.sx(wx) + Math.round((fr.bx - baked.ox) * S * sc);
        ctx.drawImage(src, ssx, ssy, fr.sw, fr.sh, left, top, dw, dh);
      } else {
        const right = this.sx(wx) - Math.round((fr.bx - baked.ox) * S * sc);
        ctx.save(); ctx.translate(right, top); ctx.scale(-1, 1);
        ctx.drawImage(src, ssx, ssy, fr.sw, fr.sh, 0, 0, dw, dh);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }

    // Shield bubble
    if (f.state === 'shield' || f.state === 'shieldoff') {
      const c = f.center();
      const r = f.stats.shieldR * (0.55 + 0.45 * Math.max(0, f.shieldHp) / C.SHIELD_MAX) * (f.state === 'shieldoff' ? 0.8 : 1);
      this.drawShield(c[0], c[1], r, f.slot, f.shieldStun > 0);
    }
    // Ice block overlay
    if (f.state === 'frozen') this.drawIce(wx, wy, f);
    // Character overlay hook (drawn in world space with pixel rects).
    if (f.char.overlay) f.char.overlay(f, this);
  }

  // Filled world-space polygon rasterised on the art pixel grid.
  fillPoly(pts, color, alpha = 1) {
    const ctx = this.ctx;
    let minY = Infinity, maxY = -Infinity;
    for (const p of pts) { minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); }
    minY = Math.floor(minY); maxY = Math.ceil(maxY);
    ctx.fillStyle = color; ctx.globalAlpha = alpha;
    const n = pts.length;
    for (let y = minY; y <= maxY; y++) {
      const yc = y + 0.5;
      const xs = [];
      for (let i = 0; i < n; i++) {
        const a = pts[i], b = pts[(i + 1) % n];
        if ((a[1] <= yc && b[1] > yc) || (b[1] <= yc && a[1] > yc)) xs.push(a[0] + ((yc - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
      }
      xs.sort((p, q) => p - q);
      for (let i = 0; i + 1 < xs.length; i += 2) {
        const x0 = this.sx(Math.round(xs[i])), x1 = this.sx(Math.round(xs[i + 1]) + 1);
        const y0 = this.sy(y), y1 = this.sy(y + 1);
        ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
      }
    }
    ctx.globalAlpha = 1;
  }
  // Draw one of the stage's named sprites (art.sprites) with its top-left at
  // world (x, y). opts: { frame, flip, alpha }.
  sprite(name, x, y, opts = {}) {
    const sp = this.art && this.art.spriteCanvases && this.art.spriteCanvases[name];
    if (!sp) return;
    const n = sp.canvases.length;
    const fr = opts.frame === undefined ? Math.floor(this.frame / (60 / sp.fps)) % n : ((Math.floor(opts.frame) % n) + n) % n;
    const ctx = this.ctx, cv = sp.canvases[fr];
    const x0 = this.sx(Math.round(x)), y0 = this.sy(Math.round(y));
    const w = this.sx(Math.round(x) + sp.w) - x0, h = this.sy(Math.round(y) + sp.h) - y0;
    if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;
    if (opts.flip) { ctx.save(); ctx.translate(x0 + w, y0); ctx.scale(-1, 1); ctx.drawImage(cv, 0, 0, w, h); ctx.restore(); }
    else ctx.drawImage(cv, x0, y0, w, h);
    ctx.globalAlpha = 1;
  }
  // World-space pixel line (for overlays: tethers, beams, chains).
  line(x0, y0, x1, y1, color, width = 1, alpha = 1) {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
    const o = Math.floor(width / 2);
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      this.rect(Math.round(x0 + (x1 - x0) * t) - o, Math.round(y0 + (y1 - y0) * t) - o, width, width, color, alpha);
    }
  }
  // World-space pixel rect (for overlays).
  rect(x, y, w, h, color, alpha = 1) {
    const ctx = this.ctx;
    ctx.fillStyle = color; ctx.globalAlpha = alpha;
    const x0 = this.sx(Math.round(x)), y0 = this.sy(Math.round(y));
    ctx.fillRect(x0, y0, this.sx(Math.round(x + w)) - x0, this.sy(Math.round(y + h)) - y0);
    ctx.globalAlpha = 1;
  }

  drawTrail(f, tr) {
    const anim = f.char.anims[f.anim];
    if (!anim) return;
    const from = Math.max(tr.start, f.mf - 5), to = Math.min(f.mf, tr.end + 3);
    if (to <= from) return;
    const pal = f.char.palettes[f.pal] || f.char.palettes[0];
    const col = tr.col && tr.col[0] === '#' ? tr.col : (pal[tr.col] || '#ffffff');
    let prev = null;
    for (let t = from; t <= Math.min(to, tr.end); t++) {
      const j = jointsAt(f.char.rig, anim, t);
      const tip = j[tr.tip || 'wTip'], base = j[tr.base || 'wBase'];
      if (!tip || !base) return;
      const mid = [base[0] + (tip[0] - base[0]) * 0.45, base[1] + (tip[1] - base[1]) * 0.45];
      const cur = [[f.x + f.facing * tip[0], f.y - tip[1]], [f.x + f.facing * mid[0], f.y - mid[1]]];
      if (prev) {
        const age = (f.mf - t) / 6;
        const a = clamp(0.75 - age * 0.7, 0.08, 0.75);
        this.fillPoly([prev[0], cur[0], cur[1], prev[1]], col, a);
        if (age < 0.4) this.fillPoly([prev[0], cur[0], [lerp(cur[0][0], cur[1][0], 0.3), lerp(cur[0][1], cur[1][1], 0.3)], [lerp(prev[0][0], prev[1][0], 0.3), lerp(prev[0][1], prev[1][1], 0.3)]], '#ffffff', a * 0.8);
      }
      prev = cur;
    }
  }

  drawShield(cx, cy, r, slot, stunned) {
    const ctx = this.ctx;
    const col = SLOT_COLORS[slot % 4];
    const R = Math.round(r);
    // Dithered bubble drawn on the pixel grid.
    for (let y = -R; y <= R; y++) {
      const hw = Math.floor(Math.sqrt(R * R - y * y));
      const x0 = this.sx(Math.round(cx) - hw), x1 = this.sx(Math.round(cx) + hw + 1);
      const y0 = this.sy(Math.round(cy) + y), y1 = this.sy(Math.round(cy) + y + 1);
      ctx.globalAlpha = stunned ? 0.5 : 0.32;
      ctx.fillStyle = col;
      ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
      // rim
      ctx.globalAlpha = 0.9;
      const px = this.sx(1) - this.sx(0);
      ctx.fillStyle = stunned ? '#ffffff' : col;
      ctx.fillRect(x0, y0, Math.max(px, 1), y1 - y0);
      ctx.fillRect(x1 - Math.max(px, 1), y0, Math.max(px, 1), y1 - y0);
      if (Math.abs(y) === R) ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    }
    // highlight
    ctx.globalAlpha = 0.8; ctx.fillStyle = '#ffffff';
    const hx = Math.round(cx - R * 0.45), hy = Math.round(cy - R * 0.5);
    ctx.fillRect(this.sx(hx), this.sy(hy), this.sx(hx + 3) - this.sx(hx), this.sy(hy + 1) - this.sy(hy));
    ctx.fillRect(this.sx(hx - 1), this.sy(hy + 1), this.sx(hx) - this.sx(hx - 1), this.sy(hy + 3) - this.sy(hy + 1));
    ctx.globalAlpha = 1;
  }

  drawIce(wx, wy, f) {
    const w = f.stats.w + 7, h = f.stats.h + 8;
    this.rect(wx - w, wy - h, w * 2, h, '#9fe3ff', 0.45);
    this.rect(wx - w, wy - h, w * 2, 1, '#ffffff', 0.9);
    this.rect(wx - w, wy - h, 1, h, '#e8fbff', 0.9);
    this.rect(wx + w - 1, wy - h, 1, h, '#5ac8fa', 0.9);
    this.rect(wx - w, wy - 1, w * 2, 1, '#5ac8fa', 0.9);
    this.rect(wx - w + 3, wy - h + 3, 2, 6, '#ffffff', 0.8);
    this.rect(wx - w + 6, wy - h + 3, 1, 3, '#ffffff', 0.8);
  }

  drawRespawnPlatform(wx, wy, slot) {
    const col = SLOT_COLORS[slot % 4], dk = SLOT_DARK[slot % 4];
    const bob = Math.round(Math.sin(this.frame * 0.08) * 1);
    this.rect(wx - 16, wy + bob, 32, 2, '#ffffff');
    this.rect(wx - 14, wy + 2 + bob, 28, 2, col);
    this.rect(wx - 10, wy + 4 + bob, 20, 2, dk);
    this.rect(wx - 4, wy + 6 + bob, 8, 1, dk);
    this.rect(wx - 1, wy + 8 + bob + (this.frame >> 2) % 3, 2, 2, '#ffffff', 0.7);
  }

  drawProjectiles(world) {
    for (const p of world.projectiles) {
      const f = world.fighters[p.owner];
      let sp = null;
      if (p.def.sprite) {
        const key = p.char + ':' + p.pal + ':' + p.name;
        sp = this.projSprites.get(key);
        if (!sp) {
          const ch = f ? f.char : null;
          const baked = ch ? getBakedCharacter(ch, p.pal) : null;
          sp = (baked && baked.sprites['p:' + p.name]) || bakeSpriteCanvas(p.def.sprite, ch ? ch.palettes[p.pal] || ch.palettes[0] : (p.def.palette || {}));
          this.projSprites.set(key, sp);
        }
      }
      if (p.def.invisible && p.def.invisible(p)) continue;
      if (sp) {
        let fr = p.def.frame ? p.def.frame(p) : Math.floor((p.af * sp.fps) / 60);
        fr = sp.loop ? ((fr % sp.n) + sp.n) % sp.n : clamp(fr, 0, sp.n - 1);
        const blink = p.def.blinkOut && p.life - p.age < p.def.blinkOut && Math.floor(p.age / 3) % 2;
        if (!blink) this.drawSprite(sp, fr, p.x, p.y, p.facing < 0, p.def.alpha ? Math.max(0, Math.min(1, p.def.alpha(p))) : 1);
      } else {
        this.rect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2, '#ffffff');
      }
      if (p.def.overlay) p.def.overlay(p, this);
    }
  }

  drawBoxes(world) {
    const ctx = this.ctx, S = this.S;
    const circle = (x, y, r, col) => {
      ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, this.k);
      ctx.beginPath(); ctx.arc(this.sx(x), this.sy(y), r * S, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 0.25; ctx.fillStyle = col; ctx.fill(); ctx.globalAlpha = 1;
    };
    for (const f of world.fighters) {
      if (f.dead) continue;
      for (const h of f.hurtboxes()) circle(h.x, h.y, h.r, f.tangible ? '#40e080' : '#4d9bff');
      const m = f.move;
      if (m && f.state === 'attack') {
        const j = f.joints();
        for (const hb of m.hitboxes) {
          if (f.mf < hb.start || f.mf > hb.end) continue;
          const p = f.char.hitboxPos(hb, j);
          circle(f.x + f.facing * p[0], f.y - p[1], hb.r, '#ff3050');
        }
        if (m.grab && f.mf >= m.grab.start && f.mf <= m.grab.end) circle(f.x + f.facing * m.grab.x, f.y - m.grab.y, m.grab.r, '#ff40ff');
      }
      // collision box
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1;
      ctx.strokeRect(this.sx(f.x - f.stats.w), this.sy(f.y - f.stats.h), f.stats.w * 2 * S, f.stats.h * S);
    }
    for (const p of world.projectiles) circle(p.x, p.y, (p.def.hit && p.def.hit.r) || p.r, '#ff9f1c');
    for (const pl of world.stage.platforms) {
      ctx.strokeStyle = pl.type === 'solid' ? '#ff3050' : '#ffd23f';
      ctx.strokeRect(this.sx(pl.x), this.sy(pl.y), pl.w * S, (pl.type === 'solid' ? pl.h : 2) * S);
    }
  }

  // Player tags above heads.
  drawIndicators(world) {
    const ctx = this.ctx, k = this.k;
    if (world.fighters.length < 2 && !world.training) return;
    for (const f of world.fighters) {
      if (f.dead) continue;
      const x = this.sx(f.x), y = this.sy(f.y - f.stats.h - 12);
      ctx.save();
      ctx.setTransform(k, 0, 0, k, 0, 0);
      const lx = x / k, ly = y / k;
      const label = f.cpu ? 'CPU' : 'P' + (f.slot + 1);
      const col = SLOT_COLORS[f.slot % 4];
      drawText(ctx, label, lx, ly - 8, { color: col, outline: '#10101a', align: 'center' });
      ctx.fillStyle = '#10101a'; ctx.fillRect(Math.round(lx) - 3, Math.round(ly) + 1, 6, 2); ctx.fillRect(Math.round(lx) - 2, Math.round(ly) + 3, 4, 1);
      ctx.fillStyle = col; ctx.fillRect(Math.round(lx) - 2, Math.round(ly) + 1, 4, 1); ctx.fillRect(Math.round(lx) - 1, Math.round(ly) + 2, 2, 1);
      ctx.restore();
    }
  }

  // Bubbles pointing at fighters who are outside the view.
  drawOffscreen(world) {
    const ctx = this.ctx, k = this.k;
    for (const f of world.fighters) {
      if (f.dead) continue;
      const x = this.sx(f.x) / k, y = this.sy(f.y - f.stats.h / 2) / k;
      if (x > -6 && x < VW + 6 && y > -6 && y < VH + 6) continue;
      const bx = clamp(x, 20, VW - 20), by = clamp(y, 20, VH - 60);
      ctx.save(); ctx.setTransform(k, 0, 0, k, 0, 0);
      const col = SLOT_COLORS[f.slot % 4];
      ctx.fillStyle = '#10101a'; ctx.fillRect(bx - 11, by - 11, 22, 22);
      ctx.fillStyle = col; ctx.fillRect(bx - 10, by - 10, 20, 20);
      ctx.fillStyle = '#20203a'; ctx.fillRect(bx - 8, by - 8, 16, 16);
      const baked = getBakedCharacter(f.char, f.pal);
      ctx.drawImage(baked.icon, bx - 7, by - 7);
      ctx.restore();
    }
  }

  // ------------------------------------------------------------------- HUD
  drawHUD(world) {
    const ctx = this.ctx, k = this.k;
    ctx.save();
    ctx.setTransform(k, 0, 0, k, 0, 0);
    const n = world.fighters.length;
    const panelW = 118, gap = n > 2 ? 14 : 60;
    const total = n * panelW + (n - 1) * gap;
    const x0 = Math.round((VW - total) / 2);
    for (let i = 0; i < n; i++) {
      const f = world.fighters[i];
      const px = x0 + i * (panelW + gap), py = VH - 50;
      this.drawPanel(ctx, f, px, py, panelW, i);
    }
    // Timer
    const tl = world.timeLeft();
    if (tl >= 0) {
      const s = Math.ceil(tl / 60);
      const txt = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
      drawText(ctx, txt, VW / 2, 8, { scale: 2, align: 'center', color: s <= 10 ? '#ff4d5a' : '#ffffff', outline: '#10101a' });
    }
    ctx.restore();
  }

  drawPanel(ctx, f, x, y, w, i) {
    const col = SLOT_COLORS[f.slot % 4], dk = SLOT_DARK[f.slot % 4];
    const out = f.stocks <= 0;
    const baked = getBakedCharacter(f.char, f.pal);
    const shx = this.hudShake[i] > 0.5 ? Math.round((this.rnd() - 0.5) * this.hudShake[i]) : 0;
    const shy = this.hudShake[i] > 0.5 ? Math.round((this.rnd() - 0.5) * this.hudShake[i]) : 0;
    ctx.globalAlpha = out ? 0.45 : 1;
    // plate
    ctx.fillStyle = '#10101a'; ctx.fillRect(x, y + 8, w, 34);
    ctx.fillStyle = dk; ctx.fillRect(x + 1, y + 9, w - 2, 32);
    ctx.fillStyle = '#1a1a2c'; ctx.fillRect(x + 2, y + 10, w - 4, 30);
    ctx.fillStyle = col; ctx.fillRect(x + 2, y + 38, w - 4, 2);
    // portrait
    ctx.fillStyle = '#10101a'; ctx.fillRect(x + 3, y - 1, 38, 38);
    ctx.fillStyle = col; ctx.fillRect(x + 4, y, 36, 36);
    ctx.drawImage(baked.portrait, 6, 4, 36, 36, x + 5, y + 1, 34, 34);
    // name + tag
    drawText(ctx, f.char.name.toUpperCase(), x + 45, y + 31, { color: '#c8c8e0' });
    drawText(ctx, f.cpu ? 'CPU' + f.cpu : 'P' + (f.slot + 1), x + w - 4, y + 31, { color: col, align: 'right' });
    // damage
    if (!out) {
      const p = Math.floor(f.pct);
      const t = clamp(f.pct / 150, 0, 1);
      const r = 255, g = Math.round(255 - 215 * t), b = Math.round(255 - 235 * Math.min(1, t * 1.6));
      const h2 = (v) => v.toString(16).padStart(2, '0');
      const colr = t > 0.92 ? '#c0102a' : '#' + h2(r) + h2(g) + h2(b);
      const tw = drawText(ctx, String(p), x + w - 16 + shx, y + 12 + shy, { scale: 2, align: 'right', color: colr, outline: '#10101a' });
      drawText(ctx, '%', x + w - 14 + shx, y + 18 + shy, { color: colr, outline: '#10101a' });
      void tw;
      // stocks
      const maxPips = Math.min(f.stocks, 6);
      for (let s = 0; s < maxPips; s++) ctx.drawImage(baked.icon, 0, 0, 14, 14, x + 44 + s * 10, y + 11, 10, 10);
      if (f.stocks > 6) drawText(ctx, 'x' + f.stocks, x + 44 + 62, y + 13, { color: '#ffffff' });
      // character meter (optional)
      if (f.char.meter) {
        const m = f.char.meter(f);
        if (m) {
          ctx.fillStyle = '#10101a'; ctx.fillRect(x + 44, y + 23, 42, 5);
          ctx.fillStyle = '#2a2a40'; ctx.fillRect(x + 45, y + 24, 40, 3);
          ctx.fillStyle = m.color || '#ffe66d'; ctx.fillRect(x + 45, y + 24, Math.round(40 * clamp(m.value, 0, 1)), 3);
        }
      }
    } else {
      drawText(ctx, 'OUT', x + w - 10, y + 14, { scale: 2, align: 'right', color: '#8a8aa0', outline: '#10101a' });
    }
    ctx.globalAlpha = 1;
  }
}

export { bakeCharacterSteps, ELEMENT_COLORS };
