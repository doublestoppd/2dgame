// Voices: the open country.
import { n, o, type SfxLayer } from '../songs';

const caw = (from: number, to: number, at = 0): SfxLayer[] => [o('p25', from, to, 0.16, 0.09, at, { vib: [28, 90] }), n('bandpass', 1500, 900, 0.14, 0.12, at, { q: 2 })];
const tin = (at = 0, hz = 900): SfxLayer[] => [o('p25', hz, hz * 0.78, 0.06, 0.1, at), o('triangle', hz * 2.1, hz * 2, 0.08, 0.06, at)];
export const VOICES: Record<string, SfxLayer[]> = {
  // Two scrapes of a hoof on rock, then a snort.
  foe_ledge_ram_tell: [o('triangle', 210, 150, 0.06, 0.3), n('bandpass', 1500, 700, 0.09, 0.2, 0, { q: 1.5 }), o('triangle', 230, 160, 0.06, 0.3, 0.2), n('bandpass', 1600, 800, 0.09, 0.2, 0.2, { q: 1.5 }), n('lowpass', 700, 260, 0.16, 0.34, 0.38)],
  // Horn on horn.
  foe_ledge_ram_hit: [o('square', 190, 170, 0.05, 0.14), o('triangle', 520, 480, 0.09, 0.2), n('lowpass', 900, 300, 0.08, 0.26)],
  foe_ledge_ram_die: [o('sawtooth', 330, 260, 0.42, 0.13, 0, { vib: [11, 130] }), n('bandpass', 900, 600, 0.36, 0.1, 0, { q: 2 })],

  // Something wet draws itself together.
  foe_meadow_slime_tell: [o('sine', 140, 230, 0.2, 0.26), o('sine', 230, 300, 0.1, 0.16, 0.2)],
  foe_meadow_slime_hit: [o('sine', 260, 130, 0.12, 0.3), n('lowpass', 900, 300, 0.08, 0.2)],
  foe_meadow_slime_die: [o('sine', 220, 140, 0.1, 0.28), o('sine', 300, 90, 0.2, 0.26, 0.08), n('lowpass', 1000, 240, 0.2, 0.22, 0.05)],
  // Straw is braced, then a wooden tock.
  foe_field_beetle_tell: [n('highpass', 2200, 3600, 0.18, 0.14), o('triangle', 420, 520, 0.05, 0.22, 0.24)],
  foe_field_beetle_hit: [o('triangle', 480, 320, 0.07, 0.26), n('highpass', 2600, 1800, 0.06, 0.12)],
  foe_field_beetle_die: [o('triangle', 480, 260, 0.08, 0.26), o('triangle', 360, 160, 0.12, 0.2, 0.1), n('highpass', 2800, 1200, 0.3, 0.12, 0.05)],
  foe_bucket_crab_tell: [...tin(0, 700), ...tin(0.12, 900), ...tin(0.22, 1120)],
  foe_bucket_crab_hit: tin(0, 900),
  foe_bucket_crab_die: [...tin(0, 900), ...tin(0.14, 760), ...tin(0.24, 700), ...tin(0.31, 660)],
  // A long breath in; then all of it out again.
  foe_clockhead_tell: [n('bandpass', 500, 2400, 0.5, 0.18, 0, { q: 1.6, a: 0.2 }), o('sine', 420, 640, 0.44, 0.06)],
  foe_clockhead_hit: [n('highpass', 2600, 1600, 0.1, 0.2), o('sine', 520, 380, 0.08, 0.12)],
  foe_clockhead_die: [n('highpass', 1800, 4600, 0.5, 0.14), o('sine', 520, 260, 0.3, 0.1)],
  foe_runaway_turnip_tell: [o('p25', 600, 1000, 0.08, 0.1), o('p25', 760, 1200, 0.1, 0.11, 0.14)],
  foe_runaway_turnip_hit: [o('p25', 1100, 700, 0.09, 0.12)],
  foe_runaway_turnip_die: [o('p25', 1100, 400, 0.26, 0.12), n('highpass', 2400, 1400, 0.12, 0.14, 0.1)],
  foe_sheaf_crow_tell: [n('highpass', 1800, 3600, 0.24, 0.14), o('p25', 300, 420, 0.16, 0.08, 0.12, { vib: [28, 90] })],
  foe_sheaf_crow_call: [...caw(420, 320), ...caw(450, 330, 0.2)],
  foe_sheaf_crow_hit: caw(520, 340),
  foe_sheaf_crow_die: [...caw(520, 240), n('highpass', 2200, 1000, 0.36, 0.12, 0.1)],
  // A dry flutter that grows.
  foe_dusk_bat_tell: [0, 0.07, 0.14, 0.2, 0.26].map((t, i) => n('bandpass', 700 + i * 140, 900 + i * 180, 0.05, 0.14 + i * 0.03, t, { q: 1.4 })),
  foe_dusk_bat_hit: [n('bandpass', 1200, 600, 0.09, 0.26, 0, { q: 1.2 })],
  foe_dusk_bat_die: [n('highpass', 2600, 900, 0.4, 0.14), o('triangle', 300, 160, 0.16, 0.1)],
  // It sneezes before it rolls.
  foe_bramble_hog_tell: [n('highpass', 1800, 3000, 0.05, 0.2), n('highpass', 2000, 3400, 0.05, 0.22, 0.14), n('lowpass', 500, 1200, 0.3, 0.2, 0.24)],
  foe_bramble_hog_hit: [o('p25', 900, 600, 0.08, 0.1), n('highpass', 3000, 2000, 0.05, 0.14)],
  foe_bramble_hog_die: [o('p25', 900, 420, 0.2, 0.1), n('highpass', 3400, 1600, 0.24, 0.16)],
  foe_stump_toad_tell: [o('p12', 78, 104, 0.16, 0.18, 0, { vib: [24, 80] }), o('p12', 90, 130, 0.2, 0.2, 0.2, { vib: [24, 80] })],
  foe_stump_toad_hit: [o('p12', 130, 90, 0.12, 0.18), o('triangle', 260, 180, 0.06, 0.2)],
  foe_stump_toad_die: [o('p12', 120, 60, 0.36, 0.18, 0, { vib: [18, 90] }), o('triangle', 220, 140, 0.1, 0.2, 0.2)],
  // Old wood that bends.
  foe_twig_strider_tell: [o('p12', 170, 260, 0.34, 0.1, 0, { vib: [15, 70] }), o('triangle', 700, 760, 0.03, 0.14, 0.36)],
  foe_twig_strider_hit: [o('triangle', 760, 520, 0.05, 0.24), n('highpass', 2200, 1400, 0.04, 0.16)],
  foe_twig_strider_die: [0, 0.07, 0.13, 0.22, 0.3].map((t, i) => o('triangle', 820 - i * 90, 500 - i * 50, 0.05, 0.22, t)),
};
