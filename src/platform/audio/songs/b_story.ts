// The moments of the story. Most play once and leave the room to silence.
// A count is an eighth ("x2") or a quarter ("x4"), as each line says.

import type { Piece } from '../format';
import { fig, pads } from '../helpers';

// -------------------------------------------------------------------- Dawn
// Trait: three notes, falling, with a whole lake of time round each; they are the first three of the title tune.
export const dawn: Piece = {
  id: 'dawn', role: 'moment', metre: '4/4', bpm: 52, beat: 4, bar: 16, key: 'd', mode: 'major', v: 1.1, resume: false, enter: 'soft',
  echo: { beats: 1, fb: 0.42, tone: 2200, wide: true },
  parts: {
    flute: { inst: 'flute', v: 0.95, pan: -0.08, echo: 0.5 },
    water: { inst: 'harp', v: 0.5, pan: 0.32, echo: 0.4 },
    air: { inst: 'pad', v: 0.95 },
    deep: { inst: 'drone', v: 0.7 },
  },
  sections: {
    D: {
      bars: 12,
      parts: {
        flute: `x4 . . . . | v5 d5 - - a4 | - - - . | v6 d5 - - x2 e5 d5 | x4 a4 - - . | v7 d5 - a4 - | f#4 - - . | . . x2 a4 b4 d5 e5
          | v7 x4 g5 - f#5 d5 | e5 - x2 d5 b4 x4 a4 | v6 d5 - a4 - | e5 - - .`,
        water: `x2 v4 . . . . . . . . | . . . . . . d4 a4 | d5 - - . . . . . | . . . . . . . . | . . f#4 a4 d5 - . . | . . . . . . . . | v5 . . b3 d4 f#4 a4 d5 .
          | . . . . . . . . | v5 g3 d4 g4 b4 d5 - . . | e3 b3 e4 g4 b4 - . . | v4 g3 d4 g4 a4 d5 - . . | a3 e4 a4 b4 e5 - - .`,
        air: 'x4 v2>5/6 a3+d4 - - - | a3+d4 - - - | a3+d4 - - - | b3+d4 - - - | a3+d4 - - - | b3+d4 - - - | b3+d4+f#4 - - - | b3+d4+f#4 - - - | b3+d4+g4 - - - | b3+e4+g4 - - - | a3+d4+g4 - - - | v5>2/1 a3+d4+e4 - - .',
        deep: 'x4 v4 d3 - - - | - - - - | d3 - - - | g2 - - - | d3 - - - | b2 - - - | b2 - - - | - - - - | g2 - - - | e3 - - - | g2 - - - | a2 - - .',
      },
      auto: [{ part: 'air', what: 'cut', at: [[0, 500], [8, 1500], [12, 900]] }],
    },
  },
  form: { intro: ['D'], loop: [] },
};

// ------------------------------------------------------------------ Sorrow
// Trait: one oboe, no pulse. Oswin's sentence is begun three times; the last time it is not only unfinished,
// it is broken off, and the low note under it goes too.
export const sorrow: Piece = {
  id: 'sorrow', role: 'moment', metre: '4/4', bpm: 50, beat: 4, bar: 16, key: 'f#', mode: 'minor', v: 0.75, resume: false, enter: 'soft',
  echo: { beats: 1, fb: 0.38, tone: 1900, wide: true },
  parts: {
    oboe: { inst: 'oboe', v: 1, echo: 0.4 },
    cello: { inst: { of: 'strings', a: 0.16, r: 0.4 }, v: 0.62, pan: -0.2, echo: 0.2 },
    air: { inst: { of: 'strings', a: 0.35, r: 0.6, cut: 1300, prio: 0 }, v: 0.62, pan: 0.15, echo: 0.25 },
    low: { inst: 'bass', v: 0.6 },
  },
  sections: {
    S: {
      bars: 16,
      parts: {
        oboe: `x4 v6 f#4 - g#4 a4 | c#5 - - b4 | - - - . | . . x2 a4 g#4 f#4 g#4 | x4 v7 f#4 - g#4 a4 | d5 - - c#5 | b4 - d5 f#5 | e5 - - .
          | v8 f#5 - g#5 a5 | g#5 - x2 f#5 e5 x4 b4 | v7 c#5 - x2 b4 c#5 x4 a4 | g#4 - - . | v5 f#4 - g#4 a4 | c#5 - - . | . . . . | . . . .`,
        cello: `x4 . . . . | . . . . | . . . . | . . . . | v4>6/4 f#3 - - - | a3 - f#3 - | d3 - - - | g#3 - e3 g#3
          | v7 a3 - b3 a3 | b3 - g#3 - | a3 - - - | v5 g#3 - f3 - | v4 f#3 - - - | f#3 - - . | . . . . | . . . .`,
        air: `x4 . . . . | . . . . | . . . . | . . . . | v4 c#4 - - - | d4+f#4 - - - | d4+f#4 - - - | c#4+e4 - - -
          | v5 d4+a4 - - - | e4+g#4 - - - | c#4+f#4 - - - | v4 c#4+g#4 - - - | v3 c#4 - - - | c#4+a4 - - . | . . . . | . . . .`,
        low: `x4 . . . . | . . . . | . . . . | . . . . | . . . . | v4 d3 - - - | b2 - - - | c#3 - - -
          | v5 d3 - - - | e3 - - - | f#2 - - - | c#3 - - - | v4 f#2 - - - | f#2 - - - | v3 f#2 - - . | . . . .`,
      },
    },
  },
  form: { intro: ['S'], loop: [] },
};

// ------------------------------------------------------------------ Wonder
// Trait: everything goes up, and each time it arrives somewhere brighter than it should (the raised fourth).
const N = 'E | F#/E | C#m | F#/A# | A#m7b5 | B | F#/E | E';
export const wonder: Piece = {
  id: 'wonder', role: 'moment', metre: '3/4', bpm: 100, beat: 4, bar: 12, key: 'e', mode: 'lydian', v: 0.8, resume: false, enter: 'beat',
  echo: { beats: 1, fb: 0.4, tone: 3000, wide: true },
  parts: {
    glass: { inst: 'glass', v: 1, echo: 0.35 },
    harp: { inst: 'harp', v: 0.7, pan: -0.3, echo: 0.3 },
    bell: { inst: 'bell', v: 0.55, pan: 0.35, echo: 0.4 },
    air: { inst: 'choir', v: 0.6, pan: 0.1, echo: 0.2 },
    low: { inst: 'bass', v: 0.75 },
    drum: { inst: 'drums', v: 0.6 },
  },
  sections: {
    W: {
      bars: 16,
      parts: {
        glass: `x2 v6 e5 - b4 - g#4 b4 | e5 - f#5 - - - | v7 g#5 - e5 - b4 e5 | f#5 - - - . . | e5 - f#5 g#5 a#5 - | b5 - f#5 - d#5 - | f#5 - g#5 - a#5 - | g#5 - - - - .
          | v8 g#5 - e5 - b4 e5 | f#5 - a#5 - c#6 - | v9 e6 - c#6 - g#5 - | a#5 - f#5 - - - | v8 g#5 - e5 - c#5 - | d#5 - f#5 - b5 - | v7 e5 - - - - - | - - - - - .`,
        // It climbs under the tune, and passes it only where the tune is holding its breath (bars 8, 15 and 16).
        harp: [
          fig('E | F#/E | C#m | F#/A# | A#m7b5 | B | F#/E', 'x1 v5 1 2 3 4 5 6 . 4 5 6 . .', 'a#2'), fig('E', 'x1 v5 1 2 3 4 5 6 7 8 9 . 8 .', 'e3'),
          fig('E | F#/E | C#m | F#/A# | A#m7b5 | B', 'x1 v6 1 . 2 3 4 5 6 5 4 5 6 .', 'a#2'), fig('E | E', 'x1 v6 1 2 3 4 5 6 7 8 9 8 7 8', 'e3'),
        ].join(' | '),
        bell: `x2 . . . . . . | . . . . . c#6 | b5 - . . . . | . . . . a#5 c#6 | . . . . . . | . . . . d#6 - | . . . . . . | . . b5 e6 - -
          | . . . . . . | . . . . . . | e6 - - - . . | . . . . c#6 - | . . . . . . | . . . . . . | b5 - e6 - g#5 - | b5 - - - - .`,
        air: pads(`${N} | E | F#/E | C#m | F#/A# | A#m7b5 | B | E | E`, 12, 'f#3', 'g#4'),
        low: `${fig(`${N} | E | F#/E | C#m | F#/A# | A#m7b5 | B | E`, 'x4 v6 0 - -', 'e3')} | x4 . . .`,
        drum: 'x4 . . . | . . . | . . . | . . . | . . . | . . . | . . . | . . u | b . . | . . . | b . . | . . . | b, . . | . . . | b, . . | . . .',
      },
      auto: [{ part: 'air', what: 'vol', at: [[0, 0.3], [8, 1.2], [14, 1], [16, 0.3]] }],
    },
  },
  form: { intro: ['W'], loop: [] },
};

// ----------------------------------------------------------------- Mystery
// Trait: a clock with five beats. The lullaby of the other side comes in crumbs of two notes, never a whole line.
export const mystery: Piece = {
  id: 'mystery', role: 'moment', metre: '5/4', bpm: 66, beat: 4, bar: 20, strong: [0, 12], key: 'c', mode: 'whole', v: 1.5,
  echo: { beats: 1.5, fb: 0.42, tone: 2200, wide: true },
  parts: {
    glass: { inst: 'glass', v: 1, pan: -0.1, echo: 0.4 },
    pizz: { inst: 'pizz', v: 0.6, pan: 0.32, echo: 0.3 },
    box: { inst: 'musicbox', v: 0.55, pan: 0.38, echo: 0.45 },
    low: { inst: 'bass', v: 0.65 },
    air: { inst: 'pad', v: 0.7 },
    deep: { inst: 'choir', v: 1, pan: 0.1, echo: 0.35 },
    clock: { inst: 'drums', v: 0.42, pan: -0.45, echo: 0.2 },
  },
  sections: {
    A: {
      bars: 8,
      parts: {
        glass: ['x4 v6 g#4 - c4 - - | - - . . . | f#4 - d4 - - | . . . c5 d5 | e4 - c4 - - | - - . . a#4 | g#4 - - . . | . . f#4 g#4 a#4',
          'x4 v6 g#4 - c4 - - | - - . . c5 | f#4 - d4 - - | . . f#4 e4 - | e5 - c5 - - | . . d5 - - | - - . . . | . . a#4 g#4 e4'],
        pizz: ["x2 v5 c4' . . e4' . . g#4' . . . | . . c4' . e4' . . . f#4' . | c4' . . e4' . . a#4' . . . | . . d4' . e4' . . . g#4' . | . . . f#4' . . d4' . . a#3' | . . g#4' . e4' . . . a#3' . | . . . g#4' . . e4' . . c4' | . . . . d4' . . . . .", "x2 v5 c4' . . g#4' . . e4' . . . | . . c4' . f#4' . . . e4' . | c4' . . a#4' . . e4' . . . | . . e4' . g#4' . . . d4' . | . . . d4' . . a#3' . . f#4' | . . e4' . g#4' . . . a#3' . | . . . e4' . . c4' . . g#4' | . . . . d4' . . . . ."],
        box: ['x2 v4 . . . . . . . . . . | . . . . . . c6 - g#5 - | . . . . . . . . . . | . . . . . . . . e5 g#5 | . . . . . . . . . . | . . . . . . . . . . | . . . . e6 - d6 - a#5 - | - - . . . . . . . .', 'x2 v4 . . . . . . . . . . | . . a#5 - e5 - . . . . | . . . . . . . . . . | . . . . . . . . g#5 c6 | . . . . . . . . . . | . . . . . . . . . . | . . . . a#5 - e5 - d5 - | - - . . . . . . . .'],
        low: 'x4 v5 c3 - - - - | c3 - - - - | c3 - - - - | c3 - - - . | a#2 - - - - | a#2 - - - . | c3 - - - - | d3 - - - .',
        clock: 'x4 z w, z, w, z, | z w, z, w, .',
      },
    },
    // A door that was a wall: the same crumbs in daylight.
    B: {
      bars: 8, mode: 'lydian',
      parts: {
        glass: ['x4 v7 g4 - c4 - - | . . . . x2 b4 c5 | x4 f#4 - d4 - - | . . . . . | e4 - c4 - - | . . g4 - - | v8 e5 - d5 - b4 | a4 - f#4 - -', 'x4 v7 g5 - c5 - - | . . . . x2 b5 g5 | x4 f#5 - d5 - - | . . . . . | e5 - c5 - - | . . g4 - - | v8 g5 - f#5 - e5 | d5 - a4 - -'],
        pizz: fig('C | C | D/C | G/B | Am7 | C | Em | D', "x2 v5 1' . 2' 3' . . 4' . 3' .", 'c4'),
        air: pads('C | C | D/C | G/B | Am7 | C | Em | D', 20, 'e3', 'g4'),
        box: 'x2 v4 . . . . . . . . . . | g5 - e6 - c6 - g5 - . . | . . . . . . . . . . | . . d6 - b5 - g5 - . . | . . . . . . . . . . | g5 - c6 - . . . . . . | . . . . . . . . . . | . . . . . . . . . .',
        low: 'x4 v6 c3 - - - - | c3 - - - - | c3 - - - - | b2 - - - - | a2 - - - - | c3 - - - - | e3 - - - - | d3 - - - -',
        clock: 'x4 z w, z, w, z,',
      },
    },
    C: {
      bars: 4,
      parts: {
        glass: 'x4 v5 c5 - - - - | . f#4 - g#4 - | - - . . . | . . f#4 g#4 a#4',
        box: ['x2 v4 . . . . . . e5 g#5 . . | . . . . . . . . . . | . . . . d6 - c6 - . . | . . . . . . . . . .', 'x2 v4 . . . . . . g#5 e5 . . | . . . . . . . . . . | . . . . c6 - f#5 - . . | . . . . . . . . . .'],
        // Two notes of it, from underneath.
        low: 'x4 v6 g#3 - - c3 - | - - - - . | v7 g#3 - c3 - - | f#3 - - d3 -',
        clock: 'x4 z w, z, w, z, | z w, . w, . | z . z, . . | . w, . . .',
      },
    },
    // The wall again, from behind: the crumbs are low voices now, and one high note does not move.
    A3: {
      bars: 8,
      parts: {
        deep: 'x4 v7 g#3 - c3 - - | - - . . . | f#3 - d3 - - | - - . . . | e3 - c3 - - | - - - - . | . . . . . | . . . . .',
        glass: 'x4 v3>5/6 d6 - - - - | - - - - . | d6 - - - - | - - - - . | d6 - - - - | - - - - . | c6 - - - - | - - . . .',
        pizz: ["x2 v4 . . . . . . . . . . | . . . . . . e4' . g#4' . | . . . . . . . . . . | . . . . . . f#4' . c4' . | . . . . . . . . . . | . . . . . . . . . . | . . . . e4' . . . a#3' . | . . . . . . . . d4' .", "x2 v4 . . . . . . . . . . | . . . . . . g#4' . f#4' . | . . . . . . . . . . | . . . . . . c4' . e4' . | . . . . . . . . . . | . . . . . . . . . . | . . . . a#3' . . . e4' . | . . . . . . . . f#4' ."],
        box: ['x2 v4 . . . . . . . . . . | . . . . . . . . . . | . . . . . . . . . . | . . . . . . . . . . | . . . . . . . . . . | . . . . . . g#5 - a#5 - | - - . . . . . . . . | . . . . e5 - c5 - . .', 'x2 v4 . . . . . . . . . . | . . . . . . . . . . | . . . . . . . . . . | . . . . . . . . . . | . . . . . . . . . . | . . . . . . e5 - f#5 - | - - . . . . . . . . | . . . . g#5 - e5 - . .'],
        low: 'x4 v5 g#2 - - - - | g#2 - - - . | c3 - - - - | c3 - - - . | a#2 - - - - | a#2 - - - . | g#2 - - - - | f#2 - - - .',
        clock: 'x4 z . z, . w, | . w, . . .',
      },
    },
  },
  form: { loop: ['A', 'B', 'C', 'A3'] },
};

// ------------------------------------------------------------------ Memory
// Trait: it is the lullaby, whole for the first time, sung in minor by people who are only in the picture.
const Y = {
  A: 'Dm | C | Dm | Gm | Bb | F/A | Gm . A | Dm',
  B: 'F | C/E | Dm | Am/C | Bb | F/A | Gm | A',
};
export const memory: Piece = {
  id: 'memory', role: 'moment', metre: '3/4', bpm: 60, beat: 4, bar: 12, key: 'd', mode: 'minor', v: 1, enter: 'soft', resume: false,
  echo: { beats: 1.5, fb: 0.4, tone: 1900, wide: true },
  parts: {
    choir: { inst: 'choir', v: 1.15, echo: 0.35 },
    under: { inst: { of: 'choir', prio: 1 }, v: 0.5, pan: -0.3, echo: 0.25 },
    harp: { inst: 'harp', v: 0.6, pan: 0.42, echo: 0.3 },
    box: { inst: 'musicbox', v: 0.5, pan: -0.42, echo: 0.45 },
    low: { inst: 'bass', v: 0.65 },
  },
  sections: {
    A: {
      bars: 8,
      parts: {
        // The cradle comes to rest in the fourth bar; then somebody pushes it once more, the other way.
        choir: ['x4 v7 a4 d4 - | g4 e4 - | f4 - d4 | - - . | v8 f4 bb4 - | a4 f4 - | g4 - e4 | d4 - .', 'x4 v7 a4 d4 - | g4 e4 - | f4 - d4 | - - . | v8 f4 d5 - | c5 a4 - | g4 - c#4 | d4 - .'],
        under: 'x4 v6 f4 a3 - | e4 c4 - | a3 - - | bb3 - - | d4 f4 - | f4 c4 - | bb3 - a3 | a3 - .',
        harp: [fig(Y.A, 'x2 v5 1 3 4 5 4 3', 'd3'), fig(Y.A, 'x2 v5 1 3 5 6 5 4', 'd3')],
        low: fig(Y.A, 'x4 v5 0 - .', 'c3'),
      },
    },
    B: {
      bars: 8, key: 'f', mode: 'major',
      parts: {
        choir: ['x4 v7 c5 - a4 | g4 - x2 a4 bb4 | x4 a4 - f4 | e4 - - | v8 d4 - f4 | c5 - a4 | bb4 - g4 | a4 - -', 'x4 v7 c5 - f5 | e5 - x2 d5 c5 | x4 d5 - a4 | c5 - - | v8 bb4 - d5 | c5 - a4 | g4 - bb4 | a4 - -'],
        under: 'x4 v5 a3 - c4 | c4 - e4 | f4 - d4 | c4 - - | bb3 - - | a3 - c4 | d4 - - | c#4 - -',
        box: 'x2 v5 . . f5 a5 c6 - | . . . . . . | . . d5 f5 a5 - | . . . . . . | . . f5 bb5 d6 - | . . . . . . | . . . . . . | . . . . . .',
        harp: fig(Y.B, 'x2 v5 1 2 3 4 3 2', 'c3'),
        low: fig(Y.B, 'x4 v5 0 - -', 'c3'),
      },
    },
    A3: {
      like: 'A', bars: 8,
      parts: {
        // Somebody on this side sings it after them, two bars late.
        box: ['x4 v7 . . . | . . . | a5 d5 - | g5 e5 - | f5 - d5 | - - . | . . . | . . .', 'x4 v7 . . . | . . . | a5 d5 - | g5 e5 - | f5 - d5 | - - . | . . . | . . f5'],
        harp: fig(Y.A, 'x1 v5 1 . 2 . 3 . 4 5 4 . 3 .', 'd3'),
      },
    },
    // The picture without the people.
    E: {
      bars: 4,
      parts: {
        harp: ['x2 v5 bb3 d4 f4 bb4 f4 d4 | g3 bb3 d4 g4 - d4 | a3 e4 a4 c#5 a4 e4 | a3 e4 g4 c#5 - .', 'x2 v5 bb3 f4 bb4 d5 bb4 f4 | g3 d4 g4 bb4 - g4 | a3 e4 g4 c#5 g4 e4 | a3 c#4 e4 a4 - .'],
        low: 'x4 v5 bb2 - . | g2 - . | a2 - - | a2 - .',
      },
    },
  },
  form: { loop: ['A', 'B', 'A3', 'E'] },
};

// ----------------------------------------------------------------- Quarrel
// Trait: nobody is allowed to finish. The fiddle has the dog's motif, the reed has Oswin's; each cuts the other off,
// and between them the bars are really empty.
export const quarrel: Piece = {
  id: 'quarrel', role: 'moment', metre: '4/4', bpm: 92, beat: 4, bar: 16, key: 'b', mode: 'minor', v: 1.05, enter: 'beat', resume: false,
  echo: { beats: 0.75, fb: 0.22, tone: 2000, wide: true },
  parts: {
    fiddle: { inst: 'fiddle', v: 0.95, pan: -0.28, echo: 0.15 },
    reed: { inst: 'reed', v: 1, pan: 0.28, echo: 0.15 },
    pizz: { inst: 'pizz', v: 0.6, pan: -0.1 },
    bass: { inst: 'pluckbass', v: 0.95 },
    air: { inst: 'pad', v: 0.7 },
    drum: { inst: 'drums', v: 0.65 },
  },
  sections: {
    A: {
      bars: 8,
      parts: {
        reed: ["x2 v6 b3 - c#4 - d4 - f#4 - | - e4 - . . . . . | . . . . . . . . | b3 c#4 d4 f#4 - e4 . . | . . . . . . . . | . . v7 d4 e4 f#4 a4 - g4 | . . . . . . . . | v8 f#4 - e4 - d4 - c#4 .",
          "x2 v6 b3 - c#4 - d4 - f#4 - | - e4 - . . . . . | . . . . . . . . | d4 e4 f#4 a4 - g4 . . | . . . . . . . . | . . v7 f#4 g4 a4 c#5 - b4 | . . . . . . . . | v8 a#4 - g4 - e4 - c#4 ."],
        fiddle: ["x2 v7 . . . . . . . . | . . . f#5' f#5' b5 g5 f#5 | d5 - - . f#5' f#5' b5 . | . . . . . . g5' g5' | b5 g5 f#5 d5 b4 - . . | . . . . . . . . | v8 b5' b5' d6 b5 a5 f#5 . . | . . . . . . . f#5'",
          "x2 v7 . . . . . . . . | . . . f#5' f#5' b5 g5 f#5 | d5 - c#5 b4 g5' g5' b5 . | . . . . . . b5' b5' | d6 b5 a5 f#5 d5 - . . | . . . . . . . . | v8 g5' g5' b5 a5 g5 e5 . . | . . . . . . . f#5'"],
        pizz: "x2 v5 b3' . . . . . . . | . . b3+e4' . . . d4+g4' . | d4+f#4' . . . . . . . | a3+e4' . . . . . . . | b3+d4' . . b3+d4' . . . . | . . d4+f#4' . . . . . | b3+e4' . . b3+e4' . . . . | a#3+c#4' . . . . . . .",
        bass: 'x2 v6 b2 - . . . . b2, . | . . e3 . . . g2 . | b2 - . . . . . . | f#2 - . . . . . . | g2 . . g2 . . . . | . . d3 . . . . . | e3 . . e3 . . . . | f#2 - . . . . . .',
        drum: 'x2 b . . . . . . . | . . f . . . f . | b, . . . . . . . | . . . . . . g g, | f . . f . . . . | . . f . . . . . | f! . . f! . . g, g | b . . . . . . .',
      },
    },
    // Both at once, the dog's tune over Oswin's sentence: neither hears that the two fit.
    B: {
      bars: 6,
      parts: {
        fiddle: ["x2 v8 f#5' f#5' b5 g5 f#5 d5 . . | e5' e5' a5 f#5 e5 c#5 . . | d5' d5' g5 e5 d5 b4 . . | v9 e5 g5 b5 g5 e5 c#5 . . | d6 - - b5 - f#5 - . | a#5 - - - - . . .", "x2 v8 f#5' f#5' b5 g5 f#5 d5 . . | a5' a5' c#6 b5 a5 e5 . . | g5' g5' b5 a5 g5 d5 . . | v9 g5 e5 c#5 e5 g5 b5 . . | f#5 - - d5 - b4 - . | c#5 - - - - . . ."],
        reed: 'x2 v7 b3 c#4 d4 f#4 - e4 d4 f#4 | a3 b3 c#4 e4 - d4 c#4 e4 | g4 - d4 - b3 - d4 g4 | b4 - g4 - e4 - g4 b4 | v8 b4 - - f#4 - d4 - . | c#4 - - - - . . .',
        pizz: fig('Bm | A | G | Em | Bm', "x2 1' 3' 1' 3' 1' 3' 1' 3'", 'e3') + " | x2 a#3+c#4+f#4' . . . . . . .",
        bass: 'x2 v7 b2 . b2 . b2 . b2 . | a2 . a2 . a2 . a2 . | g2 . g2 . g2 . g2 . | e3 . e3 . e3 . e3 . | b2 - . b2 - . b2 . | f#2 - - - - . . .',
        drum: 'x2 v6>8/4 f g, g, f g, g, f g, | f g, g, f g, g, f g, | f g, g, f g, g, f g, | f g f g f g f g | b . . b . . b . | b! . . . . . . .',
      },
    },
    // A door shuts. The one who stayed says his sentence to nobody.
    C: {
      bars: 6,
      parts: {
        reed: ['x2 v5 . . . . . . . . | . . . . b3 - - c#4 | d4 - - - f#4 - - - | e4 - - - - - - . | . . . . . . . . | . . . . . . . .', 'x2 v5 . . . . . . . . | . . . . b3 - d4 - | e4 - - - g4 - - - | f#4 - - - - - - . | . . . . . . . . | . . . . . . . .'],
        fiddle: "x2 v3 . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . . . . . | f#5' f#5' . b4 - - . . | . . . . . . . .",
        air: `x1 v5 . . . . . . . . . . . . . . . . | ${pads('Bm | G | A | G | F#', 16, 'e3', 'f#4')}`,
        bass: 'x2 v5 . . . . . . . . | b2 - - - - - - . | g2 - - - - - - . | a2 - - - - - - . | g2 - - - - - - . | f#2 - - - - . . .',
      },
    },
  },
  form: { loop: ['A', 'B', 'C'] },
};

// ------------------------------------------------------------------ Choice
// Trait: the only place where Oswin's sentence is finished. It takes twenty-four bars and one lute to get there.
const Q = {
  B: 'D | A . . G | G | A | F#m | G | Em | Asus4 . A .',
  C: 'D | D/F# | G | A | Bm | G . A . | D | D',
};
export const choice: Piece = {
  id: 'choice', role: 'moment', metre: '4/4', bpm: 54, beat: 4, bar: 16, key: 'd', mode: 'major', v: 0.95, enter: 'soft', resume: false,
  echo: { beats: 1, fb: 0.34, tone: 2200, wide: true },
  parts: {
    lute: { inst: { of: 'lute', d: 0.6, r: 0.2, ring: 0.5 }, v: 1.15, pan: -0.05, echo: 0.3 },
    strings: { inst: { of: 'strings', a: 0.3, r: 0.5, cut: 1500, prio: 0 }, v: 0.65, pan: 0.2, echo: 0.2 },
    song: { inst: { of: 'strings', a: 0.12, prio: 2 }, v: 0.85, pan: -0.2, echo: 0.3 },
    low: { inst: 'bass', v: 0.6 },
  },
  sections: {
    A: {
      bars: 8,
      parts: {
        lute: `x2 v6 d4 - e4 - f#4 - a4 - | - - g4 - - - - . | . . d4 e4 f#4 a4 b4 a4 | g4 - - - - - . . | b3 - d4 - f#4 - b4 - | a4 - f#4 - d4 - - . | v5 e4 - g4 - f#4 e4 b3 - | a3 - - - - - . .`,
        low: 'x4 . . . . | . . v4 e3 - | - - . . | v4 a2 - - . | . . . . | . . . . | e3 - - - | a2 - - .',
      },
    },
    B: {
      bars: 8,
      parts: {
        lute: fig(Q.B, 'x2 v5 1 . 3 4 . 5 4 3', 'd3'),
        song: 'x4 v6 d4 - e4 f#4 | a4 - - x2 g4 f#4 | x4 g4 - b4 d5 | c#5 - x2 b4 a4 x4 e4 | v7 f#4 - a4 c#5 | v8 b4 - d5 g5 | v7 g5 - x2 f#5 e5 x4 b4 | d5 - c#5 -',
        strings: pads(Q.B, 16, 'f#3', 'g4'),
        low: fig(Q.B, 'x4 v5 0 - - -', 'c3'),
      },
    },
    // The same sentence, and this time: ... four, three, one.
    C: {
      bars: 8,
      parts: {
        song: 'x4 v7 d5 - e5 f#5 | a5 - - - | g5 - x2 f#5 e5 x4 d5 | e5 - - . | v6 f#4 - x2 a4 b4 x4 a4 | d5 - c#5 - | . . . . | . . . .',
        lute: `${fig('D | D/F# | G | A | Bm | G . A .', 'x2 v5 1 . 3 4 . 5 4 3', 'd3')} | x2 v6 d4 - e4 - f#4 - a4 - | g4 - - - f#4 - d4 -`,
        strings: `${pads('D | D/F# | G | A | Bm | G . A .', 16, 'f#3', 'g4')} | x1 v4 f#3+a3 - - - - - - - - - - - - - - - | g3+b3 - - - - - - - f#3+a3 - - - - - - -`,
        low: `${fig('D | D/F# | G | A | Bm', 'x4 v5 0 - - -', 'c3')} | x4 v5 g2 - a2 - | d3 - - - | g2 - d3 -`,
      },
    },
  },
  form: { intro: ['A', 'B', 'C'], loop: [] },
};

// ---------------------------------------------------------------- Game over
// Trait: the hero's motif on a music box that runs down.
export const gameover: Piece = {
  id: 'gameover', role: 'moment', metre: '3/4', bpm: 60, beat: 4, bar: 12, key: 'a', mode: 'minor', v: 1.45, resume: false, enter: 'soft',
  echo: { beats: 1, fb: 0.35, tone: 2200, wide: true },
  parts: { box: { inst: 'musicbox', v: 1.1, echo: 0.35 }, low: { inst: 'bass', v: 0.6 }, air: { inst: 'choir', v: 0.5, echo: 0.2 } },
  sections: {
    G: {
      bars: 4, bpm: 66, bpmTo: 50,
      parts: {
        box: 'x2 v7 a5 - e5 - c5 e5 | d5 - b4 - - - | v5 c5 - g#4 - b4 - | a4 - - - - .',
        low: 'x4 v5 a2 - - | g2 - - | e2 - - | a2 - .',
        air: 'x4 v5 c4+e4 - - | b3+d4 - - | c4+e4 b3+e4 - | v3 c4+e4 - .',
      },
    },
  },
  form: { intro: ['G'], loop: [] },
};

export const MOMENTS: Piece[] = [dawn, sorrow, wonder, mystery, memory, quarrel, choice, gameover];
