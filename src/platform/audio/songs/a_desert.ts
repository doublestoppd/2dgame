// The desert: a lute in seven, 2+2+3, on the dark scale of E with its low second step and high third.
//
// Its trait: three dry knocks on one note and a turn, as if at a door nobody opens.
//  A   the lute's tune; the oboe answers in the last beats of each half.    B  the oboe's own long line, over A minor.
//  C   only a drone. The oboe tries the lake's motif, first with a flat ninth, then, a fourth higher, clear: a dream of water.
//  D   the caravan at its fullest: oboe on top, the lute hurrying underneath.

import type { Piece } from '../format';
import { fig } from '../helpers';
import { low } from './a_tools';

const CH = {
  I: 'E5 | E5 | F | E',
  A: 'E | F | E | Dm | E | F | G | E',
  B: 'Am | G | F | E | Am | Dm | F | E',
  C: 'E5 | E5 | E5 | E5 | A5 | A5 | G | E5',
  D: 'Dm | Am | G | C | Dm | Am | F | E',
  B2: 'Am | C | Dm | E | F | G | Dm | E',
};
const KNOCK = `x2 v7 b4' b4' b4' c5 b4 a4 g#4 | a4 - c5 - f5! - - | e5 - d5 c5 b4 - g#4 | a4 - - - . . . | v8 b4' b4' b4' c5 e5 - d5 | c5 - f5 - a5! - f5 | v7 b5! - g5 - f5 d5 b4 | e5 - - - . . .`;
const KNOCK2 = `x2 v7 b4' b4' b4' x1 c5 d5 x2 b4 a4 g#4 | a4 - c5 - f5! - x1 e5 f5 | x2 e5 - d5 c5 b4 x1 c5 b4 x2 g#4 | a4 - - - . . . | v8 b4' b4' b4' c5 e5 - x1 f5 e5 | x2 c5 - f5 - a5! - c6 | v7 b5! - x1 a5 g5 x2 g5 f5 d5 b4 | g#4 - e5 - . . .`;
const HAND = 'x2 f! . g . f g, . | x2 f! . g g, f . g,';
const RUN = 'x1 1! 1, 1 1, 3 1, 1! 1, 1 3 1, 1! 3, 1,';

export const desert: Piece = {
  id: 'desert',
  role: 'region',
  metre: '7/8 (2+2+3)',
  bpm: 216, // eighths
  beat: 2,
  bar: 14,
  strong: [0, 4, 8],
  key: 'e',
  mode: 'spanish',
  v: 0.88,
  echo: { beats: 3, fb: 0.26, tone: 2000, wide: true },
  parts: {
    lute: { inst: 'lute', v: 1.15, pan: -0.1, echo: 0.22 },
    oboe: { inst: 'oboe', v: 0.75, pan: 0.18, echo: 0.35 },
    air: { inst: { of: 'drone', cut: 900 }, v: 0.8, layer: '!danger' },
    sand: { inst: 'drums', v: 0.42, pan: 0.34 },
    root: { inst: 'bass', v: 0.45, layer: 'calm' },
    step: { inst: 'pluckbass', v: 1.1, layer: 'full' },
    hand: { inst: 'drums', v: 1.05, layer: 'full' },
    pluck: { inst: 'pizz', v: 0.55, pan: 0.4, echo: 0.15, layer: 'full' },
    run: { inst: 'lute', v: 0.6, pan: -0.36, layer: 'danger' },
    deep: { inst: 'drums', v: 0.7, layer: 'danger' },
    horn: { inst: 'stab', v: 0.55, pan: 0.2, echo: 0.15, layer: 'danger' },
  },
  sections: {
    I: {
      bars: 4,
      parts: {
        air: 'x14 v5 e3+b3 | e3+b3 | f3+c4 | e3+b3',
        lute: "x2 v4 . . . . . . . | v5 b4' b4' b4' . . . . | . . . . c5 a4 f4 | v6 b4' b4' b4' . g#4 a4 b4",
        sand: 'x2 v5>7/4 x . x, . x x, .',
        root: 'x14 v5 e2 | e2 | f2 | e2',
        step: 'x2 v5 e2 - - - . . . | e2 - - - e2, . . | f2 - - - c3 - . | e2 - e3, . b2 - .',
        hand: 'x2 v4>7/4 f . . . . . . | f . . . f . . | f . g, . f . . | f . g . f g g',
        run: fig(CH.I, RUN, 'e3'),
        deep: 'x2 e! . . . b, . .',
      },
    },
    A: {
      bars: 8,
      parts: {
        lute: [KNOCK, KNOCK2],
        oboe: ['x2 v6 . . . . . . . | . . . . . . . | . . . . . . . | . . d5 - f5 e5 d5 | e5 - - - . . . | . . . . . . . | . . . . . . . | . . b4 - g#4 a4 b4', 'x2 v6 . . . . . . . | . . . . . . . | . . . . . . . | . . f5 - a5 - f5 | g#5 - - - . . . | . . . . . . . | . . . . . . . | . . . . b5 a5 g#5'],
        air: 'x14 v5 e3+b3 | f3+c4 | e3+b3 | d3+a3 | e3+b3 | f3+c4 | g3+d4 | e3+b3',
        sand: 'x2 x, . x . x, x . | x, . x x, . x x,',
        root: low(CH.A, 'x2 v6 1 - - - - - - | x2 1 - - - 3, - -', 'd2'),
        step: low(CH.A, "x2 1! - 1' . 3 - 1' | x2 1! - 3 - 1' 3 4", 'd2'),
        hand: HAND,
        pluck: fig(CH.A, "x2 v7 2+3! 2+3' 2+3' . . . . | x2 . . . . 3' . 4' | x2 . . 3' . 4' . . | x2 . . . . 3' 4' 5'", 'e3'),
        run: fig(CH.A, RUN, 'e3'),
        deep: 'x2 e! . b, . e . b, | e! . b, . e b, .',
        horn: fig(CH.A, "x2 . . . . . . . | x2 . . . . 1+3! - 1+3'", 'b2'),
      },
      fills: { hand: ["x1 f! . g, . g . f . g, g f g g! .", 'x2 f! g f g f! g, g'] },
    },
    B: {
      bars: 8,
      key: 'a',
      mode: 'minor',
      parts: {
        oboe: ['x2 v7 e5! - - - a5 - g5 | g5 - d5 - b4 - - | c5 - - - f5 - e5 | e5 - b4 - g#4 - . | v8 a4 - c5 - e5 - a5 | a5! - f5 - d5 - e5 | f5 - - e5 c5 - a4 | v6 b4 - - - . . .', 'x2 v7 e5! - - - a5 - b5 | b5 - g5 - d5 - - | f5 - - - c5 - d5 | e5 - g#4 - b4 - . | v8 c5 - e5 - a5 - c6 | a5! - f5 - d5 - f5 | a5 - - f5 c5 - f5 | v6 e5 - - - . . .'],
        lute: fig(CH.B, 'x2 v5 1 . 3 5 4 . 3 | x2 1 3 5 . 6 5 3', 'e3'),
        air: 'x14 v5 a3+e4 | g3+d4 | f3+c4 | e3+b3 | a3+e4 | d3+a3 | f3+c4 | e3+b3',
        sand: 'x2 . . x . . x x, | . . x . x . x,',
        root: low(CH.B, 'x2 v6 1 - - - - - - | x2 1 - - - 3, - -', 'd2'),
        step: low(CH.B, "x2 1! - . 1 3 - . | x2 1! - 1' . 3 4 3", 'd2'),
        hand: 'x2 f . . g f . g, | f . g, . f g .',
        pluck: fig(CH.B, "x2 v6 . . 4' . . 5' . | x2 . . 4' . 3' . 5'", 'e3'),
        run: fig(CH.B, RUN, 'e3'),
        deep: 'x2 e! . . b, e . .',
        horn: fig(CH.B, "x2 1+3! - . . . . . | x2 . . . . . . .", 'b2'),
      },
      fills: { hand: ['x2 f . g g f g g'] },
    },
    // Noon. Nothing moves; the air does.
    C: {
      bars: 8,
      parts: {
        oboe: ['x2 v6 e4 - b4 f5 e5 - - | b4 - - - . . . | e4 - b4 f5 e5 - d5 | b4 - - - - . . | v7>8/2 a4 - e5 b5 a5 - - | e5 - - - g5 - e5 | v7 d5 - - e5 d5 - b4 | v5 b4 - - - - - .', 'x2 v6 e4 - b4 f5 e5 - - | g#5 - e5 - b4 - . | e4 - b4 f5 e5 - f5 | g#5 - - - - . . | v7>8/2 a4 - e5 b5 a5 - - | c6 - - b5 a5 - e5 | v7 g5 - - a5 g5 - d5 | v5 e5 - - - - - .'],
        air: 'x14 v6 e3+b3 | e3+b3 | e3+b3 | e3+b3 | a3+e4 | a3+e4 | g3+d4 | e3+b3',
        root: 'x14 v5 e2 | e2 | e2 | e2 | a2 | a2 | g2 | e2',
        step: 'x14 v5 e2 | e2 | e2 | e2 | a2 | a2 | g2 | e2',
        sand: 'x2 v5 . . . . x . . | . . . . . . .',
        hand: 'x2 . . . . . . . | . . . . . . . | . . . . . . . | . . . . . . . | . . . . . . . | . . . . . . . | v4>7/2 f . . . f . . | f . g, . f g g',
        lute: "x2 v4 . . . . . . . | . . . . b4' b4' b4' | . . . . . . . | . . . . . . . | . . . . . . . | . . . . . . . | . . . . . . . | v5 . . . . b4' b4' b4'",
        run: fig('E5 | E5 | E5 | E5 | A5 | A5 | G | E5', RUN.replace(/3/g, '2'), 'e3'),
        deep: 'x2 e . . . b, . .',
      },
    },
    A2: {
      like: 'A',
      bars: 8,
      parts: {
        lute: [KNOCK2, KNOCK],
        oboe: 'x2 v6 . . . . . . . | . . . . . . . | g#5 - e5 - b4 - - | d5 - f5 - a5 g5 f5 | . . . . . . . | . . . . . . . | d6! - b5 - g5 - - | g#5 - e5 - b4 - -',
        pluck: fig(CH.A, "x1 v6 . . 3 . 4 . 3 . 5 . 4 . 3 . | x1 . . 4 . 3 . 5 . 4 . 3 . 4 5", 'e3'),
      },
    },
    D: {
      bars: 8,
      key: 'a',
      mode: 'minor',
      parts: {
        oboe: 'x2 v8 d5! - f5 - a5 - - | a5 - e5 - c5 - d5 | b5! - - a5 g5 - d5 | e5 - - - g5 - - | v9 f5 - a5 - d6! - c6 | c6 - a5 - e5 - g5 | v8 a5 - f5 - c5 - d5 | e5 - - - . . .',
        lute: ['x1 v6 d4 f4 a4 f4 d4 f4 a4 d5 a4 f4 d4 f4 a4 f4 | a3 c4 e4 c4 a3 c4 e4 a4 e4 c4 a3 c4 e4 c4 | g3 b3 d4 b3 g3 b3 d4 g4 d4 b3 g3 b3 d4 b3 | c4 e4 g4 e4 c4 e4 g4 c5 g4 e4 c4 e4 g4 e4 | d4 f4 a4 d5 a4 f4 d4 f4 a4 d5 a4 f4 d4 f4 | a3 c4 e4 a4 e4 c4 a3 c4 e4 a4 e4 c4 a3 c4 | f3 a3 c4 f4 c4 a3 f3 a3 c4 f4 c4 a3 f3 a3 | x2 v8 . . . . b4+e5! b4 b4', "x1 v6 d4 a4 f4 a4 d4 a4 f4 a4 d5 a4 f4 a4 d4 f4 | a3 e4 c4 e4 a3 e4 c4 e4 a4 e4 c4 e4 a3 c4 | g3 d4 b3 d4 g3 d4 b3 d4 g4 d4 b3 d4 g3 b3 | c4 g4 e4 g4 c4 g4 e4 g4 c5 g4 e4 g4 c4 e4 | d4 a4 f4 a4 d4 a4 f4 a4 d5 a4 f4 a4 d4 f4 | a3 e4 c4 e4 a3 e4 c4 e4 a4 e4 c4 e4 a3 c4 | f3 c4 a3 c4 f3 c4 a3 c4 f4 c4 a3 c4 f3 a3 | x2 v8 . . . . g#4 a4 b4"],
        air: 'x14 v5 d3+a3 | a3+e4 | g3+d4 | c3+g3 | d3+a3 | a3+e4 | f3+c4 | e3+b3',
        sand: 'x1 x . x, x x . x, . x . x, x x, .',
        root: low(CH.D, 'x2 v7 1 - - - 3, - -', 'd2'),
        step: low(CH.D, "x2 1! - 3 - 4 - 3 | x2 1! - 1' 3 4 3 1'", 'd2'),
        hand: 'x2 f! . g g, f . g | f! g, g . f g g,',
        pluck: fig(CH.D, "x2 v6 . . 4' . . 6' 5' | x2 . . 5' . 4' . 6'", 'e3'),
        run: fig(CH.D, RUN, 'e3'),
        deep: 'x2 e! . b, . e . b, | e! . b, . e b b,',
        horn: fig(CH.D, "x2 1+3! - . . . . 1+3' | x2 . . . . 1+3! - .", 'b2'),
      },
      fills: { hand: ['x1 f! . g . g g f . g, g f g g! g'] },
    },
    // Evening: the long line comes back with other chords under it.
    B2: {
      like: 'B',
      bars: 8,
      parts: {
        oboe: ['x2 v7 e5! - - d5 e5 a5 - | g5 - - e5 c5 - - | d5 - - c5 d5 f5 - | e5 - b4 - . . . | v8 a4 - c5 - f5 - a5 | b5! - - a5 g5 d5 - | v6 f5 - - e5 d5 - a4 | b4 - - - . . .', 'x2 v7 a5! - - g5 a5 c6 - | g5 - - e5 g5 - - | a5 - - g5 f5 d5 - | e5 - g#5 - . . . | v8 c6! - a5 - f5 - a5 | b5 - - a5 g5 f5 - | v6 f5 - - d5 a4 - d5 | e5 - - - . . .'],
        lute: fig(CH.B2, 'x2 v5 1 3 5 . 4 . 3 | x2 1 . 3 5 6 . 5', 'e3'),
        air: 'x14 v5 a3+e4 | c3+g3 | d3+a3 | e3+b3 | f3+c4 | g3+d4 | d3+a3 | e3+b3',
        root: low(CH.B2, 'x2 v6 1 - - - 3, - -', 'd2'),
        step: low(CH.B2, "x2 1! - . 1 3 - 4' | x2 1! - 3 . 4 3 1'", 'd2'),
        pluck: fig(CH.B2, "x2 v6 . . 4' . . 5' . | x2 . . 4' . 3' . 5'", 'e3'),
        run: fig(CH.B2, RUN, 'e3'),
        horn: fig(CH.B2, "x2 1+3! - . . . . . | x2 . . . . . . .", 'b2'),
      },
    },
    Z: {
      bars: 6,
      parts: {
        lute: "x2 v5 b4' b4' b4' . . . . | . . . . . . . | v4 b4' b4' b4' . . . . | . . . . . . . | v3 e4 . b4 . e5 - - | - - - - - - -",
        oboe: 'x2 v4 . . . . . . . | . . . c5 b4 a4 g#4 | - - - - . . . | . . . . . . . | . . . . . . . | . . . . . . .',
        air: 'x14 v5 e3+b3 | e3+b3 | e3+b3 | e3+b3 | e3+b3 | -',
        root: 'x14 v5 e2 | e2 | e2 | e2 | e2 | -',
        step: 'x14 v5 e2 | e2 | e2 | e2 | e2 | -',
        sand: 'x2 v5 x . x, . x . . | . . x, . . . . | x . . . x, . . | . . . . . . . | x, . . . . . . | . . . . . . .',
      },
    },
  },
  form: { intro: ['I'], loop: ['A', 'B', 'A2', 'C', 'D', 'B2'] },
  forms: { tail: { loop: ['Z'] } },
  rest: { after: 2, gap: [14, 26] },
};
