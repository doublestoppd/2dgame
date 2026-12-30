// The figures of light in the gift of Echo (echo.ts). They are his echo as the spell has it, only that hat, face and coat
// stay three different things also when there are fourteen of them, a hand's breadth high, and each a little fainter.

import { ECHO_INK, echoed } from '../../art/echoart';
import type { Pix } from '../../art/draw';

const [BLUE, IVORY, WHITE] = ECHO_INK;
/** What it is, by the colour he wears it in: the shade under the brim, his skin, his coat. */
const PART: Readonly<Record<string, 'shade' | 'skin' | 'coat'>> = {
  '#a38b58': 'shade', '#7b6848': 'shade', '#4b3e35': 'shade', '#f0c8a0': 'skin', '#c4a386': 'skin', '#e9a082': 'skin', '#685550': 'shade',
  '#384453': 'coat', '#729aa9': 'coat', '#2f6f8f': 'coat', '#27526d': 'coat',
};
const INK = { shade: '#a8713a', skin: '#e2ad72', coat: '#4f74d8' }, LIT = { shade: '#d79a4a', skin: '#ffd9a0', coat: '#9fbcff' };

/** The figure on `src` (16 x 16) in light on `out` (18 x 18). `white`: in the moment in which the call goes through it. */
export function litFigure(src: Pix, out: Pix, white: boolean): void {
  echoed(src, out);
  for (let y = 0; y < 18; y++) for (let x = 0; x < 18; x++) {
    const k = out.get(x, y);
    if (!k) continue;
    const c = src.get(x - 1, y - 1), part = c ? PART[c] : undefined;
    // (From behind: his hair.)
    if (!part && k === '#d9b878' && y > 5 && y < 11) out.px(x, y, white ? '#c98f52' : '#a06a3a');
    else if (part) out.px(x, y, (white ? LIT : INK)[part]);
    else if (white) out.px(x, y, k === BLUE ? (c ? '#7a5a9a' : '#c58a3c') : k === WHITE || k === IVORY ? WHITE : k);
  }
}
