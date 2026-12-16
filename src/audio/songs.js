// Skybreak soundtrack: every song is original and written in the compact notation that
// music.js documents (see the header there). One function per song so sections can be
// re-used with variations (`{ ...A, harm: '@3rd' }`).
//
// Song fields: id, title, bpm (quarter notes), bar (beats per bar, default 4; 6/8 = 3),
// key ("d major", "e phrygian", …; used by @3rd/@6th harmony), form (section order, loops),
// swing / swingUnit, echo { time (beats), fb, level, lp }, voices { lead|harm|bass|arp|pad|drum:
// { wave, vol, gate, a, d, s, r, echo, vib, lp, bend, oct } }, gain, range, pats.

// Merge drum rows: dr(BASE, { c: 'x' }) adds a crash on the downbeat.
const dr = (...rows) => Object.assign({}, ...rows);

const COMMON = {
  // bass (8 steps = eighths unless noted)
  bw: '1-------', bh: '1---5---', b8: '11111111', bo: '1.8.1.8.',
  // arps
  a3: '0121012101210121', a4: '0123012301230123',
};

function song(o) { return { bar: 4, ...o, pats: { ...COMMON, ...(o.pats || {}) } }; }

// ── title: bright heroic theme; the main motif is bar 1 of A (1-5-1-2-3) ─────────
function title() {
  const D1 = { k: 'x.....x.x.......', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.' };
  const A = {
    chords: 'D | G/D | Bm | A | D | G/D | Bm G | A',
    lead: 'd5q. a4e d5e e5e f#5q | b5h a5q g5q | f#5q. e5e d5q b4q | e5h. -q | d5q. a4e d5e e5e f#5q | b5h d6q b5q | a5q. f#5e d6q. b5e | a5h. e5e f#5e',
    bass: 'p1*7 p2', drums: 'dc d1*6 df',
  };
  return song({
    id: 'title', title: 'Skybreak Theme', bpm: 144, key: 'd major',
    echo: { time: 0.75, fb: 0.3, level: 0.45 },
    voices: { lead: { wave: 'p25', vol: 0.2 }, harm: { wave: 'p12', vol: 0.085 }, arp: { vol: 0.055 } },
    pats: {
      p1: '1.181.18', p2: '1.1.5.8.', p3: '1-5-8-5-',
      d1: D1, dc: dr(D1, { c: 'x' }),
      db: { k: 'x.......x.x.....', s: '....x.......x...', o: '..x...x...x...x.', h: 'x...x...x...x...' },
      df: { k: 'x.....x.x.......', s: '....x...x.xxXxXX', h: 'x.x.x.x.' },
    },
    sections: {
      A,
      B: {
        chords: 'Bm | G | D | A | Bm | G | Em7 | A7',
        lead: 'b5q. a5e f#5h | g5q. f#5e d5h | a5q. g5e f#5q d5q | e5h. c#5q | b5q. a5e f#5q b5q | d6h. b5q | e6q. d6e b5q g5q | a5h g5q e5q',
        bass: 'p2*8', arp: 'a3*8', drums: 'db*7 df',
      },
      A2: { ...A, harm: '@3rd', arp: 'a3*8' },
      C: {
        chords: 'G | A | F#m | Bm | Em | F#m | G | A',
        lead: 'd6h b5h | c#6h a5h | a5q. f#5e c#6h | b5w | g5q a5q b5q e6q | c#6h. a5q | b5q c#6q d6q e6q | c#6h a5h',
        harm: '@chord', bass: 'p3*8', pad: true, drums: 'dc db*6 df',
      },
    },
    form: 'A B A2 C',
  });
}

// ── menu: the main motif, relaxed and swung in F ─────────────────────────────────
function menu() {
  const A = {
    chords: 'Fmaj7 | Dm7 | Bbmaj7 | C7sus4 C7 | Fmaj7 | Am7 | Bbmaj7 Gm7 | C7sus4',
    lead: '-e c5e f5e g5e a5h | d6q. c6e a5h | bb5q. a5e f5h | g5w | -e c5e f5e g5e a5q c6q | e6h. c6q | d6q. c6e bb5q a5q | g5h. -q',
    bass: 'w1*3 w2 w1*3 w2', drums: 'g1*7 g2', pad: true,
  };
  return song({
    id: 'menu', title: 'Hangar Lounge', bpm: 96, key: 'f major', swing: 0.3,
    echo: { time: 1.5, fb: 0.3, level: 0.4, lp: 2000 },
    voices: { lead: { wave: 'p50', vol: 0.15, lp: 2600 }, harm: { wave: 'tri', vol: 0.12 }, pad: { vol: 0.045 } },
    pats: {
      w1: '1-.5.8-.', w2: '1-.5.b-.',
      g1: { k: 'x..x.x..', r: '..x...x.', h: 'xxxxxxxx' },
      g2: { k: 'x..x.x..', p: '..x...x.', h: 'xxxx....', T: '.....x..', t: '......xx' },
    },
    sections: {
      A,
      B: {
        chords: 'Dm7 | G7 | Cmaj7 | Am7 | Dm7 | G7 | Gm7 | C7',
        lead: '-q a5e g5e f5q d5q | b5h. g5q | e5q. g5e c6h | b5h a5h | -q a5e c6e d6q f6q | e6h d6q b5q | d6q. c6e bb5h | c6h. -q',
        bass: 'w1*8', drums: 'g1*7 g2', pad: true,
      },
      A2: { ...A, harm: '@3rd' },
    },
    form: 'A B A2 B',
  });
}

// ── select: upbeat, bouncy character select ──────────────────────────────────────
function select() {
  const S1 = { k: 'x...x...x...x...', s: '....x.......x...', p: '....x.......x...', h: '..x...x...x...x.' };
  const A = {
    chords: 'G | Em | C | D | G | Em | C D | G',
    lead: 'd5e g5e -e g5e a5e b5e -e g5e | e5e g5e -e g5e b5q a5q | c5e e5e -e e5e g5e a5e -e g5e | f#5q. e5e d5h | d5e g5e -e g5e a5e b5e -e d6e | e6q d6e b5e -e g5e e5q | c6e b5e a5e g5e a5e f#5e d5e f#5e | g5q -q g4q -q',
    bass: 'bo*3 b5 bo*3 b5', drums: 'sc s1*6 sf',
  };
  return song({
    id: 'select', title: 'Pick Your Wings', bpm: 152, key: 'g major',
    echo: { time: 0.75, fb: 0.25, level: 0.35 },
    voices: { lead: { wave: 'p25', vol: 0.19, gate: 0.55 }, harm: { wave: 'p12', vol: 0.08, gate: 0.55 }, bass: { gate: 0.6 } },
    pats: {
      b5: '1.8.5.8.',
      s1: S1, sc: dr(S1, { c: 'x' }),
      sf: { k: 'x...x...x.x.x...', s: '....x...x.x.xxXX', T: '..........x.....', t: '............x...' },
    },
    sections: {
      A,
      B: {
        chords: 'C | D | Bm | Em | Am | D | G/B C | D',
        lead: 'e6q. d6e c6q g5q | a5q. g5e f#5q d5q | b5e a5e f#5e d5e b4e d5e f#5e a5e | g5q e5q b4q -q | c6q. b5e a5q e5q | f#5q a5q d6q c6q | b5e a5e g5e d5e c5e e5e g5e c6e | d6q -q d5e e5e f#5e a5e',
        bass: 'b5*8', arp: 'a3*8', drums: 's1*7 sf',
      },
      A2: { ...A, harm: '@3rd' },
    },
    form: 'A B A2 B',
  });
}

// ── results: short triumphant loop ───────────────────────────────────────────────
function results() {
  const R1 = { k: 'x...x...x...x...', s: '....x.......x.x.', h: 'x.x.x.x.x.x.x.x.' };
  const A = {
    chords: 'C | F/C | C | G | Am | F | G | C',
    lead: 'g5q. e5e g5e c6e e6q | f6h. c6q | e6q. d6e c6q g5q | d6w | c6q. b5e a5q e5q | f5q a5q c6q f6q | e6q d6q b5q d6q | c6w',
    bass: 'r1*8', drums: 'rc r1d*6 rf', pad: true,
  };
  return song({
    id: 'results', title: 'Victory Lap', bpm: 120, key: 'c major',
    echo: { time: 0.75, fb: 0.3, level: 0.4 },
    voices: { lead: { wave: 'p25', vol: 0.19 }, harm: { wave: 'p50', vol: 0.085 } },
    pats: {
      r1: '1.15.1.5', r2: '1.1.3.5.',
      r1d: R1, rc: dr(R1, { c: 'x' }),
      rf: { k: 'x...x...x.x.x.x.', s: '....x...xxxxXXXX', T: '........x.x.....', t: '............x.x.' },
    },
    sections: {
      A,
      B: {
        chords: 'F | G | Em | Am | Dm7 | G | C/E F | G7',
        lead: 'a5q. c6e f6h | d6q. b5e g5h | g5q b5q e6q d6q | c6h a5h | d6q. c6e a5q f5q | g5h. d5q | e5q g5q f5q a5q | g5h b5q d6q',
        bass: 'r2*8', arp: 'a4*8', drums: 'r1d*7 rf',
      },
      A2: { ...A, harm: '@3rd' },
    },
    form: 'A B A2 B',
  });
}

// ── plaza: Skybreak Plaza — soaring, adventurous, dawn over sky ruins ────────────
function plaza() {
  const P1 = { k: 'x.......x.x.....', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.' };
  const A = {
    chords: 'E | D/E | A/E | E | C#m | A | F# | B',
    lead: 'g#5h. b5q | a5q. f#5e d5h | c#6h. b5q | b5w | g#5q. e5e c#6h | c#6q. b5e a5q e5q | a#5q. f#5e c#6h | b5h. -q',
    bass: 'pb*8', drums: 'pc p1*6 pf',
  };
  return song({
    id: 'plaza', title: 'Skybreak Plaza', bpm: 132, key: 'e major',
    echo: { time: 0.75, fb: 0.35, level: 0.5 },
    voices: { lead: { wave: 'p25', vol: 0.2, vib: { rate: 5.5, depth: 14, delay: 0.18 } }, harm: { wave: 'p12', vol: 0.08 }, arp: { vol: 0.06 } },
    pats: {
      pb: '1..1..5.', pb2: '1..1..8.', pa: '0124012401240124',
      p1: P1, pc: dr(P1, { c: 'x' }),
      p2: { k: 'x..x..x.x.x.....', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', T: '..............x.' },
      pf: { k: 'x.......x.......', s: '....x...xxx.xxxx', T: '........x.x.....', t: '............x.x.' },
    },
    sections: {
      A,
      B: {
        chords: 'C#m | B/D# | E | A | F#m | E/G# | A | B7',
        lead: 'e6h. d#6e c#6e | b5h f#5h | g#5q. b5e e6h | c#6h. a5q | a5q b5q c#6q f#6q | e6h. b5q | c#6q. b5e a5q c#6q | b5h. -q',
        bass: 'pb2*8', arp: 'pa*8', pad: true, drums: 'p1*7 pf',
      },
      A2: { ...A, harm: '@3rd', arp: 'pa*8' },
      C: {
        chords: 'A | B | G#m | C#m | A | B | C D | E',
        lead: 'e6q. c#6e a5h | d#6q. b5e f#5h | d#6h b5h | c#6h. e6q | e6q. c#6e a5q c#6q | f#6h d#6h | e6h f#6h | e6w',
        harm: '@chord', bass: 'b8*8', arp: 'pa*8', pad: true, drums: 'pc p2*6 pf',
      },
    },
    form: 'A B A2 C',
  });
}

// ── forge: Emberfall Foundry — driving, heavy, C minor, anvil hammers ────────────
function forge() {
  const F1 = { k: 'x..x..x.x..x..x.', s: '....X.......X...', h: 'x.x.x.x.x.x.x.x.', a: '..x.......x.....' };
  const A = {
    chords: 'C5 | C5 | Ab5 | Bb5 | C5 | C5 | Ab5 Bb5 | G',
    lead: 'c5e c5e eb5e c5e g5q f5e eb5e | d5e eb5e d5e c5e b4q g4q | c5e c5e eb5e c5e ab5q g5e f5e | f5q. eb5e d5h | c6e c6e bb5e g5e c6q bb5e g5e | eb6q. d6e c6q g5q | ab5q. g5e bb5q. ab5e | g5h b5h',
    bass: 'fd*8', drums: 'fc f1*6 ff',
  };
  return song({
    id: 'forge', title: 'Emberfall Foundry', bpm: 152, key: 'c harmonic',
    echo: { time: 0.5, fb: 0.2, level: 0.3, lp: 1800 },
    voices: {
      lead: { wave: 'p12', vol: 0.17, vib: { rate: 6.5, depth: 10, delay: 0.15 } }, harm: { wave: 'p25', vol: 0.1 },
      bass: { wave: 'p50', vol: 0.2, lp: 650, gate: 0.75 }, pad: { wave: 'sawtooth', vol: 0.03, lp: 1100 },
    },
    pats: {
      fd: '11181118', fh: '1---1-8-',
      f1: F1, fc: dr(F1, { c: 'x' }),
      fb: { k: 'x.......x.......', s: '........X.......', a: 'x...x...x...x...', h: '..x...x...x...x.' },
      ff: { k: 'x.x.x.x.x.x.x.x.', s: '....x...x.x.XXXX', t: '..........x.x...', a: 'x...............' },
    },
    sections: {
      A,
      B: {
        chords: 'Ab | Bb | Cm | Cm | Ab | Bb | Db | G',
        lead: 'c6h. eb6q | d6h bb5h | c6w | -q g5q c6q eb6q | f6h. eb6q | d6q. eb6e f6h | ab5q. db6e f6h | d6h b5h',
        harm: '@chord', bass: 'fh*8', pad: true, drums: 'fb*7 ff',
      },
      A2: { ...A, harm: '@oct' },
    },
    form: 'A B A2 B',
  });
}

// ── canopy: Elderbough Canopy — playful, lilting, swung forest tune ──────────────
function canopy() {
  const C1 = { k: 'x...x...', b: '..x...xx', m: 'xxxxxxxx' };
  const A = {
    chords: 'A | D/A | A | E | F#m | D | A/E E | A',
    lead: 'e5e a5e c#6e a5e b5q a5q | f#5e a5e d6e a5e f#5h | e5e a5e c#6e e6e d6q c#6q | b5h. -q | c#6e a5e f#5e a5e c#6q e6q | d6q. c#6e b5e a5e f#5q | e5q a5q b5q g#5q | a5h -q e5q',
    bass: 'cb*8', arp: 'ca*8', drums: 'c1*7 cf',
  };
  return song({
    id: 'canopy', title: 'Elderbough Canopy', bpm: 112, key: 'a major', swing: 0.28,
    echo: { time: 0.75, fb: 0.3, level: 0.4 },
    voices: {
      lead: { wave: 'p25', vol: 0.18, gate: 0.62 }, harm: { wave: 'tri', vol: 0.13, gate: 0.62 },
      arp: { wave: 'p50', vol: 0.05, gate: 0.3, echo: 0.4 }, bass: { gate: 0.55 },
    },
    pats: {
      cb: '1..5.8..', ca: '0.1.2.1.',
      c1: C1,
      cf: { k: 'x...x...', b: '..x.xxxx', T: '....x.x.' },
    },
    sections: {
      A,
      B: {
        chords: 'D | E | C#m | F#m | Bm | E | D E | A',
        lead: 'f#5q a5q d6q. c#6e | b5q. a5e g#5q e5q | c#6q e6q g#5q. a5e | f#5h. -q | d5e f#5e b5e d6e c#6q b5q | g#5q b5q e6q d6q | c#6q b5q d6q b5q | a5h. -q',
        bass: 'cb*8', arp: 'ca*8', pad: true, drums: 'c1*7 cf',
      },
      A2: { ...A, harm: '@3rd' },
    },
    form: 'A B A2 B',
  });
}

// ── wreck: The Gilded Gull — eerie sea-shanty, 6/8 in D minor ────────────────────
function wreck() {
  const A = {
    chords: 'Dm | C | Dm | Am | Dm | C | Bb A | Dm',
    lead: 'd5q a4e d5q e5e | g5q f5e e5q c5e | f5q e5e d5q a4e | e5q. -q. | d5q a4e d5q f5e | g5q a5e g5q e5e | f5q e5e d5q c#5e | d5q. -q.',
    bass: 'w1*3 w2 w1*3 w2', drums: 'wa*7 wf', pad: true,
  };
  return song({
    id: 'wreck', title: 'The Gilded Gull', bpm: 108, bar: 3, key: 'd minor',
    echo: { time: 1.5, fb: 0.42, level: 0.55, lp: 1800 },
    voices: {
      lead: { wave: 'p50', vol: 0.16, lp: 2400, vib: { rate: 4.6, depth: 22, delay: 0.12 } },
      harm: { wave: 'tri', vol: 0.12 }, arp: { wave: 'bell', vol: 0.06, d: 0.5, ratio: 3.5, index: 1.1 },
      pad: { vol: 0.05, detune: 12 },
    },
    pats: {
      w1: '1..5..', w2: '1.....', w3: '1..8..', wb: '3.....',
      wa: { k: 'x.....', p: '...x..', m: '.xx.xx' },
      wf: { k: 'x..x.x', t: '...x.x', T: '....x.' },
    },
    sections: {
      A,
      B: {
        chords: 'F | C | Dm | A | Bb | F | Gm A | Dm',
        lead: 'a5q c6e a5q f5e | g5q e5e c5q. | f5q a5e d6q a5e | e5q. c#5q. | d5q f5e bb5q. | a5q f5e c6q. | bb5q a5e g5q e5e | d5q. -q.',
        bass: 'w3*8', arp: 'wb*8', pad: true, drums: 'wa*7 wf',
      },
      A2: { ...A, harm: '@6th', arp: 'wb*8' },
    },
    form: 'A B A2 B',
  });
}

// ── frostbite: Frostbite Ridge — crystalline, brisk, bell arpeggios ──────────────
function frostbite() {
  const R1 = { k: 'x.......x.......', s: '....x.......x...', h: 'x.xxx.xxx.xxx.xx' };
  const A = {
    chords: 'F#m | D | A | E | F#m | D | Bm | C#',
    lead: 'c#6q. a5e f#5q c#6q | d6q. c#6e a5h | e6q. c#6e a5q e5q | g#5h b5h | a5q. g#5e f#5q c#6q | f#6q. e6e d6q a5q | b5q d6q f#6q e6q | e#5h g#5h',
    bass: 'fb*8', arp: 'fa*8', drums: 'rc r1*6 rf',
  };
  return song({
    id: 'frostbite', title: 'Frostbite Ridge', bpm: 138, key: 'f# minor',
    echo: { time: 0.75, fb: 0.4, level: 0.5, lp: 3500 },
    voices: {
      lead: { wave: 'p25', vol: 0.17 }, harm: { wave: 'tri', vol: 0.13 },
      arp: { wave: 'bell', vol: 0.085, d: 0.32, ratio: 3.5, index: 1.5, echo: 0.4 },
    },
    pats: {
      fb: '1.5.8.5.', fa: '0123212301232123',
      r1: R1, rc: dr(R1, { c: 'x' }),
      rf: { k: 'x.......x.x.....', s: '....x...x.xxxxXX', h: 'x.xxx.xx' },
    },
    sections: {
      A,
      B: {
        chords: 'D | E | C#m | F#m | Bm | C#m | D | C#7',
        lead: 'f#5q a5q d6h | e6q. b5e g#5h | e5q g#5q c#6q e6q | f#6h. -q | d6q. c#6e b5q f#5q | e5q. g#5e c#6q e6q | f#6q. e6e d6q a5q | b5q g#5q e#5q c#5q',
        bass: 'fb*8', arp: 'fa*8', pad: true, drums: 'r1*7 rf',
      },
      A2: { ...A, harm: '@3rd' },
    },
    form: 'A B A2 B',
  });
}

// ── rooftops: Lowlight Rooftops — night-city funk, syncopated bass ───────────────
function rooftops() {
  const R1 = { k: 'x.....x...x..x..', s: '....x..o.o..x...', h: 'xxxxxxxxxxxxxx.x', o: '..............x.' };
  const A = {
    chords: 'Em7 | A7 | Em7 | A7 | Cmaj7 | Bm7 | Am7 | B7',
    lead: '-e e5e g5e a5e -e b5e -e d6e | -q c#6e b5e -e a5e g5q | -e e5e g5e a5e -e b5e d6e e6e | -e d6s e6s d6e b5e a5q -q | g5q. b5e e6q d6e b5e | a5q. f#5e d6q c#6e a5e | c6q. a5e e5q g5e a5e | b5h. d#6e f#6e',
    bass: 'f1 f2 f1 f2 f1 f2 f1 f2', arp: 'st*8', drums: 'r1*7 rf',
  };
  return song({
    id: 'rooftops', title: 'Lowlight Rooftops', bpm: 104, key: 'e dorian', swing: 0.22, swingUnit: 0.25,
    echo: { time: 0.75, fb: 0.3, level: 0.4, lp: 2200 },
    voices: {
      lead: { wave: 'p50', vol: 0.16, bend: -60, lp: 3200 }, harm: { wave: 'p25', vol: 0.08 },
      bass: { wave: 'tri', vol: 0.46, gate: 0.7 }, arp: { wave: 'p50', vol: 0.055, gate: 0.35, a: 0.002, echo: 0.25 },
      pad: { vol: 0.04 },
    },
    pats: {
      f1: '1..8..1.5.b.1.7.', f2: '1..1.8..5..1.b5.', st: '..*..*.*',
      r1: R1,
      rf: { k: 'x.....x...x.....', s: '....x..o.o..xXxX', h: 'xxxxxxxxxx......', T: '..........x.....', t: '............x...' },
    },
    sections: {
      A,
      B: {
        chords: 'Cmaj7 | D | Bm7 | Em7 | Cmaj7 | D | B7 | B7',
        lead: 'e6q. d6e b5h | f#5e a5e d6e f#6e e6q d6q | d6q. b5e a5h | b5q. g5e e5h | e6q. d6e b5q g5q | f#6q e6q d6q a5q | d#6q. b5e a5q f#5q | d#5h b4h',
        bass: 'f2*8', pad: true, drums: 'r1*7 rf',
      },
      A2: { ...A, harm: '@3rd' },
    },
    form: 'A B A2 B',
  });
}

// ── clockwork: Grand Meridian — ticking ostinato, precise, baroque sequences ─────
function clockwork() {
  const T1 = { k: 'x...x...', r: 'x.x.x.x.', b: '.x.x.x.x' };
  const A = {
    chords: 'Am | Dm | G | C | F | Bdim | E | Am',
    lead: 'e6h c6q a5q | f6h d6q a5q | d6h b5q g5q | e6h c6q g5q | c6h a5q f5q | d6h b5q f5q | b5q g#5q e5q g#5q | a5h -h',
    bass: 'cb*8', arp: 'al*8', drums: 't1*7 tf',
  };
  return song({
    id: 'clockwork', title: 'Grand Meridian', bpm: 120, key: 'a harmonic',
    echo: { time: 0.5, fb: 0.25, level: 0.3 },
    voices: {
      lead: { wave: 'p50', vol: 0.15, vib: null }, harm: { wave: 'p25', vol: 0.085, vib: null },
      arp: { wave: 'p12', vol: 0.07, gate: 0.5, echo: 0.15 }, bass: { gate: 0.6 },
    },
    pats: {
      cb: '1.5.8.5.', al: '0212021202120212', a8: '02120212',
      t1: T1,
      tf: { k: 'x...x...', r: 'xxxxxxxx', T: '......x.', t: '.......x' },
    },
    sections: {
      A,
      B: {
        chords: 'C | G/B | Am | E/G# | F | C/E | Dm6 E | Am',
        lead: 'g5s a5s b5s c6s d6e c6e b5q c6q | d6s c6s b5s a5s g5e b5e d6q g6q | e6s d6s c6s b5s a5e c6e e6q a5q | b5s a5s g#5s f#5s e5e g#5e b5q e5q | a5s bb5s c6s d6s c6e a5e f5q c6q | g5s a5s b5s c6s e6e c6e g5q c6q | f5q d6q e6q g#5q | a5h. -q',
        bass: 'cb*8', arp: 'a8*8', drums: 't1*7 tf',
      },
      A2: { ...A, harm: '@6th' },
    },
    form: 'A B A2 B',
  });
}

// ── lanterns: Lantern Festival — warm pentatonic festival melody ─────────────────
function lanterns() {
  const L1 = { d: 'x.....x...x.....', e: '...x....x...x.x.', m: 'x.x.x.x.x.x.x.x.' };
  const A = {
    chords: 'G | Em | C | D | G | Em | C D | G',
    lead: 'd5q. e5e g5q a5q | b5q. a5e g5e e5e d5q | e5q. g5e a5q g5e e5e | d5h. -q | g5q. a5e b5q d6q | e6q. d6e b5q g5q | a5q. g5e e5q d5q | g5h. -q',
    bass: 'lb*8', arp: 'la*8', drums: 'l1*7 lf',
  };
  return song({
    id: 'lanterns', title: 'Lantern Festival', bpm: 108, key: 'g pentatonic',
    echo: { time: 0.75, fb: 0.35, level: 0.45 },
    voices: {
      lead: { wave: 'p50', vol: 0.16, vib: { rate: 5, depth: 16, delay: 0.15 } }, harm: { wave: 'p25', vol: 0.08 },
      arp: { wave: 'p25', vol: 0.05, gate: 0.3 }, pad: { vol: 0.045 },
    },
    pats: {
      lb: '1..5.1..', la: '0.2.3.2.',
      l1: L1,
      lf: { d: 'x..x..x.x.x.xxxx', e: '...x....x.......', p: '............x.x.' },
    },
    sections: {
      A,
      B: {
        chords: 'C | D | Bm | Em | C | D | Em D/F# | G',
        lead: 'e6q. d6e e6h | d6q. b5e a5h | b5q. a5e b5q d6q | e6h. -q | e6q. d6e b5q a5q | a5q. b5e d6h | e6q. d6e b5q a5q | g5w',
        bass: 'lb*8', arp: 'la*8', pad: true, drums: 'l1*7 lf',
      },
      A2: { ...A, harm: '@3rd', pad: true },
    },
    form: 'A B A2 B',
  });
}

// ── gulch: Dustdevil Gulch — twangy western gallop ───────────────────────────────
function gulch() {
  const G1 = { k: 'x.......x.......', s: '....x.......x...', b: 'x.xxx.xxx.xxx.xx' };
  const A = {
    chords: 'Am | G | F | E | Am | G | F E | Am',
    lead: 'e5q a5q. b5e c6q | b5q. a5e g5q d5q | c6q. b5e a5q f5q | e5h. -q | e5q a5q. b5e c6q | d6q. c6e b5q g5q | a5q c6q b5q g#5q | a5h. -q',
    bass: 'gl*8', drums: 'gc g1*6 gf',
  };
  return song({
    id: 'gulch', title: 'Dustdevil Gulch', bpm: 168, key: 'a minor',
    echo: { time: 1.5, fb: 0.3, level: 0.4, lp: 2200 },
    voices: {
      lead: { wave: 'p25', vol: 0.19, bend: -140, vib: { rate: 6, depth: 12, delay: 0.2 } },
      harm: { wave: 'p12', vol: 0.09, bend: -140 }, bass: { gate: 0.7 },
    },
    pats: {
      gl: '1.115.551.115.55',
      g1: G1, gc: dr(G1, { c: 'x' }),
      gf: { k: 'x.......x.......', s: '....x...x.x.xxxx', b: 'x.xxx.xx' },
    },
    sections: {
      A,
      B: {
        chords: 'Dm | Am | Dm | E | Dm | Am | F | E',
        lead: 'f5q a5q d6q. c6e | e6h. c6q | d6q. c6e a5q f5q | g#5h. e5q | f5q a5q d6q f6q | e6q. d6e c6q a5q | c6q. b5e a5q f5q | e5w',
        bass: 'gl*8', arp: 'a3*8', drums: 'g1*7 gf',
      },
      A2: { ...A, harm: '@6th' },
    },
    form: 'A B A2 B',
  });
}

// ── temple: Temple of Tides — mysterious, modal (E phrygian), hand drums ─────────
function temple() {
  const T1 = { d: 'x..x..x...x.....', e: '..x.x...x.x..xx.', m: '....x.......x...' };
  const A = {
    chords: 'Em | F | Em | Dm | Em | F | G F | Em',
    lead: 'b4q e5q f5q. e5e | a5h. g5e f5e | g5q. f5e e5h | d5q. e5e f5q a5q | b5h. c6q | a5q. g5e f5h | g5q. f5e a5q. g5e | e5w',
    bass: 'tb*8', arp: 'ta*8', drums: 't1*7 tf', pad: true,
  };
  return song({
    id: 'temple', title: 'Temple of Tides', bpm: 92, key: 'e phrygian',
    echo: { time: 1.5, fb: 0.45, level: 0.6, lp: 1900 },
    voices: {
      lead: { wave: 'p50', vol: 0.15, lp: 2600, vib: { rate: 4.5, depth: 14, delay: 0.25 } },
      harm: { wave: 'tri', vol: 0.12 }, arp: { wave: 'bell', vol: 0.06, d: 0.6, ratio: 2.76, index: 1 },
      pad: { vol: 0.05, detune: 10 },
    },
    pats: {
      tb: '1---.5--', ta: '0...2...1...3...',
      t1: T1,
      tf: { d: 'x..x..x.x.x.xxxx', e: '..x.x...........' },
    },
    sections: {
      A,
      B: {
        chords: 'Am | G | F | Em | Am | G | F | E',
        lead: 'a5q. b5e c6h | d6h b5q g5q | c6q. a5e f5q. g5e | e5w | e6q. d6e c6q a5q | d6q. b5e g5q d5q | f5q. g5e a5q c6q | b5h g#5h',
        bass: 'tb*8', arp: 'ta*8', pad: true, drums: 't1*7 tf',
      },
      A2: { ...A, harm: '@6th' },
    },
    form: 'A B A2 B',
  });
}

// ── cavern: Glimmer Hollow — spacious, echoing shimmer that builds ───────────────
function cavern() {
  const CH = 'C#m | A | E | B | C#m | A | F#m | G#';
  const B = {
    chords: CH, dyn: 0.85,
    lead: 'g#5h. e5q | c#6h. b5q | b5w | f#5w | g#5q. b5e e6h | c#6h a5h | a5q. g#5e f#5h | b#5h g#5h',
    bass: 'bw*8', arp: 'cv*8', pad: true,
  };
  return song({
    id: 'cavern', title: 'Glimmer Hollow', bpm: 76, key: 'c# minor', gain: 1.5,
    echo: { time: 1, fb: 0.5, level: 0.7, lp: 2000 },
    voices: {
      lead: { wave: 'p50', vol: 0.14, lp: 3000, vib: { rate: 4.8, depth: 12, delay: 0.3 } },
      harm: { wave: 'tri', vol: 0.12 }, arp: { wave: 'bell', vol: 0.1, d: 0.6, ratio: 3.5, index: 1.3, echo: 0.5 },
      pad: { vol: 0.055, detune: 9, lp: 1500 },
    },
    pats: {
      cv: '01232123',
      cd1: { k: 'x.......', h: '....x...' },
      cd2: { k: 'x...x...', s: '..x...x.', h: 'xxxxxxxx' },
      cd3: { k: 'x...x.x.', s: '..x...xx', T: '.....x..', c: 'x' },
    },
    sections: {
      A: { chords: CH, arp: 'cv*8', pad: true, dyn: 0.8 },
      B,
      C: {
        chords: CH, dyn: 0.92,
        lead: '-h c#6q e6q | e6h. c#6q | b5q. g#5e e5h | d#6h. b5q | e6q. d#6e c#6h | c#6q. b5e a5h | f#6h. e6q | d#6h b#5h',
        bass: 'bh*8', arp: 'cv*8', pad: true, drums: 'cd1*8',
      },
      D: { ...B, dyn: 1, harm: '@3rd', bass: 'bh*8', drums: 'cd2*7 cd3' },
    },
    form: 'A B C D',
  });
}

// ── deck: Stormrunner — fast, urgent, high-energy finale ─────────────────────────
function deck() {
  const K1 = { k: 'x.x...x.x.x...x.', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.' };
  const A = {
    chords: 'Dm | Bb | F | C | Dm | Bb | Gm | A',
    lead: 'd5e f5e a5e d6e c6q a5q | bb5q. a5e f5q d5q | c6e a5e f5e a5e c6q f6q | e6h g5h | d6e f6e e6e d6e a5q f5q | bb5q. d6e f6q bb5q | g5q bb5q d6q g6q | e6h c#6h',
    bass: 'dk*8', drums: 'kc k1*6 kf',
  };
  return song({
    id: 'deck', title: 'Stormrunner', bpm: 176, key: 'd minor',
    echo: { time: 0.75, fb: 0.25, level: 0.35 },
    voices: { lead: { wave: 'p25', vol: 0.19 }, harm: { wave: 'p12', vol: 0.085 }, arp: { vol: 0.055 } },
    pats: {
      dk: '18181818',
      k1: K1, kc: dr(K1, { c: 'x' }),
      k2: { k: 'x...x...x...x...', s: '....x.......x..x', h: 'xxxxxxxxxxxxxxxx' },
      kf: { k: 'x.......x.......', s: '........x.xXxXXX', T: 'x.x.............', t: '....x.x.........' },
    },
    sections: {
      A,
      B: {
        chords: 'Bb | C | Am | Dm | Bb | C | E | A7',
        lead: 'f6q. d6e bb5h | g6q. e6e c6h | e6q. c6e a5q e5q | f5q a5q d6q f6q | f6q. e6e d6q bb5q | e6q. d6e c6q g5q | g#5q b5q d6q e6q | c#6h a5h',
        bass: 'b8*8', arp: 'a4*8', drums: 'k2*7 kf',
      },
      A2: { ...A, harm: '@3rd', arp: 'a3*8' },
    },
    form: 'A B A2 B',
  });
}

const ALL = [title(), menu(), select(), results(), plaza(), forge(), canopy(), wreck(), frostbite(), rooftops(), clockwork(), lanterns(), gulch(), temple(), cavern(), deck()];

export const SONGS = Object.fromEntries(ALL.map((s) => [s.id, s]));
export const TRACKS = ALL.map((s) => ({ id: s.id, title: s.title }));
