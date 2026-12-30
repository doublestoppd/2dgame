import '../src/game/cinema/sound_end';
import '../src/game/cinema/sound_tablet';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createAudio } from '../src/platform/audio';
import {
  compileTrack,
  DRUM_TOKENS,
  expandTokens,
  FALLBACK_SFX,
  midiToFreq,
  noteFreq,
  noteToMidi,
  parseChannel,
  parseDrums,
  pulseCoefficients,
  resolveSfx,
  resolveSfxId,
  SPELL_IDS,
  resolveTrackId,
  SFX,
  sfxDuration,
  STEPS_PER_BAR,
  TRACK_ALIASES,
  TRACK_IDS,
  TRACKS,
} from '../src/platform/audio/songs';
import '../src/platform/audio/foes';

const ROOT = resolve(import.meta.dirname, '..');

function walk(dir: string, ext: string, out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, ext, out);
    else if (name.endsWith(ext)) out.push(p);
  }
  return out;
}

/** Every sfx id the game code or the shipped scripts can emit. */
function emittedSfxIds(): string[] {
  const ids = new Set<string>();
  for (const file of walk(join(ROOT, 'src/game'), '.ts')) {
    // Every quoted id inside a sfx.push(...) call, including "a ? 'x' : 'y'" forms.
    for (const call of readFileSync(file, 'utf8').matchAll(/sfx\.push\(([^\n;]*)\)/g)) {
      const args = call[1]!.replace(/[!=]==?\s*'[^']*'/g, ''); // drop compared-against strings
      for (const m of args.matchAll(/'([a-z0-9_]+)'/g)) ids.add(m[1]!);
    }
  }
  for (const file of walk(join(ROOT, 'src/content/scripts'), '.json')) {
    for (const m of readFileSync(file, 'utf8').matchAll(/\[\s*"sfx"\s*,\s*"([a-z0-9_]+)"/g)) ids.add(m[1]!);
  }
  return [...ids].sort();
}

const EXTRA_IDS = [
  'portal', 'thunder', 'magic', 'bark', 'splash', 'step', 'quest', 'fanfare', 'rumble', 'wind', 'heal', 'error',
  'select', 'move', 'cast_flame', 'cast_frost', 'cast_telekinesis', 'cast_gale', 'cast_lightning',
  'cast_revelation', 'cast_blink', 'cast_echo', 'echo_strike', 'echo_gone', 'echo_hurt', 'echo_broken', 'echo_lost', 'echo_streak',
  'bell_a', 'bell_b', 'bell_far', 'bell_gate', 'knock', 'tag_click', 'hammer_stop', 'bell_chord', 'bell_hood', 'bell_tick', 'guard_slide', 'guard_turn', 'way_kept', 'shield_clang',
];

describe('note names', () => {
  it('maps names to midi numbers and frequencies', () => {
    expect(noteToMidi('a4')).toBe(69);
    expect(noteToMidi('c4')).toBe(60);
    expect(noteToMidi('c#5')).toBe(73);
    expect(noteToMidi('bb3')).toBe(58);
    expect(noteToMidi('b3')).toBe(59);
    expect(noteToMidi('h2')).toBeNull();
    expect(noteToMidi('c')).toBeNull();
    expect(noteFreq('a4')).toBeCloseTo(440, 6);
    expect(noteFreq('a5')).toBeCloseTo(880, 6);
    expect(noteFreq('c4')).toBeCloseTo(261.6256, 3);
    expect(noteFreq('eb4')).toBeCloseTo(noteFreq('d#4'), 9);
    expect(noteFreq('nope')).toBe(0);
    expect(midiToFreq(57)).toBeCloseTo(220, 6);
  });
});

describe('pattern notation', () => {
  it('expands bar lines and repeat groups', () => {
    expect(expandTokens('c4 - | [e4 .]*2 g4')).toEqual(['c4', '-', 'e4', '.', 'e4', '.', 'g4']);
    expect(expandTokens('[a3 b3] c4')).toEqual(['a3', 'b3', 'c4']);
  });

  it('parses notes, holds and rests', () => {
    const ch = parseChannel('c4 - - . e4 . - g4');
    expect(ch.length).toBe(8);
    expect(ch.events).toEqual([
      { step: 0, midi: 60, len: 3 },
      { step: 4, midi: 64, len: 1 },
      { step: 7, midi: 67, len: 1 },
    ]);
    expect(() => parseChannel('c4 x9')).toThrow();
  });

  it('parses drums', () => {
    expect(parseDrums('k . h s')).toEqual(['k', '', 'h', 's']);
    expect(() => parseDrums('k z')).toThrow();
  });
});

describe('soundtrack', () => {
  it('defines every track the game asks for', () => {
    for (const id of TRACK_IDS) expect(TRACKS[id], id).toBeDefined();
    expect(Object.keys(TRACKS).sort()).toEqual([...TRACK_IDS].sort());
  });

  for (const id of Object.keys(TRACKS)) {
    it(`track ${id} parses, is aligned and long enough`, () => {
      const t = TRACKS[id]!;
      expect(t.bpm).toBeGreaterThanOrEqual(50);
      expect(t.bpm).toBeLessThanOrEqual(200);
      expect(t.order.length).toBeGreaterThan(0);
      for (const name of t.order) expect(t.patterns[name], `${id}:${name}`).toBeDefined();
      // A/B structure: at least two different patterns are actually played.
      expect(new Set(t.order).size).toBeGreaterThanOrEqual(2);
      for (const [name, p] of Object.entries(t.patterns)) {
        const d = parseDrums(p.d);
        expect(d.length % STEPS_PER_BAR, `${id}:${name} drums`).toBe(0);
        expect(d.length).toBeGreaterThan(0);
        for (const key of ['l', 'h', 'b'] as const) {
          const ch = parseChannel(p[key]);
          expect(ch.length, `${id}:${name}:${key}`).toBe(d.length);
          for (const ev of ch.events) {
            expect(ev.midi, `${id}:${name}:${key}`).toBeGreaterThanOrEqual(24);
            expect(ev.midi, `${id}:${name}:${key}`).toBeLessThanOrEqual(104);
            expect(ev.step + ev.len).toBeLessThanOrEqual(ch.length);
          }
        }
        for (const tok of d) if (tok) expect(DRUM_TOKENS).toContain(tok);
      }
      for (const inst of Object.values(t.inst)) {
        expect(inst.v).toBeGreaterThan(0);
        expect(inst.v).toBeLessThanOrEqual(0.4);
      }
      const c = compileTrack(id);
      expect(c.total).toBeGreaterThanOrEqual(16 * STEPS_PER_BAR);
      expect(c.total % STEPS_PER_BAR).toBe(0);
      expect(c.l.length).toBe(c.total);
      expect(c.d.length).toBe(c.total);
      expect(c.stepDur).toBeCloseTo(30 / t.bpm, 9);
      expect(c.l.filter(Boolean).length).toBeGreaterThan(20);
      expect(c.b.filter(Boolean).length).toBeGreaterThan(8);
    });
  }

  it('gives every track its own melody', () => {
    const seen = new Map<string, string>();
    for (const id of Object.keys(TRACKS)) {
      const key = compileTrack(id).l.map((n) => (n ? n.freq.toFixed(1) : '.')).join(' ');
      expect(seen.get(key), `${id} repeats another track`).toBeUndefined();
      seen.set(key, id);
    }
  });

  it('resolves unknown ids to fallbacks', () => {
    expect(resolveTrackId('')).toBe('');
    expect(resolveTrackId('field')).toBe('field');
    expect(resolveTrackId('d03')).toBe('d03');
    expect(resolveTrackId('d09')).toBe('dungeon');
    expect(resolveTrackId('village')).toBe('town');
    expect(resolveTrackId('danger')).toBe('boss');
    for (const target of Object.values(TRACK_ALIASES)) expect(target === '' || TRACKS[target] !== undefined).toBe(true);
    expect(resolveTrackId('d42')).toBe('dungeon');
    expect(resolveTrackId('somewhere_new')).toBe('field');
    expect(resolveTrackId('toString')).toBe('field');
    expect(() => compileTrack('nope')).toThrow();
  });
});

describe('sound effects', () => {
  it('gives every spell its cast, under each of its names', () => {
    for (const id of SPELL_IDS) {
      expect(resolveSfxId(`spell_${id}`)).toBe(`cast_${id}`);
      expect(resolveSfxId(id)).toBe(`cast_${id}`);
      expect(SFX[`cast_${id}`]).toBeDefined();
    }
    expect(resolveSfxId('spell_future')).toBe('magic');
  });

  it('keeps every effect short and sane', () => {
    for (const [id, layers] of Object.entries(SFX)) {
      expect(layers.length, id).toBeGreaterThan(0);
      expect(layers.length, id).toBeLessThanOrEqual(24);
      expect(sfxDuration(layers), id).toBeLessThanOrEqual(1.6);
      for (const l of layers) {
        expect(l.f, id).toBeGreaterThan(0);
        expect(l.d, id).toBeGreaterThan(0);
        expect(l.v, id).toBeGreaterThan(0);
        expect(l.v, id).toBeLessThanOrEqual(0.6);
        expect(l.at ?? 0, id).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('falls back to a soft blip for unknown ids', () => {
    expect(resolveSfx('no_such_sound')).toBe(SFX[FALLBACK_SFX]);
    expect(resolveSfx('constructor')).toBe(SFX[FALLBACK_SFX]);
    expect(resolveSfx('hit')).toBe(SFX.hit);
  });

  it('builds pulse wave coefficients', () => {
    const c = pulseCoefficients(0.25, 8);
    expect(c.length).toBe(9);
    expect(c[0]).toBe(0);
    expect(c[4]).toBeCloseTo(0, 9); // every 4th harmonic vanishes at 25% duty
  });
});

describe('createAudio without Web Audio', () => {
  it('returns a working no-op object', () => {
    expect((globalThis as { AudioContext?: unknown }).AudioContext).toBeUndefined();
    const a = createAudio();
    expect(() => {
      a.sfx('hit');
      a.music('title');
      a.volumes(0.5, 0.5);
      a.unlock();
      a.unlock();
      a.sfx('swing');
      a.sfx('unknown_thing');
      a.music('field');
      a.music('field');
      a.music('d99');
      a.music('');
      a.volumes(0, 0);
      a.volumes(Number.NaN, 7);
    }).not.toThrow();
  });
});

describe('with the sounds of the scenes', () => {
  it('has a definition for every id the game emits', async () => {
    // (The scenes add theirs to the table when they are loaded, and scripts use those as well. Last, so that the tests above see the plain table.)
    await import('../src/game/game');
    const ids = emittedSfxIds();
    expect(ids.length).toBeGreaterThan(20);
    const spells = SPELL_IDS.map((id) => `spell_${id}`);
    const missing = [...ids, ...EXTRA_IDS, ...spells].filter((id) => resolveSfxId(id) === FALLBACK_SFX);
    expect(missing).toEqual([]);
  });
});
