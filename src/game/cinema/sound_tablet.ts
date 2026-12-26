// Sounds of the ancient tablets (src/game/tablet.ts): cold stone, the light that crosses the floor and climbs into the
// sign, the hum of a charged one, and the gift, with one voice for every spell. Added to the table of effects like those
// of sound_end.ts, which is bigger and deeper on purpose: the stones of the gateways come after this.
import { noteFreq, SFX, type SfxLayer } from '../../platform/audio/songs';

const tone = (f: number, f2: number, d: number, v: number, at = 0, extra: Partial<SfxLayer> = {}): SfxLayer => ({ w: 'sine', f, f2, d, v, at, ...extra });
const air = (f: number, f2: number, d: number, v: number, at = 0, extra: Partial<SfxLayer> = {}): SfxLayer => ({ w: 'noise', flt: 'bandpass', f, f2, d, v, at, ...extra });
const glass = (note: string, v: number, at = 0, d = 0.7): SfxLayer[] => { const f = noteFreq(note); return [tone(f, f, d, v, at, { a: 0.003 }), tone(f * 2.76, f * 2.76, d * 0.3, v * 0.3, at, { a: 0.002 })]; };
const crackle = (n: number, from: number, d: number, v: number, seed: number): SfxLayer[] => Array.from({ length: n }, (_, i) => air(1400 + ((i * 7 + seed) % 5) * 700, 500, 0.03, v * (0.6 + ((i * 3 + seed) % 4) * 0.13), from + ((i + ((i * 5 + seed) % 3) * 0.3) / n) * d));

/** The two notes each stone wakes with and gives with. */
const VOICE: Record<string, readonly [string, string, string]> = {
  flame: ['d4', 'a4', 'f#5'], frost: ['e4', 'b4', 'g5'], telekinesis: ['c4', 'g4', 'd5'], gale: ['f4', 'c5', 'a5'],
  lightning: ['g4', 'd5', 'b5'], revelation: ['a4', 'e5', 'c#6'], blink: ['b3', 'f#4', 'd#5'], echo: ['c4', 'c5', 'g5'],
};
const wake = (v: readonly string[]): SfxLayer[] => [
  tone(noteFreq(v[0]!) / 2, noteFreq(v[0]!) / 2, 1.1, 0.14, 0, { w: 'triangle', a: 0.02 }), ...v.flatMap((n, i) => glass(n, 0.075 - i * 0.012, i * 0.07, 1)),
  air(300, 1600, 0.35, 0.12, 0, { a: 0.04 }),
];
const into = (v: readonly string[]): SfxLayer[] => [
  tone(110, 55, 0.4, 0.24), air(240, 90, 0.3, 0.22, 0, { flt: 'lowpass' }), ...v.flatMap((n, i) => glass(n, 0.08 - i * 0.01, 0.02 + i * 0.05, 0.9)), tone(noteFreq(v[2]!) * 2, noteFreq(v[2]!) * 2, 0.5, 0.025, 0.2, { a: 0.004 }),
  // (The stone behind it gives way.)
  air(2600, 700, 0.07, 0.2, 0.12), air(1700, 300, 0.14, 0.16, 0.26, { flt: 'lowpass' }),
];

export const TABLET_SFX: Record<string, SfxLayer[]> = {
  // A knuckle on a wall two paces thick, and a little grit.
  tablet_dull: [tone(118, 74, 0.13, 0.26, 0, { w: 'triangle' }), air(420, 180, 0.08, 0.2, 0, { flt: 'lowpass' }), air(3200, 1800, 0.05, 0.05, 0.09), air(2700, 1500, 0.04, 0.04, 0.17)],
  tablet_touch: [tone(147, 147, 0.4, 0.14, 0, { w: 'triangle', a: 0.01 }), ...glass('a5', 0.05, 0.03, 0.5)],
  // The light pulls itself out of the body and is off over the floor.
  tablet_leave: [tone(98, 294, 0.55, 0.13, 0, { a: 0.2, vib: [9, 12] }), air(500, 3200, 0.6, 0.12, 0, { a: 0.35, q: 1.2 }), tone(294, 392, 0.9, 0.06, 0.5, { a: 0.1, vib: [12, 16] }), air(1800, 1200, 0.8, 0.05, 0.5, { a: 0.1 })],
  // Line by line: a scale that climbs with it.
  tablet_climb: [...['d4', 'e4', 'g4', 'a4', 'b4', 'd5', 'e5', 'g5', 'a5'].flatMap((n, i) => [tone(noteFreq(n), noteFreq(n), 0.3, 0.05 + i * 0.004, i * 0.17, { w: 'triangle', a: 0.006 }), air(900 + i * 240, 500, 0.03, 0.06, i * 0.17)]), tone(73, 147, 1.6, 0.14, 0, { a: 1.1 }), air(300, 2600, 1.6, 0.07, 0, { a: 1.3, q: 1.3 })],
  tablet_hum: [tone(110, 110, 1.9, 0.055, 0, { a: 0.7, vib: [2.5, 2] }), tone(165, 165, 1.9, 0.035, 0, { a: 0.8 }), tone(440, 440, 1.5, 0.01, 0.3, { a: 0.8, vib: [4, 3] })],
  ...Object.fromEntries(Object.entries(VOICE).flatMap(([id, v]) => [[`tablet_wake_${id}`, wake(v)], [`gift_into_${id}`, into(v)]])),
  // ---- the gift
  gift_wake: [tone(73, 110, 0.7, 0.18, 0, { a: 0.4, vib: [14, 8] }), air(300, 1800, 0.7, 0.12, 0, { a: 0.5 })],
  // Everything is drawn into the wand.
  gift_fold: [air(400, 5200, 0.6, 0.17, 0, { a: 0.52, q: 1 }), tone(147, 587, 0.6, 0.12, 0, { a: 0.45 }), tone(220, 1175, 0.6, 0.05, 0.02, { a: 0.5 })],
  // The stone gets hot from behind: a low roar that comes nearer, and cracks.
  gift_flame_burn: [air(120, 620, 0.75, 0.26, 0, { a: 0.6, flt: 'lowpass' }), tone(55, 82, 0.75, 0.2, 0, { a: 0.5 }), ...crackle(6, 0.1, 0.6, 0.12, 1)],
  gift_flame_out: [air(900, 180, 0.55, 0.34, 0, { flt: 'lowpass', a: 0.02 }), tone(130, 52, 0.4, 0.26), air(3200, 900, 0.3, 0.12), ...crackle(5, 0.12, 0.4, 0.1, 2)],
  // Round him: the roar passes from one side to the other and back.
  gift_flame_ring: [air(360, 900, 0.42, 0.22, 0, { a: 0.18 }), air(900, 420, 0.42, 0.22, 0.4, { a: 0.1 }), air(260, 500, 1.7, 0.15, 0.1, { flt: 'lowpass', a: 0.5 }), ...crackle(14, 0.05, 1.7, 0.1, 3)],
  gift_flame_lamps: [air(1500, 420, 0.24, 0.24), tone(196, 98, 0.2, 0.14), air(1700, 480, 0.24, 0.2, 0.13), tone(220, 110, 0.2, 0.12, 0.13)],
  gift_frost: [air(5200, 2200, 1.4, 0.1, 0, { a: 0.5 }), ...['e6', 'b6', 'g6', 'e7', 'd7'].flatMap((n, i) => glass(n, 0.045, 0.1 + i * 0.28, 0.6)), ...crackle(8, 0.2, 1.4, 0.07, 1)],
  gift_telekinesis: [tone(98, 131, 1.8, 0.16, 0, { a: 0.7, vib: [6, 6] }), tone(147, 196, 1.8, 0.07, 0.1, { a: 0.8, vib: [5, 5] }), ...crackle(6, 0.1, 1, 0.08, 4)],
  gift_gale: [air(500, 1500, 0.8, 0.2, 0, { a: 0.4 }), air(1400, 500, 0.9, 0.2, 0.7, { a: 0.3 }), tone(698, 880, 1, 0.03, 0.3, { a: 0.4, vib: [5, 14] })],
  gift_lightning: [air(4200, 900, 0.12, 0.3), tone(1200, 200, 0.12, 0.14, 0, { w: 'square' }), air(5200, 1200, 0.1, 0.26, 0.5), air(4600, 800, 0.16, 0.28, 1.05), tone(82, 41, 0.6, 0.2, 1.05), tone(120, 120, 1.7, 0.04, 0, { w: 'sawtooth', a: 0.2 })],
  gift_revelation: [...['a5', 'c#6', 'e6', 'a6'].flatMap((n, i) => glass(n, 0.05, i * 0.3, 0.9)), tone(440, 659, 1.7, 0.05, 0, { a: 0.8 }), air(3000, 7000, 1.4, 0.05, 0.1, { a: 0.7 })],
  gift_blink: [0, 0.34, 0.66, 0.96, 1.24, 1.5].flatMap((at, i) => [tone(420 + i * 90, 1500 + i * 120, 0.07, 0.1, at), tone(1500, 500 + i * 60, 0.09, 0.08, at + 0.08)]),
  gift_echo: [...glass('c5', 0.08, 0, 0.9), ...glass('c5', 0.04, 0.45, 0.9), ...glass('g5', 0.07, 0.9, 0.9), ...glass('g5', 0.035, 1.35, 0.9), tone(131, 131, 1.8, 0.07, 0, { a: 0.6 })],
};
Object.assign(SFX, TABLET_SFX);
