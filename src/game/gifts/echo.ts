// The gift of Echo: its times and sounds. (Its picture: src/platform/fx/tablet/echo.ts)
//
// Call and answer: one note, and the same note again, softer; then from mouth to mouth down the row until it is gone.
import { noteFreq, type SfxLayer } from '../../platform/audio/songs';
import type { Gift } from './gift';
import { air, glass, tone } from './voices';

/** Somebody sings one note: `v` how loud, `at` when. The softer, the longer it takes to come. */
const sing = (n: string, v: number, at: number, d = 0.6): SfxLayer[] => {
  const f = noteFreq(n), a = 0.012 + (1 - v) * 0.03;
  return [tone(f, f, d, 0.15 * v, at, { w: 'triangle', a, vib: [5, 3] }), tone(f * 2, f * 2, d * 0.7, 0.045 * v, at, { a }), tone(f / 2, f / 2, d * 0.8, 0.06 * v, at, { a: a * 2 })];
};
/** The same note from one to the next, down the row. */
const row = (n: string, v: number, from: number, step: number, many: number): SfxLayer[] => Array.from({ length: many }, (_, i) => sing(n, v * Math.pow(0.62, i), from + i * step, 0.5)).flat();
/** A third and a fifth that join in on the way: one plain tone each. */
const hum = (n: string, v: number, from: number): SfxLayer[] => [0, 1, 2, 3].map((i) => tone(noteFreq(n), noteFreq(n), 0.5, v * Math.pow(0.7, i), from + i * 0.13, { w: 'triangle', a: 0.03 }));

export const echo: Gift = {
  out: 0.6, show: 1.32, fold: 3.2, into: 3.86, end: 4.3,
  marks: { stands: 1.02, call: 1.45, spread: 1.95, lower: 2.32, again: 2.52 },
  sounds: [
    [0, 'gift_echo_stone'], [0.6, 'gift_echo_out'], [1.45, 'gift_echo_call'], [1.95, 'gift_echo_spread'], [2.52, 'gift_echo_again'], [3.2, 'gift_echo_home'], [3.2, 'gift_fold'], [3.86, 'gift_into_echo'],
  ],
  voices: {
    // A wet finger on the rim of a glass, and a second glass that begins to sound by itself.
    gift_echo_stone: [tone(262, 262, 0.9, 0.08, 0, { a: 0.4, vib: [4, 2] }), tone(264, 264, 0.8, 0.06, 0.2, { a: 0.4 }), tone(131, 131, 0.9, 0.1, 0, { a: 0.35 })],
    gift_echo_out: [air(700, 2600, 0.42, 0.09, 0, { a: 0.3, q: 1.4 }), tone(262, 523, 0.42, 0.08, 0, { a: 0.3 }), ...glass('c5', 0.08, 0.42, 0.7), tone(98, 82, 0.09, 0.12, 0.54), tone(98, 82, 0.09, 0.09, 0.68)],
    // He; and a breath later, the other.
    gift_echo_call: [...sing('g4', 1, 0), ...sing('g4', 0.55, 0.16, 0.8)],
    gift_echo_spread: [...row('c5', 0.5, 0.02, 0.11, 4), air(1200, 4200, 0.4, 0.05, 0, { a: 0.2, q: 1.4 }), tone(131, 131, 1.2, 0.08, 0, { a: 0.4 })],
    // Once more, higher, and now all of them, one after another, to the ends of the hall.
    gift_echo_again: [...sing('c5', 1, 0, 0.8), ...row('c5', 0.6, 0.12, 0.13, 4), ...hum('e5', 0.05, 0.18), ...hum('g5', 0.04, 0.24)],
    gift_echo_home: ['g5', 'e5', 'c5', 'g4'].flatMap((n, i) => glass(n, 0.05 + i * 0.014, i * 0.12, 0.4)),
  },
};
