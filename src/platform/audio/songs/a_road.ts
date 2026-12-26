// The crossroads and the plains: a swung walking tune in D mixolydian, 104 to the minute. Everyone is on the way somewhere.
//
// Its trait: two short steps on one note, then a stride, always in long-short eighths over a bass that never stands still.
//  A   the fiddle asks, the reed answers in its rests.    A2  the reed leads, the fiddle comments.
//  B   people going the other way: the hero's motif upside down.
//  C   only the bass and the tapping of sticks; the bass has the tune's own first step, then goes its way.
//  D   two travellers side by side: fiddle and reed together, the highest point of the walk.

import type { Piece } from '../format';
import { fig, pads } from '../helpers';
import { gentle, octave } from './a_tools';

const CH = {
  I: 'D | C | G | D',
  A: 'D | C | G | D | D | C | Am . G . | D',
  A2: 'D | Am | C | G | D/F# | G | Em . Am . | D',
  B: 'G | Em | C | Am | G/B | Em | C . A7 . | D',
  C: 'D | D | G | G | Em | C | D | A7',
  D: 'Bm | G | D | A | Bm | C | G . A . | D',
};
const TUNE = `x2 v7 a4' a4' d5! - f#5 - e5 d5 | c5 - e5 g5 - - . . | b4' b4' d5! - g5 - f#5 e5 | f#5 - - - . . . . | v7>8/2 a4' a4' d5! - f#5 - a5 g5 | e5 - g5 c6! - - b5 g5 | v7 a5 - g5 e5 d5 - b4 c5 | d5 - - - . . . .`;
const TUNE2 = `x2 v7 a4' a4' d5! - f#5 - x1 e5 f#5 x2 d5 | c5 - e5 g5 - e5, . . | b4' b4' d5! - g5 - a5 b5 | a5 - f#5 - . . . . | v7>8/2 a4' a4' d5! - f#5 - a5 g5 | e5 - g5 c6! - d6 b5 g5 | v7 a5 - g5 e5 x1 d5 e5 x2 d5 b4 c5 | d5 - - - . . . .`;
const REED = `x2 v8 a4' a4' d5! - f#5 - e5 d5 | e5 - c5 a4 - - . . | g4' g4' c5! - e5 - d5 c5 | d5 - - b4 - - . . | a4' a4' d5! - f#5 - a5 g5 | b5! - g5 d5 - - e5 f#5 | g5 - e5 b4 c5 - d5 e5 | f#5 - d5 - . . . .`;
/** The tune an octave down on the marimba, without the passing notes that would sit on the lute's chord. */
const along = (tune: string): string => octave(tune, -1).replace('g4 - f#4 e4 |', 'g4 - - . |').replace('- - b4 g4', '- - - g4').replace('- d5 b4 g4', '- - - g4');
const WALK = `x2 d3! - f#3 - a3 - f#3, d3 | c3! - e3 - g3 - e3, c3 | g2! - b2 - d3 - e3, c#3 | d3! - a2 - f#2 - a2, c#3 | d3! - f#3 - a3 - d3, d3 | c3! - g2 - e2 - g2, b2 | a2! - c3 - g2 - b2, c#3 | d3! - a2 - d2 - a2, c#3`;
const WALK2 = `x2 d3! - a3 - f#3 - e3, d3 | c3! - g3 - e3 - d3, c3 | b2! - d3 - g3 - d3, e3 | d3! - f#3 - a3 - a2, c#3 | d3! - e3 - f#3 - f#3, d3 | c3! - e3 - g3 - g2, b2 | a2! - e3 - g2 - d3, c#3 | d3! - c3 - b2 - a2, c#3`;

export const road: Piece = gentle({
  id: 'road',
  role: 'region',
  metre: '4/4',
  bpm: 104,
  beat: 4,
  bar: 16,
  swing: 0.33,
  key: 'd',
  mode: 'mixolydian',
  v: 1.03,
  echo: { beats: 0.67, fb: 0.2, tone: 2000, wide: true },
  parts: {
    fiddle: { inst: 'fiddle', v: 0.95, pan: -0.14, echo: 0.22 },
    reed: { inst: 'reed', v: 0.8, pan: 0.24, echo: 0.22 },
    lute: { inst: 'lute', v: 0.5, pan: -0.36, echo: 0.12 },
    bass: { inst: 'pluckbass', v: 0.8 },
    stick: { inst: 'drums', v: 0.5, pan: 0.2, layer: 'calm' },
    kit: { inst: 'drums', v: 1.3, layer: 'full' },
    rim: { inst: 'drums', v: 1.0, pan: 0.28, layer: 'full' },
    pluck: { inst: 'marimba', v: 0.85, pan: 0.42, echo: 0.2, layer: 'full' },
    air: { inst: 'organ', v: 0.45, pan: 0.1, layer: 'full&!danger' },
    clap: { inst: 'drums', v: 1, pan: -0.2, layer: 'danger' },
    deep: { inst: 'drums', v: 1.05, layer: 'danger' },
    stabs: { inst: 'stab', v: 0.85, pan: 0.2, layer: 'danger' },
    teeth: { inst: 'tremolo', v: 0.95, pan: -0.25, layer: 'danger' },
  },
  sections: {
    I: {
      bars: 4,
      parts: {
        bass: 'x2 v5>7/4 d3 - - - a2 - - - | c3 - - - g2 - - - | g2 - - - b2 - d3 - | d3! - c3 - b2 - a2, c#3',
        lute: fig(CH.I, "x2 v5>6/1 . . 2+3+4' . . . 2+3+4' . | x2 v6 . . 2+3+4' . . 3, 2+3+4' .", 'g3'),
        stick: 'x2 v5 z . . z, z . . z,',
        kit: 'x2 v5>7/4 k . . h k . . h | k . h h, k . h h, | k . h h, s . h h, | k . h h, s . s, s',
        rim: 'x2 . . z . . . z .',
        reed: 'x2 v5 . . . . . . . . | . . . . . . . . | . . . . . . b4 d5 | f#5 - e5 d5 - - . .',
        teeth: fig(CH.I, 'x2 1! 1, 1 1, 1! 1, 1 3', 'd3'),
        deep: 'x4 b! . b b,',
      },
    },
    A: {
      bars: 8,
      parts: {
        fiddle: [TUNE, TUNE2],
        reed: ['x2 v6 . . . . . . . . | . . . . . . c5 d5 | . . . . . . . . | . . . . a5 - f#5 d5 | . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . f#4 a4 d5 e5', 'x2 v6 . . . . . . . . | . . . . . . e5 d5 | . . . . . . . . | . . . . d5 e5 f#5 d5 | . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . a5 f#5 e5 -'],
        lute: fig(CH.A, "x2 v6 . . 2+3+4' . . . 2+3+4' . | x2 . . 1+3+4' . . . 2+3+4' .", 'g3'),
        bass: [WALK, WALK2],
        stick: 'x2 z, . z . z, . z .',
        kit: 'x2 k . h h, s . h h, | k . h h, s . h k,',
        rim: 'x2 . . . z . . z . | . . z . . . . z',
        pluck: [along(TUNE), along(TUNE2)],
        air: pads(CH.A, 16, 'f#3', 'g4'),
        clap: 'x4 . p . p',
        deep: 'x2 b! . . b b . b, .',
        stabs: fig(CH.A, "x2 . . . . . . . . | x2 . . . 1+3' . . 1+3! -", 'a2'),
        teeth: fig(CH.A, 'x2 1! 1, 1 1, 1! 1, 1 3', 'd3'),
      },
      fills: { kit: ['x2 k . h h, s . s, s', 'x2 k . t . s t, s s,'] },
    },
    A2: {
      like: 'A',
      bars: 8,
      parts: {
        reed: REED,
        fiddle: ['x2 v5 . . . . . . . . | . . . . . a5 g5 e5 | . . . . . . . . | . . . . . g5 b5 a5 | f#5 - - - - - . . | . . . . . . . . | b5 - - - a5 - g5 - | . . . . a5 - f#5 e5', 'x2 v5 . . . . . . . . | . . . . . e5 g5 a5 | . . . . . . . . | . . . . . b5 a5 g5 | a5 - - - - - . . | . . . . . . . . | g5 - - - e5 - - - | . . . . f#5 e5 d5 -'],
        lute: fig(CH.A2, "x2 v6 . . 2+3+4' . . . 2+3+4' .", 'g3'),
        bass: 'x2 d3! - f#3 - a3 - d3, b2 | a2! - c3 - e3 - a2, b2 | c3! - e3 - g3 - e3, c3 | g2! - b2 - d3 - e3, f#3 | f#3! - d3 - a2 - f#2, a2 | g2! - b2 - d3 - b2, f#2 | e2! - g2 - a2 - c3, c#3 | d3! - a2 - d2 - a2, c#3',
        pluck: octave(REED, -1),
        air: pads(CH.A2, 16, 'f#3', 'g4'),
        stabs: fig(CH.A2, "x2 . . . . . . . . | x2 . . . 1+3' . . 1+3! -", 'a2'),
        teeth: fig(CH.A2, 'x2 1! 1, 1 1, 1! 1, 1 3', 'd3'),
      },
    },
    B: {
      bars: 8,
      key: 'g',
      mode: 'major',
      parts: {
        fiddle: 'x2 v7 d5 - g5 - b5 g5 d5 c5 | b4 - - - - - . . | c5 - e5 - g5 e5 c5 b4 | a4 - - - - - . . | v8 d5 - g5 - b5 a5 g5 f#5 | g5 - e5 - b4 - d5 - | v7 e5 - c5 - c#5 - e5 - | d5 - - - - . . .',
        reed: ['x2 v6 . . . . . . . . | . . . . g5 - e5 f#5 | . . . . . . . . | . . . . e5 - d5 c5 | b4 - - - d5 - - - | b4 - - - g4 - - - | g4 - - - a4 - - - | . . . . f#5 e5 d5 a4', 'x2 v6 . . . . . . . . | . . . . e5 f#5 g5 - | . . . . . . . . | . . . . c5 d5 e5 - | g4 - - - b4 - - - | e4 - - - g4 - - - | c5 - - - g4 - - - | . . . . a4 d5 f#5 e5'],
        lute: fig(CH.B, 'x2 v6 1 . 3 . 5 . 3 . | x2 1 . 3 . 4 . 5 .', 'g3'),
        bass: ['x2 g2! - b2 - d3 - b2, f#2 | e2! - g2 - b2 - d3, b2 | c3! - e3 - g3 - e3, b2 | a2! - c3 - e3 - c3, a2 | b2! - d3 - g3 - d3, b2 | e3! - d3 - b2 - g2, b2 | c3! - g2 - c#3 - a2, c#3 | d3! - a2 - f#2 - d2, f#2', 'x2 g2! - d3 - b2 - a2, f#2 | e2! - b2 - g2 - a2, b2 | c3! - g3 - e3 - d3, b2 | a2! - e3 - c3 - a2, a2 | b2! - g3 - d3 - g2, b2 | e3! - g3 - b2 - d3, d3 | c3! - e3 - c#3 - e3, c#3 | d3! - e3 - f#3 - d3, f#2'],
        stick: 'x2 z . z, . z . z, .',
        kit: 'x2 k . h k, s . h . | k . h . s . h k,',
        rim: 'x2 . . z . . z . .',
        pluck: fig(CH.B, "x2 v6 . . 4' . . . 5' 4' | x2 . . 5' . . 4' . 3'", 'a3'),
        air: pads(CH.B, 16, 'e3', 'g4'),
        clap: 'x2 . . p . . . p p,',
        deep: 'x2 b! . . b . . b .',
        stabs: fig(CH.B, "x2 1+3! - . . . . . 1+3' | x2 . . . . . . . .", 'a2'),
        teeth: fig(CH.B, 'x2 1! 1, 1 1, 1! 1, 3 2', 'd3'),
      },
      fills: { kit: ['x2 k . h . s s, s s,', 'x2 k t . t s . t .'] },
    },
    // Feet and sticks.
    C: {
      bars: 8,
      parts: {
        bass: ["x2 v8 a2' a2' d3! - f#3 - e3 d3 | a2 - d3 f#3 - - e3 d3 | g2! - b2 - d3 - e3 g3 | - e3 d3 b2 - a2 g2 b2 | b2' b2' e3! - g3 - f#3 e3 | c3 - e3 g3 - - a3 g3 | d3! - a2 f#2 - a2 d3 - | a2! - b2 - c3 - c#3 -", "x2 v8 a2' a2' d3! - f#3 - a3 f#3 | d3 - a2 c4 - - b3 a3 | g2! - g2' b2 - d3 f3 - | e3 - d3 b2 - g2 a2 b2 | b2' b2' e3! - g3 - b3 g3 | e3 - g3 c4 - - a3 g3 | d3! - f#3 a3 - f#3 d3 - | a2! - b2 - c3 - c#3 -"],
        stick: 'x2 z . . z, . z z, .',
        kit: 'x2 k . . h, s . . h, | k . . k, s . h h, | k . . h, s . . h, | k . . k, s . h, s,',
        rim: 'x2 z . . z . . z . | . . z . . z z, .',
        clap: 'x2 . . p . . p . p, | . . p . . . p .',
        deep: 'x2 b! . . b . . b b,',
        teeth: fig(CH.C, 'x2 1! 1, 1 1, 1! 1, 1 3', 'd3'),
        reed: ['x1 .', 'x2 v4 . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . . . e5 g5 | a5 - f#5 d5 - - . . | . . . . . . . .'],
      },
    },
    A3: {
      like: 'A',
      bars: 8,
      parts: {
        fiddle: `x2 v8 a4' a4' d5! - f#5 - e5 d5 | c5 - e5 g5 - - c6 b5 | b4' b4' d5! - g5 - b5 a5 | f#5 - - a5 - - . . | v8>9/2 a4' a4' d5! - f#5 - a5 d6 | c6! - b5 g5 - - e5 g5 | v7 a5 - g5 e5 d5 - b4 c5 | d5 - - - . . . .`,
        reed: 'x2 v6 f#4 - - - a4 - - - | g4 - - - e5 - - - | d5 - - - b4 - - - | a4 - - f#5 - e5 d5 a4 | f#4 - - - a4 - d5 - | e5 - - - c5 - - - | c5 - - - b4 - g4 - | a4 - f#4 - a4 - - -',
        bass: WALK2,
        pluck: along(TUNE2),
        lute: fig(CH.A, "x2 v6 1, . 2+3+4' . 3, . 2+3+4' .", 'g3'),
      },
    },
    D: {
      bars: 8,
      parts: {
        fiddle: 'x2 v7 f#5 - - b5 - a5 f#5 d5 | g5 - - d5 - - b4 d5 | f#5 - - a5 - g5 f#5 d5 | e5 - - c#5 - - . . | v8>9/1 f#5 - - b5 - c#6 d6! b5 | g5 - - e5 - - c5 e5 | v7 d5 - b4 d5 e5 - c#5 e5 | d5 - - - - . . .',
        reed: ['x2 v7 d5 - - - b4 - - - | b4 - - - g4 - - - | a4 - - - d5 - - - | c#5 - - a4 - b4 c#5 e5 | d5 - - - f#5 - - - | e5 - - c5 - g4 - - | b4 - - - a4 - - - | f#4 a4 d5 - - . . .', 'x2 v7 d5 - - f#5 - - d5 - | b4 - - - d5 - g4 - | a4 - - f#4 - - a4 - | a4 - - e5 - d5 c#5 a4 | b4 - - d5 - - f#5 - | c5 - - g4 - e4 g4 - | g4 - - - c#5 - a4 - | a4 f#4 d4 - - . . .'],
        lute: fig(CH.D, 'x2 v6 1 . 3 4 . 3 5 . | x2 1 . 3 4 . 5 4 .', 'a3'),
        bass: ['x2 b2! - d3 - f#3 - d3, b2 | g2! - b2 - d3 - e3, f#3 | f#3! - d3 - a2 - d3, b2 | a2! - c#3 - e3 - c#3, a2 | b2! - d3 - f#3 - b3, b2 | c3! - e3 - g3 - e3, c3 | g2! - b2 - a2 - c#3, c#3 | d3! - a2 - d2 - a2, c#3', 'x2 b2! - f#3 - d3 - f#2, b2 | g2! - d3 - b2 - a2, g2 | f#2! - a2 - d3 - e3, f#3 | e3! - c#3 - a2 - a2, a#2 | b2! - f#3 - b3 - a3, f#3 | e3! - g3 - c3 - d3, e3 | g3! - d3 - a2 - e3, c#3 | d3! - c3 - b2 - a2, c#3'],
        stick: 'x2 z, . z . z, . z .',
        kit: 'x2 k . h h, s . h h, | k . h k, s . h h,',
        rim: 'x2 . . . z . . z . | . . z . . . . z',
        pluck: fig(CH.D, "x2 v6 . 4' . 5' . 6' . 4'", 'a3'),
        air: pads(CH.D, 16, 'f#3', 'a4'),
        clap: 'x4 . p . p',
        deep: 'x2 b! . . b b . b b,',
        stabs: fig(CH.D, "x2 1+3! - . . . . 1+3' .", 'a2'),
        teeth: fig(CH.D, 'x2 1! 1, 1 1, 1! 1, 1 3', 'd3'),
      },
      fills: { kit: ['x2 k . h h, s s, s s'] },
    },
    Z: {
      bars: 4,
      parts: {
        fiddle: "x2 v5 . . . . a4' a4' d5 - | - - . . . . . . | . . . . . . . . | . . . . . . . .",
        bass: 'x2 v5 d3 - - - a2 - - - | c3 - - - g2 - - - | g2 - - - - - a2, c#3 | d3 - - - - - . .',
        lute: `${fig('D | C | G', "x2 v5 . . 2+3+4' . . . 2+3+4' .", 'g3')} | x2 v5 d4+a4+d5+f#5 - - - - - - .`,
        stick: 'x2 v4 z . . z, z . . . | z . . . z . . . | z . . . . . . . | . . . . . . . .',
      },
    },
  },
  form: { intro: ['I'], loop: ['A', 'A2', 'B', 'C', 'A3', 'D'] },
  forms: { tail: { loop: ['Z'] } },
  rest: { after: 2, gap: [14, 24] },
}, { fiddle: 0.88, reed: 0.88, lute: 0.7, bass: 0.8 });
