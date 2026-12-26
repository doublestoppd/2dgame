// Small tools for composers. They only build notation strings for format.ts,
// so whatever they make can also be read, printed and changed by hand.

import { noteToMidi } from './songs';
import { MODES, pitchClass, type Mode } from './format';

const NAMES = ['c', 'c#', 'd', 'd#', 'e', 'f', 'f#', 'g', 'g#', 'a', 'a#', 'b'];
export const noteName = (midi: number): string => `${NAMES[((midi % 12) + 12) % 12]}${Math.floor(midi / 12) - 1}`;

const QUALITY: Record<string, number[]> = {
  '': [0, 4, 7], m: [0, 3, 7], dim: [0, 3, 6], aug: [0, 4, 8], sus2: [0, 2, 7], sus4: [0, 5, 7], '5': [0, 7],
  '6': [0, 4, 7, 9], m6: [0, 3, 7, 9], '7': [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], m7b5: [0, 3, 6, 10],
  add9: [0, 4, 7, 14], madd9: [0, 3, 7, 14], maj9: [0, 4, 7, 11, 14], m9: [0, 3, 7, 10, 14],
};

export interface Chord {
  /** Pitch classes from the root up, as semitones above the root. */
  tones: number[];
  root: number;
  bass: number;
}

/** "F#m7", "Bb", "Dsus2", "E/G#". */
export function chord(sym: string): Chord {
  const m = /^([A-G][#b]?)([a-z0-9]*)(?:\/([A-G][#b]?))?$/.exec(sym);
  const tones = m ? QUALITY[m[2]!] : undefined;
  if (!m || !tones) throw new Error(`unknown chord "${sym}"`);
  const root = pitchClass(m[1]!);
  return { tones, root, bass: m[3] ? pitchClass(m[3]) : root };
}

/** "Bm | E . D" -> one entry per bar, each with its chords in order (a "." lengthens the chord before it). */
export function chart(src: string): string[][] {
  return src.split('|').map((b) => {
    const out: string[] = [];
    for (const t of b.trim().split(/\s+/)) out.push(t === '.' ? out[out.length - 1]! : t);
    return out;
  });
}

/** The lowest note of that pitch class at or above `floor`. */
const above = (pc: number, floor: number): number => floor + ((((pc - floor) % 12) + 12) % 12);

/**
 * Plays a figure over a chord chart. The figure is one bar (or several, separated by "|", used in turn).
 * Digits are chord tones counted upwards from the lowest root at or above `floor` (4 is the root again in a
 * triad), 0 is the bass note below them; everything else (- . marks x2 v5) is copied.
 *   fig('Bm | E', 'x2 1 3 5 3 5 3', 'b2')
 * When a bar has several chords, the figure's notes are shared out evenly in time.
 */
export function fig(chords: string, figure: string, floor: string, unitsPerBar?: number): string {
  const low = noteToMidi(floor)!;
  const figs = figure.split('|').map((f) => f.trim().split(/\s+/));
  return chart(chords).map((cs, i) => {
    const f = figs[i % figs.length]!;
    const units = unitsPerBar ?? f.filter((t) => !/^[vx]\d/.test(t)).length;
    let pos = 0;
    return f.map((tok) => {
      if (/^[vx]\d/.test(tok)) return tok;
      const c = chord(cs[Math.min(cs.length - 1, Math.floor((pos / units) * cs.length))]!);
      pos++;
      const base = above(c.root, low);
      const one = (d: string): string => {
        if (d === '0') {
          const b = above(c.bass, low - 12);
          return noteName(b);
        }
        const k = Number(d) - 1;
        return noteName(base + c.tones[k % c.tones.length]! + 12 * Math.floor(k / c.tones.length));
      };
      const m = /^(~?)([0-9](?:\+[0-9])*)([!,'%]*)$/.exec(tok);
      return m ? m[1] + m[2]!.split('+').map(one).join('+') + m[3] : tok;
    }).join(' ');
  }).join(' | ');
}

/**
 * Block chords led smoothly: every voice moves to the nearest free chord tone. `len` is the bar length in steps.
 * `voices` notes between `lo` and `hi`.
 */
export function pads(chords: string, len: number, lo: string, hi: string, voices = 3): string {
  const a = noteToMidi(lo)!;
  const b = noteToMidi(hi)!;
  let prev: number[] = [];
  return chart(chords).map((cs) => cs.map((sym, k) => {
    if (k > 0 && sym === cs[k - 1]) return null;
    const c = chord(sym);
    const pool: number[] = [];
    for (let n = a; n <= b; n++) if (c.tones.some((t) => (t + c.root) % 12 === n % 12)) pool.push(n);
    // Try every close voicing and keep the one that moves least.
    let best = pool.slice(0, voices);
    let cost = Infinity;
    const want = Math.min(voices, c.tones.length);
    const pick = (from: number, got: number[]): void => {
      if (got.length === voices) {
        const kinds = new Set(got.map((n) => n % 12));
        const third = (c.root + c.tones[1]!) % 12;
        if (kinds.size < want || !kinds.has(third) || got.some((n, i) => i > 0 && n - got[i - 1]! < 3)) return;
        const mid = (a + b) / 2;
        const moved = prev.length === voices ? got.reduce((s, n, i) => s + Math.abs(n - prev[i]!), 0) : got.reduce((s, n) => s + Math.abs(n - mid), 0) / 2;
        const spread = Math.abs(got.reduce((s, n) => s + n, 0) / voices - mid) * 0.3;
        if (moved + spread < cost) {
          cost = moved + spread;
          best = got;
        }
        return;
      }
      for (let i = from; i < pool.length; i++) pick(i + 1, [...got, pool[i]!]);
    };
    pick(0, []);
    prev = best;
    const slots = cs.length;
    let span = 1;
    while (cs[k + span] === sym) span++;
    const steps = (len / slots) * span;
    return `x1 ${best.map(noteName).join('+')}${' -'.repeat(steps - 1)}`;
  }).filter((x) => x !== null).join(' ')).join(' | ');
}

/**
 * A second voice below (or above) a melody: every note moved by so many scale steps.
 * harmony(melody, 'b', 'dorian', -2) is a third below.
 */
export function harmony(line: string, key: string, mode: Mode, steps: number): string {
  const root = pitchClass(key);
  const set = MODES[mode];
  return line.replace(/[a-g][#b]?-?\d(?![\d/>])/g, (name) => {
    const n = noteToMidi(name);
    if (n === null) return name;
    const rel = (((n - root) % 12) + 12) % 12;
    const i = set.indexOf(rel);
    if (i < 0) return name;
    const j = i + steps;
    return noteName(n - rel + set[((j % set.length) + set.length) % set.length]! + 12 * Math.floor(j / set.length));
  });
}
