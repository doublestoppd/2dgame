// Audio adapter (Web Audio). Everything is synthesised: the music is played by
// ./audio/engine.ts from scores (./audio/pieces and the original soundtrack in
// ./audio/songs.ts), and sound effects are built here from oscillators, one
// shared noise buffer and envelopes. No audio files. Before unlock(), or where
// Web Audio is unavailable, every call is a silent no-op, and nothing here
// ever throws.

import './audio/foes';
import { MusicEngine, type CueOptions, type MusicState } from './audio/engine';
import { findPiece } from './audio/library';
import { pulseCoefficients, resolveSfx, resolveSfxId, sfxDuration, type SfxLayer, type Wave } from './audio/songs';
import { makeNoise, silentGain } from './audio/synth';

export type { CueOptions, MusicState } from './audio/engine';

export interface AudioOut {
  /** Must be called from a user gesture before anything can play. */
  unlock(): void;
  sfx(id: string): void;
  /** Play this piece, as it is (all layers). '' = silence. */
  music(id: string): void;
  volumes(music: number, sfx: number): void;
  /** What the game is doing now (see game/musicDirector.ts). Only what is named changes; call it as often as you like. */
  state(s: Partial<MusicState>): void;
  /** A scene takes the music over until release(). */
  cue(id: string, opts?: CueOptions): void;
  /** Real silence until the next cue() or release(). `fade` in seconds, 0 to cut. */
  silence(fade?: number): void;
  release(): void;
  /** A short fanfare in the key of the music. `stop` silences the music under it. */
  sting(id: string, opts?: { stop?: boolean }): void;
  /** For tests and debugging: what sounds now, or null before the first touch. */
  now(): { id: string; section: string; form: string; resting: boolean; state: MusicState; voices: number } | null;
}

const LOOKAHEAD = 0.3; // seconds of music scheduled ahead of the clock
const TICK_MS = 40;
const MUSIC_LEVEL = 0.8;
const SFX_LEVEL = 0.9;
const MAX_SAME_SFX = 3;
const MAX_SFX = 14;
const SAME_SFX_GAP = 0.03;
const HIDE_FADE = 0.06;
const MASTER = 0.9;

/** A fanfare replaces the plain effect of the same moment. */
const COVERED = new Set(['item', 'relic', 'fanfare', 'quest', 'secret', 'swap']);

/** Trims of single effects against the music, as factors. A warning must be heard in a fight; a slam need not drown it. */
const TRIM: Record<string, number> = {
  enemy_shot: 3, swing: 1.7, dodge: 1.4, shoot: 1.3, bite: 1.3, bark: 1.4, item: 1.7, ignite: 1.4, burn: 1.4, cast_flame: 2, cast_gale: 1.8, slam: 0.85, thunder: 0.85,
};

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

  let engine: MusicEngine | null = null;
  /** Everything asked for before the first touch, handed to the engine when it exists. */
  let asked: Partial<MusicState> = {};
  let scene: { id: string; opts: CueOptions } | null = null;
  let covered = -1;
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
      master.gain.value = MASTER;
      master.connect(comp);
      musicBus = c.createGain();
      musicBus.gain.value = musicVol * musicVol * MUSIC_LEVEL;
      musicBus.connect(master);
      sfxBus = c.createGain();
      sfxBus.gain.value = sfxVol * sfxVol * SFX_LEVEL;
      sfxBus.connect(master);
      noise = makeNoise(c);
      engine = new MusicEngine(c, musicBus, sfxBus, noise);
      engine.silent = musicVol <= 0;
      engine.set(asked);
      if (scene) engine.cue(scene.id, scene.opts);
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
      const c = ctx;
      if (!c || !master) return;
      const g = master.gain;
      const now = c.currentTime;
      g.cancelScheduledValues(now);
      if (hidden) {
        // Down first, then stop the clock: stopping it in the middle of a wave clicks.
        stopTimer();
        g.setValueAtTime(g.value, now);
        g.linearRampToValueAtTime(0, now + HIDE_FADE);
        setTimeout(() => {
          if (hidden) void c.suspend().catch(() => {});
        }, HIDE_FADE * 1000 + 40);
      } else {
        g.setValueAtTime(0, now);
        g.linearRampToValueAtTime(MASTER, now + 0.25);
        void c.resume().catch(() => {});
        startTimer();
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

  function tick(): void {
    guard(() => {
      if (!ctx || !engine || ctx.state !== 'running' || hidden) return;
      engine.pump(ctx.currentTime, ctx.currentTime + LOOKAHEAD);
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

  // --- sound effects -------------------------------------------------------

  function playLayer(c: AudioContext, bus: GainNode, l: SfxLayer, t0: number): void {
    const t = t0 + (l.at ?? 0);
    const end = t + l.d;
    const a = Math.min(l.a ?? 0.004, l.d * 0.5);
    const g = silentGain(c);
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
    if (now < covered && COVERED.has(id)) return;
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
    const trim = TRIM[resolveSfxId(id)] ?? 1;
    for (const l of layers) playLayer(c, bus, trim === 1 ? l : { ...l, v: l.v * trim }, t0);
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

  const api: AudioOut = {
    unlock() {
      guard(() => {
        if (ctx && ctx.state === 'running') return;
        if (!init() || !ctx) return;
        if (ctx.state !== 'running' && !hidden) {
          const c = ctx;
          void c
            .resume()
            .then(tick)
            .catch(() => {});
        }
        startTimer();
        tick();
      });
    },
    sfx(id: string) {
      guard(() => playSfx(String(id)));
    },
    music(id: string) {
      api.state({ piece: typeof id === 'string' ? id : '' });
    },
    state(st: Partial<MusicState>) {
      guard(() => {
        const moved = st.piece !== undefined && st.piece !== asked.piece;
        asked = { ...asked, ...st };
        engine?.set(st);
        if (moved) tick();
      });
    },
    cue(id: string, opts: CueOptions = {}) {
      guard(() => {
        scene = { id: String(id), opts };
        engine?.cue(scene.id, opts);
        tick();
      });
    },
    silence(fade = 0.6) {
      guard(() => {
        scene = { id: '', opts: {} };
        engine?.silence(fade);
        tick();
      });
    },
    release() {
      guard(() => {
        scene = null;
        engine?.release();
        tick();
      });
    },
    sting(id: string, opts: { stop?: boolean } = {}) {
      guard(() => {
        // Not written yet, or the music is off: the plain effect of the moment does the job.
        if (!engine || !ctx || musicVol <= 0 || !findPiece(id)) return;
        if (engine.sting(id, opts)) covered = ctx.currentTime + 0.25;
        tick();
      });
    },
    now() {
      if (!engine || !ctx) return null;
      const p = engine.playing;
      return { id: p?.id ?? '', section: p?.section ?? '', form: p?.form ?? '', resting: p?.resting ?? false, state: { ...engine.state }, voices: engine.synth.sounding(ctx.currentTime) };
    },
    volumes(music: number, sfx: number) {
      guard(() => {
        const m = clamp01(music);
        const s = clamp01(sfx);
        if (m !== musicVol) {
          musicVol = m;
          if (engine) engine.silent = m <= 0;
          ramp(musicBus, m * m * MUSIC_LEVEL);
        }
        if (s !== sfxVol) {
          sfxVol = s;
          ramp(sfxBus, s * s * SFX_LEVEL);
        }
      });
    },
  };
  return api;
}
