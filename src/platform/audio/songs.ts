// Pure, DOM-free audio data for Echoes of Aldermere: the note notation, the
// original soundtrack (written as tiny pattern strings) and the sound-effect
// recipes. The Web Audio engine in ../audio.ts only plays what is described
// here, so everything in this file can be validated headlessly.
//
// Pattern notation (one string per channel, tokens separated by spaces):
//   c4 f#5 bb3   start a note (letter, optional # or b, octave)
//   -            hold the previous note one more step
//   .            rest
//   |            bar line, ignored (readability only)
//   [a b c]*3    repeat a group (no nesting); "*n" is optional
// Drum channel tokens: k kick, s snare, h closed hat, o open hat, t tom/wood,
// m metal clank, c crash, . rest.
// One step is an eighth note; a bar is 8 steps.

export const STEPS_PER_BAR = 8;

export type Wave = 'square' | 'p25' | 'p12' | 'triangle' | 'sawtooth' | 'sine';
export type Env = 'hold' | 'pluck' | 'soft';

export interface Inst {
  w: Wave;
  /** Peak gain 0..1 (before the music bus). */
  v: number;
  env: Env;
  /** Vibrato depth in cents (shared slow LFO). */
  vib?: number;
}

export interface Pattern {
  l: string;
  h: string;
  b: string;
  d: string;
}

export interface Track {
  bpm: number;
  /** Echo send amount 0..1. */
  echo?: number;
  inst: { l: Inst; h: Inst; b: Inst };
  patterns: Record<string, Pattern>;
  order: string[];
}

export interface NoteEvent {
  /** Step index inside the pattern (or track once compiled). */
  step: number;
  midi: number;
  /** Length in steps. */
  len: number;
}

export interface ParsedChannel {
  length: number;
  events: NoteEvent[];
}

export interface CompiledNote {
  freq: number;
  len: number;
}

export interface CompiledTrack {
  id: string;
  stepDur: number;
  total: number;
  echo: number;
  inst: Track['inst'];
  l: (CompiledNote | undefined)[];
  h: (CompiledNote | undefined)[];
  b: (CompiledNote | undefined)[];
  d: string[];
}

export const DRUM_TOKENS = ['k', 's', 'h', 'o', 't', 'm', 'c'] as const;

const SEMI: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };

/** "a4" -> 69, "c#5" -> 73, "bb3" -> 58. Returns null for anything else. */
export function noteToMidi(name: string): number | null {
  const m = /^([a-g])([#b]?)(-?\d)$/.exec(name.toLowerCase());
  if (!m) return null;
  const base = SEMI[m[1] ?? ''];
  if (base === undefined) return null;
  const acc = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0;
  return (Number(m[3]) + 1) * 12 + base + acc;
}

export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/** Note name -> frequency in Hz (A4 = 440). Unknown names give 0. */
export function noteFreq(name: string): number {
  const m = noteToMidi(name);
  return m === null ? 0 : midiToFreq(m);
}

/** Expands bar lines and [..]*n groups into a flat token list. */
export function expandTokens(src: string): string[] {
  const flat = src.replace(/\[([^\[\]]*)\](?:\*(\d+))?/g, (_all, body: string, n?: string) => {
    const count = n ? Math.max(1, Number(n)) : 1;
    return ` ${Array<string>(count).fill(body).join(' ')} `;
  });
  return flat.split(/[\s|]+/).filter((t) => t.length > 0);
}

/** Parses a melodic channel. Throws on a token it does not understand. */
export function parseChannel(src: string): ParsedChannel {
  const tokens = expandTokens(src);
  const events: NoteEvent[] = [];
  let open: NoteEvent | null = null;
  tokens.forEach((tok, step) => {
    if (tok === '-') {
      if (open) open.len++;
      return;
    }
    open = null;
    if (tok === '.') return;
    const midi = noteToMidi(tok);
    if (midi === null) throw new Error(`bad note token "${tok}" at step ${step}`);
    open = { step, midi, len: 1 };
    events.push(open);
  });
  return { length: tokens.length, events };
}

/** Parses a drum channel into one token per step ('' = rest). */
export function parseDrums(src: string): string[] {
  return expandTokens(src).map((tok, step) => {
    if (tok === '.' || tok === '-') return '';
    if (!(DRUM_TOKENS as readonly string[]).includes(tok)) throw new Error(`bad drum token "${tok}" at step ${step}`);
    return tok;
  });
}

// ---------------------------------------------------------------------------
// Composition helpers (they only build notation strings).

const bars = (...b: string[]): string => b.join(' | ');
/** Up-and-back arpeggio filling one bar. */
const ar = (a: string, b: string, c: string): string => `[${a} ${b} ${c} ${b}]*2`;
/** Off-beat comping filling one bar. */
const off = (a: string, b: string): string => `[. ${a} ${b} ${a}]*2`;
/** Bass figures, one bar each. */
const walk = (r: string, f: string): string => `${r} - - ${f} ${r} - ${f} -`;
const pulse = (r: string, f: string): string => `[${r} . ${r} ${f}]*2`;
const long = (r: string): string => `${r} - - - - - - -`;
const long2 = (r: string, f: string): string => `${r} - - - - - ${f} -`;
const half = (r: string, f: string): string => `${r} - - - ${f} - - -`;
const drive = (r: string, hi: string): string => `[${r} ${r} ${hi} ${r}]*2`;
const motor = (r: string): string => `${r} ${r} . ${r} ${r} . ${r} ${r}`;
const march = (r: string, f: string): string => `${r} . ${r} ${r} ${r} . ${f} .`;
const plod = (r: string, f: string): string => `${r} - . . ${f} - . .`;
const drip = (a: string, b: string, c: string): string => `${a} . ${b} . . . ${c} .`;
const sway = (a: string, b: string, c: string): string => `${a} . ${b} . ${c} . ${b} .`;
const ripple = (a: string, b: string, c: string, d: string): string => `${a} ${b} ${c} ${d} ${c} ${b} ${a} ${b}`;
const pluck3 = (a: string, b: string, c: string, d: string): string => `${a} . ${b} ${c} . ${b} ${d} .`;

const LEAD: Inst = { w: 'p25', v: 0.15, env: 'hold', vib: 6 };
const ARP: Inst = { w: 'p12', v: 0.07, env: 'pluck' };
const BASS: Inst = { w: 'triangle', v: 0.3, env: 'hold' };

// ---------------------------------------------------------------------------
// The soundtrack. Every tune here was written for this game.

export const TRACKS: Record<string, Track> = {
  // Stately and hopeful, D major.
  title: {
    bpm: 96,
    echo: 0.25,
    inst: { l: { w: 'square', v: 0.13, env: 'hold', vib: 7 }, h: { w: 'p25', v: 0.06, env: 'pluck' }, b: BASS },
    patterns: {
      A: {
        l: bars('d5 - a4 - f#4 a4 d5 e5', 'f#5 - d5 - b4 - d5 -', 'g5 - f#5 e5 d5 - b4 -', 'c#5 - e5 - a4 - - .'),
        h: bars(ar('d4', 'f#4', 'a4'), ar('b3', 'd4', 'f#4'), ar('g3', 'b3', 'd4'), ar('a3', 'c#4', 'e4')),
        b: bars(walk('d2', 'a2'), walk('b1', 'f#2'), walk('g1', 'd2'), walk('a1', 'e2')),
        d: '[k . . h . . h .]*4',
      },
      A2: {
        l: bars('d5 - a4 - f#4 a4 d5 e5', 'f#5 - a5 - f#5 - d5 -', 'g5 - b5 a5 g5 - e5 -', 'a5 - - - e5 - - .'),
        h: bars(ar('d4', 'f#4', 'a4'), ar('b3', 'd4', 'f#4'), ar('g3', 'b3', 'd4'), ar('a3', 'c#4', 'e4')),
        b: bars(walk('d2', 'a2'), walk('b1', 'f#2'), walk('g1', 'd2'), walk('a1', 'e2')),
        d: '[k . . h . . h .]*3 k . . h s . s .',
      },
      B: {
        l: bars('b5 - a5 g5 - a5 b5 -', 'a5 - g5 e5 - c#5 e5 -', 'f#5 - e5 c#5 - a4 c#5 -', 'd5 - b4 - f#4 - b4 -'),
        h: bars(ar('g3', 'b3', 'd4'), ar('a3', 'c#4', 'e4'), ar('f#3', 'a3', 'c#4'), ar('b3', 'd4', 'f#4')),
        b: bars(walk('g1', 'd2'), walk('a1', 'e2'), walk('f#1', 'c#2'), walk('b1', 'f#2')),
        d: '[k . h . s . h .]*4',
      },
      C: {
        l: bars('g5 - e5 d5 b4 - d5 -', 'e5 - c#5 e5 a5 - g5 -', 'f#5 - d5 - a4 - d5 f#5', 'd5 - - - - - . .'),
        h: bars(ar('g3', 'b3', 'd4'), ar('a3', 'c#4', 'e4'), ar('d4', 'f#4', 'a4'), ar('d4', 'f#4', 'a4')),
        b: bars(walk('g1', 'd2'), walk('a1', 'e2'), walk('d2', 'a2'), long('d2')),
        d: '[k . h . s . h .]*3 k . . . s . . .',
      },
    },
    order: ['A', 'A2', 'B', 'C'],
  },

  // Bright, striding overworld theme, G major.
  field: {
    bpm: 132,
    inst: { l: LEAD, h: ARP, b: BASS },
    patterns: {
      A: {
        l: bars('g4 - b4 d5 - b4 d5 g5', 'f#5 - d5 - b4 - d5 -', 'e5 - g5 e5 - c5 e5 g5', 'f#5 - e5 d5 - - a4 -'),
        h: bars(ar('g3', 'b3', 'd4'), ar('g3', 'b3', 'd4'), ar('c4', 'e4', 'g4'), ar('d4', 'f#4', 'a4')),
        b: bars(pulse('g2', 'd2'), pulse('g2', 'd2'), pulse('c2', 'g2'), pulse('d2', 'a2')),
        d: '[k . h . s . h h]*3 k . h . s . s s',
      },
      A2: {
        l: bars('g4 - b4 d5 - b4 d5 g5', 'b5 - a5 g5 - e5 g5 -', 'e5 - c5 e5 f#5 - a5 -', 'g5 - - - d5 - g5 .'),
        h: bars(ar('g3', 'b3', 'd4'), ar('e3', 'g3', 'b3'), 'c4 e4 g4 e4 d4 f#4 a4 f#4', ar('g3', 'b3', 'd4')),
        b: bars(pulse('g2', 'd2'), pulse('e2', 'b2'), 'c2 . c2 g2 d2 . d2 a2', pulse('g2', 'd2')),
        d: '[k . h . s . h h]*3 k . h . s . s s',
      },
      B: {
        l: bars('e5 - . e5 g5 - b5 -', 'a5 - g5 e5 - c5 e5 -', 'd5 - . d5 g5 - b5 -', 'a5 - f#5 - d5 - f#5 -'),
        h: bars(ar('e3', 'g3', 'b3'), ar('c4', 'e4', 'g4'), ar('g3', 'b3', 'd4'), ar('d4', 'f#4', 'a4')),
        b: bars(pulse('e2', 'b2'), pulse('c2', 'g2'), pulse('g2', 'd2'), pulse('d2', 'a2')),
        d: '[k . h h s . h .]*4',
      },
      B2: {
        l: bars('b5 - . b5 a5 - g5 -', 'e5 - g5 c6 - b5 g5 -', 'a5 - e5 c5 - e5 a5 -', 'a5 - f#5 d5 f#5 a5 d6 -'),
        h: bars(ar('e3', 'g3', 'b3'), ar('c4', 'e4', 'g4'), ar('a3', 'c4', 'e4'), ar('d4', 'f#4', 'a4')),
        b: bars(pulse('e2', 'b2'), pulse('c2', 'g2'), pulse('a1', 'e2'), pulse('d2', 'a2')),
        d: '[k . h h s . h .]*3 k . s . s s s s',
      },
    },
    order: ['A', 'A2', 'B', 'B2'],
  },

  // Easy-going village tune, F major.
  town: {
    bpm: 108,
    inst: { l: { w: 'square', v: 0.12, env: 'hold', vib: 5 }, h: { w: 'p25', v: 0.06, env: 'pluck' }, b: BASS },
    patterns: {
      A: {
        l: bars('a4 - c5 - f5 - e5 d5', 'f5 - d5 - a4 - - .', 'd5 - f5 - bb5 - a5 g5', 'e5 - g5 - c5 - - .'),
        h: bars(off('a3', 'c4'), off('a3', 'd4'), off('bb3', 'd4'), off('g3', 'c4')),
        b: bars(walk('f2', 'c2'), walk('d2', 'a1'), walk('bb1', 'f2'), walk('c2', 'g2')),
        d: '[k . h . s . h .]*4',
      },
      A2: {
        l: bars('a4 - c5 - f5 - e5 d5', 'f5 - a5 - d5 - f5 -', 'g5 - bb5 g5 e5 - g5 -', 'f5 - - - c5 - f5 .'),
        h: bars(off('a3', 'c4'), off('a3', 'd4'), '. bb3 d4 bb3 . g3 c4 g3', off('a3', 'c4')),
        b: bars(walk('f2', 'c2'), walk('d2', 'a1'), 'g1 - - g1 c2 - e2 -', walk('f2', 'c2')),
        d: '[k . h . s . h .]*3 k . h . s . s .',
      },
      B: {
        l: bars('d5 - . f5 bb5 - a5 -', 'c5 - . f5 a5 - g5 -', 'bb4 - . d5 g5 - f5 -', 'e5 - d5 e5 g5 - c5 -'),
        h: bars(off('bb3', 'd4'), off('a3', 'c4'), off('g3', 'bb3'), off('g3', 'c4')),
        b: bars(walk('bb1', 'f2'), walk('f2', 'c2'), walk('g1', 'd2'), walk('c2', 'g2')),
        d: '[k . h h s . h .]*4',
      },
      B2: {
        l: bars('d5 - f5 bb5 - a5 f5 -', 'e5 - c5 a4 - c5 e5 -', 'd5 - bb4 g4 c5 - e5 -', 'f5 - - - - - . .'),
        h: bars(off('bb3', 'd4'), off('a3', 'c4'), '. g3 bb3 g3 . g3 c4 g3', off('a3', 'c4')),
        b: bars(walk('bb1', 'f2'), walk('a1', 'e2'), 'g1 - - g1 c2 - e2 -', walk('f2', 'c2')),
        d: '[k . h h s . h .]*3 k . h . s . . .',
      },
    },
    order: ['A', 'A2', 'B', 'B2'],
  },

  // Slow, dripping A minor.
  cave: {
    bpm: 84,
    echo: 0.5,
    inst: { l: { w: 'triangle', v: 0.26, env: 'soft', vib: 8 }, h: { w: 'sine', v: 0.14, env: 'pluck' }, b: BASS },
    patterns: {
      A: {
        l: bars('a4 - - - e5 - - d5', 'c5 - - b4 a4 - - .', 'f4 - - - c5 - - b4', 'g#4 - - - e4 - - .'),
        h: bars(drip('a3', 'e4', 'c4'), drip('a3', 'e4', 'c4'), drip('f3', 'c4', 'a3'), drip('e3', 'b3', 'g#3')),
        b: bars(long('a1'), long2('a1', 'e2'), long('f1'), long('e1')),
        d: '[k . . . . . h .]*4',
      },
      A2: {
        l: bars('a4 - - - e5 - - f5', 'e5 - - d5 c5 - - .', 'f5 - - e5 c5 - a4 -', 'b4 - - - g#4 - - .'),
        h: bars(drip('a3', 'e4', 'c4'), drip('a3', 'e4', 'c4'), drip('f3', 'c4', 'a3'), drip('e3', 'b3', 'g#3')),
        b: bars(long('a1'), long2('a1', 'e2'), long('f1'), long('e1')),
        d: '[k . . . . . h .]*4',
      },
      B: {
        l: bars('d5 - - f5 a5 - - -', 'e5 - - c5 a4 - - -', 'bb4 - - d5 f5 - - e5', 'e5 - - - b4 - - .'),
        h: bars(drip('d3', 'a3', 'f3'), drip('a3', 'e4', 'c4'), drip('bb3', 'f4', 'd4'), drip('e3', 'b3', 'g#3')),
        b: bars(long('d2'), long('a1'), long('bb1'), long2('e1', 'b1')),
        d: '[k . . . h . . .]*4',
      },
      B2: {
        l: bars('d5 - - f5 a5 - g5 f5', 'e5 - - c5 e5 - - -', 'f5 - - d5 bb4 - - -', 'g#4 - - b4 e5 - - .'),
        h: bars(drip('d3', 'a3', 'f3'), drip('a3', 'e4', 'c4'), drip('bb3', 'f4', 'd4'), drip('e3', 'b3', 'g#3')),
        b: bars(long('d2'), long('a1'), long('bb1'), long2('e1', 'b1')),
        d: '[k . . . h . . .]*3 k . . . h . t .',
      },
    },
    order: ['A', 'A2', 'B', 'B2'],
  },

  // Generic dungeon fallback, D minor.
  dungeon: {
    bpm: 100,
    echo: 0.3,
    inst: { l: LEAD, h: { w: 'p12', v: 0.06, env: 'pluck' }, b: BASS },
    patterns: {
      A: {
        l: bars('d5 - . a4 d5 - f5 -', 'e5 - d5 c#5 d5 - - .', 'bb4 - . d5 f5 - bb5 -', 'a5 - g5 e5 c#5 - - .'),
        h: bars(ar('d3', 'a3', 'd4'), ar('d3', 'a3', 'd4'), ar('bb2', 'f3', 'bb3'), ar('a2', 'e3', 'a3')),
        b: bars('d2 . . d2 . . d2 .', 'd2 . . d2 . . d2 .', 'bb1 . . bb1 . . bb1 .', 'a1 . . a1 . . a1 c#2'),
        d: '[k . h . s . h .]*3 k . h k s . s .',
      },
      A2: {
        l: bars('d5 - . a4 d5 - f5 -', 'a5 - g5 f5 e5 - d5 -', 'f5 - . d5 bb4 - d5 -', 'e5 - c#5 a4 e5 - - .'),
        h: bars(ar('d3', 'a3', 'd4'), ar('d3', 'a3', 'd4'), ar('bb2', 'f3', 'bb3'), ar('a2', 'e3', 'a3')),
        b: bars('d2 . . d2 . . d2 .', 'd2 . . d2 . . d2 .', 'bb1 . . bb1 . . bb1 .', 'a1 . . a1 . . a1 c#2'),
        d: '[k . h . s . h .]*3 k . h k s . s .',
      },
      B: {
        l: bars('g5 - - bb5 a5 - g5 -', 'f5 - - a5 f5 - d5 -', 'd5 - - f5 e5 - d5 -', 'c#5 - e5 - a4 - - .'),
        h: bars(ar('g3', 'bb3', 'd4'), ar('d3', 'a3', 'd4'), ar('bb2', 'f3', 'bb3'), ar('a2', 'e3', 'a3')),
        b: bars('g1 . . g1 . . g1 .', 'd2 . . d2 . . d2 .', 'bb1 . . bb1 . . bb1 .', 'a1 . . a1 . . e2 a1'),
        d: '[k . h h s . h .]*4',
      },
      B2: {
        l: bars('g5 - bb5 d6 - bb5 g5 -', 'a5 - f5 d5 - f5 a5 -', 'bb5 - a5 g5 f5 - e5 -', 'e5 - c#5 - a4 - c#5 e5'),
        h: bars(ar('g3', 'bb3', 'd4'), ar('d3', 'a3', 'd4'), ar('bb2', 'f3', 'bb3'), ar('a2', 'e3', 'a3')),
        b: bars('g1 . . g1 . . g1 .', 'd2 . . d2 . . d2 .', 'bb1 . . bb1 . . bb1 .', 'a1 . . a1 . . e2 a1'),
        d: '[k . h h s . h .]*3 k . s . s . s s',
      },
    },
    order: ['A', 'A2', 'B', 'B2'],
  },

  // Overgrown Sanctuary: woody and mysterious, E dorian.
  d01: {
    bpm: 92,
    echo: 0.35,
    inst: { l: { w: 'triangle', v: 0.28, env: 'soft', vib: 9 }, h: { w: 'sine', v: 0.16, env: 'pluck' }, b: BASS },
    patterns: {
      A: {
        l: bars('e5 - - g5 f#5 - e5 -', 'c#5 - - e5 a4 - - .', 'b4 - - e5 g5 - f#5 e5', 'f#5 - - d5 a4 - - .'),
        h: bars(pluck3('e3', 'b3', 'e4', 'g3'), pluck3('a3', 'e4', 'a4', 'c#4'), pluck3('e3', 'b3', 'e4', 'g3'), pluck3('d3', 'a3', 'd4', 'f#3')),
        b: bars(half('e2', 'b1'), half('a1', 'e2'), half('e2', 'b1'), half('d2', 'a1')),
        d: '[t . . h . . t h]*4',
      },
      A2: {
        l: bars('e5 - - g5 b5 - a5 -', 'g5 - e5 c#5 - e5 a5 -', 'g5 - - f#5 e5 - b4 -', 'd5 - - f#5 e5 - - .'),
        h: bars(pluck3('e3', 'b3', 'e4', 'g3'), pluck3('a3', 'e4', 'a4', 'c#4'), pluck3('e3', 'b3', 'e4', 'g3'), pluck3('d3', 'a3', 'd4', 'f#3')),
        b: bars(half('e2', 'b1'), half('a1', 'e2'), half('e2', 'b1'), half('d2', 'a1')),
        d: '[t . . h . . t h]*3 t . . h t . t t',
      },
      B: {
        l: bars('c5 - e5 g5 - e5 c5 -', 'd5 - f#5 a5 - f#5 d5 -', 'e5 - g5 b5 - a5 g5 -', 'f#5 - - d5 b4 - - .'),
        h: bars(pluck3('c3', 'g3', 'c4', 'e3'), pluck3('d3', 'a3', 'd4', 'f#3'), pluck3('e3', 'b3', 'e4', 'g3'), pluck3('b2', 'f#3', 'b3', 'd3')),
        b: bars(half('c2', 'g1'), half('d2', 'a1'), half('e2', 'b1'), half('b1', 'f#2')),
        d: '[t . h . t t h .]*4',
      },
      B2: {
        l: bars('g5 - e5 c5 - e5 g5 -', 'a5 - f#5 d5 - f#5 a5 -', 'b5 - - a5 g5 - e5 -', 'f#5 - d5 b4 f#4 - - .'),
        h: bars(pluck3('c3', 'g3', 'c4', 'e3'), pluck3('d3', 'a3', 'd4', 'f#3'), pluck3('e3', 'b3', 'e4', 'g3'), pluck3('b2', 'f#3', 'b3', 'd3')),
        b: bars(half('c2', 'g1'), half('d2', 'a1'), half('e2', 'b1'), half('b1', 'f#2')),
        d: '[t . h . t t h .]*3 t . . . t . . .',
      },
    },
    order: ['A', 'A2', 'B', 'B2'],
  },

  // Sunken Palace: watery, rippling G minor.
  d02: {
    bpm: 100,
    echo: 0.45,
    inst: { l: { w: 'sine', v: 0.24, env: 'soft', vib: 10 }, h: { w: 'triangle', v: 0.13, env: 'pluck' }, b: BASS },
    patterns: {
      A: {
        l: bars('d5 - - - g5 - - f5', 'eb5 - - d5 bb4 - - -', 'd5 - - - f5 - - bb5', 'a5 - - - f5 - - .'),
        h: bars(ripple('g3', 'bb3', 'd4', 'g4'), ripple('eb3', 'g3', 'bb3', 'eb4'), ripple('bb2', 'd3', 'f3', 'bb3'), ripple('f3', 'a3', 'c4', 'f4')),
        b: bars(long2('g1', 'd2'), long2('eb2', 'bb1'), long2('bb1', 'f2'), long2('f1', 'c2')),
        d: '[. . h . . . h .]*4',
      },
      A2: {
        l: bars('d5 - - g5 bb5 - - a5', 'g5 - - eb5 g5 - - -', 'f5 - - d5 bb4 - d5 f5', 'a5 - - g5 f5 - - .'),
        h: bars(ripple('g3', 'bb3', 'd4', 'g4'), ripple('eb3', 'g3', 'bb3', 'eb4'), ripple('bb2', 'd3', 'f3', 'bb3'), ripple('f3', 'a3', 'c4', 'f4')),
        b: bars(long2('g1', 'd2'), long2('eb2', 'bb1'), long2('bb1', 'f2'), long2('f1', 'c2')),
        d: '[. . h . . . h .]*4',
      },
      B: {
        l: bars('g5 - - eb5 c5 - - eb5', 'd5 - - bb4 g4 - - bb4', 'g5 - - eb5 bb5 - - g5', 'f#5 - - - d5 - - .'),
        h: bars(ripple('c3', 'eb3', 'g3', 'c4'), ripple('g3', 'bb3', 'd4', 'g4'), ripple('eb3', 'g3', 'bb3', 'eb4'), ripple('d3', 'f#3', 'a3', 'd4')),
        b: bars(long2('c2', 'g1'), long2('g1', 'd2'), long2('eb2', 'bb1'), long2('d2', 'a1')),
        d: '[k . h . . . h .]*4',
      },
      B2: {
        l: bars('eb5 - g5 c6 - - g5 -', 'bb5 - - g5 d5 - - g5', 'bb5 - - a5 g5 - eb5 -', 'd5 - - f#5 a5 - - .'),
        h: bars(ripple('c3', 'eb3', 'g3', 'c4'), ripple('g3', 'bb3', 'd4', 'g4'), ripple('eb3', 'g3', 'bb3', 'eb4'), ripple('d3', 'f#3', 'a3', 'd4')),
        b: bars(long2('c2', 'g1'), long2('g1', 'd2'), long2('eb2', 'bb1'), long2('d2', 'a1')),
        d: '[k . h . . . h .]*3 k . h . . h o .',
      },
    },
    order: ['A', 'A2', 'B', 'B2'],
  },

  // Forgotten Mines: plodding, metallic C minor.
  d03: {
    bpm: 80,
    echo: 0.3,
    inst: { l: { w: 'p12', v: 0.14, env: 'hold', vib: 4 }, h: { w: 'square', v: 0.05, env: 'pluck' }, b: { w: 'triangle', v: 0.34, env: 'hold' } },
    patterns: {
      A: {
        l: bars('c5 - . g4 c5 - eb5 -', 'd5 - c5 - g4 - - .', 'ab4 - . c5 eb5 - ab5 -', 'g5 - - d5 b4 - - .'),
        h: bars('[c3 . g3 .]*2', '[c3 . g3 .]*2', '[ab2 . eb3 .]*2', '[g2 . d3 .]*2'),
        b: bars(plod('c2', 'g1'), plod('c2', 'g1'), plod('ab1', 'eb2'), plod('g1', 'd2')),
        d: '[k . . m s . . m]*4',
      },
      A2: {
        l: bars('c5 - . g4 c5 - eb5 -', 'g5 - f5 eb5 d5 - c5 -', 'eb5 - . c5 ab4 - c5 -', 'd5 - b4 - g4 - - .'),
        h: bars('[c3 . g3 .]*2', '[c3 . g3 .]*2', '[ab2 . eb3 .]*2', '[g2 . d3 .]*2'),
        b: bars(plod('c2', 'g1'), plod('c2', 'g1'), plod('ab1', 'eb2'), plod('g1', 'd2')),
        d: '[k . . m s . . m]*3 k . m . s . m m',
      },
      B: {
        l: bars('f5 - - ab5 g5 - f5 -', 'eb5 - - g5 eb5 - c5 -', 'db5 - - f5 ab5 - f5 -', 'g5 - - - d5 - b4 .'),
        h: bars('[f3 . c4 .]*2', '[c3 . g3 .]*2', '[db3 . ab3 .]*2', '[g2 . d3 .]*2'),
        b: bars(plod('f1', 'c2'), plod('c2', 'g1'), plod('db2', 'ab1'), 'g1 - . . g1 - b1 .'),
        d: '[k . m . s . . m]*4',
      },
      B2: {
        l: bars('ab5 - f5 c5 - f5 ab5 -', 'g5 - eb5 c5 - eb5 g5 -', 'f5 - db5 ab4 - db5 f5 -', 'd5 - b4 g4 b4 - d5 .'),
        h: bars('[f3 . c4 .]*2', '[c3 . g3 .]*2', '[db3 . ab3 .]*2', '[g2 . d3 .]*2'),
        b: bars(plod('f1', 'c2'), plod('c2', 'g1'), plod('db2', 'ab1'), 'g1 - . . g1 - b1 .'),
        d: '[k . m . s . . m]*3 k . m . s m s m',
      },
    },
    order: ['A', 'A2', 'B', 'B2'],
  },

  // Whispering Tower: airy and high, A lydian.
  d04: {
    bpm: 112,
    echo: 0.45,
    inst: { l: { w: 'sine', v: 0.2, env: 'soft', vib: 8 }, h: { w: 'triangle', v: 0.11, env: 'pluck' }, b: { w: 'triangle', v: 0.2, env: 'soft' } },
    patterns: {
      A: {
        l: bars('e6 - - c#6 a5 - - b5', 'd#6 - - b5 f#5 - - .', 'e6 - - c#6 a5 - c#6 e6', 'g#5 - - b5 e5 - - .'),
        h: bars(ar('a4', 'e5', 'c#5'), ar('b4', 'f#5', 'd#5'), ar('a4', 'e5', 'c#5'), ar('g#4', 'e5', 'b4')),
        b: bars(long('a2'), long('a2'), long('a2'), long('e2')),
        d: '[. . h . . . h h]*4',
      },
      A2: {
        l: bars('e6 - - c#6 a5 - - b5', 'd#6 - - f#6 d#6 - b5 -', 'c#6 - - a5 e5 - a5 c#6', 'b5 - - - g#5 - - .'),
        h: bars(ar('a4', 'e5', 'c#5'), ar('b4', 'f#5', 'd#5'), ar('a4', 'e5', 'c#5'), ar('g#4', 'e5', 'b4')),
        b: bars(long('a2'), long('a2'), long('a2'), long('e2')),
        d: '[. . h . . . h h]*4',
      },
      B: {
        l: bars('a5 - c#6 f#6 - - c#6 -', 'a5 - d6 f#6 - - d6 -', 'b5 - d6 f#6 - e6 d6 -', 'e6 - - b5 g#5 - - .'),
        h: bars(ar('f#4', 'c#5', 'a4'), ar('d4', 'a4', 'f#4'), ar('b3', 'f#4', 'd4'), ar('e4', 'b4', 'g#4')),
        b: bars(long('f#2'), long('d2'), long('b1'), long2('e2', 'b1')),
        d: '[k . h . . . h h]*4',
      },
      B2: {
        l: bars('f#6 - - c#6 a5 - c#6 -', 'f#6 - - d6 a5 - d6 -', 'f#6 - e6 d6 b5 - d6 -', 'e6 - g#5 b5 e6 - - .'),
        h: bars(ar('f#4', 'c#5', 'a4'), ar('d4', 'a4', 'f#4'), ar('b3', 'f#4', 'd4'), ar('e4', 'b4', 'g#4')),
        b: bars(long('f#2'), long('d2'), long('b1'), long2('e2', 'b1')),
        d: '[k . h . . . h h]*3 k . h . o . . .',
      },
    },
    order: ['A', 'A2', 'B', 'B2'],
  },

  // Buried Citadel: mechanical and driving, E minor.
  d05: {
    bpm: 138,
    inst: { l: { w: 'sawtooth', v: 0.1, env: 'hold', vib: 4 }, h: { w: 'p12', v: 0.06, env: 'pluck' }, b: { w: 'triangle', v: 0.32, env: 'pluck' } },
    patterns: {
      A: {
        l: bars('e5 . e5 g5 . e5 b5 -', 'a5 . g5 . e5 - - .', 'e5 . e5 g5 . e5 c6 -', 'b5 . a5 . f#5 - - .'),
        h: bars('e3 b3 e3 b3 e3 b3 e3 g3', 'e3 b3 e3 b3 e3 b3 e3 g3', 'c3 g3 c3 g3 c3 g3 c3 e3', 'd3 a3 d3 a3 d3 a3 d3 f#3'),
        b: bars(motor('e2'), motor('e2'), motor('c2'), motor('d2')),
        d: '[k h s h k k s h]*3 k h s h k s s s',
      },
      A2: {
        l: bars('e5 . e5 g5 . e5 b5 -', 'd6 . b5 . g5 - b5 -', 'c6 . b5 g5 . e5 g5 -', 'a5 . f#5 . d5 - f#5 .'),
        h: bars('e3 b3 e3 b3 e3 b3 e3 g3', 'e3 b3 e3 b3 e3 b3 e3 g3', 'c3 g3 c3 g3 c3 g3 c3 e3', 'd3 a3 d3 a3 d3 a3 d3 f#3'),
        b: bars(motor('e2'), motor('e2'), motor('c2'), motor('d2')),
        d: '[k h s h k k s h]*3 k h s h k s s s',
      },
      B: {
        l: bars('a5 - - c6 b5 - a5 -', 'g5 - - b5 g5 - e5 -', 'f5 - - a5 c6 - a5 -', 'b5 - - f#5 d#5 - - .'),
        h: bars('a3 e4 a3 e4 a3 e4 a3 c4', 'e3 b3 e3 b3 e3 b3 e3 g3', 'f3 c4 f3 c4 f3 c4 f3 a3', 'b2 f#3 b2 f#3 b2 f#3 b2 d#3'),
        b: bars(motor('a1'), motor('e2'), motor('f1'), motor('b1')),
        d: '[k h s m k k s m]*4',
      },
      B2: {
        l: bars('c6 - a5 e5 - a5 c6 -', 'b5 - g5 e5 - g5 b5 -', 'a5 - f5 c5 - f5 a5 -', 'f#5 - d#5 b4 d#5 f#5 b5 .'),
        h: bars('a3 e4 a3 e4 a3 e4 a3 c4', 'e3 b3 e3 b3 e3 b3 e3 g3', 'f3 c4 f3 c4 f3 c4 f3 a3', 'b2 f#3 b2 f#3 b2 f#3 b2 d#3'),
        b: bars(motor('a1'), motor('e2'), motor('f1'), motor('b1')),
        d: '[k h s m k k s m]*3 k s k s s s s s',
      },
    },
    order: ['A', 'A2', 'B', 'B2'],
  },

  // Hollow Crypt: sparse and eerie, B minor with a sour fifth.
  d06: {
    bpm: 66,
    echo: 0.6,
    inst: { l: { w: 'triangle', v: 0.24, env: 'soft', vib: 14 }, h: { w: 'sine', v: 0.14, env: 'pluck' }, b: { w: 'triangle', v: 0.24, env: 'soft' } },
    patterns: {
      A: {
        l: bars('b4 - - - . . f5 -', '- - . . e5 - d5 -', 'c#5 - - - . . . .', 'a#4 - - - . . . .'),
        h: bars('. . . . f#3 . . .', '. . b3 . . . . .', '. . . . g3 . . .', '. . c#4 . . . f#3 .'),
        b: bars(long('b1'), '- - - - - - - -', long('g1'), long('f#1')),
        d: 'k . . . . . . . | . . . . . . h . | . . . . . . . . | . . . . t . . .',
      },
      A2: {
        l: bars('b4 - - - . . f#5 -', 'g5 - - - f5 - - -', 'd5 - - - . . c#5 -', 'a#4 - - - . . . .'),
        h: bars('. . . . f#3 . . .', '. . b3 . . . . .', '. . . . g3 . . .', '. . c#4 . . . f#3 .'),
        b: bars(long('b1'), '- - - - - - - -', long('g1'), long('f#1')),
        d: 'k . . . . . . . | . . . . . . h . | . . . . . . . . | . . . . t . t .',
      },
      B: {
        l: bars('. . d5 - - - c5 -', 'b4 - - - . . . .', '. . g5 - - - f5 -', 'e5 - - - c#5 - - .'),
        h: bars('g3 . . . . . d4 .', '. . . . f#3 . . .', 'c3 . . . . . g3 .', '. . . . a#3 . . .'),
        b: bars(long('g1'), long('b1'), long('c2'), long('f#1')),
        d: 'k . . . . . . . | . . . . h . . . | k . . . . . . . | . . . . . . h .',
      },
      B2: {
        l: bars('. . b5 - - - a#5 -', 'f#5 - - - . . . .', 'g5 - - - e5 - c5 -', 'a#4 - - - - - . .'),
        h: bars('g3 . . . . . d4 .', '. . . . f#3 . . .', 'c3 . . . . . g3 .', '. . . . a#3 . . .'),
        b: bars(long('g1'), long('b1'), long('c2'), long('f#1')),
        d: 'k . . . . . . . | . . . . h . . . | k . . . . . . . | . . t . . . t .',
      },
    },
    order: ['A', 'A2', 'B', 'B2'],
  },

  // Shattered Fortress: martial and tense, D phrygian colours.
  d07: {
    bpm: 120,
    inst: { l: { w: 'square', v: 0.13, env: 'hold', vib: 4 }, h: { w: 'p25', v: 0.06, env: 'pluck' }, b: { w: 'triangle', v: 0.32, env: 'pluck' } },
    patterns: {
      A: {
        l: bars('d5 . d5 d5 a5 - g5 -', 'f5 . e5 f5 d5 - - .', 'eb5 . eb5 eb5 bb5 - a5 -', 'g5 . f5 e5 c#5 - - .'),
        h: bars(sway('d4', 'a3', 'd4'), sway('d4', 'a3', 'f4'), sway('eb4', 'bb3', 'eb4'), sway('e4', 'a3', 'c#4')),
        b: bars(march('d2', 'a1'), march('d2', 'a1'), march('eb2', 'bb1'), march('a1', 'e2')),
        d: '[k . s s k . s .]*3 k . s s s s s s',
      },
      A2: {
        l: bars('d5 . d5 d5 a5 - g5 -', 'f5 . g5 a5 d6 - - .', 'c6 . bb5 a5 g5 - f5 -', 'e5 . c#5 a4 e5 - - .'),
        h: bars(sway('d4', 'a3', 'd4'), sway('d4', 'a3', 'f4'), sway('eb4', 'bb3', 'eb4'), sway('e4', 'a3', 'c#4')),
        b: bars(march('d2', 'a1'), march('d2', 'a1'), march('eb2', 'bb1'), march('a1', 'e2')),
        d: '[k . s s k . s .]*3 k . s s s s s s',
      },
      B: {
        l: bars('bb5 - - a5 g5 - f5 -', 'a5 - - g5 f5 - d5 -', 'g5 - - f5 eb5 - d5 -', 'c#5 - e5 - a5 - - .'),
        h: bars(sway('bb3', 'd4', 'f4'), sway('a3', 'd4', 'f4'), sway('g3', 'bb3', 'eb4'), sway('a3', 'c#4', 'e4')),
        b: bars(march('bb1', 'f2'), march('d2', 'a1'), march('eb2', 'bb1'), 'a1 . a1 a1 a1 . a1 a1'),
        d: '[k . h s k k s .]*4',
      },
      B2: {
        l: bars('bb5 - d6 - bb5 - g5 -', 'a5 - c6 - a5 - f5 -', 'g5 - bb5 - g5 - eb5 -', 'a5 . a5 a5 a5 - c#6 .'),
        h: bars(sway('bb3', 'd4', 'f4'), sway('a3', 'c4', 'f4'), sway('g3', 'bb3', 'eb4'), sway('a3', 'c#4', 'e4')),
        b: bars(march('bb1', 'f2'), march('f1', 'c2'), march('eb2', 'bb1'), 'a1 . a1 a1 a1 . a1 a1'),
        d: '[k . h s k k s .]*3 k . s s k s s s',
      },
    },
    order: ['A', 'A2', 'B', 'B2'],
  },

  // Fractured Temple: dissonant, shimmering whole-tone / augmented colours.
  d08: {
    bpm: 104,
    echo: 0.5,
    inst: { l: { w: 'p25', v: 0.11, env: 'soft', vib: 12 }, h: { w: 'sine', v: 0.1, env: 'pluck' }, b: { w: 'triangle', v: 0.26, env: 'soft' } },
    patterns: {
      A: {
        l: bars('g#5 - - - e5 - - f#5', 'a#5 - - - f#5 - - .', 'c6 - - g#5 e5 - - d5', 'f#5 - - - a#4 - - .'),
        h: bars(ar('c5', 'e5', 'g#5'), ar('d5', 'f#5', 'a#5'), ar('c5', 'e5', 'g#5'), ar('a#4', 'd5', 'f#5')),
        b: bars(long2('c2', 'g#1'), long2('d2', 'a#1'), long2('c2', 'e2'), long2('a#1', 'f#1')),
        d: '[. . h . . h . .]*4',
      },
      A2: {
        l: bars('g#5 - - - e5 - - f#5', 'a#5 - - c6 d6 - - -', 'c6 - - g#5 e6 - - d6', 'a#5 - - - f#5 - - .'),
        h: bars(ar('c5', 'e5', 'g#5'), ar('d5', 'f#5', 'a#5'), ar('c5', 'e5', 'g#5'), ar('a#4', 'd5', 'f#5')),
        b: bars(long2('c2', 'g#1'), long2('d2', 'a#1'), long2('c2', 'e2'), long2('a#1', 'f#1')),
        d: '[. . h . . h . .]*3 . . h . . h o .',
      },
      B: {
        l: bars('g5 - - d#5 b5 - - -', 'f5 - - c#5 a5 - - -', 'd#5 - - b4 g5 - - -', 'e5 - - g#5 c6 - - .'),
        h: bars(ar('b4', 'd#5', 'g5'), ar('a4', 'c#5', 'f5'), ar('g4', 'b4', 'd#5'), ar('g#4', 'c5', 'e5')),
        b: bars(long('b1'), long('a1'), long('g1'), long2('g#1', 'c2')),
        d: '[k . h . . h . .]*4',
      },
      B2: {
        l: bars('d#6 - - b5 g5 - - b5', 'c#6 - - a5 f5 - - a5', 'b5 - - g5 d#5 - - g5', 'g#5 - - c6 e6 - - .'),
        h: bars(ar('b4', 'd#5', 'g5'), ar('a4', 'c#5', 'f5'), ar('g4', 'b4', 'd#5'), ar('g#4', 'c5', 'e5')),
        b: bars(long('b1'), long('a1'), long('g1'), long2('g#1', 'c2')),
        d: '[k . h . . h . .]*3 k . h . c . . .',
      },
    },
    order: ['A', 'A2', 'B', 'B2'],
  },

  // Guardian fight: fast E minor.
  boss: {
    bpm: 160,
    inst: { l: { w: 'p25', v: 0.14, env: 'hold', vib: 5 }, h: ARP, b: { w: 'triangle', v: 0.32, env: 'pluck' } },
    patterns: {
      A: {
        l: bars('e5 - b5 - a5 g5 f#5 g5', 'e5 - c6 - b5 a5 g5 a5', 'f#5 - d6 - c6 b5 a5 b5', 'd#5 - f#5 - b5 - a5 f#5'),
        h: bars(ar('e4', 'g4', 'b4'), ar('c4', 'e4', 'g4'), ar('d4', 'f#4', 'a4'), ar('b3', 'd#4', 'f#4')),
        b: bars(drive('e2', 'e3'), drive('c2', 'c3'), drive('d2', 'd3'), drive('b1', 'b2')),
        d: '[k h s h k k s h]*3 k h s h s s s s',
      },
      A2: {
        l: bars('e5 - b5 - a5 g5 f#5 g5', 'e6 - c6 - g5 - c6 e6', 'd6 - a5 - f#5 - a5 d6', 'b5 - - - d#6 - - .'),
        h: bars(ar('e4', 'g4', 'b4'), ar('c4', 'e4', 'g4'), ar('d4', 'f#4', 'a4'), ar('b3', 'd#4', 'f#4')),
        b: bars(drive('e2', 'e3'), drive('c2', 'c3'), drive('d2', 'd3'), drive('b1', 'b2')),
        d: '[k h s h k k s h]*3 k k s k s s s s',
      },
      B: {
        l: bars('c6 - - a5 e5 - a5 c6', 'b5 - - f#5 d#5 - f#5 b5', 'c6 - - g5 e5 - g5 c6', 'd6 - - a5 f#5 - a5 d6'),
        h: bars(ar('a3', 'c4', 'e4'), ar('b3', 'd#4', 'f#4'), ar('c4', 'e4', 'g4'), ar('d4', 'f#4', 'a4')),
        b: bars(drive('a1', 'a2'), drive('b1', 'b2'), drive('c2', 'c3'), drive('d2', 'd3')),
        d: '[k h s h k h s k]*4',
      },
      B2: {
        l: bars('e6 - - c6 a5 - e5 a5', 'd#6 - - b5 f#5 - d#5 f#5', 'e6 - d6 c6 b5 - a5 g5', 'f#5 . f#5 f#5 b5 . d#6 .'),
        h: bars(ar('a3', 'c4', 'e4'), ar('b3', 'd#4', 'f#4'), ar('c4', 'e4', 'g4'), ar('b3', 'd#4', 'f#4')),
        b: bars(drive('a1', 'a2'), drive('b1', 'b2'), drive('c2', 'c3'), drive('b1', 'b2')),
        d: '[k h s h k h s k]*3 k . s s k s s c',
      },
    },
    order: ['A', 'A2', 'B', 'B2'],
  },

  // Final confrontation: relentless C minor.
  finalboss: {
    bpm: 172,
    inst: { l: { w: 'sawtooth', v: 0.11, env: 'hold', vib: 6 }, h: { w: 'p25', v: 0.065, env: 'pluck' }, b: { w: 'triangle', v: 0.34, env: 'pluck' } },
    patterns: {
      A: {
        l: bars('c5 . c5 eb5 g5 - c6 -', 'ab5 - g5 eb5 c5 - eb5 -', 'f5 . f5 ab5 c6 - f6 -', 'd6 - b5 g5 d5 - b4 -'),
        h: bars(ar('c4', 'eb4', 'g4'), ar('ab3', 'c4', 'eb4'), ar('f3', 'ab3', 'c4'), ar('g3', 'b3', 'd4')),
        b: bars(drive('c2', 'c3'), drive('ab1', 'ab2'), drive('f1', 'f2'), drive('g1', 'g2')),
        d: '[k h s h k k s h]*3 k k s k s s s s',
      },
      A2: {
        l: bars('c5 . c5 eb5 g5 - c6 -', 'eb6 - c6 ab5 eb5 - ab5 c6', 'f6 - eb6 c6 ab5 - f5 -', 'g5 - b5 - d6 - g6 .'),
        h: bars(ar('c4', 'eb4', 'g4'), ar('ab3', 'c4', 'eb4'), ar('f3', 'ab3', 'c4'), ar('g3', 'b3', 'd4')),
        b: bars(drive('c2', 'c3'), drive('ab1', 'ab2'), drive('f1', 'f2'), drive('g1', 'g2')),
        d: '[k h s h k k s h]*3 k k s k s s s c',
      },
      B: {
        l: bars('g6 - - eb6 c6 - g5 -', 'f6 - - d6 bb5 - f5 -', 'eb6 - - c6 ab5 - eb5 -', 'd6 - b5 g5 b5 - d6 -'),
        h: bars(ar('c4', 'eb4', 'g4'), ar('bb3', 'd4', 'f4'), ar('ab3', 'c4', 'eb4'), ar('g3', 'b3', 'd4')),
        b: bars(drive('c2', 'c3'), drive('bb1', 'bb2'), drive('ab1', 'ab2'), drive('g1', 'g2')),
        d: '[k h s h k h s k]*4',
      },
      C: {
        l: bars('db6 - ab5 f5 db5 - f5 ab5', 'db6 - f6 - ab6 - f6 db6', 'b5 - g5 d5 b4 - d5 g5', 'b5 . b5 b5 d6 . g6 .'),
        h: bars(ar('db4', 'f4', 'ab4'), ar('db4', 'f4', 'ab4'), ar('g3', 'b3', 'd4'), ar('g3', 'b3', 'd4')),
        b: bars(drive('db2', 'db3'), drive('db2', 'db3'), drive('g1', 'g2'), drive('g1', 'g2')),
        d: '[k k s h k k s h]*3 k s k s s s s c',
      },
    },
    order: ['A', 'A2', 'B', 'C'],
  },

  // The Veil: slow, hollow F# minor.
  veil: {
    bpm: 76,
    echo: 0.55,
    inst: { l: { w: 'sine', v: 0.24, env: 'soft', vib: 16 }, h: { w: 'triangle', v: 0.12, env: 'pluck' }, b: { w: 'triangle', v: 0.24, env: 'soft' } },
    patterns: {
      A: {
        l: bars('c#5 - - - f#5 - - e5', 'd5 - - - a4 - - .', 'c#5 - - - a5 - - g#5', 'f5 - - - c#5 - - .'),
        h: bars(sway('f#3', 'c#4', 'a3'), sway('d3', 'a3', 'f#3'), sway('f#3', 'c#4', 'a3'), sway('c#3', 'g#3', 'f3')),
        b: bars(long('f#1'), long('d2'), long('f#1'), long('c#2')),
        d: '[k . . . . . . h]*4',
      },
      A2: {
        l: bars('c#5 - - - f#5 - - a5', 'f#5 - - d5 a5 - - -', 'g#5 - - f#5 c#5 - - a4', 'g#4 - - - f5 - - .'),
        h: bars(sway('f#3', 'c#4', 'a3'), sway('d3', 'a3', 'f#3'), sway('f#3', 'c#4', 'a3'), sway('c#3', 'g#3', 'f3')),
        b: bars(long('f#1'), long('d2'), long('f#1'), long('c#2')),
        d: '[k . . . . . . h]*4',
      },
      B: {
        l: bars('b4 - - d5 f#5 - - -', 'g5 - - d5 b4 - - -', 'e5 - - g5 b5 - - a5', 'g#5 - - f5 c#5 - - .'),
        h: bars(sway('b2', 'f#3', 'd3'), sway('g3', 'd4', 'b3'), sway('e3', 'b3', 'g3'), sway('c#3', 'g#3', 'f3')),
        b: bars(long('b1'), long('g1'), long('e2'), long('c#2')),
        d: '[k . . . h . . .]*4',
      },
      B2: {
        l: bars('f#5 - - d5 b5 - - -', 'b5 - - g5 d5 - - -', 'g5 - - e5 b4 - e5 -', 'f5 - - - c#5 - - .'),
        h: bars(sway('b2', 'f#3', 'd3'), sway('g3', 'd4', 'b3'), sway('e3', 'b3', 'g3'), sway('c#3', 'g#3', 'f3')),
        b: bars(long('b1'), long('g1'), long('e2'), long('c#2')),
        d: '[k . . . h . . .]*3 k . . . h . o .',
      },
    },
    order: ['A', 'A2', 'B', 'B2'],
  },

  // Ending: warm C major.
  ending: {
    bpm: 100,
    echo: 0.3,
    inst: { l: { w: 'square', v: 0.13, env: 'hold', vib: 8 }, h: { w: 'p25', v: 0.06, env: 'pluck' }, b: BASS },
    patterns: {
      A: {
        l: bars('e5 - g5 - c6 - b5 a5', 'g5 - - d5 g5 - - .', 'e5 - a5 - c6 - b5 a5', 'a5 - - f5 c5 - - .'),
        h: bars(ar('c4', 'e4', 'g4'), ar('b3', 'd4', 'g4'), ar('a3', 'c4', 'e4'), ar('f3', 'a3', 'c4')),
        b: bars(walk('c2', 'g2'), walk('b1', 'g2'), walk('a1', 'e2'), walk('f1', 'c2')),
        d: '[k . h . s . h .]*4',
      },
      A2: {
        l: bars('e5 - g5 - c6 - d6 e6', 'd6 - - b5 g5 - - .', 'c6 - a5 - f5 - a5 -', 'b5 - - g5 d5 - g5 b5'),
        h: bars(ar('c4', 'e4', 'g4'), ar('g3', 'b3', 'd4'), ar('f3', 'a3', 'c4'), ar('g3', 'b3', 'd4')),
        b: bars(walk('c2', 'g2'), walk('g1', 'd2'), walk('f1', 'c2'), walk('g1', 'd2')),
        d: '[k . h . s . h .]*3 k . h . s . s s',
      },
      B: {
        l: bars('a5 - - c6 f6 - e6 -', 'd6 - - b5 g5 - b5 -', 'g5 - - b5 e6 - d6 -', 'c6 - - a5 e5 - - .'),
        h: bars(ar('f3', 'a3', 'c4'), ar('g3', 'b3', 'd4'), ar('e3', 'g3', 'b3'), ar('a3', 'c4', 'e4')),
        b: bars(walk('f1', 'c2'), walk('g1', 'd2'), walk('e2', 'b1'), walk('a1', 'e2')),
        d: '[k . h h s . h .]*4',
      },
      B2: {
        l: bars('a5 - c6 f6 - e6 c6 -', 'b5 - d6 g6 - f6 d6 -', 'e6 - - c6 g5 - c6 e6', 'c6 - - - - - . .'),
        h: bars(ar('f3', 'a3', 'c4'), ar('g3', 'b3', 'd4'), ar('c4', 'e4', 'g4'), ar('c4', 'e4', 'g4')),
        b: bars(walk('f1', 'c2'), walk('g1', 'd2'), walk('c2', 'g2'), long('c2')),
        d: '[k . h h s . h .]*3 k . . . c . . .',
      },
    },
    order: ['A', 'A2', 'B', 'B2'],
  },
};

/** Track ids the game is known to request. */
export const TRACK_IDS = [
  'title', 'field', 'town', 'cave', 'dungeon',
  'd01', 'd02', 'd03', 'd04', 'd05', 'd06', 'd07', 'd08',
  'boss', 'finalboss', 'veil', 'ending',
] as const;

/** Other names scripts and maps use for the same moods. */
export const TRACK_ALIASES: Record<string, string> = {
  village: 'town',
  shop: 'town',
  house: 'town',
  interior: 'town',
  overworld: 'field',
  danger: 'boss',
  battle: 'boss',
  final: 'finalboss',
  credits: 'ending',
  none: '',
  silence: '',
};

/** Maps any requested id to a playable track id ('' = silence). */
export function resolveTrackId(id: string): string {
  if (!id) return '';
  const alias = Object.prototype.hasOwnProperty.call(TRACK_ALIASES, id) ? TRACK_ALIASES[id] : undefined;
  if (alias !== undefined) return alias; // '' = silence
  if (Object.prototype.hasOwnProperty.call(TRACKS, id)) return id;
  if (/^d\d+$/.test(id)) return 'dungeon';
  return 'field';
}

/** Flattens a track's order list into per-step lookup tables. Throws on bad data. */
export function compileTrack(id: string): CompiledTrack {
  const t = TRACKS[id];
  if (!t) throw new Error(`unknown track "${id}"`);
  const out: CompiledTrack = { id, stepDur: 30 / t.bpm, total: 0, echo: t.echo ?? 0, inst: t.inst, l: [], h: [], b: [], d: [] };
  for (const name of t.order) {
    const p = t.patterns[name];
    if (!p) throw new Error(`track "${id}": order names missing pattern "${name}"`);
    const d = parseDrums(p.d);
    const len = d.length;
    for (const key of ['l', 'h', 'b'] as const) {
      const ch = parseChannel(p[key]);
      if (ch.length !== len) throw new Error(`track "${id}" pattern "${name}": channel ${key} has ${ch.length} steps, drums have ${len}`);
      for (const ev of ch.events) out[key][out.total + ev.step] = { freq: midiToFreq(ev.midi), len: ev.len };
    }
    for (let i = 0; i < len; i++) out.d[out.total + i] = d[i] ?? '';
    out.total += len;
  }
  for (const key of ['l', 'h', 'b'] as const) out[key].length = out.total;
  return out;
}

// ---------------------------------------------------------------------------
// Sound effects: each is a handful of enveloped layers.

export interface SfxLayer {
  /** Oscillator wave, or filtered noise. */
  w: Wave | 'noise';
  /** Start frequency in Hz (filter cutoff for noise). */
  f: number;
  /** End frequency of the sweep; defaults to f. */
  f2?: number;
  /** Start offset in seconds. */
  at?: number;
  /** Duration in seconds. */
  d: number;
  /** Peak gain. */
  v: number;
  /** Attack time in seconds (default 0.004). */
  a?: number;
  /** Hold the level and release at the end instead of decaying. */
  hold?: boolean;
  /** Noise filter type (default lowpass). */
  flt?: 'lowpass' | 'highpass' | 'bandpass';
  q?: number;
  /** Vibrato [rate Hz, depth cents]. */
  vib?: [number, number];
}

export const o = (w: Wave, f: number, f2: number, d: number, v: number, at = 0, extra: Partial<SfxLayer> = {}): SfxLayer => ({ w, f, f2, d, v, at, ...extra });
export const n = (flt: SfxLayer['flt'], f: number, f2: number, d: number, v: number, at = 0, extra: Partial<SfxLayer> = {}): SfxLayer => ({ w: 'noise', flt, f, f2, d, v, at, ...extra });
/** A run of notes ("c5 e5 . g5"), one every `step` seconds. */
export function run(w: Wave, notes: string, step: number, v: number, len = step * 1.6, at = 0): SfxLayer[] {
  const out: SfxLayer[] = [];
  notes.split(/\s+/).forEach((name, i) => {
    const f = noteFreq(name);
    if (f > 0) out.push({ w, f, d: len, v, at: at + i * step });
  });
  return out;
}

/** A struck bell: the note, a third partial a little sharp, and a short knock. */
const bellTone = (f: number, v: number, d: number, at = 0): SfxLayer[] => [o('sine', f, f, d, v, at), o('sine', f * 2.01, f * 2.01, d * 0.6, v * 0.4, at), o('triangle', f * 3.02, f * 3.02, d * 0.25, v * 0.3, at), n('highpass', 4000, 4000, 0.02, v, at)];

export const FALLBACK_SFX = 'blip';

export const SFX: Record<string, SfxLayer[]> = {
  blip: [o('sine', 880, 990, 0.06, 0.16)],
  // A machine gathering power before it fires.
  charge: [o('sawtooth', 110, 660, 0.5, 0.12), o('square', 220, 880, 0.5, 0.05)],
  // UI
  menu: [o('square', 660, 660, 0.045, 0.1)],
  move: [o('triangle', 520, 560, 0.04, 0.2)],
  tick: [o('square', 1200, 1200, 0.02, 0.07)],
  select: run('square', 'a5 e6', 0.055, 0.1, 0.09),
  deny: [o('square', 160, 150, 0.09, 0.14), o('square', 120, 110, 0.14, 0.14, 0.11)],
  error: [o('sawtooth', 210, 190, 0.09, 0.12), o('sawtooth', 160, 140, 0.15, 0.12, 0.11)],
  // Combat
  swing: [n('bandpass', 900, 3400, 0.12, 0.3, 0, { q: 1.2 })],
  // The wand gathers light in three steps, rings when it is full, and goes round.
  spin_1: [o('sine', 330, 440, 0.34, 0.12, 0, { a: 0.05, vib: [9, 14] }), o('triangle', 660, 880, 0.3, 0.05, 0.03)],
  spin_2: [o('sine', 440, 587, 0.34, 0.13, 0, { a: 0.05, vib: [11, 16] }), o('triangle', 880, 1175, 0.3, 0.06, 0.03)],
  spin_3: [o('sine', 587, 880, 0.36, 0.14, 0, { a: 0.05, vib: [13, 18] }), o('triangle', 1175, 1760, 0.32, 0.07, 0.03)],
  spin_full: [...run('triangle', 'a5 e6 a6', 0.05, 0.16, 0.3), o('sine', 1760, 1760, 0.5, 0.08, 0.1, { vib: [8, 22] })],
  spin_lost: [o('triangle', 880, 220, 0.22, 0.12), n('highpass', 3200, 1200, 0.12, 0.12)],
  spin: [n('bandpass', 700, 5200, 0.3, 0.4, 0, { q: 1.1 }), n('bandpass', 3200, 900, 0.24, 0.24, 0.16, { q: 1.3 }), ...run('triangle', 'a4 e5 a5 c#6 e6', 0.045, 0.12, 0.16), o('sine', 170, 60, 0.24, 0.3)],
  hit: [n('lowpass', 2600, 400, 0.09, 0.4), o('square', 230, 90, 0.08, 0.16)],
  hurt: [o('square', 440, 140, 0.22, 0.18), n('lowpass', 1800, 500, 0.07, 0.25)],
  die: [o('square', 620, 80, 0.26, 0.15), n('highpass', 2500, 900, 0.22, 0.14, 0.03)],
  death: [...run('sawtooth', 'a4 f4 d4 bb3 a3', 0.14, 0.11, 0.2), o('triangle', 220, 55, 0.8, 0.3)],
  bite: [o('square', 190, 90, 0.05, 0.16), o('square', 230, 100, 0.06, 0.16, 0.07), n('lowpass', 1500, 600, 0.04, 0.2, 0.07)],
  shoot: [o('square', 900, 380, 0.1, 0.12), n('highpass', 3000, 3000, 0.03, 0.12)],
  enemy_shot: [o('p25', 640, 280, 0.13, 0.11)],
  dodge: [n('bandpass', 1400, 4200, 0.14, 0.2, 0, { q: 1.5 }), o('sine', 480, 920, 0.1, 0.1)],
  clang: [o('square', 1245, 1245, 0.22, 0.07), o('square', 1865, 1840, 0.18, 0.06), o('triangle', 830, 830, 0.3, 0.16), n('highpass', 5000, 5000, 0.03, 0.2)],
  slam: [o('sine', 150, 35, 0.36, 0.6), n('lowpass', 1200, 100, 0.3, 0.4)],
  burst: [n('lowpass', 3200, 200, 0.32, 0.4), o('sine', 130, 40, 0.3, 0.4)],
  // Elements and hazards
  burn: [n('bandpass', 600, 2400, 0.3, 0.24, 0, { q: 0.8 }), o('sawtooth', 110, 170, 0.25, 0.07)],
  ignite: [n('bandpass', 500, 3000, 0.26, 0.26, 0, { q: 0.9 }), o('sawtooth', 200, 520, 0.2, 0.07)],
  freeze: [...run('sine', 'e6 b6 g#6 e7', 0.04, 0.12, 0.12), n('highpass', 6000, 9000, 0.2, 0.08)],
  fall: [o('sine', 900, 110, 0.5, 0.25)],
  emerge: [o('sine', 120, 520, 0.3, 0.22), n('lowpass', 300, 1500, 0.3, 0.2, 0, { a: 0.08 })],
  splash: [n('bandpass', 2600, 500, 0.3, 0.32, 0, { q: 0.7 }), o('sine', 520, 200, 0.1, 0.16)],
  thunder: [n('highpass', 2500, 4000, 0.05, 0.4), n('lowpass', 2400, 80, 1.2, 0.55, 0.03), o('sine', 62, 30, 1.0, 0.4, 0.03)],
  rumble: [n('lowpass', 160, 60, 1.2, 0.6, 0, { a: 0.15 }), o('sine', 46, 34, 1.2, 0.4, 0, { a: 0.15, vib: [9, 80] })],
  wind: [n('bandpass', 400, 1500, 0.6, 0.24, 0, { a: 0.3, q: 1.4 }), n('bandpass', 1500, 500, 0.6, 0.2, 0.5, { a: 0.1, q: 1.4 })],
  // World
  step: [n('lowpass', 650, 300, 0.045, 0.14)],
  push: [n('lowpass', 320, 180, 0.2, 0.4), o('square', 72, 60, 0.16, 0.1)],
  // A stone under his hands: it gives (grit), it grinds along the floor, it settles; and one that will not go.
  lean: [n('bandpass', 1500, 900, 0.05, 0.34, 0, { q: 0.9 }), n('bandpass', 700, 420, 0.13, 0.3, 0.03, { q: 0.8 }), o('triangle', 96, 78, 0.09, 0.22)],
  scrape: [n('bandpass', 520, 380, 0.3, 0.5, 0, { q: 0.8, a: 0.02, hold: true }), n('bandpass', 1700, 1300, 0.26, 0.12, 0.01, { q: 1.4, a: 0.03, hold: true }), o('triangle', 70, 62, 0.28, 0.2, 0, { a: 0.02 })],
  settle: [n('lowpass', 520, 160, 0.09, 0.42), o('sine', 118, 58, 0.13, 0.4)],
  stuck: [o('sine', 150, 90, 0.08, 0.42), n('lowpass', 900, 260, 0.05, 0.3), o('triangle', 210, 160, 0.05, 0.14)],
  stuck_heavy: [o('sine', 84, 46, 0.2, 0.55), n('lowpass', 400, 120, 0.09, 0.35)],
  // A stone goes down into the floor, or comes up out of it.
  sink: [n('lowpass', 260, 140, 0.36, 0.5, 0, { a: 0.05, hold: true }), o('sine', 58, 48, 0.36, 0.26, 0, { a: 0.05 })],
  // Pressure plates: down with a click and a clack, up with a spring, and too little weight on one.
  plate_down: [n('highpass', 2600, 2200, 0.018, 0.3), o('triangle', 330, 170, 0.06, 0.34), n('lowpass', 700, 260, 0.07, 0.34, 0.035), o('sine', 392, 392, 0.24, 0.1, 0.06), o('sine', 588, 588, 0.24, 0.07, 0.1)],
  plate_up: [o('triangle', 170, 320, 0.07, 0.3), n('highpass', 2200, 2800, 0.018, 0.24, 0.05), o('sine', 588, 392, 0.22, 0.08, 0.05), n('lowpass', 480, 200, 0.06, 0.24, 0.05)],
  plate_light: [o('triangle', 180, 150, 0.07, 0.24), n('bandpass', 900, 700, 0.06, 0.16, 0, { q: 2 }), o('triangle', 150, 180, 0.07, 0.16, 0.09)],
  // Things that answer a hand: a locked door on its latch, a great one on its bar, a barred one, a crystal, an iron
  // brazier, a wheel, a coil, roots, fog, and whatever stands between two worlds.
  rattle: [n('bandpass', 2300, 2000, 0.03, 0.3, 0, { q: 2 }), o('square', 620, 560, 0.03, 0.07), n('bandpass', 2600, 2100, 0.03, 0.26, 0.07, { q: 2 }), o('square', 540, 500, 0.03, 0.06, 0.07), n('lowpass', 500, 200, 0.06, 0.3)],
  rattle_big: [n('lowpass', 420, 140, 0.14, 0.45), o('triangle', 120, 80, 0.14, 0.3), n('bandpass', 1500, 1200, 0.05, 0.24, 0.05, { q: 2 }), n('bandpass', 1700, 1300, 0.05, 0.2, 0.14, { q: 2 })],
  barred: [n('lowpass', 620, 220, 0.09, 0.4), o('triangle', 150, 100, 0.1, 0.3), n('bandpass', 1200, 900, 0.03, 0.18, 0.06, { q: 2 })],
  chime: [o('sine', 1319, 1319, 0.4, 0.12), o('sine', 1976, 1970, 0.3, 0.06, 0.01), o('triangle', 2637, 2637, 0.12, 0.04)],
  // A pile of stones comes down, stone after stone.
  crumble: [n('lowpass', 1100, 180, 0.4, 0.32), o('sine', 120, 60, 0.16, 0.34), o('triangle', 260, 170, 0.06, 0.14, 0.1), o('triangle', 220, 140, 0.06, 0.12, 0.19), o('triangle', 180, 110, 0.07, 0.1, 0.29)],
  // The rim of a glass, touched once.
  ping: [o('sine', 1320, 1318, 0.42, 0.13), o('sine', 2640, 2636, 0.2, 0.04)],
  tink: [o('triangle', 620, 590, 0.12, 0.2), o('square', 1480, 1460, 0.05, 0.04), n('lowpass', 900, 400, 0.05, 0.2)],
  whir: [n('bandpass', 700, 1100, 0.12, 0.2, 0, { q: 2, a: 0.03 }), n('bandpass', 1000, 600, 0.2, 0.16, 0.12, { q: 2 }), o('triangle', 240, 190, 0.09, 0.1)],
  crackle: [n('highpass', 4200, 5200, 0.025, 0.24), n('highpass', 3600, 4800, 0.02, 0.2, 0.06), n('highpass', 4600, 5400, 0.02, 0.16, 0.13), o('square', 118, 120, 0.12, 0.04)],
  creak: [o('sawtooth', 150, 210, 0.13, 0.07, 0, { vib: [22, 70], a: 0.02 }), n('bandpass', 900, 1400, 0.09, 0.2, 0, { q: 1.6 }), n('bandpass', 1500, 1100, 0.05, 0.14, 0.09, { q: 1.6 })],
  hush: [n('bandpass', 500, 900, 0.26, 0.2, 0, { q: 0.8, a: 0.09 })],
  hum: [o('sine', 220, 208, 0.34, 0.16, 0, { a: 0.04, vib: [9, 30] }), o('sine', 331, 314, 0.3, 0.08, 0.02, { a: 0.05, vib: [7, 40] })],
  door: [n('lowpass', 420, 140, 0.2, 0.4), o('square', 92, 66, 0.2, 0.12), o('triangle', 180, 120, 0.08, 0.2, 0.16)],
  open: [n('lowpass', 300, 900, 0.16, 0.3), o('triangle', 150, 300, 0.16, 0.2)],
  shut: [n('lowpass', 900, 200, 0.14, 0.4), o('square', 110, 60, 0.12, 0.12)],
  switch: [o('square', 500, 500, 0.035, 0.11), o('square', 750, 750, 0.06, 0.11, 0.045)],
  unlock: [n('highpass', 4000, 4000, 0.02, 0.2), ...run('square', 'e5 g5 b5 e6', 0.05, 0.1, 0.1, 0.03)],
  bark: [o('sawtooth', 390, 220, 0.08, 0.14), o('sawtooth', 430, 230, 0.09, 0.14, 0.13), n('bandpass', 900, 600, 0.06, 0.12, 0.13)],
  baa: [o('sawtooth', 330, 270, 0.42, 0.09, 0, { vib: [16, 60], a: 0.03 }), o('square', 332, 274, 0.4, 0.04, 0.01, { vib: [16, 60], a: 0.03 })],
  honk: [o('sawtooth', 250, 210, 0.16, 0.13), o('square', 330, 230, 0.13, 0.06, 0.02), o('sawtooth', 240, 190, 0.2, 0.12, 0.22)],
  cluck: [o('square', 520, 360, 0.05, 0.05), o('square', 480, 340, 0.05, 0.045, 0.13), o('sawtooth', 560, 760, 0.12, 0.045, 0.26)],
  quack: [o('sawtooth', 340, 230, 0.1, 0.08), o('sawtooth', 320, 210, 0.11, 0.07, 0.17)],
  mew: [o('sawtooth', 900, 1240, 0.12, 0.035), o('triangle', 1240, 820, 0.26, 0.07, 0.11)],
  whine: [o('sine', 620, 900, 0.2, 0.09, 0, { a: 0.05 }), o('sine', 880, 560, 0.26, 0.09, 0.2, { a: 0.04 })],
  ribbit: [o('sawtooth', 130, 190, 0.08, 0.1), o('sawtooth', 150, 230, 0.1, 0.1, 0.11)],
  chirp: [...run('sine', 'e7 g7 e7 b7', 0.05, 0.06, 0.07)],
  portal: [o('sine', 200, 1200, 0.6, 0.16, 0, { vib: [11, 60], a: 0.05 }), o('triangle', 1200, 300, 0.45, 0.12, 0.3), n('bandpass', 800, 4000, 0.6, 0.08, 0, { a: 0.2, q: 2 })],
  // Rewards
  item: run('p25', 'e5 a5 c#6', 0.07, 0.11, 0.14),
  chest: run('square', 'g4 c5 e5 g5 c6', 0.07, 0.1, 0.13),
  coin: run('square', 'b5 e6', 0.06, 0.1, 0.16),
  heal: [...run('sine', 'c5 e5 g5 c6 e6', 0.08, 0.16, 0.2), o('triangle', 262, 262, 0.5, 0.14, 0, { a: 0.05 })],
  power: [o('sawtooth', 110, 880, 0.45, 0.07, 0, { a: 0.1 }), ...run('p25', 'a5 c#6 e6 a6', 0.06, 0.1, 0.14, 0.3)],
  quest: [...run('p25', 'c5 e5 g5 c6 . g5 c6', 0.09, 0.11, 0.16), ...run('triangle', 'c4 . g3 . . . c4', 0.09, 0.2, 0.2)],
  relic: [...run('p25', 'c5 e5 g5 c6 e6 g6 c7', 0.08, 0.1, 0.2), o('triangle', 131, 131, 1.0, 0.24, 0, { a: 0.03 }), o('triangle', 196, 196, 1.0, 0.14, 0, { a: 0.03 }), o('sine', 2093, 2093, 0.6, 0.07, 0.56)],
  fanfare: [
    ...run('p25', 'c5 c5 c5 e5 . g5 . c6', 0.1, 0.11, 0.14),
    o('p25', 1046.5, 1046.5, 0.5, 0.11, 0.7, { hold: true }),
    ...run('square', 'e4 e4 e4 g4 . c5 . e5', 0.1, 0.06, 0.14),
    ...run('triangle', 'c3 . . e3 . g3 . c4', 0.1, 0.24, 0.3),
  ],
  // Spells
  magic: [...run('sine', 'c6 e6 g6 b6 d7', 0.05, 0.11, 0.14), o('triangle', 500, 1500, 0.3, 0.1)],
  cast_flame: [n('bandpass', 400, 2600, 0.3, 0.28, 0, { q: 0.8, a: 0.03 }), o('sawtooth', 150, 460, 0.26, 0.08)],
  cast_frost: [...run('sine', 'b6 g6 e6 b5', 0.045, 0.12, 0.14), n('highpass', 5000, 9000, 0.26, 0.09)],
  cast_telekinesis: [o('sine', 300, 620, 0.4, 0.16, 0, { vib: [14, 70], a: 0.04 }), o('triangle', 150, 310, 0.4, 0.14, 0, { a: 0.04 })],
  cast_gale: [n('bandpass', 500, 3600, 0.45, 0.3, 0, { a: 0.14, q: 1.6 }), o('sine', 700, 1300, 0.3, 0.05, 0.1)],
  cast_lightning: [n('highpass', 3000, 6000, 0.08, 0.35), o('sawtooth', 1800, 200, 0.16, 0.1), n('lowpass', 1800, 200, 0.3, 0.3, 0.08)],
  cast_revelation: [...run('triangle', 'e5 b5 e6 g#6 b6', 0.06, 0.16, 0.2), o('sine', 880, 1760, 0.5, 0.07, 0, { a: 0.1 })],
  cast_blink: [o('sine', 1400, 300, 0.08, 0.16), o('sine', 300, 1700, 0.1, 0.16, 0.1), n('highpass', 6000, 6000, 0.03, 0.1, 0.1)],
  // Echo: a note and its answer a fifth above, softer; the second blow a breath behind his own; one falling note when it goes.
  cast_echo: [o('triangle', 440, 440, 0.34, 0.2), o('sine', 880, 880, 0.3, 0.05), o('triangle', 659.3, 659.3, 0.42, 0.11, 0.13), o('sine', 1318.5, 1318.5, 0.36, 0.03, 0.13)],
  echo_strike: [n('bandpass', 1100, 3800, 0.12, 0.13, 0, { q: 1.4 }), o('sine', 880, 660, 0.1, 0.05)],
  echo_gone: [o('triangle', 659.3, 440, 0.34, 0.1, 0, { a: 0.01 })],
  // Hurt, a cracked pair of notes; broken, glass that falls a long way and a note that does not end well.
  echo_hurt: [o('triangle', 659.3, 610, 0.13, 0.15), o('sine', 1396.9, 1244.5, 0.1, 0.06, 0.02), n('highpass', 4200, 6500, 0.05, 0.13)],
  echo_broken: [n('highpass', 3600, 6500, 0.16, 0.2), o('sine', 1975.5, 1760, 0.12, 0.08, 0.03), o('sine', 1568, 1318.5, 0.14, 0.08, 0.09), o('triangle', 659.3, 311.1, 0.42, 0.16, 0.05), o('triangle', 440, 207.7, 0.46, 0.12, 0.16)],
  /** The spell button: a dull knock, the wand has nobody out there now. */
  echo_lost: [o('triangle', 220, 165, 0.12, 0.14), n('lowpass', 700, 260, 0.05, 0.16)],
  echo_streak: [o('sine', 660, 1320, 0.12, 0.08), n('highpass', 5000, 8000, 0.1, 0.05)],
  // Bells and what stands in the temple
  bell_a: bellTone(523.3, 0.16, 1.1),
  bell_b: bellTone(659.3, 0.16, 1.1),
  bell_chord: [...bellTone(523.3, 0.13, 1.6), ...bellTone(659.3, 0.13, 1.6), ...bellTone(784, 0.1, 1.6), ...bellTone(1046.5, 0.07, 1.4, 0.06)],
  // The bell on the other side: low, a long way off, its strike worn away by the distance (it is never shown).
  bell_far: [o('sine', 174.6, 174.4, 1.6, 0.17, 0, { a: 0.03 }), o('sine', 349.2, 348.6, 1.4, 0.06, 0, { a: 0.02 }), o('sine', 415.3, 414.6, 1.1, 0.045, 0.01, { a: 0.02 }), o('sine', 87.3, 87.3, 1.6, 0.11, 0, { a: 0.05 }), o('sine', 174.6, 174.4, 1.24, 0.06, 0.34, { a: 0.08 })],
  // The old green one in the wall by a stone.
  bell_gate: [...bellTone(329.6, 0.17, 1.6), o('sine', 392, 391, 1.3, 0.05), n('highpass', 3200, 3200, 0.02, 0.14)],
  // Somebody behind a lot of rock: three, and a breath between them.
  knock: [0, 0.34, 0.68].flatMap((at) => [n('lowpass', 420, 150, 0.08, 0.5, at), o('sine', 96, 70, 0.12, 0.2, at)]),
  // A brass tag goes back on its hook.
  tag_click: [o('triangle', 2489, 2460, 0.05, 0.12), o('sine', 3322, 3300, 0.09, 0.05, 0.012), n('highpass', 4500, 4500, 0.02, 0.16), o('sine', 2489, 2470, 0.07, 0.04, 0.1)],
  // One last blow on the anvil, and it is put down.
  hammer_stop: [o('square', 1244.5, 1240, 0.12, 0.05), o('triangle', 830.6, 826, 0.3, 0.17), n('highpass', 4000, 4000, 0.03, 0.2), n('lowpass', 480, 160, 0.09, 0.4, 0.62), o('triangle', 146.8, 120, 0.1, 0.14, 0.62)],
  bell_hood: [n('lowpass', 700, 200, 0.09, 0.35), o('triangle', 196, 180, 0.12, 0.16)],
  bell_tick: [o('sine', 2093, 2093, 0.06, 0.07), n('highpass', 5000, 5000, 0.015, 0.1)],
  guard_slide: [n('bandpass', 260, 420, 0.42, 0.4, 0, { q: 0.9, a: 0.05 }), o('sawtooth', 58, 66, 0.4, 0.07, 0, { a: 0.05, vib: [23, 90] })],
  guard_turn: [n('bandpass', 700, 300, 0.12, 0.3, 0, { q: 1.2 }), o('square', 130, 92, 0.1, 0.08), n('lowpass', 500, 160, 0.06, 0.4, 0.13)],
  way_kept: [n('lowpass', 900, 200, 0.06, 0.4), o('triangle', 196, 196, 0.16, 0.2), n('lowpass', 900, 200, 0.06, 0.4, 0.12), o('triangle', 294, 294, 0.3, 0.2, 0.12)],
  shield_clang: [o('square', 988, 980, 0.16, 0.06), o('triangle', 660, 655, 0.26, 0.18), o('square', 1480, 1470, 0.12, 0.04), n('highpass', 4500, 4500, 0.03, 0.22)],
};

export const SPELL_IDS = ['flame', 'frost', 'telekinesis', 'gale', 'lightning', 'revelation', 'blink', 'echo'] as const;

/** Canonical effect id: "spell_x" and a bare spell name share the "cast_x" sound. */
export function resolveSfxId(id: string): string {
  if (Object.prototype.hasOwnProperty.call(SFX, id)) return id;
  const spell = id.startsWith('spell_') ? id.slice(6) : id;
  if ((SPELL_IDS as readonly string[]).includes(spell)) return `cast_${spell}`;
  if (id.startsWith('spell_') || id.startsWith('cast_')) return 'magic';
  return FALLBACK_SFX;
}

/** Layers for an effect id; unknown ids get the soft fallback blip. */
export function resolveSfx(id: string): SfxLayer[] {
  return SFX[resolveSfxId(id)] ?? [];
}

/** Total length of an effect in seconds. */
export function sfxDuration(layers: SfxLayer[]): number {
  let end = 0;
  for (const l of layers) end = Math.max(end, (l.at ?? 0) + l.d);
  return end;
}

/** Fourier sine coefficients of a pulse wave with the given duty cycle. */
export function pulseCoefficients(duty: number, harmonics = 32): number[] {
  const out = [0];
  for (let k = 1; k <= harmonics; k++) out.push((2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty));
  return out;
}
