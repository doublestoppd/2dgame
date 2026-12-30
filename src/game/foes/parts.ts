// The pieces that all moves are made of. A move in a row of
// src/content/enemies names one of them in `part` and gives the numbers.
//
// While a move warns (state `windup`) the engine keeps the aim in a.d.ax, a.d.ay
// (a unit vector) and a.d.tx, a.d.ty (a spot), and a.d.len (how far a lane is
// open). When the warning ends the part runs (state `strike`, a.t from 0) until
// it says that it is done. `shapes` is what hurts, for the blow and for the mark.

import { TILE } from '../../core/config';
import { TERRAIN } from '../../core/mapFormat';
import { aim } from '../bossapi';
import type { Game } from '../game';
import { fresh, type Meets, type Struck } from '../harm';
import { inDoorway, ranIn } from '../shield';
import type { Actor, MoveDef } from '../types';
import { codeOf, type Step } from './cast';
import { lay, lob, roll } from './things';
import { clearLine, disc, HERO_PAD, heroIn, landing, lane, meets, ring, touch, wedge, within, type Shape, type Spot } from './shapes';
import { gripHero, heroX, heroY, midX, midY, pushHero, shoveHero, slowHero, TIERS } from './turns';

export const mover = (a: Actor): 'fly' | 'swim' | 'ground' => (a.def?.flying ? 'fly' : a.def?.swims ? 'swim' : 'ground');
/** How it goes when it runs: some do not stop at an edge. */
export const runner = (a: Actor): 'fly' | 'swim' | 'ground' => (a.def?.fallsIn ? 'fly' : mover(a));
export const D = (a: Actor, k: string): number => Number(a.d[k] ?? 0);
export const go = (a: Actor, state: string): void => {
  a.state = state;
  a.t = 0;
  a.d.st = 0;
};
export function say(a: Actor, g: Game, what: 'tell' | 'hit' | 'die' | 'call'): void {
  const def = a.def!;
  const w = def.size?.[0] ?? 12;
  const own = def.voice?.includes(what);
  if (!own && what !== 'tell') return;
  const id = own ? `foe_${def.sprite ?? String(a.props.kind)}_${what}` : `foe_tell_${def.mat ?? 'hide'}_${w > 14 ? 'big' : w < 11 ? 'small' : 'mid'}`;
  g.sfx.push(id);
}
/** Where a point of him counts for this creature: the figure of light when there is one. */
export function target(a: Actor, g: Game): { x: number; y: number; ux: number; uy: number; dist: number } {
  const to = aim(a, g);
  return { x: midX(a) + to.x * to.dist, y: midY(a) + to.y * to.dist, ux: to.x, uy: to.y, dist: to.dist };
}

/** The spot it means: his middle, or that of his echo. */
export const aimX = (a: Actor, g: Game): number => midX(a) + aim(a, g).x * aim(a, g).dist;
export const aimY = (a: Actor, g: Game): number => midY(a) + aim(a, g).y * aim(a, g).dist;

/**
 * The one place where a creature's attack lands: on him and on his echo (`g.harm`). `way`: which way the blow goes for whoever stands there.
 * `once`: the memory of an attack that lasts (a.d; `fresh` when it begins). Push, slow and hold are for him alone. True: it got him.
 */
export function blow(a: Actor, g: Game, m: MoveDef, hits: Meets, way: (b: Spot) => { x: number; y: number }, once?: Struck): boolean {
  const p = g.p;
  const open = p.inv <= 0 && p.grace <= 0 && p.dodgeT <= 0 && !p.dead && p.fallT <= 0;
  const to = way({ cx: heroX(g), cy: heroY(g) });
  const his = g.harm(m.dmg, (b) => { const w = way(b); return { x: b.cx - w.x * 8, y: b.cy - w.y * 8 }; }, hits, once);
  if (!his || !open || g.cheats.invincible) return false;
  if (m.push) shoveHero(g, to.x, to.y, m.push);
  if (m.slow) slowHero(g, m.slow);
  if (m.hold) gripHero(g, a, m.hold);
  if (m.dmg === 0) g.pop(heroX(g), heroY(g) - 6, '~puff', '#c9bca1');
  return true;
}
/** Hits whoever stands in one of these shapes with nothing solid between. */
export function strikeIn(a: Actor, g: Game, m: MoveDef, list: readonly Shape[], once?: Struck): boolean {
  const hit = (b: Spot): Shape | undefined => list.find((s) => meets(g, s)(b));
  return blow(a, g, m, (b) => hit(b) !== undefined, (b) => {
    const s = hit(b);
    if (!s) return { x: 0, y: 0 };
    if (s.k === 'lane') return { x: s.ax, y: s.ay };
    const [x, y] = [b.cx - s.x, b.cy - s.y];
    const d = Math.hypot(x, y) || 1;
    return { x: x / d, y: y / d };
  }, once);
}
/** A thump: dust, a shake for the heavy ones. */
export function thump(a: Actor, g: Game, x: number, y: number, power = 1): void {
  g.sfx.push('slam');
  g.emit('slam', x, y, { who: 'foe', power, actor: a });
  if (power > 1) g.shake = Math.max(g.shake, 0.2);
  for (let i = 0; i < 6; i++) g.pop(x, y, '~puff', '#c9bca1');
}

export interface Part {
  /** What will hurt, as it stands now. */
  shapes?(a: Actor, g: Game, m: MoveDef): Shape[];
  run: Step;
  /** Holds on until it is done (a ring, a wire): these are what hurts at this moment, drawn in the creature's own light. */
  now?(a: Actor, g: Game, m: MoveDef): Shape[];
}

const spots = (a: Actor, m: MoveDef): { x: number; y: number }[] => {
  // The first where he is, the others beside it, across the line to him.
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i < (m.n ?? 1); i++) {
    const side = i === 0 ? 0 : (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (m.step ?? 26);
    out.push({ x: D(a, 'tx') - D(a, 'ay') * side, y: D(a, 'ty') + D(a, 'ax') * side });
  }
  return out;
};
const areaOf = (a: Actor, m: MoveDef): Shape => {
  const x = midX(a);
  const y = midY(a);
  const r = m.r ?? 20;
  if (m.shape === 'lane') {
    const from = m.from ?? 0;
    return lane(x + D(a, 'ax') * from, y + D(a, 'ay') * from, D(a, 'ax'), D(a, 'ay'), Math.max(4, Math.min(r, D(a, 'len') + a.w / 2 + 4) - from), m.w ?? 14);
  }
  if (m.shape === 'wedge') return wedge(x, y, D(a, 'ax'), D(a, 'ay'), r, m.arc ?? 80);
  if (m.shape === 'spot') return disc(D(a, 'tx'), D(a, 'ty'), r);
  return disc(x, y, r);
};
const shotSpeed = (a: Actor, m: MoveDef): number => m.speed ?? a.def?.shot?.speed ?? TIERS[a.def?.tier ?? 0]!.shot;
export function fire(a: Actor, g: Game, m: MoveDef, ax: number, ay: number): void {
  const s = shotSpeed(a, m);
  g.shoot({ x: midX(a) + ax * 6, y: midY(a) + ay * 6, vx: ax * s, vy: ay * s, dmg: Math.max(1, m.dmg), kind: m.kind ?? a.def?.shot?.kind ?? 'orb', reflect: a.def?.shot?.reflect ?? true, life: m.time ?? 2.2 });
}
/** The end of a rush against something: dizzy at a wall, swaying at an edge. */
export function halt(a: Actor, g: Game, m: MoveDef): void {
  const x = midX(a) + D(a, 'ax') * (a.w / 2 + 6);
  const y = midY(a) + D(a, 'ay') * (a.h / 2 + 6);
  const k = g.terrainAtPx(x, y);
  const edge = k === TERRAIN.pit || k === TERRAIN.lava || k === TERRAIN.deep;
  if (edge && m.teeter) {
    a.d.after = 'teeter';
    a.d.open = m.teeter;
    a.d.teeter = true;
  } else if (!edge && m.stick) {
    a.d.after = 'stunned';
    a.d.open = m.stick * (a.d.harder === true ? 1.45 : 1);
    thump(a, g, x, y, a.w >= 14 ? 1.5 : 1);
  }
  a.d.harder = false;
}

export const PARTS: Record<string, Part> = {
  /** Runs `far` at `speed` along its aim and hurts by touch. Walls: `stick` or `bounce`. Edges: `teeter`. `crash`: hurts others in its way. `thing`: a trail. */
  dash: {
    shapes: (a, _g, m) => [lane(midX(a), midY(a), D(a, 'ax'), D(a, 'ay'), Math.min(m.far ?? 40, D(a, 'len')) + a.w / 2, m.w ?? a.h + 2)],
    run(a, g, m, dt) {
      if (a.d.st === 0) {
        a.d.st = 1;
        a.d.left = m.far ?? 40;
        a.d.walls = m.bounce ?? 0;
        fresh(a.d);
      }
      const v = m.speed ?? 120;
      const n = Math.min(v * dt, D(a, 'left'));
      const x = a.x;
      const y = a.y;
      const r = g.move(a, D(a, 'ax') * n, D(a, 'ay') * n, runner(a), a);
      a.d.left = D(a, 'left') - n;
      // (One that runs without looking: out over a pit, and down.)
      if (ranIn(a, g)) return true;
      if (a.def?.faceShield && inDoorway(a, g) && !inDoorway({ ...a, x, y }, g)) {
        [a.x, a.y] = [x, y];
        return true;
      }
      blow(a, g, m, touch(a), () => ({ x: D(a, 'ax'), y: D(a, 'ay') }), a.d);
      if (m.crash) for (const o of g.actors) {
        if (o === a || o.team !== 'enemy' || o.type !== 'enemy' || o.dead || o.off || o.d.hid === true || o.d.air === true || o.inv > 0 || o.x >= a.x + a.w || o.x + o.w <= a.x || o.y >= a.y + a.h || o.y + o.h <= a.y) continue;
        const both = o.state === 'strike' && o.props.kind === a.props.kind;
        thump(a, g, (midX(a) + midX(o)) / 2, midY(a), 1.5);
        g.damage(o, m.crash, D(a, 'ax') * 160, D(a, 'ay') * 160);
        o.stun = Math.max(o.stun, 1);
        a.d.after = 'stunned';
        a.d.open = 1.4;
        if (both) g.damage(a, m.crash, -D(a, 'ax') * 120, -D(a, 'ay') * 120);
        return true;
      }
      if (m.thing && Math.floor((D(a, 'left') + n) / (m.step ?? 10)) !== Math.floor(D(a, 'left') / (m.step ?? 10))) lay(g, m.thing, midX(a) - D(a, 'ax') * a.w * 0.6, a.y + a.h - 3);
      const hit = (r.hitX && D(a, 'ax') !== 0) || (r.hitY && D(a, 'ay') !== 0) || outside(a, g, D(a, 'ax'), D(a, 'ay'));
      if (hit) {
        if (D(a, 'walls') > 0) {
          a.d.walls = D(a, 'walls') - 1;
          if (r.hitX) a.d.ax = -D(a, 'ax');
          if (r.hitY) a.d.ay = -D(a, 'ay');
          if (!r.hitX && !r.hitY) { a.d.ax = -D(a, 'ax'); a.d.ay = -D(a, 'ay'); }
          g.sfx.push('tink');
          return false;
        }
        // (Sliding along a wall it only grazes does not count.)
        if (Math.hypot(a.x - x, a.y - y) < n * 0.5 || outside(a, g, D(a, 'ax'), D(a, 'ay'))) {
          halt(a, g, m);
          return true;
        }
      }
      // (Where there are no rooms, all that is far from him holds still: it ends its run before that, or it would hang there in the middle of it.)
      return D(a, 'left') <= 0.01 || a.t > 3 || (g.rooms.length === 0 && (Math.abs(a.x - g.p.x) > 138 || Math.abs(a.y - g.p.y) > 118));
    },
  },

  /** Leaps to the spot, `air` seconds; unhurt up there; lands within `r`. `low`: a swoop in a shallow curve through the spot, `far` long: it hurts by touch and can be struck. */
  arc: {
    shapes: (a, _g, m) => (m.low ? [lane(midX(a), midY(a), D(a, 'ax'), D(a, 'ay'), Math.min(m.far ?? 70, D(a, 'len') + 8), m.w ?? 14)] : [disc(D(a, 'tx'), D(a, 'ty'), m.r ?? 12)]),
    run(a, g, m, dt) {
      if (a.d.st === 0) {
        a.d.st = 1;
        a.d.x0 = midX(a);
        a.d.y0 = midY(a);
        fresh(a.d);
        // (From a back it jumps down from there.)
        a.d.z1 = D(a, 'z0');
        a.d.z0 = 0;
      }
      const air = m.air ?? 0.45;
      const k = Math.min(1, a.t / air);
      if (m.low) {
        const v = Math.min(m.far ?? 70, D(a, 'len')) / air;
        const bow = Math.cos(k * Math.PI) * 0.5 * D(a, 'side');
        const r = g.move(a, (D(a, 'ax') - D(a, 'ay') * bow) * v * dt, (D(a, 'ay') + D(a, 'ax') * bow) * v * dt, mover(a), a);
        a.d.z = 5 * Math.cos(k * Math.PI) ** 2;
        blow(a, g, m, touch(a), () => ({ x: D(a, 'ax'), y: D(a, 'ay') }), a.d);
        if (k < 1 && !(r.hitX && r.hitY)) return false;
        a.d.z = 0;
        return true;
      }
      a.x = D(a, 'x0') + (D(a, 'tx') - D(a, 'x0')) * k - a.w / 2;
      a.y = D(a, 'y0') + (D(a, 'ty') - D(a, 'y0')) * k - a.h / 2;
      a.d.z = Math.sin(k * Math.PI) * (m.high ?? 14) + D(a, 'z1') * (1 - k);
      a.d.air = k < 1;
      if (k < 1) return false;
      a.d.z = 0;
      thump(a, g, midX(a), a.y + a.h, a.w >= 14 ? 1.5 : 0.6);
      strikeIn(a, g, m, [disc(midX(a), midY(a), m.r ?? 12)]);
      if (m.thing) lay(g, m.thing, midX(a), midY(a));
      return true;
    },
  },

  /** A blow on a piece of floor: `shape` disc (round it), lane, wedge (before it) or spot (where he stood). It hurts for `time` seconds; `thing` stays there. */
  area: {
    shapes: (a, _g, m) => [areaOf(a, m)],
    run(a, g, m) {
      if (a.d.st === 0) {
        a.d.st = 1;
        fresh(a.d);
        const s = areaOf(a, m);
        if (m.thing) lay(g, m.thing, s.k === 'disc' ? s.x : s.x + s.ax * s.r * 0.6, s.k === 'disc' ? s.y : s.y + s.ay * s.r * 0.6);
        if (a.w >= 14 && s.k === 'disc') thump(a, g, s.x, s.y, 1.5);
      }
      strikeIn(a, g, m, [areaOf(a, m)], a.d);
      return a.t >= (m.time ?? 0.18);
    },
  },

  /** A ring that grows from `r` to `far` at `speed`, with a `gap` (degrees) behind it, or away from him. */
  ring: {
    shapes: (a, _g, m) => [ring(midX(a), midY(a), 0, m.r ?? 12)],
    now: (a, _g, m) => { const r = (m.r ?? 12) + a.t * (m.speed ?? 50); return [ring(midX(a), midY(a), Math.max(0, r - 5), r, D(a, 'gx'), D(a, 'gy'), m.gap ?? 0)]; },
    run(a, g, m) {
      if (a.d.st === 0) {
        a.d.st = 1;
        fresh(a.d);
        // The gap is behind its back the first time, then a third further round each time.
        const n = D(a, 'turned');
        a.d.turned = n + 1;
        const ang = Math.atan2(-D(a, 'ay'), -D(a, 'ax')) + (n * Math.PI * 2) / 3;
        a.d.gx = Math.cos(ang);
        a.d.gy = Math.sin(ang);
      }
      strikeIn(a, g, m, PARTS.ring!.now!(a, g, m), a.d);
      return (m.r ?? 12) + a.t * (m.speed ?? 50) >= (m.far ?? 60);
    },
  },

  /** Blow after blow along a line, `n` of them, `step` apart, `time` between them, each within `r`; `thing` stands there afterwards. */
  line: {
    shapes: (a, _g, m) => [lane(midX(a), midY(a), D(a, 'ax'), D(a, 'ay'), Math.min((m.n ?? 5) * (m.step ?? 14) + (m.r ?? 8), D(a, 'len') + a.w), (m.r ?? 8) * 2)],
    now: (a, _g, m) => { const i = D(a, 'st'); return i > 0 && a.t < i * (m.time ?? 0.1) + 0.08 ? [disc(midX(a) + D(a, 'ax') * i * (m.step ?? 14), midY(a) + D(a, 'ay') * i * (m.step ?? 14), m.r ?? 8)] : []; },
    run(a, g, m) {
      const n = m.n ?? 5;
      const gap = m.time ?? 0.1;
      if (a.d.st === 0) fresh(a.d);
      if (D(a, 'st') < n && a.t >= D(a, 'st') * gap) {
        const i = D(a, 'st') + 1;
        a.d.st = i;
        const x = midX(a) + D(a, 'ax') * i * (m.step ?? 14);
        const y = midY(a) + D(a, 'ay') * i * (m.step ?? 14);
        if (!clearLine(g, midX(a), midY(a), x, y) || g.terrainAtPx(x, y) === TERRAIN.solid) a.d.st = n;
        else {
          if (m.thing) lay(g, m.thing, x, y);
          for (let k = 0; k < 2; k++) g.pop(x, y, '~puff', '#c9bca1');
          strikeIn(a, g, m, [disc(x, y, m.r ?? 8)], a.d);
        }
      }
      return D(a, 'st') >= n && a.t >= n * gap + 0.1;
    },
  },

  /** `n` shots, `step` seconds apart, each aimed anew. */
  shoot: {
    run(a, g, m) {
      const gap = m.step ?? 0.35;
      if (a.t >= D(a, 'st') * gap) {
        if (D(a, 'st') > 0) {
          const to = aim(a, g);
          a.d.ax = to.x;
          a.d.ay = to.y;
        }
        a.d.st = D(a, 'st') + 1;
        fire(a, g, m, D(a, 'ax'), D(a, 'ay'));
        g.sfx.push('enemy_shot');
      }
      return D(a, 'st') >= (m.n ?? 1) && a.t >= (D(a, 'st') - 1) * gap + 0.15;
    },
  },
  /** `n` shots at once, spread over `arc` degrees (360: all round). */
  fan: {
    shapes: (a, _g, m) => (m.arc === 360 ? [disc(midX(a), midY(a), m.r ?? 30)] : fanWays(a, m).map((w) => lane(midX(a), midY(a), w.x, w.y, m.r ?? 40, 3))),
    run(a, g, m) {
      if (a.d.st === 0) {
        a.d.st = 1;
        for (const w of fanWays(a, m)) fire(a, g, m, w.x, w.y);
        g.sfx.push('burst');
      }
      return a.t >= 0.2;
    },
  },

  /** Throws `thing`. way `spot`: in a curve onto `n` marked spots; `roll`: along the lane; `back`: along the lane and home again. */
  lob: {
    shapes: (a, _g, m) => (m.way === 'roll' || m.way === 'back' ? [lane(midX(a), midY(a), D(a, 'ax'), D(a, 'ay'), Math.min(m.far ?? 80, D(a, 'len')) + 8, m.w ?? 12)] : spots(a, m).map((s) => disc(s.x, s.y, m.r ?? 14))),
    run(a, g, m) {
      if (a.d.st === 0) {
        a.d.st = 1;
        const x = midX(a);
        const y = midY(a) - 2;
        g.sfx.push('swing');
        if (m.way === 'roll' || m.way === 'back') roll(g, m.thing!, x + D(a, 'ax') * (a.w / 2 + 2), y + D(a, 'ay') * (a.h / 2 + 2), D(a, 'ax') * (m.speed ?? 90), D(a, 'ay') * (m.speed ?? 90), m.far ?? 80, a, m.way === 'back').d.dmg = m.dmg;
        else for (const s of spots(a, m)) Object.assign(lob(g, m.thing!, x, y, s.x, s.y, m.air ?? 0.7, m.high ?? 26).d, { dmg: m.dmg, r: m.r ?? 14 });
      }
      return a.t >= 0.2;
    },
  },
  /** Puts `thing` down: where he stood, or under itself (`shape` disc). */
  lay: {
    shapes: (a, _g, m) => [m.shape === 'disc' ? disc(midX(a), midY(a), m.r ?? 14) : disc(D(a, 'tx'), D(a, 'ty'), m.r ?? 14)],
    run(a, g, m) {
      if (a.d.st === 0) {
        a.d.st = 1;
        const s = PARTS.lay!.shapes!(a, g, m)[0]!;
        if (m.thing) lay(g, m.thing, s.x, s.y);
        if (m.dmg > 0) strikeIn(a, g, m, [s]);
      }
      return a.t >= 0.2;
    },
  },

  /** A wind or a pull for `time` seconds in `shape`: moves him `push` px a second (below 0: towards it), turns shots back. Hurts once if it has `dmg`. */
  force: {
    shapes: (a, _g, m) => [areaOf(a, m)],
    now: (a, _g, m) => [areaOf(a, m)],
    run(a, g, m, dt) {
      if (a.d.st === 0) {
        a.d.st = 1;
        fresh(a.d);
        g.sfx.push('wind');
      }
      const s = areaOf(a, m);
      if (m.dmg > 0) blow(a, g, { ...m, push: 0 }, (b) => within(s, b.cx - s.x, b.cy - s.y, HERO_PAD) && clearLine(g, midX(a), midY(a), b.cx, b.cy), () => ({ x: s.ax, y: s.ay }), a.d);
      if (heroIn(g, s) && clearLine(g, midX(a), midY(a), heroX(g), heroY(g))) {
        const v = m.push ?? 40;
        const [dx, dy] = [heroX(g) - midX(a), heroY(g) - midY(a)];
        const d = Math.hypot(dx, dy) || 1;
        const [ux, uy] = m.shape === 'lane' ? [s.ax, s.ay] : [dx / d, dy / d];
        if (v > 0 || d > a.w / 2 + 10) pushHero(g, ux * v * dt, uy * v * dt);
      }
      if ((m.push ?? 40) > 0) for (const shot of g.shots) {
        if (shot.team === 'player' && Math.hypot(shot.x - midX(a), shot.y - midY(a)) < (m.r ?? 40) && !shot.spell) {
          shot.vx *= 0.9;
          shot.vy *= 0.9;
          if (Math.hypot(shot.vx, shot.vy) < 20) shot.dead = true;
        }
      }
      return a.t >= (m.time ?? 0.8);
    },
  },
  /** A stance for `time` seconds: loading, planting, holding a point out. With `dmg` whoever runs into it (or its lane) is hurt. */
  hold: {
    shapes: (a, _g, m) => (m.dmg > 0 ? [areaOf(a, m)] : []),
    now: (a, _g, m) => (m.dmg > 0 ? [areaOf(a, m)] : []),
    run(a, g, m) {
      if (a.d.st === 0) {
        a.d.st = 1;
        fresh(a.d);
      }
      if (m.dmg > 0) strikeIn(a, g, m, [areaOf(a, m)], a.d);
      return a.t >= (m.time ?? 1.5);
    },
  },
  /** Goes away and comes out `at` him or behind him; the spot shows for `time` seconds (0.5 at least); then a blow within `r`. */
  step: {
    shapes: (a, _g, m) => [disc(D(a, 'tx'), D(a, 'ty'), m.r ?? 12)],
    run(a, g, m) {
      const gone = Math.max(0.5, m.time ?? 0.5);
      if (a.d.st === 0) {
        a.d.st = 1;
        a.d.hid = a.d.under = true;
        a.d.show = false;
        for (let i = 0; i < 4; i++) g.pop(midX(a), midY(a), '~puff', '#c9bca1');
      }
      if (a.t < gone) return false;
      if (a.d.st === 1) {
        a.d.st = 2;
        const to = landing(a, g, D(a, 'tx'), D(a, 'ty'), mover(a));
        a.x = to.x - a.w / 2;
        a.y = to.y - a.h / 2;
        a.d.hid = a.d.under = false;
        g.sfx.push('emerge');
        strikeIn(a, g, m, [disc(midX(a), midY(a), m.r ?? 12)]);
      }
      return a.t >= gone + 0.2;
    },
  },
  /** A line between it and its partner (a.d.mate, chosen when it begins) that burns for `time` seconds, `w` wide. Stone breaks it. */
  link: {
    shapes: (a, g, m) => wire(a, g, m),
    now: (a, g, m) => wire(a, g, m),
    run(a, g, m) {
      if (a.d.st === 0) {
        a.d.st = 1;
        fresh(a.d);
        g.sfx.push('crackle');
      }
      const s = wire(a, g, m);
      if (s.length === 0) return true;
      strikeIn(a, g, m, s, a.d);
      return a.t >= (m.time ?? 1.4);
    },
  },
  /** Gives its friends within `r` a hurry of `haste` for `time` seconds: they walk faster and rest less; what they warn stays as long. */
  friend: {
    run(a, g, m) {
      if (a.d.st === 0) {
        a.d.st = 1;
        say(a, g, 'call');
        for (const o of friends(a, g, m.r ?? 70)) {
          o.d.haste = m.haste ?? 1.3;
          o.d.hasteT = m.time ?? 3;
          g.pop(midX(o), o.y - 2, '~spark', a.def?.colors[2] ?? '#ffffff');
        }
      }
      return a.t >= 0.4;
    },
  },
  /** Goes off: everybody within `r` is hurt (creatures 2). It is gone with it, unless `keep`. */
  burst: {
    shapes: (a, _g, m) => [disc(midX(a), midY(a), m.r ?? 26)],
    run(a, g, m) {
      const s = disc(midX(a), midY(a), m.r ?? 26);
      g.sfx.push('burst');
      thump(a, g, s.x, s.y, 1.5);
      for (const o of [...g.actors]) if (o !== a && o.type === 'enemy' && !o.dead && !o.off && o.d.hid !== true && Math.hypot(midX(o) - s.x, midY(o) - s.y) < s.r + o.w / 2) g.damage(o, 2, (midX(o) - s.x) * 6, (midY(o) - s.y) * 6);
      strikeIn(a, g, m, [s]);
      if (!m.keep) {
        a.d.gone = true;
        a.hp = -99;
        g.kill(a);
      }
      return true;
    },
  },
};
PARTS.row = PARTS.line!;

function fanWays(a: Actor, m: MoveDef): { x: number; y: number }[] {
  const n = m.n ?? 3;
  const arc = ((m.arc ?? 50) * Math.PI) / 180;
  const from = Math.atan2(D(a, 'ay'), D(a, 'ax'));
  const round = (m.arc ?? 50) >= 360;
  return Array.from({ length: n }, (_, i) => {
    const t = from + (round ? (i / n) * arc : n < 2 ? 0 : (i / (n - 1) - 0.5) * arc);
    return { x: Math.cos(t), y: Math.sin(t) };
  });
}
function wire(a: Actor, g: Game, m: MoveDef): Shape[] {
  const b = g.actor(String(a.d.mate ?? ''));
  if (!b || b.dead || b.off || b.frozen > 0 || b.d.hid === true) return [];
  const dx = midX(b) - midX(a);
  const dy = midY(b) - midY(a);
  const d = Math.hypot(dx, dy) || 1;
  if (d > (m.far ?? 90) || !clearLine(g, midX(a), midY(a), midX(b), midY(b))) return [];
  return [lane(midX(a), midY(a), dx / d, dy / d, d, m.w ?? 6)];
}
/** Has it come to the end of its place, going that way? (The ring of walls, or the edge of the screen.) */
export function outside(a: Actor, g: Game, dx: number, dy: number): boolean {
  const r = g.room;
  if (!r) return false;
  const p = penOf(a, g);
  if (p) return (dx < -0.1 && a.x <= p.x0) || (dy < -0.1 && a.y <= p.y0) || (dx > 0.1 && a.x + a.w >= p.x1) || (dy > 0.1 && a.y + a.h >= p.y1);
  const e = g.screens ? 2 : TILE;
  return (dx < -0.1 && a.x <= r.x + e) || (dy < -0.1 && a.y <= r.y + e) || (dx > 0.1 && a.x + a.w >= r.x + r.w - e) || (dy > 0.1 && a.y + a.h >= r.y + r.h - e);
}
/** A part of its room that it never leaves (`pen` in the map: "x0,y0,x1,y1", cells of the room counted from its corner, both ends included). */
export function penOf(a: Actor, g: Game): { x0: number; y0: number; x1: number; y1: number } | null {
  if (typeof a.props.pen !== 'string') return null;
  const r = g.rooms.find((o) => o.id === a.room);
  if (!r) return null;
  const [x0, y0, x1, y1] = a.props.pen.split(',').map(Number) as [number, number, number, number];
  return { x0: r.x + x0 * TILE, y0: r.y + y0 * TILE, x1: r.x + (x1 + 1) * TILE, y1: r.y + (y1 + 1) * TILE };
}
/** Living creatures near it; of the kinds in its `bond` when it names any. */
export function friends(a: Actor, g: Game, r: number): Actor[] {
  const kinds = a.def?.bond;
  return g.actors.filter((o) => o !== a && o.type === 'enemy' && !o.dead && !o.off && !o.remove && o.room === a.room && Math.hypot(midX(o) - midX(a), midY(o) - midY(a)) <= r && (!kinds || kinds.includes(String(o.props.kind))));
}
export function partOf(a: Actor, m: MoveDef): Part {
  const p = PARTS[m.part];
  if (!p) throw new Error(`${String(a.props.kind)}.${m.id}: no part is called "${m.part}"`);
  return p;
}
export const stepOf = (a: Actor, m: MoveDef): Step => codeOf(a).moves?.[m.id] ?? partOf(a, m).run;
