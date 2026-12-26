// D08 Fractured Temple: the two boss fights, checked the hard way.
//  * Nothing but the intended opening hurts them (melee, wand shot and every
//    spell are tried through g.hitActor AND through real button presses).
//  * A scripted player with 3 hearts, no relics and no rings wins each fight
//    with real inputs only (walk, melee, Rift), taking real damage.
//  * Every wind-up lasts at least 0.4 s and no single hit takes more than
//    2 of the 6 half-hearts.
// Run `npm run build:maps` first (reads public/maps).

import { within } from '../src/game/foes/shapes';
import { marksOf } from '../src/game/foes/table';
import { beforeAll, describe, expect, it } from 'vitest';
import { PLAYER, SIM_DT } from '../src/core/config';
import type { Action } from '../src/core/input';
import { TERRAIN, type GameMap } from '../src/core/mapFormat';
import { acquireSpell, hasSpell } from '../src/core/progression';
import '../src/game/bosses/d08_betweenwalker';
import '../src/game/bosses/d08_veilkeeper';
import type { Game } from '../src/game/game';
import type { Actor, Hit } from '../src/game/types';
import { shippedMaps, sim, type Sim } from './helpers';

const OTHER_SPELLS = ['flame', 'frost', 'telekinesis', 'gale', 'lightning', 'revelation', 'blink'];
const T = (cx: number, cy: number, rx: number, ry: number): [number, number] => [cx * 10 + 1 + rx, cy * 9 + 1 + ry];

let maps: Map<string, GameMap>;
beforeAll(() => {
  maps = shippedMaps();
});

function boot(mapId: string, spawn: string, spells: string[]): Sim {
  const s = sim(maps, mapId, spawn);
  for (const sp of spells) s.g.save.progress = acquireSpell(s.g.save.progress, sp);
  expect(s.g.save.hp).toBe(6);
  expect(s.g.save.rings.length).toBe(0);
  expect(s.g.relics).toBe(0);
  return s;
}

function bossActor(g: Game): Actor {
  const a = g.actors.find((o) => o.type === 'boss');
  if (!a) throw new Error('no boss on this map');
  return a;
}

/** Every kind of attack the player owns, straight at the actor. Returns true when any of them did damage. */
function tryEverything(g: Game, a: Actor, spells: string[]): boolean {
  const before = a.hp;
  const hits: Hit[] = [
    { dmg: 4, kx: 0, ky: 0, spell: null, kind: 'melee' },
    { dmg: 2, kx: 0, ky: 0, spell: null, kind: 'ranged' },
    ...spells.map((sp): Hit => ({ dmg: 4, kx: 0, ky: 0, spell: sp, kind: 'spell' })),
  ];
  for (const h of hits) {
    a.inv = 0;
    g.hitActor(a, h);
  }
  return a.hp < before || a.dead;
}

/** Stand next to the actor, face it and press a real button. */
function pressAt(s: Sim, a: Actor, button: Action, spell = ''): void {
  const g = s.g;
  g.p.x = a.x + a.w / 2 - PLAYER.hitboxW / 2;
  g.p.y = a.y + a.h + 2;
  g.p.facing = 'up';
  g.p.kx = g.p.ky = 0;
  g.p.cd = {};
  g.p.inv = 999;
  if (spell !== '') g.save.spell = spell;
  a.inv = 0;
  s.step(1, { x: 0, y: 0 }, [button]);
  s.step(1);
}

// ------------------------------------------------------------ scripted player
interface Threat { (x: number, y: number, t: number): number }

/** Pick the walking direction (8 ways or stand) with the least danger over the next 0.6 s. */
function steer(g: Game, goalX: number, goalY: number, want: number, threat: Threat): { x: number; y: number } {
  const p = g.p;
  let best = { x: 0, y: 0 };
  let bestCost = Infinity;
  const safe = p.inv > 0.3;
  for (let i = 0; i < 9; i++) {
    const ang = (i * Math.PI) / 4;
    const dx = i === 8 ? 0 : Math.cos(ang);
    const dy = i === 8 ? 0 : Math.sin(ang);
    let x = p.x;
    let y = p.y;
    let cost = 0;
    for (let k = 1; k <= 12; k++) {
      const t = k * 0.05;
      const nx = x + dx * 64 * 0.05;
      const ny = y + dy * 64 * 0.05;
      if (!g.blocked(nx, ny, PLAYER.hitboxW, PLAYER.hitboxH, 'player')) {
        x = nx;
        y = ny;
      } else cost += 0.4;
      const cx = x + PLAYER.hitboxW / 2;
      const cy = y + PLAYER.hitboxH / 2;
      const k0 = g.terrainAtPx(cx, cy);
      if (k0 === TERRAIN.pit || k0 === TERRAIN.lava) cost += 40;
      if (safe && t < p.inv) continue;
      const soon = 1.4 - t;
      for (const sh of g.shots) {
        if (sh.team !== 'enemy' || sh.life < t) continue;
        const sx = sh.x + sh.vx * t;
        const sy = sh.y + sh.vy * t;
        if (Math.abs(sx - cx) < PLAYER.hitboxW / 2 + sh.r + 3 && Math.abs(sy - cy) < PLAYER.hitboxH / 2 + sh.r + 3) cost += 100 * soon;
      }
      for (const o of g.actors) {
        if (o.type !== 'enemy' || o.dead || o.off) continue;
        // He sees the marks on the floor of whoever warns.
        for (const m of marksOf(o, g)) if (within(m.shape, cx - m.shape.x, cy - m.shape.y, 5)) cost += 100 * soon;
        if (Math.abs(o.x + o.w / 2 - cx) < 14 && Math.abs(o.y + o.h / 2 - cy) < 13) cost += 60 * soon;
      }
      cost += threat(x, y, t) * soon;
    }
    const d = Math.hypot(x + PLAYER.hitboxW / 2 - goalX, y + PLAYER.hitboxH / 2 - goalY);
    cost += Math.abs(d - want) * 0.08;
    if (cost < bestCost - 1e-9) {
      bestCost = cost;
      best = { x: dx, y: dy };
    }
  }
  return best;
}

const overlaps = (ax: number, ay: number, aw: number, ah: number, bx: number, by: number, bw: number, bh: number): boolean => ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;

/** Would a melee swing in the given facing reach the actor right now? */
function swingHits(g: Game, a: Actor, f: { x: number; y: number }): boolean {
  const cx = g.p.x + PLAYER.hitboxW / 2;
  const cy = g.p.y + PLAYER.hitboxH / 2;
  return overlaps(cx + f.x * 12 - 9 + 1, cy + f.y * 12 - 9 - 2 + 1, 16, 16, a.x, a.y, a.w, a.h);
}
const FACES = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } } as const;

interface Fight {
  frames: number;
  won: boolean;
  died: boolean;
  hpLeft: number;
  hits: number;
  worstHit: number;
  casts: number;
  log: string[];
}

interface Brain {
  /** Where to hover, how far from it, and extra danger for a position at a time ahead. */
  plan(g: Game, a: Actor): { want: number; threat: Threat; attack: boolean; cast: boolean; target?: Actor };
}

function fight(s: Sim, a: Actor, brain: Brain, seconds: number): Fight {
  const g = s.g;
  const out: Fight = { frames: 0, won: false, died: false, hpLeft: g.save.hp, hits: 0, worstHit: 0, casts: 0, log: [] };
  let lastHeld: Action | null = null;
  let hp = g.save.hp;
  let wiggle = 0;
  for (let f = 0; f < seconds * 60; f++) {
    out.frames = f;
    if (a.dead) {
      out.won = true;
      break;
    }
    if (g.mode !== 'play') {
      out.died = true;
      break;
    }
    const pl = brain.plan(g, a);
    const tg = pl.target ?? a;
    const ax = tg.x + tg.w / 2;
    const ay = tg.y + tg.h / 2;
    let move = steer(g, ax, ay, pl.want, pl.threat);
    let button: Action | null = null;
    if (pl.cast && (g.p.cd.rift ?? 0) <= 0) {
      button = 'spell';
      if (wiggle > 0) {
        // The last cast fizzled (pillar or hole underfoot): step aside first.
        wiggle--;
        button = null;
      }
    } else if (pl.attack && (g.p.cd.melee ?? 0) <= 0) {
      if (swingHits(g, tg, FACES[g.p.facing])) button = 'melee';
      else {
        // Turn towards it when a swing in that direction would connect.
        for (const [, v] of Object.entries(FACES)) {
          if (swingHits(g, tg, v)) {
            move = { x: v.x, y: v.y };
            break;
          }
        }
      }
    }
    if (button !== null && lastHeld === button) button = null; // needs a fresh press
    const phaseBefore = g.phase;
    s.input.update({ move, held: new Set(button ? [button] : []) });
    g.update(SIM_DT, s.input);
    lastHeld = button;
    if (button === 'spell') {
      if (g.phase !== phaseBefore) out.casts++;
      else wiggle = 12;
    }
    if (g.save.hp < hp) {
      out.hits++;
      out.worstHit = Math.max(out.worstHit, hp - g.save.hp);
      out.log.push(`${(f / 60).toFixed(1)}s -${hp - g.save.hp} (${a.state})`);
    }
    hp = g.save.hp;
    expect(Number.isFinite(a.x) && Number.isFinite(a.y) && Number.isFinite(a.hp), 'boss numbers stay finite').toBe(true);
    expect(Number.isFinite(g.p.x) && Number.isFinite(g.p.y)).toBe(true);
  }
  if (a.dead) out.won = true;
  out.hpLeft = g.save.hp;
  return out;
}

// ---------------------------------------------------------------- miniboss
const walkerBrain: Brain = {
  plan(_g, a) {
    const dashing = a.state === 'dash';
    const vx = Number(a.d.dx ?? 0) * 150;
    const vy = Number(a.d.dy ?? 0) * 150;
    const threat: Threat = (x, y, t) => {
      if (!dashing) return 0;
      const left = Math.max(0, 0.36 - a.t);
      const tt = Math.min(t, left);
      return overlaps(x - 3, y - 3, PLAYER.hitboxW + 6, PLAYER.hitboxH + 6, a.x + vx * tt, a.y + vy * tt, a.w, a.h) ? 120 : 0;
    };
    if (a.state === 'tired') return { want: 12, threat, attack: true, cast: false };
    if (a.state === 'burst') return { want: 70, threat, attack: false, cast: false };
    if (a.state === 'emerge' || a.state === 'dash') return { want: 110, threat, attack: false, cast: false };
    return { want: 60, threat, attack: false, cast: false };
  },
};

// -------------------------------------------------------------------- boss
const keeperBrain: Brain = {
  plan(g, a) {
    const inSync = g.phase === a.d.ph;
    const tear = a.state === 'tear';
    const cx = Number(a.d.cx);
    const cy = Number(a.d.cy);
    const threat: Threat = (x, y, t) => {
      let c = 0;
      if (tear) {
        const at = a.t + t;
        if (at > 0.7 && at < 1.2 && (Math.abs(x + PLAYER.hitboxW / 2 - cx) < 7 + PLAYER.hitboxW / 2 + 3 || Math.abs(y + PLAYER.hitboxH / 2 - cy) < 7 + PLAYER.hitboxH / 2 + 3)) c += 150;
      }
      // Its body only hurts while it shares the player's world.
      if (inSync && a.state !== 'slip' && overlaps(x - 2, y - 2, PLAYER.hitboxW + 4, PLAYER.hitboxH + 4, a.x + 2, a.y + 2, a.w - 4, a.h - 4)) c += 80;
      return c;
    };
    // Summoned mites first: they are small, fast and hit hard.
    let mite: Actor | undefined;
    let miteD = 64;
    for (const o of g.actors) {
      if (o.type !== 'enemy' || o.dead || o.off) continue;
      const d = Math.hypot(o.x + o.w / 2 - g.p.x - 5, o.y + o.h / 2 - g.p.y - 4);
      if (d < miteD) {
        miteD = d;
        mite = o;
      }
    }
    if (mite) return { want: 15, threat, attack: true, cast: false, target: mite };
    if (a.state === 'slip' || a.state === 'sleep') return { want: 40, threat, attack: false, cast: false };
    // A wind-up is visible (it flashes, eye narrowed): back off and get ready to sidestep.
    if (a.state === 'wind') return { want: 58, threat, attack: false, cast: false };
    if (!inSync) {
      const near = Math.hypot(a.x + a.w / 2 - g.p.x - 5, a.y + a.h / 2 - g.p.y - 4) < 34;
      return { want: 26, threat, attack: false, cast: near };
    }
    return { want: 17, threat, attack: true, cast: false };
  },
};

describe('D08 fights', () => {
  it('Betweenwalker: untouchable between the worlds, by anything', () => {
    const s = boot('d08_f2', 'f2_down', [...OTHER_SPELLS, 'rift']);
    const g = s.g;
    s.place(...T(1, 1, 4, 5));
    s.step(40);
    const a = bossActor(g);
    expect(g.boss).toBe(a);
    const seen = new Set<string>();
    let openHits = 0;
    for (let f = 0; f < 40 * 60; f++) {
      g.p.inv = 999;
      s.step(1);
      seen.add(a.state);
      const vulnerable = a.state === 'dash' || a.state === 'burst' || a.state === 'tired';
      if (!vulnerable) {
        expect(tryEverything(g, a, [...OTHER_SPELLS, 'rift']), `hurt while ${a.state}`).toBe(false);
        if (f % 45 === 0) {
          const hp = a.hp;
          const where = { x: g.p.x, y: g.p.y };
          pressAt(s, a, 'melee');
          pressAt(s, a, 'ranged');
          pressAt(s, a, 'spell', OTHER_SPELLS[(f / 45) % OTHER_SPELLS.length]!);
          // A wand bolt still in flight may land once it steps out: only count frames where it never became solid.
          let stayedOut = true;
          for (let k = 0; k < 20 && stayedOut; k++) {
            s.step(1);
            stayedOut = a.state === 'between' || a.state === 'emerge' || a.state === 'sleep';
            if (stayedOut) expect(a.hp, `real press while ${a.state}`).toBe(hp);
          }
          g.shots = g.shots.filter((x) => x.team !== 'player');
          g.p.x = where.x;
          g.p.y = where.y;
        }
      } else if (a.state === 'tired' && f % 30 === 0 && a.hp > 6) {
        // Plain melee is enough once it is spent: no spell is needed to win.
        const hp = a.hp;
        a.inv = 0;
        // (Once it has lost a quarter of its health in one opening it braces, and the next blows glance off.)
        const braced = g.bossBraced(a);
        g.hitActor(a, { dmg: 2, kx: 0, ky: 0, spell: null, kind: 'melee' });
        expect(a.hp).toBe(braced ? hp : hp - 2);
        if (!braced) openHits++;
      }
    }
    expect(openHits).toBeGreaterThan(5);
    for (const st of ['between', 'emerge', 'dash', 'burst', 'tired']) expect(seen.has(st), `state ${st} reached`).toBe(true);
    expect(a.dead).toBe(false);
  });

  it('Betweenwalker: telegraphs last at least 0.4 s and every state ends', () => {
    const s = boot('d08_f2', 'f2_down', []);
    const g = s.g;
    s.place(...T(1, 1, 4, 5));
    s.step(40);
    const a = bossActor(g);
    const shortest: Record<string, number> = {};
    const longest: Record<string, number> = {};
    let prev = a.state;
    let prevT = a.t;
    for (const hpNow of [28, 15, 6]) {
      a.hp = hpNow;
      for (let f = 0; f < 25 * 60; f++) {
        g.p.inv = 999;
        s.step(1);
        if (a.state !== prev) {
          shortest[prev] = Math.min(shortest[prev] ?? Infinity, prevT);
          longest[prev] = Math.max(longest[prev] ?? 0, prevT);
          prev = a.state;
        }
        prevT = a.t;
        expect(a.t, `stuck in ${a.state}`).toBeLessThan(6);
      }
    }
    // "emerge" is the wind-up of the lunge, "burst" the wind-up of the spark ring.
    expect(shortest.emerge).toBeGreaterThanOrEqual(0.4);
    expect(shortest.burst).toBeGreaterThanOrEqual(0.4);
    // The opening is long enough to use.
    expect(shortest.tired).toBeGreaterThanOrEqual(1.5);
    expect(longest.dash).toBeLessThanOrEqual(0.45);
  });

  it('Betweenwalker: a scripted player with 3 hearts and only the wand wins within 3 minutes', () => {
    const lines: string[] = [];
    // Several random streams, so the result does not hang on one lucky sequence.
    for (let seed = 0; seed < 5; seed++) {
      const s = boot('d08_f2', 'f2_down', []);
      const g = s.g;
      for (let i = 0; i < seed; i++) g.rand();
      s.place(...T(1, 1, 4, 5));
      s.step(40);
      const a = bossActor(g);
      const r = fight(s, a, walkerBrain, 180);
      lines.push(`${r.won ? 'won' : 'LOST'} in ${(r.frames / 60).toFixed(1)} s, hp left ${r.hpLeft}/6, hits taken ${r.hits}`);
      expect(r.died, `seed ${seed}: ${r.log.join(', ')}`).toBe(false);
      expect(r.won, `seed ${seed}`).toBe(true);
      expect(r.worstHit).toBeLessThanOrEqual(2);
      s.skipText();
      expect(hasSpell(g.save.progress, 'rift')).toBe(true);
      expect(g.flags.has('d08.miniboss')).toBe(true);
    }
    console.log(`[d08 fights] Betweenwalker: ${lines.join(' | ')}`);
  });

  it('Veilkeeper: cannot be damaged without Rift (melee, wand shot, every other spell)', () => {
    const s = boot('d08_f3', 'f3_down', OTHER_SPELLS);
    const g = s.g;
    s.place(...T(3, 1, 4, 8));
    s.step(40);
    const a = bossActor(g);
    expect(g.boss).toBe(a);
    const seen = new Set<string>();
    let shots = 0;
    for (let f = 0; f < 45 * 60; f++) {
      g.p.inv = 999;
      s.step(1);
      seen.add(a.state);
      shots = Math.max(shots, g.shots.filter((x) => x.team === 'enemy').length);
      expect(tryEverything(g, a, OTHER_SPELLS), `hurt while ${a.state}`).toBe(false);
      if (f % 40 === 0) {
        const where = { x: g.p.x, y: g.p.y };
        pressAt(s, a, 'melee');
        pressAt(s, a, 'ranged');
        pressAt(s, a, 'spell', OTHER_SPELLS[(f / 40) % OTHER_SPELLS.length]!);
        s.step(12);
        g.p.x = where.x;
        g.p.y = where.y;
      }
      expect(g.phase).toBe('a');
      expect(a.d.ph).toBe('b');
    }
    expect(a.hp).toBe(a.maxHp);
    expect(a.dead).toBe(false);
    // It keeps fighting from the far world all the while (Telekinesis must not stun-lock it).
    expect(seen.has('wind')).toBe(true);
    expect(shots).toBeGreaterThan(0);
    for (let f = 0; f < 12 * 60; f++) {
      g.p.inv = 999;
      if (f % 50 === 0) pressAt(s, a, 'spell', 'telekinesis');
      s.step(1);
      shots += g.sfx.includes('enemy_shot') ? 1 : 0;
      g.sfx.length = 0;
    }
    expect(a.stun).toBeGreaterThan(0); // the engine stun was applied ...
    expect(shots).toBeGreaterThan(3); // ... and it attacked anyway
    expect(a.hp).toBe(a.maxHp);
  });

  it('Veilkeeper: only hurt while the temple is shifted to its world; slips away; three stages', () => {
    const s = boot('d08_f3', 'f3_down', [...OTHER_SPELLS, 'rift']);
    const g = s.g;
    s.place(...T(3, 1, 0, 12));
    s.step(80);
    const a = bossActor(g);
    const melee: Hit = { dmg: 2, kx: 0, ky: 0, spell: null, kind: 'melee' };
    const attacks = new Set<string>();
    const shortest: Record<string, number> = {};
    let prev = a.state;
    let prevT = a.t;
    let slips = 0;
    let minions = 0;
    for (let f = 0; f < 170 * 60 && !a.dead; f++) {
      g.p.inv = 999;
      s.place(...T(3, 1, 0, 12));
      s.step(1);
      if (a.state !== prev) {
        shortest[prev] = Math.min(shortest[prev] ?? Infinity, prevT);
        if (a.state === 'slip') slips++;
        if (a.state === 'wind') attacks.add(String(a.d.atk));
        if (a.state === 'tear') attacks.add('tear');
        prev = a.state;
      }
      prevT = a.t;
      expect(a.t, `stuck in ${a.state}`).toBeLessThan(20);
      minions = Math.max(minions, g.actors.filter((o) => o.type === 'enemy' && o.ent === null && !o.dead).length);
      const hp = a.hp;
      a.inv = 0;
      if (g.phase !== a.d.ph || a.state === 'slip') {
        g.hitActor(a, melee);
        expect(a.hp, `out of phase / slipping (${a.state})`).toBe(hp);
        // Follow it with a real Rift cast.
        if (a.state !== 'slip' && (g.p.cd.rift ?? 0) <= 0) {
          g.save.spell = 'rift';
          s.press('spell');
        }
      } else if (f % 50 === 0) {
        g.hitActor(a, melee);
        expect(a.hp).toBeLessThan(hp);
      }
    }
    expect(a.dead).toBe(true);
    expect(slips).toBeGreaterThanOrEqual(5);
    for (const atk of ['fan', 'ring', 'summon', 'tear']) expect(attacks.has(atk), `attack ${atk} used`).toBe(true);
    expect(minions).toBeGreaterThanOrEqual(1);
    expect(minions).toBeLessThanOrEqual(2);
    // Wind-ups: "wind" precedes fans, rings and summons; "slip" announces the change of world.
    expect(shortest.wind).toBeGreaterThanOrEqual(0.4);
    expect(shortest.slip).toBeGreaterThanOrEqual(0.4);
    expect(shortest.tear).toBeGreaterThanOrEqual(0.8);
  });

  it('Veilkeeper: a scripted player with 3 hearts, no relics, melee + Rift only, wins within 3 minutes', () => {
    const lines: string[] = [];
    let hitsTaken = 0;
    for (let seed = 0; seed < 5; seed++) {
      const s = boot('d08_f3', 'f3_down', ['rift']);
      const g = s.g;
      g.save.spell = 'rift';
      for (let i = 0; i < seed; i++) g.rand();
      s.place(...T(3, 1, 4, 8));
      s.step(40);
      const a = bossActor(g);
      expect(g.boss).toBe(a);
      const r = fight(s, a, keeperBrain, 180);
      lines.push(`${r.won ? 'won' : 'LOST'} in ${(r.frames / 60).toFixed(1)} s, hp left ${r.hpLeft}/6, hits taken ${r.hits}, Rift casts ${r.casts}`);
      hitsTaken += r.hits;
      expect(r.died, `seed ${seed}: ${r.log.join(', ')}`).toBe(false);
      expect(r.won, `seed ${seed}`).toBe(true);
      expect(r.worstHit).toBeLessThanOrEqual(2);
      expect(r.casts).toBeGreaterThanOrEqual(4);
      s.skipText();
      expect(g.flags.has('d08.boss')).toBe(true);
      expect(g.actors.filter((o) => o.type === 'enemy' && !o.dead && o.room === a.room).length).toBe(0);
    }
    console.log(`[d08 fights] Veilkeeper: ${lines.join(' | ')}`);
    // It is a fight, not a formality: over five runs the careful player is hit at least once.
    expect(hitsTaken).toBeGreaterThan(0);
  });
});
