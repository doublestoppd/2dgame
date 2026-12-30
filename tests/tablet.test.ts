// The ancient tablets of the eight miniboss rooms: asleep, charging, charged, the gift, spent; saving and loading in every
// one of them; leaving, dying and being cut off in the middle; and that no other thing in the game gives a dungeon's spell.

import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { PLAYER, TILE, VIEW_H, VIEW_W } from '../src/core/config';
import { InputTracker } from '../src/core/input';
import { TERRAIN, type MapEntity } from '../src/core/mapFormat';
import '../src/game/bosses';
import { BEHAVIORS } from '../src/game/behaviors';
import { bossSpots, completeDungeon, giveAllSpells, gotoBoss } from '../src/game/debug';
import { DUNGEONS } from '../src/game/data';
import { Game } from '../src/game/game';
import { goalSpot, mainGoal } from '../src/game/goals';
import { filled, footAt, inPicture, signAt, tabletOf, wayAt } from '../src/game/tablet';
import { GIFTS, type GiftId } from '../src/game/tabletgift';
import type { Actor } from '../src/game/types';
import { hintFor } from '../src/game/ui';
import { resolveSfxId, FALLBACK_SFX } from '../src/platform/audio/songs';
import { findPath, shippedMaps, sim, tabletSpot, takeTablet, type Sim } from './helpers';

const MAPS = shippedMaps();
interface Spot { d: string; spell: GiftId; map: string; e: MapEntity; boss: MapEntity; room: MapEntity }
const inside = (r: MapEntity, e: { x: number; y: number }): boolean => e.x >= r.x && e.y >= r.y && e.x < r.x + r.w && e.y < r.y + r.h;
const ALL: Spot[] = [...MAPS.values()].flatMap((m) => m.entities.filter((e) => e.type === 'tablet').map((e) => ({
  d: String(m.properties.dungeon), spell: String(e.props.spell) as GiftId, map: m.id, e,
  boss: m.entities.find((o) => o.id === e.props.boss)!, room: m.entities.find((r) => r.type === 'room' && inside(r, e))!,
}))).sort((a, b) => a.d.localeCompare(b.d));
const CASES = ALL.map((s) => [s.d, s] as const);

/** In the room of the miniboss, everything of the tiers before it earned, the shutters down. */
function enter(s: Spot): { w: Sim; g: Game; a: Actor; boss: Actor } {
  const w = sim(MAPS, s.map, MAPS.get(s.map)!.entities.find((e) => e.type === 'spawn')!.id);
  const { g } = w;
  const def = DUNGEONS.find((d) => d.id === s.d)!;
  for (const d of DUNGEONS) if (d.tier < def.tier) completeDungeon(g, d.id);
  w.skipText();
  const [x, y] = tabletSpot(g);
  w.place(x, y + 1);
  g.p.inv = 1e6;
  w.step(8);
  const boss = g.actor(s.boss.id)!;
  boss.x = Math.max(boss.x, 0);
  return { w, g, a: g.actor('tablet')!, boss };
}
/** It falls, all at once. */
function fell(w: Sim, g: Game, boss: Actor): void {
  g.kill(boss);
  for (let i = 0; i < 600 && !(boss.dead && g.flags.has(String(boss.props.flag))); i++) w.step(1);
  expect(g.flags.has(String(boss.props.flag))).toBe(true);
  // (The Faceless Keeper leaves crowns behind; they fly to the purse, without a card.)
  expect(g.script.dialog).toBeNull();
}
const until = (w: Sim, ok: () => boolean, what: string, max = 60 * 14): void => {
  for (let i = 0; i < max && !ok(); i++) w.step(1);
  expect(ok(), what).toBe(true);
};
const spells = (g: Game): string[] => [...g.save.progress.spells];
/** The same game from its save, as after closing the page. */
function reload(g: Game): Sim {
  const json = JSON.stringify(g.snapshot());
  const h = new Game(MAPS, { startMap: 'overworld', startSpawn: 'start', playtest: false });
  h.loadGame(JSON.parse(json));
  h.ui.open('none');
  h.mode = 'play';
  const input = new InputTracker();
  const s: Sim = {
    g: h, input,
    step(n = 1, move = { x: 0, y: 0 }, held = []) { for (let i = 0; i < n; i++) { input.update({ move, held: new Set(held) }); h.update(1 / 60, input); } },
    press(a) { s.step(1, { x: 0, y: 0 }, [a]); s.step(1); },
    place(tx, ty) { h.p.x = tx * TILE + (TILE - PLAYER.hitboxW) / 2; h.p.y = ty * TILE + TILE - PLAYER.hitboxH; },
    skipText(max = 400) { for (let i = 0; i < max && (h.script.active || h.fade); i++) { s.press('interact'); s.step(4); } },
  };
  h.p.inv = 1e6;
  s.step(2);
  return s;
}
/** From wherever a save put him, before the tablet. */
function back(s: Spot, w: Sim): Actor {
  if (w.g.map.id !== s.map) w.g.enterMap(s.map, MAPS.get(s.map)!.entities.find((e) => e.type === 'spawn')!.id);
  w.skipText();
  const [x, y] = tabletSpot(w.g);
  w.place(x, y);
  w.step(30);
  w.g.p.facing = 'up';
  return w.g.actor('tablet')!;
}

describe('where they stand', () => {
  it('d01: the wall behind the stone hides nobody from the Warden', () => {
    // (It walks straight at him, and stood still under that wall for ever.)
    const s = ALL.find((q) => q.d === 'd01')!;
    for (const [x, y] of [[5, 8], [5, 9], [6, 8], [8, 8], [7, 4], [8, 1], [6, 12], [8, 12]] as const) {
      const { w, g } = enter(s);
      w.place(s.room.x + x, s.room.y + y);
      const px = g.p.x, py = g.p.y;
      let hurt = 0;
      g.p.inv = 0;
      for (let i = 0; i < 1800; i++) {
        w.step(1);
        if (g.save.hp < 6) hurt++;
        g.save.hp = 6;
        g.p.x = px;
        g.p.y = py;
        g.p.kx = g.p.ky = 0;
      }
      expect(hurt, `${x},${y}`).toBeGreaterThan(5);
    }
  });

  it('one in each of the eight dungeons, in the room of its miniboss, with the spell of that dungeon', () => {
    expect(ALL.map((s) => [s.d, s.spell])).toEqual(DUNGEONS.map((d) => [d.id, d.spell]));
    for (const s of ALL) {
      expect(s.boss?.type, s.d).toBe('boss');
      expect(String(s.boss.props.dungeon ?? ''), s.d).toBe('');
      expect(s.e.props.flag, s.d).toBe(s.boss.props.flag);
      expect(inside(s.room, s.boss), s.d).toBe(true);
    }
  });

  it('nothing else gives a spell: no chest, no find, no creature, no script', () => {
    for (const m of MAPS.values()) for (const e of m.entities) for (const k of ['item', 'drop', 'reward']) expect(String(e.props[k] ?? ''), `${m.id}/${e.id}`).not.toMatch(/^spell:/);
    const dir = resolve(import.meta.dirname, '../src/content/scripts');
    expect(existsSync(dir)).toBe(true);
    const all = import.meta.glob('../src/content/scripts/*.json', { eager: true, query: '?raw', import: 'default' });
    expect(Object.keys(all).length).toBeGreaterThan(20);
    for (const [f, text] of Object.entries(all)) expect(String(text), f).not.toMatch(/"spell:[a-z]+"/);
  });

  it('against a wall, with free floor before it, and no nook beside it to hide in', () => {
    for (const s of ALL) {
      const m = MAPS.get(s.map)!;
      const at = (x: number, y: number): number => m.collision[y * m.width + x]!;
      for (let x = s.e.x; x < s.e.x + 3; x++) {
        expect(at(x, s.e.y - 1), `${s.d}: the wall behind`).toBe(TERRAIN.solid);
        for (const y of [s.e.y + 2, s.e.y + 3]) expect(at(x, y), `${s.d}: floor before it ${x},${y}`).toBe(TERRAIN.floor);
      }
      // A cell beside it is wall, or belongs to a gap at least two wide: nobody stands in a slot where only one thing can reach him.
      for (const [x, step] of [[s.e.x - 1, -1], [s.e.x + 3, 1]] as const) for (let y = s.e.y; y < s.e.y + 2; y++) {
        if (at(x, y) === TERRAIN.solid) continue;
        expect(at(x + step, y), `${s.d}: a nook at ${x},${y}`).not.toBe(TERRAIN.solid);
      }
      // No door opens beside or onto it.
      for (const d of m.entities) if (d.type === 'door' || d.type === 'transition') expect(d.x >= s.e.x && d.x <= s.e.x + 2 && d.y >= s.e.y - 1 && d.y <= s.e.y + 2, `${s.d}: ${d.id}`).toBe(false);
    }
  });

  it.each(CASES)('%s: all of the sign is in the picture from his first step into the room, by every door', (_, s) => {
    const { w, g, a } = enter(s);
    // Every gap in the wall round the room, but for the doors that only open when the miniboss is down.
    const m = MAPS.get(s.map)!, r = s.room, gaps: { id: string; x: number; y: number }[] = [];
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
      if ((x > r.x && y > r.y && x < r.x + r.w - 1 && y < r.y + r.h - 1) || m.collision[y * m.width + x] === TERRAIN.solid) continue;
      if (m.entities.some((e) => e.type === 'door' && e.x === x && e.y === y && e.props.cond === s.e.props.flag)) continue;
      gaps.push({ id: `${s.d} ${x},${y}`, x, y });
    }
    expect(gaps.length).toBeGreaterThan(0);
    for (const door of gaps) {
      const [dx, dy] = door.x === s.room.x ? [1, 0] : door.x === s.room.x + s.room.w - 1 ? [-1, 0] : door.y === s.room.y ? [0, 1] : [0, -1];
      w.place(door.x + dx!, door.y + dy!);
      g.snapCamera();
      const q = signAt(a);
      expect(q.x - 12 >= g.cam.x && q.x + 12 <= g.cam.x + VIEW_W, `${door.id}: ${q.x - g.cam.x}`).toBe(true);
      expect(q.y - 10 >= g.cam.y && q.y + 10 <= g.cam.y + VIEW_H, `${door.id}: ${q.y - g.cam.y}`).toBe(true);
    }
  });
});

describe.each(CASES)('%s: from the fight to the spell', (_, s) => {
  let w: Sim, g: Game, a: Actor, boss: Actor;
  beforeEach(() => {
    ({ w, g, a, boss } = enter(s));
  });

  it('asleep: dark, solid, dull to the touch, without a word', () => {
    expect(a.state).toBe('asleep');
    expect(a.solid).toBe(true);
    expect(filled(a, g)).toBe(0);
    const [x, y] = tabletSpot(g);
    w.place(x, y);
    g.p.facing = 'up';
    expect(g.facingActor()).toBe(a);
    const heard: string[] = [];
    BEHAVIORS.tablet!.interact!(a, g);
    heard.push(...g.sfx);
    expect(heard).toContain('tablet_dull');
    expect(g.script.active).toBe(false);
    expect(g.script.dialog).toBeNull();
    expect(spells(g)).not.toContain(s.spell);
  });

  it('the light leaves the body, runs over the floor to the foot of the stone and climbs; the doors are open; he is free to move', () => {
    const from = { x: boss.x + boss.w / 2, y: boss.y + boss.h / 2 };
    fell(w, g, boss);
    expect(spells(g)).not.toContain(s.spell);
    until(w, () => a.state === 'charging', 'the light sets out');
    const start = wayAt(a, 0), end = wayAt(a, 1), foot = footAt(a);
    expect(Math.hypot(start.x - from.x, start.y - from.y)).toBeLessThan(40);
    expect(Math.hypot(end.x - foot.x, end.y - foot.y)).toBeLessThan(5);
    let last = 0, free = 0;
    const x0 = g.p.x;
    for (let i = 0; i < 60 * 8 && a.state === 'charging'; i++) {
      w.step(1, { x: i % 60 < 30 ? 1 : -1, y: 0 });
      if (Math.abs(g.p.x - x0) > 6) free++;
      expect(filled(a, g)).toBeGreaterThanOrEqual(last);
      last = filled(a, g);
    }
    expect(a.state).toBe('charged');
    expect(free, 'he walks while it charges').toBeGreaterThan(10);
    expect(spells(g), 'the light alone gives nothing').not.toContain(s.spell);
    // It waits, for as long as he likes.
    w.step(60 * 20);
    expect(a.state).toBe('charged');
    // Every shutter of the room is up again, and he can walk to the stone.
    for (const d of g.actors.filter((o) => o.type === 'door' && o.props.lock === 'shutter' && o.room === a.room)) expect(d.solid, d.id).toBe(false);
    expect(findPath(g, tabletSpot(g))).not.toBeNull();
  });

  it('he is never held for more than two seconds while it charges, wherever he stands; where he sees it, not at all', () => {
    const [bx, by] = [boss.x + boss.w / 2, boss.y + boss.h / 2], r = s.room;
    const cells: [number, number][] = [];
    for (let y = r.y + 1; y < r.y + r.h - 1; y += 3) for (let x = r.x + 1; x < r.x + r.w - 1; x += 4) if (g.terrain(x, y) === TERRAIN.floor && !g.blocked(x * TILE + 3, y * TILE + 7, PLAYER.hitboxW, PLAYER.hitboxH, 'dodge') && Math.hypot(x * TILE - bx, y * TILE - by) > 20) cells.push([x, y]);
    expect(cells.length).toBeGreaterThan(3);
    for (const [x, y] of cells) {
      const o = enter(s);
      o.w.place(x, y);
      o.w.step(3);
      g = o.g;
      g.kill(o.boss);
      let held = 0, out = 0;
      for (let i = 0; i < 60 * 12 && o.a.state !== 'charged'; i++) {
        o.w.step(1);
        if (g.script.active) held++;
        if (!inPicture(o.a, g)) out++;
      }
      expect(o.a.state, `${x},${y}`).toBe('charged');
      expect(held, `${x},${y}`).toBeLessThanOrEqual(out === 0 ? 0 : 120);
      expect(g.script.active).toBe(false);
      expect(g.script.camTarget).toBeNull();
    }
  });

  it('whoever strikes the last blow from a doorway and walks on is not held in the next room', () => {
    const m = MAPS.get(s.map)!, r = s.room;
    let out = 0;
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
      if ((x > r.x && y > r.y && x < r.x + r.w - 1 && y < r.y + r.h - 1) || m.collision[y * m.width + x] === TERRAIN.solid) continue;
      const [dx, dy] = x === r.x ? [-1, 0] : x === r.x + r.w - 1 ? [1, 0] : y === r.y ? [0, -1] : [0, 1];
      const o = enter(s), q = o.g;
      // (Its door stands open: he has come in by it.)
      for (const e of m.entities) if (e.type === 'door' && Math.abs(e.x - x) + Math.abs(e.y - y) < 2 && e.props.lock !== 'boss') q.setFlag(`open.${s.map}.${e.id}`);
      o.w.place(x - dx!, y - dy!);
      o.w.step(2);
      q.kill(o.boss);
      let gone = false;
      for (let i = 0; i < 60 * 9 && o.a.state !== 'charged'; i++) {
        o.w.step(1, { x: gone ? 0 : dx!, y: gone ? 0 : dy! });
        if (q.room?.id === r.id) continue;
        gone = true;
        expect(q.script.active, `${x},${y}`).toBe(false);
      }
      if (!gone) continue;
      out++;
      expect(o.a.state, `${x},${y}`).toBe('charged');
      expect(spells(q)).not.toContain(s.spell);
    }
    expect(out).toBeGreaterThan(0);
  });

  it('after the gift the old goal is not told again as if it were new', () => {
    fell(w, g, boss);
    until(w, () => a.state === 'charged' && !g.script.active, 'charged');
    w.step(60);
    takeTablet(w, s.spell);
    let said = '';
    for (let i = 0; i < 180; i++) { w.step(1); said += g.goals.note; }
    expect(said).toBe('');
    expect(mainGoal(g).id).toBe(s.d);
  });

  it('the gift: 3 to 5 seconds, nothing can hurt him, the spell at its end; then the stone is spent for good', () => {
    fell(w, g, boss);
    until(w, () => a.state === 'charged' && !g.script.active, 'charged');
    const [x, y] = tabletSpot(g);
    w.place(x, y);
    w.step(10);
    g.p.facing = 'up';
    g.p.inv = 0;
    const hp = (g.save.hp = 4);
    w.press('interact');
    until(w, () => a.state === 'gift', 'it answers', 120);
    let t = 0;
    while (a.state === 'gift' && t < 60 * 8) {
      expect(spells(g)).not.toContain(s.spell);
      g.hurt(1, a.x, a.y);
      w.step(1);
      t++;
    }
    expect(t / 60).toBeGreaterThan(3);
    expect(t / 60).toBeLessThan(5);
    expect(g.save.hp).toBe(hp);
    expect(a.state).toBe('spent');
    expect(g.save.progress.spells.filter((o) => o === s.spell).length).toBe(1);
    expect(g.save.spell).toBe(s.spell);
    w.skipText(4000);
    // Once more: only stone.
    w.place(x, y);
    w.step(30);
    g.p.facing = 'up';
    w.press('interact');
    w.step(20);
    expect(g.script.active).toBe(false);
    expect(g.save.progress.spells.filter((o) => o === s.spell).length).toBe(1);
  });

  it('skipped by the usual means it gives the spell all the same', () => {
    fell(w, g, boss);
    until(w, () => a.state === 'charged' && !g.script.active, 'charged');
    const [x, y] = tabletSpot(g);
    w.place(x, y);
    w.step(10);
    g.p.facing = 'up';
    w.press('interact');
    until(w, () => a.state === 'gift', 'it answers', 120);
    w.step(20);
    w.press('pause');
    w.step(4);
    w.press('pause');
    until(w, () => a.state === 'spent', 'skipped', 60);
    expect(spells(g)).toContain(s.spell);
    w.skipText(4000);
    expect(g.script.active).toBe(false);
  });

  it('cut off in the middle it has given nothing, and still waits', () => {
    fell(w, g, boss);
    until(w, () => a.state === 'charged' && !g.script.active, 'charged');
    const [x, y] = tabletSpot(g);
    w.place(x, y);
    w.step(10);
    g.p.facing = 'up';
    w.press('interact');
    until(w, () => a.state === 'gift', 'it answers', 120);
    w.step(100);
    g.script.abort(g);
    w.step(3);
    expect(a.state).toBe('charged');
    expect(spells(g)).not.toContain(s.spell);
    takeTablet(w, s.spell);
  });

  it('saved and loaded in every state: asleep, charging, charged, in the gift, spent', () => {
    // asleep
    let v = reload(g);
    expect(back(s, v).state).toBe('asleep');
    // the very moment it fell, and while the light is on its way
    fell(w, g, boss);
    for (const state of ['asleep', 'charging'] as const) {
      until(w, () => a.state === state || a.state === 'charged', state);
      expect(a.state).toBe(state);
      v = reload(g);
      expect(back(s, v).state).toBe('charged');
      expect(spells(v.g)).not.toContain(s.spell);
    }
    until(w, () => a.state === 'charged' && !g.script.active, 'charged');
    v = reload(g);
    expect(back(s, v).state).toBe('charged');
    // from that save it still gives the spell, and that is saved as well
    v.g.saveDirty = false;
    takeTablet(v, s.spell);
    expect(v.g.saveDirty, 'saved by itself').toBe(true);
    const end = reload(v.g);
    expect(back(s, end).state).toBe('spent');
    expect(spells(end.g)).toContain(s.spell);
    // in the middle of the gift
    const [x, y] = tabletSpot(g);
    w.place(x, y);
    w.step(10);
    g.p.facing = 'up';
    w.press('interact');
    until(w, () => a.state === 'gift', 'it answers', 120);
    w.step(90);
    v = reload(g);
    expect(back(s, v).state).toBe('charged');
    takeTablet(v, s.spell);
  });

  it('leaving the room, leaving the dungeon and dying: it waits, and nothing locks him out', () => {
    fell(w, g, boss);
    until(w, () => a.state === 'charging', 'the light sets out');
    // Out in the middle of it.
    g.enterMap('overworld', `from_${s.d}`);
    w.skipText(4000);
    w.step(30);
    g.enterMap(s.map, MAPS.get(s.map)!.entities.find((e) => e.type === 'spawn')!.id);
    w.step(5);
    expect(g.actor('tablet')!.state).toBe('charged');
    // He falls, and comes back.
    g.respawn();
    w.step(60);
    w.skipText(4000);
    const b = back(s, w);
    expect(b.state).toBe('charged');
    expect(findPath(g, tabletSpot(g))).not.toBeNull();
    takeTablet(w, s.spell);
  });

  it('goal, hint and map know that the spell still waits', () => {
    expect(tabletOf(g, s.d)).toMatchObject({ state: 'asleep', spell: s.spell, map: s.map, room: s.room.id });
    fell(w, g, boss);
    until(w, () => a.state === 'charged' && !g.script.active, 'charged');
    expect(tabletOf(g, s.d)!.state).toBe('waiting');
    expect(mainGoal(g).id).toBe(`touch.${s.d}`);
    expect(hintFor(g)![1]).toBe('Touch the tablet.');
    // Somewhere else in the same dungeon: sent back, by the name of the room.
    const other = g.rooms.find((r) => r.id !== s.room.id)!;
    g.room = other;
    expect(mainGoal(g).id).toBe(`tablet.${s.d}`);
    expect(mainGoal(g).title).toBe('Go back to the glowing tablet');
    const [nudge, plain] = hintFor(g)!;
    expect(nudge).not.toMatch(new RegExp(s.spell, 'i'));
    expect(plain).toContain(String(s.room.props.name).replace(/^The /, ''));
    g.room = g.rooms.find((r) => r.id === s.room.id)!;
    takeTablet(w, s.spell);
    expect(tabletOf(g, s.d)!.state).toBe('spent');
    expect(mainGoal(g).id).toBe(s.d);
    expect(goalSpot(g)).not.toBeNull();
  });
});

describe('the Debug menu', () => {
  it('spells given there leave the tablets spent', () => {
    const w = sim(MAPS, 'd02_f1', 'entrance');
    expect(w.g.actor('tablet')!.state).toBe('asleep');
    giveAllSpells(w.g);
    w.step(2);
    expect(w.g.actor('tablet')!.state).toBe('spent');
    for (const s of ALL) expect(tabletOf(w.g, s.d)!.state).toBe('spent');
  });

  it('a miniboss fought once more puts its spell back into the stone, and only that one', () => {
    const w = sim(MAPS, 'd02_f1', 'entrance');
    const { g } = w;
    giveAllSpells(g);
    for (const s of ALL) {
      const spot = bossSpots(g).find((b) => b.dungeon === s.d && b.kind === 'miniboss')!;
      expect(gotoBoss(g, spot), s.d).toBe(true);
      w.step(3);
      expect(g.actor('tablet')!.state, s.d).toBe('asleep');
      expect(spells(g).sort(), s.d).toEqual(DUNGEONS.map((d) => d.spell).filter((o) => o !== s.spell).sort());
      expect(g.save.spell).not.toBe(s.spell);
      g.p.inv = 1e6;
      const b = g.actor(s.boss.id)!;
      w.step(20);
      fell(w, g, b);
      w.skipText();
      takeTablet(w, s.spell);
    }
  });
});

describe('the gifts', () => {
  it('each has a table of times in order, no longer than five seconds, and sounds that exist', () => {
    for (const s of ALL) {
      const t = GIFTS[s.spell];
      expect([t.out, t.show, t.fold, t.into, t.end], s.spell).toEqual([t.out, t.show, t.fold, t.into, t.end].sort((x, y) => x - y));
      expect(t.end).toBeGreaterThanOrEqual(3);
      expect(t.end).toBeLessThanOrEqual(5);
      expect(t.sounds.length).toBeGreaterThan(2);
      for (const [at, id] of [...t.sounds, [0, `tablet_wake_${s.spell}`] as const]) {
        expect(at).toBeLessThanOrEqual(t.end);
        expect(resolveSfxId(id), id).not.toBe(FALLBACK_SFX);
      }
    }
  });

  it('every spell has its two files, and all of them a scene of their own', () => {
    const file = (f: string): string => readFileSync(resolve(import.meta.dirname, '../src', f), 'utf8');
    const index = file('platform/fx/tablet/index.ts');
    for (const { spell } of ALL) {
      expect(index, spell).toContain(`'./${spell}'`);
      expect(file(`platform/fx/tablet/${spell}.ts`), spell).toContain(`cinematic('${spell}'`);
      for (const id of Object.keys(GIFTS[spell].voices)) expect(id.startsWith(`gift_${spell}`), id).toBe(true);
      // The words of `s.at(...)`, and nothing before the touch or after the end.
      for (const [n, at] of Object.entries(GIFTS[spell].marks ?? {})) expect(at >= 0 && at <= GIFTS[spell].end, `${spell} ${n}`).toBe(true);
    }
  });

  it('Flame lights the lamps of the Warden\'s Court for good', () => {
    const s = ALL[0]!;
    const { w, g, boss } = enter(s);
    const lamps = g.actors.filter((o) => o.type === 'torch' && o.room === s.room.id);
    expect(lamps.length).toBe(2);
    fell(w, g, boss);
    takeTablet(w, 'flame');
    const v = reload(g);
    back(s, v);
    for (const l of lamps) expect(v.g.actor(l.id)!.props.lit === true || v.g.actor(l.id)!.d.lit === true || v.g.flags.has('d01.court'), l.id).toBe(true);
  });

  it('two games side by side stay the same, frame by frame', () => {
    const run = (): string => {
      const { w, g, a, boss } = enter(ALL[0]!);
      fell(w, g, boss);
      const out: string[] = [];
      until(w, () => a.state === 'charged', 'charged');
      const [x, y] = tabletSpot(g);
      w.place(x, y);
      g.p.facing = 'up';
      w.press('interact');
      for (let i = 0; i < 300; i++) {
        w.step(1);
        out.push(`${a.state} ${g.p.x.toFixed(2)} ${g.p.y.toFixed(2)} ${g.sfx.join()}`);
      }
      return out.join('\n');
    };
    expect(run()).toBe(run());
  });
});
