// Voices: Shattered Fortress, Fractured Temple, Shattered Veil. Every warning rises.
import { n, o, type SfxLayer } from '../songs';

const knock = (hz: number, vol = 0.24): SfxLayer[] => [o('triangle', hz, hz * 0.6, 0.08, vol), n('lowpass', 1200, 500, 0.06, vol)];
export const VOICES: Record<string, SfxLayer[]> = {
  // Iron drawn over stone, and a breath through a bucket.
  foe_d07_slag_crawler_tell: [n('bandpass', 1100, 2600, 0.26, 0.2, 0, { q: 7 }), o('square', 150, 240, 0.24, 0.07, 0.04)],
  foe_d07_slag_crawler_hit: [o('triangle', 520, 480, 0.12, 0.2), o('square', 1240, 1180, 0.05, 0.05)],
  foe_d07_slag_crawler_die: [o('triangle', 520, 470, 0.1, 0.2), o('triangle', 390, 350, 0.1, 0.18, 0.13), n('highpass', 2400, 900, 0.3, 0.14, 0.1), o('triangle', 260, 240, 0.12, 0.14, 0.27)],
  // Click, click, clack.
  foe_d07_cinder_bat_tell: [o('square', 900, 1000, 0.03, 0.09), o('square', 1100, 1220, 0.03, 0.09, 0.09), o('square', 1400, 1700, 0.06, 0.1, 0.18)],
  foe_d07_cinder_bat_hit: [o('triangle', 1500, 1350, 0.08, 0.16), o('square', 2300, 2100, 0.03, 0.05)],
  foe_d07_cinder_bat_die: [o('triangle', 1500, 1300, 0.06, 0.16), o('triangle', 1100, 1000, 0.08, 0.16, 0.12), o('triangle', 820, 760, 0.1, 0.12, 0.26)],
  // A cloth cracks in the wind; the call is a bugle that has lost its bugler.
  foe_d07_rift_turret_tell: [n('bandpass', 500, 1500, 0.1, 0.26, 0, { q: 2 }), n('bandpass', 700, 2100, 0.12, 0.26, 0.14, { q: 2 })],
  foe_d07_rift_turret_call: [o('square', 392, 392, 0.1, 0.07), o('square', 523, 523, 0.1, 0.07, 0.12), o('square', 659, 670, 0.24, 0.08, 0.24)],
  foe_d07_rift_turret_hit: [n('bandpass', 1500, 700, 0.1, 0.28, 0, { q: 2 })],
  foe_d07_rift_turret_die: [o('triangle', 300, 200, 0.1, 0.2), n('bandpass', 1300, 260, 0.4, 0.22, 0.08, { q: 2 })],
  // Bricks leaning, mortar trickling.
  foe_d07_bastion_guard_tell: [n('lowpass', 320, 900, 0.34, 0.32), o('triangle', 90, 150, 0.32, 0.2)],
  foe_d07_bastion_guard_hit: knock(240),
  foe_d07_bastion_guard_die: [0, 0.08, 0.15, 0.24, 0.36].map((t, i) => o('triangle', 260 - i * 28, 130, 0.09, 0.2, t)).concat([n('lowpass', 900, 260, 0.45, 0.24)]),
  // Something heavy rolls round in a pot.
  foe_d07_magma_golem_tell: [o('sine', 90, 170, 0.4, 0.3, 0, { vib: [11, 40] }), o('triangle', 340, 420, 0.06, 0.12, 0.3)],
  foe_d07_magma_golem_hit: [o('sine', 330, 310, 0.16, 0.26), o('triangle', 830, 800, 0.08, 0.09)],
  foe_d07_magma_golem_die: [o('sine', 200, 60, 0.4, 0.3), o('sine', 420, 400, 0.24, 0.16, 0.12), n('lowpass', 1400, 200, 0.35, 0.26)],
  // A gurgle in a pipe.
  foe_d07_seam_mite_tell: [0, 0.07, 0.13, 0.18].map((t, i) => o('sine', 180 + i * 70, 260 + i * 90, 0.06, 0.24, t)),
  foe_d07_seam_mite_hit: knock(420, 0.2),
  foe_d07_seam_mite_die: [o('triangle', 480, 220, 0.12, 0.2), n('lowpass', 800, 200, 0.4, 0.26, 0.08, { q: 4 })],

  // Cloth, slowly torn.
  foe_d08_phase_mite_tell: [n('highpass', 1200, 4200, 0.3, 0.12), o('sine', 500, 1100, 0.26, 0.09, 0.05)],
  foe_d08_phase_mite_hit: [o('sine', 1250, 640, 0.09, 0.18), n('highpass', 3000, 2000, 0.05, 0.12)],
  foe_d08_phase_mite_die: [n('highpass', 4200, 900, 0.34, 0.14), o('sine', 1100, 160, 0.3, 0.14)],
  // A flint, twice, and the lamp takes.
  foe_d08_veil_acolyte_tell: [n('highpass', 4000, 3600, 0.03, 0.2), n('highpass', 4400, 4000, 0.03, 0.2, 0.12), o('sine', 620, 980, 0.18, 0.12, 0.2)],
  foe_d08_veil_acolyte_hit: [n('lowpass', 1500, 600, 0.09, 0.26), o('triangle', 440, 330, 0.08, 0.12)],
  foe_d08_veil_acolyte_die: [o('sine', 980, 320, 0.4, 0.13), n('highpass', 3400, 1200, 0.3, 0.1, 0.1)],
  // The same step twice, once from here and once from there.
  foe_d08_riftbound_sentinel_tell: [o('sawtooth', 130, 200, 0.18, 0.1), o('sawtooth', 260, 400, 0.2, 0.05, 0.2)],
  foe_d08_riftbound_sentinel_hit: [o('triangle', 620, 580, 0.1, 0.18), o('triangle', 940, 900, 0.12, 0.08, 0.07)],
  foe_d08_riftbound_sentinel_die: [o('triangle', 620, 300, 0.2, 0.2), o('triangle', 930, 450, 0.26, 0.1, 0.16), n('highpass', 2600, 800, 0.3, 0.12, 0.1)],
  // It draws back its bell; a child laughs in there.
  foe_d08_echo_wisp_tell: [o('sine', 660, 880, 0.24, 0.13), o('sine', 1320, 1760, 0.24, 0.05)],
  foe_d08_echo_wisp_ring: [o('sine', 1046, 1040, 0.5, 0.2), o('sine', 2093, 2080, 0.3, 0.07), o('triangle', 1568, 1560, 0.16, 0.06)],
  foe_d08_echo_wisp_call: [0, 0.09, 0.18, 0.3].map((t, i) => o('triangle', [1200, 1350, 1200, 1500][i]!, [1300, 1250, 1300, 1420][i]!, 0.06, 0.07, t)),
  foe_d08_echo_wisp_hit: [o('sine', 880, 860, 0.2, 0.2), o('triangle', 1870, 1840, 0.08, 0.06)],
  foe_d08_echo_wisp_die: [o('sine', 880, 420, 0.5, 0.2), o('sine', 1320, 640, 0.4, 0.07, 0.05)],
  // Stone on stone, each piece settling on the next.
  foe_d08_fracture_golem_tell: [n('lowpass', 240, 700, 0.4, 0.34), o('sawtooth', 60, 110, 0.38, 0.1)],
  foe_d08_fracture_golem_hit: knock(180, 0.28),
  foe_d08_fracture_golem_die: [0, 0.1, 0.19, 0.3, 0.44, 0.6].map((t, i) => o('triangle', 200 - i * 14, 90, 0.12, 0.24, t)).concat([n('lowpass', 700, 180, 0.7, 0.26)]),
  // A hinge that wants oil.
  foe_d08_gloom_eye_tell: [o('sawtooth', 210, 520, 0.34, 0.06, 0, { vib: [19, 70] }), n('bandpass', 900, 1700, 0.3, 0.06, 0, { q: 6 })],
  foe_d08_gloom_eye_hit: [o('triangle', 300, 200, 0.07, 0.26), n('lowpass', 1800, 700, 0.05, 0.2)],
  foe_d08_gloom_eye_die: [o('sawtooth', 420, 130, 0.4, 0.06, 0, { vib: [15, 60] }), o('triangle', 160, 80, 0.14, 0.32, 0.36), n('lowpass', 900, 260, 0.14, 0.3, 0.36)],

  // Paper, folded sharp.
  foe_veil_mote_tell: [n('highpass', 2600, 4600, 0.06, 0.16), n('highpass', 3200, 5400, 0.08, 0.18, 0.12)],
  foe_veil_mote_hit: [n('highpass', 3600, 2400, 0.09, 0.2)],
  foe_veil_mote_die: [n('highpass', 5200, 1400, 0.4, 0.13), o('sine', 1500, 700, 0.2, 0.05)],
  // A steel point finds its place, then the hum of the leg.
  foe_veil_stalker_tell: [o('triangle', 1900, 1900, 0.05, 0.12), o('sine', 420, 760, 0.32, 0.12, 0.06)],
  foe_veil_stalker_hit: [o('triangle', 1250, 1200, 0.14, 0.17), o('sine', 2500, 2450, 0.08, 0.05)],
  foe_veil_stalker_die: [o('triangle', 1250, 600, 0.2, 0.17), o('triangle', 830, 780, 0.12, 0.14, 0.18), n('highpass', 2400, 1200, 0.2, 0.1, 0.16)],
  // One pipe of an organ, and pages.
  foe_veil_wisp_tell: [o('square', 294, 294, 0.12, 0.05), o('square', 370, 370, 0.12, 0.05, 0.12), o('square', 440, 445, 0.16, 0.06, 0.24), n('highpass', 2400, 4200, 0.24, 0.08)],
  foe_veil_wisp_hit: [n('lowpass', 1300, 500, 0.08, 0.3), n('highpass', 3600, 2600, 0.06, 0.1)],
  foe_veil_wisp_die: [o('square', 440, 440, 0.12, 0.05), o('square', 349, 349, 0.12, 0.05, 0.12), o('square', 294, 280, 0.3, 0.05, 0.24), n('highpass', 4200, 1600, 0.4, 0.08)],
  // Roots, pulled tight.
  foe_veil_shardling_tell: [n('bandpass', 400, 1300, 0.34, 0.22, 0, { q: 4 }), o('sine', 160, 280, 0.32, 0.14)],
  foe_veil_shardling_hit: [n('lowpass', 900, 350, 0.1, 0.32), n('highpass', 3200, 2400, 0.05, 0.08)],
  foe_veil_shardling_die: [n('lowpass', 1100, 200, 0.45, 0.32), o('triangle', 220, 90, 0.26, 0.16, 0.06), n('highpass', 3600, 1800, 0.3, 0.07, 0.1)],
  // Somebody calls from very far up.
  foe_veil_lurker_tell: [o('sine', 380, 620, 0.36, 0.13, 0, { vib: [6, 40] }), n('bandpass', 700, 1500, 0.3, 0.06, 0.04, { q: 5 })],
  foe_veil_lurker_hit: [o('sine', 560, 380, 0.16, 0.18, 0, { vib: [9, 60] })],
  foe_veil_lurker_die: [o('sine', 480, 1300, 0.6, 0.13, 0, { vib: [5, 50] })],
  // Sand runs, the frame groans.
  foe_veil_warden_tell: [n('highpass', 2800, 4400, 0.36, 0.1), o('sawtooth', 80, 140, 0.34, 0.1)],
  foe_veil_warden_hit: [o('sine', 1680, 1640, 0.14, 0.16), o('triangle', 240, 160, 0.08, 0.18)],
  foe_veil_warden_die: [n('highpass', 5200, 2200, 0.5, 0.2), o('sine', 1680, 900, 0.18, 0.14), o('triangle', 180, 80, 0.2, 0.24, 0.1)],
  // Very old, very slow, and there is a bell in the tower.
  foe_veil_husk_tell: [o('sawtooth', 56, 104, 0.45, 0.13, 0, { vib: [7, 60] }), o('sine', 784, 790, 0.3, 0.06, 0.14)],
  foe_veil_husk_hit: knock(200, 0.28),
  foe_veil_husk_die: [o('sawtooth', 100, 44, 0.5, 0.13), o('sine', 784, 600, 0.6, 0.08), 0.16, 0.3].flatMap((x) => (typeof x === 'number' ? [o('triangle', 220, 100, 0.12, 0.2, x)] : [x])),
};
