// Sounds of the gateway, memory and Veil scenes (src/content/scenes/c_*.ts), added to the table of effects like
// those of sound.ts. The scenes bring this file in themselves.
import { noteFreq, SFX, type SfxLayer } from '../../platform/audio/songs';

const tone = (f: number, f2: number, d: number, v: number, at = 0, extra: Partial<SfxLayer> = {}): SfxLayer => ({ w: 'sine', f, f2, d, v, at, ...extra });
const air = (f: number, f2: number, d: number, v: number, at = 0, extra: Partial<SfxLayer> = {}): SfxLayer => ({ w: 'noise', flt: 'bandpass', f, f2, d, v, at, ...extra });
/** One tooth of a music box. */
const box = (note: string): SfxLayer[] => { const f = noteFreq(note); return [tone(f, f, 0.9, 0.16, 0, { a: 0.004 }), tone(f * 2, f * 2, 0.4, 0.05, 0, { a: 0.003 }), tone(f * 5.4, f * 5.4, 0.05, 0.03)]; };

/** A lamp coming on, one note each: the tune of the memories, and it does not come home. */
const LAMP_NOTES = ['a4', 'd5', 'f#5', 'e5', 'd5', 'b4', 'd5', 'g5'];
export const GATE_SFX: Record<string, SfxLayer[]> = {
  ...Object.fromEntries(LAMP_NOTES.map((n, i) => [`lamp_${i + 1}`, box(n)])),
  // One long breath drawn in, rising, that stops as if it had been cut.
  gate_drink: [tone(82, 330, 3.2, 0.17, 0, { a: 1.4, vib: [5, 9] }), tone(123, 495, 3.2, 0.08, 0.1, { a: 1.8, vib: [6, 7] }), air(280, 2600, 3.2, 0.12, 0, { a: 2.2, q: 1.1 })],
  socket: [tone(noteFreq('a6'), noteFreq('a6'), 0.5, 0.11, 0, { a: 0.002 }), tone(noteFreq('d7'), noteFreq('d7'), 0.35, 0.05, 0.05, { a: 0.002 }), air(5200, 5200, 0.012, 0.1)],
  // The washing line pulled straight.
  line_hum: [tone(196, 233, 1.3, 0.13, 0, { w: 'triangle', a: 0.01, vib: [16, 6] }), tone(392, 466, 0.7, 0.05, 0, { a: 0.01 })],
  stone_go: [{ w: 'noise', flt: 'lowpass', f: 420, f2: 70, d: 0.9, v: 0.34, at: 0 }, tone(70, 34, 0.5, 0.3), air(900, 260, 0.35, 0.1, 0.05)],
  grip: [{ w: 'noise', flt: 'lowpass', f: 900, f2: 180, d: 0.09, v: 0.34, at: 0 }, tone(130, 70, 0.1, 0.24)],
};
Object.assign(SFX, GATE_SFX);
