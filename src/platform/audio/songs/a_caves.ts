// Three kinds of cave.
//  cave          the old dripping tune in A minor, kept, with a walk for the bass (C) and the lake's motif in the dark (D):
//                all this water is on its way there.
//  cave_cold     under the mountains: 3/4, F sharp minor. Glass that drops a fourth and stays, a silence, and a small reply;
//                a dog barks, far away, outside.
//  cave_strange  near the cracks: 5/4, whole tones, a music box running backwards, every note swelling into its own end.
//                Each tune is played to the middle and then back again, note for note. Going in, it is the veil motif
//                backwards; coming out, therefore, the veil motif.

import { pieceFromTrack, type Piece, type Section } from '../format';
import { fig, pads } from '../helpers';
import { gentle, low, mirror } from './a_tools';

const old = pieceFromTrack('cave', 2);
const CH = {
  A: 'Am | Am | F | E',
  B: 'Dm | Am | Bb | E',
  C: 'Am | F | Dm | E | Am | C | F | E',
  D: 'Am | Am | Dm | E | F | Am | Bb | E',
};
const SHIVER = 'x1 1! 1, . 1, 1 . 1, . 1! 1, . 1, 1 . 3, .';
const under = (ch: string): Record<string, string> => ({
  walk: fig(ch, "x2 v6 1 - . 3' . . 5 - | x2 1 - . 2' . . 3 -", 'e3'),
  feel: low(ch, 'x2 v6 1 - - - - - 3, - | x2 1 - - . . 3 - .', 'e2'),
  shiver: fig(ch, SHIVER, 'e3'),
  deep: 'x2 e! . . . b, . . . | e . . b, . . b, .',
});
const oldie = (s: Section, ch: string): Section => ({ ...s, parts: { ...s.parts, ...under(ch) } });
/** The old arpeggio waits two bars before it joins the last line of the tune. */
const rest2 = (s: Section): Section => {
  const wait = (h: string): string => {
    const b = h.split('|').map((x) => x.trim());
    return [`x2 ${'. '.repeat(8)}`, `x2 ${'. '.repeat(8)}`, `x2 ${b[2 % b.length]!}`, b[3 % b.length]!].join(' | ');
  };
  const parts = s.parts ?? {};
  const h = parts.h!;
  return { ...s, parts: { ...parts, h: Array.isArray(h) ? h.map(wait) : wait(h) } };
};

export const cave: Piece = gentle({
  ...old,
  role: 'region',
  v: 0.72,
  parts: {
    l: { ...old.parts.l!, v: 1 },
    h: { ...old.parts.h!, pan: 0.3 },
    b: { inst: 'chipbass', v: 1 },
    d: { ...old.parts.d!, v: 0.8 },
    stone: { inst: 'bass', v: 0.85 },
    far: { inst: 'flute', v: 0.8, pan: -0.2 },
    walk: { inst: 'harp', v: 1.1, pan: -0.32, layer: 'full' },
    feel: { inst: 'pluckbass', v: 1.5, layer: 'full' },
    shiver: { inst: 'tremolo', v: 1.1, pan: 0.25, layer: 'danger' },
    deep: { inst: 'drums', v: 1.35, layer: 'danger' },
  },
  sections: {
    I: { bars: 2, parts: { h: 'x2 v5 a3 . e4 . . . c4 . | a3 . e4 . . . b3 .', b: 'x2 v5 a1 - - - - - - - | a1 - - - - - e2 -', d: 'x2 v5 . . . . . . h .', ...under('Am | Am') } },
    A: oldie(old.sections.A!, CH.A),
    A2: oldie(old.sections.A2!, CH.A),
    B: oldie(old.sections.B!, CH.B),
    B2: rest2(oldie(old.sections.B2!, CH.B)),
    // Feeling along the wall: the old tune, in the bass, with holes for the drops.
    C: {
      bars: 8,
      parts: {
        stone: ['x2 v8 a2! - - - e3 - - d3 | c3 - - a2 f2 - . . | d3! - - - a3 - - g3 | g#3 - - b3 e3 - . . | . . a3 g3 e3 - c3 - | e3 - - d3 c3 - g2 - | a2 - c3 - f3 - - e3 | b2 - - - - - e3 -', 'x2 v8 a2! - - - e3 - - d3 | c3 - - a2 f2 - . . | d3! - - - a3 - - g3 | g#3 - - b3 e3 - . . | . . a3 b3 c4 - a3 - | g3 - - e3 c3 - e3 - | f3 - c3 - a2 - - c3 | e3 - - - - - b2 -'],
        h: ['x2 . . . . . . . . | . . . . . . c5 a4 | . . . . . . . . | . . . . . . b4 e5 | c5 e5 . . . . . . | . . . . . . . . | . . . . . . . . | . . g#4 . b4 . . .', 'x2 . . . . . . . . | . . . . . . f5 c5 | . . . . . . . . | . . . . . . e5 g#4 | e5 a4 . . . . . . | . . . . . . . . | . . . . . . . . | . . b4 . e5 . . .'],
        d: 'x2 . . . . . . h . | . . . . h . . .',
        ...under(CH.C),
        walk: fig(CH.C, "x2 v6 . . . . . . . . | x2 . . . . . . 2+3' 2+3'", 'e3'),
        feel: 'x2 v4 . . . . . . . .',
      },
    },
    D: {
      bars: 8,
      parts: {
        l: 'x2 v7 a4 - - - e5 - b5 - | a5 - - - e5 - - . | v6 f5 - - e5 d5 - a4 - | b4 - - - g#4 - - . | v8 a4 - - c5 f5 - a5 - | e5 - - - c5 - - a4 | v7 d5 - - f5 bb5 - a5 f5 | e5 - - - - - . .',
        far: ['x2 v5 . . . . . . . . | . . c5 - - - g#5 a5 | a4 - - - - - - - | . . . . . . e5 b4 | c5 - - - - - - - | . . . . . . e5 c5 | f4 - - - - - - - | . . . . g#4 - b4 -', 'x2 v5 . . . . . . . . | . . c6 - - - b5 a5 | a5 - - - - - - - | . . . . . . b5 g#5 | a4 - - - - - - - | . . . . . . c6 a5 | bb4 - - - - - - - | . . . . b4 - e5 -'],
        h: fig(CH.D, "x2 1 . 3 . . . 2 . | x2 1 . 3 . . 5 . .", 'e3'),
        b: low(CH.D, 'x2 1 - - - - - - - | x2 1 - - - - - 3 -', 'e1'),
        d: 'x2 k . . . . . h . | k . . . h . . .',
        ...under(CH.D),
      },
    },
  },
  form: { intro: ['I'], loop: ['A', 'A2', 'B', 'B2', 'C', 'D'] },
}, { l: 0.85, b: 0.68, stone: 0.8 });

// ------------------------------------------------------------------- cold
const CC = {
  I: 'F#5 | F#5',
  A: 'F#m | D | A | E | F#m | Bm | C#m | F#m',
  B: 'D | E | C#m | F#m | Bm | A/C# | D | C#',
  C: 'F#5 | D | D | F#5 | F#5 | D | Bm | C#',
};
// Danger: one deep blow, and then nothing for longer than is comfortable.
const FROST = 'x2 1+3! - . . . . | x2 . . . . 1+3, . | x2 1+3! - . . . . | x2 . . . 1, 1+3! .';

export const caveCold: Piece = {
  id: 'cave_cold',
  role: 'region',
  metre: '3/4',
  bpm: 70,
  beat: 4,
  bar: 12,
  key: 'f#',
  mode: 'minor',
  v: 1.1,
  echo: { beats: 1, fb: 0.5, tone: 3200, wide: true },
  parts: {
    glass: { inst: 'glass', v: 1.05, echo: 0.45 },
    bell: { inst: 'bell', v: 0.6, pan: 0.38, echo: 0.6 },
    dog: { inst: { of: 'whistle', cut: 1300 }, v: 0.75, pan: -0.45, echo: 0.8 },
    air: { inst: 'pad', v: 0.55, layer: '!danger' },
    deepnote: { inst: 'bass', v: 0.5, layer: 'calm' },
    feel: { inst: 'pluckbass', v: 1.4, layer: 'full' },
    icicle: { inst: 'pizz', v: 1.0, pan: -0.32, echo: 0.35, layer: 'full' },
    frost: { inst: { of: 'stab', cut: 1500, cutTo: 500, d: 0.35, r: 0.15 }, v: 1.0, pan: 0.22, layer: 'danger' },
    deep: { inst: 'drums', v: 1.2, layer: 'danger' },
  },
  sections: {
    I: {
      bars: 2,
      parts: {
        air: `x12 v4 f#3+c#4+f#4 | f#3+c#4+f#4`,
        bell: 'x2 v4 . . . . c#6 - | . . f#5 - - -',
        deepnote: 'x12 v4 f#2 | f#2',
        feel: 'x4 v5 f#2 - - | f#2 - c#3,',
        frost: fig(CC.I, FROST.replace(/3/g, '2'), 'f#2'),
        deep: 'x2 e! . . . . . | . . . . . .',
      },
    },
    A: {
      bars: 8,
      parts: {
        glass: ['x2 v7 f#5! - - - c#5 - | . . d5 c#5 a4 - | e5! - - - b4 - | . . c#5 b4 e5 - | v8 c#6! - - - f#5 - | . . b5 a5 f#5 - | v7 g#5 - e5 - c#5 g#4 | f#4 - - - . .', 'x2 v7 f#5! - - - c#5 - | . . d5 e5 f#5 - | e5! - - - b4 - | . . c#5 b4 e5 - | v8 c#6! - - - f#5 - | . . d6 c#6 b5 - | v7 e5 - g#5 - c#5 b4 | c#5 - - - . .'],
        bell: ['x2 v5 . . . . . . | . . . . . . | . . . . . . | . . . . . . | . . . . . . | . . . . . . | . . . . . . | . . . . f#5 c#6', 'x2 v5 . . . . . . | . . . . . . | . . . . . . | . . . . . . | . . . . . . | . . . . . . | . . . . . . | . . . . a5 c#6'],
        air: pads(CC.A, 12, 'f#3', 'g#4'),
        deepnote: low(CC.A, 'x4 v6 1 - -', 'e2'),
        feel: low(CC.A, "x2 v6 1! - - . 3 - | x2 1 - . 1' . 3,", 'e2'),
        icicle: fig(CC.A, "x4 v6 1+3' . 2' | x4 1+3' . .", 'f#3'),
        frost: fig(CC.A, FROST, 'f#2'),
        deep: 'x2 e+b! . . . . . | . . . . e . | e+b! . . . . . | . . . e, e+b .',
      },
    },
    B: {
      bars: 8,
      parts: {
        bell: ['x2 v7 a5! - - b5 a5 f#5 | g#5 - - - e5 - | g#5 - - a5 g#5 e5 | f#5 - - - . . | v8 b5! - - c#6 d6 b5 | c#6 - - - a5 - | v7 a5 - - f#5 d5 f#5 | f5 - - - . .', 'x2 v7 f#5! - - g#5 a5 f#5 | b5 - - - g#5 - | g#5 - - b5 c#6 g#5 | a5 - - - . . | v8 d6! - - c#6 b5 d6 | c#6 - - - e5 - | v7 f#5 - - a5 f#5 d5 | g#5 - - - . .'],
        glass: 'x4 v5 f#4 - - | g#4 - - | e4 - - | . a4 c#5 | d5 - - | c#5 - - | a4 - - | . g#4 c#5',
        air: pads(CC.B, 12, 'f#3', 'a4'),
        deepnote: low(CC.B, 'x4 v6 1 - -', 'e2'),
        feel: low(CC.B, 'x2 v6 1! - . 3 - . | x2 1 - 3 - 4 -', 'e2'),
        icicle: fig(CC.B, "x2 v6 . . 3' . 4' . | x2 . 5' . . 3' .", 'c#4'),
        frost: fig(CC.B, FROST, 'f#2'),
        deep: 'x2 e+b! . . . . . | . . . . e . | e+b! . . . . . | . . . e, e+b .',
      },
    },
    // Somewhere up there is weather, and somebody's dog.
    C: {
      bars: 8,
      parts: {
        dog: ["x2 v6 . . . . . . | c#5' c#5' f#5 - d5' c#5' | a4 - . . . . | . . . . . . | . . . . . . | . . . . c#5' c#5' | f#5 - d5' c#5' a4 - | . . . . . .", "x2 v6 . . . . . . | . . . . . . | a4' a4' d5 - b4' a4' | f#4 - . . . . | . . . . . . | c#5' c#5' f#5 - d5' c#5' | . . . . . . | . . . . . ."],
        bell: ['x2 v4 c#6 - - - - - | . . . . . . | . . . . . . | . . . a5 - - | . . . . . . | . . . . . . | . . . . . . | . . f5 - g#5 -', 'x2 v4 . . . f#5 - - | . . . . . . | . . . . . . | . . . . c#6 - | . . . . . . | . . . . . . | . . b5 - - - | . . g#5 - f5 -'],
        air: `x12 v5 f#3+c#4+f#4 | f#3+a3+d4 | f#3+a3+d4 | f#3+c#4+f#4 | f#3+c#4+f#4 | f#3+a3+d4 | f#3+b3+d4 | g#3+c#4+f4`,
        deepnote: low(CC.C, 'x4 v5 1 - -', 'e2'),
        feel: low(CC.C, 'x4 v5 1 - -', 'e2'),
        frost: fig(CC.C, 'x2 1+2! - . . . . | x2 . . . . . .', 'f#2'),
        deep: 'x2 e! . . . . . | . . . . . .',
      },
    },
    A2: {
      like: 'A',
      bars: 8,
      parts: {
        glass: ['x2 v7 f#5! - - - c#5 - | . . d5 c#5 a4 - | e5! - - - b4 - | . . c#5 b4 e5 - | v8 c#6! - - - a5 - | . . d6 c#6 b5 - | v7 g#5 - e5 - c#5 e5 | f#5 - - - . .', 'x2 v7 f#5! - - - c#5 - | . . d5 c#5 a4 - | e5! - - - b4 - | . . c#5 b4 e5 - | v8 c#6! - - - f#5 - | . . e6 d6 b5 - | v7 g#5 - b5 - c#6 g#5 | f#5 - - - . .'],
        bell: ['x2 v6 . . . . . . | a5 f#5 . . . . | . . . . . . | b5 e5 . . . . | . . . . . . | f#5 b5 . . . . | . . . . . . | . . . . c#6 -', 'x2 v6 . . . . . . | f#5 a5 . . . . | . . . . . . | e5 b5 . . . . | . . . . . . | d6 f#5 . . . . | . . . . . . | . . . . a5 -'],
        icicle: fig(CC.A, "x1 v6 . . 1' . 3' . . . 4' . 3' . | x1 . . 4' . . . 3' . 2' . . .", 'f#4'),
      },
    },
  },
  form: { intro: ['I'], loop: ['A', 'B', 'C', 'A2'] },
};

// ---------------------------------------------------------------- strange
const IN1 = 'c5:4 e5:2 d5:2 e5:2 g#5:4 a#5:2 g#5:4 f#5:4 .:2 d5:4 a#4:6 .:4';
const IN2 = 'c5:4 e5:2 d5:2 e5:2 c6:4 a#5:2 g#5:4 d5:4 f#5:2 a#5:4 f#5:6 .:4';
// A major third higher: both chords stay what they were, and everything has moved.
const HIGH1 = 'e5:4 g#5:2 f#5:2 g#5:2 c6:4 d6:2 c6:4 a#5:4 .:2 f#5:4 d5:6 .:4';
const HIGH2 = 'e5:4 g#5:2 f#5:2 g#5:2 e6:4 d6:2 c6:4 f#5:4 a#5:2 d6:4 a#5:6 .:4';
// In the middle hall the box only breathes, and the choir has the tune.
const OUT1 = 'g#4:4 c5:4 .:2 a#4:4 f#4:4 .:2 .:4 d5:6 .:2 e5:4 c5:4';
const OUT2 = 'e5:4 g#5:4 .:2 d5:4 a#4:4 .:2 .:4 f#5:6 .:2 c5:4 g#4:4';
const STEPS1 = 'c3:4 g#2:6 a#2:4 d3:6 e3:4 c3:6 f#2:4 a#2:6';
const STEPS2 = 'g#2:4 e2:6 f#2:4 a#2:6 c3:4 e3:6 d3:4 a#2:6';
const CS = { A: 'Caug | Caug | Bbaug | Bbaug', B: 'Caug | Bbaug | Bbaug | Caug' };
const there = (c: string): string => `${c} | ${c.split('|').map((x) => x.trim()).reverse().join(' | ')}`;
const HUM = 'x1 1! 1, 1, 1 1, 1, 1 1, 1! 1, 1, 1 1, 1, 1 1, 1 1, 1, 1';

export const caveStrange: Piece = {
  id: 'cave_strange',
  role: 'region',
  metre: '5/4 (2+3)',
  bpm: 66,
  beat: 4,
  bar: 20,
  strong: [0, 8],
  key: 'c',
  mode: 'whole',
  v: 1.2,
  echo: { beats: 0.5, fb: 0.4, tone: 2400, wide: true },
  parts: {
    // Backwards: the note grows and is cut off where it should have been struck.
    back: { inst: { of: 'musicbox', a: 0.55, d: 4, s: 0.8, r: 0.03, ring: 0, osc: [{ w: 'sine' }, { w: 'sine', x: 3.01, v: 0.2 }] }, v: 0.85, echo: 0.3 },
    forth: { inst: 'musicbox', v: 0.6, pan: 0.4, echo: 0.4 },
    choir: { inst: 'choir', v: 0.95, pan: -0.2, echo: 0.3 },
    air: { inst: 'pad', v: 0.6, layer: '!danger' },
    root: { inst: 'bass', v: 0.45, layer: 'calm' },
    feel: { inst: 'pluckbass', v: 1.6, layer: 'full' },
    tick: { inst: 'drums', v: 1.0, pan: -0.35, layer: 'full' },
    glint: { inst: 'pizz', v: 0.95, pan: 0.35, echo: 0.35, layer: 'full' },
    hum: { inst: 'tremolo', v: 1.3, pan: 0.2, layer: 'danger' },
    deep: { inst: 'drums', v: 1.6, layer: 'danger' },
  },
  sections: {
    A: {
      bars: 8,
      parts: {
        back: [mirror(IN1, 2, 10), mirror(IN2, 2, 10)],
        forth: ['x2 v5 . . . . . . . . . . | . . . . . . . . . . | . . . . . . . . . . | . . . . . . d5 - f#5 - | f#5 - d5 - . . . . . . | . . . . . . . . . . | . . . . . . . . . . | . . . . . . . . . .', 'x2 v5 . . . . . . . . . . | . . . . . . . . . . | . . . . . . . . . . | . . . . . . a#4 - d5 - | d5 - a#4 - . . . . . . | . . . . . . . . . . | . . . . . . . . . . | . . . . . . . . . .'],
        air: pads(there(CS.A), 20, 'g#3', 'a4'),
        root: [mirror(STEPS1, 2, 10), mirror(STEPS2, 2, 10)].map((s) => s.replace('x2', 'x2 v5')),
        feel: [mirror(STEPS1, 2, 10), mirror(STEPS2, 2, 10)],
        tick: 'x2 w . . . q . . . . . | . . . . q . . . w, .',
        glint: fig(there(CS.A), "x2 v6 . 4' . . . 5' . . 3' . | x2 . . 3' . 5' . . . 4' .", 'c4'),
        hum: fig(there(CS.A), HUM, 'c4'),
        deep: 'x2 e! . . . b, . . . . . | e . . . b, . . b, . .',
      },
    },
    B: {
      bars: 8,
      parts: {
        back: [mirror(OUT1, 2, 10), mirror(OUT2, 2, 10)],
        choir: ['x2 v6 e5 - - - - - d5 - e5 - | f#5 - - - - - d5 - - - | a#4 - - - c5 - d5 - - - | e5 - - - - - . . . . | v7 g#5! - - - - - f#5 - e5 - | f#5 - - - - - a#5 - - - | v6 d5 - - - e5 - f#5 - - - | e5 - - - c5 - . . . .', 'x2 v6 g#4 - - - - - a#4 - g#4 - | f#4 - - - - - a#4 - - - | d5 - - - c5 - a#4 - - - | c5 - - - - - . . . . | v7 c5! - - - - - d5 - e5 - | f#5 - - - - - d5 - - - | v6 a#4 - - - g#4 - f#4 - - - | g#4 - - - e4 - . . . .'],
        air: pads(there(CS.B), 20, 'g#3', 'a4'),
        root: [mirror(STEPS2, 2, 10), mirror(STEPS1, 2, 10)].map((s) => s.replace('x2', 'x2 v5')),
        feel: [mirror(STEPS2, 2, 10), mirror(STEPS1, 2, 10)],
        tick: 'x2 . . q . . w . . . . | . . . . w . . q . .',
        glint: fig(there(CS.B), "x2 v6 . . 4' . 3' . . 5' . . | x2 . 5' . . 4' . . . 6' .", 'c4'),
        hum: fig(there(CS.B), HUM, 'c4'),
        deep: 'x2 e! . . . b, . . . . . | e . . b, . . . b, . .',
      },
    },
    // A hall with nothing in it but the box, now the right way round. For one bar (the third) there is daylight somewhere:
    // a true fifth and seventh over the C, the only ones in the piece.
    C: {
      bars: 8,
      parts: {
        forth: ['x2 v7 . . . . g#5 - - - a#5 - | g#5 - - - e5 - - - . . | . . . . . . . . . . | d5 - e5 - - - c5 - - - | - - . . . . . . . . | . . . . f#5 - - - g#5 - | f#5 - - - d5 - - - . . | . . . . . . a#4 - c5 -', 'x2 v7 . . . . e5 - - - f#5 - | e5 - - - c5 - - - . . | . . . . . . . . . . | a#4 - c5 - - - g#4 - - - | - - . . . . . . . . | . . . . d5 - - - e5 - | d5 - - - a#4 - - - . . | . . . . . . f#5 - g#5 -'],
        back: ['x2 v5 . . . . . . . . . . | . . . . . . . . . . | e5 - - - d5 - - - - - | . . . . . . . . . . | . . e5 - - - g#5 - - - | . . . . . . . . . . | . . . . . . . . . . | f#4 - - - d5 - - - . .', 'x2 v5 . . . . . . . . . . | . . . . . . . . . . | d5 - - - e5 - - - - - | . . . . . . . . . . | . . c5 - - - e5 - - - | . . . . . . . . . . | . . . . . . . . . . | a#4 - - - f#4 - - - . .'],
        choir: 'x2 v5 . . . . . . . . . . | . . . . . . . . . . | g4+b4 - - - - - f#4+b4 - - - | . . . . . . . . . . | . . . . . . . . . . | . . . . . . . . . . | . . . . . . . . . . | . . . . . . . . . .',
        root: 'x20 v4 c3 | c3 | c3 | c3 | a#2 | a#2 | a#2 | a#2',
        feel: 'x20 v5 c3 | c3 | c3 | c3 | a#2 | a#2 | a#2 | a#2',
        tick: 'x2 v5 . . . . . . . . . . | . . . . . . . . . w',
        hum: fig('Caug | Caug | C | Caug | Bbaug | Bbaug | Bbaug | Bbaug', HUM, 'c4'),
        deep: 'x2 e . . . b, . . . . .',
      },
    },
    A2: {
      like: 'A',
      bars: 8,
      parts: {
        back: [mirror(HIGH1, 2, 10), mirror(HIGH2, 2, 10)],
        // What the low box ended with, the right way round, in the hole the high one leaves.
        forth: 'x2 v7 . . . . . . . . . . | . . . . . . . . . . | . . . . . . . . . . | . . . . . . f#5 - d5 - | a#4 - - - . . . . . . | . . . . . . . . . . | . . . . . . . . . . | . . . . . . . . . .',
        choir: ['x4 v3 g#4 - - - - | e4 - - - - | f#4 - - - - | d4 - - - . | d4 - - - - | f#4 - - - - | e4 - - - - | g#4 - - - .', 'x4 v3 e4 - - - - | g#4 - - - - | d4 - - - - | f#4 - - - . | f#4 - - - - | d4 - - - - | g#4 - - - - | e4 - - - .'],
        glint: fig(there(CS.A), "x1 v6 . . 4' . . . 5' . . . 6' . . . 5' . . . 4' . | x1 . . . . 5' . . . 4' . . . 3' . . . 6' . . .", 'c4'),
      },
    },
  },
  form: { loop: ['A', 'B', 'C', 'A2'] },
};
