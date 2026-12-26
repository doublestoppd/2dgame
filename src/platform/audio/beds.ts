// Ambience beds. Composer A owns this file. Keep them quiet: they are the air of a place, and most of the time
// they lie under music. air = breathing noise, calls = small sounds at irregular times.

import type { SfxLayer } from './songs';
import { A_BEDS } from './songs/a_beds';

export interface Air {
  type: BiquadFilterType;
  f: number;
  q: number;
  v: number;
  /** Speed (Hz) and depth (0..1) of the slow breathing. */
  swell: [number, number];
  /** How far the filter moves with it (0..0.8). */
  sweep?: number;
  pan?: number;
}

export interface Call {
  /** Seconds between calls, shortest and longest. */
  every: [number, number];
  sound: SfxLayer[];
  /** How many times in a row, and how far apart. */
  times?: [number, number];
  gap?: number;
}

export interface Bed {
  air: Air[];
  calls?: Call[];
}

const tone = (w: SfxLayer['w'], f: number, f2: number, d: number, v: number, at = 0, a = 0.01): SfxLayer => ({ w, f, f2, d, v, at, a });

export const BEDS: Record<string, Bed> = {
  wind: { air: [{ type: 'bandpass', f: 420, q: 0.8, v: 0.09, swell: [0.07, 0.7], sweep: 0.45, pan: -0.3 }, { type: 'bandpass', f: 900, q: 1.4, v: 0.026, swell: [0.11, 0.8], sweep: 0.3, pan: 0.4 }] },
  woods: {
    air: [{ type: 'bandpass', f: 1500, q: 0.5, v: 0.028, swell: [0.06, 0.75], sweep: 0.3 }],
    calls: [
      // Two little birds of our own: one asks, one answers lower.
      { every: [5, 13], sound: [tone('sine', 2500, 3100, 0.09, 0.084), tone('sine', 3000, 2350, 0.13, 0.072, 0.12)], times: [1, 3], gap: 0.34 },
      { every: [9, 22], sound: [tone('triangle', 1750, 1500, 0.2, 0.072, 0, 0.03)], times: [2, 2], gap: 0.3 },
    ],
  },
  water: { air: [{ type: 'lowpass', f: 480, q: 0.4, v: 0.09, swell: [0.13, 0.75], sweep: 0.35 }, { type: 'bandpass', f: 2200, q: 0.6, v: 0.014, swell: [0.17, 0.9], pan: 0.3 }] },
  cave: { air: [{ type: 'lowpass', f: 220, q: 0.5, v: 0.09, swell: [0.05, 0.4] }], calls: [{ every: [3, 10], sound: [tone('sine', 1250, 1650, 0.07, 0.12), tone('sine', 1650, 1600, 0.16, 0.034, 0.16)] }] },
  ...A_BEDS,
};
