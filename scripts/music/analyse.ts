// What can be known about a piece without hearing it. Notes: ranges, clashes, contour, repetition, motifs.
// Sound (samples from render.ts): loudness, peaks, spectrum, clicks. Pure functions; check.ts and render.ts print them.

import { layerOn, Walker, type LayerState, type Piece } from '../../src/platform/audio/format';
import { findMotif, MOTIFS, type MotifId } from '../../src/platform/audio/motifs';

export interface Note {
  part: string;
  t: number;
  end: number;
  midi: number;
  v: number;
  /** Bar counted from the start of the piece, and step in it. */
  bar: number;
  step: number;
  steps: number;
  chordSize: number;
  slides: number[];
}
export interface BarInfo {
  t: number;
  section: string;
  index: number;
  steps: number;
  beat: number;
  /** Everything struck in this bar, as text: two equal bars sound the same. */
  sig: string;
}
export interface Roll {
  notes: Note[];
  drums: { part: string; t: number; k: string; v: number; bar: number }[];
  bars: BarInfo[];
  seconds: number;
  /** Seconds of one round of the loop, and of the intro. */
  intro: number;
  loop: number;
}

export const ALL: LayerState = { intensity: 2, progress: 4, low: false, hush: false };

/** Plays the score on paper: the events of the first `seconds` seconds. */
export function unroll(piece: Piece, seconds: number, layers: LayerState = { ...ALL, intensity: 1 }, form = ''): Roll {
  const w = new Walker(piece, form);
  const out: Roll = { notes: [], drums: [], bars: [], seconds: 0, intro: 0, loop: 0 };
  const introLen = w.form.intro?.length ?? 0;
  const span = introLen + w.form.loop.length;
  let t0 = 0;
  let n = 0;
  while (t0 < seconds) {
    const c = w.next();
    if (!c) break;
    const first = out.bars.length;
    const sigs: string[][] = Array.from({ length: c.bars }, () => []);
    for (const [part, evs] of Object.entries(c.parts)) {
      if (!layerOn(piece.parts[part]!.layer, layers)) continue;
      for (const e of evs) {
        const b = Math.min(c.bars - 1, Math.floor(e.t / c.bar + 1e-6));
        const step = e.t - b * c.bar;
        const t = t0 + c.at(e.t);
        sigs[b]!.push(`${part}@${step.toFixed(2)}:${e.k ? e.k.join('+') : `${e.n.join('+')}x${e.d}${(e.bend ?? []).map((x) => `~${x.n}`).join('')}`}`);
        if (e.k) for (const k of e.k) out.drums.push({ part, t, k, v: e.v, bar: first + b });
        else for (const m of e.n) out.notes.push({ part, t, end: t0 + c.at(e.t + e.d), midi: m, v: e.v, bar: first + b, step, steps: e.d, chordSize: e.n.length, slides: (e.bend ?? []).map((x) => x.n) });
      }
    }
    for (let b = 0; b < c.bars; b++) out.bars.push({ t: t0 + c.at(b * c.bar), section: c.name, index: b, steps: c.bar, beat: c.beat, sig: sigs[b]!.sort().join(' ') });
    t0 += c.at(c.steps);
    n++;
    if (n <= introLen) out.intro = t0;
    if (n === span) out.loop = t0 - out.intro;
  }
  out.seconds = t0;
  out.notes.sort((a, b) => a.t - b.t || a.midi - b.midi);
  return out;
}

export interface Report {
  id: string;
  bars: number;
  intro: number;
  loop: number;
  /** Bars that sound exactly like an earlier one, share of all in the first round of the loop. */
  repeated: number;
  /** Seconds until any four bars in a row come back exactly (Infinity: not within the time looked at). */
  firstRepeat: number;
  range: Record<string, [number, number]>;
  outOfRange: string[];
  /** Two held voices a semitone (or minor ninth), a major seventh, a tritone apart on a strong beat. */
  semitones: string[];
  sevenths: string[];
  tritones: string[];
  strongBeats: number;
  /** Per pair of melody parts: longest run of moves in parallel at one and the same interval. */
  parallels: string[];
  melody: Record<string, { notes: number; span: number; steps: number; leaps: number; widest: number; turns: number; peakAt: number; sameNote: number }>;
  motifs: string[];
  warnings: string[];
}

const LEADS = /^(flute|whistle|reed|oboe|brass|fiddle|chiplead|chipsoft|choir|strings|glass|musicbox|bell)$/;

export function isMelody(piece: Piece, part: string): boolean {
  const i = piece.parts[part]!.inst;
  if (i === 'drums') return false;
  if (typeof i !== 'string') return i.chip ? part === 'l' : LEADS.test(i.of ?? '');
  return LEADS.test(i);
}

const NAMES = ['c', 'c#', 'd', 'd#', 'e', 'f', 'f#', 'g', 'g#', 'a', 'a#', 'b'];
const nm = (m: number): string => `${NAMES[((m % 12) + 12) % 12]}${Math.floor(m / 12) - 1}`;

export function check(piece: Piece, seconds = 240, layers: LayerState = { ...ALL, intensity: 1 }, form = ''): Report {
  const r = unroll(piece, seconds, layers, form);
  const rep: Report = {
    id: piece.id, bars: 0, intro: r.intro, loop: r.loop, repeated: 0, firstRepeat: Infinity, range: {}, outOfRange: [],
    semitones: [], sevenths: [], tritones: [], strongBeats: 0, parallels: [], melody: {}, motifs: [], warnings: [],
  };
  const f = (form && piece.forms?.[form]) || piece.form;
  rep.bars = [...(f.intro ?? []), ...f.loop].reduce((n, s) => {
    let q = piece.sections[s]!;
    while (q.bars === undefined && q.like) q = piece.sections[q.like]!;
    return n + q.bars;
  }, 0);

  // Repetition.
  const seen = new Set<string>();
  let same = 0;
  r.bars.slice(0, rep.bars).forEach((b) => {
    if (seen.has(b.sig)) same++;
    seen.add(b.sig);
  });
  rep.repeated = same / Math.max(1, Math.min(rep.bars, r.bars.length));
  const fours = new Set<string>();
  for (let i = 0; i + 4 <= r.bars.length; i++) {
    const s = r.bars.slice(i, i + 4).map((b) => b.sig).join('\n');
    if (s.trim() !== '' && fours.has(s)) {
      rep.firstRepeat = r.bars[i]!.t;
      break;
    }
    fours.add(s);
  }

  // Ranges.
  const by = new Map<string, Note[]>();
  for (const n of r.notes) (by.get(n.part) ?? by.set(n.part, []).get(n.part)!).push(n);
  for (const [part, ns] of by) {
    const lo = Math.min(...ns.map((n) => n.midi));
    const hi = Math.max(...ns.map((n) => n.midi));
    rep.range[part] = [lo, hi];
    const def = piece.parts[part]!.inst;
    const low = typeof def === 'string' && /bass|drone|growl/.test(def);
    const [a, b] = low ? [26, 62] : isMelody(piece, part) ? [48, 93] : [36, 96];
    if (lo < a || hi > b) rep.outOfRange.push(`${part} ${nm(lo)}..${nm(hi)}`);
  }

  // Clashes: what is held across a strong beat, or struck on it and kept for at least half a beat.
  const strongOf = (b: BarInfo): number[] => piece.strong ?? Array.from({ length: Math.round(b.steps / b.beat) }, (_, i) => i * b.beat);
  let from = 0;
  r.bars.forEach((b, bi) => {
    const next = r.bars[bi + 1]?.t ?? r.seconds;
    const stepDur = (next - b.t) / b.steps;
    for (const s of strongOf(b)) {
      const t = b.t + s * stepDur + stepDur * 0.2;
      rep.strongBeats++;
      while (from < r.notes.length && r.notes[from]!.end < b.t - 20) from++;
      const held: Note[] = [];
      for (let i = from; i < r.notes.length && r.notes[i]!.t <= t; i++) {
        const n = r.notes[i]!;
        if (n.end > t && n.steps >= b.beat / 2 && n.slides.length === 0) held.push(n);
      }
      for (let i = 0; i < held.length; i++) {
        for (let j = i + 1; j < held.length; j++) {
          const x = held[i]!;
          const y = held[j]!;
          if (x.part === y.part) continue;
          const d = Math.abs(x.midi - y.midi);
          const where = `bar ${bi + 1} (${b.section}.${b.index + 1}) step ${s}: ${x.part} ${nm(x.midi)} / ${y.part} ${nm(y.midi)}`;
          if (d % 12 === 1) rep.semitones.push(where);
          else if (d % 12 === 11) rep.sevenths.push(where);
          else if (d % 12 === 6) rep.tritones.push(where);
        }
      }
    }
  });

  // Melody.
  const lines = [...by].filter(([p]) => isMelody(piece, p));
  for (const [part, ns] of lines) {
    const m = ns.filter((n) => n.chordSize === 1).flatMap((n) => [n.midi, ...n.slides]);
    if (m.length < 4) continue;
    let steps = 0;
    let leaps = 0;
    let widest = 0;
    let turns = 0;
    let dir = 0;
    let stay = 0;
    for (let i = 1; i < m.length; i++) {
      const d = m[i]! - m[i - 1]!;
      if (d === 0) stay++;
      else if (Math.abs(d) <= 2) steps++;
      else leaps++;
      widest = Math.max(widest, Math.abs(d));
      if (d !== 0 && Math.sign(d) !== dir) {
        if (dir !== 0) turns++;
        dir = Math.sign(d);
      }
    }
    const top = Math.max(...m);
    const once = ns.filter((n) => n.t < r.intro + r.loop);
    const peak = once.find((n) => n.midi === Math.max(...once.map((x) => x.midi)));
    const k = m.length - 1;
    rep.melody[part] = {
      notes: m.length, span: top - Math.min(...m), steps: steps / k, leaps: leaps / k, widest, turns: turns / k,
      peakAt: peak ? (peak.t - r.intro) / Math.max(1, r.loop) : 0, sameNote: stay / k,
    };
    if (widest > 16) rep.warnings.push(`${part}: a leap of ${widest} semitones`);
    if (leaps / k > 0.65) rep.warnings.push(`${part}: more leaps than steps (${Math.round((leaps / k) * 100)}%)`);
    if (stay / k > 0.4) rep.warnings.push(`${part}: ${Math.round((stay / k) * 100)}% repeated notes`);
  }
  for (let i = 0; i < lines.length; i++) {
    for (let j = i + 1; j < lines.length; j++) {
      const [pa, a] = lines[i]!;
      const [pb, b] = lines[j]!;
      let run = 0;
      let best = 0;
      let gap = 0;
      let prev: [number, number] | null = null;
      for (const x of a) {
        const y = b.find((q) => Math.abs(q.t - x.t) < 0.02);
        if (!y) {
          prev = null;
          run = 0;
          continue;
        }
        if (prev && x.midi !== prev[0] && Math.abs(x.midi - y.midi - (prev[0] - prev[1])) === 0) run++;
        else run = 0;
        if (run > best) {
          best = run;
          gap = Math.abs(x.midi - y.midi);
        }
        prev = [x.midi, y.midi];
      }
      if (best >= 4) rep.parallels.push(`${pa}/${pb}: ${best} moves in a row at ${gap} semitones`);
    }
  }

  // Motifs, in the notes of one part at a time, in the section's own key.
  for (const id of Object.keys(MOTIFS) as MotifId[]) {
    const hits: string[] = [];
    for (const [part, ns] of by) {
      const single = ns.filter((n) => n.chordSize === 1);
      const secKeys = new Set(r.bars.map((b) => b.section));
      for (const sec of secKeys) {
        const q = piece.sections[sec]!;
        const mine = single.filter((n) => r.bars[n.bar]!.section === sec);
        const key = q.key ?? piece.key;
        const mode = q.mode ?? piece.mode;
        for (const exact of [true, false]) {
          const at = findMotif(mine.map((n) => n.midi), key, mode, id, exact).filter((i) => {
            const len = MOTIFS[id].degrees.length;
            return mine[i + len - 1]!.t - mine[i]!.t < 14;
          });
          if (at.length > 0) {
            hits.push(`${part} in ${sec}${exact ? '' : ' (moved to another degree)'} x${at.length}`);
            break;
          }
        }
      }
    }
    if (hits.length > 0) rep.motifs.push(`${id}: ${hits.join(', ')}`);
  }

  if (rep.outOfRange.length) rep.warnings.push(`out of range: ${rep.outOfRange.join(', ')}`);
  const main = piece.role === 'region' || piece.role === 'dungeon' || piece.role === 'town' || piece.role === 'boss';
  if (main && form === '') {
    if (rep.firstRepeat < 90) rep.warnings.push(`four bars come back exactly after ${rep.firstRepeat.toFixed(0)} s (aim for 90 s and more)`);
    if (rep.bars < 32) rep.warnings.push(`only ${rep.bars} bars`);
    if (rep.repeated > 0.25) rep.warnings.push(`${Math.round(rep.repeated * 100)}% of the bars are exact copies`);
  }
  if (rep.semitones.length > 0) rep.warnings.push(`${rep.semitones.length} semitone clashes on ${rep.strongBeats} strong beats`);
  return rep;
}

// ------------------------------------------------------------------- sound
export interface Sound {
  rate: number;
  l: Float32Array;
  r: Float32Array;
}

/** Biquad over a copy of the samples. */
export function biquad(x: Float32Array, b0: number, b1: number, b2: number, a1: number, a2: number): Float32Array {
  const y = new Float32Array(x.length);
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = b0 * x[i]! + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x[i]!;
    y2 = y1;
    y1 = v;
    y[i] = v;
  }
  return y;
}
export function pass(x: Float32Array, rate: number, f: number, kind: 'high' | 'low', q = Math.SQRT1_2): Float32Array {
  const w = (2 * Math.PI * f) / rate;
  const c = Math.cos(w);
  const al = Math.sin(w) / (2 * q);
  const a0 = 1 + al;
  const k = kind === 'high' ? (1 + c) / 2 : (1 - c) / 2;
  return biquad(x, k / a0, (kind === 'high' ? -2 * k : 2 * k) / a0, k / a0, (-2 * c) / a0, (1 - al) / a0);
}
/** Fourth-order: what a small speaker without anything below f leaves over. */
export const phone = (x: Float32Array, rate: number, f = 200): Float32Array => pass(pass(x, rate, f, 'high', 0.541), rate, f, 'high', 1.307);

/** The hearing curve of the usual loudness norm (coefficients for 48 kHz). */
const weigh = (x: Float32Array): Float32Array =>
  biquad(biquad(x, 1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585), 1, -2, 1, -1.99004745483398, 0.99007225036621);

const db = (p: number): number => 10 * Math.log10(Math.max(1e-12, p));

/** Loudness in blocks of 0.4 s every 0.1 s, and the gated whole (LUFS). */
export function loudness(s: Sound): { whole: number; blocks: number[] } {
  const l = weigh(s.l);
  const r = weigh(s.r);
  const n = Math.round(s.rate * 0.4);
  const hop = Math.round(s.rate * 0.1);
  const acc = new Float64Array(l.length + 1);
  for (let i = 0; i < l.length; i++) acc[i + 1] = acc[i]! + l[i]! * l[i]! + r[i]! * r[i]!;
  const p: number[] = [];
  for (let i = 0; i + n <= l.length; i += hop) p.push((acc[i + n]! - acc[i]!) / n);
  const mean = (a: number[]): number => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
  const g1 = p.filter((x) => -0.691 + db(x) > -70);
  const gate = -0.691 + db(mean(g1)) - 10;
  const g2 = g1.filter((x) => -0.691 + db(x) > gate);
  return { whole: g2.length ? -0.691 + db(mean(g2)) : -Infinity, blocks: p.map((x) => -0.691 + db(x)) };
}

export const BANDS: [string, number, number][] = [
  ['below 100', 0, 100], ['100-200', 100, 200], ['200-500', 200, 500], ['500-1k', 500, 1000], ['1k-2k', 1000, 2000], ['2k-4k', 2000, 4000], ['4k-8k', 4000, 8000], ['above 8k', 8000, 24000],
];

/** Share of the energy in each band, in per cent. */
export function spectrum(s: Sound): Record<string, number> {
  const N = 8192;
  const pow = new Float64Array(N / 2);
  const re = new Float64Array(N);
  const im = new Float64Array(N);
  const hops = Math.max(1, Math.floor(s.l.length / N / 200));
  for (let o = 0; o + N <= s.l.length; o += N * hops) {
    for (let i = 0; i < N; i++) {
      re[i] = (s.l[o + i]! + s.r[o + i]!) * 0.5 * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
      im[i] = 0;
    }
    fft(re, im);
    for (let i = 0; i < N / 2; i++) pow[i]! += re[i]! * re[i]! + im[i]! * im[i]!;
  }
  const total = pow.reduce((a, b) => a + b, 0) || 1;
  const out: Record<string, number> = {};
  for (const [name, a, b] of BANDS) {
    let e = 0;
    for (let i = Math.max(1, Math.ceil((a * N) / s.rate)); i < Math.min(N / 2, Math.ceil((b * N) / s.rate)); i++) e += pow[i]!;
    out[name] = Math.round((e / total) * 1000) / 10;
  }
  return out;
}

function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j]!, re[i]!];
      [im[i], im[j]] = [im[j]!, im[i]!];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const a = (-2 * Math.PI) / len;
    for (let k = 0; k < len / 2; k++) {
      const c = Math.cos(a * k);
      const s = Math.sin(a * k);
      for (let i = k; i < n; i += len) {
        const j = i + len / 2;
        const x = re[j]! * c - im[j]! * s;
        const y = re[j]! * s + im[j]! * c;
        re[j] = re[i]! - x;
        im[j] = im[i]! - y;
        re[i]! += x;
        im[i]! += y;
      }
    }
  }
}

/**
 * Clicks: a jump in the wave is a burst above 12 kHz lasting under a millisecond, far above its surroundings.
 * Drums and picks have such attacks too, so render without them (--mute drums) to look for real ones, or look
 * at given moments (loop and layer changes) only.
 */
export function clicks(s: Sound, limit = 12): { t: number; ratio: number; level: number }[] {
  const out: { t: number; ratio: number; level: number }[] = [];
  for (const ch of [s.l, s.r]) {
    const h = pass(pass(ch, s.rate, 12000, 'high'), s.rate, 12000, 'high');
    const w = Math.round(s.rate * 0.001);
    const e: number[] = [];
    for (let i = 0; i + w <= h.length; i += w) {
      let m = 0;
      for (let k = 0; k < w; k++) m = Math.max(m, Math.abs(h[i + k]!));
      e.push(m);
    }
    for (let i = 30; i < e.length - 30; i++) {
      if (e[i]! < 0.002) continue;
      const around = [...e.slice(i - 30, i - 3), ...e.slice(i + 4, i + 31)].sort((a, b) => a - b);
      const ratio = e[i]! / Math.max(2e-5, around[Math.floor(around.length * 0.9)]!);
      if (ratio > limit) out.push({ t: (i * w) / s.rate, ratio, level: e[i]! });
    }
  }
  return out.sort((a, b) => a.t - b.t).filter((x, i, a) => i === 0 || x.t - a[i - 1]!.t > 0.003);
}

export function measure(s: Sound): {
  seconds: number; lufs: number; quietest: number; loudest: number; peakDb: number; clipped: number; bands: Record<string, number>; phoneLoss: number; width: number; curve: number[];
} {
  const L = loudness(s);
  let peak = 0;
  let clipped = 0;
  let mid = 0;
  let side = 0;
  for (let i = 0; i < s.l.length; i++) {
    const a = Math.max(Math.abs(s.l[i]!), Math.abs(s.r[i]!));
    if (a > peak) peak = a;
    if (a >= 0.999) clipped++;
    mid += (s.l[i]! + s.r[i]!) ** 2;
    side += (s.l[i]! - s.r[i]!) ** 2;
  }
  const small = loudness({ rate: s.rate, l: phone(s.l, s.rate), r: phone(s.r, s.rate) });
  const heard = L.blocks.filter((x) => x > L.whole - 30).sort((a, b) => a - b);
  // One value per second for the curve.
  const curve: number[] = [];
  for (let i = 0; i < L.blocks.length; i += 10) {
    const b = L.blocks.slice(i, i + 10);
    curve.push(Math.round(Math.max(-60, 10 * Math.log10(b.reduce((x, y) => x + 10 ** (y / 10), 0) / b.length)) * 10) / 10);
  }
  return {
    seconds: s.l.length / s.rate, lufs: L.whole, quietest: heard[Math.floor(heard.length * 0.1)] ?? -Infinity, loudest: heard[Math.floor(heard.length * 0.95)] ?? -Infinity,
    peakDb: 20 * Math.log10(Math.max(1e-6, peak)), clipped, bands: spectrum(s), phoneLoss: L.whole - small.whole, width: side / Math.max(1e-12, mid), curve,
  };
}
