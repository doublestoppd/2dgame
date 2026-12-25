// D04 Whispering Tower: the two boss fights, played for real by a scripted
// player that only uses the controller (walk, turn, melee, wand, cast). It
// reads what a human reads off the screen: the flashing lane of a rush or a
// dive, bolts in flight, the boss's pose. No teleporting during a fight, no
// direct damage, no healing. Also: the timed puzzle crossings walked with
// real movement and real cooldowns.

import { describe, expect, it } from 'vitest';
import '../src/game/bosses/d04_storm_sentinel';
import '../src/game/bosses/d04_tempest_wyrm';
import { PLAYER, SIM_DT, TILE } from '../src/core/config';
import type { Action } from '../src/core/input';
import { acquireSpell } from '../src/core/progression';
import { BOSSES } from '../src/game/bossapi';
import { ASCII_SPRITES } from '../src/game/sprites';
import type { Actor, Hit } from '../src/game/types';
import { shippedMaps, sim, type Sim } from './helpers';

const maps = shippedMaps();
type Dir = 'up' | 'down' | 'left' | 'right';
type Pt = { x: number; y: number };
const VEC: Record<Dir, Pt> = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
const ALL_SPELLS = ['flame', 'frost', 'telekinesis', 'gale', 'lightning', 'revelation', 'blink', 'rift'];
const MOVES = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;
/** Wyrm dive lanes, by `a.d.card` (the side of the hero it hovers on). */
const CARDS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
const SQUALL = 'd04_squall';
const cell = (cx: number, cy: number, c: number, r: number): [number, number] => [cx * 10 + 1 + c, cy * 9 + 1 + r];
const centre = (s: Sim): Pt => ({ x: s.g.p.x + PLAYER.hitboxW / 2, y: s.g.p.y + PLAYER.hitboxH / 2 });
const mid = (a: Actor): Pt => ({ x: a.x + a.w / 2, y: a.y + a.h / 2 });
const hits = (ax: number, ay: number, aw: number, ah: number, bx: number, by: number, bw: number, bh: number): boolean => ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;

function start(mapId: string, spawn: string, spells: string[]): Sim {
  const s = sim(maps, mapId, spawn);
  for (const sp of spells) s.g.save.progress = acquireSpell(s.g.save.progress, sp);
  return s;
}

/** Will the player's box at (x, y), `t` seconds from now, be struck? */
type Danger = (x: number, y: number, t: number) => boolean;

/**
 * One frame of careful walking towards a goal (pixel position of the
 * player's centre). Looks 0.7 s ahead for every direction and prefers the
 * one that is not struck by a bolt or by whatever `danger` describes.
 */
function steer(s: Sim, goal: Pt, danger: Danger): Pt {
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
      // Closest approach counts: walking past a nearby goal is not a detour.
      if (f <= 8) dist = Math.min(dist, Math.hypot(x + PLAYER.hitboxW / 2 - goal.x, y + PLAYER.hitboxH / 2 - goal.y));
      for (const sh of g.shots) {
        if (sh.team !== 'enemy' || sh.life < t) continue;
        if (hits(x - 2, y - 2, PLAYER.hitboxW + 4, PLAYER.hitboxH + 4, sh.x + sh.vx * t - sh.r, sh.y + sh.vy * t - sh.r, sh.r * 2, sh.r * 2)) firstHit = f;
      }
      if (firstHit === 0 && danger(x, y, t)) firstHit = f;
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

/** Next point to walk to on the way to `goal`, around pillars and pits (tile BFS). */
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

const faceTo = (s: Sim, tx: number, ty: number): Dir => {
  const c = centre(s);
  return Math.abs(tx - c.x) > Math.abs(ty - c.y) ? (tx < c.x ? 'left' : 'right') : ty < c.y ? 'up' : 'down';
};

/** One frame of controller input: walk, or turn (a one-frame tap) and press a button once facing the right way. */
class Pad {
  private last: Action | null = null;
  presses: Record<string, number> = {};
  constructor(private s: Sim) {}
  frame(move: Pt, face: Dir | null, want: Action | null): void {
    const s = this.s;
    const held: Action[] = [];
    let m = move;
    if (face && move.x === 0 && move.y === 0) {
      if (s.g.p.facing !== face) m = VEC[face];
      else if (want && this.last === null) held.push(want);
    }
    this.last = held[0] ?? null;
    if (held[0]) this.presses[held[0]] = (this.presses[held[0]] ?? 0) + 1;
    s.step(1, m, held);
    if (s.g.script.active) s.skipText();
  }
}

/** Everything but the opener, at full force, must leave the boss as it was. */
function proveImmune(s: Sim, boss: Actor, except: string[], label: string): void {
  const g = s.g;
  const hp = boss.hp;
  const state = boss.state;
  for (const kind of ['melee', 'ranged'] as const) {
    boss.inv = 0;
    g.hitActor(boss, { dmg: 50, kx: 0, ky: 0, spell: null, kind });
  }
  for (const spell of ALL_SPELLS) {
    if (except.includes(spell)) continue;
    boss.inv = 0;
    g.hitActor(boss, { dmg: 50, kx: 0, ky: 0, spell, kind: 'spell' } as Hit);
  }
  boss.inv = 0;
  expect(boss.hp, `${label}: immune in state ${state}`).toBe(hp);
  expect(boss.state, `${label}: state unchanged`).toBe(state);
  expect(boss.dead).toBe(false);
  expect(boss.frozen).toBe(0);
  expect(boss.stun).toBe(0);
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
  /** Longest unbroken time in one state. */
  longestState: number;
  casts: number;
}
const newLog = (): FightLog => ({ seconds: 0, hpLeft: 0, hurts: 0, states: new Set(), maxPhase: 1, exposures: 0, minTelegraph: 99, biggestHit: 0, longestState: 0, casts: 0 });

/** The boss never leaves its room and its numbers stay sane. */
function checkBody(s: Sim, boss: Actor, slack: number): void {
  const g = s.g;
  const room = g.rooms.find((r) => r.id === boss.room)!;
  expect(Number.isFinite(boss.x) && Number.isFinite(boss.y) && Number.isFinite(boss.hp) && Number.isFinite(boss.t), 'boss numbers are finite').toBe(true);
  expect(Number.isFinite(g.p.x) && Number.isFinite(g.p.y), 'player numbers are finite').toBe(true);
  const inside = boss.x >= room.x + TILE - slack && boss.y >= room.y + TILE - slack && boss.x + boss.w <= room.x + room.w - TILE + slack && boss.y + boss.h <= room.y + room.h - TILE + slack;
  expect(inside, `boss inside its room (${boss.x.toFixed(1)}, ${boss.y.toFixed(1)}) in ${boss.state}`).toBe(true);
  for (const sh of g.shots) expect(Number.isFinite(sh.x) && Number.isFinite(sh.y)).toBe(true);
}

// ----------------------------------------------------------- Storm Sentinel

function fightSentinel(delayFrames: number): FightLog {
  // No Gale: the miniboss stands between the player and the spell.
  const s = start('d04_f2', 'f2_down', ['flame', 'frost']);
  const g = s.g;
  // Walk in through the south door of the Round.
  s.place(...cell(1, 1, 4, 6));
  s.step(1 + delayFrames);
  const boss = g.actor('d04_miniboss')!;
  expect(boss).toBeDefined();
  const room = g.rooms.find((r) => r.id === boss.room)!;
  const log = newLog();
  const pad = new Pad(s);
  // Places to wait: the open floor between the pillars.
  const posts: Pt[] = [];
  for (let ty = 1; ty <= 7; ty++) for (let tx = 1; tx <= 8; tx++) if (canStand(s, room.x + tx * TILE + 8, room.y + ty * TILE + 8)) posts.push({ x: room.x + tx * TILE + 8, y: room.y + ty * TILE + 8 });
  let lastState = boss.state;
  let lastT = 0;
  let lastHp = g.save.hp;
  let f = 0;
  for (; f < 180 * 60 && !boss.dead && g.mode === 'play'; f++) {
    checkBody(s, boss, 0.01);
    log.states.add(boss.state);
    if (boss.hp <= boss.maxHp / 2) log.maxPhase = 2;
    if (boss.state !== lastState) {
      if (lastState === 'aim' || lastState === 'charge') log.minTelegraph = Math.min(log.minTelegraph, lastT);
      log.longestState = Math.max(log.longestState, lastT);
      if (boss.state === 'dazed') log.exposures++;
      lastState = boss.state;
    }
    lastT = boss.t;
    if (g.save.hp < lastHp) {
      log.hurts++;
      log.biggestHit = Math.max(log.biggestHit, lastHp - g.save.hp);
    }
    lastHp = g.save.hp;
    // Shielded: nothing the player could own gets through (a batted orb is the one exception, and none is in flight).
    if (boss.state !== 'dazed' && f % 45 === 0 && !g.shots.some((x) => x.team === 'player')) proveImmune(s, boss, [], `sentinel frame ${f}`);

    const c = centre(s);
    const b = mid(boss);
    const rage = boss.hp <= boss.maxHp / 2;
    const dazedLeft = boss.state === 'dazed' ? (boss.d.short ? 1.2 : rage ? 1.4 : 1.7) - boss.t : 0;
    const lx = Number(boss.d.lx ?? 0);
    const ly = Number(boss.d.ly ?? 0);
    const danger: Danger = (x, y, t) => {
      if (boss.state === 'dazed') return false;
      // The body, wherever it will be.
      let ox = boss.x;
      let oy = boss.y;
      if (boss.state === 'aim' || boss.state === 'rush') {
        const wait = boss.state === 'aim' ? Math.max(0, 0.6 - boss.t) : 0;
        const run = Math.max(0, t - wait) * 190;
        // Swept: anywhere the rush has passed by then.
        const px = x + PLAYER.hitboxW / 2 - b.x;
        const py = y + PLAYER.hitboxH / 2 - b.y;
        const along = px * lx + py * ly;
        const off = Math.abs(px * ly - py * lx);
        if (run > 0 && along > -12 && along < run + 16 && off < 17) return true;
        ox += lx * run;
        oy += ly * run;
      }
      return hits(x, y, PLAYER.hitboxW, PLAYER.hitboxH, ox - 5, oy - 5, boss.w + 10, boss.h + 10);
    };
    let goal: Pt;
    let want: Action | null = null;
    let face: Dir | null = null;
    if (dazedLeft > 0.3) {
      // Close in from the nearest side and strike.
      const spots = [{ x: b.x + 15, y: b.y }, { x: b.x - 15, y: b.y }, { x: b.x, y: b.y + 14 }, { x: b.x, y: b.y - 14 }].filter((q) => canStand(s, q.x, q.y));
      goal = spots.sort((p, q) => Math.hypot(p.x - c.x, p.y - c.y) - Math.hypot(q.x - c.x, q.y - c.y))[0] ?? c;
      if (Math.hypot(c.x - goal.x, c.y - goal.y) < 6) {
        face = faceTo(s, b.x, b.y);
        if ((g.p.cd.melee ?? 0) <= 0) want = 'melee';
      }
    } else if (boss.state === 'aim' || boss.state === 'rush') {
      // Step off the lane, but stay close to where it will end.
      const px = c.x - b.x;
      const py = c.y - b.y;
      const side = px * ly - py * lx >= 0 ? 1 : -1;
      const along = Math.max(0, px * lx + py * ly);
      const pick = [side, -side].map((sd) => ({ x: b.x + lx * along + ly * sd * 30, y: b.y + ly * along - lx * sd * 30 })).find((q) => canStand(s, q.x, q.y));
      goal = pick ?? c;
    } else {
      // Keep a healthy distance without running laps.
      const score = (q: Pt): number => Math.min(72, Math.hypot(q.x - b.x, q.y - b.y)) - 0.35 * Math.hypot(q.x - c.x, q.y - c.y);
      goal = posts.slice().sort((p, q) => score(q) - score(p))[0]!;
    }
    const near = Math.hypot(c.x - goal.x, c.y - goal.y) < 2.5;
    const move = steer(s, near ? goal : waypoint(s, goal), danger);
    pad.frame(move, face, want);
  }
  log.seconds = f / 60;
  log.hpLeft = g.mode === 'play' ? g.save.hp : 0;
  log.casts = pad.presses.melee ?? 0;
  expect(g.mode, 'the player is still standing').toBe('play');
  expect(boss.dead, `Storm Sentinel beaten (hp ${boss.hp}, ${log.seconds.toFixed(0)} s)`).toBe(true);
  expect(g.flag('d04.sentinel')).toBe(true);
  return log;
}

// ------------------------------------------------------------- Tempest Wyrm
/** What the scripted player may use to bring the wyrm down. */
type Opener = 'gale' | 'gale-late' | 'none';

function enterCrown(spells: string[], delayFrames: number, relics = 0): { s: Sim; boss: Actor } {
  const s = start('d04_f3', 'f3_down', spells);
  const g = s.g;
  if (relics > 0) for (const d of ['d01', 'd02', 'd03'].slice(0, relics)) g.save.progress.dungeons[d] = { bossDefeated: true, riftClosed: true, relicCollected: true };
  // Walk in through the boss door on the east side of the Crown.
  s.place(18, 4);
  s.step(1 + delayFrames);
  const boss = g.actor('d04_boss')!;
  expect(boss).toBeDefined();
  expect(g.room?.id).toBe(boss.room);
  return { s, boss };
}

const phaseOf = (a: Actor): number => (a.hp > (a.maxHp * 2) / 3 ? 1 : a.hp > a.maxHp / 3 ? 2 : 3);

function fightWyrm(delayFrames: number, relics: number, opener: Opener, seconds: number): FightLog & { boss: Actor; s: Sim } {
  const { s, boss } = enterCrown(['flame', 'frost', 'gale'], delayFrames, relics);
  const g = s.g;
  g.save.spell = 'gale';
  const room = g.rooms.find((r) => r.id === boss.room)!;
  const home = { x: room.x + room.w / 2, y: room.y + room.h / 2 };
  const log = newLog();
  const pad = new Pad(s);
  let lastState = boss.state;
  let lastT = 0;
  let lastHp = g.save.hp;
  let volAt = -1;
  let f = 0;
  for (; f < seconds * 60 && !boss.dead && g.mode === 'play'; f++) {
    checkBody(s, boss, 0.01);
    log.states.add(boss.state);
    log.maxPhase = Math.max(log.maxPhase, phaseOf(boss));
    if (boss.state !== lastState) {
      // A dive is announced by the hover (aim); the buffet by the rise.
      if (lastState === 'aim' && boss.state === 'dive') log.minTelegraph = Math.min(log.minTelegraph, lastT);
      if (lastState === 'rise') log.minTelegraph = Math.min(log.minTelegraph, lastT);
      log.longestState = Math.max(log.longestState, lastT);
      if (boss.state === 'down') log.exposures++;
      lastState = boss.state;
    }
    lastT = boss.t;
    // Squall fans: from the first warning flash to the bolts.
    if (Number(boss.d.vol) === 1 && volAt < 0) volAt = f;
    if (Number(boss.d.vol) === 2 && volAt >= 0) {
      log.minTelegraph = Math.min(log.minTelegraph, (f - volAt) / 60);
      volAt = -1;
    }
    if (Number(boss.d.vol) === 0) volAt = -1;
    if (g.save.hp < lastHp) {
      log.hurts++;
      log.biggestHit = Math.max(log.biggestHit, lastHp - g.save.hp);
    }
    lastHp = g.save.hp;
    // In the air: nothing but Gale (or its own bolt thrown back) touches it.
    if (boss.state !== 'down' && f % 30 === 0 && !g.shots.some((x) => x.team === 'player')) proveImmune(s, boss, ['gale'], `wyrm frame ${f}`);

    const c = centre(s);
    const b = mid(boss);
    const card = CARDS[Number(boss.d.card ?? 0)] ?? CARDS[0];
    const ph = phaseOf(boss);
    const danger: Danger = (x, y, t) => {
      if (boss.state === 'aim' || boss.state === 'dive') {
        // Swept lane of the dive: straight back through where the hero stood.
        const wait = boss.state === 'aim' ? Math.max(0, (ph === 3 ? 0.5 : 0.6) - boss.t) : 0;
        const left = boss.state === 'aim' ? 128 : Number(boss.d.len ?? 0);
        const run = Math.min(left, Math.max(0, t - wait) * 190);
        if (run <= 0) return false;
        const x0 = Math.min(boss.x, boss.x - card[0] * run) - 3;
        const y0 = Math.min(boss.y, boss.y - card[1] * run) - 3;
        return hits(x, y, PLAYER.hitboxW, PLAYER.hitboxH, x0, y0, boss.w + Math.abs(card[0]) * run + 6, boss.h + Math.abs(card[1]) * run + 6);
      }
      if (boss.state === 'rise') {
        // The buffet ring.
        if (t < 0.7 - boss.t - 0.02) return false;
        return Math.hypot(x + PLAYER.hitboxW / 2 - b.x, y + PLAYER.hitboxH / 2 - b.y) < 36;
      }
      return false;
    };
    let goal: Pt = c;
    let want: Action | null = null;
    let face: Dir | null = null;
    const galeReady = opener !== 'none' && (g.p.cd.gale ?? 0) <= 0;
    if (boss.state === 'down' || boss.state === 'fall') {
      const spots = [{ x: b.x + 17, y: b.y }, { x: b.x - 17, y: b.y }, { x: b.x, y: b.y + 13 }, { x: b.x, y: b.y - 13 }].filter((q) => canStand(s, q.x, q.y));
      goal = spots.sort((p, q) => Math.hypot(p.x - c.x, p.y - c.y) - Math.hypot(q.x - c.x, q.y - c.y))[0] ?? c;
      if (boss.state === 'down' && Math.hypot(c.x - goal.x, c.y - goal.y) < 6) {
        face = faceTo(s, b.x, b.y);
        if ((g.p.cd.melee ?? 0) <= 0) want = 'melee';
      }
    } else if (boss.state === 'rise') {
      // Back off, away from the wyrm and towards the middle.
      const d = Math.hypot(c.x - b.x, c.y - b.y) || 1;
      goal = { x: b.x + ((c.x - b.x) / d) * 52, y: b.y + ((c.y - b.y) / d) * 52 };
      if (!canStand(s, goal.x, goal.y)) goal = home;
    } else if (boss.state === 'swoop' || boss.state === 'aim') {
      // It hangs on one side of the hero: turn to it and loose the gust once it is low and in line.
      const dx = b.x - c.x;
      const dy = b.y - c.y;
      const alongD = dx * card[0] + dy * card[1];
      const off = Math.abs(dx * card[1] - dy * card[0]);
      // A quick player gusts as soon as it drops low; a careful one waits until it hangs still.
      const low = boss.state === 'aim' || (opener === 'gale' && Number(boss.d.alt ?? 1) < 0.7);
      const inGust = alongD > 0 && alongD < 58 + (card[0] !== 0 ? boss.w : boss.h) / 2 && off < 10 + (card[0] !== 0 ? boss.h : boss.w) / 2;
      if (galeReady && (boss.state === 'swoop' || inGust)) {
        face = card[0] > 0 ? 'right' : card[0] < 0 ? 'left' : card[1] > 0 ? 'down' : 'up';
        if (low && inGust) want = 'spell';
      } else if (boss.state === 'aim') {
        // No gust to give: step out of the lane.
        const side = [1, -1].map((sd) => ({ x: c.x + card[1] * sd * 26, y: c.y + card[0] * sd * 26 })).filter((q) => canStand(s, q.x, q.y));
        goal = side.sort((p, q) => Math.hypot(p.x - home.x, p.y - home.y) - Math.hypot(q.x - home.x, q.y - home.y))[0] ?? c;
      }
    } else if (boss.state === 'dive') {
      goal = c;
    } else {
      // Circling high: wait near the middle, where every side is open.
      goal = home;
    }
    const standing = face !== null && want !== null;
    const near = Math.hypot(c.x - goal.x, c.y - goal.y) < 2.5;
    let move = steer(s, near ? goal : waypoint(s, goal), standing || face !== null ? () => false : danger);
    // Holding still to aim is a choice: bolts in flight still come first.
    if (face !== null && (move.x !== 0 || move.y !== 0) && !g.shots.some((x) => x.team === 'enemy')) move = { x: 0, y: 0 };
    pad.frame(move, face, want);
  }
  log.seconds = f / 60;
  log.hpLeft = g.mode === 'play' ? g.save.hp : 0;
  log.casts = pad.presses.spell ?? 0;
  return { ...log, boss, s };
}

describe('d04 boss fights, played with the controller', () => {
  it('Storm Sentinel: a 3-heart player without Gale wins inside 3 minutes', () => {
    for (const delay of [0, 47, 113]) {
      const log = fightSentinel(delay);
      console.log(`[d04 sentinel] delay ${delay}: won in ${log.seconds.toFixed(1)} s, hp left ${log.hpLeft}/6, hurt ${log.hurts}x, dazes ${log.exposures}, swings ${log.casts}, min telegraph ${log.minTelegraph.toFixed(2)} s, longest state ${log.longestState.toFixed(1)} s`);
      expect(log.seconds).toBeLessThan(180);
      expect(log.minTelegraph).toBeGreaterThanOrEqual(0.4);
      expect(log.biggestHit).toBeLessThanOrEqual(2);
      expect(log.maxPhase).toBe(2);
      expect(log.longestState).toBeLessThan(3);
      for (const st of ['guard', 'aim', 'rush', 'dazed', 'charge']) expect(log.states.has(st), st).toBe(true);
    }
  });

  it('Tempest Wyrm: a 3-heart player with no relics wins inside 3 minutes, through all three phases', () => {
    const seen = new Set<string>();
    for (const [delay, relics, opener] of [[0, 0, 'gale'], [53, 0, 'gale-late'], [131, 3, 'gale-late']] as const) {
      const log = fightWyrm(delay, relics, opener, 180);
      for (const st of log.states) seen.add(st);
      console.log(`[d04 wyrm] delay ${delay} relics ${relics} ${opener}: ${log.boss.dead ? 'won' : 'NOT won'} in ${log.seconds.toFixed(1)} s, hp left ${log.hpLeft}/6, hurt ${log.hurts}x, groundings ${log.exposures}, gusts ${log.casts}, min telegraph ${log.minTelegraph.toFixed(2)} s, longest state ${log.longestState.toFixed(1)} s`);
      expect(log.s.g.mode, 'the player is still standing').toBe('play');
      expect(log.boss.dead, `Tempest Wyrm beaten (hp ${log.boss.hp})`).toBe(true);
      expect(log.s.g.flag('d04.boss')).toBe(true);
      expect(log.seconds).toBeLessThan(180);
      expect(log.maxPhase).toBe(3);
      expect(log.exposures).toBeGreaterThanOrEqual(3);
      expect(log.minTelegraph).toBeGreaterThanOrEqual(0.4);
      expect(log.biggestHit).toBeLessThanOrEqual(2);
      expect(log.longestState).toBeLessThan(4.5);
      for (const st of ['circle', 'swoop', 'fall', 'down', 'rise']) expect(log.states.has(st), st).toBe(true);
    }
    expect(seen.has('aim'), 'the careful player gusts it out of its hover').toBe(true);
  });

  it('Tempest Wyrm: a player who only dodges is never forced to take a hit, and never hurts it', () => {
    const log = fightWyrm(17, 0, 'none', 60);
    console.log(`[d04 wyrm] dodging only for ${log.seconds.toFixed(0)} s: hurt ${log.hurts}x, hp left ${log.hpLeft}/6`);
    expect(log.s.g.mode).toBe('play');
    expect(log.boss.hp).toBe(log.boss.maxHp);
    expect(log.exposures).toBe(0);
    expect(log.states.has('dive')).toBe(true);
    expect(log.hurts, 'every dive can be sidestepped').toBe(0);
  });

  it('Tempest Wyrm: melee, wand shots and every other spell do nothing before Gale brings it down', () => {
    const { s, boss } = enterCrown(ALL_SPELLS, 0);
    const g = s.g;
    // By hook: every flying state, every phase.
    const seen = new Set<string>();
    for (const state of ['sleep', 'circle', 'swoop', 'aim', 'dive', 'fall', 'rise']) {
      for (const ph of [1, 2, 3]) {
        boss.state = state;
        boss.t = 0;
        boss.hp = Math.ceil((boss.maxHp * (4 - ph)) / 3);
        proveImmune(s, boss, ['gale'], `forced phase ${ph}`);
        seen.add(state);
      }
    }
    expect(seen.size).toBe(7);
    // By real input: stand under the hovering wyrm and use everything on it, many times over.
    for (const tool of ['melee', 'ranged', ...ALL_SPELLS.filter((x) => x !== 'gale')]) {
      g.enterMap('d04_f3', 'f3_down');
      s.place(10, 9);
      s.step(2);
      const b = g.actor('d04_boss')!;
      if (tool !== 'melee' && tool !== 'ranged') g.save.spell = tool;
      let used = 0;
      for (let i = 0; i < 60 * 26; i++) {
        g.save.hp = 6;
        g.p.inv = 1;
        expect(b.state === 'down' || b.state === 'fall', `${tool}: never grounded`).toBe(false);
        const dist = Math.hypot(mid(b).x - centre(s).x, mid(b).y - centre(s).y);
        // While it hovers low or dives through: turn to it and let fly. (Melee only when it is in reach, i.e. mid-dive.)
        const chance = (b.state === 'aim' || b.state === 'swoop' || b.state === 'dive') && (tool !== 'melee' || dist < 24) && tool !== 'blink';
        if ((chance || (tool === 'blink' && b.state === 'aim')) && (g.p.cd[tool] ?? 0) <= 0) {
          g.p.facing = faceTo(s, mid(b).x, mid(b).y);
          s.press(tool === 'melee' ? 'melee' : tool === 'ranged' ? 'ranged' : 'spell');
          used++;
        } else s.step(1);
      }
      expect(used, `${tool} was really used`).toBeGreaterThan(2);
      expect(b.hp, `real ${tool}`).toBe(b.maxHp);
    }
    // Gale too early (still circling high) is turned aside as well.
    g.enterMap('d04_f3', 'f3_down');
    s.place(10, 9);
    s.step(90);
    const b = g.actor('d04_boss')!;
    expect(b.state).toBe('circle');
    g.hitActor(b, { dmg: 50, kx: 0, ky: 0, spell: 'gale', kind: 'spell' });
    expect(b.state).toBe('circle');
    expect(b.hp).toBe(b.maxHp);
    // And a grounding never takes more than a third of its health, whatever hits it.
    b.state = 'aim';
    g.hitActor(b, { dmg: 0, kx: 0, ky: 0, spell: 'gale', kind: 'spell' });
    expect(b.state).toBe('fall');
    s.place(3, 12);
    for (let i = 0; i < 40 && b.state !== 'down'; i++) s.step(1);
    expect(b.state).toBe('down');
    b.inv = 0;
    g.hitActor(b, { dmg: 500, kx: 0, ky: 0, spell: 'lightning', kind: 'spell' });
    expect(b.dead).toBe(false);
    expect(b.hp).toBe(Math.ceil((b.maxHp * 2) / 3));
    expect(b.state).toBe('rise');
  });

  it('Tempest Wyrm: a squall bolt thrown back with a real gust knocks it out of the sky', () => {
    const { s, boss } = enterCrown(['flame', 'frost', 'gale'], 0);
    const g = s.g;
    g.save.spell = 'gale';
    boss.hp = Math.floor((boss.maxHp * 2) / 3) - 1; // phase 2: it spits squalls while circling
    const pad = new Pad(s);
    let struck = false;
    let thrown = 0;
    for (let i = 0; i < 60 * 90 && !struck; i++) {
      g.save.hp = 6;
      const c = centre(s);
      const b = mid(boss);
      if (boss.state === 'down' || boss.state === 'fall') {
        struck = g.fx.some((x) => x.text === 'STRUCK DOWN');
        if (!struck) boss.state = 'circle';
      }
      // Face the wyrm while it circles; gust when one of its bolts is right in front.
      const face = faceTo(s, b.x, b.y);
      const v = VEC[face];
      const bolt = g.shots.some((x) => x.team === 'enemy' && x.kind === SQUALL && Math.abs((x.x - c.x) * v.y) + Math.abs((x.y - c.y) * v.x) < 9 && (x.x - c.x) * v.x + (x.y - c.y) * v.y > 6 && (x.x - c.x) * v.x + (x.y - c.y) * v.y < 40);
      const want = boss.state === 'circle' && bolt && (g.p.cd.gale ?? 0) <= 0 ? 'spell' : null;
      const before = pad.presses.spell ?? 0;
      pad.frame({ x: 0, y: 0 }, boss.state === 'circle' ? face : null, want);
      thrown += (pad.presses.spell ?? 0) - before;
    }
    expect(thrown, 'bolts were thrown back').toBeGreaterThan(0);
    expect(struck, 'one of them struck the wyrm down').toBe(true);
  });

  it('both bosses survive 90 s of a player mashing at random: no NaN, never outside the room, never stuck in a state', () => {
    for (const which of ['d04_miniboss', 'd04_boss'] as const) {
      const s = which === 'd04_boss' ? enterCrown(ALL_SPELLS, 0).s : start('d04_f2', 'f2_down', ALL_SPELLS);
      const g = s.g;
      if (which === 'd04_miniboss') {
        s.place(...cell(1, 1, 4, 6));
        s.step(2);
      }
      const boss = g.actor(which)!;
      let seed = 99;
      const rnd = (): number => {
        seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff;
        return seed / 0x7fffffff;
      };
      let move: Pt = { x: 0, y: 0 };
      let since = 0;
      let last = boss.state;
      const seen = new Set<string>();
      for (let i = 0; i < 60 * 90; i++) {
        g.save.hp = 6;
        boss.hp = Math.max(boss.hp, 6); // keep it alive: this is about its behaviour
        if (i % 20 === 0) {
          const [mx, my] = MOVES[Math.floor(rnd() * MOVES.length)]!;
          move = { x: mx, y: my };
        }
        if (i % 300 === 0) g.save.spell = ALL_SPELLS.filter((x) => x !== 'rift' && x !== 'blink')[Math.floor(rnd() * 6)]!;
        const held: Action[] = [];
        const r = rnd();
        if (r < 0.05) held.push('melee');
        else if (r < 0.08) held.push('ranged');
        else if (r < 0.12) held.push('spell');
        else if (r < 0.14) held.push('dodge');
        s.step(1, move, held);
        if (g.script.active) s.skipText();
        // Stay in the fight: a random walker that leaves the room freezes the boss.
        if (g.room?.id !== boss.room) {
          const room = g.rooms.find((q) => q.id === boss.room)!;
          g.p.x = room.x + room.w / 2;
          g.p.y = room.y + room.h / 2;
          s.step(30);
        }
        checkBody(s, boss, 0.01);
        seen.add(boss.state);
        since = boss.state === last ? since + 1 : 0;
        last = boss.state;
        expect(since / 60, `${which} stuck in ${boss.state}`).toBeLessThan(5);
      }
      expect(seen.size, `${which} states ${[...seen].join(' ')}`).toBeGreaterThanOrEqual(5);
      expect(g.mode).toBe('play');
    }
  });

  it('timed crossings can be walked with real movement and real cooldowns', () => {
    type Step = { cast: string; face: Dir } | { walk: [number, number][] } | { wait: number };
    type Leg = { name: string; map: string; spawn: string; room: [number, number]; from: [number, number]; steps: Step[]; flags: string[]; end: [number, number]; spare?: string; setup?: (s: Sim) => void };
    const legs: Leg[] = [
      {
        name: 'Squall Engine: timed fan, over the bridge, wind lock', map: 'd04_f2', spawn: 'f2_down', room: [2, 2], from: [4, 1],
        steps: [{ cast: 'gale', face: 'right' }, { walk: [[4, 3], [1, 3]] }], flags: ['t.engine_fan'], end: [1, 3], spare: 't.engine_fan',
      },
      {
        name: 'Beacon Loft: two near beacons, the fan bridge, the far beacon, all inside 8 s', map: 'd04_f3', spawn: 'f3_down', room: [2, 2], from: [1, 2],
        steps: [
          { cast: 'flame', face: 'up' }, { walk: [[6, 2]] }, { cast: 'flame', face: 'up' }, { walk: [[6, 3], [0, 3]] }, { cast: 'gale', face: 'down' },
          { walk: [[1, 3], [1, 6], [2, 6]] }, { cast: 'flame', face: 'right' },
        ],
        flags: ['d04.beacons', 't.loft_fan'], end: [2, 6],
      },
      {
        name: 'Beacon Loft: back out of the far pocket (the fan is within reach there)', map: 'd04_f3', spawn: 'f3_down', room: [2, 2], from: [1, 6],
        steps: [{ cast: 'gale', face: 'left' }, { walk: [[1, 3]] }], flags: ['t.loft_fan'], end: [1, 3], spare: 't.loft_fan',
      },
      {
        name: 'Rime Works: freeze the blades, through the gate', map: 'd04_f3', spawn: 'f3_down', room: [2, 1], from: [1, 5],
        steps: [{ cast: 'frost', face: 'up' }, { wait: 30 }, { walk: [[1, 1]] }], flags: ['t.rime_still'], end: [1, 1], spare: 't.rime_still',
      },
      {
        name: 'Rime Works: back south once the gate fan has turned (shutter retired, blades frozen from the north)', map: 'd04_f3', spawn: 'f3_down', room: [2, 1], from: [2, 1],
        steps: [{ cast: 'frost', face: 'down' }, { wait: 30 }, { walk: [[2, 5]] }], flags: ['t.rime_still', 'd04.rime_gate'], end: [2, 5],
        setup: (s) => s.g.setFlag('d04.rime_gate'),
      },
    ];
    for (const leg of legs) {
      const s = start(leg.map, leg.spawn, ['flame', 'frost', 'gale']);
      const g = s.g;
      leg.setup?.(s);
      const first = cell(leg.room[0], leg.room[1], ...leg.from);
      s.place(first[0], first[1]);
      s.step(40);
      for (const a of g.actors) if (a.type === 'enemy' && a.room === g.room?.id) g.damage(a, 99);
      g.shots = [];
      g.save.hp = 6;
      s.place(first[0], first[1]);
      g.p.kx = g.p.ky = 0;
      g.p.cd = {};
      let frames = 0;
      const pad = new Pad(s);
      for (const st of leg.steps) {
        if ('cast' in st) {
          g.save.spell = st.cast; // chosen on the spell wheel, which pauses the game
          const before = pad.presses.spell ?? 0;
          for (let i = 0; i < 300 && (pad.presses.spell ?? 0) === before; i++, frames++) pad.frame({ x: 0, y: 0 }, st.face, (g.p.cd[st.cast] ?? 0) <= 0 ? 'spell' : null);
          expect(pad.presses.spell, `${leg.name}: cast ${st.cast}`).toBe(before + 1);
          pad.frame({ x: 0, y: 0 }, null, null);
          frames++;
        } else if ('wait' in st) {
          s.step(st.wait);
          frames += st.wait;
        } else {
          for (const [c, r] of st.walk) {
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
        }
      }
      const end = cell(leg.room[0], leg.room[1], ...leg.end);
      const pc = centre(s);
      expect([Math.floor(pc.x / TILE), Math.floor(pc.y / TILE)], `${leg.name}: arrived`).toEqual(end);
      expect(g.save.hp, `${leg.name}: no fall, no hurt`).toBe(6);
      for (const f of leg.flags) expect(g.flag(f), `${leg.name}: ${f} after ${(frames / 60).toFixed(1)} s`).toBe(true);
      expect(g.mode).toBe('play');
      // Slack for a human: a timed span must stay up at least a second longer.
      if (leg.spare) {
        let spare = 0;
        for (; spare < 600 && g.flag(leg.spare); spare++) s.step(1);
        expect(spare / 60, `${leg.name}: seconds to spare`).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it('boss sprites are well formed and both bosses draw their own body', () => {
    for (const [id, frames, w, h] of [['d04_storm_sentinel', 3, 20, 21], ['d04_tempest_wyrm', 3, 28, 16]] as const) {
      const sp = ASCII_SPRITES[`boss:${id}`]!;
      const def = BOSSES[id]!;
      expect(sp, id).toBeDefined();
      expect(sp.frames.length, `${id} frames`).toBe(frames);
      for (const fr of sp.frames) {
        expect(fr.length, `${id} height`).toBe(h);
        for (const row of fr) {
          expect(row.length, `${id} row "${row}"`).toBe(w);
          for (const ch of row) if (ch !== '.') expect(Object.keys(sp.palette), `${id} colour "${ch}"`).toContain(ch);
        }
      }
      // The vulnerable frame must look different from the others.
      expect(sp.frames[2]!.join('')).not.toBe(sp.frames[0]!.join(''));
      expect(sp.frames[2]!.join('')).not.toBe(sp.frames[1]!.join(''));
      // The sprite is at least as large as the hitbox it stands for.
      expect(w).toBeGreaterThanOrEqual(def.w);
      expect(h).toBeGreaterThanOrEqual(def.h);
      // draw() replaces the engine's default drawing, so it must draw the body itself, in every state.
      expect(def.draw, `${id} draw`).toBeDefined();
      const s = id === 'd04_tempest_wyrm' ? enterCrown([], 0).s : start('d04_f2', 'f2_down', []);
      const a = s.g.actor(id === 'd04_tempest_wyrm' ? 'd04_boss' : 'd04_miniboss')!;
      const states = id === 'd04_tempest_wyrm' ? ['sleep', 'circle', 'swoop', 'aim', 'dive', 'fall', 'down', 'rise'] : ['sleep', 'guard', 'aim', 'rush', 'dazed', 'charge'];
      for (const state of states) {
        a.state = state;
        a.d.lx = 1;
        a.d.ly = 0;
        const drawn: { key: string; frame: number; x: number; y: number }[] = [];
        const pen = {
          sprite: (key: string, frame: number, x: number, y: number) => drawn.push({ key, frame, x, y }),
          rect: (x: number, y: number, rw: number, rh: number) => expect(Number.isFinite(x + y + rw + rh), `${id} ${state} rect`).toBe(true),
          text: () => undefined,
        };
        def.draw!(a, s.g, pen as never);
        const body = drawn.filter((q) => q.key === `boss:${id}`);
        expect(body.length, `${id} draws its body in ${state}`).toBe(1);
        expect(body[0]!.frame).toBeLessThan(frames);
        // ... over its hitbox, not somewhere else.
        expect(Math.abs(body[0]!.x + w / 2 - (a.x + a.w / 2)), `${id} ${state} x`).toBeLessThanOrEqual(1);
        expect(body[0]!.y, `${id} ${state} y`).toBeLessThanOrEqual(a.y);
        expect(body[0]!.y + h, `${id} ${state} y`).toBeGreaterThanOrEqual(a.y + a.h - 20);
      }
    }
  });
});
