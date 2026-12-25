// Reachability analysis for the overworld: a flood fill over terrain that
// knows which spells the player owns. Used by the generator (to prove the
// gating while it builds) and by tests/overworld.test.ts (to prove it on the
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
  width: number;
  height: number;
  collision: ArrayLike<number>;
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
const SOLID_TYPES = new Set(['sign', 'npc', 'chest', 'waystone', 'rest', 'block', 'door', 'torch', 'turbine', 'conduit', 'switch']);

/** Could this condition become true for a player owning `spells`? */
export function condPossible(cond: unknown, spells: ReadonlySet<string>): boolean {
  if (typeof cond !== 'string' || cond === '') return true;
  return cond.split('|').some((alt) =>
    alt.split(',').every((raw) => {
      const term = raw.trim();
      if (term === 'is:revealed') return spells.has('revelation');
      if (term.startsWith('spell:')) return spells.has(term.slice(6));
      if (term === 'phase:b') return spells.has('rift');
      return true; // flags, quests, tiers: not modelled, assumed attainable
    }),
  );
}

/** Terrain per cell after applying every patch the player could switch on. */
export function effectiveTerrain(map: ReachMap, spells: ReadonlySet<string>): Uint8Array {
  const t = Uint8Array.from(map.collision as ArrayLike<number>);
  for (const e of map.entities) {
    if (e.type !== 'patch' || !condPossible(e.props.cond, spells)) continue;
    const k = Number(e.props.terrain ?? 0);
    for (let y = e.y; y < e.y + e.h; y++) for (let x = e.x; x < e.x + e.w; x++) t[y * map.width + x] = k;
  }
  return t;
}

/**
 * Flood fill from (sx, sy). Walking, wading and swimming are always allowed;
 * `current` only with Frost (it freezes); solid, pits and lava never.
 * Obstacles block unless their `weak` spell is owned. Blink hops up to three
 * tiles over anything that is not solid. Returns 1 for every reached cell.
 */
export function reach(map: ReachMap, sx: number, sy: number, spells: ReadonlySet<string>): Uint8Array {
  const { width: W, height: H } = map;
  const terr = effectiveTerrain(map, spells);
  const block = new Uint8Array(W * H); // 1 = solid body, 2 = spell obstacle still standing
  for (const e of map.entities) {
    if (e.x < 0 || e.y < 0 || e.x >= W || e.y >= H) continue;
    if (e.props.hidden === true || e.props.phase === 'b') continue;
    if (e.type === 'obstacle') {
      if (!spells.has(String(e.props.weak ?? 'flame'))) block[e.y * W + e.x] = 2;
    } else if (SOLID_TYPES.has(e.type)) block[e.y * W + e.x] = 1;
  }
  const stand = (i: number): boolean => {
    const k = terr[i]!;
    return block[i] === 0 && (k === FLOOR || k === SHALLOW || k === DEEP || k === ICE || k === POISON || (k === CURRENT && spells.has('frost')));
  };
  const seen = new Uint8Array(W * H);
  const start = sy * W + sx;
  if (!stand(start)) return seen;
  const queue = new Int32Array(W * H);
  let head = 0;
  let tail = 0;
  queue[tail++] = start;
  seen[start] = 1;
  const blink = spells.has('blink');
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
  while (head < tail) {
    const i = queue[head++]!;
    const x = i % W;
    const y = (i - x) / W;
    for (const [dx, dy] of dirs) {
      for (let d = 1; d <= (blink ? 3 : 1); d++) {
        const nx = x + dx * d;
        const ny = y + dy * d;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) break;
        const j = ny * W + nx;
        if (terr[j] === SOLID || block[j] === 2) break; // blink never passes walls or obstacles
        if (d > 1 && block[j] === 1) continue;
        if (!seen[j] && stand(j)) {
          seen[j] = 1;
          queue[tail++] = j;
        }
      }
    }
  }
  return seen;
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
