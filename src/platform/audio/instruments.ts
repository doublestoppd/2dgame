// The instruments: recipes for synth.ts. One oscillator with a drawn wave where possible, because every
// oscillator costs time on a slow phone. `v` levels were set by measuring (scripts/music/levels.ts), so that a
// part's own volume only has to say how it sits in the mix.

import type { InstDef } from './format';

/** Strength of each harmonic, from the fundamental up. */
export const WAVES: Record<string, number[]> = {
  flute: [1, 0.3, 0.17, 0.06, 0.03],
  whistle: [1, 0.1, 0.18, 0.03, 0.03],
  reed: [1, 0.12, 0.62, 0.1, 0.4, 0.08, 0.22, 0.05, 0.1],
  oboe: [0.55, 0.9, 1, 0.55, 0.4, 0.22, 0.14, 0.08, 0.05],
  organ: [1, 0.55, 0.35, 0.3, 0.08, 0.18, 0.04, 0.12],
  string: [1, 0.62, 0.5, 0.36, 0.3, 0.2, 0.16, 0.12, 0.09, 0.07, 0.05, 0.04],
  brass: [0.8, 1, 0.85, 0.7, 0.5, 0.35, 0.24, 0.16, 0.1, 0.06, 0.04],
  pluck: [1, 0.55, 0.42, 0.24, 0.18, 0.1, 0.07, 0.05],
  // Enough second to fifth harmonic for a phone speaker, which plays nothing below about 200 Hz.
  bass: [1, 0.7, 0.5, 0.3, 0.18, 0.1, 0.05],
  choir: [1, 0.4, 0.5, 0.12, 0.08, 0.03],
  glass: [1, 0, 0.05, 0.18, 0, 0.08],
};

const I = (d: Partial<InstDef> & Pick<InstDef, 'osc' | 'v'>): InstDef => ({ a: 0.01, d: 0.2, s: 0.7, r: 0.08, prio: 1, ...d });

export const INSTRUMENTS: Record<string, InstDef> = {
  // The chip family: the voices of the original tunes, with velocity.
  chiplead: I({ osc: [{ w: 'p25' }], v: 0.275, a: 0.006, d: 0.12, s: 0.72, r: 0.05, vib: 7, vibWait: 0.18, prio: 2 }),
  chipsoft: I({ osc: [{ w: 'square' }], v: 0.105, a: 0.008, d: 0.15, s: 0.72, r: 0.06, vib: 6, vibWait: 0.2, cut: 3800, prio: 2 }),
  chiparp: I({ osc: [{ w: 'p12' }], v: 0.22, a: 0.004, d: 0.22, s: 0, r: 0.04, ring: 0.1, prio: 0 }),
  chipbass: I({ osc: [{ w: 'triangle' }], v: 0.25, a: 0.006, d: 0.15, s: 0.75, r: 0.05, prio: 2 }),
  // Blown.
  flute: I({ osc: [{ w: 'flute' }], v: 0.126, a: 0.035, d: 0.25, s: 0.8, r: 0.12, vib: 12, vibWait: 0.28, noise: { v: 0.05, f: 2400, q: 1.2, d: 0.09 }, prio: 2 }),
  whistle: I({ osc: [{ w: 'whistle' }], v: 0.097, a: 0.025, d: 0.2, s: 0.85, r: 0.1, vib: 10, vibWait: 0.25, noise: { v: 0.03, f: 3400, q: 2, d: 0.05 }, prio: 2 }),
  reed: I({ osc: [{ w: 'reed' }], v: 0.135, a: 0.03, d: 0.2, s: 0.82, r: 0.08, vib: 7, vibWait: 0.3, cut: 2600, prio: 2 }),
  oboe: I({ osc: [{ w: 'oboe' }], v: 0.155, a: 0.03, d: 0.2, s: 0.85, r: 0.08, vib: 9, vibWait: 0.25, cut: 3200, prio: 2 }),
  brass: I({ osc: [{ w: 'brass' }], v: 0.18, a: 0.035, d: 0.22, s: 0.75, r: 0.09, cut: 700, cutTo: 2600, cutT: 0.06, vib: 5, vibWait: 0.35, prio: 2 }),
  stab: I({ osc: [{ w: 'brass' }], v: 0.36, a: 0.008, d: 0.16, s: 0.15, r: 0.06, cut: 3400, cutTo: 900, cutT: 0.09 }),
  // Struck and plucked.
  harp: I({ osc: [{ w: 'pluck' }], v: 0.18, a: 0.004, d: 0.55, s: 0, r: 0.2, ring: 0.5, cut: 3600, cutTo: 900, cutT: 0.2 }),
  lute: I({ osc: [{ w: 'pluck' }, { w: 'sawtooth', v: 0.18, fade: 0.05 }], v: 0.205, a: 0.003, d: 0.32, s: 0, r: 0.08, ring: 0.15, cut: 4200, cutTo: 800, cutT: 0.09 }),
  pizz: I({ osc: [{ w: 'string' }], v: 0.255, a: 0.003, d: 0.14, s: 0, r: 0.05, ring: 0.06, cut: 2600, cutTo: 700, cutT: 0.05 }),
  marimba: I({ osc: [{ w: 'sine' }, { w: 'sine', x: 4, v: 0.3, fade: 0.04 }], v: 0.187, a: 0.003, d: 0.26, s: 0, r: 0.06, ring: 0.2 }),
  bell: I({ osc: [{ w: 'sine' }, { w: 'sine', x: 2.76, v: 0.28, fade: 0.28 }, { w: 'sine', x: 5.4, v: 0.1, fade: 0.09 }], v: 0.095, a: 0.003, d: 1.1, s: 0, r: 0.3, ring: 0.9 }),
  musicbox: I({ osc: [{ w: 'sine' }, { w: 'sine', x: 3.01, v: 0.2, fade: 0.14 }], v: 0.133, a: 0.002, d: 0.6, s: 0, r: 0.2, ring: 0.5 }),
  // Held.
  pad: I({ osc: [{ w: 'string', det: -5 }], v: 0.073, a: 0.45, d: 0.5, s: 0.9, r: 0.7, cut: 1100, prio: 0 }),
  strings: I({ osc: [{ w: 'string' }], v: 0.1, a: 0.09, d: 0.3, s: 0.85, r: 0.18, cut: 2400, vib: 9, vibWait: 0.3 }),
  fiddle: I({ osc: [{ w: 'string' }], v: 0.148, a: 0.03, d: 0.2, s: 0.85, r: 0.08, cut: 3200, vib: 13, vibWait: 0.22, prio: 2 }),
  organ: I({ osc: [{ w: 'organ' }], v: 0.087, a: 0.02, d: 0.1, s: 0.95, r: 0.07, cut: 2400 }),
  choir: I({ osc: [{ w: 'choir' }], v: 0.093, a: 0.25, d: 0.3, s: 0.9, r: 0.35, cut: 1500, vib: 10, vibWait: 0.4 }),
  glass: I({ osc: [{ w: 'glass' }], v: 0.105, a: 0.12, d: 0.6, s: 0.6, r: 0.6, vib: 5, vibWait: 0.5 }),
  tremolo: I({ osc: [{ w: 'string' }], v: 0.24, a: 0.008, d: 0.09, s: 0.2, r: 0.04, cut: 1500, prio: 0 }),
  // Low.
  bass: I({ osc: [{ w: 'bass' }], v: 0.26, a: 0.008, d: 0.2, s: 0.7, r: 0.07, cut: 1400, prio: 2 }),
  pluckbass: I({ osc: [{ w: 'bass' }], v: 0.335, a: 0.004, d: 0.3, s: 0, r: 0.06, ring: 0.12, cut: 1800, cutTo: 500, cutT: 0.1, prio: 2 }),
  drone: I({ osc: [{ w: 'bass' }], v: 0.125, a: 0.6, d: 0.6, s: 0.9, r: 0.9, cut: 700, prio: 1 }),
  growl: I({ osc: [{ w: 'sawtooth' }, { w: 'sawtooth', det: 14, v: 0.7 }], v: 0.2, a: 0.012, d: 0.25, s: 0.6, r: 0.07, cut: 900, cutTo: 420, cutT: 0.12, prio: 2 }),
};

/** One layer of a drum: filtered noise (n) or a falling tone (w). */
export type DrumLayer =
  | { n: 'lowpass' | 'highpass' | 'bandpass'; f: number; v: number; d: number; q?: number; a?: number }
  | { w: OscillatorType; f0: number; f1: number; v: number; d: number };

export const KIT: Record<string, DrumLayer[]> = {
  // The original kit: do not change.
  k: [{ w: 'sine', f0: 150, f1: 42, v: 0.5, d: 0.15 }],
  s: [{ n: 'bandpass', f: 1900, v: 0.2, d: 0.12 }, { w: 'triangle', f0: 210, f1: 130, v: 0.14, d: 0.07 }],
  h: [{ n: 'highpass', f: 7500, v: 0.07, d: 0.035 }],
  o: [{ n: 'highpass', f: 6500, v: 0.07, d: 0.2 }],
  t: [{ w: 'sine', f0: 330, f1: 190, v: 0.22, d: 0.09 }, { n: 'bandpass', f: 900, v: 0.05, d: 0.02, q: 2 }],
  m: [{ w: 'square', f0: 1480, f1: 1470, v: 0.035, d: 0.14 }, { w: 'square', f0: 2217, f1: 2200, v: 0.025, d: 0.1 }, { n: 'highpass', f: 6000, v: 0.05, d: 0.02 }],
  c: [{ n: 'highpass', f: 4500, v: 0.1, d: 0.6 }],
  // New.
  b: [{ w: 'triangle', f0: 118, f1: 52, v: 0.5, d: 0.42 }, { n: 'lowpass', f: 420, v: 0.2, d: 0.06, a: 0.002 }],
  e: [{ w: 'sine', f0: 86, f1: 34, v: 0.55, d: 0.55 }, { n: 'lowpass', f: 260, v: 0.25, d: 0.12, a: 0.004 }],
  f: [{ w: 'triangle', f0: 190, f1: 112, v: 0.3, d: 0.22 }, { n: 'bandpass', f: 700, v: 0.09, d: 0.04, q: 0.8, a: 0.002 }],
  g: [{ n: 'bandpass', f: 1500, v: 0.12, d: 0.05, q: 0.9, a: 0.001 }, { w: 'triangle', f0: 420, f1: 330, v: 0.07, d: 0.06 }],
  x: [{ n: 'bandpass', f: 5200, v: 0.09, d: 0.055, q: 0.8, a: 0.012 }],
  z: [{ w: 'triangle', f0: 1750, f1: 1600, v: 0.1, d: 0.025 }, { n: 'bandpass', f: 2600, v: 0.08, d: 0.015, q: 1.5 }],
  w: [{ w: 'sine', f0: 980, f1: 900, v: 0.13, d: 0.06 }],
  q: [{ w: 'sine', f0: 640, f1: 580, v: 0.15, d: 0.075 }],
  y: [{ w: 'sine', f0: 3136, f1: 3130, v: 0.03, d: 0.5 }, { w: 'sine', f0: 4699, f1: 4690, v: 0.015, d: 0.25 }],
  r: [{ n: 'bandpass', f: 3000, v: 0.07, d: 0.16, q: 0.6, a: 0.05 }],
  u: [{ n: 'bandpass', f: 2600, v: 0.09, d: 0.9, q: 0.5, a: 0.8 }],
  p: [{ n: 'bandpass', f: 1300, v: 0.15, d: 0.1, q: 0.9, a: 0.004 }],
  j: [{ w: 'triangle', f0: 1244, f1: 1240, v: 0.08, d: 0.3 }, { w: 'triangle', f0: 1865, f1: 1860, v: 0.05, d: 0.16 }, { n: 'highpass', f: 5000, v: 0.05, d: 0.015 }],
};
