// The gift of Revelation: its times and sounds. (Its picture: src/platform/fx/tablet/revelation.ts)
import type { Gift } from './gift';
import { air, glass, tone } from './voices';

export const revelation: Gift = {
  out: 0.6, show: 1.2, fold: 2.9, into: 3.5, end: 3.9,
  sounds: [[0, 'gift_wake'], [0.6, 'gift_revelation'], [2.9, 'gift_fold'], [3.5, 'gift_into_revelation']],
  voices: {
    gift_revelation: [...['a5', 'c#6', 'e6', 'a6'].flatMap((n, i) => glass(n, 0.05, i * 0.25, 0.8)), tone(440, 659, 1.6, 0.05, 0, { a: 0.8 }), air(3000, 7000, 1.4, 0.05, 0.1, { a: 0.7 })],
  },
};
