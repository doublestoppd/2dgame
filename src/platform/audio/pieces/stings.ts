// Fanfares: a few notes in the key of whatever is playing (the player transposes them). Written in C.
// The `minor` form is used over pieces in a minor mode. Composer B: the others in catalog.ts go here.

import type { Piece } from '../format';

/**
 * Something from the other world: the end of its people's song and then its beginning, broken off on the leaning note.
 * (Not the beginning alone: in major and in three that would recall a carol everybody knows.)
 */
export const keepsake: Piece = {
  id: 'sting_keepsake', role: 'sting', metre: '3/4', bpm: 112, beat: 4, bar: 12, key: 'c', mode: 'major', duck: 0.12, v: 1.7,
  echo: { beats: 0.75, fb: 0.35, tone: 3000, wide: true },
  parts: {
    box: { inst: 'musicbox', v: 1.1, echo: 0.4 },
    under: { inst: 'choir', v: 0.7 },
  },
  sections: {
    M: { bars: 2, parts: { box: 'x2 v7 e5! - d5 e5 - c5, | g5 - a5 - . .', under: 'x2 v5 c4+e4 - - - - - | c4+f4 - - - - .' } },
    m: { bars: 2, mode: 'minor', parts: { box: 'x2 v7 d#5! - d5 d#5 - c5, | g5 - g#5 - . .', under: 'x2 v5 c4+d#4 - - - - - | c4+f4 - - - - .' } },
  },
  form: { loop: [], intro: ['M'] },
  forms: { minor: { loop: [], intro: ['m'] } },
};

export const STING_PIECES: Piece[] = [keepsake];
