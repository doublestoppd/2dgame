// End-to-end playthroughs for the two alternating pair orders (the first pair is always d01, d02). No saves or
// deaths here (tests/e2e.test.ts and tests/e2e_deaths.test.ts do those);
// instead these runs check the road itself:
//  - with only the first spell of tier 1 the hero can already WALK to one
//    tier-2 gateway, and its seal refuses them;
//  - the companion points at the gateway of the pair that is still open;
//  - waystones woken on the way carry the hero home for the finale;
//  - going back into finished dungeons repeats nothing.

import { describe, expect, it } from 'vitest';
import '../src/game/bosses';
import { DUNGEONS } from '../src/game/data';
import { checkPostgame, playToFinale } from './e2e_play';
import { MAPS, ORDERS, Run } from './e2e_run';
import { sim } from './helpers';

const name = (id: string): string => DUNGEONS.find((d) => d.id === id)!.name.toLowerCase();
const sibling = (id: string): string => DUNGEONS.find((d) => d.tier === DUNGEONS.find((x) => x.id === id)!.tier && d.id !== id)!.id;

interface Road {
  order: readonly string[];
  /** The tier-2 gateway that the first spell alone opens the road to. */
  early: string;
  /** Waystone near the start, and the one near the last dungeon. */
  home: string;
  far: string;
  ending: 'release' | 'union';
}

const ROADS: Record<string, Road> = {
  'first, second, second, first...': { order: ORDERS.alternating, early: 'd03', home: 'fishermans_crossing', far: 'emberstead', ending: 'release' },
  'first, second, first, second, second, first...': { order: ORDERS.alternating2, early: 'd04', home: 'willowbrook', far: 'veils_edge', ending: 'union' },
};

describe('end to end: alternating pair orders', () => {
  for (const [title, road] of Object.entries(ROADS)) {
    it(`${title} (${road.order.join(' ')})`, () => {
      const r = new Run();
      const hints: string[] = [];
      const detours: string[] = [];
      // The guardian has fallen, the Aetherstone is not taken yet: quit and continue, and
      // (in a one-floor dungeon) walk out without it and come back for it.
      r.hooks.relic = (run, where) => {
        if (where !== road.order[0] && where !== road.order[5]) return;
        const relics = run.g.relics;
        run.reload();
        let g = run.g;
        expect(g.dungeonId).toBe(where);
        expect(g.flag(`restored.${where}`)).toBe(false); // the gateway shuts with the stone in the wand
        expect(g.save.progress.dungeons[where]).toEqual({ bossDefeated: true, riftClosed: true, relicCollected: false });
        expect(g.actors.some((a) => a.type === 'boss' && a.props.dungeon === where)).toBe(false);
        expect(g.relics).toBe(relics);
        detours.push(`reload:${where}`);
        if (g.map.id !== `${where}_f1`) return;
        // Outside without the relic: the pair is not done, nothing new opens, the companion sends the hero back.
        expect(run.leaveDungeon()).toEqual([]);
        g = run.g;
        expect(g.relics).toBe(relics);
        expect(g.cond(`boss:${where},!dungeon:${where}`)).toBe(true);
        run.sealedDoorsRefuse();
        expect(run.talkToDog().join(' ')).toContain(name(where));
        run.enterDungeon(where);
        run.step(20);
        expect(run.g.boss).toBeNull();
        detours.push(`left:${where}`);
      };
      playToFinale(
        {
          order: road.order,
          revisit: true,
          before: (run, n) => {
            if (n === 0) run.wakeWaystone(road.home);
          },
          after: (run, n, id) => {
            const g = run.g;
            if (n === 0) {
              // One spell: the road to one tier-2 gateway is already open, its seal is not.
              const door = run.ent(`to_${road.early}`);
              expect(run.canWalk([door.x, door.y + 1])).toBe(true);
              const gates = run.log.length;
              run.walk([door.x, door.y + 1], `to the sealed door of ${road.early}`);
              run.refused(road.early, false);
              expect(g.map.id).toBe('overworld');
              // Getting there took the new spell.
              expect(run.log.slice(gates).some((l) => l.startsWith('gate:') || l.startsWith('frost:'))).toBe(true);
            }
            if (n % 2 === 0 && n > 0) {
              // Half a pair done: the companion names the gateway that is left, not the finished one.
              // (Something of his own first, then the way to go.)
              const said = [...run.talkToDog(), ...run.talkToDog()].join(' ');
              expect(said).toContain(name(sibling(id)));
              expect(said).not.toContain(name(id));
              hints.push(id);
            }
            if (n === 7) {
              // The long way home: wake the waystone out here, travel to the one near the start.
              run.wakeWaystone(road.far);
              run.waystoneTravel(road.far, road.home);
            }
          },
        },
        r,
      );
      expect(hints.length).toBe(3);
      expect(detours).toEqual([`reload:${road.order[0]}`, `left:${road.order[0]}`, `reload:${road.order[5]}`]);
      expect(r.log.filter((l) => l.startsWith('waystone:'))).toEqual([`waystone:${road.far}>${road.home}`]);
      // Each road gate fell to its own spell, cast at it.
      for (const l of r.log.filter((x) => x.startsWith('gate:gate_'))) {
        const [, id, spell] = l.split(':');
        expect({ brush: 'strike', roots: 'flame', flame: 'flame', rubble: 'telekinesis', tele: 'telekinesis', fog: 'gale', gale: 'gale', barrier: 'lightning' }[id!.split('_')[1]!]).toBe(spell);
        expect(r.g.flag(`gone.overworld.${id}`)).toBe(true);
      }
      expect(r.hookSwings).toBe(0);
      // No guardian was ever lured out of its room.
      expect(r.strays).toEqual({});
      r.finale(road.ending);
      checkPostgame(r.disk!, road.ending);
    }, 240000);
  }
});

describe('regressions found by the playthrough', () => {
  it('the Storm Sentinel (d04) cannot be lured out of its round through the unlocked door', () => {
    // Its rush runs "until it rams a wall"; the key door the hero came in by stays open, and a
    // hero standing in line with it used to send the miniboss two rooms away.
    const w = sim(MAPS, 'd04_f2', 'f2_down');
    const g = w.g;
    g.setFlag('open.d04_f2.r1_2_door_n');
    g.enterMap('d04_f2', 'f2_down');
    const door = g.map.entities.find((e) => e.id === 'r1_2_door_n')!;
    const boss = g.actor('d04_miniboss')!;
    let dazed = 0;
    let last = '';
    for (let f = 0; f < 60 * 40; f++) {
      w.place(door.x, door.y - 2); // just inside the round, in line with the doorway
      g.p.inv = 5;
      g.p.kx = g.p.ky = 0;
      w.step(1);
      if (f === 60) expect(g.actor('r1_2_door_n')!.solid).toBe(false);
      if (boss.state === 'dazed' && last !== 'dazed') dazed++;
      last = boss.state;
      expect(g.roomAt(boss.x + boss.w / 2, boss.y + boss.h / 2)?.id, `frame ${f}, ${boss.state}`).toBe(boss.room);
    }
    expect(g.room?.id).toBe(boss.room);
    expect(dazed).toBeGreaterThanOrEqual(3);
  });

  it('no guardian of any dungeon (nor Vaelkor) leaves its room when the hero waits in or by a doorway', () => {
    // The same trap for all seventeen: every key and boss door open, the hero standing in each
    // gap of the boss room's wall, and on the floor tile just inside it, for 30 seconds each.
    let rooms = 0;
    for (const [mapId, map] of MAPS) {
      if (!/^d0\d_f\d$|^veil_citadel$/.test(mapId)) continue;
      for (const be of map.entities.filter((e) => e.type === 'boss')) {
        const w = sim(MAPS, mapId, map.entities.find((e) => e.type === 'spawn')!.id);
        const g = w.g;
        for (const d of DUNGEONS) g.grant(`spell:${d.spell}`);
        for (const e of map.entities) if (e.type === 'door' && e.props.lock !== 'shutter' && e.props.lock !== 'cond') g.setFlag(`open.${mapId}.${e.id}`);
        g.enterMap(mapId, g.save.spawn);
        w.skipText();
        const room = g.rooms.find((r) => r.id === g.actor(be.id)!.room)!;
        const [rx, ry, rw, rh] = [room.x / 16, room.y / 16, room.w / 16, room.h / 16];
        const spots: [number, number][] = [];
        for (let x = rx + 1; x < rx + rw - 1; x++) for (const [y, iy] of [[ry, ry + 1], [ry + rh - 1, ry + rh - 2]] as const) if (g.terrain(x, y) !== 1) spots.push([x, y], [x, iy]);
        for (let y = ry + 1; y < ry + rh - 1; y++) for (const [x, ix] of [[rx, rx + 1], [rx + rw - 1, rx + rw - 2]] as const) if (g.terrain(x, y) !== 1) spots.push([x, y], [ix, y]);
        expect(spots.length, `${mapId} ${be.id}: the boss room has a way in`).toBeGreaterThan(0);
        rooms++;
        for (const [sx, sy] of spots) {
          g.enterMap(mapId, g.save.spawn);
          w.skipText();
          const b = g.actor(be.id)!;
          for (let f = 0; f < 60 * 30 && !b.dead; f++) {
            // A door that has shut on this gap ends the try: nobody can stand there.
            if (g.actors.some((a) => a.type === 'door' && a.solid && Math.floor(a.x / 16) === sx && Math.floor(a.y / 16) === sy)) break;
            w.place(sx, sy);
            g.p.inv = 5;
            g.p.kx = g.p.ky = 0;
            w.step(1);
            if (g.script.active) w.skipText();
            const at = g.roomAt(b.x + b.w / 2, b.y + b.h / 2)?.id;
            if (at !== b.room) throw new Error(`${mapId} ${be.id} left ${b.room} for ${String(at)} (${b.state}) with the hero at ${sx},${sy}, frame ${f}`);
          }
        }
      }
    }
    expect(rooms).toBe(17);
  });
});
