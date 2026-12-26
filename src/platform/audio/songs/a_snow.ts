// The snow: a music box in C sharp minor that lets its notes fall in threes across bars of four, so that no two
// flakes land on the same spot. 60 to the minute; the rests belong to the tune.
//
//  A   the falling tune, with a G sharp major that almost thaws it.   B  glass: the cold sun, by way of D major.
//  C   one voice and footprints: the dog's motif, slow, short, with stops to sniff.   A2  the tune and its shadow.

import type { Piece } from '../format';
import { fig, pads } from '../helpers';
import { gentle, low } from './a_tools';

const CH = {
  I: 'C#m | C#m',
  A: 'C#m | A | E | G#m | C#m | F#m | A . G# . | C#m',
  B: 'F#m | C#m/E | D | A | F#m | E/G# | A | G#',
  Z: 'C#m | A | C#m | C#m',
};
// Danger is mostly silence: one heartbeat, one hard pluck, and the wait for the next.
const QUIVER = "x1 . . . . . . 1+2+3! . . . . . . . 1, 1' | x1 . . . . . . . . . . 1+2+3! . . . . .";
const KNOT = 'x2 1+3! . . . . . . . | x2 . . . . . . 1+3, 1+3!';

export const snow: Piece = gentle({
  id: 'snow',
  role: 'region',
  metre: '4/4',
  bpm: 60,
  beat: 4,
  bar: 16,
  key: 'c#',
  mode: 'minor',
  v: 1.6,
  echo: { beats: 0.75, fb: 0.42, tone: 3000, wide: true },
  parts: {
    box: { inst: 'musicbox', v: 1.1, echo: 0.4 },
    glass: { inst: 'glass', v: 0.75, pan: 0.2, echo: 0.4 },
    air: { inst: 'pad', v: 0.55, layer: '!danger' },
    ground: { inst: 'bass', v: 0.42, layer: 'calm' },
    // Walking.
    steps: { inst: 'pizz', v: 1.0, pan: -0.2, echo: 0.2, layer: 'full' },
    tread: { inst: 'pluckbass', v: 1.25, layer: 'full' },
    flurry: { inst: 'drums', v: 0.9, pan: 0.32, layer: 'full' },
    shadow: { inst: 'bell', v: 0.55, pan: -0.38, echo: 0.5, layer: 'full' },
    // Watched.
    heart: { inst: 'drums', v: 0.95, layer: 'danger' },
    quiver: { inst: 'pizz', v: 1.1, pan: 0.26, layer: 'danger' },
    teeth: { inst: { of: 'strings', a: 0.008, d: 0.22, s: 0.1, r: 0.08, vib: 0 }, v: 1.5, pan: -0.24, layer: 'danger' },
  },
  sections: {
    I: {
      bars: 2,
      parts: {
        box: 'x2 v4 g#5 - - e5 - - c#5 - | - - - - - - . .',
        air: pads(CH.I, 16, 'c#3', 'g#4'),
        ground: low(CH.I, 'x4 v4 1 - - -', 'e2'),
        tread: low(CH.I, 'x4 v5 1 - - - | x4 1 - . 3,', 'e2'),
        flurry: 'x2 v4 . . x . . . x, .',
        heart: 'x2 e e, . . . . . .',
        quiver: fig(CH.I, QUIVER, 'c#4'),
        teeth: fig(CH.I, KNOT, 'c#3'),
      },
      auto: [{ part: 'air', what: 'vol', at: [[0, 0.1], [2, 1]] }],
    },
    A: {
      bars: 8,
      parts: {
        box: ['x2 v7 g#5! - - e5 - - c#5 - | - . . . b4 c#5 d#5 c#5 | e5 - - b4 - - g#4 - | - . . . . . . . | v8 g#5! - - e5 - - c#6 - | - - a5 - f#5 - . . | v6 e5 - - c#5 d#5 - - c5 | c#5 - - - . . . .', 'x2 v7 g#5! - - e5 - - c#5 - | - . . . . . e5 c#5 | b4 - - e5 - - g#5 - | - . . . . . . . | v8 g#5! - - e5 - - c#6 - | - - f#5 - g#5 a5 . . | v6 c#6 - - a5 g#5 - - d#5 | c#5 - - - . . . .'],
        glass: ['x2 v5 . . . . . . . . | . . a4 - - - - - | . . . . . . . . | . . d#5 - - - b4 - | . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . g#5 - e5 -', 'x2 v5 . . . . . . . . | . . c#5 - - - - - | . . . . . . . . | . . b4 - - - d#5 - | . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . e5 - g#4 -'],
        air: pads(CH.A, 16, 'c#3', 'g#4'),
        ground: low(CH.A.replace('A . G# .', 'A'), 'x4 v5 1 - - -', 'e2').replace(/\| [^|]*(\| [^|]*)$/, '| x4 v5 a2 - g#2 - $1'),
        steps: fig(CH.A, "x2 v6 1' . . 3' . . 2' . | x2 . . 3' . . 2' . 3,", 'c#4'),
        tread: low(CH.A, "x2 v6 1! - . . 3 - . . | x2 1 - . 1' - . . 3,", 'e2'),
        flurry: 'x1 x, . x . . . x, . . . x . . x, . . | . . x . . . . . y,% . x, . x . . .',
        shadow: 'x2 v4 . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . . . c#6 a5 | . . . . . . . . | . . . . . . . .',
        heart: 'x2 e! e . . . . . . | e! e . . . . . e,',
        quiver: fig(CH.A, QUIVER, 'c#4'),
        teeth: fig(CH.A, KNOT, 'c#3'),
      },
    },
    B: {
      bars: 8,
      key: 'f#',
      mode: 'minor',
      parts: {
        glass: ['x4 v6 a5! - g#5 f#5 | e5 - - . | f#5 - e5 d5 | c#5 - - . | v7>8/2 a5! - b5 c#6 | b5 - g#5 . | v7 c#6 - a5 e5 | d#5 - - .', 'x4 v6 a5! - g#5 f#5 | g#5 - - . | f#5 - a5 f#5 | e5 - - . | v7>8/2 a5! - b5 c#6 | e6 - b5 . | v7 a5 - e5 c#5 | c5 - - .'],
        box: ['x2 v5 . . . . . . . . | . . . . . . c#6 g#5 | . . . . . . . . | . . . . . . a5 e5 | . . . . . . . . | . . . . . . e6 b5 | . . . . . . . . | . . . . g#5 - f#5 d#5', 'x2 v5 . . . . . . . . | . . . . . . e5 g#5 | . . . . . . . . | . . . . . . c#6 a5 | . . . . . . . . | . . . . . . g#5 b5 | . . . . . . . . | . . . . d#5 - g#5 c6'],
        air: pads(CH.B, 16, 'c#3', 'a4'),
        ground: low(CH.B, 'x4 v5 1 - - -', 'e2'),
        steps: fig(CH.B, "x2 v6 1' . 3' . 2' . 3' . | x2 1' . . 3' . . 4' .", 'c#4'),
        tread: low(CH.B, 'x4 v6 1 - 3, -', 'e2'),
        flurry: 'x2 . . x, . . . x . | . x, . . x . y,% .',
        shadow: 'x2 v4 . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . . . . . | f#5 - - - - - - - | e5 - - - - - - - | a5 - - - - - - - | . . . . . . . .',
        heart: 'x2 e! e . . . . . . | e! e . . . . . e,',
        quiver: fig(CH.B, QUIVER, 'c#4'),
        teeth: fig(CH.B, KNOT, 'c#3'),
      },
    },
    // Someone small has been here before us.
    C: {
      bars: 6,
      parts: {
        box: ["x4 v6 g#4' g#4' c#5 - | a4' g#4' e4 - | . . . x2 b4 c#5 | x4 v5 g#4' g#4' c#5 . | . a4' . x2 g#4' e4' | x4 . . c#4 -", "x4 v6 g#4' g#4' c#5 - | a4' g#4' e4 - | . . x2 . e4' g#4' . | x4 v5 e4' e4' g#4 . | . f#4' . x2 e4' c#4' | x4 . . g#4 -"],
        ground: 'x4 v4 c#3 - - - | - - . . | a2 - - - | - - . . | f#2 - - - | c#3 - - -',
        tread: 'x4 v5 c#3 - - - | - - . . | a2 - - - | - - . . | f#2 - - - | c#3 - - -',
        flurry: 'x4 v4 . . . . | . . . y, | . . . . | . . . . | . . . . | . x, . x,',
        heart: 'x2 e e, . . . . . .',
        quiver: "x1 v6 . . . . . . . . . . c#4+g#4! . . . . . | . . . . . . . . . . . . . . . .",
        teeth: 'x2 v5 c#3! . . . . . . . | . . . . . . c#3, c#3',
      },
    },
    A2: {
      like: 'A',
      bars: 8,
      parts: {
        box: ['x2 v8 g#5! - - e5 - - c#5 - | - . . e5 - - a5 g#5 | b5! - - g#5 - - e5 - | . . . d#5 - - b4 - | v8 g#5! - - e5 - - c#6 - | - - e6 - c#6 - a5 - | v7 e5 - - a5 g#5 - - d#5 | v6 c#5 - - - . . . .', 'x2 v8 g#5! - - e5 - - c#5 - | - . . c#5 - - e5 a5 | g#5! - - b5 - - e6 - | . . . b5 - - g#5 - | v8 g#5! - - e5 - - c#6 - | - - a5 - c#6 - f#5 - | v7 e5 - - c#5 d#5 - - c5 | v6 c#5 - - - . . . .'],
        glass: 'x4 v5 e5 - - - | c#5 - - - | g#4 - - - | b4 - - - | e5 - - - | c#5 - a4 - | c#5 - c5 - | g#4 - - .',
        shadow: 'x2 v5 . . . . . . . . | . . c#6 - - . . . | . . . . . . . . | . . b5 - - . . . | . . . . . . . . | . . . . . . . . | . . . . . . . . | . . c#6 - g#5 - c#6 -',
        steps: fig(CH.A, "x1 v6 1' . . . 3' . 2, . . . 3' . 4' . . . | x1 . . 3' . 2, . . . 4' . . . 3' . 2, .", 'c#4'),
      },
    },
    Z: {
      bars: 4,
      parts: {
        box: 'x2 v5 g#5 - - e5 - - c#5 - | - . . . . . . . | . . . . v3 g#5 - - e5 | - - - - - - - -',
        air: pads(CH.Z, 16, 'c#3', 'g#4'),
        ground: 'x4 v4 c#3 - - - | a2 - - - | c#3 - - - | - - . .',
        tread: 'x4 v4 c#3 - - - | a2 - - - | c#3 - - - | - - . .',
      },
      auto: [{ part: 'air', what: 'vol', at: [[0, 1], [4, 0]] }],
    },
  },
  form: { intro: ['I'], loop: ['A', 'B', 'C', 'A2'] },
  forms: { tail: { loop: ['Z'] } },
  rest: { after: 1, gap: [20, 35] },
}, { box: 0.88, glass: 0.88 });
