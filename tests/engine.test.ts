// Core rules of the full game, tested on small synthetic maps so they do
// not depend on any authored content.

import { describe, expect, it } from 'vitest';
import { createEmptyMap, setTile, TERRAIN, type GameMap } from '../src/core/mapFormat';
import { isDungeonComplete, isFinaleUnlocked } from '../src/core/progression';
import { registerBoss } from '../src/game/bossapi';
import { evalCond } from '../src/game/cond';
import { DUNGEONS } from '../src/game/data';
import { loadSave, maxHp, newSave, SAVE_VERSION } from '../src/game/save';
import { openMap, sim, type Sim } from './helpers';

registerBoss('test_dummy', { name: 'Dummy', w: 14, h: 14, hp: 6 });

const ent = (m: GameMap, type: string, id: string, x: number, y: number, props: Record<string, string | number | boolean> = {}, w = 1, h = 1): void => {
  m.entities.push({ id, type, x, y, w, h, props });
};

/** A tiny world: a hub with eight sealed doors and eight one-room dungeons. */
function pairWorld(): Map<string, GameMap> {
  const maps = new Map<string, GameMap>();
  const hub = createEmptyMap('overworld', '', 20, 6, 't');
  ent(hub, 'spawn', 's', 1, 4);
  DUNGEONS.forEach((d, i) => {
    ent(hub, 'transition', `to_${d.id}`, 2 + i * 2, 1, { targetMap: `${d.id}_f1`, targetSpawn: 'entrance', cond: `tier:${d.tier},is:wand`, lockedText: 'Sealed.' });
    ent(hub, 'spawn', `from_${d.id}`, 2 + i * 2, 2);
    const m = createEmptyMap(`${d.id}_f1`, '', 10, 9, 't');
    m.kind = 'dungeon';
    m.properties.dungeon = d.id;
    ent(m, 'spawn', 'entrance', 5, 7);
    ent(m, 'transition', 'exit', 5, 8, { targetMap: 'overworld', targetSpawn: `from_${d.id}` });
    ent(m, 'chest', 'spell', 2, 4, { item: `spell:${d.spell}`, big: true });
    ent(m, 'boss', 'boss', 5, 2, { boss: 'test_dummy', dungeon: d.id, flag: `${d.id}.boss` });
    ent(m, 'relic', 'relic', 8, 2, { dungeon: d.id });
    maps.set(m.id, m);
  });
  maps.set('overworld', hub);
  return maps;
}

/** Walk onto a hub door. Returns true when it let the player through. */
function tryEnter(w: Sim, id: string): boolean {
  const i = DUNGEONS.findIndex((d) => d.id === id);
  w.place(2 + i * 2, 2);
  w.step(2);
  w.step(40, { x: 0, y: -1 });
  w.skipText();
  w.step(30);
  return w.g.map.id === `${id}_f1`;
}

function clearDungeon(w: Sim, id: string): void {
  const g = w.g;
  expect(tryEnter(w, id)).toBe(true);
  w.place(2, 5);
  w.step(4, { x: 0, y: -1 });
  w.press('interact');
  w.skipText();
  const boss = g.actor('boss')!;
  const relic = g.actor('relic')!;
  // The relic cannot be taken before the guardian falls.
  w.place(8, 2);
  w.step(5);
  expect(isDungeonComplete(g.save.progress, id)).toBe(false);
  w.place(5, 5);
  w.step(5);
  g.damage(boss, 99);
  w.skipText();
  expect(g.flag(`restored.${id}`)).toBe(false); // not before the stone is in the wand
  expect(relic.frame).toBeGreaterThanOrEqual(0);
  const n = g.relics;
  w.place(8, 2);
  w.step(5);
  w.skipText();
  if (n === 7) {
    // The last one stays where it is until they have been told, on the other side. He steps off, and touches it again.
    expect(isDungeonComplete(g.save.progress, id)).toBe(false);
    expect(g.flag('seen.last_bell')).toBe(true);
    for (let i = 0; i < 2; i++) {
      w.place(6, 3);
      w.step(5);
      w.place(8, 2);
      w.step(5);
      w.skipText();
    }
    expect(g.flag('bell.last')).toBe(true);
  }
  expect(isDungeonComplete(g.save.progress, id)).toBe(true);
  expect(g.flag(`restored.${id}`)).toBe(true);
  // Leave through the door.
  w.place(5, 7);
  w.step(2);
  w.step(40, { x: 0, y: 1 });
  w.skipText();
  w.step(30);
  w.skipText();
  expect(g.map.id).toBe('overworld');
}

describe('paired dungeon progression (all 16 orders)', () => {
  const tiers = [1, 2, 3, 4].map((t) => DUNGEONS.filter((d) => d.tier === t).map((d) => d.id));
  for (let mask = 0; mask < 16; mask++) {
    const order = tiers.flatMap((pair, t) => ((mask >> t) & 1 ? [pair[1]!, pair[0]!] : [pair[0]!, pair[1]!]));
    it(`order ${order.join(' ')}`, () => {
      const w = sim(pairWorld(), 'overworld', 's');
      const g = w.g;
      order.forEach((id, n) => {
        const tier = DUNGEONS.find((d) => d.id === id)!.tier;
        // Every dungeon of a later tier is sealed until BOTH of this tier are done.
        for (const later of DUNGEONS.filter((d) => d.tier > tier)) expect(tryEnter(w, later.id), `${later.id} before ${id}`).toBe(false);
        expect(isFinaleUnlocked(DUNGEONS, g.save.progress)).toBe(false);
        clearDungeon(w, id);
        expect(g.relics).toBe(n + 1);
        // Spells are exactly those of the dungeons cleared so far.
        expect([...g.save.progress.spells].sort()).toEqual(order.slice(0, n + 1).map((x) => DUNGEONS.find((d) => d.id === x)!.spell).sort());
        // After only one of a pair the next tier stays shut.
        if (n % 2 === 0) for (const next of DUNGEONS.filter((d) => d.tier === tier + 1)) expect(tryEnter(w, next.id)).toBe(false);
      });
      expect(isFinaleUnlocked(DUNGEONS, g.save.progress)).toBe(true);
      expect(g.cond('is:finale')).toBe(true);
      // Completed dungeons stay open and give nothing twice.
      const first = order[0]!;
      expect(tryEnter(w, first)).toBe(true);
      expect(g.actor('boss')).toBeUndefined();
      w.place(8, 2);
      w.step(10);
      expect(g.relics).toBe(8);
      expect(g.actor('spell')!.frame).toBe(1);
    });
  }

  it('the wand is needed before any seal answers', () => {
    const w = sim(pairWorld(), 'overworld', 's');
    w.g.setFlag('has_wand', false);
    expect(tryEnter(w, 'd01')).toBe(false);
  });
});

describe('saving', () => {
  it('round-trips through JSON and keeps everything', () => {
    const w = sim(pairWorld(), 'overworld', 's');
    clearDungeon(w, 'd02');
    w.g.grant('fragment');
    w.g.grant('crowns:25');
    w.g.grant('ring:tides');
    const text = JSON.stringify(w.g.snapshot());
    const w2 = sim(pairWorld(), 'overworld', 's');
    expect(w2.g.loadGame(text)).toBe(true);
    expect(w2.g.snapshot()).toEqual(JSON.parse(text));
    expect(w2.g.relics).toBe(1);
    expect(w2.g.flag('has_wand')).toBe(true);
  });

  it('rejects junk and other versions, repairs damaged fields', () => {
    expect(loadSave('not json')).toBeNull();
    expect(loadSave({})).toBeNull();
    expect(loadSave({ ...newSave('A', 'B', 'm', 's'), v: 999 })).toBeNull();
    expect(loadSave({ ...newSave('A', 'B', 'm', 's'), v: 1 })).toBeNull();
    const fixed = loadSave({ v: SAVE_VERSION, hero: 'A', map: 'm', hp: 500, crowns: -4, equipped: ['x', 'y', 'z'], rings: ['x'], fog: 'short', keys: { d01: 'two' } })!;
    expect(fixed.hp).toBe(maxHp(fixed));
    expect(fixed.crowns).toBe(0);
    expect(fixed.equipped).toEqual(['x']);
    expect(fixed.fog.length).toBe(48 * 36);
    expect(fixed.keys).toEqual({});
  });

  it('death keeps every item, key and flag', () => {
    const w = sim(pairWorld(), 'overworld', 's');
    const g = w.g;
    expect(tryEnter(w, 'd01')).toBe(true);
    g.grant('key');
    g.grant('crowns:40');
    g.grant('spell:flame');
    g.setFlag('d01.shortcut');
    w.skipText();
    g.p.grace = 0; // the moment of safety at the door has passed
    g.hurt(99, 0, 0);
    expect(g.mode).toBe('gameover');
    g.respawn();
    expect(g.mode).toBe('play');
    expect(g.save.hp).toBe(maxHp(g.save));
    expect(g.save.keys.d01).toBe(1);
    expect(g.save.crowns).toBe(40);
    expect(g.cond('spell:flame,d01.shortcut')).toBe(true);
    expect(g.map.id).toBe('d01_f1');
  });

  it('a flagged grant can never pay twice', () => {
    const w = sim(openMap());
    expect(w.g.grant('crowns:10', 'got.x')).not.toBeNull();
    expect(w.g.grant('crowns:10', 'got.x')).toBeNull();
    expect(w.g.save.crowns).toBe(10);
  });

  it('four fragments make a heart; hearts start at three', () => {
    const w = sim(openMap());
    expect(maxHp(w.g.save)).toBe(6);
    for (let i = 0; i < 3; i++) w.g.grant('fragment');
    expect(maxHp(w.g.save)).toBe(6);
    w.g.grant('fragment');
    expect(maxHp(w.g.save)).toBe(8);
  });
});

describe('conditions', () => {
  const ctx = { flag: (n: string) => n === 'a' || n === 'b', value: () => 3, has: (k: string, id: string) => k === 'spell' && id === 'flame', quest: () => 'start' };
  it.each([
    ['', true], ['a', true], ['flag:a,b', true], ['a,c', false], ['c|a', true], ['!c', true], ['!a', false], ['relics>=3', true], ['relics>=4', false],
    ['spell:flame', true], ['spell:frost', false], ['quest:q=start', true], ['quest:q=done', false], ['a,!c|c', true],
  ])('%s -> %s', (expr, want) => expect(evalCond(expr, ctx)).toBe(want));
});

describe('terrain and movement rules', () => {
  it('swims in deep water, is stopped by current, and frost makes it walkable', () => {
    const m = openMap(12, 6, 1, 2);
    for (let x = 4; x <= 5; x++) for (let y = 0; y < 6; y++) m.collision[y * 12 + x] = TERRAIN.deep;
    for (let y = 0; y < 6; y++) m.collision[y * 12 + 8] = TERRAIN.current;
    const w = sim(m);
    w.step(65, { x: 1, y: 0 });
    expect(w.g.p.swim).toBe(true);
    w.step(400, { x: 1, y: 0 });
    expect(w.g.p.x).toBeLessThan(8 * 16);
    expect(w.g.freeze(8, 2, 5)).toBe(true);
    w.step(120, { x: 1, y: 0 });
    expect(w.g.p.x).toBeGreaterThan(8 * 16);
  });

  it('a pit costs health and returns the player to safe ground', () => {
    const m = openMap(10, 5, 1, 2);
    m.collision[2 * 10 + 4] = TERRAIN.pit;
    const w = sim(m);
    const hp = w.g.save.hp;
    w.step(200, { x: 1, y: 0 });
    w.step(120);
    expect(w.g.save.hp).toBeLessThan(hp);
    expect(w.g.terrainAtPx(w.g.p.x + 5, w.g.p.y + 4)).toBe(TERRAIN.floor);
  });

  it('dodge has a cooldown and cannot cross walls', () => {
    const m = openMap(10, 5, 2, 2);
    setTile(m, 'objects', 4, 2, null);
    m.collision[2 * 10 + 4] = TERRAIN.solid;
    const w = sim(m);
    w.step(5, { x: 1, y: 0 });
    w.step(1, { x: 1, y: 0 }, ['dodge']);
    w.step(40, { x: 1, y: 0 });
    expect(w.g.p.x + 10).toBeLessThanOrEqual(4 * 16 + 0.001);
  });

  it('the dog follows outdoors and stays out of dungeons', () => {
    const w = sim(pairWorld(), 'overworld', 's');
    expect(w.g.dog).not.toBeNull();
    expect(tryEnter(w, 'd01')).toBe(true);
    expect(w.g.dog).toBeNull();
  });
});
