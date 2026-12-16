// Skybreak audio engine: synthesised SFX (sfx.js) + chiptune music sequencer (music.js,
// songs in songs.js), all generated at runtime with WebAudio — no asset files.
//
// Public API (used by main.js / ui):
//   new AudioEngine(settings)   settings.music / settings.sfx are 0..1 volumes
//   resume()                    call from a user gesture; creates/unlocks the AudioContext
//   sfx(name, { vol, pan })     play a sound effect (unknown names fail silently)
//   music(id | null)            cross-fade to a track (null fades out)
//   setVolumes()                re-read settings.music / settings.sfx
//   update()                    once per frame; feeds the look-ahead music scheduler
// Every method is a safe no-op without WebAudio (e.g. in Node) or before resume().
//
// Signal flow:
//   sfx patches → voice gain → panner → sfxBus → sfxVol ─┐
//   music track → musicBus → duck → musicVol ────────────┴→ master → compressor → limiter → soft clip → out

import { SFX, SFX_NAMES, resolveSfx, Patch } from './sfx.js';
import { MusicPlayer } from './music.js';
import { SONGS, TRACKS } from './songs.js';

export { SFX_NAMES, TRACKS };

const SFX_LEVEL = 0.85;     // sfx bus at settings.sfx = 1
const MUSIC_LEVEL = 0.4;    // music bus at settings.music = 1 (music sits well under the sfx)
const MAX_VOICES = 18;      // simultaneous sfx patches
const LOOKAHEAD = 0.15;     // seconds of music scheduled ahead in the foreground
const MAX_LOOKAHEAD = 1.25; // when the tab is throttled (timers ~1 Hz)
const TIMER_MS = 50;
const FADE = 0.6;           // music cross-fade

const ctorAC = () => {
  try { return (typeof globalThis !== 'undefined' && (globalThis.AudioContext || globalThis.webkitAudioContext)) || null; } catch (e) { return null; }
};
const clamp01 = (v, d) => { v = Number(v); return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : d; };
const nowMs = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());

export class AudioEngine {
  constructor(settings) {
    this.settings = settings || {};
    this.ctx = null;
    this.offline = false;
    this.failed = !ctorAC();
    this.want = null;          // music track requested (applied once the context runs)
    this.voices = [];
    this.warned = new Set();
    this.timer = null;
    this.lastPump = 0;
  }

  // ── lifecycle ───────────────────────────────────────────────────────────────
  resume() {
    if (!this.ctx) {
      if (this.failed) return;
      const AC = ctorAC();
      if (!AC) { this.failed = true; return; }
      try { this._attach(new AC({ latencyHint: 'interactive' })); } catch (e) { this.failed = true; this._warn('init', 'WebAudio unavailable: ' + e.message); return; }
    }
    if (!this.offline && this.ctx.state !== 'running' && this.ctx.state !== 'closed') {
      try { const p = this.ctx.resume(); if (p && p.then) p.then(() => this._pump(), () => {}); } catch (e) { /* ignore */ }
    }
  }

  // Build the graph on a context. Exposed (underscored) so tests can render through an
  // OfflineAudioContext: engine._attach(offlineCtx, { offline: true }).
  _attach(ctx, opts = {}) {
    this.ctx = ctx;
    this.offline = !!opts.offline;
    const g = (v) => { const n = ctx.createGain(); n.gain.value = v; return n; };

    // Shared resources: noise buffer, waveshaper curves, pulse waves.
    const len = Math.floor(ctx.sampleRate * 1.5);
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.driveCurve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; this.driveCurve[i] = Math.tanh(2.2 * x) / Math.tanh(2.2); }
    this.waves = {};

    // Master chain.
    this.out = g(1);
    const clip = ctx.createWaveShaper();
    const curve = new Float32Array(2048);
    for (let i = 0; i < 2048; i++) {
      const x = i / 1023.5 - 1, a = Math.abs(x);
      const y = a < 0.6 ? a : 0.6 + 0.36 * Math.tanh((a - 0.6) / 0.36); // linear to 0.6, knee to < 0.96
      curve[i] = Math.sign(x) * y;
    }
    clip.curve = curve; clip.oversample = 'none';
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -5; limiter.knee.value = 0; limiter.ratio.value = 20;
    limiter.attack.value = 0.001; limiter.release.value = 0.09;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 3.5;
    comp.attack.value = 0.003; comp.release.value = 0.2;
    this.master = g(0.9);
    this.master.connect(comp); comp.connect(limiter); limiter.connect(clip); clip.connect(this.out);
    this.out.connect(ctx.destination);

    this.sfxBus = g(1); this.sfxVol = g(0);
    this.sfxBus.connect(this.sfxVol); this.sfxVol.connect(this.master);
    this.musicBus = g(1); this.duck = g(1); this.musicVol = g(0);
    this.musicBus.connect(this.duck); this.duck.connect(this.musicVol); this.musicVol.connect(this.master);

    this.player = new MusicPlayer(ctx, this.musicBus, { noise: this.noise, setWave: (o, w) => this.setWave(o, w) }, SONGS, { offline: this.offline });
    this.player.warn = (id, msg) => this._warn('music:' + id, msg); // one shared warn-once set
    this.setVolumes(true);

    if (!this.offline && typeof setInterval === 'function') {
      // Keeps music scheduled when requestAnimationFrame stops (background tabs).
      this.timer = setInterval(() => this._pump(), TIMER_MS);
    }
  }

  // Oscillator wave by name: sine/square/sawtooth/triangle, 'tri', 'saw', and band-limited
  // pulse waves 'p12' / 'p25' / 'p50' (12.5 / 25 / 50 % duty).
  setWave(osc, name) {
    if (name === 'tri') name = 'triangle';
    else if (name === 'saw') name = 'sawtooth';
    const duty = { p12: 0.125, p25: 0.25, p50: 0.5 }[name];
    if (!duty) { osc.type = ['sine', 'square', 'sawtooth', 'triangle'].includes(name) ? name : 'square'; return; }
    let w = this.waves[name];
    if (!w) {
      const N = 64, re = new Float32Array(N), im = new Float32Array(N);
      for (let n = 1; n < N; n++) re[n] = (2 / (n * Math.PI)) * Math.sin(n * Math.PI * duty);
      w = this.waves[name] = this.ctx.createPeriodicWave(re, im);
    }
    osc.setPeriodicWave(w);
  }

  _live() {
    return !!this.ctx && (this.offline || this.ctx.state === 'running');
  }

  _warn(key, msg) {
    if (this.warned.has(key)) return;
    this.warned.add(key);
    if (typeof console !== 'undefined' && console.warn) console.warn('[audio] ' + msg);
  }

  // ── volumes ─────────────────────────────────────────────────────────────────
  setVolumes(instant) {
    if (!this.ctx) return;
    const s = this.settings || {};
    const m = clamp01(s.music, 0.6), x = clamp01(s.sfx, 0.8);
    const t = this.ctx.currentTime;
    const set = (p, v) => { if (instant) p.setValueAtTime(v, t); else { p.cancelScheduledValues(t); p.setTargetAtTime(v, t, 0.03); } };
    set(this.musicVol.gain, m * m * MUSIC_LEVEL);
    set(this.sfxVol.gain, x * x * SFX_LEVEL);
  }

  // ── sound effects ───────────────────────────────────────────────────────────
  sfx(name, opts) {
    if (!this._live()) return;
    const key = resolveSfx(name);
    if (!key) { this._warn('sfx:' + name, `unknown sfx "${name}"`); return; }
    const def = SFX[key], ctx = this.ctx, now = ctx.currentTime;
    const o = opts || {};
    let vol = o.vol === undefined ? 1 : Number(o.vol);
    if (!(vol > 0.001)) return;
    vol = Math.min(1.5, vol) * def.vol;

    this.voices = this.voices.filter((v) => v.end > now);
    // The same sound fired several times in the same instant (multi-hits, many projectiles)
    // stacks at most 3 deep and each extra copy is quieter.
    const same = this.voices.filter((v) => v.key === key && now - v.t0 < 0.045).length;
    if (same >= 3) return;
    vol *= [1, 0.6, 0.4][same];
    // Voice limit: steal the least important / oldest patch.
    if (this.voices.length >= MAX_VOICES) {
      let victim = null;
      for (const v of this.voices) if (!victim || v.prio < victim.prio || (v.prio === victim.prio && v.t0 < victim.t0)) victim = v;
      if (victim.prio > def.prio) return;
      this._kill(victim, now);
    }

    const pitch = Math.pow(2, ((Math.random() * 2 - 1) * (def.vary || 0)) / 12);
    const P = new Patch(this, now + 0.004, pitch);
    try { def.make(P); } catch (e) { this._warn('sfxerr:' + key, `sfx "${key}" failed: ${e.message}`); return; }
    const vg = ctx.createGain();
    vg.gain.value = vol;
    P.tail.connect(vg);
    let node = vg;
    const pan = Number(o.pan) || 0;
    if (pan && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan)) * 0.6;
      vg.connect(p); node = p;
    }
    node.connect(this.sfxBus);
    const v = { key, prio: def.prio, t0: now, end: P.end + 0.02, vg, node, srcs: P.srcs, mix: P.mix };
    this.voices.push(v);
    if (def.prio >= 5) this._duck(now, key === 'ko' || key === 'game' ? 0.5 : 0.7);
    if (!this.offline && typeof setTimeout === 'function') setTimeout(() => this._free(v), (v.end - now) * 1000 + 150);
  }

  _kill(v, now) {
    try {
      v.vg.gain.cancelScheduledValues(now);
      v.vg.gain.setValueAtTime(v.vg.gain.value, now);
      v.vg.gain.linearRampToValueAtTime(0, now + 0.025);
      for (const s of v.srcs) { try { s.stop(now + 0.03); } catch (e) { /* already stopped */ } }
    } catch (e) { /* ignore */ }
    v.end = now;
  }

  _free(v) {
    try { v.node.disconnect(); if (v.node !== v.vg) v.vg.disconnect(); v.mix.disconnect(); } catch (e) { /* ignore */ }
  }

  // Briefly dip the music under heavy impacts.
  _duck(t, depth) {
    const p = this.duck.gain;
    p.cancelScheduledValues(t);
    p.setValueAtTime(Math.min(p.value, 1), t);
    p.linearRampToValueAtTime(depth, t + 0.02);
    p.setTargetAtTime(1, t + 0.12, 0.18);
  }

  // ── music ───────────────────────────────────────────────────────────────────
  music(id) {
    this.want = id === null || id === undefined || id === '' ? null : String(id);
    if (this.want !== null && !SONGS[this.want]) this._warn('music:' + this.want, `unknown music track "${this.want}"`);
    this._pump();
  }

  update() {
    if (this.ctx) this._pump();
  }

  _pump() {
    if (!this._live() || !this.player) return;
    const t = nowMs();
    const gap = this.lastPump ? (t - this.lastPump) / 1000 : 0;
    this.lastPump = t;
    if (this.player.id !== this.want) this.player.play(this.want, FADE);
    const ahead = Math.max(LOOKAHEAD, Math.min(MAX_LOOKAHEAD, gap * 1.3 + 0.08));
    try { this.player.tick(ahead); } catch (e) { this._warn('tick', 'music scheduler error: ' + e.message); }
  }

  // Offline rendering helper for tests: schedule `seconds` of the current track at once.
  _scheduleAll(seconds) {
    if (!this.player) return;
    if (this.player.id !== this.want) this.player.play(this.want, FADE);
    if (this.player.track) for (let i = 0; i < 200; i++) this.player.track.schedule(this.ctx.currentTime, seconds);
  }
}
