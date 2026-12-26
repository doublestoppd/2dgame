// The lake and its shores: a boat that lifts and settles. 3/4, F lydian, a harp with a glass edge.
//
//  A   the lake's motif is the tune itself: two open leaps up, and the water lets it down again; then once more, higher.
//  B   the far shore. A choir too far off to have words, bells in its pauses, and one chord (E flat) from another weather.
//  C   only the harp. If you are quiet, a few voices sing eight slow bars of something else entirely (the veil motif).
//  A2  the first tune with ripples in sixteenths and a whistle for the light on the water.

import type { Piece } from '../format';
import { fig, pads } from '../helpers';
import { low } from './a_tools';

const CH = {
  I: 'F | G/F | F | G/F',
  A: 'F | G/F | F | C/E | Am | G/B | C | F | F | G/F | Am | Em | Dm | G/B | C | F',
  B: 'Dm | Am | Bb | F | Gm | Dm | Eb | C | Dm | A/C# | Bb | F/A | Gm | C | Dm | G',
  C: 'F | F/A | Em | Dm | Dm7 | Bb | G/B | C',
  Z: 'F | G/F | F | F',
};
// The ninth is reached before the bar line and hangs over it; the boat comes down only in the third beat after.
const TUNE = `x4 v7 f4! c5 g5 | - - f5 | c5 - - | . x2 e5 d5 c5 b4 | x4 v8 a4! e5 b5 | - - g5 | v7 x2 e5 - d5 e5 c5 - | x4 a4 - .
  | f4! c5 g5 | - - f5 | e5 - - | . x2 b4 c5 d5 e5 | x4 v8 f5 - d5 | d5 - g5 | v6 x2 e5 d5 x4 c5 g4 | f4 - .`;
const TUNE2 = `x4 v7 f4! c5 g5 | - - x2 f5 e5 | x4 c5 - - | . x2 c5 d5 e5 g5 | x4 v8 a4! e5 b5 | - - x2 g5 d5 | v7 e5 - g5 e5 c5 - | x4 a4 - .
  | f4! c5 g5 | - - x2 a5 f5 | x4 e5 - - | . x2 e5 g5 e5 b4 | x4 v8 a4 - d5 | g5 - b5 | v6 x2 g5 e5 x4 d5 c5 | f4 - .`;
const RETURN = `x4 v8 f4! c5 g5 | - - f5 | c5 - x2 d5 e5 | g5 - e5 d5 c5 b4 | x4 v9 a4! e5 b5 | - - d6 | v8 c6! x2 b5 g5 e5 g5 | x4 a5 - f5
  | v8 f4! c5 g5 | - - f5 | e5 - x2 c5 e5 | b5 - g5 e5 d5 e5 | x4 f5 - a5 | v7 g5 - d5 | v6 x2 e5 d5 x4 c5 g4 | f4 - .`;
const ROCK = 'x2 v5 1 3 4 5 4 3 | x2 1 3 5 4 5 3';
const SAW = 'x1 1! 1, 1, 3 1, 1, 1 1, 3, 1 3, 1,';

export const lake: Piece = {
  id: 'lake',
  role: 'region',
  metre: '3/4',
  bpm: 92,
  beat: 4,
  bar: 12,
  key: 'f',
  mode: 'lydian',
  v: 0.98,
  echo: { beats: 1.5, fb: 0.34, tone: 2400, wide: true },
  parts: {
    harp: { inst: 'harp', v: 1.05, echo: 0.35 },
    sheen: { inst: 'glass', v: 0.42, pan: 0.12, echo: 0.4, layer: 'full' },
    water: { inst: 'harp', v: 0.5, pan: -0.32, echo: 0.3, layer: '!danger' },
    bell: { inst: 'bell', v: 0.5, pan: 0.36, echo: 0.45 },
    choir: { inst: 'choir', v: 0.85, pan: -0.1, echo: 0.4 },
    air: { inst: 'pad', v: 0.6, layer: '!danger' },
    keel: { inst: 'bass', v: 0.5, layer: 'calm' },
    oar: { inst: 'pluckbass', v: 1.1, layer: 'full' },
    brush: { inst: 'drums', v: 0.85, pan: 0.25, layer: 'full' },
    drip: { inst: 'marimba', v: 0.52, pan: 0.42, echo: 0.3, layer: 'full' },
    light: { inst: 'whistle', v: 0.55, pan: 0.3, echo: 0.4, layer: 'full' },
    deep: { inst: 'drums', v: 1.2, layer: 'danger' },
    saw: { inst: 'tremolo', v: 1.25, pan: 0.15, layer: 'danger' },
    under: { inst: 'strings', v: 0.6, pan: -0.25, layer: 'danger' },
  },
  sections: {
    I: {
      bars: 4,
      parts: {
        water: fig(CH.I, 'x2 v4 1 3 4 5 4 3 | x2 v5 1 3 4 6 5 3', 'f3'),
        air: pads(CH.I, 12, 'f3', 'g4'),
        keel: low(CH.I, 'x4 v5 1 - -', 'e2'),
        oar: low(CH.I, 'x4 v5 1 - - | x4 1 - 3,', 'e2'),
        bell: 'x4 v4 . . c6 | . . . | . . a5 | . b5 .',
        brush: 'x2 v4>6/4 . . r . . . | . . r . r, . | . . r . r, . | . . r . r r,',
        saw: fig(CH.I, SAW, 'f3'),
        under: pads(CH.I, 12, 'f3', 'f4', 2),
        deep: 'x4 b! . . | b . b,',
      },
      auto: [{ part: 'air', what: 'vol', at: [[0, 0.2], [4, 1]] }],
    },
    A: {
      bars: 16,
      parts: {
        harp: [TUNE, TUNE2],
        sheen: ['x4 v5 . c5 g5 | - - f5 | c5 - - | . . . | . e5 b5 | - - g5 | e5 - - | a4 - - | . c5 g5 | - - f5 | e5 - - | . . . | f5 - d5 | d5 - g5 | . . . | . . .', 'x4 v5 . c5 g5 | - - . | c5 - - | . . . | . e5 b5 | - - . | e5 - - | a4 - - | . c5 g5 | - - . | e5 - - | . . . | a4 - d5 | g5 - b5 | . . . | . . .'],
        water: [fig(CH.A, ROCK, 'c3'), fig(CH.A, 'x2 v5 1 3 5 6 5 4 | x2 1 4 3 5 4 3', 'c3')],
        bell: 'x4 v5 . . . | . . . | . . a5 | . . . | . . . | . . . | . . . | . x2 e6 - c6 - | x4 . . . | . . . | . . a5 | . . . | . . . | . . . | . . . | . x2 c6 - a5 -',
        air: pads(CH.A, 12, 'f3', 'g4'),
        keel: low(CH.A, 'x4 v6 1 - -', 'e2'),
        oar: [low(CH.A, "x4 1! - 3, | x4 1! - x2 3' 1,", 'e2'), low(CH.A, "x4 1! - 3, | x4 1! 3, 4", 'e2')],
        brush: 'x2 r, . r . r, . | r, . r . r r,',
        drip: fig(CH.A, "x1 v6 . . . . . . . . 7' 6' 5' 4' | x4 . . . | x1 . . . . 4' 5' 6' 7' . . . . | x4 . . .", 'f3'),
        saw: fig(CH.A, SAW, 'f3'),
        under: pads(CH.A, 12, 'e3', 'f4', 2),
        deep: 'x2 b! . . . b, . | b! . . b, b, .',
      },
      fills: { brush: ['x1 r, . r . r . r, r r, r r r,', 'x2 r . r, r r r,'] },
    },
    B: {
      bars: 16,
      key: 'f',
      mode: 'major',
      parts: {
        choir: ['x4 v7 f5! - e5 | c5 - a4 | d5 - f5 | c5 - - | bb4 - d5 | a4 - f4 | g4 - bb4 | c5 - . | v8 f5! - g5 | a5 - e5 | f5 - d5 | c5 - - | v7 bb4 - d5 | e5 - g5 | f5 - - | d5 - .', 'x4 v7 f5! - e5 | e5 - c5 | d5 - bb4 | a4 - - | bb4 - d5 | f5 - d5 | eb5 - g5 | e5 - . | v8 f5! - g5 | a5 - e5 | d5 - f5 | a5 - - | v7 g5 - d5 | e5 - c5 | d5 - - | b4 - .'],
        bell: ['x2 v6 . . . . . . | . . . . e6 c6 | . . . . . . | . . . . . . | . . . . . . | . . . . . . | . . . . . . | . . . . g5 c6 | . . . . . . | . . . . . . | . . . . . . | . . . . . . | . . . . . . | . . . . . . | . . . . a5 d6 | . . . . . .', 'x2 v6 . . . . . . | . . . . . . | . . . . . . | . . . . c6 f5 | . . . . . . | . . . . . . | . . . . . . | . . . . . . | . . . . . . | . . . . . . | . . . . . . | . . . . f5 c5 | . . . . . . | . . . . . . | . . . . . . | . . . . g5 d5'],
        water: fig(CH.B, 'x2 v6 1 3 5 4 5 3 | x2 1 3 4 5 6 5', 'c3'),
        air: pads(CH.B, 12, 'f3', 'g4'),
        keel: low(CH.B, 'x4 v6 1 - -', 'e2'),
        oar: low(CH.B, "x4 1! - 4' | x4 1! - 3,", 'e2'),
        brush: 'x2 r, . r . . r, | r, . r . r .',
        drip: fig(CH.B, "x2 v6 . . 4' . . . | x2 . 5' . . 4' .", 'f3'),
        light: 'x4 v5 . . . | . . . | . . . | . . . | . . . | . . . | . . . | . . . | a5 - - | c#6 - - | bb5 - - | a5 - - | bb5 - - | c6 - - | a5 - - | . . .',
        saw: fig(CH.B, SAW, 'd3'),
        under: pads(CH.B, 12, 'd3', 'f4', 2),
        deep: 'x2 b! . . . b, . | b! . b, . b, .',
      },
      auto: [{ part: 'choir', what: 'vol', at: [[0, 0.7], [8, 0.9], [10, 1.1], [16, 0.8]] }],
    },
    C: {
      bars: 8,
      parts: {
        harp: ['x1 v6 f3 a3 c4 f4 a4 c5 f5 - - c5 - - | a3 c4 f4 a4 c5 - f5 - - a5 - - | v5 b3 e4 g4 b4 e5 - g5 - - e5 - - | d4 f4 a4 d5 - - a4 - - f4 - - | d4 f4 a4 c5 d5 - f5 - - d5 - - | v6 bb3 d4 f4 bb4 d5 - f5 - - bb5 - - | b3 d4 g4 b4 d5 - g5 - - b5 - - | x2 v5 c4 g4 c5 e5 - .', 'x2 v6 c5 a4 f4 c4 a3 f3 | x1 a3 c4 f4 c5 f5 - a5 - - c5 - - | v5 g5 - e5 - b4 - g4 - e4 - b3 - | d4 a4 d5 f5 - - a4 - - d5 - - | x2 v5 c5 a4 f4 d4 a4 d5 | x1 v6 bb3 f4 bb4 d5 f5 - d5 - - f5 - - | b3 g4 b4 d5 g5 - d5 - - g5 - - | x2 v5 c4 e4 g4 c5 - .'],
        choir: 'x2 v3 . . . . . . | c5 - f4 - - - | b4 - g4 - - - | a4 - - - f4 - | - - - - - - | x4 . . . | . . . | . . .',
        keel: low(CH.C, 'x4 v5 1 - -', 'e2'),
        oar: low(CH.C, 'x4 v5 1 - -', 'e2'),
        saw: fig(CH.C, SAW, 'd3'),
        deep: 'x4 b . . | b . b,',
      },
    },
    A2: {
      like: 'A',
      bars: 16,
      parts: {
        harp: RETURN,
        water: [fig(CH.A, 'x1 v5 1 3 4 5 6 5 4 5 6 7 6 5 | x1 1 3 4 5 6 7 6 5 4 6 5 4', 'c3'), fig(CH.A, 'x1 v5 1 4 3 5 4 6 5 7 6 5 4 3 | x1 1 3 4 6 5 7 6 5 4 5 4 3', 'c3')],
        air: pads(CH.A, 12, 'f3', 'g4', 2),
        light: 'x4 v6 . . . | . . . | a5 - - | c6 - g5 | . . . | . . . | e6 - c6 | c6 - - | . . . | . . . | a5 - - | b5 - g5 | a5 - d6 | b5 - g5 | g5 - e5 | a5 - .',
        sheen: 'x4 v5 a4 - - | b4 - - | a4 - - | g4 - - | c5 - - | d5 - - | e5 - - | c5 - - | a4 - - | b4 - - | c5 - - | g4 - - | a4 - f4 | b4 - - | g4 - - | . . .',
        bell: 'x4 v5 . . . | . . . | . . . | . . . | . . . | . . . | . . . | . x2 f6 - c6 - | x4 . . . | . . . | . . . | . . . | . . . | . . . | . . . | . x2 a5 c6 f6 -',
        choir: ['x1 .', 'x4 v4 . . . | . . . | . . . | . . . | a4 - - | b4 - - | c5 - - | - - . | . . . | . . . | . . . | . . . | f4 - - | g4 - - | . . . | . . .'],
        oar: low(CH.A, "x2 1! - . 3' 4 - | x2 1! - 3 - 4 3'", 'e2'),
      },
    },
    Z: {
      bars: 4,
      parts: {
        harp: 'x4 v5 f4 c5 g5 | - - f5 | c5 - - | - - -',
        sheen: 'x4 v3 . c5 g5 | - - f5 | c5 - - | - - .',
        water: 'x2 v4 f3 a3 c4 . . . | f3 b3 d4 . . . | f3 c4 a4 - - - | - - - - - -',
        keel: 'x4 v5 f2 - - | f2 - - | f2 - - | - - .',
        oar: 'x4 v5 f2 - - | f2 - - | f2 - - | - - .',
        bell: 'x4 v3 . . . | . . . | . a5 - | f6 - -',
      },
    },
  },
  form: { intro: ['I'], loop: ['A', 'B', 'C', 'A2'] },
  forms: { tail: { loop: ['Z'] } },
  rest: { after: 2, gap: [14, 26] },
};
