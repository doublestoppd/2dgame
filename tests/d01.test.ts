// Overgrown Sanctuary (d01): loads, every room can be entered, the critical
// path works with the real mechanics, nothing is granted twice, and both
// bosses behave.

import { describe, expect, it } from 'vitest';
import { SIM_DT, TILE } from '../src/core/config';
import { TERRAIN, type GameMap } from '../src/core/mapFormat';
import { hasSpell, isDungeonComplete } from '../src/core/progression';
import '../src/game/bosses/d01_hollow_bloom';
import '../src/game/bosses/d01_warden';
import { ENEMIES, SCRIPTS } from '../src/game/data';
import type { Actor, Hit } from '../src/game/types';
import { shippedMaps, sim, takeTablet, type Sim } from './helpers';

const MAP = 'd01_f1';
const maps = shippedMaps();
const map = maps.get(MAP) as GameMap;

const MELEE: Hit = { dmg: 2, kx: 0, ky: 0, spell: null, kind: 'melee' };
const WAND: Hit = { dmg: 1, kx: 0, ky: 0, spell: null, kind: 'ranged' };
const FLAME: Hit = { dmg: 3, kx: 0, ky: 0, spell: 'flame', kind: 'spell' };
const DIRS = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } } as const;
type Dir = keyof typeof DIRS;

const ent = (id: string): { x: number; y: number } => {
  const e = map.entities.find((o) => o.id === id);
  if (!e) throw new Error(`no entity ${id}`);
  return e;
};
const actor = (w: Sim, id: string): Actor => {
  const a = w.g.actor(id);
  if (!a) throw new Error(`no actor ${id}`);
  return a;
};
/** Stand on a tile and turn to face a direction. */
function stand(w: Sim, tx: number, ty: number, dir: Dir): void {
  w.place(tx, ty);
  w.step(1);
  // Entering another room slides the camera; the game waits for it.
  for (let i = 0; i < 60 && w.g.slide; i++) w.step(1);
  w.place(tx, ty);
  w.step(1, DIRS[dir]);
  w.place(tx, ty);
  w.step(1);
}
/** Stand next to an entity (on the side given) facing it, and interact. */
function use(w: Sim, id: string, from: Dir): void {
  const e = ent(id);
  const d = DIRS[from];
  const face = ({ up: 'down', down: 'up', left: 'right', right: 'left' } as const)[from];
  stand(w, e.x + d.x, e.y + d.y, face);
  w.press('interact');
  w.skipText();
}
/** Cast the equipped spell for real, waiting out the cooldown first. */
function cast(w: Sim, tx: number, ty: number, dir: Dir): void {
  w.step(70);
  stand(w, tx, ty, dir);
  w.press('spell');
  w.step(2);
}
const keys = (w: Sim): number => w.g.save.keys.d01 ?? 0;
const heal = (w: Sim): void => {
  w.g.save.hp = 6;
};

describe('d01 Overgrown Sanctuary', () => {
  it('has matching keys and key doors, and all required content', () => {
    const doors = map.entities.filter((e) => e.type === 'door');
    const loot = map.entities.filter((e) => e.type === 'chest' || e.type === 'pickup').map((e) => String(e.props.item));
    expect(doors.filter((e) => e.props.lock === 'key').length).toBe(3);
    expect(loot.filter((i) => i === 'key').length).toBe(3);
    expect(doors.filter((e) => e.props.lock === 'boss').length).toBe(1);
    for (const item of ['bosskey', 'map', 'compass', 'fragment', 'ring:ember']) expect(loot.filter((i) => i === item).length).toBe(1);
    const rooms = map.entities.filter((e) => e.type === 'room');
    expect(rooms.length).toBe(17);
    expect(rooms.every((r) => String(r.props.name) !== '')).toBe(true);
    expect(map.entities.filter((e) => e.type === 'rest').length).toBe(1);
    // What is told here is told by things that stand about. (Which, and how: tests/things.test.ts.)
    expect(map.entities.filter((e) => e.type === 'sign').map((e) => e.id).sort()).toEqual(['thing_d01_gloves', 'thing_d01_pot']);
    expect(map.entities.filter((e) => e.type === 'relic' && e.props.dungeon === 'd01').length).toBe(1);
    expect(map.properties.dungeon).toBe('d01');
    // No chest for a key item is gated by a later spell.
    for (const e of map.entities) if (e.type === 'chest') expect(e.props.hidden === true).toBe(false);
    // Every enemy kind exists, and nothing needs the sibling spell.
    for (const e of map.entities) if (e.type === 'enemy') expect(ENEMIES[String(e.props.kind)], String(e.props.kind)).toBeDefined();
    for (const e of map.entities) if (e.type === 'obstacle') expect(e.props.weak).toBe('flame');
    expect(JSON.stringify(map.entities)).not.toMatch(/frost/);
    expect(SCRIPTS.boss_down_d01).toBeDefined();
    expect(SCRIPTS.relic_d01).toBeDefined();
    // Dialogue uses only characters the pixel font has.
    const texts = map.entities.map((e) => String(e.props.text ?? ''));
    for (const s of Object.values({ a: SCRIPTS.boss_down_d01, b: SCRIPTS.relic_d01 })) for (const step of s ?? []) if (step[0] === 'say') texts.push(String(step[2]));
    for (const t of texts) expect(t).toMatch(/^[A-Za-z0-9 .,!?'\-:()/+]*$/);
  });

  it('loads and every room can be entered', () => {
    const w = sim(maps, MAP, 'entrance');
    expect(w.g.room?.id).toBe('r2_5');
    expect(w.g.dungeonId).toBe('d01');
    const solidAt = new Set(map.entities.filter((e) => !['room', 'spawn', 'plate', 'patch', 'transition', 'relic'].includes(e.type)).map((e) => `${e.x},${e.y}`));
    for (const r of map.entities.filter((e) => e.type === 'room')) {
      // First plain floor cell of the room without anything standing on it.
      let spot: [number, number] | null = null;
      for (let y = r.y + 1; y < r.y + r.h - 1 && !spot; y++) {
        for (let x = r.x + 1; x < r.x + r.w - 1 && !spot; x++) {
          if (map.collision[y * map.width + x] === TERRAIN.floor && !solidAt.has(`${x},${y}`)) spot = [x, y];
        }
      }
      expect(spot, r.id).not.toBeNull();
      heal(w);
      w.place(spot![0], spot![1]);
      w.step(60);
      expect(w.g.room?.id, r.id).toBe(r.id);
      expect(w.g.mode).toBe('play');
    }
  });

  it('critical path: keys, miniboss, Flame, boss key, boss, relic, no double rewards', () => {
    const w = sim(maps, MAP, 'entrance');
    const g = w.g;
    const flagOn = (f: string): boolean => g.flag(f);

    // --- Vestibule: strike the crystal with the wand (melee) -> door opens.
    const vest = ent('vest_switch');
    expect(actor(w, 'r2_4_door_n').solid).toBe(true);
    stand(w, vest.x + 1, vest.y, 'left');
    w.step(30);
    w.press('melee');
    w.step(5);
    expect(flagOn('d01.vestibule')).toBe(true);
    expect(actor(w, 'r2_4_door_n').solid).toBe(false);

    // --- Great Hall: key A, then door 2 (north).
    use(w, 'chest_key_a', 'down');
    expect(keys(w)).toBe(1);
    expect(actor(w, 'r2_3_door_n').solid).toBe(true);
    use(w, 'r2_3_door_n', 'down');
    w.step(3);
    expect(keys(w)).toBe(0);
    expect(actor(w, 'r2_3_door_n').solid).toBe(false);

    // --- Lantern Walk: wand shot across the trench lays the bridge.
    const bridge = ent('lantern_bridge');
    const sw = ent('lantern_switch');
    expect(g.terrain(bridge.x, bridge.y)).toBe(TERRAIN.pit);
    stand(w, sw.x - 3, sw.y, 'right');
    w.step(30);
    w.press('ranged');
    w.step(40);
    expect(flagOn('d01.lantern_bridge')).toBe(true);
    expect(g.terrain(bridge.x, bridge.y)).toBe(TERRAIN.floor);

    // --- Warden's Court: miniboss falls to the plain wand, and its tablet gives Flame.
    expect(hasSpell(g.save.progress, 'flame')).toBe(false);
    const warden = actor(w, 'warden');
    w.place(31, 22);
    w.step(70);
    expect(g.boss).toBe(warden);
    expect(actor(w, 'r3_1_door_w1').solid).toBe(true);
    expect(actor(w, 'r3_1_door_e1').solid).toBe(true);
    for (let i = 0; i < 40 && !warden.dead; i++) {
      heal(w);
      g.hitActor(warden, i % 2 ? WAND : MELEE);
      w.step(20);
    }
    expect(warden.dead).toBe(true);
    w.skipText();
    expect(flagOn('d01.warden')).toBe(true);
    expect(hasSpell(g.save.progress, 'flame')).toBe(false);
    takeTablet(w, 'flame');
    expect(hasSpell(g.save.progress, 'flame')).toBe(true);
    expect(g.save.spell).toBe('flame');
    w.step(5);
    expect(actor(w, 'r3_1_door_e1').solid).toBe(false);
    heal(w);

    // --- Kindling Cell: burn a root, light the lamp, burn the shortcut.
    const root = actor(w, 'r4_2_roots_4');
    expect(root.solid).toBe(true);
    g.hitActor(root, MELEE);
    expect(root.remove).toBe(false);
    cast(w, 42, 22, 'right');
    expect(g.actor('r4_2_roots_4')).toBeUndefined();
    expect(actor(w, 'r4_2_door_n').solid).toBe(true);
    const lamp = ent('kindle_torch');
    cast(w, lamp.x, lamp.y + 1, 'up');
    expect(flagOn('d01.kindle')).toBe(true);
    w.step(2);
    expect(actor(w, 'r4_2_door_n').solid).toBe(false);
    cast(w, 45, 25, 'down');
    expect(g.actor('shortcut_roots')).toBeUndefined();

    // --- Spore Garden: key C. Great Hall: door 1 (west).
    use(w, 'chest_key_c', 'right');
    expect(keys(w)).toBe(1);
    heal(w);
    use(w, 'r2_3_door_w', 'right');
    w.step(3);
    expect(keys(w)).toBe(0);
    expect(actor(w, 'r2_3_door_w').solid).toBe(false);

    // --- Thorn Gallery: key B appears when the three thorncrawlers fall.
    w.place(18, 31);
    w.step(30);
    expect(actor(w, 'chest_key_b').off).toBe(true);
    for (const id of ['thorn1', 'thorn2', 'thorn3']) {
      const t = actor(w, id);
      for (let i = 0; i < 10 && !t.dead; i++) {
        g.hitActor(t, MELEE);
        w.step(20);
        heal(w);
      }
      expect(t.dead).toBe(true);
    }
    w.step(3);
    expect(actor(w, 'chest_key_b').off).toBe(false);
    use(w, 'chest_key_b', 'left');
    expect(keys(w)).toBe(1);
    use(w, 'chest_compass', 'up');
    expect(g.flags.has('compass.d01')).toBe(true);
    use(w, 'r1_3_door_n', 'down');
    w.step(3);
    expect(keys(w)).toBe(0);
    expect(actor(w, 'r1_3_door_n').solid).toBe(false);

    // --- Root Maze: burn a way in, then open the shortcut to the Lantern Walk.
    heal(w);
    cast(w, 15, 24, 'up');
    expect(g.actor('r1_2_roots_12')).toBeUndefined();
    expect(actor(w, 'r1_2_door_e').solid).toBe(true);
    cast(w, 14, 21, 'right'); // roots between the west and east halves
    expect(g.actor('r1_2_roots_10')).toBeUndefined();
    stand(w, 17, 21, 'up');
    w.press('melee');
    w.step(5);
    expect(flagOn('d01.maze_gate')).toBe(true);
    expect(actor(w, 'r1_2_door_e').solid).toBe(false);

    // --- Twin Braziers: roots + block on plate + two timed lamps.
    heal(w);
    const plank = ent('brazier_bridge');
    cast(w, 7, 24, 'left');
    expect(g.actor('r0_2_roots_21')).toBeUndefined();
    expect(g.terrain(plank.x, plank.y)).toBe(TERRAIN.pit);
    w.place(7, 24);
    w.step(200, DIRS.left); // lean on the block: it slides onto the plate
    w.step(10);
    expect(Math.round(actor(w, 'brazier_block').x / TILE)).toBe(ent('brazier_plate').x);
    expect(flagOn('t.brazier_plate')).toBe(true);
    expect(g.terrain(plank.x, plank.y)).toBe(TERRAIN.floor);
    heal(w);
    cast(w, 1, 23, 'down');
    expect(actor(w, 'r0_2_torch_4').d.lit).toBe(true);
    expect(flagOn('d01.braziers')).toBe(false);
    expect(actor(w, 'r0_2_door_n').solid).toBe(true);
    cast(w, 1, 21, 'up'); // 70 frames later: the first lamp (5 s) still burns
    expect(flagOn('d01.braziers')).toBe(true);
    w.step(2);
    expect(actor(w, 'r0_2_door_n').solid).toBe(false);
    // What they did is done for good: the lamps burn on, and the door stays open.
    w.step(400);
    expect(actor(w, 'r0_2_torch_3').d.lit).toBe(true);
    expect(actor(w, 'r0_2_door_n').solid).toBe(false);

    // --- Canopy Vault: husks shrug off the wand until Flame cracks them.
    heal(w);
    w.place(5, 16);
    w.step(20);
    expect(actor(w, 'chest_bosskey').off).toBe(true);
    for (const id of ['husk1', 'husk2']) {
      const h = actor(w, id);
      const hp = h.hp;
      g.hitActor(h, MELEE);
      w.step(20);
      g.hitActor(h, WAND);
      expect(h.hp).toBe(hp);
      w.step(20);
      g.hitActor(h, FLAME);
      expect(h.hp).toBeLessThan(hp);
      for (let i = 0; i < 10 && !h.dead; i++) {
        w.step(20);
        heal(w);
        g.hitActor(h, MELEE);
      }
      expect(h.dead).toBe(true);
    }
    w.step(3);
    use(w, 'chest_bosskey', 'down');
    expect(g.flags.has('bosskey.d01')).toBe(true);

    // --- Rest, then the boss door.
    g.save.hp = 3;
    use(w, 'rest_fire', 'down');
    expect(g.save.hp).toBe(6);
    expect(actor(w, 'r1_0_door_s1').solid).toBe(true);
    use(w, 'r1_0_door_s1', 'down');
    w.step(3);
    expect(actor(w, 'r1_0_door_s1').solid).toBe(false);
    expect(keys(w)).toBe(0);

    // --- Hollow Bloom.
    const bloom = actor(w, 'hollow_bloom');
    const relic = ent('relic');
    // Two tiles below the flower: close enough for the fire to reach.
    const under = { x: ent('hollow_bloom').x, y: ent('hollow_bloom').y + 2 };
    w.place(under.x, under.y);
    w.step(120);
    expect(g.boss).toBe(bloom);
    expect(bloom.state).not.toBe('sleep');
    // Nothing but Flame gets through the growth.
    const full = bloom.hp;
    for (const h of [MELEE, WAND, { ...MELEE, dmg: 4, spell: 'frost', kind: 'spell' } as Hit]) {
      g.hitActor(bloom, h);
      w.step(20);
    }
    expect(bloom.hp).toBe(full);
    // The relic is there, but sealed.
    w.place(relic.x, relic.y);
    w.step(10);
    expect(isDungeonComplete(g.save.progress, 'd01')).toBe(false);

    let windows = 0;
    let casts = 0;
    for (let guard = 0; guard < 60 && !bloom.dead; guard++) {
      heal(w);
      cast(w, under.x, under.y, 'up');
      casts++;
      const open = Number(bloom.d.open) > g.time;
      if (!open) {
        // Still wrapped (wet growth or a second layer): blows do nothing.
        const hp = bloom.hp;
        g.hitActor(bloom, MELEE);
        expect(bloom.hp).toBe(hp);
        continue;
      }
      windows++;
      // The cast that opened it did no damage by itself.
      expect(bloom.hp).toBe(Number(bloom.d.hp0));
      while (!bloom.dead && Number(bloom.d.open) > g.time) {
        heal(w);
        g.damage(bloom, 2);
        w.step(18);
      }
    }
    expect(bloom.dead).toBe(true);
    expect(windows).toBeGreaterThanOrEqual(4); // 32 hp, at most 8 (+1 hit) per window
    expect(casts).toBeGreaterThan(windows); // later phases needed extra casts
    w.skipText();
    expect(flagOn('d01.boss')).toBe(true);
    // The gateway shuts when the stone is in the wand, not before.
    expect(flagOn('restored.d01')).toBe(false);
    expect(g.save.progress.dungeons.d01?.bossDefeated).toBe(true);
    expect(isDungeonComplete(g.save.progress, 'd01')).toBe(false);

    // --- Relic.
    w.step(5);
    w.place(relic.x, relic.y);
    w.step(5);
    w.skipText();
    expect(isDungeonComplete(g.save.progress, 'd01')).toBe(true);
    expect(flagOn('restored.d01')).toBe(true);
    expect(g.relics).toBe(1);
    expect(keys(w)).toBe(0);
    expect(g.mode).toBe('play');

    // --- Leave and come back: nothing is granted twice.
    const fragments = g.save.fragments;
    const crowns = g.save.crowns;
    g.enterMap(MAP, 'entrance');
    w.step(5);
    expect(g.actor('hollow_bloom')).toBeUndefined();
    expect(g.actor('warden')).toBeUndefined();
    for (const id of ['chest_key_a', 'chest_key_b', 'chest_key_c', 'chest_compass', 'chest_bosskey']) expect(actor(w, id).frame, id).toBe(1);
    use(w, 'chest_key_a', 'down');
    use(w, 'chest_key_c', 'right');
    use(w, 'chest_bosskey', 'down');
    expect(keys(w)).toBe(0);
    for (const id of ['r2_4_door_n', 'r2_3_door_n', 'r2_3_door_w', 'r1_3_door_n', 'r1_0_door_s1', 'r4_2_door_n', 'r0_2_door_n', 'r1_2_door_e']) {
      w.step(1);
      expect(actor(w, id).solid, id).toBe(false);
    }
    expect(g.actor('shortcut_roots')).toBeUndefined();
    expect(g.terrain(bridge.x, bridge.y)).toBe(TERRAIN.floor);
    w.place(31, 22); // the miniboss room is quiet and its shutters stay open
    w.step(60);
    expect(g.boss).toBeNull();
    expect(actor(w, 'r3_1_door_w1').solid).toBe(false);
    w.place(under.x, under.y);
    w.step(60);
    expect(g.boss).toBeNull();
    w.place(relic.x, relic.y);
    w.step(10);
    w.skipText();
    expect(g.relics).toBe(1);
    expect(g.save.fragments).toBe(fragments);
    expect(g.save.crowns).toBe(crowns);
    expect(hasSpell(g.save.progress, 'flame')).toBe(true);
  });

  it('optional treasure: wand-shot bridge (fragment) and timed lamps (Ember ring)', () => {
    const w = sim(maps, MAP, 'entrance');
    const g = w.g;
    // Drowned Roots.
    const plank = ent('drowned_bridge');
    const sw = ent('drowned_switch');
    expect(g.terrain(plank.x, plank.y)).toBe(TERRAIN.pit);
    stand(w, sw.x - 3, sw.y, 'right');
    w.step(30);
    w.press('ranged');
    w.step(40);
    expect(g.flag('t.drowned_bridge')).toBe(true);
    expect(g.terrain(plank.x, plank.y)).toBe(TERRAIN.floor);
    heal(w);
    use(w, 'chest_fragment', 'left');
    expect(g.save.fragments).toBe(1);

    // Ember Walk: one lamp alone burns out and nothing happens.
    const span = ent('ember_bridge');
    g.grant('spell:flame');
    heal(w);
    cast(w, 42, 14, 'left');
    expect(actor(w, 'r4_1_torch_1').d.lit).toBe(true);
    w.step(300);
    expect(actor(w, 'r4_1_torch_1').d.lit).toBe(false);
    expect(g.flag('d01.ember')).toBe(false);
    expect(g.terrain(span.x, span.y)).toBe(TERRAIN.pit);
    // Both within four seconds: the bridge grows and stays.
    heal(w);
    cast(w, 42, 14, 'left');
    cast(w, 47, 14, 'right');
    expect(g.flag('d01.ember')).toBe(true);
    expect(g.terrain(span.x, span.y)).toBe(TERRAIN.floor);
    expect(g.terrain(span.x, span.y + 1)).toBe(TERRAIN.floor);
    w.step(400);
    expect(g.terrain(span.x, span.y)).toBe(TERRAIN.floor);
    heal(w);
    use(w, 'chest_ring', 'down');
    expect(g.save.rings).toContain('ember');
  });

  it('Stone Cellar: a block on the corner plate opens the east door, which then stays open', () => {
    const w = sim(maps, MAP, 'entrance');
    const g = w.g;
    expect(actor(w, 'r3_3_door_e').solid).toBe(true);
    // Block 1 starts at (36,32): push it right twice, then down twice.
    w.place(35, 32);
    w.step(200, DIRS.right);
    expect(Math.round(actor(w, 'r3_3_block_1').x / TILE)).toBe(38);
    w.place(38, 31);
    w.step(200, DIRS.down);
    w.step(10);
    expect(Math.round(actor(w, 'r3_3_block_1').y / TILE)).toBe(34);
    expect(g.flag('t.cellar_plate')).toBe(true);
    expect(actor(w, 'r3_3_door_e').solid).toBe(false);
    // Standing on the plate yourself does not keep the door open ...
    expect(g.flag('d01.cellar')).toBe(false);
    // ... but walking through it latches it for good.
    w.place(39, 31);
    w.step(30, DIRS.right);
    w.skipText();
    expect(g.flag('d01.cellar')).toBe(true);
    g.enterMap(MAP, 'entrance');
    w.step(3);
    expect(g.flag('t.cellar_plate')).toBe(false);
    expect(actor(w, 'r3_3_door_e').solid).toBe(false);
    use(w, 'chest_map', 'down');
    expect(g.flags.has('dmap.d01')).toBe(true);
  });

  for (const [id, tile, hp] of [['warden', [31, 22], 16], ['hollow_bloom', [25, 15], 30]] as const) {
    it(`${id}: 30 s of AI with the hero standing still is fair and stable`, () => {
      const w = sim(maps, MAP, 'entrance');
      const g = w.g;
      w.place(tile[0], tile[1]);
      w.step(2);
      const boss = actor(w, id);
      expect(boss.maxHp).toBe(hp);
      let hurt = 0;
      let worst = 0;
      const states = new Set<string>();
      for (let f = 0; f < 30 / SIM_DT; f++) {
        const before = g.save.hp;
        w.place(tile[0], tile[1]);
        w.step(1);
        states.add(boss.state);
        const lost = before - g.save.hp;
        if (lost > 0) {
          hurt++;
          worst = Math.max(worst, lost);
        }
        if (f === Math.round(3 / SIM_DT)) expect(g.save.hp).toBeGreaterThan(0);
        // After the first three seconds keep the hero alive so the AI keeps running.
        if (f > 3 / SIM_DT && g.save.hp < 3) heal(w);
        expect(g.mode).toBe('play');
      }
      expect(g.boss).toBe(boss);
      expect(hurt).toBeGreaterThan(0);
      expect(worst).toBeLessThanOrEqual(2);
      // Hits are spaced out by the hero's invulnerability: never a burst.
      expect(hurt).toBeLessThan(31);
      expect(states.size).toBeGreaterThanOrEqual(3);
      expect(boss.hp).toBe(hp);
    });
  }
});
