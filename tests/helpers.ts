// Shared helpers for simulation tests: build a Game from maps and drive it
// with scripted input, no browser needed.

import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PLAYER, SIM_DT, TILE } from '../src/core/config';
import { InputTracker, type Action } from '../src/core/input';
import { createEmptyMap, parseMap, type GameMap } from '../src/core/mapFormat';
import { Game } from '../src/game/game';

/** Every shipped map from public/maps (run `npm run build:maps` first). */
export function shippedMaps(): Map<string, GameMap> {
  const dir = resolve(import.meta.dirname, '../public/maps');
  const maps = new Map<string, GameMap>();
  for (const f of readdirSync(dir)) {
    if (!f.endsWith('.json') || f === 'index.json') continue;
    const r = parseMap(readFileSync(resolve(dir, f), 'utf8'));
    if (!r.map) throw new Error(`${f}: ${r.issues.map((i) => i.message).join(' ')}`);
    maps.set(r.map.id, r.map);
  }
  return maps;
}

/** An empty floor map with one spawn "s" (tile coords). */
export function openMap(w = 20, h = 20, sx = 10, sy = 10): GameMap {
  const m = createEmptyMap('test', '', w, h, 't');
  m.entities.push({ id: 's', type: 'spawn', x: sx, y: sy, w: 1, h: 1, props: {} });
  return m;
}

export interface Sim {
  g: Game;
  input: InputTracker;
  /** Advance n frames holding a direction and/or buttons. */
  step(n?: number, move?: { x: number; y: number }, held?: Action[]): void;
  /** Press a button for one frame, then release for one frame. */
  press(a: Action): void;
  /** Put the player's feet on a tile. */
  place(tx: number, ty: number): void;
  /** Press interact until no dialogue / cutscene is running. */
  skipText(max?: number): void;
}

/** Wrap an existing game in the scripted-input driver. */
export function drive(g: Game): Sim {
  const input = new InputTracker();
  const s: Sim = {
    g,
    input,
    step(n = 1, move = { x: 0, y: 0 }, held = []) {
      for (let i = 0; i < n; i++) {
        input.update({ move, held: new Set(held) });
        g.update(SIM_DT, input);
      }
    },
    press(a) {
      s.step(1, { x: 0, y: 0 }, [a]);
      s.step(1);
    },
    place(tx, ty) {
      g.p.x = tx * TILE + (TILE - PLAYER.hitboxW) / 2;
      g.p.y = ty * TILE + TILE - PLAYER.hitboxH;
    },
    skipText(max = 400) {
      for (let i = 0; i < max && (g.script.active || g.fade); i++) {
        s.press('interact');
        s.step(4);
      }
    },
  };
  return s;
}

/** Start a game already in play mode (no title screen, no intro). */
export function sim(maps: Map<string, GameMap> | GameMap, startMap = '', startSpawn = 's'): Sim {
  const all = maps instanceof Map ? maps : new Map([[maps.id, maps]]);
  const g = new Game(all, { startMap: startMap || [...all.keys()][0]!, startSpawn, playtest: true });
  const input = new InputTracker();
  g.newGame('Tester', 'Dog');
  g.setFlag('has_wand');
  g.setFlag('has_vest'); // most tests start past dungeon 1; tests/world_engine.test.ts covers life without it
  g.ui.open('none');
  g.mode = 'play';
  const s: Sim = {
    g,
    input,
    step(n = 1, move = { x: 0, y: 0 }, held = []) {
      for (let i = 0; i < n; i++) {
        input.update({ move, held: new Set(held) });
        g.update(SIM_DT, input);
      }
    },
    press(a) {
      s.step(1, { x: 0, y: 0 }, [a]);
      s.step(1);
    },
    place(tx, ty) {
      g.p.x = tx * TILE + (TILE - PLAYER.hitboxW) / 2;
      g.p.y = ty * TILE + TILE - PLAYER.hitboxH;
    },
    skipText(max = 400) {
      for (let i = 0; i < max && (g.script.active || g.fade); i++) {
        s.press('interact');
        s.step(4);
      }
    },
  };
  s.step(1);
  return s;
}

// ---------------------------------------------------------------------------
// Real-movement helpers (used by the end-to-end playthrough, tests/e2e*.ts).
// They drive the game only through input: an analog stick for walking and
// button presses for everything else.

export type Dir = 'up' | 'down' | 'left' | 'right';
export const DIR_VEC: Record<Dir, { x: number; y: number }> = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
const WALKABLE = new Set([0, 2, 3, 8]); // floor, deep (with the vest), shallows, ice

/** Tile under the centre of the player's hitbox. */
export function tileOf(g: Game): [number, number] {
  return [Math.floor((g.p.x + PLAYER.hitboxW / 2) / TILE), Math.floor((g.p.y + PLAYER.hitboxH / 2) / TILE)];
}

/** Would the hero's box at (x, y) be inside the body of a boss (he is pushed out of those; see BOSS_BODY in game.ts)? */
export function insideBoss(g: Game, x: number, y: number): boolean {
  for (const a of g.actors) {
    const c = g.bossCore(a);
    if (c && x < c.x + c.w && x + PLAYER.hitboxW > c.x && y < c.y + c.h && y + PLAYER.hitboxH > c.y) return true;
  }
  return false;
}

/** Can the hero stand on this tile right now (terrain, solid things, doors to elsewhere)? */
export function tileFree(g: Game, tx: number, ty: number): boolean {
  const kind = g.terrain(tx, ty);
  if (!WALKABLE.has(kind) || (kind === 2 && !g.canSwim)) return false;
  const x = tx * TILE;
  const y = ty * TILE;
  // A strolling villager lets the hero by when he leans on him (BEHAVIORS.npc).
  for (const a of g.actors) if (a.solid && !(a.type === 'npc' && a.props.wander === true) && !a.off && !a.dead && !a.remove && a.x < x + TILE && a.x + a.w > x && a.y < y + TILE && a.y + a.h > y) return false;
  return true;
}

/**
 * Breadth-first path over tiles (4 directions) from the hero's tile to a
 * goal. `open` decides which tiles may be entered; by default those that are
 * free right now. Tiles holding a transition are avoided unless they are the
 * goal. Returns the tiles after the start, or null.
 */
export function findPath(g: Game, goal: readonly [number, number], open: (tx: number, ty: number) => boolean = (x, y) => tileFree(g, x, y)): [number, number][] | null {
  const W = g.map.width;
  const H = g.map.height;
  const [sx, sy] = tileOf(g);
  const start = sy * W + sx;
  const end = goal[1] * W + goal[0];
  if (start === end) return [];
  const doors = new Set<number>();
  for (const t of g.transitions) for (let y = t.y; y < t.y + t.h; y++) for (let x = t.x; x < t.x + t.w; x++) doors.add(y * W + x);
  const prev = new Int32Array(W * H).fill(-1);
  const queue = new Int32Array(W * H);
  let head = 0;
  let tail = 0;
  queue[tail++] = start;
  prev[start] = start;
  while (head < tail) {
    const i = queue[head++]!;
    if (i === end) break;
    const x = i % W;
    const y = (i - x) / W;
    for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]] as const) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const j = ny * W + nx;
      if (prev[j] !== -1 || (doors.has(j) && j !== end) || !open(nx, ny)) continue;
      prev[j] = i;
      queue[tail++] = j;
    }
  }
  if (prev[end] === -1) return null;
  const path: [number, number][] = [];
  for (let i = end; i !== start; i = prev[i]!) path.push([i % W, Math.floor(i / W)]);
  return path.reverse();
}

export interface WalkOptions {
  /** Tiles the route may use although they are closed right now (a spell gate the caller will open). */
  open?: (tx: number, ty: number) => boolean;
  /**
   * Called when the next tile of the route cannot be entered yet; the hero
   * already faces it. Do whatever opens it (cast a spell...). Return false to give up.
   */
  gate?: (tx: number, ty: number, dir: Dir) => boolean;
  /** Called every frame (e.g. to keep a test hero alive). */
  tick?: () => void;
  maxFrames?: number;
}

/**
 * Walk to a tile for real: plan a route, then hold the stick along it frame
 * by frame through the normal movement and collision code. Dialogue that
 * starts on the way is read through with the confirm button. Stops early
 * when the map changes. Returns true when the hero stands on the goal tile
 * (or the map changed because the goal was a doorway).
 */
export function walkTo(s: Sim, goal: readonly [number, number], o: WalkOptions = {}): boolean {
  const g = s.g;
  const map = g.map;
  const shut = new Set<number>(); // tiles found blocked while walking (a wandering villager...)
  const free = (x: number, y: number): boolean => !shut.has(y * map.width + x) && (tileFree(g, x, y) || (o.open?.(x, y) ?? false));
  let waits = 0;
  const plan = (): [number, number][] | null => {
    for (;;) {
      const found = findPath(g, goal, free);
      // Villagers in the way of the only route: do what a player does, wait for them to move on and look again.
      if (found || shut.size === 0 || ++waits > 20 || g.map !== map) return found;
      shut.clear();
      for (let n = 0; n < 30; n++) {
        o.tick?.();
        s.step(1);
      }
    }
  };
  let path = plan();
  if (!path) return false;
  let still = 0;
  for (let f = 0; f < (o.maxFrames ?? 60 * 600); f++) {
    o.tick?.();
    if (g.map !== map) return true;
    if (g.fade || g.slide) {
      s.step(1);
      continue;
    }
    if (g.script.active) {
      s.press('interact');
      continue;
    }
    if (g.mode !== 'play') return false;
    const [cx, cy] = tileOf(g);
    if (path.length === 0) {
      if (cx === goal[0] && cy === goal[1]) return true;
      path = plan();
      if (!path) return false;
      continue;
    }
    let [nx, ny] = path[0]!;
    // Knocked off the route: plan again from here.
    if (Math.abs(nx - cx) + Math.abs(ny - cy) > 1) {
      path = plan();
      if (!path) return false;
      continue;
    }
    if (nx === cx && ny === cy) {
      // On the tile: settle on its centre line before turning.
      const ex = nx * TILE + (TILE - PLAYER.hitboxW) / 2 - g.p.x;
      const ey = ny * TILE + TILE - PLAYER.hitboxH - g.p.y;
      const next = path[1];
      const along = next ? { x: next[0] - nx, y: next[1] - ny } : { x: 0, y: 0 };
      // Only the offset across the next leg matters (and both at the very end).
      const needX = along.x === 0 && Math.abs(ex) > 0.05;
      const needY = along.y === 0 && Math.abs(ey) > 0.05;
      if (!needX && !needY) {
        path.shift();
        if (path.length === 0) continue;
        [nx, ny] = path[0]!;
      }
    }
    const dir: Dir = nx > cx ? 'right' : nx < cx ? 'left' : ny > cy ? 'down' : ny < cy ? 'up' : g.p.facing;
    if ((nx !== cx || ny !== cy) && !tileFree(g, nx, ny) && !(nx === goal[0] && ny === goal[1] && g.transitions.some((t) => t.x === nx && t.y === ny))) {
      // The way ahead is closed: turn to it and let the caller open it.
      if (g.p.facing !== dir) s.step(1, DIR_VEC[dir]);
      if (o.open?.(nx, ny) && o.gate?.(nx, ny, dir) && tileFree(g, nx, ny)) continue;
      shut.add(ny * map.width + nx);
      path = plan();
      if (!path) return false;
      continue;
    }
    // Steer: straight at the next tile's standing point, analog so the last step lands exactly.
    const tx = nx * TILE + (TILE - PLAYER.hitboxW) / 2;
    const ty = ny * TILE + TILE - PLAYER.hitboxH;
    const reach = (g.p.swim ? 40 : 64) * SIM_DT;
    let mx = (tx - g.p.x) / reach;
    let my = (ty - g.p.y) / reach;
    const len = Math.hypot(mx, my);
    if (len > 1) {
      mx /= len;
      my /= len;
    }
    const bx = g.p.x;
    const by = g.p.y;
    s.step(1, { x: mx, y: my });
    if (g.map === map && Math.abs(g.p.x - bx) + Math.abs(g.p.y - by) < 0.001 && !g.fade && !g.slide && !g.script.active) {
      if (++still > 30) {
        // Something unseen is in the way: avoid that tile and plan again.
        still = 0;
        shut.add(ny * map.width + nx);
        path = plan();
        if (!path) return false;
      }
    } else still = 0;
  }
  return false;
}

/** Turn to face a direction using the stick (one frame, against whatever is there). */
export function face(s: Sim, dir: Dir): void {
  if (s.g.p.facing === dir) return;
  // A nudge of a hundredth of a step is enough to turn.
  s.step(1, { x: DIR_VEC[dir].x * 0.01, y: DIR_VEC[dir].y * 0.01 });
}

/**
 * Walk next to an actor (any free side that can be reached), face it and
 * press the interact button. Returns false when no side can be reached.
 */
export function interactWith(s: Sim, actorId: string, o: WalkOptions = {}): boolean {
  const g = s.g;
  const a = g.actor(actorId);
  if (!a) return false;
  const ax = Math.floor((a.x + a.w / 2) / TILE);
  const ay = Math.floor((a.y + a.h / 2) / TILE);
  const sides: [number, number, Dir][] = [[ax, ay + 1, 'up'], [ax - 1, ay, 'right'], [ax + 1, ay, 'left'], [ax, ay - 1, 'down']];
  let best: { path: [number, number][]; side: [number, number, Dir] } | null = null;
  for (const side of sides) {
    if (!tileFree(g, side[0], side[1])) continue;
    const path = findPath(g, [side[0], side[1]], (x, y) => tileFree(g, x, y) || (o.open?.(x, y) ?? false));
    if (path && (!best || path.length < best.path.length)) best = { path, side };
  }
  if (!best || !walkTo(s, [best.side[0], best.side[1]], o)) return false;
  face(s, best.side[2]);
  s.press('interact');
  return true;
}

/** Choose a spell on the real spell wheel (opens it, points the stick, confirms). */
export function selectSpell(s: Sim, id: string): boolean {
  const g = s.g;
  if (g.save.spell === id) return true;
  const order = ['flame', 'frost', 'telekinesis', 'gale', 'lightning', 'revelation', 'blink', 'echo'];
  const i = order.indexOf(id);
  if (i < 0 || !g.save.progress.spells.includes(id)) return false;
  for (let n = 0; n < 90 && g.ui.screen !== 'wheel'; n++) {
    if (g.mode === 'play' && !g.script.active && !g.slide && !g.fade && !g.ui.hasPending) s.press('wheel');
    else s.step(1);
  }
  if (g.ui.screen !== 'wheel') return false;
  const ang = (i * Math.PI) / 4;
  // A stick pointed at the slot. (An exact Up / Down / Left / Right is a d-pad tap, which steps round the
  // wheel instead of pointing, so straight up is given the smallest lean.)
  const move = { x: Math.sin(ang) || 1e-9, y: -Math.cos(ang) };
  s.step(2, move);
  s.step(1, move, ['interact']);
  s.step(2);
  return g.save.spell === id && g.mode === 'play';
}

/**
 * Read a cutscene through with the confirm button. Choices are answered by
 * moving the cursor with the stick and confirming; `pick` returns the option
 * index. Returns everything that was said (lowercase, one entry per box).
 */
export function readScene(s: Sim, pick: (prompt: string, options: string[]) => number = () => 0, max = 8000): string[] {
  const g = s.g;
  const said: string[] = [];
  let last: unknown = null;
  for (let i = 0; i < max && (g.script.active || g.fade); i++) {
    const d = g.script.dialog;
    if (d && d !== last) {
      last = d;
      said.push(`${d.speaker}: ${d.pages.flat().join(' ').toLowerCase()}`);
    }
    if (d?.options) {
      const want = pick(d.pages.flat().join(' ').toLowerCase(), d.options);
      for (let n = 0; n < 8 && d.index !== want; n++) {
        s.step(1, { x: 0, y: 1 });
        s.step(1);
      }
      s.press('interact');
    } else if (d) s.press('interact');
    else s.step(1);
  }
  return said;
}

// --------------------------------------------------------------- the tablets
/** The tile in front of the tablet of this map, where the hero stands to touch it. */
export function tabletSpot(g: Game): [number, number] {
  const e = g.map.entities.find((o) => o.type === 'tablet');
  if (!e) throw new Error(`no tablet on ${g.map.id}`);
  return [e.x + 1, e.y + e.h];
}

/**
 * The miniboss has just fallen: the spell must still be in the stone, which fills with light by itself. Then he steps
 * before it, touches it, and has the spell. Ends with every text read. Throws if any of that is not so.
 */
export function takeTablet(s: Sim, spell: string): void {
  const { g } = s;
  const need = (ok: boolean, what: string): void => {
    if (!ok) throw new Error(`tablet of ${spell}: ${what} (state ${String(g.actor('tablet')?.state)}, room ${String(g.room?.id)})`);
  };
  const a = g.actor('tablet');
  need(a?.type === 'tablet' && a.props.spell === spell, 'is not on this map');
  need(!g.save.progress.spells.includes(spell), 'the spell was given without it');
  for (let i = 0; i < 60 * 12 && (a!.state !== 'charged' || g.script.active); i++) s.step(1);
  need(a!.state === 'charged', 'does not fill with light');
  need(!g.save.progress.spells.includes(spell), 'the light alone gave the spell');
  const [x, y] = tabletSpot(g);
  s.place(x, y);
  s.step(20);
  g.p.facing = 'up';
  s.press('interact');
  need(g.script.active, 'cannot be touched');
  for (let i = 0; i < 60 * 12 && a!.state !== 'spent'; i++) s.step(1);
  need(a!.state === 'spent' && g.save.progress.spells.includes(spell), 'gave nothing');
  s.skipText(4000);
  s.step(5);
  need(g.save.spell === spell, 'the spell is not in hand');
}

/** For the solvers: the cells in front of a tablet. Whoever gets to one of them once the miniboss is down can take the spell. */
export const tabletFoot = (e: { x: number; y: number; w: number; h: number }): [number, number][] => Array.from({ length: e.w }, (_, i) => [e.x + i, e.y + e.h]);
