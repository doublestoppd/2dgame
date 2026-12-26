// The music player. It is told what the game is doing (MusicState) and decides by itself when to act: layers
// fade on bar lines, pieces change on bar lines, a guardian's next phase starts on a bar line. pump(now, until)
// schedules everything that begins before `until`; nothing in here looks at the audio clock, so the offline
// renderer runs exactly the same code as the game.

import { Ambience } from './ambience';
import { dice, layerOn, pitchClass, Walker, type Ev, type Instance, type InstDef, type Piece } from './format';
import { findPiece, resolvePiece } from './library';
import { instrument, makeNoise, Synth } from './synth';

export interface MusicState {
  /** Piece id. Unknown ids fall back (see catalog.ts); '' is silence. */
  piece: string;
  /** 0 calm, 1 full, 2 danger. */
  intensity: 0 | 1 | 2;
  /** Dungeon layers p1..p4. */
  progress: number;
  /** Guardian's phase, 1..3. */
  phase: number;
  /** The guardian has fallen: the closing hit, then nothing until `piece` changes or this goes back to false. */
  over: boolean;
  /** Little health left: thinner and darker. */
  low: boolean;
  /** Before a guardian's door: only the hush layer. */
  hush: boolean;
  /** An echo stands: the second voice of a piece that has one comes in. */
  echo: boolean;
  /** 0 open .. 1 as if through a wall (indoors, under water, a menu). */
  muffle: number;
  /** 0..1: how far the music steps back for spoken lines. */
  duck: number;
  /** Ambience bed id, '' for none. */
  ambience: string;
}

export const DEFAULT_STATE: MusicState = {
  piece: '', intensity: 1, progress: 4, phase: 1, over: false, low: false, hush: false, echo: false, muffle: 0, duck: 0, ambience: '',
};

export interface CueOptions {
  /** How it comes in; default: what the piece says. */
  enter?: Piece['enter'];
  /** Go back to the state's piece by itself after this many seconds. */
  seconds?: number;
}

/** A parameter whose value we always know, so that a new ramp can start from the middle of an old one without a click. */
export class Fader {
  /** Ramps written so far, oldest first. */
  private segs: { t0: number; v0: number; t1: number; v1: number }[] = [];
  private rest: number;
  constructor(private p: AudioParam, value: number, private exp = false) {
    this.rest = value;
    p.value = value;
  }
  /** Where the last ramp ends, and when. */
  get target(): number {
    return this.segs.length > 0 ? this.segs[this.segs.length - 1]!.v1 : this.rest;
  }
  get done(): number {
    return this.segs.length > 0 ? this.segs[this.segs.length - 1]!.t1 : 0;
  }
  value(t: number): number {
    let v = this.rest;
    for (const s of this.segs) {
      if (t < s.t0) break;
      if (t >= s.t1) v = s.v1;
      else {
        const k = (t - s.t0) / (s.t1 - s.t0);
        return this.exp ? s.v0 * Math.pow(s.v1 / s.v0, k) : s.v0 + (s.v1 - s.v0) * k;
      }
    }
    return v;
  }
  /** From time t, move to v within dur. Whatever was planned after t is dropped. */
  to(v: number, t: number, dur: number): void {
    const p = this.p;
    const from = this.value(t);
    const end = t + Math.max(0.005, dur);
    const ramp = (x: number, when: number): void => {
      if (this.exp) p.exponentialRampToValueAtTime(x, when);
      else p.linearRampToValueAtTime(x, when);
    };
    if (t < this.done) p.cancelScheduledValues(t);
    const cut = this.segs.find((s) => t > s.t0 && t < s.t1);
    this.segs = this.segs.filter((s) => s.t0 < t);
    // A ramp under way is cut off where it stands; the first half of it stays as it was.
    if (cut) {
      ramp(from, t);
      cut.t1 = t;
      cut.v1 = from;
    } else p.setValueAtTime(from, t);
    ramp(v, end);
    this.segs.push({ t0: t, v0: from, t1: end, v1: v });
    while (this.segs.length > 40) this.rest = this.segs.shift()!.v1;
  }
}

interface Strip {
  name: string;
  inst: InstDef | null; // null = drums
  layer: string | undefined;
  /** Thinned out when health is low. */
  extra: boolean;
  v: number;
  gate: Fader;
  into: AudioNode;
  vol: Fader | null;
  cut: Fader | null;
  cutRest: number;
}

/** How much wider than written the parts are placed. */
const SPREAD = 1.4;
const HOLD = 240; // seconds a piece's place is remembered

let seeds = 1;

/** One piece being played. */
class Deck {
  readonly out: Fader;
  private sends: Fader | null = null;
  /** What comes back from the echo. */
  private wet: Fader | null = null;
  readonly strips = new Map<string, Strip>();
  private nodes: AudioNode[] = [];
  private walker: Walker;
  form = '';
  /** Section being scheduled, the time it began, and how far we are in it. */
  cur: Instance | null = null;
  t0: number;
  private queue: { s: Strip; e: Ev }[] = [];
  private qi = 0;
  bar = 0;
  /** Not a sound is scheduled from here on. */
  stopAt = Infinity;
  ended = false;
  endTime = Infinity;
  /** Set while resting between plays. */
  restUntil = -1;
  /** Take up another form at the next bar (or beat). */
  jump: { form: string; at: 'bar' | 'beat' } | null = null;
  readonly transpose: number;
  private rnd = dice(seeds++);
  readonly start: number;

  constructor(readonly synth: Synth, readonly piece: Piece, bus: AudioNode, start: number, readonly state: () => MusicState, opts: { form?: string; transpose?: number; fadeIn?: number } = {}) {
    const c = synth.ctx;
    this.start = this.t0 = start;
    this.form = opts.form ?? '';
    this.transpose = opts.transpose ?? 0;
    this.walker = new Walker(piece, this.form, seeds);
    const g = c.createGain();
    this.out = new Fader(g.gain, 0);
    this.out.to(piece.v ?? 1, Math.max(0, start - 0.02), opts.fadeIn ?? 0.05);
    g.connect(bus);
    this.nodes.push(g);
    let send: AudioNode | null = null;
    const back = c.createGain();
    this.wet = new Fader(back.gain, 1);
    back.connect(bus);
    this.nodes.push(back);
    const e = piece.echo;
    if (typeof e === 'number' && e > 0) {
      const s = c.createGain();
      s.gain.value = e * 0.5;
      g.connect(s);
      this.echo(s, back, Math.min(0.95, (60 / piece.bpm) * 1.5), 0.32, 2600, false);
      this.nodes.push(s);
    } else if (typeof e === 'object') {
      const s = c.createGain();
      this.sends = new Fader(s.gain, piece.v ?? 1);
      this.echo(s, back, Math.min(1.9, (60 / piece.bpm) * e.beats), Math.min(0.6, e.fb), e.tone, e.wide === true);
      this.nodes.push(s);
      send = s;
    }
    const autos = Object.values(piece.sections).flatMap((x) => x.auto ?? []);
    const st = state();
    for (const [name, part] of Object.entries(piece.parts)) {
      const gate = c.createGain();
      this.nodes.push(gate);
      let tail: AudioNode = gate;
      const chain = (n: AudioNode): void => {
        tail.connect(n);
        tail = n;
        this.nodes.push(n);
      };
      let vol: Fader | null = null;
      let cut: Fader | null = null;
      const cutRest = part.cut ?? 9000;
      if (autos.some((a) => a.part === name && a.what === 'vol')) {
        const n = c.createGain();
        vol = new Fader(n.gain, 1);
        chain(n);
      }
      if (part.cut || autos.some((a) => a.part === name && a.what === 'cut')) {
        const n = c.createBiquadFilter();
        n.type = 'lowpass';
        n.Q.value = -1;
        cut = new Fader(n.frequency, cutRest, true);
        chain(n);
      }
      if (part.pan) {
        const n = c.createStereoPanner();
        // Written a little timidly in most scores: spread them, but never to one ear alone.
        const pan = Math.sign(part.pan) * Math.min(0.75, Math.abs(part.pan) * SPREAD);
        n.pan.value = pan;
        // Equal-power panning takes 3 dB off a voice in the middle: give it back, so panned parts match the others.
        const up = c.createGain();
        up.gain.value = Math.SQRT2 * (1 - 0.15 * Math.abs(pan));
        chain(up);
        chain(n);
      }
      tail.connect(g);
      if (send && part.echo) {
        const s = c.createGain();
        s.gain.value = part.echo;
        tail.connect(s);
        s.connect(send);
        this.nodes.push(s);
      }
      const strip: Strip = {
        name, inst: part.inst === 'drums' ? null : instrument(part.inst), layer: part.layer, extra: /full|danger/.test(part.layer ?? ''),
        v: part.v ?? 1, gate: new Fader(gate.gain, 0), into: gate, vol, cut, cutRest,
      };
      strip.gate = new Fader(gate.gain, this.gateOf(strip, st));
      this.strips.set(name, strip);
    }
  }

  private echo(from: AudioNode, bus: AudioNode, time: number, fb: number, tone: number, wide: boolean): void {
    const c = this.synth.ctx;
    const d = c.createDelay(2);
    d.delayTime.value = time;
    const damp = c.createBiquadFilter();
    damp.type = 'lowpass';
    damp.frequency.value = tone;
    const back = c.createGain();
    back.gain.value = fb;
    from.connect(d);
    d.connect(damp);
    this.nodes.push(d, damp, back);
    if (!wide) {
      damp.connect(back);
      back.connect(d);
      damp.connect(bus);
      return;
    }
    const d2 = c.createDelay(2);
    d2.delayTime.value = time;
    const l = c.createStereoPanner();
    const r = c.createStereoPanner();
    l.pan.value = -0.7;
    r.pan.value = 0.7;
    damp.connect(l);
    damp.connect(d2);
    d2.connect(r);
    d2.connect(back);
    back.connect(d);
    l.connect(bus);
    r.connect(bus);
    this.nodes.push(d2, l, r);
  }

  private hasHush = (): boolean => Object.values(this.piece.parts).some((p) => /hush/.test(p.layer ?? ''));

  private gateOf(s: Strip, st: MusicState): number {
    // A piece that never thought of the quiet before a door simply plays softly there.
    const hush = st.hush && this.hasHush();
    if (!layerOn(s.layer, { ...st, hush })) return 0;
    let v = 1;
    if (st.hush && !hush) v *= 0.45;
    if (st.low && s.extra) v *= 0.45;
    // In the towns the tune itself sets the level: standing still would otherwise be as loud as walking.
    if (st.intensity === 0 && !st.hush && this.piece.role === 'town') v *= 0.8;
    return v;
  }

  /** Lets the layers follow the state from time t on. */
  private follow(t: number, barDur: number): void {
    const st = this.state();
    for (const s of this.strips.values()) {
      const want = this.gateOf(s, st);
      if (Math.abs(want - s.gate.target) < 0.001) continue;
      // In quickly, so that the first beat is there; out over most of a bar.
      s.gate.to(want, t, want > s.gate.target ? (/danger/.test(s.layer ?? '') ? 0.05 : Math.min(0.6, barDur * 0.35)) : Math.min(1.8, barDur * 0.9));
    }
  }

  private load(inst: Instance | null, t: number, fromBar = 0): void {
    this.cur = inst;
    this.t0 = t;
    this.queue = [];
    this.qi = 0;
    this.bar = fromBar;
    if (!inst) {
      this.ended = true;
      this.endTime = t;
      return;
    }
    for (const [name, evs] of Object.entries(inst.parts)) {
      const s = this.strips.get(name)!;
      for (const e of evs) if (e.t >= fromBar * inst.bar - 1e-6) this.queue.push({ s, e });
    }
    this.queue.sort((a, b) => a.e.t - b.e.t);
    if (fromBar > 0) this.t0 = t - inst.at(fromBar * inst.bar);
    const barDur = inst.at(inst.bar) - inst.at(0);
    for (const s of this.strips.values()) {
      for (const [what, f, rest] of [['vol', s.vol, 1], ['cut', s.cut, s.cutRest]] as const) {
        if (!f) continue;
        const a = inst.auto.find((x) => x.part === s.name && x.what === what);
        if (!a) {
          if (Math.abs(f.target - rest) > 1e-3) f.to(rest, t, 0.15);
          continue;
        }
        // Write the whole curve now, point by point.
        let prev = t;
        a.at.forEach(([bar, v], i) => {
          const when = Math.max(t, this.t0 + inst.at(Math.min(inst.steps, bar * inst.bar)));
          if (i === 0) f.to(v, t, Math.min(0.12, barDur * 0.1));
          else if (when > prev + 0.01) f.to(v, Math.max(prev, f.done), when - Math.max(prev, f.done));
          prev = when;
        });
      }
    }
  }

  /** Start in the middle: the place remembered when the piece was left. */
  resumeAt(p: Place, grid = 4): void {
    this.walker.index = p.index - 1;
    this.walker.passes = { ...p.passes, [p.name]: p.pass };
    this.walker.loops = p.loops;
    this.load(this.walker.next(), this.start, Math.floor(p.bar / grid) * grid);
  }

  place(when: number): Place | null {
    if (!this.cur || this.form !== '' || this.restUntil >= 0) return null;
    const bar = this.barAt(when);
    return { index: this.walker.index, passes: { ...this.walker.passes }, name: this.cur.name, pass: this.cur.pass, loops: this.walker.loops, bar, at: when };
  }

  /** Number of the section playing within its form, counted from 1. */
  get index(): number {
    return this.walker.index;
  }

  private barAt(t: number): number {
    const c = this.cur!;
    let b = 0;
    while (b + 1 < c.bars && this.t0 + c.at((b + 1) * c.bar) <= t + 0.001) b++;
    return b;
  }

  /** First bar line (or beat) at or after t. A bar line further off than `patience` gives way to a strong beat. */
  line(t: number, unit: 'bar' | 'beat', patience = 2.4): number {
    if (t <= this.start) return this.start;
    const c = this.cur;
    if (!c || this.restUntil >= 0) return t;
    const strong = this.piece.strong ?? Array.from({ length: Math.round(c.bar / c.beat) }, (_, i) => i * c.beat);
    let beat = Infinity;
    for (let b = this.barAt(t); b <= c.bars; b++) {
      for (const s of b === c.bars ? [0] : strong) {
        const x = this.t0 + c.at(b * c.bar + s);
        if (x < t - 0.001) continue;
        beat = Math.min(beat, x);
        if (s === 0) return unit === 'bar' && x - t <= patience ? x : beat;
      }
    }
    return Math.max(t, this.t0 + c.at(c.steps));
  }

  tonicAt(t: number): number {
    void t;
    return (((pitchClass(this.piece.key) + (this.cur?.shift ?? 0)) % 12) + 12) % 12;
  }

  /** The clock ran on without us (a slow phone, a sleeping timer): slip, do not burst. */
  slip(now: number): void {
    const c = this.cur;
    if (!c || this.qi >= this.queue.length) return;
    const due = this.t0 + c.at(this.queue[this.qi]!.e.t);
    if (due < now - 0.05) this.t0 += now + 0.03 - due;
  }

  pump(now: number, until: number, silent: boolean): void {
    if (this.ended) return;
    if (!this.cur && this.restUntil < 0) this.load(this.walker.next(), this.start);
    this.slip(now);
    for (let guard = 0; guard < 10000; guard++) {
      if (this.restUntil >= 0) {
        // Danger does not wait for the birds to finish.
        const wake = this.state().intensity === 2 || this.jump !== null ? Math.max(now + 0.1, this.t0) : this.restUntil;
        if (wake > until) return;
        this.restUntil = -1;
        this.walker = new Walker(this.piece, this.form, seeds++);
        this.load(this.walker.next(), wake);
      }
      const c = this.cur;
      if (!c) return;
      const step = this.qi < this.queue.length ? this.queue[this.qi]!.e.t : Infinity;
      const barStep = this.bar * c.bar;
      if (this.jump?.at === 'beat' && this.start < now) {
        const t = this.line(Math.max(now + 0.02, this.t0 + c.at(Math.min(step, c.steps))), 'beat');
        // Anything of the old form before that beat has been scheduled already or is let go.
        this.leap(t);
        continue;
      }
      if (barStep <= Math.min(step, c.steps)) {
        const t = this.t0 + c.at(barStep);
        if (t >= until) return;
        if (this.bar === c.bars) {
          if (this.jump) this.leap(t);
          else if (!this.rests(t)) this.load(this.walker.next(), t);
          if (this.ended) return;
          continue;
        }
        if (this.jump) {
          this.leap(t);
          continue;
        }
        this.follow(t, c.at(barStep + c.bar) - c.at(barStep));
        this.bar++;
        continue;
      }
      const { s, e } = this.queue[this.qi]!;
      const t = this.t0 + c.at(e.t);
      if (t >= until || t >= this.stopAt) return;
      this.qi++;
      if (silent || t < now - 0.02) continue;
      if (s.gate.target === 0 && t >= s.gate.done - 0.01) continue; // a layer that is not sounding costs nothing
      this.play(s, e, t, c);
    }
  }

  private leap(t: number): void {
    const j = this.jump!;
    this.jump = null;
    this.form = j.form;
    this.walker = new Walker(this.piece, j.form, seeds++);
    this.load(this.walker.next(), t);
  }

  /** At the end of a section: time for a pause? Plays the tail first, if there is one. */
  private rests(t: number): boolean {
    const r = this.piece.rest;
    const f = this.walker.form;
    if (!r || this.state().intensity === 2) return false;
    if (this.form === 'tail') {
      if (this.walker.index < f.loop.length) return false;
      this.form = '';
    } else {
      if (this.form !== '' || this.walker.index < (f.intro?.length ?? 0) + f.loop.length || this.walker.loops + 1 < r.after) return false;
      if (this.piece.forms?.tail) {
        this.jump = { form: 'tail', at: 'bar' };
        this.leap(t);
        return true;
      }
    }
    this.cur = null;
    this.t0 = t;
    this.restUntil = t + r.gap[0] + this.rnd() * (r.gap[1] - r.gap[0]);
    return true;
  }

  private play(s: Strip, e: Ev, t: number, c: Instance): void {
    if (!s.inst) {
      for (const k of e.k!) this.synth.drum(k, t, e.v * s.v, s.into);
      return;
    }
    let end = this.t0 + c.at(e.t + e.d);
    if (e.short) end = t + (end - t) * 0.45;
    // A little unevenness, as a player has; the original tunes stay exactly as they were.
    const human = s.inst.chip ? 1 : 0.95 + this.rnd() * 0.1;
    const v = (e.v * s.v * human) / Math.sqrt(e.n.length);
    const k = this.transpose;
    for (const n of e.n) {
      this.synth.note(s.inst, {
        t, end, midi: n + k, v: s.inst.chip ? e.v * s.v : v,
        ...(e.from !== undefined ? { from: e.from + k } : {}),
        ...(e.flick !== undefined ? { flick: e.flick + k } : {}),
        ...(e.bend ? { bend: e.bend.map((b) => ({ t: this.t0 + c.at(b.t), midi: b.n + k })) } : {}),
      }, s.into);
    }
  }

  /** Fade away and stop. The echo may ring on for a moment, unless `dry`. */
  leave(t: number, fade: number, dry = false): void {
    this.wet?.to(0, t, dry ? fade + 0.1 : fade + 2.5);
    this.out.to(0, t, fade);
    this.sends?.to(0, t, fade);
    this.stopAt = t + fade;
    this.endTime = Math.min(this.endTime, t + fade);
  }

  dispose(): void {
    for (const n of this.nodes) n.disconnect();
  }
}

interface Place {
  index: number;
  passes: Record<string, number>;
  name: string;
  pass: number;
  loops: number;
  bar: number;
  at: number;
}

export class MusicEngine {
  readonly synth: Synth;
  readonly ambience: Ambience;
  state: MusicState = { ...DEFAULT_STATE };
  /** Music volume is zero: keep time, make no voices. */
  silent = false;
  private override: { piece: string; enter?: Piece['enter']; until: number } | null = null;
  private deck: Deck | null = null;
  private dying: Deck[] = [];
  private stings: { deck: Deck; end: number }[] = [];
  private places = new Map<string, Place>();
  private bus: GainNode;
  private tone: Fader;
  /** Half the sample rate: there the filter lets everything through untouched. */
  private readonly open: number;
  private talk: Fader;
  private under: Fader;
  private stingBus: GainNode;
  private pending: { id: string; stop: boolean }[] = [];
  private last = 0;
  private overDone = false;

  /** Music goes to `out`, ambience to `air` (it follows the sound-effect volume). */
  constructor(readonly ctx: BaseAudioContext, out: AudioNode, air: AudioNode, noise?: AudioBuffer) {
    const buf = noise ?? makeNoise(ctx);
    this.synth = new Synth(ctx, buf);
    this.ambience = new Ambience(ctx, air, buf);
    this.bus = ctx.createGain();
    const talk = ctx.createGain();
    const under = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = -3;
    this.open = ctx.sampleRate / 2;
    this.tone = new Fader(lp.frequency, this.open, true);
    this.talk = new Fader(talk.gain, 1);
    this.under = new Fader(under.gain, 1);
    this.bus.connect(talk);
    talk.connect(under);
    under.connect(lp);
    lp.connect(out);
    this.stingBus = ctx.createGain();
    this.stingBus.connect(out);
  }

  /** What the game is doing. Only what is named changes. */
  set(p: Partial<MusicState>): void {
    Object.assign(this.state, p);
  }

  /** A scene takes over the music until release() (or for so many seconds). */
  cue(piece: string, opts: CueOptions = {}): void {
    this.override = { piece, until: opts.seconds ? this.last + opts.seconds : Infinity, ...(opts.enter ? { enter: opts.enter } : {}) };
  }

  /** Real silence, until the next cue() or release(). `fade` in seconds; 0 cuts. */
  silence(fade = 0.6): void {
    this.override = { piece: '', until: Infinity };
    this.fadeOut = fade;
  }
  private fadeOut = 0.6;

  release(): void {
    this.override = null;
  }

  /** A short fanfare in the key of the music under it. stop: the music is gone while it sounds, not only softer. */
  sting(id: string, opts: { stop?: boolean } = {}): boolean {
    const p = findPiece(id);
    if (!p) return false;
    this.pending.push({ id, stop: opts.stop === true });
    return true;
  }

  /** The piece now playing, for tests and tools. */
  get playing(): { id: string; section: string; bar: number; form: string; resting: boolean; index: number; since: number } | null {
    const d = this.deck;
    return d && !d.ended ? { id: d.piece.id, section: d.cur?.name ?? '', bar: d.bar, form: d.form, resting: d.restUntil >= 0, index: d.index, since: d.t0 } : null;
  }

  /** Goes to the bar at so many seconds from the start of the piece (or of the form now playing). For the listening page. */
  seek(seconds: number): void {
    const d = this.deck;
    if (!d) return;
    const w = new Walker(d.piece, d.form);
    let t = 0;
    for (let i = 0; i < 200; i++) {
      const passes = { ...w.passes };
      const x = w.next();
      if (!x) return;
      const long = x.at(x.steps);
      if (seconds >= t + long && i < 199) {
        t += long;
        continue;
      }
      let bar = 0;
      while (bar + 1 < x.bars && x.at((bar + 1) * x.bar) <= seconds - t + 0.05) bar++;
      const now = this.last;
      d.leave(now + 0.02, 0.05, true);
      this.dying.push(d);
      const n = new Deck(this.synth, d.piece, this.bus, now + 0.08, () => this.state, { form: d.form });
      n.resumeAt({ index: w.index, passes, name: x.name, pass: x.pass, loops: w.loops, bar, at: now }, 1);
      this.deck = n;
      return;
    }
  }

  pump(now: number, until: number): void {
    this.last = now;
    if (this.override && now > this.override.until) this.override = null;
    const st = this.state;
    this.change(now);
    this.reap(now);
    const d = this.deck;
    if (d) {
      if (!this.override) {
        const phase = st.over ? 'outro' : st.phase > 1 && d.piece.forms?.[`phase${st.phase}`] ? `phase${st.phase}` : '';
        if (st.over) {
          if (!this.overDone) {
            this.overDone = true;
            if (d.piece.forms?.outro) d.jump = { form: 'outro', at: 'beat' };
            else d.leave(d.line(now + 0.05, 'beat'), 0.12);
          }
        } else if (d.piece.role === 'boss' && d.form !== phase && !d.jump && d.form !== 'outro') d.jump = { form: phase, at: 'bar' };
      }
      d.pump(now, until, this.silent);
    }
    if (!st.over) this.overDone = false;
    for (const x of this.dying) x.pump(now, until, this.silent);
    this.runStings(now, until);
    this.mix(now);
    // (With the music volume at zero the air of the place is all there is, so it comes to the front.)
    this.ambience.set(st.ambience, this.silent || !d || d.ended || d.restUntil >= 0 || this.override?.piece === '' ? 1 : 0.55);
    this.ambience.pump(now, until);
  }

  private change(now: number): void {
    const o = this.override;
    const want = resolvePiece(o ? o.piece : this.state.piece);
    const d = this.deck;
    if (d && d.piece.id === want && !(d.ended && this.overDone === false && d.form === 'outro')) return;
    if (!d && !want) return;
    const piece = want ? findPiece(want)! : null;
    const enter = o?.enter ?? piece?.enter ?? 'bar';
    let t = now + 0.06;
    if (d) {
      const quiet = d.ended || d.restUntil >= 0;
      let fade = 0.35;
      if (!piece) {
        fade = Math.max(0.03, this.fadeOut);
        d.leave(now + 0.02, fade, fade < 0.3);
        this.fadeOut = 0.6;
      } else if (quiet) {
        d.leave(now + 0.02, 0.05);
      } else if (enter === 'soft') {
        d.leave(now + 0.05, 1.6);
        t = now + 1.5;
      } else {
        t = enter === 'cut' ? now + 0.06 : d.line(now + 0.12, enter);
        // The old piece bows out just before the line and is gone just after it.
        const lead = Math.min(0.25, Math.max(0, t - now - 0.05));
        d.leave(t - lead, lead + (enter === 'cut' ? 0.05 : fade));
      }
      if (d.piece.resume !== false && d.piece.role !== 'boss' && d.piece.role !== 'sting') {
        const p = d.place(now);
        if (p) this.places.set(d.piece.id, p);
      }
      this.dying.push(d);
      this.deck = null;
    }
    if (!piece) return;
    const n = new Deck(this.synth, piece, this.bus, t, () => this.state, { fadeIn: enter === 'soft' ? 0.6 : 0.05 });
    const p = this.places.get(piece.id);
    if (p && piece.resume !== false && now - p.at < HOLD && !o) n.resumeAt(p);
    this.places.delete(piece.id);
    this.deck = n;
  }

  private runStings(now: number, until: number): void {
    for (const p of this.pending) {
      const piece = findPiece(p.id)!;
      const d = this.deck && !this.deck.ended && this.deck.restUntil < 0 ? this.deck : null;
      // On the next beat if it is near; a found thing must not wait for the music.
      let t = now + 0.04;
      if (d) {
        const b = d.line(t, 'beat');
        if (b - t < 0.35) t = b;
      }
      let k = 0;
      let form = '';
      if (d) {
        k = d.tonicAt(t) - pitchClass(piece.key);
        k = ((k % 12) + 12) % 12;
        if (k > 6) k -= 12;
        const minor = d.cur && ['minor', 'dorian', 'phrygian', 'harmonic', 'locrian'].includes(d.piece.mode);
        if (minor && piece.forms?.minor) form = 'minor';
      }
      for (const s of this.stings) s.deck.leave(t, 0.06);
      const deck = new Deck(this.synth, piece, this.stingBus, t, () => ({ ...DEFAULT_STATE }), { transpose: k, form });
      let len = 0;
      const w = new Walker(piece, form);
      for (let x = w.next(); x && len < 20; x = w.next()) len += x.at(x.steps);
      this.stings.push({ deck, end: t + len });
      this.under.to(p.stop ? 0 : piece.duck ?? 0.2, Math.max(now, t - 0.06), 0.08);
    }
    this.pending.length = 0;
    let lastEnd = 0;
    for (const s of this.stings) {
      s.deck.pump(now, until, this.silent);
      lastEnd = Math.max(lastEnd, s.end);
    }
    if (this.stings.length > 0 && until > lastEnd && this.under.target < 1) {
      // Back on a bar line when one is near.
      const d = this.deck;
      this.under.to(1, d ? d.line(lastEnd, 'bar', 1.2) : lastEnd, 0.5);
    }
    this.stings = this.stings.filter((s) => {
      if (now < s.end + 4) return true;
      s.deck.dispose();
      return false;
    });
  }

  private mix(now: number): void {
    const st = this.state;
    const scene = this.override !== null;
    const m = scene ? 0 : Math.min(1, Math.max(0, Math.max(st.muffle, st.low ? 0.45 : 0)));
    const f = this.open * Math.pow(620 / this.open, m);
    if (Math.abs(Math.log(f / this.tone.target)) > 0.02) this.tone.to(f, now + 0.01, m > 0 ? 0.35 : 0.6);
    const duck = scene ? 1 : 1 - 0.45 * Math.min(1, Math.max(0, st.duck));
    if (Math.abs(duck - this.talk.target) > 0.01) this.talk.to(duck, now + 0.01, duck < this.talk.target ? 0.25 : 0.8);
  }

  private reap(now: number): void {
    this.dying = this.dying.filter((d) => {
      if (now < d.endTime + 5 && now < d.stopAt + 5) return true;
      d.dispose();
      return false;
    });
  }

  dispose(): void {
    for (const d of [this.deck, ...this.dying, ...this.stings.map((s) => s.deck)]) d?.dispose();
    this.synth.dispose();
    this.ambience.dispose();
  }
}
