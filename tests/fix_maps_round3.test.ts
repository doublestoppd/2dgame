// Map fixes after the second playtest round: signs that stay true, a block
// that cannot be lost, a fire before the Glass Scarab, guards away from the
// doors, and villager names that do not clash. Everything is read from the
// shipped maps (npm run build:maps).

import { describe, expect, it } from 'vitest';
import { TILE } from '../src/core/config';
import type { GameMap, MapEntity } from '../src/core/mapFormat';
import { findPath, shippedMaps, sim } from './helpers';
import { about, byName, days } from './who';

const maps = shippedMaps();
const map = (id: string): GameMap => {
  const m = maps.get(id);
  if (!m) throw new Error(`missing map ${id} (run npm run build:maps)`);
  return m;
};
const ent = (m: GameMap, id: string): MapEntity => {
  const e = m.entities.find((o) => o.id === id);
  if (!e) throw new Error(`${m.id}: no entity ${id}`);
  return e;
};
const room = (m: GameMap, name: string): MapEntity => {
  const r = m.entities.find((o) => o.type === 'room' && o.props.name === name);
  if (!r) throw new Error(`${m.id}: no room ${name}`);
  return r;
};
const inside = (r: MapEntity, e: { x: number; y: number }): boolean => e.x >= r.x && e.x < r.x + r.w && e.y >= r.y && e.y < r.y + r.h;
const signsOf = (prefix: string): string[] =>
  [...maps.values()].filter((m) => m.id.startsWith(prefix)).flatMap((m) => m.entities.filter((e) => e.type === 'sign').map((e) => String(e.props.text)));
const NEXT = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

describe('signs that stay true', () => {
  it('D04 Crystal Gallery: no sign gives the shot away, and the crystal cannot be walked to', () => {
    const m = map('d04_f2');
    const gallery = room(m, 'Crystal Gallery');
    expect(m.entities.filter((e) => e.type === 'sign' && inside(gallery, e))).toEqual([]);
    const crystal = ent(m, 'd04_echo_switch');
    const s = sim(maps, 'd04_f2', 'f2_down');
    // The only floor in line with the crystal on the near bank.
    let y = gallery.y + gallery.h - 2;
    while (m.collision[y * m.width + crystal.x] !== 0) y--;
    expect(y).toBeGreaterThan(crystal.y + 1);
    s.place(crystal.x, y);
    s.step(2);
    expect(s.g.flag('d04.echo_bridge')).toBe(false);
    for (const [dx, dy] of NEXT) expect(findPath(s.g, [crystal.x + dx, crystal.y + dy]), `cell ${dx},${dy} beside the crystal`).toBeNull();
  });

  it('the last things of the Shattered Fortress and the Fractured Temple say what he sees and nothing more', () => {
    const d07 = signsOf('d07_').find((t) => t.startsWith("There's eight names"));
    const d08 = signsOf('d08_').find((t) => t.startsWith("There's stone dust"));
    expect(d07).toBe("There's eight names here, and they're all crossed out.");
    expect(d08).toBe("There's stone dust on everything, even the bag.");
    for (const t of [d07!, d08!]) expect(t).not.toMatch(/\b(hope|should|must|not enough|better than)\b/i);
  });
});

describe('D05 Counterweight Room', () => {
  const m = map('d05_f1');
  const r = room(m, 'Counterweight Room');
  const W = m.width;
  const blocks = m.entities.filter((e) => e.type === 'block' && inside(r, e));
  const plate = m.entities.find((e) => e.type === 'plate' && inside(r, e));

  it('pushing can only ever leave the block where it starts or on the plate', () => {
    expect(blocks).toHaveLength(1);
    if (!plate) throw new Error('no plate');
    const block = blocks[0]!;
    const solid = new Set(m.entities.filter((e) => inside(r, e) && (e.type === 'sign' || e.type === 'door')).map((e) => e.y * W + e.x));
    const open = (x: number, y: number): boolean => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h && m.collision[y * W + x] === 0 && !solid.has(y * W + x);
    // Every state (hero cell, block cell) that walking and pushing can reach from any free cell of the room.
    const seen = new Set<string>();
    const queue: [number, number][] = [];
    const visit = (hero: number, b: number): void => {
      const k = `${hero}:${b}`;
      if (!seen.has(k)) {
        seen.add(k);
        queue.push([hero, b]);
      }
    };
    const b0 = block.y * W + block.x;
    // The hero comes in by the east doorway.
    expect(open(r.x + r.w - 1, r.y + 4)).toBe(true);
    visit((r.y + 4) * W + r.x + r.w - 1, b0);
    const rests = new Set<number>();
    while (queue.length) {
      const [hero, b] = queue.pop()!;
      rests.add(b);
      const hx = hero % W;
      const hy = Math.floor(hero / W);
      for (const [dx, dy] of NEXT) {
        const nx = hx + dx;
        const ny = hy + dy;
        if (!open(nx, ny)) continue;
        if (ny * W + nx !== b) visit(ny * W + nx, b);
        else if (open(nx + dx, ny + dy)) visit(hero, (ny + dy) * W + nx + dx);
      }
    }
    expect([...rests].sort((a, c) => a - c)).toEqual([b0, plate.y * W + plate.x].sort((a, c) => a - c));
  });

  it('a real push puts it on the plate, opens the gate, and leaning on it longer moves nothing', () => {
    const block = blocks[0]!;
    const s = sim(maps, 'd05_f1', 'entrance');
    for (const a of s.g.actors) if (a.team === 'enemy') a.remove = true;
    s.place(block.x + 2, block.y);
    s.g.p.facing = 'left';
    for (let i = 0; i < 400 && !s.g.flag('t.d05_cw'); i++) s.step(1, { x: -1, y: 0 });
    expect(s.g.flag('t.d05_cw')).toBe(true);
    s.step(200, { x: -1, y: 0 });
    const b = s.g.actors.find((a) => a.type === 'block' && a.id === block.id);
    expect(b && [Math.round(b.x / TILE), Math.round(b.y / TILE)]).toEqual([plate!.x, plate!.y]);
    expect(s.g.flag('t.d05_cw')).toBe(true);
    // The room says it by itself: no sign tells the hero to push.
    expect(m.entities.filter((e) => e.type === 'sign' && inside(r, e))).toEqual([]);
  });
});

describe('Glass Warren', () => {
  const m = map('cave_09');
  it('has a fire outside the boss door, and a fall to the Glass Scarab starts again there', () => {
    const fire = ent(m, 'rest_boss');
    const boss = m.entities.find((e) => e.type === 'boss');
    const door = m.entities.filter((e) => e.type === 'door' && e.props.lock === 'shutter').sort((a, b) => Math.abs(a.x - boss!.x) - Math.abs(b.x - boss!.x))[0]!;
    expect(fire.x).toBeLessThan(door.x);
    expect(Math.max(Math.abs(fire.x - door.x), Math.abs(fire.y - door.y))).toBeLessThanOrEqual(4);
    // The fire is not in the way to the door, and no enemy starts on top of it.
    for (const e of m.entities.filter((o) => o.type === 'enemy')) expect(Math.max(Math.abs(e.x - fire.x), Math.abs(e.y - fire.y))).toBeGreaterThanOrEqual(2);

    const s = sim(maps, 'cave_09', 'door');
    for (const a of s.g.actors) if (a.team === 'enemy') a.remove = true;
    s.step(2);
    expect(findPath(s.g, [door.x - 1, door.y])).not.toBeNull();
    s.place(fire.x, fire.y - 1);
    s.g.p.facing = 'down';
    s.g.save.hp = 1;
    s.press('interact');
    s.skipText();
    expect(s.g.restAt?.map).toBe('cave_09');
    const at = { x: s.g.p.x, y: s.g.p.y };
    // Fall in the boss room.
    s.place(boss!.x - 2, boss!.y + 2);
    s.step(60);
    s.g.p.inv = s.g.p.grace = 0;
    s.g.hurt(99, 0, 0);
    expect(s.g.mode).toBe('gameover');
    s.step(2);
    expect(s.g.ui.rows[0]?.label).toBe('CONTINUE');
    s.press('interact');
    s.step(2);
    expect(s.g.map.id).toBe('cave_09');
    expect({ x: s.g.p.x, y: s.g.p.y }).toEqual(at);
    s.step(20);
    expect(s.g.mode).toBe('play');
  });
});

describe('citadel guards stand back from the door the hero comes in by', () => {
  const m = map('veil_citadel');
  const W = m.width;
  it.each(['Hall of Storm and Sight', 'Hall of Watchers'])('%s: every guard is at least 3 tiles from each open entry', (name) => {
    const r = room(m, name);
    const doors = new Set(m.entities.filter((e) => e.type === 'door').map((e) => e.y * W + e.x));
    const midX = r.x + 5;
    const midY = r.y + 4;
    const entries: { x: number; y: number }[] = [];
    for (const [x, y, ix, iy] of [[r.x, midY, 1, 0], [r.x + r.w - 1, midY, -1, 0], [midX, r.y, 0, 1], [midX, r.y + r.h - 1, 0, -1]] as const) {
      // A way in that the hero arrives by: an open gap in the wall, not a door that this room's own puzzle opens.
      if (m.collision[y * W + x] !== 1 && !doors.has(y * W + x)) entries.push({ x: x + ix, y: y + iy });
    }
    expect(entries.length).toBeGreaterThan(0);
    const foes = m.entities.filter((e) => e.type === 'enemy' && inside(r, e));
    expect(foes.length).toBe(name === 'Hall of Watchers' ? 3 : 1);
    for (const f of foes) for (const en of entries) expect(Math.max(Math.abs(f.x - en.x), Math.abs(f.y - en.y)), `${String(f.props.kind)} at ${f.x},${f.y}`).toBeGreaterThanOrEqual(3);
  });
});

describe('names that do not clash', () => {
  it('the outdoor villagers of Reedbank and Emberstead and the lamp keeper have their own names', () => {
    const names = map('overworld').entities.filter((e) => e.type === 'npc').map((e) => String(e.props.name));
    for (const n of ['Fen', 'Old Rill', 'Garnet']) expect(names).toContain(n);
    for (const n of ['Tam', 'Elder Sedge', 'Cinder']) expect(names).not.toContain(n);
    expect(ent(map('veil'), 'keeper').props.name).toBe('Keeper Arlen');
    // Nobody shares a name with anyone else, out of doors, indoors or in the Veil. Whoever is placed more than once is the same person, with
    // the same looks, in one place at a time (Slate waits in the mine until the hero gets him out), and never nowhere, but for these:
    const AWAY = ['Slate', 'Fen', 'Nell', 'Ilse']; // on his way out of the mine; not yet his turn; out for the first morning; gone with her silk
    let twice = 0;
    for (const [name, of] of byName(maps.values())) {
      if (of.length === 1) continue;
      twice++;
      expect(new Set(of.map((p) => p.e.props.look)).size, name).toBe(1);
      for (const day of days(of)) {
        const n = about(of, day);
        expect(n.length, `${name}, ${day.say}: ${n.map((p) => p.e.id).join(' and ')}`).toBeLessThanOrEqual(1);
        if (!AWAY.includes(name)) expect(n.length, `${name}, ${day.say}`).toBe(1);
      }
    }
    expect(twice).toBeGreaterThan(20);
  });
});
