// The gift of Echo: its times and sounds. (Its picture: src/platform/fx/tablet/echo.ts)
import type { Gift } from './gift';
import { glass, tone } from './voices';

export const echo: Gift = {
  out: 0.6, show: 1.2, fold: 2.9, into: 3.5, end: 3.9,
  sounds: [[0, 'gift_wake'], [0.6, 'gift_echo'], [2.9, 'gift_fold'], [3.5, 'gift_into_echo']],
  voices: {
    gift_echo: [...glass('c5', 0.08, 0, 0.9), ...glass('c5', 0.04, 0.35, 0.8), ...glass('g5', 0.07, 0.7, 0.8), ...glass('g5', 0.035, 1.0, 0.6), tone(131, 131, 1.6, 0.07, 0, { a: 0.6 })],
  },
};
