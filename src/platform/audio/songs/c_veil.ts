// The other world: the sky opening (breach), the Shattered Veil (veil), the last castle (citadel) and Vaelkor (finalboss).
//
// One tune runs through all four, the one motifs.ts calls "veil": sways on the fifth, sinks, turns once, lies down.
//   breach     so slowly that a note lasts for bars, far down, under everything, from the first second. Nobody will notice.
//   veil       for eight bars the same notes over major chords, as somebody's children knew them.
//   citadel    the ground on which the whole castle is built.
//   finalboss  he has fought with his own fanfare; when that breaks, this comes out.

import { pieceFromTrack, type Piece } from '../format';
import { fig, pads } from '../helpers';
import { again, chip, L, oldParts, R } from './c_tools';

// ---------------------------------------------------------------- breach
// 5/4 (3+2). No tune, no bass line, no relief. Only the drone moves, and what it moves along is a song.
const BR = {
  a: 'Dm/A | Gm/Bb Gm/Bb Gm/Bb Dm/A Dm/A | F/A | F | Em7b5 Em7b5 Em7b5 F F | Dm | Dm | Dm', b: 'F/A | Ebmaj7/Bb Ebmaj7/Bb Ebmaj7/Bb Dm/A Dm/A | Dm/A | Dm/F | Csus2/E Csus2/E Csus2/E Dm/F Dm/F | Bb/D | Bb/D | Dm',
};
const N = 'x20 .';
const DRONE = 'x20 a2 | x12 bb2 x8 a2 | x20 a2 | f2 | x12 e2 x8 f2 | x20 d2 | - | x12 d2 x8 .';
const saw = 'x1 1! 1, 1, 1 1, 1, 2 1, 1, 1 1, 1, 1! 1, 1, 1 3 1, 1, 1';
const breach: Piece = {
  id: 'breach', role: 'moment', metre: '5/4', bpm: 72, beat: 4, bar: 20, strong: [0, 12], key: 'd', mode: 'minor', v: 1.2, enter: 'cut', resume: false,
  echo: { beats: 1, fb: 0.35, tone: 1200, wide: true },
  parts: {
    deep: { inst: 'drone', v: 1.1 },
    over: { inst: 'drone', v: 1, pan: -0.25, shift: 12 }, // the same line an octave up, so that a small speaker has it too
    top: { inst: 'pad', v: 0.42, pan: 0.2, shift: 24 }, // and once more, faint, for the smallest ones
    thud: { inst: 'drums', v: 0.9 },
    whine: { inst: 'glass', v: 0.42, pan: 0.35, echo: 0.5, layer: 'full' },
    trem: { inst: 'tremolo', v: 1.1, pan: 0.25, layer: 'full' },
    trem2: { inst: 'tremolo', v: 0.8, pan: -0.35, layer: 'full' },
    drum: { inst: 'drums', v: 1, layer: 'danger' },
    edge: { inst: 'drums', v: 0.8, pan: -0.15, layer: 'danger' },
    horn: { inst: 'brass', v: 0.7, pan: -0.1, echo: 0.4, layer: 'danger' },
  },
  sections: {
    P: {
      bars: 8,
      parts: {
        deep: DRONE, over: DRONE, top: DRONE, thud: 'x4 e! . . . . | . . . e, . | e! . . . . | . . . e, e, | e! . . . . | . . . e, . | e! . . e, . | . . . . .',
        trem: fig(BR.a, saw, 'd3'), trem2: fig(BR.a, 'x1 . . . . 3 3, 3, 3 . . . . 5 5, 5, 5 . . . .', 'e3'),
        whine: 'v4 x20 a5 | x12 g5 x8 . | x20 a5 | x12 f5 x8 . | x12 g5 x8 . | x20 a5 | x12 a5 x8 . | x20 .',
        drum: 'x2 b! . . b . . b! . b, b | b! . . b . b b! . b .', edge: ['x1 f . g, . f . . g, f . g, . f . g, g, f . g, .', 'x1 f . g, g, f . . g, f . . g, f . g, . f g, g g,'],
        horn: `${N} | ${N} | ${N} | x2 . . . . . . f4! - c4 - | ${N} | ${N} | ${N} | x2 . . . . . . a3! - . .`,
      },
      auto: [{ part: 'trem', what: 'vol', at: [[0, 0.5], [3, 1.2], [4, 0.6], [7, 1.3], [8, 0.4]] }, { part: 'trem', what: 'cut', at: [[0, 900], [3, 1800], [4, 900], [7, 2200], [8, 900]] }],
    },
    P2: {
      bars: 8,
      parts: {
        deep: DRONE, over: DRONE, top: DRONE, thud: 'x4 e! . . e, . | . . . . . | e! . . . e, | . . . e, . | e! . . . . | e, . . e, . | e! . . . . | . . . . .',
        trem: fig(BR.b, 'x1 1! 1, 1 1, 1, 1 1, 3 1, 1 1, 1, 1! 1, 2 1, 1 1, 1, 1', 'd3'), trem2: fig(BR.b, 'x1 5 5, 5, 5 . . . . 3 3, 3, 3 . . . . 1 1, 1, 1', 'e3'),
        whine: 'v4 x20 c6 | x12 bb5 x8 . | x20 a5 | . | x12 g5 x8 . | x12 f5 x8 . | x20 f5 | x12 a5 x8 .',
        drum: 'x2 b! . b . . b b! . b . | b! . b . . b b! b b, b', edge: 'x1 f . . g, f . g, . f . . g, f . g, . f . g, g,',
        horn: `x2 . . . . . . a4! - g4 - | ${N} | ${N} | x2 . . . . . . d4! - . . | ${N} | x2 . . . . . . f4! - d4 - | ${N} | ${N}`,
      },
      auto: [{ part: 'trem2', what: 'vol', at: [[0, 0.5], [4, 1.3], [5, 0.5], [8, 1.2]] }],
    },
    // It holds its breath: only the song and the thud, whatever happens round it.
    P3: {
      bars: 8, like: 'P',
      parts: {
        trem: `${N} | ${N} | ${N} | ${N} | ${fig('Em7b5 Em7b5 Em7b5 F F | Dm | Dm | Dm', 'v3>8/4 x1 1 1, 1, 1 1, 1, 1 1, 1, 1 1, 1, 1 1, 1, 1 1, 1, 1 1,', 'd3')}`, trem2: null,
        whine: `${N} | ${N} | v4 x20 d6 | x20 c6 | x12 bb5 x8 a5 | x20 a5 | f5 | x20 .`, horn: null, drum: 'x2 b! . . . . . b, . . . | . . . . . . b, . b, .', edge: null,
      },
      auto: [],
    },
    P4: {
      bars: 8, like: 'P2',
      parts: {
        thud: 'x4 e! . . e . | e, . . e . | e! . . e . | e, . . e e, | e! . . e . | e, . . e . | e! . . e e, | e! . . . .', trem: fig(BR.a, 'x1 1! 1, 1 1, 3 1, 1 1, 5 1, 1 1, 1! 1, 3 1, 2 1, 3 1,', 'd3'), trem2: fig(BR.a, 'x1 5 5, 3, 5 5, 3, 5 5, 3, 5 5, 3, 4 4, 3, 4 4, 3, 4 4,', 'e3'),
        whine: 'v5 x20 d6 | x20 d6 | x20 c6 | c6 | x12 bb5 x8 a5 | x20 a5 | x20 a5 | .', horn: `x2 . . . . . . f4! - d4 - | ${N} | x2 . . . . . . f4! - c5 - | ${N} | x2 . . g4! - e4 - . . . . | ${N} | x2 . . d4! - f4 - a4! - - - | ${N}`,
      },
      auto: [{ part: 'trem', what: 'cut', at: [[0, 1000], [7, 2600], [8, 900]] }],
    },
  },
  form: { loop: ['P', 'P2', 'P3', 'P4'] },
};

// ---------------------------------------------------------------- veil
// The old tune over streets that hang in the air. A harp goes back and forth like washing on a line. In C the same
// world remembers itself: the tune keeps its notes and the harmony under them turns to A major, as if the sun had
// come out, and some way off there are children who are not there.
const VE = {
  A: 'F#m | D | F#m | C#', B: 'Bm | G | Em | C#', C: 'A A D A | A | E A A D | D | A A D A | D A | Bm E | C#',
};
const lineOut = 'x1 v6 0 . 1 . 3 . 5 . 6 . 5 . 3 . 1 .';
const lineBack = 'x1 v6 6 . 5 . 3 . 5 . 1 . 3 . 5 . 3 .';
const oldVeil = pieceFromTrack('veil', 2);
const veil: Piece = {
  ...oldVeil,
  role: 'region', v: 1.12, echo: { beats: 1.5, fb: 0.4, tone: 1900, wide: true },
  parts: {
    ...oldParts('veil', { l: 1.05, h: 0.5, b: 0.7, d: 0.7 }, 'bass'),
    h: chip({ w: 'triangle', v: 0.12, env: 'pluck' }, 0.12, { pan: -0.35, echo: 0.3, layer: '!full' }),
    d: { inst: 'drums', v: 0.9, layer: 'full' },
    line: { inst: 'harp', v: 0.75, pan: -0.35, echo: 0.3, layer: 'full' },
    choir: { inst: 'choir', v: 0.7, pan: 0.25, echo: 0.35 },
    kids: { inst: 'musicbox', v: 0.55, pan: 0.42, echo: 0.55 },
    over: { inst: 'glass', v: 0.5, pan: 0.3, echo: 0.4, layer: 'full' },
    teeth: { inst: 'tremolo', v: 1.1, pan: 0.2, layer: 'danger' },
    war: { inst: 'drums', v: 0.9, layer: 'danger' },
  },
  sections: {
    I: { bars: 4, parts: { h: fig(VE.A, 'x2 1 . 5 . 3 . 5 .', 'c#3'), line: fig(VE.A, `${lineOut} | ${lineBack}`, 'c#3'), b: 'x16 f#1 | d2 | f#1 | c#2', choir: 'x16 v4 f#3+a3 | f#3+a3 | v5 a3+c#4 | g#3+c#4', d: 'x2 k . . . . . . h', teeth: fig(VE.A, 'x1 1! 1, 1, 1, 1 1, 1, 1, 3 1, 1, 1, 1 1, 1, 1,', 'c#3'), war: 'x2 e . . . b, . . .' } },
    A: {
      ...oldVeil.sections.A!,
      parts: {
        ...oldVeil.sections.A!.parts, line: [fig(VE.A, `${lineOut} | ${lineBack}`, 'c#3'), fig(VE.A, `${lineBack} | ${lineOut}`, 'c#3')],
        choir: ['x16 f#3+a3 | f#3+a3 | x8 a3+c#4 c#4+f#4 | x16 g#3+c#4', 'x16 a3+c#4 | a3+d4 | x8 c#4+f#4 a3+c#4 | x16 g#3+c#4'], over: L(R, '. . . . f#5 - a5 -', R, '. . . . g#5 - f5 -'),
        teeth: fig(VE.A, 'x1 1! 1, 1, 1, 1 1, 1, 1, 3 1, 1, 1, 1 1, 1, 1,', 'c#3'), war: 'x2 e! . . b . . b, . | x2 e . . b . b, . b',
      },
    },
    A2: {
      ...oldVeil.sections.A2!,
      parts: {
        ...oldVeil.sections.A2!.parts, line: fig(VE.A, `x1 v6 0 . 1 . 3 . 4 . 5 . 6 . 5 . 4 . | ${lineBack}`, 'c#3'), choir: 'x16 a3+c#4 | a3+d4 | a3+c#4 | x8 g#3+c#4 b3+c#4', over: L('. . . . a5 - - -', 'a5 - - - - - - -', '. . . . f#5 - e5 -', 'f5 - - - - - . .'),
        teeth: fig(VE.A, 'x1 1! 1, 1, 1, 1 1, 1, 1, 3 1, 1, 1, 1 1, 1, 1,', 'c#3'), war: 'x2 e! . . b . . b, . | x2 e . . b . b, . b',
      },
    },
    B: {
      ...oldVeil.sections.B!,
      parts: {
        ...oldVeil.sections.B!.parts, line: [fig(VE.B, `${lineOut} | ${lineBack}`, 'c3'), fig(VE.B, `${lineBack} | ${lineOut}`, 'c3')], choir: 'x16 b3+d4 | b3+d4 | b3+e4 | x8 b3+f4 g#3+c#4', over: L('. . . . f#5 - b5 -', 'b5 - - - d6 - - -', 'b5 - - - g5 - - -', '. . . . g#5 - . .'),
        teeth: fig(VE.B, 'x1 1! 1, 1, 1, 1 1, 1, 1, 3 1, 1, 1, 1 1, 1, 1,', 'c#3'), war: 'x2 e! . . b . . b, . | x2 e . . b . b, . b',
      },
    },
    B2: {
      ...oldVeil.sections.B2!,
      parts: {
        ...oldVeil.sections.B2!.parts, line: fig(VE.B, `x1 v6 0 . 1 . 3 . 4 . 5 . 6 . 5 . 4 . | ${lineBack}`, 'c3'), choir: 'x16 b3+f#4 | b3+d4 | x8 b3+e4 g3+b3 | x16 g#3+c#4', over: null,
        teeth: fig(VE.B, 'x1 1! 1, 1, 1, 1 1, 1, 1, 3 1, 1, 1, 1 1, 1, 1,', 'c#3'), war: 'x2 e! . . b . . b, . | x2 e . . b . b, . b',
      },
    },
    C: {
      bars: 8,
      parts: {
        l: L('v6 c#5 - - - d5 - c#5 -', '- - - - a4 - - -', 'g#4 - a4 - - - f#4 -', 'f#4 - - - - - . .', 'v7 c#5 - - - d5 - c#5 -', 'f#5 - - - e5 - c#5 -', 'b4 - - - g#4 - b4 -', 'g#4 - - - f5 - . .'),
        h: fig(VE.C, 'x2 1 . 3 . 5 . 3 .', 'c#3'), line: fig(VE.C, 'x1 v5 1 . 3 . 5 . 6 . 5 . 6 . 5 . 3 .', 'c#3'), b: 'x16 a1 | a1 | x4 e2 a1 - d2 | x16 d2 | a1 | x8 d2 a1 | b1 e2 | c#2 -',
        choir: 'x8 v5 a3+c#4 x4 a3+d4 a3+c#4 | x16 a3+e4 | x4 g#3+b3 x8 a3+c#4 x4 a3+d4 | x16 a3+d4 | x8 a3+c#4 x4 a3+d4 a3+c#4 | x8 a3+d4 a3+c#4 | b3+d4 g#3+b3 | x16 f3+g#3',
        kids: [L(R, "v5 . . . . . . c#6' c#6'", "e6' d6' c#6' . . . . .", "v4 . . a5' d6' a5' . . .", R, R, "v5 . . . . . . e6' e6'", "v4 g#6' f6' c#6' . . . . ."), L(R, R, "v4 . . . . . c#6' d6' a5'", "v5 f#5' . . . . . . .", R, "v5 . . . . . c#6' e6' c#6'", "d6' . . . . . . .", "v3 . . . . . g#5' g#5' .")],
        d: null, over: null, teeth: fig(VE.C, 'x1 v6 1 1, 1, 1, 1 1, 1, 1, 1 1, 1, 1, 1 1, 1, 1,', 'c#3'), war: 'x2 e . . . b, . . .',
      },
    },
    // The children have gone, but the old tune has kept one of their notes.
    A3: {
      bars: 4,
      parts: {
        l: L('c#5 - - - a5 - - f#5', 'd5 - - e5 f#5 - - .', 'c#6 - - a5 f#5 - c#5 -', 'g#5 - - f5 c#5 - - .'), h: fig(VE.A, 'x2 1 . 3 . 5 . 6 .', 'c#3'), line: fig(VE.A, 'x1 v6 0 1 3 . 5 . 6 5 3 . 5 . 6 7 6 5', 'c#3'), b: 'x8 f#1 a1 | d2 b1 | f#1 a1 | c#2 g#1',
        choir: 'x8 f#3+c#4 a3+c#4 | f#3+a3 a3+d4 | x16 c#4+f#4 | x8 b3+f4 g#3+c#4', kids: L(R, R, R, "v4 . . . . . . c#6' c#6'"), over: L('a5 - - - - - - -', 'f#5 - - - a5 - - -', 'f#5 - - - a5 - - -', 'c#6 - - - g#5 - . .'), d: '[x2 k . . . h . . h]*3 x2 k . . . h . o .',
        teeth: fig(VE.A, 'x1 1! 1, 1, 1, 1 1, 1, 1, 3 1, 1, 1, 1 1, 1, 1,', 'c#3'), war: 'x2 e! . . b . . b, .',
      },
    },
    B3: {
      bars: 4,
      parts: {
        l: L('b5 - - f#5 d5 - - b4', 'd5 - - g5 b5 - - .', 'e6 - - b5 g5 - e5 -', 'f5 - - g#5 c#5 - - .'), h: fig(VE.B, 'x2 1 . 3 . 5 . 6 .', 'b2'), line: fig(VE.B, 'x1 v6 0 1 3 . 5 . 6 5 3 . 5 . 6 7 6 5', 'c3'), b: 'x8 b1 d2 | g1 b1 | e2 g1 | c#2 -',
        choir: 'x8 b3+d4 d4+f#4 | b3+g4 b3+d4 | x16 b3+e4 | x8 b3+f4 g#3+c#4', kids: L(R, "v3 . . . . . . d6' d6'", R, R), over: L('d6 - - - - - b5 -', 'b5 - - - d6 - - -', 'b5 - - - - - g5 -', '. . . . c#6 - . .'), d: 'x2 k . . . h . . .',
        teeth: fig(VE.B, 'x1 1! 1, 1, 1, 1 1, 1, 1, 3 1, 1, 1, 1 1, 1, 1,', 'c#3'), war: 'x2 e! . . b . . b, .',
      },
    },
  },
  form: { intro: ['I'], loop: ['A', 'A2', 'B', 'B2', 'C', 'A3', 'B3'] },
};

// ---------------------------------------------------------------- citadel
// Everything in this castle is built on eight notes in the bass. Every round one more voice comes to stand on them:
// pedal alone, a line, a second line, brass, running figures; then the stones again, bare.
const GR = 'Dm/A | Gm/Bb | F/A | Dm/F | C/E C/E Dm/F | Dm | Gm | A';
const ground = 'x12 a2 | bb2 | a2 | f2 | x8 e2 x4 f2 | x12 d2 | g2 | a1';
const walkG = 'x4 a2 f2 a2 | bb2 g2 bb2 | a2 f2 a2 | f2 a2 d2 | e2 c2 f2 | d2 f2 a2 | g2 bb2 g2 | a1 c#2 e2';
const T3 = (...b: string[]): string => `x2 v7 ${b.join(' | ')}`;
const E3 = 'x12 . x2';
const V1 = T3('d5 - - - e5 f5', 'g5 - - - f5 e5', 'f5 - c5 - a4 c5', 'd5 - - - - .', 'e5 - - - d5 -', 'd5 - a4 - d5 -', 'bb4 - d5 - g5 -', 'e5 - - - c#5 .');
const V1b = T3('d5 - - e5 f5 d5', 'g5 - f5 e5 d5 e5', 'f5 - c5 - a4 f5', 'd5 - - - a4 .', 'e5 - g5 - f5 -', 'd5 - f5 - a5 -', 'g5 - d5 - bb4 d5', 'c#5 - - - e5 .');
const V2 = T3('f4 - a4 - d4 -', 'bb4 - - - g4 -', 'a4 - - - f4 -', 'f4 - a4 - f4 -', 'g4 - - - a4 -', 'a4 - f4 - a4 -', 'g4 - bb4 - d5 -', 'a4 - - - e4 .');
const V3 = T3('a5 - - - - -', 'bb5 - - - g5 -', 'a5 - f5 - a5 -', 'a5 - - - - -', 'g5 - - - a5 -', 'a5 - - - f5 -', 'g5 - - - bb5 -', 'a5 - - - - .');
const V4 = T3('d4 - - - - -', 'd4 - g4 - bb4 -', 'c5 - a4 - f4 -', 'a4 - - - d5 -', 'c5 - g4 - f4 -', 'f4 - a4 - d5 -', 'd5 - - - bb4 -', 'a4 - - - - .');
const run = fig(GR, 'x1 1 3 5 3 4 5 6 5 4 3 5 3 | x1 6 5 4 5 3 4 1 3 5 3 4 3', 'a3');
const run2 = fig(GR, 'x1 5 4 3 4 1 3 5 4 6 5 4 3 | x1 1 3 4 3 5 4 6 5 7 6 5 4', 'a3');
const teethG = fig(GR, 'x1 1! 1, 1, 1 1, 1, 1! 1, 1, 1 3 1', 'd3');
const round = { teeth: teethG, war: 'x2 b! . . . b, . | x2 b . b, . b .', bells: 'x12 y | .' };
const citadel: Piece = {
  id: 'citadel', role: 'dungeon', metre: '3/4', bpm: 63, beat: 4, bar: 12, key: 'd', mode: 'minor', v: 1.15, echo: { beats: 1, fb: 0.4, tone: 1800, wide: true },
  parts: {
    ground: { inst: 'bass', v: 0.8, layer: 'base|hush' },
    pedal: { inst: 'organ', v: 0.6, shift: 12, layer: 'base|hush' },
    one: { inst: 'organ', v: 1, pan: -0.15, echo: 0.3 },
    two: { inst: 'reed', v: 0.6, pan: 0.3, echo: 0.3 },
    brass: { inst: 'brass', v: 0.55, pan: -0.32, echo: 0.35 },
    high: { inst: 'choir', v: 0.7, pan: 0.2, echo: 0.4, layer: 'full' },
    song: { inst: 'choir', v: 0.8, pan: 0.1, echo: 0.4 },
    run: { inst: 'harp', v: 0.62, pan: 0.38, echo: 0.25, layer: 'full' },
    step: { inst: 'pluckbass', v: 0.6, layer: 'full' },
    bells: { inst: 'drums', v: 0.9, pan: -0.3, layer: 'full' },
    teeth: { inst: 'tremolo', v: 1.1, pan: -0.2, layer: 'danger' },
    war: { inst: 'drums', v: 0.95, layer: 'danger' },
  },
  sections: {
    G1: { bars: 8, parts: { ...round, ground, pedal: ground, one: T3(E3, E3, E3, E3, 'v6 g4 - - - a4 c5', 'd5 - - - - .', 'bb4 - - - g4 -', 'a4 - - - - .'), high: T3(E3, E3, E3, E3, 'v5 c5 - - - d5 -', 'f4 - - - - -', 'd4 - - - - -', 'e4 - - - - .'), step: `x12 . | . | . | . | ${fig('C/E C/E Dm/F | Dm | Gm | A', "x2 0 . . . 0' .", 'd3')}`, war: 'x2 b . . . b, .' } },
    G2: { bars: 8, parts: { ...round, ground, pedal: ground, one: [V1, V1b], step: fig(GR, "x2 0 . . . 0' .", 'd3'), high: null } },
    G3: { bars: 8, parts: { ...round, ground, pedal: ground, one: [V1b, V1], two: V2, step: fig(GR, "x2 0 . . 0' 0' .", 'd3'), run: fig(GR, 'x2 v5 1 2 3 4 3 2', 'a3') } },
    G4: { bars: 8, parts: { ...round, ground: walkG, pedal: ground, one: null, two: V1, brass: V4, step: null, high: V3, run: [run, run2] } },
    // The ground rises into the choir and is a song for once.
    G5: { bars: 8, parts: { ...round, ground: walkG.replace('bb2 g2 bb2', 'bb2 g2 a2'), pedal: null, one: null, two: null, brass: null, high: null, song: T3('v7 a4 - - - - -', 'bb4 - - - a4 -', 'a4 - - - - -', 'f4 - - - - .', 'e4 - - - f4 -', 'd4 - - - - -', 'bb3 - - - d4 -', 'c#4 - - - - .'), run: [run2, run], step: null } },
    G6: { bars: 8, parts: { ...round, ground: walkG, pedal: null, one: T3('a5 - - - g5 f5', 'g5 - - - bb5 g5', 'a5 - f5 - c5 f5', 'a5 - - - f5 .', 'g5 - e5 - f5 -', 'a5 - f5 - d5 -', 'bb5 - g5 - d5 -', 'e5 - - - c#5 .'), two: V2, brass: T3('d4 - - - f4 -', 'g4 - - - d4 -', 'c4 - - - f4 -', 'a4 - - - d4 -', 'c4 - - - f4 -', 'f4 - - - a4 -', 'bb4 - - - g4 -', 'a3 - - - e4 .'), high: null, run: [run, run2], step: null, bells: 'x12 y | . | y | y,' } },
    // Bare stones, and one flute-like pipe that goes over the Veil's tune by itself.
    G7: { bars: 8, parts: { ground, pedal: ground, one: T3('v5 a5 - - bb5 a5 -', E3, 'f5 - - - - -', E3, 'v5 e5 - - - f5 -', 'd5 - - - - .', 'bb4 - - - d5 -', 'c#5 - - - - .'), two: null, brass: null, high: null, run: null, step: null, bells: 'x12 .', teeth: teethG, war: 'x2 b . . . . .' } },
  },
  form: { loop: ['G1', 'G2', 'G3', 'G4', 'G5', 'G6', 'G7'] },
};

// ---------------------------------------------------------------- finalboss
// First third: his old fanfare, 172, a lord. Second third: up to D minor, and the brass has the Veil's tune in notes
// a whole bar long over it: it was always his song. Last third: half speed, every drum gone but the low one; the choir
// has it now, and the hero's tune answers from above. The last chord does not close.
const V = {
  A: 'Cm | Ab | Fm | G', B: 'Cm | Bb | Ab | G', C: 'Db | Db | G | G', E: 'Cm | Bb | Ab | G | Fm | Cm/Eb | Dm7b5 | G', F: 'Cm | Fm | Cm | Cm | Cm | Fm | Cm | G',
  V: 'Cm | Fm Fm Fm Cm | Cm | Ab | G G G Cm | Ab | Ab | Fm', V2: 'Eb | Ab Ab Ab Eb | Eb | Cm | Bb Bb Bb Cm | Cm | Cm | G', P: 'Cm Cm Fm Cm | Cm | Gm Cm Cm Cm | Cm | Ab | Ab | Fm | G', P2: 'Cm | Ab | Fm | G | Cm Cm Fm Cm | Eb | Ab | G',
};
const pump = 'x1 0! 0, 0 0, 1 0, 0, 0 0! 0, 0 0, 1 0, 1 0,';
const oldLord = pieceFromTrack('finalboss', 2);
const lord = (n: string, more: Record<string, string | string[] | null>): Piece['sections'][string] => ({ ...oldLord.sections[n]!, parts: { ...oldLord.sections[n]!.parts, ...more } });
const lordSections: Piece['sections'] = {
  I: { bars: 4, parts: { b: "x2 c2! - - - . . . . | c2! - - - . . . . | ab1! - - - . . ab1 - | g1! - - - g1 g1 b1 d2", choir: 'x16 v5 g4+eb4 | g4+eb4 | v7 ab4+eb4 | v8 b4+d4', big: 'x2 b! . . . . . . . | b! . . . . . b, b, | b! . . . . . b b | b! . b . b b b b', d: 'x16 . | . | . | x1 . . . . . . . . s s s s s s s s' } },
  // The brass has one word for him, two knocks and a nod, and keeps saying it. On the second round the choir stands up too.
  A: lord('A', { brass: ['d5 - - - - - . .', 'd5 - - - b4 - . .', 'd5 - - - g4 - b4 .'].map((end) => L(". . . . g4' g4' eb4 -", 'c5 - - - - - . .', ". . . . ab4' ab4' f4 -", end)), choir: ['x16 .', pads(V.A, 16, 'c4', 'g4', 3)], big: 'x2 b . . . b . . .' }),
  A2: lord('A2', { brass: [['eb5 - - - - - . .', "b4' . b4' b4' d5 - g4 ."], ['eb5 - - - c5 - . .', "b4' . b4' b4' g4 - d5 ."]].map(([held, end]) => L(". . . . c5' c5' g4 -", held!, ". . . . c5' c5' ab4 -", end!)), big: 'x2 b . . . b . . .' }),
  B: lord('B', { brass: ['b4 - - - d5 - . .', 'g4 - - - b4 - . .', 'd5 - - - - - . .'].map((end) => L(". . . . g4' g4' c5 -", 'bb4 - - - - - . .', ". . . . eb4' eb4' ab4 -", end)), choir: ['x16 .', pads(V.B, 16, 'c4', 'g4', 3)], big: 'x2 b . . b . . b .' }),
  C: lord('C', { brass: ['db5 - - - - - . .', 'db5 - - - ab4 - . .', 'db5 - - - f4 - . .'].map((held) => L(". . . . ab4' ab4' f4 -", held, ". . . . g4' g4' d4 -", "b4' . b4' b4' d5 - g4 .")), choir: ['x16 .', pads(V.C, 16, 'c4', 'g4', 3)], big: 'x2 b . b . b . b .' }),
  // The lord on his throne: slow brass over the running bass.
  E: {
    bars: 8,
    parts: {
      l: L(R, '. . . . f5 d5 bb4 -', R, '. . . . g5 d5 b4 -', R, '. . . . g5 eb5 c5 -', R, '. . . . d6 b5 g5 .'), brass: L('c5 - - - - - g4 -', 'bb4 - - - - - f4 -', 'ab4 - - - c5 - eb5 -', 'd5 - - - b4 - - .', 'f5 - - - - - eb5 -', 'g5 - - - eb5 - c5 -', 'ab5 - - - f5 - d5 -', 'g5 - - - - - . .'),
      h: [fig(V.E, 'x1 1 3 5 3 4 3 5 3 1 3 5 3 4 3 5 3', 'g3'), fig(V.E, 'x1 4 5 3 5 4 3 1 3 4 5 3 5 6 5 4 3', 'g3')], b: fig(V.E, pump, 'f2'), choir: pads(V.E, 16, 'c4', 'g4', 3), d: ['[x2 k h s h k k s h]*7 x2 k k s k s s s s', '[x2 k h s h k h s k]*7 x2 k s k s s s s c'], big: 'x2 b . . . b . . .',
    },
  },
  // Thin. Somebody in the choir begins a tune and thinks better of it.
  F: {
    bars: 8,
    parts: {
      l: null, brass: null, choir: 'x16 v5 g4 | ab4 | g4 | . | v6 g4 | ab4 | g4 | .', h: ['v4>8/8 [x1 c4 c4, c4, c4, eb4 c4, c4, c4, g4 c4, c4, c4, eb4 c4, c4, c4,]*7 x1 b3 b3, b3, b3, d4 b3, b3, b3, g4 b3, b3, b3, d4 b3, b3, b3,', 'v4>8/8 [x1 c4 c4, g4 c4, c4, eb4 c4, c4, c4 c4, g4 c4, c4, eb4 c4, eb4]*7 x1 b3 b3, g4 b3, b3, d4 b3, b3, b3 b3, g4 b3, b3, d4 b3, d4'],
      b: "x2 c2 . . . . . . . | f1 . . . . . . . | c2 . . . . . . . | c2 . . . . . . . | c2 . . c2 . . c2 . | f1 . . f1 . . f1 . | c2 . c2 . c2 . c2 . | g1 g1 g1 g1 g1 g1 b1 d2", d: `x16 . | . | . | x2 . . . . . . s, s, | k . . . k . . . | k . . . k . k . | k . k . k . k . | x1 s s s s s s s s s s s s s s s s`, big: 'x2 b . . . . . b, .',
    },
  },
  // Everything else steps back, and the brass sings. His fanfare only answers when the line has ended.
  V: {
    bars: 8, shift: 2, key: 'd',
    parts: {
      sing: 'x16 v9 g4 | x12 ab4 x4 g4 | x16 - | eb4 | x12 d4 x4 eb4 | x16 c4 | - | x8 c4 x8 .',
      brass: 'x16 v9 g4 | x12 ab4 x4 g4 | x16 - | eb4 | x12 d4 x4 eb4 | x16 c4 | - | x8 c4 x8 .', choir: 'x16 c5 | c5 | c5 | c5 | x12 b4 x4 c5 | x16 ab4 | ab4 | ab4',
      l: [L(R, R, R, 'c6 - ab5 eb5 c5 - eb5 -', R, R, R, 'f5 - ab5 - c6 - . .'), L(R, R, R, 'eb5 - ab5 c6 eb6 - c6 -', R, R, R, 'ab5 - g5 f5 c5 - . .')],
      h: ['x16 .', `x16 . | . | . | . | ${fig('G G G Cm | Ab | Ab | Fm', 'x1 v5>7/4 1 3 5 3 4 3 5 3 1 3 5 3 4 3 5 3', 'g3')}`],
      b: fig(V.V, 'x2 0 . 0, 0 . 0, 0 .', 'f2'), d: '[x2 k . . . s . . .]*4 [x2 k . h . s . h .]*3 x2 k k s k s s s c', big: 'x2 b . . . . . b .',
    },
  },
  V2: {
    bars: 8, shift: 2, key: 'd',
    parts: {
      brass: 'x16 v9 bb4 | x12 c5 x4 bb4 | x16 - | g4 | x12 f4 x4 g4 | x16 eb4 | - | d4', choir: 'x16 g4 | x12 ab4 x4 g4 | x16 - | eb4 | x12 d4 x4 eb4 | x16 g4 | g4 | g4',
      l: [L('. . . . g5 - f5 eb5', 'c6 - - - ab5 - bb5 -', 'g5 - - - eb5 - f5 g5', 'eb6 - d6 c6 g5 - - .', 'd6 - - - bb5 - c6 -', '. . . . eb5 - g5 -', 'c6 - d6 eb6 g6 - eb6 -', 'd6 - - c6 b5 - g5 .'), L('. . . . bb5 - g5 f5', 'ab5 - - - c6 - bb5 -', 'bb5 - - - g5 - f5 eb5', 'g5 - f5 eb5 c5 - - .', 'f5 - - - d5 - eb5 -', '. . . . g5 - c6 -', 'eb6 - d6 c6 g5 - eb5 -', 'b5 - - d6 g6 - - .')],
      h: fig(V.V2, 'x1 1 3 5 3 4 3 5 3 1 3 5 3 4 3 5 3', 'g3'), b: fig(V.V2, pump, 'f2'), d: '[x2 k h s h k h s k]*7 x2 k s k s s s s c', big: 'x2 b . . b . . b .',
    },
  },
  P: {
    bars: 8, bpm: 86, shift: 2, key: 'd',
    parts: {
      choir: L('v8 g4 - - - ab4 - g4 -', '- - - - eb4 - - -', 'd4 - eb4 - - - c4 -', 'c4 - - - - - . .', 'eb4 - - - - - - -', 'eb4 - - - c4 - - -', 'c4 - - - f4 - - -', 'd4 - - - - - . .'), low: pads(V.P, 16, 'c3', 'e4'),
      hero: L(R, '. . . . . . . .', R, 'v7 c6 - g5 - eb5 g5 c6 d6', 'eb6 - - - - - c6 -', 'eb6 - c6 - ab5 - c6 -', 'ab5 - - - f5 - ab5 -', 'g5 - - - d5 - . .'),
      harp: fig(V.P, 'x1 v5 1 . 3 . 5 . 3 . 4 . 3 . 5 . 3 .', 'g3'), b: 'x16 c2 | c2 | x4 g1 c2 - - | x16 c2 | ab1 | ab1 | f1 | x8 g1 b1', big: 'x2 b! . . . . . b, .',
    },
  },
  P2: {
    bars: 8, bpm: 86, shift: 2, key: 'd',
    parts: {
      // Both tunes at once. They fit; they always did.
      hero: L('v7 c6 - g5 - eb5 g5 c6 d6', 'eb6 - - - - - c6 -', 'ab5 - - - c6 - - -', 'b5 - - - d6 - . .', 'v8 c6 - g5 - eb5 g5 c6 d6', 'eb6 - - - bb5 - g5 -', 'c6 - - - eb6 - c6 -', 'd6 - - - - - . .'), choir: L('v8 g4 - - - - - - -', 'ab4 - - - g4 - eb4 -', 'f4 - - - eb4 - f4 -', 'd4 - - - - - . .', 'v9 g4 - - - ab4 - g4 -', 'g4 - - - eb4 - - -', 'eb4 - - - c4 - eb4 -', 'd4 - - - - - . .'),
      l: L(R, R, R, "v4 . . . . g4 . g4 b4", R, R, R, "v4 . . . . g4 . b4 d5"), low: pads(V.P2, 16, 'c3', 'e4'), harp: fig(V.P2, 'x1 v6 1 . 3 . 5 . 6 . 5 . 4 . 3 . 5 .', 'g3'), b: 'x16 c2 | ab1 | f1 | g1 | c2 | eb2 | ab1 | x8 g1 b1', big: 'x2 b! . . b, . . b, .',
    },
  },
  // Suspended. Nothing under it moves to put it right.
  S: { bars: 2, bpm: 86, shift: 2, parts: { big: 'x2 b! . . . . . . . | x16 .', choir: 'x16 c4+f4+g4 | x8 - .', low: 'x16 v6 c3+f3+g3 | x8 - .', hero: 'x4 . v5 d6 - - | - - . .', b: 'x16 g1 | x8 - .', brass: 'x4 g4 - . . | x16 .', d: 'x2 c! . . . . . . . | x16 .' } },
};
const finalboss: Piece = {
  ...oldLord,
  role: 'boss', v: 1, echo: { beats: 1, fb: 0.25, tone: 2200, wide: true },
  parts: {
    ...oldParts('finalboss', { l: 1.25, h: 1, b: 0.56, d: 0.9 }),
    brass: { inst: 'brass', v: 0.85, pan: 0.25, echo: 0.25 },
    sing: { inst: 'strings', v: 0.85, pan: -0.1, shift: 12, echo: 0.3 },
    choir: { inst: 'choir', v: 0.75, pan: -0.25, echo: 0.35 },
    hero: { inst: 'whistle', v: 0.9, pan: 0.15, echo: 0.45 },
    harp: { inst: 'harp', v: 0.75, pan: 0.38, echo: 0.3 },
    low: { inst: 'pad', v: 1, pan: -0.1 },
    big: { inst: 'drums', v: 0.9 },
  },
  sections: { ...lordSections, ...again(['B', 'C', 'E'], '_2', { shift: 2, key: 'd' }, { C: { l: L('db6 - ab5 f5 db5 - f5 ab5', 'db6 - f6 - eb6 - db6 -', 'b5 - g5 d5 b4 - d5 g5', 'b5 . b5 b5 d6 . g6 .') } }) },
  form: { intro: ['I'], loop: ['A', 'A2', 'B', 'C', 'E', 'F', 'A', 'B', 'C'] },
  forms: { phase2: { loop: ['V', 'V2', 'B_2', 'C_2', 'V', 'E_2'] }, phase3: { loop: ['P', 'P2'] }, outro: { intro: ['S'], loop: [] } },
};

export const OTHER_WORLD: Piece[] = [breach, veil, citadel, finalboss];
