// Voices: the open country.
import { n, o, type SfxLayer } from '../songs';

export const VOICES: Record<string, SfxLayer[]> = {
  // Two scrapes of a hoof on rock, then a snort.
  foe_ledge_ram_tell: [o('triangle', 210, 150, 0.06, 0.3), n('bandpass', 1500, 700, 0.09, 0.2, 0, { q: 1.5 }), o('triangle', 230, 160, 0.06, 0.3, 0.2), n('bandpass', 1600, 800, 0.09, 0.2, 0.2, { q: 1.5 }), n('lowpass', 700, 260, 0.16, 0.34, 0.38)],
  // Horn on horn.
  foe_ledge_ram_hit: [o('square', 190, 170, 0.05, 0.14), o('triangle', 520, 480, 0.09, 0.2), n('lowpass', 900, 300, 0.08, 0.26)],
  foe_ledge_ram_die: [o('sawtooth', 330, 260, 0.42, 0.13, 0, { vib: [11, 130] }), n('bandpass', 900, 600, 0.36, 0.1, 0, { q: 2 })],
};
