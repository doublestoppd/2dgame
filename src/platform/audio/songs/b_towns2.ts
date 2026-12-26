// The other four settlements: Frostwick, Sunwell, Reedbank, Emberstead.
// A count in the tunes is an eighth ("x2" = two sixteenth steps) unless a line says otherwise.

import type { Piece } from '../format';
import { fig, pads } from '../helpers';

// --------------------------------------------------------------- Frostwick
// The one merry place in the north. Trait: a swung fiddle and clapping hands, and a music box that has
// learned the same tune but only dares to play it when the fiddler drinks.
const F = {
  I: 'E | E | A/E | B/E',
  A: 'E | E/G# | A | B | C#m | A | F#m | B',
  A2: 'E | E/G# | A | B | C#m | A | B7 | E',
  B: 'C#m | G#m | A | E | F#m | C#m | D | B',
  C: 'A | E/G# | F#m | E | A | B/A | G#m | F#m B',
};
const reel = `x2 v8 e5 - g#5 e5 b4 - c#5 d#5 | e5 - - b4 g#4 - b4 . | c#5 - e5 c#5 a4 - b4 c#5 | d#5 - f#5 - b4 - - .
  | e5 - g#5 e5 b5! - g#5 e5 | c#5 - a5 - g#5 f#5 e5 - | f#5 - a5 f#5 c#5 - e5 f#5 | d#5 - c#5 - b4 - . .`;
export const frostwick: Piece = {
  id: 'town_frostwick', role: 'town', metre: '4/4 swung', bpm: 98, beat: 4, bar: 16, swing: 0.33, key: 'e', mode: 'major', v: 1.2,
  echo: { beats: 1, fb: 0.2, tone: 2400, wide: true },
  parts: {
    fiddle: { inst: 'fiddle', v: 0.95, pan: -0.1, echo: 0.2 },
    box: { inst: 'musicbox', v: 0.8, pan: 0.32, echo: 0.3 },
    pizz: { inst: 'pizz', v: 0.6, pan: 0.5 },
    chop: { inst: 'pizz', v: 1.05, pan: 0.5, layer: 'full' },
    organ: { inst: 'organ', v: 0.38, pan: -0.45 },
    bass: { inst: 'pluckbass', v: 0.9 },
    hands: { inst: 'drums', v: 0.55, pan: -0.25, echo: 0.15 },
    kit: { inst: 'drums', v: 1.2, layer: 'full' },
  },
  sections: {
    I: {
      bars: 4,
      parts: {
        pizz: fig(F.I, "x2 . 2+3 . 2+3, . 2+3 2+3, .", 'e3'),
        bass: fig(F.I, "x2 0 - . . 0, - . .", 'c3'),
        box: 'x2 v5 . . . . . . . . | . . . . . . b5 g#5 | a5 - e5 - c#5 - - . | . . . . b4 c#5 d#5 .',
        hands: 'x2 . . . . . . . . | . . p, . . . p, . | . . p, . . . p, . | . . p . p, . p .',
        kit: 'x2 . . . . . . . . | . . . . . . . . | x . x, x x . x, x | x . x, x f f, f .',
      },
    },
    A: {
      bars: 8,
      parts: {
        fiddle: [reel, `x2 v8 e5 - g#5 e5 b4 - c#5 d#5 | e5 - f#5 e5 g#4 - b4 . | c#5 - e5 c#5 a4 - b4 c#5 | d#5 - f#5 - b5 - - .
          | e5 - g#5 e5 b5! - g#5 e5 | c#5 - a5 - b5 a5 e5 - | f#5 - a5 f#5% c#5 - e5 f#5 | f#5 - d#5 - b4 - . .`],
        box: ['x2 v5 . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . . . b5 f#5 | . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . . . d#5 b4', 'x2 v5 . . . . . . . . | . . . . . . b5 g#5 | . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . . . f#5 b5'],
        chop: fig(F.A, "x2 . 1+2+3 . 2+3, . 1+2+3 2+3, .", 'e3'),
        bass: fig(F.A, "x2 0 - . 0, 1 - 0' . | x2 0 - . . 1 - . 0,", 'c3'),
        hands: 'x2 . . p . . . p .',
        kit: 'x2 b . x x, b, . x x, | b . x x, b, b, x x,',
      },
      fills: { hands: ['x2 . . p . p . p p', 'x2 . . p . . p p .'], kit: ['x2 b . b, f f . f f', 'x2 b f f, b f f, b .'] },
    },
    A2: {
      bars: 8,
      parts: {
        fiddle: ['x2 v8 e5 - g#5 e5 b4 - c#5 d#5 | e5 - - b4 g#4 - b4 . | c#5 - e5 c#5 a4 - b4 c#5 | d#5 - c#5 d#5 f#5 - - . | v9 g#5 - b5 g#5 e5 - f#5 g#5 | a5 - c#6 a5 e5 - g#5 a5 | b5 - a5 f#5 d#5 - f#5 d#5 | e5 - - - e5 . . .',
          'x2 v8 e5 - g#5 e5 b4 - c#5 d#5 | e5 - d#5 e5 g#5 - e5 . | c#5 - e5 c#5 a4 - b4 c#5 | b4 - d#5 - f#5 - - . | v9 g#5 - b5 g#5% e5 - f#5 g#5 | a5 - c#6 b5 a5 - g#5 a5 | b5 - a5 f#5 d#5 - f#5 a5 | g#5 - - - e5 . . .'],
        organ: pads(F.A2, 16, 'e3', 'f#4'),
        chop: fig(F.A2, "x2 . 1+2+3 . 2+3, . 1+2+3 2+3, .", 'e3'),
        bass: fig(F.A2, "x2 0 - . 0, 1 - 0' . | x2 0 - 0' . 1 - . 0,", 'c3'),
        hands: 'x2 . . p . . . p . | . . p . . p, p .',
        kit: 'x2 b . x x, b, . x x, | b . x x, b, b, x x,',
      },
      fills: { hands: ['x2 . . p . p p p .'] },
    },
    // Outside the window. Somebody walks home through the snow, and it is cold after all.
    B: {
      bars: 8, key: 'c#', mode: 'minor',
      parts: {
        fiddle: ['x2 v6 c#5 - - e5 g#4 - c#5 - | d#5 - b4 - g#4 - - . | c#5 - - e5 a5 - g#5 - | g#5 f#5 e5 - b4 - - . | v7 a4 - c#5 f#5 e5 - c#5 - | e5 - d#5 - c#5 - - . | v8 d5 - f#5 a5 - - f#5 d5 | d#5 - f#5 b5 - - a5 f#5',
          'x2 v6 c#5 - - e5 g#4 - c#5 - | d#5 - c#5 d#5 b4 - - . | c#5 - - e5 a5 - b5 - | g#5 - f#5 e5 b4 - - . | v7 a4 - c#5 f#5 a5 - f#5 - | g#5 - e5 - c#5 - - . | v8 f#5 - a5 d6 - - a5 f#5 | b5 - f#5 d#5 - - f#5 d#5'],
        box: ['x2 v5 . . . . . . . . | . . . . . g#5 b5 . | . . . . . . . . | . . . . . b5 g#5 . | . . . . . . . . | . . . . . g#5 e5 . | . . . . . . . . | . . . . . . . .', 'x2 v5 . . . . . . . . | . . . . . b5 g#5 . | . . . . . . . . | . . . . . e5 g#5 . | . . . . . . . . | . . . . . e5 c#5 . | . . . . . . . . | . . . . . . . .'],
        organ: pads(F.B, 16, 'e3', 'f#4'),
        pizz: fig(F.B, "x2 1 . 3 . 2 . 3 .", 'e3'),
        bass: fig(F.B, 'x2 0 - - - - - 0, . | x2 0 - - - 1 - . .', 'c3'),
        kit: 'x2 b, . x, . . . x, . | b, . x, . f, . x, .',
        hands: 'x2 . . . . . . . .',
      },
    },
    // The fiddler drinks.
    C: {
      bars: 8, key: 'a', mode: 'major',
      parts: {
        box: ['x2 v7 a4 c#5 e5 - c#5 e5 a5 - | g#5 - e5 - b4 - - . | a4 c#5 f#5 - e5 c#5 a4 - | b4 - g#4 - e4 - - . | a5 - e5 c#5 e5 - a5 b5 | f#5 - d#5 - b4 - f#5 . | b5 - g#5 d#5 b4 - d#5 g#5 | a5 - f#5 - d#5 - b4 .',
          'x2 v7 a4 c#5 e5 - f#5 e5 c#5 - | e5 - d#5 e5 g#5 - - . | f#5 e5 c#5 - a4 c#5 f#5 - | e5 - b4 - g#4 - - . | a5 - b5 a5 e5 - c#5 e5 | f#5 - b5 - d#5 - f#5 . | g#5 - d#5 b4 g#4 - b4 d#5 | c#5 - a4 - f#5 - d#5 .'],
        pizz: 'x2 v5 . . . . a3+c#4+e4 . . . | . . . . g#3+b3+e4 . . . | . . . . a3+c#4+f#4 . . . | . . . . g#3+b3+e4 . . . | . . . . a3+c#4+e4 . . . | . . . . f#3+b3+d#4 . . . | . . . . g#3+b3+d#4 . . . | a3+c#4+f#4 . . . a3+b3+d#4 . . .',
        bass: "x2 v5 a2 - . . . . . . | g#2 - . . . . . . | f#2 - . . . . . . | e2 - . . . . . . | a2 - . . . . . . | a2 - . . . . . . | g#2 - . . . . . . | f#2 - . . b2 - . .",
        hands: 'x2 . . . . . . p, . | . . . . . . p, . | . . . . . . p, . | . . . . . . p, . | . . p, . . . p, . | . . p, . . . p, . | . . p . . . p . | . . p . p . p p',
        kit: 'x2 x . x, x x . x, x',
        fiddle: 'x2 v4 . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . v6 f#4 b4 c#5 d#5',
      },
    },
    // The box starts it now; the fiddler puts down his cup and joins in at the third bar.
    A3: {
      like: 'A2', bars: 8,
      parts: {
        fiddle: 'x2 v9 . . . . . . . . | . . . . . . e5 g#5 | a5 - e5 c#5 a4 - b4 c#5 | d#5 - c#5 d#5 f#5 - - . | g#5 - b5 g#5 e5 - f#5 g#5 | a5 - c#6! a5 e5 - g#5 a5 | b5 - a5 f#5 d#5 - f#5 d#5 | e5 - g#5 - e5 . . .',
        box: ['x2 v9 e5 - g#5 e5 b4 - c#5 d#5 | e5 - - b4 g#4 - - . | v6 c#6 - - - e6 - - - | b5 - - - d#6 - - . | b5 - - - g#5 - - - | e6 - - - c#6 - - - | d#6 - - - b5 - - - | . . b5 b5 e6 . . .', 'x2 v9 e5 - g#5 e5 b4 - c#5 d#5 | e5 - d#5 e5 b4 - - . | v6 e6 - - c#6 a5 - - - | b5 - - - f#5 - - . | e6 - - - b5 - - - | c#6 - - - e5 - - - | f#5 - - - b5 - - - | . . b5 e6 b5 . . .'],
        hands: 'x2 . . p . . . p p, | . . p . . p, p .',
      },
    },
  },
  form: { intro: ['I'], loop: ['A', 'A2', 'B', 'C', 'A3'] },
  rest: { after: 2, gap: [8, 16] },
};

// ----------------------------------------------------------------- Sunwell
// Shade and water in the desert. Trait: every bar limps 3+3+2, and the lake's motif is the tune: the well.
const U = {
  I: 'Am | Am | D/A | Am',
  A: 'Am | Am | D | G | Am | C | D | Em',
  A2: 'Am | C | D/F# | Am | C | Bm | Em | Am',
  B: 'Em | G | D/F# | Am | Em | C | Bm | E',
};
export const sunwell: Piece = {
  id: 'town_sunwell', role: 'town', metre: '4/4 (3+3+2)', bpm: 100, beat: 4, bar: 16, strong: [0, 6, 12], key: 'a', mode: 'dorian', v: 1.18,
  echo: { beats: 0.75, fb: 0.3, tone: 2200, wide: true },
  parts: {
    lute: { inst: 'lute', v: 1.05, pan: -0.12, echo: 0.25 },
    oboe: { inst: 'oboe', v: 0.75, pan: 0.2, echo: 0.3 },
    well: { inst: 'harp', v: 0.65, pan: 0.5, echo: 0.2 },
    strum: { inst: 'harp', v: 0.75, pan: 0.5, echo: 0.2, layer: 'full' },
    air: { inst: 'pad', v: 0.7 },
    bass: { inst: 'pluckbass', v: 0.9 },
    hand: { inst: 'drums', v: 0.7, pan: -0.1 },
    hand2: { inst: 'drums', v: 0.8, pan: -0.45, layer: 'full' },
    ring: { inst: 'drums', v: 0.75, pan: 0.45, layer: 'full' },
  },
  sections: {
    I: {
      bars: 4,
      parts: {
        hand: 'x2 f . . g, . . g, . | f . . g, . . g, . | f . . f, . g, g, . | f . g, f, . g g, g',
        well: fig(U.I, 'x2 1 3 4 3 5 4 3 .', 'a2'),
        bass: 'x2 v5 a2 - - - - - - . | a2 - - - - - - . | v7 a2 - - a2 - - e2 - | a2 - - a2 - - . .',
        air: pads(U.I, 16, 'e3', 'f#4'),
      },
    },
    A: {
      bars: 8,
      parts: {
        // It looks across the square first; the well itself (the lake's motif) comes in the fifth bar.
        lute: ['x2 v7 e5 - - a5 - - g5 - | e5 - - - c5 - - . | d5 - - f#5 - - e5 d5 | d5 - - b4 - - g4 . | v8 a4 - - e5 - - b5 - | a5 - - - e5 - - c5 | a4 - d5 f#5 - - e5 d5 | e5 - - - b4 - . .',
          'x2 v7 e5 - - a5 - - b5 a5 | g5 - - - e5 - - . | d5 - x1 e5 d5 x2 f#5 - - a5 f#5 | g5 - - d5 - - b4 . | v8 a4 - - e5 - - b5 - | a5 - - - e5 - g5 e5 | a4 - d5 f#5 - - a5 f#5 | g5 - f#5 - e5 - . .'],
        oboe: ['x2 v5 . . . . . . . . | . . . . . . c5 d5 | . . . . . . . . | . . . . . . b4 d5 | . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . . b5 g5 e5', 'x2 v5 . . . . . . . . | . . . . . . g5 e5 | . . . . . . . . | . . . . . . d5 b4 | . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . . e5 g5 b5'],
        strum: fig(U.A, "x2 . 2 3 . 2 3 . 3 | x2 . 3 4 . 3 2 . 3", 'a3'),
        bass: fig(U.A, "x2 0 - - 0 - - 1, . | x2 0 - - 1 - - 0, .", 'c3'),
        hand: 'x2 f! . g, f . g, g . | f! . g, f . g, g g,',
        ring: 'x2 . . . y, . . . . | . . . . . . y, .',
        hand2: 'x2 b . . x, . x b, x | b . x, . x, . x x,',
      },
      fills: { hand: ['x1 f! . g, g f . f . g, g f . g g, g .', 'x2 f! . f f . f g g'] },
    },
    // The oboe has the tune, the lute decorates it.
    A2: {
      bars: 8,
      parts: {
        oboe: ['x2 v7 e5 - - a5 - - g5 - | e5 - - - g5 - - . | f#5 - - a5 - - f#5 g5 | e5 - - c5 - - a4 . | v8 g5 - - c6 - - b5 a5 | b5 - - f#5 - - d5 - | v7 e5 - g5 b4 - - d5 b4 | a4 - - - - - . .',
          'x2 v7 e5 - - a5 - - b5 a5 | g5 - - e5 c5 - - . | f#5 - - a5 - - b5 a5 | c6 - - a5 - - e5 . | v8 g5 - - c6 - - d6 c6 | b5 - - f#5 - - d5 f#5 | v7 e5 - g5 b5 - - g5 e5 | a5 - - - e5 - . .'],
        lute: fig(U.A2, "x1 v5 1 . 3 4 5 . 4 . 3 4 5 . 6 5 4 . | x1 v5 4 . 5 6 5 . 4 . 3 . 4 3 2 . 3 .", 'a3'),
        air: pads(U.A2, 16, 'e3', 'f#4'),
        bass: fig(U.A2, "x2 0 - - 0 - - 1, . | x2 0 - - 1 - - 0, .", 'c3'),
        hand: 'x2 f! . g, f . g, g . | f! . g, f . g, g g,',
        ring: 'x2 . . . y, . . . . | . . x, . . x, y, .',
        hand2: 'x2 b . x, g . x, b, . | b . . g . x, b, g,',
      },
      fills: { hand: ['x2 f! . f f . f g g'] },
    },
    // The way across the sand, for those who know it.
    B: {
      bars: 8, key: 'e', mode: 'minor',
      parts: {
        oboe: ['x2 v7 g5 - - f#5 - - e5 - | d5 - - b4 - - - . | a4 - b4 d5 - - e5 f#5 | e5 - - - c5 - . . | v8 g5 - - a5 - - b5 - | c6 - - g5 - - e5 - | d5 - - f#5 - - b4 - | e5 - - - - - . .',
          'x2 v7 g5 - - f#5 - - e5 - | g5 - - d5 - - b4 . | a4 - b4 d5 - - f#5 a5 | e5 - - - a5 - . . | v8 b5 - - a5 - - g5 - | e5 - - g5 - - c6 - | b5 - - f#5 - - d5 - | e5 - - - - - . .'],
        lute: ['x2 v5 . . . . . . . . | . . . . g4 b4 d5 . | . . . . . . . . | . . . . . a4 c5 e5 | . . . . . . . . | . . . . . . . . | . . . . . . . . | . . b4 g#4 . b4 e5 g#5', 'x2 v5 . . . . . . . . | . . . . . . d5 g4 | . . . . . . . . | . . . . . e5 c5 a4 | . . . . . . . . | . . . . . . . . | . . . . . . . . | . . e5 b4 . g#4 b4 e5'],
        air: pads(U.B, 16, 'e3', 'g4'),
        strum: fig(U.B, 'x2 1 3 4 5 4 3 4 .', 'e3'),
        bass: fig(U.B, 'x2 0 - - - - - 0, . | x2 0 - - 1 - - . .', 'c3'),
        hand: 'x2 f . . g, . . f, . | f . . g, . g, f, .',
        ring: 'x2 x . x, x . x, x .',
        hand2: 'x2 b . . . . . g, . | b . . g, . . b, .',
      },
    },
    // Noon. One lute over one low string; the drummer has moved into the shade.
    C: {
      bars: 8,
      parts: {
        lute: ['x1 v6 a4 - - - . . b4 c5 b4 - a4 - g4 - a4 - | x2 e4 - - - - - . . | x1 a4 - b4 c5 d5 - - - e5 d5 c5 - b4 - c5 - | x2 a4 - - - - - . . | v7 x1 e5 - - - g5 f#5 e5 - d5 - e5 - . . . . | x2 b4 - - d5 - - a4 - | {c5 d5 c5}:4 b4 - a4 - g4 - | v5 a4 - - - - - . .',
          'x1 v6 e5 - - - . . d5 e5 d5 - c5 - b4 - c5 - | x2 a4 - - - - - . . | x1 c5 - d5 e5 f#5 - - - g5 f#5 e5 - d5 - e5 - | x2 b4 - - - - - . . | v7 x1 a5 - - - b5 a5 g5 - e5 - g5 - . . . . | x2 f#5 - - e5 - - d5 - | {e5 f#5 e5}:4 d5 - b4 - g4 - | v5 a4 - - - - - . .'],
        bass: 'x2 v6 a2 - - - - - . . | . . . . . . e2 - | a2 - - - - - . . | . . . . . . e2 - | a2 - - - - - . . | . . . . . . e2 - | a2 - - - - - . . | . . . . e2 - g2 -',
        air: 'x1 v4 a3+e4 - - - - - - - - - - - - - - - | a3+e4 - - - - - - - - - - - - - - -',
        hand: 'x2 . . . . . . . . | . . . . . . . . | . . . . . . g, . | . . . . . . . . | . . . . . . . . | f, . . g, . . . . | f, . . g, . . g, . | f . . f . g g g',
        ring: 'x2 . . . . . . . . | . . . y, . . . . | . . . . . . . . | . . . y, . . . . | . . . . . . . . | . . . y, . . . . | . . . . . . . . | . . . . . . . .',
      },
    },
    // Evening at the well: tune and answer have learned to go together.
    A3: {
      like: 'A', bars: 8,
      parts: {
        lute: 'x2 v8 e5 - - a5 - - b5 a5 | g5 - - - e5 - - . | d5 - - f#5 - - a5 f#5 | g5 - - d5 - - b4 . | v9 a4 - - e5 - - b5 - | c6! - - g5 - - e5 c5 | v8 a4 - d5 f#5 - - e5 d5 | e5 - - - b4 - . .',
        oboe: ['x2 v6 c5 - - e5 - - d5 - | e5 - - - c5 - - . | f#5 - - d5 - - - - | b4 - - g5 - - d5 . | c5 - - c5 - - e5 - | g5 - - e5 - - g5 - | f#5 - - a5 - - f#5 - | g5 - - - e5 - . .', 'x2 v6 c5 - - c5 - - e5 - | c5 - - - a4 - - . | a4 - - d5 - - - - | d5 - - b4 - - d5 . | e5 - - c5 - - - - | e5 - - c5 - - g5 - | d5 - - f#5 - - a5 - | b5 - - - g5 - . .'],
        air: pads(U.A, 16, 'e3', 'f#4'),
        ring: 'x2 x . x, y . x, x . | x . x, x . x, y .',
      },
    },
  },
  form: { intro: ['I'], loop: ['A', 'B', 'A2', 'C', 'A3'] },
  rest: { after: 2, gap: [8, 16] },
};

// ---------------------------------------------------------------- Reedbank
// Nobody here looks you in the eye. Trait: no tune ever starts on the beat; the beat itself is left to the marimba.
const R = {
  I: 'Ebm | Ebm | Ab/Eb | Ebm',
  A: 'Ebm | Ebm | Ab | Ebm | Db | Ab/C | Bbm | Ebm',
  B: 'Ebm | Ab/Eb | Gb | Db/F | Ebm | Ab/C | B | Bbm',
  C: 'Ebm | Ebm | Db/Eb | Ebm | Gb/Eb | Ab/Eb | Bbm | Bbm',
  T: 'Gb | Db/F | Ab/C | Bbm',
};

export const reedbank: Piece = {
  id: 'town_reedbank', role: 'town', metre: '4/4', bpm: 92, beat: 4, bar: 16, key: 'eb', mode: 'dorian', v: 1.45,
  echo: { beats: 0.75, fb: 0.25, tone: 1800, wide: true },
  parts: {
    reed: { inst: 'reed', v: 0.95, pan: 0.12, echo: 0.2 },
    mar: { inst: 'marimba', v: 0.68, pan: -0.36, echo: 0.2 },
    organ: { inst: 'organ', v: 0.9, pan: 0.5, layer: 'full' },
    whistle: { inst: 'whistle', v: 0.5, pan: -0.25, echo: 0.4 },
    bass: { inst: 'pluckbass', v: 0.95 },
    blocks: { inst: 'drums', v: 0.55, pan: 0.3, echo: 0.15 },
    kit: { inst: 'drums', v: 1.25, layer: 'full' },
  },
  sections: {
    I: {
      bars: 4,
      parts: {
        mar: fig(R.I, "x2 v6 1 . 3 4, . 3 5 .", 'eb3'),
        blocks: 'x2 . q, . . . . . . | . . . q, . . w, . | . q, . . . q, . . | . . . q, . w w, .',
        bass: fig(R.I, "x2 0' . . . . . . . | x2 0' . . . . . . 0,", 'c3'),
        kit: 'x2 . . . . . . . . | . . . . . . . . | f, . . g, . . g, . | f, . g, . f, . g g,',
      },
    },
    A: {
      bars: 8,
      parts: {
        reed: ["x2 v7 . eb4 - gb4 . bb4 - ab4 | - gb4 - f4 - eb4 . . | . ab4 - c5 . eb5 - db5 | - c5 - bb4 - - . . | v8 . f4 - ab4 . db5 - eb5 | - - - - - c5 ab4 . | v7 . f4 - db5 . bb4 - f4 | - gb4 - eb4 - - . .",
          "x2 v7 . eb4 - gb4 . bb4 - ab4 | - gb4 - bb4 - eb5 . . | . ab4 - c5 . eb5 - f5 | - eb5 - bb4 - - . . | v8 . f4 - ab4 . db5 - eb5 | - - - - - f5 eb5 . | v7 . db5 - bb4 . f4 - ab4 | - gb4 - eb4 - - . ."],
        mar: [fig(R.A, "x2 1 . 3' 4 . 3' 2 .", 'eb3'), fig(R.A, "x2 1 . 3' 4 . 3' 2 . | x2 1 . 5' 4 . 3' 4 3,", 'eb3')],
        organ: fig(R.A, "x2 . 2+3' . . . 2+3' . .", 'eb3'),
        bass: fig(R.A, "x2 0' . . 0, . . 1' . | x2 0' . . . 0, . 1' 0,", 'c3'),
        blocks: 'x2 . . . . . . . q, | . . . . . . w w,',
        kit: 'x2 f . r g, . r g . | f . r g, . f, g r,',
      },
      fills: { kit: ['x2 f . r g, g . f .', 'x2 . f . f . g g, g'] },
    },
    // What they say about wizards behind the shutters: Oswin's sentence, and a snigger each time it stops.
    B: {
      bars: 8,
      parts: {
        reed: ['x2 v6 . eb4 - f4 - gb4 - bb4 | - - ab4 - - . . . | . gb4 - ab4 - bb4 - db5 | - - ab4 - - . . . | v7 . bb4 - c5 - db5 - gb5 | - f5 - eb5 - - . . | v8 . eb5 - db5 - b4 - gb4 | f4 - - db4 - - . .',
          'x2 v6 . eb4 - f4 - gb4 - bb4 | - - ab4 - - . . . | . gb4 - ab4 - bb4 - db5 | - - f5 - - . . . | v7 . bb4 - c5 - db5 - gb5 | - ab5 - eb5 - - . . | v8 . gb5 - eb5 - b4 - bb4 | - f4 - bb4 - - . .'],
        mar: ["x2 v6 1' . . . . . . . | . . . . . c5' c5', ab4' | gb3' . . . . . . . | . . . . . db5' db5', ab4' | eb3' . . . . . . . | . . . . . ab4' c5', ab4' | b3 . gb4 . . . . . | . . . . . bb4' db5', f4'".replace("1'", "eb3'"),
          "x2 v6 eb3' . . . . . . . | . . . . . eb5' c5', ab4' | gb3' . . . . . . . | . . . . . ab4' ab4', f4' | eb3' . . . . . . . | . . . . . c5' eb5', c5' | b3 . gb4 . . . . . | . . . . . db5' bb4', f4'"],
        organ: pads(R.B, 16, 'eb3', 'f4'),
        bass: fig(R.B, 'x2 0 - - - . . 0, .', 'c3'),
        blocks: 'x2 . . . . . . . . | . . . . . . w, .',
        kit: 'x2 f . . . . . r . | . . . r . g, g .',
      },
    },
    // The causeway at dusk. Marimba and blocks talk past each other; far off somebody whistles.
    C: {
      bars: 8,
      parts: {
        mar: ["x2 v6 . eb4 gb4 . bb4 . gb4 . | eb4 . . bb3 . eb4 . . | . f4 ab4 . db5 . ab4 . | gb4 . . eb4 . bb3 . . | . gb4 bb4 . db5 . bb4 . | ab4 . . eb4 . c5 . . | . bb4 db5 . f5 . db5 . | bb4 . . f4 . db4 . .",
          "x2 v6 . eb4 bb4 . gb4 . bb4 . | eb5 . . bb4 . gb4 . . | . db5 ab4 . f4 . ab4 . | bb4 . . gb4 . eb4 . . | . bb4 gb4 . bb4 . db5 . | c5 . . ab4 . eb4 . . | . f5 db5 . bb4 . f4 . | db4 . . f4 . bb4 . ."],
        whistle: 'x2 v5 . . . . . . . . | . . . . . . . . | . . . . ab5 - - f5 | - - gb5 - - - . . | . . . . . . . . | . . . . c6 - - ab5 | - - bb5 - - ab5 f5 - | - - eb5 db5 - - bb4 .',
        bass: "x2 eb2 - - - - - . . | . . . . . . eb2 . | eb2 - - - - - . . | . . . . . . eb2 . | eb2 - - - - - . . | . . . . . . eb2 . | bb2 - - - - - . . | f2 - - - bb2 - . .",
        blocks: 'x2 q . . w, . . . q, | . . w . . q, . . | . q . . . w, . . | w, . . . q . . w,',
        kit: 'x2 . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . . . . . | f, . . . . . . . | f, . . g, . . . . | f . . g, . . g, . | f . g, g . g g .',
        organ: 'x1 v3 bb3+eb4 - - - - - - - - - - - - - - - | bb3+eb4 - - - - - - - - - - - - - - - | ab3+db4 - - - - - - - - - - - - - - - | bb3+eb4 - - - - - - - - - - - - - - - | bb3+db4 - - - - - - - - - - - - - - - | c4+eb4 - - - - - - - - - - - - - - - | bb3+db4 - - - - - - - - - - - - - - - | bb3+db4 - - - - - - - - - - - - - - -',
      },
    },
    A3: {
      like: 'A', bars: 8,
      parts: {
        // The whistle has come nearer and it knows the tune, a beat late. In bars 3 and 4 the reed lets it finish.
        reed: ["x2 v7 . eb4 - gb4 . bb4 - ab4 | - gb4 - f4 - eb4 . . | . . . . . . . . | . . . . . . . . | v8 . f4 - ab4 . db5 - eb5 | - - - - - c5 ab4 . | v7 . f4 - db5 . bb4 - f4 | - gb4 - eb4 - - . .",
          "x2 v7 . eb4 - gb4 . bb4 - ab4 | - gb4 - bb4 - eb5 . . | . . . . . . . . | . . . . . . . . | v8 . f4 - ab4 . db5 - eb5 | - - - - - f5 eb5 . | v7 . db5 - bb4 . f4 - ab4 | - gb4 - eb4 - - . ."],
        whistle: 'x2 v6 . . . . . eb5 - gb5 | . bb5 - ab5 - gb5 - . | v8 . ab5 - c6 . eb6 - db6 | - bb5 - gb5 - - . . | v6 . . . . . f5 - ab5 | . c6 - ab5 - eb5 - . | . . . . . db5 - bb4 | . eb5 - bb4 - - - .',
        organ: fig(R.A, "x2 . 2+3+4' . 2+3', . 2+3+4' . .", 'eb3'),
      },
    },
    T: {
      bars: 4,
      parts: {
        reed: ['x2 v6 . db5 - bb4 - gb4 . . | . ab4 - f4 - db4 . . | . eb4 - ab4 - c5 . . | . db5 - bb4 - f4 . .', 'x2 v6 . bb4 - db5 - gb5 . . | . f5 - db5 - ab4 . . | . c5 - ab4 - eb4 . . | . f4 - ab4 - bb4 . .'],
        mar: fig(R.T, "x2 1 . 3' . 4 . 3' .", 'eb3'),
        organ: pads(R.T, 16, 'eb3', 'f4'),
        bass: fig(R.T, "x2 0 - - . . . 0, .", 'c3'),
        blocks: 'x2 . . . . . . w q | . . . . . . q .',
        kit: 'x2 f . r . . r g, . | f . r . f, . g g,',
      },
    },
  },
  form: { intro: ['I'], loop: ['A', 'B', 'A3', 'C', 'T'] },
  rest: { after: 2, gap: [8, 16] },
};

// -------------------------------------------------------------- Emberstead
// People who sing together because the ground shakes. Trait: a hymn that sways, short and long, with one blow of the anvil on the
// third beat, and every round, against its own key, ends in major. Nobody there knows where the hymn comes from.
// Here a count is a beat ("x4").
const M = {
  I: 'Em | Em | Am/E | Em',
  A: 'Em | D | C | Em | Am | Em/G | D | Bsus4 . B',
  A2: 'Em | B7 | C | Em | Am | C . Am | B7 | E',
  B: 'C | G/B | Am | Em | F | C/E | Am | B',
  A3: 'Em/G | D/F# | C/E | Em/D | Am/C | F | B7 | E',
};
export const emberstead: Piece = {
  id: 'town_emberstead', role: 'town', metre: '3/4', bpm: 74, beat: 4, bar: 12, key: 'e', mode: 'minor', v: 1.23,
  echo: { beats: 1, fb: 0.32, tone: 1800, wide: true },
  parts: {
    brass: { inst: { of: 'brass', cut: 420, cutTo: 1500, a: 0.06 }, v: 1.05, echo: 0.3 },
    alto: { inst: { of: 'brass', cut: 400, cutTo: 1100, a: 0.07, prio: 1 }, v: 0.55, pan: -0.42, echo: 0.2 },
    choir: { inst: 'choir', v: 0.75, pan: 0.2, echo: 0.3 },
    oboe: { inst: 'oboe', v: 0.6, pan: 0.42, echo: 0.35, layer: 'full' },
    answer: { inst: { of: 'brass', cut: 420, cutTo: 1500, a: 0.06 }, v: 1.05, pan: -0.15, echo: 0.3, layer: 'full' },
    bass: { inst: 'bass', v: 0.8 },
    harp: { inst: 'harp', v: 0.5, pan: 0.5, echo: 0.3 },
    anvil: { inst: 'drums', v: 0.55, pan: -0.35, echo: 0.35 },
    big: { inst: 'drums', v: 1.25, layer: 'full' },
  },
  sections: {
    I: {
      bars: 4,
      parts: {
        anvil: 'x4 . . j, | . . j, | . . j | . . j',
        bass: 'x4 v6 e2 - - | e2 - - | e2 - - | e2 - .',
        choir: 'x4 v3>5/4 . . . | g3+b3 - - | a3+c4 - - | g3+b3 - .',
        big: 'x4 . . . | b, . . | b, . . | b . x2 b, b,',
      },
    },
    A: {
      bars: 8,
      parts: {
        // The hymn: the people of the other side, note for note.
        brass: ['x4 v7 b4 e4 - | a4 f#4 - | g4 - e4 | - - . | v8 a4 c5 - | b4 g4 - | f#4 - a4 | b4 - .', 'x4 v7 b4 e4 - | a4 f#4 - | g4 - e4 | - - . | v8 a4 - x2 b4 c5 | x4 b4 - g4 | a4 - f#4 | f#4 - .'],
        alto: 'x4 v6 g4 b3 - | d4 d4 - | e4 - c4 | b3 - - | e4 e4 - | e4 e4 - | d4 - d4 | e4 - d#4',
        bass: 'x4 e3 - - | d3 - - | c3 - - | e3 - - | a2 - - | g2 - - | d3 - - | b2 - b2',
        harp: [fig(M.A, 'x2 v5 . . 1 3 4 .', 'e3'), fig(M.A, 'x2 v5 . . 4 3 1 .', 'e3')],
        anvil: 'x4 . . j',
        big: 'x4 b . . | b, . .',
      },
      fills: { big: ['x4 b . x2 b, b,'] },
    },
    A2: {
      bars: 8,
      parts: {
        choir: ['x4 v7 g4+b4 b3+e4 - | d#4+a4 d#4+f#4 - | e4+g4 - c4+e4 | b3+e4 - - | v8 e4+a4 - x2 e4+a4 e4+c5 | x4 g4+c5 - e4+a4 | d#4+f#4 - x2 d#4+a4 d#4+f#4 | x4 b3+e4 - .', 'x4 v7 g4+b4 b3+e4 - | d#4+a4 d#4+f#4 - | e4+g4 - c4+e4 | b3+e4 - - | v8 e4+a4 - x2 e4+a4 e4+c5 | x4 g4+e5 - e4+c5 | d#4+a4 - d#4+f#4 | x4 b3+e4 - .'],
        answer: 'x4 v6 . . . | . . f#4 | g4 - a4 | b4 - . | v7 c5 - - | . . . | . . . | g#4 - -',
        bass: 'x4 e3 - - | b2 - - | c3 - - | e3 - - | a2 - a2 | c3 - a2 | b2 - - | e2 - -',
        harp: fig(M.A2, 'x2 v5 1 . 3 4 . 5', 'e3'),
        anvil: 'x4 . . j',
        big: 'x4 b . . | b, . x2 . b,',
      },
      fills: { big: ['x4 b b, .'] },
    },
    // Looking up at the glow.
    B: {
      bars: 8, key: 'a', mode: 'minor',
      parts: {
        choir: ['x4 v6 g4+e5 - f4+d5 | g4+d5 - g4+b4 | e4+c5 - e4+a4 | e4+b4 - - | v7 f4+a4 - f4+c5 | v8 g4+e5 - g4+c5 | e4+c5 - x2 e4+b4 e4+a4 | x4 f#4+b4 - f#4+d#5', 'x4 v6 g4+e5 - a4+f5 | b4+g5 - g4+d5 | a4+e5 - e4+c5 | g4+b4 - - | v7 f4+a4 - f4+c5 | v8 g4+e5 - c5+g5 | a4+e5 - x2 a4+d5 e4+c5 | x4 f#4+b4 - f#4+b4'],
        oboe: ['x4 v5 . . . | . . x2 d5 g5 | x4 e5 - - | . . x2 e5 g5 | x4 f5 - - | . . . | . . . | b5 - a5', 'x4 v5 . . . | . . . | . . x2 e5 a5 | x4 g5 - e5 | c5 - a4 | . . . | . . . | d#5 - f#5'],
        bass: 'x4 c3 - - | b2 - - | a2 - - | e3 - - | f2 - - | e2 - - | a2 - a2 | b2 - b2',
        harp: fig(M.B, 'x1 v5 1 . 2 . 3 . 4 . 5 . 6 .', 'c3'),
        anvil: 'x4 . . . | . . . | . . . | . . j, | . . . | . . . | . . . | . . j,',
        big: 'x4 . . . | b, . .',
      },
    },
    A3: {
      bars: 8,
      parts: {
        brass: ['x4 v8 b4 e4 - | a4 f#4 - | g4 - e4 | - - . | v9 a4 - x2 b4 c5 | x4 c5 - a4 | f#4 - x2 a4 f#4 | x4 e4 - -', 'x4 v8 b4 e4 - | a4 f#4 - | g4 - e4 | - - . | v9 a4 - x2 b4 c5 | x4 a4 - f4 | f#4 - x2 a4 b4 | x4 b4 - -'],
        alto: 'x4 v6 g4 b3 - | d4 d4 - | e4 - c4 | b3 - - | e4 - e4 | f4 - f4 | d#4 - d#4 | b3 - -',
        choir: 'x4 v5 b3 - - | a3 - - | c4 - - | b3 - - | c4 - e4 | c4 - a3 | b3 - d#4 | g#3+e4 - -',
        oboe: ['x4 v6 e5 - g5 | f#5 - d5 | e5 - g5 | b5 - g5 | e5 - a5 | v7 c6 - a5 | a5 - x2 f#5 d#5 | x4 e5 - g#5', 'x4 v6 g5 - b5 | a5 - f#5 | g5 - c6 | b5 - e5 | c6 - a5 | v7 f5 - c5 | d#5 - x2 f#5 a5 | x4 g#5 - e5'],
        bass: 'x4 g3 - - | f#3 - - | e3 - - | d3 - - | c3 - - | f2 - - | b2 - b2 | e2 - -',
        harp: fig(M.A3, 'x1 v5 1 . 3 . 4 . 5 . 4 . 3 .', 'e3'),
        anvil: 'x4 . . j',
        big: 'x4 b . . | b, . x2 b, b,',
      },
    },
  },
  form: { intro: ['I'], loop: ['A', 'A2', 'B', 'A3'] },
  rest: { after: 2, gap: [10, 20] },
};

export const TOWNS_NORTH: Piece[] = [frostwick, sunwell, reedbank, emberstead];
