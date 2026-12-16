// Skybreak music: a tiny song compiler (pure JS, runs in Node) and a look-ahead
// step sequencer that plays the compiled events with WebAudio chiptune voices.
//
// ── Song notation ─────────────────────────────────────────────────────────────
// Melodies (lead / harm / bassN) are strings of tokens separated by spaces; `|` marks a
// bar line (checked: every bar must add up to the song's `bar` length in beats).
//   note   = pitch + octave + optional length      c5q  f#4e.  bb5h
//   rest   = -                                     -q
//   tie    = ~   (extends the previous note)       a5h | ~q
//   length = w h q e s (whole, half, quarter, eighth, sixteenth), t = triplet eighth,
//            a trailing `.` dots it. A token without a length reuses the previous one.
// Chords are one bar per `|`, 1+ chord symbols per bar sharing it evenly (`%` repeats):
//   "D | A/C# | Bm7 | G A"
// Bass / arp / drums are sequences of named one-bar step patterns ("b1*3 b2", `-` = tacet):
//   bass  "1-..5-8-"   chord degrees (1 3 5 7 8, v = fifth below, 2 4 6 b 9), - hold, . rest
//   arp   "0213"       chord-tone ladder index (0 = root, going up), * = chord stab
//   drums { k:'x...', s:'..x.' }   x hit, X accent, o ghost; instruments in DRUMS below
// harm may also be "@chord" (chord tone under the lead), "@3rd"/"@6th" (diatonic
// parallel), "@oct" (octave below) or "@oct+" (octave above).

const PC = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const LEN = { w: 4, h: 2, q: 1, e: 0.5, s: 0.25, t: 1 / 3 };
const EPS = 1e-6;

const QUAL = {
  '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11],
  dim: [0, 3, 6], m7b5: [0, 3, 6, 10], sus4: [0, 5, 7], sus2: [0, 2, 7], 5: [0, 7],
  aug: [0, 4, 8], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9], add9: [0, 4, 7, 14], '7sus4': [0, 5, 7, 10],
};
const MODES = {
  major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10], lydian: [0, 2, 4, 6, 7, 9, 11], mixolydian: [0, 2, 4, 5, 7, 9, 10],
  harmonic: [0, 2, 3, 5, 7, 8, 11], pentatonic: [0, 2, 4, 7, 9], pentminor: [0, 3, 5, 7, 10],
};
const BASS_DEG = { 2: 2, 4: 5, 6: 9, b: 10, 8: 12, 9: 14 };
export const DRUMS = {
  k: 'kick', s: 'snare', h: 'hat', o: 'open hat', t: 'low tom', T: 'high tom', c: 'crash',
  r: 'rim tick', b: 'wood block', a: 'anvil', p: 'clap', m: 'shaker', d: 'hand drum (low)', e: 'hand drum (high)',
};
const HIT = { x: 0.8, X: 1, o: 0.45 };

function pcOf(name) {
  const p = PC[name[0].toLowerCase()];
  return (p + (name[1] === '#' ? 1 : name[1] === 'b' ? -1 : 0) + 12) % 12;
}

// "d major" → { root, pcs:Set, steps:[...] }
export function parseScale(str) {
  const [r, mode = 'major'] = String(str || 'c major').trim().toLowerCase().split(/\s+/);
  const iv = MODES[mode];
  if (!iv) throw new Error(`unknown mode "${mode}"`);
  const root = pcOf(r);
  return { root, mode, steps: iv, pcs: new Set(iv.map((i) => (root + i) % 12)) };
}

export function parseNotes(str, bar, label = 'notes') {
  const notes = [];
  let t = 0, len = 1, last = null, barStart = 0, barNo = 1;
  const toks = String(str).replace(/\|/g, ' | ').trim().split(/\s+/).filter(Boolean);
  const closeBar = () => {
    if (Math.abs(t - barStart) < EPS) return; // empty (leading/trailing/double bar line)
    if (Math.abs(t - barStart - bar) > EPS) throw new Error(`${label}: bar ${barNo} is ${+(t - barStart).toFixed(3)} beats, expected ${bar}`);
    barNo++; barStart = t;
  };
  for (const tok of toks) {
    if (tok === '|') { closeBar(); continue; }
    const m = /^(?:([a-g])([#b]?)(\d)|(-)|(~))([whqest]?)(\.?)$/.exec(tok);
    if (!m || (m[7] && !m[6])) throw new Error(`${label}: bad token "${tok}" in bar ${barNo}`);
    if (m[6]) len = LEN[m[6]] * (m[7] ? 1.5 : 1);
    if (m[1]) {
      last = { t, d: len, n: 12 * (Number(m[3]) + 1) + PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) };
      notes.push(last);
    } else if (m[4]) last = null;
    else if (last) last.d += len;
    t += len;
    if (t - barStart > bar + EPS) throw new Error(`${label}: bar ${barNo} overflows (${+(t - barStart).toFixed(3)} > ${bar} beats) at "${tok}"`);
  }
  closeBar();
  return { notes, beats: t, bars: barNo - 1 };
}

export function parseChords(str, bar, label = 'chords') {
  const out = [];
  const bars = String(str).split('|').map((s) => s.trim()).filter(Boolean);
  let prev = null;
  bars.forEach((b, bi) => {
    const syms = b.split(/\s+/);
    const d = bar / syms.length;
    syms.forEach((sym, si) => {
      let c;
      if (sym === '%') { if (!prev) throw new Error(`${label}: "%" with no previous chord`); c = { ...prev }; } else {
        const m = /^([A-G][#b]?)(maj7|m7b5|7sus4|sus4|sus2|add9|dim|aug|m7|m6|m|7|6|5)?(?:\/([A-G][#b]?))?$/.exec(sym);
        if (!m) throw new Error(`${label}: bad chord "${sym}" in bar ${bi + 1}`);
        c = { name: sym, root: pcOf(m[1]), iv: QUAL[m[2] || ''], bass: m[3] ? pcOf(m[3]) : pcOf(m[1]) };
      }
      c.t = bi * bar + si * d; c.d = d;
      out.push(c); prev = c;
    });
  });
  return { chords: out, bars: bars.length };
}

function expandPats(str, bars, label) {
  const out = [];
  for (const tok of String(str).trim().split(/\s+/)) {
    const m = /^([^*]+)(?:\*(\d+))?$/.exec(tok);
    for (let i = 0, n = m[2] ? Number(m[2]) : 1; i < n; i++) out.push(m[1]);
  }
  if (out.length === 1 && bars > 1) while (out.length < bars) out.push(out[0]);
  if (out.length !== bars) throw new Error(`${label}: ${out.length} bars of patterns, section has ${bars}`);
  return out;
}

const place = (pc, lo) => lo + ((pc - lo) % 12 + 12) % 12; // lowest note with pitch class pc at or above lo
const chordAt = (chords, t) => { let c = chords[0]; for (const x of chords) { if (x.t <= t + EPS) c = x; else break; } return c; };

function ladder(ch, idx, lo) {
  const tones = ch.iv.filter((v) => v < 12);
  const n = tones.length;
  return place(ch.root, lo) + tones[idx % n] + 12 * Math.floor(idx / n);
}

function bassNote(ch, c, lo) {
  const root = place(ch.root, lo);
  if (c === '1') return ch.bass === ch.root ? root : place(ch.bass, lo);
  if (c === '3') return root + ch.iv[1];
  if (c === '5') return root + (ch.iv[2] === undefined ? 7 : ch.iv[2]);
  if (c === 'v') return root + (ch.iv[2] === undefined ? 7 : ch.iv[2]) - 12;
  if (c === '7') return root + (ch.iv[3] && ch.iv[3] < 12 ? ch.iv[3] : 10);
  if (BASS_DEG[c] !== undefined) return root + BASS_DEG[c];
  return null;
}

function harmonise(mode, lead, chords, scale) {
  const out = [];
  for (const n of lead) {
    let p = null;
    if (mode === '@oct') p = n.n - 12;
    else if (mode === '@oct+') p = n.n + 12;
    else if (mode === '@chord') {
      const ch = chordAt(chords, n.t);
      for (let c = n.n - 3; c >= n.n - 10 && p === null; c--) if (ch.iv.some((v) => ((c - ch.root - v) % 12 + 12) % 12 === 0)) p = c;
      if (p === null) p = n.n - 12;
    } else if (mode === '@3rd' || mode === '@6th') {
      const down = mode === '@3rd' ? 2 : 5;
      const deg = scale.steps.indexOf(((n.n - scale.root) % 12 + 12) % 12);
      if (deg < 0) p = n.n - (mode === '@3rd' ? 3 : 8);
      else {
        const L = scale.steps.length, k = deg - down, o = Math.floor(k / L);
        p = n.n - scale.steps[deg] + scale.steps[((k % L) + L) % L] + 12 * o;
      }
    } else throw new Error(`unknown harmony mode "${mode}"`);
    out.push({ t: n.t, d: n.d, n: p });
  }
  return out;
}

// Compile a song definition into a flat, time-sorted event list for one loop.
export function compileSong(song) {
  const bar = song.bar || 4;
  const scale = parseScale(song.scale || song.key);
  const tr = song.transpose || 0;
  const pats = song.pats || {};
  const range = { bass: 36, arp: 60, pad: 55, ...(song.range || {}) };
  const events = [];
  const info = { id: song.id, bars: 0, sections: [], voices: {}, warnings: [] };
  const order = String(song.form).trim().split(/\s+/);
  let t0 = 0;
  const push = (v, t, d, n, vel) => {
    events.push({ t: t0 + t, d, v, n, vel });
    info.voices[v] = (info.voices[v] || 0) + 1;
  };
  for (const name of order) {
    const sec = song.sections[name];
    if (!sec) throw new Error(`${song.id}: form references unknown section "${name}"`);
    const L = `${song.id}/${name}`;
    const { chords, bars } = parseChords(sec.chords, bar, `${L} chords`);
    const beats = bars * bar;
    const dyn = sec.dyn === undefined ? 1 : sec.dyn;
    const lens = { chords: bars };
    let lead = null;
    for (const v of ['lead', 'harm', 'bassN']) {
      const src = sec[v];
      if (!src) continue;
      let notes;
      if (src[0] === '@') {
        if (!lead) throw new Error(`${L}: ${v} "${src}" needs a lead`);
        notes = harmonise(src, lead, chords, scale);
      } else {
        const r = parseNotes(src, bar, `${L} ${v}`);
        if (r.bars !== bars) throw new Error(`${L} ${v}: ${r.bars} bars, section has ${bars}`);
        notes = r.notes; lens[v] = r.bars;
      }
      if (v === 'lead') lead = notes;
      const key = v === 'bassN' ? 'bass' : v;
      for (const n of notes) push(key, n.t, n.d, n.n + tr, dyn * (Math.abs(n.t - Math.round(n.t)) < EPS ? 1 : 0.9));
    }
    for (const v of ['bass', 'arp', 'drums']) {
      if (!sec[v]) continue;
      const list = expandPats(sec[v], bars, `${L} ${v}`);
      lens[v] = list.length;
      list.forEach((pn, bi) => {
        if (pn === '-') return;
        const pat = pats[pn];
        if (pat === undefined) throw new Error(`${L} ${v}: unknown pattern "${pn}"`);
        const bt = bi * bar;
        if (v === 'drums') {
          if (typeof pat !== 'object') throw new Error(`${L}: drum pattern "${pn}" must be an object`);
          for (const k of Object.keys(pat)) {
            if (!DRUMS[k]) throw new Error(`${L}: unknown drum "${k}" in pattern "${pn}"`);
            const row = pat[k].replace(/\s+/g, ''), step = bar / row.length;
            for (let i = 0; i < row.length; i++) {
              const c = row[i];
              if (c === '.') continue;
              if (!HIT[c]) throw new Error(`${L}: bad drum step "${c}" in pattern "${pn}"`);
              push('drum', bt + i * step, step, k, HIT[c] * dyn);
            }
          }
          return;
        }
        if (typeof pat !== 'string') throw new Error(`${L}: ${v} pattern "${pn}" must be a string`);
        const row = pat.replace(/\s+/g, ''), step = bar / row.length;
        for (let i = 0; i < row.length; i++) {
          const c = row[i];
          if (c === '.' || c === '-') continue;
          let d = step;
          while (row[i + (d / step)] === '-') d += step;
          const ch = chordAt(chords, bt + i * step);
          let n;
          if (v === 'bass') {
            n = bassNote(ch, c, range.bass);
            if (n === null) throw new Error(`${L}: bad bass step "${c}" in pattern "${pn}"`);
            n += tr;
          } else if (c === '*') n = [0, 1, 2].map((k) => ladder(ch, k, range.arp) + tr);
          else {
            const idx = parseInt(c, 16);
            if (Number.isNaN(idx)) throw new Error(`${L}: bad arp step "${c}" in pattern "${pn}"`);
            n = ladder(ch, idx, range.arp) + tr;
          }
          push(v, bt + i * step, d, n, dyn);
        }
      });
    }
    if (sec.pad) {
      let cur = null;
      for (const ch of chords) {
        if (cur && cur.name === ch.name && Math.abs(cur.t + cur.d - ch.t) < EPS) { cur.d += ch.d; continue; }
        cur = { name: ch.name, t: ch.t, d: ch.d, n: ch.iv.map((v) => place(ch.root + v, range.pad) + tr).sort((a, b) => a - b) };
        events.push(cur); // patched below (shares fields with the event shape)
        cur.v = 'pad'; cur.vel = dyn; cur.t0 = t0;
        info.voices.pad = (info.voices.pad || 0) + 1;
      }
    }
    info.sections.push({ name, bars, lens });
    info.bars += bars;
    t0 += beats;
  }
  for (const e of events) if (e.t0 !== undefined) { e.t += e.t0; delete e.t0; delete e.name; }
  // Swing: delay every off-beat subdivision.
  if (song.swing) {
    const u = song.swingUnit || 0.5;
    for (const e of events) {
      const p = e.t / u, r = Math.round(p);
      if (Math.abs(p - r) < 1e-4 && r % 2 === 1) { e.t += song.swing * u; if (e.v !== 'drum') e.d = Math.max(u * 0.4, e.d - song.swing * u); }
    }
  }
  events.sort((a, b) => a.t - b.t);
  const loopBeats = info.bars * bar;
  // Notes must not ring past the loop point by more than a bar (ties across the seam are fine).
  for (const e of events) if (e.t + e.d > loopBeats + bar + EPS) info.warnings.push(`${e.v} note at beat ${e.t} overruns the loop`);
  return { id: song.id, song, bpm: song.bpm, bar, loopBeats, events, info, scale };
}

// ── Playback ──────────────────────────────────────────────────────────────────

const VOICE_DEFAULTS = {
  lead: { wave: 'p25', vol: 0.2, a: 0.006, d: 0.14, s: 0.62, r: 0.06, gate: 0.9, echo: 0.28, vib: { rate: 5.6, depth: 9, delay: 0.2 } },
  harm: { wave: 'p50', vol: 0.1, a: 0.006, d: 0.14, s: 0.6, r: 0.06, gate: 0.88, echo: 0.2 },
  bass: { wave: 'tri', vol: 0.42, a: 0.004, d: 0.25, s: 0.75, r: 0.04, gate: 0.9, echo: 0 },
  arp: { wave: 'p12', vol: 0.075, a: 0.002, d: 0.07, s: 0.25, r: 0.05, gate: 0.8, echo: 0.35 },
  pad: { wave: 'tri', vol: 0.05, a: 0.22, d: 0.6, s: 0.85, r: 0.35, gate: 1, echo: 0.15, detune: 7, lp: 1800 },
  drum: { vol: 1, echo: 0.04 },
};
const DRUM_LEVEL = { k: 0.95, s: 0.5, h: 0.15, o: 0.15, t: 0.6, T: 0.5, c: 0.26, r: 0.3, b: 0.32, a: 0.34, p: 0.42, m: 0.11, d: 0.75, e: 0.36 };
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

class Track {
  constructor(player, comp, t0) {
    const ctx = player.ctx, song = comp.song;
    this.player = player; this.ctx = ctx; this.comp = comp; this.id = comp.id;
    this.spb = 60 / comp.bpm;
    this.loopSec = comp.loopBeats * this.spb;
    this.t0 = t0; this.i = 0; this.loop = 0; this.dead = false;
    this.scheduled = 0;
    this.out = ctx.createGain();
    this.out.gain.value = 0;
    this.mix = ctx.createGain();
    this.mix.gain.value = song.gain === undefined ? 1 : song.gain;
    this.mix.connect(this.out);
    this.out.connect(player.dest);
    // Echo send: delay → low-passed feedback.
    const e = { time: 0.75, fb: 0.32, level: 0.6, lp: 2600, ...(song.echo || {}) };
    this.send = ctx.createGain();
    const delay = ctx.createDelay(2), fb = ctx.createGain(), lp = ctx.createBiquadFilter(), wet = ctx.createGain();
    delay.delayTime.value = Math.min(1.9, e.time * this.spb);
    fb.gain.value = Math.min(0.8, e.fb); wet.gain.value = e.level;
    lp.type = 'lowpass'; lp.frequency.value = e.lp;
    this.send.connect(delay); delay.connect(lp); lp.connect(fb); fb.connect(delay); lp.connect(wet); wet.connect(this.mix);
    this.fbGain = fb;
    this.ch = {};
    this.lfos = [];
    for (const k of Object.keys(VOICE_DEFAULTS)) {
      const cfg = { ...VOICE_DEFAULTS[k], ...((song.voices || {})[k] || {}) };
      const input = ctx.createGain();
      let tail = input;
      if (cfg.lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cfg.lp; f.Q.value = 0.4; input.connect(f); tail = f; }
      tail.connect(this.mix);
      if (cfg.echo) { const s = ctx.createGain(); s.gain.value = cfg.echo; tail.connect(s); s.connect(this.send); }
      const ch = { cfg, input, lfo: null };
      if (cfg.vib) {
        ch.lfo = ctx.createOscillator(); ch.lfo.frequency.value = cfg.vib.rate; ch.lfo.start(t0);
        this.lfos.push(ch.lfo);
      }
      this.ch[k] = ch;
    }
  }

  fadeIn(t, dur) {
    const g = this.out.gain;
    g.setValueAtTime(0, t); g.linearRampToValueAtTime(1, t + Math.max(0.01, dur));
  }

  stop(t, dur) {
    if (this.dead) return;
    this.dead = true;
    const g = this.out.gain;
    try { g.cancelScheduledValues(t); } catch (e) { /* ignore */ }
    g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + dur);
    const kill = () => {
      try { this.out.disconnect(); this.fbGain.gain.value = 0; } catch (e) { /* ignore */ }
      for (const l of this.lfos) { try { l.stop(); l.disconnect(); } catch (e) { /* ignore */ } }
    };
    if (this.player.offline) return; // rendered contexts are thrown away whole
    setTimeout(kill, (dur + 0.25) * 1000);
  }

  // Schedule every event that starts before `until`. Events that are already in the past
  // (a throttled tab, a long frame) are skipped, never bunched up.
  schedule(now, until) {
    if (this.dead) return;
    const ev = this.comp.events, n = ev.length, beats = this.comp.loopBeats, spb = this.spb;
    if (!n) return;
    const at = () => this.t0 + (this.loop * beats + ev[this.i].t) * spb;
    if (at() < now - 0.25) { // far behind: jump straight to the present
      const pos = (now - this.t0) / spb;
      this.loop = Math.max(0, Math.floor(pos / beats));
      const rel = pos - this.loop * beats;
      let lo = 0, hi = n;
      while (lo < hi) { const mid = (lo + hi) >> 1; if (ev[mid].t < rel) lo = mid + 1; else hi = mid; }
      this.i = lo;
      if (this.i >= n) { this.i = 0; this.loop++; }
    }
    let guard = 0;
    while (guard++ < 4000) {
      const t = at();
      if (t >= until) break;
      if (t >= now - 0.03) { this.fire(ev[this.i], Math.max(t, now)); this.scheduled++; }
      if (++this.i >= n) { this.i = 0; this.loop++; }
    }
  }

  fire(e, t) {
    const d = e.d * this.spb;
    if (e.v === 'drum') this.drum(e.n, t, e.vel);
    else if (Array.isArray(e.n)) for (const m of e.n) this.note(this.ch[e.v], t, d, m, e.vel / Math.sqrt(e.n.length) * 1.25);
    else this.note(this.ch[e.v], t, d, e.n, e.vel);
  }

  note(ch, t, dur, midi, vel) {
    const ctx = this.ctx, c = ch.cfg, f = mtof(midi + (c.oct || 0) * 12);
    const peak = c.vol * vel;
    if (peak <= 0) return;
    const g = ctx.createGain();
    g.connect(ch.input);
    const oscs = [];
    let end;
    if (c.wave === 'bell') {
      // FM bell: sine carrier, inharmonic modulator with a fast-decaying index.
      const car = ctx.createOscillator(), mod = ctx.createOscillator(), mg = ctx.createGain();
      car.frequency.setValueAtTime(f, t); mod.frequency.setValueAtTime(f * (c.ratio || 3.5), t);
      mg.gain.setValueAtTime(f * (c.index === undefined ? 1.4 : c.index), t); mg.gain.setTargetAtTime(0, t, 0.09);
      mod.connect(mg); mg.connect(car.frequency); car.connect(g);
      const dec = c.d || 0.3;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + 0.003);
      g.gain.setTargetAtTime(0, t + 0.003, dec / 2.5);
      end = t + Math.min(dur + 0.3, dec * 2.2) + 0.05;
      g.gain.setTargetAtTime(0, end - 0.05, 0.012);
      oscs.push(car, mod);
    } else {
      const a = Math.min(c.a, dur * 0.35), off = t + Math.max(0.03, dur * c.gate - 0.004);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a);
      g.gain.setTargetAtTime(peak * c.s, t + a, c.d / 3);
      g.gain.setTargetAtTime(0, off, c.r / 4);
      end = off + c.r * 1.6 + 0.02;
      const det = c.detune ? [-c.detune, c.detune] : [0];
      for (const dt of det) {
        const o = ctx.createOscillator();
        this.player.setWave(o, c.wave);
        o.frequency.setValueAtTime(f, t);
        if (dt) o.detune.setValueAtTime(dt, t);
        if (c.bend) { o.detune.setValueAtTime(c.bend + dt, t); o.detune.linearRampToValueAtTime(dt, t + 0.06); }
        o.connect(g);
        oscs.push(o);
      }
      if (ch.lfo && dur > c.vib.delay + 0.08) {
        const lg = ctx.createGain();
        lg.gain.setValueAtTime(0, t + c.vib.delay); lg.gain.linearRampToValueAtTime(c.vib.depth, t + c.vib.delay + 0.12);
        ch.lfo.connect(lg);
        for (const o of oscs) lg.connect(o.detune);
        g._lg = lg;
      }
    }
    for (const o of oscs) { o.start(t); o.stop(end); }
    oscs[0].onended = () => {
      try { g.disconnect(); if (g._lg) { ch.lfo.disconnect(g._lg); g._lg.disconnect(); } } catch (e) { /* ignore */ }
    };
  }

  // One-shot helpers for the drum kit.
  _osc(type, f0, f1, ft, t, a, d, gain, dest) {
    const ctx = this.ctx, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + ft);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + a);
    g.gain.exponentialRampToValueAtTime(gain * 0.001, t + a + d);
    o.connect(g); g.connect(dest);
    o.start(t); o.stop(t + a + d + 0.01);
    o.onended = () => { try { g.disconnect(); } catch (e) { /* ignore */ } };
  }

  _noise(type, freq, q, t, a, d, gain, dest) {
    const ctx = this.ctx, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    const buf = this.player.noise;
    src.buffer = buf; src.loop = true;
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + a);
    g.gain.exponentialRampToValueAtTime(gain * 0.001, t + a + d);
    src.connect(f); f.connect(g); g.connect(dest);
    src.start(t, Math.random() * (buf.duration - 0.1)); src.stop(t + a + d + 0.01);
    src.onended = () => { try { g.disconnect(); } catch (e) { /* ignore */ } };
  }

  drum(k, t, vel) {
    const ch = this.ch.drum, out = ch.input;
    const v = vel * ch.cfg.vol * (DRUM_LEVEL[k] || 0.3);
    switch (k) {
      case 'k': this._osc('sine', 165, 46, 0.085, t, 0.001, 0.17, v, out); this._osc('triangle', 900, 200, 0.012, t, 0.0005, 0.014, v * 0.35, out); break;
      case 's': this._noise('bandpass', 2400, 0.6, t, 0.001, 0.13, v, out); this._osc('triangle', 200, 150, 0.05, t, 0.001, 0.07, v * 0.6, out); break;
      case 'h': this._noise('highpass', 7500, 0.7, t, 0.001, 0.035, v, out); break;
      case 'o': this._noise('highpass', 6500, 0.7, t, 0.001, 0.2, v, out); break;
      case 't': this._osc('sine', 135, 78, 0.12, t, 0.001, 0.2, v, out); break;
      case 'T': this._osc('sine', 210, 125, 0.1, t, 0.001, 0.17, v, out); break;
      case 'c': this._noise('highpass', 4200, 0.5, t, 0.002, 0.9, v, out); this._noise('bandpass', 9000, 1.5, t, 0.002, 0.5, v * 0.6, out); break;
      case 'r': this._osc('square', 1750, 0, 0, t, 0.0005, 0.016, v * 0.6, out); this._noise('bandpass', 3800, 4, t, 0.0005, 0.012, v, out); break;
      case 'b': this._osc('sine', 880, 640, 0.02, t, 0.0005, 0.045, v, out); this._osc('square', 1320, 0, 0, t, 0.0005, 0.008, v * 0.25, out); break;
      case 'a': // anvil: inharmonic square partials + a hammer click
        this._osc('square', 1244, 0, 0, t, 0.0005, 0.22, v * 0.4, out); this._osc('square', 1871, 0, 0, t, 0.0005, 0.16, v * 0.3, out);
        this._osc('square', 2514, 0, 0, t, 0.0005, 0.1, v * 0.22, out); this._noise('bandpass', 3200, 1.5, t, 0.0005, 0.03, v * 0.9, out);
        this._osc('sine', 190, 90, 0.04, t, 0.001, 0.06, v * 0.7, out); break;
      case 'p': for (let i = 0; i < 3; i++) this._noise('bandpass', 1300, 1.1, t + i * 0.011, 0.001, i === 2 ? 0.11 : 0.012, v, out); break;
      case 'm': this._noise('highpass', 5200, 0.8, t, 0.012, 0.04, v, out); break;
      case 'd': this._osc('sine', 98, 58, 0.1, t, 0.002, 0.26, v, out); this._noise('lowpass', 420, 0.7, t, 0.001, 0.05, v * 0.5, out); break;
      case 'e': this._noise('bandpass', 2300, 3.5, t, 0.0005, 0.05, v, out); this._osc('sine', 540, 430, 0.03, t, 0.0005, 0.05, v * 0.7, out); break;
      default: break;
    }
  }
}

export class MusicPlayer {
  // ctx: AudioContext; dest: node to play into; res: { noise: AudioBuffer, setWave(osc, name) }
  constructor(ctx, dest, res, songs, opts = {}) {
    this.ctx = ctx; this.dest = dest; this.noise = res.noise; this.setWave = res.setWave;
    this.songs = songs; this.offline = !!opts.offline;
    this.cache = new Map();
    this.track = null; this.id = null;
    this.warned = new Set();
  }

  compiled(id) {
    if (this.cache.has(id)) return this.cache.get(id);
    let c = null;
    const song = this.songs[id];
    if (song) { try { c = compileSong(song); } catch (e) { c = null; this.warn(id, `music "${id}" failed to compile: ${e.message}`); } }
    this.cache.set(id, c);
    return c;
  }

  warn(id, msg) {
    if (this.warned.has(id)) return;
    this.warned.add(id);
    if (typeof console !== 'undefined' && console.warn) console.warn('[audio] ' + msg);
  }

  // Start a track (cross-fading from the current one). Unknown ids just fade the music out.
  play(id, fade = 0.6) {
    if (id === this.id) return;
    const now = this.ctx.currentTime;
    const had = !!this.track;
    if (this.track) { this.track.stop(now, fade); this.track = null; }
    this.id = id;
    if (id === null || id === undefined) return;
    const comp = this.compiled(id);
    if (!comp) { this.warn(id, `unknown music track "${id}"`); return; }
    const tr = new Track(this, comp, now + 0.06);
    tr.fadeIn(now, had ? fade : 0.04);
    this.track = tr;
  }

  tick(lookahead) {
    if (!this.track) return;
    const now = this.ctx.currentTime;
    this.track.schedule(now, now + lookahead);
  }
}
