// Fanfares. Written in C (the player moves them into the key of the music); `minor` is the same with a flat third and
// sixth. None is a plain rising arpeggio or a chromatic climb, on purpose. A count is a sixteenth.

import type { Echo, Part, Piece } from '../format';

/** C major to C minor: e and a one semitone down (b stays, as the leading note). */
const dark = (s: string): string => s.replace(/\b([ea])(\d)/g, (_m, n: string, o: string) => `${n === 'e' ? 'd#' : 'g#'}${o}`);
const HALL: Echo = { beats: 0.75, fb: 0.28, tone: 2600, wide: true };

function sting(id: string, beats: number, bpm: number, duck: number, v: number, parts: Record<string, Part>, lines: Record<string, string>): Piece {
  const bars = beats / 4;
  const minor = Object.fromEntries(Object.entries(lines).map(([k, l]) => [k, parts[k]!.inst === 'drums' ? l : dark(l)]));
  return {
    id, role: 'sting', metre: '4/4', bpm, beat: 4, bar: 16, key: 'c', mode: 'major', duck, v, echo: HALL, parts,
    sections: { M: { bars, parts: lines }, m: { bars, mode: 'minor', parts: minor } },
    form: { loop: [], intro: ['M'] },
    forms: { minor: { loop: [], intro: ['m'] } },
  };
}
const bell: Part = { inst: 'bell', v: 0.8, pan: 0.2, echo: 0.3 };
const warm: Part = { inst: 'strings', v: 0.75 };
const horn: Part = { inst: 'brass', v: 1, echo: 0.25 };
const horn2: Part = { inst: 'brass', v: 0.6, pan: -0.25, echo: 0.2 };
const drums: Part = { inst: 'drums', v: 0.8 };
const deep: Part = { inst: 'bass', v: 0.85 };

export const STINGS_B: Piece[] = [
  // Something for the bag: down a step, then a hop up. Nothing grand.
  sting('sting_item', 4, 220, 0.35, 1.35, { lead: { inst: 'chiplead', v: 0.8, echo: 0.2 }, mar: { inst: 'marimba', v: 0.8, pan: -0.2 } },
    { lead: "x2 e5' d5' g5! - a5 g5 - .", mar: 'x2 c5 . b4+e5 . c5+e5 - - .' }),
  // The dog is glad, and then it is warm.
  sting('sting_heart', 8, 200, 0.2, 1.1, { lead: { inst: 'marimba', v: 1, echo: 0.2 }, warm, bell, deep },
    { lead: "x2 g4' g4' c5 a4 g4 e4 . . | . . . . . . . .", warm: 'x2 . . . . . . f4+a4+c5 - | - - e4+g4+c5 - - - - .', bell: 'x2 . . . . . . . . | . . e5 - g5 - - -', deep: 'x2 . . . . . . f2 - | - - c3 - - - - .' }),
  // The hero's motif climbs out of the ground, once low, once bright.
  sting('sting_spell', 12, 224, 0.12, 0.8, { harp: { inst: 'harp', v: 0.9, pan: -0.25, echo: 0.3 }, lead: { inst: 'glass', v: 0.95, echo: 0.35 }, bell, warm, deep, drums },
    {
      harp: 'x2 v7 c4 g3 e4 g4 c5 d5 e5 - | . . . . . . . . | . . . . . . . .',
      lead: 'x2 . . . . . . . . | v8 c5 g4 e4 g4 c5 d5 e5 - | - - - - - - - .',
      bell: 'x2 . . . . . . . . | . . . . . . . g5 | c6 - d6 - g5 - - .',
      warm: 'x2 v4>7/2 c4+g4 - - - - - - - | e4+a4 - - - - - e4+g4 - | - - - - - - - .',
      deep: 'x2 c3 - - - - - - - | a2 - - - - - c3 - | - - - - - - - .', drums: 'x2 . . . . . . . . | . . . . . . b . | . . . . . . . .',
    }),
  // A stone answers: Oswin's careful sentence, and the hero's motif takes the word from his mouth.
  sting('sting_stone', 16, 208, 0.1, 1, { reed: { inst: 'oboe', v: 0.85, pan: -0.1, echo: 0.3 }, lead: horn, warm, bell, deep, drums },
    {
      reed: 'x2 v6 c4 d4 e4 g4 - f4 - - | - . . . . . . . | . . . . . . . . | . . . . . . . .',
      lead: 'x2 . . . . . . . . | . . v7 c5 g4 e4 g4 c5 d5 | v8 e5! - - - d5 - b4 - | c5 - - - - - . .',
      warm: 'x2 v5 e4+g4 - - - f4+c5 - - - | - - c4+e4 - - - - - | v7 a3+c4+e4 - - - b3+d4+g4 - - - | c4+e4+g4 - - - - - - .',
      bell: 'x2 . . . . . . . . | . . . . . . . . | e6 - - . . . . . | . . g5 - - - - .',
      deep: 'x2 v6 c3 - - - f2 - - - | - - c3 - - - - - | v8 a2 - - - g2 - - - | c3 - - - - - - .', drums: 'x2 . . . . . . . . | . . . . . . . . | b . . . . . . . | b . . . . . . .',
    }),
  // The guardian has fallen. Full brass.
  sting('sting_cleared', 16, 208, 0, 0.95, { lead: horn, two: horn2, warm, deep, drums },
    {
      lead: "x2 v8 c5! - g4 - e4 g4 c5 d5 | e5! - - - c5 - e5 - | f5 - e5 d5 b4 - d5 - | v9 e5! - - d5 c5 - - .",
      two: 'x2 v7 e4 - e4 - c4 e4 e4 g4 | g4 - - - a4 - a4 - | a4 - - f4 f4 - g4 - | g4 - - g4 e4 - - .',
      warm: 'x2 v6 c4+g4 - - - - - - - | c4+e4 - - - a3+e4 - - - | a3+f4 - - - b3+f4 - - - | c4+g4 - - b3 c4+g4 - - .',
      deep: 'x2 c3 - - - c3 - g2 - | c3 - - - a2 - - - | f2 - - - g2 - - - | c3 - - g2 c3 - - .',
      drums: 'x2 b . . . . . f f | b . . f b . . . | b . . . b . f f | b+c . . b b . . .',
    }),
  // The big one with a wink: only its end.
  sting('sting_victory', 8, 184, 0.1, 1, { lead: horn, two: horn2, deep, drums },
    { lead: "x2 v8 g4' c5 d5 e5! - - d5 - | c5 - - . . . . .", two: "x2 v7 e4' e4 g4 g4 - - g4 - | e4 - - . . . . .", deep: 'x2 c3 - g2 c3 - - g2 - | c3 - - . . . . .', drums: 'x2 . . f b . . f f | b . . . . . . .' }),
  // Three notes of the lake: something is behind this wall, as deep as water.
  sting('sting_secret', 4, 196, 0.3, 0.75, { lead: { inst: 'glass', v: 1, echo: 0.4 }, box: { inst: 'musicbox', v: 0.8, pan: 0.25, echo: 0.4 }, deep },
    { lead: 'x2 c5 - g5 d6! - - - .', box: 'x2 c5 - g5 d6 - c6 g5 .', deep: 'x2 f3 - - - - - - .' }),
  // Will you? I will.
  sting('sting_swap', 8, 300, 0.3, 1.45, { a: { inst: 'flute', v: 1, pan: -0.3, echo: 0.2 }, b: { inst: 'reed', v: 0.95, pan: 0.3, echo: 0.2 }, mar: { inst: 'marimba', v: 0.6 } },
    { a: 'x2 e5 - d5 - g5 - - . | . . . . . . . .', b: 'x2 . . . . . . . . | d4 - f4 - e4 - - .', mar: 'x2 c4+e4 . . . b3+d4 . . . | . . . . c4+g4 - - .' }),
  // The lake's motif as a splash: up in one throw, down in drops.
  sting('sting_catch', 8, 300, 0.3, 0.85, { lead: { inst: 'whistle', v: 0.9, echo: 0.2 }, mar: { inst: 'marimba', v: 0.95, pan: 0.2, echo: 0.3 }, deep, drums },
    { lead: "x2 g5' . d6! - c6 - g5 - | - . . . . . . .", mar: "x2 c4' g4' d5 . c5 . g4 . | e5 . c5 . g4 . e4 .", deep: 'x2 c3 . f2 - - - c3 - | - - - - . . . .', drums: 'x2 w q x . . . b . | . . x, . . . . .' }),
  // A new page in the notebook.
  sting('sting_quest', 4, 196, 0.35, 1.1, { lead: { inst: 'lute', v: 1, echo: 0.2 }, two: { inst: 'reed', v: 0.6, pan: 0.2 } },
    { lead: 'x2 g4 . a4 c5 - b4 d5! -', two: 'x2 e4 - - f4 - - g4 -' }),
];
