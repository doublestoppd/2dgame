// Shared by the pieces of the deep places (c_*.ts): small shorthands, and the frame every dungeon tune is hung in.
//
// A dungeon keeps its old four-part tune as its heart. What a room plays depends on how far the hero has come:
//   always   the old figure and bass, and only the first bar of the tune, answered by silence (part "call")
//   p1       the old drums, low
//   p2       a second line in the colour of this dungeon (part "cnt")
//   p3       the whole tune (part "l")
//   p4       a voice above it (part "high") and the full kit
//   danger   an ostinato and a second drum
//   hush     before the guardian's door: a heartbeat, a held tone and one note out of the guardian's own piece

import { pieceFromTrack, type Echo, type Form, type Mode, type Part, type Piece, type Section } from '../format';
import { chart, fig, pads } from '../helpers';
import { TRACKS, type Inst } from '../songs';

export type Lines = Record<string, string | string[] | null>;

/** Bars counted in eighths ("x2"). A bar that changes the unit goes back to x2 before it ends. */
export const L = (...bars: string[]): string => `x2 v7 ${bars.join(' | ')}`;
/** A silent 4/4 bar. */
export const R = 'x16 . x2';

/** Loudness of the plain old waves against the new instruments, which are all equally loud at 1: held high up, and plucked. */
const HELD: Record<string, number> = { p25: 0.24, square: 0.105, p12: 0.2, triangle: 0.11, sine: 0.1, sawtooth: 0.11 };
const PLUCKED: Record<string, number> = { p25: 0.26, square: 0.13, p12: 0.22, triangle: 0.25, sine: 0.2, sawtooth: 0.13 };
export const chip = (i: Inst, level: number, more: Partial<Part> = {}): Part => ({ inst: { chip: i }, v: Math.round((level * 100) / i.v) / 100, ...more });

/** The four parts of an old track at levels that agree with the new instruments. The bass gets an instrument with overtones. */
export function oldParts(id: string, lv: { l: number; h: number; b: number; d: number }, bass = 'pluckbass'): Record<'l' | 'h' | 'b' | 'd', Part> {
  const i = TRACKS[id]!.inst;
  return {
    l: chip(i.l, lv.l * HELD[i.l.w]!, { echo: 0.2 }), h: chip(i.h, lv.h * PLUCKED[i.h.w]!, { pan: -0.35, echo: 0.15 }),
    b: { inst: bass, v: lv.b }, d: { inst: 'drums', v: lv.d },
  };
}

/** Copies of sections for a later phase of a fight: the same music, changed in the same way everywhere. */
export function again(names: string[], mark: string, change: Partial<Section>, parts: Record<string, Lines> = {}): Record<string, Section> {
  return Object.fromEntries(names.map((n) => [`${n}${mark}`, { like: n, ...change, parts: { ...change.parts, ...parts[n] } } as Section]));
}

/** Only the first of every `every` bars; the rest is silence. */
export function firstBar(line: string, bar = 16, every = 4): string {
  return line.replace(/^(\s*[xv]\d\S*)+/, '').split('|').map((b, i) => (i % every === 0 ? `x2 v6 ${b.trim()}` : `x${bar} .`)).join(' | ');
}

/**
 * A wheel: a figure of chord digits whose length has nothing to do with the bar, rolling on over the chords.
 * `turn` starts it later in its round, so that a second pass meshes differently.
 */
export function wheel(chords: string, teeth: string, floor: string, steps = 16, turn = 0): string {
  const t = teeth.trim().split(/\s+/);
  let at = turn;
  const bars = chart(chords).map(() => `x1 ${Array.from({ length: steps }, () => t[at++ % t.length]!).join(' ')}`);
  return fig(chords, bars.join(' | '), floor);
}

export interface DungeonPlan {
  v: number;
  echo?: Echo;
  /** Second line (p2), upper voice (p4), the colour that carries the thin section, step (on the move), ostinato (danger). */
  parts: { cnt: Part; high: Part; sol: Part; step: Part; ost: Part } & Record<string, Part>;
  /** How loud the old parts are: melody, figure, bass, drums. */
  old?: { l?: number; h?: number; b?: number; d?: number };
  /** The bass sound; the plain triangle disappears on small speakers. */
  bass?: string;
  /** hum: the held tone before the door; toll: the one note of the guardian. */
  hush: { hum: string; toll: string };
  /** ch: the chords of the section, held softly by a pad while the hero is on the move. */
  sections: Record<string, Omit<Section, 'bars'> & { bars?: number; ch?: string }>;
  form: Form;
  key?: string;
  mode?: Mode;
}

/** The same note where a telephone can play it: octave 3 or 4. */
const up = (note: string): string => note.replace(/\d$/, (o) => (Number(o) < 2 ? '3' : /^[cd]/.test(note) ? '4' : '3'));

export function dungeonPiece(id: string, p: DungeonPlan): Piece {
  const old = pieceFromTrack(id, 2);
  const i = TRACKS[id]!.inst;
  const lv = { l: 1, h: 0.5, b: 0.75, d: 1.1, ...p.old };
  const sections: Record<string, Section> = {};
  for (const [name, { ch, ...s }] of Object.entries(p.sections)) {
    const base = old.sections[name];
    const merged: Section = { ...base, ...s, bars: s.bars ?? base?.bars ?? 4, parts: { ...base?.parts, ...s.parts } };
    const l = merged.parts!.l;
    const parts = merged.parts!;
    const bar = merged.bar ?? 16;
    // The second strain lets the third bar be heard too, so that the first rooms do not go round in fours.
    const every = name.endsWith('2') ? 2 : 4;
    if (l && parts.call === undefined) parts.call = Array.isArray(l) ? l.map((x) => firstBar(x, bar, every)) : firstBar(l, bar, every);
    if (ch && parts.body === undefined) parts.body = pads(ch, bar, 'd3', 'g4');
    if (!merged.like) {
      // (The octaves and the drum skin are there for small speakers, which lose the hum and the thud altogether.)
      parts.hum = `x${bar} ${p.hush.hum}+${up(p.hush.hum)} -`;
      parts.toll = `x${bar} . x2 v6 . . ${p.hush.toll} ${'- '.repeat(bar / 2 - 3)}`;
      parts.heart = `x2 e+f! . e+f, ${'. '.repeat(bar / 2 - 3)}| x2 e+f . e+f, ${'. '.repeat(bar / 2 - 3)}`;
    }
    sections[name] = merged;
  }
  return {
    ...old,
    role: 'dungeon', v: p.v,
    ...(p.echo ? { echo: p.echo } : {}),
    parts: {
      l: chip(i.l, lv.l * HELD[i.l.w]!, { layer: 'p3', echo: 0.35 }),
      call: chip(i.l, lv.l * 0.9 * HELD[i.l.w]!, { layer: '!p3', echo: 0.5 }),
      h: chip(i.h, lv.h * PLUCKED[i.h.w]!, { pan: -0.35, echo: 0.25 }),
      b: { inst: p.bass ?? 'chipbass', v: lv.b },
      d: { inst: 'drums', v: lv.d, layer: 'p1&full' },
      body: { inst: 'pad', v: 0.85, pan: 0.1, layer: 'full&!danger' },
      ...p.parts,
      cnt: { layer: 'p2', ...p.parts.cnt },
      high: { layer: 'p4&full', ...p.parts.high },
      step: { layer: 'full', ...p.parts.step },
      kit: { inst: 'drums', v: 1.2, pan: 0.15, layer: 'p4&full' },
      ost: { layer: 'danger', ...p.parts.ost },
      war: { inst: 'drums', v: 1, layer: 'danger' },
      hum: { inst: 'drone', v: 1.1, layer: 'hush' },
      toll: { inst: 'bell', v: 0.6, layer: 'hush', echo: 0.6 },
      heart: { inst: 'drums', v: 0.8, layer: 'hush' },
    },
    sections,
    form: p.form,
  };
}
