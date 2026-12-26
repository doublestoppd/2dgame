// The title tune grown up, the ending, and the credits. Here the two families of tunes meet: the hero's, which climbs,
// and that of Vaelkor's people, which swings and comes to rest. In the title it lies so low that nobody will notice; in the ending both
// are sung together, and they fit.

import { pieceFromTrack, type Piece, type Section } from '../format';
import { fig, pads } from '../helpers';

const flutes = 'x2 . . x, . . . x x,%';

// ------------------------------------------------------------------- Title
const T = {
  I: 'D | Bm | G | A',
  E: 'D/A . D . | Bm/D . G . | A/E | D/F# | Bm/D | Em7/D | G | Asus4 . A .',
  F: 'D | Bm | G | A | F#m | G | Em . A . | D',
};
const oldTitle = pieceFromTrack('title', 2);
const T0 = oldTitle.sections;
export const title: Piece = {
  ...oldTitle,
  role: 'moment', v: 1.05,
  echo: { beats: 1, fb: 0.3, tone: 2400, wide: true },
  parts: {
    ...oldTitle.parts,
    b: { inst: 'chipbass', v: 1 },
    h: { ...oldTitle.parts.h!, pan: -0.45 },
    low: { inst: 'pluckbass', v: 0.6 },
    song: { inst: 'whistle', v: 0.75, pan: 0.2, echo: 0.35 },
    horn: { inst: { of: 'brass', cut: 500, cutTo: 1800 }, v: 0.65, pan: -0.42, echo: 0.25 },
    air: { inst: 'pad', v: 0.8 },
    harp: { inst: 'harp', v: 0.55, pan: 0.55, echo: 0.3 },
    veil: { inst: 'bass', v: 0.85 },
    shake: { inst: 'drums', v: 0.5, pan: 0.3 },
  },
  sections: {
    I: {
      bars: 4,
      parts: {
        harp: fig(T.I, 'x1 v5 1 . 2 . 3 . 4 . 5 . 4 . 3 . 2 .', 'd3'),
        air: pads(T.I, 16, 'f#3', 'g4'),
        song: 'x2 v5 . . . . . . . . | . . . . . . f#5 e5 | d5 - - - b4 - - - | c#5 - - - e5 - . .',
        low: 'x4 v5 d3 - - - | b2 - - - | g2 - - - | a2 - - .',
      },
      auto: [{ part: 'air', what: 'vol', at: [[0, 0.2], [4, 1]] }],
    },
    A: { ...T0.A!, parts: { ...T0.A!.parts, low: 'x2 d3 - - . a2 - - . | b2 - - . f#2 - - . | g2 - - . d3 - - . | a2 - - . e3 - - .', song: 'x2 v5 . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . . . c#5 e5' } },
    A2: { ...T0.A2!, parts: { ...T0.A2!.parts, low: 'x2 d3 - - . a2 - - . | b2 - - . f#2 - - . | g2 - - . d3 - - . | a2 - - . e3 - - .', air: pads('D | Bm | G | A', 16, 'f#3', 'g4'), shake: flutes } },
    B: { ...T0.B!, parts: { ...T0.B!.parts, low: 'x2 g2 - - . d3 - - . | a2 - - . e3 - - . | f#2 - - . c#3 - - . | b2 - - . f#2 - - .', air: pads('G | A | F#m | Bm', 16, 'f#3', 'g4'), horn: 'x4 v6 d4 - g4 - | e4 - a4 - | c#4 - f#4 - | d4 - - .', shake: flutes } },
    C: { ...T0.C!, parts: { ...T0.C!.parts, low: 'x2 g2 - - . d3 - - . | a2 - - . e3 - - . | d3 - - . a2 - - . | d3 - - - - . . .', air: pads('G | A | D | D', 16, 'f#3', 'g4'), song: 'x2 v5 . . . . . . . . | . . . . . . . . | . . . . . . . . | . . a4 d5 f#5 - a5 -', shake: flutes } },
    // After the night: the old tune, with someone singing above it.
    A3: {
      like: 'A', bars: 4,
      parts: { song: ['x4 v6 f#5 - a5 - | b5 - f#5 - | d5 - g5 - | e5 - x2 c#5 e5 a5 .', 'x4 v6 a5 - f#5 - | d5 - f#5 - | b5 - g5 - | a5 - x2 e5 c#5 e5 .'], air: pads('D | Bm | G | A', 16, 'f#3', 'g4'), shake: flutes },
    },
    B3: { like: 'B', bars: 4, parts: { harp: fig('G | A | F#m | Bm', 'x1 v5 1 . 2 . 3 . 4 . 5 . 4 . 3 . 2 .', 'd3'), horn: 'x4 v7 b4 - d5 - | c#5 - e5 - | a4 - c#5 - | f#4 - b4 .' } },
    // Night over the same land. The whistle looks up; far below, slowly, something else goes by.
    E: {
      bars: 8,
      parts: {
        veil: 'x4 v7 a2 - d2 - | - - g2 - | e2 - - - | f#2 - - - | d2 - - - | - - - . | . . . . | . . . .',
        song: ['x2 v7 f#5 - - e5 d5 - a4 - | b4 - - - d5 - e5 - | c#5 - - e5 a5 - e5 - | f#5 - - - d5 - - . | f#5 - b5 - a5 - f#5 - | g5 - - e5 b4 - d5 - | v6 e5 - d5 - b4 - g4 - | a4 - - - - - . .',
          'x2 v7 f#5 - - e5 d5 - f#5 - | d5 - - - g5 - a5 - | e5 - - c#5 a4 - c#5 - | d5 - f#5 - a5 - - . | b5 - - d6 b5 - f#5 - | e5 - g5 - b5 - d6 - | v6 b5 - g5 - d5 - e5 - | d5 - - - c#5 - . .'],
        harp: fig(T.E, 'x2 v5 1 . 3 4 . 5 4 3', 'd3'),
        air: pads(T.E, 16, 'f#3', 'g4'),
        low: 'x4 . . . . | . . . . | . . . . | . . . . | . . . . | . . . . | v5 g2 - - - | a2 - - .',
      },
    },
    // The road again. He has company now: the horn walks beside the tune.
    F: {
      bars: 8,
      parts: {
        l: ['x2 v7 d5 - a4 - f#4 a4 d5 e5 | f#5 - - e5 d5 - b4 - | g5 - b5 a5 g5 - d5 - | e5 - - - c#5 - - . | f#5 - a5 - c#6 - b5 a5 | b5 - g5 - d5 - g5 b5 | a5 - g5 e5 c#5 - e5 g5 | f#5 - - - d5 - . .',
          'x2 v7 d5 - a4 - f#4 a4 d5 e5 | f#5 - a5 f#5 d5 - f#5 - | b5 - - a5 g5 - d5 - | e5 - - - a5 - - . | f#5 - a5 - c#6 - b5 a5 | d6 - b5 - g5 - b5 d6 | c#6 - b5 g5 e5 - g5 c#5 | d5 - - - - - . .'],
        horn: 'x4 v6 f#4 - a4 - | d4 - f#4 - | g4 - x2 b4 a4 g4 - | x4 a4 - e4 - | a4 - f#4 - | g4 - b4 - | g4 - e4 - | f#4 - d4 .',
        h: fig(T.F, 'x2 1 2 3 2 1 2 3 2', 'f#3'),
        air: pads(T.F, 16, 'f#3', 'g4'),
        b: fig(T.F, 'x2 0 - - 0 0 - 0 -', 'd3'),
        low: fig(T.F, 'x2 0 - - . 1 - - .', 'd3'),
        d: 'x2 [k . h . s . h .]*7 k . . h s . s s',
        shake: flutes,
      },
      fills: { d: ['x2 k . h s . s s .', 'x2 k . s . k s s s'] },
    },
  },
  form: { intro: ['I'], loop: ['A', 'A2', 'B', 'C', 'E', 'F', 'A3', 'B3', 'C'] },
};

// The hero over the other people's lullaby, as they were made: eight bars, in D. Used by the ending (in C) and the credits.
const HERO = 'x2 v7 d5 - a4 - f#4 a4 d5 e5 | f#5 - - - - - e5 d5 | e5 - a4 - c#5 - d5 - | d5 - - - a4 - d5 -';
const VEIL = 'x2 v7 a3 - - - d3 - - - | - - - - - - g3 - | e3 - - - f#3 - - - | d3 - - - - - . .';
const TWO = 'D | D . Bm Em | A . D . | D';

// ------------------------------------------------------------------ Ending
const E = {
  C: 'C | Dm | Am | C/E | C | G/B | F | F | C/E | Dm | G | G7',
};
const oldEnd = pieceFromTrack('ending', 2);
const E0 = oldEnd.sections;
/** The old tune begins a little softer than it was, so that the page where both tunes meet is the loudest. */
const SOFT = ['l', 'h', 'b', 'd', 'low', 'air'].map((part) => ({ part, what: 'vol' as const, at: [[0, 0.8]] as [number, number][] }));
export const ending: Piece = {
  ...oldEnd,
  role: 'moment', v: 1.05,
  echo: { beats: 1, fb: 0.32, tone: 2400, wide: true },
  parts: {
    ...oldEnd.parts,
    b: { inst: 'chipbass', v: 1 },
    h: { ...oldEnd.parts.h!, pan: -0.45 },
    low: { inst: 'pluckbass', v: 0.5 },
    veil: { inst: 'choir', v: 1.1, pan: 0.12, echo: 0.3 },
    veil8: { inst: 'strings', v: 0.9, pan: -0.3, echo: 0.2 },
    song: { inst: 'whistle', v: 0.7, pan: 0.22, echo: 0.35 },
    horn: { inst: 'brass', v: 0.6, pan: -0.2, echo: 0.25 },
    box: { inst: 'musicbox', v: 0.7, pan: 0.5, echo: 0.4 },
    harp: { inst: 'harp', v: 0.55, pan: -0.5, echo: 0.3 },
    air: { inst: 'pad', v: 0.8 },
  },
  sections: {
    A: { ...E0.A!, auto: SOFT, parts: { ...E0.A!.parts, low: 'x2 c3 - - . g2 - - . | b2 - - . g2 - - . | a2 - - . e3 - - . | f2 - - . c3 - - .' } },
    A2: { ...E0.A2!, auto: SOFT, parts: { ...E0.A2!.parts, low: 'x2 c3 - - . g2 - - . | g2 - - . d3 - - . | f2 - - . c3 - - . | g2 - - . d3 - - .', air: pads('C | G | F | G', 16, 'e3', 'g4') } },
    B: { ...E0.B!, auto: SOFT, parts: { ...E0.B!.parts, low: 'x2 f2 - - . c3 - - . | g2 - - . d3 - - . | e3 - - . b2 - - . | a2 - - . e3 - - .', air: pads('F | G | Em | Am', 16, 'e3', 'g4') } },
    B2: { ...E0.B2!, auto: SOFT, parts: { ...E0.B2!.parts, low: 'x2 f2 - - . c3 - - . | g2 - - . d3 - - . | c3 - - . g2 - - . | c3 - - - - - . .', air: pads('F | G | C | C', 16, 'e3', 'g4') } },
    // Their song, in major, by itself and in three, as it was sung: it was a cradle song all along.
    C: {
      bars: 12, bar: 12, bpm: 92,
      parts: {
        veil: ['x4 v7 g4 c4 - | f4 d4 - | e4 - c4 | - - . | g4 c5 - | b4 g4 - | a4 - f4 | - - . | v6 g4 e4 - | f4 d4 - | d4 - f4 | g4 - .', 'x4 v7 g4 c4 - | f4 d4 - | e4 - c4 | - - . | g4 e5 - | d5 b4 - | c5 - a4 | - - . | v6 g4 c5 - | a4 f4 - | d4 - f4 | g4 - .'],
        box: ['x2 v5 . . . . . . | . . . . . . | . . . . . . | . . g5 c6 e6 - | . . . . . . | . . . . . . | . . . . c6 a5 | f5 - a5 - c6 - | . . . . . . | . . . . . . | . . . . . . | . . d5 g5 b5 .', 'x2 v5 . . . . . . | . . . . . . | . . . . . . | . . e6 c6 g5 - | . . . . . . | . . . . . . | . . . . a5 c6 | f6 - c6 - a5 - | . . . . . . | . . . . . . | . . . . . . | . . b5 g5 d5 .'],
        harp: fig(E.C, 'x2 v5 1 . 2 . 3 . | x2 1 . 3 . 4 .', 'c3'),
        air: pads(E.C, 12, 'e3', 'g4'),
        low: fig(E.C, 'x4 v5 0 - -', 'c3'),
      },
    },
    // Both at once. First as they were made, then once more with the hero's tune climbing out of the top.
    D: {
      bars: 8,
      parts: {
        l: `${HERO.replace('v7', 'v8')} | x2 v9 d5 - a4 - f#4 a4 d5 e5 | f#5 - d5 - b5 - a5 g5 | e5 - c#5 e5 a5 - f#5 a5 | d6 - - - - - . .`,
        veil: `${VEIL.replace('v7', 'v8')} | ${VEIL.replace('v7', 'v9')}`,
        // Second time: everybody. The lullaby is doubled in the middle, and a horn stands under the hero.
        veil8: `x2 . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . . . . . | v8 a4 - - - d4 - - - | - - - - - - g4 - | e4 - - - f#4 - - - | d4 - - - - - . .`,
        horn: 'x4 . . . . | . . . . | . . . . | . . . . | v8 d4 - f#4 - | d4 - b3 - | c#4 - d4 - | v9 f#4 - a4 .',
        air: pads(`${TWO} | ${TWO}`, 16, 'f#3', 'g4'),
        h: `x16 . | . | . | . | ${fig(TWO, 'x2 1 2 3 2 1 2 3 2', 'a3')}`,
        low: 'x2 v7 d3 - - . a2 - - . | f#2 - - . b2 - g2 . | a2 - - . d3 - - . | d3 - - . a2 - - . | v8 d3 - - . a2 - - . | f#2 - - . b2 - g2 . | a2 - - . d3 - - . | d3 - - - - - . .',
        song: 'x2 v5 . . . . . . . . | . . . . . . . . | . . . . . . . . | . . f#5 a5 d6 - - - | . . . . . . . . | . . . . . . . . | . . . . . . . . | v7 . . a5 f#5 a5 - . .',
        d: 'x2 [k . h . s . h .]*3 k . h . s s s s [k h h h s h h h]*3 k . h . s . s .',
      },
      shift: -2,
    },
    // And on, wherever that is.
    G: {
      bars: 6,
      parts: {
        song: ['x2 v7 a5 - - g5 f5 - c5 - | d5 - - - g5 - b5 - | g5 - - f5 e5 - b4 - | c5 - - - e5 - - . | v8 f5 - a5 - c6 - a5 - | v9 b5 - g5 - d6 - b5 -', 'x2 v7 c6 - - a5 f5 - a5 - | b5 - - - g5 - d5 - | e5 - - g5 b5 - g5 - | a5 - - - e5 - - . | v8 f5 - a5 - c6 - a5 - | v9 d6 - b5 - g5 - b5 -'],
        l: ['x2 v5 . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . . . . . | v7>8/2 f4 - a4 - c5 - a4 - | b4 - g4 - d5 - b4 -', 'x2 v5 . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . . . . . | v7>8/2 f4 - a4 - c5 - a4 - | d5 - b4 - g4 - b4 -'],
        horn: 'x4 v7 c4 - f4 - | g4 - d4 - | e4 - g4 - | e4 - c4 - | v8 a4 - f4 - | g4 - b4 -',
        harp: fig('F | G | Em | Am | F | G', 'x1 v6 1 . 2 . 3 . 4 . 5 . 4 . 3 . 2 .', 'c3'),
        air: pads('F | G | Em | Am | F | G', 16, 'e3', 'g4'),
        low: fig('F | G | Em | Am | F | G', 'x2 v8 0 - - . 1 - - .', 'c3'),
        d: 'x2 k . h . s . h .',
      },
      fills: { d: ['x2 k . h . s . s s'] },
    },
    // The last two bars take their time.
    G2: {
      bars: 2, bpm: 96, bpmTo: 72,
      parts: {
        song: ['x2 v9 c6 - g5 - a5 - f5 - | e5 - - - c5 - . .', 'x2 v9 c6 - g5 - a5 - f5 - | g5 - - - e5 - . .'],
        l: 'x2 v8 c5 - g4 - a4 - f4 - | e4 - - - - - . .',
        horn: 'x4 v8 g4 - a4 - | g4 - - .',
        veil: 'x4 v6 c4 - c4 - | c4 - - .',
        harp: fig('C . F . | C', 'x1 v6 1 . 2 . 3 . 4 . 5 . 4 . 3 . 2 .', 'c3'),
        air: pads('C . F . | C', 16, 'e3', 'g4'),
        low: 'x4 v8 c3 - f2 - | c3 - - .',
        d: 'x2 k . . . k . . . | k . . . . . . .',
      },
    },
  },
  form: { loop: ['A', 'A2', 'B', 'B2', 'C', 'D', 'G', 'G2'] },
};

// ----------------------------------------------------------------- Credits
// The way he came: home, the woods, the lake, a guardian who is no enemy any more (its tune in major), and at the
// last the two tunes together, first small, then with everyone. About two minutes a round.
const R = {
  home: 'F | Dm | Bb | C | F/A | Bb | C | F . F#7',
  woods: 'Bm | F#m7 | E | Bm | D | A | E/G# | Bm',
  lake: 'F | G/F | F | C/E | Am | G/B | C | F | Dm | G | C | A7',
  guard: 'E | A | F#m | B | E | A | F#m B | E',
};
const FIN = `${TWO} | D . Bm . | D/F# . Bm Em | A . D . | D`;
const fin = (loud: boolean): Section => ({
  bars: 8, bar: 16, beat: 4, bpm: loud ? 96 : 84, key: 'd', mode: 'major',
  parts: {
    ...(loud
      ? {
        // Four bars as before, only the whistle flies; then the drums, and the tune ends an octave up.
        lead: `${HERO.replace('v7', 'v8')} | x2 v9 d5 - a4 - f#4 a4 d5 e5 | f#5 - d5 - b5 - a5 g5 | e5 - c#5 e5 a5 - f#5 a5 | d6 - - - - - . .`,
        horn: `${VEIL} | ${VEIL.replace('v7', 'v9')}`,
        d: 'x2 [k . . . h, . . .]*3 k . h . s s s s [k . h . s . h .]*3 k . h . s s s s',
        high: 'x2 v7 . . . . . . . . | . . a5 - - - g5 b5 | e5 - - - - - . . | . . a5 - f#5 - a5 - | v8 f#5 - - - d5 - f#5 - | d6 - - - f#5 - e5 - | c#6 - a5 - - - f#5 - | a5 - f#5 - a5 - . .',
      }
      : {
        box: `${HERO} | x2 v7 d5 - a4 - f#4 a4 d5 e5 | f#5 - a5 - f#5 - e5 d5 | e5 - c#5 e5 a5 - f#5 - | d5 - - - - - . .`,
        high: 'x2 . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . . . . . | v5 . . . . . . . . | . . a5 - - - . . | . . . . . . . . | . . f#5 - a5 - - -',
      }),
    choir: `${VEIL} | ${VEIL}`,
    harp: fig(FIN, loud ? 'x2 v7 1 . 3 . 5 . 4 .' : 'x1 v5 1 . 2 . 3 . 4 . 5 . 4 . 3 . 2 .', 'd3'),
    air: pads(FIN, 16, 'f#3', 'g4'),
    low: 'x2 d3 - - . a2 - - . | f#2 - - . b2 - g2 . | a2 - - . d3 - - . | d3 - - . a2 - - . | d3 - - . b2 - f#2 . | f#2 - - . b2 - g2 . | a2 - - . d3 - - . | d3 - - - - - . .',
  },
});
export const credits: Piece = {
  id: 'credits', role: 'moment', metre: 'changing', bpm: 84, beat: 4, bar: 16, key: 'd', mode: 'major', v: 1, resume: false, enter: 'soft',
  echo: { beats: 1, fb: 0.3, tone: 2400, wide: true },
  parts: {
    lead: { inst: 'chipsoft', v: 1, echo: 0.25 },
    box: { inst: 'musicbox', v: 1, pan: 0.1, echo: 0.3 },
    flute: { inst: 'flute', v: 1, pan: -0.12, echo: 0.3 },
    high: { inst: 'whistle', v: 0.6, pan: 0.28, echo: 0.35 },
    horn: { inst: 'brass', v: 0.7, pan: -0.15, echo: 0.2 },
    choir: { inst: 'choir', v: 0.95, pan: 0.15, echo: 0.3 },
    harp: { inst: 'harp', v: 0.62, pan: -0.5, echo: 0.3 },
    air: { inst: 'pad', v: 0.75 },
    low: { inst: 'bass', v: 0.8 },
    d: { inst: 'drums', v: 0.8 },
  },
  sections: {
    H: {
      bars: 8, bar: 12, bpm: 76, key: 'f',
      parts: {
        box: 'x2 v7 a4 - c5 - f5 - | f5 - d5 a4 - . | d5 - f5 - bb5 - | a5 - g5 e5 - . | a4 - c5 - f5 - | g5 - f5 d5 - bb4 | c5 - e5 - g5 e5 | f5 - - - e5 -',
        // Its last beat already leans towards the woods (F sharp 7, for B).
        harp: fig(R.home, 'x2 v5 1 . 3 . 5 . | x2 1 . 3 . 4 .', 'f3'), air: pads(R.home, 12, 'f3', 'g4'), low: `${fig(R.home.split(' | ').slice(0, 7).join(' | '), 'x4 v5 0 - -', 'c3')} | f2 - f#2`,
      },
    },
    W: {
      bars: 8, bar: 12, beat: 6, bpm: 72, key: 'b', mode: 'dorian',
      parts: {
        flute: 'x2 v7 f#5! - - b4 - d5 | c#5 - b4, f#4 - - | v6>8/4 g#4 - b4 e5 - d5 | c#5/b4 - - - - . | d5 - e5 f#5 - g#5 | v8 a5! - g#5, e5 - c#5 | v7 e5 - d5 b4 - g#4 | v6 b4 - - - - .',
        harp: fig(R.woods, 'x2 v6 1 3 5 4 5 3', 'b2'), air: pads(R.woods, 12, 'f#3', 'f#4'), low: fig(R.woods, 'x2 0 - . 0, - 1', 'e3'), d: 'x2 f! . g, f . g | f! . g, f g, g',
      },
      fills: { d: ['x2 f . g f g g'] },
    },
    L: {
      bars: 12, bar: 12, bpm: 92, key: 'f', mode: 'lydian',
      parts: {
        harp: `x4 v8 f4! - c5 | g5 - f5 | c5 - - | . x2 e5 d5 c5 b4 | x4 a4! - e5 | b5 - a5 | v7 g5 x2 f5 e5 c5 - | x4 a4 - . | ${fig('Dm | G | C | A7', 'x2 v6 1 2 3 4 3 2', 'g3')}`,
        high: 'x4 v6 . . . | . . . | . . . | . . . | . . . | . . . | . . . | . x2 c5 e5 f5 g5 | x4 v7 a5 - f5 | b5 - g5 | e5 - x2 d5 c5 | x4 e5 - c#5',
        choir: 'x4 v4 a3+c4 - - | b3+d4 - - | a3+c4 - - | g3+c4 - - | c4+e4 - - | b3+d4 - - | g3+c4 - - | a3+c4 - - | v6 a3+f4 - - | b3+d4 - - | g3+c4 - - | g3+c#4 - -',
        low: fig(R.lake, 'x4 v6 0 - -', 'c3'), d: 'x2 . . r . r, .',
      },
    },
    G: {
      bars: 8, bpm: 126, key: 'e',
      parts: {
        lead: 'x2 v8 e5 - b5 - a5 g#5 f#5 g#5 | e5 - c#6 - b5 a5 g#5 a5 | f#5 - c#6 - b5 a5 g#5 a5 | d#5 - f#5 - b5 - a5 f#5 | v9 e5 - b5 - a5 g#5 f#5 g#5 | c#6 - - b5 a5 - e5 a5 | f#5 - a5 - d#5 - f#5 - | e5 - - - - - . .',
        horn: 'x4 v7 b3 - e4 - | c#4 - e4 - | a3 - c#4 - | b3 - d#4 - | g#4 - e4 - | a4 - e4 - | c#4 - b3 - | e4 - - .',
        harp: fig(R.guard, 'x2 v6 1 2 3 2 1 2 3 2', 'e3'),
        low: fig(R.guard, "x2 0 0, 1' 0, 0 0, 1' 0,", 'c3'),
        d: 'x2 [k h s h k k s h]*3 k h s h s s s s [k h s h k k s h]*3 k . s . b . . .',
      },
    },
    // A breath, and the door opens on D.
    V: { bars: 2, bpm: 72, key: 'd', parts: { flute: 'x4 v6 . . e5 - | x2 d5 - b4 - a4 - - .', air: 'x4 v5 b3+e4+g4 - - - | a3+d4+e4 - a3+c#4+e4 -', low: 'x4 v6 e3 - - - | a2 - - .', harp: 'x2 v5 e3 b3 e4 g4 b4 - . . | a3 d4 e4 a4 c#4 e4 a4 .' } },
    X: fin(false),
    Y: fin(true),
    // He is home.
    Z: { bars: 4, bpm: 72, bpmTo: 52, key: 'd', parts: { box: 'x2 v6 d5 - a4 - f#4 - . . | . . . . . . . . | v5 a4 - - g4 f#4 - - - | d4 - - - - - . .', choir: 'x4 v5 a3 - d3 - | - - g3 - | e3 - f#3 - | d3 - - .', air: 'x4 v5 f#3+a3+d4 - - - | f#3+b3+d4 - g3+b3+d4 - | g3+c#4+e4 - f#3+a3+d4 - | f#3+a3+d4 - - .', low: 'x4 v5 d3 - - - | b2 - g2 - | a2 - d3 - | d2 - - .' } },
  },
  form: { loop: ['H', 'W', 'L', 'G', 'V', 'X', 'Y', 'Z'] },
};

export const THEMES: Piece[] = [title, ending, credits];
