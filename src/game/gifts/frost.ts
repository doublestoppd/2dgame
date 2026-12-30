// The gift of Frost: its times and sounds. (Its picture: src/platform/fx/tablet/frost.ts)
import type { Gift } from './gift';
import { air, crackle, glass } from './voices';

export const frost: Gift = {
  out: 0.6, show: 1.2, fold: 2.9, into: 3.5, end: 3.9,
  sounds: [[0, 'gift_wake'], [0.6, 'gift_frost'], [2.9, 'gift_fold'], [3.5, 'gift_into_frost']],
  voices: {
    gift_frost: [air(5200, 2200, 1.4, 0.1, 0, { a: 0.5 }), ...['e6', 'b6', 'g6', 'e7', 'd7'].flatMap((n, i) => glass(n, 0.045, 0.1 + i * 0.22, 0.6)), ...crackle(8, 0.2, 1.4, 0.07, 1)],
  },
};
