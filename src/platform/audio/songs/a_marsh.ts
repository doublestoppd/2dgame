// The marsh: a low reed that keeps stepping on the raised fourth (C sharp in G dorian) and pulling its boot out again.
// 3/4 in crooked sixteenths. The wood blocks are never where the foot is, and the bass slides instead of stepping.
//
//  A   the reed's grumble: down into the mud, half way up, and once a bright look over the reeds.
//  B   the bass has the word. It begins Oswin's sentence and sinks before the last note, every time.
//  C   blocks and frogs: two croaks a fourth apart who never agree on the beat.

import type { Piece } from '../format';
import { fig, pads } from '../helpers';
import { gentle, low } from './a_tools';

const CH = {
  I: 'Gm | Gm | Gm | D7',
  A: 'Gm | C | Gm | Dm | Gm | Bb | C . D | Gm',
  A2: 'Gm | C | Eb | Dm | Gm | Bb | C . D7 | Gm',
  B: 'Gm | C | Gm | F | Bb | C | Dm | Dm',
  B2: 'Gm | F | Eb | F | Bb | C | Am7 | D',
};
/** Danger: something in the mud takes one step, from just below the note on to it, and waits. */
const LURCH: Record<string, [string, string]> = { Eb: ['d4', 'eb4'], F: ['b3', 'c4'] };
const lurch = (ch: string): string => ch.split('|').map((c, i) => {
  const [a, b] = LURCH[c.trim()] ?? ['c#4', 'd4'];
  return i % 2 ? `x1 . . . . . ${a} ${b}! . . ${a}, ${b} .` : `x1 . . ${a} ${b}! . . . . . . ${a}, ${b}!`;
}).join(' | ');

// The bass's half, twice: each time the section comes round (as B or as D) it is the other one.
const B_MUD = ['x2 v9 g2 a2 bb2 d3 - - | . . . . e3 g2 | g2 a2 bb2 d3 - - | . . . . f2 a2 | bb2 c3 d3 f3 - - | . . . . c3 g2 | d3 - ~c3 ~a2 ~f2 - | d2 - - - . .', 'x2 v9 g2 a2 bb2 d3 - - | . . . . f3 c3 | eb3 - d3 bb2 - - | . . . . c3 a2 | bb2 c3 d3 f3 - - | . . . . g3 e3 | a2 - ~c3 ~e3 ~g3 - | f#3 - ~d3 - . .'];
// The answers are the tune's own turn (a step, a step, and the drop of a fourth), each time from another height.
const B_REED = ["x2 v6 . . . . . . | . . e5 x1 d5 c5 x2 g4 - | . . . . . . | . . a4 x1 g4 f4 x2 c4 - | . . . . . . | . . g4 x1 c5 d5 x2 e5 - | v7 . . f5! x1 e5 d5 x2 a4 - | d4 - . a4' a4' .", "x2 v6 . . . . . . | . . a5 x1 g5 f5 x2 c5 - | . . . . . . | . . c5 x1 bb4 a4 x2 f4 - | . . . . . . | . . e5 x1 d5 c5 x2 g4 - | v7 . . g5! x1 e5 d5 x2 c5 - | a4 - . f#4' d4' ."];
const B_ORGAN = ['x2 v6 . . . . . g3+bb3+d4\' | . e3+g3+c4\' . . . . | . . . . . g3+bb3+d4\' | . f3+a3+c4\' . . . . | . . . . . f3+bb3+d4\' | . e3+g3+c4\' . . . . | . f3+a3+d4\' . f3+a3+d4\' . . | . f3+a3+d4\' . . . .', 'x2 v6 . . . . . g3+bb3+d4\' | . f3+a3+c4\' . . . . | . . . . . g3+bb3+eb4\' | . f3+a3+c4\' . . . . | . . . . . f3+bb3+d4\' | . e3+g3+c4\' . . . . | . g3+a3+c4\' . g3+a3+c4\' . . | . f#3+a3+d4\' . . . .'];
const B_BUBBLE = ["x1 v6 . . . . . . . . . g5' . d5' | . . . . . . . . . . . . | . . . . . . . . . bb4' . d5' | . . . . . . . . . . . . | . . . . . . . . . f5' . d5' | . . . . . . . . . . . . | . . . a4' . . . d5' . . . . | . . . . . a4' . . d4' . . .", 'x1 .'];
const B_CREEP = [lurch(CH.B), lurch(CH.B2)];
/** The organ of the first section: four bars for everyone, the other four only for those who walk. */
const half = (ch: string, which: 0 | 1): string => pads(ch, 12, 'f#3', 'f4').split('|')
  .map((b, i) => (i < 4 ? 0 : 1) === which ? b.trim() : 'x4 . . .').join(' | ').replace(/^x1 /, 'x1 v5 ').replace(/\| x1 /, '| x1 v5 ');
const turned = (two: string[]): string[] => [two[1]!, two[0]!];

export const marsh: Piece = gentle({
  id: 'marsh',
  role: 'region',
  metre: '3/4',
  bpm: 84,
  beat: 4,
  bar: 12,
  swing: 0.28,
  swingUnit: 1,
  key: 'g',
  mode: 'dorian',
  v: 1.08,
  echo: { beats: 0.75, fb: 0.25, tone: 1500, wide: true },
  parts: {
    reed: { inst: 'reed', v: 1, pan: -0.1, echo: 0.22 },
    organ: { inst: 'organ', v: 0.55, pan: 0.2, echo: 0.2 },
    organ2: { inst: 'organ', v: 0.6, pan: 0.2, echo: 0.2, layer: 'full' },
    mud: { inst: 'bass', v: 0.85 },
    blocks: { inst: 'drums', v: 0.6, pan: -0.34, echo: 0.2 },
    frogs: { inst: { of: 'reed', cut: 1100, a: 0.01, vib: 0 }, v: 0.5, pan: 0.42, echo: 0.3 },
    bubble: { inst: 'marimba', v: 0.9, pan: 0.36, echo: 0.3, layer: 'full' },
    hand: { inst: 'drums', v: 1.5, layer: 'full' },
    reeds: { inst: 'drums', v: 0.45, pan: 0.25, layer: 'full' },
    gnat: { inst: 'fiddle', v: 0.5, pan: 0.3, echo: 0.3, layer: 'full' },
    maw: { inst: 'growl', v: 0.55, pan: -0.15, layer: 'danger' },
    creep: { inst: { of: 'fiddle', a: 0.012, d: 0.16, s: 0.35, r: 0.06, cut: 1700, vib: 0 }, v: 1.1, pan: 0.2, layer: 'danger' },
    deep: { inst: 'drums', v: 0.8, layer: 'danger' },
  },
  sections: {
    I: {
      bars: 4,
      parts: {
        blocks: 'x1 v5>7/4 . w . . . . q . . . . . | . . . w . . . . . q . . | . w . . . . q . . . w . | . . . w . q . . . q w .',
        mud: 'x2 v5 g2 - - - ~d2 - | g2 - - - - - | g2 - - ~a2 ~bb2 - | d2 - - - ~f#2 -',
        organ: `x12 v3 g3+bb3+d4 | v4 g3+bb3+d4 | g3+bb3+d4 | f#3+c4+d4`,
        frogs: "x2 v5 . . . . . . | . . . . g3' . | . . . . . . | . d3' . g3' . .",
        hand: 'x2 v4>7/4 f . . . . . | f . . . g, . | f . . f, . . | f . g, f . g',
        creep: lurch(CH.I),
        deep: 'x2 e . . . b, .',
      },
    },
    A: {
      bars: 8,
      parts: {
        reed: ['x2 v7 g4! - bb4 x1 a4 g4 x2 d4 - | e4 - g4 - - . | g4 - bb4 x1 c#5 d5 x2 bb4 - | a4 - f4 - - . | v8 d5! - x1 c#5 d5 x2 bb4 g4 - | f4 - bb4 d5 f5 - | v7 e5 - x1 d5 c5 x2 g4 a4 f#4 | g4 - - - . .', 'x2 v7 g4! - bb4 x1 a4 g4 x2 d4 x1 c#4 d4 | x2 e4 - c4 - - . | g4 - bb4 x1 c#5 d5 x2 g5 - | f5 - d5 - - . | v8 d5! - x1 c#5 d5 x2 bb4 g4 - | bb4 - d5 f5 - x1 d5 bb4 | x2 v7 c5 - x1 bb4 a4 x2 g4 f#4 a4 | g4 - - - . .'],
        organ: half(CH.A, 0),
        organ2: half(CH.A, 1),
        mud: ['x2 v7 g2! - - ~d3 ~g2 - | c3 - - . g2 - | g2! - - ~bb2 ~d3 - | d3 - - ~c3 ~a2 - | g2! - - ~d3 ~g2 - | bb2 - - . f2 - | c3 - e3 - d3 ~c3 | g2 - - . d2 -', 'x2 v7 g2! - - ~a2 ~bb2 - | c3 - - ~g2 ~e2 - | g2! - - . d3 - | d3 - - ~a2 ~f2 - | g2! - - ~a2 ~bb2 - | bb2 - - ~a2 ~f2 - | c3 - g2 - d3 ~a2 | g2 - - . d3 ~c3'],
        blocks: ['x1 . w . . . q . . . . w . | . . . w . . . q . . . .', 'x1 . . . w . . . . . q . . | . w . . . . . q . w . .'],
        frogs: "x2 v4 . . . . . . | . . . . . . | . . . . . . | . . . . . d3' | . . . . . . | . . . . . . | . . . . . . | . . . g3' . d3'",
        bubble: fig(CH.A, "x1 v6 . . . 3' . . . . . 4' . . | x1 . . . . . 4' . . . . 3' .", 'g3'),
        gnat: ['x1 .', 'x2 v5 . . . . . . | . . . . g5 x1 a5 g5 | x2 . . . . . . | . . . . a5 x1 g5 f5 | x2 . . . . . . | . . . . . . | . . . . . . | . . bb5 x1 a5 g5 x2 d5 -'],
        hand: 'x1 f! . . . . g, . . f . . g | f! . . g, . . . . f . g, .',
        reeds: 'x1 . . x . . . x, . . . x . | . . . . x . . . x, . x .',
        creep: lurch(CH.A),
        maw: low(CH.A, "x2 1! - . . 1' . | x2 1! - . 1' . .", 'd2'),
        deep: 'x2 b! . . b . . | b! . . . b b,',
      },
      fills: { hand: ['x1 f! . g . . g f . g g . g', 'x1 f! . . f . g, . g . f g .'], blocks: ['x1 . w . q . w . . q . w .'] },
    },
    B: {
      bars: 8,
      parts: {
        // One, two, three, five ... and no four.
        mud: B_MUD,
        reed: B_REED,
        organ: B_ORGAN,
        blocks: 'x1 . . . . . . . w . . q . | . w . . . . . . . . . . | . . . . . . . q . w . . | . . . w . . . . . . . .',
        bubble: B_BUBBLE,
        gnat: 'x2 v4 . . . . . . | . . . . . . | . . . . . . | . . . . . . | f5 - - - - - | g5 - - - - - | . . . . . . | . . . . . .',
        hand: 'x1 f . . . f, . . . g . . g, | f . . g . . . . . . f, .',
        reeds: 'x1 . . x . . . x . . . x, . | . . x, . . . x . . x . .',
        creep: B_CREEP,
        deep: 'x2 b! . . . b . | . . b . . b,',
      },
      fills: { hand: ['x1 f . g . f g . g f . g g'] },
    },
    A2: {
      like: 'A',
      bars: 8,
      parts: {
        reed: 'x2 v8 g4! - bb4 x1 a4 g4 x2 d5 - | c5 - g4 - x1 e4 g4 x2 c5 | bb4 - g4 x1 c#5 d5 x2 eb5 - | d5 - a4 - - . | v9 g5! - x1 c#5 d5 x2 d5 bb4 - | f5 - d5 bb4 - x1 c5 d5 | x2 v8 e5 - x1 g5 e5 x2 c5 a4 c5 | bb4 - g4 - . .',
        organ: half(CH.A2, 0),
        organ2: half(CH.A2, 1),
        mud: 'x2 v7 g2! - - ~d3 ~g2 - | c3 - - ~d3 ~e3 - | eb3 - - ~d3 ~bb2 - | d3 - - ~a2 ~f2 - | g2! - - ~d3 ~g3 - | bb2 - - ~c3 ~d3 - | c3 - g2 - d3 ~f#2 | g2 - - . d2 -',
        bubble: fig(CH.A2, "x1 v6 . . . 3' . . 4' . . 5' . . | x1 . . 4' . . 5' . . 4' . 3' .", 'g3'),
        gnat: 'x2 v5 . . . . . . | e5 - - - - . | g5 - - - - - | f5 - - - - . | . . . . . . | d5 - - - f5 - | g5 - - - f#5 - | g5 - - - . .',
        creep: lurch(CH.A2),
        maw: low(CH.A2, "x2 1! - . . 1' . | x2 1! - . 1' . .", 'd2'),
      },
    },
    // Dusk among the frogs. Mind the gaps.
    C: {
      bars: 8,
      parts: {
        frogs: ["x1 v7 g3' . g3' . . . . . . . . . | . . . . . d3' . d3' . . . . | . . . . . . g3' . g3' . . . | . d3' . d3' . . . . . . g3' . | g3' . . . . . . d3' . . . . | . . . . . . . . . . . . | . . . g3' . d3' . . g3' . d3' . | . . . . . . . . . . . .", "x1 v7 . . . . g3' . g3' . . . . . | . d3' . d3' . . . . . . . . | . . g3' . . . . . d3' . . . | . . . . g3' . g3' . d3' . . . | . . . . . . . . . . . . | g3' . d3' . . . . . . . . . | . . . . . . . d3' . d3' . g3' | . . . . . . . . . . . ."],
        blocks: ['x1 v7 . . . . w . . . . q . . | . w . . . . . . . . q . | . . . q . . . . . . . w | . . . . . w . q . . . . | . . . w . . q . . w . . | . q . . . w . . . . w . | . . q . . . . w . . . . | . w . q . . w . q . w q', 'x1 v7 . w . . . . . . q . . . | . . . . . . w . . . q . | . . . . . q . . . w . . | w . . . . . . . . . . q | . . w . . q . . w . . . | . . . . w . . q . . w . | . q . . . . . . . . . . | . . w . q . w . . q w q'],
        mud: 'x2 v6 g2 - - - - - | - - - - . . | g2 - - - - - | - - - ~c#3 ~d3 - | g2 - - - - - | bb2 - - - ~a2 - | c3 - - - ~c#3 - | d3 - - - . .',
        reed: ['x2 v4 . . . . . . | . . . . . . | . . . . . . | . . . . . . | d4 - - - - x1 c#4 d4 | x2 f4 - - - d4 - | e4 - - - g4 - | f#4 - - - . .', 'x2 v4 . . . . . . | . . . . . . | . . . . . . | . . . . . . | bb4 - - - - x1 a4 g4 | x2 f4 - - - bb4 - | g4 - - - e4 - | a4 - - - . .'],
        reeds: 'x1 v5 . . . . . . x . . . . . | . . . . . . . . . . . .',
        hand: 'x2 . . . . . . | . . . . . . | . . . . . . | . . . . . . | . . . . . . | . . . . . . | v4>7/2 f . . . f, . | f . g, f g g',
        creep: 'x1 v6 . . . . . c#4 d4! . . . . . | . . . . . . . . . . . .',
        deep: 'x2 b . . . . . | . . . b, b .',
      },
    },
    D: {
      like: 'B',
      bars: 8,
      parts: {
        gnat: turned(['x2 v6 . . . d5 - - | c5 - - - - - | . . . bb4 - - | a4 - - - - - | . . . bb5 - - | g5 - - - - - | a5 - - - f5 - | d5 - - - . .', 'x2 v6 . . . bb4 - - | a4 - - - - - | . . . g5 - - | f5 - - - - - | . . . d5 - - | c5 - - - - - | e5 - - - g5 - | f#5 - - - . .']),
        maw: turned(['x2 v6 . . . . . . | . . . . c2 g1 | . . . . . . | . . . . f2 a2 | . . . . . . | . . . . e2 c2 | d2 - . . . . | d2 - . . . .', 'x2 v6 . . . . . . | . . . . f2 c2 | . . . . . . | . . . . c2 a1 | . . . . . . | . . . . g2 e2 | a1 - . . . . | d2 - . . . .']),
        mud: turned(B_MUD),
        reed: turned(B_REED),
        organ: turned(B_ORGAN),
        bubble: turned(B_BUBBLE),
        creep: turned(B_CREEP),
      },
    },
    Z: {
      bars: 4,
      parts: {
        reed: 'x2 v5 g4 - bb4 x1 a4 g4 x2 d4 - | - - - . . . | . . . . . . | . . . . . .',
        mud: 'x2 v5 g2 - - - - - | g2 - - - ~d2 - | g2 - - - - - | - - - - - .',
        frogs: "x2 v5 . . . . . . | . . . g3' . . | . . d3' . . . | . . . . g3' .",
        blocks: 'x1 v5 . . . w . . . . . . . . | . q . . . . . . . . . . | . . . . . . . . . w . . | . . . . . . . . . . . .',
      },
    },
  },
  form: { intro: ['I'], loop: ['A', 'B', 'A2', 'C', 'D'] },
  forms: { tail: { loop: ['Z'] } },
  rest: { after: 2, gap: [12, 24] },
}, { reed: 0.85, mud: 0.66, blocks: 0.8 });
