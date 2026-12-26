// Runs inside the headless browser: plays a piece with the game's own engine into an OfflineAudioContext.

import { MusicEngine, type MusicState } from '../../src/platform/audio/engine';
import { findPiece } from '../../src/platform/audio/library';
import { INSTRUMENTS } from '../../src/platform/audio/instruments';
import { instrument } from '../../src/platform/audio/synth';

export interface Change {
  t: number;
  set?: Partial<MusicState>;
  sting?: string;
  stop?: boolean;
  cue?: string;
  silence?: number;
  release?: boolean;
}
export interface Job {
  seconds: number;
  changes: Change[];
  /** Parts to leave out ("drums" = every drum part), or the only ones to keep. */
  mute?: string[];
  solo?: string[];
  /** Through the game's own output stage (volume 0.7 and the limiter), or bare. */
  stage?: boolean;
  inst?: { name: string; midi: number };
}

const RATE = 48000;

function pack(ch: Float32Array): string {
  const i16 = new Int16Array(ch.length);
  for (let i = 0; i < ch.length; i++) i16[i] = Math.round(Math.max(-1, Math.min(1, ch[i]!)) * 32767);
  const b = new Uint8Array(i16.buffer);
  let s = '';
  for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768));
  return btoa(s);
}

async function render(job: Job): Promise<{ rate: number; l: string; r: string; stats: unknown; log: string[]; voices: number[]; over: number; ms: number }> {
  const ctx = new OfflineAudioContext(2, Math.round(job.seconds * RATE), RATE);
  let out: AudioNode = ctx.destination;
  let air: AudioNode = out;
  if (job.stage) {
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 12;
    comp.ratio.value = 6;
    comp.attack.value = 0.004;
    comp.release.value = 0.2;
    comp.connect(ctx.destination);
    const g = ctx.createGain();
    g.gain.value = 0.9 * 0.36 * 0.8; // master, default music volume 6 of 10, music level
    g.connect(comp);
    out = g;
    const a = ctx.createGain();
    a.gain.value = 0.9 * 0.64 * 0.9; // master, default effects volume 8 of 10, effects level
    a.connect(comp);
    air = a;
  }
  const engine = new MusicEngine(ctx, out, air);
  engine.synth.trace = [];
  const log: string[] = [];
  if (job.inst) {
    const def = instrument(job.inst.name);
    for (let i = 0; i < 4; i++) engine.synth.note(def, { t: 0.1 + i, end: 0.9 + i, midi: job.inst.midi + [0, 4, 7, 12][i]!, v: 1 }, out);
  }
  for (const c of job.changes) {
    const p = c.set?.piece ? findPiece(c.set.piece) : null;
    if (!p) continue;
    for (const [name, part] of Object.entries(p.parts)) {
      const drums = part.inst === 'drums';
      const muted = job.mute?.some((m) => m === name || (m === 'drums' && drums)) || (job.solo && !job.solo.includes(name));
      if (muted) part.layer = 'low'; // never sounds here
    }
  }
  const todo = [...job.changes].sort((a, b) => a.t - b.t);
  const TICK = 0.05;
  let where = '';
  const pump = (now: number): void => {
    while (todo.length > 0 && todo[0]!.t <= now + 1e-6) {
      const c = todo.shift()!;
      if (c.set) engine.set(c.set);
      if (c.sting) engine.sting(c.sting, { stop: c.stop === true });
      if (c.cue !== undefined) engine.cue(c.cue);
      if (c.silence !== undefined) engine.silence(c.silence);
      if (c.release) engine.release();
      log.push(`${now.toFixed(2)} ${JSON.stringify({ ...c, t: undefined })}`);
    }
    engine.pump(now, now + 0.3);
    const p = engine.playing;
    const w = p ? `${p.id} ${p.form ? `${p.form}:` : ''}${p.resting ? 'rest' : p.section}` : 'silence';
    if (w !== where) log.push(`${now.toFixed(2)} ${w}`);
    where = w;
  };
  pump(0);
  for (let t = TICK; t < job.seconds - 0.01; t += TICK) {
    const at = Math.round((t * RATE) / 128) * 128 / RATE;
    void ctx.suspend(at).then(() => {
      pump(at);
      void ctx.resume();
    });
  }
  const t0 = performance.now();
  const buf = await ctx.startRendering();
  // Sounding voices, every tenth of a second.
  const voices: number[] = Array.from({ length: Math.ceil(job.seconds * 10) }, () => 0);
  for (const v of engine.synth.trace!) for (let i = Math.max(0, Math.ceil(v.t * 10)); i < Math.min(voices.length, v.end * 10); i++) voices[i]!++;
  return { rate: RATE, l: pack(buf.getChannelData(0)), r: pack(buf.getChannelData(1)), stats: engine.synth.stats, log, voices, over: engine.synth.stats.dropped, ms: performance.now() - t0 };
}

Object.assign(window, { MusicPage: { render, instruments: Object.keys(INSTRUMENTS) } });
