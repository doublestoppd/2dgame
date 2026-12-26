// Voices: Overgrown Sanctuary, Sunken Palace, Forgotten Mines.
import { n, o, type SfxLayer } from '../songs';

export const VOICES: Record<string, SfxLayer[]> = {
  // A squeak through a blade of grass.
  foe_d01_mossling_tell: [o('square', 900, 1300, 0.07, 0.07), o('square', 900, 1300, 0.07, 0.07, 0.1), o('square', 1000, 1500, 0.1, 0.08, 0.2)],
  foe_d01_mossling_hit: [o('square', 1300, 900, 0.09, 0.09), n('highpass', 2600, 1600, 0.06, 0.12)],
  foe_d01_mossling_die: [o('square', 1300, 620, 0.16, 0.08), n('highpass', 3000, 1400, 0.2, 0.14, 0.04)],
  foe_d01_mossling_call: [0, 0.07, 0.14, 0.21, 0.28].map((t, i) => o('square', i % 2 ? 1250 : 1000, i % 2 ? 1400 : 1150, 0.05, 0.06, t)),
  foe_d01_mossling_pop: [0, 0.05, 0.13, 0.17].map((t) => n('bandpass', 1900 + t * 4000, 900, 0.04, 0.3, t, { q: 2 })),
  // A leaf between small jaws, then the creak of a bent stalk.
  foe_d01_thorncrawler_tell: [n('bandpass', 2600, 1800, 0.04, 0.2, 0, { q: 2 }), n('bandpass', 2600, 1800, 0.04, 0.2, 0.08, { q: 2 }), o('sawtooth', 120, 260, 0.3, 0.07, 0.12, { vib: [28, 80] })],
  foe_d01_thorncrawler_hit: [n('highpass', 2800, 1200, 0.07, 0.22), o('triangle', 520, 260, 0.1, 0.12)],
  foe_d01_thorncrawler_die: [0, 0.07, 0.14, 0.21, 0.28].map((t, i) => o('triangle', 900 - i * 110, 780 - i * 110, 0.05, 0.12, t)),
  // Drum and sticks; the third beat is always late.
  foe_d01_sporeling_tell: [0, 0.16, 0.38].map((t) => o('sine', 150, 88, 0.12, 0.34, t)).concat([n('highpass', 3200, 2600, 0.03, 0.16, 0), n('highpass', 3200, 2600, 0.03, 0.16, 0.16), n('highpass', 3200, 2600, 0.03, 0.2, 0.38)]),
  foe_d01_sporeling_call: [0, 0.14, 0.28, 0.35].map((t, i) => o('sine', i === 3 ? 210 : 150, i === 3 ? 120 : 88, 0.1, 0.32, t)),
  foe_d01_sporeling_hit: [o('sine', 190, 70, 0.14, 0.3), o('triangle', 760, 380, 0.08, 0.1)],
  foe_d01_sporeling_die: [n('lowpass', 1600, 300, 0.24, 0.3), o('sine', 170, 60, 0.2, 0.26), o('triangle', 620, 1240, 0.08, 0.08, 0.2)],
  // A wet rope drawn tight, and a mouth that shuts.
  foe_d01_vine_stalker_tell: [o('sawtooth', 90, 210, 0.34, 0.08, 0, { vib: [17, 90] }), n('bandpass', 500, 1500, 0.3, 0.16, 0, { q: 5 })],
  foe_d01_vine_stalker_hit: [n('bandpass', 900, 400, 0.09, 0.28, 0, { q: 3 }), o('sine', 260, 120, 0.12, 0.18)],
  foe_d01_vine_stalker_die: [0, 0.09, 0.18, 0.27, 0.36].map((t, i) => o('sine', 300 - i * 40, 140 - i * 14, 0.1, 0.2, t)),
  // An old tree in the wind, before it comes down.
  foe_d01_husk_tell: [o('sawtooth', 70, 116, 0.55, 0.12, 0, { vib: [9, 120] }), n('bandpass', 340, 820, 0.5, 0.18, 0, { q: 6 })],
  foe_d01_husk_hit: [o('triangle', 210, 130, 0.08, 0.26), n('lowpass', 900, 400, 0.07, 0.26)],
  foe_d01_husk_die: [o('sine', 120, 50, 0.24, 0.34), o('triangle', 240, 150, 0.08, 0.2, 0.12), o('triangle', 200, 120, 0.08, 0.2, 0.22), o('triangle', 260, 160, 0.08, 0.16, 0.34)],
  // Fired clay, knocked on from inside, and a wet pull.
  foe_d02_tidecrawler_tell: [o('sine', 420, 400, 0.05, 0.22), o('triangle', 1260, 1200, 0.04, 0.07), n('lowpass', 500, 1500, 0.22, 0.2, 0.08, { q: 4 })],
  foe_d02_tidecrawler_hit: [o('sine', 640, 600, 0.09, 0.24), o('triangle', 1920, 1800, 0.05, 0.09), n('highpass', 3000, 2600, 0.02, 0.12)],
  foe_d02_tidecrawler_crack: [n('highpass', 2200, 900, 0.14, 0.34), o('triangle', 1500, 500, 0.12, 0.14), o('sine', 900, 860, 0.05, 0.12, 0.09), o('sine', 1150, 1100, 0.05, 0.1, 0.15)],
  foe_d02_tidecrawler_die: [n('lowpass', 1400, 260, 0.34, 0.3, 0, { q: 3 }), o('sine', 300, 120, 0.3, 0.16)],
};
