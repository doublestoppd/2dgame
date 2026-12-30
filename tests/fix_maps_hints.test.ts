// Map fixes from the playtest's deferred list: hint signs where a room needs
// one, puzzle pieces that share a screen, safe entries, and tidy overworld
// spots. Everything is read from the shipped maps (npm run build:maps).

import HINTS from '../src/content/hints/hints.json';
import { describe, expect, it } from 'vitest';
import { SIM_DT, TILE, VIEW_H, VIEW_W } from '../src/core/config';
import type { GameMap, MapEntity } from '../src/core/mapFormat';
import { shippedMaps, sim } from './helpers';
import { screenId } from '../src/core/world';
import { about, days } from './who';
import { authored } from './world_state';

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
const roomAt = (m: GameMap, x: number, y: number): MapEntity => {
  const r = m.entities.find((o) => o.type === 'room' && x >= o.x && x < o.x + o.w && y >= o.y && y < o.y + o.h);
  if (!r) throw new Error(`${m.id}: no room at ${x},${y}`);
  return r;
};
const room = (m: GameMap, name: string): MapEntity => {
  const r = m.entities.find((o) => o.type === 'room' && o.props.name === name);
  if (!r) throw new Error(`${m.id}: no room ${name}`);
  return r;
};
const tile = (m: GameMap, layer: 'ground' | 'objects', x: number, y: number): string | null => {
  const ref = m.layers[layer][y * m.width + x]!;
  return ref ? m.palette[ref - 1]! : null;
};
const SECOND = Math.round(1 / SIM_DT);

describe('no hint signs', () => {
  // These four rooms used to have a sign with the answer on it. The room shows it now,
  // and the pause menu keeps the answer for whoever asks (tests/hints.test.ts).
  const ROOMS: [string, string, string][] = [
    ['d04_f1', 'd04_sign_dock', 'Windlass Dock'],
    ['d04_f3', 'd04_sign_loft', 'Beacon Loft'],
    ['d02_f1', 'sign_shrine_way', 'Barnacle Hall'],
    ['d08_f2', 'teach_ward', 'Warded Cell'],
  ];
  it.each(ROOMS)('%s: no %s in the %s, but a hint for whoever asks', (mapId, id, roomName) => {
    const m = map(mapId);
    const r = room(m, roomName);
    expect(m.entities.some((e) => e.id === id)).toBe(false);
    expect(m.entities.filter((e) => e.type === 'sign' && roomAt(m, e.x, e.y) === r)).toEqual([]);
    expect((HINTS as unknown as Record<string, Record<string, string[]>>)[mapId]![r.id]).toHaveLength(2);
  });

  it('the Beacon Loft torches burn for 8 seconds', () => {
    const m = map('d04_f3');
    const loft = room(m, 'Beacon Loft');
    const torches = m.entities.filter((e) => e.type === 'torch' && roomAt(m, e.x, e.y) === loft);
    expect(torches).toHaveLength(3);
    for (const t of torches) expect(t.props.timer).toBe(8);
  });

  it('the Twin Coil Cache relays hold their power for 3.5 seconds', () => {
    const m = map('d05_f2');
    const cache = room(m, 'Twin Coil Cache');
    const relays = m.entities.filter((e) => e.type === 'conduit' && roomAt(m, e.x, e.y) === cache);
    expect(relays).toHaveLength(2);
    for (const r of relays) expect(r.props.timer).toBe(3.5);
  });

  it('the things with words fit one box and do not stand in the line of a door or on another thing', () => {
    let seen = 0;
    for (const m of maps.values()) {
      if (!/^d0\d_f\d$/.test(m.id)) continue;
      for (const s of m.entities.filter((e) => e.type === 'sign')) {
        seen++;
        const text = String(s.props.text);
        expect(text.length, `${m.id} ${s.id}`).toBeLessThanOrEqual(94);
        expect(text, `${m.id} ${s.id}`).not.toMatch(/[;\u2013\u2014]| - |\.\.\./);
        const r = roomAt(m, s.x, s.y);
        // The whole of it, and every way there is into the room, four steps deep.
        const cells = Array.from({ length: s.w * s.h }, (_, i) => [s.x + (i % s.w), s.y + Math.floor(i / s.w)] as const);
        const way = (x: number, y: number): boolean => m.collision[y * m.width + x] === 0 || m.entities.some((e) => e.type === 'door' && e.x === x && e.y === y);
        for (const [x, y] of cells) {
          if (y === r.y) continue; // (in the wall)
          const cx = x - ((x - r.x) % 10) + 5, cy = y - ((y - r.y) % 9) + 4;
          expect(x === cx && ((way(cx, r.y) && y - r.y <= 4) || (way(cx, r.y + r.h - 1) && r.y + r.h - 1 - y <= 4)), `${m.id} ${s.id} in the line of a door`).toBe(false);
          expect(y === cy && ((way(r.x, cy) && x - r.x <= 4) || (way(r.x + r.w - 1, cy) && r.x + r.w - 1 - x <= 4)), `${m.id} ${s.id} in the line of a door`).toBe(false);
        }
        expect(m.entities.filter((e) => e !== s && e.type !== 'room' && cells.some(([x, y]) => e.x === x && e.y === y))).toEqual([]);
      }
    }
    // (Four headstones of the crypt no longer say that they cannot be read.)
    expect(seen).toBe(21);
  });
});

describe('puzzle pieces share a screen', () => {
  it('D04 Crystal Gallery: the crystal and both Storm Eyes are on screen from the firing cell', () => {
    const m = map('d04_f2');
    const crystal = ent(m, 'd04_echo_switch');
    const r = roomAt(m, crystal.x, crystal.y);
    expect(r.props.name).toBe('Crystal Gallery');
    const eyes = m.entities.filter((e) => e.type === 'enemy' && e.props.kind === 'd04_echo_eye');
    expect(eyes).toHaveLength(2);
    // The only floor in line with the crystal on the near bank.
    const W = m.width;
    const line: number[] = [];
    for (let y = crystal.y + 1; y < r.y + r.h - 1; y++) if (m.collision[y * W + crystal.x] === 0) line.push(y);
    expect(line).toHaveLength(1);
    const s = sim(maps, 'd04_f2', 'f2_down');
    s.place(crystal.x, line[0]!);
    s.step(SECOND);
    const cam = s.g.cam;
    for (const e of [crystal, ...eyes]) {
      expect(e.x * TILE, `${e.id} left`).toBeGreaterThanOrEqual(cam.x);
      expect((e.x + 1) * TILE, `${e.id} right`).toBeLessThanOrEqual(cam.x + VIEW_W);
      expect(e.y * TILE, `${e.id} top`).toBeGreaterThanOrEqual(cam.y);
      expect((e.y + 1) * TILE, `${e.id} bottom`).toBeLessThanOrEqual(cam.y + VIEW_H);
    }
    // Still too far for a plain wand shot.
    s.g.p.facing = 'up';
    s.press('ranged');
    s.step(SECOND);
    expect(s.g.flag('d04.echo_bridge')).toBe(false);
  });

  it('D06 Whispering Descent: the doorway beside the crystal is walled up on this screen until the crystal is struck', () => {
    const m = map('d06_f1');
    const sw = ent(m, 'mill_switch');
    const bars = ent(m, 'mill_bars');
    const gate = ent(m, 'r2_1_door_e');
    expect(roomAt(m, sw.x, sw.y).props.name).toBe('Whispering Descent');
    expect(roomAt(m, bars.x, bars.y)).toBe(roomAt(m, sw.x, sw.y));
    expect([bars.type, bars.props.cond, bars.props.terrain]).toEqual(['patch', String(sw.props.flag), 0]);
    expect(tile(m, 'ground', bars.x, bars.y)).toBe('d06_wall');
    expect(m.collision[bars.y * m.width + bars.x]).toBe(1);
    expect([bars.x, bars.y]).toEqual([gate.x + 1, gate.y]);
    expect(Math.max(Math.abs(bars.x - sw.x), Math.abs(bars.y - sw.y))).toBeLessThanOrEqual(3);
    const s = sim(maps, 'd06_f1', 'f1_down');
    s.step(3);
    expect(s.g.terrain(bars.x, bars.y)).toBe(1);
    s.g.setFlag('d06.mill_gate');
    s.step(3);
    expect(s.g.terrain(bars.x, bars.y)).toBe(0);
  });
});

describe('safe entries', () => {
  it('D02 Rapids: the Reef Spitter cannot hit the hero in the west door or on the landing inside it', () => {
    const m = map('d02_f1');
    const r = room(m, 'Rapids');
    const spitter = m.entities.find((e) => e.type === 'enemy' && e.props.kind === 'd02_spitter' && roomAt(m, e.x, e.y) === r);
    if (!spitter) throw new Error('no spitter in the Rapids');
    const doorCell: [number, number] = [r.x, r.y + 4];
    expect(m.collision[doorCell[1] * m.width + doorCell[0]]).toBe(0);
    for (const [x, y] of [doorCell, [r.x + 1, r.y + 4], [r.x + 2, r.y + 4], [r.x + 1, r.y + 6]] as [number, number][]) {
      const s = sim(maps, 'd02_f1', 'entrance');
      s.place(x, y);
      s.step(5);
      const hp = s.g.save.hp;
      let shots = 0;
      for (let i = 0; i < 12 * SECOND; i++) {
        s.place(x, y);
        s.step(1);
        shots = Math.max(shots, s.g.shots.filter((q) => q.team === 'enemy').length);
      }
      expect(s.g.save.hp, `standing at ${x},${y}`).toBe(hp);
      // It is in range and does fire: the wall stub is what stops the shots.
      if (Math.hypot(spitter.x - x, spitter.y - y) * TILE < 76) expect(shots, `shots seen from ${x},${y}`).toBeGreaterThan(0);
    }
  });

  it('D01 Canopy Vault: the gateway-key chest appears on a plinth nobody can stand on', () => {
    const m = map('d01_f1');
    const chest = ent(m, 'chest_bosskey');
    expect(chest.props.cond).toBe('d01.husk1,d01.husk2');
    expect(tile(m, 'objects', chest.x, chest.y)).toBe('pillar_base');
    expect(m.collision[chest.y * m.width + chest.x]).toBe(1);
    // It can still be opened from all four sides.
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) expect(m.collision[(chest.y + dy) * m.width + chest.x + dx]).toBe(0);
  });
});

describe('overworld spots', () => {
  const m = map('overworld');
  const W = m.width;
  const NEXT = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

  it('the Emberstead lava pool has a rim, open only at the fishing bank', () => {
    const spot = m.entities.find((e) => e.type === 'fishing' && e.props.table === 'lava');
    if (!spot) throw new Error('no lava fishing spot');
    const pool = [[spot.x, spot.y]];
    const seen = new Set([spot.y * W + spot.x]);
    for (let q = 0; q < pool.length; q++) {
      for (const [dx, dy] of NEXT) {
        const [x, y] = [pool[q]![0]! + dx, pool[q]![1]! + dy];
        if (tile(m, 'ground', x, y) === 'lava' && !seen.has(y * W + x)) {
          seen.add(y * W + x);
          pool.push([x, y]);
        }
      }
    }
    expect(pool.length).toBeLessThan(40);
    const open = new Set<number>();
    for (const [px, py] of pool) for (const [dx, dy] of NEXT) {
      const i = (py! + dy) * W + px! + dx;
      if (seen.has(i) || m.collision[i] !== 0) continue;
      // (Tavin's stool stands at the rim, and later he sits on it: there is somebody or something on that cell every day.)
      const on = m.entities.filter((e) => e.y * W + e.x === i && (e.type === 'npc' || (e.type === 'patch' && e.props.terrain === 1))).map((e) => ({ map: m.id, e }));
      if (on.length === 0 || !days(on).every((day) => about(on, day).length > 0)) open.add(i);
    }
    if (!authored('M10')) return; // the pool of the stand-in is one tile
    // The bank the hero fishes from, and one cell beside it.
    expect(open.has((spot.y - 1) * W + spot.x)).toBe(true);
    expect(open.size).toBeLessThanOrEqual(2);
  });

  it('fast water is never a notch: a race is at least two tiles wide wherever it is drawn', () => {
    const notches = (g: (x: number, y: number) => boolean, w: number, h: number): string[] => {
      const out: string[] = [];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (g(x, y) && NEXT.filter(([dx, dy]) => g(x + dx, y + dy)).length < 2) out.push(`${x},${y}`);
      return out;
    };
    // The rule itself, on a line one tile wide and on one of two.
    expect(notches((x, y) => y === 1 && x >= 0 && x < 4, 4, 3)).toEqual(['0,1', '3,1']);
    expect(notches((x, y) => (y === 1 || y === 2) && x >= 0 && x < 4, 4, 4)).toEqual([]);
    // The line that divides a stand-in is one tile wide; screens that are written are held to the rule.
    const race = (x: number, y: number): boolean => tile(m, 'ground', x, y) === 'current';
    const drawn = notches(race, W, m.height).filter((c) => {
      const [x, y] = c.split(',').map(Number) as [number, number];
      return tile(m, 'objects', x, y) === null && authored(screenId(Math.floor(x / 10), Math.floor(y / 9)));
    });
    expect(drawn).toEqual([]);
  });
});
