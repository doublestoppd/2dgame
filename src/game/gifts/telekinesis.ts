// The floor cracks and its pieces come up, he on one of them; he puts them in order in the air; and lets go.
import type { Gift } from './gift';
import { air, crackle, tone } from './voices';

export const telekinesis: Gift = {
  out: 0.55, show: 1.1, fold: 2.85, into: 3.45, end: 4.15,
  marks: { order: 2.3, down: 3.62 },
  sounds: [[0, 'gift_telekinesis_stir'], [0.55, 'gift_telekinesis_crack'], [1.1, 'gift_telekinesis_rise'], [2.3, 'gift_telekinesis_order'], [2.85, 'gift_fold'], [3.45, 'gift_into_telekinesis'], [3.6, 'gift_telekinesis_down']],
  voices: {
    // Something very large takes hold, far below what the ear can name.
    gift_telekinesis_stir: [tone(41, 62, 0.9, 0.26, 0, { a: 0.5, vib: [7, 3] }), tone(82, 123, 0.8, 0.09, 0.1, { a: 0.6, w: 'triangle', vib: [7, 5] }), ...Array.from({ length: 7 }, (_, i) => air(900 + (i % 3) * 300, 500, 0.02, 0.05 + i * 0.012, 0.12 + i * 0.075))],
    // Stone gives, step by step, all round him.
    gift_telekinesis_crack: [...crackle(10, 0, 0.55, 0.16, 2), ...[0, 0.13, 0.27, 0.42].flatMap((at, i) => [air(420 - i * 40, 120, 0.12, 0.26, at, { flt: 'lowpass' }), tone(92 - i * 8, 48, 0.12, 0.2, at)])],
    // Up: the heavier it is the lower it sings.
    gift_telekinesis_rise: [tone(55, 98, 1.5, 0.22, 0, { a: 0.8, vib: [4, 3] }), tone(110, 196, 1.4, 0.08, 0.08, { a: 0.9, vib: [5, 4], w: 'triangle' }), tone(165, 294, 1.3, 0.045, 0.16, { a: 0.8, vib: [5.5, 5] }), air(260, 700, 1.3, 0.09, 0, { a: 0.7, flt: 'lowpass' }), ...Array.from({ length: 9 }, (_, i) => air(2000 + ((i * 5) % 4) * 500, 1100, 0.025, 0.06, 0.1 + i * 0.13))],
    // At once, everything in its place. A fifth, dead still.
    gift_telekinesis_order: [air(700, 200, 0.09, 0.26, 0, { flt: 'lowpass' }), tone(131, 131, 0.85, 0.15, 0.03, { a: 0.01, w: 'triangle' }), tone(196, 196, 0.85, 0.11, 0.05, { a: 0.01 }), tone(392, 392, 0.7, 0.05, 0.07, { a: 0.01 }), tone(588, 588, 0.6, 0.03, 0.1, { a: 0.01 })],
    // And down: he last of all.
    gift_telekinesis_down: [0, 0.035, 0.06, 0.1].flatMap((at, i) => [tone(78 + i * 9, 34, 0.24, 0.24, at), air(520 - i * 60, 90, 0.2, 0.26, at, { flt: 'lowpass' })]).concat(crackle(8, 0.08, 0.42, 0.1, 5)),
  },
};
