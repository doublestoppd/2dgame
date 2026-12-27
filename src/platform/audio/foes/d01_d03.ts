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
  // A drop falls into the puddle, then all of it draws breath and stands up.
  foe_d02_puddle_tell: [o('sine', 900, 1500, 0.05, 0.14), n('bandpass', 300, 1700, 0.5, 0.26, 0.1, { q: 3 })],
  foe_d02_puddle_hit: [n('lowpass', 1700, 500, 0.12, 0.34), o('sine', 480, 900, 0.07, 0.12, 0.03)],
  foe_d02_puddle_die: [n('lowpass', 2400, 260, 0.3, 0.36), o('sine', 700, 1300, 0.05, 0.12, 0.2), o('sine', 900, 1600, 0.05, 0.08, 0.32)],
  // It gargles, higher and higher.
  foe_d02_snapjaw_tell: [o('sawtooth', 90, 230, 0.6, 0.09, 0, { vib: [22, 130] }), n('bandpass', 420, 1300, 0.6, 0.18, 0, { q: 5 })],
  foe_d02_snapjaw_hit: [n('bandpass', 1300, 700, 0.06, 0.34, 0, { q: 2 }), o('triangle', 340, 180, 0.09, 0.2)],
  foe_d02_snapjaw_die: [o('triangle', 300, 110, 0.2, 0.24), n('lowpass', 1200, 200, 0.4, 0.3, 0.12), o('sine', 240, 520, 0.08, 0.1, 0.4)],
  // Needles that rattle against each other.
  foe_d02_spitter_tell: Array.from({ length: 11 }, (_, i) => n('bandpass', 2600 + i * 170, 2400 + i * 170, 0.018, 0.2, i * 0.042, { q: 5 })),
  foe_d02_spitter_hit: [n('highpass', 3200, 2200, 0.05, 0.22), o('triangle', 620, 300, 0.08, 0.14)],
  foe_d02_spitter_crack: [n('highpass', 3600, 1600, 0.16, 0.34), o('triangle', 2100, 1500, 0.06, 0.1, 0.03), o('triangle', 2600, 1900, 0.05, 0.08, 0.08)],
  foe_d02_spitter_die: [o('triangle', 520, 180, 0.12, 0.18), ...[0.05, 0.1, 0.14, 0.2, 0.28].map((t, i) => o('triangle', 1900 - i * 160, 1700 - i * 160, 0.03, 0.07, t))],
  // Water climbs in the pipe; a foot of stone is lifted.
  foe_d02_shellback_tell: [n('bandpass', 500, 2400, 0.5, 0.22, 0, { q: 4 }), o('triangle', 150, 240, 0.4, 0.14, 0.05)],
  foe_d02_shellback_hit: [o('triangle', 260, 150, 0.09, 0.26), n('highpass', 2400, 1200, 0.07, 0.2)],
  foe_d02_shellback_crack: [n('highpass', 4200, 1400, 0.24, 0.34), o('triangle', 2300, 1700, 0.07, 0.1, 0.05), o('triangle', 1800, 1300, 0.07, 0.1, 0.12)],
  foe_d02_shellback_die: [o('sine', 130, 60, 0.2, 0.34), n('lowpass', 1800, 400, 0.4, 0.26, 0.08), o('sine', 880, 1100, 0.07, 0.1, 0.4), o('sine', 1100, 1320, 0.07, 0.08, 0.52)],
  // Glass drops, touched one after another.
  foe_d02_jelly_tell: [784, 988, 1175].map((f, i) => o('sine', f, f * 1.01, 0.22, 0.16, i * 0.13)).concat([o('triangle', 2350, 2360, 0.12, 0.05, 0.26)]),
  foe_d02_jelly_hit: [o('sine', 1175, 980, 0.12, 0.18), o('sine', 2100, 1800, 0.06, 0.08, 0.02)],
  foe_d02_jelly_die: [1175, 988, 784, 587].map((f, i) => o('sine', f, f * 0.97, 0.2, 0.15, i * 0.12)),
  // A wick is bitten: a spark, and it burns.
  foe_d03_tunnel_mite_tell: [n('highpass', 2200, 5200, 0.05, 0.24), n('bandpass', 3000, 6400, 0.5, 0.2, 0.06, { q: 2 }), o('square', 500, 820, 0.08, 0.05, 0.02)],
  foe_d03_tunnel_mite_call: [o('square', 700, 1100, 0.06, 0.06), n('highpass', 3400, 1600, 0.12, 0.24, 0.08)],
  foe_d03_tunnel_mite_hit: [o('triangle', 210, 130, 0.09, 0.26), n('highpass', 2600, 1500, 0.05, 0.18)],
  foe_d03_tunnel_mite_die: [o('square', 760, 240, 0.18, 0.06), n('bandpass', 1500, 500, 0.12, 0.22, 0.05, { q: 2 })],
  // Claws in earth, and the small bell of the shift.
  foe_d03_gloom_bat_tell: [0, 0.09, 0.17, 0.24].map((t, i) => n('bandpass', 700 + i * 220, 1300 + i * 260, 0.07, 0.28, t, { q: 2 })),
  foe_d03_gloom_bat_call: [o('sine', 1568, 1560, 0.16, 0.14), o('sine', 1568, 1560, 0.2, 0.12, 0.16)],
  foe_d03_gloom_bat_hit: [o('sine', 300, 170, 0.09, 0.2), n('lowpass', 1200, 500, 0.08, 0.26)],
  foe_d03_gloom_bat_die: [o('sine', 420, 130, 0.22, 0.18), o('triangle', 1400, 1380, 0.1, 0.1, 0.2), o('triangle', 1250, 1235, 0.12, 0.07, 0.32)],
  // It turns faster, and the glass begins to sing.
  foe_d03_shardling_tell: [o('sine', 440, 880, 0.55, 0.15, 0, { vib: [9, 14] }), o('sine', 1320, 2640, 0.55, 0.05, 0)],
  foe_d03_shardling_hit: [o('triangle', 1760, 1320, 0.1, 0.16), n('highpass', 5000, 3000, 0.04, 0.16)],
  foe_d03_shardling_die: [n('highpass', 4200, 1600, 0.2, 0.3), ...[1760, 2093, 1397, 1175].map((f, i) => o('triangle', f, f * 0.96, 0.09, 0.1, i * 0.06))],
  // Iron wheels that have not been greased for years.
  foe_d03_ore_beetle_tell: [o('square', 700, 1250, 0.34, 0.06, 0, { vib: [31, 90] }), n('bandpass', 900, 2600, 0.36, 0.2, 0.04, { q: 8 })],
  foe_d03_ore_beetle_hit: [o('triangle', 330, 290, 0.14, 0.24), o('square', 910, 880, 0.05, 0.05), n('highpass', 2600, 1800, 0.03, 0.2)],
  foe_d03_ore_beetle_die: [n('lowpass', 1900, 300, 0.4, 0.34), o('triangle', 260, 90, 0.26, 0.24), ...[0.2, 0.3, 0.38, 0.44].map((t) => o('triangle', 520, 500, 0.04, 0.12, t))],
  // Plate after plate, like a row of dominos.
  foe_d03_plateback_tell: [0, 0.07, 0.14, 0.21, 0.28].map((t, i) => o('triangle', 520 + i * 90, 510 + i * 90, 0.07, 0.17, t)).concat([n('bandpass', 1600, 3000, 0.3, 0.12, 0, { q: 6 })]),
  foe_d03_plateback_hit: [o('triangle', 440, 420, 0.13, 0.22), o('sine', 220, 160, 0.09, 0.2)],
  foe_d03_plateback_die: [0, 0.08, 0.16, 0.24, 0.32].map((t, i) => o('triangle', 800 - i * 100, 780 - i * 100, 0.09, 0.18, t)),
  // The chain clinks, the lid creaks up, the light hisses.
  foe_d03_drift_eye_tell: [o('triangle', 1900, 1880, 0.04, 0.1), o('triangle', 2200, 2180, 0.04, 0.08, 0.07), n('bandpass', 1800, 5200, 0.46, 0.18, 0.12, { q: 4 }), o('sawtooth', 180, 330, 0.2, 0.05, 0.1)],
  foe_d03_drift_eye_hit: [o('triangle', 980, 940, 0.12, 0.18), n('highpass', 3600, 2600, 0.04, 0.16)],
  foe_d03_drift_eye_die: [n('highpass', 5200, 2000, 0.24, 0.32), o('triangle', 1500, 700, 0.12, 0.12, 0.03), n('lowpass', 900, 200, 0.4, 0.18, 0.12)],
};
