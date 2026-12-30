// Cold runs out of the stone and over the floor; then everything stops, sounds too; one flake falls, and all of it breaks.
import type { Gift } from './gift';
import { air, crackle, glass, tone } from './voices';

export const frost: Gift = {
  out: 0.55, show: 1.2, fold: 3.1, into: 3.65, end: 4.1,
  marks: { still: 1.8, lift: 2 },
  sounds: [[0, 'gift_frost_breath'], [0.55, 'gift_frost_grow'], [0.6, 'gift_frost_glass'], [2, 'gift_frost_flake'], [3.1, 'gift_frost_break'], [3.15, 'gift_frost_bits'], [3.14, 'gift_fold'], [3.65, 'gift_into_frost']],
  voices: {
    // Thin air, high up, and the stone that ticks in the cold.
    gift_frost_breath: [air(4200, 6800, 0.6, 0.07, 0, { a: 0.45, q: 2 }), tone(1319, 1319, 0.55, 0.02, 0, { a: 0.4, vib: [5, 6] }), air(2900, 2500, 0.02, 0.12, 0.18), air(3300, 2500, 0.02, 0.1, 0.33), air(2700, 2300, 0.02, 0.13, 0.42)],
    // It runs over the floor: a quick dry crackle that gets slower and slower, and stops.
    gift_frost_grow: [
      air(6200, 2400, 0.9, 0.13, 0, { a: 0.03 }), tone(98, 65, 0.35, 0.16),
      ...Array.from({ length: 20 }, (_, i) => air(2200 + ((i * 7) % 5) * 800, 1500, 0.02 + i * 0.0006, 0.13 - i * 0.003, 0.01 + Math.pow(i / 20, 1.7) * 1.18)),
    ],
    gift_frost_glass: ['b5', 'e6', 'g6', 'b6', 'd7', 'e7'].flatMap((n, i) => glass(n, 0.034, 0.03 + i * 0.07 + i * i * 0.022, 0.28)),
    // Nothing else is heard while it comes down: three notes far apart, each lower.
    gift_frost_flake: [...glass('e7', 0.03, 0, 0.5), ...glass('b6', 0.028, 0.4, 0.5), ...glass('g6', 0.028, 0.78, 0.4)],
    // It touches the wand: one clear note, and then everything at once.
    gift_frost_break: [...glass('e6', 0.12, 0, 1.1), ...glass('b6', 0.05, 0, 0.9), air(7200, 3000, 0.5, 0.2, 0.05, { a: 0.01 }), ...crackle(16, 0.05, 0.42, 0.13, 3)],
    gift_frost_bits: ['g7', 'e7', 'b7', 'd7', 'g6', 'b6'].flatMap((n, i) => glass(n, 0.03, 0.02 + i * 0.055, 0.35)),
  },
};
