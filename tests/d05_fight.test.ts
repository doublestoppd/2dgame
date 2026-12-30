// D05 Buried Citadel: the two boss fights, played for real by a scripted
// player that only uses the controller (walk, face, melee, cast). It reads
// what a human reads off the screen: bolts in flight, flashing floor marks,
// the boss's pose. No teleporting, no direct damage, no healing.

import { describe, expect, it } from 'vitest';
import '../src/game/bosses/d05_arc_sentinel';
import { D05_CORE_FLAGS } from '../src/game/bosses/d05_living_engine';
import { PLAYER, SIM_DT, TILE } from '../src/core/config';
import type { Action } from '../src/core/input';
import { acquireSpell } from '../src/core/progression';
import { BOSSES } from '../src/game/bossapi';
import { ASCII_SPRITES } from '../src/game/sprites';
import { marksOf } from '../src/game/foes/table';
import type { Actor, Hit } from '../src/game/types';
import { insideBoss, shippedMaps, sim, type Sim } from './helpers';

const maps = shippedMaps();
type Dir = 'up' | 'down' | 'left' | 'right';
/** `in`: seconds until it strikes there (else: from 0.2 s from now on). */
interface Zone { x: number; y: number; w: number; h: number; in?: number; }
const ALL_SPELLS = ['flame', 'frost', 'telekinesis', 'gale', 'lightning', 'revelation', 'blink', 'echo'];
const MOVES = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;
const cell = (cx: number, cy: number, c: number, r: number): [number, number] => [cx * 10 + 1 + c, cy * 9 + 1 + r];
const centre = (s: Sim): { x: number; y: number } => ({ x: s.g.p.x + PLAYER.hitboxW / 2, y: s.g.p.y + PLAYER.hitboxH / 2 });
const hits = (ax: number, ay: number, aw: number, ah: number, bx: number, by: number, bw: number, bh: number): boolean => ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;

function start(mapId: string, spawn: string, spells: string[]): Sim {
  const s = sim(maps, mapId, spawn);
  for (const sp of spells) s.g.save.progress = acquireSpell(s.g.save.progress, sp);
  return s;
}

/**
 * One frame of careful walking towards a goal (pixel position of the
 * player's centre). Looks 0.7 s ahead for every direction and prefers the
 * one that is not struck by a bolt, a danger zone or a creature.
 */
function steer(s: Sim, goal: { x: number; y: number }, zones: Zone[], bodies: Actor[]): { x: number; y: number } {
  const g = s.g;
  const p = g.p;
  let best: { x: number; y: number } = { x: 0, y: 0 };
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
      // Closest approach counts: walking past a nearby goal is not a detour.
      if (f <= 8) dist = Math.min(dist, Math.hypot(x + PLAYER.hitboxW / 2 - goal.x, y + PLAYER.hitboxH / 2 - goal.y));
      for (const sh of g.shots) {
        if (sh.team !== 'enemy' || sh.life < t) continue;
        if (hits(x - 2, y - 2, PLAYER.hitboxW + 4, PLAYER.hitboxH + 4, sh.x + sh.vx * t - sh.r, sh.y + sh.vy * t - sh.r, sh.r * 2, sh.r * 2)) firstHit = f;
      }
      for (const z of zones) if ((z.in === undefined ? f >= 12 : t > z.in - 0.05 && t < z.in + 0.3) && hits(x, y, PLAYER.hitboxW, PLAYER.hitboxH, z.x - 3, z.y - 3, z.w + 6, z.h + 6)) firstHit = firstHit || f;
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

/** Can the player's box stand centred on this point? */
const canStand = (s: Sim, x: number, y: number): boolean => !s.g.blocked(x - PLAYER.hitboxW / 2, y - PLAYER.hitboxH / 2, PLAYER.hitboxW, PLAYER.hitboxH, 'dodge');

/** Next point to walk to on the way to `goal`, around pillars (tile BFS). */
function waypoint(s: Sim, goal: { x: number; y: number }): { x: number; y: number } {
  const g = s.g;
  const c = centre(s);
  const W = g.map.width;
  const from = Math.floor(c.y / TILE) * W + Math.floor(c.x / TILE);
  const to = Math.floor(goal.y / TILE) * W + Math.floor(goal.x / TILE);
  if (from === to) return goal;
  // A boss is in the way like a pillar: the hero cannot walk through its body.
  const free = (i: number): boolean => i === to || i === from || (canStand(s, (i % W) * TILE + 8, Math.floor(i / W) * TILE + 8) && !insideBoss(g, (i % W) * TILE + 8 - PLAYER.hitboxW / 2, Math.floor(i / W) * TILE + 8 - PLAYER.hitboxH / 2));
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

const faceTo = (s: Sim, tx: number, ty: number): Dir => {
  const c = centre(s);
  return Math.abs(tx - c.x) > Math.abs(ty - c.y) ? (tx < c.x ? 'left' : 'right') : ty < c.y ? 'up' : 'down';
};

/** Every state the Living Engine can be hit in; none but `open` may hurt it. */
function proveImmune(s: Sim, boss: Actor, label: string): void {
  const g = s.g;
  const hp = boss.hp;
  for (const kind of ['melee', 'ranged'] as const) {
    boss.inv = 0;
    g.hitActor(boss, { dmg: 50, kx: 0, ky: 0, spell: null, kind });
  }
  for (const spell of ALL_SPELLS) {
    boss.inv = 0;
    g.hitActor(boss, { dmg: 50, kx: 0, ky: 0, spell, kind: 'spell' } as Hit);
  }
  expect(boss.hp, `${label}: immune in state ${boss.state}`).toBe(hp);
  expect(boss.dead).toBe(false);
  expect(boss.frozen).toBe(0);
  expect(boss.burn).toBe(0);
}

interface FightLog {
  seconds: number;
  hpLeft: number;
  hurts: number;
  states: Set<string>;
  maxPhase: number;
  exposures: number;
  /** Shortest time any attack state lasted before it struck. */
  minTelegraph: number;
  biggestHit: number;
}

function fightEngine(delayFrames: number, relics: number): FightLog {
  const s = start('d05_f2', 'f2_lift', ALL_SPELLS.slice(0, 5));
  const g = s.g;
  if (relics > 0) for (const d of ['d01', 'd02', 'd03', 'd04'].slice(0, relics)) g.save.progress.dungeons[d] = { bossDefeated: true, riftClosed: true, relicCollected: true };
  g.save.spell = 'lightning';
  // Walk in through the boss door side of the room.
  s.place(...cell(2, 0, 0, 3));
  s.step(1 + delayFrames);
  const boss = g.actor('living_engine')!;
  expect(boss).toBeDefined();
  const log: FightLog = { seconds: 0, hpLeft: 0, hurts: 0, states: new Set(), maxPhase: 1, exposures: 0, minTelegraph: 99, biggestHit: 0 };
  const core = D05_CORE_FLAGS.map((f, i) => ({ flag: f, a: g.actor(`core${i + 1}`)! }));
  for (const c of core) expect(c.a, c.flag).toBeDefined();
  let press: Action | null = null;
  let lastState = boss.state;
  let lastT = 0;
  let lastHp = g.save.hp;
  const TELE = new Set(['aim', 'surge', 'ring', 'purge', 'overload']);
  const frames = 180 * 60;
  let f = 0;
  for (; f < frames && !boss.dead && g.mode === 'play'; f++) {
    expect(Number.isFinite(boss.x) && Number.isFinite(boss.y) && Number.isFinite(boss.hp) && Number.isFinite(boss.t), 'boss numbers are finite').toBe(true);
    expect(Number.isFinite(g.p.x) && Number.isFinite(g.p.y)).toBe(true);
    log.states.add(boss.state);
    log.maxPhase = Math.max(log.maxPhase, Number(boss.d.phase));
    if (boss.state !== lastState) {
      if (TELE.has(lastState)) log.minTelegraph = Math.min(log.minTelegraph, lastT);
      if (boss.state === 'open') log.exposures++;
      lastState = boss.state;
    }
    lastT = boss.t;
    if (g.save.hp < lastHp) {
      log.hurts++;
      log.biggestHit = Math.max(log.biggestHit, lastHp - g.save.hp);
    }
    lastHp = g.save.hp;
    if (boss.state !== 'open') {
      // The player's own bolts must never get through the housing.
      if (f % 45 === 0) proveImmune(s, boss, `fight frame ${f}`);
    }

    const c = centre(s);
    const zones: Zone[] = [];
    if (boss.state === 'surge') zones.push({ x: Number(boss.d.sx) - 11, y: Number(boss.d.sy) - 11, w: 22, h: 22 });
    if (boss.state === 'purge') zones.push({ x: boss.x - 14, y: boss.y - 14, w: boss.w + 28, h: boss.h + 28 });
    const mites = g.actors.filter((a) => a.type === 'enemy' && !a.dead && !a.off && a.room === boss.room);
    // What the relay it called has marked on the floor.
    for (const m of mites) for (const { shape } of marksOf(m, g)) zones.push({ x: shape.x - shape.r, y: shape.y - shape.r, w: shape.r * 2, h: shape.r * 2, in: Number(m.d.tell) - m.t });
    // (And while it comes down, 0.18 s, it still hurts there.)
    for (const m of mites) if (m.state === 'strike') zones.push({ x: m.x + m.w / 2 - 23, y: m.y + m.h / 2 - 23, w: 46, h: 46, in: 0 });
    let goal = { x: c.x, y: c.y };
    let want: Action | null = null;
    let face: Dir | null = null;
    const nearMite = mites.find((m) => Math.hypot(m.x + m.w / 2 - c.x, m.y + m.h / 2 - c.y) < 20);
    // (Out of the mark first: nobody strikes on while it stamps.)
    if (nearMite && !marksOf(nearMite, g).length && (g.p.cd.melee ?? 0) <= 0) {
      face = faceTo(s, nearMite.x + nearMite.w / 2, nearMite.y + nearMite.h / 2);
      want = 'melee';
    } else if (boss.state === 'open' || boss.state === 'overload') {
      // Stand under the open housing and strike upwards.
      goal = { x: boss.x + boss.w / 2, y: boss.y + boss.h + (boss.state === 'open' ? 6 : 22) };
      if (boss.state === 'open' && Math.abs(c.x - goal.x) < 12 && c.y - (boss.y + boss.h) < 12) {
        face = 'up';
        if ((g.p.cd.melee ?? 0) <= 0) want = 'melee';
      }
    } else {
      // Wake the nearest dark relay: stand in its column, face it, cast.
      const dark = core.filter((k) => !g.flag(k.flag));
      const pick = dark.sort((a, b) => Math.abs(a.a.x + 8 - c.x) - Math.abs(b.a.x + 8 - c.x))[0];
      if (pick && boss.state !== 'purge') {
        goal = { x: pick.a.x + 8, y: 4 * TILE + 8 };
        if (Math.abs(c.x - goal.x) < 5 && Math.abs(c.y - goal.y) < 20 && (g.p.cd.lightning ?? 0) <= 0) {
          face = pick.a.y < c.y ? 'up' : 'down';
          want = 'spell';
        }
      } else goal = { x: c.x < boss.x + boss.w / 2 ? 24 * TILE + 8 : 35 * TILE + 8, y: 5 * TILE + 8 };
    }
    const move = steer(s, waypoint(s, goal), zones, mites);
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
  expect(boss.dead, `Living Engine beaten (hp ${boss.hp}, phase ${String(boss.d.phase)}, ${log.seconds.toFixed(0)} s)`).toBe(true);
  expect(g.flag('d05.boss')).toBe(true);
  return log;
}

function fightSentinel(delayFrames: number): FightLog {
  // No Lightning: the miniboss must be beatable before the spell is won.
  const s = start('d05_f1', 'entrance', ALL_SPELLS.slice(0, 4));
  const g = s.g;
  s.place(...cell(1, 0, 4, 6));
  s.step(1 + delayFrames);
  const boss = g.actor('arc_sentinel')!;
  expect(boss).toBeDefined();
  const room = g.rooms.find((r) => r.id === boss.room)!;
  const log: FightLog = { seconds: 0, hpLeft: 0, hurts: 0, states: new Set(), maxPhase: 1, exposures: 0, minTelegraph: 99, biggestHit: 0 };
  const corners = [[2, 2], [7, 2], [2, 6], [7, 6], [4.5, 1.2], [4.5, 6.8], [1.2, 4], [7.8, 4]].map(([cx, cy]) => ({ x: room.x + cx! * TILE, y: room.y + cy! * TILE }));
  let press: Action | null = null;
  let lastState = boss.state;
  let lastT = 0;
  let lastHp = g.save.hp;
  let f = 0;
  for (; f < 180 * 60 && !boss.dead && g.mode === 'play'; f++) {
    expect(Number.isFinite(boss.x) && Number.isFinite(boss.y) && Number.isFinite(boss.hp)).toBe(true);
    log.states.add(boss.state);
    if (boss.hp <= boss.maxHp / 2) log.maxPhase = 2;
    if (boss.state !== lastState) {
      if (lastState === 'charge') log.minTelegraph = Math.min(log.minTelegraph, lastT);
      if (boss.state === 'vent') log.exposures++;
      lastState = boss.state;
    }
    lastT = boss.t;
    if (g.save.hp < lastHp) {
      log.hurts++;
      log.biggestHit = Math.max(log.biggestHit, lastHp - g.save.hp);
    }
    lastHp = g.save.hp;
    if (boss.state !== 'vent' && f % 45 === 0) {
      // Armoured: nothing the player owns at this point gets through.
      const hp = boss.hp;
      for (const hit of [{ spell: null, kind: 'melee' }, { spell: null, kind: 'ranged' }, ...ALL_SPELLS.filter((x) => x !== 'lightning').map((spell) => ({ spell, kind: 'spell' }))]) {
        boss.inv = 0;
        g.hitActor(boss, { dmg: 50, kx: 0, ky: 0, ...hit } as Hit);
      }
      expect(boss.hp, `sentinel armoured in ${boss.state}`).toBe(hp);
    }
    const c = centre(s);
    const bx = boss.x + boss.w / 2;
    const by = boss.y + boss.h / 2;
    const ventLeft = boss.state === 'vent' ? (boss.hp <= boss.maxHp / 2 ? 2.6 : 3.2) - boss.t : 0;
    let goal: { x: number; y: number };
    let want: Action | null = null;
    let face: Dir | null = null;
    const bodies: Actor[] = [];
    if (ventLeft > 0.5) {
      // Close in from the nearest side and strike.
      const spots = [{ x: bx + 17, y: by }, { x: bx - 17, y: by }, { x: bx, y: by + 16 }, { x: bx, y: by - 16 }].filter((q) => canStand(s, q.x, q.y));
      goal = spots.sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y))[0] ?? c;
      if (Math.hypot(c.x - goal.x, c.y - goal.y) < 7) {
        face = faceTo(s, bx, by);
        if ((g.p.cd.melee ?? 0) <= 0) want = 'melee';
      }
    } else {
      bodies.push(boss);
      goal = corners.slice().sort((a, b) => Math.hypot(b.x - bx, b.y - by) - Math.hypot(b.x - c.x, b.y - c.y) * 0.5 - (Math.hypot(a.x - bx, a.y - by) - Math.hypot(a.x - c.x, a.y - c.y) * 0.5))[0]!;
    }
    const move = steer(s, waypoint(s, goal), [], bodies);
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
  expect(boss.dead, `Arc Sentinel beaten (hp ${boss.hp}, ${log.seconds.toFixed(0)} s)`).toBe(true);
  expect(g.flag('d05.mini')).toBe(true);
  return log;
}

describe('d05 boss fights, played with the controller', () => {
  it('Arc Sentinel: a 3-heart player without Lightning wins inside 3 minutes', () => {
    for (const delay of [0, 71]) {
      const log = fightSentinel(delay);
      console.log(`[d05 sentinel] delay ${delay}: won in ${log.seconds.toFixed(1)} s, hp left ${log.hpLeft}/6, hurt ${log.hurts}x, vents ${log.exposures}, min telegraph ${log.minTelegraph.toFixed(2)} s`);
      expect(log.seconds).toBeLessThan(180);
      expect(log.minTelegraph).toBeGreaterThanOrEqual(0.4);
      expect(log.biggestHit).toBeLessThanOrEqual(2);
      expect(log.maxPhase).toBe(2);
      for (const st of ['drift', 'charge', 'vent']) expect(log.states.has(st), st).toBe(true);
    }
  });

  it('Living Engine: a 3-heart player with no relics wins inside 3 minutes, through all three phases', () => {
    for (const [delay, relics] of [[0, 0], [91, 4]] as const) {
      const log = fightEngine(delay, relics);
      console.log(`[d05 engine] delay ${delay} relics ${relics}: won in ${log.seconds.toFixed(1)} s, hp left ${log.hpLeft}/6, hurt ${log.hurts}x, exposures ${log.exposures}, min telegraph ${log.minTelegraph.toFixed(2)} s`);
      expect(log.seconds).toBeLessThan(180);
      expect(log.maxPhase).toBe(3);
      expect(log.exposures).toBeGreaterThanOrEqual(3);
      expect(log.minTelegraph).toBeGreaterThanOrEqual(0.4);
      expect(log.biggestHit).toBeLessThanOrEqual(2);
      for (const st of ['idle', 'aim', 'surge', 'ring', 'overload', 'open', 'purge']) expect(log.states.has(st), st).toBe(true);
    }
  });

  it('Living Engine: no weapon or spell hurts it in any closed state, by hook or by real input', () => {
    const s = start('d05_f2', 'f2_lift', ALL_SPELLS);
    const g = s.g;
    s.place(...cell(2, 0, 8, 4));
    s.step(2);
    const boss = g.actor('living_engine')!;
    const seen = new Set<string>();
    // Force each closed state in turn and attack it with everything.
    for (const state of ['sleep', 'idle', 'aim', 'surge', 'ring', 'overload', 'purge']) {
      for (const phase of [1, 2, 3]) {
        boss.state = state;
        boss.t = 0;
        boss.d.phase = phase;
        boss.hp = (boss.maxHp * (4 - phase)) / 3;
        proveImmune(s, boss, `forced phase ${phase}`);
        seen.add(state);
      }
    }
    expect(seen.size).toBe(7);
    // Real input: stand under it and use melee, the wand and every spell.
    g.enterMap('d05_f2', 'f2_lift');
    s.step(2);
    const b = g.actor('living_engine')!;
    for (const spell of [null, 'ranged', ...ALL_SPELLS]) {
      g.save.hp = 6;
      g.p.x = b.x + b.w / 2 - PLAYER.hitboxW / 2;
      g.p.y = b.y + b.h + 4;
      g.p.kx = g.p.ky = 0;
      g.p.inv = 5;
      g.p.cd = {};
      g.p.facing = 'up';
      if (spell !== null && spell !== 'ranged') g.save.spell = spell;
      s.press(spell === null ? 'melee' : spell === 'ranged' ? 'ranged' : 'spell');
      s.step(40);
      expect(b.hp, `real ${String(spell ?? 'melee')}`).toBe(b.maxHp);
      expect(b.state, 'direct Lightning does not open it').not.toBe('open');
    }
    // Too few live relays never open it: one in phase 1, two in 2, three in 3.
    for (const phase of [1, 2, 3]) {
      g.enterMap('d05_f2', 'f2_lift');
      s.place(...cell(2, 0, 1, 3));
      s.step(120);
      const e = g.actor('living_engine')!;
      e.d.phase = phase;
      e.hp = (e.maxHp * (4 - phase)) / 3;
      for (let i = 0; i < 9 * 60; i++) {
        g.save.hp = 6;
        for (let n = 0; n < phase; n++) g.hitActor(g.actor(`core${n + 1}`)!, { dmg: 0, kx: 0, ky: 0, spell: 'lightning', kind: 'spell' });
        expect(D05_CORE_FLAGS.filter((x) => g.flag(x)).length).toBe(phase);
        s.step(1);
        expect(e.state === 'open' || e.state === 'overload', `phase ${phase} with ${phase} relays`).toBe(false);
      }
      // One more relay does.
      for (let i = 0; i < 200 && e.state !== 'open'; i++) {
        g.save.hp = 6;
        for (let n = 0; n <= phase; n++) g.hitActor(g.actor(`core${n + 1}`)!, { dmg: 0, kx: 0, ky: 0, spell: 'lightning', kind: 'spell' });
        s.step(1);
      }
      expect(e.state, `phase ${phase} opens with ${phase + 1} relays`).toBe('open');
    }
  });

  it('timed crossings can be walked with real movement and real cooldowns', () => {
    type Leg = { map: string; spawn: string; room: [number, number]; casts: { spell: string; at: [number, number]; face: Dir }[]; path: [number, number][]; live: string[]; name: string };
    const legs: Leg[] = [
      { name: 'Turbine Gallery, east to west', map: 'd05_f1', spawn: 'entrance', room: [2, 1], casts: [{ spell: 'gale', at: [5, 1], face: 'right' }], path: [[5, 3], [1, 3]], live: ['t.d05_tg'] },
      { name: 'Turbine Gallery, west to east', map: 'd05_f1', spawn: 'entrance', room: [2, 1], casts: [{ spell: 'gale', at: [1, 1], face: 'left' }], path: [[1, 3], [4, 3]], live: ['t.d05_tg2'] },
      { name: 'Bridge Circuit, east to west', map: 'd05_f2', spawn: 'f2_lift', room: [2, 1], casts: [{ spell: 'lightning', at: [7, 2], face: 'up' }], path: [[7, 3], [4, 3]], live: ['t.d05_br'] },
      { name: 'Bridge Circuit, west to east', map: 'd05_f2', spawn: 'f2_lift', room: [2, 1], casts: [{ spell: 'lightning', at: [4, 1], face: 'up' }], path: [[4, 3], [7, 3]], live: ['t.d05_br2'] },
      { name: 'Storm Turbine span', map: 'd05_f2', spawn: 'f2_lift', room: [1, 2], casts: [{ spell: 'gale', at: [2, 1], face: 'left' }], path: [[4, 1], [4, 5]], live: ['t.d05_st'] },
      { name: 'Twin Coil Cache', map: 'd05_f2', spawn: 'f2_lift', room: [0, 2], casts: [{ spell: 'lightning', at: [4, 1], face: 'left' }, { spell: 'lightning', at: [4, 1], face: 'right' }], path: [[4, 4]], live: ['t.d05_tin'] },
      { name: 'Regulator Room', map: 'd05_f2', spawn: 'f2_lift', room: [2, 2], casts: [{ spell: 'frost', at: [4, 1], face: 'left' }, { spell: 'lightning', at: [4, 1], face: 'right' }], path: [[4, 4]], live: ['t.d05_regin'] },
    ];
    for (const leg of legs) {
      const s = start(leg.map, leg.spawn, ALL_SPELLS.slice(0, 5));
      const g = s.g;
      const first = cell(leg.room[0], leg.room[1], ...leg.casts[0]!.at);
      s.place(first[0], first[1]);
      s.step(40);
      for (const a of g.actors) if (a.type === 'enemy' && a.room === g.room?.id) g.damage(a, 99);
      g.shots = [];
      g.save.hp = 6;
      s.place(first[0], first[1]);
      g.p.kx = g.p.ky = 0;
      g.p.cd = {};
      let frames = 0;
      for (const c of leg.casts) {
        g.save.spell = c.spell;
        g.p.facing = c.face;
        // Wait out the real cooldown (and the bolt's flight for Frost).
        for (let i = 0; i < 200 && (g.p.cd[c.spell] ?? 0) > 0; i++, frames++) s.step(1);
        s.press('spell');
        frames += 2;
        if (c.spell === 'frost') {
          s.step(30);
          frames += 30;
        }
      }
      for (const [c, r] of leg.path) {
        const [tx, ty] = cell(leg.room[0], leg.room[1], c, r);
        const gx = tx * TILE + 8;
        const gy = ty * TILE + 12;
        for (let i = 0; i < 600; i++, frames++) {
          const pc = centre(s);
          const dx = gx - pc.x;
          const dy = gy - pc.y;
          if (Math.abs(dx) < 1.5 && Math.abs(dy) < 1.5) break;
          s.step(1, Math.abs(dx) >= 1.5 ? { x: Math.sign(dx), y: 0 } : { x: 0, y: Math.sign(dy) });
        }
      }
      const end = cell(leg.room[0], leg.room[1], ...leg.path[leg.path.length - 1]!);
      const pc = centre(s);
      expect([Math.floor(pc.x / TILE), Math.floor(pc.y / TILE)], `${leg.name}: arrived`).toEqual(end);
      expect(g.save.hp, `${leg.name}: no fall, no hurt`).toBe(6);
      for (const f of leg.live) expect(g.flag(f), `${leg.name}: ${f} after ${(frames / 60).toFixed(1)} s`).toBe(true);
      expect(g.mode).toBe('play');
      // Slack for a human: a timed span must stay up at least a second longer.
      if (leg.casts.length === 1) {
        let spare = 0;
        for (; spare < 600 && g.flag(leg.live[0]!); spare++) s.step(1);
        expect(spare / 60, `${leg.name}: seconds to spare`).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it('boss sprites are well formed and match their hitboxes', () => {
    for (const [id, frames] of [['d05_arc_sentinel', 4], ['d05_living_engine', 4]] as const) {
      const sp = ASCII_SPRITES[`boss:${id}`]!;
      const def = BOSSES[id]!;
      expect(sp, id).toBeDefined();
      expect(sp.frames.length, `${id} frames`).toBe(frames);
      for (const fr of sp.frames) {
        expect(fr.length, `${id} height`).toBe(def.h);
        for (const row of fr) {
          expect(row.length, `${id} row "${row}"`).toBe(def.w);
          for (const ch of row) if (ch !== '.') expect(Object.keys(sp.palette), `${id} colour "${ch}"`).toContain(ch);
        }
      }
      // The open / venting frames must look different from the closed ones.
      expect(sp.frames[2]!.join('')).not.toBe(sp.frames[0]!.join(''));
      if (process.env.D05_SHOW) console.log(sp.frames.map((fr) => fr.join('\n')).join('\n\n'));
    }
  });
});
