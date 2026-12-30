// Where the sickness may grow, and how sick each place is: worked out from the
// map alone (its tiles, its things, the doors of its rooms) and never written
// down anywhere. Nothing here draws, and nothing here touches the game.

import { TERRAIN } from '../../core/terrain';
import type { GameMap } from '../../core/mapFormat';

/** What a cell is to it: bare floor, a face it climbs, a thing it runs under, water, never at all, under and unseen (cheap: an opening), the front of a dungeon over its door, under and unseen (dear: something that matters lies there). */
export const LIE = { open: 0, climb: 1, under: 2, wet: 3, never: 4, pass: 5, mouth: 6, skip: 7 } as const;
/** Cells on which not one pixel of it may lie. */
export const isShut = (t: number): boolean => t === LIE.never || t === LIE.pass || t === LIE.skip;

export interface Heart { x: number; y: number; /** 1 to 8. */ who: number }
export interface Land {
  map: GameMap;
  wild: boolean;
  lie: Uint8Array;
  /** Room of each cell, or -1 (dungeons). */
  room: Int16Array;
  /** How sick each room is, 0 to 1. */
  ill: number[];
  hearts: Heart[];
  /** Cells in the middle of a village, and all of the first shore: nothing of it, not even in the leaves. */
  clean: Uint8Array;
  /** Something that matters or hurts: no growth, and nothing that sits on a wall right beside it. */
  dear: Uint8Array;
  /** Below: a piece of wall that stands free in a room. What runs there lies flat, or it would look like more wall. */
  isle: Uint8Array;
  /** Something stands here that hides what runs under it (a trunk does not). */
  hid: Uint8Array;
  /** The first village, the first shore and the way between them, all of it: round them the land sickens slowly, step by step. */
  home: Uint8Array;
}

/** Trees, stumps, logs and bushes: it runs round their feet. */
export const TREES = /^(tree|pine|snow_pine|dead_tree|palm|veil_tree|swamp_tree|cactus|bush|snow_bush|berry_|birch|oak[lr]_|elder_|willow|dead_bush|thorn_bush|stump$|greatstump_|rootplate|root(se|sw|loop)|log_|fallen_log|brash|bent|mangrove|nesttree_|charstump|glasstree_|bramble|fern_high)/;
/** Faces of rock and old stone out of doors: up these it climbs. */
const ROCK = /^(cliff|stone_wall|ruin_wall|boulder|rock|moss_rock|snow_rock|lava_rock|vine_wall|landslide_|broken_pillar|pillar|causeruin_|front_d0\d_|d0\d_wall|fallen_block|tomb|statue|monument)/;
/** Things a hand wants, a spell answers to or an eye reads: well away from these, in the wild and below. */
const DEAR_OBJECT = /torch(?!_bracket)|brazier|candle|rune|mosaic|(?<!floor_)crack|plaque|conduit|coil|pipe|grate|drain|magma|waterfall|window|crystal|shard|gear|seam|sign|post|machine|minecart|stairs|lamp|lantern|fire|well|cave_|mouth|door|gate|menhir|round_|round|bridge|ore|sluice|wheel|crane|bell|kiln|vent|plate|switch|mushroom_glow|ice_pillar|corruption|rift/;
/** What people made and use. */
const HOMES = /^(roof|wall_(wood|stone|sand|leaf|reed|ember|log)|chimney|fence|stall|bench|cart|market|front_(hall|c12|wing|tower|step)|cottage|oakhouse|stumpshop|turfhut|bower|hut|shrine|mill|watermill|sail|digcabin|birdhide|icestore|boat|keelboats|dock|table|chair|stool|bed|crate|barrel|sack|urn|pot|yard|garden|crop|turnip|beans|hay|woodpile|trough|kennel|coop|beehive|sheep|scarecrow|anvil|forge|skydoor|beacontower)/;
/** Things the sickness does not mind lying near: creatures, marks for the hero's own scripts, and what only a map or a scene knows. */
const QUIET = new Set(['room', 'spawn', 'poi', 'trigger', 'enemy', 'critter', 'lesson', 'boss', 'transition']);
const FLOOR_DEAR = /^d05_floor2|ice|current|conveyor|glass|wood_floor|carpet|bridge/;

export const objectAt = (m: GameMap, x: number, y: number): string => (x < 0 || y < 0 || x >= m.width || y >= m.height ? '' : (m.palette[(m.layers.objects[y * m.width + x] ?? 0) - 1] ?? ''));

/** Rooms of a dungeon by the number of doors between each and the gateway, over all its floors: `map id/room id` -> steps. */
export function doorsAway(maps: readonly GameMap[]): Map<string, number> {
  const roomsOf = (m: GameMap): { key: string; x: number; y: number; w: number; h: number }[] => m.entities.filter((e) => e.type === 'room').map((e) => ({ key: `${m.id}/${e.id}`, x: e.x, y: e.y, w: e.w, h: e.h }));
  const next = new Map<string, Set<string>>(), all: string[] = [];
  const join = (a: string, b: string): void => { if (a === b) return; (next.get(a) ?? next.set(a, new Set()).get(a)!).add(b); (next.get(b) ?? next.set(b, new Set()).get(b)!).add(a); };
  let from = '';
  const spots = new Map<string, string>();
  for (const m of maps) {
    const rooms = roomsOf(m), at = (x: number, y: number): string => rooms.find((r) => x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h)?.key ?? '';
    for (const r of rooms) all.push(r.key);
    const way = new Uint8Array(m.width * m.height);
    for (let i = 0; i < way.length; i++) if (m.collision[i] !== TERRAIN.solid) way[i] = 1;
    for (const e of m.entities) {
      if (e.type === 'door' || e.type === 'obstacle') for (let y = e.y; y < e.y + e.h; y++) for (let x = e.x; x < e.x + e.w; x++) way[y * m.width + x] = 1;
      if (e.type === 'relic') from = at(e.x, e.y);
      if (e.type === 'spawn') spots.set(`${m.id}/${e.id}`, at(e.x, e.y));
    }
    for (let y = 0; y < m.height; y++) for (let x = 0; x < m.width; x++) {
      if (!way[y * m.width + x]) continue;
      const a = at(x, y);
      if (a === '') continue;
      if (x + 1 < m.width && way[y * m.width + x + 1]) { const b = at(x + 1, y); if (b !== '') join(a, b); }
      if (y + 1 < m.height && way[(y + 1) * m.width + x]) { const b = at(x, y + 1); if (b !== '') join(a, b); }
    }
  }
  for (const m of maps) for (const e of m.entities) {
    if (e.type !== 'transition') continue;
    const to = spots.get(`${String(e.props.targetMap)}/${String(e.props.targetSpawn)}`), rooms = roomsOf(m);
    const own = rooms.find((r) => e.x >= r.x && e.y >= r.y && e.x < r.x + r.w && e.y < r.y + r.h)?.key;
    if (to && own) join(own, to);
  }
  const out = new Map<string, number>(), line = [from];
  out.set(from, 0);
  for (let i = 0; i < line.length; i++) for (const b of next.get(line[i]!) ?? []) if (!out.has(b)) { out.set(b, out.get(line[i]!)! + 1); line.push(b); }
  // (A room nobody can walk to is as far as the furthest.)
  const far = Math.max(...out.values());
  for (const k of all) if (!out.has(k)) out.set(k, far);
  out.delete('');
  return out;
}

/** Rows and columns a block may be pushed along (or a statue of the temple slides): its own, and those through every plate and hole that waits for one. */
function lanes(map: GameMap, dear: Uint8Array): void {
  const w = map.width, room = (x: number, y: number): string => map.entities.find((e) => e.type === 'room' && x >= e.x && y >= e.y && x < e.x + e.w && y < e.y + e.h)?.id ?? '';
  const homes = new Set<string>();
  const cross = (x0: number, y0: number, on: boolean): void => {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) for (let x = x0, y = y0; ; x += dx, y += dy) {
      if (x < 0 || y < 0 || x >= w || y >= map.height || (on && room(x, y) !== room(x0, y0)) || Math.abs(x - x0) + Math.abs(y - y0) > 9) break;
      if (map.collision[y * w + x] === TERRAIN.solid && (x !== x0 || y !== y0)) break;
      dear[y * w + x] = 1;
    }
  };
  for (const e of map.entities) if (e.type === 'block' || e.type === 'stoneguard') { homes.add(room(e.x, e.y)); cross(e.x, e.y, true); }
  for (const e of map.entities) if (e.type === 'plate' && homes.has(room(e.x, e.y))) cross(e.x, e.y, true);
}

/** `busy`: cells where wires, chains and the lines of plates run. `kin`: every floor of this dungeon. */
export function survey(...of: Parameters<typeof surveying>): Land { const w = surveying(...of); for (;;) { const r = w.next(); if (r.done) return r.value; } }
/** The same in slices. */
export function* surveying(map: GameMap, busy: Iterable<{ x: number; y: number }>, kin: readonly GameMap[]): Generator<void, Land> {
  const w = map.width, h = map.height, n = w * h, wild = map.kind === 'overworld';
  const lie = new Uint8Array(n), dear = new Uint8Array(n), clean = new Uint8Array(n), pass = new Uint8Array(n), hearts: Heart[] = [];
  const mark = (to: Uint8Array, e: { x: number; y: number; w: number; h: number }): void => { for (let y = Math.max(0, e.y); y < Math.min(h, e.y + e.h); y++) for (let x = Math.max(0, e.x); x < Math.min(w, e.x + e.w); x++) to[y * w + x] = 1; };
  for (const e of map.entities) {
    if (e.type === 'door' || e.type === 'transition') mark(pass, e);
    if (!QUIET.has(e.type)) mark(dear, e);
    // (A tablet: all of its slab, a cell on each side, and the floor where he stands before it.)
    if (e.type === 'tablet') mark(dear, { x: e.x - 1, y: e.y - 1, w: e.w + 2, h: e.h + 3 });
  }
  for (const c of busy) if (c.x >= 0 && c.y >= 0 && c.x < w && c.y < h) dear[c.y * w + c.x] = 1;
  yield;
  lanes(map, dear);
  yield;
  const home = new Uint8Array(n);
  const mouth = new Uint8Array(n), room = new Int16Array(n).fill(-1), ill: number[] = [];
  if (wild) {
    const towns = String(map.properties.townScreens ?? ''), start = map.entities.find((e) => e.id === 'start');
    const screen = (x: number, y: number): number => Math.floor(y / 9) * Math.floor(w / 10) + Math.floor(x / 10);
    const first = start ? (towns[screen(start.x, start.y)] ?? '') : '', fish = map.entities.find((e) => e.id === 'intro_fish'), shore = fish ? screen(fish.x, fish.y) : -1;
    // The screens on the way from that village to that shore, his very first steps out of doors: side by side with both.
    const cols = Math.floor(w / 10), own = (k: number): boolean => k >= 0 && (k === shore || (first !== '' && first !== '.' && towns[k] === first));
    const way = (k: number): boolean => k % cols > 0 && k % cols < cols - 1 && own(k - 1) && own(k + 1) && (k - 1 === shore || k + 1 === shore);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const t = towns[screen(x, y)] ?? '.', i = x % 10, j = y % 9;
      // the first village: nothing. Other villages: a finger over the edge at most.
      // (and nothing on the shore where it all begins, and ends)
      if (own(screen(x, y)) || way(screen(x, y))) home[y * w + x] = 1;
      if (home[y * w + x] || (t !== '.' && Math.min(i, 9 - i, j, 8 - j) > 0)) clean[y * w + x] = 1;
    }
    for (const e of map.entities) {
      const d = /^to_d0(\d)$/.exec(e.id);
      if (d) { hearts.push({ x: e.x, y: e.y, who: Number(d[1]) }); for (let i = 0; i < 2; i++) mouth[(e.y - i) * w + e.x] = 1; }
    }
  } else {
    const steps = doorsAway(kin), most = Math.max(1, ...steps.values()), who = Number(/\d/.exec(String(map.properties.dungeon ?? '')[2] ?? '')?.[0] ?? 0);
    const rooms = map.entities.filter((e) => e.type === 'room');
    rooms.forEach((r, k) => {
      ill.push(1 - 0.74 * ((steps.get(`${map.id}/${r.id}`) ?? most) / most) ** 0.85);
      for (let y = r.y; y < Math.min(h, r.y + r.h); y++) for (let x = r.x; x < Math.min(w, r.x + r.w); x++) room[y * w + x] = k;
    });
    const at = (key: string): number => steps.get(key) ?? 99;
    const relic = map.entities.find((e) => e.type === 'relic');
    // (the gateway is a ring in the wall behind the stone: src/game/bossend.ts)
    const into: Record<string, readonly [number, number]> = { n: [0, -1], e: [1, 0], w: [-1, 0], s: [0, 1] };
    if (relic) { const [dx, dy] = into[String(relic.props.wall)] ?? into.n!; hearts.push({ x: relic.x + dx, y: relic.y + dy, who }); }
    else {
      // on the other floors it comes down (or up) the stairs that lead to it
      let best: { x: number; y: number; s: number } | null = null;
      for (const e of map.entities) {
        const to = e.type === 'transition' ? kin.find((m) => m.id === e.props.targetMap) : undefined, spot = to?.entities.find((o) => o.id === e.props.targetSpawn);
        const r = spot && to!.entities.find((o) => o.type === 'room' && spot.x >= o.x && spot.y >= o.y && spot.x < o.x + o.w && spot.y < o.y + o.h);
        if (!r) continue;
        const s = at(`${to!.id}/${r.id}`);
        if (!best || s < best.s) best = { x: e.x, y: e.y, s };
      }
      if (best) hearts.push({ x: best.x, y: best.y, who });
    }
  }
  yield;
  // What each kind of tile is to it (asked once per kind, not once per cell).
  const pal = ['', ...map.palette], of = (r: RegExp): Uint8Array => Uint8Array.from(pal, (p) => (r.test(p) ? 1 : 0));
  const dearObject = of(DEAR_OBJECT), front = of(/^front_d0/), dearTop = of(/well|sign|lamp|lantern|awning|door/), dearFloor = of(FLOOR_DEAR), homes = of(HOMES), trees = of(TREES), rock = of(ROCK), water = of(/^(water|shallows)$/), lava = of(/^lava$/), plainWall = of(/^d0\d_wall$|^wall_(roots|moss|torch_bracket|niche|banner|shackles|skull_shelf|icicles)$/);
  const { ground, objects, foreground } = map.layers;
  yield;
  for (let i = 0; i < n; i++) {
    const t = map.collision[i]!, o = objects[i]!, g = ground[i]!;
    if (!front[o] && (dearObject[o] || dearTop[foreground[i]!])) dear[i] = 1;
    lie[i] = clean[i] ? LIE.never
      : mouth[i] ? LIE.mouth
      : pass[i] ? LIE.pass
      : wild ? (
        dear[i] || homes[o] || dearFloor[g] || (lava[g] && !rock[o]) ? LIE.never
        : t === TERRAIN.solid ? (trees[o] || o === 0 ? LIE.under : rock[o] ? LIE.climb : water[g] ? LIE.wet : LIE.under)
        : t === TERRAIN.deep || t === TERRAIN.shallow ? LIE.wet
        : t === TERRAIN.floor ? LIE.open : LIE.never)
      : dear[i] || dearFloor[g] ? LIE.skip
      // (still water in a dungeon: the same skin as on the lake. What flows is left alone.)
      : water[g] && (t === TERRAIN.deep || t === TERRAIN.shallow) ? LIE.wet
      : t === TERRAIN.solid ? (plainWall[o] ? LIE.climb : LIE.under)
      : t === TERRAIN.floor ? LIE.open : LIE.skip;
  }
  yield;
  const hid = new Uint8Array(n), isle = new Uint8Array(n);
  for (let i = 0; i < n; i++) if (lie[i] === LIE.under && objects[i] && !trees[objects[i]!]) hid[i] = 1;
  if (!wild) {
    // walls that hang together with the walls round the room; the small pieces that do not are islands
    const seen = new Uint8Array(n), hard = (i: number): boolean => lie[i] === LIE.climb || lie[i] === LIE.under;
    for (let i = 0; i < n; i++) {
      if (seen[i] || room[i]! < 0 || !hard(i)) continue;
      const own = room[i]!, line = [i];
      let edge = false;
      seen[i] = 1;
      for (let q = 0; q < line.length; q++) {
        const c = line[q]!, x = c % w, y = (c / w) | 0;
        for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          const u = x + a, v = y + b, o = v * w + u;
          if (u < 0 || v < 0 || u >= w || v >= h || room[o] !== own) { edge = true; continue; }
          if (!seen[o] && hard(o)) { seen[o] = 1; line.push(o); }
        }
      }
      if (!edge && line.length < 9) for (const c of line) isle[c] = 1;
    }
  }
  for (const c of hearts) if (!wild) lie[c.y * w + c.x] = LIE.pass;
  return { home, map, wild, lie, room, ill, hearts, clean, dear, isle, hid };
}
