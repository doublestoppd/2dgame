// Dungeon authoring DSL. A dungeon floor is one map made of rooms on a grid
// of 10 x 9 tile cells (one screen each; a room may span several cells).
// Each room is drawn as ASCII art of its INTERIOR (the wall ring is added
// for you), so layouts stay readable and easy to revise.
//
// Built-in characters (override or extend per room with `legend`):
//   .  floor        ,  accent floor     #  wall
//   ~  deep water   =  strong current   _  shallows (a puddle where it is dry)   p  poison water
//   o  pit          L  lava
//   B  pushable block      H  heavy block (Telekinesis only)
//   T  torch               r  roots (burn with Flame)
// Legend entries:  char: ['entityType', { ...props, id?: 'custom_id' }]
//              or  char: ['tile', 'tile_id']  /  ['terrain-tile', ...]
// Special legend type 'link' makes stairs to another map:
//   ['thing', thing('bruno_tag', 'board_tag', 'Bruno. Still up.')]   (things.ts; the character is its upper left cell)
//   ['link', { id: 'down_a', map: 'd03_f2', spawn: 'up_a', tile: 'stairs_down', out: 's' }]
//   -> a transition on that cell plus the arrival spawn `id` one cell `out`.
//
// Doors sit in the middle of a wall: doors: { n: 'open' | 'key' | 'boss' |
// 'shutter' | 'cond:<condition>' }.  For rooms spanning several cells use
// n0/n1..., e0/e1... to pick the cell along that side. Declare each doorway
// ONCE (on either of the two rooms); the wall of the neighbour is opened
// automatically. Shutter doors belong to the room they are declared on.

import { MapBuilder, type Props } from './builder';
import { putThing, type Thing } from './things';

export const CELL_W = 10;
export const CELL_H = 9;

export type Door = 'open' | 'key' | 'boss' | 'shutter' | `cond:${string}`;
export type Legend = Record<string, [string, Props | string] | ['thing', Thing]>;

export interface RoomSpec {
  at: [number, number];
  span?: [number, number];
  name?: string;
  dark?: boolean;
  doors?: Record<string, Door>;
  /** Interior rows: (span w * 10 - 2) characters wide, (span h * 9 - 2) tall. */
  rows?: string[];
  legend?: Legend;
  /** Make this the entrance: stairs on the given side leading outside. */
  entry?: { side: 'n' | 's' | 'e' | 'w'; map: string; spawn: string; id?: string };
}

export interface FloorSpec {
  id: string;
  name: string;
  dungeon: string;
  theme: string;
  grid: [number, number];
  music?: string;
  rooms: RoomSpec[];
}

const DIRS = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] } as const;

export function buildFloor(spec: FloorSpec): MapBuilder {
  const [gw, gh] = spec.grid;
  const b = new MapBuilder(spec.id, spec.name, gw * CELL_W, gh * CELL_H, 'dungeon');
  b.prop('dungeon', spec.dungeon).prop('music', spec.music ?? 'dungeon');
  const floor = `${spec.theme}_floor`;
  const floor2 = `${spec.theme}_floor2`;
  const wall = `${spec.theme}_wall`;
  // Solid rock everywhere, rooms are carved out of it.
  b.fill('ground', 0, 0, b.map.width - 1, b.map.height - 1, floor);
  b.fill('objects', 0, 0, b.map.width - 1, b.map.height - 1, wall);
  const doorJobs: (() => void)[] = [];
  // (A picture may reach into cells that are drawn after its first one, and into the wall of the room.)
  const later: (() => void)[] = [];

  for (const room of spec.rooms) {
    const [cx, cy] = room.at;
    const [sw, sh] = room.span ?? [1, 1];
    const x0 = cx * CELL_W;
    const y0 = cy * CELL_H;
    const w = sw * CELL_W;
    const h = sh * CELL_H;
    const rid = `r${cx}_${cy}`;
    b.ent('room', x0, y0, { name: room.name ?? '', dark: room.dark === true }, rid, w, h);
    b.fill('objects', x0 + 1, y0 + 1, x0 + w - 2, y0 + h - 2, null);
    const rows = room.rows ?? [];
    if (rows.length > 0 && (rows.length !== h - 2 || rows.some((r) => r.length !== w - 2))) {
      throw new Error(`[${spec.id}] room ${rid}: rows must be ${w - 2} x ${h - 2}, got ${rows.map((r) => r.length).join(',')} x ${rows.length}`);
    }
    rows.forEach((line, ry) => {
      [...line].forEach((ch, rx) => {
        const x = x0 + 1 + rx;
        const y = y0 + 1 + ry;
        const custom = room.legend?.[ch];
        if (custom) {
          const [type, arg] = custom;
          if (type === 'thing') later.push(() => putThing(b, x, y, arg as Thing));
          else if (type === 'tile') b.set(tileLayer(String(arg)), x, y, String(arg));
          else if (type === 'link') {
            const p = arg as Props;
            const out = DIRS[String(p.out ?? 's') as 'n'];
            b.set('objects', x, y, String(p.tile ?? 'stairs'));
            b.ent('transition', x, y, { targetMap: String(p.map), targetSpawn: String(p.spawn) }, `to_${String(p.id)}`);
            b.ent('spawn', x + out[0], y + out[1], { facing: out[1] < 0 ? 'up' : out[1] > 0 ? 'down' : out[0] < 0 ? 'left' : 'right' }, String(p.id));
          } else {
            const { id, ...props } = arg as Props;
            b.ent(type, x, y, props, typeof id === 'string' ? id : `${rid}_${b.uid(type)}`);
          }
          return;
        }
        switch (ch) {
          case '.': break;
          case ',': b.set('ground', x, y, floor2); break;
          case '#': b.set('objects', x, y, wall); break;
          case '~': b.set('ground', x, y, 'water'); break;
          case '=': b.set('ground', x, y, 'current'); break;
          case '_': b.set('ground', x, y, spec.theme === 'd02' ? 'shallows' : `${spec.theme}_pond`); break;
          case 'p': b.set('ground', x, y, 'poison'); break;
          case 'o': b.set('ground', x, y, 'pit'); break;
          case 'L': b.set('ground', x, y, 'lava'); break;
          case 'B': b.ent('block', x, y, {}, `${rid}_${b.uid('block')}`); break;
          case 'H': b.ent('block', x, y, { heavy: true }, `${rid}_${b.uid('block')}`); break;
          case 'T': b.ent('torch', x, y, { flag: `t.torch_${rid}` }, `${rid}_${b.uid('torch')}`); break;
          case 'r': b.ent('obstacle', x, y, { kind: 'roots', weak: 'flame' }, `${rid}_${b.uid('roots')}`); break;
          default: throw new Error(`[${spec.id}] room ${rid}: unknown character "${ch}" (add it to the legend)`);
        }
      });
    });

    for (const [key, kind] of Object.entries(room.doors ?? {})) {
      const side = key[0] as 'n';
      const idx = Number(key.slice(1) || 0);
      const horiz = side === 'n' || side === 's';
      const dx = horiz ? x0 + idx * CELL_W + 5 : side === 'w' ? x0 : x0 + w - 1;
      const dy = horiz ? (side === 'n' ? y0 : y0 + h - 1) : y0 + idx * CELL_H + 4;
      const [ox, oy] = DIRS[side];
      doorJobs.push(() => {
        b.set('objects', dx, dy, null);
        b.set('objects', dx + ox, dy + oy, null);
        b.set('ground', dx, dy, floor2);
        b.set('ground', dx + ox, dy + oy, floor2);
        if (kind === 'open') return;
        const props: Props = kind.startsWith('cond:') ? { lock: 'cond', cond: kind.slice(5) } : { lock: kind };
        b.ent('door', dx, dy, props, `${rid}_door_${key}`);
      });
    }
    if (room.entry) {
      const e = room.entry;
      const [ox, oy] = DIRS[e.side];
      const horiz = e.side === 'n' || e.side === 's';
      const dx = horiz ? x0 + 5 : e.side === 'w' ? x0 : x0 + w - 1;
      const dy = horiz ? (e.side === 'n' ? y0 : y0 + h - 1) : y0 + 4;
      doorJobs.push(() => {
        b.set('objects', dx, dy, 'stairs');
        b.ent('transition', dx, dy, { targetMap: e.map, targetSpawn: e.spawn }, `exit_${rid}`);
        b.ent('spawn', dx - ox, dy - oy, { facing: oy > 0 ? 'up' : oy < 0 ? 'down' : ox > 0 ? 'left' : 'right' }, e.id ?? 'entrance');
      });
    }
  }
  for (const job of [...doorJobs, ...later]) job();
  return b;
}

function tileLayer(tile: string): 'ground' | 'objects' {
  return /floor|water|current|lava|pit|void|ice|poison|shallows|pond|carpet|grass|sand|snow|ash|obsidian|cobble|veil_ground/.test(tile) ? 'ground' : 'objects';
}
