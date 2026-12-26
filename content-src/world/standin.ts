// Stand-ins for screens nobody has composed yet. They are plain, but true to
// the atlas: the same openings, every entity it asks for, its gates and its
// enemies, so the world builds and can be walked while authors work.

import { TERRAIN } from '../../src/core/mapFormat';
import { SCREEN_H, SCREEN_W } from '../../src/core/world';
import { along, ATLAS, spans, type Put, type Screen, type Side } from './compose';
import { CATALOG } from './catalog';
import { gateway, gatewaySize, type Stamp } from './stamps';

const GROUND: Record<number, string> = { 1: 'grass', 2: 'grass', 3: 'plains', 4: 'grass', 5: 'highland', 6: 'snow', 7: 'sand', 8: 'marsh' };
const WALL: Record<number, string> = { 1: 'T', 2: 'T', 3: 'T', 4: 'T', 5: '#', 6: 'Y', 7: '#', 8: 'S' };
const ROCK: Record<number, string> = { 5: 'cliff', 7: 'cliff_sand' };

export function standIn(id: string): Screen {
  const a = ATLAS[id]!;
  const wall = WALL[a.region]!;
  const g: string[][] = Array.from({ length: SCREEN_H }, (_, y) => Array.from({ length: SCREEN_W }, (_, x) => (x === 0 || y === 0 || x === SCREEN_W - 1 || y === SCREEN_H - 1 ? wall : '.')));
  const taken = new Set<string>();
  const take = (x: number, y: number): void => void taken.add(`${x},${y}`);
  for (const side of ['n', 'e', 's', 'w'] as Side[]) {
    spans(id, side).forEach(([from, to, material], n) => {
      const info = a.exitInfo[side]?.[n];
      const blink = a.gates.some((q) => q.tool === 'Blink' && q.edge === side);
      for (let i = from; i <= to; i++) {
        const [x, y] = along(side, i);
        const [bx, by] = along(side, i, 1);
        take(x, y);
        take(bx, by);
        g[y]![x] = material === 'water' || info?.tool === 'cork vest' ? '~' : blink ? 'x' : '.';
        // One-way steps: the high side ends in a ledge.
        if (material === 'ledge' && info?.way === 'out') g[y]![x] = side === 's' ? '_' : side === 'w' ? '<' : side === 'e' ? '>' : '.';
      }
    });
  }

  const roads = [...taken].map((k) => k.split(',').map(Number) as [number, number]);

  const put: Put[] = [];
  const add: NonNullable<Screen['add']>[number][] = [];
  // Inner cells row by row, left to right; a door needs the cell below it too.
  const inner: [number, number][] = [];
  for (let y = 1; y < SCREEN_H - 1; y++) for (let x = 1; x < SCREEN_W - 1; x++) inner.push([x, y]);
  const free = (x: number, y: number): boolean => !taken.has(`${x},${y}`) && g[y]![x] === '.';
  let isHome = (_x: number, _y: number): boolean => true;
  const spot = (below: boolean, prefer: (x: number, y: number) => number = () => 0): [number, number] => {
    const open = inner.filter(([x, y]) => free(x, y) && (!below || (y + 1 < SCREEN_H - 1 && free(x, y + 1))));
    // Things stand in the part of the screen that carries its name: the one reached first.
    const other = (x: number, y: number): number => (isHome(x, y) ? 0 : 100);
    open.sort((p, q) => prefer(...p) + other(...p) - prefer(...q) - other(...q));
    const at = open[0];
    if (!at) throw new Error(`${id}: the stand-in is full`);
    take(at[0], at[1]);
    if (below) {
      take(at[0], at[1] + 1);
      // Elbow room, while there is plenty.
      if (open.length > 18) for (const dx of [-1, 0, 1]) for (const dy of [0, 1, 2]) take(at[0] + dx, at[1] + dy);
    }
    return at;
  };
  const rest = [...a.ents];
  const pull = (eid: string): boolean => {
    const n = rest.indexOf(eid);
    if (n >= 0) rest.splice(n, 1);
    return n >= 0;
  };
  // A walk nobody sees without Revelation.
  for (const side of ['n', 'e', 's', 'w'] as Side[]) {
    spans(id, side).forEach(([from, to], n) => {
      if (a.exitInfo[side]?.[n]?.tool !== 'Revelation') return;
      const [x, y] = along(side, from);
      const len = to - from + 1;
      for (let i = from; i <= to; i++) {
        const [cx, cy] = along(side, i);
        g[cy]![cx] = 'x';
      }
      add.push(['patch', `walk_${side}`, x, y, { cond: 'is:revealed', terrain: 0, tile: 'bridge' }, ...(side === 'n' || side === 's' ? [len, 1] as const : [1, len] as const)]);
    });
  }
  // Gates on an edge fill their opening.
  for (const gate of a.gates) {
    if (!gate.edge || !gate.id || !rest.includes(gate.id) || CATALOG.get(gate.id)!.type !== 'obstacle') continue;
    const side = gate.edge as Side;
    const [from, to] = spans(id, side)[0]!;
    const [x, y] = along(side, from);
    const n = to - from + 1;
    put.push([gate.id, x, y, side === 'n' || side === 's' ? { w: n } : { h: n }]);
    pull(gate.id);
  }
  // The stage of the opening is the one stand-in with fixed marks.
  if (id === 'J10') for (const [eid, x, y] of [['fishing_breach', 3, 1], ['intro_fish', 3, 2], ['intro_oswin', 2, 4], ['intro_vaelkor', 7, 5], ['intro_portal', 5, 5], ['to_veil', 5, 6], ['from_veil', 5, 7]] as const) {
    if (eid === 'fishing_breach') g[y]![x] = '~';
    put.push([eid, x, y]);
    take(x, y);
    pull(eid);
  }
  // The front of a dungeon, where the openings leave room for it.
  const stamps: Stamp[] = [];
  divide();
  let landing: readonly [number, number] | null = null;
  const dungeon = /^to_(d0\d)$/.exec(rest.find((e) => e.startsWith('to_d0')) ?? '')?.[1];
  if (dungeon) {
    const { w, h } = gatewaySize(dungeon);
    const fits = (x: number): boolean => {
      for (let j = 0; j < h + 3; j++) for (let i = x; i < x + w; i++) if (taken.has(`${i},${j}`) && (j < h || i === x + (w - 1) / 2)) return false;
      return true;
    };
    const x = Array.from({ length: SCREEN_W - w + 1 }, (_, i) => i).sort((p, q) => Math.abs(p + w / 2 - 5) - Math.abs(q + w / 2 - 5)).find(fits);
    if (x === undefined) throw new Error(`${id}: no room for the front of ${dungeon}`);
    stamps.push(gateway(dungeon, x, 0, true));
    landing = [x + (w - 1) / 2, h];
    for (let j = 0; j < h; j++) for (let i = x; i < x + w; i++) take(i, j);
    for (let j = h; j < h + 3; j++) take(landing[0], j);
    for (const e of [`to_${dungeon}`, `from_${dungeon}`, `poi_${dungeon}`]) pull(e);
  }
  const top = (x: number, y: number): number => y * 2 + (x % 2 === 0 ? 1 : 0); // with a gap between neighbours
  // Doors, stones and caves with the tile below them.
  for (const eid of [...rest]) {
    if (!rest.includes(eid)) continue;
    const pair = eid.startsWith('to_d0') ? eid.replace('to_', 'from_') : eid.startsWith('to_') && eid !== 'to_veil' ? eid.replace('to_', 'out_') : CATALOG.get(eid)?.type === 'waystone' ? `at_${eid}` : '';
    if (pair === '') continue;
    const [x, y] = spot(true, top);
    put.push([eid, x, y], [pair, x, y + 1]);
    if (eid.startsWith('to_')) g[y]![x] = 'E';
    pull(eid);
    pull(pair);
    if (eid === 'to_wb_home' && pull('start')) put.push(['start', x, y + 1]);
    const poi = eid.replace('to_', 'poi_');
    if (pull(poi)) put.push([poi, x, y]);
  }
  for (const eid of rest) {
    const thing = CATALOG.get(eid);
    if (!thing) continue; // the builder says so
    // People stand well away from the ways through.
    const aside = (px: number, py: number): number => -Math.min(...roads.map(([rx, ry]) => Math.abs(rx - px) + Math.abs(ry - py)));
    const far = (px: number, py: number): number => (landing ? (Math.hypot(px - landing[0], py - landing[1]) > 4 && Math.abs(px - landing[0]) >= 2) : px <= 2 || px >= 7) ? 0 : 1;
    const [x, y] = spot(thing.type === 'fishing', thing.type === 'npc' ? aside : /_rift_/.test(eid) ? far : top);
    if (thing.type === 'fishing') g[y]![x] = a.region === 7 ? 'L' : '~';
    if (thing.type === 'boat') g[y]![x] = '~';
    if (thing.type === 'patch' && !/_scar_/.test(eid)) g[y]![x] = 'x';
    if (thing.type === 'mark' || thing.type === 'boat') {
      const far = spot(false, top);
      put.push([eid, x, y, { to: far }]);
    } else put.push([eid, x, y]);
  }
  const foes: (readonly [string, number, number])[] = [];
  for (const [kind, n] of Object.entries(a.enemies)) {
    for (let i = 0; i < n; i++) {
      const [x, y] = spot(false, (px, py) => Math.abs(px - 4.5) + Math.abs(py - 4));
      if (kind === 'snapper') g[y]![x] = '~';
      foes.push([kind, x, y]);
    }
  }
  /** Two parts of a screen are kept apart by what the atlas says: water, a race, a wall with a gate in it, a gap. */
  function divide(): void {
    const gate = a.gates.find((q) => q.splits);
    if (!gate) return;
    const [one, two] = gate.splits!;
    const mouths: [number, number, string][] = [];
    for (const side of ['n', 'e', 's', 'w'] as Side[]) {
      spans(id, side).forEach(([from, to], n) => {
        const part = a.exitInfo[side]?.[n]?.part;
        if (part) for (let i = from; i <= to; i++) mouths.push([...along(side, i, 1), part]);
      });
    }
    const near = (x: number, y: number): string => {
      const d = (part: string): number => Math.min(...mouths.filter((m) => m[2] === part).map((m) => Math.abs(m[0] - x) + Math.abs(m[1] - y)));
      return d(one!) <= d(two!) ? one! : two!;
    };
    isHome = (x, y) => near(x, y) === (gate.splits!.includes(id) ? id : one);
    const line = inner.filter(([x, y]) => near(x, y) === two && !taken.has(`${x},${y}`) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => near(x + dx!, y + dy!) === one));
    const eid = gate.id && rest.includes(gate.id) ? gate.id : null;
    const kind = eid ? CATALOG.get(eid)!.type : '';
    const patch = rest.find((e) => /^patch_/.test(e));
    const char = gate.tool === 'cork vest' ? '~' : gate.tool === 'Frost' ? '}' : kind === 'conduit' || gate.tool === 'Rift' || gate.tool === 'Revelation' ? 'x' : wall;
    for (const [x, y] of line) {
      g[y]![x] = char;
      take(x, y);
    }
    // The gap: a cell of the line with both sides open.
    const gap = line.find(([x, y]) => [[1, 0], [0, 1]].some(([dx, dy]) => [1, -1].every((k) => (g[y + dy! * k]?.[x + dx! * k] ?? wall) === '.')))
      ?? line.find(([x, y]) => g[y]?.[x - 1] === '.' || g[y - 1]?.[x] === '.');
    if (!gap) return;
    const [x, y] = gap;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) take(x + dx!, y + dy!);
    if (kind === 'obstacle') {
      g[y]![x] = '.';
      put.push([eid!, x, y]);
      pull(eid!);
    } else if (kind === 'conduit') {
      add.push(['patch', 'span', x, y, { cond: eid!, terrain: 0, tile: 'bridge' }]);
      const at = inner.find(([cx, cy]) => near(cx, cy) === one && free(cx, cy))!;
      put.push([eid!, ...at]);
      take(...at);
      pull(eid!);
    } else if (gate.tool === 'Revelation') {
      if (patch) {
        put.push([patch, x, y]);
        pull(patch);
      } else add.push(['patch', 'span', x, y, { cond: 'is:revealed', terrain: 0, tile: 'bridge_v' }]);
    } else if (gate.tool === 'Rift') add.push(['patch', 'span', x, y, { cond: 'phase:b', terrain: 0, tile: 'bridge_v' }]);
    else if (gate.oneway && gate.tool === null) g[y]![x] = near(x - 1, y) !== near(x + 1, y) ? '<' : '_';
  }

  return {
    stamps,
    base: GROUND[a.region]!,
    legend: { '#': ROCK[a.region] ?? 'cliff', E: { o: 'door_tile', t: TERRAIN.floor } },
    map: g.map((r) => r.join('')),
    put, foes, add,
  };
}
