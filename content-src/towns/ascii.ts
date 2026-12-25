// Tiny ASCII painter shared by the interiors and the optional caves.
// One string per map row; the legend below covers tiles, a per-map legend
// adds entities. Every map gets its exit ('D' on the bottom row) wired to
// overworld / out_<id> with spawn "door" just inside it.

import { MapBuilder, type Props } from '../lib/builder';
import type { GameMap } from '../../src/core/mapFormat';

/** `tile` is an object tile drawn under the entity (signs are invisible bodies: they default to a signpost). */
export type Ent = [type: string, props?: Props, id?: string, tile?: string];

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
  /** Split the map into 10 x 9 camera rooms (maps larger than one screen). */
  rooms?: { dark?: number[]; names?: string[] } | null;
  window?: string;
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
  spec.rows.forEach((line, y) => {
    if (line.length !== w) throw new Error(`[${spec.id}] row ${y} is ${line.length} wide, expected ${w}`);
    [...line].forEach((ch, x) => {
      const custom = spec.legend?.[ch];
      if (custom) {
        const list = (Array.isArray(custom[0]) ? custom : [custom]) as Ent[];
        for (const [type, props = {}, id, tile] of list) {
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
  return b.done();
}
