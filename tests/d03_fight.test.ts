// D03 Forgotten Mines: both boss fights, played for real by a scripted
// player that only uses the controller (walk, face, melee, cast). It reads
// what a human reads off the screen: the dust mound, the flashing wind-ups,
// shards in flight, the marked floor. No teleporting once the fight starts,
// no direct damage, no healing, 3 hearts, no relics, no rings.

import { describe, expect, it } from 'vitest';
import '../src/game/bosses/d03_burrower';
import '../src/game/bosses/d03_crystal_colossus';
import { PLAYER, SIM_DT, TILE } from '../src/core/config';
import type { Action } from '../src/core/input';
import { acquireSpell } from '../src/core/progression';
import { BOSSES } from '../src/game/bossapi';
import { ASCII_SPRITES } from '../src/game/sprites';
import type { Actor, Hit } from '../src/game/types';
import { shippedMaps, sim, takeTablet, type Sim } from './helpers';

const maps = shippedMaps();
type Dir = 'up' | 'down' | 'left' | 'right';
interface Pt { x: number; y: number; }
interface Zone { x: number; y: number; w: number; h: number; }
const ALL_SPELLS = ['flame', 'frost', 'telekinesis', 'gale', 'lightning', 'revelation', 'blink', 'echo'];
const OTHER_SPELLS = ALL_SPELLS.filter((x) => x !== 'telekinesis');
const MOVES = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;
const SLAM_R = 34;
const RAIN_R = 10;
const cell = (cx: number, cy: number, c: number, r: number): [number, number] => [cx * 10 + 1 + c, cy * 9 + 1 + r];
const centre = (s: Sim): Pt => ({ x: s.g.p.x + PLAYER.hitboxW / 2, y: s.g.p.y + PLAYER.hitboxH / 2 });
const mid = (a: Actor): Pt => ({ x: a.x + a.w / 2, y: a.y + a.h / 2 });
const hits = (ax: number, ay: number, aw: number, ah: number, bx: number, by: number, bw: number, bh: number): boolean => ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
const far = (a: Pt, b: Pt): number => Math.hypot(a.x - b.x, a.y - b.y);

function start(mapId: string, spawn: string, spells: string[]): Sim {
  const s = sim(maps, mapId, spawn);
  for (const sp of spells) s.g.save.progress = acquireSpell(s.g.save.progress, sp);
  expect(s.g.save.hp, 'three hearts').toBe(6);
  return s;
}

/**
 * One frame of careful walking towards a goal (pixel position of the
 * player's centre). Looks 0.7 s ahead for every direction and prefers the
 * one that is not struck by a shard, a danger zone or a body.
 */
function steer(s: Sim, goal: Pt, zones: Zone[], bodies: Zone[]): Pt {
  const g = s.g;
  const p = g.p;
  let best: Pt = { x: 0, y: 0 };
  let bestCost = Infinity;
  for (const [mx, my] of MOVES) {
    let x = p.x;
    let y = p.y;
    let firstHit = 0;
    let dist = Math.hypot(x + PLAYER.hitboxW / 2 - goal.x, y + PLAYER.hitboxH / 2 - goal.y);
    for (let f = 1; f <= 42 && firstHit === 0; f++) {
      const nx = x + mx * PLAYER.speed * SIM_DT;
      const ny = y + my * PLAYER.speed * SIM_DT;
      if (!g.blocked(nx, y, PLAYER.hitboxW, PLAYER.hitboxH, 'dodge')) x = nx;
      if (!g.blocked(x, ny, PLAYER.hitboxW, PLAYER.hitboxH, 'dodge')) y = ny;
      const t = f * SIM_DT;
      if (f <= 8) dist = Math.min(dist, Math.hypot(x + PLAYER.hitboxW / 2 - goal.x, y + PLAYER.hitboxH / 2 - goal.y));
      for (const sh of g.shots) {
        if (sh.team !== 'enemy' || sh.life < t) continue;
        if (hits(x - 2, y - 2, PLAYER.hitboxW + 4, PLAYER.hitboxH + 4, sh.x + sh.vx * t - sh.r, sh.y + sh.vy * t - sh.r, sh.r * 2, sh.r * 2)) firstHit = f;
      }
      if (f >= 12) for (const z of zones) if (hits(x, y, PLAYER.hitboxW, PLAYER.hitboxH, z.x - 3, z.y - 3, z.w + 6, z.h + 6)) firstHit = firstHit || f;
      for (const b of bodies) if (hits(x, y, PLAYER.hitboxW, PLAYER.hitboxH, b.x, b.y, b.w, b.h)) firstHit = firstHit || f;
    }
    const cost = (firstHit > 0 ? 5000 - firstHit * 100 : 0) + dist + (mx === 0 && my === 0 ? 0 : 0.5);
    if (cost < bestCost) {
      bestCost = cost;
      best = { x: mx, y: my };
    }
  }
  return best;
}

/** Can the player's box stand centred on this point? */
const canStand = (s: Sim, x: number, y: number): boolean => !s.g.blocked(x - PLAYER.hitboxW / 2, y - PLAYER.hitboxH / 2, PLAYER.hitboxW, PLAYER.hitboxH, 'dodge');

/** Next point to walk to on the way to `goal`, around pillars (tile BFS). */
function waypoint(s: Sim, goal: Pt): Pt {
  const g = s.g;
  const c = centre(s);
  const W = g.map.width;
  const from = Math.floor(c.y / TILE) * W + Math.floor(c.x / TILE);
  const to = Math.floor(goal.y / TILE) * W + Math.floor(goal.x / TILE);
  if (from === to) return goal;
  const free = (i: number): boolean => i === to || i === from || canStand(s, (i % W) * TILE + 8, Math.floor(i / W) * TILE + 8);
  const prev = new Map<number, number>([[to, to]]);
  const queue = [to];
  for (let q = 0; q < queue.length && !prev.has(from); q++) {
    const cur = queue[q]!;
    for (const d of [1, -1, W, -W]) {
      const n = cur + d;
      if (n < 0 || n >= W * g.map.height || prev.has(n) || !free(n)) continue;
      prev.set(n, cur);
      queue.push(n);
    }
  }
  const next = prev.get(from);
  if (next === undefined || next === to) return goal;
  return { x: (next % W) * TILE + 8, y: Math.floor(next / W) * TILE + 8 };
}

const faceTo = (s: Sim, t: Pt): Dir => {
  const c = centre(s);
  return Math.abs(t.x - c.x) > Math.abs(t.y - c.y) ? (t.x < c.x ? 'left' : 'right') : t.y < c.y ? 'up' : 'down';
};

/** Hit the boss with everything in `spells` plus melee and the wand through the engine's own entry point. */
function pound(s: Sim, boss: Actor, spells: string[]): void {
  for (const kind of ['melee', 'ranged'] as const) {
    boss.inv = 0;
    s.g.hitActor(boss, { dmg: 50, kx: 0, ky: 0, spell: null, kind });
  }
  for (const spell of spells) {
    boss.inv = 0;
    s.g.hitActor(boss, { dmg: 50, kx: 0, ky: 0, spell, kind: 'spell' } as Hit);
  }
}

interface FightLog {
  seconds: number;
  hpLeft: number;
  hurts: number;
  states: Set<string>;
  maxPhase: number;
  exposures: number;
  /** Shortest wind-up seen before any attack landed. */
  minTelegraph: number;
  biggestHit: number;
  /** Longest the boss stayed in one state. */
  longestState: number;
}
const newLog = (): FightLog => ({ seconds: 0, hpLeft: 0, hurts: 0, states: new Set(), maxPhase: 1, exposures: 0, minTelegraph: 99, biggestHit: 0, longestState: 0 });

/** Frame bookkeeping shared by both fights. Returns false when the fight is over. */
function watch(s: Sim, boss: Actor, log: FightLog, mem: { state: string; t: number; hp: number }, tele: Set<string>, open: string, cancels = false): void {
  const g = s.g;
  const room = g.rooms.find((r) => r.id === boss.room)!;
  expect(Number.isFinite(boss.x) && Number.isFinite(boss.y) && Number.isFinite(boss.hp) && Number.isFinite(boss.t), 'boss numbers are finite').toBe(true);
  expect(Number.isFinite(g.p.x) && Number.isFinite(g.p.y), 'player numbers are finite').toBe(true);
  // Clamped to its room: never inside or beyond the wall ring.
  expect(boss.x >= room.x + TILE - 0.01 && boss.y >= room.y + TILE - 0.01 && boss.x + boss.w <= room.x + room.w - TILE + 0.01 && boss.y + boss.h <= room.y + room.h - TILE + 0.01, `boss inside its room (${boss.x.toFixed(1)}, ${boss.y.toFixed(1)}, ${boss.state})`).toBe(true);
  log.states.add(boss.state);
  if (boss.state !== mem.state) {
    // A wind-up that ends in the open state was cancelled (the armour came off), not landed.
    if (tele.has(mem.state) && !(cancels && boss.state === open)) log.minTelegraph = Math.min(log.minTelegraph, mem.t);
    if (boss.state === open) log.exposures++;
    mem.state = boss.state;
  }
  mem.t = boss.t;
  log.longestState = Math.max(log.longestState, boss.t);
  if (g.save.hp < mem.hp) {
    log.hurts++;
    log.biggestHit = Math.max(log.biggestHit, mem.hp - g.save.hp);
  }
  mem.hp = g.save.hp;
}

/** The room's safe standing points, to run to when keeping away. */
function anchors(s: Sim, boss: Actor): Pt[] {
  const g = s.g;
  const room = g.rooms.find((r) => r.id === boss.room)!;
  const out: Pt[] = [];
  for (let y = room.y + 24; y <= room.y + room.h - 24; y += 16) for (let x = room.x + 24; x <= room.x + room.w - 24; x += 16) if (canStand(s, x, y)) out.push({ x, y });
  return out;
}

/** The anchor that keeps `keep` pixels from the boss with the least walking. */
function retreat(s: Sim, pts: Pt[], from: Pt, keep: number): Pt {
  const c = centre(s);
  let best = c;
  let bestCost = Infinity;
  for (const q of pts) {
    const d = far(q, from);
    const cost = (d < keep ? (keep - d) * 6 : 0) + far(q, c) + (d > keep + 40 ? (d - keep - 40) * 0.5 : 0);
    if (cost < bestCost) {
      bestCost = cost;
      best = q;
    }
  }
  return best;
}

function fightBurrower(delayFrames: number): FightLog {
  // No Telekinesis: the miniboss must fall before the spell is won.
  const s = start('d03_f1', 'entrance', ['flame', 'frost']);
  const g = s.g;
  s.place(...cell(0, 0, 14, 6));
  s.step(1 + delayFrames);
  const boss = g.actor('burrower')!;
  expect(boss).toBeDefined();
  const pts = anchors(s, boss);
  const log = newLog();
  const mem = { state: boss.state, t: 0, hp: g.save.hp };
  let press: Action | null = null;
  let teleFrom = -1;
  let f = 0;
  for (; f < 180 * 60 && !boss.dead && g.mode === 'play'; f++) {
    watch(s, boss, log, mem, new Set(['rumble']), 'up');
    if (boss.hp <= boss.maxHp / 2) log.maxPhase = 2;
    // The spit: the open maw must show for at least 0.4 s before shards fly.
    if (boss.state === 'up' && boss.d.tele === true && teleFrom < 0) teleFrom = f;
    if (boss.state === 'up' && boss.d.spat === true && teleFrom >= 0) {
      log.minTelegraph = Math.min(log.minTelegraph, (f - teleFrom) / 60);
      teleFrom = -1;
    }
    if (boss.state !== 'up') teleFrom = -1;
    if (boss.d.under === true && f % 30 === 0) {
      // Under the floor nothing reaches it.
      const hp = boss.hp;
      pound(s, boss, ALL_SPELLS);
      expect(boss.hp, `burrower untouchable while ${boss.state}`).toBe(hp);
    }

    const c = centre(s);
    const b = mid(boss);
    const upLeft = boss.state === 'up' ? (boss.hp <= boss.maxHp / 2 ? 2.3 : 2.8) - boss.t : 0;
    const spitSoon = boss.state === 'up' && boss.d.spat !== true && boss.d.tele === true;
    let goal: Pt;
    let want: Action | null = null;
    let face: Dir | null = null;
    const zones: Zone[] = [];
    const bodies: Zone[] = [];
    if (upLeft > 0.3 && !spitSoon) {
      // Close in from the nearest side and strike.
      const spots = [{ x: b.x + 17, y: b.y }, { x: b.x - 17, y: b.y }, { x: b.x, y: b.y + 16 }, { x: b.x, y: b.y - 16 }].filter((q) => canStand(s, q.x, q.y));
      goal = spots.sort((p, q) => far(p, c) - far(q, c))[0] ?? c;
      if (far(c, goal) < 6) {
        face = faceTo(s, b);
        if ((g.p.cd.melee ?? 0) <= 0) want = 'melee';
      }
    } else {
      // Keep off the mound; it breaks out where it rumbles.
      goal = retreat(s, pts, b, boss.state === 'up' ? 50 : 36);
      if (boss.state === 'rumble' || boss.state === 'burrow') zones.push({ x: boss.x - 7, y: boss.y - 7, w: boss.w + 14, h: boss.h + 14 });
      if (boss.state === 'up') bodies.push({ x: boss.x - 3, y: boss.y - 3, w: boss.w + 6, h: boss.h + 6 });
    }
    const move = steer(s, waypoint(s, goal), zones, bodies);
    if (face && move.x === 0 && move.y === 0) g.p.facing = face;
    const held: Action[] = [];
    if (want && press === null && face && g.p.facing === face && move.x === 0 && move.y === 0) {
      held.push(want);
      press = want;
    } else press = null;
    s.step(1, move, held);
    if (g.script.active) s.skipText();
  }
  log.seconds = f / 60;
  log.hpLeft = g.mode === 'play' ? g.save.hp : 0;
  expect(g.mode, 'the player is still standing').toBe('play');
  expect(boss.dead, `Burrowing Horror beaten (hp ${boss.hp}, ${log.seconds.toFixed(0)} s)`).toBe(true);
  expect(g.flag('d03.burrower')).toBe(true);
  expect(g.save.progress.spells, 'it gives nothing: the tablet does').not.toContain('telekinesis');
  takeTablet(s, 'telekinesis');
  return log;
}

const plates = (boss: Actor): number => Number(boss.d.plates ?? 0);
const phaseOf = (boss: Actor): number => (boss.hp > boss.maxHp * 0.66 ? 1 : boss.hp > boss.maxHp * 0.33 ? 2 : 3);

function fightColossus(delayFrames: number, opts: { noSpell?: boolean; frames?: number } = {}): FightLog {
  const s = start('d03_f2', 'up_a', ['flame', 'frost', 'telekinesis']);
  const g = s.g;
  g.save.spell = 'telekinesis';
  // Walk in through the boss door side of the room.
  s.place(...cell(1, 0, 4, 15));
  s.step(1 + delayFrames);
  const boss = g.actor('colossus')!;
  expect(boss).toBeDefined();
  const pts = anchors(s, boss);
  const log = newLog();
  const mem = { state: boss.state, t: 0, hp: g.save.hp };
  let press: Action | null = null;
  let f = 0;
  const frames = opts.frames ?? 180 * 60;
  for (; f < frames && !boss.dead && g.mode === 'play'; f++) {
    watch(s, boss, log, mem, new Set(['slam', 'shards', 'rain', 'rebuild']), 'core', true);
    log.maxPhase = Math.max(log.maxPhase, phaseOf(boss));
    if (boss.state !== 'core' && f % 45 === 0) {
      // Armoured: melee, the wand and every other spell do nothing at all.
      const hp = boss.hp;
      const n = plates(boss);
      pound(s, boss, OTHER_SPELLS);
      expect(boss.hp, `colossus armoured in ${boss.state}`).toBe(hp);
      expect(plates(boss), 'no other spell cracks a plate').toBe(n);
      expect(boss.frozen + boss.burn, 'no freeze, no burn').toBe(0);
    }

    const c = centre(s);
    const b = mid(boss);
    const zones: Zone[] = [];
    const bodies: Zone[] = [];
    if (boss.state === 'slam') zones.push({ x: b.x - SLAM_R - 4, y: b.y - SLAM_R - 4, w: SLAM_R * 2 + 8, h: SLAM_R * 2 + 8 });
    if (boss.state === 'rain') for (let i = 0; i < 4; i++) zones.push({ x: Number(boss.d[`rx${i}`]) - RAIN_R - 5, y: Number(boss.d[`ry${i}`]) - RAIN_R - 4, w: RAIN_R * 2 + 10, h: RAIN_R * 2 + 8 });
    let goal: Pt;
    let want: Action | null = null;
    let face: Dir | null = null;
    const coreLeft = boss.state === 'core' ? 5.5 - phaseOf(boss) * 0.5 - boss.t : 0;
    if (coreLeft > 0.3) {
      // Exposed and kneeling: step in beside it and strike.
      const spots = [{ x: b.x + 20, y: b.y }, { x: b.x - 20, y: b.y }, { x: b.x, y: b.y + 19 }, { x: b.x, y: b.y - 19 }].filter((q) => canStand(s, q.x, q.y));
      goal = spots.sort((p, q) => far(p, c) - far(q, c))[0] ?? c;
      if (far(c, goal) < 6) {
        face = faceTo(s, b);
        if ((g.p.cd.melee ?? 0) <= 0) want = 'melee';
      }
    } else if (plates(boss) > 0 && boss.state !== 'sleep' && !opts.noSpell) {
      // Line up along a row or column, outside its reach, and tear a plate off.
      bodies.push({ x: boss.x - 4, y: boss.y - 4, w: boss.w + 8, h: boss.h + 8 });
      const spots = [{ x: b.x + 58, y: b.y }, { x: b.x - 58, y: b.y }, { x: b.x, y: b.y + 58 }, { x: b.x, y: b.y - 58 }].filter((q) => canStand(s, q.x, q.y));
      goal = spots.sort((p, q) => far(p, c) - far(q, c))[0] ?? retreat(s, pts, b, 56);
      const aligned = (Math.abs(c.y - b.y) < 7 && Math.abs(c.x - b.x) < 92) || (Math.abs(c.x - b.x) < 7 && Math.abs(c.y - b.y) < 92);
      if (aligned && far(c, b) > SLAM_R + 6 && (g.p.cd.telekinesis ?? 0) <= 0) {
        face = faceTo(s, b);
        want = 'spell';
        goal = c;
      }
    } else {
      bodies.push({ x: boss.x - 4, y: boss.y - 4, w: boss.w + 8, h: boss.h + 8 });
      goal = retreat(s, pts, b, 60);
    }
    const move = steer(s, waypoint(s, goal), zones, bodies);
    if (face && move.x === 0 && move.y === 0) g.p.facing = face;
    const held: Action[] = [];
    if (want && press === null && face && g.p.facing === face && move.x === 0 && move.y === 0) {
      held.push(want);
      press = want;
    } else press = null;
    s.step(1, move, held);
    if (g.script.active) s.skipText();
  }
  log.seconds = f / 60;
  log.hpLeft = g.mode === 'play' ? g.save.hp : 0;
  if (opts.noSpell) {
    expect(boss.hp, 'without Telekinesis it is never scratched').toBe(boss.maxHp);
    return log;
  }
  expect(g.mode, 'the player is still standing').toBe('play');
  expect(boss.dead, `Crystal Colossus beaten (hp ${boss.hp}, phase ${phaseOf(boss)}, ${log.seconds.toFixed(0)} s)`).toBe(true);
  expect(g.flag('d03.boss')).toBe(true);
  return log;
}

describe('d03 boss fights, played with the controller', () => {
  it('Burrowing Horror: a 3-heart player without Telekinesis wins inside 3 minutes', () => {
    for (const delay of [0, 47]) {
      const log = fightBurrower(delay);
      console.log(`[d03 burrower] delay ${delay}: won in ${log.seconds.toFixed(1)} s, hp left ${log.hpLeft}/6, hurt ${log.hurts}x, surfacings ${log.exposures}, min telegraph ${log.minTelegraph.toFixed(2)} s, longest state ${log.longestState.toFixed(1)} s`);
      expect(log.seconds).toBeLessThan(180);
      expect(log.minTelegraph).toBeGreaterThanOrEqual(0.4);
      expect(log.biggestHit).toBeLessThanOrEqual(2);
      expect(log.maxPhase).toBe(2);
      expect(log.longestState).toBeLessThan(4);
      for (const st of ['burrow', 'rumble', 'up']) expect(log.states.has(st), st).toBe(true);
    }
  });

  it('Crystal Colossus: a 3-heart player with no relics wins inside 3 minutes, through all three phases', () => {
    for (const delay of [0, 83]) {
      const log = fightColossus(delay);
      console.log(`[d03 colossus] delay ${delay}: won in ${log.seconds.toFixed(1)} s, hp left ${log.hpLeft}/6, hurt ${log.hurts}x, exposures ${log.exposures}, min telegraph ${log.minTelegraph.toFixed(2)} s, longest state ${log.longestState.toFixed(1)} s`);
      expect(log.seconds).toBeLessThan(180);
      expect(log.maxPhase).toBe(3);
      expect(log.exposures).toBeGreaterThanOrEqual(3);
      expect(log.minTelegraph).toBeGreaterThanOrEqual(0.4);
      expect(log.biggestHit).toBeLessThanOrEqual(2);
      expect(log.longestState).toBeLessThan(6);
      for (const st of ['walk', 'core', 'rebuild', 'rest']) expect(log.states.has(st), st).toBe(true);
    }
  });

  it('Crystal Colossus: a careful player who never casts Telekinesis survives a minute but never scratches it', () => {
    const log = fightColossus(0, { noSpell: true, frames: 60 * 60 });
    console.log(`[d03 colossus] no spell, 60 s: hp left ${log.hpLeft}/6, hurt ${log.hurts}x, states ${[...log.states].join(' ')}`);
    expect(log.exposures).toBe(0);
    expect(log.hpLeft, 'its attacks can be avoided for a full minute').toBeGreaterThan(0);
    expect(log.biggestHit).toBeLessThanOrEqual(2);
    // It keeps attacking: no state it gets stuck in.
    expect(log.longestState).toBeLessThan(6);
    for (const st of ['walk', 'shards', 'rest']) expect(log.states.has(st), st).toBe(true);
  });

  it('Crystal Colossus: nothing but Telekinesis opens it, by hook or by real input', () => {
    const s = start('d03_f2', 'up_a', ALL_SPELLS);
    const g = s.g;
    s.place(...cell(1, 0, 4, 12));
    s.step(2);
    const boss = g.actor('colossus')!;
    // Every armoured state, every phase, every weapon.
    for (const state of ['sleep', 'walk', 'slam', 'shards', 'rain', 'rest', 'rebuild']) {
      for (const phase of [1, 2, 3]) {
        boss.state = state;
        boss.t = 0;
        boss.hp = phase === 1 ? boss.maxHp : phase === 2 ? boss.maxHp * 0.5 : boss.maxHp * 0.2;
        boss.d.plates = state === 'rebuild' ? 0 : phase + 1;
        const hp = boss.hp;
        pound(s, boss, OTHER_SPELLS);
        expect(boss.hp, `${state} phase ${phase}`).toBe(hp);
        expect(plates(boss)).toBe(state === 'rebuild' ? 0 : phase + 1);
        expect(boss.dead).toBe(false);
      }
    }
    // Telekinesis itself only cracks one plate per cast and does no damage while a plate is left.
    boss.state = 'walk';
    boss.hp = boss.maxHp;
    boss.d.plates = 3;
    for (const left of [2, 1]) {
      boss.inv = 0;
      g.hitActor(boss, { dmg: 50, kx: 0, ky: 0, spell: 'telekinesis', kind: 'spell' });
      expect(plates(boss)).toBe(left);
      expect(boss.hp).toBe(boss.maxHp);
      expect(boss.state).toBe('walk');
    }
    // While it rebuilds, Telekinesis does nothing either.
    boss.state = 'rebuild';
    boss.d.plates = 0;
    boss.inv = 0;
    g.hitActor(boss, { dmg: 50, kx: 0, ky: 0, spell: 'telekinesis', kind: 'spell' });
    expect(boss.hp).toBe(boss.maxHp);
    expect(boss.state).toBe('rebuild');

    // Real input: stand right under it and use melee, the wand and every other spell.
    g.enterMap('d03_f2', 'up_a');
    s.place(...cell(1, 0, 4, 12));
    s.step(2);
    const b = g.actor('colossus')!;
    for (const spell of [null, 'ranged', ...OTHER_SPELLS]) {
      g.save.hp = 6;
      g.p.x = b.x + b.w / 2 - PLAYER.hitboxW / 2;
      g.p.y = b.y + b.h + 6;
      g.p.kx = g.p.ky = 0;
      g.p.inv = 5;
      g.p.cd = {};
      g.p.facing = 'up';
      if (spell !== null && spell !== 'ranged') g.save.spell = spell;
      s.press(spell === null ? 'melee' : spell === 'ranged' ? 'ranged' : 'spell');
      s.step(40);
      expect(b.hp, `real ${String(spell ?? 'melee')}`).toBe(b.maxHp);
      expect(plates(b), `real ${String(spell ?? 'melee')}: plates`).toBe(2);
      expect(b.state).not.toBe('core');
    }
    // And the real spell, cast twice from a tile away, exposes the core.
    g.save.spell = 'telekinesis';
    for (let i = 0; i < 2; i++) {
      g.save.hp = 6;
      g.p.x = b.x + b.w / 2 - PLAYER.hitboxW / 2;
      g.p.y = b.y + b.h + 6;
      g.p.kx = g.p.ky = 0;
      g.p.inv = 5;
      g.p.cd = {};
      g.p.facing = 'up';
      s.press('spell');
    }
    expect(plates(b)).toBe(0);
    expect(b.state).toBe('core');
    expect(b.hp, 'the cast that bares the core also lands its own small hit').toBeGreaterThanOrEqual(b.maxHp - 1);
  });

  it('neither boss can be hurt from outside its room (they stand still while the room is empty)', () => {
    // Colossus: bare the core, step out through the boss door, shoot back in.
    const s = start('d03_f2', 'up_a', ['flame', 'frost', 'telekinesis']);
    const g = s.g;
    s.place(...cell(1, 0, 4, 15));
    s.step(90);
    const boss = g.actor('colossus')!;
    boss.d.plates = 0;
    boss.state = 'core';
    boss.t = 0;
    boss.x = 15 * TILE - 4;
    boss.y = 13 * TILE;
    s.step(1);
    // In the room the wand works on the bare core...
    g.p.facing = 'up';
    g.p.cd = {};
    s.press('ranged');
    s.step(30);
    expect(boss.hp).toBe(boss.maxHp - 1);
    // ... from the Miners' Rest side of the doorway it does not, nor does the spell.
    s.place(15, 19);
    s.step(3);
    expect(g.room?.id).not.toBe(boss.room);
    const t = boss.t;
    for (const press of ['ranged', 'spell', 'ranged'] as const) {
      g.save.spell = 'telekinesis';
      g.p.facing = 'up';
      g.p.cd = {};
      s.press(press);
      s.step(40);
    }
    expect(boss.hp, 'no free hits through the doorway').toBe(boss.maxHp - 1);
    expect(boss.t, 'it waits while the room is empty').toBe(t);

    // Burrower: surfaced near the door, shot from the Lamp Gallery.
    const s2 = start('d03_f1', 'entrance', ['flame', 'frost']);
    const g2 = s2.g;
    s2.place(...cell(0, 0, 14, 6));
    s2.step(90);
    const mini = g2.actor('burrower')!;
    mini.state = 'up';
    mini.t = 0;
    mini.d.under = false;
    mini.d.spat = true;
    mini.x = 15 * TILE - 1;
    mini.y = 5 * TILE;
    g2.setFlag('open.d03_f1.r1_1_door_n');
    g2.enterMap('d03_f1', 'entrance');
    const again = g2.actor('burrower')!;
    again.state = 'up';
    again.d.under = false;
    again.d.spat = true;
    again.x = 15 * TILE - 1;
    again.y = 5 * TILE;
    s2.place(15, 10);
    s2.step(3);
    expect(g2.room?.id).not.toBe(again.room);
    for (let i = 0; i < 3; i++) {
      g2.p.facing = 'up';
      g2.p.cd = {};
      s2.press('ranged');
      s2.step(40);
    }
    expect(again.hp, 'no free hits through the doorway').toBe(again.maxHp);
  });

  it('boss sprites are well formed, and every pose looks different', () => {
    for (const [id, frames, size] of [['d03_burrower', 4, 24], ['d03_crystal_colossus', 10, 32]] as const) {
      const sp = ASCII_SPRITES[`boss:${id}`]!;
      const def = BOSSES[id]!;
      expect(sp, id).toBeDefined();
      expect(sp.frames.length, `${id} frames`).toBe(frames);
      for (const fr of sp.frames) {
        expect(fr.length, `${id} height`).toBe(size);
        for (const row of fr) {
          expect(row.length, `${id} row "${row}"`).toBe(size);
          for (const ch of row) if (ch !== '.') expect(Object.keys(sp.palette), `${id} colour "${ch}"`).toContain(ch);
        }
        // Enough solid pixels to be seen, and the art covers the hitbox.
        expect(fr.join('').replace(/\./g, '').length, `${id} is not an empty box`).toBeGreaterThan(60);
      }
      expect(size, `${id}: art at least as big as the hitbox`).toBeGreaterThanOrEqual(Math.max(def.w, def.h));
      expect(new Set(sp.frames.map((fr) => fr.join(''))).size, `${id}: distinct frames`).toBe(frames);
      expect(def.draw, `${id} draws its own body`).toBeDefined();
    }
    expect(ASCII_SPRITES['shot:d03_shard']).toBeDefined();
  });
});
