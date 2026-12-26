// The last four dungeons, and the plain one. The old tunes are the heart (A, A2, B, B2); the rest is new.

import type { Piece } from '../format';
import { fig } from '../helpers';
import { dungeonPiece, L, R, wheel } from './c_tools';

const LOOP = ['A', 'A2', 'B', 'B2', 'C', 'A3', 'D', 'B3'];

// ---------------------------------------------------------------- Buried Citadel
// A machine. Every layer is a wheel with another number of teeth (3, 5, 7 against the bar's 16), so they never mesh
// the same way twice. In C a tune turns on the wheel of three: the Veil's, struck by hammers. In D the machine runs
// down until it nearly stops; in E somebody winds it up again.
const D05 = {
  A: 'Em | Em | C | D', B: 'Am | Em | F | B', A3: 'Em | G | C | D | Em | Am | C | B',
  C: 'Em | D | C | Am | Em/G | D/F# | C | B', D: 'Em/G | D/F# | Em | B', E: 'Em | D | C | B',
};
const three = "x2 m . . m . . m . | . m . . m . . m | . . m . . m . . | m . . m . m . m";
export const d05: Piece = dungeonPiece('d05', {
  v: 1,
  bass: 'pluckbass',
  echo: { beats: 0.75, fb: 0.22, tone: 2200, wide: true },
  hush: { hum: 'e2', toll: 'b4' },
  parts: {
    cnt: { inst: 'pizz', v: 0.65, pan: 0.38, echo: 0.15 },
    high: { inst: 'chipsoft', v: 0.45, pan: -0.25, echo: 0.25 },
    sol: { inst: 'stab', v: 0.8, pan: 0.12, echo: 0.3 },
    step: { inst: 'marimba', v: 0.6, pan: -0.38 },
    ost: { inst: 'tremolo', v: 1.1, pan: 0.2 },
  },
  sections: {
    I: {
      ch: D05.A,
      parts: {
        h: fig(D05.A, 'x2 1 3 1 3 1 3 1 2', 'c3'), b: `x2 ${"e2' . . . . . . . | "}${"e2' . . . e2' . . . | c2' . c2' . c2' . c2' . | d2' d2' . d2' d2' . d2' d2'"}`,
        cnt: `x16 . | x16 . | ${wheel('C | D', "1' . 3' . 5'", 'e4')}`, step: null,
        d: 'x2 h . . . h . . . | h . h . h . h . | k h . h k h . h | k h s h k s s s', ost: wheel(D05.A, '1! 1, 1, 3 1, 1, 2', 'e3'), war: 'x2 b . . . b . . .',
      },
    },
    A: {
      ch: D05.A,
      parts: {
        cnt: [wheel(D05.A, "1' . 3' . 5'", 'e4'), wheel(D05.A, "1' . 3' . 5'", 'e4', 16, 2)],
        high: L('b5 - - - - - - -', 'b5 - - - a5 - g5 -', 'g5 - - - - - a5 -', '. . . . f#5 - a5 d6'),
        step: wheel(D05.A, "1' . . 3' . .", 'e3'), kit: three, ost: wheel(D05.A, '1! 1, 1, 3 1, 1, 2', 'e3'), war: 'x2 b! . b . b . b . | x2 b . b . b b . b',
      },
      fills: { d: ['x2 k h s h k x1 s s, s s, x2 s', 'x2 k s . s k s s s'] },
    },
    A2: {
      ch: D05.A,
      parts: {
        h: fig(D05.A, 'x2 1 3 4 3 1 3 4 3', 'c3'),
        cnt: [wheel(D05.A, "5' . 4' . 3'", 'e4', 16, 1), wheel(D05.A, "5' 3, 4' . 3'", 'e4', 16, 3)], high: null,
        l: [L("e5' . e5 g5 . e5 b5 -", "d6' . b5 . g5 - b5 -", "c6' . b5 g5 . e5 g5 -", "a5' . f#5 . d5 - f#5 ."), L("e5' . e5 g5 . b5 e6 -", "d6' . b5 . g5 - a5 -", "g5' . e5 c5 . e5 g5 -", "f#5' . a5 . d6 - - .")],
        step: wheel(D05.A, "3' . . 1' . .", 'e3', 16, 3), kit: three, ost: wheel(D05.A, '1! 1, 1, 3 1, 1, 2', 'e3', 16, 4), war: 'x2 b! . b . b . b . | x2 b . b . b b . b',
      },
    },
    B: {
      ch: D05.B,
      parts: {
        cnt: wheel(D05.B, "1' . 3' . 5'", 'd4'), high: L('e5 - - - - - - -', 'e5 - - - - - f#5 -', 'f5 - - - - - - -', 'f#5 - - - - - . .'),
        step: wheel(D05.B, "1' . . 3' . .", 'd3'), kit: three, ost: wheel(D05.B, '1! 1, 1, 3 1, 1, 2', 'd3'), war: 'x2 b! . b . b . b . | x2 b . b . b b . b',
      },
    },
    B2: {
      ch: D05.B,
      parts: {
        h: fig(D05.B, 'x2 1 3 4 3 1 3 4 2', 'b2'),
        cnt: wheel(D05.B, "5' . 4' . 3'", 'd4', 16, 1), high: null,
        step: wheel(D05.B, "3' . . 1' . .", 'd3', 16, 3), kit: three, ost: wheel(D05.B, '1! 1, 1, 3 1, 1, 2', 'd3', 16, 4), war: 'x2 b! . b . b . b . | x2 b . b . b b . b',
      },
    },
    C: {
      bars: 8,
      parts: {
        // The hammers only fall where the wheel of three turns over; its short is one turn and its long two. The second
        // time the last blow misses.
        sol: L("b4 - . e4 - - - -", ". a4 - . f#4 - - -", "- . g4 - - - - .", "e4 - - - - - . .", "b4 - . e4 - - - -", ". a4 - . f#4 - - -", "- . g4 - - - - .", "d#4 - - - - - . ."),
        l: L(R, R, '. . . . g5 - e5 -', 'c5 - - - e5 - - .', R, '. . . . . . d5 f#5', '. . e5 - c5 - e5 g5', 'f#5 - - - b5 - - .'),
        call: null,
        h: fig(D05.C, "x2 1' 3' 1' 3' 1' 3' 1' 3'", 'b2'), b: fig(D05.C, "x2 0 0 . 0 0 . 0 0", 'g2'),
        d: '[x2 k h . h k k . h]*7 x2 k h s h k s s s', cnt: wheel(D05.C, "1' . 3' . 5' . 4'", 'd4'), high: null,
        step: wheel(D05.C, "1' . . 3' . .", 'd3'), kit: 'x2 . . z . . z . . | z . . z . . z . | . z . . z . . z | . . z . . z z .', ost: wheel(D05.C, '1! 1, 1, 3 1, 1, 2', 'd3'), war: 'x2 b! . b . b . b .',
      },
    },
    A3: {
      bars: 8, ch: D05.A3,
      parts: {
        l: L("e5' . e5 g5 . e5 b5 -", "d6' . b5 . a5 - g5 .", "e5' . e5 g5 . c6 b5 -", "a5' . f#5 . d5 - - .", "g5' . g5 b5 . g5 e6 -", "e6' . d6 c6 . a5 b5 .", "g5' . e5 g5 . c6 b5 -", "b5' . f#5 . d#5 - - ."),
        h: fig(D05.A3, 'x2 1 3 1 3 1 3 1 2', 'b2'), b: fig(D05.A3, 'x2 0 0 . 0 0 . 0 0', 'a2'), d: '[x2 k h s h k k s h]*7 x2 k h s h k s s s',
        cnt: wheel(D05.A3, "4' 3, 5' 3, 6' 5, 3'", 'd4'), high: L('g5 - - - - - - -', 'g5 - - - - - - -', 'e5 - - - - - - -', '. . . . f#5 a5 d6 -', 'b5 - - - - - - -', 'a5 - - - - - - -', 'g5 - - - - - a5 -', '. . . . f#5 - a5 f#5'),
        step: wheel(D05.A3, "1' . . 3' . .", 'd3'), kit: three, ost: wheel(D05.A3, '1! 1, 1, 3 1, 1, 2', 'd3'), war: 'x2 b! . b . b . b . | x2 b . b . b b . b',
      },
    },
    D: {
      bars: 4, bpm: 138, bpmTo: 104,
      parts: {
        l: null, call: null, h: null, d: '[x2 h, . . . . . . .]*4', step: null, kit: null, high: null,
        cnt: wheel(D05.D, "1' . 3' . 5' . 4'", 'd4'), b: fig(D05.D, "x2 0' . . . 0' . . 0'", 'g2'),
        // The hammers are still falling, each one later: the tune ticks down with the wheel.
        sol: 'x2 v6 b4 - . e4 - - - - | . a4 - . f#4 - - - | - . g4 - - - - . | v4 f#4 - - - d#4 - . .', ost: wheel(D05.D, '1! 1, 1, 3 1, 1, 2', 'd3'), war: 'x2 b . b . b . b . | x2 b . b . b b . b',
      },
    },
    E: {
      bars: 4, bpm: 104, bpmTo: 138, ch: D05.E,
      parts: {
        l: null, call: null, high: null, h: fig(D05.E, 'x2 1 3 1 3 1 3 1 3', 'b2'), sol: L("v5 e4' . . . e4' . g4' .", "v6 d4' . . d4' . . f#4' .", "v6 e4' . . e4' . . g4' .", "v7 f#4' . . f#4' . b4' . d#5'"),
        b: fig(D05.E, "x2 0' . . . 0' . . . | x2 0' . . 0' . . 0' .", 'g2'), d: 'v4>8/4 x2 k . h . k . h . | k h . h k . . h | k h . h k k . h | k s s s s s s s',
        cnt: wheel(D05.E, "1' . 3' . 5'", 'd4'), step: wheel(D05.E, "1' . . 3' . .", 'd3'), kit: null, ost: wheel(D05.E, '1! 1, 1, 3 1, 1, 2', 'd3'), war: 'x2 b . b . b . b .',
      },
    },
    B3: {
      ch: D05.B,
      parts: {
        l: L('e6 - c6 a5 - c6 e6 -', 'd6 - b5 g5 - b5 d6 -', 'c6 - a5 f5 - a5 c6 -', 'b5 - f#5 d#5 f#5 b5 d#6 .'), h: fig(D05.B, 'x2 1 3 1 3 1 3 4 3', 'b2'), b: fig(D05.B, "x2 0 0 . 0 1' . 0 0", 'a2'),
        d: '[x2 k h s m k k s m]*3 x2 k s k s s s s s', cnt: wheel(D05.B, "4' 3, 5' 3, 6' 5, 3'", 'd4'), high: L('c6 - - - - - - -', 'b5 - - - - - - -', 'a5 - - - - - - -', 'b5 - - - - - . .'),
        step: wheel(D05.B, "1' . . 3' . .", 'd3'), kit: three, ost: wheel(D05.B, '1! 1, 1, 3 1, 1, 2', 'd3'), war: 'x2 b! . b . b . b . | x2 b . b . b b . b',
      },
    },
    // The second strain with a new end, and the wheels set elsewhere.
    A4: {
      bars: 4, like: 'A2',
      parts: {
        l: L("e5' . e5 g5 . e5 b5 -", "d6' . b5 . g5 - b5 -", "g5' . g5 a5 . b5 c6 -", "b5' . a5 f#5 . d5 f#5 ."), h: fig(D05.A, 'x2 1 3 1 3 1 3 4 3', 'c3'), b: fig(D05.A, "x2 0 0 . 0 1' . 0 0", 'a2'),
        cnt: wheel(D05.A, "4' 3, 5' 3, 6' 5, 3'", 'd4', 16, 2), d: '[x2 k h s h k h s k]*3 x2 k s k s s s s s',
      },
    },
  },
  form: { intro: ['I'], loop: ['A', 'A2', 'B', 'B2', 'C', 'A3', 'D', 'E', 'B3', 'A4'] },
});

// ---------------------------------------------------------------- Hollow Crypt
// Nearly nothing. One voice, a sour fifth, a choir that breathes in after it. In C an organ says Oswin's sentence:
// what is written down there is his secret. Nobody plays its last note; the bass plays a wrong one instead.
const D06 = { A: 'Bm | Bm | G | F#', B: 'G | Bm | C | F#', C: 'Bm | Bm/A | G | F# | Bm | E | G | F#' };
const creep = "x1 1! 1, 1, . . . 1, 1, 1 1, 3, . . . . .";
export const d06: Piece = dungeonPiece('d06', {
  v: 1.2,
  bass: 'bass',
  echo: { beats: 1, fb: 0.45, tone: 1500, wide: true },
  hush: { hum: 'b1', toll: 'f#4' },
  old: { l: 1.05, h: 0.8, b: 0.55 },
  parts: {
    cnt: { inst: 'choir', v: 0.75, pan: 0.3, echo: 0.4 },
    far: { inst: 'choir', v: 0.6, pan: 0.42, echo: 0.6, layer: 'p3' },
    high: { inst: 'glass', v: 0.6, pan: -0.35, echo: 0.5 },
    sol: { inst: 'organ', v: 0.95, pan: -0.1, echo: 0.4 },
    step: { inst: 'pluckbass', v: 0.8, pan: 0.15 },
    ost: { inst: 'tremolo', v: 1.2, pan: -0.25 },
  },
  sections: {
    I: { bars: 2, parts: { h: `x2 v5 f#3 . . . b3 . . . | ${R}`, b: 'x32 b1', cnt: L('. . . . d4 - - -', '- - - - c#4 - . .'), step: null, d: 'x2 k . . . . . . . | . . . . . . h .', ost: fig('Bm | Bm', creep, 'e3'), war: 'x2 e . . . . . . .' } },
    A: {
      parts: {
        cnt: [L('. . . . d4 - - -', '- - - - b3 - - -', 'e4 - - - - - - -', 'e4 - - - c#4 - . .'), L('d4 - - - - - - -', '- - - - c#4 - b3 -', 'g4 - - - e4 - - -', 'e4 - - - f#4 - . .')],
        high: L(R, '. . . . b5 - - -', '- - - . . . . .', '. . . . c#6 - a#5 -'), step: fig(D06.A, "x2 . . . . 1' . . 3, | x16 .", 'e2'),
        kit: "x2 e, . . . . . r . | x16 .", ost: fig(D06.A, creep, 'e3'), war: 'x2 e! . e, . . . . . | x2 . . . . e . e, .',
      },
    },
    A2: {
      parts: {
        cnt: L('. . . . d4 - - -', '- - - - - - - -', 'b3 - - - - - - -', 'c#4 - - - - - . .'), high: null, step: fig(D06.A, "x2 . . . . 1' . . 3, | x16 .", 'e2'),
        kit: "x2 e, . . . . . r . | x16 .", ost: fig(D06.A, creep, 'e3'), war: 'x2 e! . e, . . . . . | x2 . . . . e . e, .',
      },
    },
    B: {
      parts: {
        cnt: L('d4 - - - - - - -', 'd4 - - - c#4 - b3 -', 'g4 - - - - - - -', 'f#4 - - - - - . .'), high: L(R, '. . . . f#5 - - -', R, '. . . . . . c#6 -'), step: fig(D06.B, "x2 1' . . . . . 1, 3, | x16 .", 'e2'),
        kit: "x2 e, . . r . . . . | x2 . . . . r . . .", ost: fig(D06.B, creep, 'd3'), war: 'x2 e! . e, . . . e, . | x2 . . . . e . e, .',
      },
    },
    B2: {
      parts: {
        cnt: L('d4 - - - - - - -', 'd4 - - - f#4 - - -', 'g4 - - - - - - -', 'f#4 - - - - - . .'), high: null, step: fig(D06.B, "x2 1' . . . . . 1, 3, | x16 .", 'e2'),
        kit: "x2 e, . . r . . . . | x2 . . . . r . . .", ost: fig(D06.B, creep, 'd3'), war: 'x2 e! . e, . . . e, . | x2 . . . . e . e, .',
      },
    },
    C: {
      bars: 8,
      parts: {
        sol: L('b4 - c#5 - d5 - f#5 -', '- - e5 - - - . .', 'b4 - d5 - g5 - - -', 'f#5 - - - c#5 - . .', 'b4 - c#5 - d5 - f#5 -', '- - e5 - - - . .', 'd5 - - - - - b4 -', 'a#4 - - - - - . .'),
        l: null, call: null, h: null, d: '[x2 k . . . . . . . | x16 .]*4',
        b: 'x16 b1 | a1 | g1 | f#1 | b1 | g#1 | g1 | x2 f#1 - - - - - c2 -',
        cnt: L('b3+d4 - - - - - - -', 'c#4+e4 - - - - - - -', 'b3+d4 - - - - - - -', 'c#4+f#4 - - - - - . .', 'b3+d4 - - - - - - -', 'b3+e4 - - - - - - -', 'b3+g4 - - - - - - -', 'c#4+f#4 - - - - - . .'),
        high: L(R, '. . . . . . g5 -', R, '. . . . . . a#5 -', R, '. . . . . . b5 -', R, R), step: null, kit: null, ost: fig(D06.C, creep, 'd3'), war: 'x2 e! . e, . . . . .',
      },
    },
    D: {
      parts: {
        // Once the spell is found, somebody far off begins the sentence in D and is cut short by the sour note.
        far: `${R} | ${R} | x2 v5 b3 - c#4 - d4 - f#4 - | - - . . . . . .`, l: null, call: null, h: 'x2 . . . . f#3 . . . | . . . . . . b3 . | x16 . | x2 . . f4 . . . . .', b: 'x32 b1 | x32 b1', cnt: null, high: null, sol: null, d: `x2 [k . . . . . . . | x16 . | x2]*2`, step: null, kit: null, ost: fig('Bm | Bm | Bm | Bm', creep, 'e3'), war: 'x2 e . e, . . . . .' },
    },
    A3: {
      parts: {
        l: L('b4 - - - . . f5 -', '- - . . e5 - d5 -', 'e5 - - - . . d5 c#5', 'a#4 - - - f#5 - . .'), h: 'x2 . . . . f#3 . . . | . . b3 . . . f#3 . | . . . . g3 . b3 . | . . c#4 . . . a#3 .', b: 'x32 b1 | x16 e2 | x8 f#1 c2', d: 'x2 k . . . . . . . | . . . . . . h . | x16 . | x2 . . . . t . t .',
        cnt: L('. . . . d4 - - -', '- - - - b3 - - -', 'b3 - - - g4 - - -', 'f#4 - - - - - . .'), high: L(R, '. . . . . . . .', '. . b5 - - - - -', R), step: fig('Bm | Bm | Em | F#', "x2 . . . . 1' . . 3, | x2 . . . . 1' . . 3, | x2 . . . . 1' . . 3, | x16 .", 'e2'),
        kit: "x2 e, . . . . . r . | x2 . . y, . . . . .", ost: fig('Bm | Bm | Em | F#', creep, 'e3'), war: 'x2 e! . e, . . . . . | x2 . . . . e . e, .',
      },
    },
    B3: {
      parts: {
        l: L('. . d5 - - - g5 -', 'f#5 - - - . . . .', '. . g5 - - - e5 -', 'c#5 - - - a#4 - . .'), h: 'x2 g3 . . . d4 . . . | . . . . f#3 . b3 . | c3 . . . g3 . c4 . | . . . . a#3 . . .', b: 'x16 g1 | b1 | c2 | f#1', d: 'x2 k . . . . . . . | . . . . h . . . | k . . . . . . . | . . t . . . t .',
        cnt: L('b3 - - - d4 - - -', 'd4 - - - b3 - - -', 'c4 - - - e4 - - -', 'e4 - - - c#4 - . .'), high: L('b5 - - - - - - -', '. . . . . . . .', 'c6 - - - - - - -', 'a#5 - - - - - . .'), step: fig(D06.B, "x2 1' . . . 3' . 1, 3,", 'e2'),
        kit: "x2 e, . . r . . . . | x2 . . . . r . y, .", ost: fig(D06.B, creep, 'd3'), war: 'x2 e! . e, . . . e, . | x2 . . . . e . e, .',
      },
    },
  },
  form: { intro: ['I'], loop: ['A', 'C', 'A2', 'B', 'D', 'B2', 'A3', 'B3'] },
});

// ---------------------------------------------------------------- Shattered Fortress
// A garrison that still parades, with half of it missing: the snare leaves out the last beat of every fourth bar,
// a different hole each time. In C the horns march to the Veil's tune; they do not know why they know it.
const D07 = {
  A: 'Dm | Dm | Eb | A', B: 'Bb | Dm | Eb | A', B2: 'Bb | F | Eb | A', C: 'Dm | Eb | Bb | Dm | Gm | Ab | Eb | A', D: 'Dm | Dm | Eb | Eb | C | A | Dm | A', B3: 'Bb | F | Eb | A | Bb | C | Dm | A',
};
const snare = ['x1 v6 s . . s, s . s, . s . . s, s . s, s, | s . . s, s . s, . s . s, s, s s, s, s, | s . . s, s . s, . s . . s, s . s, s, | s . . s, s . s, s, s! . . . . . . .',
  'x1 v6 s . . s, s . s, . s . . s, s . s, s, | s . . s, s . s, . s . s, s, s s, s, s, | s . . s, s . s, . s . . s, s . s, s, | s! . . . . . . . s . s, s, s s, s s,'];
const drill = "x1 1! . 1, 1, 1 . 1, 1, 1! . 1, 1, 3 1, 2 1,";
export const d07: Piece = dungeonPiece('d07', {
  v: 1,
  bass: 'pluckbass',
  echo: { beats: 0.5, fb: 0.2, tone: 2400, wide: true },
  hush: { hum: 'd2', toll: 'a4' },
  old: { d: 0.8 },
  parts: {
    cnt: { inst: 'brass', v: 0.55, pan: 0.32, echo: 0.2 },
    high: { inst: 'whistle', v: 0.5, pan: -0.32, echo: 0.2 },
    sol: { inst: 'brass', v: 0.9, pan: 0.05, echo: 0.35 },
    side: { inst: 'drums', v: 0.85, pan: 0.15 },
    step: { inst: 'pizz', v: 0.8, pan: -0.25 },
    ost: { inst: 'tremolo', v: 1.1, pan: 0.2 },
  },
  sections: {
    I: {
      ch: D07.A,
      parts: {
        h: fig(D07.A, 'x2 1 . . . 1 . . .', 'c4'), b: 'x2 d2 . . . d2 . . . | d2 . . . d2 . a1 . | eb2 . . . eb2 . . . | a1 . . . a1 . c#2 .', d: null, step: null,
        cnt: L(R, '. . . . . d4 d4 d4', 'eb4 - - - . . . .', '. . . . . e4 e4 c#4'), kit: 'v3>7/4 x1 s . . s, s . s, . s . . s, s . s, s, | = | = | s . . s, s . s, s, s! . . . . . . .', ost: fig(D07.A, drill, 'd3'), war: 'x2 b . . . b . . .',
      },
    },
    // Every round begins like this: one snare on an empty square, and nobody to march.
    N: {
      bars: 4,
      parts: {
        side: snare, b: 'x16 . | . | x2 d2 . . . d2 . . . | d2 . . . a1 . . .', d: null, step: null,
        ost: fig('Dm | Dm | Dm | Dm', "x1 v5 1 . 1, 1, 1 . 1, 1, 1 . 1, 1, 1 . 1, 1,", 'd3'), war: 'x2 b . . . b . . .',
      },
    },
    A: {
      parts: {
        body: 'x16 a3+d4+f4 | a3+d4+f4 | g3+bb3+eb4 | a3+c#4',
        cnt: [L('. . . . f4 - - -', '- - - - a4 - f4 -', 'g4 - - - bb4 - - -', 'a4 - - - e4 - . .'), L('. . . . a4 - - -', 'a4 - - - f4 - d4 -', 'eb4 - - - g4 - - -', 'g4 - - - a4 - . .')],
        high: L('d6 - - - - - - -', 'd6 - - - c6 - d6 -', 'bb5 - - - - - c6 -', '. . . . e6 - g6 e6'), step: fig(D07.A, "x2 . 1' . 3' . 1' . 3'", 'c3'), kit: snare,
        ost: fig(D07.A, drill, 'd3'), war: 'x2 b! . . b b . b . | x2 b . . b b . b b',
      },
    },
    A2: {
      ch: D07.A,
      parts: {
        cnt: L('. . . . f4 - - -', 'a4 - - - f4 - - -', 'bb4 - - - g4 - - -', 'a4 - - - c#5 - . .'), high: null, step: fig(D07.A, "x2 . 1' . 3' . 1' . 3'", 'c3'), kit: [snare[1]!, snare[0]!],
        ost: fig(D07.A, drill, 'd3'), war: 'x2 b! . . b b . b . | x2 b . . b b . b b',
      },
    },
    B: {
      ch: D07.B,
      parts: {
        cnt: L('d4 - - - f4 - - -', 'f4 - - - a4 - - -', 'eb4 - - - g4 - bb4 -', 'a4 - - - e4 - . .'), high: L('d6 - - - - - - -', 'd6 - - - - - e6 -', 'eb6 - - - - - d6 -', 'c#6 - - - - - . .'),
        step: fig(D07.B, "x2 1' . 3' . 5' . 3' .", 'c3'), 
        // The parade stops for two bars and the tune steps out alone.
        kit: snare.map((s) => `x16 . | x1 v6 . . . . . . . . s, s, s, s, s s s s |${s.split('|').slice(2).join('|')}`), d: 'x2 k . . . k . . . | k . . . k . . s | k . h s k k s . | k . h s k k s .',
        ost: fig(D07.B, drill, 'd3'), war: 'x2 b! . . b b . b . | x2 b . . b b . b b',
      },
    },
    B2: {
      ch: D07.B2,
      parts: {
        cnt: L('d4 - - - bb4 - - -', 'c5 - - - a4 - - -', 'bb4 - - - g4 - - -', 'a4 - - - e4 - . .'), high: null, step: fig(D07.B2, "x2 1' . 3' . 5' . 3' .", 'c3'), kit: [snare[1]!, snare[0]!],
        ost: fig(D07.B2, drill, 'd3'), war: 'x2 b! . . b b . b . | x2 b . . b b . b b',
      },
    },
    C: {
      bars: 8, ch: D07.C,
      parts: {
        sol: L("a4! - d4 - - - . .", "g4 - eb4 - - - . .", "f4 - - - d4 - - -", "- - - - . . . .", "v8 d5! - g4 - - - . .", "c5 - ab4 - - - . .", "bb4 - - - g4 - - -", "a4 - - - - - . ."),
        l: L(R, '. . . . . . eb5 eb5', 'f5 - . f5 f5 - d5 -', 'd5 - f5 - a5 - . .', R, '. . . . . . ab5 ab5', 'bb5 - . bb5 bb5 - g5 -', 'a5 - - - e5 - . .'), call: null,
        h: fig(D07.C, "x2 1' . 3' . 1' . 3' .", 'a3'), b: 'x2 d2 . a1 . d2 . a1 . | eb2 . bb1 . eb2 . eb2 . | bb1 . f2 . bb1 . d2 . | d2 . a1 . d2 . f2 . | g1 . d2 . g1 . d2 . | ab1 . eb2 . ab1 . c2 . | eb2 . bb1 . eb2 . g1 . | a1 . a1 a1 a1 . e2 .',
        d: '[x2 k . . . k . . .]*8', cnt: null, high: L(R, '. . . . bb5 c6 bb5 .', R, '. . . . d6 eb6 d6 .', R, '. . . . eb6 f6 eb6 .', R, '. . c#6 - - - . .'), step: null, kit: ['[x1 v6 s . . . s, . s, . s . . . s . s, s,]*8'],
        ost: fig(D07.C, drill, 'd3'), war: 'x2 b! . . . b . b .',
      },
    },
    A3: {
      ch: D07.A,
      parts: {
        l: L("d5' . d5 d5 a5 - g5 -", "f5' . e5 f5 a5 - d6 -", "eb6' . d6 c6 bb5 - g5 -", "a5' . g5 e5 c#5 - - ."), h: fig(D07.A, 'x2 1 . 3 . 4 . 3 .', 'c4'), b: 'x2 d2 . d2 d2 d2 . c2 . | bb1 . bb1 bb1 a1 . f1 . | eb2 . eb2 eb2 g1 . bb1 . | a1 . a1 a1 c#2 . e2 .',
        d: '[x2 k . s s k . s .]*3 x2 k . s s s s s s', cnt: L("f4 - - - - - - -", 'd4 - - - f4 - - -', 'g4 - - - - - bb4 -', 'c#4 - - - a4 - . .'), high: L('f5 - - - - - - -', 'd6 - - - f6 - - -', 'g6 - - - - - eb6 -', '. . . . e6 g6 e6 c#6'),
        step: fig(D07.A, "x1 1' . 1' 1, 3' . 1' . 1' . 1' 1, 3' . 1' .", 'c3'), kit: snare, ost: fig(D07.A, drill, 'd3'), war: 'x2 b! . . b b . b . | x2 b . . b b . b b',
      },
    },
    D: {
      bars: 8,
      parts: {
        // The parade ground, empty. Orders are still given.
        sol: L("v6 d4' . d4' d4' a4 - - -", R, "eb4' . eb4' eb4' bb4 - - -", R, "v7 c5 - bb4 - g4 - e4 -", "e4 - - - - - . .", "f4' . f4' f4' d5 - - -", "c#5 - - - - - . ."),
        l: null, call: null, h: null, b: 'x16 d2 | d2 | eb2 | eb2 | x8 c2 g1 | a1 e2 | x16 d2 | x2 a1 - - - - - . .', d: "x2 k . . . . . . . | . . . . s, . . . | k . . . . . . . | . . . . . . s, . | k . . . . . . . | x16 . | x2 k . . . s, . s, . | k . s, s, s s s s", step: null, kit: null, cnt: null,
        ost: fig(D07.D, "x1 v5 1 . 1, 1, 1 . 1, 1, 1 . 1, 1, 1 . 1, 1,", 'd3'), war: 'x2 b . . . . . b, .',
      },
    },
    B3: {
      bars: 8, ch: D07.B3,
      parts: {
        l: L('d6 - - c6 bb5 - a5 -', 'c6 - - bb5 a5 - f5 -', 'bb5 - - a5 g5 - eb5 -', 'e5 - a5 - c#6 - - .', 'f5 - - - d6 - - -', 'g5 - - - e6 - - -', 'f6 - - e6 d6 - a5 -', "a5' . a5' a5' a5 - - ."), h: fig(D07.B3, 'x2 1 . 3 . 5 . 3 .', 'a3'),
        b: 'x2 bb1 . bb1 bb1 bb1 . f2 . | f1 . f1 f1 f1 . c2 . | eb2 . eb2 eb2 eb2 . bb1 . | a1 . a1 a1 a1 . e2 . | bb1 . bb1 bb1 bb1 . d2 . | c2 . c2 c2 c2 . e2 . | d2 . d2 d2 f2 . d2 . | a1 . a1 a1 a1 . a1 a1', d: '[x2 k . h s k k s .]*7 x2 k . s s k s s s',
        cnt: L('f4 - - - - - - -', 'a4 - - - - - - -', 'g4 - - - - - - -', 'a4 - - - e4 - . .', 'v9 d5 - c5 bb4 f4 - bb4 d5', 'e5 - d5 c5 g4 - c5 e5', 'v7 d5 - - - - - a4 -', "a4' . a4' a4' e4 - . ."), high: L(R, R, R, R, 'f6 - - - - - - -', 'g6 - - - - - - -', 'a5 - - - - - - -', 'e6 - - - - - . .'),
        step: fig(D07.B3, "x1 1' . 1' 1, 3' . 1' . 1' . 1' 1, 3' . 1' .", 'c3'), kit: [`${snare[0]} | ${snare[1]}`], ost: fig(D07.B3, drill, 'd3'), war: 'x2 b! . . b b . b . | x2 b . . b b . b b',
      },
    },
  },
  form: { intro: ['I'], loop: ['N', ...LOOP] },
});

// ---------------------------------------------------------------- Fractured Temple
// Two whole-tone scales that never agree, and a floor with pieces missing: bars lose a beat without warning (X), and
// the middle is a waltz that limps. In D a choir almost remembers the Veil's tune, breaks off before the last note,
// starts again, and this time finds it.
const D08 = { A: 'Caug | Daug | Caug | A#aug', B: 'Baug | Aaug | Gaug | G#aug', A3: 'Caug | Daug | Caug | E', C: 'Caug | A#aug | Caug | E | Caug | E | Daug | E', D: 'Caug | Caug | Daug | Daug | Caug | D7 | E7 | Am' };
const shiver = 'x1 v6 1 2, 3, 2, 1 2, 3, 4, 3 2, 1, 2, 3 2, 1, 2,';
export const d08: Piece = dungeonPiece('d08', {
  v: 1.15,
  bass: 'bass',
  echo: { beats: 1.5, fb: 0.42, tone: 2400, wide: true },
  hush: { hum: 'c2', toll: 'f#4' },
  old: { l: 0.8, h: 0.4, b: 0.7 },
  parts: {
    cnt: { inst: 'glass', v: 0.6, pan: 0.35, echo: 0.4 },
    high: { inst: 'musicbox', v: 0.55, pan: -0.38, echo: 0.5 },
    sol: { inst: 'choir', v: 1.05, pan: -0.05, echo: 0.4 },
    // The second voice, while his echo stands: it answers on the off beats.
    ans: { inst: 'glass', v: 0.62, pan: -0.4, layer: 'echo', echo: 0.5 },
    floor: { inst: 'pad', v: 0.7, pan: 0.1 },
    step: { inst: 'pizz', v: 0.9, pan: 0.2, echo: 0.2 },
    ost: { inst: 'tremolo', v: 1.1, pan: 0.2 },
  },
  sections: {
    I: { ch: D08.A, parts: { h: fig(D08.A, 'x2 v5 1 . 2 . 3 . 2 .', 'a#4'), b: 'x16 c2 | d2 | c2 | a#1', cnt: L(R, '. . . . f#4 - - -', '- - - - g#4 - - -', 'f#4 - - - - - . .'), step: null, d: 'x2 . . h . . h . .', ost: fig(D08.A, shiver, 'e3'), war: 'x2 u . . . . . . .' } },
    A: {
      ch: D08.A,
      parts: {
        ans: fig(D08.A, 'x2 . . 3 . . 2 . 1', 'a4'),
        cnt: [L('e4 - - - - - f#4 -', 'f#4 - - - d4 - - -', 'e4 - - - g#4 - - -', 'a#4 - - - f#4 - . .'), L('c5 - - - - - a#4 -', 'a#4 - - - f#4 - - -', 'g#4 - - - e4 - - -', 'd4 - - - f#4 - . .')],
        high: L('. . e6 - d6 - c6 -', 'd6 - - - - - . .', R, '. . a#5 - c6 - d6 -'), step: fig(D08.A, "x2 1' . . 3' . . 2' . | x2 . 1' . . 3' . . .", 'e2'), kit: 'x2 . z . . x . . x | . . z . . x . .', ost: fig(D08.A, shiver, 'e3'), war: 'x2 e . . b . . b . | x2 e . . b . b . .',
      },
    },
    A2: {
      ch: D08.A,
      parts: {
        ans: fig(D08.A, 'x2 . . 3 . . 2 . 1', 'a4'),
        cnt: L('e4 - - - - - f#4 -', 'f#4 - - - a#4 - - -', 'c5 - - - g#4 - - -', 'a#4 - - - f#4 - . .'), high: null, step: fig(D08.A, "x2 1' . . 3' . . 2' . | x2 . 1' . . 3' . . .", 'e2'), kit: 'x2 . z . . x . . x | . . z . . x . .', ost: fig(D08.A, shiver, 'e3'), war: 'x2 e . . b . . b . | x2 e . . b . b . .',
      },
    },
    X: {
      bars: 2, bar: 12,
      parts: {
        h: fig('Caug | Baug', 'x2 3 2 1 3 2 1', 'b4'), b: 'x12 g#1 | b1', cnt: 'x12 e5 | x2 d#5 - - - . .', high: 'x12 . | x2 . . d#6 - c#6 -', step: null, d: 'x2 k . h . h .', kit: 'x2 . z . . z .', ost: fig('Caug | Baug', 'x1 1 2, 3, 2, 1 2, 3, 2, 1 2, 3, 2,', 'e3'), war: 'x2 e . . b . .',
      },
    },
    B: {
      ch: D08.B,
      parts: {
        ans: fig(D08.B, 'x2 . . 3 . . 2 . 1', 'a4'),
        cnt: L('d#4 - - - - - f4 -', 'f4 - - - c#4 - - -', 'd#4 - - - g4 - - -', 'e4 - - - g#4 - . .'), high: L('. . d#6 - c#6 - b5 -', 'c#6 - - - - - . .', R, '. . g#5 - a#5 - c6 -'), step: fig(D08.B, "x2 1' . . 3' . . 2' . | x2 . 1' . . 3' . . .", 'd2'), kit: 'x2 x . . z . . x . | . . x . . z . .', ost: fig(D08.B, shiver, 'e3'), war: 'x2 e . . b . . b . | x2 e . . b . b . .',
      },
    },
    B2: {
      ch: D08.B,
      parts: {
        ans: fig(D08.B, 'x2 . . 3 . . 2 . 1', 'a4'),
        cnt: L('g4 - - - - - f4 -', 'f4 - - - a4 - - -', 'g4 - - - d#4 - - -', 'e4 - - - c5 - . .'), high: null, step: fig(D08.B, "x2 1' . . 3' . . 2' . | x2 . 1' . . 3' . . .", 'd2'), kit: 'x2 x . . z . . x . | . . x . . z . .', ost: fig(D08.B, shiver, 'e3'), war: 'x2 e . . b . . b . | x2 e . . b . b . .',
      },
    },
    C: {
      bars: 8, bar: 12, ch: D08.C,
      parts: {
        l: L('g#5 - - e5 - f#5', 'a#5 - - - - .', 'c6 - g#5 - e5 f#5', 'g#5 - - b5 - .', 'g#5 - - c6 - d6', 'e6 - - - b5 -', 'a#5 - - g#5 f#5 -', 'b5 - g#5 - - .'), h: fig(D08.C, 'x2 . 2 3 . 2 .', 'a#4'), b: 'x12 c2 | a#1 | g#1 | e2 | c2 | g#1 | f#1 | e2', d: 'x2 k . . h . . | . . h . h .',
        cnt: L('x12 . x2', 'x12 . x2', 'e4 - - - - -', 'e4 - - - b4 -', 'x12 . x2', 'g#4 - - - e4 -', 'd4 - - - f#4 -', 'b4 - - - g#4 .'), high: L('x12 . x2', '. . d6 - c6 -', 'x12 . x2', 'x12 . x2', 'x12 . x2', 'x12 . x2', '. . . . d6 c6', 'x12 . x2'),
        step: fig(D08.C, "x2 1' . . . 3, .", 'e2'), kit: 'x2 . . z . . x | . x . . z .', ost: fig(D08.C, 'x1 v6 1 2, 3, 2, 1 2, 3, 4, 3 2, 1, 2,', 'e3'), war: 'x2 e . . b . .',
      },
    },
    A3: {
      ch: D08.A3,
      parts: {
        ans: fig(D08.A3, 'x2 . . 3 . . 2 . 1', 'a4'),
        // One bar said twice, the second time a single note lower; and with that note the floor is there.
        l: L('g#5 - - - e5 - - f#5', 'a#5 - - - d6 - - .', 'c6 - - g#5 e5 - - .', 'b5 - - g#5 e5 - - .'), h: fig(D08.A3, 'x2 1 2 3 4 3 2 3 2', 'a#4'), b: 'x8 c2 e2 | d2 f#2 | g#1 c2 | e2 b1', d: '[x2 . . h . . h . .]*3 x2 . . h . . h o .',
        cnt: L('e4 - - - g#4 - - -', 'f#4 - - - a#4 - - -', 'c5 - - - - - - -', 'b4 - - - g#4 - . .'), high: L('e6 - d6 - c6 - - -', R, '. . c6 - d6 - e6 -', '. . . . e6 - b5 -'), step: fig(D08.A3, "x1 1' . . . . . 3' . . 2' . . 3' . . .", 'e2'), kit: 'x2 . z . x x . z x | z . z . . x z .', ost: fig(D08.A3, shiver, 'e3'), war: 'x2 e . . b . . b . | x2 e . . b . b . .',
      },
    },
    D: {
      bars: 8,
      parts: {
        sol: L('v6 g#4 - - - c4 - - -', '- - - - f#4 - - -', 'd4 - - - e4 - - -', '- - . . . . . .', 'v7 g#4 - - - c4 - - -', '- - - - f#4 - - -', 'd4 - - - e4 - - -', 'c4 - - - - - . .'),
        l: null, call: null, h: null, b: 'x16 c2 | c2 | f#1 | f#1 | c2 | d2 | x8 e2 g#1 | x16 a1',
        // The second time the ground agrees with them, and the last note is home.
        floor: 'x16 . | . | . | . | v6 c3+e3+g#3 | c3+f#3+a3 | b2+d3+g#3 | c3+e3+a3', d: 'x2 . . h, . . . . . | x16 .', cnt: null, high: null, step: null, kit: null, ost: fig(D08.D, 'x2 v5 1 1, 2 1, 3 1, 2 1,', 'e3'), war: 'x2 e . . . . . e, .',
      },
    },
    B3: {
      ch: D08.B,
      parts: {
        l: L('d#6 - - c#6 b5 - g5 -', 'c#6 - - b5 a5 - f5 -', 'g5 - - a5 b5 - d#6 -', 'c6 - - g#5 e5 - - .'), h: fig(D08.B, 'x2 1 2 3 4 3 2 3 2', 'g4'), b: 'x8 b1 d#2 | a1 c#2 | g1 b1 | g#1 c2', d: '[x2 k . h . . h . .]*3 x2 k . h . c . . .',
        cnt: L('d#4 - - - g4 - - -', 'c#4 - - - f4 - - -', 'g4 - - - d#4 - - -', 'c5 - - - g#4 - . .'), high: L(R, '. . d#6 - c#6 - b5 -', R, '. . e6 - d6 - c6 -'), step: fig(D08.B, "x1 1' . . . . . 3' . . 2' . . 3' . . .", 'd2'), kit: 'x2 x . z z . . x z | . z x . . z . .', ost: fig(D08.B, shiver, 'e3'), war: 'x2 e . . b . . b . | x2 e . . b . b . .',
      },
    },
  },
  form: { intro: ['I'], loop: ['A', 'A2', 'X', 'B', 'B2', 'C', 'A3', 'D', 'B3'] },
});

// ---------------------------------------------------------------- the plain dungeon
// The old tune with levels, and one thing of its own: when the tune stops for breath, something knocks back.
const DUN = { A: 'Dm | Dm | Bb | A', A3: 'Dm | Bb | Gm | A', B: 'Gm | Dm | Bb | A', C: 'Gm | Dm/F | Eb | Bb/D | Gm | A | Dm | A' };
const KNOCK = 'x16 . | x2 . . . . . . q, . | x16 . | x2 . . . . . q . q,';
const KNOCK2 = 'x16 . | x2 . . . . . . q, . | x16 . | x2 . . . . . q q, .';
const grind = 'x1 1! 1, 1, 1 1, 1, 3 1, 1! 1, 1, 1 1, 2 1, 3';
export const dungeon: Piece = dungeonPiece('dungeon', {
  v: 1.3,
  echo: { beats: 0.75, fb: 0.3, tone: 2200, wide: true },
  hush: { hum: 'd2', toll: 'a4' },
  parts: {
    cnt: { inst: 'reed', v: 0.5, pan: 0.32, echo: 0.3 },
    high: { inst: 'chipsoft', v: 0.4, pan: -0.3, echo: 0.3 },
    sol: { inst: 'reed', v: 0.85, pan: -0.1, echo: 0.4 },
    knock: { inst: 'drums', v: 0.9, pan: -0.4, echo: 0.5 },
    step: { inst: 'pizz', v: 0.8, pan: 0.2 },
    ost: { inst: 'tremolo', v: 1.1, pan: 0.2 },
  },
  sections: {
    I: { ch: DUN.A, parts: { h: fig(DUN.A, 'x2 1 . 3 . 4 . 3 .', 'a2'), b: 'x2 d2 . . d2 . . d2 . | d2 . . d2 . . d2 . | bb1 . . bb1 . . bb1 . | a1 . . a1 . . a1 c#2', step: null, d: 'x2 k . . . k . . .', ost: fig(DUN.A, grind, 'd3'), war: 'x2 b . . b . . b .' } },
    A: {
      ch: DUN.A,
      parts: { knock: KNOCK,
        cnt: [L('f4 - - - - - a4 -', 'g4 - - - f4 - - -', 'd4 - - - f4 - - -', 'e4 - - - a4 - . .'), L('a4 - - - - - f4 -', 'e4 - - - d4 - - -', 'f4 - - - bb4 - - -', 'a4 - - - e4 - . .')], high: L('a5 - - - - - - -', 'a5 - - - - - - -', 'bb5 - - - - - - -', '. . . . e5 g5 a5 c#6'),
        step: fig(DUN.A, "x2 . 3' . . 3' . . 5'", 'd2'), kit: 'x2 . x z . . x z x,', ost: fig(DUN.A, grind, 'd3'), war: 'x2 b! . . b . . b . | x2 b . . b . . b b',
      },
      fills: { d: ['x2 k . h k s s x1 s s, s s,', 'x2 k . t k t . t t'] },
    },
    A2: {
      ch: DUN.A,
      parts: { knock: KNOCK2, cnt: L('f4 - - - - - a4 -', 'a4 - - - g4 - f4 -', 'f4 - - - d4 - - -', 'c#4 - - - a4 - . .'), high: null, step: fig(DUN.A, "x2 . 3' . . 3' . . 5'", 'd2'), kit: 'x2 . x z . . x z x,', ost: fig(DUN.A, grind, 'd3'), war: 'x2 b! . . b . . b . | x2 b . . b . . b b' },
    },
    B: {
      ch: DUN.B,
      parts: { knock: KNOCK, cnt: L('d4 - - - bb4 - - -', 'a4 - - - f4 - - -', 'bb4 - - - g4 - f4 -', 'e4 - - - a4 - . .'), high: L('d6 - - - - - - -', 'a5 - - - - - - -', 'bb5 - - - - - - -', 'a5 - - - - - . .'), h: `x16 . | x16 . | ${fig('Bb | A', 'x2 1 3 4 3 5 3 4 3', 'a2')}`, step: fig(DUN.B, "x2 . 3' . . 3' . . 5'", 'd2'), kit: 'x2 x . z x . x z .', ost: fig(DUN.B, grind, 'd3'), war: 'x2 b! . . b . . b . | x2 b . . b . . b b' },
    },
    B2: {
      ch: DUN.B,
      parts: { knock: KNOCK2, cnt: L('d4 - - - g4 - - -', 'a4 - - - f4 - - -', 'd4 - - - bb4 - g4 -', 'a4 - - - e4 - . .'), high: null, step: fig(DUN.B, "x2 . 3' . . 3' . . 5'", 'd2'), kit: 'x2 x . z x . x z .', ost: fig(DUN.B, grind, 'd3'), war: 'x2 b! . . b . . b . | x2 b . . b . . b b' },
    },
    C: {
      bars: 8, ch: DUN.C,
      parts: {
        l: L('bb4 - - d5 g5 - a5 -', 'f5 - - - d5 - . .', 'eb5 - - g5 bb5 - g5 -', 'f5 - - d5 bb4 - . .', 'g5 - a5 bb5 - - d6 -', 'c#6 - - a5 e5 - g5 -', 'f5 - - e5 d5 - a4 -', 'c#5 - - - - - . .'), h: fig(DUN.C, 'x2 1 . 3 5 4 . 3 .', 'g2'),
        b: 'x2 g1 - . g1 . . g1 . | f1 - . f1 . . a1 . | eb2 - . eb2 . . g1 . | d2 - . d2 . . f1 . | g1 - . g1 . . bb1 d2 | a1 - . a1 . . c#2 e2 | d2 - . d2 . . f2 d2 | a1 - . a1 . . a1 c#2', d: '[x2 k . h . . . h .]*7 x2 k . h k s . s s',
        knock: `x16 . | x2 . . . . . . q, . | x16 . | x2 . . . . . . q . | x16 . | . | . | x2 . . . . . . q q,`,
        cnt: L(R, '. . . . . . d4 f4', R, '. . . . . . bb3 d4', R, '. . . . . . a4 c#5', 'd5 - - - f4 - - -', 'e4 - - - g4 - . .'), high: L(R, R, R, R, 'd6 - - - - - - -', 'a5 - - - - - - -', 'a5 - - - - - - -', 'g5 - - - e5 - . .'), step: fig(DUN.C, "x2 . 3' . . 3' . . 5'", 'd2'), kit: 'x2 . . z . . . z .', ost: fig(DUN.C, grind, 'c3'), war: 'x2 b! . . b . . b .',
      },
    },
    A3: {
      ch: DUN.A3,
      parts: { knock: KNOCK2, l: L('d5 - . a4 d5 - e5 -', 'f5 - e5 d5 f5 - bb5 -', 'bb5 - a5 g5 d5 - g5 -', 'e5 - - f5 e5 - c#5 .'), h: fig(DUN.A3, 'x2 1 3 4 3 5 3 4 3', 'a2'), b: 'x2 d2 . . d2 . . c2 . | bb1 . . bb1 . . d2 . | g1 . . g1 . . bb1 . | a1 . . a1 . . e2 c#2', d: '[x2 k . h . s . h .]*3 x2 k . h k s . s .',
        cnt: L('f4 - - - a4 - - -', 'bb4 - - - a4 - f4 -', 'd4 - - - - - g4 -', 'a4 - - - e4 - . .'), high: L('a5 - - - - - - -', 'bb5 - - - d6 - c6 -', 'd6 - - - - - bb5 -', '. . . . a5 - g5 e5'), step: fig(DUN.A3, "x1 . . 3' . 1' . 3' . . . 3' . 5' . 3' .", 'd2'), kit: 'x1 . . x, x z . . x, . . x, x z . x x,', ost: fig(DUN.A3, grind, 'd3'), war: 'x2 b! . . b . . b . | x2 b . . b . . b b' },
    },
    D: {
      bars: 8,
      parts: { knock: `x16 . | x2 . . . . . . q . | x16 . | x2 . . . . . . q q, | x16 . | x2 . . . . . . q . | x16 . | x2 . . . . q . q q`, l: null, call: null, h: null, b: 'x2 d2 . . d2 . . . . | d2 . . d2 . . . . | bb1 . . bb1 . . . . | a1 . . a1 . . . . | g1 . . g1 . . . . | bb1 . . bb1 . . . . | e2 . . e2 . . . . | a1 . . a1 . . c#2 e2', d: '[x2 k . . . . . h .]*7 x2 k . h . s . s s', step: null, kit: null, cnt: null, high: null,
        sol: L('v6 a4 - - - d5 - c5 -', 'a4 - - - - - . .', 'f4 - g4 a4 bb4 - d5 -', 'c#5 - - - a4 - . .', 'v7 bb4 - - - d5 - e5 -', 'f5 - - - d5 - . .', 'e5 - d5 - bb4 - g4 -', 'a4 - - - - - . .'), ost: fig('Dm | Dm | Bb | A | Gm | Bb | Em7b5 | A', 'x2 v6 1 1, 1, 3 1, 1, 1 1,', 'd3'), war: 'x2 b . . b, . . . .' },
    },
    B3: {
      ch: DUN.B,
      parts: { knock: KNOCK, l: L('bb5 - g5 d5 - g5 bb5 -', 'a5 - f5 a5 d6 - a5 -', 'bb5 - f5 d5 - f5 bb5 -', 'a5 - e5 c#5 a4 - - .'), h: fig(DUN.B, 'x2 1 3 4 3 5 3 4 3', 'a2'), b: 'x2 g1 . . g1 . . bb1 . | d2 . . d2 . . a1 . | bb1 . . bb1 . . f1 . | a1 . . a1 . . e2 a1', d: '[x2 k . h h s . h .]*3 x2 k . s . s . s s',
        cnt: L('d5 - - - bb4 - - -', 'a4 - - - f4 - - -', 'f4 - - - bb4 - - -', 'c#5 - - - e4 - . .'), high: L('d6 - - - - - - -', 'd6 - - - f6 - - -', 'd6 - - - - - - -', 'c#6 - - - - - . .'), step: fig(DUN.B, "x1 . . 3' . 1' . 3' . . . 3' . 5' . 3' .", 'd2'), kit: 'x1 x . x, x z . . x, . . x, x z . x x,', ost: fig(DUN.B, grind, 'd3'), war: 'x2 b! . . b . . b . | x2 b . . b . . b b' },
    },
  },
  form: { intro: ['I'], loop: LOOP },
});
