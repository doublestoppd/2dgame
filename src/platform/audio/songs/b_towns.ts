// Four settlements: Willowbrook (the old tune, grown up), Leafhollow, Stillwater, Stonehaven.
// A count in the tunes is an eighth ("x2" = two sixteenth steps) unless a line says otherwise.

import { pieceFromTrack, type Piece } from '../format';
import { fig, pads } from '../helpers';

// ------------------------------------------------------------- Willowbrook
// Its own trait: the walking square lead of old, and in the middle the village dog, who gets the whole band to stop.
const old = pieceFromTrack('town', 2);
const W = {
  I: 'F | F/A | Bb | C',
  A: 'F | Dm | Bb | C',
  A2: 'F | Dm | Gm C | F',
  B: 'Bb | F | Gm | C',
  B2: 'Bb | Am | Gm C | F',
  C: 'F | F/A | Bb | C | Dm | Gm | C | C7',
  D: 'Bb | Bbm | F/C | D | Gm | C7 | F | C7',
  T: 'Dm | Bb | Gm | C',
};

export const town: Piece = {
  ...old,
  role: 'town',
  v: 1.07,
  echo: { beats: 1, fb: 0.22, tone: 2200, wide: true },
  parts: {
    ...old.parts,
    b: { inst: 'chipbass', v: 0.9 },
    h: { ...old.parts.h!, pan: -0.5 },
    lute: { inst: 'lute', v: 0.95, pan: 0.1, echo: 0.2 },
    whistle: { inst: 'whistle', v: 0.62, pan: 0.45, echo: 0.3 },
    low: { inst: 'pluckbass', v: 0.75, shift: 12 },
    fill: { inst: 'lute', v: 1.2, pan: 0.48, echo: 0.2, layer: 'full' },
    air: { inst: 'pad', v: 0.95, layer: 'full' },
    leaves: { inst: 'drums', v: 1, pan: 0.25, layer: 'full' },
    blocks: { inst: 'drums', v: 1, pan: -0.45, layer: 'full' },
  },
  sections: {
    I: {
      bars: 4,
      parts: {
        lute: 'x2 v6 a4 - c5 - f5 - . . | . . . . e5 d5 c5 . | d5 - f5 - bb5 - . . | . . . . g5 e5 c5 .',
        h: `${fig(W.I, 'x2 . 1 3 1 . 1 3 1', 'e3')}`,
        low: fig(W.I, 'x2 0 - . . 0, - . .', 'bb2'),
        leaves: 'x2 v4>7/4 x . x, . x . x, . | x . x, . x . x, . | x . x, . x . x, . | x . x, . x x, x x',
      },
    },
    A: {
      ...old.sections.A!,
      parts: {
        ...old.sections.A!.parts,
        // The whistle speaks where the tune takes a breath.
        whistle: ['x2 . . . . . . . . | . . . . . . f5 a5 | bb5 - - - . . . . | . . . . . . e5 g5', 'x2 . . . . . . . . | . . . . . a5 c6 d6 | d6 - - - . . . . | . . . . . . g5 bb5', 'x2 v5 c6 - - - - - - . | . . . . . . f5 a5 | bb5 - - - . . . . | . . . . . c6 bb5 g5'],
        fill: fig(W.A, "x2 v6 . . 1+2+3' . . . 1+2+3' 2+3',", 'e3'),
        low: fig(W.A, "x2 0' . . 0', . . 0,, .", 'bb2'),
        leaves: 'x2 . . x . . . x x,%',
      },
    },
    A2: {
      ...old.sections.A2!,
      parts: {
        ...old.sections.A2!.parts,
        fill: ['x2 v5 . . . . . . . . | . . f4 a4 . . a4 c5 | . . . . . . . . | . . a4 c5 f5 c5 a4 .', 'x2 v5 . . . . . . . . | . . a4 f4 . . d5 a4 | . . . . . . . . | . . c5 a4 f4 a4 c5 .'],
        low: fig(W.A2, "x2 0' . . 0', 0' . 0,, .", 'bb2'),
        leaves: 'x2 . . x . . . x x,%',
        blocks: 'x2 . . . . . . . . | . . . w . q . . | . . . . . . . . | . . w . q . w w,',
      },
    },
    B: {
      ...old.sections.B!,
      parts: {
        ...old.sections.B!.parts,
        whistle: ['x2 v5 bb5 - - - d6 - - - | c6 - - - f5 - - - | d6 - - - bb5 - - - | g5 - - - c6 - . .', 'x2 v5 . . . . . . . . | . . f5 a5 c6 - - - | . . . . . . . . | . . . . . c6 bb5 g5'],
        air: pads(W.B, 16, 'f3', 'f4'),
        fill: fig(W.B, "x2 v6 . . 1+2+3' . . . 1+2+3' 2+3',", 'e3'),
        low: fig(W.B, "x2 0' . . 0', . . 0,, .", 'bb2'),
        leaves: 'x2 x, . x . x, . x x,%',
      },
    },
    B2: {
      ...old.sections.B2!,
      parts: {
        ...old.sections.B2!.parts,
        fill: [`${fig('Bb | Am | Gm C', "x2 v6 . . 1+2+3' . . . 1+2+3' .", 'e3')} | . . a4 c5 f5 - c5 a4`, 'x2 v5 bb3 . d4 . f4 . d4 . | a3 . c4 . e4 . c4 . | bb3 . d4 . c4 . e4 . | . . f4 a4 c5 a4 f4 .'],
        air: pads(W.B2, 16, 'f3', 'f4'),
        low: fig(W.B2, "x2 0' . . 0', 0' . 0,, .", 'bb2'),
        leaves: 'x2 x, . x . x, . x x,%',
      },
    },
    // Two barks, a jump, a tumble. Twice he is told off by the whistle.
    C: {
      bars: 8,
      parts: {
        lute: [
          "x2 v7 c5' c5', . f5 . d5 c5 a4 | . g4' a4 . c5 . a4' f4' | d5' d5', . bb5 . f5 d5 bb4 | . e4' g4 . c5 - . . | v8 c5' c5', . f5 . d5 c5 a4 | . bb4' d5 . g5 . f5' d5' | e5 . g5 e5 c5 . g4 . | bb4' bb4', . g4 . e4 c4 .",
          "x2 v7 c5' c5', . f5 . d5 c5 a4 | . a4' c5 . f5 . c5' a4' | d5' d5', . bb5 . f5 d5 bb4 | . g4' c5 . e5 - . . | v8 c5' c5', c5' f5 . d5 c5 a4 | . g4' bb4 . d5 . bb4' g4' | c5 . e5 c5 g4 . e4 . | bb4' bb4', . g4 . e4 c4 .",
        ],
        whistle: ['x2 v5 . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . . . c6 - | - - a5 - - - . . | . . . . . . . . | v6 g5 - - - e5 - - - | . . . . . . . .', 'x2 v5 . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . . . e5 g5 | a5 - - - f5 - . . | . . . . . . . . | v6 c6 - - - g5 - - - | . . . . . . . .'],
        low: fig(W.C, "x2 0' . . . 0, . . . | x2 0' . . 0' . . 0, .", 'bb2'),
        b: fig(W.C, 'x2 0 - . . . . . .', 'f2'),
        blocks: 'x2 w w, . . q . . . | . . w . . . q .',
        leaves: 'x2 . . . . x . . . | . . . . x . x, .',
      },
    },
    // The bridge again, with a cloud passing over it (B flat minor) and a step up into the sun (D major).
    D: {
      bars: 8,
      parts: {
        l: 'x2 d5 - . f5 bb5 - a5 - | c#5 - . f5 bb5 - g#5 - | c5 - . f5 a5 - g5 f5 | f#5 - - a5 d6 - c6 - | bb5 - a5 g5 d5 - g5 - | e5 - - g5 bb5 - g5 e5 | f5 - c5 a4 c5 - f5 - | g5 - e5 - c5 - - .',
        whistle: ['x2 v5 . . . . . . . . | f5 - - - - - - . | . . . . . . . . | a5 - - - f#5 - - - | g5 - - - bb5 - - - | c6 - - - e5 - - - | a5 - - - - - - . | . . . . . . c6 -', 'x2 v5 . . . . . . f5 - | f5 - - - c#5 - - . | . . . . . . c6 - | a5 - - - - - - . | d5 - - - g5 - - - | g5 - - - c6 - - - | c6 - - - a5 - - . | . . . . . . e5 g5'],
        h: fig(W.D, 'x2 . 1 3 1 . 2 3 2', 'e3'),
        b: fig(W.D, 'x2 0 - - 0 0 - 0 - | x2 0 - - 0 0 - - -', 'f2'),
        fill: fig(W.D, "x2 v6 . . 1+2+3' . . . 1+2+3' 2+3',", 'e3'),
        low: fig(W.D, "x2 0' . . 0', . . 0,, .", 'bb2'),
        air: pads(W.D, 16, 'f3', 'g4'),
        d: 'x2 [k . h h s . h .]*7 k . h . s . s .',
        leaves: 'x2 x, . x . x, . x x,%',
      },
      fills: { d: ['x2 k . h . s . s s', 'x2 k . s . k . s h', 'x1 k . . . h . . . s . s . s s, s .'] },
    },
    // Home again, and now two are singing.
    A3: {
      like: 'A', bars: 4,
      parts: {
        whistle: ['x2 v7 c6 - - - a5 - - - | f5 - - - - - d6 c6 | bb5 - - - d6 - - - | c6 - - - g5 - - .', 'x2 v7 c6 - - - a5 - - - | a5 - f5 - - - d6 c6 | bb5 - f5 - d6 - - - | c6 - bb5 - g5 - - .'],
        fill: fig(W.A, 'x1 v5 . . 1 . 3 . 4 . . . 5 . 4 . 3 .', 'f3'),
        air: pads(W.A, 16, 'f3', 'f4'),
      },
    },
    T: {
      bars: 4,
      parts: {
        l: ['x2 v6 a4 - f5 - - - e5 d5 | d5 - - - bb4 - - . | bb4 - g5 - - - f5 d5 | e5 - - - - - . .', 'x2 v6 a4 - f5 - - - g5 f5 | f5 - - - d5 - - . | bb4 - g5 - - - bb5 g5 | g5 - - - e5 - . .'],
        fill: fig(W.T, 'x2 . 1 3 4 . 3 4 5', 'f3'),
        b: fig(W.T, 'x2 0 - - - - - - .', 'f2'),
        air: pads(W.T, 16, 'f3', 'f4'),
        low: fig(W.T, "x2 0' . . . 0, . . .", 'bb2'),
        leaves: 'x2 x . x, . x . x, .',
        blocks: 'x2 . . . . . . . . | . . w . q . . . | . . . . . . . . | . . w w, q . q .',
      },
    },
  },
  form: { intro: ['I'], loop: ['A', 'A2', 'B', 'B2', 'C', 'D', 'A3', 'T'] },
  rest: { after: 2, gap: [8, 16] },
};

// -------------------------------------------------------------- Leafhollow
// A round dance, one step to the bar. Its first bar is Willowbrook's first bar (3 5 8 7 6), spun round.
// Trait: the turn in B, where the tune counts two against the dancers' three.
const L = {
  I: 'D | D | Em/D | A',
  A: 'D | Em | A/C# | D | Bm | G | Em | A',
  A2: 'D | Em | A/C# | D | Bm | G | D A | D',
  B: 'Bm | F#m | G | D/F# | Em | Bm | E | A',
  C: 'D | G | D/F# | A | D | G | E/G# | A7',
};
export const leafhollow: Piece = {
  id: 'town_leafhollow', role: 'town', metre: '3/4', bpm: 126, beat: 4, bar: 12, strong: [0], key: 'd', mode: 'major', v: 1.18,
  echo: { beats: 1.5, fb: 0.25, tone: 2400, wide: true },
  parts: {
    flute: { inst: 'flute', v: 1, pan: -0.1, echo: 0.3 },
    second: { inst: 'whistle', v: 0.55, pan: 0.32, echo: 0.3 },
    pizz: { inst: 'pizz', v: 0.72, pan: 0.5, echo: 0.12 },
    step: { inst: 'pizz', v: 1.05, pan: 0.5, echo: 0.12, layer: 'full' },
    bell: { inst: 'bell', v: 0.75, pan: -0.45, echo: 0.3 },
    bass: { inst: 'pluckbass', v: 0.85 },
    air: { inst: 'pad', v: 0.6 },
    hand: { inst: 'drums', v: 1.35, layer: 'full' },
    feet: { inst: 'drums', v: 0.9, pan: 0.4, layer: 'full' },
  },
  sections: {
    I: {
      bars: 4,
      parts: {
        pizz: fig(L.I, "x2 . . 2 3 2' 3", 'a3'),
        bass: fig(L.I, 'x2 0 - . . . .', 'e3'),
        bell: 'x2 v5 . . . . . . | . . . . . . | v6 a5 - - - - - | e5 - - - - -',
        hand: 'x2 v4>7/4 f . . . g, . | f . . . g, . | f . g, . g, . | f . g g, f g',
      },
    },
    A: {
      bars: 8,
      parts: {
        flute: ['x2 f#4 a4 d5 - c#5 b4 | g4 b4 e5 - d5 b4 | a4 - c#5 e5 - a4 | f#5 - - d5 - . | v8 f#5 - e5 d5 b4 d5 | g5 - f#5 d5 - b4 | v7 e5 - g5% b4 - e5 | c#5 - - a4 - .',
          'x2 f#4 a4 d5 - c#5% b4 | g4 b4 e5 - d5 b4 | a4 - c#5 e5 d5 c#5 | d5 - - a4 - . | v8 f#5 - e5% d5 b4 d5 | g5 - a5 g5 - d5 | v7 e5 - d5 b4 g4 b4 | c#5 - - e5 - .',
          'x2 f#4 a4 d5 - e5 d5 | b4 g4 e4 - g4 b4 | c#5 - e5 a5 - e5 | f#5 - d5 a4 - . | v8 d5 - f#5 b5 - f#5 | g5 - d5 b4 - d5 | v7 e5 - f#5 g5 e5 b4 | a4 - c#5 e5 - .'],
        pizz: [fig(L.A, "x2 . . 2+3 . 2+3, .", 'a3'), fig(L.A, "x2 . 2 . 3 . 2", 'a3'), fig(L.A, "x2 . . 2+3 . 3 2 | x2 . . 2+3 . 2+3, .", 'a3')],
        step: fig(L.A, 'x2 v6 1 3, 2, 3 2, 3,', 'a3'),
        bass: fig(L.A, 'x2 0 - - . . . | x2 0 - - . 1, .', 'e3'),
        hand: 'x2 f! . g, . g . | f . g, . g g,%',
        feet: 'x2 . . x . x, .',
      },
      fills: { hand: ['x2 f! g f g g, g', 'x2 f . f . g g'] },
    },
    A2: {
      bars: 8,
      parts: {
        flute: ['x2 f#4 a4 d5 - c#5 b4 | g4 b4 e5 - f#5 g5 | v8 a5 - - e5 - c#5 | d5 - f#5 a5 - . | v9 b5! - a5 f#5 - d5 | v8 g5 - f#5 e5 d5 b4 | v7 a4 - d5 c#5 - e5 | d5 - - - - .',
          'x2 f#4 a4 d5 - c#5 b4 | g4 b4 e5 - f#5 g5 | v8 a5 - g5 e5 - c#5 | d5 f#5 a5 - - . | v9 b5! - a5 f#5% - d5 | v8 g5 - f#5 e5 d5 b4 | v7 a4 - f#5 e5 - c#5 | d5 - - - - .'],
        bell: 'x2 v5 . . . . . . | . . . . . . | . . . . . . | . . . . . a5 | . . . . . . | . . . . . . | . . . . . . | . . a5 f#5 d5 .',
        step: fig(L.A2, "x2 . 2 3 2 3 2 | x2 . . 2+3 . 2+3, .", 'a3'),
        air: pads(L.A2, 12, 'f#3', 'g4'),
        bass: fig(L.A2, 'x2 0 - - . 1, . | x2 0 - - 0, - .', 'e3'),
        hand: 'x2 f! . g, . g . | f . g, f g g,%',
        feet: 'x2 . . x . x, x',
      },
      fills: { hand: ['x2 f! . g . f .', 'x2 f g g f . .'] },
    },
    B: {
      bars: 8, key: 'b', mode: 'minor',
      parts: {
        // Notes of four counts across bars of six.
        flute: ['x2 v6 d5 - - - c#5 - | - - a4 - - - | b4 - - - d5 - | - - a4 - - . | v7>9/3 g4 - b4 e5 - g5 | f#5 - d5 b4 - d5 | v8 g#5 - f#5 e5 - b4 | c#5 - e5 a5 - .',
          'x2 v6 f#5 - - - e5 - | - - c#5 - - - | d5 - - - b4 - | - - a4 - - . | v7>9/3 b4 - e5 g5 - b5 | f#5 - d5 b4 - d5 | v8 e5 - g#5 b5 - g#5 | a5 - e5 c#5 - .'],
        second: ['x2 v5 . . . . . . | . . . . . . | . . . . . . | . . . d5 f#5 a5 | . . . . . . | . . . . . . | . . . . . . | . . . . . .', 'x2 v5 . . . . . . | . . . . . . | . . . . . . | . . . a5 f#5 d5 | . . . . . . | . . . . . . | . . . . . . | . . . . . .'],
        step: fig(L.B, "x2 1 . 3 . 2 . | x2 . 3 . 2 . 3", 'f#3'),
        air: pads(L.B, 12, 'e3', 'f#4'),
        bass: fig(L.B, 'x2 0 - - - . . | x2 0 - - . . .', 'e3'),
        hand: 'x2 f . . . g . | . . f . . .',
        feet: 'x2 . x, . x, . x',
      },
      fills: { hand: ['x2 f g, f g, g g', 'x2 f . g f g g'] },
    },
    // Everyone stands still but the smallest bell, which has seen a dog.
    C: {
      bars: 8,
      parts: {
        bell: ["x2 v7 a4' a4' d5 b4 a4 f#4 | g4 - b4 d5 - . | a4' a4' d5 b4 a4 f#4 | e4 - a4 c#5 - . | v8 a5' a5' d6 b5 a5 f#5 | d5 - g5 b5 - . | b4' b4' e5 d5 b4 g#4 | a4 - - - - .",
          "x2 v7 a4' a4' d5 b4 a4 f#4 | b4 - g4 d5 - . | a4' a4' d5 b4 a4 f#4 | a4 - c#5 e5 - . | v8 a5' a5' d6 b5 a5 f#5 | g5 - d5 b4 - . | b4' b4' e5 d5 b4 g#4 | e4 - - - - ."],
        flute: 'x2 v4 . . . . . . | . . . . . . | . . . . . . | . . . . . . | f#4 - - a4 - - | b4 - - - - . | . . . . . . | v5>8/1 . . a4 b4 c#5 e5',
        pizz: fig(L.C, "x2 v5 . . 3' . . . | x2 v5 . . 2' . 3' .", 'a3'),
        bass: fig(L.C, "x2 0' . . . . . | x2 0' . . . 1', .", 'e3'),
        feet: 'x2 . . . . . . | . . . . w, .',
        hand: 'x2 . . . . . . | . . . . . . | . . . . . . | . . . . . . | f . . . . . | f . . . g, . | f . . . g . | f . g . g g',
      },
    },
    // The last round: up in the treetops, and the whistle goes the other way round the circle.
    A3: {
      like: 'A2', bars: 8,
      parts: {
        flute: 'x2 v8 f#5 a5 d6 - c#6 b5 | g5 b5 e5 - f#5 g5 | a5 - - e5 - c#5 | d5 - f#5 a5 - . | v9 b5! - a5 f#5 - d5 | g5 - b5 d6 - b5 | v8 a5 - f#5 e5% - c#5 | d5 - - - - .',
        second: ['x2 v6 d5 - - f#5 - - | e5 - - b4 - - | c#5 - - a5 - - | f#5 - - - - d5 | d5 - - b4 - - | b4 - - g5 - - | f#5 - - c#5 - - | a5 - f#5 d5 - .', 'x2 v6 a5 - - f#5 - - | e5 - - d5 - - | e5 - - c#5 - - | a5 - - f#5 - - | f#5 - - d5 - - | d5 - - g5 - - | d5 - - a4 - - | f#5 - a5 f#5 - .'],
        bell: 'x2 v6 d5 - - - - - | . . . . . . | a5 - - - - - | . . . . . . | d6 - - - - - | . . . . . . | a5 - - - - - | . . a5 a5 d6 .',
      },
    },
  },
  form: { intro: ['I'], loop: ['A', 'A2', 'B', 'A', 'C', 'A3'] },
  forms: { tail: { loop: ['Z'] } },
  rest: { after: 3, gap: [8, 16] },
};
leafhollow.sections.Z = {
  bars: 4,
  parts: {
    flute: 'x2 v5 f#4 a4 d5 - - - | - - - . . . | . . . . . . | . . . . . .',
    bell: 'x2 v5 . . . . . . | . . . a5 f#5 d5 | a4 - - - - - | . . . . . .',
    bass: 'x2 v5 d3 - - - - - | a2 - - - - - | d2 - - - - - | . . . . . .',
    pizz: "x2 v5 . . a3 . f#4 . | . . a3 . f#4 . | a3+d4+f#4 - . . . . | . . . . . .",
  },
};

// -------------------------------------------------------------- Stillwater
// The harbour: a squeeze-box that breathes in and out, a rope that creaks, the lake's motif as the tune.
const S = {
  I: 'Bb | Bb | Eb/Bb | Bb',
  A: 'Bb | Bb | Eb | Bb/D | Gm | Eb | Cm | F',
  A2: 'Bb | Bb/D | Eb | Bb | Gm | Cm | Eb F | Bb',
  B: 'Gm | Dm | Eb | Bb/D | Cm | Gm | Ab | F',
  C: 'Eb | F/Eb | Dm | Gm | Cm | Dm | Eb | F',
  T: 'Bb | Gm | Eb | F',
};
const squeeze = (ch: string): string => fig(ch, "x2 . . 2+3+4 . . 2+3, | x2 . 2+3, 2+3+4 . . 2+3,", 'c3');
export const stillwater: Piece = {
  id: 'town_stillwater', role: 'town', metre: '6/8', bpm: 58, beat: 6, bar: 12, key: 'bb', mode: 'major', v: 1.23,
  echo: { beats: 1, fb: 0.28, tone: 2000, wide: true },
  parts: {
    reed: { inst: 'reed', v: 0.95, pan: 0.08, echo: 0.25 },
    box: { inst: { of: 'reed', v: 0.05, a: 0.05, r: 0.12, prio: 1 }, v: 0.8, pan: -0.4, echo: 0.1 },
    whistle: { inst: 'whistle', v: 0.6, pan: 0.3, echo: 0.4 },
    harp: { inst: 'harp', v: 0.62, pan: 0.45, echo: 0.3 },
    waves: { inst: 'harp', v: 0.75, pan: 0.45, echo: 0.3, layer: 'full' },
    bass: { inst: 'bass', v: 0.8 },
    rope: { inst: 'drums', v: 0.5, pan: -0.4, echo: 0.2 },
    hand: { inst: 'drums', v: 1, layer: 'full' },
  },
  sections: {
    I: {
      bars: 4,
      parts: {
        harp: fig(S.I, 'x2 v5 1 3 4 5 4 3', 'bb2'),
        box: 'x2 v3>6/2 d4+f4 - - - - - | v6>3/2 d4+f4+bb4 - - - - . | v3>6/1 eb4+g4 - - - - - | d4+f4 - - - - .',
        bass: 'x2 v6 bb2 - - - - - | f2 - - - - - | bb2 - - - - - | f2 - - bb2 - .',
        rope: 'x2 . . . . . q, | . . . w, . . | . . . . . q, | . . w, . . .',
      },
    },
    A: {
      bars: 8,
      parts: {
        reed: ['x2 v7 bb3 - f4 c5 - bb4 | f4 - - - - . | g4 - bb4 d5 - c5 | bb4 - - f4 - . | v8 bb4 c5 d5 - - f5 | eb5 d5 bb4 - - g4 | v7 c5 - bb4 g4 - bb4 | a4 - - c5 - .',
          'x2 v7 bb3 - f4 c5% - bb4 | f4 - - - - . | g4 - bb4 d5 - eb5 | d5 - - bb4 - . | v8 bb4 c5 d5 - - f5/d5 | g5 f5 eb5 - - bb4 | v7 c5 - d5 eb5 - g4 | a4 - g4 f4 - .'],
        box: squeeze(S.A),
        harp: ['x2 v5 . . . . . . | . . . bb4 d5 f5 | . . . . . . | . . . f5 d5 bb4 | . . . . . . | . . . . . . | . . . . . . | . . . c4 f4 a4', 'x2 v5 . . . . . . | . . . f5 d5 bb4 | . . . . . . | . . . bb4 d5 f5 | . . . . . . | . . . . . . | . . . . . . | . . . a4 f4 c4'],
        bass: fig(S.A, 'x2 0 - - 1 - - | x2 0 - - 0, - 1,', 'c3'),
        rope: 'x2 . . . . . q, | . . . . w, .',
        hand: 'x2 b . . r . . | . . . r . r,',
      },
      fills: { hand: ['x2 b . . f, . f', 'x2 b . r r . f,'] },
    },
    A2: {
      bars: 8,
      parts: {
        whistle: ['x2 v7 bb4 - f5 c6 - bb5 | f5 - - d5 - . | g5 - f5 eb5% - g5 | f5 - d5 bb4 - . | v8 d5 - g5 bb5 - a5 | g5 - eb5 c5 - d5 | v7 eb5 - d5 c5 - a4 | bb4 - - - - .',
          'x2 v7 bb4 - f5 c6 - bb5 | f5 - - bb5 - . | g5 - f5 eb5 - g5 | f5 - x1 eb5 d5 x2 bb4 - . | v8 d5 - g5 bb5% - d6 | c6 - g5 eb5 - d5 | v7 eb5 - d5 c5 - f5 | d5 - - bb4 - .'],
        // The squeeze-box man joins in with a line of his own.
        reed: 'x2 v5 d4 - - - - - | f4 - - bb4 - . | bb4 - - g4 - - | . . . d4 - f4 | bb4 - - - - - | g4 - - - - - | g4 - - f4 - - | . . . d4 - bb3',
        box: squeeze(S.A2),
        waves: fig(S.A2, 'x1 v4 1 . 3 . 4 . 5 . 4 . 3 .', 'bb2'),
        bass: fig(S.A2, 'x2 0 - - 1 - 0,', 'c3'),
        rope: 'x2 . . q, . . . | . . . . w, .',
        hand: 'x2 b . r, r . . | b, . . r . r,',
      },
    },
    B: {
      bars: 8, key: 'g', mode: 'minor',
      parts: {
        reed: ['x2 v6 g4 - a4 bb4 - d5 | a4 - - f4 - . | v7 g4 - bb4 eb5 - g5 | f5 - - d5 - . | v8>9/1 eb5 - g5 c6 - bb5 | v8 bb5 - g5 d5 - . | v7 ab5 - eb5 c5 - eb5 | f5 - - c5 - .',
          'x2 v6 g4 - a4 bb4 - d5/bb4 | a4 - - f4 - . | v7 g4 - bb4 eb5 - g5 | bb5 - - f5 - . | v8>9/1 eb5 - g5 c6 - d6 | v8 d6 - bb5 g5 - . | v7 ab5 - eb5 c5 - ab4 | a4 - - c5 - .'],
        whistle: 'x2 v4 . . . . . . | . . . d5 - f5 | . . . . . . | . . . . . . | . . . . . . | . . . . . . | . . . . . . | . . . a5 g5 f5',
        box: fig(S.B, "x2 . 2+3 2+3, . 2+3 2+3,", 'c3'),
        waves: fig(S.B, 'x2 v5 1 3 5 4 5 3', 'bb2'),
        bass: fig(S.B, 'x2 0 - - - - 1 | x2 0 - - 1 - -', 'c3'),
        hand: 'x2 b . r r, . r | . . r r, . r',
        rope: 'x2 . . . . . . | . . . . . w,',
      },
      fills: { hand: ['x2 b . f, f . f'] },
    },
    // Slack water. The harp alone, and the ropes.
    C: {
      bars: 8,
      parts: {
        harp: ['x2 v6 eb4 bb4 f5 eb5 - bb4 | f4 c5 g5 f5 - c5 | d4 a4 e5 d5 - a4 | g4 - bb4 d5 - . | c4 g4 d5 c5 - g4 | d4 a4 f5 d5 - a4 | v7 eb4 bb4 f5 g5 - bb4 | f4 a4 c5 f5 a5 c6',
          'x2 v6 eb4 bb4 f5 eb5 - bb4 | f4 c5 g5 a5 - f5 | d4 a4 f5 e5 - a4 | g4 - d5 bb4 - . | c4 g4 d5 eb5 - g4 | d4 a4 f5 a5 - f5 | v7 eb4 bb4 g5 bb5 - g5 | f5 c5 a4 f4 c4 a3'],
        bass: 'x2 v5 eb3 - - - - - | eb3 - - - - . | d3 - - - - - | g2 - - - - . | c3 - - - - - | d3 - - - - . | eb3 - - - - - | f2 - - f2 - .',
        rope: 'x2 v6 . . . . . q, | . . . w, . . | . . . . . . | . . q, . w, . | . . . . . q, | . . . . . . | . . . w, . . | . . q, . w, .',
        box: 'x2 . . . . . . | . . . . . . | . . . . . . | . . . . . . | v2>5/2 eb4+g4 - - - - - | d4+f4 - - - - - | v5>2/2 g4+bb4 - - - - - | f4+a4 - - - - .',
      },
    },
    T: {
      bars: 4,
      parts: {
        whistle: ['x2 v5 . . . bb4 - f5 | c6 - bb5 f5 - . | . . . eb5 - bb5 | a5 - f5 c5 - .', 'x2 v5 . . . f5 - d5 | bb4 - - g5 - . | . . . g5 - eb5 | c5 - - f5 - .'],
        reed: 'x2 v5 d4 - - - - - | g4 - - d4 - . | bb3 - - eb4 - - | f4 - - a4 - .',
        box: squeeze(S.T),
        waves: fig(S.T, 'x2 v5 1 3 4 5 4 3', 'bb2'),
        bass: fig(S.T, 'x2 0 - - 1 - -', 'c3'),
        rope: 'x2 . . . . . q, | . . . . w, .',
        hand: 'x2 b . . r . . | . . . r . r,',
      },
    },
  },
  form: { intro: ['I'], loop: ['A', 'A2', 'B', 'C', 'T'] },
  rest: { after: 2, gap: [10, 20] },
};

// -------------------------------------------------------------- Stonehaven
// Masons' town. Everything is built on the hammer: long, short, short, long (j . . j . j . .).
const H = {
  I: 'G | G | F/G | G',
  A: 'G | Em | F | C | G | Bb | F | G',
  B: 'C | G/B | Am | G | C | Dm | F | D',
  C: 'G | F/G | Eb/G | F/G | G | C/G | Eb | F',
  T: 'C | F | Bb | Dsus4',
};
export const stonehaven: Piece = {
  id: 'town_stonehaven', role: 'town', metre: '4/4', bpm: 84, beat: 4, bar: 16, key: 'g', mode: 'mixolydian', v: 1.25,
  echo: { beats: 0.75, fb: 0.28, tone: 2000, wide: true },
  parts: {
    horn: { inst: { of: 'brass', cut: 500, cutTo: 1700 }, v: 1.05, echo: 0.25 },
    horn2: { inst: { of: 'brass', cut: 450, cutTo: 1300 }, v: 0.6, pan: -0.42, echo: 0.2 },
    lute: { inst: 'lute', v: 0.85, pan: 0.25, echo: 0.2 },
    strum: { inst: 'lute', v: 0.65, pan: 0.52, layer: 'full' },
    organ: { inst: 'organ', v: 0.42, pan: -0.35 },
    bass: { inst: 'bass', v: 0.85 },
    hammer: { inst: 'drums', v: 0.62, pan: -0.32, echo: 0.25 },
    kit: { inst: 'drums', v: 1, layer: 'full' },
  },
  sections: {
    I: {
      bars: 4,
      parts: {
        hammer: 'x2 j! . . j, . j . . | j! . . j, . j . .',
        kit: 'x2 . . . . . . . . | . . . . . . . . | b . . . b, . . . | b . . b, . b . f',
        strum: `x2 . . . . . . . . | . . . . . . . . | ${fig('F/G | G', "x2 . . 1+2+3 . . . 1+2+3 .", 'd3')}`,
        bass: 'x2 v6 g2 - - - - - - - | g2 - - - - - - . | g2 - - - - - - - | g2 - - - d2 - . .',
      },
    },
    A: {
      bars: 8,
      parts: {
        // The hero's motif, laid as square as a wall.
        horn: ['x2 v7 g4 - d4 - b3 d4 g4 a4 | b4 - - a4 g4 - e4 - | f4 g4 a4 - c5 - - a4 | g4 - - f4 e4 - - . | v8 g4 - d4 - b3 d4 g4 a4 | bb4 - - c5 d5 - c5 bb4 | v7 c5 - a4 g4 f4 - g4 a4 | g4 - - - - - . .',
          'x2 v7 g4 - d4 - b3 d4 g4 a4 | b4 - - d5 b4 - g4 - | a4 - g4 f4 c5 - c5 d5 | e5 - - - c5 - - . | v8 g4 - d4 - b3 d4 g4 b4 | d5 - - c5 bb4 - a4 g4 | v7 a4 - c5 - f4 - g4 a4 | g4 - - - - - . .'],
        lute: 'x2 v6 . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . . . x1 g4 a4 c5 d5 | x2 e5 . . . . . . . | . . . . . . . . | . . . . . . . . | . . x1 d5 c5 b4 a4 x2 g4 b4 d4 .',
        organ: pads(H.A, 16, 'g3', 'g4').replace(/^/, 'v5 '),
        strum: fig(H.A, "x2 . . 1+2+3 . . 2+3' 1+2+3, .", 'd3'),
        bass: fig(H.A, "x2 0 - - 0 . 1 0 - | x2 0 - - 0 . 0' 1 -", 'c3'),
        hammer: 'x2 j! . . j, . j . .',
        kit: 'x2 b . . . f . . f, | b . b, . f . . .',
      },
      fills: { kit: ['x2 b . b . f f, f f', 'x2 b . . f b . f f'] },
    },
    // The lute sits on the wall and lets its legs dangle.
    B: {
      bars: 8, key: 'c', mode: 'major',
      parts: {
        lute: ['x2 v7 e5 - g5 e5 c5 - d5 e5 | d5 - b4 - g4 - b4 d5 | c5 - e5 c5 a4 - b4 c5 | b4 - - - d5 - . . | v8 e5 - g5 - c6 - b5 a5 | a5 - f5 - d5 - f5 a5 | c6 - a5 - f5 - e5 c5 | d5 - - - a4 - . .',
          'x2 v7 e5 x1 f5 e5 x2 c5 - g4 - c5 e5 | d5 - g5 - b4 - d5 b4 | c5 x1 d5 c5 x2 a4 - e4 - a4 c5 | b4 - - - g4 - . . | v8 e5 - g5 - c6 x1 d6 c6 x2 b5 g5 | a5 - f5 - d5 - f5 a5 | c6 - x1 a5 g5 f5 e5 x2 f5 - a5 c5 | d5 - - - f#5 - . .'],
        horn: 'x2 v5 . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . . . d4 - | e4 - - - - - - - | f4 - - - d4 - - - | f4 - - - c4 - - - | v7 d4 - - - f#4 - a4 -',
        organ: pads(H.B, 16, 'g3', 'g4'),
        strum: fig(H.B, "x2 . 1+2+3 . 2+3, . 1+2+3 . 2+3,", 'd3'),
        bass: fig(H.B, 'x2 0 - - . 1 - - . | x2 0 - - . 0 - 1 .', 'c3'),
        hammer: 'x2 . . . . j, . . . | . . . . j, . j, .',
        kit: 'x2 b . x x, f . x x, | b . x x, f . x f,',
      },
      fills: { kit: ['x2 b f, f f b f f f', 'x1 b . . . f . f, . f . f f, f . f .'] },
    },
    // Down in the quarry: hammers near and far, one horn calling against the rock.
    C: {
      bars: 8,
      parts: {
        hammer: 'x2 j! . . j, . j . . | . . . . j, . . j,, | j! . . j, . j . . | . j, . . j, . . .'.replace(/,,/g, ','),
        horn: ['x2 v6 d5 - - - - - . . | . . . . . . . . | bb4 - - - c5 - - . | . . . . . . . . | v7 d5 - - - - - . . | . . . . e5 - g5 - | g5 - - - eb5 - - - | f5 - - - c5 - . .',
          'x2 v6 g4 - - - d5 - . . | . . . . . . . . | eb5 - - - bb4 - - . | . . . . . . . . | v7 g4 - - - d5 - . . | . . . . c5 - e5 - | g5 - - - bb4 - - - | a4 - - - c5 - . .'],
        horn2: 'x2 v4 . . . . . . . . | . . c5 - - - . . | . . . . . . . . | . . a4 - c5 - . . | . . . . . . . . | c5 - - - . . . . | eb4 - - - g4 - - - | a4 - - - f4 - . .',
        bass: 'x2 v7 g2 - - - . . g2, . | g2 - - - . . d2, . | g2 - - - . . g2, . | g2 - - - . . d2, . | g2 - - - . . g2, . | g2 - - - . . . . | eb3 - - - - - bb2 - | f2 - - - f2 - f2 -',
        strum: `x2 . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . . . . . | ${fig('Eb | F', 'x2 1+2+3 . . 2+3, 1+2+3 . 2+3, .', 'd3')}`,
        kit: 'x2 . . . . . . . . | . . . . . . . . | b, . . . . . . . | . . . . . . . . | b . . . . . . . | b . . . f, . . . | b . b, . f . f, . | b . f f, f f f f',
      },
    },
    // The wall is finished: two horns, and the lute running along the top.
    A3: {
      like: 'A', bars: 8,
      parts: {
        horn: 'x2 v8 g4 - d4 - b3 d4 g4 a4 | b4 - - d5 e5 - b4 - | c5 - a4 - f4 - a4 c5 | e5 - - - g5 - - . | v9 g4 - d4 - b4 d5 g5 a5 | bb5 - - a5 f5 - d5 - | v8 c5 - a4 - f4 - a4 c5 | b4 - - - - - . .',
        horn2: 'x2 v6 b3 - - - d4 - - - | e4 - - - g4 - - e4 | f4 - - - a4 - g4 f4 | e4 - g4 - g4 - - . | v7 g4 - - - g4 a4 b4 - | d5 - - - d5 c5 bb4 - | a4 - - g4 f4 - - e4 | d4 - - - - - . .',
        lute: ['x1 v5 . . . . . . . . d5 . b4 . g4 . . . | . . . . . . . . . . . . g4 a4 b4 d5 | x2 . . . . . . . . | . . . . x1 e5 g5 e5 c5 g4 . . . | x2 . . . . . . . . | . . . . . . . . | . . . . . . . . | . . x1 g4 a4 b4 c5 d5 e5 g5 b5 x2 g5 .', 'x2 v5 . . . . . . b4 d5 | . . . . . . . . | . . . . . . . . | . . . . x1 c5 e5 g5 e5 c5 . . . | x2 . . . . . . . . | . . . . . . . . | . . . . . . . . | . . x1 d5 b4 g4 b4 d5 g5 b5 g5 x2 d5 .'],
        kit: 'x2 b . x f, f . x f, | b . b, x f . x .',
      },
    },
    T: {
      bars: 4, key: 'c', mode: 'mixolydian',
      parts: {
        horn: ['x2 v6 c5 - g4 - e4 - g4 - | a4 - - - f4 - . . | f4 - bb4 - d5 - bb4 - | a4 - - - g4 - . .', 'x2 v6 e5 - c5 - g4 - c5 - | c5 - - - a4 - . . | d5 - bb4 - f4 - bb4 - | a4 - - - d5 - . .'],
        organ: pads(H.T, 16, 'g3', 'g4'),
        lute: 'x2 v5 . . . . . . . . | . . . . c5 a4 f4 . | . . . . . . . . | . . . . d4 g4 a4 .',
        bass: fig(H.T, 'x2 0 - - 0 - - 1 -', 'c3'),
        hammer: 'x2 j . . j, . j . .',
        kit: 'x2 b . . . f, . . . | b . . . f, . f, .',
      },
    },
  },
  form: { intro: ['I'], loop: ['A', 'B', 'C', 'A3', 'T'] },
  rest: { after: 2, gap: [8, 16] },
};

export const TOWNS_SOUTH: Piece[] = [town, leafhollow, stillwater, stonehaven];
