// The carved eye opens and finds him; the picture blinks, and what was hidden here is seen: writing, sleepers, those who
// made the stone; all of it goes into the wand, and the eye closes. (Its picture: src/platform/fx/tablet/revelation.ts)
import type { Gift } from './gift';
import { air, glass, tone } from './voices';

/** A lid falls: soft, close to the ear. */
const lid = (at = 0): ReturnType<typeof air>[] => [air(700, 160, 0.16, 0.2, at, { flt: 'lowpass', a: 0.03 }), tone(98, 62, 0.16, 0.16, at)];
/** Hammers on stone, from very long ago. */
const tap = (at: number, f: number, v: number): ReturnType<typeof air>[] => [tone(f, f * 0.985, 0.3, v, at, { w: 'triangle', a: 0.001 }), tone(f * 2.4, f * 2.4, 0.09, v * 0.6, at, { a: 0.001 })];

export const revelation: Gift = {
  out: 0.8, show: 1.0, fold: 3.05, into: 3.8, end: 4.3,
  marks: { sweep: 1.25, turn: 2.35, shut: 3.72 },
  sounds: [[0, 'gift_revelation_wake'], [0.82, 'gift_revelation_lid'], [1.05, 'gift_revelation_still'], [1.25, 'gift_revelation_sweep'], [1.7, 'gift_revelation_work'], [2.35, 'gift_revelation_turn'], [3.05, 'gift_fold'], [3.5, 'gift_revelation_lid'], [3.8, 'gift_into_revelation']],
  voices: {
    // It looks here, it looks there: two small notes that ask.
    gift_revelation_wake: [tone(110, 123.5, 0.8, 0.12, 0, { a: 0.35, vib: [5, 14] }), air(500, 1500, 0.22, 0.08, 0.02, { a: 0.1 }), ...glass('e5', 0.05, 0.22, 0.4), ...glass('g#5', 0.05, 0.4, 0.4), ...glass('b5', 0.07, 0.6, 0.6)],
    gift_revelation_lid: lid(),
    // Nothing is left but a breath and a very high thread.
    gift_revelation_still: [tone(1760, 1760, 1.6, 0.014, 0, { a: 0.5, vib: [4, 5] }), tone(220, 220, 1.6, 0.06, 0, { a: 0.6 }), tone(329.6, 329.6, 1.6, 0.04, 0.0, { a: 0.7 }), air(900, 500, 1.5, 0.05, 0, { a: 0.6, q: 1.4 })],
    // The ring goes out and touches one thing after the other.
    gift_revelation_sweep: [air(1200, 5200, 0.8, 0.08, 0, { a: 0.2, q: 1.2 }), ...['a5', 'c#6', 'e6', 'b5', 'a6', 'g#6', 'c#7'].flatMap((n, i) => glass(n, 0.042, 0.06 + i * 0.1, 0.7))],
    // (In step with the hammers of the picture.)
    gift_revelation_work: [...tap(0, 1318, 0.05), ...tap(0.233, 988, 0.05), ...tap(0.467, 1318, 0.045)],
    // They look at him: a chord like a held breath.
    gift_revelation_turn: [...[220, 329.6, 440, 554.4].map((f, i) => tone(f, f, 1.2, 0.06 - i * 0.006, i * 0.05, { a: 0.35, vib: [5, 8] })), ...glass('e6', 0.05, 0.3, 0.9)],
  },
};
