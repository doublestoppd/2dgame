// Ambience for the country: what is left when the music rests. Same shape as BEDS in beds.ts (air = breathing noise,
// calls = small sounds at irregular times). All calls are drawn from tones and noise; none copies a real recording.

import type { Bed } from '../beds';
import type { SfxLayer } from '../songs';

const tone = (w: SfxLayer['w'], f: number, f2: number, d: number, v: number, at = 0, a = 0.01): SfxLayer => ({ w, f, f2, d, v, at, a });
const puff = (flt: 'lowpass' | 'highpass' | 'bandpass', f: number, f2: number, d: number, v: number, at = 0, a = 0.01, q = 1): SfxLayer => ({ w: 'noise', flt, f, f2, d, v, at, a, q });

export const A_BEDS: Record<string, Bed> = {
  // Grass, crickets that come and go, and a bird that climbs in small steps and forgets why.
  meadow: {
    air: [{ type: 'bandpass', f: 700, q: 0.6, v: 0.048, swell: [0.07, 0.7], sweep: 0.35, pan: -0.25 }, { type: 'bandpass', f: 2600, q: 0.7, v: 0.0192, swell: [0.1, 0.8], pan: 0.35 }],
    calls: [
      { every: [2.5, 7], sound: [tone('sine', 3900, 3850, 0.03, 0.048), tone('sine', 3900, 3850, 0.03, 0.0416, 0.05), tone('sine', 3900, 3850, 0.03, 0.032, 0.1)], times: [2, 5], gap: 0.42 },
      { every: [9, 21], sound: [tone('sine', 1900, 2100, 0.07, 0.08), tone('sine', 2250, 2450, 0.07, 0.088, 0.1), tone('sine', 2150, 2700, 0.09, 0.096, 0.2), tone('sine', 2850, 2300, 0.16, 0.08, 0.33)], times: [1, 2], gap: 0.8 },
    ],
  },
  // Small waves that lift a boat, and the reeds behind.
  lake: {
    air: [{ type: 'lowpass', f: 420, q: 0.4, v: 0.102, swell: [0.16, 0.85], sweep: 0.4, pan: -0.15 }, { type: 'bandpass', f: 2400, q: 0.6, v: 0.0156, swell: [0.09, 0.9], sweep: 0.25, pan: 0.4 }],
    calls: [{ every: [4, 11], sound: [tone('sine', 420, 700, 0.06, 0.072), tone('sine', 560, 820, 0.05, 0.042, 0.09)], times: [1, 3], gap: 0.3 }],
  },
  surf: {
    air: [{ type: 'lowpass', f: 520, q: 0.4, v: 0.1, swell: [0.1, 0.95], sweep: 0.6, pan: -0.2 }, { type: 'bandpass', f: 3000, q: 0.5, v: 0.02, swell: [0.1, 0.95], sweep: 0.4, pan: 0.2 }],
  },
  // Two walls of rock and the wind between them.
  highwind: {
    air: [{ type: 'bandpass', f: 360, q: 1.1, v: 0.1, swell: [0.06, 0.85], sweep: 0.6, pan: -0.4 }, { type: 'bandpass', f: 1050, q: 3, v: 0.03, swell: [0.09, 0.95], sweep: 0.5, pan: 0.45 }],
    calls: [{ every: [14, 34], sound: [puff('bandpass', 500, 1300, 1.6, 0.05, 0, 0.8, 4)] }, { every: [18, 40], sound: [tone('triangle', 1500, 1380, 0.5, 0.03, 0, 0.08)], times: [1, 2], gap: 0.9 }],
  },
  // Next to nothing: snow swallows the rest.
  snowwind: {
    air: [{ type: 'bandpass', f: 520, q: 0.7, v: 0.054, swell: [0.04, 0.9], sweep: 0.3, pan: 0.2 }],
    calls: [{ every: [12, 28], sound: [puff('lowpass', 900, 300, 0.22, 0.06, 0, 0.03, 0.5)] }, { every: [16, 40], sound: [tone('sine', 3520, 3500, 0.5, 0.0144)], times: [1, 3], gap: 0.23 }],
  },
  // Sand running down a slope.
  desert: {
    air: [{ type: 'bandpass', f: 3300, q: 0.5, v: 0.02, swell: [0.08, 0.9], sweep: 0.3, pan: 0.3 }, { type: 'bandpass', f: 460, q: 0.7, v: 0.0625, swell: [0.05, 0.8], sweep: 0.4, pan: -0.25 }],
    calls: [{ every: [10, 26], sound: [puff('highpass', 3200, 2400, 1.1, 0.0312, 0, 0.4, 0.5)] }],
  },
  // Frogs in two pitches, a bubble now and then.
  marsh: {
    air: [{ type: 'lowpass', f: 380, q: 0.4, v: 0.087, swell: [0.08, 0.6], sweep: 0.2 }, { type: 'bandpass', f: 1900, q: 0.8, v: 0.0145, swell: [0.12, 0.8], pan: -0.4 }],
    calls: [
      { every: [2.5, 8], sound: [tone('triangle', 196, 170, 0.07, 0.16), tone('triangle', 200, 172, 0.09, 0.145, 0.1)], times: [1, 4], gap: 0.36 },
      { every: [4, 12], sound: [tone('triangle', 262, 300, 0.06, 0.116)], times: [2, 5], gap: 0.21 },
      { every: [5, 14], sound: [tone('sine', 240, 620, 0.08, 0.116), tone('sine', 330, 760, 0.05, 0.0725, 0.13)] },
    ],
  },
  // The mountain under the ash breathes in, and out; something settles in the fire.
  ash: {
    air: [{ type: 'lowpass', f: 190, q: 0.6, v: 0.14, swell: [0.045, 0.9], sweep: 0.4 }, { type: 'bandpass', f: 640, q: 0.7, v: 0.022, swell: [0.07, 0.8], sweep: 0.3, pan: 0.35 }],
    calls: [
      { every: [1.2, 5], sound: [puff('bandpass', 2400, 1900, 0.018, 0.09, 0, 0.002, 1.2)], times: [1, 5], gap: 0.11 },
      { every: [11, 27], sound: [puff('lowpass', 210, 90, 1.4, 0.16, 0, 0.25, 0.6)] },
    ],
  },
  // A hum in the glass, never two notes that agree, and it is gone when you listen.
  cracks: {
    air: [{ type: 'bandpass', f: 830, q: 14, v: 0.1, swell: [0.05, 0.98], sweep: 0.03, pan: -0.45 }, { type: 'bandpass', f: 1175, q: 16, v: 0.08, swell: [0.037, 0.98], sweep: 0.03, pan: 0.45 }, { type: 'lowpass', f: 240, q: 0.5, v: 0.1, swell: [0.04, 0.6] }],
    calls: [{ every: [8, 20], sound: [tone('sine', 1661, 1655, 1.6, 0.044, 0, 0.7), tone('sine', 2349, 2340, 1.3, 0.024, 0.3, 0.6)] }],
  },
  cave_cold: {
    air: [{ type: 'bandpass', f: 300, q: 1.4, v: 0.105, swell: [0.04, 0.8], sweep: 0.35 }],
    calls: [
      { every: [5, 14], sound: [tone('sine', 1900, 2300, 0.05, 0.09), tone('sine', 2300, 2280, 0.25, 0.045, 0.1)] },
      { every: [16, 38], sound: [puff('bandpass', 1500, 700, 0.09, 0.105, 0, 0.002, 2), puff('lowpass', 260, 120, 0.6, 0.105, 0.03, 0.02, 0.6)] },
    ],
  },
  // For rooms with a hearth.
  fire: {
    air: [{ type: 'lowpass', f: 260, q: 0.5, v: 0.127, swell: [0.3, 0.4], sweep: 0.2 }],
    calls: [{ every: [0.5, 2.6], sound: [puff('bandpass', 2100, 1700, 0.015, 0.172, 0, 0.002, 1)], times: [1, 4], gap: 0.09 }, { every: [5, 14], sound: [puff('bandpass', 950, 600, 0.06, 0.23, 0, 0.003, 1)] }],
  },
  // Stillwater: waves on posts, and gulls some way out.
  gulls: {
    air: [{ type: 'lowpass', f: 460, q: 0.4, v: 0.085, swell: [0.14, 0.85], sweep: 0.4 }, { type: 'bandpass', f: 2200, q: 0.6, v: 0.012, swell: [0.17, 0.9], pan: 0.3 }],
    calls: [{ every: [9, 24], sound: [tone('triangle', 1250, 1500, 0.12, 0.035, 0, 0.03), tone('triangle', 1480, 1080, 0.3, 0.035, 0.12, 0.02)], times: [2, 4], gap: 0.5 }, { every: [6, 15], sound: [tone('triangle', 190, 165, 0.12, 0.07, 0, 0.02)], times: [1, 2], gap: 0.4 }],
  },
};

/** Where they belong; to be spread over BED_OF in catalog.ts. */
export const A_BED_OF: Record<string, string> = {
  field: 'meadow', road: 'wind', woods: 'woods', lake: 'lake', mountains: 'highwind', snow: 'snowwind', desert: 'desert', marsh: 'marsh', ash: 'ash', northeast: 'cracks',
  cave_cold: 'cave_cold', cave_strange: 'cracks', town_stillwater: 'gulls', cosy: 'fire', home: 'fire',
};
