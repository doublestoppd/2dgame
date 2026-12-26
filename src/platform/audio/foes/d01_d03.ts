// Voices: Overgrown Sanctuary, Sunken Palace, Forgotten Mines.
import { n, o, type SfxLayer } from '../songs';

export const VOICES: Record<string, SfxLayer[]> = {
  // A squeak through a blade of grass.
  foe_d01_mossling_tell: [o('square', 900, 1300, 0.07, 0.07), o('square', 900, 1300, 0.07, 0.07, 0.1), o('square', 1000, 1500, 0.1, 0.08, 0.2)],
  foe_d01_mossling_hit: [o('square', 1300, 900, 0.09, 0.09), n('highpass', 2600, 1600, 0.06, 0.12)],
  foe_d01_mossling_die: [o('square', 1300, 620, 0.16, 0.08), n('highpass', 3000, 1400, 0.2, 0.14, 0.04)],
  foe_d01_mossling_call: [0, 0.07, 0.14, 0.21, 0.28].map((t, i) => o('square', i % 2 ? 1250 : 1000, i % 2 ? 1400 : 1150, 0.05, 0.06, t)),
  foe_d01_mossling_pop: [0, 0.05, 0.13, 0.17].map((t) => n('bandpass', 1900 + t * 4000, 900, 0.04, 0.3, t, { q: 2 })),
  // Fired clay, knocked on from inside, and a wet pull.
  foe_d02_tidecrawler_tell: [o('sine', 420, 400, 0.05, 0.22), o('triangle', 1260, 1200, 0.04, 0.07), n('lowpass', 500, 1500, 0.22, 0.2, 0.08, { q: 4 })],
  foe_d02_tidecrawler_hit: [o('sine', 640, 600, 0.09, 0.24), o('triangle', 1920, 1800, 0.05, 0.09), n('highpass', 3000, 2600, 0.02, 0.12)],
  foe_d02_tidecrawler_crack: [n('highpass', 2200, 900, 0.14, 0.34), o('triangle', 1500, 500, 0.12, 0.14), o('sine', 900, 860, 0.05, 0.12, 0.09), o('sine', 1150, 1100, 0.05, 0.1, 0.15)],
  foe_d02_tidecrawler_die: [n('lowpass', 1400, 260, 0.34, 0.3, 0, { q: 3 }), o('sine', 300, 120, 0.3, 0.16)],
};
