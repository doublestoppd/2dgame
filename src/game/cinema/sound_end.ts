// Sounds of the end of a dungeon (src/game/bossend.ts): the seal, the stone that calls, the wand that takes it in, the
// ring that wakes. Added to the table of effects like those of sound_gates.ts.
import { noteFreq, SFX, type SfxLayer } from '../../platform/audio/songs';

const tone = (f: number, f2: number, d: number, v: number, at = 0, extra: Partial<SfxLayer> = {}): SfxLayer => ({ w: 'sine', f, f2, d, v, at, ...extra });
const air = (f: number, f2: number, d: number, v: number, at = 0, extra: Partial<SfxLayer> = {}): SfxLayer => ({ w: 'noise', flt: 'bandpass', f, f2, d, v, at, ...extra });
/** A struck glass: the note and two high partials that go at once. */
const glass = (note: string, v: number, at = 0, d = 0.7): SfxLayer[] => { const f = noteFreq(note); return [tone(f, f, d, v, at, { a: 0.003 }), tone(f * 2.76, f * 2.76, d * 0.3, v * 0.3, at, { a: 0.002 }), tone(f * 5.4, f * 5.4, 0.05, v * 0.2, at)]; };

/** The eight stones climb a scale: the first is low, the last an octave up. */
const ROOTS = ['c3', 'd3', 'e3', 'f3', 'g3', 'a3', 'b3', 'c4'];
const OVER = [1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
/** The wand draws it in: one long climb, with a grace note for every stone it has, quicker and quicker, cut off at the top. */
function rise(n: number): SfxLayer[] {
  const f = noteFreq(ROOTS[n - 1]!);
  const out = [
    tone(f / 2, f * 2, 1.55, 0.15, 0, { a: 0.7, vib: [6, 10] }), tone(f * 0.75, f * 3, 1.55, 0.07, 0.04, { a: 1, vib: [7, 8] }),
    tone(f / 2, f, 1.55, 0.07, 0, { w: 'triangle', a: 0.9 }), air(300, 5200, 1.55, 0.1 + n * 0.006, 0, { a: 1.25, q: 1.2 }),
  ];
  const many = 4 + n;
  for (let i = 0; i < many; i++) out.push(tone(f * 2 * OVER[i % 7]!, f * 2 * OVER[i % 7]!, 0.22, 0.05, 1.34 * (1 - (1 - i / many) ** 1.7), { a: 0.004 }));
  return out;
}
/** And it is there: a deep blow, open fifths, one voice more for every second stone, and splinters of light above. */
function chord(n: number): SfxLayer[] {
  const f = noteFreq(ROOTS[n - 1]!);
  const out = [tone(f / 2, f / 4, 0.7, 0.34), air(180, 60, 0.5, 0.3, 0, { flt: 'lowpass' }), air(6000, 2400, 0.5, 0.07, 0.01, { a: 0.01 })];
  [1, 1.5, 2, 3, 4, 6].slice(0, 2 + Math.ceil(n / 2)).forEach((q, i) => out.push(tone(f * q, f * q, 1.5 - i * 0.1, 0.1 - i * 0.011, 0.012 * i, { w: i < 2 ? 'triangle' : 'sine', a: 0.012 })));
  for (let i = 0; i < 3 + (n >> 1); i++) out.push(tone(f * 8 * [1, 1.5, 1.25, 2, 1.5, 2.5, 3][i]!, f * 8 * [1, 1.5, 1.25, 2, 1.5, 2.5, 3][i]!, 0.35, 0.025, 0.12 + i * 0.09, { a: 0.003 }));
  return out;
}

export const END_SFX: Record<string, SfxLayer[]> = {
  // Thrown back: a dull chord that bends, and a crackle.
  seal_push: [tone(196, 110, 0.32, 0.22, 0, { w: 'triangle', vib: [24, 40] }), tone(277, 156, 0.26, 0.1), air(2400, 500, 0.16, 0.2)],
  // A shot rings off it.
  seal_ring: [...glass('f#6', 0.1, 0, 0.45), ...glass('c6', 0.06, 0.02, 0.5), air(5200, 3800, 0.03, 0.14)],
  seal_crack: [air(3800, 1800, 0.05, 0.3), tone(920, 640, 0.09, 0.1), air(4600, 1600, 0.06, 0.32, 0.23), tone(1180, 700, 0.1, 0.1, 0.23), air(5600, 1200, 0.1, 0.36, 0.46), tone(1480, 620, 0.16, 0.12, 0.46), tone(90, 160, 0.68, 0.12, 0, { a: 0.4, vib: [18, 14] })],
  seal_break: [air(1800, 160, 0.5, 0.4, 0, { flt: 'lowpass' }), tone(150, 48, 0.42, 0.34), air(7000, 3000, 0.4, 0.16), ...glass('e7', 0.06, 0.05), ...glass('b6', 0.06, 0.13), ...glass('g6', 0.06, 0.22), ...glass('d7', 0.05, 0.33), ...glass('g7', 0.035, 0.46)],
  // Two notes, far off, the second one asking.
  stone_call: [...glass('g5', 0.045, 0, 1.1), ...glass('d6', 0.04, 0.26, 1.2), tone(noteFreq('g4'), noteFreq('g4'), 1.4, 0.03, 0, { a: 0.35 })],
  // Eight pieces, eight steps, and a hum that stays.
  ring_wake: [...['c4', 'e4', 'g4', 'a4', 'c5', 'e5', 'g5', 'c6'].flatMap((k, i) => [tone(noteFreq(k), noteFreq(k), 0.34, 0.085, i * 0.144, { w: 'triangle', a: 0.004 }), air(700 + i * 160, 300, 0.05, 0.12, i * 0.144)]), tone(65, 131, 1.5, 0.16, 0, { a: 1 }), ...glass('g6', 0.06, 1.15, 0.44)],
  ring_hum: [tone(131, 131, 1.6, 0.045, 0, { a: 0.6, vib: [3, 2] }), tone(196, 196, 1.6, 0.028, 0, { a: 0.7 }), tone(392, 392, 1.3, 0.01, 0.3, { a: 0.8 })],
  // Lifted out, and set down.
  way_out: [tone(131, 1047, 1.3, 0.12, 0, { a: 0.5, vib: [8, 10] }), tone(196, 1568, 1.3, 0.06, 0.05, { a: 0.6 }), air(500, 6500, 1.3, 0.12, 0, { a: 0.9, q: 0.9 }), ...glass('c6', 0.05, 0.35), ...glass('g6', 0.05, 0.7), ...glass('c7', 0.05, 0.88)],
  way_in: [tone(1047, 262, 0.7, 0.1, 0, { a: 0.03 }), air(5200, 500, 0.7, 0.11, 0, { q: 0.9 }), ...glass('g5', 0.07, 0.5, 0.9)],
  ...Object.fromEntries(ROOTS.flatMap((_r, i) => [[`wand_rise_${i + 1}`, rise(i + 1)], [`wand_chord_${i + 1}`, chord(i + 1)]])),
};
Object.assign(SFX, END_SFX);
