// Bells: one strike is one bell, whoever strikes. Two at once need his echo.

import { describe, expect, it } from 'vitest';
import { bellState, HUM, TOGETHER } from '../src/game/bells';
import { act, cast, heard, put, start, stop } from './echo_kit';
import { DOOR_LIT, hauling, lookOf } from '../src/game/looks';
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

describe('a bell by itself', () => {
  const one = (props: Record<string, string | number | boolean>): { s: Sim; id: string } => {
    const m = openMap();
    const id = put(m, 'bell', 5, 8, props);
    const s = start(m, 5, 9);
    s.g.p.facing = 'up';
    return { s, id };
  };
  const count = (s: Sim, frames: number, what: string): number => {
    let n = 0;
    for (let i = 0; i < frames; i++) { s.g.sfx.length = 0; s.step(1); n += s.g.sfx.filter((x) => x === what).length; }
    return n;
  };
  it('opens at one ring, and a hand on it does as well as the wand', () => {
    for (const how of ['melee', 'interact'] as const) {
      const { s, id } = one({ look: 'post', flag: 'open' });
      expect(act(s, id).sprite).toBe('post_bell');
      if (how === 'melee') strike(s);
      else s.press('interact');
      expect(s.g.flag('open'), how).toBe(true);
      expect(bellState(act(s, id), s.g)).toBe('ring');
    }
    // (An only bell with the name of a set is by itself as well.)
    const { s } = one({ set: 'rung' });
    strike(s);
    expect(s.g.flag('rung')).toBe(true);
  });
  it('two of a set are still not to be rung by hand', () => {
    const { s } = two();
    s.press('interact');
    s.step(5);
    expect(s.g.flag('rung')).toBe(false);
  });
  it('is answered after a while, as often as it says, and only then is it heard', () => {
    const { s } = one({ look: 'wall', answer: 'bell_far', after: 3, strokes: 3, heard: 'told' });
    s.press('interact');
    expect(count(s, 170, 'bell_far')).toBe(0);
    s.step(1);
    expect(s.g.flag('told')).toBe(false);
    // (Rung again meanwhile: the answer stays the one answer.)
    s.press('interact');
    expect(count(s, 260, 'bell_far')).toBe(3);
    expect(s.g.flag('told')).toBe(true);
    // Later it rings and is answered again; nothing more comes of it.
    s.press('interact');
    expect(count(s, 420, 'bell_far')).toBe(3);
  });
  it('is only a bell before its time: it rings, and nobody answers', () => {
    const { s } = one({ look: 'wall', flag: 'open', answer: 'bell_far', after: 1, strokes: 3, answerIf: 'someone', heard: 'told', when: 'time' });
    s.press('interact');
    expect(count(s, 420, 'bell_far')).toBe(0);
    expect([s.g.flag('open'), s.g.flag('told')]).toEqual([false, false]);
    s.g.setFlag('someone');
    s.press('interact');
    expect(count(s, 420, 'bell_far')).toBe(3);
    expect([s.g.flag('open'), s.g.flag('told')]).toEqual([false, false]);
    s.g.setFlag('time');
    s.press('interact');
    s.step(420);
    expect([s.g.flag('open'), s.g.flag('told')]).toEqual([true, true]);
  });
  it('rings in a scene, is answered while they talk, and swings by itself without a sound', () => {
    const { s, id } = one({ look: 'wall', answer: 'bell_far', after: 1, strokes: 1, heard: 'told' });
    s.g.run([['bell', id, 'swing'], ['wait', 0.5]]);
    s.g.sfx.length = 0;
    s.step(2);
    expect(bellState(act(s, id), s.g)).toBe('ring');
    expect(s.g.sfx.filter((x) => x.startsWith('bell'))).toEqual([]);
    s.step(120);
    s.g.run([['bell', id, 'ring'], ['say', 'Finn', 'Listen.']]);
    expect(count(s, 90, 'bell_far')).toBe(1);
    expect(s.g.script.active, 'he is still talking').toBe(true);
    s.step(60);
    expect(s.g.flag('told')).toBe(true);
  });
  it('pulls up the bar of its door: the chain runs, the bar goes up step by step, and nothing is painted on the floor', () => {
    const m = openMap();
    const id = put(m, 'bell', 5, 8, { look: 'post', flag: 'open' });
    const door = put(m, 'door', 9, 6, { lock: 'cond', cond: 'open', look: 'bar' });
    const s = start(m, 5, 9);
    s.g.p.facing = 'up';
    s.step(20);
    const look = (): [string, number] => { const l = lookOf(act(s, door), s.g)!; return [l.id, l.frame]; };
    expect(look()).toEqual(['door:cond:bar', 0]);
    expect(lookOf(act(s, id), s.g)).toMatchObject({ id: 'post_bell', dy: -16 });
    const line = s.g.lines.find((w) => w.coil.id === id)!;
    expect(line.ends.map((e) => e.id)).toEqual([door]);
    expect(line.cells.every((c) => c.over), 'not painted').toBe(true);
    s.press('interact');
    expect(hauling(s.g)).toBe(true);
    const seen = [look()[1]];
    for (let i = 0; i < 60 * (DOOR_LIT + 1); i++) { s.step(1); if (look()[1] !== seen[seen.length - 1]) seen.push(look()[1]); }
    expect(seen).toEqual([0, 2, 3, 4, 1]);
    expect(hauling(s.g)).toBe(false);
  });
});
