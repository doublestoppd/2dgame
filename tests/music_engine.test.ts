import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_STATE, Fader, MusicEngine } from '../src/platform/audio/engine';
import { newPieces } from '../src/platform/audio/library';
import type { Piece } from '../src/platform/audio/format';

// ------------------------------------------------ a context made of paper
type Event = ['set' | 'lin' | 'exp' | 'target', number, number, number?];
class Param {
  value = 0;
  events: Event[] = [];
  setValueAtTime(v: number, t: number): void { this.push(['set', v, t]); }
  linearRampToValueAtTime(v: number, t: number): void { this.push(['lin', v, t]); }
  exponentialRampToValueAtTime(v: number, t: number): void {
    if (v <= 0) throw new Error('exponential ramp to nothing');
    this.push(['exp', v, t]);
  }
  setTargetAtTime(v: number, t: number, tc: number): void { this.push(['target', v, t, tc]); }
  cancelScheduledValues(t: number): void { this.events = this.events.filter((e) => e[2] < t); }
  private push(e: Event): void {
    if (!e.slice(1).every((x) => Number.isFinite(x as number)) || e[2] < 0) throw new Error(`bad event ${e.join(' ')}`);
    this.events.push(e);
    this.events.sort((a, b) => a[2] - b[2]);
  }
  at(t: number): number {
    let v = this.value;
    let pt = 0;
    for (const [i, e] of this.events.entries()) {
      const next = this.events[i + 1];
      if (e[2] <= t) {
        v = e[1];
        pt = e[2];
        if (!next || next[2] > t) {
          if (next && (next[0] === 'lin' || next[0] === 'exp')) return next[0] === 'lin' ? v + ((next[1] - v) * (t - pt)) / (next[2] - pt) : v * Math.pow(next[1] / v, (t - pt) / (next[2] - pt));
          return v;
        }
      } else return v;
    }
    return v;
  }
}
class PNode {
  gain = new Param(); frequency = new Param(); detune = new Param(); Q = new Param(); pan = new Param(); delayTime = new Param(); playbackRate = new Param();
  type = ''; buffer: unknown = null; loop = false; onended: (() => void) | null = null;
  to: PNode[] = [];
  started = -1;
  stopped = Infinity;
  constructor(readonly kind: string, private log: PNode[]) {}
  connect(n: PNode): PNode { this.to.push(n); return n; }
  disconnect(): void { this.to = []; }
  start(t = 0): void { this.started = t; this.log.push(this); }
  stop(t = 0): void { this.stopped = t; }
  setPeriodicWave(): void { this.type = 'custom'; }
}
class Paper {
  sampleRate = 100;
  log: PNode[] = [];
  destination = new PNode('out', this.log);
  private n = (k: string) => () => new PNode(k, this.log);
  createGain = this.n('gain'); createOscillator = this.n('osc'); createBiquadFilter = this.n('filter'); createDelay = this.n('delay'); createStereoPanner = this.n('pan'); createBufferSource = this.n('noise');
  createPeriodicWave = () => ({});
  createBuffer = () => ({ getChannelData: () => new Float32Array(100) });
}

const line = (note: string): string => `x2 ${note} . . . . . . .`;
const four = (id: string, extra: Partial<Piece> = {}): Piece => ({
  id, role: 'region', metre: '4/4', bpm: 120, beat: 4, bar: 16, key: 'c', mode: 'major',
  parts: { lead: { inst: 'marimba' }, beat: { inst: 'pizz', layer: 'full' }, war: { inst: 'bass', layer: 'danger' }, still: { inst: 'bell', layer: 'hush' } },
  sections: {
    A: { bars: 4, parts: { lead: line('c5'), beat: line('g4'), war: line('c2'), still: line('e6') } },
    B: { bars: 4, parts: { lead: line('d5'), beat: line('a4'), war: line('d2'), still: line('f6') } },
    X: { bars: 1, parts: { lead: line('c6') } },
  },
  form: { loop: ['A', 'B'] }, ...extra,
});
const tests: Piece[] = [
  four('t_one'),
  four('t_two'),
  four('t_boss', { role: 'boss', enter: 'beat', forms: { phase2: { loop: ['B'] }, outro: { loop: [], intro: ['X'] } } }),
  four('t_rest', { rest: { after: 1, gap: [10, 10] }, forms: { tail: { loop: ['X'] } } }),
  four('t_minor', { key: 'e', mode: 'minor' }),
  { ...four('t_sting'), role: 'sting', form: { loop: [], intro: ['X'] } },
  four('t_crowd', { sections: { A: { bars: 4, parts: { lead: 'c4+d4+e4+f4+g4+a4+b4+c5 c4+d4+e4+f4+g4+a4+b4+c5' } } }, form: { loop: ['A'] } }),
];
vi.mock('../src/platform/audio/library', async (load) => {
  const real = await load<typeof import('../src/platform/audio/library')>();
  const find = (id: string) => tests.find((p) => p.id === id) ?? real.findPiece(id);
  return { ...real, findPiece: find, resolvePiece: (id: string) => (tests.some((p) => p.id === id) ? id : real.resolvePiece(id)) };
});

/** Runs the engine like the game does, 25 times a second, from `from` to `to`. */
function rig() {
  const c = new Paper();
  const e = new MusicEngine(c as never, c.destination as never, c.destination as never);
  c.log.length = 0;
  let now = 0;
  return {
    c, e,
    run(to: number): void {
      for (; now < to - 1e-9; now += 0.04) e.pump(now, now + 0.3);
    },
    /** Start times of notes near a frequency, in seconds. */
    hits(f: number): number[] {
      return c.log.filter((n) => n.kind === 'osc' && n.frequency.events.some((x) => x[0] === 'set' && Math.abs(x[1] - f) < 0.5)).map((n) => Math.round(n.started * 1000) / 1000);
    },
  };
}
const F = { c5: 523.25, g4: 392, c2: 65.41, d5: 587.33, e6: 1318.51, c6: 1046.5, d2: 73.42 };
const BAR = 2;

describe('Fader', () => {
  it('starts a new ramp from the middle of an old one without a jump', () => {
    const p = new Param();
    const f = new Fader(p as never, 1);
    f.to(0, 1, 2);
    expect(p.at(2)).toBeCloseTo(0.5, 9);
    f.to(1, 2, 1);
    expect(p.at(1.5)).toBeCloseTo(0.75, 9);
    expect(p.at(2)).toBeCloseTo(0.5, 9);
    expect(p.at(2.5)).toBeCloseTo(0.75, 9);
    f.to(0.2, 5, 1);
    f.to(0.8, 4, 0.5); // earlier than the one planned: that one is dropped
    expect(p.at(3.9)).toBeCloseTo(1, 9);
    expect(p.at(6)).toBeCloseTo(0.8, 9);
    let last = p.at(0);
    for (let t = 0; t < 7; t += 0.01) {
      expect(Math.abs(p.at(t) - last)).toBeLessThan(0.03);
      expect(p.at(t)).toBeCloseTo(f.value(t), 6);
      last = p.at(t);
    }
  });
  it('writes a chain of ramps end to end', () => {
    const p = new Param();
    const f = new Fader(p as never, 100, true);
    f.to(1000, 1, 1);
    f.to(100, 2, 1);
    expect(p.at(1.5)).toBeCloseTo(Math.sqrt(100 * 1000), 3);
    expect(p.at(2.5)).toBeCloseTo(Math.sqrt(100 * 1000), 3);
  });
});

describe('the player', () => {
  it('keeps time and leaves silent layers out', () => {
    const r = rig();
    r.e.set({ piece: 't_one', intensity: 0 });
    r.run(8);
    const h = r.hits(F.c5);
    expect(h.length).toBe(4);
    for (let i = 1; i < 4; i++) expect(h[i]! - h[i - 1]!).toBeCloseTo(BAR, 3);
    expect(r.hits(F.g4)).toEqual([]);
    expect(r.hits(F.c2)).toEqual([]);
  });

  it('brings layers in on the bar line and lets them go again', () => {
    const r = rig();
    r.e.set({ piece: 't_one', intensity: 0 });
    r.run(3);
    r.e.set({ intensity: 2 });
    r.run(9);
    const t0 = r.hits(F.c5)[0]!;
    expect(r.hits(F.c2)[0]! - t0).toBeCloseTo(2 * BAR, 3);
    expect(r.hits(F.g4)[0]! - t0).toBeCloseTo(2 * BAR, 3);
    r.e.set({ intensity: 1 });
    r.run(30);
    const war = [...r.hits(F.c2), ...r.hits(F.d2)].sort((a, b) => a - b);
    expect(war[war.length - 1]!).toBeLessThan(t0 + 5 * BAR + 0.1);
  });

  it('plays only the hush layer before a guardian, everything again after', () => {
    const r = rig();
    r.e.set({ piece: 't_one', hush: true });
    r.run(7);
    expect(r.hits(F.c5)).toEqual([]);
    expect(r.hits(F.e6).length).toBeGreaterThan(2);
  });

  it('changes piece on the bar line and comes back to where it was', () => {
    const r = rig();
    r.e.set({ piece: 't_one' });
    r.run(9); // in bar 1 of B
    const t0 = r.hits(F.c5)[0]!;
    expect(r.hits(F.d5).length).toBe(1);
    r.e.set({ piece: 't_two' });
    r.run(12);
    const second = r.hits(F.c5).filter((t) => t > t0 + 9);
    expect((second[0]! - t0) % BAR).toBeCloseTo(0, 2);
    const before = r.hits(F.d5).length;
    r.e.set({ piece: 't_one' });
    r.run(16);
    // t_one goes on in B, not from the top.
    expect(r.hits(F.d5).length).toBeGreaterThan(before);
    expect(r.e.playing).toMatchObject({ id: 't_one', section: 'B' });
  });

  it('starts from the top when it has been away for long', () => {
    const r = rig();
    r.e.set({ piece: 't_one' });
    r.run(9);
    r.e.set({ piece: 't_two' });
    r.run(300);
    r.e.set({ piece: 't_one' });
    r.run(303);
    expect(r.e.playing).toMatchObject({ id: 't_one', section: 'A' });
  });

  it('takes up a phase on the bar, ends with the closing blow and then says nothing', () => {
    const r = rig();
    r.e.set({ piece: 't_boss', intensity: 2, phase: 1 });
    r.run(3);
    const t0 = r.hits(F.c5)[0]!;
    r.e.set({ phase: 2 });
    r.run(7);
    expect(r.hits(F.d5)[0]! - t0).toBeCloseTo(2 * BAR, 3);
    r.e.set({ over: true });
    r.run(20);
    const end = r.hits(F.c6);
    expect(end.length).toBe(1);
    expect((end[0]! - t0) % 0.5).toBeCloseTo(0, 2);
    expect(end[0]!).toBeLessThan(8.2);
    expect(Math.max(...r.c.log.map((n) => n.started))).toBeCloseTo(end[0]!, 2);
    r.e.set({ over: false, piece: 't_one', phase: 1 });
    r.run(23);
    expect(r.e.playing).toMatchObject({ id: 't_one' });
  });

  it('rests after its last round, but not in danger', () => {
    const r = rig();
    r.e.set({ piece: 't_rest' });
    r.run(20);
    expect(r.hits(F.c6).length).toBe(1); // the tail
    expect(r.e.playing?.resting).toBe(true);
    r.e.set({ intensity: 2 });
    r.run(21);
    expect(r.e.playing).toMatchObject({ resting: false, section: 'A' });
  });

  it('lets a scene take over and give back', () => {
    const r = rig();
    r.e.set({ piece: 't_one' });
    r.run(5);
    r.e.silence(0);
    r.run(9);
    expect(r.e.playing).toBeNull();
    expect(r.c.log.filter((n) => n.started > 5.4)).toEqual([]);
    r.e.cue('t_two');
    r.run(11);
    expect(r.e.playing?.id).toBe('t_two');
    r.e.set({ piece: 't_minor' }); // the game goes on under the scene
    r.run(12);
    expect(r.e.playing?.id).toBe('t_two');
    r.e.release();
    r.run(16);
    expect(r.e.playing?.id).toBe('t_minor');
  });

  it('sets a fanfare in the key of the music', () => {
    const r = rig();
    r.e.set({ piece: 't_minor' });
    r.run(3);
    expect(r.e.sting('t_sting')).toBe(true);
    expect(r.e.sting('no_such_thing')).toBe(false);
    r.run(6);
    expect(r.hits(F.c6 * Math.pow(2, 4 / 12)).length).toBe(1); // c up to e
  });

  it('never lets more than the budget sound', () => {
    const r = rig();
    r.e.set({ piece: 't_crowd' });
    r.run(8);
    expect(r.e.synth.stats.peak).toBeLessThanOrEqual(24);
    expect(r.e.synth.stats.dropped).toBeGreaterThan(0);
  });

  it('skips on after a long pause instead of playing everything at once', () => {
    const r = rig();
    r.e.set({ piece: 't_one' });
    r.run(3);
    const before = r.c.log.length;
    r.e.pump(60, 60.3);
    expect(r.c.log.length - before).toBeLessThan(6);
    for (const n of r.c.log.slice(before)) expect(n.started).toBeGreaterThanOrEqual(59.9);
  });

  it('makes no voices when the music is off', () => {
    const r = rig();
    r.e.silent = true;
    r.e.set({ piece: 't_one', intensity: 2 });
    r.run(6);
    expect(r.c.log).toEqual([]);
  });

  it('starts and ends every note at nothing', () => {
    const r = rig();
    r.e.set({ piece: 'woods', intensity: 2 });
    r.run(20);
    expect(r.e.synth.stats.played).toBeGreaterThan(200);
    const env = r.c.log.filter((n) => n.kind === 'osc');
    expect(env.length).toBeGreaterThan(200);
    for (const o of env) expect(o.stopped).toBeGreaterThan(o.started);
  });

  for (const p of newPieces()) {
    it(`plays ${p.id} through every state without a fault`, () => {
      const r = rig();
      r.e.set({ ...DEFAULT_STATE, piece: p.id, ambience: 'woods' });
      r.run(12);
      let t = 12;
      for (const st of [{ intensity: 0 }, { intensity: 2 }, { hush: true }, { hush: false, low: true }, { low: false, phase: 2 }, { phase: 3 }, { echo: true }, { over: true }] as const) {
        r.e.set(st);
        r.run((t += 5));
      }
      r.run(t + 10);
      expect(r.e.synth.stats.peak).toBeLessThanOrEqual(24);
    });
  }
});
