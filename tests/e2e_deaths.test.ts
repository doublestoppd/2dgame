// End-to-end playthrough, second dungeon of every later pair first (d01 d02 d04
// d03 d06 d05 d08 d07), with the hero falling on the way: in a dungeon
// before any rest point, after using a rest point, on the road, in boss
// fights of every tier, and against Vaelkor. Each time: CONTINUE on the game-over screen,
// the hero is back at the right place with full hearts, nothing that was
// found is lost, and the boss starts over whole. Ends with Union (after
// first backing out of Release), then Release from the earlier save.

import { describe, expect, it } from 'vitest';
import { TILE } from '../src/core/config';
import { maxHp } from '../src/game/save';
import { checkPostgame, playToFinale } from './e2e_play';
import { ORDERS, Run } from './e2e_run';

describe('end to end: second of each later pair first, with deaths on the way', () => {
  it('nothing is lost on death, the hero returns to the door or the rest point, bosses reset', () => {
    const r = new Run();
    const deaths: string[] = [];
    const spawnTile = (run: Run): [number, number] => {
      const sp = run.ent(run.g.save.spawn);
      return [sp.x, sp.y];
    };

    // Before any rest point was used: back to the door the hero came in by, key still in hand.
    r.hooks.key = (run, where) => {
      if (where !== 'd02' && where !== 'd07') return;
      const g = run.g;
      const own = run.belongings();
      const map = g.map.id;
      expect(run.keys()).toBe(1);
      expect(g.restAt).toBeNull();
      run.dieAndContinue();
      expect(g.map.id).toBe(map);
      expect(run.tile()).toEqual(spawnTile(run));
      expect(g.save.spawn).toBe('entrance');
      expect(run.belongings()).toEqual(own);
      expect(run.keys()).toBe(1);
      deaths.push(`key:${where}`);
    };
    // After a rest point: back at the fire, on whatever floor it is.
    r.hooks.rest = (run, where) => {
      if (where !== 'd02' && where !== 'd04' && where !== 'd07') return;
      const g = run.g;
      const own = run.belongings();
      const map = g.map.id;
      const at = { x: g.p.x, y: g.p.y };
      expect(g.restAt).toEqual({ map, ...at });
      // Wander off to the far end of the floor, then fall.
      const sp = spawnTile(run);
      run.go(sp, 'down', 5);
      expect(Math.hypot(g.p.x - at.x, g.p.y - at.y)).toBeGreaterThan(TILE);
      run.dieAndContinue();
      expect(g.map.id).toBe(map);
      expect({ x: g.p.x, y: g.p.y }).toEqual(at);
      expect(run.belongings()).toEqual(own);
      run.step(20);
      expect(g.mode).toBe('play');
      deaths.push(`rest:${where}`);
    };
    // In a boss fight, the boss half beaten: really killed by it where it can.
    const bosses = new Set(['maw', 'd04_boss', 'unseen', 'living_engine', 'boss', 'severed_titan']);
    r.hooks.midboss = (run, where) => {
      const g = run.g;
      if (where === 'vaelkor') {
        // Vaelkor in his third phase: the hero rested in the Hall of Echoes on the way in.
        const boss = g.actors.find((a) => a.type === 'boss')!;
        const own = run.belongings();
        const rest = g.restAt;
        expect(rest?.map).toBe('veil_citadel');
        const how = run.dieAndContinue(boss);
        expect(g.map.id).toBe('veil_citadel');
        expect({ x: g.p.x, y: g.p.y }).toEqual({ x: rest!.x, y: rest!.y });
        expect(run.belongings()).toEqual(own);
        expect(g.flag('veil.vaelkor')).toBe(false);
        const fresh = g.actors.find((a) => a.type === 'boss')!;
        expect(fresh).not.toBe(boss);
        expect(fresh.hp).toBe(fresh.maxHp);
        expect(fresh.state).toBe('sleep');
        expect(g.actor('vk_pylon_a')).toBeUndefined();
        expect(g.shots).toEqual([]);
        expect(g.phase).toBe('a');
        // The halls stay open behind the hero: walk back up to the throne.
        run.step(30);
        run.walk([15, 14], 'back to the throne');
        expect(g.room?.id).toBe(fresh.room);
        deaths.push(`boss:vaelkor:${how}`);
        return true;
      }
      if (!bosses.has(where)) return false;
      const boss = run.actor(where);
      const own = run.belongings();
      const map = g.map.id;
      const rest = g.restAt;
      expect(boss.hp).toBeLessThanOrEqual(boss.maxHp / 2);
      expect(rest?.map, 'the rest point before the boss door was used').toBe(map);
      const how = run.dieAndContinue(boss);
      // Back at the rest point of this floor, with everything.
      expect(g.map.id).toBe(map);
      expect({ x: g.p.x, y: g.p.y }).toEqual({ x: rest!.x, y: rest!.y });
      expect(run.belongings()).toEqual(own);
      expect(g.save.hp).toBe(maxHp(g.save));
      // The boss starts over, whole and asleep; its leftovers are gone; its door stays open.
      const fresh = run.actor(where);
      expect(fresh).not.toBe(boss);
      expect(fresh.hp).toBe(fresh.maxHp);
      expect(fresh.state).toBe('sleep');
      expect(g.boss).toBeNull();
      expect(g.shots).toEqual([]);
      expect(g.phase).toBe('a');
      expect(g.actors.filter((a) => a.ent === null && !a.twin && a.type !== 'drop')).toEqual([]);
      expect(g.flag(String(fresh.props.flag))).toBe(false);
      expect(g.flag(`restored.${g.dungeonId}`)).toBe(false);
      const door = g.actors.find((a) => a.type === 'door' && a.props.lock === 'boss')!;
      run.step(2);
      expect(door.solid).toBe(false);
      deaths.push(`boss:${where}:${how}`);
      return true;
    };

    playToFinale(
      {
        order: ORDERS.second,
        // On the road: back to the last door used, with the dog, and the gates opened on the way stay open.
        before: (run, n, id) => {
          if (n !== 2) return;
          const g = run.g;
          const door = run.ent(`to_${id}`);
          const road = run.route([door.x, door.y + 1])!;
          run.walk(road[Math.floor(road.length * 0.6)]!, 'part of the way');
          const own = run.belongings();
          const spawn = g.save.spawn;
          // (The last dungeon door or waystone on the way.)
          expect(spawn).toMatch(/^(from_d\d\d|at_\w+)$/);
          run.dieAndContinue();
          expect(g.map.id).toBe('overworld');
          expect(run.tile()).toEqual(spawnTile(run));
          expect(g.save.spawn).toBe(spawn);
          expect(run.belongings()).toEqual(own);
          expect(g.dog).not.toBeNull();
          deaths.push('road');
        },
        // The Hall of Echoes has a fire: rest there before the throne.
        throne: (run) => {
          const g = run.g;
          const at = run.tile();
          const fire = g.actors.find((a) => a.type === 'rest')!;
          expect(run.canWalk([Math.floor(fire.x / TILE), Math.floor(fire.y / TILE) + 1])).toBe(true);
          run.walk([Math.floor(fire.x / TILE), Math.floor(fire.y / TILE) + 1], 'to the fire');
          run.s.step(1, { x: 0, y: -0.01 });
          run.s.press('interact');
          run.read();
          expect(g.restAt?.map).toBe('veil_citadel');
          run.walk(at, 'back to the throne');
        },
      },
      r,
    );
    expect(deaths.map((d) => d.replace(/:(killed|forced)$/, ''))).toEqual([
      'key:d02', 'rest:d02', 'boss:maw',
      'road',
      'rest:d04', 'boss:d04_boss',
      'boss:unseen', 'boss:living_engine',
      'boss:boss',
      'key:d07', 'rest:d07', 'boss:severed_titan',
      'boss:vaelkor',
    ]);
    // Most of those deaths were dealt by the boss itself, not forced by the test.
    expect(deaths.filter((d) => d.endsWith(':killed')).length).toBeGreaterThanOrEqual(4);
    expect(r.hookSwings).toBe(0);
    // No guardian was ever lured out of its room.
    expect(r.strays).toEqual({});

    // Union, after first looking at Release and backing out.
    const { midway } = r.finale('union', true);
    checkPostgame(r.disk!, 'union');
    // Release, from a snapshot of the very moment of the choice (a file the game itself never
    // writes, but one that an interrupted finale must survive): the companion offers the choice again.
    const again = Run.load(midway);
    expect(again.g.map.id).toBe('overworld');
    expect(again.g.save.spawn).toBe('from_veil');
    expect(again.g.flag('veil.stabilised')).toBe(true);
    expect(again.g.flag('ending_seen')).toBe(false);
    again.s.step(30);
    again.pokeDog();
    expect(again.g.script.active).toBe(true);
    again.finale('release');
    checkPostgame(again.disk!, 'release');
  }, 240000);
});
