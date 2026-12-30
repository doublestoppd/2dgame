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

  // Bubbles from below.
  foe_snapper_tell: [0, 0.12, 0.22].map((t, i) => o('sine', 300 + i * 60, 500 + i * 80, 0.07, 0.2, t)),
  foe_snapper_hit: [o('sine', 280, 160, 0.1, 0.24), n('lowpass', 1600, 500, 0.1, 0.24)],
  foe_snapper_die: [n('lowpass', 1800, 300, 0.4, 0.26), ...[0.1, 0.24, 0.34].map((t, i) => o('sine', 420 - i * 80, 520 - i * 80, 0.06, 0.16, t))],
  // A thread pulled taut.
  foe_net_skimmer_tell: [o('triangle', 660, 680, 0.08, 0.2, 0, { vib: [30, 10] }), o('triangle', 880, 910, 0.1, 0.22, 0.14, { vib: [30, 10] })],
  foe_net_skimmer_hit: [o('triangle', 820, 520, 0.08, 0.22)],
  foe_net_skimmer_die: [o('triangle', 880, 220, 0.3, 0.2), n('lowpass', 1200, 300, 0.24, 0.2, 0.1)],
  // Stone on stone, and three knocks going up.
  foe_stone_golem_tell: [n('lowpass', 220, 420, 0.3, 0.34), ...[0.1, 0.26, 0.4].map((t, i) => o('triangle', 150 + i * 60, 130 + i * 60, 0.07, 0.34, t))],
  foe_stone_golem_hit: [o('triangle', 240, 150, 0.07, 0.34), n('bandpass', 900, 600, 0.05, 0.24)],
  foe_stone_golem_die: [...[0, 0.13, 0.22, 0.34, 0.5].map((t, i) => o('triangle', 230 - i * 26, 110, 0.08, 0.34, t)), n('lowpass', 700, 160, 0.6, 0.3)],
  // A cry that rises, then the fall.
  foe_stone_dropper_tell: [o('p25', 620, 960, 0.2, 0.1, 0, { vib: [18, 30] }), o('p25', 960, 900, 0.14, 0.09, 0.2)],
  foe_stone_dropper_hit: [o('p25', 900, 560, 0.12, 0.11, 0, { vib: [24, 60] })],
  foe_stone_dropper_die: [o('p25', 900, 300, 0.44, 0.11, 0, { vib: [16, 60] }), n('highpass', 2000, 900, 0.3, 0.12, 0.1)],
  // Snow under a paw, twice.
  foe_frost_wisp_tell: [n('bandpass', 2200, 3200, 0.05, 0.24, 0, { q: 4 }), n('bandpass', 2600, 3800, 0.06, 0.26, 0.15, { q: 4 })],
  foe_frost_wisp_hit: [o('p25', 1300, 900, 0.07, 0.09), n('highpass', 2600, 1800, 0.06, 0.14)],
  foe_frost_wisp_die: [o('p25', 1300, 700, 0.14, 0.09), n('highpass', 2400, 900, 0.34, 0.18, 0.05)],
  foe_post_owl_tell: [n('bandpass', 2400, 3800, 0.28, 0.24, 0, { q: 2 })],
  foe_post_owl_call: [o('sine', 330, 335, 0.16, 0.24, 0, { vib: [7, 6] }), o('sine', 300, 296, 0.26, 0.24, 0.24, { vib: [7, 6] })],
  foe_post_owl_hit: [o('sine', 480, 320, 0.1, 0.24), n('highpass', 2200, 1400, 0.06, 0.12)],
  foe_post_owl_die: [o('sine', 440, 220, 0.34, 0.24, 0, { vib: [9, 20] }), n('highpass', 2200, 900, 0.3, 0.12, 0.1)],
  foe_floe_tusker_tell: [o('p12', 84, 112, 0.4, 0.22, 0, { vib: [11, 60] }), n('lowpass', 300, 700, 0.34, 0.2)],
  foe_floe_tusker_call: [o('p12', 90, 70, 0.4, 0.26, 0, { vib: [13, 90] }), n('lowpass', 420, 240, 0.4, 0.26)],
  foe_floe_tusker_hit: [o('p12', 120, 80, 0.14, 0.2)],
  foe_floe_tusker_die: [o('p12', 100, 46, 0.6, 0.22, 0, { vib: [9, 80] }), n('lowpass', 700, 160, 0.5, 0.24, 0.2)],

  // Sand under a ball, then the tock.
  foe_sand_skitter_tell: [n('lowpass', 500, 1300, 0.26, 0.24), o('triangle', 320, 420, 0.05, 0.24, 0.26)],
  foe_sand_skitter_hit: [o('triangle', 380, 240, 0.07, 0.28), n('highpass', 2400, 1600, 0.05, 0.12)],
  foe_sand_skitter_die: [o('triangle', 380, 180, 0.12, 0.28), n('lowpass', 1400, 300, 0.4, 0.26, 0.08)],
  // A rattle.
  foe_jar_cobra_tell: [0, 0.042, 0.084, 0.126, 0.168, 0.21, 0.252].map((t, i) => n('highpass', 3000 + i * 160, 3600 + i * 200, 0.026, 0.12 + i * 0.012, t)),
  foe_jar_cobra_hit: [n('highpass', 3200, 1800, 0.1, 0.18), o('p25', 420, 260, 0.08, 0.09)],
  foe_jar_cobra_die: [o('triangle', 900, 500, 0.06, 0.24), n('highpass', 3200, 1200, 0.4, 0.18), o('triangle', 700, 300, 0.1, 0.18, 0.12)],
  foe_glass_tick_tell: [0, 0.05, 0.1, 0.15, 0.2].map((t, i) => o('sine', 1800 + i * 150, 1820 + i * 150, 0.05, 0.13, t)),
  foe_glass_tick_hit: [o('sine', 2200, 1900, 0.07, 0.16), o('triangle', 3100, 2700, 0.05, 0.08, 0.03)],
  foe_glass_tick_die: [0, 0.05, 0.09, 0.16, 0.26].map((t, i) => o('sine', 2500 - i * 200, 2300 - i * 240, 0.07, 0.15, t)),
  // The breath goes in; there is fire in it.
  foe_ember_crawler_tell: [n('bandpass', 200, 900, 0.36, 0.3, 0, { q: 1.2, a: 0.1 }), n('highpass', 2600, 3600, 0.04, 0.16, 0.3)],
  foe_ember_crawler_hit: [n('bandpass', 900, 500, 0.09, 0.3, 0, { q: 1.6 }), o('p12', 150, 100, 0.09, 0.14)],
  foe_ember_crawler_die: [n('lowpass', 1600, 200, 0.6, 0.3), n('highpass', 3400, 2000, 0.3, 0.12, 0.1), o('p12', 140, 56, 0.4, 0.14)],
  foe_crucible_snail_tell: [o('sine', 110, 170, 0.14, 0.3), o('sine', 130, 210, 0.16, 0.3, 0.18), n('highpass', 2400, 3400, 0.14, 0.1, 0.3)],
  foe_crucible_snail_hit: [o('triangle', 330, 320, 0.2, 0.28), o('sine', 660, 650, 0.14, 0.12)],
  foe_crucible_snail_die: [o('triangle', 260, 250, 0.7, 0.3), o('sine', 522, 510, 0.5, 0.14), n('highpass', 3000, 1000, 0.5, 0.12, 0.1)],
  foe_cinder_imp_tell: [0, 0.11, 0.22].map((t, i) => o('p25', 420 + i * 160, 560 + i * 180, 0.07, 0.11, t)),
  foe_cinder_imp_hit: [o('p25', 700, 420, 0.1, 0.11), n('lowpass', 1200, 500, 0.08, 0.2)],
  foe_cinder_imp_die: [o('p25', 700, 240, 0.24, 0.11), n('lowpass', 1500, 200, 0.4, 0.3, 0.08)],
  // Something large under the mud.
  foe_bog_slime_tell: [o('sine', 90, 130, 0.14, 0.34), o('sine', 100, 160, 0.18, 0.36, 0.22)],
  foe_bog_slime_hit: [o('sine', 190, 100, 0.12, 0.32), n('lowpass', 700, 300, 0.1, 0.24)],
  foe_bog_slime_die: [o('sine', 160, 60, 0.5, 0.34), n('lowpass', 600, 160, 0.4, 0.26, 0.1), o('sine', 900, 500, 0.4, 0.08, 0.3)],
  foe_stilt_croaker_tell: [o('p12', 120, 170, 0.12, 0.2, 0, { vib: [26, 60] }), o('p12', 140, 210, 0.2, 0.22, 0.16, { vib: [26, 60] })],
  foe_stilt_croaker_call: [o('p12', 140, 128, 0.2, 0.13, 0, { vib: [28, 70] })],
  foe_stilt_croaker_hit: [o('p12', 210, 130, 0.11, 0.18)],
  foe_stilt_croaker_die: [o('p12', 190, 70, 0.4, 0.18, 0, { vib: [20, 80] }), o('triangle', 600, 300, 0.05, 0.18, 0.3), o('triangle', 480, 240, 0.05, 0.18, 0.4)],
  foe_gnat_cloud_tell: [o('p12', 190, 300, 0.5, 0.12, 0, { vib: [31, 30] }), o('p12', 226, 340, 0.44, 0.08, 0.06, { vib: [27, 30] })],
  foe_gnat_cloud_hit: [o('p12', 320, 260, 0.1, 0.11, 0, { vib: [34, 80] })],
  foe_gnat_cloud_die: [o('p12', 300, 420, 0.4, 0.07, 0, { vib: [30, 60] })],
  // Zip.
  foe_rift_mite_tell: [o('p25', 500, 1400, 0.12, 0.11), o('p25', 700, 1700, 0.1, 0.09, 0.16)],
  foe_rift_mite_hit: [o('p25', 1200, 600, 0.08, 0.11)],
  foe_rift_mite_die: [o('p25', 1500, 260, 0.2, 0.11), o('sine', 900, 200, 0.2, 0.12)],
  // Two notes that never meet.
  foe_veil_shade_tell: [o('triangle', 294, 311, 0.3, 0.2, 0, { vib: [6, 6] }), o('triangle', 370, 392, 0.3, 0.2, 0.16, { vib: [6, 6] })],
  foe_veil_shade_hit: [o('triangle', 440, 330, 0.1, 0.22), o('triangle', 554, 415, 0.1, 0.16, 0.05)],
  foe_veil_shade_die: [o('triangle', 370, 366, 0.5, 0.2), o('triangle', 294, 290, 0.5, 0.2), o('sine', 588, 580, 0.6, 0.1, 0.1)],
  foe_moss_slime_tell: [o('sine', 110, 180, 0.22, 0.28), n('lowpass', 500, 1300, 0.14, 0.12, 0.16)],
  foe_moss_slime_hit: [o('sine', 210, 110, 0.12, 0.3), n('lowpass', 800, 300, 0.08, 0.2)],
  foe_moss_slime_die: [o('sine', 180, 80, 0.28, 0.3), n('lowpass', 900, 200, 0.24, 0.22, 0.05)],
  // Six quick feet.
  foe_tunnel_beetle_tell: [0, 0.05, 0.1, 0.15, 0.2, 0.25].map((t, i) => o('triangle', 420 + i * 40, 380 + i * 40, 0.03, 0.2, t)),
  foe_tunnel_beetle_hit: [o('p12', 180, 110, 0.1, 0.18), n('lowpass', 900, 400, 0.08, 0.2)],
  foe_tunnel_beetle_die: [0, 0.1, 0.2, 0.3, 0.4].map((t, i) => o('sine', 300 - i * 40, 150 - i * 16, 0.08, 0.26, t)),
  foe_roost_bat_tell: [o('sine', 900, 1500, 0.4, 0.1, 0, { vib: [9, 20] })],
  foe_roost_bat_call: [o('sine', 1500, 1540, 0.3, 0.1, 0, { vib: [12, 30] })],
  foe_roost_bat_hit: [o('sine', 1800, 1200, 0.08, 0.12), n('bandpass', 1400, 800, 0.07, 0.2, 0, { q: 1.4 })],
  foe_roost_bat_die: [o('sine', 1700, 500, 0.3, 0.11, 0, { vib: [14, 60] }), n('bandpass', 1200, 500, 0.2, 0.18, 0.05)],
  // Stone that is dragged.
  foe_rock_crab_tell: [n('lowpass', 260, 620, 0.3, 0.34), o('triangle', 200, 260, 0.05, 0.28, 0.3)],
  foe_rock_crab_hit: [o('triangle', 280, 180, 0.07, 0.34), n('bandpass', 1000, 700, 0.05, 0.24)],
  foe_rock_crab_die: [o('triangle', 260, 120, 0.1, 0.34), n('lowpass', 900, 200, 0.4, 0.32, 0.05), o('triangle', 340, 200, 0.06, 0.24, 0.18)],
  foe_rime_bat_tell: [o('sine', 1200, 1420, 0.16, 0.12, 0, { vib: [26, 60] }), o('sine', 1300, 1560, 0.16, 0.13, 0.2, { vib: [26, 60] })],
  foe_rime_bat_hit: [o('triangle', 1900, 1500, 0.06, 0.16), n('highpass', 4200, 3000, 0.06, 0.14)],
  foe_rime_bat_die: [n('highpass', 5200, 2400, 0.34, 0.18), ...[0, 0.05, 0.12].map((t, i) => o('triangle', 2300 - i * 340, 1500, 0.07, 0.14, t))],
  foe_glass_shard_tell: [o('sine', 523, 526, 0.3, 0.2), o('sine', 659, 662, 0.24, 0.16, 0.14)],
  foe_glass_shard_call: [o('sine', 523, 522, 0.6, 0.1, 0, { vib: [5, 5] })],
  foe_glass_shard_hit: [o('sine', 659, 656, 0.4, 0.16), o('triangle', 1318, 1310, 0.1, 0.06)],
  foe_glass_shard_die: [n('highpass', 4200, 2200, 0.24, 0.16), o('sine', 523, 500, 1, 0.16), o('sine', 659, 640, 0.6, 0.1, 0.05)],
  // Sand that begins to run.
  foe_sand_lurker_tell: [n('bandpass', 900, 2600, 0.44, 0.24, 0, { q: 1.4, a: 0.16 }), o('p12', 90, 120, 0.12, 0.16, 0.34)],
  foe_sand_lurker_hit: [o('p12', 160, 100, 0.09, 0.18), n('highpass', 2400, 1600, 0.05, 0.14)],
  foe_sand_lurker_die: [o('p12', 150, 60, 0.3, 0.18), n('bandpass', 2200, 600, 0.6, 0.22, 0.1, { q: 1.2 })],
  // His own stroke, an octave down.
  foe_gloom_shade_tell: [n('bandpass', 420, 1100, 0.24, 0.26, 0, { q: 1.6, a: 0.06 }), o('sine', 98, 131, 0.28, 0.24)],
  foe_gloom_shade_hit: [o('sine', 150, 80, 0.14, 0.3), n('bandpass', 700, 300, 0.1, 0.2, 0, { q: 1.6 })],
  foe_gloom_shade_die: [o('sine', 140, 40, 0.7, 0.3), n('lowpass', 700, 120, 0.6, 0.22)],
};
