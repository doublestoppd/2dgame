// The room goes dark; strokes leap from the sign to what stands in the room; silence; and all of them fall into the wand.
// (Its picture: src/platform/fx/tablet/lightning.ts)
import type { SfxLayer } from '../../platform/audio/songs';
import type { Gift } from './gift';
import { air, crackle, tone } from './voices';

/** The crack, and what rolls after it. `n` 1: right beside him; less: across the room. */
const crack = (n: number, roll: number): SfxLayer[] => [
  air(6200, 1400, 0.05, 0.4 * n, 0, { flt: 'highpass', a: 0.001 }), air(3000, 260, 0.16, 0.36 * n, 0, { a: 0.001 }), tone(1500, 90, 0.09, 0.15 * n, 0, { w: 'square', a: 0.001 }),
  air(4200, 900, 0.05, 0.22 * n, 0.09), air(420, 70, roll, 0.34 * n, 0.03, { flt: 'lowpass', a: 0.02 }), tone(74, 36, roll * 0.7, 0.26 * n, 0.01),
];
/** The threads that stay: mains hum, a note higher with each that joins. */
const hum = (f: number, d: number): SfxLayer[] => [tone(f, f, d, 0.05, 0.08, { w: 'sawtooth', a: 0.05, hold: true }), tone(f * 2, f * 2.01, d, 0.03, 0.08, { w: 'square', a: 0.05, hold: true })];

export const lightning: Gift = {
  out: 0.9, show: 1.4, fold: 2.75, into: 3.45, end: 3.95,
  marks: { second: 1.4, third: 1.8, hush: 2.25 },
  sounds: [[0, 'gift_lightning_dread'], [0.9, 'gift_lightning_1'], [1.4, 'gift_lightning_2'], [1.8, 'gift_lightning_3'], [2.75, 'gift_lightning_all'], [3.45, 'gift_into_lightning']],
  voices: {
    // Everything draws breath: a hum that climbs, and hairs that spit.
    gift_lightning_dread: [tone(55, 110, 0.86, 0.13, 0, { w: 'sawtooth', a: 0.7 }), tone(110, 466, 0.86, 0.06, 0, { a: 0.75 }), air(2200, 6800, 0.86, 0.07, 0, { a: 0.75 }), ...crackle(9, 0.15, 0.65, 0.13, 4)],
    gift_lightning_1: [...crack(0.8, 0.6), ...hum(110, 0.42)],
    gift_lightning_2: [...crack(0.6, 0.4), ...hum(138.6, 0.32)],
    gift_lightning_3: [...crack(0.5, 0.35), ...hum(164.8, 0.36), ...crackle(5, 0.12, 0.3, 0.09, 2)],
    // After the silence.
    gift_lightning_all: [...crack(0.95, 1.3), air(2400, 200, 0.4, 0.2, 0.12, { a: 0.03 }), tone(55, 41, 1.2, 0.2, 0.05, { w: 'triangle' }), tone(220, 1760, 0.55, 0.06, 0.1, { w: 'sawtooth', a: 0.45 }), ...crackle(12, 0.18, 0.5, 0.13, 1)],
  },
};
