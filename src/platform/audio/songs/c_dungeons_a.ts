// The first four dungeons. The old tunes are the heart (A, A2, B, B2); C, D and the returns are new.

import type { Piece } from '../format';
import { fig } from '../helpers';
import { dungeonPiece, L, R } from './c_tools';

const LOOP = ['A', 'A2', 'B', 'B2', 'C', 'A3', 'D', 'B3'];

// ---------------------------------------------------------------- Overgrown Sanctuary
// Roots: everything creeps in threes across the bar (3+3+3+3+2+2). The marimba and flute have grown in from the woods.
// D is Oswin's sentence, in a flute over a bass that only ever goes down. It stops before its last note, twice.
const D01 = {
  A: 'Em | A | Em | D', B: 'C | D | Em | Bm',
  C: 'Am7 | D | G | C | Am7 | Bm | C | B7', D: 'Em | Em/D | C#m7b5 | C | Em/B | A | D | Bm',
};
const root = 'x1 1! 1, 1, 1 1, 1, 1 1, 3, 1 1, 3, 1! 1, 5 3';
export const d01: Piece = dungeonPiece('d01', {
  v: 1,
  echo: { beats: 0.75, fb: 0.3, tone: 2200, wide: true },
  hush: { hum: 'e2', toll: 'b4' },
  parts: {
    cnt: { inst: 'marimba', v: 0.62, pan: 0.36, echo: 0.3 },
    high: { inst: 'flute', v: 0.65, pan: 0.25, echo: 0.35 },
    sol: { inst: 'flute', v: 0.9, pan: -0.1, echo: 0.45 },
    step: { inst: 'pluckbass', v: 0.95, pan: 0.1 },
    ost: { inst: 'tremolo', v: 1.1, pan: 0.2 },
  },
  sections: {
    I: {
      ch: D01.A,
      parts: {
        h: fig('Em | A | Em | D', 'x2 v5 1 . 3 4 . 3 5 .', 'd3'), b: 'x8 v6 e2 - | a1 - | e2 - | d2 a1',
        cnt: L(R, '. . . . . c#4\' e4\' g4\'', R, '. . . . . d4\' f#4\' a4\''),
        step: R, d: `x2 [. . . . . . t, .]*3 t . . h . . t t`, ost: fig(D01.A, root, 'e3'), war: 'x2 b . . b, . . b . ',
      },
    },
    A: {
      ch: D01.A,
      parts: {
        cnt: [L(". . b3' . e4' . b3' .", ". . a3' c#4' . e4' g4' a4'", ". . b3' . e4' . d4' b3'", ". . a3' d4' . f#4' a4' b4'"),
          L(". . e4' . b3' . e4' .", ". . c#4' e4' . a4' g4' e4'", ". . e4' . g4' . e4' b3'", ". . d4' a3' . d4' f#4' a4'")],
        high: L('b5 - - - - - c#6 -', 'c#6 - - - - - b5 a5', 'b5 - - - - - . .', '. . . . d6 - c#6 a5'),
        step: fig(D01.A, "x2 . . . 1' . . 3' . | x2 . . . 1' . 3' . 2'", 'e2'),
        kit: 'x2 x, . g x . . x g%', ost: fig(D01.A, root, 'e3'), war: 'x2 b! . . b . . b . | x2 . b . . b . f f',
      },
      fills: { kit: ['x2 x . g x g x x1 g g g, g'] },
    },
    A2: {
      ch: D01.A,
      parts: {
        cnt: L("e4' . b3' . e4' . . .", "a3' . c#4' . e4' . . .", "e4' . g4' . b4' . . g4'", "f#4' . d4' . a3' . . ."),
        high: L(R, '. . . . c#6 - - -', 'e6 - - - d6 - b5 -', 'a5 - - - - - . .'),
        step: fig(D01.A, "x2 . . . 1' . . 3' . | x2 . 1' . . 3' . 4' .", 'e2'),
        kit: 'x2 x, . g x . . x g%', ost: fig(D01.A, root, 'e3'), war: 'x2 b! . . b . . b . | x2 . b . . b . f f',
      },
    },
    B: {
      ch: D01.B,
      parts: {
        cnt: fig(D01.B, "x1 v6 1 . . 3 . . 5 . . 3 . . 4 . 3 .", 'c4'),
        high: L('c6 - - - - - b5 -', 'd6 - - - - - - -', 'e6 - - - - - d6 -', 'd6 - - - - - . .'),
        step: fig(D01.B, "x2 1' . . 1' . . 3' .", 'b1'),
        kit: 'x2 x x, g x x, g x x,', ost: fig(D01.B, root, 'b2'), war: 'x2 b! . . b . . b . | x2 b . . b . . f, f',
      },
    },
    B2: {
      ch: D01.B,
      parts: {
        cnt: fig(D01.B, "x1 v6 5 . . 4 . . 3 . . 4 . . 3 . 1 .", 'c4'), high: null,
        step: fig(D01.B, "x2 1' . . 1' . . 3' .", 'b1'),
        kit: 'x2 x x, g x x, g x x,', ost: fig(D01.B, root, 'b2'), war: 'x2 b! . . b . . b . | x2 b . . b . . f, f',
      },
    },
    C: {
      ch: D01.C,
      bars: 8,
      parts: {
        l: L('c5 - - b4 a4 - g4 -', 'a4 - - d5 f#5 - - .', 'g5 - f#5 d5 b4 - d5 -', 'e5 - - - . . g4 a4',
          'c5 - - d5 e5 - g5 -', 'f#5 - - d5 b4 - f#5 -', 'a5 - g5 e5 c5 - e5 -', 'd#5 - - - b4 - . .'),
        h: fig(D01.C, 'x2 1 . 3 5 . 3 2 .', 'a2'),
        b: 'x2 a1 - - - e2 - g2 - | d2 - - - a1 - - - | g1 - - - d2 - b1 - | c2 - - - g1 - - - | a1 - - - c2 - a1 - | b1 - - - f#2 - d2 - | c2 - - - e2 - g2 - | f#2 - d#2 - b1 - - -',
        d: '[x2 t . . h . . t .]*7 x2 t . t . t . t t',
        cnt: L(R, "v6 . . . . . . f#4' a4'", R, "g4' . e4' . c4' . . .", "v7 e4' . . e4' . . e4' .", "d4' . . d4' . . f#4' .", "e4' . . g4' . . c5' .", "x1 f#4 . a4 . b4 . a4 . f#4 . d#4 . b3 . . . x2"),
        high: L(R, R, R, R, 'c6 - - - b5 - a5 -', 'b5 - - - - - d6 -', 'e6 - - - d6 - c6 -', 'b5 - - - - - . .'),
        step: fig(D01.C, "x2 . . 1' . . 3' . .", 'e2'), kit: 'x2 . . g . . . g, .',
        ost: fig(D01.C, root, 'a2'), war: 'x2 b! . . b . . b .',
      },
      fills: { kit: ['x2 g . g, g . x1 g g g g, g, .'] },
    },
    A3: {
      ch: D01.A,
      parts: {
        ...{ h: fig(D01.A, 'x2 1 . 3 4 . 3 5 .', 'd3'), b: 'x2 e2 - - - b1 - d2 - | c#2 - - - a1 - - - | e2 - - - g2 - e2 - | d2 - - - f#1 - a1 -' },
        d: '[x2 t . . h . . t h]*3 x2 t . . h t . t t',
        l: L('e5 - - g5 f#5 - e5 -', 'c#5 - e5 a5 - - g5 -', 'b5 - - g5 e5 - f#5 g5', 'f#5 - - a5 d5 - - .'),
        cnt: fig(D01.A, 'x1 v6 1 . 3 1 . 4 3 . 5 4 . 3 1 . 3 4', 'd4'),
        high: L('b5 - - - - - a5 -', 'e6 - - - - - c#6 -', 'd6 - - - e6 - d6 -', '. . . . f#6 - e6 d6'),
        step: fig(D01.A, "x2 . . . 1' . . 3' .", 'e2'), kit: 'x1 x . x, . g . x x, . x, x . g . g, g,',
        ost: fig(D01.A, root, 'e3'), war: 'x2 b! . . b . . b . | x2 . b . . b . f f',
      },
    },
    D: {
      bars: 8,
      parts: {
        sol: L('v7 e5 - f#5 - g5 - b5 -', '- - a5 - - - . .', 'c#5 - e5 - g5 - - -', 'f#5 - - - e5 - . .', 'v8 e5 - f#5 - g5 - b5 -', '- - a5 - - - c#6 -', 'd6 - - - a5 - f#5 -', 'f#5 - - - - - . .'),
        h: null, b: 'x2 e2 - - - - - - - | d2 - - - - - - - | c#2 - - - - - b1 - | c2 - - - - - - - | b1 - - - - - - - | a1 - - - - - c#2 - | d2 - - - - - a1 - | b1 - - - - - . .',
        d: `x2 [t, . . . . . . . | .  . . . . . t, . |]*3 t . . . t . . . | t . t . t . t t`, step: null, kit: null,
        cnt: L(R, "v5 . . . . . . e4' c#4'", R, "v5 . . . . . . g4' e4'", R, R, "v5 . . a4' . . f#4' . .", "v5 d4' . . b3' . . f#3' ."),
        ost: fig(D01.D, 'x1 v6 1 . . 1 . . 1 . . 1 . . 3 . 1 .', 'e3'), war: 'x2 b . . b . . b, .',
      },
    },
    B3: {
      ch: D01.B,
      parts: {
        ...{ h: fig(D01.B, 'x2 1 . 3 4 . 3 5 .', 'a#2'), b: 'x8 c2 e2 | d2 f#2 | e2 g2 | f#2 b1' },
        d: '[x2 t . h . t t h .]*3 x2 t . t . t . t t',
        l: L('g5 - e5 c5 - e5 g5 -', 'a5 - f#5 d5 - f#5 a5 -', 'b5 - g5 b5 e6 - d6 -', 'b5 - f#5 d5 b4 - - .'),
        cnt: L('e4 - - - g4 - - e4', 'f#4 - - - a4 - - f#4', 'g4 - - - b4 - - g4', 'f#4 - - - d4 - . .'),
        high: L('c6 - - - - - b5 -', 'd6 - - - - - - -', 'g5 - - - - - a5 -', 'd6 - - - c#6 - . .'),
        step: fig(D01.B, "x2 1' . . 1' . . 3' .", 'b1'), kit: 'x1 x . x, . g . x x, . x, x . g . g, g,',
        ost: fig(D01.B, root, 'b2'), war: 'x2 b! . . b . . b . | x2 b . b b . b f, f',
      },
    },
  },
  form: { intro: ['I'], loop: LOOP },
});

// ---------------------------------------------------------------- Sunken Palace
// Bubbles: quick rising sixteenths in the harp that burst before the beat. A bell rung under water.
// C is the lake's motif, two leaps up and the way down, once in minor and once in major.
const D02 = {
  A: 'Gm | Eb | Bb | F', B: 'Cm | Gm | Eb | D',
  C: 'Gm | Eb | Bb | Bb/D | Gm | Eb | Cm7 | D7', D: 'Gm | Gm/F | Eb | Cm | Gm/Bb | Am7b5 | D | D7',
};
const swell = 'x2 1 2 3 4 3 2 1 2';
const under = 'x1 v6 1 1, 1, 1, 3 1, 1, 1, 1 1, 1, 1, 5 3 1, 1,';
export const d02: Piece = dungeonPiece('d02', {
  v: 1,
  echo: { beats: 1.5, fb: 0.4, tone: 1600, wide: true },
  hush: { hum: 'g1', toll: 'c5' },
  parts: {
    cnt: { inst: 'harp', v: 0.68, pan: 0.38, echo: 0.4 },
    high: { inst: 'glass', v: 0.57, pan: 0.2, echo: 0.4 },
    sol: { inst: 'bell', v: 0.95, pan: -0.15, echo: 0.55 },
    step: { inst: 'pluckbass', v: 1.05, pan: -0.1 },
    ost: { inst: 'tremolo', v: 1.05, pan: 0.2 },
  },
  sections: {
    I: {
      ch: D02.A,
      parts: {
        h: fig('Gm | Eb | Bb | F', `${swell} `, 'a#2'), b: 'x16 v6 g1 | eb2 | bb1 | f1', step: null,
        cnt: L('. . . . x1 g3 bb3 d4 g4 x2 . .', R, '. . . . x1 bb3 d4 f4 bb4 x2 . .', '. . . . . c5 a4 f4'),
        sol: L(R, '. . . . v5 bb5 - - -', R, '. . . . v5 f5 - - -'), d: 'x2 . . h . . . h .',
        ost: fig(D02.A, under, 'f3'), war: 'x2 e . . . . . . .',
      },
    },
    A: {
      ch: D02.A,
      parts: {
        cnt: [L('. . d4 g4 bb4 - . .', '. . . . . g4 f4 eb4', '. . f4 bb4 d5 - . .', '. . . . . c5 a4 f4'),
          L('. . x1 g3 bb3 d4 g4 x2 bb4 - . .', '. . . . . bb4 g4 eb4', '. . x1 f3 bb3 d4 f4 x2 bb4 - . .', '. . . . . a4 c5 f4')],
        high: L('bb5 - - - - - - -', 'bb5 - - - - - c6 -', 'd6 - - - - - - -', '. . . . c6 - a5 c6'),
        step: fig(D02.A, "x2 . . . 1 . . 3, . | x2 . . . 1 . 3 . .", 'f2'),
        kit: 'x2 r . . y, r . . .', ost: fig(D02.A, under, 'f3'), war: 'x2 e! . . . e, . . . | x2 e . . e, . . b, .',
      },
    },
    A2: {
      ch: D02.A,
      parts: {
        cnt: L('. . . . x1 d4 g4 bb4 d5 x2 . .', '. . . . . . bb4 g4', '. . . . x1 bb3 d4 f4 bb4 x2 . .', '. . . . c5 a4 f4 .'),
        high: null, sol: L(R, R, R, '. . . . . . c6 -'),
        step: fig(D02.A, "x2 . . . 1 . . 3, . | x2 . . . 1 . 3 . .", 'f2'),
        kit: 'x2 r . . y, r . . .', ost: fig(D02.A, under, 'f3'), war: 'x2 e! . . . e, . . . | x2 e . . e, . . b, .',
      },
    },
    B: {
      ch: D02.B,
      parts: {
        cnt: L('c4 - - - eb4 - g4 -', 'd4 - - - g4 - d4 -', 'eb4 - - - g4 - bb4 -', 'a4 - - - f#4 - d4 -'),
        high: L('c6 - - - - - - -', 'bb5 - - - c6 - d6 -', 'eb6 - - - - - - -', 'd6 - - - - - . .'),
        step: fig(D02.B, "x2 1 . . 3, . . 1 .", 'g1'),
        kit: 'x2 r . x . r . x, .', ost: fig(D02.B, under, 'c3'), war: 'x2 e! . . e, . . e, . | x2 e . . . b . b, .',
      },
    },
    B2: {
      ch: D02.B,
      parts: {
        cnt: fig(D02.B, 'x1 v6 6 5 4 3 . . . . 5 4 3 1 . . . .', 'g3'), high: null,
        step: fig(D02.B, "x2 1 . . 3, . . 1 .", 'g1'),
        kit: 'x2 r . x . r . x, .', ost: fig(D02.B, under, 'c3'), war: 'x2 e! . . e, . . e, . | x2 e . . . b . b, .',
      },
    },
    C: {
      ch: D02.C,
      bars: 8,
      parts: {
        l: L('g4 - - d5 - - a5 -', '- - g5 - d5 - - .', 'bb4 - - f5 - - c6 -', '- - bb5 - f5 - - .', 'd5 - - g5 - - bb5 -', '- - g5 - eb5 - g5 -', 'c6 - - bb5 g5 - eb5 -', 'f#5 - - - d5 - - .'),
        h: fig(D02.C, 'x2 1 3 5 3 6 5 3 5', 'a#2'),
        b: 'x2 g1 - - - - - d2 - | eb2 - - - - - bb1 - | bb1 - - - - - f2 - | d2 - - - - - f1 - | g1 - - - bb1 - d2 - | eb2 - - - g1 - bb1 - | c2 - - - eb2 - g2 - | d2 - - - a1 - c2 -',
        d: 'x2 k . h . . . h .',
        sol: L(R, R, R, R, 'v5 . . . . . . . .', '. . . . . . . .', R, 'v5 . . . . . . a5 c6'),
        cnt: L('v6 . . . . . . x1 g3 bb3 d4 g4 x2', 'bb4 - . . . . . .', '. . . . . . x1 bb3 d4 f4 bb4 x2', 'd5 - . . . . . .', 'bb4 - - - d4 - - -', 'bb4 - - - g4 - - -', 'eb4 - - - g4 - - -', 'a4 - - - f#4 - - .'),
        high: L(R, R, R, R, 'd6 - - - - - - -', 'eb6 - - - d6 - c6 -', 'eb6 - - - - - d6 -', 'd6 - - - c6 - . .'),
        step: fig(D02.C, "x2 . . . 1 . . 3, .", 'c2'), kit: 'x2 . . x . . . x, .',
        ost: fig(D02.C, under, 'f3'), war: 'x2 e! . . e, . . e, .',
      },
    },
    A3: {
      ch: D02.A,
      parts: {
        h: fig(D02.A, swell, 'a#2'), b: 'x2 g1 - - - - - d2 - | bb1 - - - g1 - - - | bb1 - - - d2 - bb1 - | a1 - - - f1 - - -',
        d: 'x2 . . h . . . h .',
        l: L('d5 - - - g5 - - a5', 'bb5 - - g5 eb5 - - -', 'd5 - - f5 bb5 - - d6', 'c6 - - a5 f5 - - .'),
        cnt: fig(D02.A, 'x1 v5 1 3 5 4 6 5 7 6 . . . . . . . .', 'f3'), sol: L('. . . . . . . .', R, R, '. . . . . v6 c5 f5 a5'),
        high: L('d6 - - - - - c6 -', 'bb5 - - - - - c6 -', 'd6 - - - - - - -', '. . . . c6 d6 c6 a5'),
        step: fig(D02.A, "x2 . . . 1 . . 3, .", 'f2'), kit: 'x2 r . x y, r . x .',
        ost: fig(D02.A, under, 'f3'), war: 'x2 e! . . . e, . . . | x2 e . . e, . . b, .',
      },
    },
    D: {
      bars: 8,
      parts: {
        sol: L('v7 . . g5 - - - a5 -', 'bb5 - - - - - d5 -', '. . g5 - - - bb5 -', 'c6 - - - - - g5 -', '. . d5 - - - g5 -', 'a5 - - - g5 - - -', 'f#5 - - - - - - -', 'a5 - - - d5 - - .'),
        h: null, b: 'x16 g1 | f1 | eb2 | c2 | bb1 | a1 | x2 d2 - - - - - a1 - | d2 - - - - - . .', d: 'x2 . . . . . . h, .',
        cnt: L('v5 x1 g3 bb3 d4 g4 x2 . . . . . .', R, 'x1 g3 bb3 eb4 g4 x2 . . . . . .', R, 'x1 bb3 d4 g4 bb4 x2 . . . . . .', R, 'x1 a3 d4 f#4 a4 x2 . . . . . .', 'x1 c4 f#4 a4 c5 x2 . . . . . .'),
        step: null, kit: null, ost: fig(D02.D, 'x2 v6 1 1, 1, 1, 1 1, 1, 1,', 'f3'), war: 'x2 e . . . . . e, .',
      },
    },
    B3: {
      ch: D02.B,
      parts: {
        h: fig(D02.B, swell, 'c3'), b: 'x2 c2 - - - - - g1 - | eb2 - - - d2 - bb1 - | eb2 - - - g1 - bb1 - | a1 - - - d2 - - -',
        d: '[x2 k . h . . . h .]*3 x2 k . h . . h o .',
        l: L('eb5 - g5 c6 - - g5 -', 'bb5 - - d6 bb5 - g5 -', 'g5 - - eb5 bb5 - - g5', 'a5 - - f#5 d5 - - .'),
        cnt: fig(D02.B, 'x1 v6 1 3 5 4 6 5 7 6 . . . . . . . .', 'c3'), sol: L(R, R, R, '. . . . . v6 a4 d5 f#5'),
        high: L('eb6 - - - - - d6 -', 'd6 - - - - - - -', 'eb6 - - - - - d6 -', 'd6 - - - c6 - . .'),
        step: fig(D02.B, 'x2 1 . . 3, . . 1 . | x16 . | x2 1 . . 3, . . 1 . | x2 1 . . 3, . . 1 .', 'g1'), kit: 'x2 r . x . r . x, y',
        ost: fig(D02.B, under, 'c3'), war: 'x2 e! . . e, . . e, . | x2 e . . . b . b, .',
      },
    },
  },
  form: { intro: ['I'], loop: LOOP },
});

// ---------------------------------------------------------------- Forgotten Mines
// A gang at work: two short breaths and a heave in the brass, and an anvil that answers between the beats.
// D is the hero's motif down in the shaft, in the growling bass, with only the anvil for company.
const D03 = {
  A: 'Cm | Cm | Ab | G', B: 'Fm | Cm | Db | G',
  C: 'Cm | Bb | Ab | G | Fm | Cm/Eb | Db | G', D: 'Cm | Cm | Cm | Fm | Ab | Cm | Fm | G',
};
const pick = 'x1 . . . . j, . . j . . . . j . . j,';
const cart = "x1 1! 1, . 1, 1 . 3, . 1! 1, . 1, 3 . 5, .";
const haul = "x2 1+3' . . . 1+3' . . .";
export const d03: Piece = dungeonPiece('d03', {
  v: 1.45,
  bass: 'bass',
  echo: { beats: 0.75, fb: 0.3, tone: 2000, wide: true },
  hush: { hum: 'c2', toll: 'eb4' },
  parts: {
    cnt: { inst: 'brass', v: 0.6, pan: 0.3, echo: 0.3 },
    high: { inst: 'whistle', v: 0.55, pan: -0.3, echo: 0.4 },
    sol: { inst: 'growl', v: 0.95, echo: 0.2 },
    dbl: { inst: 'brass', v: 0.55, pan: -0.12, echo: 0.2 },
    step: { inst: 'pizz', v: 1.0, pan: 0.25 },
    ost: { inst: 'tremolo', v: 1.15, pan: -0.25 },
  },
  sections: {
    I: {
      ch: D03.A,
      parts: {
        h: fig('Cm | Cm | Ab | G', 'x2 1 . 3 . 1 . 3 .', 'g2'), b: 'x2 c2 - . . g1 - . . | c2 - . . g1 - . . | ab1 - . . eb2 - . . | g1 - . . g1 - b1 .',
        cnt: L(". . . . . . v5 c4' c4'", 'g3! - - - . . . .', ". . . . . . ab3' ab3'", 'b3! - - - . . . .'), step: null,
        d: '[x2 k . . m . . . m]*4', ost: fig(D03.A, cart, 'g2'), war: 'x2 b! . . . b . . .',
      },
    },
    A: {
      ch: D03.A,
      parts: {
        cnt: [L(". . . . . . eb4' eb4'", 'g4! - - - . . . .', ". . . . . . c4' c4'", 'd4! - - - b3 - . .'), L(". . . . . . c4' c4'", 'eb4! - - - g4 - . .', ". . . . . . eb4' eb4'", 'g4! - - - d4 - . .')],
        high: L('g5 - - - - - - -', '. . eb6 - d6 - c6 -', 'c6 - - - - - - -', '. . . . d6 - b5 g5'),
        step: fig(D03.A, haul, 'g3'), kit: pick, ost: fig(D03.A, cart, 'g2'), war: 'x2 b! . . b, b . . b, | x2 b . . b, b . b b,',
      },
      fills: { kit: ['x1 j . . j . . j . . . j, . j . j .'] },
    },
    A2: {
      ch: D03.A,
      parts: {
        h: fig(D03.A, 'x2 1 . 3 1 . 3 1 .', 'g2'),
        cnt: L(". . . . . . eb4' eb4'", 'g4! - - - . . . .', ". . . . . . c4' eb4'", 'd4! - - - - - . .'),
        high: null, step: fig(D03.A, haul, 'g3'), kit: pick, ost: fig(D03.A, cart, 'g2'), war: 'x2 b! . . b, b . . b, | x2 b . . b, b . b b,',
      },
    },
    B: {
      ch: D03.B,
      parts: {
        cnt: L(". . . . . . f4' f4'", 'g4! - - - eb4 - . .', ". . . . . . f4' ab4'", 'g4! - - - - - . .'),
        high: L('ab5 - - - bb5 - - -', 'c6 - - - - - - -', 'db6 - - - - - - -', 'd6 - - - - - . .'),
        step: fig(D03.B, haul, 'g3'), kit: pick, ost: fig(D03.B, cart, 'g2'), war: 'x2 b! . . b, b . . b, | x2 b . b, b b . b b,',
      },
      fills: { kit: ['x1 j . . j . . j . . . j, . j . j .'] },
    },
    B2: {
      ch: D03.B,
      parts: {
        h: fig(D03.B, 'x2 1 . 3 1 . 3 1 .', 'g2'),
        cnt: L(". . . . . . c4' c4'", 'eb4! - - - g4 - . .', ". . . . . . db4' f4'", 'd4! - - - - - . .'), high: null,
        step: fig(D03.B, haul, 'g3'), kit: pick, ost: fig(D03.B, cart, 'g2'), war: 'x2 b! . . b, b . . b, | x2 b . b, b b . b b,',
      },
    },
    C: {
      ch: D03.C,
      bars: 8,
      parts: {
        l: L('eb5 - - d5 c5 - g4 -', 'bb4 - d5 f5 - - d5 -', 'c5 - - ab4 eb5 - - c5', 'd5 - - - b4 - . .', 'ab4 - c5 f5 - - eb5 -', 'g5 - - eb5 c5 - - .', 'f5 - ab5 - db5 - f5 -', 'g5 - - f5 d5 - b4 .'),
        h: fig(D03.C, 'x2 1 . 3 . 5 . 3 .', 'g2'),
        b: 'x2 c2 - . . g1 - . . | bb1 - . . f2 - . . | ab1 - . . eb2 - . . | g1 - . . d2 - . . | f1 - . . c2 - . . | eb2 - . . g1 - . . | db2 - . . ab1 - . . | g1 - . b1 d2 - f2 -',
        d: '[x2 k . . . s . . m]*7 x2 k . m . s m s m',
        cnt: L(R, ". . . . . . d4' d4'", 'eb4! - - - . . . .', ". . . . . . d4' f4'", 'f4! - - - c4 - . .', ". . . . . . c4' eb4'", 'f4! - - - ab4 - . .', 'g4! - - - - - . .'),
        high: L(R, R, R, '. . . . b5 - - -', 'c6 - - - - - - -', 'c6 - - - d6 - eb6 -', 'db6 - - - - - - -', 'd6 - - - - - . .'),
        step: fig(D03.C, "x2 . . 1+3' . . . 1+3' .", 'g3'), kit: 'x1 . . . . . . . j . . . . j . . .',
        ost: fig(D03.C, cart, 'f2'), war: 'x2 b! . . b, b . . b,',
      },
    },
    A3: {
      ch: D03.A,
      parts: {
        h: fig(D03.A, 'x2 1 . 3 1 . 3 5 .', 'g2'), b: 'x2 c2 - . . g1 - . . | c2 - . . g1 - bb1 - | ab1 - . . eb2 - c2 - | g1 - . . b1 - d2 -', d: '[x2 k . . m s . . m]*3 x2 k . m . s . m m',
        l: L('c5 - . g4 c5 - eb5 -', 'g5 - f5 eb5 d5 - c5 -', 'ab5 - . eb5 c5 - eb5 -', 'd5 - g5 - b4 - - .'),
        cnt: L("c4' . . . . . eb4' eb4'", 'g4! - - - - - . .', "ab3' . . . . . c4' c4'", 'd4! - - - f4 - . .'),
        high: L('eb6 - - d6 c6 - g5 -', '. . . . c6 - - -', 'c6 - - - bb5 - ab5 -', '. . . . g5 b5 d6 -'),
        step: fig(D03.A, "x1 1' . 3' . . . 1' . 3' . . . 1+3' . . .", 'g3'), kit: 'x1 . . . . j, . . j . . j, . j . . j,',
        ost: fig(D03.A, cart, 'g2'), war: 'x2 b! . . b, b . . b, | x2 b . . b, b . b b,',
      },
    },
    D: {
      bars: 8,
      parts: {
        sol: 'x2 v7 c3 - g2 - eb2 g2 c3 d3 | eb3 - - - d3 - bb2 - | c3 - g2 - eb2 g2 c3 d3 | f3 - - eb3 d3 - - . | ab3 - eb3 - c3 eb3 ab3 bb3 | c4 - - - bb3 - g3 - | f3 - ab3 - c4 - ab3 - | g3 - - - - - . .',
        // The same words an octave higher, for ears and speakers that do not reach down there.
        dbl: `x2 v5 c4 - g3 - eb3 g3 c4 d4 | eb4 - - - d4 - bb3 - | c4 - g3 - eb3 g3 c4 d4 | f4 - - eb4 d4 - - . | ${R} | ${R} | ${R} | ${R}`,
        h: null, b: 'x16 c2 | c2 | c2 | f1 | ab1 | c2 | f1 | x2 g1 - - - - - . .', d: '[x2 . . . m . . . .]*8', step: null,
        kit: 'x1 . . . . j, . . j . . . . . . . . | x16 .',
        ost: fig(D03.D, "x2 1' . 1' . 1' . 1' .", 'g3'), war: 'x2 b . . . b, . . .',
        cnt: L(R, R, R, R, R, R, ". . . . . . c4' c4'", 'd4! - - - - - . .'),
      },
    },
    B3: {
      ch: D03.B,
      parts: {
        h: fig(D03.B, 'x2 1 . 3 1 . 3 5 .', 'g2'), b: 'x2 f1 - . . c2 - . . | c2 - . . eb2 - c2 - | db2 - . . ab1 - f1 - | g1 - . . b1 - d2 -', d: '[x2 k . m . s . . m]*3 x2 k . m . s m s m',
        l: L('ab5 - f5 c5 - f5 ab5 -', 'g5 - eb5 g5 c6 - g5 -', 'ab5 - f5 db5 - f5 ab5 -', 'g5 - d5 b4 g4 - - .'),
        cnt: L("f4' . . . . . f4' f4'", 'eb4! - - - g4 - . .', "db4' . . . . . f4' ab4'", 'g4! - - - d4 - . .'),
        high: L('c6 - - - - - - -', 'eb6 - - - - - d6 -', 'db6 - - - - - - -', 'd6 - - - - - . .'),
        step: fig(D03.B, "x1 1' . 3' . . . 1' . 3' . . . 1+3' . . .", 'g3'), kit: 'x1 . . . . j, . . j . . j, . j . . j,',
        ost: fig(D03.B, cart, 'g2'), war: 'x2 b! . b, b b . b, b',
      },
    },
  },
  form: { intro: ['I'], loop: LOOP },
});

// ---------------------------------------------------------------- Whispering Tower
// Air: second voices that begin late and hang over the bar line. C turns into a waltz, and its tune is the lake's
// motif upside down: two leaps down and the way back up, water seen from a great height.
const D04 = { A: 'A | B/A | A | E/G#', B: 'F#m | D | Bm | E', C: 'A | B/A | C#m | F#m | A/E | B | E | E', D: 'F#m | E | D | C#m | F#m | E | B/D# | E' };
const gust = 'x1 v6 5 4, 3, 4, 5 4, 3, 4, 6 5, 4, 3, 4 3, 1, 3,';
export const d04: Piece = dungeonPiece('d04', {
  v: 1.1,
  bass: 'bass',
  echo: { beats: 1.5, fb: 0.38, tone: 2800, wide: true },
  hush: { hum: 'a1', toll: 'f#4' },
  old: { l: 0.9, h: 0.5, b: 0.6 },
  parts: {
    cnt: { inst: 'glass', v: 0.5, pan: 0.35, echo: 0.4 },
    high: { inst: 'whistle', v: 0.57, pan: -0.32, echo: 0.45 },
    sol: { inst: 'whistle', v: 0.85, pan: -0.1, echo: 0.5 },
    step: { inst: 'pizz', v: 1.05, pan: 0.2, echo: 0.2 },
    ost: { inst: 'tremolo', v: 1.1, pan: 0.2 },
  },
  sections: {
    I: {
      ch: D04.A,
      parts: {
        h: fig('A | B/A | A | E/G#', 'x2 v5 1 3 2 3 1 3 2 3', 'e4'), b: 'x16 a2 | a2 | a2 | e2', step: null,
        cnt: L('. . . . a4 - - -', '- - - - b4 - - -', '. . . . a4 - - -', 'b4 - - - g#4 - . .'), d: 'x2 . . h . . . h, .',
        ost: fig(D04.A, gust, 'e3'), war: 'x2 u . . . . . . .',
      },
    },
    A: {
      ch: D04.A,
      parts: {
        cnt: [L('. . . . a4 - - -', 'b4 - - - - - f#4 -', '. . . . a4 - - -', 'b4 - - - g#4 - . .'), L('. . . . e4 - - -', 'f#4 - - - b4 - - -', '. . . . e4 - - -', 'e4 - - - b4 - . .')],
        high: L(R, '. . . . . e6 f#6 -', R, '. . . . d#6 e6 f#6 e6'),
        step: fig(D04.A, "x2 1' . . 3, . . 5' . | x2 1' . 3, . . 5' . .", 'c2'), kit: 'x2 r . . z, . z r .',
        ost: fig(D04.A, gust, 'e3'), war: 'x2 b . . . b, . b . | x2 b . . b, . . b f',
      },
    },
    A2: {
      ch: D04.A,
      parts: {
        h: fig(D04.A, 'x2 4 3 2 3 1 3 2 3', 'e4'),
        cnt: L('. . . . a4 - - -', 'b4 - - - - - f#4 -', '. . . . a4 - - -', 'g#4 - - - e4 - . .'), high: null,
        step: fig(D04.A, "x2 1' . . 3, . . 5' . | x2 1' . 3, . . 5' . .", 'c2'), kit: 'x2 r . . z, . z r .',
        ost: fig(D04.A, gust, 'e3'), war: 'x2 b . . . b, . b . | x2 b . . b, . . b f',
      },
    },
    B: {
      ch: D04.B,
      parts: {
        cnt: L('. . . . f#4 - - -', 'f#4 - - - a4 - - -', '. . . . f#4 - - -', 'g#4 - - - b4 - . .'),
        high: L(R, '. . . . . c#6 d6 -', R, '. . . . . d#6 e6 -'),
        step: fig(D04.B, "x2 1' . 3 . . 1' . 5' | x2 1' . . 3 . 5' . .", 'c2'), kit: 'x2 r . z . r z, . z',
        ost: fig(D04.B, gust, 'b2'), war: 'x2 b . . . b, . b . | x2 b . . b, . . b f',
      },
    },
    B2: {
      ch: D04.B,
      parts: {
        h: fig(D04.B, 'x2 4 3 2 3 1 3 2 3', 'b3'),
        cnt: L('a4 - - - - - - -', '- - - - f#4 - - -', 'b4 - - - - - - -', '- - - - g#4 - . .'), high: null,
        step: fig(D04.B, "x2 1' . 3 . . 1' . 5' | x2 1' . . 3 . 5' . .", 'c2'), kit: 'x2 r . z . r z, . z',
        ost: fig(D04.B, gust, 'b2'), war: 'x2 b . . . b, . b . | x2 b . . b, . . b f',
      },
    },
    C: {
      ch: D04.C,
      bars: 8, bar: 12,
      parts: {
        l: [L('e6 - - a5 - -', 'd#5 - - f#5 - b5', 'g#5 - - - e5 -', 'c#5 - - - - .', 'c#6 - - e6 - -', 'd#6 - b5 - f#5 -', 'g#5 - - b5 - e6', 'e6 - - - - .'),
          L('e6 - - a5 - b5', 'd#5 - f#5 - b5 -', 'g#5 - f#5 g#5 e5 -', 'c#5 - - e5 f#5 .', 'c#6 - - b5 a5 -', 'd#6 - c#6 - b5 -', 'g#5 - - a5 b5 -', 'e6 - d#6 - e6 .')],
        h: [fig(D04.C, 'x2 . 2 3 . 2 3', 'e4'), fig(D04.C, 'x2 . 3 2 . 3 4', 'e4')], b: 'x2 a2 - - - - - | a2 - - - - - | c#2 - - - g#2 - | f#2 - - - c#2 - | e2 - - - - - | b1 - - - f#2 - | e2 - - - - - | e2 - - - b1 -',
        d: 'x2 . . h . h .', cnt: L('x12 . x2', '. . . . b4 -', 'g#4 - - - - -', 'a4 - - - f#4 -', 'e4 - - - - -', 'f#4 - - - b4 -', 'b4 - - - - -', '- - g#4 - . .'),
        high: L('x12 . x2', 'x12 . x2', 'x12 . x2', '. . f#5 g#5 a5 -', 'a5 - - - - -', 'b5 - - - - -', 'x12 . x2', '. . b5 - - -'),
        step: fig(D04.C, "x2 1' . . . 3, .", 'c2'), kit: 'x2 r . z, . r .', ost: fig(D04.C, 'x1 v6 5 4, 3, 4, 6 5, 4, 3, 4 3, 1, 3,', 'e3'), war: 'x2 b . . . b, .',
      },
    },
    A3: {
      ch: D04.A,
      parts: {
        h: fig(D04.A, 'x2 1 3 2 3 4 3 2 3', 'e3'), b: 'x16 a2 | a2 | x8 f#2 a2 | g#2 e2', d: 'x2 . . h . . . h h',
        l: L('e6 - - d#6 c#6 - - b5', 'd#6 - - c#6 b5 - f#5 -', 'c#6 - - b5 a5 - c#6 -', 'b5 - - a5 g#5 - - .'),
        cnt: L('c#5 - - - - - - -', 'b4 - - - f#4 - - -', 'a4 - - - e4 - - -', 'b4 - - - e4 - . .'),
        high: L('a5 - - - - - - -', 'f#5 - - - - - g#5 -', 'a5 - - - - - b5 -', '. . . . e6 f#6 e6 b5'),
        step: fig(D04.A, "x1 1' . . 3, . . 5' . . 3, . . 1' . 5' .", 'c2'), kit: 'x1 r . . . z, . x x, z . x . r . x, .',
        ost: fig(D04.A, gust, 'e3'), war: 'x2 b . . . b, . b . | x2 b . . b, . . b f',
      },
    },
    D: {
      bars: 8,
      parts: {
        sol: L('c#6 - - - - - a5 -', 'b5 - - - - - g#5 -', 'f#5 - a5 - d6 - - -', 'c#6 - - - - - . .', 'c#6 - - - e6 - a5 -', 'b5 - - - g#5 - e5 -', 'f#5 - - - b5 - d#6 -', 'e6 - - - - - . .'),
        h: null, b: ['x16 f#2 | e2 | d2 | c#2 | x8 f#2 a2 | g#2 e2 | d#2 b1 | e2 -', 'x16 f#2 | e2 | d2 | x8 c#2 g#2 | x8 f#2 c#2 | e2 b1 | d#2 f#2 | e2 -'], d: 'x2 . . . . . . h, .', step: null, kit: null,
        cnt: [L(R, R, R, '. . . . v5 e5 - - -', R, R, R, '. . . . v5 g#4 - - -'), L(R, '. . . . v5 b4 - - -', R, '. . . . v5 g#4 - - -', R, R, R, '. . . . v5 b4 - - -')],
        ost: fig(D04.D, 'x2 v6 1 1, 3 1, 1 1, 3 1,', 'c#3'), war: 'x2 b . . . . . b, .',
      },
    },
    B3: {
      ch: D04.B,
      parts: {
        h: fig(D04.B, 'x2 1 3 2 3 4 3 2 3', 'b3'), b: 'x8 f#2 e2 | d2 - | b1 d2 | e2 g#2', d: '[x2 k . h . . . h h]*3 x2 k . h . o . . .',
        l: L('c#6 - - b5 a5 - g#5 -', 'f#5 - - a5 d6 - - c#6', 'b5 - c#6 d6 - - f#6 -', 'e6 - - d#6 b5 - - .'),
        cnt: L('a4 - - - f#4 - - -', 'a4 - - - d5 - - -', 'f#4 - - - b4 - - -', 'g#4 - - - b4 - . .'),
        high: L('f#5 - - - - - - -', 'a5 - - - - - b5 -', 'f#5 - - - - - a5 -', 'g#5 - - - - - . .'),
        step: fig(D04.B, "x1 1' . . 3, . . 5' . . 3, . . 1' . 5' .", 'c2'), kit: 'x1 r . . . z, . x x, z . x . r . x, .',
        ost: fig(D04.B, gust, 'b2'), war: 'x2 b . . . b, . b . | x2 b . . b, . . b f',
      },
    },
  },
  // The waltz comes straight after the first strain, and once more before the end.
  form: { intro: ['I'], loop: ['A', 'A2', 'C', 'B', 'B2', 'D', 'A3', 'C', 'B3'] },
});
