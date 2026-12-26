// The score format: how a piece of music is written down, and how it is turned
// into timed events. Pure data and text, no Web Audio, so everything here can
// be tested and measured headlessly. The guide for composers is README.md.

import { noteToMidi, TRACKS, type Inst } from './songs';

// ------------------------------------------------------------------ events
export interface Ev {
  /** Start and length in steps, counted from the start of the section (fractions come from tuplets). */
  t: number;
  d: number;
  /** Midi notes sounding together; empty for a drum. */
  n: number[];
  /** Loudness, 1 = normal. */
  v: number;
  /** Drum letters struck together. */
  k?: string[];
  /** Legato slides: at step t glide to midi n. */
  bend?: { t: number; n: number }[];
  /** The note slides in from this midi note. */
  from?: number;
  /** Cut short. */
  short?: boolean;
  /** An ornament (or for drums: the stroke itself) that only some passes play. */
  maybe?: boolean;
  /** Quick neighbour note to flick to (filled in when a pass is made). */
  flick?: number;
}

export interface Line {
  len: number;
  ev: Ev[];
}

/** Drum letters. The first seven are the original kit and never change. */
export const DRUMS: Record<string, string> = {
  k: 'kick', s: 'snare', h: 'closed hat', o: 'open hat', t: 'tom / wood', m: 'metal clank', c: 'crash',
  b: 'big low drum', f: 'frame drum, low', g: 'frame drum, edge', x: 'shaker', z: 'rim click',
  w: 'wood block, high', q: 'wood block, low', y: 'small bell', r: 'brush', u: 'swell into the next beat', p: 'clap', j: 'anvil', e: 'deep thud',
};

const NOTE = '[a-g][#b]?-?\\d';
const NOTE_TOKEN = new RegExp(`^(~)?(${NOTE}(?:\\+${NOTE})*)(?:/(${NOTE}))?([!,'%]*)$`);
const DRUM_TOKEN = /^([a-z](?:\+[a-z])*)([!,%]*)$/;
const LEXER = /\[|\](?:\*\d+)?|\{|\}(?::\d+(?:\.\d+)?)?|\||[^\s|[\]{}]+/g;

/** Unrolls [ ... ]*n groups (they may be nested). */
export function lex(src: string): string[] {
  const stack: string[][] = [[]];
  for (const tok of src.match(LEXER) ?? []) {
    if (tok === '[') stack.push([]);
    else if (tok[0] === ']') {
      const body = stack.pop()!;
      const into = stack[stack.length - 1];
      if (!into) throw new Error('"]" without "["');
      const n = tok.length > 1 ? Number(tok.slice(2)) : 1;
      for (let i = 0; i < n; i++) into.push(...body);
    } else stack[stack.length - 1]!.push(tok);
  }
  if (stack.length !== 1) throw new Error('"[" is never closed');
  return stack[0]!;
}

const cache = new Map<string, Line>();
const EPS = 1e-6;

/** Parses one line of notation. `bar` is the bar length in steps: every "|" must fall on a multiple of it. */
export function parseLine(src: string, bar: number, drums = false): Line {
  const key = `${bar}${drums ? 'd' : 'n'}${src}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const ev: Ev[] = [];
  let pos = 0;
  let unit = 1;
  let vel = 7;
  let ramp: { from: number; to: number; t0: number; t1: number } | null = null;
  let open: Ev | null = null;
  let tuplet: { at: number; tokens: number; saved: number; first: number } | null = null;
  const fail = (why: string): never => {
    throw new Error(`${why} at bar ${Math.floor(pos / bar) + 1}, step ${Math.round((pos % bar) * 100) / 100}`);
  };
  const loud = (): number => {
    if (ramp) {
      const k = Math.min(1, Math.max(0, (pos - ramp.t0) / (ramp.t1 - ramp.t0)));
      return (ramp.from + (ramp.to - ramp.from) * k) / 7;
    }
    return vel / 7;
  };
  const put = (e: Ev, marks: string): void => {
    if (marks.includes('!')) e.v *= 1.3;
    if (marks.includes(',')) e.v *= 0.6;
    if (marks.includes("'")) e.short = true;
    if (marks.includes('%')) e.maybe = true;
    ev.push(e);
    open = e;
    pos += unit;
  };
  const tokens = lex(src);
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i]!;
    let m: RegExpExecArray | null;
    if (tok === '|') {
      const off = pos % bar;
      if (off > EPS && bar - off > EPS) fail('bar line in the wrong place');
      pos = Math.round(pos);
    } else if (tok === '-') {
      if (open) (open as Ev).d += unit;
      pos += unit;
    } else if (tok === '.') {
      open = null;
      pos += unit;
    } else if (tok === '=') {
      if (pos % bar > EPS || pos < bar) fail('"=" repeats a whole bar and must stand at the start of one');
      for (const e of ev.filter((x) => x.t >= pos - bar - EPS && x.t < pos - EPS)) {
        ev.push({ ...e, t: e.t + bar, ...(e.bend ? { bend: e.bend.map((b) => ({ t: b.t + bar, n: b.n })) } : {}) });
      }
      open = null;
      pos += bar;
    } else if (tok === '{') {
      if (tuplet) fail('tuplets cannot be nested');
      let n = 0;
      let j = i + 1;
      while (j < tokens.length && tokens[j]![0] !== '}') if (!/^[vx]\d/.test(tokens[j++]!)) n++;
      const end = tokens[j];
      if (end === undefined || n === 0) fail('"{" is never closed');
      const span = end!.length > 1 ? Number(end!.slice(2)) : 2 * unit;
      tuplet = { at: pos, tokens: n, saved: unit, first: span };
      unit = span / n;
    } else if (tok[0] === '}') {
      if (!tuplet) fail('"}" without "{"');
      pos = tuplet!.at + tuplet!.first;
      unit = tuplet!.saved;
      tuplet = null;
    } else if ((m = /^x(\d+)$/.exec(tok))) {
      unit = Number(m[1]);
    } else if ((m = /^v(\d+(?:\.\d+)?)(?:>(\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?))?$/.exec(tok))) {
      vel = Number(m[1]);
      ramp = null;
      if (m[2] !== undefined) {
        ramp = { from: vel, to: Number(m[2]), t0: pos, t1: pos + Number(m[3]) * bar };
        vel = ramp.to;
      }
    } else if (drums) {
      m = DRUM_TOKEN.exec(tok);
      const letters = m?.[1]!.split('+') ?? [];
      if (!m || letters.some((l) => !(l in DRUMS))) fail(`unknown drum "${tok}"`);
      put({ t: pos, d: unit, n: [], v: loud(), k: letters }, m![2]!);
      open = null;
    } else {
      m = NOTE_TOKEN.exec(tok);
      if (!m) fail(`unknown token "${tok}"`);
      const notes = m![2]!.split('+').map((x) => noteToMidi(x)!);
      const last = open as Ev | null;
      if (m![1]) {
        if (!last || notes.length !== 1 || last.n.length !== 1) fail('a slide "~" needs one sounding note before it');
        (last!.bend ??= []).push({ t: pos, n: notes[0]! });
        last!.d += unit;
        pos += unit;
      } else if (m![3]) {
        if (notes.length !== 1) fail('only a single note can slide in');
        put({ t: pos, d: unit, n: [noteToMidi(m![3])!], v: loud(), from: notes[0]! }, m![4]!);
      } else put({ t: pos, d: unit, n: notes, v: loud() }, m![4]!);
    }
  }
  if (tuplet) fail('"{" is never closed');
  const line = { len: Math.round(pos * 1e6) / 1e6, ev };
  cache.set(key, line);
  return line;
}

// ------------------------------------------------------------------ pieces
export type Mode = 'major' | 'minor' | 'dorian' | 'phrygian' | 'lydian' | 'mixolydian' | 'locrian' | 'harmonic' | 'spanish' | 'whole' | 'augmented';

/** Semitones above the tonic. Every mode is listed with seven degrees except the last two. */
export const MODES: Record<Mode, number[]> = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  locrian: [0, 1, 3, 5, 6, 8, 10],
  harmonic: [0, 2, 3, 5, 7, 8, 11],
  spanish: [0, 1, 4, 5, 7, 8, 10],
  whole: [0, 2, 4, 6, 8, 10],
  augmented: [0, 3, 4, 7, 8, 11],
};

/** Pitch class of a key name such as "f#" or "Bb". */
export const pitchClass = (key: string): number => {
  const m = noteToMidi(`${key.toLowerCase()}4`);
  if (m === null) throw new Error(`unknown key "${key}"`);
  return m % 12;
};

export interface Osc {
  /** Wave name: see WAVES in instruments.ts, or one of the original ones. */
  w: string;
  v?: number;
  /** Frequency multiplier (2 = an octave up). */
  x?: number;
  /** Detune in cents. */
  det?: number;
  /** This partial dies away with its own time constant (seconds). */
  fade?: number;
}

export interface InstDef {
  /** An instrument of the original soundtrack, played exactly as before. */
  chip?: Inst;
  osc: Osc[];
  /** Level. Set so that all instruments are equally loud at v = 1 of the part. */
  v: number;
  /** Attack, decay time, sustain level, release (seconds). */
  a: number;
  d: number;
  s: number;
  r: number;
  /** Plucked and struck sounds ring this long after the written length. */
  ring?: number;
  /** Lowpass: start, end and time constant of its sweep. */
  cut?: number;
  cutTo?: number;
  cutT?: number;
  /** Vibrato depth in cents, and how long the note is held before it starts. */
  vib?: number;
  vibWait?: number;
  /** Air or pick noise. */
  noise?: { v: number; f: number; q: number; d: number };
  /** 2 = never dropped (melody, bass), 1 = normal, 0 = first to go when too much sounds at once. */
  prio?: 0 | 1 | 2;
}

export interface Part {
  /** Instrument name (instruments.ts), a changed copy of one, or 'drums'. */
  inst: string | (Partial<InstDef> & { of?: string });
  /** Volume of the part, 1 = the instrument's own level. */
  v?: number;
  /** -1 left .. 1 right. Leave out for the middle. */
  pan?: number;
  /** How much goes into the piece's echo, 0..1. */
  echo?: number;
  /** Fixed lowpass on the whole part (Hz). */
  cut?: number;
  /**
   * When the part sounds. Words: base (always, the default), calm, full, danger, p1..p4 (dungeon progress at
   * least that far), low (little health), echo (his echo stands in the room), hush (just before a guardian's door). "a&b" needs both, "a|b" either,
   * "!a" not a. In hush only parts that name it sound.
   */
  layer?: string;
  /** Semitones up or down, applied to what is written. */
  shift?: number;
}

export type AutoPoint = [bar: number, value: number];
export interface Auto {
  part: string;
  /** vol: 1 = normal; cut: Hz. Points are joined by straight lines. */
  what: 'vol' | 'cut';
  at: AutoPoint[];
}

export interface Section {
  bars: number;
  /** Start from another section; what is written here replaces it. */
  like?: string;
  /** Notation per part. A list is one version per time the section comes round. Shorter lines repeat to fill the section. null = tacet. */
  parts?: Record<string, string | string[] | null>;
  /** Last bar of a part, replaced on some passes by one of these. */
  fills?: Record<string, string[]>;
  /** Transpose everything but the drums. */
  shift?: number;
  bpm?: number;
  /** Tempo at the end of the section (even change). */
  bpmTo?: number;
  /** Other metre: bar and beat length in steps. */
  bar?: number;
  beat?: number;
  auto?: Auto[];
  /** Key and mode for the checker and stingers, where the section leaves the home key. */
  key?: string;
  mode?: Mode;
}

export interface Form {
  /** Played once. */
  intro?: string[];
  /** Repeated for ever. Leave empty for something that plays once and stops. */
  loop: string[];
}

export interface Echo {
  /** Delay in beats. */
  beats: number;
  /** Feedback 0..0.6. */
  fb: number;
  /** Lowpass in the loop (Hz). */
  tone: number;
  /** Bounce between left and right. */
  wide?: boolean;
}

export type Role = 'region' | 'town' | 'moment' | 'dungeon' | 'boss' | 'sting' | 'system';

export interface Piece {
  id: string;
  role: Role;
  /** Beats a minute; a beat is `beat` steps. */
  bpm: number;
  /** Steps in a beat: 4 = sixteenths in 4/4, 6 = sixteenths under a dotted quarter in 6/8. */
  beat: number;
  /** Steps in a bar: 16 in 4/4, 12 in 3/4 and 6/8, 20 in 5/4. */
  bar: number;
  /** For people: "6/8". */
  metre: string;
  /** Strong points of a bar in steps, when they are not simply the beats (5/4 as 3+2: [0, 12]). */
  strong?: number[];
  /** 0 = straight, 0.33 = triplet swing, applied to pairs of `swingUnit` steps (default half a beat). */
  swing?: number;
  swingUnit?: number;
  key: string;
  mode: Mode;
  /** Level of the whole piece. */
  v?: number;
  /** A number is the original soundtrack's echo. */
  echo?: Echo | number;
  parts: Record<string, Part>;
  sections: Record<string, Section>;
  form: Form;
  /** Other forms: phase2, phase3 (guardians), tail (closes the piece before a rest), outro (the last blow), minor (stingers in a minor key). */
  forms?: Record<string, Form>;
  /** After this many loops: the tail, then so many seconds of only wind and birds, then from the top. */
  rest?: { after: number; gap: [number, number] };
  /** How it comes in. bar: on the next bar line (default); beat; cut: at once; soft: after the old one has gone. */
  enter?: 'bar' | 'beat' | 'cut' | 'soft';
  /** false: always from the top, never where it was left. */
  resume?: boolean;
  /** Stingers: how far the music under them is turned down (0 = silent). */
  duck?: number;
}

// --------------------------------------------------------------- the clock
/** One playing of a section: its events and its own clock. */
export interface Instance {
  name: string;
  pass: number;
  bars: number;
  bar: number;
  beat: number;
  /** Semitones added to every note (already applied to the events). */
  shift: number;
  steps: number;
  parts: Record<string, Ev[]>;
  auto: Auto[];
  /** Seconds from the start of the section to a step (swing and tempo changes included). */
  at(step: number): number;
}

export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Small seeded generator, so that a piece varies but always the same way in tests. */
export function dice(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function flat(piece: Piece, name: string, depth = 0): Section {
  const s = piece.sections[name];
  if (!s) throw new Error(`${piece.id}: no section "${name}"`);
  if (!s.like) return s;
  if (depth > 5) throw new Error(`${piece.id}: "${name}" goes round in circles`);
  const base = flat(piece, s.like, depth + 1);
  return { ...base, ...s, parts: { ...base.parts, ...s.parts }, fills: { ...base.fills, ...s.fills }, auto: s.auto ?? base.auto };
}

/** Next scale note above or below a midi note. */
export function neighbour(midi: number, key: string, mode: Mode, dir: 1 | -1): number {
  const root = pitchClass(key);
  const set = MODES[mode];
  let n = midi + dir;
  while (!set.includes((((n - root) % 12) + 12) % 12)) n += dir;
  return n;
}

/** Makes the events of one pass of a section. `seed` changes the small random choices. */
export function perform(piece: Piece, name: string, pass: number, seed = 0): Instance {
  const s = flat(piece, name);
  const bar = s.bar ?? piece.bar;
  const beat = s.beat ?? piece.beat;
  const steps = bar * s.bars;
  const rnd = dice(hash(`${piece.id}:${name}:${pass}:${seed}`));
  const parts: Record<string, Ev[]> = {};
  const key = s.key ?? piece.key;
  const mode = s.mode ?? piece.mode;
  for (const [pname, src] of Object.entries(s.parts ?? {})) {
    const def = piece.parts[pname];
    if (!def) throw new Error(`${piece.id}: section ${name} writes for "${pname}", which is not a part`);
    if (src === null) continue;
    const text = Array.isArray(src) ? src[pass % src.length]! : src;
    const drums = def.inst === 'drums';
    let line: Line;
    try {
      line = parseLine(text, bar, drums);
    } catch (e) {
      throw new Error(`${piece.id}/${name}/${pname}: ${(e as Error).message}`);
    }
    if (line.len === 0 || Math.abs(steps / line.len - Math.round(steps / line.len)) > EPS || line.len > steps + EPS) {
      throw new Error(`${piece.id}/${name}/${pname}: ${line.len} steps do not fill ${s.bars} bars of ${bar}`);
    }
    const shift = drums ? 0 : (s.shift ?? 0) + (def.shift ?? 0);
    const out: Ev[] = [];
    const add = (l: Line, from: number, until: number): void => {
      for (const e of l.ev) {
        const t = e.t + from;
        if (t >= until - EPS) continue;
        // For drums the mark means the stroke is sometimes left out; for notes the ornament is.
        const lucky = e.maybe ? rnd() < 0.5 : false;
        if (drums && e.maybe && !lucky) continue;
        const c: Ev = { ...e, t, n: shift ? e.n.map((x) => x + shift) : e.n };
        if (e.from !== undefined) c.from = e.from + shift;
        if (e.bend) c.bend = e.bend.map((b) => ({ t: b.t + from, n: b.n + shift }));
        if (!drums && lucky && e.n.length === 1) c.flick = neighbour(e.n[0]!, key, mode, rnd() < 0.75 ? 1 : -1) + shift;
        out.push(c);
      }
    };
    const fills = s.fills?.[pname];
    const fill = fills && rnd() < 0.7 ? fills[Math.floor(rnd() * fills.length)] : undefined;
    const end = fill !== undefined ? steps - bar : steps;
    for (let o = 0; o < steps - EPS; o += line.len) add(line, o, end);
    if (fill !== undefined) {
      const l = parseLine(fill, bar, drums);
      if (Math.abs(l.len - bar) > EPS) throw new Error(`${piece.id}/${name}/${pname}: a fill is one bar long`);
      add(l, end, steps);
    }
    parts[pname] = out;
  }
  // The clock: swing bends each pair of units, a tempo change is integrated.
  const b0 = s.bpm ?? piece.bpm;
  const b1 = s.bpmTo ?? b0;
  const sw = piece.swing ?? 0;
  const u = piece.swingUnit ?? beat / 2;
  const warp = (x: number): number => {
    if (sw === 0) return x;
    const p = Math.floor(x / (2 * u)) * 2 * u;
    const f = x - p;
    return p + (f < u ? f * (1 + sw) : u * (1 + sw) + (f - u) * (1 - sw));
  };
  const at = (step: number): number => {
    const x = warp(step);
    if (b1 === b0) return (x * 60) / (beat * b0);
    const slope = (b1 - b0) / steps;
    return (60 / (beat * slope)) * Math.log((b0 + slope * x) / b0);
  };
  return { name, pass, bars: s.bars, bar, beat, steps, shift: s.shift ?? 0, parts, auto: s.auto ?? [], at };
}

/** Walks a form: intro once, then the loop for ever. Counts how often each section has been played. */
export class Walker {
  index = 0;
  passes: Record<string, number> = {};
  /** Finished rounds of the loop. */
  loops = 0;
  constructor(readonly piece: Piece, readonly formName = '', readonly seed = 0) {}

  get form(): Form {
    return (this.formName && this.piece.forms?.[this.formName]) || this.piece.form;
  }

  next(): Instance | null {
    const f = this.form;
    const intro = f.intro?.length ?? 0;
    if (this.index >= intro + f.loop.length) {
      if (f.loop.length === 0) return null;
      this.index = intro;
      this.loops++;
    }
    const name = this.index < intro ? f.intro![this.index]! : f.loop[this.index - intro]!;
    this.index++;
    const pass = this.passes[name] ?? 0;
    this.passes[name] = pass + 1;
    return perform(this.piece, name, pass, this.seed);
  }
}

// ------------------------------------------------------------------ layers
export interface LayerState {
  /** 0 calm, 1 full, 2 danger. */
  intensity: number;
  progress: number;
  low: boolean;
  hush: boolean;
  /** His echo stands beside him. */
  echo?: boolean;
}

/** Does a part with this layer rule sound? */
export function layerOn(rule: string | undefined, s: LayerState): boolean {
  const r = rule ?? 'base';
  if (s.hush && !/(^|[|&])hush/.test(r)) return false;
  return r.split('|').some((alt) =>
    alt.split('&').every((w) => {
      const not = w[0] === '!';
      const word = not ? w.slice(1) : w;
      let on: boolean;
      switch (word) {
        case 'base': on = true; break;
        case 'calm': on = s.intensity === 0; break;
        case 'full': on = s.intensity >= 1; break;
        case 'danger': on = s.intensity >= 2; break;
        case 'low': on = s.low; break;
        case 'hush': on = s.hush; break;
        case 'echo': on = s.echo === true; break;
        default: {
          const m = /^p([1-4])$/.exec(word);
          if (!m) throw new Error(`unknown layer "${word}"`);
          on = s.progress >= Number(m[1]);
        }
      }
      return on !== not;
    }),
  );
}

// ------------------------------------------------------------- the old book
const OLD_KEYS: Record<string, [string, Mode]> = {
  title: ['d', 'major'], field: ['g', 'major'], town: ['f', 'major'], cave: ['a', 'harmonic'], dungeon: ['d', 'harmonic'],
  d01: ['e', 'dorian'], d02: ['g', 'minor'], d03: ['c', 'harmonic'], d04: ['a', 'lydian'], d05: ['e', 'minor'], d06: ['b', 'minor'],
  d07: ['d', 'phrygian'], d08: ['c', 'whole'], boss: ['e', 'minor'], finalboss: ['c', 'harmonic'], veil: ['f#', 'minor'], ending: ['c', 'major'],
};

/**
 * A track of the original soundtrack as a piece: same notes, same sounds, same clock. Its parts are l (melody),
 * h (figure), b (bass) and d (drums), its sections the old patterns (A, A2, B ...).
 * To extend one, ask for a finer grid (2 = sixteenths, 4 = thirty-seconds) and add parts, sections and layers:
 *   const old = pieceFromTrack('d01', 2);
 *   export const d01: Piece = { ...old, role: 'dungeon', parts: { ...old.parts, ... }, sections: { ...old.sections, C: ... }, ... };
 */
export function pieceFromTrack(id: string, grid = 1): Piece {
  const t = TRACKS[id];
  if (!t) throw new Error(`unknown track "${id}"`);
  const chip = (c: Inst): Part => ({ inst: { chip: c } });
  const unit = grid > 1 ? `x${grid} ` : '';
  const [key, mode] = OLD_KEYS[id] ?? ['c', 'major'];
  const sections: Record<string, Section> = {};
  for (const [name, p] of Object.entries(t.patterns)) {
    sections[name] = { bars: parseLine(p.d, 8, true).len / 8, parts: { l: unit + p.l, h: unit + p.h, b: unit + p.b, d: unit + p.d } };
  }
  return {
    id, role: 'system', bpm: t.bpm, beat: 2 * grid, bar: 8 * grid, metre: '4/4', key, mode,
    ...(t.echo ? { echo: t.echo } : {}),
    parts: { l: chip(t.inst.l), h: chip(t.inst.h), b: chip(t.inst.b), d: { inst: 'drums' } },
    sections, form: { loop: [...t.order] },
  };
}
