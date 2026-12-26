// Small tools for the pieces of the country (a_*.ts). Like helpers.ts they only build notation.

import type { Piece, Section } from '../format';
import { chart, chord, noteName } from '../helpers';
import { noteToMidi } from '../songs';

/**
 * A bass line over a chart. Like fig(), but everything stays low: 1 is the bass note of the chord at or above
 * `floor`, 2, 3 ... the chord tones above it. Nothing goes above d4.
 */
export function low(chords: string, figure: string, floor: string): string {
  const f0 = noteToMidi(floor)!;
  const figs = figure.split('|').map((f) => f.trim().split(/\s+/));
  return chart(chords).map((cs, i) => {
    const f = figs[i % figs.length]!;
    const units = f.filter((t) => !/^[vx]\d/.test(t)).length;
    let pos = 0;
    return f.map((tok) => {
      if (/^[vx]\d/.test(tok)) return tok;
      const c = chord(cs[Math.min(cs.length - 1, Math.floor((pos / units) * cs.length))]!);
      pos++;
      const m = /^(~?)([1-9])([!,'%]*)$/.exec(tok);
      if (!m) return tok;
      let n = f0 + ((((c.bass - f0) % 12) + 12) % 12);
      for (let k = 1; k < Number(m[2]); k++) {
        do n++;
        while (!c.tones.some((t) => (t + c.root) % 12 === n % 12));
      }
      while (n > 62) n -= 12;
      return m[1] + noteName(n) + m[3];
    }).join(' ');
  }).join(' | ');
}

/**
 * Bars of different length by turns (4/4, 3/4, 4/4 ...). The format knows one metre per section, so every bar
 * becomes a section of its own: `name`1, `name`2 ... The unit (x) and the loudness (v) are carried across.
 */
export function turns(name: string, bars: number, lens: number[], parts: Record<string, string | string[]>, extra: Partial<Section> = {}): { sections: Record<string, Section>; order: string[] } {
  const cut = (src: string): string[] => {
    const cells = src.split('|').map((b) => b.trim());
    let x = '';
    let v = '';
    return cells.map((cell) => {
      const out = `${x} ${v} ${cell}`.trim();
      for (const t of cell.split(/\s+/)) {
        if (/^x\d+$/.test(t)) x = t;
        const m = /^v(\d+(?:\.\d+)?)(?:>(\d+(?:\.\d+)?)\/.*)?$/.exec(t);
        if (m) v = `v${m[2] ?? m[1]}`;
      }
      return out;
    });
  };
  const sections: Record<string, Section> = {};
  const order: string[] = [];
  const cells = Object.entries(parts).map(([k, s]) => [k, (Array.isArray(s) ? s : [s]).map(cut)] as const);
  for (let i = 0; i < bars; i++) {
    const id = `${name}${i + 1}`;
    const p: Record<string, string | string[]> = {};
    for (const [k, versions] of cells) {
      const mine = versions.map((c) => c[i % c.length]!);
      p[k] = mine.length === 1 ? mine[0]! : mine;
    }
    sections[id] = { ...extra, bars: 1, bar: lens[i % lens.length]!, parts: p };
    order.push(id);
  }
  return { sections, order };
}

/** Bars taken from two lines by turns: the first from a, the second from b, the third from a ... */
export function weave(a: string, b: string): string {
  const y = b.split('|');
  return a.split('|').map((x, i) => (i % 2 ? y[i]! : x).trim()).join(' | ');
}

/**
 * A line and then the same line from its end to its beginning. Notes are written "c5:4" (length in units), rests
 * ".:2"; `unit` is the number of steps in a unit and `bar` the units in a bar, where no note may cross the line.
 */
export function mirror(src: string, unit: number, bar: number, how: 'both' | 'back' | 'there' = 'both'): string {
  const there = src.trim().split(/\s+/);
  const back = [...there].reverse();
  const list = how === 'both' ? [...there, ...back] : how === 'back' ? back : there;
  let pos = 0;
  return `x${unit} ${list.map((tok) => {
    const [n, d] = tok.split(':') as [string, string];
    const len = Number(d);
    const text = `${pos > 0 && pos % bar === 0 ? '| ' : ''}${n}${(n === '.' ? ' .' : ' -').repeat(len - 1)}`;
    pos += len;
    return text;
  }).join(' ')}`;
}

/** The same line so many octaves higher or lower: for an instrument that walks along with the tune. */
export function octave(line: string, by: number): string {
  return line.replace(/([a-g][#b]?)(\d)/g, (_, name: string, o: string) => `${name}${Number(o) + by}`);
}

/**
 * Standing still, the same players play more softly: every named part gets a calm copy at so much of its loudness,
 * and the part itself sounds whenever it is not calm. Both read the same notes, so nothing jumps when they change over.
 */
export function gentle(piece: Piece, calm: Record<string, number>): Piece {
  const parts = { ...piece.parts };
  const sections: Record<string, Section> = {};
  for (const [k, by] of Object.entries(calm)) {
    const p = parts[k]!;
    parts[`${k}_calm`] = { ...p, v: (p.v ?? 1) * by, layer: 'calm' };
    parts[k] = { ...p, layer: '!calm' };
  }
  const copy = <T>(from: Record<string, T> | undefined): Record<string, T> | undefined => {
    if (!from) return from;
    const out = { ...from };
    for (const k of Object.keys(calm)) if (k in from) out[`${k}_calm`] = from[k]!;
    return out;
  };
  for (const [id, s] of Object.entries(piece.sections)) {
    const auto = s.auto?.flatMap((a) => (a.part in calm ? [a, { ...a, part: `${a.part}_calm` }] : [a]));
    sections[id] = { ...s, ...(s.parts && { parts: copy(s.parts)! }), ...(s.fills && { fills: copy(s.fills)! }), ...(auto && { auto }) };
  }
  return { ...piece, parts, sections };
}
