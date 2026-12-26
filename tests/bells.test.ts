// Bells: one strike is one bell, whoever strikes. Two at once need his echo.

import { describe, expect, it } from 'vitest';
import { bellState, HUM, TOGETHER } from '../src/game/bells';
import { act, cast, heard, put, start, stop } from './echo_kit';
import { openMap, type Sim } from './helpers';

/** Two bells of one set at (5, 8) and (12, 8); he stands under the first. */
function two(more: Record<string, string | boolean> = {}): { s: Sim; a: string; b: string } {
  const m = openMap();
  const a = put(m, 'bell', 5, 8, { set: 'rung', ...more });
  const b = put(m, 'bell', 12, 8, { set: 'rung' });
  const s = start(m, 5, 9);
  s.g.p.facing = 'up';
  return { s, a, b };
}
const strike = (s: Sim): void => { s.step(1, stop, ['melee']); s.step(1); };
const under = (s: Sim, x: number): void => { s.place(x, 9); s.g.p.facing = 'up'; };

describe('bells', () => {
  it('one alone sounds its note, and the other hums along for a second', () => {
    const { s, a, b } = two();
    const ev = heard(s);
    s.g.sfx.length = 0;
    strike(s);
    expect(ev.filter((e) => e.name === 'bell').map((e) => e.kind)).toEqual(['one']);
    expect(bellState(act(s, a), s.g)).toBe('ring');
    expect(bellState(act(s, b), s.g)).toBe('hum');
    s.step(Math.round(HUM * 60) + 3);
    expect(bellState(act(s, b), s.g)).toBe('rest');
    expect(s.g.flag('rung')).toBe(false);
  });
  it('he can never do it alone: not by striking as fast as he can, not from between them', () => {
    const { s } = two();
    for (let i = 0; i < 40; i++) {
      under(s, i % 2 ? 5 : 12);
      s.g.p.cd.melee = i % 3 ? s.g.p.cd.melee ?? 0 : s.g.p.cd.melee ?? 0;
      for (let k = 0; k < 14; k++) s.step(1, stop, k % 2 ? [] : ['melee']);
    }
    expect(s.g.flag('rung')).toBe(false);
  });
  it('spin, bolt, spells and a shot turned back only make it tick', () => {
    const { s, a, b } = two();
    cast(s);
    under(s, 12);
    s.step(20);
    const ev = heard(s);
    for (const id of ['flame', 'frost', 'telekinesis', 'gale', 'lightning']) { cast(s, id); s.step(40); }
    s.step(1, stop, ['ranged']);
    s.step(40);
    const ticks = ev.filter((e) => e.name === 'bell');
    expect(ticks.length).toBeGreaterThan(0);
    expect(new Set(ticks.map((e) => e.kind))).toEqual(new Set(['tick']));
    // A shot of an enemy he turned back is a shot like any other.
    for (const id of [a, b]) s.g.hitActor(act(s, id), { dmg: 1, kx: 0, ky: -1, spell: null, kind: 'ranged' });
    expect(s.g.flag('rung')).toBe(false);
    // The spin, right between two bells that hang close enough to reach.
    const m = openMap();
    put(m, 'bell', 9, 10, { set: 'rung' });
    put(m, 'bell', 11, 10, { set: 'rung' });
    const t = start(m, 10, 10);
    t.g.p.facing = 'down';
    t.step(120, stop, ['melee']);
    const said = heard(t);
    t.step(20);
    expect(said.some((e) => e.name === 'spin')).toBe(true);
    expect(said.filter((e) => e.name === 'bell').length).toBeGreaterThan(0);
    expect(t.g.flag('rung')).toBe(false);
  });
  it('his echo at the one and he at the other: the chord, and the flag for good', () => {
    const { s, a, b } = two();
    cast(s);
    under(s, 12);
    s.step(20);
    const ev = heard(s);
    strike(s);
    expect(ev.filter((e) => e.name === 'bell').map((e) => e.kind)).toContain('chord');
    expect(s.g.flag('rung')).toBe(true);
    expect([bellState(act(s, a), s.g), bellState(act(s, b), s.g)]).toEqual(['ring', 'ring']);
    s.g.enterMap('test', 's');
    expect(s.g.flag('rung')).toBe(true);
  });
  it('within a tenth of a second, no later', () => {
    for (const [wait, ok] of [[TOGETHER - 0.02, true], [TOGETHER + 0.03, false]] as const) {
      const { s, a, b } = two();
      s.g.hitActor(act(s, a), { dmg: 1, kx: 0, ky: 0, spell: null, kind: 'melee', by: 'hero' });
      s.g.time += wait;
      s.g.hitActor(act(s, b), { dmg: 1, kx: 0, ky: 0, spell: null, kind: 'melee', by: 'echo' });
      expect(s.g.flag('rung'), `${wait}`).toBe(ok);
    }
  });
  it('both of them at one bell is one bell', () => {
    const { s } = two();
    cast(s);
    s.step(20);
    strike(s);
    expect(s.g.flag('rung')).toBe(false);
  });
  it('one under its hood only thuds, until the hood is lifted', () => {
    const { s, a } = two({ cover: 't.up' });
    cast(s);
    under(s, 12);
    s.step(20);
    expect(bellState(act(s, a), s.g)).toBe('hood');
    const ev = heard(s);
    strike(s);
    expect(ev.filter((e) => e.name === 'bell').map((e) => e.kind).sort()).toEqual(['hood', 'one']);
    expect(s.g.flag('rung')).toBe(false);
    s.g.setFlag('t.up');
    s.step(40);
    strike(s);
    expect(s.g.flag('rung')).toBe(true);
  });
  it('a hidden one is there only while Revelation shows it, and its set can wait for it', () => {
    const { s, a } = two({ hidden: true });
    expect(act(s, a).off).toBe(true);
    cast(s);
    under(s, 12);
    s.step(20);
    strike(s);
    expect(s.g.flag('rung')).toBe(false);
    cast(s, 'revelation');
    s.step(30);
    expect(act(s, a).off).toBe(false);
    strike(s);
    expect(s.g.flag('rung')).toBe(true);
  });
  it('stands in the way like any post; a hand in the air does not', () => {
    const m = openMap();
    put(m, 'bell', 10, 8, { set: 't.q' });
    const h = put(m, 'bell', 5, 8, { set: 't.h', look: 'hand' });
    const s = start(m, 10, 11);
    s.step(120, { x: 0, y: -1 });
    expect(s.g.p.y).toBeGreaterThan(8.5 * 16);
    s.place(5, 11);
    s.step(120, { x: 0, y: -1 });
    expect(s.g.p.y).toBeLessThan(8 * 16);
    expect(act(s, h).sprite).toBe('hand');
  });
  it('a painted line runs from each bell to what they open', () => {
    const m = openMap();
    put(m, 'bell', 5, 8, { set: 'rung' });
    put(m, 'bell', 12, 8, { set: 'rung' });
    put(m, 'door', 9, 4, { lock: 'cond', cond: 'rung' });
    const s = start(m, 9, 12);
    expect(s.g.lines.length).toBeGreaterThan(0);
    const cells = s.g.lines.flatMap((l) => l.cells);
    const near = (x: number, y: number): boolean => cells.some((c) => Math.abs(c.x - x) + Math.abs(c.y - y) <= 1);
    expect([near(5, 8), near(12, 8), near(9, 4)]).toEqual([true, true, true]);
  });
});
