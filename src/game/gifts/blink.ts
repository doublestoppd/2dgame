// The gift of Blink: its times and sounds. (Its picture: src/platform/fx/tablet/blink.ts)
//
// It is the one gift that is all beats and rests: five leaps, each sooner than the one before, and silence between them.
import { noteFreq, type SfxLayer } from '../../platform/audio/songs';
import type { Gift } from './gift';
import { air, glass, tone } from './voices';

/** One leap: he folds up (down it goes, and dry), and 0.17 s later he is there (up it comes, and rings). `n`: the note he lands on. */
const leap = (n: string, v: number): SfxLayer[] => {
  const f = noteFreq(n);
  return [tone(1500, 260, 0.08, 0.13), air(5200, 2400, 0.03, 0.12), tone(f * 0.5, f * 2, 0.07, 0.13 * v, 0.1), tone(92, 50, 0.12, 0.26 * v, 0.18), air(1500, 420, 0.06, 0.14 * v, 0.18), ...glass(n, 0.09 * v, 0.18, 0.34)];
};

export const blink: Gift = {
  out: 0.62, show: 1, fold: 3.2, into: 3.78, end: 4.18,
  marks: { leap0: 1.02, leap1: 1.6, leap2: 2.04, leap3: 2.42, leap4: 2.76, whole: 2.72 },
  sounds: [
    [0, 'gift_blink_stone'], [0.62, 'gift_blink_out'], [1.02, 'gift_blink_a'], [1.6, 'gift_blink_b'], [2.04, 'gift_blink_c'], [2.42, 'gift_blink_d'], [2.76, 'gift_blink_home'],
    [3.2, 'gift_blink_after'], [3.2, 'gift_fold'], [3.78, 'gift_into_blink'],
  ],
  voices: {
    // Here, there; here, there: the light changes places in the stone. Two dry clicks, a low one and a high one.
    gift_blink_stone: [0.02, 0.17, 0.32, 0.44].flatMap((at, i) => [tone(i % 2 ? 740 : 494, i % 2 ? 740 : 494, 0.06, 0.1, at, { w: 'triangle', a: 0.002 }), air(i % 2 ? 4200 : 2300, 1200, 0.02, 0.16, at)]),
    gift_blink_out: [tone(247, 988, 0.09, 0.14), air(700, 4800, 0.1, 0.14), ...glass('f#5', 0.07, 0.06, 0.3), ...glass('b4', 0.07, 0.2, 0.3)],
    gift_blink_a: leap('b4', 1), gift_blink_b: leap('d#5', 1), gift_blink_c: leap('f#5', 1), gift_blink_d: leap('b5', 0.9),
    // Home: the same leap, and under it all four places at once.
    gift_blink_home: [...leap('b4', 1.1), ...['b3', 'd#5', 'f#5'].flatMap((n, i) => glass(n, 0.06, 0.18 + i * 0.012, 0.9))],
    // Those he was catch up with him, one after another.
    gift_blink_after: [0, 0.12, 0.24, 0.36].flatMap((at, i) => [tone(900 - i * 40, 300, 0.05, 0.07, at), tone(420 + i * 160, 1500 + i * 260, 0.07, 0.09, at + 0.05)]),
  },
};
