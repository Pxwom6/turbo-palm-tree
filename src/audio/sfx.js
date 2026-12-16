// Skybreak sound effects: every sound is a small recipe built from two primitives,
// tone() (oscillator with a pitch sweep / FM / filter) and noise() (filtered noise burst),
// each with an attack–hold–decay envelope. Recipes receive a patch `P`:
//   P.tone({ type, f, f1, ft, f2, ft2, t, a, h, d, g, lp, lp1, fm:{ratio,index,d}, vib:{rate,depth}, lin, fixed })
//   P.noise({ fl, ff, ff1, fft, ff2, fft2, q, t, a, h, d, g, lin })
//   P.drive(amount)   soft saturation on the whole patch (weight for the big hits)
// Frequencies are multiplied by a small random pitch factor per trigger (unless `fixed`).

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];

// name → { make(P), vol, prio, vary (semitones of random pitch spread), len (rough seconds) }
const def = (vol, prio, vary, make) => ({ vol, prio, vary, make });

export const SFX = {
  // ── movement ────────────────────────────────────────────────────────────────
  jump: def(0.7, 1, 0.5, (P) => {
    P.tone({ type: 'p25', f: 300, f1: 650, ft: 0.09, a: 0.004, d: 0.11, g: 0.5 });
    P.noise({ fl: 'bandpass', ff: 1800, q: 1, a: 0.004, d: 0.05, g: 0.2 });
  }),
  djump: def(0.7, 1, 0.5, (P) => {
    P.tone({ type: 'p12', f: 480, f1: 1060, ft: 0.08, a: 0.003, d: 0.12, g: 0.45 });
    P.tone({ type: 'sine', f: 1320, f1: 2090, ft: 0.1, t: 0.03, a: 0.004, d: 0.13, g: 0.28 });
  }),
  land: def(0.55, 1, 0.8, (P) => {
    P.tone({ type: 'sine', f: 150, f1: 55, ft: 0.07, d: 0.1, g: 0.8 });
    P.noise({ fl: 'lowpass', ff: 1300, ff1: 300, fft: 0.06, d: 0.07, g: 0.5 });
  }),
  dash: def(0.8, 1, 0.6, (P) => {
    P.noise({ fl: 'bandpass', ff: 700, ff1: 2700, fft: 0.1, q: 1.2, a: 0.01, d: 0.13, g: 0.6 });
    P.tone({ type: 'sawtooth', f: 140, f1: 70, ft: 0.08, d: 0.09, g: 0.3, lp: 900 });
  }),
  dodge: def(0.75, 1, 0.6, (P) => {
    P.noise({ fl: 'bandpass', ff: 3200, ff1: 1000, fft: 0.1, q: 2, a: 0.015, d: 0.1, g: 0.6 });
    P.tone({ type: 'sine', f: 1040, f1: 520, ft: 0.1, a: 0.01, d: 0.1, g: 0.18 });
  }),
  ledge: def(0.7, 1, 0.4, (P) => {
    P.noise({ fl: 'bandpass', ff: 2600, q: 3, d: 0.025, g: 0.7 });
    P.tone({ type: 'square', f: 340, f1: 300, ft: 0.04, d: 0.05, g: 0.3, lp: 2000 });
    P.tone({ type: 'triangle', f: 660, t: 0.035, d: 0.07, g: 0.4 });
  }),
  whoosh: def(0.8, 1, 0.8, (P) => {
    P.noise({ fl: 'bandpass', ff: 500, ff1: 2300, fft: 0.14, ff2: 600, fft2: 0.2, q: 1.4, a: 0.08, d: 0.28, g: 0.7 });
    P.tone({ type: 'sine', f: 260, f1: 520, ft: 0.14, f2: 180, ft2: 0.2, a: 0.08, d: 0.25, g: 0.1 });
  }),
  // ── swings: air swishes, small → large ──────────────────────────────────────
  swingS: def(0.75, 0, 1.2, (P) => {
    P.noise({ fl: 'bandpass', ff: 3700, ff1: 1700, fft: 0.06, q: 1.4, a: 0.012, d: 0.06, g: 0.7 });
  }),
  swingM: def(0.8, 0, 1.2, (P) => {
    P.noise({ fl: 'bandpass', ff: 2700, ff1: 1000, fft: 0.1, q: 1.6, a: 0.02, d: 0.1, g: 0.75 });
    P.tone({ type: 'sine', f: 520, f1: 210, ft: 0.1, a: 0.02, d: 0.08, g: 0.1 });
  }),
  swingL: def(0.85, 0, 1.2, (P) => {
    P.noise({ fl: 'bandpass', ff: 1800, ff1: 480, fft: 0.17, q: 1.8, a: 0.035, d: 0.17, g: 0.8 });
    P.noise({ fl: 'lowpass', ff: 420, a: 0.03, d: 0.15, g: 0.4 });
    P.tone({ type: 'sine', f: 250, f1: 85, ft: 0.16, a: 0.02, d: 0.16, g: 0.3 });
  }),
  // ── impacts: weight grows S → L ─────────────────────────────────────────────
  hitS: def(0.62, 2, 0.9, (P) => {
    P.noise({ fl: 'highpass', ff: 1500, d: 0.03, g: 0.5 });
    P.tone({ type: 'square', f: 340, f1: 150, ft: 0.04, d: 0.055, g: 0.4, lp: 2400 });
    P.tone({ type: 'sine', f: 210, f1: 90, ft: 0.05, d: 0.07, g: 0.6 });
  }),
  hitM: def(0.8, 3, 0.9, (P) => {
    P.drive(1.2);
    P.tone({ type: 'sine', f: 230, f1: 60, ft: 0.09, d: 0.14, g: 0.9 });
    P.noise({ fl: 'bandpass', ff: 1900, q: 0.8, d: 0.07, g: 0.6 });
    P.tone({ type: 'p25', f: 420, f1: 110, ft: 0.06, d: 0.08, g: 0.3, lp: 3000 });
    P.noise({ fl: 'highpass', ff: 4000, d: 0.02, g: 0.4 });
  }),
  hitL: def(1, 5, 0.7, (P) => {
    P.drive(2.6);
    P.tone({ type: 'sine', f: 175, f1: 36, ft: 0.22, a: 0.001, d: 0.4, g: 1 });
    P.tone({ type: 'sawtooth', f: 320, f1: 45, ft: 0.16, d: 0.22, g: 0.4, lp: 1800, lp1: 200 });
    P.noise({ fl: 'lowpass', ff: 5500, ff1: 250, fft: 0.25, d: 0.32, g: 0.85 });
    P.noise({ fl: 'highpass', ff: 3500, d: 0.035, g: 0.7 });
    P.noise({ fl: 'lowpass', ff: 180, t: 0.05, a: 0.03, d: 0.5, g: 0.45 });
    P.tone({ type: 'sine', f: 64, f1: 40, ft: 0.3, t: 0.09, a: 0.01, d: 0.32, g: 0.4 });
  }),
  hitFire: def(0.82, 3, 0.9, (P) => {
    P.drive(1.3);
    P.tone({ type: 'sine', f: 210, f1: 66, ft: 0.08, d: 0.13, g: 0.8 });
    P.noise({ fl: 'bandpass', ff: 600, ff1: 1900, fft: 0.2, q: 0.9, a: 0.01, d: 0.34, g: 0.6 });
    P.noise({ fl: 'highpass', ff: 2500, d: 0.03, g: 0.4 });
    for (let i = 0; i < 5; i++) P.noise({ fl: 'highpass', ff: 3000, t: rnd(0.05, 0.3), d: 0.012, g: 0.3 });
  }),
  hitElec: def(0.78, 3, 0.9, (P) => {
    P.tone({ type: 'sine', f: 200, f1: 70, ft: 0.07, d: 0.1, g: 0.7 });
    for (let i = 0; i < 9; i++) P.tone({ type: 'square', f: rnd(700, 2700), t: i * 0.022, a: 0.001, d: 0.02, g: 0.28, lin: true });
    P.noise({ fl: 'highpass', ff: 5000, a: 0.002, d: 0.2, g: 0.3 });
    P.tone({ type: 'p12', f: 1800, f1: 300, ft: 0.2, d: 0.2, g: 0.16 });
  }),
  hitIce: def(0.78, 3, 0.9, (P) => {
    P.tone({ type: 'sine', f: 220, f1: 80, ft: 0.06, d: 0.09, g: 0.65 });
    P.noise({ fl: 'highpass', ff: 6000, d: 0.12, g: 0.45 });
    [2093, 2794, 3520, 4186].forEach((f, i) => P.tone({ type: 'sine', f, t: i * 0.022, d: 0.22 - i * 0.03, g: 0.22, fm: { ratio: 3.01, index: 1.2, d: 0.08 } }));
  }),
  hitSlash: def(0.72, 3, 0.9, (P) => {
    P.noise({ fl: 'highpass', ff: 6500, ff1: 1800, fft: 0.07, a: 0.002, d: 0.09, g: 0.65 });
    P.tone({ type: 'sawtooth', f: 1100, f1: 320, ft: 0.05, d: 0.06, g: 0.3 });
    P.tone({ type: 'sine', f: 190, f1: 80, ft: 0.05, d: 0.07, g: 0.5 });
    P.tone({ type: 'sine', f: 2600, d: 0.1, g: 0.14, fm: { ratio: 1.41, index: 2, d: 0.1 } });
  }),
  hitSlashL: def(0.95, 5, 0.7, (P) => {
    P.drive(1.8);
    P.noise({ fl: 'highpass', ff: 6000, ff1: 1200, fft: 0.12, a: 0.002, d: 0.16, g: 0.7 });
    P.tone({ type: 'sawtooth', f: 1300, f1: 200, ft: 0.09, d: 0.12, g: 0.35 });
    P.tone({ type: 'sine', f: 155, f1: 40, ft: 0.18, d: 0.32, g: 0.95 });
    P.noise({ fl: 'lowpass', ff: 3000, ff1: 300, fft: 0.18, d: 0.22, g: 0.5 });
    P.tone({ type: 'sine', f: 3100, d: 0.42, g: 0.16, fm: { ratio: 1.41, index: 3, d: 0.3 } });
  }),
  // ── defence / grabs ─────────────────────────────────────────────────────────
  shieldHit: def(0.6, 2, 0.7, (P) => {
    P.tone({ type: 'sine', f: 320, f1: 190, ft: 0.08, d: 0.12, g: 0.6 });
    P.tone({ type: 'sine', f: 620, d: 0.14, g: 0.3, fm: { ratio: 2.01, index: 1.5, d: 0.1 } });
    P.noise({ fl: 'lowpass', ff: 900, d: 0.04, g: 0.4 });
  }),
  shieldBreak: def(0.95, 6, 0.4, (P) => {
    P.drive(1.4);
    P.noise({ fl: 'highpass', ff: 3000, a: 0.002, d: 0.45, g: 0.55 });
    for (let i = 0; i < 9; i++) P.tone({ type: i % 2 ? 'sine' : 'p12', f: rnd(1600, 5200), t: rnd(0, 0.3), d: rnd(0.08, 0.2), g: 0.18 });
    P.tone({ type: 'p25', f: 980, f1: 110, ft: 0.5, d: 0.55, g: 0.3, vib: { rate: 22, depth: 40 } });
    P.tone({ type: 'sine', f: 140, f1: 40, ft: 0.25, d: 0.36, g: 0.85 });
    P.noise({ fl: 'lowpass', ff: 2500, ff1: 200, fft: 0.25, d: 0.3, g: 0.5 });
  }),
  parry: def(0.75, 5, 0.3, (P) => {
    P.tone({ type: 'sine', f: 1760, a: 0.001, d: 0.42, g: 0.5, fm: { ratio: 2.76, index: 2.5, d: 0.12 } });
    P.tone({ type: 'sine', f: 2640, d: 0.3, g: 0.25 });
    P.tone({ type: 'sine', f: 3520, t: 0.03, d: 0.26, g: 0.15 });
    P.noise({ fl: 'highpass', ff: 6000, d: 0.025, g: 0.5 });
    P.tone({ type: 'p12', f: 880, f1: 1760, ft: 0.04, d: 0.06, g: 0.2 });
  }),
  grab: def(0.8, 2, 0.7, (P) => {
    P.noise({ fl: 'bandpass', ff: 1300, q: 1.5, d: 0.045, g: 0.7 });
    P.tone({ type: 'square', f: 170, f1: 250, ft: 0.04, d: 0.06, g: 0.35, lp: 1500 });
    P.noise({ fl: 'lowpass', ff: 500, t: 0.03, d: 0.04, g: 0.4 });
  }),
  throw: def(0.62, 2, 0.7, (P) => {
    P.noise({ fl: 'bandpass', ff: 600, ff1: 2500, fft: 0.12, q: 1.3, a: 0.02, d: 0.15, g: 0.65 });
    P.tone({ type: 'sine', f: 230, f1: 80, ft: 0.09, t: 0.03, d: 0.12, g: 0.7 });
    P.tone({ type: 'p25', f: 300, f1: 720, ft: 0.1, a: 0.01, d: 0.1, g: 0.15 });
  }),
  // ── KO: blast-zone explosion + sparkle ──────────────────────────────────────
  ko: def(1, 8, 0.4, (P) => {
    P.drive(2.2);
    P.tone({ type: 'p12', f: 500, f1: 3300, ft: 0.09, a: 0.002, d: 0.13, g: 0.3 });
    P.tone({ type: 'sine', f: 135, f1: 28, ft: 0.5, a: 0.001, d: 0.9, g: 1 });
    P.noise({ fl: 'lowpass', ff: 9000, ff1: 180, fft: 0.7, a: 0.002, d: 1.0, g: 0.9 });
    P.tone({ type: 'sawtooth', f: 700, f1: 40, ft: 0.45, d: 0.5, g: 0.35, lp: 2500 });
    P.noise({ fl: 'highpass', ff: 6000, t: 0.1, a: 0.05, d: 0.8, g: 0.16 });
    const bells = [2093, 2349, 2637, 3136, 3520, 4186, 4699];
    for (let i = 0; i < 12; i++) {
      P.tone({ type: i % 3 ? 'sine' : 'p12', f: pick(bells), t: 0.14 + i * 0.062 + rnd(0, 0.03), d: 0.2, g: 0.2 * (1 - i / 15), fixed: true });
    }
  }),
  respawn: def(0.7, 4, 0, (P) => {
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
      P.tone({ type: 'triangle', f, t: i * 0.055, a: 0.004, d: 0.24, g: 0.4 });
      P.tone({ type: 'sine', f: f * 2, t: i * 0.055, a: 0.004, d: 0.16, g: 0.12 });
    });
    P.noise({ fl: 'bandpass', ff: 2000, ff1: 6500, fft: 0.35, q: 1.5, a: 0.15, d: 0.25, g: 0.14 });
  }),
  // ── specials ────────────────────────────────────────────────────────────────
  charge: def(0.5, 2, 0.5, (P) => {
    P.tone({ type: 'p25', f: 180, f1: 740, ft: 0.55, a: 0.03, h: 0.4, d: 0.15, g: 0.4, vib: { rate: 14, depth: 25 } });
    P.tone({ type: 'sawtooth', f: 90, f1: 370, ft: 0.55, a: 0.05, h: 0.38, d: 0.15, g: 0.25, lp: 1200 });
    P.noise({ fl: 'bandpass', ff: 800, ff1: 3400, fft: 0.55, q: 2, a: 0.3, d: 0.25, g: 0.18 });
  }),
  shoot: def(0.65, 2, 0.8, (P) => {
    P.tone({ type: 'p25', f: 1500, f1: 280, ft: 0.12, d: 0.15, g: 0.5 });
    P.noise({ fl: 'highpass', ff: 3000, d: 0.03, g: 0.35 });
    P.tone({ type: 'sine', f: 700, f1: 200, ft: 0.1, d: 0.12, g: 0.3 });
  }),
  explode: def(0.92, 5, 0.8, (P) => {
    P.drive(1.8);
    P.tone({ type: 'sine', f: 125, f1: 32, ft: 0.3, d: 0.5, g: 1 });
    P.noise({ fl: 'lowpass', ff: 4800, ff1: 160, fft: 0.4, d: 0.6, g: 0.9 });
    P.noise({ fl: 'highpass', ff: 2500, d: 0.04, g: 0.5 });
    for (let i = 0; i < 4; i++) P.noise({ fl: 'bandpass', ff: 1500, q: 1, t: rnd(0.08, 0.35), d: 0.03, g: 0.25 });
  }),
  freeze: def(0.6, 3, 0.4, (P) => {
    P.noise({ fl: 'highpass', ff: 5000, a: 0.12, d: 0.3, g: 0.35 });
    for (let i = 0; i < 7; i++) P.tone({ type: 'sine', f: 1400 * Math.pow(2, i / 6), t: i * 0.04, d: 0.16, g: 0.24, fm: { ratio: 3.01, index: 1, d: 0.06 } });
    P.tone({ type: 'sine', f: 300, f1: 1200, ft: 0.25, a: 0.05, d: 0.25, g: 0.14 });
  }),
  heal: def(0.5, 2, 0, (P) => {
    [659.25, 830.61, 987.77, 1318.5].forEach((f, i) => {
      P.tone({ type: 'sine', f, t: i * 0.075, a: 0.01, d: 0.3, g: 0.4, vib: { rate: 6, depth: 8 } });
      P.tone({ type: 'triangle', f: f * 2, t: i * 0.075, a: 0.01, d: 0.2, g: 0.1 });
    });
  }),
  buff: def(0.7, 2, 0, (P) => {
    [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => P.tone({ type: 'p25', f, t: i * 0.05, d: 0.1, g: 0.4 }));
    P.tone({ type: 'sawtooth', f: 200, f1: 800, ft: 0.3, a: 0.05, d: 0.3, g: 0.16, lp: 2000 });
    P.tone({ type: 'sine', f: 2093, t: 0.25, d: 0.3, g: 0.2 });
  }),
  zap: def(0.55, 2, 0.6, (P) => {
    for (let i = 0; i < 6; i++) P.tone({ type: 'square', f: rnd(500, 2800), t: i * 0.018, a: 0.001, d: 0.018, g: 0.4, lin: true });
    P.noise({ fl: 'highpass', ff: 4000, d: 0.1, g: 0.35 });
    P.tone({ type: 'sawtooth', f: 1800, f1: 200, ft: 0.1, d: 0.1, g: 0.16 });
  }),
  splash: def(0.62, 2, 0.8, (P) => {
    P.noise({ fl: 'bandpass', ff: 1900, ff1: 500, fft: 0.3, q: 0.8, a: 0.008, d: 0.38, g: 0.75 });
    P.noise({ fl: 'highpass', ff: 5000, a: 0.02, d: 0.25, g: 0.3 });
    for (let i = 0; i < 3; i++) { const f = rnd(300, 520); P.tone({ type: 'sine', f, f1: f * 2.1, ft: 0.05, t: rnd(0.03, 0.2), d: 0.06, g: 0.3 }); }
    P.tone({ type: 'sine', f: 150, f1: 60, ft: 0.08, d: 0.1, g: 0.5 });
  }),
  thud: def(0.8, 3, 0.8, (P) => {
    P.drive(1.3);
    P.tone({ type: 'sine', f: 120, f1: 42, ft: 0.12, d: 0.2, g: 1 });
    P.noise({ fl: 'lowpass', ff: 600, d: 0.08, g: 0.7 });
    P.tone({ type: 'triangle', f: 82, d: 0.1, g: 0.3 });
  }),
  ping: def(0.5, 3, 0, (P) => {
    P.tone({ type: 'sine', f: 1318.5, d: 0.36, g: 0.5 });
    P.tone({ type: 'sine', f: 1975.5, d: 0.2, g: 0.18 });
    P.tone({ type: 'sine', f: 2637, d: 0.1, g: 0.12, fm: { ratio: 2, index: 0.5, d: 0.05 } });
  }),
  // ── announcer cues ──────────────────────────────────────────────────────────
  count: def(0.6, 7, 0, (P) => {
    P.tone({ type: 'p25', f: 660, a: 0.003, h: 0.06, d: 0.1, g: 0.4, lp: 3500 });
    P.tone({ type: 'sine', f: 660, a: 0.003, h: 0.06, d: 0.1, g: 0.4 });
    P.tone({ type: 'sine', f: 330, a: 0.003, h: 0.04, d: 0.08, g: 0.25 });
  }),
  go: def(0.72, 7, 0, (P) => {
    [880, 1320, 1760].forEach((f, i) => {
      P.tone({ type: 'p25', f, a: 0.003, h: 0.2, d: 0.32, g: 0.26 - i * 0.05, lp: 5000 });
      P.tone({ type: 'sine', f, a: 0.003, h: 0.2, d: 0.32, g: 0.2 });
    });
    P.tone({ type: 'p12', f: 1320, f1: 2640, ft: 0.06, d: 0.08, g: 0.2 });
    P.noise({ fl: 'highpass', ff: 6000, a: 0.03, d: 0.3, g: 0.12 });
  }),
  game: def(1, 9, 0, (P) => {
    P.drive(2);
    P.tone({ type: 'sine', f: 115, f1: 30, ft: 0.5, a: 0.001, d: 1.0, g: 1 });
    P.noise({ fl: 'lowpass', ff: 8000, ff1: 150, fft: 0.8, a: 0.002, d: 1.1, g: 0.8 });
    P.noise({ fl: 'highpass', ff: 5000, d: 0.06, g: 0.6 });
    for (const f of [146.83, 220, 293.66, 369.99, 440, 587.33]) {
      P.tone({ type: 'sawtooth', f: f * 1.004, a: 0.004, h: 0.25, d: 1.0, g: 0.11, lp: 3600, lp1: 500 });
      P.tone({ type: 'sawtooth', f: f * 0.996, a: 0.004, h: 0.25, d: 1.0, g: 0.11, lp: 3600, lp1: 500 });
    }
    P.tone({ type: 'sine', f: 1174.7, d: 1.2, g: 0.14, fm: { ratio: 3.5, index: 1, d: 0.2 } });
    P.tone({ type: 'sine', f: 1760, t: 0.02, d: 1.0, g: 0.1 });
  }),
  // ── menu UI ─────────────────────────────────────────────────────────────────
  select: def(0.65, 6, 0, (P) => {
    P.tone({ type: 'p25', f: 880, d: 0.06, g: 0.5 });
    P.tone({ type: 'p25', f: 1320, t: 0.055, d: 0.1, g: 0.5 });
  }),
  back: def(0.65, 6, 0, (P) => {
    P.tone({ type: 'p25', f: 660, d: 0.06, g: 0.5 });
    P.tone({ type: 'p25', f: 440, t: 0.055, d: 0.11, g: 0.5 });
  }),
  confirm: def(0.65, 6, 0, (P) => {
    P.tone({ type: 'p25', f: 660, d: 0.06, g: 0.45 });
    P.tone({ type: 'p25', f: 880, t: 0.05, d: 0.06, g: 0.45 });
    P.tone({ type: 'p25', f: 1320, t: 0.1, d: 0.18, g: 0.45 });
    P.tone({ type: 'sine', f: 2640, t: 0.1, d: 0.22, g: 0.14 });
  }),
  move: def(0.6, 4, 0, (P) => {
    P.tone({ type: 'p12', f: 1046.5, a: 0.001, d: 0.04, g: 0.6 });
  }),
  error: def(0.5, 6, 0, (P) => {
    for (const t of [0, 0.11]) {
      P.tone({ type: 'sawtooth', f: 150, t, a: 0.002, h: 0.06, d: 0.03, g: 0.45, lp: 1300 });
      P.tone({ type: 'square', f: 75, t, a: 0.002, h: 0.06, d: 0.03, g: 0.3, lp: 900 });
    }
  }),
  pause: def(0.48, 6, 0, (P) => {
    P.tone({ type: 'p50', f: 587.33, a: 0.002, h: 0.05, d: 0.08, g: 0.45, lp: 2600 });
    P.tone({ type: 'p50', f: 440, t: 0.1, a: 0.002, h: 0.07, d: 0.13, g: 0.45, lp: 2600 });
  }),
};

export const SFX_NAMES = Object.keys(SFX);

// Near-miss names → canonical names (looked up case-insensitively, ignoring _ - and spaces).
const ALIAS_SRC = {
  jump: 'hop leap walljump', djump: 'doublejump airjump jump2 dj', land: 'landing', dash: 'run dashstart',
  dodge: 'airdodge roll spotdodge evade tech', ledge: 'ledgegrab edge hang', whoosh: 'wind swoosh gust hitwind',
  swingS: 'swing1 swishs swings jab', swingM: 'swing swish swing2 swingm', swingL: 'swing3 swishl swingl swingxl',
  hitS: 'hit1 hitweak hitlight hitnormal hitplant', hitM: 'hit hit2 hitmed hitmedium hitdark punch',
  hitL: 'hit3 hitheavy hitxl hitstrong smash hitstone hitxxl', hitFire: 'burn fire flame hitflame hitburn',
  hitElec: 'hitelectric hitshock hitlightning hitzap shock hitlight2', hitIce: 'hitfrost hitfreeze',
  hitSlash: 'slash cut hitcut hitslashs hitslashm', hitSlashL: 'slashl hitslashheavy bigslash',
  shieldHit: 'shield block guard shieldhit', shieldBreak: 'break shatter guardbreak', parry: 'perfectshield reflect counter clank',
  grab: 'catch grabhit', throw: 'toss', ko: 'death die blast kill starko', respawn: 'spawn revive',
  charge: 'chargeup charging', shoot: 'fire2 shot laser projectile pew', explode: 'explosion boom bomb blastwave',
  freeze: 'ice frozen frost', heal: 'cure recover', buff: 'powerup power boost', zap: 'elec electric spark bolt',
  splash: 'water hitwater', thud: 'stomp slam crash quake rock', ping: 'bell chime warn warning alert telegraph',
  count: 'countdown beep three two one', go: 'start fight begin', game: 'gameset finish end ko2 final',
  select: 'menu open', back: 'cancel close', confirm: 'ok accept choose', move: 'cursor tick nav blip', error: 'deny buzz invalid nope',
  pause: 'unpause',
};
const norm = (s) => String(s).toLowerCase().replace(/[\s_-]+/g, '');
export const SFX_ALIASES = {};
for (const k of SFX_NAMES) SFX_ALIASES[norm(k)] = k;
for (const k of Object.keys(ALIAS_SRC)) for (const a of ALIAS_SRC[k].split(' ')) if (!SFX_ALIASES[norm(a)]) SFX_ALIASES[norm(a)] = k;

export function resolveSfx(name) {
  if (SFX[name]) return name;
  return SFX_ALIASES[norm(name)] || null;
}

// ── Patch: the synth primitives a recipe draws with ────────────────────────────
export class Patch {
  constructor(eng, t, pitch) {
    this.eng = eng; this.ctx = eng.ctx; this.t = t; this.r = pitch;
    this.end = t; this.srcs = [];
    this.mix = this.ctx.createGain();
    this.tail = this.mix;
  }

  drive(amount) {
    const ws = this.ctx.createWaveShaper(), pre = this.ctx.createGain();
    ws.curve = this.eng.driveCurve;
    pre.gain.value = amount;
    const post = this.ctx.createGain();
    post.gain.value = 1 / Math.sqrt(amount);
    this.tail.connect(pre); pre.connect(ws); ws.connect(post);
    this.tail = post;
  }

  _env(g, t, o) {
    const a = o.a === undefined ? 0.002 : o.a, h = o.h || 0, d = o.d === undefined ? 0.1 : o.d;
    const peak = o.g === undefined ? 0.5 : o.g;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    if (h) g.gain.setValueAtTime(peak, t + a + h);
    if (o.lin) g.gain.linearRampToValueAtTime(0, t + a + h + d);
    else { g.gain.exponentialRampToValueAtTime(peak * 0.001, t + a + h + d); g.gain.linearRampToValueAtTime(0, t + a + h + d + 0.004); }
    const end = t + a + h + d + 0.006;
    if (end > this.end) this.end = end;
    return end;
  }

  _sweep(param, t, v0, v1, dt, v2, dt2) {
    param.setValueAtTime(v0, t);
    if (v1) {
      param.exponentialRampToValueAtTime(Math.max(1, v1), t + dt);
      if (v2) param.exponentialRampToValueAtTime(Math.max(1, v2), t + dt + dt2);
    }
  }

  tone(o) {
    const ctx = this.ctx, t = this.t + (o.t || 0), r = o.fixed ? 1 : this.r;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    this.eng.setWave(osc, o.type || 'sine');
    const total = (o.a === undefined ? 0.002 : o.a) + (o.h || 0) + (o.d === undefined ? 0.1 : o.d);
    this._sweep(osc.frequency, t, o.f * r, o.f1 && o.f1 * r, o.ft || total, o.f2 && o.f2 * r, o.ft2 || total);
    const end = this._env(g, t, o);
    let node = osc;
    if (o.lp) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass'; f.Q.value = 0.7;
      this._sweep(f.frequency, t, o.lp, o.lp1, total);
      osc.connect(f); node = f;
    }
    node.connect(g); g.connect(this.mix);
    const extra = [];
    if (o.fm) {
      const mod = ctx.createOscillator(), mg = ctx.createGain();
      mod.frequency.setValueAtTime(o.f * r * o.fm.ratio, t);
      mg.gain.setValueAtTime(o.f * r * o.fm.index, t);
      mg.gain.exponentialRampToValueAtTime(Math.max(0.01, o.f * r * o.fm.index * 0.01), t + (o.fm.d || total));
      mod.connect(mg); mg.connect(osc.frequency);
      extra.push(mod);
    }
    if (o.vib) {
      const lfo = ctx.createOscillator(), lg = ctx.createGain();
      lfo.frequency.setValueAtTime(o.vib.rate, t); lg.gain.value = o.vib.depth;
      lfo.connect(lg); lg.connect(osc.detune);
      extra.push(lfo);
    }
    for (const s of [osc, ...extra]) { s.start(t); s.stop(end); this.srcs.push(s); }
  }

  noise(o) {
    const ctx = this.ctx, t = this.t + (o.t || 0), r = this.r;
    const buf = this.eng.noise;
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = buf; src.loop = true;
    f.type = o.fl || 'lowpass';
    f.Q.value = o.q === undefined ? 0.7 : o.q;
    const total = (o.a === undefined ? 0.002 : o.a) + (o.h || 0) + (o.d === undefined ? 0.1 : o.d);
    this._sweep(f.frequency, t, (o.ff || 1000) * r, o.ff1 && o.ff1 * r, o.fft || total, o.ff2 && o.ff2 * r, o.fft2 || total);
    const end = this._env(g, t, o);
    src.connect(f); f.connect(g); g.connect(this.mix);
    src.start(t, Math.random() * (buf.duration - 0.05)); src.stop(end);
    this.srcs.push(src);
  }
}
