// The gift of Blink: its times and sounds. (Its picture: src/platform/fx/tablet/blink.ts)
import type { Gift } from './gift';
import { tone } from './voices';

export const blink: Gift = {
  out: 0.6, show: 1.2, fold: 2.9, into: 3.5, end: 3.9,
  sounds: [[0, 'gift_wake'], [0.6, 'gift_blink'], [2.9, 'gift_fold'], [3.5, 'gift_into_blink']],
  voices: {
    gift_blink: [0, 0.34, 0.66, 0.96, 1.2, 1.4].flatMap((at, i) => [tone(420 + i * 90, 1500 + i * 120, 0.07, 0.1, at), tone(1500, 500 + i * 60, 0.09, 0.08, at + 0.08)]),
  },
};
