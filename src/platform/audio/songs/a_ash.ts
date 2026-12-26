// The ash country: a great drum in five (3+2) that was there before anyone, and brass that calls in bits of sentences
// because nobody has breath for more. C phrygian, 112.
//
//  A   two short notes and a groan upwards; the answer comes from under the ground.   B  embers: a choir, warmer than it should be.
//  C   the drum and one flute, and what the flute plays is the veil motif, whole: the people of the ash do not know it either.
//  D   both brasses, one a bar behind the other, up to the only high note of the piece.

import type { Piece } from '../format';
import { fig, pads } from '../helpers';
import { gentle, low } from './a_tools';

const CH = {
  I: 'C5 | C5 | Db | C5',
  A: 'Cm | Db | Cm | Bbm | Ab | Bbm | Db | Cm',
  B: 'Fm | Db | Ab | Eb | Fm | Bbm | Db | C5',
  D: 'Ab | Eb | Fm | Db | Ab | Bbm | Db | Cm',
  Z: 'C5 | Db | C5 | C5',
};
const CALL = "x2 v7 g4' g4' ab4! - g4 - eb4 - - . | f4' f4' ab4 - db5 - f4 - - . | v8 g4' g4' c5! - db5 - c5 - g4 - | bb4 - - - - - . . . . | v8 c5' c5' eb5! - db5 c5 ab4 - c5 - | v9 db5 - f5! - eb5 db5 bb4 - - . | v7 ab4 - db5 - c5 bb4 ab4 - f4 - | g4 - - - - - . . . .";
const CALL2 = "x2 v7 g4' g4' ab4! - g4 f4 eb4 - - . | f4' f4' ab4 - db5 - ab4 - f4 - | v8 g4' g4' c5! - eb5 - g5 - eb5 - | f5 - - - db5 - . . . . | v8 c5' c5' eb5! - f5 eb5 c5 - ab4 - | v9 bb4 - db5 - f5! eb5 db5 - bb4 - | v7 ab4 - f4 - ab4 bb4 db5 - ab4 - | g4 - - - - - . . . .";
const BEAT = 'x2 b! . . b, . . b . b, . | b! . . b, . b, b . . t';
const GNAW = 'x1 1! . 1, 1 . 1, 1 . 1, 1 3, 1 1! . 1, 1 . 1, 3 1,';

export const ash: Piece = gentle({
  id: 'ash',
  role: 'region',
  metre: '5/4 (3+2)',
  bpm: 112,
  beat: 4,
  bar: 20,
  strong: [0, 12],
  key: 'c',
  mode: 'phrygian',
  v: 1.25,
  echo: { beats: 1.5, fb: 0.28, tone: 1500, wide: true },
  parts: {
    brass: { inst: 'brass', v: 0.95, pan: -0.08, echo: 0.28 },
    choir: { inst: 'choir', v: 0.95, pan: 0.12, echo: 0.35 },
    flute: { inst: 'flute', v: 1, pan: 0.1, echo: 0.5 },
    ground: { inst: 'growl', v: 0.5 },
    air: { inst: 'pad', v: 0.6, layer: '!danger' },
    pulse: { inst: 'drums', v: 0.5, layer: 'calm' },
    great: { inst: 'drums', v: 0.88, layer: 'full' },
    slag: { inst: 'drums', v: 0.4, pan: 0.36, echo: 0.3, layer: 'full' },
    ember: { inst: 'lute', v: 0.55, pan: -0.38, echo: 0.2, layer: 'full&!danger' },
    second: { inst: 'brass', v: 0.55, pan: 0.34, echo: 0.3, layer: 'full' },
    second_drum: { inst: 'drums', v: 1.5, pan: -0.25, layer: 'danger' },
    stabs: { inst: 'stab', v: 1.1, pan: 0.2, layer: 'danger' },
    gnaw: { inst: 'tremolo', v: 1.35, pan: -0.2, layer: 'danger' },
  },
  sections: {
    I: {
      bars: 4,
      parts: {
        pulse: 'x2 v5>7/4 b . . b, . . b . . .',
        great: BEAT,
        ground: 'x2 v4 . . . . . . . . . . | v5 c3 - - - - - . . . . | db3 - - - - - ab2 - . . | c3 - - - - - . . bb2 -',
        air: 'x20 v5 c3+g3+c4 | c3+g3+c4 | db3+ab3+f4 | c3+g3+c4',
        slag: 'x2 v5 . . . . . . . . j, .',
        gnaw: 'x1 c3! . c3, c3 . c3, c3 . c3, c3 c3, c3 c3! . c3, c3 . c3, c3 c3, | = | db3! . db3, db3 . db3, db3 . db3, db3 db3, db3 db3! . db3, db3 . db3, db3 db3, | c3! . c3, c3 . c3, c3 . c3, c3 c3, c3 c3! . c3, c3 . c3, c3 c3,',
        second_drum: 'x2 . t, . . t . . t, . t',
        brass: "x2 v5 . . . . . . . . . . | . . . . . . . . . . | . . . . . . f4' f4' ab4 - | g4 - - - - - . . . .",
      },
      auto: [{ part: 'air', what: 'vol', at: [[0, 0.1], [4, 1]] }],
    },
    A: {
      bars: 8,
      parts: {
        brass: [CALL, CALL2],
        ground: "x2 v7 c3 - . c3' . . c3 - bb2 g2 | db3 - . db3' . . ab2 - f2 ab2 | c3 - . c3' . . eb3 - db3 c3 | bb2 - . bb2' . . f2 - ab2 bb2 | ab2 - . ab2' . . eb3 - c3 ab2 | bb2 - . bb2' . . db3 - bb2 f2 | db3 - . db3' . . ab2 - bb2 db3 | c3 - . g2' . . c3 - . .",
        air: pads(CH.A, 20, 'eb3', 'g4'),
        pulse: 'x2 v6 b . . b, . . b . . . | b . . . . b, b . . .',
        great: BEAT,
        slag: 'x2 . . j . . . . . . . | . . . . j, . . . j .',
        ember: fig(CH.A, "x2 v6 . . . . . . 1+2+3 . 1+3' . | x2 . . 1+3' . . . 1+2+3 . . 1+3'", 'c3'),
        second: "x2 v6 . . . . . . . . . . | . . . . . . . f4' f4' ab4 | g4 - - - . . . . . . | . . . . . . f4 - bb4 db5 | c5 - - - . . . . . . | f4 - - - . . . . . . | f4 - - - ab4 - - - . . | . . . . . . g4 - bb4 -",
        second_drum: 'x2 t . t, t . t, . t t, . | . t, t . t t, . t . t',
        gnaw: fig(CH.A, GNAW, 'c3'),
        stabs: fig(CH.A, "x2 . . . . . . . . . . | x2 . . . 1+3' . . 1+3! - . .", 'g2'),
      },
      fills: { great: ['x2 b! . t b, . t b t t t', 'x1 b! . . . t . b, . . . t t b . t . t t t .'] },
    },
    B: {
      bars: 8,
      key: 'f',
      mode: 'minor',
      parts: {
        choir: ['x4 v6 ab4! - - c5 - | f5 - db5 ab4 - | v7 c5 - eb5 c5 - | bb4 - - g4 . | v8 ab4 - c5 f5 - | f5 - eb5 db5 - | v7 ab4 - bb4 db5 - | c5 - - g4 .', 'x4 v6 c5! - - ab4 - | db5 - f5 ab5 - | v7 eb5 - c5 ab4 - | g4 - bb4 eb5 . | v8 f5 - eb5 c5 - | db5 - f5 bb5 - | v7 ab5 - f5 db5 - | c5 - - g4 .'],
        ground: low(CH.B, 'x4 v5 1 - - 3 - | x4 1 - - 1 -', 'f2'),
        air: pads(CH.B, 20, 'eb3', 'ab4'),
        pulse: 'x2 v5 b . . . . . b . . .',
        great: 'x2 b . . . . . b . . . | b . . . t, . b . t, .',
        slag: 'x2 v5 . . . . . . . . . . | . . . . . . . . . j,',
        ember: fig(CH.B, 'x2 v6 1 3 5 4 6 5 7 6 5 3 | x2 1 3 4 5 6 5 4 5 3 5', 'c3'),
        brass: "x2 v5 . . . . . . . . . . | . . . . . . . . . . | . . . . . . . . . . | . . . . . . . . eb4' eb4' | f4 - - - . . . . . . | . . . . . . . . . . | . . . . . . . . . . | . . . . . . . . g4' g4'",
        second_drum: 'x2 t . . t, . . t . t, .',
        gnaw: fig(CH.B, GNAW, 'c3').replace(/\| [^|]*$/, '| x1 c3! . c3, c3 . c3, c3 . c3, c3 c3, c3 c3! . c3, c3 . c3, c3 c3,'),
        stabs: fig(CH.B, "x2 1+3! - . . . . . . . . | x2 . . . . . . . . . .", 'g2'),
      },
      auto: [{ part: 'air', what: 'cut', at: [[0, 700], [5, 1700], [8, 900]] }],
      fills: { great: ['x2 b . . t . . b t, t, t'] },
    },
    // One drum. One flute.
    C: {
      bars: 8,
      parts: {
        flute: ['x2 v7 . . g5 - - - ab5 - g5 - | - - - - eb5 - - - db5 - | eb5 - - - - - c5 - - - | - - - - - - . . . . | v8 . . g5 - - - ab5 - g5 - | - - bb5 - - - g5 - eb5 - | v7 f5 - - - - - db5 - - - | c5 - - - - - . . . .', 'x2 v7 . . g5 - - - ab5 - g5 - | - - - - eb5 - - - db5 - | eb5 - - - - - c5 - - - | - - - - . . g4 - c5 - | v8 eb5 - - - - - f5 - eb5 - | - - g5 - - - eb5 - c5 - | v7 db5 - - - - - f5 - - - | g5 - - - - - . . . .'],
        pulse: 'x2 v6 b . . b, . . b . . .',
        great: 'x2 v6 b . . b, . . b . . . | b . . b, . b, b . . .',
        ground: 'x20 v3 c3 | c3 | c3 | c3 | c3 | c3 | db3 | c3',
        second_drum: 'x2 v6 . . t, . . t . . t, .',
        gnaw: fig('Cm | Cm | Cm | Cm | Cm | Cm | Db | Cm', GNAW.replace(/3/g, '1'), 'c3'),
      },
    },
    A2: {
      like: 'A',
      bars: 8,
      parts: {
        brass: "x2 v8 g4' g4' ab4! - c5 - g4 - - . | f4' f4' ab4 - db5 - f5 - db5 - | v8 g4' g4' c5! - bb4 ab4 g4 - eb4 - | f4 - bb4 - - - . . . . | v8 eb5! - - - - - c5 - ab4 - | v9 f5 - db5 - eb5 f5 bb4 - - . | v7 ab4 - f4 - db5 c5 ab4 - bb4 - | c5 - - - - - . . . .",
        flute: 'x2 v5 . . . . . . . . . . | . . . . . . . . . . | eb5 - - - - - c5 - eb5 - | db5 - - - - - . . . . | . . . . . . . . . . | . . . . . . f5 - g5 - | f5 - - - - - . . . . | . . . . . . eb5 - g5 -',
        ember: fig(CH.A, "x1 v6 1 . 3 4 5 . 4 . 3 . 4 . 1 . 3 . 5 . 4 3", 'c3'),
      },
    },
    D: {
      bars: 8,
      parts: {
        brass: "x2 v8 eb5' eb5' ab5! - g5 - eb5 - c5 - | bb4 - eb5 - - - g4 - bb4 - | c5' c5' f5! - eb5 - c5 - ab4 - | ab4 - db5 - - - f4 - ab4 - | v9 c5' c5' eb5! - f5 g5 ab5 - c6 - | bb5! - - - f5 - db5 - - - | v8 f5 - ab5 - f5 db5 ab4 - bb4 - | c5 - - - - - . . . .",
        second: "x2 v7 c4 - - - - - eb4 - - - | eb4' eb4' bb4! - - - eb5 - bb4 - | ab4 - - - - - f4 - - - | f4' f4' ab4! - - - db5 - ab4 - | ab4 - - - - - eb5 - - - | db5' db5' f5! - - - bb4 - f4 - | ab4 - - - - - f4 - db4 - | g4 - - - - - eb4 - g4 -",
        choir: 'x4 v6 c5 - - ab4 - | bb4 - - g4 - | c5 - - ab4 - | f4 - - ab4 - | c5 - - eb5 - | db5 - - f5 - | db5 - - ab4 - | g4 - - . .',
        ground: "x2 v7 ab2 - . ab2' . . c3 - eb3 c3 | eb3 - . eb3' . . bb2 - g2 bb2 | f2 - . f2' . . c3 - ab2 c3 | db3 - . db3' . . ab2 - f2 ab2 | ab2 - . ab2' . . c3 - eb3 ab2 | bb2 - . bb2' . . f2 - bb2 db3 | db3 - . db3' . . ab2 - bb2 db3 | c3 - . g2' . . c3 - . .",
        air: pads(CH.D, 20, 'eb3', 'ab4'),
        pulse: 'x2 v7 b . . b, . . b . b, .',
        great: 'x2 b! . t, b . t, b . b t | b! . t, b, . t b . t t,',
        slag: 'x2 j . . . j, . j . . . | . . j . . . j . j, .',
        ember: fig(CH.D, 'x1 v6 1 . 3 4 5 . 4 3 5 . 4 . 1 3 4 . 5 . 4 3', 'c3'),
        second_drum: 'x2 t . t, t . t, t t, . t | . t, t . t t, t . t t,',
        gnaw: fig(CH.D, GNAW, 'c3'),
        stabs: fig(CH.D, "x2 1+3! - . 1+3' . . . . . . | x2 . . . . . . 1+3! - 1+3' .", 'g2'),
      },
      fills: { great: ['x2 b! t t b t t b t t t'] },
    },
    Z: {
      bars: 4,
      parts: {
        brass: "x2 v5 g4' g4' ab4 - g4 - - - - . | . . . . . . . . . . | . . . . . . . . . . | . . . . . . . . . .",
        flute: 'x2 v4 . . . . . . . . . . | . . . . . . . . . . | g5 - - - - - eb5 - - - | c5 - - - - - - - . .',
        air: 'x20 v5 c3+g3+c4 | db3+ab3+f4 | c3+g3+c4 | c3+g3+c4',
        ground: 'x20 v4 c3 | db3 | c3 | c3',
        pulse: 'x2 v5 b . . b, . . b . . . | b . . . . . b . . . | b . . . . . . . . . | b, . . . . . . . . .',
        great: 'x2 v5 b . . b, . . b . . . | b . . . . . b . . . | b . . . . . . . . . | b, . . . . . . . . .',
      },
      auto: [{ part: 'air', what: 'vol', at: [[0, 1], [4, 0]] }],
    },
  },
  form: { intro: ['I'], loop: ['A', 'B', 'A2', 'C', 'D'] },
  forms: { tail: { loop: ['Z'] } },
  rest: { after: 2, gap: [14, 24] },
}, { brass: 0.84, choir: 0.84, ground: 0.8 });
