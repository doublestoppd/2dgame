// The mountains: brass that needs a whole valley to finish a sentence, and a whistle that gives back its last word
// an octave higher, from the other wall. 4/4 with every beat in three, E flat mixolydian.
//
//  A   a short step up, a fourth, a fourth, and then down the ledges one at a time.   B  the shadow side, C minor, in the strings.
//  C   the pass: a whistle and the wind.   D  the hero's motif, twice as slow as he walks: seen from here he is small.

import type { Piece } from '../format';
import { fig, pads } from '../helpers';
import { low } from './a_tools';

const CH = {
  I: 'Eb5 | Eb5 | Db | Eb5',
  A: 'Eb | Eb/G | Db | Ab | Eb/G | Cm | Bbm . Db . | Eb',
  B: 'Cm | Ab | Bbm | Fm | Cm | Db | Ab . Bbm . | Bb',
  C: 'Eb | Db/Eb | Eb | Ab/Eb | Eb | Db/Eb | Bbm | Db',
  D: 'Eb | Eb/G | Cm | Ab | Eb/Bb | Db | Ab . Bbm . | Eb',
  Z: 'Eb | Db/Eb | Eb | Eb',
};
const CALL = `x6 v7 eb4! x2 - - f4 x6 bb4 - | v8 eb5 - - x2 db5 c5 bb4 | x6 v7 ab4 - x2 - - - f4 - ab4 | x6 c5 - - . | v7>9/2 bb4! - eb5 - | g5! - x2 f5 - eb5 c5 - eb5 | x6 v7 db5 - f5 - | v6 eb5 - - .`;
const CALL2 = `x6 v7 eb4! x2 - - f4 x6 bb4 - | v8 eb5 - x2 - - f5 db5 - bb4 | x6 v7 ab4 - x2 - - - db5 - f5 | x6 ab5 - - . | v8 bb4! - eb5 - | v9 g5! - x2 f5 - g5 eb5 - c5 | x6 v7 db5 - bb4 - | v6 eb5 - - .`;
// Danger here is a few bows, short and hard, on the first and the third beat, and three quick ones to the next bar.
const STEEP = "x2 1+3! . . . . 1' 1+3! . . 1' 2' 3'";
/** Eight bars of one bass figure; the seventh has two chords and so gets its own, with a stroke on each. */
const ground = (ch: string, fig8: string, seven: string): string => {
  const f = fig8.split('|').map((x) => x.trim());
  return low(ch, Array.from({ length: 8 }, (_, i) => (i === 6 ? seven : f[i % f.length]!)).join(' | '), 'c2');
};
const HOLD2 = 'x2 1 - - - - - 1 - - - - -';
const PUSH2 = "x2 1! - - - . 1' 1! - - - . 3'";

export const mountains: Piece = {
  id: 'mountains',
  role: 'region',
  metre: '4/4 in triplets',
  bpm: 84,
  beat: 6,
  bar: 24,
  key: 'eb',
  mode: 'mixolydian',
  v: 0.95,
  echo: { beats: 1, fb: 0.4, tone: 2100, wide: true },
  parts: {
    brass: { inst: 'brass', v: 0.95, echo: 0.3 },
    echoes: { inst: 'whistle', v: 0.55, pan: 0.4, echo: 0.55 },
    wide: { inst: 'strings', v: 1, pan: -0.15, echo: 0.3 },
    harp: { inst: 'harp', v: 0.6, pan: -0.34, echo: 0.25 },
    air: { inst: 'pad', v: 0.75, layer: '!danger' },
    root: { inst: 'bass', v: 0.55, layer: 'calm' },
    step: { inst: 'bass', v: 1.0, layer: 'full' },
    big: { inst: 'drums', v: 0.95, layer: 'full' },
    stones: { inst: 'drums', v: 0.55, pan: 0.3, layer: 'full' },
    second: { inst: 'brass', v: 0.62, pan: -0.28, echo: 0.3, layer: 'full' },
    anvil: { inst: 'drums', v: 0.85, pan: 0.2, layer: 'danger' },
    stabs: { inst: 'stab', v: 0.95, pan: -0.2, echo: 0.2, layer: 'danger' },
    teeth: { inst: { of: 'strings', a: 0.008, d: 0.14, s: 0.15, r: 0.05, vib: 0 }, v: 2, pan: 0.2, layer: 'danger' },
    fall: { inst: 'drums', v: 1.2, pan: -0.1, layer: 'danger' },
  },
  sections: {
    I: {
      bars: 4,
      parts: {
        harp: fig(CH.I, 'x2 v4 1 . . 2 . . 3 . . 4 . . | x2 v5 1 . . 2 . 3 4 . . 3 . .', 'eb3'),
        air: `x1 v5 eb3+bb3+eb4${' -'.repeat(23)} | = | ${pads('Db', 24, 'db3', 'g4')} | x1 eb3+bb3+eb4${' -'.repeat(23)}`,
        root: low(CH.I, 'x6 v5 1 - - -', 'c2'),
        step: low(CH.I, 'x6 v5 1 - - - | x6 1 - x2 . . 3, x6 1', 'c2'),
        brass: 'x6 v4 . . . . | . . eb4 - | v5>7/2 db4 - f4 - | bb4 - - .',
        echoes: 'x6 v4 . . . . | . . . . | . . . . | . . f5 bb5',
        big: 'x6 v5>8/4 b . . . | b . . . | b . b, . | b . b x2 b, . b',
        teeth: fig(CH.I, STEEP.replace(/3/g, '2'), 'eb3'),
      },
      auto: [{ part: 'air', what: 'vol', at: [[0, 0.1], [4, 1]] }],
    },
    A: {
      bars: 8,
      parts: {
        brass: [CALL, CALL2],
        echoes: ['x6 v6 . . . . | . . . . | . . . . | . x2 f5 - ab5 x6 c6 - | . . . . | . . . . | . . . . | . x2 bb5 - db6 x6 eb6 -', 'x6 v6 . . . . | . . . . | . . . . | . . x2 c5 - eb5 x6 ab5 | . . . . | . . . . | . . . . | . x2 bb5 - g5 x6 eb5 -'],
        harp: fig(CH.A, 'x2 v5 1 3 4 5 4 3 1 3 4 5 4 3 | x2 1 3 4 6 5 4 3 4 5 4 3 .', 'bb2'),
        air: pads(CH.A, 24, 'eb3', 'g4'),
        root: ground(CH.A, 'x6 v6 1 - - -', HOLD2),
        step: ground(CH.A, "x6 1! - x2 . . 1' x6 3 | x6 1! - 3 x2 1 . 3'", PUSH2),
        big: 'x2 b! . . . . t, b . . . . t, | b! . . . . t, b . . t . t,',
        stones: 'x2 x . x, x . x, x . x, x . x,',
        second: 'x6 v6 . . . . | bb4 - - - | f4 - - - | . . . . | eb4 - g4 - | eb5 - - g4 | f4 - ab4 - | bb4 - - .',
        anvil: 'x2 . . . j! . . . . . j . j, | . . . j! . . . . j, j . .',
        stabs: fig(CH.A, "x2 . . . . . . . . . . . . | x2 . . . . . . . . 1+3' 1+3! - .", 'c3'),
        teeth: fig(CH.A, STEEP, 'c3'),
        fall: 'x2 e! . . . . . e . . . . . | e! . . . . . e . . t, t, t',
      },
      fills: { big: ['x2 b! . . . t t, b . t t . t', 'x2 b! . . t . t b t, t b . .'] },
    },
    B: {
      bars: 8,
      key: 'c',
      mode: 'minor',
      parts: {
        wide: ['x6 v6 g4! - x2 - - ab4 x6 c5 | ab4 - x2 bb4 - c5 x6 eb5 | bb4 - db5 - | c5 - x2 ab4 - g4 x6 f4 | v7 g4 - x2 - - ab4 x6 c5 | v8 f5! - x2 eb5 - db5 x6 ab4 | v7 c5 - db5 - | d5 - - .', 'x6 v6 c5! - x2 - - bb4 x6 g4 | c5 - x2 eb5 - db5 x6 ab4 | db5 - bb4 - | ab4 - x2 f4 - g4 x6 c5 | v7 c5 - g5 - | v8 ab5! - x2 f5 - db5 x6 ab4 | v7 c5 - f5 - | d5 - - .'],
        echoes: 'x6 v4 . . . . | . . . . | . . . . | . . x2 c6 - ab5 x6 f5 | . . . . | . . . . | . . . . | . x2 f5 - ab5 x6 bb5 .',
        harp: fig(CH.B, 'x2 v5 1 . 3 5 . 3 4 . 3 5 . 3 | x2 1 . 3 4 . 5 6 . 5 4 . 3', 'bb2'),
        air: pads(CH.B, 24, 'eb3', 'g4'),
        root: ground(CH.B, 'x6 v6 1 - - -', HOLD2),
        step: ground(CH.B, "x6 1! - x2 3 . 1' x6 1 | x6 1! - x2 . . 3 1 - .", PUSH2),
        big: 'x2 b . . . . . . . t, . . t, | b . . . . t, . . . b, . .',
        stones: 'x2 . . x . . x . . x . . x,',
        second: 'x6 v5 . . . . | c4 - - - | db4 - f4 - | . . . . | eb4 - - - | f4 - ab4 - | ab4 - bb4 - | f4 - - .',
        anvil: 'x2 j! . . . . j, . . j . . .',
        stabs: fig(CH.B, "x2 1+3! - . . . . . . . . . . | x2 . . . . . . 1+3' . 1+3' . . .", 'c3'),
        teeth: fig(CH.B, STEEP, 'c3'),
        fall: 'x2 e! . . . . . . . . e, . . | e! . . . . . e . . t, t, t',
      },
      fills: { big: ['x2 b . . t . t, b . t, t t t'] },
    },
    A2: {
      like: 'A',
      bars: 8,
      parts: {
        brass: `x6 v8 eb4! x2 - - f4 x6 bb4 - | eb5 - x2 - - g5 f5 - eb5 | x6 v7 db5 - x2 - - - ab4 - db5 | x6 c5 - eb5 . | v8>9/2 bb4! - eb5 x2 f5 - g5 | x6 bb5! - x2 g5 - f5 eb5 - g5 | x6 v8 f5 - x2 db5 - eb5 f5 - ab5 | x6 v7 g5 - - .`,
        echoes: 'x6 v6 . . . . | . . . . | f5 - ab5 - | . x2 ab5 - c6 x6 eb6 - | . . . . | c6 - - - | bb5 - ab5 - | . x2 f5 - g5 x6 bb5 -',
        harp: fig(CH.A, 'x1 v5 1 . 3 4 5 . 4 . 3 4 5 . 6 . 5 4 3 . 4 . 5 4 3 .', 'bb2'),
        second: 'x6 v6 g4 - - - | bb4 - g4 - | ab4 - f4 - | ab4 - - - | g4 - - - | eb4 - g4 - | db4 - f4 ab4 | bb4 - - .',
      },
    },
    // Nobody. The wind, and one who whistles against it.
    C: {
      bars: 8,
      parts: {
        echoes: ['x2 v7 bb5 - - - - - eb6 - - db6 - bb5 | x6 ab5 - - . | x2 . . . bb5 - - f5 - - g5 - bb5 | x6 v6 eb5 - - . | x2 v7 g5 - - - - - bb5 - - c6 - db6 | x6 v8 f6! - x2 db6 - bb5 x6 ab5 | v6 bb5 - - x2 f5 - ab5 | x6 f5 - - .', 'x2 v7 g5 - - - - - bb5 - - c6 - bb5 | x6 f5 - - . | x2 . . . eb5 - - g5 - - bb5 - c6 | x6 v6 ab5 - - . | x2 v7 bb5 - - - - - eb6 - - f6 - eb6 | x6 v8 db6! - x2 bb5 - ab5 x6 f5 | v6 db6 - - x2 bb5 - ab5 | x6 ab5 - - .'],
        air: pads(CH.C, 24, 'eb3', 'g4'),
        root: 'x6 v5 eb2 - - - | eb2 - - - | eb2 - - - | eb2 - - - | eb2 - - - | eb2 - - - | bb2 - - - | db3 - - -',
        step: 'x6 v5 eb2 - - - | eb2 - - - | eb2 - - - | eb2 - - - | eb2 - - - | eb2 - - - | bb2 - - - | v7 db3 - ab2 x2 db2 - ab2',
        stones: 'x6 v7 . . u . | . . . . | . . . u | . . . . | . u . . | . . . . | . . . . | . . u .',
        big: 'x6 . . . . | . . . . | . . . . | . . . . | . . . . | . . . . | v5>8/2 b . . . | b . b x2 b, b, b',
        teeth: fig(CH.C, STEEP, 'c3'),
        fall: 'x2 e . . . . . . . . . . . | . . . . . . e, . . . . .',
        anvil: 'x6 v5 . . j . | . . . .',
      },
      auto: [{ part: 'air', what: 'cut', at: [[0, 600], [3, 1500], [5, 700], [8, 1800]] }],
    },
    D: {
      bars: 8,
      parts: {
        brass: ['x6 v8 eb5! - bb4 - | g4 bb4 eb5 f5 | v9 g5! - - - | x2 f5 - eb5 x6 c5 - x2 ab4 - c5 | v8 x6 eb5! - bb4 - | x2 ab4 - db5 f5 - ab5 x6 - f5 | v9 ab5! - x2 g5 - f5 x6 db5 | v8 eb5 - - -', 'x6 v8 eb5! - bb4 - | g4 bb4 eb5 f5 | v9 g5! - - x2 bb5 - g5 | x6 eb5 - c5 - | v8 bb4! - eb5 - | x2 db5 - f5 ab5 - f5 x6 - db5 | v9 c5 - x2 db5 - f5 x6 ab5 | v8 g5 - - -'],
        second: 'x6 v7 bb4 - g4 - | eb4 g4 bb4 bb4 | eb5 - c5 - | c5 - ab4 - | g4 - bb4 - | f4 - ab4 - | eb5 - bb4 - | g4 - bb4 -',
        echoes: 'x6 v6 . . . . | . . . . | . . eb6 - | c6 - ab5 - | . . . . | . . x2 . . . db6 - ab5 | x6 eb6 - f6 - | eb6 - - -',
        harp: fig(CH.D, 'x2 v6 1 3 5 4 6 5 7 6 5 4 5 3', 'bb2'),
        air: pads(CH.D, 24, 'eb3', 'g4'),
        root: ground(CH.D, 'x6 v7 1 - - -', HOLD2),
        step: ground(CH.D, "x6 1! - 3 x2 1 . 1' | x6 1! x2 . . 1' x6 3 -", PUSH2),
        big: 'x2 b! . . b, . t, b . . t . t, | b! . . . . t, b . t, b . t',
        stones: 'x2 x . x, x x, x, x . x, x x, x,',
        anvil: 'x2 j! . . . . j, j . . . j, .',
        stabs: fig(CH.D, "x2 1+3! - . . . 1+3' . . . 1+3 - . | x2 . . . . . . 1+3! - . . . 1+3'", 'c3'),
        teeth: fig(CH.D, STEEP, 'c3'),
        fall: 'x2 e! . . . . . e . . t, t, t',
      },
      fills: { big: ['x2 b! t, t t . t b! . t t t t'] },
    },
    Z: {
      bars: 4,
      parts: {
        brass: 'x6 v5 eb4 x2 - - f4 x6 bb4 - | - - . . | . . . . | . . . .',
        echoes: 'x6 v4 . . . . | . x2 eb5 - f5 x6 bb5 - | - . . . | . . . .',
        harp: fig('Eb | Db/Eb', 'x2 v5>3/2 1 3 4 5 4 3 1 3 4 5 4 3', 'eb3') + ' | x2 v3 eb3 . . bb3 . . eb4 . . g4 . . | bb4 - - - - - - - - - - -',
        air: pads(CH.Z, 24, 'eb3', 'g4'),
        root: 'x6 v5 eb2 - - - | eb2 - - - | eb2 - - - | - - - .',
        step: 'x6 v5 eb2 - - - | eb2 - - - | eb2 - - - | - - - .',
      },
      auto: [{ part: 'air', what: 'vol', at: [[0, 1], [2, 0.8], [4, 0]] }],
    },
  },
  form: { intro: ['I'], loop: ['A', 'B', 'A2', 'C', 'D'] },
  forms: { tail: { loop: ['Z'] } },
  rest: { after: 2, gap: [16, 28] },
};
