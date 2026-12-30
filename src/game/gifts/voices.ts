// What the sounds of the tablets are made of (../cinema/sound_tablet.ts and the gifts here).
import { noteFreq, type SfxLayer } from '../../platform/audio/songs';

export const tone = (f: number, f2: number, d: number, v: number, at = 0, extra: Partial<SfxLayer> = {}): SfxLayer => ({ w: 'sine', f, f2, d, v, at, ...extra });
export const air = (f: number, f2: number, d: number, v: number, at = 0, extra: Partial<SfxLayer> = {}): SfxLayer => ({ w: 'noise', flt: 'bandpass', f, f2, d, v, at, ...extra });
export const glass = (note: string, v: number, at = 0, d = 0.7): SfxLayer[] => { const f = noteFreq(note); return [tone(f, f, d, v, at, { a: 0.003 }), tone(f * 2.76, f * 2.76, d * 0.3, v * 0.3, at, { a: 0.002 })]; };
export const crackle = (n: number, from: number, d: number, v: number, seed: number): SfxLayer[] => Array.from({ length: n }, (_, i) => air(1400 + ((i * 7 + seed) % 5) * 700, 500, 0.03, v * (0.6 + ((i * 3 + seed) % 4) * 0.13), from + ((i + ((i * 5 + seed) % 3) * 0.3) / n) * d));
