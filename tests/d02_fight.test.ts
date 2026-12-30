// D02 Sunken Palace: the two boss fights, played for real by a scripted
// player that only uses the controller (walk, face, melee, wand, Frost).
// It reads what a human reads off the screen: the Sentinel's dotted charge
// line, the Maw's bubbles and flashing floor marks, bolts in flight.
// No teleporting, no direct damage, no healing: 6 HP, no relics, no rings.
// Run `npm run build:maps` first (reads public/maps).

import { describe, expect, it } from 'vitest';
import { TENTACLE, tentacles } from '../src/game/bosses/d02_abyssal_maw';
import '../src/game/bosses/d02_sentinel';
import { PLAYER, SIM_DT, TILE } from '../src/core/config';
import type { Action } from '../src/core/input';
import { TERRAIN } from '../src/core/mapFormat';
import { acquireSpell, hasSpell } from '../src/core/progression';
import { BOSSES } from '../src/game/bossapi';
import { ASCII_SPRITES } from '../src/game/sprites';
import type { Actor, Hit } from '../src/game/types';
import { shippedMaps, sim, takeTablet, type Sim } from './helpers';

const maps = shippedMaps();
const MAP = 'd02_f1';
type Dir = 'up' | 'down' | 'left' | 'right';
interface Zone { x: number; y: number; w: number; h: number; }
interface Pt { x: number; y: number; }
const ALL_SPELLS = ['flame', 'frost', 'telekinesis', 'gale', 'lightning', 'revelation', 'blink', 'echo'];
const OTHER_SPELLS = ALL_SPELLS.filter((s) => s !== 'frost');
const MOVES = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;
const cell = (cx: number, cy: number, c: number, r: number): [number, number] => [cx * 10 + 1 + c, cy * 9 + 1 + r];
const centre = (s: Sim): Pt => ({ x: s.g.p.x + PLAYER.hitboxW / 2, y: s.g.p.y + PLAYER.hitboxH / 2 });
const hits = (ax: number, ay: number, aw: number, ah: number, bx: number, by: number, bw: number, bh: number): boolean => ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;

function start(spells: string[]): Sim {
  const s = sim(maps, MAP, 'entrance');
  for (const sp of spells) s.g.save.progress = acquireSpell(s.g.save.progress, sp);
  expect(s.g.save.hp).toBe(6);
  expect(s.g.save.rings.length).toBe(0);
  expect(s.g.relics).toBe(0);
  return s;
}

/** Dry footing only: the scripted player never swims and never steps on ice. */
function dry(s: Sim, x: number, y: number): boolean {
  const g = s.g;
  if (g.blocked(x, y, PLAYER.hitboxW, PLAYER.hitboxH, 'dodge')) return false;
  for (const [px, py] of [[x, y], [x + PLAYER.hitboxW - 0.01, y], [x, y + PLAYER.hitboxH - 0.01], [x + PLAYER.hitboxW - 0.01, y + PLAYER.hitboxH - 0.01]] as const) {
    const k = g.terrainAtPx(px, py);
    if (k === TERRAIN.deep || k === TERRAIN.ice) return false;
  }
  return true;
}

/**
 * One frame of careful walking towards a goal (pixel position of the
 * player's centre). Looks 0.7 s ahead for every direction and prefers the
 * one that is not struck by a bolt, a marked zone or a body.
 */
function steer(s: Sim, goal: Pt, zones: Zone[], bodies: Actor[], zoneFrom = 12): Pt {
  const g = s.g;
  const p = g.p;
  let best: Pt = { x: 0, y: 0 };
  let bestCost = Infinity;
  // Knocked into the water: any way out will do.
  const wet = !dry(s, p.x, p.y);
  const ok = (x: number, y: number): boolean => (wet ? !g.blocked(x, y, PLAYER.hitboxW, PLAYER.hitboxH, 'dodge') : dry(s, x, y));
  for (const [mx, my] of MOVES) {
    let x = p.x;
    let y = p.y;
    let firstHit = 0;
    let dist = Math.hypot(x + PLAYER.hitboxW / 2 - goal.x, y + PLAYER.hitboxH / 2 - goal.y);
    const len = mx !== 0 && my !== 0 ? Math.SQRT1_2 : 1;
    for (let f = 1; f <= 42 && firstHit === 0; f++) {
      const nx = x + mx * len * PLAYER.speed * SIM_DT;
      const ny = y + my * len * PLAYER.speed * SIM_DT;
      // After the first steps the imagined walk stops at the goal instead of running past it.
      const onX = f <= 8 || mx * (goal.x - (x + PLAYER.hitboxW / 2)) > 0.5;
      const onY = f <= 8 || my * (goal.y - (y + PLAYER.hitboxH / 2)) > 0.5;
      if (onX && ok(nx, y)) x = nx;
      if (onY && ok(x, ny)) y = ny;
      const t = f * SIM_DT;
      if (f <= 8) dist = Math.min(dist, Math.hypot(x + PLAYER.hitboxW / 2 - goal.x, y + PLAYER.hitboxH / 2 - goal.y));
      for (const sh of g.shots) {
        if (sh.team !== 'enemy' || sh.life < t) continue;
        if (hits(x - 2, y - 2, PLAYER.hitboxW + 4, PLAYER.hitboxH + 4, sh.x + sh.vx * t - sh.r, sh.y + sh.vy * t - sh.r, sh.r * 2, sh.r * 2)) firstHit = f;
      }
      if (f >= zoneFrom) for (const z of zones) if (hits(x, y, PLAYER.hitboxW, PLAYER.hitboxH, z.x - 2, z.y - 2, z.w + 4, z.h + 4)) firstHit = firstHit || f;
      for (const b of bodies) if (hits(x, y, PLAYER.hitboxW, PLAYER.hitboxH, b.x - 5, b.y - 5, b.w + 10, b.h + 10)) firstHit = firstHit || f;
    }
    const cost = (firstHit > 0 ? 5000 - firstHit * 100 : 0) + dist + (mx === 0 && my === 0 ? 0 : 0.5);
    if (cost < bestCost) {
      bestCost = cost;
      best = { x: mx, y: my };
    }
  }
  return best;
}

const faceTo = (s: Sim, tx: number, ty: number): Dir => {
  const c = centre(s);
  return Math.abs(tx - c.x) > Math.abs(ty - c.y) ? (tx < c.x ? 'left' : 'right') : ty < c.y ? 'up' : 'down';
};

/** Everything except the intended opening: melee, wand shot, every spell given. */
function proveImmune(s: Sim, boss: Actor, spells: string[], label: string): void {
  const g = s.g;
  const hp = boss.hp;
  const state = boss.state;
  for (const kind of ['melee', 'ranged'] as const) {
    boss.inv = 0;
    g.hitActor(boss, { dmg: 50, kx: 0, ky: 0, spell: null, kind });
  }
  for (const spell of spells) {
    boss.inv = 0;
    g.hitActor(boss, { dmg: 50, kx: 0, ky: 0, spell, kind: 'spell' } as Hit);
  }
  expect(boss.hp, `${label}: immune in state ${state}`).toBe(hp);
  expect(boss.state, `${label}: state unchanged`).toBe(state);
  expect(boss.dead).toBe(false);
}

interface FightLog {
  seconds: number;
  hpLeft: number;
  hurts: number;
  states: Set<string>;
  maxPhase: number;
  exposures: number;
  /** Shortest time any attack was announced before it struck. */
  minTelegraph: number;
  biggestHit: number;
}
/** A cheap per-frame assertion (vitest's expect is too slow to call 10 000 times). */
function must(ok: boolean, what: () => string): void {
  if (!ok) throw new Error(what());
}
const newLog = (): FightLog => ({ seconds: 0, hpLeft: 0, hurts: 0, states: new Set(), maxPhase: 1, exposures: 0, minTelegraph: 99, biggestHit: 0 });

// ------------------------------------------------------------------ Sentinel
function fightSentinel(delayFrames: number): FightLog {
  // No spell at all: the miniboss is what gives Frost.
  const s = start([]);
  const g = s.g;
  s.place(...cell(2, 1, 4, 6));
  s.step(1 + delayFrames);
  const boss = g.actor('sentinel')!;
  expect(boss).toBeDefined();
  const room = g.rooms.find((r) => r.id === boss.room)!;
  const log = newLog();
  let press: Action | null = null;
  let lastState = boss.state;
  let lastT = 0;
  let lastHp = g.save.hp;
  let f = 0;
  for (; f < 180 * 60 && !boss.dead && g.mode === 'play'; f++) {
    must(Number.isFinite(boss.x) && Number.isFinite(boss.y) && Number.isFinite(boss.hp) && Number.isFinite(boss.t), () => 'boss numbers are finite');
    must(Number.isFinite(g.p.x) && Number.isFinite(g.p.y), () => 'player position is finite');
    // Clamped to the court: never in the wall ring, never out of a doorway.
    must(boss.x >= room.x + TILE && boss.x + boss.w <= room.x + room.w - TILE && boss.y >= room.y + TILE && boss.y + boss.h <= room.y + room.h - TILE, () => `sentinel inside its room (${boss.x.toFixed(0)},${boss.y.toFixed(0)})`);
    log.states.add(boss.state);
    if (boss.hp <= boss.maxHp / 2) log.maxPhase = 2;
    if (boss.state !== lastState) {
      if (lastState === 'windup' || lastState === 'cast') log.minTelegraph = Math.min(log.minTelegraph, lastT);
      if (boss.state === 'recover') log.exposures++;
      lastState = boss.state;
    }
    lastT = boss.t;
    if (g.save.hp < lastHp) {
      log.hurts++;
      log.biggestHit = Math.max(log.biggestHit, lastHp - g.save.hp);
    }
    lastHp = g.save.hp;
    const open = boss.state === 'recover' || boss.state === 'cast';
    // Guard up: nothing gets through, whatever the player might own.
    if (!open && f % 30 === 0) proveImmune(s, boss, ALL_SPELLS, `sentinel frame ${f}`);

    const c = centre(s);
    const bx = boss.x + boss.w / 2;
    const by = boss.y + boss.h / 2;
    const rage = boss.hp <= boss.maxHp / 2;
    const zones: Zone[] = [];
    const bodies: Actor[] = [];
    let goal: Pt = c;
    let want: Action | null = null;
    let face: Dir | null = null;
    // Time left in which it is safe to stand next to it.
    const safeLeft = boss.state === 'recover' ? (rage ? 1.3 + 0.35 : 1.7) - boss.t : boss.state === 'cast' ? 0.35 - boss.t : 0;
    if (safeLeft > 0.15) {
      // Guard down: close in from the nearest side and strike.
      const spots = [{ x: bx + 15, y: by }, { x: bx - 15, y: by }, { x: bx, y: by + 14 }, { x: bx, y: by - 14 }].filter((q) => dry(s, q.x - PLAYER.hitboxW / 2, q.y - PLAYER.hitboxH / 2));
      goal = spots.sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y))[0] ?? c;
      if (Math.hypot(c.x - goal.x, c.y - goal.y) < 6) {
        face = faceTo(s, bx, by);
        if ((g.p.cd.melee ?? 0) <= 0) want = 'melee';
      }
    } else {
      if (boss.state === 'windup' || boss.state === 'lunge') {
        // The dotted line shows the charge: get out of its lane.
        const lx = Number(boss.d.lx);
        const ly = Number(boss.d.ly);
        for (let d = 0; d <= 96; d += 6) zones.push({ x: bx + lx * d - 9, y: by + ly * d - 9, w: 18, h: 18 });
      }
      bodies.push(boss);
      // Keep a few steps away, on whichever side has the most room.
      const ring: Pt[] = [];
      const keep = boss.state === 'cast' ? 56 : 44;
      for (let i = 0; i < 16; i++) {
        const q = { x: bx + Math.cos((i / 16) * Math.PI * 2) * keep, y: by + Math.sin((i / 16) * Math.PI * 2) * keep };
        if (q.x < room.x + TILE + 10 || q.x > room.x + room.w - TILE - 10 || q.y < room.y + TILE + 10 || q.y > room.y + room.h - TILE - 10) continue;
        if (dry(s, q.x - PLAYER.hitboxW / 2, q.y - PLAYER.hitboxH / 2) && !zones.some((z) => hits(q.x - 5, q.y - 4, 10, 8, z.x - 4, z.y - 4, z.w + 8, z.h + 8))) ring.push(q);
      }
      const mid = { x: room.x + room.w / 2, y: room.y + room.h / 2 };
      goal = ring.sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) + Math.hypot(a.x - mid.x, a.y - mid.y) * 0.4 - (Math.hypot(b.x - c.x, b.y - c.y) + Math.hypot(b.x - mid.x, b.y - mid.y) * 0.4))[0] ?? mid;
    }
    const move = steer(s, goal, zones, bodies, 1);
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
  expect(boss.dead, `Drowned Sentinel beaten (hp ${boss.hp}, ${log.seconds.toFixed(0)} s)`).toBe(true);
  expect(g.flag('d02.sentinel')).toBe(true);
  s.skipText();
  expect(hasSpell(g.save.progress, 'frost'), 'the Sentinel gives nothing: the tablet does').toBe(false);
  takeTablet(s, 'frost');
  return log;
}

// ----------------------------------------------------------------------- Maw
/** The floor a tentacle slams (same shape the boss file marks on screen). */
function zoneOfArm(t: Actor): Zone {
  const tx = Math.round(t.x / TILE);
  const ty = Math.round(t.y / TILE);
  const dx = Number(t.d.dx);
  const dy = Number(t.d.dy);
  if (dx === 0) return { x: (tx - 1) * TILE, y: (dy < 0 ? ty - 2 : ty + 1) * TILE, w: 3 * TILE, h: 2 * TILE };
  return { x: (dx < 0 ? tx - 2 : tx + 1) * TILE, y: (ty - 1) * TILE, w: 2 * TILE, h: 3 * TILE };
}

function fightMaw(delayFrames: number, opts: { withoutFrost?: boolean; seconds?: number } = {}): FightLog {
  const s = start(opts.withoutFrost ? OTHER_SPELLS : ['frost']);
  const g = s.g;
  g.save.spell = opts.withoutFrost ? 'flame' : 'frost';
  // Walk in through the boss door.
  s.place(...cell(0, 0, 4, 6));
  s.step(1 + delayFrames);
  const boss = g.actor('maw')!;
  expect(boss).toBeDefined();
  const room = g.rooms.find((r) => r.id === boss.room)!;
  const home = { x: boss.x, y: boss.y };
  const log = newLog();
  const armState = new Map<Actor, { state: string; t: number }>();
  let press: Action | null = null;
  let lastState = boss.state;
  let lastT = 0;
  let lastHp = g.save.hp;
  let lastBossHp = boss.hp;
  let alt = 0;
  let f = 0;
  const limit = (opts.seconds ?? 180) * 60;
  for (; f < limit && !boss.dead && g.mode === 'play'; f++) {
    must(Number.isFinite(boss.x) && Number.isFinite(boss.y) && Number.isFinite(boss.hp) && Number.isFinite(boss.t), () => 'boss numbers are finite');
    must(Number.isFinite(g.p.x) && Number.isFinite(g.p.y), () => 'player position is finite');
    must(boss.x === home.x && boss.y === home.y, () => 'the Maw never leaves the middle of its pool');
    const ph = boss.hp > (boss.maxHp * 2) / 3 ? 1 : boss.hp > boss.maxHp / 3 ? 2 : 3;
    log.states.add(boss.state);
    log.maxPhase = Math.max(log.maxPhase, ph);
    if (boss.state !== lastState) {
      if (lastState === 'sink') log.minTelegraph = Math.min(log.minTelegraph, lastT);
      if (boss.state === 'exposed') log.exposures++;
      lastState = boss.state;
    }
    lastT = boss.t;
    const arms = tentacles(g);
    for (const t of arms) {
      must(t.type === TENTACLE && t.x >= room.x && t.x + t.w <= room.x + room.w && t.y >= room.y && t.y + t.h <= room.y + room.h, () => 'tentacle in the room');
      const was = armState.get(t);
      if (was && was.state !== t.state && t.frozen <= 0) {
        // bubbles before it rises, the flashing mark before each slam
        if ((was.state === 'bubble' && t.state === 'up') || (was.state === 'windup' && t.state === 'slam')) log.minTelegraph = Math.min(log.minTelegraph, was.t);
      }
      armState.set(t, { state: t.state, t: t.t });
    }
    if (g.save.hp < lastHp) {
      log.hurts++;
      log.biggestHit = Math.max(log.biggestHit, lastHp - g.save.hp);
      if (process.env.D02_TRACE) console.log(`HURT f${f} ${boss.state} ${boss.t.toFixed(2)} hp${boss.hp} p ${g.p.x.toFixed(0)},${g.p.y.toFixed(0)} shots ${g.shots.length}`, arms.map((t) => `${Math.round(t.x / 16)},${Math.round(t.y / 16)}:${t.state}:${t.t.toFixed(2)}:${t.frozen.toFixed(1)}`).join(' '));
    }
    lastHp = g.save.hp;
    const open = boss.state === 'exposed' || boss.state === 'sink';
    // The body can only lose health while it is held at the surface.
    if (boss.hp < lastBossHp) must(open, () => `hurt in state ${boss.state}`);
    lastBossHp = boss.hp;
    if (!open && f % 30 === 0) proveImmune(s, boss, opts.withoutFrost ? ALL_SPELLS : OTHER_SPELLS, `maw frame ${f}`);

    const c = centre(s);
    const bx = boss.x + boss.w / 2;
    // Marks that are flashing right now.
    const zones: Zone[] = arms.filter((t) => t.frozen <= 0 && (t.state === 'windup' || t.state === 'slam')).map(zoneOfArm);
    // The top edge of the south bank, under the body: blade range.
    const bankY = boss.y + boss.h + 13 + PLAYER.hitboxH / 2;
    let goal: Pt = { x: bx + 8, y: bankY + 2 };
    let want: Action | null = null;
    let face: Dir | null = null;
    const expLeft = boss.state === 'exposed' ? (ph === 3 ? 4 : 5) - boss.t : 0;
    if (opts.withoutFrost) {
      // Try everything there is, in turn, from blade range.
      goal = { x: bx, y: bankY };
      if (Math.abs(c.x - goal.x) < 4 && Math.abs(c.y - goal.y) < 3) {
        face = 'up';
        alt++;
        const turn = Math.floor(alt / 40) % (OTHER_SPELLS.length + 2);
        if (turn < OTHER_SPELLS.length) {
          g.save.spell = OTHER_SPELLS[turn]!;
          want = 'spell';
        } else want = turn === OTHER_SPELLS.length ? 'melee' : 'ranged';
      }
    } else if (expLeft > 0.25) {
      // Held at the surface: strike it from the bank.
      goal = { x: Math.max(boss.x + 4, Math.min(boss.x + boss.w - 4, c.x)), y: bankY };
      if (Math.abs(c.x - goal.x) < 3 && Math.abs(c.y - goal.y) < 2.5) {
        face = 'up';
        if ((g.p.cd.melee ?? 0) <= 0) want = 'melee';
      }
    } else if (open) {
      // It thrashes before it dives: step back from the ink.
      goal = { x: c.x < bx ? bx - 40 : bx + 40, y: bankY + 16 };
    } else {
      // Freeze the nearest risen arm on the south edge: stand under it, face it, cast.
      const cd = g.p.cd.frost ?? 0;
      const risen = arms.filter((t) => t.frozen <= 0 && t.state !== 'bubble' && t.state !== 'done' && Number(t.d.dy) === 1);
      // Only step under an arm when the bolt will be out before its mark lands.
      const inTime = (t: Actor): boolean => t.state === 'up' || t.state === 'rest' || (t.state === 'windup' && Number(t.d.wind) - t.t > cd + 0.2 + Math.abs(t.x + 8 - c.x) / PLAYER.speed);
      const pick = risen.filter(inTime).sort((a, b) => Math.abs(a.x + 8 - c.x) - Math.abs(b.x + 8 - c.x))[0];
      if (pick && cd <= 0.4) {
        goal = { x: pick.x + 8, y: bankY + 1 };
        if (Math.abs(c.x - goal.x) < 4 && c.y > pick.y + 16 && (g.p.cd.frost ?? 0) <= 0) {
          face = 'up';
          want = 'spell';
        }
      } else if (zones.length > 0 || risen.length > 0) {
        // Wait beside the marks until Frost is ready again.
        const frozen = arms.find((t) => t.frozen > 0);
        goal = { x: frozen ? frozen.x + 8 : c.x, y: bankY + 2 };
      }
    }
    // A mark the player is about to shoot into does not scare them off while the cast is due.
    const move = steer(s, goal, want === 'spell' ? [] : zones, [], 6);
    if (face && move.x === 0 && move.y === 0) g.p.facing = face;
    const held: Action[] = [];
    if (want && press === null && face && g.p.facing === face && move.x === 0 && move.y === 0) {
      held.push(want);
      press = want;
    } else press = null;
    if (process.env.D02_TRACE && f % 20 === 0 && f > Number(process.env.D02_TRACE) * 60) console.log(f, boss.state, boss.t.toFixed(1), boss.hp, `p ${c.x.toFixed(0)},${c.y.toFixed(0)} goal ${goal.x.toFixed(0)},${goal.y.toFixed(0)} mv ${move.x},${move.y} want ${String(want)} cd ${(g.p.cd.frost ?? 0).toFixed(1)}`, arms.map((t) => `${Math.round(t.x / 16)},${Math.round(t.y / 16)}:${String(t.d.dx)}${String(t.d.dy)}:${t.state}:${t.frozen.toFixed(1)}`).join(' '));
    s.step(1, move, held);
    if (g.script.active) s.skipText();
  }
  log.seconds = f / 60;
  log.hpLeft = g.mode === 'play' ? g.save.hp : 0;
  if (opts.withoutFrost) {
    expect(boss.hp, 'without Frost the Maw is never even scratched').toBe(boss.maxHp);
    expect(log.exposures).toBe(0);
    return log;
  }
  expect(g.mode, 'the player is still standing').toBe('play');
  expect(boss.dead, `Abyssal Maw beaten (hp ${boss.hp}, ${log.seconds.toFixed(0)} s)`).toBe(true);
  expect(g.flag('d02.boss')).toBe(true);
  expect(tentacles(g).length, 'no arms left behind').toBe(0);
  return log;
}

describe('d02 boss fights, played with the controller', () => {
  it('Drowned Sentinel: a 3-heart player with no spell wins inside 3 minutes', () => {
    for (const delay of process.env.D02_SWEEP ? Array.from({ length: 16 }, (_, i) => i * 13) : [0, 47]) {
      const log = fightSentinel(delay);
      console.log(`[d02 sentinel] delay ${delay}: won in ${log.seconds.toFixed(1)} s, hp left ${log.hpLeft}/6, hurt ${log.hurts}x, openings ${log.exposures}, min telegraph ${log.minTelegraph.toFixed(2)} s`);
      expect(log.seconds).toBeLessThan(180);
      expect(log.minTelegraph).toBeGreaterThanOrEqual(0.4);
      expect(log.biggestHit).toBeLessThanOrEqual(2);
      expect(log.maxPhase).toBe(2);
      for (const st of ['stalk', 'windup', 'lunge', 'recover', 'cast']) expect(log.states.has(st), st).toBe(true);
    }
  });

  it('Abyssal Maw: a 3-heart player with Frost and no relics wins inside 3 minutes, through all three phases', () => {
    for (const delay of process.env.D02_SWEEP ? (process.env.D02_SWEEP === '1' ? Array.from({ length: 16 }, (_, i) => i * 17) : [Number(process.env.D02_SWEEP)]) : [0, 83]) {
      const log = fightMaw(delay);
      console.log(`[d02 maw] delay ${delay}: won in ${log.seconds.toFixed(1)} s, hp left ${log.hpLeft}/6, hurt ${log.hurts}x, exposures ${log.exposures}, min telegraph ${log.minTelegraph.toFixed(2)} s`);
      expect(log.seconds).toBeLessThan(180);
      expect(log.maxPhase).toBe(3);
      expect(log.exposures).toBeGreaterThanOrEqual(3);
      expect(log.minTelegraph).toBeGreaterThanOrEqual(0.4);
      expect(log.biggestHit).toBeLessThanOrEqual(2);
      for (const st of ['lurk', 'reach', 'exposed', 'sink']) expect(log.states.has(st), st).toBe(true);
    }
  });

  it('Abyssal Maw: 60 s of melee, wand shots and the seven other spells by real input do nothing', () => {
    const log = fightMaw(0, { withoutFrost: true, seconds: 60 });
    expect(log.states.has('exposed')).toBe(false);
    expect(log.states.has('reach')).toBe(true);
  });

  it('Abyssal Maw: no weapon or spell hurts it in any closed state; Frost on the body alone does not open it', () => {
    const s = start(ALL_SPELLS);
    const g = s.g;
    s.place(...cell(0, 0, 2, 6));
    s.step(2);
    const boss = g.actor('maw')!;
    for (const state of ['sleep', 'lurk', 'reach']) {
      for (const phase of [1, 2, 3]) {
        boss.state = state;
        boss.t = 0;
        boss.hp = (boss.maxHp * (4 - phase)) / 3 - 1;
        proveImmune(s, boss, ALL_SPELLS, `forced phase ${phase}`);
      }
    }
    // Phase 2 and 3 need TWO arms frozen at once: one is not enough.
    g.enterMap(MAP, 'entrance');
    s.place(...cell(0, 0, 2, 6));
    s.step(2);
    const b = g.actor('maw')!;
    b.hp = b.maxHp / 2;
    let seenOne = false;
    for (let i = 0; i < 20 * 60; i++) {
      g.save.hp = 6;
      s.step(1);
      const up = tentacles(g).filter((t) => t.state !== 'bubble');
      if (up[0]) {
        g.hitActor(up[0], { dmg: 1, kx: 0, ky: 0, spell: 'frost', kind: 'spell' });
        seenOne ||= up[0].frozen > 0;
      }
      expect(b.state, 'one frozen arm in phase 2').not.toBe('exposed');
    }
    expect(seenOne).toBe(true);
    expect(b.hp).toBe(b.maxHp / 2);
    // Arms shrug off everything; only Frost changes them, and it does not wound them.
    const arm = tentacles(g).find((t) => t.state !== 'bubble');
    if (arm) {
      for (const spell of OTHER_SPELLS) g.hitActor(arm, { dmg: 50, kx: 0, ky: 0, spell, kind: 'spell' } as Hit);
      g.hitActor(arm, { dmg: 50, kx: 0, ky: 0, spell: null, kind: 'melee' });
      expect(arm.remove).toBe(false);
      expect(arm.dead).toBe(false);
    }
  });

  it('boss sprites are well formed', () => {
    for (const [id, frames] of [['boss:d02_sentinel', 4], ['boss:d02_abyssal_maw', 3], ['d02:maw_tentacle', 4]] as const) {
      const sp = ASCII_SPRITES[id];
      expect(sp, id).toBeDefined();
      expect(sp!.frames.length, `${id} frames`).toBeGreaterThanOrEqual(frames);
      const w = sp!.frames[0]![0]!.length;
      for (const fr of sp!.frames) {
        expect(fr.length, `${id} height`).toBe(sp!.frames[0]!.length);
        for (const row of fr) {
          expect(row.length, `${id} row "${row}"`).toBe(w);
          for (const ch of row) if (ch !== '.') expect(Object.keys(sp!.palette), `${id} colour "${ch}"`).toContain(ch);
        }
      }
    }
    expect(BOSSES.d02_sentinel!.hp).toBe(16);
    expect(BOSSES.d02_abyssal_maw!.hp).toBe(32);
  });
});
