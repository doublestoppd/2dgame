// Plays single notes and drum strokes on any Web Audio context, live or offline. Everything is scheduled at
// absolute times and nothing reads the clock, so that a rendered file and the running game sound the same.

import type { InstDef } from './format';
import { INSTRUMENTS, KIT, WAVES, type DrumLayer } from './instruments';
import { midiToFreq, pulseCoefficients, type Inst } from './songs';

/** Most voices sounding at once: unimportant ones (prio 0) stop being added first, then normal ones, then all. */
export const VOICE_LIMITS = [16, 20, 24] as const;

export interface NoteSpec {
  /** Start and end in seconds. */
  t: number;
  end: number;
  midi: number;
  /** Loudness, instrument level included. */
  v: number;
  from?: number;
  flick?: number;
  bend?: { t: number; midi: number }[];
}

/** Longest rest of a value in an envelope: exponential falls are taken as finished here. */
const at = (v0: number, v1: number, dt: number, tc: number): number => v1 + (v0 - v1) * Math.exp(-dt / tc);

export class Synth {
  /** Slow vibrato shared by all notes. */
  private lfo: OscillatorNode;
  private waves = new Map<string, PeriodicWave>();
  readonly noise: AudioBuffer;
  /** End times of the voices that are sounding or scheduled. */
  private live: { t: number; end: number }[] = [];
  /** For the measuring tools. */
  stats = { played: 0, dropped: 0, peak: 0 };
  trace: { t: number; end: number }[] | null = null;

  constructor(readonly ctx: BaseAudioContext, noise?: AudioBuffer) {
    this.noise = noise ?? makeNoise(ctx);
    this.lfo = ctx.createOscillator();
    this.lfo.type = 'sine';
    this.lfo.frequency.value = 5.2;
    this.lfo.start(0);
  }

  dispose(): void {
    try {
      this.lfo.stop();
    } catch { /* never started */ }
    this.lfo.disconnect();
  }

  /** Voices sounding at time t. */
  sounding(t: number): number {
    return this.live.filter((v) => v.t <= t && v.end > t).length;
  }

  /** Room for one more voice of this importance between t and end? */
  private admit(t: number, end: number, prio: 0 | 1 | 2): boolean {
    if (this.live.length > 40) this.live = this.live.filter((v) => v.end > t - 1);
    let n = 0;
    for (const v of this.live) if (v.t < end && v.end > t && v.t <= t + 0.001) n++;
    if (n >= VOICE_LIMITS[prio]) {
      this.stats.dropped++;
      return false;
    }
    this.live.push({ t, end });
    this.trace?.push({ t, end });
    this.stats.played++;
    this.stats.peak = Math.max(this.stats.peak, n + 1);
    return true;
  }

  private wave(osc: OscillatorNode, w: string): void {
    if (w === 'square' || w === 'sine' || w === 'triangle' || w === 'sawtooth') {
      osc.type = w;
      return;
    }
    let pw = this.waves.get(w);
    if (!pw) {
      const imag = new Float32Array(w === 'p25' ? pulseCoefficients(0.25) : w === 'p12' ? pulseCoefficients(0.125) : [0, ...(WAVES[w] ?? [1])]);
      pw = this.ctx.createPeriodicWave(new Float32Array(imag.length), imag);
      this.waves.set(w, pw);
    }
    osc.setPeriodicWave(pw);
  }

  noiseSource(t: number, dur: number): AudioBufferSourceNode {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    // Deterministic but varied start offsets avoid an audible repeating grain.
    src.start(t, (t * 7.31) % 0.9);
    src.stop(t + dur);
    return src;
  }

  private free(src: AudioScheduledSourceNode, ...nodes: AudioNode[]): void {
    src.onended = () => {
      src.disconnect();
      for (const n of nodes) n.disconnect();
    };
  }

  /** A voice of the original soundtrack: note for note what the first engine did. */
  private chip(inst: Inst, n: NoteSpec, out: AudioNode): void {
    const c = this.ctx;
    const t = n.t;
    const dur = n.end - n.t;
    const osc = c.createOscillator();
    this.wave(osc, inst.w);
    osc.frequency.setValueAtTime(midiToFreq(n.midi), t);
    const g = silentGain(c);
    const v = n.v;
    let end: number;
    g.gain.setValueAtTime(0, t);
    if (inst.env === 'pluck') {
      end = t + Math.max(0.12, dur) + 0.08;
      g.gain.linearRampToValueAtTime(v, t + 0.004);
      g.gain.setTargetAtTime(0, t + 0.004, Math.max(0.05, Math.min(0.3, dur * 0.4)));
      g.gain.setValueAtTime(v * 0.02, end - 0.02);
      g.gain.linearRampToValueAtTime(0, end);
    } else if (inst.env === 'soft') {
      const a = Math.min(0.07, dur * 0.4);
      const hold = t + Math.max(a, dur - 0.02);
      end = hold + 0.14;
      g.gain.linearRampToValueAtTime(v, t + a);
      g.gain.setValueAtTime(v, hold);
      g.gain.linearRampToValueAtTime(0, end);
    } else {
      const hold = t + Math.max(0.03, dur * 0.88);
      end = hold + 0.04;
      g.gain.linearRampToValueAtTime(v, t + 0.006);
      g.gain.linearRampToValueAtTime(v * 0.72, Math.min(hold, t + 0.09));
      g.gain.setValueAtTime(v * 0.72, hold);
      g.gain.linearRampToValueAtTime(0, end);
    }
    if (!this.admit(t, end, 2)) return;
    if (inst.vib) {
      const depth = c.createGain();
      depth.gain.value = inst.vib;
      this.lfo.connect(depth);
      depth.connect(osc.detune);
      this.free(osc, g, depth);
    } else this.free(osc, g);
    osc.connect(g);
    g.connect(out);
    osc.start(t);
    osc.stop(end + 0.01);
  }

  /** Plays one note. Returns when it has died away. */
  note(def: InstDef, n: NoteSpec, out: AudioNode): void {
    if (def.chip) return this.chip(def.chip, { ...n, v: n.v * def.chip.v }, out);
    const c = this.ctx;
    const t = n.t;
    const v = n.v * def.v;
    const dur = Math.max(0.03, n.end - n.t);
    const a = Math.min(def.a, dur * 0.5);
    const hold = t + dur + (def.ring ?? 0);
    const r = Math.max(0.02, def.r);
    const end = hold + r;
    if (!this.admit(t, end, def.prio ?? 1)) return;
    const g = silentGain(c);
    // Attack, fall towards the sustain level, and a straight release to nothing: no step anywhere, so no click.
    const tc = Math.max(0.01, def.d) / (def.ring === undefined ? 3 : 1);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + a);
    g.gain.setTargetAtTime(v * def.s, t + a, tc);
    g.gain.setValueAtTime(at(v, v * def.s, hold - t - a, tc), hold);
    g.gain.linearRampToValueAtTime(0, end);
    g.connect(out);
    let into: AudioNode = g;
    const freq = midiToFreq(n.midi);
    const extra: AudioNode[] = [g];
    if (def.cut) {
      const f = c.createBiquadFilter();
      f.type = 'lowpass';
      f.Q.value = -1;
      // High notes open the filter with them; loud notes are a little brighter.
      const k = Math.min(3, Math.max(0.7, Math.sqrt(freq / 330))) * (0.8 + 0.25 * Math.min(1.4, n.v));
      f.frequency.setValueAtTime(def.cut * k, t);
      if (def.cutTo) f.frequency.setTargetAtTime(Math.max(def.cutTo * k, freq * 1.1), t, def.cutT ?? 0.1);
      f.connect(g);
      into = f;
      extra.push(f);
    }
    let depth: GainNode | null = null;
    const wait = def.vibWait ?? 0;
    if (def.vib && dur > wait + 0.15) {
      depth = silentGain(c);
      depth.gain.setValueAtTime(0, t + wait);
      depth.gain.linearRampToValueAtTime(def.vib, t + wait + 0.25);
      this.lfo.connect(depth);
      extra.push(depth);
    }
    def.osc.forEach((o, i) => {
      const osc = c.createOscillator();
      this.wave(osc, o.w);
      const x = o.x ?? 1;
      const f = osc.frequency;
      if (n.from !== undefined) {
        f.setValueAtTime(midiToFreq(n.from) * x, t);
        f.exponentialRampToValueAtTime(freq * x, t + Math.min(0.09, dur * 0.4));
      } else f.setValueAtTime(freq * x, t);
      if (n.flick !== undefined && dur > 0.16) {
        // A quick neighbour: up and straight back.
        const u = Math.min(0.07, dur * 0.2);
        f.setValueAtTime(freq * x, t + u);
        f.linearRampToValueAtTime(midiToFreq(n.flick) * x, t + u + 0.008);
        f.setValueAtTime(midiToFreq(n.flick) * x, t + 2 * u);
        f.linearRampToValueAtTime(freq * x, t + 2 * u + 0.008);
      }
      let cur = freq;
      for (const b of n.bend ?? []) {
        f.setValueAtTime(cur * x, Math.max(t + 0.01, b.t - 0.03));
        cur = midiToFreq(b.midi);
        f.exponentialRampToValueAtTime(cur * x, Math.max(t + 0.05, b.t + 0.03));
      }
      if (o.det) osc.detune.value = o.det;
      depth?.connect(osc.detune);
      if ((o.v ?? 1) !== 1 || o.fade) {
        const og = silentGain(c);
        og.gain.setValueAtTime(o.v ?? 1, t);
        if (o.fade) og.gain.setTargetAtTime(0, t + 0.002, o.fade);
        osc.connect(og);
        og.connect(into);
        if (i === 0) extra.push(og);
        else this.free(osc, og);
      } else {
        osc.connect(into);
        if (i > 0) this.free(osc);
      }
      if (i === 0) this.free(osc, ...extra);
      osc.start(t);
      osc.stop(end + 0.02);
    });
    if (def.noise && n.v > 0.35) {
      const src = this.noiseSource(t, def.noise.d * 3 + 0.05);
      const f = c.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = def.noise.f;
      f.Q.value = def.noise.q;
      const ng = silentGain(c);
      ng.gain.setValueAtTime(0, t);
      ng.gain.linearRampToValueAtTime(def.noise.v * n.v, t + 0.012);
      ng.gain.setTargetAtTime(0, t + 0.012, def.noise.d / 2);
      ng.gain.setValueAtTime(at(def.noise.v * n.v, 0, def.noise.d * 3 - 0.012, def.noise.d / 2), t + def.noise.d * 3);
      ng.gain.linearRampToValueAtTime(0, t + def.noise.d * 3 + 0.03);
      src.connect(f);
      f.connect(ng);
      ng.connect(out);
      this.free(src, f, ng);
    }
  }

  drum(letter: string, t: number, v: number, out: AudioNode): void {
    const layers = KIT[letter];
    if (!layers) return;
    const long = Math.max(...layers.map((l) => l.d));
    if (!this.admit(t, t + long, letter === 'h' || letter === 'x' ? 1 : 2)) return;
    for (const l of layers) this.drumLayer(l, t, v, out);
  }

  private drumLayer(l: DrumLayer, t: number, vel: number, out: AudioNode): void {
    const c = this.ctx;
    const g = silentGain(c);
    const v = l.v * vel;
    if ('n' in l) {
      const src = this.noiseSource(t, l.d + 0.02);
      const f = c.createBiquadFilter();
      f.type = l.n;
      f.frequency.value = l.f;
      f.Q.value = l.q ?? 0.7;
      if (l.a) {
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(v, t + l.a);
      } else g.gain.setValueAtTime(v, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + l.d);
      src.connect(f);
      f.connect(g);
      g.connect(out);
      this.free(src, f, g);
      return;
    }
    const osc = c.createOscillator();
    osc.type = l.w;
    osc.frequency.setValueAtTime(l.f0, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, l.f1), t + l.d);
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + l.d);
    osc.connect(g);
    g.connect(out);
    this.free(osc, g);
    osc.start(t);
    osc.stop(t + l.d + 0.02);
  }
}

/**
 * A gain that is shut until its envelope begins. A new gain stands at 1, and a sound that starts between two
 * samples can slip its first one through before the envelope has said 0: a tiny click.
 */
export function silentGain(c: BaseAudioContext): GainNode {
  const g = c.createGain();
  g.gain.value = 0;
  return g;
}

/** One second of white noise, made once and shared by everything. */
export function makeNoise(ctx: BaseAudioContext): AudioBuffer {
  const len = Math.floor(ctx.sampleRate);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let seed = 0x2f6e2b1;
  for (let i = 0; i < len; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    data[i] = (seed >>> 8) / 8388608 - 1;
  }
  return buf;
}

const made = new Map<string, InstDef>();

/** The recipe a part plays with: a name, or a named one with changes. */
export function instrument(inst: string | (Partial<InstDef> & { of?: string })): InstDef {
  if (typeof inst !== 'string') {
    if (inst.chip) return { osc: [], v: 1, a: 0, d: 0, s: 1, r: 0, ...inst };
    const base = INSTRUMENTS[inst.of ?? ''];
    if (inst.of && !base) throw new Error(`unknown instrument "${inst.of}"`);
    if (!base && !inst.osc) throw new Error('an instrument needs "of" or its own "osc"');
    return { ...(base ?? { osc: [], v: 0.1, a: 0.01, d: 0.2, s: 0.7, r: 0.1 }), ...inst };
  }
  const hit = made.get(inst) ?? INSTRUMENTS[inst];
  if (!hit) throw new Error(`unknown instrument "${inst}"`);
  made.set(inst, hit);
  return hit;
}
