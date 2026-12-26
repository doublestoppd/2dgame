// Sound for the scenes: short cues of music written to a length, single effects, and beds (air, water, birds)
// whose voices can be stopped one at a time. Notes and effects use the notation of src/platform/audio/songs.ts and
// are added to its two tables, so the audio engine needs to know nothing about scenes.

import { noteFreq, SFX, TRACKS, type Inst, type SfxLayer, type Track } from '../../platform/audio/songs';

const SOFT: Inst = { w: 'sine', v: 0.24, env: 'soft', vib: 10 };
const LOW: Inst = { w: 'triangle', v: 0.2, env: 'soft' };
const OFF: Inst = { w: 'sine', v: 0, env: 'soft' };
const BOX: Inst = { w: 'sine', v: 0.2, env: 'pluck' };

const steps = (s: string): number => s.split(/[\s|]+/).filter(Boolean).length;
/** Bars of rest after a cue: tracks loop, and a cue must never come round again. */
const TAIL = 160;
/** A cue of up to three voices, each padded to one length. No drums. */
function cue(stepSeconds: number, inst: Track['inst'], l: string, h = '', b = '', echo = 0.5): Track {
  const n = Math.max(steps(l), steps(h), steps(b)) + TAIL;
  const fill = (s: string): string => `${s} ${'. '.repeat(n - steps(s))}`.trim();
  return { bpm: 30 / stepSeconds, echo, inst, patterns: { A: { l: fill(l), h: fill(h), b: fill(b), d: fill('') } }, order: ['A'] };
}

/** The lake: the first six notes of the title tune at half speed. The breach: its first three, made low and minor. */
export const LAKE_MOTIF = 'd5 - a4 - f#4 a4 d5 e5 - - -';
export const BREACH_MOTIF = 'd3 - a2 - f2 - - -';

export const CINEMA_TRACKS: Record<string, Track> = {
  // Before the title: the motif once, air, and its last two notes when Nell looks out.
  cue_dawn: cue(0.625, { l: SOFT, h: { ...LOW, v: 0.07 }, b: { ...LOW, v: 0.12 } },
    `${LAKE_MOTIF} . . . . . d5 - e5 - - .`,
    'a3 - - - - - - - b3 - - - - - . . a3 - - - - .',
    'd3 - - - - - - - g2 - - - - - . . d3 - - - - .'),
  // The breach: a drone that beats slowly against itself, the motif, its ghost an octave up.
  cue_breach: cue(0.6, { l: { w: 'triangle', v: 0.26, env: 'soft', vib: 5 }, h: { w: 'p12', v: 0.035, env: 'soft', vib: 34 }, b: { w: 'triangle', v: 0.2, env: 'soft', vib: 14 } },
    `. . . . . . . . ${BREACH_MOTIF} . . . . . . . . ${BREACH_MOTIF} . . . . . . . . . . . . ${BREACH_MOTIF}`,
    `d3 ${'- '.repeat(30)} d3 ${'- '.repeat(20)} a2 ${'- '.repeat(18)}`,
    `d2 ${'- '.repeat(15)} d2 ${'- '.repeat(15)} d2 ${'- '.repeat(15)} d2 ${'- '.repeat(15)}`, 0.35),
  // The motif alone, for a look he gives the water.
  cue_vaelkor: cue(0.6, { l: { w: 'triangle', v: 0.26, env: 'soft', vib: 8 }, h: OFF, b: OFF }, BREACH_MOTIF),
  // The same three notes an octave higher, turned to major on the last: one tune all along.
  cue_mended: cue(0.6, { l: SOFT, h: { ...SOFT, v: 0.11 }, b: { ...LOW, v: 0.16 } }, `d4 - a3 - f#3 - - - ${LAKE_MOTIF} d5 - - -`, '. . . . . . . . a4 - f#4 - d4 f#4 a4 b4 - - - a4 - - -', 'd3 - - - - - - - d3 - - - b2 - - - a2 - - d3 - - -'),
  // A soul in the air: three high held notes. Told of Oswin, the third is missing; at the end of the game it comes.
  cue_soul: cue(0.5, { l: { ...SOFT, v: 0.15 }, h: { ...SOFT, v: 0.07 }, b: OFF }, 'a5 - - - - - d6 - - - - - - . . . .', '. . f#5 - - - - - a5 - - - - . . . .', '', 0.65),
  cue_soul_whole: cue(0.5, { l: { ...SOFT, v: 0.15 }, h: { ...SOFT, v: 0.07 }, b: { ...LOW, v: 0.08 } }, 'a5 - - - - - d6 - - - - - f#6 - - - - - - - -', '. . f#5 - - - - - a5 - - - d6 - - - - - - - -', '. . . . . . . . . . . . d4 - - - - - - - -', 0.65),
  // Land turning green: the motif rising, one more voice with every ring (a ring each 1.2 s from 0.8 s).
  cue_green: cue(0.4, { l: { ...SOFT, v: 0.18 }, h: { ...SOFT, v: 0.11 }, b: { ...LOW, v: 0.18 } },
    '. . d4 - f#4 a4 - b4 d5 - e5 f#5 - a5 d6 - - - - -', '. . . . . d4 - f#4 a4 - b4 d5 - e5 a5 - - - - -', '. . . . . . . . d3 - - g3 - - d3 - - - - -', 0.45),
  // A thing long ago, on a music box; the second breaks off.
  cue_memory: cue(0.36, { l: BOX, h: { ...BOX, v: 0.1 }, b: { ...BOX, v: 0.12 } },
    'a4 . d5 . f#5 . e5 d5 | b4 . d5 . a4 . . . | g4 . b4 . d5 . c#5 b4 | a4 - - -', '. f#4 . a4 . a4 . . | . g4 . b4 . f#4 . . | . d4 . g4 . g4 . . | . e4 . .', 'd3 - - - - - - - | g3 - - - d3 - - - | g3 - - - - - - - | a3 - - -', 0.4),
  cue_memory_open: cue(0.36, { l: BOX, h: { ...BOX, v: 0.1 }, b: { ...BOX, v: 0.12 } }, 'a4 . d5 . f#5 . e5 d5 | b4 . d5 . a4 . . . | g4 . b4 . d5 .', '. f#4 . a4 . a4 . . | . g4 . b4 . f#4 . . | . d4 . g4', 'd3 - - - - - - - | g3 - - - d3 - - - | g3 - - -', 0.4),
  // The Veil's own tune, one voice of it, because somebody lives here.
  cue_wash: cue(30 / 76, { l: { w: 'sine', v: 0.2, env: 'soft', vib: 16 }, h: OFF, b: OFF }, 'c#5 - - - f#5 - - e5 d5 - - - a4 - - . c#5 - - - a5 - - g#5 f5 - - - c#5 - - .', '', '', 0.55),
  // The last picture: the ending's first phrase slowly, then a chord that stays.
  cue_last: cue(0.42, { l: SOFT, h: { ...SOFT, v: 0.08 }, b: { ...LOW, v: 0.16 } },
    `e5 - g5 - c6 - b5 a5 g5 - - d5 g5 - - . e5 - a5 - g5 - f5 e5 g5 ${'- '.repeat(23)}`, `g4 - - - e4 - - - d4 - - - b4 - - - c5 - - - a4 - - - e5 ${'- '.repeat(23)}`, `c3 - - - a2 - - - g2 - - - g2 - - - a2 - - - f2 - g2 - c3 ${'- '.repeat(23)}`),
};

// ------------------------------------------------------------------ effects
const o = (w: Inst['w'], f: number, f2: number, d: number, v: number, at = 0, extra: Partial<SfxLayer> = {}): SfxLayer => ({ w, f, f2, d, v, at, ...extra });
const n = (flt: SfxLayer['flt'], f: number, f2: number, d: number, v: number, at = 0, extra: Partial<SfxLayer> = {}): SfxLayer => ({ w: 'noise', flt, f, f2, d, v, at, ...extra });
/** A bird: quick slides between notes, `gap` seconds apart. */
const bird = (notes: string, len: number, gap: number, v: number, lift = 1.12): SfxLayer[] =>
  notes.split(' ').flatMap((m, i) => (m === '.' ? [] : [o('sine', noteFreq(m), noteFreq(m) * lift, len, v, i * gap, { a: 0.012 })]));

export const CINEMA_SFX: Record<string, SfxLayer[]> = {
  reel_tick: [o('square', 1700, 1500, 0.012, 0.05), n('highpass', 4000, 4000, 0.01, 0.07)],
  grass_step: [n('bandpass', 1700, 700, 0.1, 0.16, 0, { q: 0.8, a: 0.02 }), n('lowpass', 260, 120, 0.08, 0.26, 0.02), n('highpass', 4200, 5200, 0.12, 0.035, 0.06, { a: 0.03 })],
  cloth: [n('bandpass', 700, 1600, 0.2, 0.1, 0, { a: 0.07, q: 0.8 })],
  wand_drop: [o('triangle', 940, 880, 0.05, 0.2), o('triangle', 610, 590, 0.07, 0.12, 0.004), o('triangle', 900, 860, 0.03, 0.07, 0.13)],
  drip: [o('sine', 620, 1250, 0.07, 0.16, 0, { a: 0.004 }), o('sine', 900, 1500, 0.05, 0.05, 0.09)],
  crown_drop: [0, 0.34, 0.8, 1.44].flatMap((at, i) => [o('triangle', 1480 - i * 20, 1470 - i * 20, 0.5 - i * 0.08, 0.17 - i * 0.035, at), o('sine', 2217, 2210, 0.36, 0.07 - i * 0.015, at), n('highpass', 5000, 5000, 0.015, 0.12 - i * 0.03, at)]),
  peg: [o('square', 1300, 900, 0.016, 0.08), n('bandpass', 2400, 1800, 0.02, 0.12)],
  flap: [n('lowpass', 900, 240, 0.09, 0.26, 0, { a: 0.01 }), n('bandpass', 1300, 600, 0.12, 0.08, 0.05, { a: 0.03 })],
  latch: [o('square', 700, 520, 0.014, 0.05), n('bandpass', 2200, 1500, 0.02, 0.07, 0.07)],
  sky_crack: [n('highpass', 2600, 5200, 0.04, 0.34), n('bandpass', 1500, 500, 0.2, 0.2, 0.01, { q: 1.4 }), o('triangle', 170, 60, 0.18, 0.24, 0.01)],
  heartbeat: [o('sine', 78, 44, 0.16, 0.5), o('sine', 66, 40, 0.18, 0.36, 0.24), o('triangle', 156, 88, 0.1, 0.1), o('triangle', 132, 80, 0.1, 0.07, 0.24)],
  breath_in: [n('bandpass', 700, 1700, 0.55, 0.07, 0, { a: 0.4, q: 1 })],
  wand_hum: [o('sine', 330, 660, 1.3, 0.1, 0, { a: 0.5, vib: [7, 22] }), o('triangle', 165, 330, 1.3, 0.08, 0, { a: 0.5 })],
  wing: [0, 0.09, 0.18, 0.28].map((at) => n('bandpass', 900, 500, 0.06, 0.1, at, { a: 0.02, q: 0.8 })),
  puff_out: [n('bandpass', 1100, 400, 0.12, 0.1, 0, { a: 0.02, q: 0.7 })],
  // Voices of the beds.
  bird_a: bird('e6 g6 e6 . b6', 0.07, 0.1, 0.05),
  bird_b: bird('c7 c7 c7 a6', 0.045, 0.085, 0.035, 0.9),
  bird_c: bird('g5 . d6', 0.16, 0.13, 0.04, 1.05),
  wave_a: [n('lowpass', 420, 900, 2.6, 0.085, 0, { a: 1.1 }), n('bandpass', 1500, 900, 1.5, 0.018, 0.9, { a: 0.6, q: 0.6 })],
  wave_b: [n('lowpass', 520, 760, 2.2, 0.065, 0, { a: 0.9 }), n('bandpass', 2100, 1300, 1, 0.012, 0.8, { a: 0.4, q: 0.6 })],
  air_low: [n('bandpass', 260, 420, 3.2, 0.13, 0, { a: 1.5, q: 0.9 })],
  air_high: [n('bandpass', 620, 1100, 2.4, 0.07, 0, { a: 1.1, q: 1.6 })],
  air_hush: [n('lowpass', 230, 170, 2.2, 0.075, 0, { a: 1 })],
};

/** One voice of a bed: an effect that comes round every `every` seconds, give or take `spread`. */
export interface Voice { sfx: string; every: number; spread: number; first: number }
/** Air, water and birds under a scene. ["bed", id] starts one, ["voice", name, false] stops a single voice of it. */
export const BEDS: Record<string, Record<string, Voice>> = {
  amb_lake: {
    waves: { sfx: 'wave_a', every: 3.4, spread: 0.7, first: 0 },
    lap: { sfx: 'wave_b', every: 2.9, spread: 0.8, first: 1.5 },
    bird1: { sfx: 'bird_a', every: 3.1, spread: 1.2, first: 0.3 },
    bird2: { sfx: 'bird_b', every: 4.3, spread: 1.4, first: 1.7 },
    bird3: { sfx: 'bird_c', every: 5.2, spread: 1.6, first: 2.8 },
  },
  amb_wind: {
    low: { sfx: 'air_low', every: 2.3, spread: 0.3, first: 0 },
    high: { sfx: 'air_high', every: 4.1, spread: 1.5, first: 1.2 },
  },
  amb_hush: { air: { sfx: 'air_hush', every: 3, spread: 0.2, first: 0 } },
};

Object.assign(TRACKS, CINEMA_TRACKS);
Object.assign(SFX, CINEMA_SFX);
