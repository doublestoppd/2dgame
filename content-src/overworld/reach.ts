// Reachability analysis for the overworld: a flood fill over terrain that
// knows which tools the player owns: spells by name, 'strike' (the wand) and
// 'vest' (the cork vest). Used by tests/overworld.test.ts (to prove it on the
// shipped JSON).

export interface ReachEntity {
  id: string;
  type: string;
  x: number;
  y: number;
  w: number;
  h: number;
  props: Record<string, string | number | boolean>;
}

export interface ReachMap {
  id?: string;
  width: number;
  height: number;
  collision: ArrayLike<number>;
  /** With both of these the one-way ledges are known too. */
  palette?: readonly string[];
  layers?: { objects: ArrayLike<number> };
  entities: readonly ReachEntity[];
}

const FLOOR = 0;
const SOLID = 1;
const DEEP = 2;
const SHALLOW = 3;
const POISON = 6;
const CURRENT = 7;
const ICE = 8;

/** Entity types that are solid bodies in the game (see behaviors.ts). */
const SOLID_TYPES = new Set(['sign', 'npc', 'chest', 'waystone', 'rest', 'block', 'door', 'torch', 'turbine', 'conduit', 'switch', 'bell']);

/** Flags that only a certain tool can set: a gate taken away (`gone.<map>.<id>`), a conduit switched on, bells rung together, a plate that has to stay down behind him. */
export function flagTools(map: ReachMap): Map<string, string> {
  const need = new Map<string, string>();
  for (const e of map.entities) {
    if (e.type === 'obstacle') need.set(`gone.${map.id ?? 'overworld'}.${e.id}`, String(e.props.weak ?? 'flame'));
    if (e.type === 'conduit') need.set(String(e.props.flag ?? ''), 'lightning');
    if (e.type === 'bell' && map.entities.some((o) => o !== e && o.type === 'bell' && o.props.set === e.props.set && e.props.set)) need.set(String(e.props.set), 'echo');
    if (e.type === 'plate' && e.props.latch !== true) need.set(String(e.props.flag ?? ''), 'echo');
    if (e.type === 'torch') need.set(String(e.props.flag ?? ''), 'flame');
  }
  return need;
}

/** Could this condition become true for a player owning `spells`? */
export function condPossible(cond: unknown, spells: ReadonlySet<string>, need?: ReadonlyMap<string, string>): boolean {
  if (typeof cond !== 'string' || cond === '') return true;
  return cond.split('|').some((alt) =>
    alt.split(',').every((raw) => {
      const term = raw.trim();
      if (term === 'is:revealed') return spells.has('revelation');
      if (term.startsWith('spell:')) return spells.has(term.slice(6));
      if (term === 'has_vest') return spells.has('vest');
      const tool = need?.get(term);
      if (tool !== undefined) return spells.has(tool);
      return true; // flags, quests, tiers: not modelled, assumed attainable
    }),
  );
}

/** Terrain per cell after applying every patch the player could switch on. */
export function effectiveTerrain(map: ReachMap, spells: ReadonlySet<string>): Uint8Array {
  const t = Uint8Array.from(map.collision as ArrayLike<number>);
  const need = flagTools(map);
  for (const e of map.entities) {
    if (e.type !== 'patch' || !condPossible(e.props.cond, spells, need)) continue;
    const k = Number(e.props.terrain ?? 0);
    for (let y = e.y; y < e.y + e.h; y++) for (let x = e.x; x < e.x + e.w; x++) t[y * map.width + x] = k;
  }
  return t;
}

/**
 * Every way on from a cell, one step at a time. Walking and wading are always
 * allowed, swimming with the vest, ledges from their high side; fast water only
 * with Frost (it freezes); solid, pits and lava never. Obstacles block unless
 * their `weak` spell is owned. Blink hops up to three tiles over anything that
 * is not solid.
 */
export function moves(map: ReachMap, spells: ReadonlySet<string>): { stand: (i: number) => boolean; from: (i: number, visit: (j: number) => void) => void } {
  const { width: W, height: H } = map;
  const terr = effectiveTerrain(map, spells);
  const need = flagTools(map);
  const block = new Uint8Array(W * H); // 1 = solid body, 2 = spell obstacle still standing
  for (const e of map.entities) {
    if (e.x < 0 || e.y < 0 || e.x >= W || e.y >= H) continue;
    if (e.props.hidden === true) continue;
    if (e.type === 'obstacle') {
      if (!spells.has(String(e.props.weak ?? 'flame'))) for (let y = e.y; y < e.y + e.h; y++) for (let x = e.x; x < e.x + e.w; x++) block[y * W + x] = 2;
    } else if (e.type === 'door' && e.props.lock === 'cond') {
      if (!condPossible(e.props.cond, spells, need)) block[e.y * W + e.x] = 2;
    } else if (SOLID_TYPES.has(e.type) && e.props.flat !== true) block[e.y * W + e.x] = 1;
  }
  const stand = (i: number): boolean => {
    const k = terr[i]!;
    return block[i] === 0 && (k === FLOOR || k === SHALLOW || (k === DEEP && spells.has('vest')) || k === ICE || k === POISON || (k === CURRENT && spells.has('frost')));
  };
  const ledge = (i: number, dx: number, dy: number): boolean => {
    const tile = map.palette && map.layers ? map.palette[map.layers.objects[i]! - 1] : undefined;
    return (tile === 'ledge_s' && dy === 1) || (tile === 'ledge_w' && dx === -1) || (tile === 'ledge_e' && dx === 1);
  };
  const blink = spells.has('blink');
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
  const from = (i: number, visit: (j: number) => void): void => {
    const x = i % W;
    const y = (i - x) / W;
    for (const [dx, dy] of dirs) {
      for (let d = 1; d <= (blink ? 3 : 1); d++) {
        const nx = x + dx * d;
        const ny = y + dy * d;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) break;
        const j = ny * W + nx;
        if (d === 1 && ledge(j, dx, dy)) {
          // Down over the step (or several in a row) and never back.
          let lx = nx;
          let ly = ny;
          while (lx >= 0 && ly >= 0 && lx < W && ly < H && ledge(ly * W + lx, dx, dy)) {
            lx += dx;
            ly += dy;
          }
          if (lx >= 0 && ly >= 0 && lx < W && ly < H && stand(ly * W + lx)) visit(ly * W + lx);
          break;
        }
        if (terr[j] === SOLID || block[j] === 2) break; // blink never passes walls or obstacles
        if (d > 1 && block[j] === 1) continue;
        if (stand(j)) visit(j);
      }
    }
  };
  return { stand, from };
}

/** Flood fill from (sx, sy); see `moves` for what counts as a step. Returns 1 for every reached cell. */
export function reach(map: ReachMap, sx: number, sy: number, spells: ReadonlySet<string>): Uint8Array {
  const { stand, from } = moves(map, spells);
  const seen = new Uint8Array(map.width * map.height);
  const start = sy * map.width + sx;
  if (!stand(start)) return seen;
  const todo = [start];
  seen[start] = 1;
  while (todo.length > 0) {
    from(todo.pop()!, (j) => {
      if (seen[j]) return;
      seen[j] = 1;
      todo.push(j);
    });
  }
  return seen;
}

/** Cells that can be reached from (sx, sy) but from which there is no way back to it: places to get stuck. */
export function traps(map: ReachMap, sx: number, sy: number, spells: ReadonlySet<string>): number[] {
  const seen = reach(map, sx, sy, spells);
  const { from } = moves(map, spells);
  const into = new Map<number, number[]>();
  seen.forEach((v, i) => {
    if (v) from(i, (j) => into.set(j, [...(into.get(j) ?? []), i]));
  });
  const start = sy * map.width + sx;
  const home = new Set([start]);
  const todo = [start];
  while (todo.length > 0) {
    for (const i of into.get(todo.pop()!) ?? []) {
      if (home.has(i)) continue;
      home.add(i);
      todo.push(i);
    }
  }
  return [...seen].flatMap((v, i) => (v && !home.has(i) ? [i] : []));
}

/** True when the cell or one of its four neighbours was reached. */
export function touched(seen: Uint8Array, width: number, x: number, y: number): boolean {
  const h = seen.length / width;
  for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    const nx = x + dx;
    const ny = y + dy;
    if (nx >= 0 && ny >= 0 && nx < width && ny < h && seen[ny * width + nx]) return true;
  }
  return false;
}
