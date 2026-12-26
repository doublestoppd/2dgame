// Indoors: the hero's house, and the one tune of all shops and inns. Then the two screens of play: fishing, toys.
// A count is an eighth ("x2" = two sixteenth steps) unless a line says otherwise.

import type { Piece } from '../format';
import { fig, pads } from '../helpers';

// -------------------------------------------------------------------- Home
// Willowbrook's tune half asleep, in three. Trait: in the middle the box dreams Willowbrook's bridge at half speed;
// once keepsakes stand on the shelf (p2) it leaves that place to the lullaby of the other side (p4: with an echo).
const H = {
  A: 'F | Dm | Bb | C | F/A | Bb | C | F',
  B: 'Bb | F/A | Gm | C | Am | Dm | Gm . C | F',
  C: 'Bb | F/A | Dm | F | Bb | Gm . Bb | C | C7',
  Z: 'Bb | F/A | Gm . C | F',
};
export const home: Piece = {
  id: 'home', role: 'moment', metre: '3/4', bpm: 72, beat: 4, bar: 12, key: 'f', mode: 'major', v: 1.5,
  echo: { beats: 1, fb: 0.28, tone: 2200, wide: true },
  parts: {
    box: { inst: 'musicbox', v: 0.95, pan: 0.16, echo: 0.3 },
    lute: { inst: 'lute', v: 0.62, pan: -0.38, echo: 0.15 },
    low: { inst: 'bass', v: 0.55 },
    air: { inst: 'pad', v: 0.7 },
    dream: { inst: 'musicbox', v: 0.95, pan: 0.1, echo: 0.3, layer: '!p2' },
    crumbs: { inst: 'musicbox', v: 0.8, pan: 0.3, echo: 0.35, layer: 'p2' },
    veil: { inst: 'choir', v: 0.8, pan: 0.2, echo: 0.35, layer: 'p2' },
    veil2: { inst: 'glass', v: 0.32, pan: 0.35, echo: 0.4, layer: 'p4' },
  },
  sections: {
    A: {
      bars: 8,
      parts: {
        box: ['x2 v7 a4 - c5 - f5 - | e5 - d5 a4 - . | d5 - f5 - bb5 - | a5 - g5 e5 - . | a4 - c5 - f5 - | g5 - f5 d5 - bb4 | c5 - e5 - g5 e5 | f5 - - - - .',
          'x2 v7 a4 - c5 - f5 - | e5 - d5 f5 - . | d5 - f5 - bb5 - | c6 - bb5 g5 - . | a5 - f5 - c5 - | d5 - f5 g5 - f5 | e5 - g4 - c5 e5 | f5 - c5 a4 - .',
          'x2 v6 . . c5 - f5 - | e5 d5 a4 - - . | . . f5 - bb5 - | g5 - e5 - - . | . . c5 - f5 a5 | g5 - f5 d5 - . | . . e5 - c5 g4 | a4 - - - - .'],
        lute: [fig(H.A, 'x2 v5 1 . 3 . 5 . | x2 1 . 3 . 4 .', 'f3'), fig(H.A, 'x2 v5 1 . 3 5 4 . | x2 1 . 3 4 3 .', 'f3')],
        low: fig(H.A, 'x4 v5 0 - -', 'c3'),
      },
    },
    B: {
      bars: 8,
      parts: {
        lute: ['x2 v7 d5 - - f5 - d5 | c5 - - bb4 a4 . | bb4 - a4 g4 - bb4 | c5 - d5 e5 - . | v8 c5 - d5 e5 - a5 | f5 - - d5 - a4 | v7 bb4 - a4 g4 - e4 | f4 - - - - .',
          'x2 v7 f5 - - d5 - bb4 | a4 - - bb4 c5 . | d5 - c5 bb4 - g4 | e4 - - f4 g4 c5 | v8 e5 - d5 c5 - e5 | a5 - - f5 - d5 | v7 d5 - bb4 g4 - c5 | c5 - - a4 - .'],
        box: ['x2 v4 . . . . . . | . . . . f5 a5 | . . . . . . | . . . . g5 e5 | . . . . . . | . . . . a5 f5 | . . . . . . | . . c5 f5 a5 .', 'x2 v4 . . . . . . | . . . . a5 f5 | . . . . . . | . . . . e5 c5 | . . . . . . | . . . . f5 d5 | . . . . . . | . . a5 f5 c5 .'],
        air: pads(H.B, 12, 'f3', 'g4'),
        low: fig(H.B, 'x4 v5 0 - -', 'c3'),
        // The lullaby's first note is only an upbeat; the weight falls on the second.
        veil: 'x4 . . . | . . . | . . . | . . . | . . . | . . . | . . . | . . v5 c4',
      },
    },
    // Somebody else's cradle.
    C: {
      bars: 8,
      parts: {
        veil: 'x4 v7 d4 - c4 | a3 - g3 | a3 - - | f3 - - | v6 f4 - d4 | bb3 - - | v5 c4 - - | c4 - .',
        veil2: 'x4 v4 . . . | d5 - c5 | a4 - g4 | . . c5 | d5 - - | . . . | g4 - - | . . .',
        dream: ['x2 v7 d5 - - f5 bb5 - | a5 - - - g5 f5 | f5 - - d5 a5 - | g5 - f5 c5 - . | v8 d5 - - f5 d6 - | bb5 - a5 g5 f5 - | v7 e5 - - g5 e5 - | d5 - - - c5 .',
          'x2 v7 d5 - - f5 bb5 - | c6 - - - bb5 a5 | f5 - - d5 a5 - | c5 - d5 f5 - . | v8 bb4 - - d5 bb5 - | d6 - bb5 a5 g5 f5 | v7 g5 - - e5 c5 - | bb4 - - - g4 .'],
        crumbs: ['x2 v5 . . . . . . | . . a4 c5 f5 . | . . . . . . | . . . . c5 a4 | . . . . f5 d5 | bb4 - . . . . | . . g4 c5 e5 - | . . bb4 - g4 .', 'x2 v5 . . . . . . | . . f5 c5 a4 . | . . . . . . | . . . . a4 c5 | . . . . bb4 d5 | f5 - . . . . | . . e5 c5 g4 - | . . e4 - g4 .'],
        lute: fig(H.C, 'x2 v5 1 . 3 . 4 .', 'f3'),
        low: fig(H.C, 'x4 v4 0 - -', 'c3', 3),
      },
    },
    Z: {
      bars: 4,
      parts: {
        box: 'x2 v5 d5 - f5 - bb4 - | c5 - a4 - - . | g4 - bb4 - e4 - | f4 - - - - .',
        lute: 'x2 v4 bb3 . f4 . d4 . | a3 . f4 . c4 . | g3 . d4 . c4 . | f3 - - - - .',
        low: 'x4 v4 bb2 - - | a2 - - | g2 - c3 | f2 - -',
      },
    },
  },
  form: { loop: ['A', 'B', 'C'] },
  forms: { tail: { loop: ['Z'] } },
  rest: { after: 2, gap: [10, 22] },
};

// --------------------------------------------------- Shops and inns, one tune
// Trait: the bass is the best player in the room and never stops walking; the organ only keeps it company.
const K = {
  A: 'C | A7 | Dm7 | G7 | C/E | Dm7 | F | C',
  B: 'F | Fm | C/E | A7 | Dm7 | G7 | Em7 A7 | Dm7 G7',
};
export const cosy: Piece = {
  id: 'cosy', role: 'moment', metre: '4/4 swung', bpm: 86, beat: 4, bar: 16, swing: 0.33, key: 'c', mode: 'major', v: 1.15,
  echo: { beats: 0.75, fb: 0.15, tone: 1800 },
  parts: {
    organ: { inst: 'organ', v: 0.95, pan: 0.3, echo: 0.15 },
    reed: { inst: { of: 'reed', cut: 1500 }, v: 0.68, pan: -0.3, echo: 0.2 },
    pizz: { inst: 'pizz', v: 0.5, pan: -0.55 },
    bass: { inst: 'pluckbass', v: 0.95 },
    brush: { inst: 'drums', v: 0.55, pan: -0.15 },
  },
  sections: {
    A: {
      bars: 8,
      parts: {
        organ: ['x2 v6 e4 - g4 - a4 g4 . . | c#5 - a4 g4 e4 - - . | f4 - a4 - c5 a4 . . | b4 - g4 f4 d4 - - . | g4 - c5 - d5 c5 . . | a4 - f4 e4 c4 - f4 . | f4 - a4 c5 a4 - g4 f4 | e4 - d4 - c4 - . .',
          'x2 v6 e4 - g4 - a4 g4 . . | c#5 - e5 c#5 a4 - - . | f4 - a4 - c5 a4 . . | d5 - b4 g4 f4 - - . | g4 - c5 - d5 c5 . . | c5 - a4 - f4 - a4 c5 | a4 - g4 f4 c4 - f4 a4 | g4 - - - e4 - . .',
          'x2 v6 . . e4 g4 a4 - g4 . | . . a4 c#5 g4 - e4 . | . . f4 a4 c5 - a4 . | . . g4 b4 f4 - d4 . | . . g4 c5 e5 - c5 . | . . f4 a4 c5 - a4 . | a4 - - g4 f4 - d4 - | e4 - - - - . . .'],
        reed: ['x2 v5 . . . . . . c4 e4 | . . . . . . . . | . . . . . . f4 e4 | . . . . . . . . | . . . . . . e4 g4 | . . . . . . . . | . . . . . . . . | . . e4 g4 a4 g4 e4 .', 'x2 v5 . . . . . . g4 e4 | . . . . . . . . | . . . . . . d4 f4 | . . . . . . . . | . . . . . . g4 e4 | . . . . . . . . | . . . . . . . . | . . g4 e4 d4 c4 g3 .'],
        pizz: fig(K.A, "x2 . . 2+3 . . . 2+3, . | x2 . . . 2+3 . . 2+3, .", 'f3'),
        bass: ['x2 c3 - e3 - g3 - e3 - | a2 - c#3 - e3 - g3 - | d3 - f3 - a3 - f3 - | g2 - b2 - d3 - f3 - | e3 - g3 - c3 - e3 - | d3 - f3 - a3 - d3 - | f3 - c3 - a2 - f2 - | c3 - g2 - c3 - e3 -', 'x2 c3 - g2 - a2 - b2 - | a2 - e3 - c#3 - a2 - | d3 - a2 - c3 - f3 - | g2 - d3 - b2 - g2 - | e3 - c3 - e3 - g3 - | d3 - a2 - c3 - a2 - | f3 - a3 - c3 - a2 - | c3 - e3 - g3 - e3 -'],
        brush: 'x2 r . r, r r! . r, r',
      },
      fills: { brush: ['x2 r . r, r r! . r r', 'x2 r . r, r z, . r, z'] },
    },
    B: {
      bars: 8,
      parts: {
        reed: ['x2 v6 a4 - - c5 - - a4 g4 | ab4 - f4 - c4 - - . | g4 - e4 - c4 - e4 g4 | e4 - - - - - . . | v7 a4 - - f4 - e4 d4 - | f4 - - d4 - - b3 - | v6 e4 - - g4 - f4 e4 c#4 | d4 - - - b3 - - .',
          'x2 v6 c5 - - a4 - - f4 a4 | c5 - ab4 - f4 - - . | e4 - g4 - c5 - g4 e4 | g4 - - - - - . . | v7 f4 - - a4 - - g4 f4 | f4 - - g4 - - b4 - | b4 - - g4 - a4 g4 e4 | f4 - - - g4 - - .'],
        organ: 'x1 v4 a3+c4+f4 - - - - - - - - - - - . . . . | ab3+c4+f4 - - - - - - - - - - - . . . . | g3+c4+e4 - - - - - - - - - - - . . . . | g3+c#4+e4 - - - - - - - - - - - . . . . | a3+c4+f4 - - - - - - - - - - - . . . . | b3+d4+f4 - - - - - - - - - - - . . . . | b3+d4+g4 - - - - - . . c#4+e4+g4 - - - - - . . | c4+f4+a4 - - - - - . . b3+d4+f4 - - - - - . .',
        pizz: fig(K.B, "x2 1 . 2 . 3 . 2 . | x2 1 . 3 . 2 . 3 .", 'f3'),
        bass: 'x2 f3 - c3 - a2 - c3 - | f3 - c3 - ab2 - f2 - | e3 - g3 - c3 - g2 - | a2 - c#3 - e3 - c#3 - | d3 - a2 - d3 - f3 - | g2 - b2 - d3 - b2 - | e3 - b2 - a2 - c#3 - | d3 - a2 - g2 - d3 -',
        brush: 'x2 r . z, r r! . z, r,',
      },
    },
    // Everybody stops to listen to the bass. The organ says yes twice.
    C: {
      bars: 8,
      parts: {
        bass: ['x2 v8 c3 . g3 a3 . g3 e3 d3 | c3 - . g2 a2 c3 - . | f3 . c4 d4 . c4 a3 g3 | f3 - . c3 d3 f3 - . | e3 - d3 c3 . g3 a3 b3 | c#4 - b3 a3 g3 - e3 . | d3 . f3 a3 c4 - a3 f3 | g3 - f3 d3 b2 - g2 .',
          'x2 v8 c3 - e3 d3 . c3 a2 g2 | a2 - . c3 d3 e3 - . | f3 - a3 g3 . f3 d3 c3 | d3 - . f3 g3 a3 - . | g3 - e3 c3 . d3 e3 g3 | a3 - g3 e3 c#3 - a2 . | d3 . a3 . f3 - d3 c3 | b2 - d3 f3 g3 - . .'],
        organ: 'x2 v5 . . . . . . . . | . . . . . e4+g4 c4+e4 . | . . . . . . . . | . . . . . f4+a4 c4+f4 . | . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . . . b3+f4 .',
        brush: 'x2 r . r, r r! . r, r | r . r, r r! . r, r | r . r, r r! . r, r | r . r, r z . r z,',
      },
    },
  },
  form: { loop: ['A', 'B', 'A', 'C'] },
  rest: { after: 4, gap: [6, 14] },
};

// ----------------------------------------------------------------- Fishing
// Trait: it dozes. A marimba rocks on two chords and the whistle forgets what it was going to say - until the bite
// (danger), when drums, a rising figure and the dog all want to help.
const P = {
  A: 'C | F/C | C | G/D | Am | Em | F | G',
  D: 'Am | Em | F | C | Am | Em | Dm | G',
  B: 'F | C/E | Dm | Am | Bb | F/A | G | G7',
  C: 'C | F/C | C | F/C',
};
const NERVES = "x1 1 1, 2 1, 3 2, 4 3, 5 4, 5 6";
export const fishing: Piece = {
  id: 'fishing', role: 'moment', metre: '6/8', bpm: 100, beat: 6, bar: 12, key: 'c', mode: 'major', v: 1,
  echo: { beats: 1, fb: 0.24, tone: 2200, wide: true },
  parts: {
    mar: { inst: 'marimba', v: 0.72, pan: -0.42, echo: 0.2 },
    whistle: { inst: 'whistle', v: 0.95, pan: 0.12, echo: 0.3 },
    lute: { inst: 'lute', v: 0.5, pan: 0.5, echo: 0.15 },
    tune: { inst: 'lute', v: 1, pan: 0.05, echo: 0.2 },
    bass: { inst: 'pluckbass', v: 0.85 },
    brush: { inst: 'drums', v: 0.5, pan: 0.2 },
    dog: { inst: 'chiplead', v: 0.55, pan: -0.1, echo: 0.15, layer: 'danger' },
    rise: { inst: 'pizz', v: 0.8, pan: 0.3, layer: 'danger' },
    reel: { inst: 'drums', v: 0.9, layer: 'danger' },
  },
  sections: {
    A: {
      bars: 8,
      parts: {
        // It nods off on the last long note, every time.
        whistle: ['x2 v7 e5 - d5 g4 - a4 | c5 - - - a4 . | e5 - f5 g5 - e5 | d5 - - - - . | v8 c5 - d5 e5 - a5 | g5 - - e5 d5 . | v7 c5 - a4 c5 - f5 | d5 - - - - -',
          'x2 v7 e5 - d5 g4 - a4 | c5 - - - d5% . | e5 - d5 c5 - d5 | b4 - - - - . | v8 c5 - d5 e5 - a5 | b5 - a5 g5 - . | v7 a5 - g5 f5 - e5 | d5 - - - - -',
          'x2 v6 . . d5 g4 - a4 | c5 - - - - . | . . f5 g5 - a5 | g5 - - d5 - . | v7 . . d5 e5 - g5 | a5 - g5 e5 - . | f5 - e5 d5 - c5 | d5 - - - - -'],
        mar: [fig(P.A, "x2 v5 1 . 3 4 . 3 | x2 v5 1 . 3 5 . 3", 'e3'), fig(P.A, "x2 v5 1 . 3 4 3 . | x2 v5 1 3 . 5 . 3", 'e3')],
        lute: fig(P.A, 'x2 v5 . . 2+3 . . 2+3,', 'e3'),
        bass: fig(P.A, 'x2 0 - . . . 1, | x2 0 - . 0, - .', 'c3'),
        brush: 'x2 . . . r . r, | r, . . r . .',
        dog: ["x2 v7 . . . . . . | . . . . . . | g4' g4' c5 a4 g4 e4 | . . . . . . | . . . . . . | . . . . . . | c5' c5' f5 d5 c5 a4 | . . . . . .", "x2 v7 g4' g4' c5 a4 g4 e4 | . . . . . . | . . . . . . | . . . . . . | a4' a4' c5 b4 a4 e4 | . . . . . . | . . . . . . | g4' g4' d5 b4 g4 d4"],
        rise: fig(P.A, NERVES, 'c4'),
        reel: 'x2 k h h s h k | k h h s h s',
      },
    },
    B: {
      bars: 8,
      parts: {
        // Here the long note leans across the middle of the bar.
        whistle: ['x2 v6 a4 c5 - - - d5 | e5 - - - - . | d5 f5 - - - e5 | c5 - - - - . | v7 d5 f5 - - - g5 | a5 - - g5 f5 . | v8 d5 g5 - - b5 c6 | v7 b5 - - - g5 .',
          'x2 v6 f5 a5 - - - g5 | e5 - - - - . | f5 d5 - - - e5 | c5 - - - - . | v7 bb4 d5 - - - f5 | a5 - - f5 c5 . | v8 b4 d5 - - g5 c6 | v7 b5 - a5 g5 d5 .'],
        mar: fig(P.B, 'x2 v5 1 3 4 5 4 3', 'e3'),
        lute: 'x2 v4 . . . . . . | . . . g4 e4 c4 | . . . . . . | . . . a4 e4 c4 | . . . . . . | . . . . . . | . . g4 b4 d5 g5 | . . f5 d5 b4 g4',
        bass: fig(P.B, 'x2 0 - - - - . | x2 0 - - . 1, .', 'c3'),
        brush: 'x2 r, . . . . . | . . . r, . .',
        dog: "x2 v7 . . . . . . | g4' g4' c5 a4 g4 e4 | . . . . . . | . . . . . . | . . . . . . | c5' c5' f5 d5 c5 a4 | . . . . . . | . . . . . .",
        rise: fig(P.B, NERVES, 'e3'),
        reel: 'x2 k h h s h k | k h s s h s',
      },
    },
    // The float is still.
    C: {
      bars: 4,
      parts: {
        mar: ['x2 v5 c4 . g4 e5 . g4 | c4 . a4 f5 . . | c4 . g4 e5 . c5 | c4 . a4 . . .', 'x2 v5 c4 . g4 c5 . g4 | c4 . f4 a4 . . | c4 . e4 g4 . c5 | c4 . f4 . . .'],
        whistle: ['x2 v4 . . . . . . | . . . . . . | . . . . . g5 | a5 - - f5 - .', 'x2 v4 . . . . . . | . . . . a5 g5 | e5 - - - - . | . . . . . .'],
        bass: 'x2 v5 c3 - - - - - | - - - . . . | c3 - - - - - | - - - . g2 .',
        brush: 'x2 . . . . . . | . . . . r, .',
        dog: "x2 v7 g4' g4' c5 a4 g4 e4 | . . . . . . | g4' g4' c5 a4 g4 e4 | . . . . . .",
        rise: fig(P.C, NERVES, 'c4'),
        reel: 'x2 k h h s h k | k h s s s s',
      },
    },
    // What goes on under the boat. The lute hums it; the whistle is asleep.
    D: {
      bars: 8, key: 'a', mode: 'minor',
      parts: {
        tune: ['x2 v7 a4 - b4 c5 - b4 | g4 - - e4 - . | a4 - b4 c5 - e5 | d5 - c5 g4 - . | v8 a4 b4 c5 - - d5 | e5 - - b4 - . | v7 d5 - c5 a4 - f4 | g4 - - - - .',
          'x2 v7 a4 - b4 c5 - d5 | e5 - - d5 b4 . | c5 - b4 a4 - f4 | g4 - - - - . | v8 a4 b4 c5 - - e5 | g5 - f#5 e5 - . | v7 f5 - e5 d5 - a4 | b4 - - - - .'],
        mar: fig(P.D, 'x2 v5 . 3 . 4 . 3', 'e3'),
        bass: fig(P.D, 'x2 0 - - - - . | x2 0 - - 1, - .', 'c3'),
        brush: 'x2 . . . . . . | . . . r, . r,',
        dog: "x2 v7 . . . . . . | . . . . . . | . . . . . . | g4' g4' c5 a4 g4 e4 | . . . . . . | . . . . . . | . . . . . . | g4' g4' d5 b4 g4 d4",
        rise: fig(P.D, NERVES, 'c4'),
        reel: 'x2 k h h s h k | k h s s h s',
      },
    },
    // The lute has learned the tune, and the whistle can sit above it with its feet in the water.
    A3: {
      like: 'A', bars: 8,
      parts: {
        whistle: ['x2 v6 g5 - - - - - | a5 - - - f5 . | g5 - - c6 - - | b5 - - - g5 . | v8 c5 - d5 e5 - a5 | g5 - b5 a5 g5 . | v7 a5 - g5 f5 - c5 | d5 - - - - -', 'x2 v6 c6 - - - - - | a5 - - - c6 . | g5 - - e5 - - | g5 - - - d5 . | v8 c5 - d5 e5 - a5 | b5 - - g5 f#5 . | v7 a5 - f5 e5 - d5 | d5 - - - - -'],
        tune: ['x2 v7 e5 - d5 g4 - a4 | c5 - - - a4 . | e5 - f5 g5 - e5 | d5 - - - - . | . . . . . . | . . . . . . | . . . . . . | . . b4 d5 b4 g4', 'x2 v7 e5 - d5 g4 - a4 | c5 - - - d5 . | e5 - d5 c5 - d5 | b4 - - - - . | . . . . . . | . . . . . . | . . . . . . | . . g4 b4 d5 b4'],
        lute: fig(P.A, 'x2 v6 1 3 4 5 4 3', 'e3'),
      },
    },
  },
  form: { loop: ['A', 'B', 'C', 'A3', 'D', 'A', 'C', 'B'] },
};

// -------------------------------------------------------------------- Toys
// Trait: the dog chases the lead voice and always arrives two counts late.
const T = {
  A: 'G | C | D | G | Em | C | A7 | D7',
  B: 'C | G/B | Am | Em | C | G/B | A7 | D7',
  C: 'G | Eb | G | Eb | Bb | F | A7 | D7',
};
export const toy: Piece = {
  id: 'toy', role: 'moment', metre: '4/4', bpm: 144, beat: 4, bar: 16, key: 'g', mode: 'major', v: 1,
  echo: { beats: 0.75, fb: 0.15, tone: 2600, wide: true },
  parts: {
    lead: { inst: 'chiplead', v: 0.85, pan: 0.08, echo: 0.15 },
    dog: { inst: 'marimba', v: 0.9, pan: -0.42, echo: 0.15 },
    pizz: { inst: 'pizz', v: 0.55, pan: 0.5 },
    bass: { inst: 'chipbass', v: 0.8 },
    bass2: { inst: 'pluckbass', v: 0.45 },
    blocks: { inst: 'drums', v: 0.6, pan: 0.25 },
    kit: { inst: 'drums', v: 0.6 },
  },
  sections: {
    A: {
      bars: 8,
      parts: {
        lead: ["x2 v7 d5' d5' g5 e5 d5 b4 . . | c5 . e5 d5 c5 . a4 . | d5' d5' a5 f#5 d5 a4 . . | b4 . a4 b4 d5 . g4 . | v8 e5 g5 b5 a5 g5 f#5 e5 d5 | c5 - e5 - g5 - . . | v7 . e5 - g5 - f#5 e5 c#5 | d5 - f#5 e5 d5 . c5 .",
          "x2 v7 d5' d5' g5 e5 d5 b4 . . | e5 . d5 c5 e5 . g5 . | f#5' f#5' a5 f#5 e5 d5 . . | g5 . f#5 e5 d5 . b4 . | v8 g5 f#5 g5 a5 b5 a5 g5 f#5 | e5 - d5 - c5 - . . | v7 . c#5 - e5 - a5 g5 e5 | f#5 - e5 d5 c5 . a4 ."],
        dog: ["x2 v6 . . . . . . d4' d4' | g4 e4 . . . . . . | . . . . . . d4' d4' | g4 e4 d4 b3 . . . . | . . . . . . . . | . . . . . . g4' g4' | a4 g4 e4 c#4 . . . . | . . . . . . d4' d4'", "x2 v6 . . . . . . g4' g4' | c5 g4 . . . . . . | . . . . . . a4' a4' | d5 b4 g4 d4 . . . . | . . . . . . . . | . . . . . . e4' e4' | g4 e4 c#4 a3 . . . . | . . . . . . a4' f#4'"],
        pizz: fig(T.A, "x2 . 2+3' . 2+3' . 2+3' 2+3, .", 'd3'),
        bass: fig(T.A, "x2 0 . . 0 1' . 0 . | x2 0 . 0' . 1' . 0 .", 'g2'),
        bass2: fig(T.A, "x2 0' . . 0' 1' . . . | x2 0' . . . 1' . 0' .", 'c3'),
        blocks: 'x2 w, . w q . w, q . | w, . w q . w w q',
        kit: 'x2 k . h, h s, . h, h | k h, . k s, . h, .',
      },
      fills: { blocks: ['x1 w . w . q . w . q . q . w w q .', 'x2 w q q w . q w .'], kit: ['x2 k . s k . s s .'] },
    },
    // The dog has it now, and says it an octave lower; the lead runs after.
    A2: {
      like: 'A', bars: 8,
      parts: {
        dog: ["x2 v9 d4' d4' g4 e4 d4 b3 . . | c4 . e4 d4 c4 . a3 . | d4' d4' a4 f#4 d4 a3 . . | b3 . a3 b3 d4 . g3 . | e4 g4 b4 a4 g4 f#4 e4 d4 | c4 - e4 - g4 - . . | . e4 - g4 - f#4 e4 c#4 | d4 - f#4 e4 d4 . c4 .", "x2 v9 d4' d4' g4 e4 d4 b3 . . | e4 . d4 c4 e4 . g4 . | f#4' f#4' a4 f#4 e4 d4 . . | g4 . f#4 e4 d4 . b3 . | g4 f#4 g4 a4 b4 a4 g4 f#4 | e4 - d4 - c4 - . . | . c#4 - e4 - a4 g4 e4 | f#4 - e4 d4 c4 . a3 ."],
        lead: ["x2 v5 . . . . . . g5' g5' | c6 g5 . . . . . . | . . . . . . a5' a5' | b5 g5 d5 b4 . . . . | . . . . . . . . | . . . . . . c5 e5 | v6 g5 - - - - - e5 - | f#5 - - - - - . .", "x2 v5 . . . . . . d5' d5' | g5 e5 . . . . . . | . . . . . . f#5' f#5' | b5 g5 d5 b4 . . . . | . . . . . . . . | . . . . . . e5 g5 | v6 a5 - - - - - g5 - | f#5 - - - d5 - . ."],
        // Out of the dog's way.
        pizz: fig(T.A, "x2 . 3' . 3' . 3' 3, .", 'd4'),
      },
    },
    B: {
      bars: 8,
      parts: {
        lead: ['x2 v7 e5 f#5 g5 - - - a5 g5 | d5 - - b4 - - . . | c5 d5 e5 - - - f#5 e5 | b4 - - g4 - - . . | v8 e5 f#5 g5 - a5 - b5 c6 | b5 - a5 g5 d5 - . . | c#5 - - d5 e5 f#5 g5 g#5 | a5 . g5 . f#5 . c5 .', 'x2 v7 g5 f#5 e5 - - - d5 e5 | g5 - - d5 - - . . | e5 d5 c5 - - - b4 c5 | e5 - - b4 - - . . | v8 c6 b5 a5 - g5 - f#5 e5 | d5 - e5 g5 b5 - . . | a5 - - g5 e5 d5 e5 g5 | f#5 . a5 . f#5 . c5 .'],
        dog: "x2 v6 . . . . . . . . | . . . . d4' d4' g4 e4 | . . . . . . . . | . . . . b3' b3' e4 d4 | . . . . . . . . | . . . . d4' d4' g4 e4 | . . . . . . . . | . . . . . . . .",
        pizz: fig(T.B, "x2 1' . 3' . 4' . 3' . | x2 1' . 3' . 2' . 3' .", 'd3'),
        bass: fig(T.B, 'x2 0 - - . 1 - - . | x2 0 - - . 1 - 0 .', 'g2'),
        bass2: fig(T.B, "x2 0' . . . 1' . . .", 'c3'),
        blocks: 'x2 . . q . . . q w,',
        kit: 'x2 k . h, h s, . h, h',
      },
    },
    // It has the toy. It does not give it back.
    C: {
      bars: 8,
      parts: {
        dog: ["x2 v8 d4' d4' g4 e4 d4 b3 . . | . . . . . . . . | d4' d4' g4 e4 d4 b3 . . | . . . . . . . . | f4' f4' bb4 g4 f4 d4 . . | c4' c4' f4 d4 c4 a3 . . | a4 g4 e4 c#4 a4 g4 e4 c#4 | c5 a4 f#4 d4 a3 . . .", "x2 v8 d4' d4' g4 e4 d4 b3 . . | . . . . . . . . | g4' g4' b4 a4 g4 d4 . . | . . . . . . . . | bb4' bb4' d5 c5 bb4 f4 . . | a4' a4' c5 bb4 a4 f4 . . | g4 e4 c#4 g4 e4 c#4 a3 c#4 | d4 . f#4 . a4 . . ."],
        lead: "x2 v5 . . . . . . . . | g4' bb4' eb5 . . . . . | . . . . . . . . | bb4' eb5' g5 . . . . . | . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . . . a4 c5",
        blocks: 'x2 w . . . . . q, . | . . . w q . . . | w . . . . . q, . | . . . w w q . . | w . . q . . q, . | w . . q . . q, . | w q w q w q w q | w w q q w . . .',
        bass: "x2 g2' . . . . . . . | eb3' . . . . . . . | g2' . . . . . . . | eb3' . . . . . . . | bb2' . . . f3' . . . | f3' . . . c3' . . . | a2 . a2 . a2 . a2 . | d3 . d3 . d3 . . .",
        bass2: "x2 . . . . . . . . | . . . . bb3' . . . | . . . . . . . . | . . . . g3' . . . | . . . . . . . . | . . . . . . . . | a3 . a3 . a3 . a3 . | d3 . d3 . d3 . . .",
      },
    },
    // Stop and go: the band strikes once a bar, and the two argue in the gaps.
    Q: {
      bars: 4,
      parts: {
        lead: ["x2 v8 d5' . . . . . b4' d5' | e5 . . . . . . . | c#5' . e5' . f#5' . c5' . | b4 . . . . . . .", "x2 v8 g5' . . . . . d5' b4' | c5 . . . . . . . | e5' . c#5' . a5' . f#5' . | g5 . . . . . . ."],
        dog: ["x2 v8 . . d4' d4' g4 e4 . . | . . g4' g4' c5 a4 g4 e4 | . . . . . . . . | . . d4' d4' g4 - . .", "x2 v8 . . d4' d4' g4 e4 . . | . . g4' g4' c5 a4 g4 e4 | . . . . . . . . | . . d4' g3' . . . ."],
        pizz: "x2 v8 g3+b3+d4' . . . . . . . | g3+c4+e4' . . . . . . . | g3+c#4+e4' . . . f#3+c4+d4' . . . | g3+b3+d4' . . . . . . .",
        bass: "x2 g2' . . . . . . . | c3' . . . . . . . | a2' . . . d3' . . . | g2' . . . . . . .",
        bass2: "x2 g3' . . . . . . . | c4' . . . . . . . | a3' . . . d3' . . . | g3' . . . . . . .",
        blocks: 'x2 w . . . . . . . | q . . . . . . . | w . q . w . q . | w . . . . . w, q',
        kit: 'x2 k . . . . . . . | k . . . . . . . | k . s, . k . s, . | k . . . . . s, s',
      },
    },
  },
  form: { loop: ['A', 'B', 'A2', 'C', 'Q'] },
};

export const ROOMS: Piece[] = [home, cosy, fishing, toy];
