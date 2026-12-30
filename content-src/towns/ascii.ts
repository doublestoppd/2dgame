// Tiny ASCII painter shared by the interiors and the optional caves.
// One string per map row; the legend below covers tiles, a per-map legend
// adds entities. Every map gets its exit ('D' on the bottom row) wired to
// overworld / out_<id> with spawn "door" just inside it.

import { MapBuilder, type Props } from '../lib/builder';
import { putThing, type Thing } from '../lib/things';
import type { GameMap } from '../../src/core/mapFormat';
import { TILE_BY_ID, tileTerrain } from '../../src/core/tileset';

/** `tile` is an object tile drawn under the entity (signs are invisible bodies: they default to a signpost). */
export type Ent = [type: string, props?: Props, id?: string, tile?: string] | { thing: Thing };

export interface AsciiSpec {
  id: string;
  name: string;
  floor: string;
  floor2: string;
  wall: string;
  music: string;
  /** Tile drawn on the exit cell. */
  exitTile: string;
  rows: string[];
  /** One entity, or several stacked on the same cell (e.g. conditional variants). */
  legend?: Record<string, Ent | Ent[]>;
  /** Things laid over the room (lib/things.ts): walls and floor stay as `rows` has them. */
  things?: readonly (readonly [number, number, Thing])[];
  /** Split the map into 10 x 9 camera rooms (maps larger than one screen). */
  rooms?: { dark?: number[]; names?: string[] } | null;
  window?: string;
  /**
   * Decoration: a second grid the size of `rows` ('.' or ' ' = nothing), read
   * through `decoLegend` (character -> tile id). It never changes how a map
   * plays: see decorate() for the rules it is checked against.
   */
  deco?: string[];
  decoLegend?: Record<string, string>;
}

const FURNITURE: Record<string, string> = {
  T: 'table', b: 'bed', S: 'shelf', C: 'counter', B: 'barrel', c: 'crate', p: 'pot', F: 'fireplace', K: 'bookshelf', M: 'machine', A: 'anvil',
  i: 'pillar', k: 'crystal', O: 'boulder', m: 'mushroom', n: 'bones', R: 'rock',
};
const GROUND: Record<string, string> = { '~': 'water', '=': 'current', _: 'shallows', o: 'pit', L: 'lava', P: 'poison', I: 'ice' };

export function paint(spec: AsciiSpec): GameMap {
  const h = spec.rows.length;
  const w = spec.rows[0]!.length;
  const b = new MapBuilder(spec.id, spec.name, w, h, 'interior');
  b.prop('music', spec.music);
  b.fill('ground', 0, 0, w - 1, h - 1, spec.floor);
  // Rooms first: the engine assigns actors to rooms in entity order.
  if (spec.rooms) {
    if (w % 10 !== 0 || h % 9 !== 0) throw new Error(`[${spec.id}] room maps must be multiples of 10 x 9`);
    let n = 0;
    for (let ry = 0; ry < h / 9; ry++) {
      for (let rx = 0; rx < w / 10; rx++) {
        // Skip cells that are solid rock.
        let open = false;
        for (let y = ry * 9; y < ry * 9 + 9 && !open; y++) for (let x = rx * 10; x < rx * 10 + 10; x++) if (spec.rows[y]![x] !== '#') { open = true; break; }
        if (open) b.ent('room', rx * 10, ry * 9, { name: spec.rooms.names?.[n] ?? '', dark: spec.rooms.dark?.includes(n) === true }, `r${rx}_${ry}`, 10, 9);
        n++;
      }
    }
  }
  let exits = 0;
  const things: (readonly [number, number, Thing])[] = [...(spec.things ?? [])];
  spec.rows.forEach((line, y) => {
    if (line.length !== w) throw new Error(`[${spec.id}] row ${y} is ${line.length} wide, expected ${w}`);
    [...line].forEach((ch, x) => {
      const custom = spec.legend?.[ch];
      if (custom) {
        const list = (Array.isArray(custom) && typeof custom[0] === 'object' ? custom : [custom]) as Ent[];
        // Whoever stands on a carpet has carpet under his feet.
        if (line[x - 1] === ',' && line[x + 1] === ',') b.set('ground', x, y, spec.floor2);
        for (const e of list) {
          if (!Array.isArray(e)) { things.push([x, y, e.thing]); continue; }
          const [type, props = {}, id, tile] = e;
          b.ent(type, x, y, props, id ?? '');
          if (tile ?? (type === 'sign' ? 'sign_post' : '')) b.set('objects', x, y, tile ?? 'sign_post');
        }
        return;
      }
      if (ch === '.' || ch === ' ') return;
      if (ch === '#') b.set('objects', x, y, spec.wall);
      else if (ch === ',') b.set('ground', x, y, spec.floor2);
      else if (ch === 'W') b.set('objects', x, y, spec.window ?? 'window_wood');
      else if (ch === 'r') b.set('objects', x, y, 'rug');
      else if (ch === 'D') {
        b.set('objects', x, y, spec.exitTile);
        b.ent('transition', x, y, { targetMap: 'overworld', targetSpawn: `out_${spec.id}` }, 'exit');
        b.ent('spawn', x, y - 1, { facing: 'up' }, 'door');
        exits++;
      } else if (GROUND[ch]) b.set('ground', x, y, GROUND[ch]!);
      else if (FURNITURE[ch]) b.set('objects', x, y, FURNITURE[ch]!);
      else throw new Error(`[${spec.id}] unknown character "${ch}" at ${x},${y}`);
    });
  });
  if (exits !== 1) throw new Error(`[${spec.id}] needs exactly one exit 'D', found ${exits}`);
  // (A picture may reach into cells that are drawn after its first one.)
  for (const [x, y, t] of things) putThing(b, x, y, t);
  decorate(b, spec);
  return b.done();
}

/** Things the player walks up to: flat dressing keeps one step away from them. */
const INTERACTIVE = new Set(['npc', 'chest', 'sign', 'plate', 'torch', 'turbine', 'conduit', 'block', 'obstacle', 'door', 'boss', 'rest', 'transition', 'spawn']);

/**
 * Lay the decoration grid over a finished room. Every placement is checked so
 * that dressing can never change how the room plays (a mistake stops the build):
 *  - nothing goes on a cell that holds an entity;
 *  - a walkable tile (rug, moss, puddle ...) needs an empty plain-floor cell that
 *    is not next to anything the player interacts with;
 *  - a solid tile (furniture, a stalagmite, a dressed wall) may only take the
 *    place of a tile that is already solid, so the terrain stays the same;
 *  - a foreground tile only hangs on a wall face, never over a walkable cell.
 */
function decorate(b: MapBuilder, spec: AsciiSpec): void {
  if (!spec.deco) return;
  const m = b.map;
  const problems: string[] = [];
  const placed: ['objects' | 'foreground', number, number, string][] = [];
  const fail = (x: number, y: number, why: string): void => { problems.push(`${x},${y}: ${why}`); };
  if (spec.deco.length !== m.height) throw new Error(`[${spec.id}] deco has ${spec.deco.length} rows, expected ${m.height}`);
  const SOLID = tileTerrain(spec.wall);
  const FLOOR = tileTerrain(spec.floor);
  const at = (x: number, y: number): boolean => m.entities.some((e) => e.type !== 'room' && e.x === x && e.y === y);
  const near = (x: number, y: number): boolean => m.entities.some((e) => INTERACTIVE.has(e.type) && Math.abs(e.x - x) + Math.abs(e.y - y) <= 1);
  spec.deco.forEach((line, y) => {
    if (line.length !== m.width) throw new Error(`[${spec.id}] deco row ${y} is ${line.length} wide, expected ${m.width}`);
    [...line].forEach((ch, x) => {
      if (ch === '.' || ch === ' ') return;
      const tile = spec.decoLegend?.[ch];
      const def = tile ? TILE_BY_ID.get(tile) : undefined;
      if (!tile || !def) return fail(x, y, `unknown decoration "${ch}"`);
      const obj = b.get('objects', x, y);
      const here = tileTerrain(obj ?? b.get('ground', x, y));
      const layer = def.category === 'foreground' ? 'foreground' : 'objects';
      if (at(x, y)) fail(x, y, 'there is an entity here');
      else if (layer === 'foreground') {
        if (obj !== spec.wall || b.get('objects', x, y + 1) === spec.wall) fail(x, y, `${tile} must hang on a wall face`);
      } else if (def.terrain === FLOOR) {
        if (obj !== null || here !== FLOOR) fail(x, y, `${tile} needs an empty floor cell`);
        else if (near(x, y)) fail(x, y, `${tile} is too close to something the player uses`);
      } else if (def.terrain === SOLID) {
        if (obj === null || here !== SOLID) fail(x, y, `${tile} is solid and may only replace a solid tile`);
        else if (def.group === 'dungeon walls' && (obj !== spec.wall || b.get('objects', x, y + 1) === spec.wall)) fail(x, y, `${tile} must replace a wall face`);
      } else fail(x, y, `${tile} would change the terrain`);
      placed.push([layer, x, y, tile]);
    });
  });
  if (problems.length > 0) throw new Error(`[${spec.id}] decoration: ${problems.join('; ')}`);
  // checked against the undecorated room first, placed afterwards
  for (const [layer, x, y, tile] of placed) b.set(layer, x, y, tile);
}
