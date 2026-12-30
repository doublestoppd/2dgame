// The gift of Gale: its times and sounds. (Its picture: src/platform/fx/tablet/gale.ts)
import type { Gift } from './gift';
import { air, tone } from './voices';

export const gale: Gift = {
  out: 0.6, show: 1.2, fold: 2.9, into: 3.5, end: 3.9,
  sounds: [[0, 'gift_wake'], [0.6, 'gift_gale'], [2.9, 'gift_fold'], [3.5, 'gift_into_gale']],
  voices: {
    gift_gale: [air(500, 1500, 0.8, 0.2, 0, { a: 0.4 }), air(1400, 500, 0.9, 0.2, 0.7, { a: 0.3 }), tone(698, 880, 1, 0.03, 0.3, { a: 0.4, vib: [5, 14] })],
  },
};
