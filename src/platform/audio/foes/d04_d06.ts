// Voices: Whispering Tower, Buried Citadel, Hollow Crypt. Every warning rises.
import { n, o, type SfxLayer } from '../songs';

const knock = (hz: number, vol = 0.24): SfxLayer[] => [o('triangle', hz, hz * 0.6, 0.08, vol), n('lowpass', 1200, 500, 0.06, vol)];
/** The same short thing several times over. */
const times = (at: readonly number[], f: (t: number, i: number) => SfxLayer): SfxLayer[] => at.map(f);
export const VOICES: Record<string, SfxLayer[]> = {
  // Cloth fluttering, eleven times a second.
  foe_d04_gust_mite_tell: times([0, 0.09, 0.18, 0.27, 0.36], (t, i) => n('bandpass', 900 + i * 260, 1300 + i * 320, 0.05, 0.22, t, { q: 1.6 })),
  foe_d04_gust_mite_hit: [n('bandpass', 1800, 700, 0.1, 0.28, 0, { q: 1.6 })],
  foe_d04_gust_mite_die: times([0, 0.11, 0.23, 0.37, 0.52], (t, i) => n('bandpass', 1700 - i * 240, 1100 - i * 160, 0.06, 0.2 - i * 0.025, t, { q: 1.6 })),
  // A creak, a click; and a crow, a quarter tone flat.
  foe_d04_rime_crawler_tell: [o('sawtooth', 210, 390, 0.32, 0.07, 0, { vib: [23, 60] }), o('square', 1500, 1700, 0.03, 0.14, 0.36)],
  foe_d04_rime_crawler_call: [o('sawtooth', 570, 585, 0.09, 0.08), o('sawtooth', 570, 580, 0.07, 0.08, 0.12), o('sawtooth', 760, 772, 0.2, 0.1, 0.21), o('sawtooth', 750, 440, 0.3, 0.09, 0.41, { vib: [9, 60] })],
  foe_d04_rime_crawler_hit: [o('triangle', 940, 900, 0.16, 0.2), o('square', 1880, 1840, 0.04, 0.05)],
  foe_d04_rime_crawler_die: [o('sawtooth', 400, 180, 0.34, 0.07, 0, { vib: [17, 90] }), o('triangle', 940, 860, 0.14, 0.18, 0.3), o('triangle', 700, 640, 0.18, 0.14, 0.42)],
  // A thin whistle.
  foe_d04_squall_bat_tell: [o('sine', 1600, 2200, 0.2, 0.13), o('sine', 1900, 2600, 0.16, 0.07, 0.16)],
  foe_d04_squall_bat_hit: [o('sine', 2300, 1500, 0.08, 0.16)],
  foe_d04_squall_bat_die: [o('sine', 2200, 900, 0.22, 0.13), n('lowpass', 700, 300, 0.07, 0.26, 0.24)],
  // It growls in its belly.
  foe_d04_hailer_tell: [o('sawtooth', 58, 96, 0.44, 0.13, 0, { vib: [13, 90] }), n('lowpass', 160, 520, 0.42, 0.34)],
  foe_d04_hailer_hit: [n('bandpass', 700, 320, 0.14, 0.26, 0, { q: 1.2 })],
  foe_d04_hailer_die: [n('highpass', 3200, 5200, 0.55, 0.13), o('sine', 660, 880, 0.12, 0.08, 0.3), o('sine', 880, 1175, 0.16, 0.07, 0.42)],
  // The sail cracks.
  foe_d04_storm_husk_tell: [n('bandpass', 420, 1300, 0.16, 0.26, 0, { q: 1.8 }), n('highpass', 1600, 3600, 0.05, 0.3, 0.26)],
  foe_d04_storm_husk_hit: [o('triangle', 760, 700, 0.12, 0.18), n('bandpass', 1300, 600, 0.08, 0.2, 0, { q: 2 })],
  foe_d04_storm_husk_die: [n('bandpass', 1200, 240, 0.5, 0.26, 0, { q: 1.6 }), o('triangle', 620, 580, 0.1, 0.14, 0.42), o('triangle', 480, 440, 0.12, 0.12, 0.54)],
  // A breath drawn through brass; its end comes back from far away.
  foe_d04_echo_eye_tell: [o('triangle', 196, 392, 0.34, 0.2), n('bandpass', 400, 900, 0.3, 0.1, 0, { q: 3 })],
  foe_d04_echo_eye_hit: [o('triangle', 330, 318, 0.2, 0.2), o('triangle', 330, 318, 0.2, 0.07, 0.26)],
  foe_d04_echo_eye_die: times([0, 0.24, 0.48, 0.72], (t, i) => o('triangle', 330 - i * 14, 290 - i * 14, 0.2, 0.22 / (i + 1), t)).concat(knock(160)),

  // Two hums that are nearly the same, and beat.
  foe_d05_sand_mite_tell: [o('sine', 200, 330, 0.5, 0.18), o('sine', 207, 344, 0.5, 0.18), o('square', 1200, 1900, 0.05, 0.05, 0.4)],
  foe_d05_sand_mite_hit: [o('triangle', 860, 820, 0.1, 0.2), o('square', 1720, 1680, 0.03, 0.05)],
  foe_d05_sand_mite_die: times([0, 0.1, 0.2, 0.32], (t, i) => o('triangle', 1000 - i * 130, 940 - i * 130, 0.06, 0.2, t)).concat([o('sine', 200, 80, 0.4, 0.14, 0.1)]),
  // The key clicks, faster and higher.
  foe_d05_dune_skitter_tell: times([0, 0.1, 0.18, 0.25, 0.31, 0.36, 0.4], (t, i) => o('square', 700 + i * 130, 760 + i * 130, 0.025, 0.11, t)),
  foe_d05_dune_skitter_hit: [o('triangle', 640, 600, 0.12, 0.2), o('square', 1500, 1400, 0.03, 0.05)],
  foe_d05_dune_skitter_die: [o('sine', 300, 1400, 0.12, 0.14), o('sine', 380, 1700, 0.12, 0.12, 0.1)].concat(times([0.26, 0.38, 0.56], (t, i) => o('square', 800 - i * 160, 760 - i * 160, 0.03, 0.1, t))),
  // A buzz that climbs its own ladder.
  foe_d05_spark_wisp_tell: [o('sawtooth', 100, 260, 0.36, 0.09, 0, { vib: [31, 120] }), n('highpass', 3000, 6000, 0.3, 0.1)],
  foe_d05_spark_wisp_hit: [n('highpass', 5200, 2600, 0.07, 0.22), o('triangle', 1700, 1650, 0.05, 0.1)],
  foe_d05_spark_wisp_die: [n('highpass', 6000, 1400, 0.3, 0.2), o('sawtooth', 240, 50, 0.3, 0.09)],
  // The coil hums, from its tail to its head.
  foe_d05_shellback_tell: [o('sawtooth', 120, 240, 0.48, 0.09), o('sine', 120, 240, 0.48, 0.2)],
  foe_d05_shellback_hit: [o('triangle', 430, 300, 0.1, 0.22), n('lowpass', 1500, 700, 0.06, 0.16)],
  foe_d05_shellback_die: times([0, 0.07, 0.13, 0.18, 0.24, 0.32], (t, i) => o('sine', 900 - i * 110, 640 - i * 90, 0.09, 0.14, t)),
  // Three notes, one above the other, as the face climbs.
  foe_d05_relay_turret_tell: [o('square', 262, 262, 0.1, 0.08), o('square', 330, 330, 0.1, 0.08, 0.13), o('square', 392, 400, 0.18, 0.09, 0.26)],
  foe_d05_relay_turret_hit: [o('sine', 520, 505, 0.26, 0.22), o('triangle', 1300, 1280, 0.08, 0.07)],
  foe_d05_relay_turret_die: [o('square', 392, 392, 0.08, 0.08), o('square', 330, 330, 0.08, 0.08, 0.12), o('square', 262, 250, 0.1, 0.08, 0.24), o('sine', 520, 500, 0.5, 0.22, 0.4)],
  // Ratchet, tooth by tooth.
  foe_d05_citadel_golem_tell: times([0, 0.11, 0.22, 0.33, 0.44], (t, i) => o('square', 170 + i * 34, 180 + i * 34, 0.04, 0.16, t)).concat([n('lowpass', 240, 600, 0.5, 0.2)]),
  foe_d05_citadel_golem_hit: knock(200, 0.28),
  foe_d05_citadel_golem_die: [n('lowpass', 900, 160, 0.5, 0.3), o('triangle', 120, 50, 0.24, 0.34, 0.16), o('triangle', 700, 660, 0.06, 0.14, 0.6)],

  // Many small taps, then a hiss.
  foe_d06_crypt_eye_tell: times([0, 0.05, 0.11, 0.16, 0.23, 0.28, 0.35], (t, i) => o('square', 900 + (i % 3) * 160, 860 + (i % 3) * 160, 0.02, 0.09, t)).concat([n('highpass', 2600, 5200, 0.3, 0.08, 0.2)]),
  foe_d06_crypt_eye_hit: [o('triangle', 520, 420, 0.08, 0.2), n('lowpass', 1300, 700, 0.06, 0.14)],
  foe_d06_crypt_eye_die: [n('highpass', 5200, 1800, 0.4, 0.14), o('sine', 620, 180, 0.4, 0.14)],
  // The beak clatters.
  foe_d06_grave_mite_tell: times([0, 0.055, 0.11, 0.165, 0.22, 0.275, 0.33, 0.385], (t) => n('bandpass', 1500, 1200, 0.025, 0.3, t)),
  foe_d06_grave_mite_hit: [o('triangle', 980, 900, 0.05, 0.2), n('bandpass', 1500, 1000, 0.05, 0.2)],
  foe_d06_grave_mite_die: times([0, 0.08, 0.15, 0.21, 0.26, 0.4], (t, i) => o('triangle', 1100 - i * 110, 1040 - i * 110, 0.05, 0.18, t)),
  // Dry knocks on wood.
  foe_d06_bone_warden_tell: times([0, 0.16, 0.32], (t, i) => o('triangle', 220 + i * 26, 170 + i * 26, 0.08, 0.3, t)).concat(times([0, 0.16, 0.32], (t) => n('lowpass', 900, 400, 0.04, 0.22, t))),
  foe_d06_bone_warden_hit: [o('triangle', 760, 690, 0.06, 0.2), n('lowpass', 1200, 500, 0.05, 0.18)],
  foe_d06_bone_warden_die: times([0, 0.07, 0.15], (t, i) => o('triangle', 820 - i * 120, 760 - i * 120, 0.06, 0.18, t)).concat([o('triangle', 150, 70, 0.22, 0.34, 0.3), n('lowpass', 700, 200, 0.2, 0.26, 0.3)]),
  // A wet finger round the rim of a glass.
  foe_d06_wraith_tell: [o('sine', 860, 900, 0.62, 0.16, 0, { vib: [5, 9] }), o('sine', 1320, 1350, 0.62, 0.06)],
  foe_d06_wraith_hit: [o('sine', 1320, 1180, 0.16, 0.16), o('triangle', 2640, 2400, 0.05, 0.06)],
  foe_d06_wraith_die: [o('sine', 880, 430, 0.6, 0.18), o('sine', 1320, 640, 0.5, 0.07), o('triangle', 2200, 2180, 0.1, 0.08, 0.5)],
  // Cloth, and a long breath.
  foe_d06_mist_veil_tell: [n('bandpass', 500, 1500, 0.5, 0.24), o('sine', 300, 380, 0.5, 0.06)],
  foe_d06_mist_veil_hit: [n('lowpass', 1500, 500, 0.12, 0.26), o('sine', 700, 620, 0.1, 0.1)],
  foe_d06_mist_veil_die: [n('bandpass', 1400, 300, 0.5, 0.2), o('sine', 520, 1240, 0.5, 0.14, 0.1)],
};
