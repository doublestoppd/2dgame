// The family of motifs. Every one is a short row of scale degrees (8 = the tonic an octave up), so that it can be
// written in any key, mode, metre and speed. What each means, and where it is hidden, is in the score plan; the
// score checker finds them again in the finished pieces (findMotif).

import { MODES, pitchClass, type Mode } from './format';
import { noteName } from './helpers';
import { noteToMidi } from './songs';

export interface Motif {
  degrees: number[];
  /** Relative lengths of its first form. */
  rhythm: number[];
  about: string;
}

export const MOTIFS = {
  /** Falls to the third, climbs back and past where it began: he goes out, and comes home changed. From the title tune. */
  hero: { degrees: [8, 5, 3, 5, 8, 9, 10], rhythm: [2, 2, 1, 1, 1, 1, 2], about: 'the hero, the road out and home' },
  /** Two barks, a jump and a tumble. */
  dog: { degrees: [5, 5, 8, 6, 5, 3], rhythm: [1, 1, 1, 1, 1, 1], about: 'the dog' },
  /** A careful sentence that climbs, reaches, and stops one note before it is finished. */
  oswin: { degrees: [1, 2, 3, 5, 4], rhythm: [1, 1, 1, 2, 3], about: 'Oswin and the promise he is not sure of' },
  /**
   * A cradle that is pushed once and left to itself: down a fifth, up a fourth, down a third, up a step, each swing
   * smaller than the last, and then it lies down. Short-long, short-long, long-short, rest. In minor a lament, in
   * major a lullaby: it is the same people.
   */
  veil: { degrees: [5, 1, 4, 2, 3, 1], rhythm: [1, 2, 1, 2, 2, 4], about: "Vaelkor's people" },
  /** Two open leaps and the way down: a boat lifting and settling. */
  lake: { degrees: [1, 5, 9, 8, 5], rhythm: [2, 1, 2, 1, 3], about: 'the lake' },
} as const satisfies Record<string, Motif>;

export type MotifId = keyof typeof MOTIFS;

/** Midi note of a scale degree, `tonic` being degree 1 (for example "b3"). */
export function degree(tonic: string, mode: Mode, d: number): number {
  const set = MODES[mode];
  const k = d - 1;
  return noteToMidi(tonic)! + set[((k % set.length) + set.length) % set.length]! + 12 * Math.floor(k / set.length);
}

/** The motif as notation: motif('hero', 'd4', 'major', 4) with `unit` steps for a rhythm value of 1. */
export function motif(id: MotifId, tonic: string, mode: Mode, unit: number): string {
  const m = MOTIFS[id];
  return m.degrees.map((d, i) => `${noteName(degree(tonic, mode, d))}${' -'.repeat(m.rhythm[i]! * unit - 1)}`).join(' ');
}

/** Scale position of a midi note counted from a fixed point, or null when it is not in the scale. */
function place(n: number, key: string, mode: Mode): number | null {
  const set = MODES[mode];
  const rel = n - pitchClass(key);
  const i = set.indexOf(((rel % 12) + 12) % 12);
  return i < 0 ? null : i + set.length * Math.floor(rel / 12);
}

/**
 * Where a motif's shape (its scale steps, at any height, speed and rhythm) is heard in a row of notes.
 * `exact` asks that it also starts on the right degree of the scale.
 */
export function findMotif(notes: number[], key: string, mode: Mode, id: MotifId, exact = false): number[] {
  const want = MOTIFS[id].degrees;
  const size = MODES[mode].length;
  const p = notes.map((n) => place(n, key, mode));
  const out: number[] = [];
  for (let i = 0; i + want.length <= p.length; i++) {
    const first = p[i];
    if (first === null || first === undefined) continue;
    if (exact && (((first - (want[0]! - 1)) % size) + size) % size !== 0) continue;
    if (want.every((d, k) => p[i + k] !== null && p[i + k]! - first === d - want[0]!)) out.push(i);
  }
  return out;
}
