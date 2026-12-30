// The gifts of Blink and Echo put a hero of their own into the room: he must never stand in a wall, a pit or outside the
// picture there; and what is heard has to fall on what is seen.

import { describe, expect, it } from 'vitest';
import { PLAYER, TILE, VIEW_H, VIEW_W } from '../src/core/config';
import { TERRAIN } from '../src/core/mapFormat';
import '../src/game/bosses';
import type { Game } from '../src/game/game';
import { GIFTS } from '../src/game/tabletgift';
import { leapTo } from '../src/platform/fx/tablet/blink';
import { choir } from '../src/platform/fx/tablet/echo';
import { shippedMaps, sim, tabletSpot } from './helpers';

const MAPS = shippedMaps();
/** In the room of the tablet, where the gift puts him; and his feet. */
function stand(map: string): { g: Game; hero: { x: number; y: number } } {
  const w = sim(MAPS, map, MAPS.get(map)!.entities.find((e) => e.type === 'spawn')!.id);
  w.skipText();
  const [x, y] = tabletSpot(w.g);
  w.place(x, y + 1);
  w.g.p.inv = 1e6;
  w.step(8);
  w.place(x, y + 1);
  w.g.snapCamera();
  const e = w.g.map.entities.find((o) => o.type === 'tablet')!;
  expect(w.g.p.x + PLAYER.hitboxW / 2).toBe((e.x + e.w / 2) * TILE);
  return { g: w.g, hero: { x: w.g.p.x + 5, y: w.g.p.y + 8 } };
}
function free(g: Game, p: { x: number; y: number }, what: string): void {
  const t = g.terrainAtPx(p.x, p.y - 2);
  expect([TERRAIN.solid, TERRAIN.pit, TERRAIN.lava, TERRAIN.deep].includes(t as never), `${what}: terrain ${t}`).toBe(false);
  expect(p.x - 8 >= g.cam.x && p.x + 8 <= g.cam.x + VIEW_W && p.y - 16 >= g.cam.y && p.y <= g.cam.y + VIEW_H, `${what}: in the picture`).toBe(true);
}

describe('the gift of Blink', () => {
  it('every leap ends on free floor of the Knight\'s Hall, inside the picture, and the last one at home', () => {
    const { g, hero } = stand('d07_f2');
    for (let n = 0; n < 4; n++) free(g, leapTo(hero, n), `leap ${n}`);
    expect(leapTo(hero, 4)).toEqual(hero);
  });
  it('each leap has its own sound at its very moment, and comes sooner than the one before', () => {
    const m = GIFTS.blink.marks!, at = [0, 1, 2, 3, 4].map((n) => m[`leap${n}`]!);
    for (const t of at) expect(GIFTS.blink.sounds.filter(([s, id]) => s === t && id.startsWith('gift_blink')).length).toBe(1);
    const gaps = at.slice(1).map((t, i) => t - at[i]!);
    for (let i = 1; i < gaps.length; i++) expect(gaps[i]!).toBeLessThan(gaps[i - 1]!);
    expect(at[4]!).toBeLessThan(GIFTS.blink.fold);
  });
});

describe('the gift of Echo', () => {
  it('all fourteen of the row stand on free floor of the Choir Hall, inside the picture', () => {
    const { g, hero } = stand('d08_f1');
    const all = choir(hero);
    expect(all.length).toBe(14);
    all.forEach((p, i) => free(g, p, `place ${i}`));
  });
  it('call and answer: he is heard when he lifts the wand, both times', () => {
    const { marks, sounds } = GIFTS.echo;
    for (const [mark, id] of [['call', 'gift_echo_call'], ['spread', 'gift_echo_spread'], ['again', 'gift_echo_again']] as const) expect(sounds).toContainEqual([marks![mark], id]);
    expect(marks!.lower!).toBeGreaterThan(marks!.call!);
    expect(marks!.again!).toBeGreaterThan(marks!.lower!);
  });
});
