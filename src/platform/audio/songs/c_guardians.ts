// The guardians. In a fight every layer sounds, so what changes is the form: intro, first third, second third
// (phase2), last third (phase3), and one blow at the end (outro).

import { pieceFromTrack, type Piece } from '../format';
import { fig } from '../helpers';
import { again, L, oldParts, R } from './c_tools';

// ---------------------------------------------------------------- boss: the wild ones
// The old tune, 160, E minor. It starts with drums and nothing else. Second third: a whole tone higher, the bass in
// sixteenths. Last third: faster, everything over one held bass note that refuses to move until the last bar.
const W = {
  A: 'Em | C | D | B', B: 'Am | B | C | D', B2: 'Am | B | C | B', C: 'Em | D | C | B | Em | G | Am | B', D: 'Am | Em | Am | Em | C | D | B | B', P: 'Am | Em | C | D | Am | Em | C | B',
};
const race = 'x1 0! 0, 0 0, 1 0, 0, 0 0! 0, 0 0, 1 0, 1 0,';
const wild = pieceFromTrack('boss', 2);
const hits = (c: string): string => fig(c, "x2 1+3+5! . . . . . . 1+3+5' | x2 . . . 1+3+5! . . . .", 'g3');
const boss: Piece = {
  ...wild,
  role: 'boss', v: 1, echo: { beats: 0.75, fb: 0.2, tone: 2400, wide: true },
  parts: {
    ...oldParts('boss', { l: 1, h: 0.75, b: 0.7, d: 0.95 }),
    cnt: { inst: 'brass', v: 0.75, pan: 0.38, echo: 0.2 },
    hit: { inst: 'stab', v: 0.65, pan: -0.28, echo: 0.2 },
    tom: { inst: 'drums', v: 0.8, pan: 0.1 },
  },
  sections: {
    I: { bars: 4, parts: { d: 'x2 k . . k . . k . | k . . k . . k s | k . s k . s k . | k s k s x1 s s s s s s s s', tom: 'x2 b . . b . . b . | b . . b . . b b | b . b b . b b . | b b b b x1 t t t t t t t t', b: `${R} | ${R} | ${R} | x2 . . . . e2 g2 a2 b2` } },
    A: {
      ...wild.sections.A!, parts: { ...wild.sections.A!.parts, hit: hits(W.A), tom: 'x2 b . . . . . b .',
        cnt: [L(R, R, R, R), L('. . . . . . . .', 'g4 - - - e4 - - -', 'a4 - - - f#4 - - -', 'd#4 - - - f#4 - . .')] },
      fills: { d: ['x2 k h s h x1 s s s s t t t t', 'x2 k . s k . s s s'] },
    },
    A2: { ...wild.sections.A2!, parts: { ...wild.sections.A2!.parts, hit: hits(W.A), tom: 'x2 b . . . . . b .', cnt: [L('. . . . b4 - g4 -', 'c5 - - - - - . .', '. . . . a4 - f#4 -', 'b4 - - - - - . .'), L('. . . . b4 - g4 -', 'c5 - - - - - . .', '. . . . a4 - f#4 -', "b4 - - - d#5' b4' f#4 ."), L('. . . . b4 - g4 -', 'c5 - - - e5 - . .', '. . . . a4 - f#4 -', 'b4 - - - f#4 - . .')] } },
    B: { ...wild.sections.B!, parts: { ...wild.sections.B!.parts, hit: hits(W.B), tom: 'x2 b . . b . . b .', cnt: [L('e4 - - - c5 - - -', 'd#4 - - - b4 - - -', 'e4 - - - c5 - - -', 'f#4 - - - d5 - - -'), L('c5 - - - a4 - e4 -', 'b4 - - - f#4 - - -', 'c5 - - - g4 - - -', 'd5 - - - a4 - - -')] } },
    B2: { ...wild.sections.B2!, parts: { ...wild.sections.B2!.parts, hit: hits(W.B2), tom: 'x2 b . . b . . b .', cnt: [L('c5 - - - a4 - - -', 'b4 - - - f#4 - - -', 'c5 - - - e4 - - -', "d#4' . d#4' d#4' f#4 - b4 ."), L('a4 - - - e4 - - -', 'f#4 - - - d#4 - - -', 'g4 - - - c5 - - -', "b4' . b4' b4' d#5 - f#4 ."), L('e4 - - - c5 - - -', 'd#4 - - - b4 - - -', 'e4 - - - g4 - - -', "f#4' . f#4' f#4' b4 - d#5 .")] } },
    // Long notes at last: somebody big, breathing.
    C: {
      bars: 8,
      parts: {
        l: L('b5 - - - - - g5 -', 'a5 - - - - - f#5 -', 'g5 - - - - - e5 -', 'f#5 - - d#5 b4 - - .', 'e5 - - - g5 - b5 -', 'd6 - - - b5 - g5 -', 'c6 - - - a5 - e5 -', 'd#5 - f#5 - b5 - - .'),
        h: [fig(W.C, 'x1 1 3 5 3 4 3 5 3 1 3 5 3 4 3 5 3', 'b3'), fig(W.C, 'x1 5 4 3 4 1 3 4 3 5 4 3 4 1 3 4 3', 'b3')], b: fig(W.C, 'x2 0 0 1 0 0 1 0 1', 'b2'),
        cnt: L(R, ". . . . d4' d4' a4 -", R, ". . . . b3' b3' f#4 -", R, ". . . . g4' g4' d5 -", R, ". . . . b4' b4' f#4 ."), d: '[x2 k h . h s h . h]*7 x2 k s k s s s s s', tom: 'x2 b . . b . . b .', hit: null,
      },
    },
    A3: {
      bars: 4,
      parts: {
        ...wild.sections.A!.parts, l: L('e5 - b5 - a5 g5 f#5 g5', 'g5 - e6 - d6 c6 b5 c6', 'a5 - f#6 - e6 d6 c6 d6', 'b5 - d#6 - f#6 - d#6 b5'),
        b: fig(W.A, race, 'b2'), d: '[x2 k h s h k k s h]*3 x2 k s k s s s s s', tom: 'x2 b . . b . . b b', hit: hits(W.A), cnt: [L('g4 - - - e4 - - -', 'c5 - - - g4 - - -', 'd5 - - - a4 - - -', 'f#4 - - - b4 - . .'), L('b4 - - - g4 - - -', 'g4 - - - e4 - - -', 'f#4 - - - d4 - - -', 'd#4 - - - f#4 - . .')],
      },
    },
    // The thin place: toms, a walking bass, one low horn.
    D: {
      bars: 8,
      parts: {
        cnt: L('v6 a4 - c5 - e5 - - -', '- - d5 - b4 - g4 -', 'v7 a4 - c5 - e5 - a5 -', '- - g5 - e5 - b4 -', 'v8 g4 - c5 - e5 - g5 -', 'f#5 - - - a4 - d5 -', 'v9 d#5 - - - f#5 - - -', 'b4 - - - . . . .'),
        l: null, h: `${R} | ${R} | ${R} | ${R} | ${fig('C | D | B | B', 'x1 v5>8/4 1 3 5 3 4 3 5 3 1 3 5 3 4 3 5 3', 'b3')}`, b: fig(W.D, "x2 0 . . 3' . . 0 . | x2 0 . . 3' . . 2 .", 'e2'), hit: null,
        d: ['x2 k . . . . . k . | . . s . . . . . | k . . . . . k . | . . s . . s . . | k . h . k . h . | k h h h k h h h | k h s h k h s h | k s s s x1 s s s s s s s s', 'x2 k . . k . . . . | . . . . s . . . | k . . k . . . . | . . s . s . . . | k . h . k . h . | k h h h k h h h | k k s h k k s h | x1 s s s s s s s s x2 s s s s'],
        tom: 'x2 t . t . . t . . | t . . t . . t t',
      },
    },
    B3: {
      bars: 4,
      parts: {
        ...wild.sections.B!.parts, l: L('c6 - - a5 e5 - a5 c6', 'd#6 - - b5 f#5 - b5 d#6', 'e6 - - c6 g5 - c6 e6', 'f#6 - - d6 a5 - d6 f#6'), b: fig(W.B, race, 'a2'), hit: hits(W.B), tom: 'x2 b . b b . b b .',
        d: '[x2 k h s h k h s k]*3 x2 k . s s k s s c', cnt: [L("e5' . e5' e5' . . c5 -", "f#5' . f#5' f#5' . . d#5 -", "g5' . g5' g5' . . e5 -", "a5' . a5' a5' . . f#5 -"), L("c5' . c5' c5' . . e5 -", "d#5' . d#5' d#5' . . f#5 -", "e5' . e5' e5' . . g5 -", "f#5' . f#5' f#5' . . a5 -")],
      },
    },
    // Last third. The bass holds one note.
    P: {
      bars: 8, bpm: 168, shift: 2, key: 'f#',
      parts: {
        l: [L('c6 - - a5 e5 - a5 c6', 'b5 - - g5 e5 - g5 b5', 'c6 - - g5 e5 - g5 c6', 'd6 - - a5 f#5 - a5 d6', 'e6 - - c6 a5 - e5 a5', 'g5 - - e5 b4 - e5 g5', 'e6 - d6 c6 b5 - a5 g5', 'f#5 . f#5 f#5 b5 . d#6 .'), L('e6 - c6 a5 - - c6 e6', 'e6 - b5 g5 - - b5 e6', 'g6 - e6 c6 - - e6 g6', 'f#6 - d6 a5 - - d6 f#6', 'e6 - - c6 a5 - e5 a5', 'g5 - - b5 e6 - b5 g5', 'c6 - d6 e6 d6 - c6 a5', 'b5 . b5 b5 d#6 . f#6 .')],
        h: fig(W.P, 'x1 1 3 5 3 4 3 5 3 1 3 5 3 4 3 5 3', 'g3'), b: '[x1 e2! e2, e2 e2, e3 e2, e2, e2 e2! e2, e2 e2, e3 e2, e2 e2,]*7 x1 b1! b1, b1 b1, b2 b1, b1, b1 b1! b1, b1 b1, b2 b1, b1 b1,',
        cnt: L('. . . . a4 - c5 -', 'b4 - - - - - - -', '. . . . g4 - c5 -', 'a4 - - - d5 - - -', 'c5 - - - e5 - - -', 'e5 - - - b4 - - -', 'c5 - - - - - e5 -', "d#5' . d#5' d#5' f#5 - . ."), hit: hits(W.P), d: '[x2 k h s h k h s k]*3 x2 k h s h k s s k [x2 k h s h k h s k]*3 x2 k s s s s s s c', tom: 'x2 b . b b . b b .',
      },
    },
    S: { bars: 1, bpm: 168, shift: 2, parts: { b: "x1 e2! e2, e2 . . . . . x8 .", hit: "x1 e4+g4+b4! . e4+g4+b4' . . . . . x8 .", l: "x1 e5! . e5' . . . . . x8 .", d: 'x1 k+c! . k+s! . . . . . x8 .', tom: 'x1 b! . b . . . . . x8 .', cnt: "x1 b4! . b4' . . . . . x8 ." } },
  },
  form: { intro: ['I'], loop: ['A', 'A2', 'B', 'B2', 'C', 'A3', 'D', 'B3', 'A2', 'B2'] },
};
const lift = again(['A', 'A2', 'B', 'B2', 'C', 'A3', 'D', 'B3'], '_2', { shift: 2, key: 'f#' }, { A: { b: fig(W.A, race, 'b2') }, A2: { b: fig(W.A, race, 'b2') }, B: { b: fig(W.B, race, 'a2') }, B2: { b: fig(W.B2, race, 'a2') }, C: { b: fig(W.C, race, 'b2') } });
const fast = again(['A3', 'B3', 'C'], '_3', { bpm: 168, shift: 2, key: 'f#' });
const bossPiece: Piece = {
  ...boss, sections: { ...boss.sections, ...lift, ...fast },
  forms: { phase2: { loop: ['A_2', 'A2_2', 'B_2', 'B2_2', 'C_2', 'A3_2', 'D_2', 'B3_2'] }, phase3: { loop: ['P', 'B3_3', 'P', 'A3_3', 'C_3'] }, outro: { intro: ['S'], loop: [] } },
};

// ---------------------------------------------------------------- boss_heavy: the big ones
// Feet. 12/8, two heavy steps to a bar, a growl under the brass, and time to be afraid between the steps.
// Second third: an anvil between the beats, faster. Last third: the brass chases itself, one bar apart.
const H = {
  A: 'Cm | Cm | Ab | G | Cm | Fm | Db | G', B: 'Fm | Cm | Db | Ab | Fm | Cm | Dm7b5 | G', C: 'Cm | Cm | Db | Cm', D: 'Ab | Bb | Cm | Cm | Ab | Bb | G | G', K: 'Cm G | Cm G | Cm G | Cm G | Fm Cm | Fm Cm | Fm Cm | Fm Cm',
};
/** Twelve quavers to a bar. */
const M = (...b: string[]): string => `x2 v7 ${b.join(' | ')}`;
const Q = 'x24 . x2';
/** The feet: they stay low, and where they step is a tune too. */
const feet = M('c2! - - . . c2, g1 - . . . .', 'c2! - - . . c2, eb2 - . c2 . g1,', 'ab1! - - . . ab1, c2 - . . . .', 'g1! - - . . g1, d2 - . b1 . g1,', 'c2! - - . . c2, eb2 - . . . .', 'f2! - - . . f2, ab1 - . c2 . f2,', 'db2! - - . . db2, f1 - . . . .', 'g1! - - . . g1, b1 - . d2 . g1,');
const stride = M('f2! - . c2 - . ab1 - . c2 - .', 'c2! - . g1 - . eb2 - . g1 - .', 'db2! - . ab1 - . f1 - . ab1 - .', 'ab1! - . eb2 - . c2 - . eb2 - .', 'f1! - . ab1 - . c2 - . ab1 - .', 'eb2! - . c2 - . g1 - . c2 - .', 'd2! - . ab1 - . f1 - . ab1 - .', 'g1! - . b1 - . d2 - . b1 - .');
const giant = ["c4! - - - - eb4 g4 - - - - .", 'f4 - eb4 d4 - eb4 c4 - - - - .', 'ab3! - - - - c4 eb4 - - - - .', 'f4 - eb4 d4 - c4 b3 - - - - .', 'c4! - - - - eb4 g4 - - c5 - -', 'c5 - bb4 ab4 - g4 f4 - - - - .', 'db5! - - - - ab4 f4 - - ab4 - -', 'g4 - f4 d4 - b3 g3 - - - - .'];
const chase = ['c4! - eb4 g4 - eb4 d4 - - b3 - d4', 'eb4 - - - - c4 b3 - - g3 - -', 'g4 - - - - g4 f4 - - d4 - f4', 'eb4 - g4 c5 - g4 d5 - - b4 - g4', 'ab4! - - - - f4 g4 - - eb4 - -', 'c5 - - ab4 - c5 eb5 - - c5 - -', 'f4 - ab4 c5 - ab4 g4 - - eb4 - c4', 'f5 - - - - c5 eb5 - - d5 - -'];
const heavySections: Piece['sections'] = {
  I: { bars: 4, parts: { drum: `x2 b! . . . . . . . . . . . | b! . . . . . b . . . . . | b! . . . . b, b . . . . . | b! . . . . b, b . b b b b`, bass: M('c2! - - - . . . . . . . .', 'c2! - - - . . g1 - - . . .', 'c2! - - . . c2, g1 - - . . .', 'c2! - - . . c2, g1 - . g1 b1 d2'), str: `x24 . | . | x24 v4 g4 | x12 v5 ab4 b4`, iron: 'x2 . . . . . . . . . . . . | . . . . . . . . . . . . | . . . . . . . . . . . . | . . . . . . . . . v5 t t t' } },
  A: {
    bars: 8,
    parts: {
      horn: M(...giant), bass: feet, drum: 'x2 b! . . . . b, b . . . . . | b! . . . . b, b . . b, . b,', kit: ['x2 . . . s . . . . . s . . ', 'x2 . . . s . . . . h, s . h,'],
      fig: [fig(H.A, "x2 . 3' 5' . 3' 5' . 3' 5' . 3' 5'", 'g3'), fig(H.A, "x2 . 5' 3' . 5' 3' . 5' 4' . 5' 3'", 'g3')],
      str: M(Q, '. . . . . . g5 - - eb5 - -', Q, '. . . . . . d5 - - f5 - -', Q, Q, Q, '. . . . . . b4 - d5 g5 - .'),
    },
    fills: { kit: ['x2 . . . s . . s . s s s s', 'x2 . . s s . s s . . t t t'] },
  },
  B: {
    bars: 8,
    parts: {
      str: M('f5 - - - - ab5 g5 - - f5 - -', 'eb5 - - - - - c5 - - - - .', 'db5 - - - - f5 eb5 - - db5 - -', 'c5 - - - - - ab4 - - - - .', 'ab5 - - - - c6 bb5 - - ab5 - -', 'g5 - - - - - eb5 - - c5 - -', 'd5 - - - - f5 ab5 - - f5 - -', 'g5 - - - - - b4 - - - - .'),
      horn: M(Q, ". . . . . . . . . g4' g4' g4'", Q, ". . . . . . . . . eb4' eb4' eb4'", 'f4 - - - - - - - - . . .', "eb4 - - - - - . . . g4' g4' g4'", 'ab4 - - - - - f4 - - - - -', "d4 - - - - - g4' . g4' g4' g4' g4'"),
      bass: stride, drum: 'x2 b! . . b, . . b . . b, . . ', kit: 'x2 . . . s . . . . . s . h', fig: fig(H.B, 'x1 1 3 5 3 4 3 1 3 5 3 4 3 1 3 5 3 4 3 1 3 5 3 4 3', 'c4'),
    },
    fills: { kit: ['x2 . . . s . . s . s s s s'] },
  },
  A2: {
    bars: 8, like: 'A',
    parts: {
      horn: [M(...giant.map((b, i) => (i === 7 ? 'g4 - b4 d5 - f5 g5 - - - - .' : b)))],
      str: M('eb5 - - - - - d5 - - - - -', 'c5 - - - - - eb5 - - - - -', 'c5 - - - - - ab4 - - c5 - -', 'd5 - - - - - g5 - - f5 - -', 'eb5 - - - - - g5 - - - - -', 'ab5 - - - - - c6 - - ab5 - -', 'f5 - - - - - ab5 - - f5 - -', 'd5 - - - - - b4 - - - - .'),
      drum: 'x2 b! . . b, . b, b . . . b, . | b! . . b, . b, b . b, b . b,', fig: fig(H.A, 'x1 1, 3, 5 3, 4, 3, 1, 3, 5 3, 4, 3, 1, 3, 5 3, 4, 3, 1, 3, 5 3, 4, 3,', 'g3'),
    },
  },
  // It stands still and listens. So should you.
  C: { bars: 4, parts: { drum: 'x2 b! . . . . . . . . . . . | . . . . . . b, . . . . . | b! . . . . . . . . . . . | b! . . . . b, b . b b b b', bass: M('c2! - - - - - - - - - - -', '- - - . . . . . . . . .', 'db2! - - - - - - - - - - -', 'c2 - - - - - g1 - . g1 b1 d2'), str: `v4>8/4 x24 g4 | g4+eb5 | ab4+f5 | x12 g4+eb5 x12 b4+d5`, horn: null, kit: [`x24 . | x2 . . . . . . . . . z z . | x24 . | x2 . . . s . . s . s s s s`, `x24 . | x2 . . . z . . . . . . . z | x24 . | x2 . . . s . s s . s t t t`], fig: null } },
  D: {
    bars: 8,
    parts: {
      horn: M('ab3 - - c4 - - eb4 - - ab4 - -', 'bb3 - - d4 - - f4 - - bb4 - -', 'c4 - - eb4 - - g4 - - c5 - -', 'eb5 - - - - d5 c5 - - g4 - .', 'eb4 - - - - ab4 c5 - - - - .', 'bb4 - ab4 f4 - ab4 d4 - - - - .', 'b3 - - - - d4 g4 - - b4 - -', 'd5 - c5 b4 - g4 f4 - - d4 - .'),
      str: M('c5 - - - - - eb5 - - - - -', 'd5 - - - - - f5 - - - - -', 'eb5 - - - - - g5 - - - - -', 'g5 - - - - - eb5 - - - - .', 'eb5 - - - - - ab5 - - - - -', 'f5 - - - - - bb5 - - - - -', 'd5 - - - - - b5 - - - - -', 'd6 - - - - - b5 - - - - .'),
      bass: fig(H.D, 'x2 0! - 0, 0 - 0, 0! - 0, 0 - 0', 'g2'), drum: 'x2 b! . b, b . b, b . b, b . b,', kit: 'x2 . . . s . . . . . s . s,', fig: [fig(H.D, 'x1 1 3 5 3 4 3 1 3 5 3 4 3 1 3 5 3 4 3 1 3 5 3 4 3', 'g3'), fig(H.D, 'x1 4 3 5 3 1 3 4 3 5 3 1 3 4 3 5 3 1 3 4 3 5 3 1 3', 'g3')],
    },
    fills: { kit: ['x2 s . s s . s s s s s s c'] },
  },
  K: {
    bars: 8, bpm: 100,
    parts: {
      horn: M(...chase), horn2: M(Q, ...chase.slice(0, 3), 'f4 - - - - ab4 eb4 - - c4 - -', ...chase.slice(4, 7)), bass: fig(H.K, 'x2 0! - 0, 0 - 0, 0! - 0, 0 - 0,', 'f2'), drum: 'x2 b! . b, b . b, b! . b, b . b,', kit: 'x2 . . . s . h . . . s . h', iron: 'x2 . . j . . j, . . j . . j,',
      str: `x12 g5+eb5 g5+d5 | x12 c5+eb5 b4+d5 | x24 v7 . | x12 g5 g5 | x12 ab5 g5 | f5 g5 | ab5 g5 | c6 g5`, fig: null,
    },
    fills: { kit: ['x2 s . s s . s s s s s s c'] },
  },
  // The chase again with the places changed: who fled now hunts.
  K2: {
    bars: 8, like: 'K',
    parts: {
      horn2: M(...chase).replace('v7', 'v9'), horn: M(Q, ...chase.slice(0, 3), 'f4 - - - - ab4 eb4 - - c4 - -', ...chase.slice(4, 7)),
      str: 'x12 c5+eb5 b4+d5 | eb5+g5 d5+g5 | x24 v7 . | x12 g5 b5 | ab5 g5 | x12 ab5 g5 | x12 ab5 eb5 | c6 g5',
    },
  },
  S: { bars: 1, bpm: 100, parts: { drum: 'x2 b+c! . . b! . . . . . . . .', bass: "x2 c2! - . g1! - - . . . . . .", horn: "x2 c4+g4! - . b3+d4! - - . . . . . .", str: 'x2 g5! - . . . . . . . . . .', iron: 'x2 j! . . j . . . . . . . .' } },
};
const anvil = { iron: 'x2 . . j . . j, . . j . . j,' };
const heavy: Piece = {
  id: 'boss_heavy', role: 'boss', metre: '12/8', bpm: 92, beat: 6, bar: 24, key: 'c', mode: 'minor', v: 1.3, echo: { beats: 0.67, fb: 0.22, tone: 1800, wide: true },
  parts: {
    horn: { inst: 'brass', v: 1, pan: -0.08, echo: 0.25 },
    horn2: { inst: 'brass', v: 0.8, pan: 0.35, echo: 0.25 },
    str: { inst: 'strings', v: 0.8, pan: 0.22, echo: 0.25 },
    fig: { inst: 'pizz', v: 0.6, pan: -0.38, echo: 0.1 },
    bass: { inst: 'growl', v: 0.8 },
    drum: { inst: 'drums', v: 0.95 },
    kit: { inst: 'drums', v: 0.85, pan: 0.12 },
    iron: { inst: 'drums', v: 0.9, pan: -0.25 },
  },
  sections: { ...heavySections, ...again(['A', 'B', 'A2', 'C', 'D'], '_2', { bpm: 100 }, { A: anvil, B: anvil, A2: anvil, D: anvil }) },
  form: { intro: ['I'], loop: ['A', 'B', 'A2', 'C', 'D'] },
  forms: { phase2: { loop: ['A_2', 'D_2', 'B_2', 'A2_2', 'C_2'] }, phase3: { loop: ['K', 'D_2', 'K2', 'B_2'] }, outro: { intro: ['S'], loop: [] } },
};

// ---------------------------------------------------------------- boss_swift: the quick ones
// Seven quavers, 2+2+3, a fiddle that never quite touches the ground. Second third: the long step comes first
// (3+2+2), so the feet trip. Last third: voices vanish for a bar at a time, like the thing you are fighting.
const S = {
  A: 'F#m | F#m | E | D | F#m | A | Bm | C#', B: 'D | A | E | F#m | D | A | G#m7b5 | C#', C: 'F#m | F#m | D | E | F#m | F#m | Bm | C#', D: 'Bm | Bm | F#m | F#m | G | G | C# | C#', T: 'F#m | D | E | C# | F#m | A | Bm | C#',
};
const Z = 'x14 . x2';
const swiftA = ['f#5! g#5 a5 g#5 f#5 - e5', 'c#5 - - - . c#5 e5', 'g#5! a5 b5 a5 g#5 - f#5', 'f#5 - d5 - a4 - .', 'f#5! g#5 a5 b5 c#6 - b5', 'a5 - e5 - c#5 - e5', 'd5! e5 f#5 e5 d5 - b4', 'c#5 - g#4 - f5 - .'];
const swiftB = ['a5 - - - f#5 - a5', 'c#6 - - - a5 - e5', 'b5 - - - g#5 - b5', 'a5 - g#5 - f#5 - .', 'd6! c#6 b5 a5 f#5 - a5', 'c#6 - b5 - a5 - e5', 'd6 - b5 - g#5 - b5', 'c#6 - g#5 - f5 - .'];
const trip = ['f#5! g#5 a5 c#6 - a5 -', 'a5! g#5 f#5 d5 - f#5 -', 'g#5! a5 b5 e6 - b5 -', 'c#6! b5 g#5 f5 - g#5 -', 'a5! b5 c#6 f#6 - c#6 -', 'e6! d6 c#6 a5 - e5 -', 'd6! c#6 b5 f#5 - b5 -', 'c#6! b5 g#5 f5 - . .'];
/** Takes bars out of a line (1 = play), so that a voice is there and is not. */
const holes = (bars: string[], mask: string): string => M(...bars.map((b, i) => (mask[i % mask.length] === '1' ? b : Z)));
/** The last bar of eight left to the drums, so that the next step is heard as a trip. */
const cut = (line: string): string => line.split('|').map((b, i) => (i === 7 ? ` ${Z} ` : b)).join('|');
const swift: Piece = {
  id: 'boss_swift', role: 'boss', metre: '7/8', bpm: 264, beat: 2, bar: 14, strong: [0, 4, 8], key: 'f#', mode: 'minor', v: 0.97, echo: { beats: 3, fb: 0.22, tone: 2600, wide: true },
  parts: {
    fid: { inst: 'fiddle', v: 1, pan: -0.1, echo: 0.2 },
    air: { inst: 'whistle', v: 0.6, pan: 0.32, echo: 0.3 },
    piz: { inst: 'pizz', v: 0.75, pan: 0.38, echo: 0.12 },
    chop: { inst: 'stab', v: 0.5, pan: -0.35, echo: 0.15 },
    bass: { inst: 'pluckbass', v: 1 },
    rim: { inst: 'drums', v: 0.9, pan: 0.15 },
    drum: { inst: 'drums', v: 0.9 },
  },
  sections: {
    I: { bars: 4, parts: { rim: 'v4>8/4 x2 z . z . z . . | z . z . z . z | z z z . z . z | z z z z z z z', piz: M(Z, "f#4' . a4' . c#5' . .", "f#4' . a4' . c#5' . e5'", "f#5' . c#5' . f5' . g#5'"), bass: M(Z, Z, "f#2' . . . . . .", "c#2' . c#2' . c#2' . b1'"), drum: `x14 . | . | x2 k . . . k . . | k . k . s s s` } },
    A: {
      bars: 8,
      parts: {
        fid: [M(...swiftA), M(...swiftA.map((b, i) => (i === 3 ? 'f#5 - d5 - f#5 a5 f#5' : i === 5 ? 'a5 - c#6 - e6 - c#6' : b)))],
        piz: [fig(S.A, "x2 1' 3' 5' 3' 1' 5' 3'", 'c#4'), fig(S.A, "x2 1' 5' 3' 5' 4' 3' 5'", 'c#4')], bass: fig(S.A, "x2 0 . 0' . 1 . 0'", 'a2'), chop: fig(S.A, "x2 . . . . . . . | x2 1+3+5' . . . 1+3+5' . .", 'g#3'),
        rim: 'x2 z . z . z . z, | z . z . z z, z', drum: 'x2 k . s . k . s | k . s . k s .',
      },
      fills: { drum: ['x2 k s s . s s s', 'x1 k . s s s s s . s . s . t t'] },
    },
    B: {
      bars: 8,
      parts: {
        fid: M(...swiftB), air: M(Z, '. . . . c#6 d6 e6', Z, '. . . . c#6 b5 a5', 'f#5 - - - d6 - -', 'c#6 - - - e6 - -', 'b5 - - - - - d6', 'c#6 - - - - - .'),
        piz: [fig(S.B, 'x1 1 3 5 3 4 3 5 3 1 3 5 3 4 3', 'c#4'), fig(S.B, 'x1 4 3 5 3 1 3 5 3 4 3 5 3 1 3', 'c#4')], bass: fig(S.B, "x2 0 . 1' . 0 . 1", 'g#2'), chop: null,
        rim: 'x2 z . z . z . z', drum: 'x2 k . . . s . . | k . . . s . s,',
      },
      fills: { drum: ['x2 k s s . s s s'] },
    },
    A2: {
      bars: 8, like: 'A',
      parts: { air: M('a5 - - - - - -', 'c#6 - - - a5 - -', 'b5 - - - - - -', 'a5 - - - f#5 - -', 'a5 - - - c#6 - -', 'e6 - - - - - -', 'd6 - - - b5 - -', 'g#5 - - - - - .'), rim: 'x1 z . z, . z . z, . z . z, . z z,', chop: fig(S.A, "x2 1+3+5' . . . 1+3+5' . . | x2 . . 1+3+5' . . . 1+3+5'", 'g#3') },
    },
    C: {
      bars: 8,
      parts: {
        fid: null, chop: null, drum: ['x2 k . . . . . . | . . . . k . .', 'x2 k . . . k . . | . . . . . . .'], rim: 'x2 z . z . z . . | . . z . z . z',
        piz: [M("f#5' . c#5' . a4' . c#5'", "f#5' . a5' . g#5' . e5'", "f#5' . d5' . a4' . d5'", "e5' . b4' . g#4' . .", "f#5' . c#5' . a4' . c#5'", "a5' . c#6' . a5' . f#5'", "d5' . f#5' . b5' . f#5'", "g#5' . f5' . c#5' . ."), M("c#5' . f#5' . c#5' . a4'", "a4' . c#5' . f#5' . g#5'", "a5' . f#5' . d5' . a4'", "b4' . e5' . g#5' . .", "a5' . f#5' . c#5' . a4'", "c#5' . f#5' . a5' . c#6'", "b5' . f#5' . d5' . f#5'", "f5' . g#5' . c#6' . .")],
        bass: [fig(S.C, "x2 0' . . . 1' . .", 'a2'), fig(S.C, "x2 0' . . . . . 1'", 'a2')], air: M(Z, Z, Z, '. . . . b5 - g#5', Z, Z, Z, '. . . . f5 g#5 c#6'),
      },
    },
    D: {
      bars: 8,
      parts: {
        fid: ['v6>9/8 x14 b4 | x8 d5 x6 f#5 | x14 a5 | x8 f#5 x6 c#5 | x14 g5 | x8 b5 x6 d6 | x14 c#6 | x8 g#5 x6 f5', 'v6>9/8 x8 f#5 x6 d5 | x14 b4 | x8 c#5 x6 f#5 | x14 a5 | x8 b5 x6 g5 | x14 d5 | x8 f5 x6 g#5 | x14 c#6'],
        piz: [fig(S.D, "v5>8/8 x1 1 1, 1, 1, 3 1, 1, 1, 5 1, 1, 1, 3 1,", 'c#4'), fig(S.D, "v5>8/8 x1 5 1, 1, 1, 3 1, 1, 1, 1 1, 3 1, 5 1,", 'c#4')], bass: fig(S.D, "x2 0' 0' 0' 0' 0' 0' 0'", 'g2'), chop: null, air: null,
        rim: 'v5>8/8 x2 z . . . z . .', drum: 'v5>8/8 x2 k . k . k . . | k . k . k . . | k . k . k . . | k . k . k . . | k . s . k . s | k . s . k . s | k s s . k s s | s s s s s s s',
      },
    },
    B2: { bars: 8, like: 'B', parts: { fid: M('f#6 - - - d6 - a5', 'e6 - - - c#6 - a5', 'b5 - - - e6 - b5', 'c#6 - a5 - f#5 - .', 'a5 - - - d6 - f#6', 'e6 - - - a5 - c#6', 'b5 - d6 - b5 - g#5', 'f5 - g#5 - c#6 - .'), air: null, chop: fig(S.B, "x2 1+3+5' . . . 1+3+5' . .", 'g#3') } },
    T1: {
      bars: 8,
      parts: {
        fid: [M(...trip), M(...trip.map((b, i) => (i % 2 ? b : b.replace(/ - (\S+) -$/, ' $1 $1 -'))))], piz: [fig(S.T, "x2 1' 3' 5' 4' 3' 5' 3'", 'c#4'), fig(S.T, 'x1 1 3 5 3 4 3 5 3 4 3 1 3 5 3', 'c#4')], bass: fig(S.T, "x2 0! . 1 0 . 1' .", 'a2'),
        chop: fig(S.T, "x2 1+3+5! . . 1+3+5' . 1+3+5' .", 'g#3'), air: null, rim: 'x2 z z, z, z . z .', drum: 'x2 k . . s . k s | k . k s . k s',
      },
      fills: { drum: ['x2 k s s s s s s'] },
    },
    T2: { bars: 8, like: 'B', parts: { fid: cut(M(...swiftB)), air: cut(M(Z, '. . . . c#6 d6 e6', Z, '. . . . c#6 b5 a5', 'f#5 - - - d6 - -', 'c#6 - - - e6 - -', 'b5 - - - - - d6', Z)), piz: [cut(fig(S.B, 'x1 1 3 5 3 4 3 5 3 1 3 5 3 4 3', 'c#4')), cut(fig(S.B, 'x1 4 3 5 3 1 3 5 3 4 3 5 3 1 3', 'c#4'))], bass: cut(fig(S.B, "x2 0! . 1 0 . 1' .", 'g#2')), rim: 'x2 z z, z, z . z .', drum: 'x2 k . . s . k s | k . k s . k s', chop: cut(fig(S.B, "x2 1+3+5! . . 1+3+5' . . .", 'g#3')) } },
    V1: {
      bars: 8, bpm: 280,
      parts: {
        fid: [holes(trip, '11011011'), holes(trip, '10110111')], air: [holes(['a5 - - - c#6 - -', 'a5 - - - f#5 - -', 'b5 - - - g#5 - -', 'g#5 - - - c#6 - -', 'f#5 - - - c#6 - -', 'e6 - - - c#6 - -', 'f#5 - - - b5 - -', 'c#6 - - - - - .'], '01110110'), holes(['c#6 - - - a5 - -', 'f#5 - - - a5 - -', 'g#5 - - - b5 - -', 'c#6 - - - g#5 - -', 'c#6 - - - f#5 - -', 'c#6 - - - e6 - -', 'b5 - - - d6 - -', 'g#5 - - - - - .'], '11011010')],
        piz: `${fig('F#m | D', 'x1 1 3 5 3 4 3 5 3 4 3 1 3 5 3', 'c#4')} | ${Z} | ${fig('C# | F#m', 'x1 1 3 5 3 4 3 5 3 4 3 1 3 5 3', 'c#4')} | ${Z} | ${fig('Bm | C#', 'x1 1 3 5 3 4 3 5 3 4 3 1 3 5 3', 'c#4')}`,
        bass: `${fig('F#m | D | E', "x2 0! . 1 0 . 1' .", 'a2')} | ${Z} | ${fig('F#m | A | Bm', "x2 0! . 1 0 . 1' .", 'a2')} | ${Z}`, chop: fig(S.T, "x2 1+3+5! . . 1+3+5' . 1+3+5' .", 'g#3'), rim: 'x2 z z, z, z z, z z,', drum: 'x2 k . . s . k s | k . k s . k s | k . . s . k s | x14 .',
      },
    },
    S: { bars: 1, bpm: 280, parts: { fid: "x2 f#5! c#5 a4 f#4! . . .", bass: "x2 f#2' . . f#1! . . .", chop: "x2 f#4+a4+c#5' . . f#4+a4+c#5! . . .", drum: 'x2 k . . k+c! . . .', rim: 'x2 z z z z . . .' } },
  },
  form: { intro: ['I'], loop: ['A', 'B', 'A2', 'C', 'D', 'B2'] },
  forms: { phase2: { loop: ['T1', 'T2', 'T1', 'D', 'T2', 'C'] }, phase3: { loop: ['V1', 'T2', 'V1', 'T1'] }, outro: { intro: ['S'], loop: [] } },
};

// ---------------------------------------------------------------- boss_wild: the ones nobody asked you to fight
// A hunt, 6/8, nearly merry: a reed and a frame drum running over stubble. Then a second drum joins in, and at the
// end a whistle, and by then it is a dance.
const X = {
  A: 'Am | Am | C | D | Am | C | D | Em', A2: 'Am | Am | C | D | C | D | Em | Am', B: 'D | D | Am | Am | D | G | Em | Em', C: 'Am | Am | C | D | Am | Am | D | Em', D: 'Am | Am | Am | Am | D | D | Em | Em',
};
const O = 'x12 . x2';
// A leap up of a fifth and a tumble down after it, over and over, each time from another place.
const wildA = ["a4 - e5 d5' d5' c5", 'e5 - c5 b4 a4 .', "c5 - g5 f#5' f#5' e5", 'f#5 - d5 a4 - .', "a4 - e5 g5' g5' f#5", 'g5 - e5 c5 - d5', 'f#5 - g5 a5 - f#5', 'e5 - d5 b4 - .'];
const wildA2 = ["a4 - e5 d5' d5' c5", 'e5 - g5 e5 - .', "c5 - g5 f#5' f#5' e5", 'f#5 - d5 a4 - .', "g5 - a5 g5' g5' e5", 'f#5 - g5 a5 - d5', 'b4 - e5 g5 - f#5', 'e5 - c5 a4 - .'];
const wildB = ['a5 - f#5 d5 - f#5', 'a5 - b5 a5 - .', 'c6 - b5 a5 - e5', 'c5 - d5 e5 - .', 'a5 - f#5 d5 - f#5', 'g5 - a5 b5 - g5', 'e5 - g5 b5 a5 g5', 'e5 - - - - .'];
const wildB2 = ['f#5 - a5 d6 - a5', 'f#5 - e5 d5 - .', 'e5 - a5 c6 - a5', 'e5 - d5 c5 - .', 'd5 f#5 a5 d6 - c6', 'b5 - g5 d5 - g5', 'g5 f#5 e5 b5 - g5', 'e5 - b4 e5 - .'];
const huntSections: Piece['sections'] = {
  I: { bars: 4, parts: { drum: 'v5>8/4 x2 f . . f, . . | f . g, f . g, | f . g f g, g | f g g f g g', step: "x2 a2' . . . . . | a2' . . . . . | a2' . . e2' . . | a2' . . e2' g2' .", horn: M('v5 . . . . . .', ". . . e4' e4' .", 'a4 - - - - .', ". . . e4' e4' .") } },
  A: {
    bars: 8,
    parts: {
      reed: [M(...wildA), M(...wildA.map((b, i) => (i === 1 ? 'e5 - f#5 e5 c5 .' : i === 3 ? 'f#5 - e5 d5 - a4' : b)))], horn: null,
      lute: [fig(X.A, "x2 1+3' . 5' 1+3' . 5'", 'g3'), fig(X.A, "x2 . 5' 4' 1+3' . 5'", 'g3')], step: fig(X.A, "x2 0 . . 1' . . | x2 0 . 0' 1' . 0'", 'g2'), drum: ['x2 f! . g f . g | f! . g f g, g', 'x2 f! g, g f . g | f! . g f . g,'],
    },
    fills: { drum: ['x2 f! g g f! g g', 'x1 f! . g g g g f! . g, g g g'] },
  },
  A2: { like: 'A', bars: 8, parts: { reed: M(...wildA2), lute: [fig(X.A2, "x2 1+3' . 5' 1+3' 5' .", 'g3'), fig(X.A2, 'x2 1 3 5 4 5 3', 'g3')], step: fig(X.A2, "x2 0 . . 1' . . | x2 0 . 0' 1' . 0'", 'g2') } },
  B: { bars: 8, parts: { reed: [M(...wildB), M(...wildB.map((b, i) => (i === 3 ? 'c5 - e5 a5 - .' : i === 6 ? 'e5 g5 b5 e6 - b5' : b)))], horn: M(O, ". . . d4' d4' .", 'e4 - - - - -', O, O, ". . . b3' b3' .", 'e4 - - g4 - -', 'b4 - - - - .'), lute: [fig(X.B, 'x2 1 3 5 4 3 5', 'g3'), fig(X.B, 'x2 1 5 3 4 5 3', 'g3')], step: fig(X.B, "x2 0 . 0' 1 . 0'", 'g2'), drum: 'x2 f! . g f g, g | f! . g f . g' }, fills: { drum: ['x2 f! g g f! g g'] } },
  B2: { like: 'B', bars: 8, parts: { reed: M(...wildB2), lute: [fig(X.B, 'x2 4 3 5 1 3 5', 'g3'), fig(X.B, 'x2 1 3 4 5 4 3', 'g3')] } },
  // Horns across a valley, and the drum gone to one hand.
  C: { bars: 8, parts: { reed: null, horn: [M("e4' e4' a4 - - e4", 'a4 - - - - .', "g4' g4' c5 - - g4", 'a4 - - f#4 - .', "a4' a4' c5 - - a4", 'e5 - - - - .', 'd5 - a4 f#4 - a4', 'b4 - - - - .'), M("a4' a4' e4 - - a4", 'c5 - - - - .', "g4' g4' e4 - - g4", 'f#4 - - a4 - .', "c5' c5' e5 - - c5", 'a4 - - - - .', 'f#4 - a4 d5 - a4', 'e4 - - - - .')], lute: [M(O, ". e5' d5' c5' . .", O, ". f#5' e5' d5' . .", O, ". e5' g5' e5' . .", O, ". b4' d5' e5' . ."), M(O, ". c5' d5' e5' . .", O, ". d5' e5' f#5' . .", O, ". a4' c5' e5' . .", O, ". g5' e5' b4' . .")], step: fig(X.C, "x2 0' . . . . . | x2 0' . . 1' . .", 'g2'), drum: ['x2 f . . . . g, | f . . . g, .', 'x2 f . . g, . . | f . . . . g,'] } },
  A3: { like: 'A', bars: 8, parts: { reed: M(...wildA.map((b, i) => ["a5 - e5 f#5' f#5' g5", 'a5 - g5 e5 - .', "g5 - c5 d5' d5' e5", 'f#5 - a5 d5 - .'][i] ?? b)), horn: M('e4 - - - - -', 'a4 - - c5 - -', 'g4 - - e4 - -', 'f#4 - - a4 - -', 'c5 - - - - -', 'e4 - - g4 - -', 'a4 - - f#4 - -', 'g4 - - - - .'), lute: [fig(X.A, 'x2 1 3 5 4 5 3', 'g3'), fig(X.A, 'x2 1 5 3 5 4 3', 'g3')] } },
  D: { bars: 8, parts: { reed: null, horn: null, lute: [M('v5 a4 b4 c5 b4 a4 g4', 'a4 - - . . .', 'c5 d5 e5 d5 c5 b4', 'c5 - - . . .', 'v6 d5 e5 f#5 e5 d5 e5', 'f#5 - - . . .', 'v7 g5 f#5 e5 b4 e5 g5', 'b5 - - . . .'), M('v5 e5 d5 c5 b4 a4 b4', 'c5 - - . . .', 'a4 b4 c5 d5 e5 g5', 'e5 - - . . .', 'v6 a5 g5 f#5 e5 d5 e5', 'd5 - - . . .', 'v7 e5 f#5 g5 a5 b5 g5', 'e5 - - . . .')], step: fig(X.D, "x2 0' . 0' 0' . 0'", 'g2'), drum: ['v4>8/8 x2 f . . . . . | f . . f . . | f . g f . . | f . g f . g | f g g f . g | f g g f g g | f g g f g g | f f g f f g', 'v4>8/8 x2 . . . f . . | f . . f . . | f . . f . g | f . g f . g | f . g f g g | f g g f g g | f f g f f g | f f f f g g'] } },
  B3: { like: 'B', bars: 8, parts: { reed: M('a5 - d6 a5 - f#5', 'd5 - f#5 a5 - .', 'c6 - a5 e5 - a5', 'c6 - b5 a5 - .', 'd6 - a5 f#5 - a5', 'b5 - d6 g5 - b5', 'e6 - b5 g5 - b5', 'e5 - - e5 - .'), horn: M('f#4 - - - - -', 'a4 - - f#4 - -', 'e4 - - - - -', 'a4 - - c5 - -', 'd5 - - a4 - -', 'g4 - - - - -', 'b4 - - g4 - -', "e4 - - e4' . .") } },
  S: { bars: 2, parts: { drum: 'x2 f! g f! . . . | x12 .', reed: "x2 e5' g5' a5! . . . | x12 .", step: "x2 e2' . a1! . . . | x12 .", lute: "x2 . . a3+e4+a4! . . . | x12 .", big: 'x2 . . b! . . . | x12 .' } },
};
const second = { big: 'x2 b! . . . . b, | b . . b . b,' };
const dance = ['A', 'A2', 'B', 'B2', 'C', 'A3', 'D', 'B3'];
const air = {
  A: M('e6 - - - - -', 'c6 - - a5 - -', 'e6 - - - - -', 'd6 - - a5 - -', 'c6 - - e6 - -', 'g6 - - e6 - -', 'f#6 - - d6 - -', 'e6 - - b5 - .'), A2: M('c6 - - - - -', 'e6 - - c6 - -', 'g5 - - c6 - -', 'a5 - - d6 - -', 'e6 - - g6 - -', 'f#6 - - d6 - -', 'e6 - - b5 - -', 'a5 - - - - .'),
  B: M('d6 - - f#6 - -', 'd6 - - - - -', 'e6 - - c6 - -', 'a5 - - - - -', 'f#6 - - d6 - -', 'd6 - - g6 - -', 'g6 - - e6 - -', 'b5 - - - - .'), B3: M('d6 e6 f#6 e6 d6 e6', 'f#6 - - d6 - -', 'e6 d6 c6 d6 e6 d6', 'e6 - - a5 - -', 'a5 - - d6 - -', 'g6 - f#6 d6 - -', 'g6 f#6 e6 d6 e6 f#6', 'e6 - - e6 - .'),
};
const hunt: Piece = {
  id: 'boss_wild', role: 'boss', metre: '6/8', bpm: 126, beat: 6, bar: 12, key: 'a', mode: 'dorian', v: 0.9, echo: { beats: 1, fb: 0.2, tone: 2400, wide: true },
  parts: {
    reed: { inst: 'reed', v: 1, pan: -0.1, echo: 0.2 },
    air: { inst: 'whistle', v: 0.65, pan: 0.3, echo: 0.25 },
    horn: { inst: 'brass', v: 0.65, pan: 0.35, echo: 0.35 },
    lute: { inst: 'lute', v: 0.7, pan: -0.38, echo: 0.12 },
    step: { inst: 'pluckbass', v: 1 },
    drum: { inst: 'drums', v: 1.2 },
    big: { inst: 'drums', v: 0.9, pan: 0.1 },
  },
  sections: {
    ...huntSections, ...again(dance, '_2', { parts: second }),
    ...again(['A', 'A2', 'B', 'A3', 'B3'], '_3', { bpm: 134, parts: second }, Object.fromEntries(Object.entries({ ...air, A3: air.A }).map(([k, v]) => [k, { air: v }]))),
  },
  form: { intro: ['I'], loop: dance },
  forms: { phase2: { loop: dance.map((s) => `${s}_2`) }, phase3: { loop: ['A_3', 'B_3', 'A2_3', 'A3_3', 'B3_3'] }, outro: { intro: ['S'], loop: [] } },
};

export const GUARDIANS: Piece[] = [bossPiece, heavy, swift, hunt];
