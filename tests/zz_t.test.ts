// D01 Overgrown Sanctuary: the two boss fights, played for real by a scripted
// player that only uses the controller (walk, turn, roll, melee, wand shot,
// cast). It reads what a human reads off the screen: spores in flight, the
// cracks where roots will erupt, the Warden's slam ring and charge lane, the
// bloom's open or closed pose. No teleporting, no direct damage, no healing.

import { describe, expect, it } from 'vitest';
import '../src/game/bosses/d01_warden';
import { d01BloomRoots } from '../src/game/bosses/d01_hollow_bloom';
import { PLAYER, SIM_DT, TILE } from '../src/core/config';
import type { Action } from '../src/core/input';
import { acquireSpell, hasSpell } from '../src/core/progression';
import { BOSSES } from '../src/game/bossapi';
import { ASCII_SPRITES } from '../src/game/sprites';
import type { Actor, Hit } from '../src/game/types';
import { shippedMaps, sim, takeTablet, type Sim } from './helpers';

const maps = shippedMaps();
let HU: string[] = [];
const MAP = 'd01_f1';
type Dir = 'up' | 'down' | 'left' | 'right';
const FACE: Record<Dir, { x: number; y: number }> = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
/** A place that will hurt between `from` and `until` seconds from now. */
interface Zone { x: number; y: number; w: number; h: number; from: number; until: number; }
const ALL_SPELLS = ['flame', 'frost', 'telekinesis', 'gale', 'lightning', 'revelation', 'blink', 'echo'];
const MOVES = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;
const centre = (s: Sim): { x: number; y: number } => ({ x: s.g.p.x + PLAYER.hitboxW / 2, y: s.g.p.y + PLAYER.hitboxH / 2 });
const hits = (ax: number, ay: number, aw: number, ah: number, bx: number, by: number, bw: number, bh: number): boolean => ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;

function start(spells: string[]): Sim {
  const s = sim(maps, MAP, 'entrance');
  for (const sp of spells) s.g.save.progress = acquireSpell(s.g.save.progress, sp);
  return s;
}

/**
 * One frame of careful walking towards a goal (pixel position of the
 * player's centre). Looks 0.7 s ahead for every direction and prefers the
 * one that is not struck by a shot, a danger zone or a creature. `hitIn` is
 * how many frames the chosen direction stays unharmed (0 = all clear).
 */
function steer(s: Sim, goal: { x: number; y: number }, zones: Zone[], bodies: Actor[]): { x: number; y: number; hitIn: number } {
  const g = s.g;
  const p = g.p;
  let best = { x: 0, y: 0, hitIn: 0 };
  let bestCost = Infinity;
  for (const [mx, my] of MOVES) {
    let x = p.x;
    let y = p.y;
    let firstHit = 0;
    let dist = Math.hypot(x + PLAYER.hitboxW / 2 - goal.x, y + PLAYER.hitboxH / 2 - goal.y);
    for (let f = 1; f <= 42 && firstHit === 0; f++) {
      const nx = x + mx * PLAYER.speed * SIM_DT;
      const ny = y + my * PLAYER.speed * SIM_DT;
      if (!g.blocked(nx, y, PLAYER.hitboxW, PLAYER.hitboxH, 'player')) x = nx;
      if (!g.blocked(x, ny, PLAYER.hitboxW, PLAYER.hitboxH, 'player')) y = ny;
      const t = f * SIM_DT;
      // Closest approach counts: walking past a nearby goal is not a detour.
      if (f <= 8) dist = Math.min(dist, Math.hypot(x + PLAYER.hitboxW / 2 - goal.x, y + PLAYER.hitboxH / 2 - goal.y));
      for (const sh of g.shots) {
        if (sh.team !== 'enemy' || sh.life < t) continue;
        if (hits(x - 2, y - 2, PLAYER.hitboxW + 4, PLAYER.hitboxH + 4, sh.x + sh.vx * t - sh.r, sh.y + sh.vy * t - sh.r, sh.r * 2, sh.r * 2)) firstHit = f;
      }
      for (const z of zones) if (t >= z.from - 0.05 && t <= z.until && hits(x, y, PLAYER.hitboxW, PLAYER.hitboxH, z.x - 2, z.y - 2, z.w + 4, z.h + 4)) firstHit = firstHit || f;
      for (const b of bodies) if (hits(x, y, PLAYER.hitboxW, PLAYER.hitboxH, b.x - 4, b.y - 4, b.w + 8, b.h + 8)) firstHit = firstHit || f;
    }
    const cost = (firstHit > 0 ? 5000 - firstHit * 100 : 0) + dist + (mx === 0 && my === 0 ? 0 : 0.5);
    if (cost < bestCost) {
      bestCost = cost;
      best = { x: mx, y: my, hitIn: firstHit };
    }
  }
  return best;
}

/** Can the player's box stand centred on this point? */
const canStand = (s: Sim, x: number, y: number): boolean => !s.g.blocked(x - PLAYER.hitboxW / 2, y - PLAYER.hitboxH / 2, PLAYER.hitboxW, PLAYER.hitboxH, 'player');

/** Next point to walk to on the way to `goal`, around pillars and the bloom (tile BFS). */
function waypoint(s: Sim, goal: { x: number; y: number }): { x: number; y: number } {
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

const faceTo = (s: Sim, tx: number, ty: number): Dir => {
  const c = centre(s);
  return Math.abs(tx - c.x) > Math.abs(ty - c.y) ? (tx < c.x ? 'left' : 'right') : ty < c.y ? 'up' : 'down';
};

interface Plan {
  goal: { x: number; y: number };
  zones: Zone[];
  bodies: Actor[];
  /** Button to press once standing still and facing `face`. */
  want: Action | null;
  face: Dir | null;
}
interface FightLog {
  seconds: number;
  hpLeft: number;
  hurts: number;
  biggestHit: number;
  rolls: number;
  states: Set<string>;
}

/**
 * Plays until the boss falls, the hero falls or time runs out. Each frame
 * the plan says where to go and what to press; this turns it into stick and
 * button input: walk (dodging), tap a direction to turn, press, roll out of
 * anything that cannot be walked out of.
 */
function play(s: Sim, boss: Actor, seconds: number, plan: (f: number) => Plan, watch: (f: number) => void): FightLog {
  const g = s.g;
  const log: FightLog = { seconds: 0, hpLeft: 0, hurts: 0, biggestHit: 0, rolls: 0, states: new Set() };
  let pressed = false;
  let lastHp = g.save.hp;
  let f = 0;
  for (; f < seconds * 60 && !boss.dead && g.mode === 'play'; f++) {
    expect(Number.isFinite(boss.x) && Number.isFinite(boss.y) && Number.isFinite(boss.hp) && Number.isFinite(boss.t), 'boss numbers are finite').toBe(true);
    expect(Number.isFinite(g.p.x) && Number.isFinite(g.p.y), 'player numbers are finite').toBe(true);
    const room = g.rooms.find((r) => r.id === boss.room)!;
    expect(boss.x >= room.x + TILE - 0.01 && boss.y >= room.y + TILE - 0.01 && boss.x + boss.w <= room.x + room.w - TILE + 0.01 && boss.y + boss.h <= room.y + room.h - TILE + 0.01, `boss inside its room at ${boss.x.toFixed(1)},${boss.y.toFixed(1)}`).toBe(true);
    log.states.add(boss.state);
    if (g.save.hp < lastHp) {
      log.hurts++; HU.push(`${((g.p.x+5)/16-30).toFixed(1)},${((g.p.y+4)/16-9).toFixed(1)}:${boss.state}`);
      log.biggestHit = Math.max(log.biggestHit, lastHp - g.save.hp);
    }
    lastHp = g.save.hp;
    watch(f);
    const pl = plan(f);
    const move = steer(s, waypoint(s, pl.goal), pl.zones, pl.bodies);
    const held: Action[] = [];
    let stick = { x: move.x, y: move.y };
    if (move.hitIn > 0 && move.hitIn <= 14 && g.p.dodgeCd <= 0 && g.p.dodgeT <= 0 && (move.x !== 0 || move.y !== 0) && !pressed) {
      // Cannot walk clear in time: roll through it.
      held.push('dodge');
      log.rolls++;
      pressed = true;
    } else if (pl.want && pl.face && move.x === 0 && move.y === 0 && move.hitIn === 0) {
      if (g.p.facing !== pl.face) stick = FACE[pl.face];
      else if (!pressed) {
        held.push(pl.want);
        pressed = true;
      } else pressed = false;
    } else pressed = false;
    s.step(1, stick, held);
    if (g.script.active) s.skipText();
  }
  log.seconds = f / 60;
  log.hpLeft = g.mode === 'play' ? g.save.hp : 0;
  return log;
}

/** Nothing but Flame may touch the closed bloom. */
function proveImmune(s: Sim, boss: Actor, label: string): void {
  const g = s.g;
  const hp = boss.hp;
  const open = boss.d.open;
  const layers = boss.d.layers;
  for (const kind of ['melee', 'ranged'] as const) {
    boss.inv = 0;
    g.hitActor(boss, { dmg: 50, kx: 0, ky: 0, spell: null, kind });
  }
  for (const spell of ALL_SPELLS.filter((x) => x !== 'flame')) {
    boss.inv = 0;
    g.hitActor(boss, { dmg: 50, kx: 0, ky: 0, spell, kind: 'spell' } as Hit);
  }
  expect(boss.hp, `${label}: immune in state ${boss.state}`).toBe(hp);
  expect(boss.d.open, `${label}: still closed`).toBe(open);
  expect(boss.d.layers, `${label}: growth untouched`).toBe(layers);
  expect(boss.dead).toBe(false);
  expect(boss.frozen).toBe(0);
  expect(boss.burn).toBe(0);
}

const bloomOpen = (s: Sim, boss: Actor): boolean => Number(boss.d.open ?? 0) > s.g.time;
const bloomPhase = (boss: Actor): number => (boss.hp > (boss.maxHp * 2) / 3 ? 1 : boss.hp > boss.maxHp / 3 ? 2 : 3);

interface BloomLog extends FightLog {
  maxPhase: number;
  exposures: number;
  minTelegraph: number;
  casts: number;
}

function fightBloom(delayFrames: number, spells: string[]): BloomLog {
  const s = start(spells);
  const g = s.g;
  g.save.spell = 'flame';
  // Walk in through the boss door.
  s.place(25, 16);
  s.step(1 + delayFrames, { x: 0, y: -1 });
  const boss = g.actor('hollow_bloom')!;
  expect(boss).toBeDefined();
  expect(g.save.hp).toBe(6);
  expect(g.relics).toBe(0);
  const extra = { maxPhase: 1, exposures: 0, minTelegraph: 99, casts: 0 };
  const born = new Map<string, number>();
  let wasOpen = false;
  let lastCd = 0;
  let lastState = boss.state;
  let shotsBefore = 0;
  let minionsBefore = 0;
  let struck = new Set<string>();
  const minions = (): Actor[] => g.actors.filter((a) => a.type === 'enemy' && !a.dead && !a.off && !a.remove && a.room === boss.room);
  const log = play(s, boss, 180, () => {
    const c = centre(s);
    const bx = boss.x + boss.w / 2;
    const by = boss.y + boss.h / 2;
    const open = bloomOpen(s, boss);
    const zones: Zone[] = d01BloomRoots(boss).map((r) => ({ x: r.x - 6, y: r.y - 6, w: 12, h: 12, from: Math.max(0, r.tele - r.t), until: r.tele + 0.45 - r.t }));
    const foes = minions();
    const near = foes.find((m) => Math.hypot(m.x + m.w / 2 - c.x, m.y + m.h / 2 - c.y) < 19);
    if (near && (g.p.cd.melee ?? 0) <= 0) return { goal: c, zones, bodies: [], want: 'melee', face: faceTo(s, near.x + near.w / 2, near.y + near.h / 2) };
    // Stand against the nearest side of the flower: close enough to strike,
    // and the fire reaches the growth from there too.
    const spots = [
      { x: bx, y: boss.y + boss.h + 6 },
      { x: bx, y: boss.y - 6 },
      { x: boss.x - 7, y: by },
      { x: boss.x + boss.w + 7, y: by },
    ].filter((q) => canStand(s, q.x, q.y));
    const goal = spots.sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y))[0] ?? c;
    let want: Action | null = null;
    let face: Dir | null = null;
    if (Math.hypot(c.x - goal.x, c.y - goal.y) < 4) {
      face = faceTo(s, bx, by);
      if (open) {
        if ((g.p.cd.melee ?? 0) <= 0) want = 'melee';
      } else if (boss.state !== 'sleep' && g.time >= Number(boss.d.wet) && (g.p.cd.flame ?? 0) <= 0) want = 'spell';
    }
    return { goal, zones, bodies: foes, want, face };
  }, (f) => {
    extra.maxPhase = Math.max(extra.maxPhase, bloomPhase(boss));
    const open = bloomOpen(s, boss);
    if (open && !wasOpen) extra.exposures++;
    wasOpen = open;
    // Telegraphs, measured from what is on screen: a root from its first
    // crack to the spike, spores and minions from the start of the pose.
    const live = new Set<string>();
    for (const r of d01BloomRoots(boss)) {
      const key = `${r.x}|${r.y}`;
      live.add(key);
      if (!born.has(key)) born.set(key, f);
      if (r.live && !struck.has(key)) {
        struck.add(key);
        extra.minTelegraph = Math.min(extra.minTelegraph, (f - born.get(key)!) / 60);
      }
    }
    for (const key of [...born.keys()]) if (!live.has(key)) born.delete(key);
    struck = new Set([...struck].filter((k) => live.has(k)));
    const shots = g.shots.filter((x) => x.team === 'enemy').length;
    const foes = minions().length;
    if (boss.state !== lastState) {
      lastState = boss.state;
      shotsBefore = shots;
      minionsBefore = foes;
    } else if (boss.state === 'spores' || boss.state === 'spiral' || boss.state === 'summon') {
      if ((shots > shotsBefore || foes > minionsBefore) && shotsBefore >= 0) {
        extra.minTelegraph = Math.min(extra.minTelegraph, boss.t);
        shotsBefore = -1;
      }
    }
    if (shotsBefore >= 0) shotsBefore = Math.min(shotsBefore, shots);
    if ((g.p.cd.flame ?? 0) > lastCd) extra.casts++;
    lastCd = g.p.cd.flame ?? 0;
    // The hero's blade, wand and every other spell must never get through.
    if (!open && f % 30 === 0) proveImmune(s, boss, `fight frame ${f}`);
  });
  expect(g.mode, `the player is still standing (boss hp ${boss.hp}, ${log.seconds.toFixed(0)} s)`).toBe('play');
  expect(boss.dead, `Hollow Bloom beaten (hp ${boss.hp}, phase ${bloomPhase(boss)}, ${log.seconds.toFixed(0)} s, hero hp ${g.save.hp})`).toBe(true);
  expect(g.flag('d01.boss')).toBe(true);
  return { ...log, ...extra };
}

interface WardenLog extends FightLog {
  enraged: boolean;
  dazes: number;
  minTelegraph: number;
}

function fightWarden(delayFrames: number): WardenLog {
  // No spells at all: the Warden is what hands out Flame.
  const s = start([]);
  const g = s.g;
  s.place(31, 22);
  s.step(1 + delayFrames);
  const boss = g.actor('warden')!;
  expect(boss).toBeDefined();
  expect(hasSpell(g.save.progress, 'flame')).toBe(false);
  const extra = { enraged: false, dazes: 0, minTelegraph: 99 };
  let lastState = boss.state;
  let lastT = 0;
  const log = play(s, boss, 180, () => {
    const c = centre(s);
    const bx = boss.x + boss.w / 2;
    const by = boss.y + boss.h / 2;
    const zones: Zone[] = [];
    const fast = boss.hp <= boss.maxHp / 2;
    if (boss.state === 'slamWind') zones.push({ x: bx - 32, y: by - 32, w: 64, h: 64, from: 0.7 - boss.t, until: 0.75 - boss.t });
    if (boss.state === 'chargeWind' || boss.state === 'charge') {
      // The marked lane: the Warden's body swept along it.
      const wait = boss.state === 'chargeWind' ? (fast ? 0.5 : 0.6) - boss.t : 0;
      for (let i = 0; i <= 9; i++) zones.push({ x: boss.x + Number(boss.d.vx) * i * 13, y: boss.y + Number(boss.d.vy) * i * 13, w: boss.w, h: boss.h, from: wait + (i * 13) / 130 - 0.1, until: wait + (i * 13) / 130 + 0.25 });
    }
    if (boss.state === 'dazed' && boss.t < 1.25) {
      // Dazed against a wall: close in and strike.
      const spots = [{ x: bx + 16, y: by }, { x: bx - 16, y: by }, { x: bx, y: by + 14 }, { x: bx, y: by - 14 }].filter((q) => canStand(s, q.x, q.y));
      const goal = spots.sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y))[0] ?? c;
      const there = Math.hypot(c.x - goal.x, c.y - goal.y) < 5;
      return { goal, zones, bodies: [], want: there && (g.p.cd.melee ?? 0) <= 0 ? 'melee' : null, face: there ? faceTo(s, bx, by) : null };
    }
    // Otherwise keep a wand's length away, in line with it, and shoot.
    const spots = [{ x: bx + 62, y: by }, { x: bx - 62, y: by }, { x: bx, y: by + 62 }, { x: bx, y: by - 62 }].filter((q) => canStand(s, q.x, q.y));
    const goal = spots.sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y))[0] ?? c;
    const lined = Math.min(Math.abs(c.x - bx), Math.abs(c.y - by)) < 6 && Math.hypot(c.x - bx, c.y - by) < 84 && Math.hypot(c.x - bx, c.y - by) > 46;
    const calm = boss.state === 'idle' || boss.state === 'rest' || boss.state === 'dazed';
    return { goal: lined && calm ? c : goal, zones, bodies: boss.state === 'dazed' ? [] : [boss], want: lined && calm && (g.p.cd.ranged ?? 0) <= 0 ? 'ranged' : null, face: lined ? faceTo(s, bx, by) : null };
  }, () => {
    if (boss.hp <= boss.maxHp / 2) extra.enraged = true;
    if (boss.state !== lastState) {
      if (lastState === 'slamWind' || lastState === 'chargeWind') extra.minTelegraph = Math.min(extra.minTelegraph, lastT + SIM_DT);
      if (boss.state === 'dazed') extra.dazes++;
      // Every wind-up starts where the hero can see it (the court is two screens tall).
      if (boss.state === 'slamWind' || boss.state === 'chargeWind') expect(Math.abs(boss.y + boss.h / 2 - (g.p.y + 4)), 'wind-up on screen').toBeLessThanOrEqual(60);
      lastState = boss.state;
    }
    lastT = boss.t;
  });
  expect(g.mode, `the player is still standing (boss hp ${boss.hp}, ${log.seconds.toFixed(0)} s)`).toBe('play');
  expect(boss.dead, `Rootbound Warden beaten (hp ${boss.hp}, ${log.seconds.toFixed(0)} s, hero hp ${g.save.hp})`).toBe(true);
  expect(g.flag('d01.warden')).toBe(true);
  s.skipText();
  expect(hasSpell(g.save.progress, 'flame'), 'the Warden gives nothing: the tablet does').toBe(false);
  takeTablet(s, 'flame');
  return { ...log, ...extra };
}


import { appendFileSync as apf } from 'node:fs';
it('cmp', () => { 
 let win=0, hp=0; const all: string[]=[]; const lost: string[]=[];
 for (let d=0; d<240; d+=6) { HU=[]; try { const l=(fightWarden as any)(d); win++; hp+=l.hpLeft; } catch (e: any) { lost.push(d+' '+HU.join(' ')); } all.push(...HU); }
 apf('/tmp/claude-0/s/113129140302/scratchpad/tablet/tr.txt', `new win ${win}/40 hp ${(hp/Math.max(1,win)).toFixed(2)} hurts ${all.length}\n  ${lost.join('\n  ')}\n`);
}, 900000);
