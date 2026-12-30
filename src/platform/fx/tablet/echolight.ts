// The figures of light in the gift of Echo (echo.ts). They are his echo as the spell has it, only that hat, face and coat
// stay three different things also when there are fourteen of them, a hand's breadth high, and each a little fainter.

import { ECHO_INK, echoed } from '../../art/echoart';
import type { Pix } from '../../art/draw';

const [BLUE, IVORY, WHITE] = ECHO_INK;
const INK = { shade: '#a0683a', skin: '#e2ad72', coat: '#6f92ea', fold: '#4468cc', boot: '#80542e' };
const LIT = { shade: '#d79a4a', skin: '#ffd9a0', coat: '#c4d6ff', fold: '#9fbcff', boot: '#c58a3c' };

/**
 * The figure on `src` (16 x 16) in light on `out` (18 x 18). `white`: in the moment in which the call goes through it.
 * What is what is told by where it is, not by the color he wears: above the brim it is hat, and it stays ivory.
 */
export function litFigure(src: Pix, out: Pix, white: boolean): void {
  echoed(src, out);
  const warm = (k: string | null | undefined): boolean => k === IVORY || k === WHITE || k === '#d9b878';
  // The brim: the last of the widest rows of the hat, measured from his middle.
  let brim = 0, most = 0;
  for (let y = 0; y < 10; y++) {
    let a = 8, b = 9;
    while (a >= 0 && warm(out.get(a, y))) a--;
    while (b < 18 && warm(out.get(b, y))) b++;
    if (b - a >= most) { most = b - a; brim = y; }
  }
  const ink = white ? LIT : INK;
  for (let y = 0; y < 18; y++) for (let x = 0; x < 18; x++) {
    const k = out.get(x, y);
    if (!k) continue;
    if (k === BLUE) { if (white) out.px(x, y, '#c58a3c'); }
    // (The wand beside the hat is light as well.)
    else if (warm(k)) { if (y > brim) out.px(x, y, k !== '#d9b878' ? ink.skin : y > brim + 7 ? ink.boot : ink.shade); }
    else out.px(x, y, k === '#a9c0f2' ? ink.coat : ink.fold);
  }
}
