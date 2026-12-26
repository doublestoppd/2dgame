// Echo in the seven dungeons and the caves that were built before it.
//  * A way he has walked while an echo stood stays open for good. That may take
//    the point out of a switch, but it may never take a way out: keeping can
//    only ever add ground, and no raft needs the gap that is filled.
//  * Switches that go on and off: struck by the echo behind his back, they take
//    nothing from under his feet and shut nothing behind him.
// The searches over whole dungeons are in d01_solver to d07_solver.
// Run `npm run build:maps` first (reads public/maps).

import { beforeAll, describe, expect, it } from 'vitest';
import { PLAYER, TILE } from '../src/core/config';
import { TERRAIN, type GameMap, type MapEntity } from '../src/core/mapFormat';
import { shippedMaps, sim, type Sim } from './helpers';

const ALL = ['flame', 'frost', 'telekinesis', 'gale', 'lightning', 'revelation', 'blink', 'echo'];
const FOOT: number[] = [TERRAIN.floor, TERRAIN.shallow, TERRAIN.ice];
let maps: Map<string, GameMap>;
let old: GameMap[];
beforeAll(() => {
  maps = shippedMaps();
  old = [...maps.values()].filter((m) => /^(d0[1-7]_|cave_)/.test(m.id));
});
const inside = (r: MapEntity, e: MapEntity): boolean => e.x >= r.x && e.x < r.x + r.w && e.y >= r.y && e.y < r.y + r.h;
const roomOf = (m: GameMap, e: MapEntity): MapEntity => m.entities.find((r) => r.type === 'room' && inside(r, e))!;
const condOf = (e: MapEntity): string => String(e.props.cond ?? '');
/** Ways that hang on something which only lasts while he is here, and that he can stand in. */
const ways = (m: GameMap): MapEntity[] => m.entities.filter((e) => /(^|[,|])!?t\./.test(condOf(e)) && ((e.type === 'door' && e.props.lock === 'cond') || (e.type === 'patch' && FOOT.includes(Number(e.props.terrain ?? 0)))));
/** Switches that can be struck back. */
const toggles = (m: GameMap): MapEntity[] => m.entities.filter((e) => e.type === 'switch' && e.props.once !== true && String(e.props.flag).startsWith('t.'));

describe('Echo in the older dungeons', () => {
  it('a kept way only ever adds ground: it lies where nobody could stand, and no raft runs through it', () => {
    let seen = 0;
    for (const m of old) {
      const kind = (x: number, y: number): number => m.collision[y * m.width + x] ?? TERRAIN.solid;
      const kept = new Set<string>();
      for (const e of ways(m)) {
        seen++;
        if (e.type !== 'patch') continue;
        for (let y = e.y; y < e.y + e.h; y++) for (let x = e.x; x < e.x + e.w; x++) {
          expect(FOOT.includes(kind(x, y)), `${m.id}/${e.id}: there is ground here already`).toBe(false);
          // (What is there with the condition and without it, `!t.d04_never`, is no way that opens.)
          if (condOf(e) !== '!t.d04_never') kept.add(`${x},${y}`);
        }
      }
      for (const r of m.entities.filter((e) => e.type === 'raft')) {
        const water = [[r.x, r.y]] as [number, number][];
        const been = new Set([`${r.x},${r.y}`]);
        for (const [x, y] of water) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          const k = `${x + dx},${y + dy}`;
          if (been.has(k) || kind(x + dx, y + dy) !== TERRAIN.pit) continue;
          been.add(k);
          water.push([x + dx, y + dy]);
        }
        for (const k of kept) expect(been.has(k), `${m.id}/${r.id}: a kept way lies in its course at ${k}`).toBe(false);
      }
    }
    expect(seen).toBeGreaterThan(25);
  });

  it('every switch that goes on and off: struck behind his back it shuts the way without an echo, and leaves it open with one', () => {
    const done: string[] = [];
    for (const m of old) for (const sw of toggles(m)) {
      const flag = String(sw.props.flag);
      for (const way of ways(m).filter((w) => condOf(w).split(/[,|]/).some((t) => t.replace('!', '') === flag))) {
        const want = !condOf(way).split(/[,|]/).includes(`!${flag}`);
        for (const echo of [false, true]) {
          const s: Sim = sim(maps, m.id, m.entities.find((e) => e.type === 'spawn')!.id);
          const g = s.g;
          g.save.progress.spells = [...ALL];
          const room = roomOf(m, way);
          expect(roomOf(m, sw).id, `${m.id}: ${sw.id} and what it moves are in one room`).toBe(room.id);
          for (const a of g.actors) if (a.type === 'enemy') a.dead = true;
          // The switch is the way he wants it; he stands in the room and leaves an echo.
          g.setFlag(flag, want);
          const free: [number, number][] = [];
          for (let y = room.y + 1; y < room.y + room.h - 1; y++) for (let x = room.x + 1; x < room.x + room.w - 1; x++) {
            if (m.collision[y * m.width + x] === TERRAIN.floor && !g.blocked(x * TILE + 3, y * TILE + 8, PLAYER.hitboxW, PLAYER.hitboxH, 'player')) free.push([x, y]);
          }
          s.place(...free[0]!);
          s.step(60);
          s.skipText();
          expect(g.room?.id).toBe(room.id);
          if (echo) {
            g.save.spell = 'echo';
            g.p.cd = {};
            s.press('spell');
            expect(g.echo, `${m.id}/${sw.id}`).not.toBeNull();
          }
          const a = g.actor(way.id)!;
          const open = (): boolean => (way.type === 'door' ? !a.solid : FOOT.includes(g.terrain(way.x, way.y)));
          expect(open(), `${m.id}/${way.id} open`).toBe(true);
          // He is on his way across when it is struck. A step later he is through.
          s.place(way.x, way.y);
          s.step(2);
          const strike = (): void => {
            const box = g.actor(sw.id)!;
            box.inv = 0;
            g.hitActor(box, { dmg: 1, kx: 0, ky: 0, spell: null, kind: 'melee', by: echo ? 'echo' : 'hero' });
          };
          strike();
          expect(g.flag(flag), `${sw.id} was struck`).toBe(!want);
          if (echo) {
            s.step(30);
            expect(g.p.fallT, `${m.id}/${way.id}: he fell`).toBe(0);
          }
          s.place(...free[0]!);
          s.step(60);
          expect(open(), `${m.id}/${way.id} ${echo ? 'stays open' : 'shuts'}`).toBe(echo);
          // Struck once more it comes back, as ever.
          strike();
          s.step(3);
          expect(open()).toBe(true);
          if (echo) {
            // And it is still open on another day, however the switch stands.
            g.enterMap(m.id, m.entities.find((e) => e.type === 'spawn')!.id);
            s.step(3);
            g.setFlag(flag, !want);
            s.step(3);
            const b = g.actor(way.id)!;
            expect(way.type === 'door' ? !b.solid : FOOT.includes(g.terrain(way.x, way.y)), `${way.id} on another day`).toBe(true);
          }
        }
        done.push(`${m.id}:${flag}`);
      }
    }
    for (const f of ['d01_f1:t.drowned_bridge', 'd02_f1:t.d02_sluice', 'd02_f1:t.d02_pump', 'd04_f2:t.bellows', 'd07_f1:t.f1_sw', 'cave_12:t.c12']) expect(done).toContain(f);
  });
});
