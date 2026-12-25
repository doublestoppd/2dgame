// Audio adapter (Web Audio). Everything is synthesised: a small tracker plays
// the original soundtrack described in ./audio/songs.ts and sound effects are
// built from oscillators, one shared noise buffer and envelopes. No audio
// files. Before unlock(), or where Web Audio is unavailable, every call is a
// silent no-op, and nothing here ever throws.

import {
  compileTrack,
  pulseCoefficients,
  resolveSfx,
  resolveTrackId,
  sfxDuration,
  type CompiledNote,
  type CompiledTrack,
  type Inst,
  type SfxLayer,
  type Wave,
} from './audio/songs';

export interface AudioOut {
  /** Must be called from a user gesture before anything can play. */
  unlock(): void;
  sfx(id: string): void;
  music(id: string): void;
  volumes(music: number, sfx: number): void;
}

const LOOKAHEAD = 0.25; // seconds of music scheduled ahead of the clock
const TICK_MS = 40;
const FADE_OUT = 0.35;
const MUSIC_LEVEL = 0.8;
const SFX_LEVEL = 0.9;
const MAX_SAME_SFX = 3;
const MAX_SFX = 14;
const SAME_SFX_GAP = 0.03;

interface Player {
  track: CompiledTrack;
  out: GainNode;
  lfo: OscillatorNode;
  nodes: AudioNode[];
  step: number;
  next: number;
}

type Ctor = new () => AudioContext;

function contextCtor(): Ctor | null {
  const g = globalThis as { AudioContext?: Ctor; webkitAudioContext?: Ctor };
  return g.AudioContext ?? g.webkitAudioContext ?? null;
}

const clamp01 = (v: number): number => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);

export function createAudio(): AudioOut {
  let ctx: AudioContext | null = null;
  let failed = false;
  let master: GainNode | null = null;
  let musicBus: GainNode | null = null;
  let sfxBus: GainNode | null = null;
  let noise: AudioBuffer | null = null;
  const waves = new Map<string, PeriodicWave>();
  const compiled = new Map<string, CompiledTrack | null>();

  let wanted = ''; // resolved id of the track that should be playing
  let player: Player | null = null;
  let timer: ReturnType<typeof setInterval> | null = null;
  let musicVol = 0.7;
  let sfxVol = 0.7;
  let hidden = false;
  let listening = false;

  const sfxEnds = new Map<string, number[]>();
  const sfxLast = new Map<string, number>();
  let sfxActive: number[] = [];

  function guard(fn: () => void): void {
    try {
      fn();
    } catch {
      // Audio must never break the game.
    }
  }

  // --- setup ---------------------------------------------------------------

  function init(): boolean {
    if (ctx) return true;
    if (failed) return false;
    const C = contextCtor();
    if (!C) {
      failed = true;
      return false;
    }
    try {
      const c = new C();
      const comp = c.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 12;
      comp.ratio.value = 6;
      comp.attack.value = 0.004;
      comp.release.value = 0.2;
      comp.connect(c.destination);
      master = c.createGain();
      master.gain.value = 0.9;
      master.connect(comp);
      musicBus = c.createGain();
      musicBus.gain.value = musicVol * musicVol * MUSIC_LEVEL;
      musicBus.connect(master);
      sfxBus = c.createGain();
      sfxBus.gain.value = sfxVol * sfxVol * SFX_LEVEL;
      sfxBus.connect(master);
      // One second of white noise, rendered once and shared by everything.
      const len = Math.floor(c.sampleRate);
      noise = c.createBuffer(1, len, c.sampleRate);
      const data = noise.getChannelData(0);
      let seed = 0x2f6e2b1;
      for (let i = 0; i < len; i++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
        data[i] = (seed >>> 8) / 8388608 - 1;
      }
      ctx = c;
    } catch {
      failed = true;
      ctx = null;
      return false;
    }
    if (!listening && typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
      listening = true;
      hidden = document.hidden === true;
      document.addEventListener('visibilitychange', onVisibility);
    }
    return true;
  }

  function onVisibility(): void {
    guard(() => {
      hidden = document.hidden === true;
      if (!ctx) return;
      if (hidden) {
        stopTimer();
        void ctx.suspend().catch(() => {});
      } else {
        void ctx.resume().catch(() => {});
        if (player) startTimer();
      }
    });
  }

  function setWave(c: AudioContext, osc: OscillatorNode, w: Wave): void {
    if (w === 'p25' || w === 'p12') {
      let pw = waves.get(w);
      if (!pw) {
        const imag = new Float32Array(pulseCoefficients(w === 'p25' ? 0.25 : 0.125));
        pw = c.createPeriodicWave(new Float32Array(imag.length), imag);
        waves.set(w, pw);
      }
      osc.setPeriodicWave(pw);
    } else {
      osc.type = w;
    }
  }

  function noiseSource(c: AudioContext, t: number, dur: number): AudioBufferSourceNode | null {
    if (!noise) return null;
    const src = c.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    // Deterministic but varied start offsets avoid an audible repeating grain.
    src.start(t, (t * 7.31) % 0.9);
    src.stop(t + dur);
    return src;
  }

  function release(src: AudioScheduledSourceNode, ...nodes: AudioNode[]): void {
    src.onended = () => {
      guard(() => {
        src.disconnect();
        for (const nd of nodes) nd.disconnect();
      });
    };
  }

  // --- music ---------------------------------------------------------------

  function getTrack(id: string): CompiledTrack | null {
    let t = compiled.get(id);
    if (t === undefined) {
      try {
        t = compileTrack(id);
      } catch {
        t = null;
      }
      compiled.set(id, t);
    }
    return t;
  }

  function playNote(c: AudioContext, p: Player, inst: Inst, note: CompiledNote, t: number): void {
    const dur = note.len * p.track.stepDur;
    const osc = c.createOscillator();
    setWave(c, osc, inst.w);
    osc.frequency.setValueAtTime(note.freq, t);
    const g = c.createGain();
    const v = inst.v;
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
    if (inst.vib) {
      const depth = c.createGain();
      depth.gain.value = inst.vib;
      p.lfo.connect(depth);
      depth.connect(osc.detune);
      release(osc, g, depth);
    } else {
      release(osc, g);
    }
    osc.connect(g);
    g.connect(p.out);
    osc.start(t);
    osc.stop(end + 0.01);
  }

  function drumNoise(c: AudioContext, p: Player, t: number, type: BiquadFilterType, freq: number, v: number, dur: number, q = 0.7): void {
    const src = noiseSource(c, t, dur + 0.02);
    if (!src) return;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(p.out);
    release(src, f, g);
  }

  function drumTone(c: AudioContext, p: Player, t: number, w: OscillatorType, f0: number, f1: number, v: number, dur: number): void {
    const osc = c.createOscillator();
    osc.type = w;
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(p.out);
    release(osc, g);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function playDrum(c: AudioContext, p: Player, tok: string, t: number): void {
    switch (tok) {
      case 'k':
        drumTone(c, p, t, 'sine', 150, 42, 0.5, 0.15);
        break;
      case 's':
        drumNoise(c, p, t, 'bandpass', 1900, 0.2, 0.12);
        drumTone(c, p, t, 'triangle', 210, 130, 0.14, 0.07);
        break;
      case 'h':
        drumNoise(c, p, t, 'highpass', 7500, 0.07, 0.035);
        break;
      case 'o':
        drumNoise(c, p, t, 'highpass', 6500, 0.07, 0.2);
        break;
      case 't':
        drumTone(c, p, t, 'sine', 330, 190, 0.22, 0.09);
        drumNoise(c, p, t, 'bandpass', 900, 0.05, 0.02, 2);
        break;
      case 'm':
        drumTone(c, p, t, 'square', 1480, 1470, 0.035, 0.14);
        drumTone(c, p, t, 'square', 2217, 2200, 0.025, 0.1);
        drumNoise(c, p, t, 'highpass', 6000, 0.05, 0.02);
        break;
      case 'c':
        drumNoise(c, p, t, 'highpass', 4500, 0.1, 0.6);
        break;
      default:
        break;
    }
  }

  function scheduleStep(c: AudioContext, p: Player, t: number): void {
    const tr = p.track;
    const i = p.step;
    const l = tr.l[i];
    const h = tr.h[i];
    const b = tr.b[i];
    const d = tr.d[i];
    if (l) playNote(c, p, tr.inst.l, l, t);
    if (h) playNote(c, p, tr.inst.h, h, t);
    if (b) playNote(c, p, tr.inst.b, b, t);
    if (d) playDrum(c, p, d, t);
  }

  function tick(): void {
    guard(() => {
      const c = ctx;
      const p = player;
      if (!c || !p || c.state !== 'running') return;
      // Muted music costs nothing: the clock keeps running but no voices are made.
      const silent = musicVol <= 0;
      const now = c.currentTime;
      if (p.next < now) p.next = now + 0.03; // timers were throttled: skip, do not burst
      while (p.next < now + LOOKAHEAD) {
        if (!silent) scheduleStep(c, p, p.next);
        p.step = (p.step + 1) % p.track.total;
        p.next += p.track.stepDur;
      }
    });
  }

  function startTimer(): void {
    if (timer === null && !hidden) timer = setInterval(tick, TICK_MS);
  }

  function stopTimer(): void {
    if (timer !== null) {
      clearInterval(timer);
      timer = null;
    }
  }

  function stopPlayer(): void {
    const c = ctx;
    const p = player;
    player = null;
    if (!c || !p) return;
    guard(() => {
      const now = c.currentTime;
      p.out.gain.cancelScheduledValues(now);
      p.out.gain.setValueAtTime(p.out.gain.value, now);
      p.out.gain.linearRampToValueAtTime(0, now + FADE_OUT);
      p.lfo.stop(now + FADE_OUT + LOOKAHEAD + 1);
    });
    setTimeout(() => {
      guard(() => {
        p.out.disconnect();
        p.lfo.disconnect();
        for (const nd of p.nodes) nd.disconnect();
      });
    }, (FADE_OUT + LOOKAHEAD + 1.2) * 1000);
  }

  function startMusic(): void {
    const c = ctx;
    if (!c || !musicBus) return;
    if (player && player.track.id === wanted) return;
    const hadPlayer = player !== null;
    stopPlayer();
    const track = wanted ? getTrack(wanted) : null;
    if (!track || track.total === 0) {
      stopTimer();
      return;
    }
    const bus = musicBus;
    guard(() => {
      const now = c.currentTime;
      const startAt = now + (hadPlayer ? 0.2 : 0.06);
      const out = c.createGain();
      out.gain.setValueAtTime(0, now);
      out.gain.setValueAtTime(0, startAt - 0.02);
      out.gain.linearRampToValueAtTime(1, startAt + 0.03);
      out.connect(bus);
      const nodes: AudioNode[] = [];
      if (track.echo > 0) {
        const send = c.createGain();
        send.gain.value = track.echo * 0.5;
        const delay = c.createDelay(1);
        delay.delayTime.value = Math.min(0.95, track.stepDur * 3);
        const fb = c.createGain();
        fb.gain.value = 0.32;
        const damp = c.createBiquadFilter();
        damp.type = 'lowpass';
        damp.frequency.value = 2600;
        out.connect(send);
        send.connect(delay);
        delay.connect(damp);
        damp.connect(fb);
        fb.connect(delay);
        damp.connect(bus);
        nodes.push(send, delay, fb, damp);
        // Let the echo tail die with the track instead of ringing on.
        send.gain.setValueAtTime(send.gain.value, now);
      }
      const lfo = c.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 5.2;
      lfo.start(now);
      player = { track, out, lfo, nodes, step: 0, next: startAt };
      startTimer();
      tick();
    });
  }

  // --- sound effects -------------------------------------------------------

  function playLayer(c: AudioContext, bus: GainNode, l: SfxLayer, t0: number): void {
    const t = t0 + (l.at ?? 0);
    const end = t + l.d;
    const a = Math.min(l.a ?? 0.004, l.d * 0.5);
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(l.v, t + a);
    if (l.hold) {
      g.gain.setValueAtTime(l.v, Math.max(t + a, end - 0.04));
      g.gain.linearRampToValueAtTime(0, end);
    } else {
      g.gain.exponentialRampToValueAtTime(Math.max(0.0008, l.v * 0.01), end);
      g.gain.linearRampToValueAtTime(0, end + 0.01);
    }
    g.connect(bus);
    const f0 = Math.max(20, l.f);
    const f1 = Math.max(20, l.f2 ?? l.f);
    if (l.w === 'noise') {
      const src = noiseSource(c, t, l.d + 0.03);
      if (!src) return;
      const flt = c.createBiquadFilter();
      flt.type = l.flt ?? 'lowpass';
      flt.Q.value = l.q ?? 0.7;
      flt.frequency.setValueAtTime(f0, t);
      if (f1 !== f0) flt.frequency.exponentialRampToValueAtTime(f1, end);
      src.connect(flt);
      flt.connect(g);
      release(src, flt, g);
      return;
    }
    const osc = c.createOscillator();
    setWave(c, osc, l.w);
    osc.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(f1, end);
    osc.connect(g);
    if (l.vib) {
      const lfo = c.createOscillator();
      lfo.frequency.value = l.vib[0];
      const depth = c.createGain();
      depth.gain.value = l.vib[1];
      lfo.connect(depth);
      depth.connect(osc.detune);
      lfo.start(t);
      lfo.stop(end + 0.03);
      release(osc, g, depth, lfo);
    } else {
      release(osc, g);
    }
    osc.start(t);
    osc.stop(end + 0.03);
  }

  function playSfx(id: string): void {
    const c = ctx;
    const bus = sfxBus;
    if (!c || !bus || c.state !== 'running' || sfxVol <= 0 || hidden) return;
    const now = c.currentTime;
    // Rate limiting: a few voices per id, a short gap between repeats, a global cap.
    const last = sfxLast.get(id);
    if (last !== undefined && now - last < SAME_SFX_GAP) return;
    const ends = (sfxEnds.get(id) ?? []).filter((e) => e > now);
    if (ends.length >= MAX_SAME_SFX) {
      sfxEnds.set(id, ends);
      return;
    }
    sfxActive = sfxActive.filter((e) => e > now);
    if (sfxActive.length >= MAX_SFX) return;
    const layers = resolveSfx(id);
    if (layers.length === 0) return;
    const end = now + sfxDuration(layers);
    ends.push(end);
    sfxEnds.set(id, ends);
    sfxActive.push(end);
    sfxLast.set(id, now);
    const t0 = now + 0.005;
    for (const l of layers) playLayer(c, bus, l, t0);
  }

  // --- volumes -------------------------------------------------------------

  function ramp(node: GainNode | null, target: number): void {
    const c = ctx;
    if (!c || !node) return;
    guard(() => {
      const now = c.currentTime;
      node.gain.cancelScheduledValues(now);
      node.gain.setValueAtTime(node.gain.value, now);
      node.gain.linearRampToValueAtTime(target, now + 0.08);
    });
  }

  // --- public API ----------------------------------------------------------

  return {
    unlock() {
      guard(() => {
        if (ctx && ctx.state === 'running') return;
        if (!init() || !ctx) return;
        if (ctx.state !== 'running' && !hidden) {
          const c = ctx;
          void c
            .resume()
            .then(() => guard(startMusic))
            .catch(() => {});
        }
        startMusic();
      });
    },
    sfx(id: string) {
      guard(() => playSfx(String(id)));
    },
    music(id: string) {
      guard(() => {
        const next = resolveTrackId(typeof id === 'string' ? id : '');
        if (next === wanted) return;
        wanted = next;
        if (ctx) startMusic();
      });
    },
    volumes(music: number, sfx: number) {
      guard(() => {
        const m = clamp01(music);
        const s = clamp01(sfx);
        if (m !== musicVol) {
          musicVol = m;
          ramp(musicBus, m * m * MUSIC_LEVEL);
        }
        if (s !== sfxVol) {
          sfxVol = s;
          ramp(sfxBus, s * s * SFX_LEVEL);
        }
      });
    },
  };
}
