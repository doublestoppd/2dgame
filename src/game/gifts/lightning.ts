// The gift of Lightning: its times and sounds. (Its picture: src/platform/fx/tablet/lightning.ts)
import type { Gift } from './gift';
import { air, tone } from './voices';

export const lightning: Gift = {
  out: 0.6, show: 1.2, fold: 2.9, into: 3.5, end: 3.9,
  sounds: [[0, 'gift_wake'], [0.6, 'gift_lightning'], [2.9, 'gift_fold'], [3.5, 'gift_into_lightning']],
  voices: {
    gift_lightning: [air(4200, 900, 0.12, 0.3), tone(1200, 200, 0.12, 0.14, 0, { w: 'square' }), air(5200, 1200, 0.1, 0.26, 0.5), air(4600, 800, 0.16, 0.28, 1.05), tone(82, 41, 0.55, 0.2, 1.05), tone(120, 120, 1.6, 0.04, 0, { w: 'sawtooth', a: 0.2 })],
  },
};
