// Sunken Palace.
import { TILE } from '../../../core/config';
import { TERRAIN } from '../../../core/mapFormat';
import type { Game } from '../../game';
import type { Actor } from '../../types';
import { special } from '../answers';
import type { FoeCode } from '../cast';
import { fresh } from '../../harm';
import { aimX, aimY, D, friends, go, PARTS, strikeIn, target } from '../parts';
import { disc, lane, landing, type Shape } from '../shapes';
import { begin, frameOf, turn, walkTo } from '../table';
import { leave, type ThingDef } from '../things';
import { heroX, heroY, midX, midY } from '../turns';

const free = (a: Actor): boolean => a.state === 'idle' || a.state === 'notice';
const drops = (g: Game, x: number, y: number, n: number, color = '#8cd0d8'): void => { for (let i = 0; i < n; i++) g.pop(x + ((i * 7) % 13) - 6, y - ((i * 5) % 8), '~puff', color); };

/** On a strip one tile wide, with nothing to stand on at either side? */
function narrow(a: Actor, g: Game): boolean {
  const walks = (dx: number, dy: number): boolean => { const k = g.terrainAtPx(midX(a) + dx * TILE, midY(a) + dy * TILE); return k === TERRAIN.floor || k === TERRAIN.shallow || k === TERRAIN.ice; };
  return (!walks(0, -1) && !walks(0, 1)) || (!walks(-1, 0) && !walks(1, 0));
}
const WET: ReadonlySet<number> = new Set([TERRAIN.shallow, TERRAIN.deep, TERRAIN.current]);
/** How far the light of the jelly reaches over water. */
const SHINE = 40;
/** The water round (x, y), as lanes: one for each unbroken row of tiles. */
function waters(g: Game, x: number, y: number): Shape[] {
  const out: Shape[] = [];
  const y0 = Math.floor((y - SHINE + 8) / TILE);
  const x0 = Math.floor((x - SHINE + 8) / TILE);
  for (let r = y0; r <= y0 + 5 && out.length < 6; r++) {
    let from = -1;
    for (let c = x0; c <= x0 + 6; c++) {
      const [px, py] = [c * TILE + 8, r * TILE + 8];
      const wet = Math.hypot(px - x, py - y) <= SHINE && WET.has(g.terrainAtPx(px, py));
      if (wet && from < 0) from = c;
      if (!wet && from >= 0) {
        out.push(lane(from * TILE, py, 1, 0, (c - from) * TILE, TILE));
        from = -1;
      }
    }
  }
  // (Dry all round: only the drops that fall from it.)
  return out.length > 0 ? out : [disc(x, y, 10)];
}
/** Is there water under him? */
const heWades = (g: Game): boolean => g.p.swim || WET.has(g.terrainAtPx(heroX(g), heroY(g)));

/** Blows the jar bears. */
const JAR = 3;
/** Out of its jar: quick, bare, and in search of another one. */
function strip(a: Actor, g: Game, broken: boolean): void {
  if (a.d.naked === true) return;
  a.d.naked = true;
  a.d.form = 'bare';
  a.d.swift = 1.7;
  a.d.no_jar = g.time + 2.5;
  special(a, 'out', 0.5);
  if (broken) {
    g.sfx.push('foe_d02_tidecrawler_crack');
    leave(g, 'jar_shards', midX(a), a.y + a.h - 3);
    for (let i = 0; i < 8; i++) g.pop(midX(a), midY(a), '~puff', '#f0ece0');
  }
}
export const CAST: Record<string, FoeCode> = {
  d02_puddle: {
    always(a, g) {
      // While it runs under him it can be followed: drops jump up along its way.
      if (a.state !== 'strike' || a.d.mv !== 'flow' || a.d.st !== 1 || a.t % 0.08 >= 0.0167) return;
      const k = Math.min(1, a.t / 0.6);
      drops(g, midX(a) + (D(a, 'tx') - midX(a)) * k, midY(a) + 4 + (D(a, 'ty') - midY(a)) * k, 2);
    },
    pose(a) {
      if (a.state === 'windup' && a.d.mv === 'rise' && a.t > D(a, 'tell') * 0.62) return 'up';
      return a.state === 'special' && a.d.sp === 'slip' ? 'walk' : undefined;
    },
    // Under a blow it lies down flat and runs through between his feet.
    answer(a, g, hit) {
      if (hit.spell || !free(a) || a.frozen > 0 || a.stun > 0) return false;
      if (hit.kind === 'ranged' || g.time < D(a, 'slipAt')) return false;
      const to = target(a, g);
      const at = landing(a, g, aimX(a, g) + to.ux * 20, aimY(a, g) + to.uy * 20, 'ground');
      if (Math.hypot(at.x - midX(a), at.y - midY(a)) < 24) return false;
      special(a, 'slip', 0.32, 'walk');
      Object.assign(a.d, { sx: midX(a), sy: midY(a), ex: at.x, ey: at.y, under: true, slipAt: g.time + 3.2, cool: 0.5 });
      turn(a, to.ux, to.uy);
      g.sfx.push('foe_d02_puddle_hit');
      return true;
    },
    states: {
      slip(a, g) {
        const k = Math.min(1, a.t / 0.32);
        a.x = D(a, 'sx') + (D(a, 'ex') - D(a, 'sx')) * k - a.w / 2;
        a.y = D(a, 'sy') + (D(a, 'ey') - D(a, 'sy')) * k - a.h / 2;
        if (k < 1) return false;
        a.d.under = false;
        const to = target(a, g);
        turn(a, to.ux, to.uy);
        return true;
      },
    },
    spells: {
      // A slab now, and one blow breaks it.
      frost(a) {
        a.hp = Math.min(a.hp, 1);
        a.frame = frameOf(a.def!, 'ice', a.facing);
        return false;
      },
      // The shock runs on over the wet floor.
      lightning(a, g) {
        drops(g, midX(a), midY(a), 6, '#fff6a0');
        for (const o of friends(a, g, 30)) if (o.d.hid !== true) {
          g.damage(o, 2);
          o.stun = Math.max(o.stun, 0.8);
        }
        return false;
      },
    },
  },

  d02_tidecrawler: {
    init(a) { a.d.jar = JAR; },
    // Where there is no room for its arms beside it, it only rolls.
    when: { arm: (a, g) => a.d.naked === true || !narrow(a, g), ink: (a, g) => !narrow(a, g) },
    always(a) {
      // Its jar has gone over: it is dizzy, half out of the mouth.
      if (a.d.naked !== true && a.state === 'rest' && a.d.mv === 'roll') a.d.after = 'dizzy';
    },
    answer(a, g, hit) {
      if (hit.spell || a.d.naked === true || a.frozen > 0 || a.stun > 0) return false;
      const inside = a.state === 'special' && a.d.sp === 'shut';
      if (!inside && a.state !== 'idle' && a.state !== 'notice') return false;
      if (a.inv > 0) return true;
      a.inv = 0.12;
      a.d.jar = D(a, 'jar') - Math.max(1, hit.dmg);
      if (D(a, 'jar') <= 0) strip(a, g, true);
      else {
        g.sfx.push('foe_d02_tidecrawler_hit');
        a.flash = 0.08;
        special(a, 'shut', 1, 'hidden');
      }
      return true;
    },
    // Behind a cloud of ink.
    dies(a, g) {
      for (let i = 0; i < 10; i++) g.pop(midX(a) + (i % 5) * 4 - 8, midY(a) - (i % 3) * 3, '~puff', i % 2 ? '#2f2a50' : '#1f1a34');
      return false;
    },
    states: { out: (a) => a.t >= D(a, 'spT') },
    idle(a, g, dt) {
      if (a.d.naked !== true || g.time < D(a, 'no_jar')) return false;
      const jar = g.actors.find((t) => t.type === 'foething' && t.props.thing === 'jar' && !t.remove && t.state === 'lie');
      if (!jar) return false;
      if (Math.hypot(midX(jar) - midX(a), midY(jar) - midY(a)) > 6) {
        walkTo(a, g, dt, midX(jar), midY(jar), a.def!.speed);
        return true;
      }
      jar.remove = true;
      Object.assign(a.d, { naked: false, form: '', swift: 0, jar: JAR });
      g.sfx.push('foe_d02_tidecrawler_hit');
      go(a, 'idle');
      return true;
    },
    spells: {
      // The water in the jar freezes, and splits it.
      frost(a, g) {
        strip(a, g, true);
        return false;
      },
      // The jar comes; the octopus stays.
      telekinesis(a, g) {
        if (a.d.naked === true) return false;
        strip(a, g, false);
        const d = Math.hypot(heroX(g) - midX(a), heroY(g) - midY(a)) || 1;
        const n = Math.max(14, d - 14);
        const jar = leave(g, 'jar', midX(a), midY(a));
        jar.state = 'roll';
        Object.assign(jar.d, { vx: ((heroX(g) - midX(a)) / d) * 160, vy: ((heroY(g) - midY(a)) / d) * 160, left: n, mine: true, not: a.id });
        a.kx = a.ky = 0;
        return true;
      },
    },
  },

  d02_snapjaw: {
    when: { jet: (a, g) => D(a, 'cork') < g.time },
    // (At the bank its bite is short, but the mouth stands open for a moment all the same.)
    moves: {
      gulp(a, g, m, dt) {
        if (a.d.bit !== true) a.d.bit = PARTS.dash!.run(a, g, m, dt);
        if (a.d.bit !== true || a.t < 0.3) return false;
        a.d.bit = false;
        return true;
      },
    },
    // Shot at, it is gone, and comes up where it was.
    answer(a, g, hit) {
      if (hit.kind !== 'ranged' || !free(a) || a.frozen > 0 || a.stun > 0 || g.time < D(a, 'sinkAt')) return false;
      special(a, 'sink', 1, 'fin');
      a.d.under = true;
      a.d.sinkAt = g.time + 3.5;
      drops(g, midX(a), midY(a), 5, '#e8fbff');
      return true;
    },
    states: {
      sink(a) {
        if (a.t < D(a, 'spT')) return false;
        a.d.under = false;
        return true;
      },
    },
    pose(a, g) {
      if (D(a, 'cork') > g.time && (a.state === 'idle' || a.state === 'notice') && a.flash <= 0) return 'ice';
      return undefined;
    },
    // The water it spits: from its lips to the end of the lane.
    pieces(a) {
      if (a.state !== 'strike' || a.d.mv !== 'jet') return [];
      const far = Math.min(46, D(a, 'len') + a.w / 2 + 4);
      return [{ q: Math.floor(a.t * 14) % 2 ? 'jet' : 'jet2', x: midX(a) + D(a, 'ax') * (far - 15), y: a.y + a.h + 4 }];
    },
    spells: {
      // What it was about to spit stands in its mouth as a bar of ice.
      frost(a, g) {
        a.d.cork = g.time + 8;
        a.frame = frameOf(a.def!, 'ice', a.facing);
        return false;
      },
    },
  },

  d02_spitter: {
    when: { spines: (a, g) => D(a, 'baldT') < g.time, bristle: (a, g) => D(a, 'baldT') < g.time },
    pose(a, g) {
      if (a.d.slT !== undefined && D(a, 'slT') > 0) return 'rolled';
      if (a.stun > 0) return 'rolled';
      if (a.state === 'windup' && a.d.mv === 'spines') {
        const [x, y] = [D(a, 'ax'), D(a, 'ay')];
        return Math.abs(x) >= Math.abs(y) ? (x < 0 ? 'wind' : 'wind_r') : y < 0 ? 'wind_u' : 'wind_d';
      }
      if (a.state === 'strike' && a.d.mv === 'spines') return 'bald2';
      if (a.flash > 0 || (a.state !== 'idle' && a.state !== 'notice' && a.d.after !== 'bald' && a.d.mv !== 'spines')) return undefined;
      if (D(a, 'baldT') > g.time || (a.state === 'rest' && a.d.mv === 'spines')) return Math.floor(g.time * 5) % 2 ? 'bald2' : 'bald';
      // It combs itself all the time.
      return a.state === 'idle' ? ['rest', 'wave', 'rest', 'wave2'][Math.floor(g.time * 2.4 + a.homeX * 0.1) % 4]! : undefined;
    },
    answer(a, g, hit) {
      if (hit.spell || a.stun > 0) return false;
      if (a.d.brittle === true) {
        // Glass: the whole coat of them breaks at once.
        Object.assign(a.d, { brittle: false, baldT: g.time + 5 });
        a.frozen = 0;
        g.sfx.push('foe_d02_spitter_crack');
        for (let i = 0; i < 12; i++) g.pop(midX(a) + Math.cos(i * 0.52) * 11, midY(a) + Math.sin(i * 0.52) * 9, 'spark', i % 2 ? '#f0e8f0' : '#bfe9ee');
        go(a, 'idle');
        return false;
      }
      // Struck with its needles on, it lays them down flat: a step back now.
      if (hit.kind === 'melee' && a.frozen <= 0 && free(a) && D(a, 'baldT') < g.time && g.time > D(a, 'at_bristle')) begin(a, g, 'bristle');
      return false;
    },
    spells: {
      frost(a) { a.d.brittle = true; return false; },
      // Off its stone: a ball of needles that rolls into the others.
      telekinesis(a, g) {
        const to = target(a, g);
        const s = to.dist < 30 ? -1 : 1;
        const far = s < 0 ? 56 : Math.max(8, to.dist - 20);
        Object.assign(a.d, { slx: to.ux * s, sly: to.uy * s, slT: Math.min(0.45, far / 140) });
        go(a, 'idle');
        a.stun = Math.max(a.stun, 1.8);
        return true;
      },
    },
  },

  d02_shellback: {
    // Dry, it has nothing to spill.
    when: { spill: (a, g) => D(a, 'bare') < g.time },
    always(a, g) {
      a.d.swift = D(a, 'bare') > g.time ? 1.5 : 1;
      if (a.state === 'idle' && a.d.saw !== true && g.time % 2.4 < 0.0167) g.pop(midX(a) + 8, a.y + a.h, '~puff', '#e3ffff');
    },
    // The wave: out of the basin and along the lane.
    pieces(a) {
      if (a.state !== 'strike' || a.d.mv !== 'spill') return [];
      const k = Math.min(1, a.t / 0.3);
      return [{ q: Math.floor(a.t * 12) % 2 ? 'wave' : 'wave2', x: midX(a) + D(a, 'ax') * (16 + 16 * k), y: a.y + a.h + 1, over: true }];
    },
    pose: (a, g) => (D(a, 'ajar') > g.time && (a.state === 'idle' || a.stun > 0) ? 'tilt' : undefined),
    spells: {
      // The curtain stands still, and falls to pieces.
      frost(a, g) {
        for (let i = 0; i < 12; i++) g.pop(midX(a) + (i % 2 ? 11 : -11), a.y + a.h - 2 - i * 1.6, 'spark', i % 3 ? '#e3ffff' : '#75b8cd');
        g.sfx.push('foe_d02_shellback_crack');
        return false;
      },
      // The wind blows the curtain to one side: for a moment nothing stands before it.
      gale(a, g) {
        a.d.ajar = g.time + 1.3;
        drops(g, midX(a), midY(a), 8, '#e3ffff');
        return true;
      },
    },
  },

  d02_jelly: {
    when: { blinks: (a, g) => heWades(g) && waters(g, midX(a), midY(a))[0]!.k === 'lane' },
    shapes: { blinks: (a, g) => waters(g, midX(a), midY(a)) },
    now: { blinks: (a, g) => (a.t < 0.8 ? waters(g, midX(a), midY(a)) : []) },
    moves: {
      blinks(a, g, m) {
        if (a.d.st === 0) {
          a.d.st = 1;
          fresh(a.d);
          g.sfx.push('crackle');
        }
        strikeIn(a, g, m, waters(g, midX(a), midY(a)), a.d);
        return a.t >= (m.time ?? 0.8);
      },
    },
    // It weighs nothing: a blow sends it off like a balloon.
    answer(a, g, hit) {
      if (hit.spell || hit.kind === 'ranged' || a.frozen > 0 || a.stun > 0 || (!free(a) && a.state !== 'rest') || g.time < D(a, 'floatAt')) return false;
      const d = Math.hypot(hit.kx, hit.ky) || 1;
      special(a, 'float', 0.7);
      Object.assign(a.d, { hx: hit.kx / d, hy: hit.ky / d, floatAt: g.time + 1.6 });
      return false;
    },
    states: {
      float(a, g, dt) {
        const k = Math.min(1, a.t / 0.7);
        a.kx = a.ky = 0;
        g.move(a, D(a, 'hx') * 92 * (1 - k) * dt, D(a, 'hy') * 92 * (1 - k) * dt, 'fly', a);
        a.d.z = Math.sin(k * Math.PI) * 9;
        if (k < 1) return false;
        a.d.z = 0;
        return true;
      },
    },
    pose: (a, g) => (D(a, 'fellT') > g.time && (a.stun > 0 || a.state === 'idle') ? 'fall' : undefined),
    spells: {
      // Its candles go out and it drops like a stone.
      frost(a, g) {
        Object.assign(a.d, { soft: g.time + 3.6, fellT: g.time + 3.6, z: 0 });
        a.frame = frameOf(a.def!, 'fall', a.facing);
        g.sfx.push('stuck');
        return false;
      },
    },
  },
};
export const THINGS: Record<string, ThingDef> = {
  ink: { w: 30, h: 18, life: 2, flat: true, lie: { r: 16, slow: 0.4 }, fps: 1.5 },
  jar: { w: 12, h: 8, life: 9, struck: 'kick', back: 2, fps: 6, sfx: 'stuck' },
  jar_shards: { w: 12, h: 6, life: 3 },
  wet_patch: { w: 20, h: 8, life: 2.4, flat: true },
  needles: { w: 24, h: 14, life: 1.6, flat: true },
  basin: { w: 20, h: 8, life: 2.4, fps: 6, goes: 'rock' },
  candles: { w: 22, h: 8, life: 2.4 },
  fish_stone: { w: 24, h: 10, life: 1.6 },
};
