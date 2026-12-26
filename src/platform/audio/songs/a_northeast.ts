// The far north-east, where the world has cracks in it. Bars of four and three by turns, so that the ground is never
// quite where the foot expects it; whole tones on A flat, in which nothing pulls anywhere.
//
//  A   glass, rising by even steps with no home to go to.
//  B   for eight bars the sky clears (A flat lydian): the hero's motif in the bars of four, and in the bars of three the
//      veil motif answers. Nobody says so, but they belong together.
//  C   the crack: a choir on two notes, a thud, and a long time between them.   A2  the glass again, with its reflection.
// (Every bar is a section of its own, because the metre changes with each; see turns() in a_tools.ts.)

import type { Piece } from '../format';
import { fig, pads } from '../helpers';
import { low, turns, weave } from './a_tools';

const LENS = [16, 12];
const CH = {
  I: 'Abaug | Abaug | Bbaug | Bbaug',
  A: 'Abaug | Abaug | Bbaug | Bbaug | Abaug | Abaug | Bbaug | Abaug',
  B: 'Ab | Ab | Gm | Cm | Bb | Fm Eb Fm | Ab | Bb',
  C: 'Abaug | Abaug | Abaug | Bbaug | Bbaug | Bbaug | Abaug | Abaug',
};
const air = (ch: string): string => weave(pads(ch, 16, 'g3', 'g#4').replace(/x1 /g, 'x1 v6 '), pads(ch, 12, 'g3', 'g#4').replace(/x1 /g, 'x1 v6 '));
const RAIN = 'x1 1! 1, 1, 1 1, 1, 1 1, 1! 1, 1, 1 1, 1, 1 1, | x1 1! 1, 1, 1 1, 1, 1! 1, 1, 1 1, 1,';
const RAIN2 = 'x1 2! 2, 2, 2 2, 2, 2 2, 2! 2, 2, 2 2, 2, 2 2, | x1 2! 2, 2, 2 2, 2, 2! 2, 2, 2 2, 2,';
const THUD = 'x2 e! . . . . . . . | . . . . . .';
const HEART = 'x2 e e, . . e e, . . | x2 e e, . e e, .';
const SPARK = 'x1 . . 4 . . . 5 . . . . 6 . . . . | x1 . . . . 5 . . . 4 . . .';

const I = turns('I', 4, LENS, {
  air: air(CH.I),
  glass: 'x2 v4 . . . . . . . . | . . . . . . | . . . . g#4 - c5 - | d5 - - - . .',
  root: low(CH.I, 'x4 v5 1 - - - | x4 1 - -', 'e2'),
  foot: low(CH.I, 'x4 v5 1 - - - | x4 1 - -', 'e2'),
  thud: THUD,
  heart: HEART,
  rain: fig(CH.I, RAIN, 'g#3'),
  rain2: fig(CH.I, RAIN2, 'g#3'),
});
const A = turns('A', 8, LENS, {
  // One shape, a long note, a short one, and a longer one above it, set down on ever higher ground.
  glass: [
    'x2 v6 g#4! - - c5 e5 - - - | c5 - - . . . | a#4 - - d5 f#5 - - - | d5 - - . . . | v7 e5 - - g#5 a#5 - c6 - | v8 d6! - - g#5 - - | v7 f#5 - - d5 a#4 - - - | v6 c5 - - - - .',
    'x2 v6 c5! - - e5 g#5 - - - | e5 - - . . . | d5 - - f#5 a#5 - - - | f#5 - - . . . | v7 g#5 - - a#5 c6 - d6 - | v8 e6! - - c6 - - | v7 a#5 - - f#5 d5 - - - | v6 e5 - - - - .',
  ],
  box: ['x2 v5 . . . . . . . . | . . g#5 - e6 - | . . . . . . . . | . . f#5 - a#5 - | . . . . . . . . | . . . . . . | . . . . . . . . | . . e5 - g#5 -', 'x2 v5 . . . . . . . . | . . c6 - g#5 - | . . . . . . . . | . . a#5 - d6 - | . . . . . . . . | . . . . . . | . . . . . . . . | . . c6 - e6 -'],
  air: air(CH.A),
  root: low(CH.A, 'x4 v6 1 - - - | x4 1 - -', 'e2'),
  foot: low(CH.A, 'x2 v6 1! - - - 2 - 3 - | x2 3 - 2 - 1 -', 'e2'),
  thud: THUD,
  grit: 'x2 . . r . . . r, . | . . . r, . .',
  spark: fig(CH.A, SPARK, 'g#3'),
  heart: HEART,
  rain: fig(CH.A, RAIN, 'g#3'),
  rain2: fig(CH.A, RAIN2, 'g#3'),
});
const B = turns('B', 8, LENS, {
  whistle: [
    'x2 v7 g#5! - d#5 c5 d#5 g#5 a#5 c6 | . . . . . . | v6 a#4 - - g4 a#4 c5 d5 - | . . . . . . | v8 a#5! - f5 d5 f5 a#5 c6 d6 | . . . . . . | v7 c5 - - a#4 c5 d5 d#5 - | v6 d5 - - - - .',
    'x2 v7 g#5! - d#5 c5 d#5 g#5 a#5 c6 | . . . . . . | v6 d5 - - a#4 c5 d5 g5 - | . . . . . . | v8 a#5! - f5 d5 f5 a#5 c6 d6 | . . . . . . | v7 d#5 - - c5 d#5 f5 g#5 - | v6 f5 - - - - .',
  ],
  choir: ['x1 v8 . . . . . . . . . . . . . . . . | d#5 g#4! - d5 a#4 - c5 - g#4 - - - | . . . . . . . . . . . . . . . . | d#5 - - - c5 - - - g4 - - - | . . . . . . . . . . . . . . . . | c5 f4! - a#4 g4 - g#4 - f4 - - - | c5 - - - - - - - g#4 - - - - - - - | a#4 - - - - - f4 - - - . .', 'x1 v8 . . . . . . . . . . . . . . . . | d#5 g#4! - d5 a#4 - c5 - g#4 - - - | . . . . . . . . . . . . . . . . | g5 - - - d#5 - - - c5 - - - | . . . . . . . . . . . . . . . . | c5 f4! - a#4 g4 - g#4 - f4 - - - | g#4 - - - - - - - c5 - - - - - - - | d5 - - - - - a#4 - - - . .'],
  harp: fig(CH.B, 'x2 v5 1 3 5 4 6 5 4 3 | x2 1 3 5 6 5 3', 'g3'),
  air: air(CH.B),
  root: low(CH.B, 'x4 v6 1 - - - | x4 1 - -', 'e2'),
  foot: low(CH.B, "x2 1! - . 1' 3 - 2 - | x2 1! - 3 - 2 -", 'e2'),
  thud: THUD,
  grit: 'x2 . . r . . . r . | . . r . r, .',
  heart: HEART,
  rain: fig(CH.B, RAIN, 'g3'),
  rain2: fig(CH.B, RAIN.replace(/1/g, '3').replace(/x3/g, 'x1'), 'g3'),
}, { mode: 'lydian' });
const C = turns('C', 8, LENS, {
  choir: ['x2 v5 e4 - - - g#4 - - - | - - - - . . | . . . . . . . . | v6 f#4 - - a#4 - - | - - - - - - . . | . . . . . . | v5 g#4 - - - e4 - - - | c4 - - - - .', 'x2 v5 c5 - - - g#4 - - - | - - - - . . | . . . . . . . . | v6 d5 - - f#4 - - | - - - - - - . . | . . . . . . | v5 e5 - - - c5 - - - | g#4 - - - - .'].map((s) => s.replace(/\| - - - - \. \./, '| g#4 - - - . .').replace(/\| - - - - - - \. \./, '| f#4 - - - - - . .')),
  box: ['x2 v5 . . . . . . . . | . . . . . . | . . c6 - . . g#5 - | . . . . . . | . . . . . . . . | . a#5 - . d6 - | . . . . . . . . | . . . . e6 -', 'x2 v5 . . . . . . . . | . . . . . . | . e6 - . . c6 - . | . . . . . . | . . . . . . . . | . . f#5 - a#5 - | . . . . . . . . | . . c6 - - -'],
  root: low(CH.C, 'x4 v4 1 - - - | x4 1 - -', 'e2'),
  foot: low(CH.C, 'x4 v4 1 - - - | x4 1 - -', 'e2'),
  thud: 'x2 e . . . . . . . | . . . . . . | e, . . . . . . . | . . . . . .',
  heart: HEART,
  rain: fig(CH.C, RAIN, 'g#3'),
  rain2: fig(CH.C, RAIN2, 'g#3'),
});
const A2 = turns('D', 8, LENS, {
  // The shape again, now from the top down.
  glass: [
    'x2 v7 g#5! - - e5 c5 - - - | e5 - - . . . | a#5 - - f#5 d5 - - - | f#5 - - . . . | v8 c6 - - a#5 g#5 - e5 - | v9 d6! - - c6 - - | v7 a#5 - - f#5 d5 - a#4 - | v6 c5 - - - - .',
    'x2 v7 c6! - - g#5 e5 - - - | g#5 - - . . . | d6 - - a#5 f#5 - - - | a#5 - - . . . | v8 c6 - - d6 e6 - - - | v9 c6! - - g#5 - - | v7 a#5 - - f#5 d5 - f#5 - | v6 g#5 - - - - .',
  ],
  box: 'x1 v5 . . g#5 - . . c6 - . . e6 - . . d6 - | . . c6 - - - - - . . . . | . . a#5 - . . d6 - . . f#6 - . . e6 - | . . d6 - - - - - . . . . | . . . . . . . . . . . . . . . . | . . . . . . g#5 - e6 - - - | . . . . . . . . . . . . . . . . | . . c6 - . . g#5 - . . e5 -',
  choir: 'x4 v5 c5 - - - | c5 - - | d5 - - - | d5 - - | e5 - - - | e5 - - | f#5 - d5 - | c5 - -',
  air: air(CH.A),
  root: low(CH.A, 'x4 v6 1 - - - | x4 1 - -', 'e2'),
  foot: low(CH.A, "x2 v7 1! - - 1' 2 - 3 - | x2 4 - 3 - 2 -", 'e2'),
  thud: 'x2 e! . . . . . b, . | . . . . b, .',
  grit: 'x2 . . r . r, . r . | . . r, r . .',
  spark: fig(CH.A, 'x1 . . 4 . 5 . . 6 . . 5 . 7 . . . | x1 . . 6 . . 5 . . 4 . . .', 'g#3'),
  heart: HEART,
  rain: fig(CH.A, RAIN, 'g#3'),
  rain2: fig(CH.A, RAIN2, 'g#3'),
});
const Z = turns('Z', 4, LENS, {
  glass: 'x2 v5 g#4 - c5 - e5 - - - | - - - . . . | . . . . . . . . | . . . . . .',
  air: air(CH.I).replace(/v6/g, 'v4'),
  root: low(CH.I, 'x4 v4 1 - - - | x4 1 - -', 'e2'),
  foot: low(CH.I, 'x4 v4 1 - - - | x4 1 - -', 'e2'),
  choir: 'x2 v4 . . . . . . . . | . . . . . . | d4 - - - f#4 - - - | f#4 - - - . .',
  thud: 'x2 v5 e . . . . . . . | . . . . . . | e . . . . . . . | . . . . . .',
});

export const northeast: Piece = {
  id: 'northeast',
  role: 'region',
  metre: '4/4 and 3/4 by turns',
  bpm: 58,
  beat: 4,
  bar: 16,
  key: 'ab',
  mode: 'whole',
  v: 1.15,
  echo: { beats: 0.75, fb: 0.45, tone: 2600, wide: true },
  parts: {
    glass: { inst: 'glass', v: 1.05, echo: 0.4 },
    whistle: { inst: 'whistle', v: 0.85, pan: -0.15, echo: 0.5 },
    choir: { inst: 'choir', v: 0.85, pan: 0.18, echo: 0.4 },
    box: { inst: 'musicbox', v: 0.5, pan: 0.42, echo: 0.55 },
    harp: { inst: 'harp', v: 0.6, pan: -0.35, echo: 0.35 },
    air: { inst: 'pad', v: 0.65, layer: '!danger' },
    root: { inst: 'bass', v: 0.6, layer: 'calm' },
    foot: { inst: 'bass', v: 1.0, layer: 'full' },
    thud: { inst: 'drums', v: 0.95, layer: 'full' },
    grit: { inst: 'drums', v: 0.4, pan: 0.3, layer: 'full' },
    spark: { inst: 'pizz', v: 0.65, pan: -0.42, echo: 0.4, layer: 'full' },
    heart: { inst: 'drums', v: 0.7, layer: 'danger' },
    rain: { inst: 'tremolo', v: 0.8, pan: -0.25, layer: 'danger' },
    rain2: { inst: 'tremolo', v: 0.7, pan: 0.3, layer: 'danger' },
  },
  sections: { ...I.sections, ...A.sections, ...B.sections, ...C.sections, ...A2.sections, ...Z.sections },
  form: { intro: I.order, loop: [...A.order, ...B.order, ...C.order, ...A2.order] },
  forms: { tail: { loop: Z.order } },
  rest: { after: 2, gap: [16, 30] },
};
