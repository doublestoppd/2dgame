// Stamps: things drawn from several tiles. A screen lists them in `stamps`;
// they are laid over its ASCII rows in order. Coordinates are local to the
// screen (0-9, 0-8) and nothing may stick out of it.

import { SETTLEMENTS } from '../lib/places';
import { TOWNS } from '../overworld/towns';
import { FRONTS, tileTerrain } from '../../src/core/tileset';
import { FACADES } from './facades';

/** What a stamp paints with. */
export interface Pen {
  ground(x: number, y: number, tile: string): void;
  /** null clears the object. */
  object(x: number, y: number, tile: string | null): void;
  over(x: number, y: number, tile: string): void;
  terrain(x: number, y: number, kind: number): void;
  /** Place an entity from the catalogue. */
  put(id: string, x: number, y: number): void;
}
export type Stamp = (p: Pen) => void;

/**
 * A landmark (src/platform/art/landmarks.ts), its top left corner at (x, y). One character per cell:
 * '#' solid, 'o' walked over, '^' in front of the hero, '.' left out.
 */
export const landmark = (id: string, x: number, y: number, mask: readonly string[]): Stamp => (p) => {
  mask.forEach((row, j) => [...row].forEach((c, i) => {
    const tile = `${id}_${i}${j}`;
    if (c === '^') p.over(x + i, y + j, tile);
    else if (c !== '.') p.object(x + i, y + j, tile);
    if (c === 'o') p.terrain(x + i, y + j, 0);
  }));
};

export interface HouseLook { wall?: string; roof?: string; window?: string | null; chimney?: boolean; doorAt?: number; sign?: 'shop' | 'inn' | 'smith'; flowers?: boolean }

/**
 * Houses of one town: `const house = houses('willowbrook')`, then
 * `house(0, 0, 5, 4, 'home')`. The place name gives the door (`to_wb_home`
 * and `out_wb_home` come with it); '' is a house nobody opens. Row h - 1 holds
 * the door, so with y = 0 and h = 4 the door is in row 3 and the street in 4.
 */
export function houses(town: string): (x: number, y: number, w: number, h: number, place: string, look?: HouseLook) => Stamp {
  const plan = TOWNS.find((t) => t.id === town);
  const s = SETTLEMENTS.find((t) => t.id === town);
  if (!plan || !s) throw new Error(`houses("${town}"): no such town`);
  return (x, y, w, h, place, look = {}) => (p) => {
    const wall = look.wall ?? plan.wall;
    const roof = look.roof ?? plan.roof;
    const glass = look.window === undefined ? plan.window : look.window;
    const doorX = look.doorAt ?? Math.floor(w / 2);
    const wallRows = h >= 4 ? 2 : 1;
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        let tile = roof;
        if (j >= h - wallRows) {
          const upper = j < h - 1;
          tile = glass && ((wallRows === 2 && upper && i % 2 === 1) || (wallRows === 1 && Math.abs(i - doorX) === 2)) ? glass : wall;
        }
        if ((look.chimney ?? plan.chimney) && j === 0 && i === w - 2) tile = 'chimney';
        p.object(x + i, y + j, tile);
      }
    }
    if (look.sign) p.over(x + doorX, y + h - 2, `signboard_${look.sign}`);
    if (look.flowers) for (let i = 1; i < w; i += 2) if (i !== doorX) p.over(x + i, y + h - 2, 'flower_box');
    if (place === '') return;
    if (!(s.places as readonly string[]).includes(place)) throw new Error(`${town} has no place "${place}" (it has ${s.places.join(', ')})`);
    p.object(x + doorX, y + h - 1, 'door_tile');
    p.put(`to_${s.prefix}_${place}`, x + doorX, y + h - 1);
    p.put(`out_${s.prefix}_${place}`, x + doorX, y + h);
    if (place === 'home') p.put('start', x + doorX, y + h);
  };
}

/** Size of the solid block a dungeon front makes, the row with the door included. */
export function gatewaySize(id: string): { w: number; h: number } {
  const [w, h] = FACADES[id]!.size;
  return { w, h };
}

/** A building of src/platform/art/fronts.ts with its upper left corner at (x, y); it is solid. `leave` names cells ("column,row") that stay as they are. */
export function front(id: string, x: number, y: number, leave = ''): Stamp {
  return (p) => {
    const f = FRONTS.find((q) => q[0] === id);
    if (!f) throw new Error(`front("${id}"): no such picture`);
    const keep = new Set(leave.split(' '));
    // (A front that rises over the top of the screen is cut off there.)
    for (let j = Math.max(0, -y); j < f[2]; j++) for (let i = 0; i < f[1]; i++) if (!keep.has(`${i},${j}`)) p.object(x + i, y + j, `front_${id}_${i}${j}`);
  };
}

/**
 * The front of a dungeon, its top-left corner at (x, y): d01 d02 d03 d08 are
 * 7 wide, d04 d06 5, d05 d07 9. The door is in the middle of the last row;
 * `to_`, `from_` and `poi_` come with it. The scars and the rift creatures are
 * placed one by one by the author. `tight` leaves off what reaches past the solid block.
 */
export function gateway(id: string, x: number, y: number, tight = false): Stamp {
  return (p) => {
    const f = FACADES[id];
    if (!f) throw new Error(`gateway("${id}"): no such dungeon`);
    const { w, h } = gatewaySize(id), mid = x + (w - 1) / 2;
    const beyond: string[] = [];
    if (tight) for (let j = 0; j < 9; j++) for (let i = 0; i < 9; i++) if (i + f.at[0] < 0 || i + f.at[0] >= w || j + f.at[1] < 0) beyond.push(`${i},${j}`);
    front(id, x + f.at[0], y + f.at[1], [f.leave ?? '', ...beyond].join(' '))(p);
    p.terrain(mid, y + h - 1, 0);
    // A walk leads up to the door: three tiles, as far as the screen goes.
    for (let j = y + h; j < Math.min(9, y + h + 3); j++) {
      p.ground(mid, j, f.walk[j - y - h]!);
      p.object(mid, j, f.on?.[j - y - h] ?? null);
    }
    p.put(`to_${id}`, mid, y + h - 1);
    p.put(`from_${id}`, mid, y + h);
    p.put(`poi_${id}`, mid, y + h - 1);
  };
}

/** The mouth of an optional cave at (x, y); put it into a cliff, with the tile below free. `picture`: a tile of a larger picture that has the hole in it already. */
export function cave(id: string, x: number, y: number, picture?: string): Stamp {
  return (p) => {
    p.object(x, y, picture ?? 'cave_entrance');
    if (picture) p.terrain(x, y, 0);
    else p.object(x, y + 1, 'trodden');
    p.put(`to_${id}`, x, y);
    p.put(`out_${id}`, x, y + 1);
    p.put(`poi_${id}`, x, y);
  };
}

/** A rectangle of one tile (any layer). */
export function fill(tile: string, x: number, y: number, w = 1, h = 1): Stamp {
  return (p) => {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) paint(p, i, j, tile);
  };
}

/** The outline of a rectangle; `gaps` stay open: ring('fence', 0, 5, 5, 3, [[2, 5]]). */
export function ring(tile: string, x: number, y: number, w: number, h: number, gaps: readonly (readonly [number, number])[] = []): Stamp {
  return (p) => {
    for (let j = y; j < y + h; j++) {
      for (let i = x; i < x + w; i++) {
        if (j !== y && j !== y + h - 1 && i !== x && i !== x + w - 1) continue;
        if (!gaps.some(([a, b]) => a === i && b === j)) paint(p, i, j, tile);
      }
    }
  };
}

/** One tile at several places: spread('flower_red', [1, 2], [4, 6]). */
export function spread(tile: string, ...at: readonly (readonly [number, number])[]): Stamp {
  return (p) => {
    for (const [x, y] of at) paint(p, x, y, tile);
  };
}

/** Planks over water: 'h' is walked east-west, 'v' north-south. */
export function bridge(x: number, y: number, w: number, h: number, dir: 'h' | 'v'): Stamp {
  return (p) => {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) p.object(i, j, dir === 'h' ? 'bridge' : 'bridge_v');
  };
}

/** A jetty: planks, with mooring posts in the water beside its far end when `posts` names cells for them. */
export function dock(x: number, y: number, w: number, h: number, ...posts: readonly (readonly [number, number])[]): Stamp {
  return (p) => {
    for (let j = y; j < y + h; j++) {
      for (let i = x; i < x + w; i++) {
        p.ground(i, j, 'dock_floor');
        p.object(i, j, null);
      }
    }
    for (const [i, j] of posts) p.object(i, j, 'dock_post');
  };
}

/** A rowing boat, two tiles long. It is solid: on water or on the sand. */
export function boat(x: number, y: number): Stamp {
  return (p) => {
    p.object(x, y, 'boat_l');
    p.object(x + 1, y, 'boat_r');
  };
}

/** The windmill: two wide, three high. */
export function windmill(x: number, y: number): Stamp {
  return (p) => ['tl tr', 'ml mr', 'bl br'].forEach((row, j) => row.split(' ').forEach((c, i) => p.object(x + i, y + j, `windmill_${c}`)));
}

/** A waterfall, `h` tiles from lip to foam. */
export function waterfall(x: number, y: number, h: number, w = 1): Stamp {
  return (p) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) p.object(x + i, y + j, j === 0 ? 'waterfall_top' : 'waterfall_bottom');
  };
}

/** A well under its little roof. */
export function well(x: number, y: number): Stamp {
  return (p) => p.object(x, y, 'well');
}

const OVERLAY = /^(awning_|flower_box|well_roof|weathervane|banner_town|laundry_line|signboard_|lantern_hang|arch_top|chain_hang|.*_canopy$)/;
const FLOOR = /^(grass|grass_flowers|tallgrass|plains|dirt_path|sand|dune|snow|snow_path|marsh|marsh_grass|highland|ash|obsidian|farm|veil_ground|veil_grass|cobble|water|shallows|current|poison|lava|pit|void|ice|.*_floor2?)$/;
function paint(p: Pen, x: number, y: number, tile: string): void {
  if (OVERLAY.test(tile)) p.over(x, y, tile);
  else if (FLOOR.test(tile)) p.ground(x, y, tile);
  else p.object(x, y, tile);
}

/** Solid by its tile alone. */
export const isSolidTile = (tile: string): boolean => tileTerrain(tile) === 1;
