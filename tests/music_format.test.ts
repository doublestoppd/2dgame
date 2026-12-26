import { describe, expect, it } from 'vitest';
import { BED_OF, BOSS_PIECE, FALLBACKS, OPTIONAL_BOSS_PIECE, STINGS } from '../src/platform/audio/catalog';
import { BEDS } from '../src/platform/audio/beds';
import { layerOn, parseLine, perform, pieceFromTrack, Walker, type Piece } from '../src/platform/audio/format';
import { fig, harmony, noteName, pads } from '../src/platform/audio/helpers';
import { findPiece, newPieces, resolvePiece } from '../src/platform/audio/library';
import { findMotif, MOTIFS, motif, type MotifId } from '../src/platform/audio/motifs';
import { compileTrack, midiToFreq, noteToMidi, TRACK_IDS, TRACKS } from '../src/platform/audio/songs';
import { instrument } from '../src/platform/audio/synth';
import { check } from '../scripts/music/analyse';

const n = (s: string): number => noteToMidi(s)!;

describe('score notation', () => {
  it('reads units, holds, chords, accents and slides', () => {
    const l = parseLine("x2 c4! - e4+g4 . | v4 a4, ~b4 x1 c5' d5% x2 .", 8);
    expect(l.len).toBe(16);
    expect(l.ev[0]).toMatchObject({ t: 0, d: 4, n: [n('c4')], v: 1.3 });
    expect(l.ev[1]).toMatchObject({ t: 4, d: 2, n: [n('e4'), n('g4')], v: 1 });
    expect(l.ev[2]).toMatchObject({ t: 8, d: 4, bend: [{ t: 10, n: n('b4') }] });
    expect(l.ev[2]!.v).toBeCloseTo((4 / 7) * 0.6, 6);
    expect(l.ev[3]).toMatchObject({ t: 12, d: 1, short: true });
    expect(l.ev[4]).toMatchObject({ t: 13, d: 1, maybe: true });
    expect(parseLine('a4/b4 - . .', 4).ev[0]).toMatchObject({ n: [n('b4')], from: n('a4'), d: 2 });
  });

  it('reads tuplets, nested repeats and repeated bars', () => {
    const l = parseLine('{c4 d4 e4}:4 [[f4 .]*2 g4 .]*2', 16);
    expect(l.len).toBe(16);
    expect(l.ev[1]!.t).toBeCloseTo(4 / 3, 6);
    expect(l.ev[2]!.d).toBeCloseTo(4 / 3, 6);
    expect(l.ev[3]!.t).toBe(4);
    const r = parseLine('c4 - e4 ~f4 | = | g4 . . .', 4);
    expect(r.ev.map((e) => e.t)).toEqual([0, 2, 4, 6, 8]);
    expect(r.ev[3]!.bend).toEqual([{ t: 7, n: n('f4') }]);
  });

  it('grows louder across a crescendo', () => {
    const v = parseLine('v3>7/2 c4 c4 c4 c4 | c4 c4 c4 c4 | c4 c4 c4 c4', 4).ev.map((e) => e.v * 7);
    expect(v[0]).toBeCloseTo(3, 6);
    expect(v[4]).toBeCloseTo(5, 6);
    expect(v[8]).toBeCloseTo(7, 6);
    expect(v[11]).toBeCloseTo(7, 6);
  });

  it('says what is wrong and where', () => {
    expect(() => parseLine('c4 c4 c4 | c4', 4)).toThrow(/bar line in the wrong place at bar 1, step 3/);
    expect(() => parseLine('c4 h4', 4)).toThrow(/unknown token "h4" at bar 1, step 1/);
    expect(() => parseLine('[c4 c4', 4)).toThrow(/never closed/);
    expect(() => parseLine('{c4 c4', 4)).toThrow(/never closed/);
    expect(() => parseLine('~c4', 4)).toThrow(/slide/);
    expect(() => parseLine('k v', 4, true)).toThrow(/unknown drum/);
  });

  it('reads drums struck together', () => {
    expect(parseLine('k+h! . s% x', 4, true).ev).toMatchObject([{ k: ['k', 'h'], v: 1.3 }, { k: ['s'], maybe: true }, { k: ['x'] }]);
  });
});

const toy = (extra: Partial<Piece> = {}): Piece => ({
  id: 'toy_test', role: 'moment', metre: '4/4', bpm: 120, beat: 4, bar: 16, key: 'c', mode: 'major',
  parts: { a: { inst: 'flute' }, d: { inst: 'drums' } },
  sections: { A: { bars: 2, parts: { a: ['x4 c4 d4 e4 f4', 'x4 g4 - - -'], d: 'x4 k . s .' }, fills: { d: ['x4 s s s s'] } }, B: { like: 'A', bars: 2, shift: 2, parts: { d: null } } },
  form: { intro: ['B'], loop: ['A', 'B'] },
  ...extra,
});

describe('performing a piece', () => {
  it('plays the intro once and gives each pass its own version', () => {
    const w = new Walker(toy());
    const names = Array.from({ length: 5 }, () => w.next()!);
    expect(names.map((c) => `${c.name}${c.pass}`)).toEqual(['B0', 'A0', 'B1', 'A1', 'B2']);
    expect(w.loops).toBe(1);
    expect(names[1]!.parts.a!.map((e) => e.n[0])).toEqual([60, 62, 64, 65, 60, 62, 64, 65]);
    expect(names[3]!.parts.a!.map((e) => e.n[0])).toEqual([67, 67]);
    expect(names[0]!.parts.a![0]!.n[0]).toBe(62);
    expect(names[0]!.parts.d).toBeUndefined();
  });

  it('always makes the same choices for the same pass', () => {
    const p = findPiece('woods')!;
    expect(perform(p, 'A', 3).parts).toEqual(perform(p, 'A', 3).parts);
    expect(Array.from({ length: 8 }, (_, i) => JSON.stringify(perform(p, 'A', i * 2).parts.hand)).filter((x, i, a) => a.indexOf(x) === i).length).toBeGreaterThan(1);
  });

  it('keeps time: straight, swung and slowing down', () => {
    const c = perform(toy(), 'A', 0);
    expect(c.at(4)).toBeCloseTo(0.5, 9);
    expect(c.at(32)).toBeCloseTo(4, 9);
    const s = perform(toy({ swing: 1 / 3 }), 'A', 0);
    expect(s.at(2)).toBeCloseTo(0.5 * (2 / 3), 9);
    expect(s.at(4)).toBeCloseTo(0.5, 9);
    expect(s.at(32)).toBeCloseTo(4, 9);
    const slow = perform(toy({ sections: { A: { bars: 2, bpm: 120, bpmTo: 60, parts: {} } }, form: { loop: ['A'] } }), 'A', 0);
    expect(slow.at(32)).toBeGreaterThan(5);
    expect(slow.at(32)).toBeLessThan(6);
    let last = -1;
    for (let i = 0; i <= 32; i++) {
      expect(slow.at(i)).toBeGreaterThan(last);
      last = slow.at(i);
    }
  });

  it('refuses lines that do not fit their section', () => {
    expect(() => perform(toy({ sections: { A: { bars: 2, parts: { a: 'c4 c4 c4' } } }, form: { loop: ['A'] } }), 'A', 0)).toThrow(/do not fill/);
    expect(() => perform(toy({ sections: { A: { bars: 2, parts: { zz: 'c4' } } } }), 'A', 0)).toThrow(/not a part/);
  });

  it('knows which layers sound', () => {
    const st = { intensity: 1, progress: 2, low: false, hush: false };
    expect(layerOn(undefined, st)).toBe(true);
    expect(layerOn('calm', st)).toBe(false);
    expect(layerOn('full', st)).toBe(true);
    expect(layerOn('danger', { ...st, intensity: 2 })).toBe(true);
    expect(layerOn('p2&!danger', st)).toBe(true);
    expect(layerOn('p3|danger', st)).toBe(false);
    expect(layerOn('full', { ...st, hush: true })).toBe(false);
    expect(layerOn('full|hush', { ...st, hush: true })).toBe(true);
    expect(layerOn('echo', st)).toBe(false);
    expect(layerOn('echo', { ...st, echo: true })).toBe(true);
    expect(() => layerOn('loud', st)).toThrow();
  });
});

describe('the original soundtrack in the new player', () => {
  for (const id of TRACK_IDS) {
    it(`${id} keeps every note, length and beat`, () => {
      const old = compileTrack(id);
      const p = pieceFromTrack(id);
      const w = new Walker(p);
      let step = 0;
      const seen = { l: 0, h: 0, b: 0, d: 0 };
      for (let i = 0; i < p.form.loop.length; i++) {
        const c = w.next()!;
        for (const key of ['l', 'h', 'b'] as const) {
          for (const e of c.parts[key]!) {
            const o = old[key][step + e.t]!;
            expect(o.freq).toBeCloseTo(midiToFreq(e.n[0]!), 9);
            expect(o.len).toBe(e.d);
            expect(e.v).toBe(1);
            seen[key]++;
          }
        }
        for (const e of c.parts.d!) {
          expect(old.d[step + e.t]).toBe(e.k![0]);
          seen.d++;
        }
        expect(c.at(1)).toBeCloseTo(old.stepDur, 12);
        step += c.steps;
      }
      expect(step).toBe(old.total);
      for (const key of ['l', 'h', 'b'] as const) expect(seen[key]).toBe(old[key].filter(Boolean).length);
      expect(seen.d).toBe(old.d.filter(Boolean).length);
      expect(instrument(p.parts.l!.inst).chip).toEqual(TRACKS[id]!.inst.l);
    });
  }
});

describe('extending an old track', () => {
  it('gives the same music on a finer grid', () => {
    const a = new Walker(pieceFromTrack('d06')).next()!;
    const b = new Walker(pieceFromTrack('d06', 2)).next()!;
    expect(b.bar).toBe(16);
    for (const k of ['l', 'h', 'b', 'd']) {
      expect(b.parts[k]!.map((e) => [b.at(e.t), b.at(e.t + e.d), e.n, e.k])).toEqual(a.parts[k]!.map((e) => [a.at(e.t), a.at(e.t + e.d), e.n, e.k]));
    }
  });
});

describe('the library', () => {
  it('has something to play for every id the game can ask for', () => {
    for (const id of [...Object.keys(FALLBACKS), ...Object.values(BOSS_PIECE), OPTIONAL_BOSS_PIECE, ...TRACK_IDS]) {
      const got = resolvePiece(id);
      if (id !== 'gameover') expect(findPiece(got), id).not.toBeNull();
    }
    expect(resolvePiece('')).toBe('');
    expect(resolvePiece('silence')).toBe('');
    expect(resolvePiece('village')).toBe('town');
    expect(resolvePiece('d42')).toBe('dungeon');
    expect(resolvePiece('toString')).toBe('field');
    expect(resolvePiece('woods')).toBe('woods');
  });

  it('names only beds that exist', () => {
    for (const [k, v] of Object.entries(BED_OF)) expect(BEDS[v], k).toBeDefined();
  });

  for (const p of newPieces()) {
    it(`${p.id}: every section, form and instrument is sound`, () => {
      expect(Object.keys(FALLBACKS).includes(p.id) || (TRACK_IDS as readonly string[]).includes(p.id) || (STINGS as readonly string[]).includes(p.id), 'the id is in catalog.ts').toBe(true);
      for (const part of Object.values(p.parts)) {
        if (part.inst !== 'drums') expect(() => instrument(part.inst)).not.toThrow();
        layerOn(part.layer, { intensity: 1, progress: 1, low: false, hush: false });
      }
      for (const name of Object.keys(p.sections)) for (let pass = 0; pass < 6; pass++) expect(() => perform(p, name, pass)).not.toThrow();
      for (const f of [p.form, ...Object.values(p.forms ?? {})]) {
        expect((f.intro?.length ?? 0) + f.loop.length).toBeGreaterThan(0);
        for (const s of [...(f.intro ?? []), ...f.loop]) expect(p.sections[s], s).toBeDefined();
      }
      if (p.strong) for (const s of p.strong) expect(s).toBeLessThan(p.bar);
    });

    it(`${p.id}: no semitone clashes on strong beats, nothing out of range`, () => {
      for (const intensity of [0, 1, 2]) {
        const r = check(p, 200, { intensity, progress: 4, low: false, hush: false });
        expect(r.semitones).toEqual([]);
        expect(r.outOfRange).toEqual([]);
      }
    });
  }

  it('the woods set the bar: long, varied, with three motifs hidden in them', () => {
    const r = check(findPiece('woods')!, 240);
    expect(r.bars).toBeGreaterThanOrEqual(48);
    expect(r.loop).toBeGreaterThan(85);
    expect(r.firstRepeat).toBeGreaterThan(90);
    expect(r.repeated).toBeLessThan(0.1);
    for (const m of ['hero', 'dog', 'oswin']) expect(r.motifs.some((x) => x.startsWith(m)), m).toBe(true);
  });
});

describe('composer tools', () => {
  it('plays figures over chords', () => {
    expect(fig('Am | F/A', 'x2 1 3 5, 4 0 .', 'a3')).toBe('x2 a3 e4 c5, a4 a2 . | x2 f4 c5 a5, f5 a2 .');
    expect(fig('C G', '1 1 1 1', 'c3')).toBe('c3 c3 g3 g3');
    expect(() => fig('Xx', '1', 'c3')).toThrow(/unknown chord/);
  });

  it('leads block chords by small steps', () => {
    const l = parseLine(pads('C | F . G G | Am | C', 16, 'c4', 'g5'), 16);
    expect(l.len).toBe(64);
    for (let i = 1; i < l.ev.length; i++) l.ev[i]!.n.forEach((x, k) => expect(Math.abs(x - l.ev[i - 1]!.n[k]!)).toBeLessThanOrEqual(5));
  });

  it('sets a second voice in thirds', () => {
    expect(harmony("x2 v6 c5 - e5' g5/a5", 'c', 'major', -2)).toContain('x2 v6 a4 - c5');
  });

  it('writes and finds every motif, in any key and mode', () => {
    for (const id of Object.keys(MOTIFS) as MotifId[]) {
      for (const [tonic, mode] of [['c4', 'major'], ['f#3', 'dorian'], ['bb3', 'phrygian']] as const) {
        const notes = parseLine(motif(id, tonic, mode, 2), 1000).ev.map((e) => e.n[0]!);
        const key = noteName(noteToMidi(tonic)!).replace(/-?\d$/, '');
        expect(findMotif(notes, key, mode, id, true), id).toEqual([0]);
      }
    }
    expect(findMotif([60, 62, 64, 65], 'c', 'major', 'oswin')).toEqual([]);
  });
});
