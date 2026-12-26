// Ambience: wind, water, birds. A bed is some filtered noise that breathes slowly, plus small calls at
// irregular times. Beds are data (beds.ts); this file plays them and fades from one to the next.

import { BEDS, type Bed } from './beds';
import { dice } from './format';
import { pulseCoefficients } from './songs';
import { silentGain } from './synth';

interface Playing {
  id: string;
  bed: Bed;
  gain: GainNode;
  sources: AudioScheduledSourceNode[];
  nodes: AudioNode[];
  next: number[];
  gone: number;
}

export class Ambience {
  private out: GainNode;
  private want = '';
  private level = 1;
  private cur: Playing | null = null;
  private old: Playing[] = [];
  private rnd = dice(77);
  private shown = -1;
  private p25: PeriodicWave | null = null;

  constructor(private ctx: BaseAudioContext, out: AudioNode, private noise: AudioBuffer) {
    this.out = ctx.createGain();
    this.out.connect(out);
  }

  /** Which bed, and how far in front it stands (1 when no music plays). */
  set(id: string, level: number): void {
    this.want = Object.prototype.hasOwnProperty.call(BEDS, id) ? id : '';
    this.level = level;
  }

  get playing(): string {
    return this.cur?.id ?? '';
  }

  pump(now: number, until: number): void {
    if ((this.cur?.id ?? '') !== this.want) {
      if (this.cur) this.stop(this.cur, now, 1.8);
      this.cur = this.want ? this.start(this.want, now) : null;
      this.shown = -1;
    }
    const c = this.cur;
    if (c) {
      if (Math.abs(this.level - this.shown) > 0.02) {
        c.gain.gain.setTargetAtTime(this.level, now + 0.01, this.shown < 0 ? 0.7 : 1.2);
        this.shown = this.level;
      }
      (c.bed.calls ?? []).forEach((call, i) => {
        while (c.next[i]! < until) {
          const t = Math.max(now + 0.01, c.next[i]!);
          this.call(c, i, t);
          c.next[i] = t + call.every[0] + this.rnd() * (call.every[1] - call.every[0]);
        }
      });
    }
    this.old = this.old.filter((p) => {
      if (now < p.gone) return true;
      for (const n of p.nodes) n.disconnect();
      return false;
    });
  }

  private start(id: string, now: number): Playing {
    const c = this.ctx;
    const bed = BEDS[id]!;
    const gain = silentGain(c);
    gain.gain.setValueAtTime(0, now);
    gain.connect(this.out);
    const p: Playing = { id, bed, gain, sources: [], nodes: [gain], next: [], gone: Infinity };
    bed.air.forEach((a, i) => {
      const src = c.createBufferSource();
      src.buffer = this.noise;
      src.loop = true;
      // Slower playback makes the loop of the noise longer and softer.
      src.playbackRate.value = 0.5 + 0.13 * i;
      const f = c.createBiquadFilter();
      f.type = a.type;
      f.frequency.value = a.f;
      f.Q.value = a.q;
      const g = c.createGain();
      g.gain.value = a.v;
      src.connect(f);
      f.connect(g);
      let tail: AudioNode = g;
      if (a.pan) {
        const s = c.createStereoPanner();
        s.pan.value = a.pan;
        g.connect(s);
        tail = s;
        p.nodes.push(s);
      }
      tail.connect(gain);
      // Two slow waves that never quite meet: gusts, or waves on a shore.
      for (const [rate, part] of [[a.swell[0], 0.65], [a.swell[0] * 0.618, 0.35]] as const) {
        const lfo = c.createOscillator();
        lfo.frequency.value = rate;
        const d = c.createGain();
        d.gain.value = a.v * a.swell[1] * part;
        lfo.connect(d);
        d.connect(g.gain);
        if (a.sweep) {
          const w = c.createGain();
          w.gain.value = a.f * a.sweep * part;
          lfo.connect(w);
          w.connect(f.frequency);
          p.nodes.push(w);
        }
        lfo.start(now);
        p.sources.push(lfo);
        p.nodes.push(d, lfo);
      }
      src.start(now, (i * 0.37) % 1);
      p.sources.push(src);
      p.nodes.push(src, f, g);
    });
    for (const call of bed.calls ?? []) p.next.push(now + 0.8 + this.rnd() * call.every[1]);
    return p;
  }

  private stop(p: Playing, now: number, fade: number): void {
    p.gain.gain.cancelScheduledValues(now);
    p.gain.gain.setTargetAtTime(0, now, fade / 4);
    for (const s of p.sources) s.stop(now + fade * 2);
    p.gone = now + fade * 2 + 2;
    this.old.push(p);
  }

  private call(p: Playing, i: number, t0: number): void {
    const c = this.ctx;
    const call = p.bed.calls![i]!;
    const pan = c.createStereoPanner();
    pan.pan.value = (this.rnd() * 2 - 1) * 0.8;
    const lvl = c.createGain();
    lvl.gain.value = 0.6 + this.rnd() * 0.4;
    lvl.connect(pan);
    pan.connect(p.gain);
    const tune = 0.92 + this.rnd() * 0.16;
    let end = t0;
    const times = call.times ? call.times[0] + Math.floor(this.rnd() * (call.times[1] - call.times[0] + 1)) : 1;
    let last: AudioScheduledSourceNode | null = null;
    for (let k = 0; k < times; k++) {
      for (const l of call.sound) {
        const t = t0 + k * (call.gap ?? 0.2) + (l.at ?? 0);
        const stop = t + l.d;
        const g = silentGain(c);
        const a = Math.min(l.a ?? 0.005, l.d / 2);
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(l.v, t + a);
        g.gain.exponentialRampToValueAtTime(Math.max(0.0005, l.v * 0.01), stop);
        g.gain.linearRampToValueAtTime(0, stop + 0.01);
        g.connect(lvl);
        let src: AudioScheduledSourceNode;
        let mid: AudioNode | null = null;
        if (l.w === 'noise') {
          const s = c.createBufferSource();
          s.buffer = this.noise;
          s.loop = true;
          const f = c.createBiquadFilter();
          f.type = l.flt ?? 'bandpass';
          f.Q.value = l.q ?? 1;
          f.frequency.setValueAtTime(l.f, t);
          if (l.f2) f.frequency.exponentialRampToValueAtTime(l.f2, stop);
          s.connect(f);
          f.connect(g);
          mid = f;
          src = s;
        } else {
          const o = c.createOscillator();
          if (l.w === 'p25' || l.w === 'p12') {
            const imag = new Float32Array(pulseCoefficients(0.25));
            this.p25 ??= c.createPeriodicWave(new Float32Array(imag.length), imag);
            o.setPeriodicWave(this.p25);
          } else o.type = l.w;
          o.frequency.setValueAtTime(l.f * tune, t);
          if (l.f2) o.frequency.exponentialRampToValueAtTime(l.f2 * tune, stop);
          o.connect(g);
          src = o;
        }
        src.start(t);
        src.stop(stop + 0.02);
        const m = mid;
        src.onended = () => {
          src.disconnect();
          m?.disconnect();
          g.disconnect();
        };
        if (stop > end) {
          end = stop;
          last = src;
        }
      }
    }
    const own = last?.onended;
    if (last) {
      const l = last;
      l.onended = (ev) => {
        own?.call(l, ev);
        lvl.disconnect();
        pan.disconnect();
      };
    }
  }

  dispose(): void {
    for (const p of [this.cur, ...this.old]) for (const n of p?.nodes ?? []) n.disconnect();
    this.out.disconnect();
  }
}
