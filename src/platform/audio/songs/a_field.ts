// The south, Willowbrook's land: the original adventure tune, G major, kept note for note and given room to travel.
//
// What to listen for:
//  A A2 B B2  the old tune as it was, with a bass an octave higher that also a small speaker can play.
//  C          the wind drops: a lute alone, in E minor, over its own thumb. One bar of B major lets the evening in.
//  A3 A4      the tune again, a little ornamented, and now a whistle above it.
//  D          the whistle has the hero's motif; the old lead becomes the second voice under it.
//  B3 B4      home stretch, both voices.

import { pieceFromTrack, type Piece } from '../format';
import { fig, pads } from '../helpers';
import { low } from './a_tools';

const old = pieceFromTrack('field', 2);
const CH = {
  I: 'G | C/G | G | D',
  A: 'G | G | C | D',
  A2: 'G | Em | C . D . | G',
  B: 'Em | C | G | D',
  B2: 'Em | C | Am | D',
  C: 'Em | D | C | B7 | Em | Am | D | Dsus4',
  D: 'G | Em | C | D | G/B | C | Am . D . | G',
  T: 'Em | C | Am | D',
};
const STRIDE = "x2 1! - . 1' 3 - 1' . | x2 1! - . 3' 4 - 3' .";
const ROLL = 'x1 1! 1, 1 1, 1! 1, 3 1, 1! 1, 1 1, 1! 3, 2 1,';
const SHAKE = 'x1 x . x, x x . x, . x . x, x x . x, x,';
const MARCH = 'x1 s! . s, s, s . s, . s! . s, s, s s, s . | s! . s, s, s . s, . s! s, s . s s, s s';

/** What every four-bar line of the old tune gets underneath. */
const under = (ch: string, stride = STRIDE): Record<string, string> => ({
  walk: low(ch, stride, 'g2'),
  soft: low(ch, 'x2 1 - - - 3, - - -', 'g2'),
  teeth: fig(ch, ROLL, 'g2'),
});
const CAR = { shake: SHAKE, march: MARCH, deep: 'x4 b! . b, b | b! . b b,' };

export const field: Piece = {
  ...old,
  role: 'region',
  v: 1.05,
  echo: { beats: 0.75, fb: 0.22, tone: 2200, wide: true },
  parts: {
    l: { ...old.parts.l!, echo: 0.14 },
    h: { ...old.parts.h!, pan: 0.22 },
    b: { inst: 'chipbass', v: 0.53 },
    d: { ...old.parts.d!, layer: 'full' },
    whistle: { inst: 'whistle', v: 0.62, pan: -0.3, echo: 0.35 },
    lute: { inst: 'lute', v: 0.95, pan: 0.12, echo: 0.3 },
    thumb: { inst: 'lute', v: 0.55, pan: -0.12, echo: 0.2 },
    soft: { inst: 'bass', v: 0.5, layer: 'calm' },
    walk: { inst: 'pluckbass', v: 0.82, layer: 'full' },
    air: { inst: 'pad', v: 0.5, pan: 0.2, layer: 'full&!danger' },
    shake: { inst: 'drums', v: 0.6, pan: 0.3, layer: 'full' },
    teeth: { inst: 'tremolo', v: 0.75, pan: -0.25, layer: 'danger' },
    march: { inst: 'drums', v: 0.42, pan: -0.2, layer: 'danger' },
    deep: { inst: 'drums', v: 0.7, layer: 'danger' },
  },
  sections: {
    I: {
      bars: 4,
      parts: {
        thumb: fig(CH.I, 'x2 v5 1 3 2+4 3 1 3 2+4 3 | x2 v6 1 3 2+4 3 1 5, 4 3', 'g3'),
        b: low(CH.I, 'x2 v5 1 - - - 1 - - -', 'g1'),
        ...under(CH.I, "x2 v5 1 - - - 1 - 3' ."),
        whistle: 'x2 v4>6/4 . . . . . . . . | . . . . g5 - e5 - | d5 - - - - . . . | . . a5 - - f#5 - .',
        ...CAR,
        d: 'x2 v5>7/4 k . . . k . . h | k . . h k . h . | k . h . s . h h | k . h . s s s s',
      },
    },
    A: { ...old.sections.A!, parts: { ...old.sections.A!.parts, ...under(CH.A), ...CAR, air: pads(CH.A, 16, 'e3', 'f#4') } },
    A2: { ...old.sections.A2!, parts: { ...old.sections.A2!.parts, ...under(CH.A2), ...CAR, air: pads(CH.A2, 16, 'g3', 'g4') } },
    B: {
      ...old.sections.B!,
      parts: {
        ...old.sections.B!.parts, ...under(CH.B, "x2 1! - 1' 1 - 3 1' . | x2 1! - 1' 3 - 4 3' ."), ...CAR, air: pads(CH.B, 16, 'g3', 'g4'),
        whistle: ['x1 .', 'x2 v5 . . . . . . . . | . . . . . . g5 e5 | . . . . . . . . | . . . . . . . .'],
      },
    },
    B2: { ...old.sections.B2!, parts: { ...old.sections.B2!.parts, ...under(CH.B2, "x2 1! - 1' 1 - 3 1' . | x2 1! - 1' 3 - 4 3' ."), ...CAR, air: pads(CH.B2, 16, 'g3', 'g4') } },
    // Sitting on a wall for a moment.
    C: {
      bars: 8,
      key: 'e',
      mode: 'minor',
      parts: {
        lute: [
          `x2 v7 e5 - d5 b4 - g4 b4 - | a4 - - f#4 - - d4 - | v6>8/4 g4 - a4 b4 - c5 e5 - | d#5 - - - b4 - - .
           | v8 e5 - f#5 g5 - e5 b4 - | v7 c5 - - a4 - c5 e5 - | v6 d5 - x1 e5 f#5 x2 d5 - a4 f#4 - | a4 - - - g4, - - .`,
          `x2 v7 e5 - x1 d5 e5 x2 b4 - g4 b4 - | a4 - - f#4 - a4 d5 - | v6>8/4 e5 - d5 c5 - b4 g4 - | f#4 - - - a4 - b4 -
           | v8 g5 - f#5 e5 - b4 g4 - | v7 a4 - c5 e5 - d5 c5 - | v6 d5 - - a4 - f#4 d4 - | g4 - - - a4, - - .`,
        ],
        thumb: fig(CH.C, 'x2 v5 1 . 3 . 2 . 3 . | x2 1 . 3 . 4 . 3 .', 'd3'),
        walk: low(CH.C, 'x2 v5 1 - - - - - . .', 'g2'),
        soft: low(CH.C, 'x2 v5 1 - - - - - . .', 'g2'),
        shake: 'x2 v4 . . x . . . x . | . . x . . x, x .',
        teeth: fig(CH.C, ROLL, 'd3'),
        deep: 'x4 b . b, . | b . b, b',
      },
    },
    A3: {
      bars: 4,
      like: 'A',
      parts: {
        l: ['x2 g4 - b4 d5 - b4 d5 g5 | f#5 - x1 e5 f#5 x2 d5 b4 - d5 - | e5 - g5 e5 - c5 e5 g5 | x1 f#5 g5 x2 f#5 e5 d5 - - a4 -', 'x2 g4 - b4 d5 - b4 d5 g5 | a5 - f#5 d5 b4 - d5 - | e5 - x1 g5 a5 x2 g5 - e5 c5 e5 | d5 - e5 f#5 - - a5 -'],
        whistle: ['x2 v6 . . . . . . . . | . . . . b5 - d6 - | c6 - - - - - b5 - | a5 - - - f#5 - - .', 'x2 v6 b5 - - - - - . . | d6 - - - - - b5 - | c6 - - - g5 - - - | a5 - - - d6 - - .'],
        walk: low(CH.A, "x2 1! - 2 - 3 - 4 3' | x2 4! - 3 - 2 - 1 1'", 'g2'),
      },
    },
    A4: {
      bars: 4,
      like: 'A2',
      parts: {
        whistle: ['x2 v6 d5 - - - g5 - - - | . . . . g5 - b5 - | c6 - b5 c6 d6 - - - | b5 - - - - - . .', 'x2 v6 . . . . . . . . | g5 - - - - - b5 - | . . . . . . . . | b5 - - - g5 - . .'],
        walk: low(CH.A2, "x2 1! - 2 - 3 - 4 3'", 'g2'),
      },
    },
    // The road seen from the hill.
    D: {
      bars: 8,
      parts: {
        whistle: [
          `x2 v8 g5 - d5 - b4 d5 g5 a5 | b5 - - - - - g5 - | e5 - g5 - c6 - b5 g5 | a5 - - - f#5 - d5 - | g5 - d5 - b4 d5 g5 a5 | v9 b5 - - c6 - - d6! - | v8 c6 - a5 - f#5 - a5 - | v7 g5 - - - - - . .`,
          `x2 v8 g5 - d5 - b4 d5 g5 a5 | b5 - - - d6 - b5 - | c6 - g5 - e5 - g5 c6 | b5 a5 - - f#5 - d5 - | g5 - d5 - b4 d5 g5 a5 | v9 b5 - - e6! - - d6 - | v8 c6 - a5 - f#5 - a5 - | v7 g5 - - - - - . .`,
        ],
        l: 'x2 v5 . . . . . . . . | . . e5 - d5 b4 g4 - | c5 - - - e5 - - - | d5 - - - a4 - f#4 - | g4 - - - - - - - | . . g4 - c5 - e5 - | e5 - c5 - a4 - d5 - | b4 - - - - - . .',
        h: fig(CH.D, 'x2 1 3 4 5 4 3 4 3', 'g3'),
        b: low(CH.D, 'x2 1 - . 1 1 - 3 .', 'g1'),
        ...under(CH.D, "x2 1! - 2 - 3 - 4 3' | x2 1! - . 1' 3 - 2 ."),
        ...CAR,
        air: pads(CH.D, 16, 'g3', 'g4'),
        d: 'x2 k . h . s . h k | k . h h s . h .',
      },
      fills: { d: ['x2 k . h . s . x1 s s, s s', 'x2 k . t t s . t s'] },
    },
    B3: {
      bars: 4,
      like: 'B',
      parts: {
        l: 'x2 e5 - . e5 g5 - b5 - | a5 - x1 g5 a5 x2 g5 e5 - c5 e5 | d5 - . d5 g5 - b5 - | a5 - f#5 - d5 e5 f#5 -',
        whistle: ['x2 v6 . . . . . . . . | . . . . g5 - c6 - | . . . . . . . . | d6 - - - a5 - - .', 'x2 v6 . . . . . . . . | c6 - - - g5 - - - | . . . . . . . . | f#5 - - - a5 - - .'],
        h: fig(CH.B, 'x2 1 3 5 3 4 3 5 3', 'd3'),
      },
    },
    B4: {
      bars: 4,
      like: 'B2',
      parts: {
        whistle: ['x2 v7 g5 - - - b5 - - - | g5 - - - e5 - - - | c6 - - - a5 - - - | . . . . . . . .', 'x2 v7 e5 - - - g5 - - - | c6 - - - g5 - - - | e5 - - - c6 - - - | . . . . . . . .'],
        h: fig(CH.B2, 'x2 1 3 5 3 4 3 5 3', 'd3'),
      },
    },
    T: {
      bars: 4,
      parts: {
        l: ['x2 v6 b5 - - - g5 - e5 - | e5 - - - c5 - - . | v5 c5 - - e5 - a5 g5 - | f#5 - - - d5 - a4 .', 'x2 v6 g5 - - - e5 - b4 - | c5 - - - g4 - - . | v5 a4 - - c5 - e5 a5 - | f#5 - - - a4 - d5 .'],
        thumb: fig(CH.T, 'x2 v6 1 3 2+4 3 1 3 5 4', 'd3'),
        b: low(CH.T, 'x2 v6 1 - - - 1 - 3 -', 'g1'),
        ...under(CH.T, "x2 v6 1 - - - 3 - 1' ."),
        air: pads(CH.T, 16, 'g3', 'g4'),
        d: 'x2 v5 k . . h s . . h | k . . h s . h .',
        ...CAR,
      },
    },
    Z: {
      bars: 4,
      parts: {
        whistle: 'x2 v5 . . . . g5 - d5 - | b4 - - - - - - - | - - . . . . . . | . . . . . . . .',
        thumb: `${fig('G | Gsus2', 'x2 v5 1 3 2+4 3 1 3 5 4', 'g3')} | x2 v4 g3 . d4 . g4 . b4 . | g4+b4+d5 - - - - - - -`,
        soft: 'x2 g2 - - - - - - - | g2 - - - - - - - | g2 - - - - - - - | - - - - . . . .',
        walk: 'x2 g2 - - - - - - - | g2 - - - - - - - | g2 - - - - - - - | - - - - . . . .',
      },
    },
  },
  form: { intro: ['I'], loop: ['A', 'A2', 'B', 'B2', 'C', 'A3', 'A4', 'D', 'B3', 'B4', 'T'] },
  forms: { tail: { loop: ['Z'] } },
  rest: { after: 2, gap: [12, 22] },
};
