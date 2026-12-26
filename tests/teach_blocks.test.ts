// Blocks and plates explain themselves: the stone answers the first touch, a
// plate shows that it wants a weight, a stone pushed astray comes back, and the
// first of them stands where there is nothing else to do.

import { describe, expect, it } from 'vitest';
import { TILE } from '../src/core/config';
import { TERRAIN } from '../src/core/mapFormat';
import type { Game } from '../src/game/game';
import { doorway, slideBlock } from '../src/game/player';
import { BACK, flagsOf, lookOf } from '../src/game/looks';
import type { Actor } from '../src/game/types';
import { leaps, lineLit } from '../src/game/wires';
import { shippedMaps, sim, type Sim } from './helpers';

const maps = shippedMaps();
const spawnOf = (id: string): string => maps.get(id)!.entities.find((e) => e.type === 'spawn')!.id;
const start = (id = 'd01_f1'): Sim => sim(maps, id, spawnOf(id));
const at = (s: Sim, id: string): Actor => s.g.actors.find((a) => a.id === id)!;
const VEC = { right: [1, 0], left: [-1, 0], down: [0, 1], up: [0, -1] } as const;
/** Into the room, up against that side of the block, a pixel short of touching it. */
function against(s: Sim, b: Actor, way: keyof typeof VEC): void {
  const [dx, dy] = VEC[way];
  s.place(Math.round(b.x / TILE) - dx, Math.round(b.y / TILE) - dy);
  s.step(40);
  s.g.p.x = dx > 0 ? b.x - 11 : dx < 0 ? b.x + 17 : b.x + 3;
  s.g.p.y = dy > 0 ? b.y - 9 : dy < 0 ? b.y + 17 : b.y + 4;
  s.g.p.facing = way;
  s.g.sfx.length = 0;
}
/** Hold the stick `deg` degrees off that way until the block has come to rest one tile on. */
function push(s: Sim, b: Actor, way: keyof typeof VEC, deg = 0): boolean {
  const [dx, dy] = VEC[way];
  const r = (deg * Math.PI) / 180;
  const v = { x: dx * Math.cos(r) - dy * Math.sin(r), y: dx * Math.sin(r) + dy * Math.cos(r) };
  const to = [b.x + dx * TILE, b.y + dy * TILE];
  for (let i = 0; i < 90; i++) {
    s.step(1, v);
    if (b.x === to[0] && b.y === to[1] && !b.d.moving) return true;
  }
  return false;
}

describe('a block answers', () => {
  for (const way of ['right', 'left', 'down', 'up'] as const) for (const deg of [0, 20, -20]) {
    it(`within 6 frames of the first touch: ${way}, stick ${deg} degrees off`, () => {
      const s = start();
      const b = at(s, 'r3_3_block_1');
      against(s, b, way);
      const [dx, dy] = VEC[way];
      const r = (deg * Math.PI) / 180;
      const v = { x: dx * Math.cos(r) - dy * Math.sin(r), y: dx * Math.sin(r) + dy * Math.cos(r) };
      let felt = -1;
      let seen = -1;
      let heard = -1;
      for (let i = 0; i < 12; i++) {
        s.step(1, v);
        const k = lookOf(b, s.g)!;
        if (felt < 0 && s.g.p.push?.b === b) felt = i;
        if (seen < 0 && k.dx === dx && k.dy === dy) seen = i;
        if (heard < 0 && s.g.sfx.includes('lean')) heard = i;
      }
      expect(felt).toBeGreaterThanOrEqual(0);
      expect(seen).toBeGreaterThanOrEqual(0);
      expect(heard).toBeGreaterThanOrEqual(0);
      // Contact comes with the first or second step; from there on he waits for nothing.
      expect(Math.max(felt, seen, heard)).toBeLessThan(6);
      // And it goes the whole tile, straight, and he with it.
      expect(push(s, b, way, deg)).toBe(true);
    });
  }

  it('one that cannot go gives a knock instead, and does not lean', () => {
    const s = start();
    const b = at(s, 'r3_3_block_1');
    b.x = 38 * TILE;
    against(s, b, 'right');
    const seen: number[] = [];
    for (let i = 0; i < 12; i++) {
      s.step(1, { x: 1, y: 0 });
      seen.push(lookOf(b, s.g)!.dx);
    }
    expect(s.g.sfx).toContain('stuck');
    expect(s.g.sfx).not.toContain('lean');
    expect(seen.indexOf(1)).toBeLessThan(6);
    expect(seen.at(-1)).toBe(0);
    expect(b.x).toBe(38 * TILE);
  });

  it('lets go as soon as he does', () => {
    const s = start();
    const b = at(s, 'r3_3_block_1');
    against(s, b, 'right');
    s.step(8, { x: 1, y: 0 });
    expect(lookOf(b, s.g)!.dx).toBe(1);
    s.step(8);
    expect(lookOf(b, s.g)!.dx).toBe(0);
    expect(s.g.p.push).toBeNull();
  });
});

describe('the plate of the Rain Court', () => {
  it('goes down under him and comes back up: line, door and all', () => {
    const s = start();
    const g = s.g;
    const plate = at(s, 'rain_plate');
    const door = at(s, 'r3_4_door_w');
    const line = g.lines.find((w) => w.coil === plate)!;
    const last = line.cells.reduce((a, c) => (c.n > a.n ? c : a));
    s.place(35, 41);
    s.step(60);
    expect([plate.frame, door.solid, lineLit(g, line, last)]).toEqual([0, true, false]);
    g.sfx.length = 0;
    s.place(35, 40);
    s.step(1);
    expect(plate.frame).toBe(1);
    expect(g.sfx).toContain('plate_down');
    // The light sets out first, and the door opens when it gets there: half a second at most.
    expect(door.solid).toBe(true);
    s.step(30);
    expect([door.solid, lineLit(g, line, last)]).toEqual([false, true]);
    g.sfx.length = 0;
    s.place(35, 41);
    s.step(1);
    expect(plate.frame).toBe(0);
    expect(g.flag('t.rain_plate')).toBe(false);
    expect(g.sfx).toContain('plate_up');
    s.step(30);
    expect([door.solid, lineLit(g, line, last)]).toEqual([true, false]);
  });

  it('stays down under the block, and the door stands open while he walks to it', () => {
    const s = start();
    const b = at(s, 'rain_block');
    against(s, b, 'left');
    expect(push(s, b, 'left', 20)).toBe(true);
    expect(push(s, b, 'left', -20)).toBe(true);
    s.step(40);
    expect([b.x, b.y]).toEqual([at(s, 'rain_plate').x, at(s, 'rain_plate').y]);
    s.place(32, 40);
    s.step(60);
    expect(at(s, 'r3_4_door_w').solid).toBe(false);
    // From there no push takes it off again.
    against(s, b, 'left');
    expect(push(s, b, 'left')).toBe(false);
  });

  it('has the plate, the line, the door and the block in one picture', () => {
    const s = start();
    s.place(35, 43);
    s.step(80);
    const { g } = s;
    const line = g.lines.find((w) => w.coil.id === 'rain_plate')!;
    for (const c of [...line.cells, ...['rain_plate', 'rain_block', 'r3_4_door_w'].map((id) => ({ x: at(s, id).x / TILE, y: at(s, id).y / TILE }))]) {
      expect(c.x * TILE).toBeGreaterThanOrEqual(g.cam.x);
      expect(c.x * TILE + TILE).toBeLessThanOrEqual(g.cam.x + 160);
      expect(c.y * TILE).toBeGreaterThanOrEqual(g.cam.y);
      expect(c.y * TILE + TILE).toBeLessThanOrEqual(g.cam.y + 144);
    }
  });
});

describe('a block pushed astray', () => {
  it('comes home when he leaves the room and comes back, and he sees it happen', () => {
    const s = start();
    const g = s.g;
    const b = at(s, 'r3_3_block_1');
    const home = [b.x, b.y];
    s.place(36, 31);
    s.step(60);
    // Up against the north wall: nobody gets it away from there.
    b.y = 28 * TILE;
    const lost = [b.x, b.y];
    const shown = (): number[] => {
      const k = lookOf(b, g)!;
      return [b.x + k.dx, b.y + k.dy, k.frame];
    };
    s.place(26, 31);
    s.step(60);
    expect(g.room!.id).toBe('r2_3');
    s.place(31, 31);
    for (let i = 0; i < 80 && (g.slide || g.room!.id !== 'r3_3'); i++) s.step(1);
    // In the picture at the moment he can look: still where he left it.
    expect(shown()).toEqual([...lost, 0]);
    g.sfx.length = 0;
    const places = new Set<string>();
    for (let i = 0; i < Math.ceil((BACK.wait + BACK.sink + BACK.away + BACK.rise) * 60) + 4; i++) {
      s.step(1);
      const [x, y, f] = shown();
      places.add(`${x},${y},${f}`);
    }
    // Down through the floor there, up through the floor at home.
    for (const f of [2, 3, 4]) {
      expect(places).toContain(`${lost.join(',')},${f}`);
      expect(places).toContain(`${home.join(',')},${f}`);
    }
    expect(g.sfx.filter((x) => x === 'sink').length).toBe(2);
    expect([...shown()]).toEqual([...home, 0]);
    // And it can be pushed again.
    against(s, b, 'right');
    expect(push(s, b, 'right')).toBe(true);
  });

  it('is left alone where it can still be pushed to the plate', () => {
    const s = start();
    const b = at(s, 'r3_3_block_1');
    against(s, b, 'right');
    expect(push(s, b, 'right')).toBe(true);
    const x = b.x;
    s.place(26, 31);
    s.step(60);
    s.place(31, 31);
    s.step(120);
    expect(b.x).toBe(x);
  });
});

// ------------------------------------------------------------------ the rooms

type Room = Game['rooms'][number];
interface Plan { W: number; walk: Set<number>; lie: Set<number>; doors: number[]; blocks: Actor[]; plates: number[] }
/** The room as it is found, with nothing cast: where he can walk, where a light block can lie, where he comes in. */
function plan(g: Game, r: Room): Plan {
  const W = g.map.width;
  const blocks = g.actors.filter((a) => a.type === 'block' && a.room === r.id && a.props.heavy !== true && !a.off);
  const solid = g.actors.filter((a) => a.solid && !a.off && a.type !== 'door' && a.type !== 'doorback' && a.type !== 'enemy' && !blocks.includes(a));
  const walk = new Set<number>();
  const lie = new Set<number>();
  const doors: number[] = [];
  const [x0, y0, x1, y1] = [r.x / TILE, r.y / TILE, (r.x + r.w) / TILE - 1, (r.y + r.h) / TILE - 1];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const k = g.terrain(x, y);
    const mid = [x * TILE + 8, y * TILE + 8] as const;
    if (k === TERRAIN.solid || k === TERRAIN.pit || k === TERRAIN.lava || k === TERRAIN.deep) continue;
    if (solid.some((a) => mid[0] > a.x && mid[0] < a.x + a.w && mid[1] > a.y && mid[1] < a.y + a.h)) continue;
    const c = y * W + x;
    walk.add(c);
    if (x === x0 || y === y0 || x === x1 || y === y1) doors.push(c);
    // (The game's own rule for where a block may lie.)
    if ((k === TERRAIN.floor || k === TERRAIN.ice) && !doorway(g, blocks[0]!, x, y)) lie.add(c);
  }
  const cell = (a: Actor): number => Math.round(a.y / TILE) * W + Math.round(a.x / TILE);
  return { W, walk, lie, doors, blocks, plates: g.actors.filter((a) => a.type === 'plate' && a.room === r.id).map(cell) };
}
/** Everything that can come of it when he enters at `door` and pushes as he likes: is he ever shut in, and does a plate get its block? */
function play(p: Plan, door: number): { shut: string[]; solved: boolean; moves: number } {
  const DIRS = [1, -1, p.W, -p.W];
  const flood = (from: number, stones: readonly number[]): Set<number> => {
    const seen = new Set([from]);
    for (const c of seen) for (const d of DIRS) if (p.walk.has(c + d) && !stones.includes(c + d)) seen.add(c + d);
    return seen;
  };
  const cell = (a: Actor): number => Math.round(a.y / TILE) * p.W + Math.round(a.x / TILE);
  const open: [number, number[]][] = [[door, p.blocks.map(cell)]];
  const known = new Set<string>();
  const shut: string[] = [];
  let solved = false;
  let moves = 0;
  while (open.length > 0) {
    const [hero, stones] = open.pop()!;
    const area = flood(hero, stones);
    const id = `${[...stones].sort().join()}:${Math.min(...area)}`;
    if (known.has(id)) continue;
    known.add(id);
    if (!p.doors.some((c) => area.has(c))) shut.push(id);
    if (p.plates.length > 0 && stones.filter((c) => p.plates.includes(c)).length >= Math.min(p.plates.length, stones.length)) solved = true;
    stones.forEach((c, i) => {
      for (const d of DIRS) if (area.has(c - d) && p.lie.has(c + d) && !stones.includes(c + d)) {
        moves++;
        open.push([c, stones.map((o, j) => (j === i ? c + d : o))]);
      }
    });
  }
  return { shut, solved, moves };
}

describe('dungeon 1 teaches it', () => {
  it('the first block stands where nothing else can be done, and the way on needs it', () => {
    const s = start();
    const g = s.g;
    // From the entrance there is one way, and it leads here.
    const gate = maps.get('d01_f1')!.entities.filter((e) => e.type === 'door' && e.id.startsWith('r2_5'));
    const here = g.rooms.find((r) => r.id === 'r3_5')!;
    s.place(31, 49);
    s.step(60);
    expect(g.room!.id).toBe('r3_5');
    expect(gate.length).toBeLessThanOrEqual(1);
    const inside = g.actors.filter((a) => a.room === 'r3_5' && !a.off && !a.remove).map((a) => a.type).filter((t) => t !== 'door');
    expect(inside).toEqual(['block']);
    const p = plan(g, here);
    const b = g.actors.find((a) => a.id === 'first_block')!;
    const west = 49 * p.W + 30;
    const north = 45 * p.W + 35;
    expect(p.doors.sort()).toEqual([north, west].sort());
    // Every cell he can reach leads up to the stone, and there is exactly one push to make.
    const reach = new Set([west]);
    for (const c of reach) for (const d of [1, -1, p.W, -p.W]) if (p.walk.has(c + d) && c + d !== Math.round(b.y / TILE) * p.W + Math.round(b.x / TILE)) reach.add(c + d);
    expect(reach.has(north)).toBe(false);
    expect(play({ ...p, doors: [west, north] }, west).shut).toEqual([]);
    // Played: he walks east and goes on walking, thumb 20 degrees off, then north.
    s.place(33, 49);
    for (let i = 0; i < 130; i++) s.step(1, { x: Math.cos(0.35), y: Math.sin(0.35) });
    expect(b.x).toBeGreaterThanOrEqual(36 * TILE);
    s.step(60);
    s.place(35, 48);
    for (let i = 0; i < 80 && g.room!.id !== 'r3_4'; i++) s.step(1, { x: 0, y: -1 });
    expect(g.room!.id).toBe('r3_4');
  });

  it('coming home from the north, in a game loaded later, he pushes it out of the passage and walks round it', () => {
    const s = start();
    const g = s.g;
    const p = plan(g, g.rooms.find((r) => r.id === 'r3_5')!);
    for (const door of p.doors) expect(play(p, door).shut).toEqual([]);
    s.place(35, 46);
    s.step(60);
    s.step(60, { x: 0, y: 1 });
    // West until the stone lies in the entry, a step down, and out.
    for (let i = 0; i < 160 && at(s, 'first_block').x > 32 * TILE; i++) s.step(1, { x: -1, y: 0 });
    s.step(30, { x: -1, y: 0 });
    expect(Math.round(at(s, 'first_block').x / TILE)).toBe(32);
    s.step(16, { x: 0, y: 1 });
    s.step(34, { x: -1, y: 0 });
    for (let i = 0; i < 40 && g.p.y > 49 * TILE + 5; i++) s.step(1, { x: 0, y: -1 });
    for (let i = 0; i < 60 && g.room!.id !== 'r2_5'; i++) s.step(1, { x: -1, y: 0 });
    expect(g.room!.id).toBe('r2_5');
  });

  it('then one plate, then a corner, and nothing hostile in any of them', () => {
    const { g } = start();
    const count = (room: string, type: string): number => g.actors.filter((a) => a.room === room && a.type === type && !a.off).length;
    expect(['r3_5', 'r3_4', 'r3_3', 'r0_2'].map((r) => [count(r, 'block'), count(r, 'plate'), count(r, 'enemy')])).toEqual([[1, 0, 0], [1, 1, 0], [1, 1, 0], [1, 1, 0]]);
    // In the Rain Court no push at all can go wrong.
    const p = plan(g, g.rooms.find((r) => r.id === 'r3_4')!);
    for (const door of p.doors) expect(play(p, door)).toMatchObject({ shut: [], solved: true });
  });
});

describe('everywhere', () => {
  const rooms: { map: string; g: Game; r: Room }[] = [];
  for (const [id, m] of maps) {
    if (id === 'overworld') continue;
    if (!m.entities.some((e) => e.type === 'block' && e.props.heavy !== true)) continue;
    const { g } = start(id);
    for (const r of g.rooms) if (g.actors.some((a) => a.room === r.id && a.type === 'block' && a.props.heavy !== true && !a.off)) rooms.push({ map: id, g, r });
  }

  it('no push shuts him in: whatever he does, some doorway stays in reach', () => {
    expect(rooms.map((o) => `${o.map}/${o.r.id}`).sort()).toEqual(['cave_03/r0_0', 'd01_f1/r0_2', 'd01_f1/r3_3', 'd01_f1/r3_4', 'd01_f1/r3_5', 'd03_f1/r0_2', 'd04_f1/r1_0', 'd05_f1/r1_2', 'd06_f1/r2_2', 'd07_f1/r0_0', 'd08_f1/r0_1']);
    const bad: string[] = [];
    for (const { map, g, r } of rooms) {
      const p = plan(g, r);
      expect(p.doors.length, `${map}/${r.id} has a way in`).toBeGreaterThan(0);
      for (const door of p.doors) {
        const { shut } = play(p, door);
        if (shut.length > 0) bad.push(`${map}/${r.id} from ${door % p.W},${Math.floor(door / p.W)}: ${shut.length}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('nor in the first cave: no stone goes onto the way out, or right in front of it', () => {
    for (const [id, ways] of [['cave_03_block_2', ['left', 'left', 'left']], ['cave_03_block_1', ['right']]] as const) {
      const s = start('cave_03');
      const blocks = s.g.actors.filter((a) => a.type === 'block');
      const b = blocks.find((a) => a.id === id) ?? blocks[id.endsWith('2') ? 1 : 0]!;
      const exit = maps.get('cave_03')!.entities.find((e) => e.type === 'transition')!;
      for (const way of ways) {
        against(s, b, way);
        expect(push(s, b, way), `${id} ${way}`).toBe(true);
      }
      expect(b.x).toBe(exit.x * TILE);
      for (let i = 0; i < 8; i++) {
        against(s, b, 'down');
        if (!push(s, b, 'down')) break;
      }
      expect(b.y).toBe((exit.y - 2) * TILE);
      // And he walks out.
      s.place(exit.x, exit.y - 1);
      s.step(40, { x: 0, y: 1 });
      expect(s.g.fade !== null || s.g.map.id !== 'cave_03').toBe(true);
    }
  });

  it('two stones astray both come home, even when one lies where the other belongs', () => {
    const s = start('d04_f1');
    const g = s.g;
    const [a, b] = g.actors.filter((o) => o.type === 'block' && o.room === 'r1_0') as [Actor, Actor];
    const r = g.rooms.find((o) => o.id === 'r1_0')!;
    s.place(r.x / TILE + 4, r.y / TILE + 6);
    s.step(60);
    // One in the bottom row, where no push gets it up again; the other on the place it came from.
    a.y = r.y + 7 * TILE;
    b.x = a.homeX;
    b.y = a.homeY;
    const old = b.x;
    s.place(r.x / TILE + 4, r.y / TILE + 10);
    s.step(60);
    expect(g.room!.id).not.toBe('r1_0');
    s.place(r.x / TILE + 4, r.y / TILE + 5);
    s.step(12);
    expect(g.room!.id).toBe('r1_0');
    s.step(120);
    expect(old).toBe(a.homeX);
    expect([a.x, a.y, b.x, b.y]).toEqual([a.homeX, a.homeY, b.homeX, b.homeY]);
    expect([a.solid, b.solid]).toEqual([true, true]);
  });

  it('a stone on its way home cannot be moved by a spell, and waits below while he stands on its place', () => {
    const s = start();
    const g = s.g;
    const b = at(s, 'r3_3_block_1');
    s.place(36, 31);
    s.step(60);
    b.y = 28 * TILE;
    s.place(26, 31);
    s.step(60);
    s.place(31, 31);
    s.step(10);
    expect(b.d.back).toBeDefined();
    // Solid where it is seen.
    expect([b.y, b.solid]).toEqual([28 * TILE, true]);
    expect(slideBlock(g, b, 0, 1, 2, true)).toBe(false);
    s.place(b.homeX / TILE, b.homeY / TILE);
    s.step(120);
    expect([b.d.back === undefined, b.solid]).toEqual([false, false]);
    s.place(33, 33);
    s.step(60);
    expect([b.d.back, b.solid, b.x, b.y]).toEqual([undefined, true, b.homeX, b.homeY]);
  });

  it('a block keeps clear of the doors: it stops short of the tile in front of one, and knocks', () => {
    const s = start('d03_f1');
    const b = at(s, 'r0_2_block_1');
    const door = s.g.rooms.find((r) => r.id === 'r0_2')!;
    const front = (door.x + door.w) / TILE - 2;
    // Out of its slot first, up into the row of the door.
    against(s, b, 'up');
    expect(push(s, b, 'up') && push(s, b, 'up')).toBe(true);
    against(s, b, 'right');
    while (b.x < (front - 1) * TILE) expect(push(s, b, 'right')).toBe(true);
    s.g.sfx.length = 0;
    expect(push(s, b, 'right')).toBe(false);
    expect(b.x).toBe((front - 1) * TILE);
    expect(s.g.sfx).toContain('stuck');
  });

  it('light runs from every plate to all it works: along its line, or in a leap inside the same room', () => {
    const jumps: string[] = [];
    const loose: string[] = [];
    let lines = 0;
    for (const [id, m] of maps) {
      if (id === 'overworld' || !m.entities.some((e) => e.type === 'plate')) continue;
      const { g } = start(id);
      for (const a of g.actors) {
        if (a.type !== 'plate') continue;
        const f = String(a.props.flag ?? '');
        const works = m.entities.filter((e) => ['door', 'patch', 'transition'].includes(e.type) && flagsOf(e.props.cond).includes(f));
        const line = g.lines.find((w) => w.coil === a);
        if (line) lines++;
        const far = leaps(g, a);
        const beside = works.some((e) => Math.abs(e.x * TILE - a.x) + Math.abs(e.y * TILE - a.y) <= TILE);
        if (works.length > 0 && !line && far.length === 0 && !beside) loose.push(`${id}/${a.id}`);
        const r = g.rooms.find((o) => o.id === a.room)!;
        for (const t of far) {
          jumps.push(`${id}/${a.id}`);
          if (t.x < r.x || t.x > r.x + r.w || t.y < r.y || t.y > r.y + r.h) loose.push(`${id}/${a.id} works something out of the picture`);
        }
      }
    }
    expect(loose).toEqual([]);
    expect(lines).toBeGreaterThan(8);
    // (Over a pit it runs on a rail, under a bridge it runs on: there is no plate left that has to throw its light.)
    expect(jumps).toEqual([]);
  });

  it('a block looks like no wall, and like no block that hands cannot move', () => {
    const s = start('d08_f1');
    const kinds = s.g.actors.filter((a) => a.type === 'block');
    expect(kinds.length).toBeGreaterThan(0);
    for (const [id] of maps) {
      if (id === 'overworld') continue;
      for (const e of maps.get(id)!.entities.filter((o) => o.type === 'block')) {
        const { g } = start(id);
        const a = g.actors.find((o) => o.id === e.id)!;
        const look = lookOf(a, g)?.id ?? a.sprite;
        expect(look === 'block', `${id}/${e.id}`).toBe(e.props.heavy !== true);
      }
    }
  });
});
