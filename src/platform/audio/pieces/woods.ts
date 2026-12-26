// The woods around Leafhollow: dark lanes that open into round glades. 6/8, B dorian, a flute over a harp.
//
// What to listen for:
//  A     the flute's tune, which climbs through the leaves and comes back down to where it began.
//  B     lower, in the reed: Oswin's careful sentence three times, each time a little higher, and never finished.
//  C     a glade. The drum stops, the light turns to D, and the dog's two barks and tumble come out of the marimba.
//  D     back under the trees: the hero's motif in slow steps, in minor, as if someone else were walking in his tracks.
//  E, A3 the way out, and the tune again with a second flute above it.
//
// This is also the worked example of README.md: it uses most of what the format can do.

import type { Piece } from '../format';
import { fig, harmony, pads } from '../helpers';

const CH = {
  I: 'Bm | E | Bm | E',
  A: 'Bm | F#m7 | E | Bm | D | A | E/G# | Bm',
  A2: 'Bm | D | E | F#m | D | E | F#m7 | Bm',
  B: 'F#m | E | Bm | A | D | E | A/C# | F#m',
  C: 'D | D | E/D | E/D | D | A/C# | Bm7 | E',
  D: 'Bm | D | Bsus2 | G#m7b5 | F#m | E | A | F#m7',
  E: 'E | F#m7 | E/G# | F#m7',
  Z: 'Bm | E | Bm | Bm',
};

// The tune. A count is an eighth ("x2" = two sixteenth steps), six to the bar.
const TUNE = `x2 v7 f#5! - - b4 - d5 | c#5 - b4, f#4 - - | v6>8/4 g#4 - b4 e5% - d5 | c#5/b4 - - - - .
  | d5 - e5 f#5 - g#5 | v8 a5! - g#5, e5 - c#5 | v7 e5% - d5 b4 - g#4 | v6 b4 - - - - .`;
const TUNE_AGAIN = `x2 v7 f#5! - - b4 - d5 | c#5 - x1 b4 a4 x2 f#4 - . | v6>8/4 g#4 - b4 x1 e5 f#5 e5 - x2 d5 | b4 - - ~c#5 ~b4 .
  | d5 - e5 f#5% - g#5 | v8 a5! - x1 g#5 f#5 x2 e5 - c#5 | v7 e5 - d5, b4% - g#4 | v6 b4 - - - - .`;
const ANSWER = `x2 v7 f#5! - - b4 - d5 | f#5 - g#5 a5% - - | v8 b5! - a5 g#5 - e5 | v7 f#5 - - c#5 - .
  | v6>8/2 d5 - f#5 a5 - f#5 | b5! - g#5 e5% - g#5 | v7 a5 - f#5 e5 - c#5 | v6 d5 - c#5, b4 - .`;
const RETURN = `x2 v8 f#5! - - b5 - a5 | a5 - f#5 c#5% - - | v7>9/2 e5 - g#5 b5 - g#5 | f#5 - - d5 - .
  | v8 d5 - e5 f#5 - g#5 | v9 a5 - b5 c#6! - a5 | v8 b5 - g#5 e5% - g#5 | v7 f#5 - - b4 - .`;

export const woods: Piece = {
  id: 'woods',
  role: 'region',
  metre: '6/8',
  bpm: 72, // dotted quarters
  beat: 6,
  bar: 12,
  key: 'b',
  mode: 'dorian',
  v: 1,
  echo: { beats: 1, fb: 0.3, tone: 2200, wide: true },

  parts: {
    // Always there: these alone are the calm wood.
    flute: { inst: 'flute', v: 1, pan: -0.12, echo: 0.35 },
    reed: { inst: 'reed', v: 0.85, pan: 0.15, echo: 0.25 },
    harp: { inst: 'harp', v: 0.62, pan: 0.38, echo: 0.3 },
    glade: { inst: 'marimba', v: 0.85, pan: -0.3, echo: 0.3 },
    air: { inst: 'pad', v: 0.9, layer: '!danger' }, // makes room for the tremolo
    low: { inst: 'bass', v: 0.75, layer: 'calm' },
    // Walking: the drum, a bass that steps, a wooden pattern, leaves underfoot.
    step: { inst: 'pluckbass', v: 0.9, layer: 'full' },
    wood: { inst: 'marimba', v: 0.42, pan: -0.42, layer: 'full' },
    hand: { inst: 'drums', v: 0.85, layer: 'full' },
    leaves: { inst: 'drums', v: 0.55, pan: 0.3, layer: 'full' },
    second: { inst: 'whistle', v: 0.5, pan: 0.32, echo: 0.3, layer: 'full' },
    // Something has seen you.
    teeth: { inst: 'tremolo', v: 0.85, pan: 0.2, layer: 'danger' },
    deep: { inst: 'drums', v: 0.8, layer: 'danger' },
    horn: { inst: 'stab', v: 0.6, pan: -0.2, echo: 0.2, layer: 'danger' },
  },

  sections: {
    I: {
      bars: 4,
      parts: {
        harp: fig(CH.I, 'x2 v5 1 3 5 4 5 3', 'b2'),
        air: pads(CH.I, 12, 'f#3', 'f#4'),
        low: fig(CH.I, 'x2 0 - - - - -', 'e3'),
        step: `${fig('Bm | E', 'x2 v5 0 - - - - -', 'e3')} | ${fig('Bm | E', 'x2 v6 0 - . 0, - 1', 'e3')}`,
        hand: 'x2 v5>7/4 f . . f, . . | f . g, f, . . | f . g, f, . g, | f . g f, g g',
        teeth: fig(CH.I, 'x1 1! 1, 1, 1 1, 1, 1! 1, 1, 1 3 1', 'b2'),
        deep: 'x2 b . . b, . .',
      },
      auto: [{ part: 'air', what: 'vol', at: [[0, 0.2], [4, 1]] }],
    },
    A: {
      bars: 8,
      parts: {
        flute: [TUNE, TUNE_AGAIN],
        harp: [fig(CH.A, 'x2 v6 1 3 5 4 5 3', 'b2'), fig(CH.A, 'x2 v6 1 3 4 5 4 3 | x2 v6 1 3 5 x1 4 5 x2 4 3', 'b2')],
        air: pads(CH.A, 12, 'f#3', 'f#4'),
        low: fig(CH.A, 'x2 0 - - - - - | x2 0 - - - 1, -', 'e3'),
        step: [fig(CH.A, 'x2 0! - . 0, - 1 | x2 0! - . 0 1, .', 'e3'), fig(CH.A, "x2 0! - 0' . 1, - | x2 0! - . 0 - 1", 'e3')],
        wood: fig(CH.A, "x2 . 3' 2, . 3' . | x2 . 3' 2, 4' . 3,", 'b3'),
        hand: 'x2 f! . g, f . g | f! . g, f g% g',
        leaves: 'x2 x, x, x x, x, x',
        teeth: fig(CH.A, 'x1 1! 1, 1, 1 1, 1, 1! 1, 1, 1 3 1 | x1 1! 1, 1, 1 1, 1, 1! 1, 2 1, 3 1', 'b2'),
        deep: 'x2 b! . b, b . b | b! . b, b b, e,',
        horn: fig(CH.A, 'x2 . . . . . . | x2 . . . . 1+2 1+3!', 'b3'),
      },
      fills: { hand: ['x2 f! . g f x1 g, g g g, x2', "x1 f! . . g . . f . g, g g g", 'x2 f! g, g, f! . f'] },
    },
    A2: {
      like: 'A',
      bars: 8,
      parts: {
        flute: ANSWER,
        // The second flute holds one line against the tune and moves when the tune rests.
        second: `x2 v6 . . . . . . | d5 - - f#5 - - | e5 - - b4 - - | . . . a5 - g#5 | f#5 - - - - - | e5 - - b4 - - | c#5 - - a4 - - | f#4 - - - - .`,
        harp: [fig(CH.A2, 'x2 v6 1 3 5 6 5 3', 'b2'), fig(CH.A2, 'x2 v6 1 5 3 4 5 6', 'b2')],
        air: pads(CH.A2, 12, 'f#3', 'f#4'),
        low: fig(CH.A2, 'x2 0 - - - - -', 'e3'),
        step: fig(CH.A2, "x2 0! - . 0, - 1 | x2 0! - 0' . 1, -", 'e3'),
        wood: fig(CH.A2, "x2 . 3' 2, . 4' . | x2 . 4' 3, 2' . 3,", 'b3'),
        teeth: fig(CH.A2, 'x1 1! 1, 1, 1 1, 1, 1! 1, 1, 1 3 1 | x1 1! 1, 1, 1 1, 1, 1! 1, 2 1, 3 1', 'b2'),
        horn: fig(CH.A2, 'x2 . . . . . . | x2 . 1+3! . . . .', 'b3'),
      },
    },
    B: {
      bars: 8,
      key: 'f#',
      mode: 'minor',
      parts: {
        reed: [
          'x2 v6 f#4 - g#4 a4 - c#5 | b4 - - - - . | v7 b4 - c#5 d5 - f#5 | e5 - - - - . | v8 d5 - e5 f#5 - a5 | v7 g#5 - - e5 - b4 | v6 c#5 - d5, e5 - a4 | c#5 - - - - .',
          'x2 v6 f#4 - g#4 a4 - c#5/b4 | b4 - - - - . | v7 b4 - c#5 d5 - f#5/e5 | e5 - - - - . | v8 d5 - e5 f#5% - a5 | v7 g#5 - x1 f#5 g#5 x2 e5 - b4 | v6 c#5 - e5, a4 - e4 | f#4 - - - - .',
        ],
        // Between the reed's phrases the flute answers from further off.
        flute: [
          'x2 v4 . . . . . . | . . . e5 - f#5 | . . . . . . | . . . c#5 - e5 | . . . . . . | . . . . . . | . . . . . . | . . . f#5 - a5',
          'x2 v4 . . . . . . | . . . g#5 - f#5 | . . . . . . | . . . e5 - c#5 | . . . . . . | . . . . . . | . . . . . . | . . . a5 - f#5',
        ],
        harp: fig(CH.B, 'x2 v5 1 . 5 4 . 3 | x2 v5 1 3 5 6 . 5', 'c#3'),
        air: pads(CH.B, 12, 'e3', 'f#4'),
        low: fig(CH.B, 'x2 0 - - - - -', 'e3'),
        step: fig(CH.B, "x2 0! - - 0, - . | x2 0! - . 1, . 0'", 'e3'),
        wood: fig(CH.B, "x2 v6 1' . . 2' . 3, | x2 v6 . . 3' . 2, .", 'f#3'),
        hand: 'x2 f . . f, . g, | f . . g, . .',
        leaves: 'x2 . . x . . x',
        teeth: fig(CH.B, 'x1 1! . 1, 1 . 1, 1! . 1, 1 2 3 | x1 1! . 1, 1 . 1, 1! . 3 2 . 1', 'b2'),
        deep: 'x2 b! . . b . b, | b! . b, . b .',
        horn: fig(CH.B, 'x2 . . . . . . | x2 1+3! - . . . .', 'b3'),
      },
      fills: { hand: ['x2 f . g, f . g', 'x2 f . . g g, g'] },
    },
    C: {
      bars: 8,
      key: 'd',
      mode: 'lydian',
      parts: {
        glade: [
          "x2 v7 a4' a4', . d5 - b4 | a4 - f#4 . . . | v6 b4' b4', . e5 - c#5 | b4 - g#4 . . . | v5 f#4' f#4', . a4 . f#4 | e4 . . a4' a4', . | d5 . b4 f#4 . . | g#4 . b4 e5 . .",
          "x2 v7 a4' a4', . d5 - b4 | a4 - f#4 . f#4' f#4', | v6 b4' b4', . e5 - c#5 | b4 - g#4 . . . | v5 a4' a4', . d5 - b4 | a4 - e4 . . . | f#4' f#4', . b4 - d5 | b4 - . g#4 . .",
        ],
        flute: 'x2 v5 . . . . . . | . . . . . . | . . . . . . | . . . . . . | v5>7/2 f#5 - - a5 - - | c#6% - - a5 - e5 | v6 b5 - - f#5 - - | e5 - - - - .',
        harp: ['x1 v5 . . d5 f#5 a5 . . . . . . . | . . . . . . d5 f#5 a5 . . . | . . b4 e5 g#5 . . . . . . . | . . . . . . b4 e5 g#5 . . . | x2 d4 . a4 . f#4 . | c#4 . a4 . e4 . | b3 . f#4 . d4 . | e4 . b4 . g#4 .',
          'x1 v5 . . . . . . f#5 d5 a4 . . . | . . a4 d5 f#5 . . . . . . . | . . . . . . g#5 e5 b4 . . . | . . b4 e5 g#5 . . . . . . . | x2 d4 . f#4 . a4 . | c#4 . e4 . a4 . | b3 . d4 . f#4 . | e4 . g#4 . b4 .'],
        air: pads(CH.C, 12, 'f#3', 'g#4'),
        low: 'x2 d3 - - - - - | - - - - - - | d3 - - - - - | - - - - - - | d3 - - - - - | c#3 - - - - - | b2 - - - - - | e2 - - - - -',
        step: 'x2 v5 d3 - - - - - | - - - - - - | d3 - - - - - | - - - - - - | v6 d3 - - . . a2 | c#3 - - . . a2 | b2 - - . . f#2 | e2 - - e3 - .',
        // The drum has stopped. It only taps at the end, to say that the path goes on.
        hand: 'x2 . . . . . . | . . . . . . | . . . . . . | . . . . . . | . . . . . . | . . . . . . | v5>7/2 f . . f, . . | f . g, f g g',
        leaves: 'x2 . . . . . x,% ',
        teeth: fig(CH.C, 'x1 1! 1, 1, 1 1, 1, 1! 1, 1, 1 3 1', 'b2'),
        deep: 'x2 b . . b, . b,',
      },
    },
    D: {
      bars: 8,
      parts: {
        reed: ['x2 v6 b4 - - f#4 - - | d4 - - f#4 - - | v7 b4 - - c#5 - - | d5 - - - - . | v7 c#5 - - a4 - - | b4 - - g#4 - - | a4 - - c#5% - - | f#4 - - - - .',
          'x2 v6 b4 - - f#4 - - | d4 - - f#4 - - | v7 b4 - - c#5 - - | d5 - - - - . | v7 c#5 - e5 a4 - - | b4 - d5 g#4 - - | a4 - b4 c#5 - e5 | c#5 - - - - .'],
        harp: fig(CH.D, 'x1 v5 1 3 4, 5 4, 3 1 3 4, 5 4, 3 | x1 v5 1 3 5, 6 5, 3 1 3 5, 6 5, 3', 'b2'),
        air: pads(CH.D, 12, 'e3', 'f#4'),
        low: fig(CH.D, 'x2 0 - - - - -', 'e3'),
        // Three against two: the bass walks in 3/4 under the 6/8.
        step: fig(CH.D, "x2 0! - 0' - 1, - | x2 0! - 1, - 0' -", 'e3'),
        wood: fig(CH.D, "x2 v5 . 3' . 3' . 3' | x2 v5 . 4' . 4' . 3'", 'f#3'),
        hand: 'x2 v7 f! . g, . g . | f! . g, . f, .',
        leaves: 'x2 x . x, . x, .',
        teeth: fig(CH.D, 'x1 1! 1, 1 1, 1! 1, 1 1, 1! 1, 3 1 | x1 1! 1, 1 1, 1! 1, 3 1, 2! 1, 1 1', 'b2'),
        deep: 'x2 b! . b . b . | b! . b, . e, .',
        horn: fig(CH.D, 'x2 . . . . . . | x2 . . . . 1+3! -', 'b3'),
      },
      auto: [{ part: 'air', what: 'cut', at: [[0, 700], [4, 1600], [8, 900]] }],
      fills: { hand: ['x2 f! . g . f x1 g, g', 'x1 f! . g, . f . g, . f g g, g'] },
    },
    E: {
      bars: 4,
      parts: {
        flute: 'x2 v5>8/4 e5 - - g#5 - - | a5 - - e5 - - | b5 - - g#5 - - | a5 - g#5 f#5 - c#5',
        second: 'x2 v4>7/4 b4 - - - - - | c#5 - - - - - | e5 - - - - - | c#5 - - - - -',
        harp: fig(CH.E, 'x1 v5 1 3 4 5 6 5 4 3 4 5 6 7', 'b2'),
        air: pads(CH.E, 12, 'f#3', 'g#4'),
        low: fig(CH.E, 'x2 0 - - - - -', 'e3'),
        step: fig(CH.E, "x2 0! - . 0, . 0' | x2 0! - . 1 . 0'", 'e3'),
        hand: 'x2 v5>8/4 f . g, f, . g, | f . g, f, g, g, | f g, g, f g, g, | x1 f . g . g . f g, g g, g! g',
        leaves: 'x2 v5>8/4 x x, x, x x, x, | x x, x, x x, x, | x x, x, x x, x, | x x, x, x x, x,',
        teeth: fig(CH.E, 'x1 1! 1, 1, 1 1, 1, 1! 1, 1, 1 3 1', 'b2'),
        deep: 'x2 v5>8/4 b . b b . b | b . b b . b | b . b b . b | b b, b b b, b',
      },
      auto: [{ part: 'air', what: 'vol', at: [[0, 0.7], [4, 1.35]] }],
    },
    A3: {
      like: 'A',
      bars: 8,
      parts: {
        flute: RETURN,
        second: harmony('x2 v6 . . . . . . | a5 - f#5 c#5 - - | e5 - g#5 b5 - g#5 | f#5 - - d5 - . | . . . . . . | a5 - b5 c#6 - a5 | b5 - g#5 e5 - g#5 | . . . . . .', 'b', 'dorian', -2),
        harp: fig(CH.A, 'x1 v6 1 . 3 . 5 6 4 . 5 . 3 . | x1 v6 1 . 3 4 5 . 6 5 4 . 3 .', 'b2'),
        wood: fig(CH.A, "x2 . 3' 2, 4' 3' . | x2 . 3' 4, 5' . 3,", 'b3'),
      },
    },
    // Breathing out. The tune is only remembered.
    T: {
      bars: 4,
      like: 'I',
      parts: {
        flute: ['x2 v5 . . . f#5 - d5 | b4 - - - - . | v4 . . . c#5 - b4 | g#4 - - - - .', 'x2 v5 . . . d5 - c#5 | b4 - - - - . | v4 . . . f#5% - d5 | e5 - - - - .'],
        step: fig(CH.I, 'x2 v6 0 - . 0, - 1', 'e3'),
        hand: 'x2 v6 f . g, f, . . | f . g, f, . g,',
      },
      auto: [],
    },
    // The very end, before the birds have the wood to themselves for a while.
    Z: {
      bars: 4,
      parts: {
        flute: 'x2 v5 . . . f#5 - d5 | b4 - - - - - | - - - - - - | - . . . . .',
        harp: fig(CH.Z, 'x2 v5>3/4 1 3 5 4 5 3 | x2 1 3 5 4 . . | x2 1 . 3 . 5 . | x2 4 - - - - -', 'b2'),
        air: pads(CH.Z, 12, 'f#3', 'f#4'),
        low: fig(CH.Z, 'x2 0 - - - - -', 'e3'),
        step: 'x2 v5 b2 - - - - - | e2 - - - - - | b2 - - - - - | - - - - - .',
      },
      auto: [{ part: 'air', what: 'vol', at: [[0, 1], [2, 1], [4, 0]] }],
    },
  },

  form: { intro: ['I'], loop: ['A', 'B', 'A2', 'C', 'D', 'E', 'A3', 'T'] },
  forms: { tail: { loop: ['Z'] } },
  rest: { after: 2, gap: [14, 26] },
};
