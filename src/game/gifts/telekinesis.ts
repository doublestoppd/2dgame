// The gift of Telekinesis: its times and sounds. (Its picture: src/platform/fx/tablet/telekinesis.ts)
import type { Gift } from './gift';
import { crackle, tone } from './voices';

export const telekinesis: Gift = {
  out: 0.6, show: 1.2, fold: 2.9, into: 3.5, end: 3.9,
  sounds: [[0, 'gift_wake'], [0.6, 'gift_telekinesis'], [2.9, 'gift_fold'], [3.5, 'gift_into_telekinesis']],
  voices: {
    gift_telekinesis: [tone(98, 131, 1.6, 0.16, 0, { a: 0.7, vib: [6, 6] }), tone(147, 196, 1.5, 0.07, 0.1, { a: 0.8, vib: [5, 5] }), ...crackle(6, 0.1, 1, 0.08, 4)],
  },
};
