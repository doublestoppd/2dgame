// What the overworld does when it is touched: gates that go piece by piece,
// fast water that throws the hero back, treasures that help while they are
// carried, a dog who knows about hidden things, landmarks on the map.

import { describe, expect, it } from 'vitest';
import '../src/game/bosses';
import { createEmptyMap, setTile, TERRAIN, type GameMap, type MapEntity } from '../src/core/mapFormat';
import { ITEMS, RINGS } from '../src/game/data';
import { castSpell } from '../src/game/spells';
import { shippedMaps, sim, type Sim } from './helpers';

function field(...ents: Partial<MapEntity>[]): GameMap {
  const m = createEmptyMap('overworld', 'Test', 20, 18, 't');
  Object.assign(m.properties, { world: true, music: 'field', screens: '1111' });
  for (let y = 0; y < 18; y++) for (let x = 0; x < 20; x++) setTile(m, 'ground', x, y, 'grass');
  m.entities.push({ id: 's', type: 'spawn', x: 5, y: 4, w: 1, h: 1, props: {} });
  ents.forEach((e, i) => m.entities.push({ id: `e${i}`, type: 'spawn', x: 0, y: 0, w: 1, h: 1, props: {}, ...e }));
  return m;
}
const play = (m: GameMap): Sim => sim(m, 'overworld', 's');

describe('gates outdoors', () => {
  it('a burning wall is open at once, burns on for a while and leaves its mark for good', () => {
    const s = play(field({ id: 'wall', type: 'obstacle', x: 6, y: 3, w: 1, h: 3, props: { kind: 'roots', weak: 'flame' } }));
    s.g.grant('spell:flame');
    s.g.p.facing = 'right';
    castSpell(s.g, 'flame');
    s.step(20);
    expect(s.g.flag('gone.overworld.wall')).toBe(true);
    // One fire over the whole wall (it spreads tile by tile in the picture), and the scorched ground under it.
    const spent = s.g.actors.filter((a) => a.type === 'spent' && !a.remove);
    expect(spent.map((a) => [a.solid, a.h])).toEqual([[false, 48]]);
    const scorched = (): unknown[] => s.g.actors.filter((a) => a.sprite === 'gate:scorch' && !a.remove).map((a) => [a.solid, a.h]);
    expect(scorched()).toEqual([[false, 48]]);
    s.step(180);
    expect(s.g.actors.filter((a) => a.type === 'spent' && !a.remove)).toEqual([]);
    expect(scorched()).toEqual([[false, 48]]);
    s.g.enterMap('overworld', 's');
    s.step(2);
    expect(s.g.actors.some((a) => a.type === 'obstacle')).toBe(false);
    expect(s.g.actors.filter((a) => a.sprite === 'gate:scorch')).toHaveLength(1);
  });

  it('fast water throws a leaning hero back, vest or not', () => {
    const m = field();
    for (let y = 0; y < 9; y++) m.collision[y * 20 + 7] = TERRAIN.current;
    const s = play(m);
    s.g.setFlag('has_vest');
    let back = 0;
    let far = 0;
    for (let i = 0; i < 120; i++) {
      const x = s.g.p.x;
      s.step(1, { x: 1, y: 0 });
      if (s.g.script.active) s.skipText();
      far = Math.max(far, s.g.p.x);
      back = Math.max(back, x - s.g.p.x);
    }
    expect(back).toBeGreaterThan(0.5);
    expect(far).toBeLessThan(7 * 16);
    expect(s.g.flag('seen.fast_water')).toBe(true);
  });
});

describe('treasures', () => {
  it('help while they are carried, once each, on top of the rings that are worn', () => {
    const { g } = play(field());
    expect(g.ring('tides')).toBe(0);
    g.grant('item:seal_boots');
    expect(g.ring('tides')).toBe(ITEMS.seal_boots!.value);
    g.save.items.seal_boots = 3;
    expect(g.ring('tides')).toBe(ITEMS.seal_boots!.value);
    g.save.equipped = ['tides'];
    expect(g.ring('tides')).toBeCloseTo(ITEMS.seal_boots!.value! + RINGS.tides!.value);
  });

  it('each of the ten lies in exactly one chest of the shipped maps', () => {
    const names = Object.keys(ITEMS).filter((id) => ITEMS[id]!.effect);
    expect(names).toHaveLength(10);
    const chests = [...shippedMaps().values()].flatMap((m) => m.entities.filter((e) => e.type === 'chest').map((e) => String(e.props.item)));
    for (const id of names) expect(chests.filter((c) => c === `item:${id}`), id).toHaveLength(1);
  });
});

it('the dog wonders at a hidden thing until it is seen or taken', () => {
  const s = play(field({ id: 'unseen', type: 'pickup', x: 7, y: 4, props: { item: 'crowns:5', hidden: true } }));
  let barks = 0;
  const listen = (n: number): void => { for (let i = 0; i < n; i++) { s.step(1); barks += s.g.fx.some((f) => f.kind === 'text' && f.text === '?') ? 1 : 0; } };
  listen(60);
  expect(barks).toBeGreaterThan(0);
  s.g.setFlag('got.overworld.unseen');
  s.step(120);
  barks = 0;
  listen(400);
  expect(barks).toBe(0);
});

it('the great landmarks are on the map, each with a sign of its own', () => {
  const pois = shippedMaps().get('overworld')!.entities.filter((e) => e.type === 'poi' && e.props.icon === 'landmark' && e.props.mark);
  expect(pois.length).toBeGreaterThanOrEqual(16);
  expect(new Set(pois.map((e) => e.props.name)).size).toBe(pois.length);
  // (Nor the name of anything else on it.)
  const rest = shippedMaps().get('overworld')!.entities.filter((e) => e.type === 'poi' && !pois.includes(e)).map((e) => String(e.props.name));
  for (const p of pois) expect(rest).not.toContain(String(p.props.name).replace(/^The /, ''));
});
