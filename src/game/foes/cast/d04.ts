// Whispering Tower: what the wind has torn loose, and what has learned to live in it.
import { FACE, type Game } from '../../game';
import type { Actor } from '../../types';
import { flee, special } from '../answers';
import type { FoeCode, Piece } from '../cast';
import { aimX, aimY, D, blow, friends, PARTS, target } from '../parts';
import { disc, reach, ring, touch, type Shape } from '../shapes';
import { turn, walkTo } from '../table';
import type { ThingDef } from '../things';
import { heroX, heroY, midX, midY } from '../turns';

const free = (a: Actor): boolean => a.state === 'idle' || a.state === 'notice';
const flap = (a: Actor, g: Game, fps: number, ...p: string[]): string => p[Math.floor(g.time * fps + a.homeX * 0.13) % p.length]!;

/** The circle a kite flies: through itself and through the spot at which it aims. */
function circle(a: Actor): { x: number; y: number; r: number } {
  if (a.state === 'strike') return { x: D(a, 'cx'), y: D(a, 'cy'), r: D(a, 'cr') };
  const dx = D(a, 'tx') - midX(a);
  const dy = D(a, 'ty') - midY(a);
  const d = Math.hypot(dx, dy) || 1;
  const r = Math.max(16, Math.min(44, d / 2));
  return { x: midX(a) + (dx / d) * r, y: midY(a) + (dy / d) * r, r };
}

export const CAST: Record<string, FoeCode> = {
  d04_gust_mite: {
    when: { along: (a, g) => D(a, 'blownT') > g.time },
    shapes: { loop: (a) => { const c = circle(a); return [ring(c.x, c.y, c.r - 6, c.r + 6)]; } },
    tell: {
      // The cock has crowed: it goes the way his arrow points, wherever he stands.
      along(a, g) {
        if (a.t > 0.02 || D(a, 'blownT') <= g.time) return;
        Object.assign(a.d, { lock: true, ax: D(a, 'bx'), ay: D(a, 'by'), len: reach(a, g, D(a, 'bx'), D(a, 'by'), 130, 'fly') });
      },
    },
    moves: {
      // Once round, through where he stood, and back to where it hung. In the middle of the loop he is safe.
      loop(a, g, m, dt) {
        if (a.d.st === 0) {
          const c = circle({ ...a, state: 'windup' } as Actor);
          Object.assign(a.d, { st: 1, cx: c.x, cy: c.y, cr: c.r, from: Math.atan2(midY(a) - c.y, midX(a) - c.x), got: false, gotEcho: false });
        }
        const r = D(a, 'cr');
        const k = Math.min(1, (a.t * (m.speed ?? 150)) / (r * Math.PI * 2));
        const t = D(a, 'from') + D(a, 'side') * k * Math.PI * 2;
        const x = D(a, 'cx') + Math.cos(t) * r - midX(a);
        const y = D(a, 'cy') + Math.sin(t) * r - midY(a);
        const n = Math.hypot(x, y) || 1;
        const v = Math.min(n, 230 * dt);
        g.move(a, (x / n) * v, (y / n) * v, 'fly', a);
        a.d.z = Math.sin(k * Math.PI * 2) ** 2 * 3;
        blow(a, g, m, touch(a), () => ({ x: x / n, y: y / n }), a.d);
        if (k < 1) return false;
        a.d.z = 0;
        return true;
      },
    },
    // Too high for the wand while it hangs there; but the string trails over the floor. A blow on that pulls it down.
    answer(a, g, hit) {
      if (hit.spell || !free(a) || g.time < D(a, 'no_pull') || a.frozen > 0 || a.stun > 0) return false;
      a.d.no_pull = g.time + 5;
      special(a, 'caught', 1.6, 'caught');
      g.sfx.push('stuck');
      for (let i = 0; i < 4; i++) g.pop(midX(a), a.y + a.h, '~puff', '#e8e4d8');
      return true;
    },
    states: {
      // He has its string in his hand: it comes along behind him, like any kite, and does nobody any harm.
      leash(a, g, dt) {
        const to = { x: heroX(g) - midX(a), y: heroY(g) - midY(a) };
        const d = Math.hypot(to.x, to.y) || 1;
        const v = Math.min(130, Math.max(0, d - 26) * 6);
        g.move(a, (to.x / d) * v * dt, (to.y / d) * v * dt, 'fly', a);
        a.d.z = 7 + Math.sin(a.t * 6) * 2;
        turn(a, to.x, to.y);
        return a.t >= D(a, 'spT');
      },
    },
    soft: (a) => a.state === 'special' && a.d.sp === 'leash',
    spells: {
      // From near it is thrown like all that is light; from afar he gets hold of the string.
      telekinesis(a, g) {
        if (Math.hypot(g.blow?.kx ?? 0, g.blow?.ky ?? 0) >= 200) return false;
        special(a, 'leash', 4, 'fly0');
        return true;
      },
    },
    // (Bow after bow, from his hand up to it.)
    pieces(a, g): Piece[] {
      if (a.state !== 'special' || a.d.sp !== 'leash') return [];
      const [x, y] = [heroX(g), heroY(g)];
      const [u, v] = [midX(a), a.y + a.h - D(a, 'z') - 2];
      const n = Math.max(2, Math.round(Math.hypot(u - x, v - y) / 8));
      return Array.from({ length: n }, (_, i) => ({ q: i % 2 ? 'knot' : 'knot2', x: x + ((u - x) * (i + 0.5)) / n, y: y + ((v - y) * (i + 0.5)) / n + Math.sin(((i + 0.5) / n) * Math.PI) * 3 }));
    },
    pose(a, g) {
      if (a.state === 'special' && a.d.sp === 'leash' && a.flash <= 0) return flap(a, g, 5, 'fly0', 'fly1');
      if (a.stun > 0 && a.state !== 'windup') return 'caught';
      if (a.state === 'strike' && a.d.mv === 'loop') return Math.sin(a.t * 9) > -0.2 ? 'loop' : 'fly1';
      if (a.state === 'idle' && a.d.saw === true && a.flash <= 0) return flap(a, g, 4, 'rest', 'fly0', 'rest', 'fly1');
      return undefined;
    },
  },

  d04_rime_crawler: {
    // It turns slowly, in two clicks; until then its arrow points the old way.
    when: { point: (a, g) => D(a, 'hinge') < g.time || pointsAt(a, g) },
    tell: {
      point(a, g) {
        if (D(a, 'hinge') > g.time && a.t < 0.02) a.d.lock = true;
      },
    },
    moves: {
      crow(a, g, m, dt) {
        if (a.d.st === 0) {
          const f = FACE[a.facing];
          for (const o of friends(a, g, m.r ?? 140)) if (o.d.asleep !== true) Object.assign(o.d, { saw: true, met: true, blownT: g.time + 3, bx: f.x, by: f.y, cool: Math.min(D(o, 'cool'), 0.2) });
        }
        return PARTS.friend!.run(a, g, m, dt);
      },
    },
    // What he strikes on its arrow only rings; it means to go exactly there.
    answer(a, g, hit) {
      if (hit.spell || a.state !== 'windup' || a.d.mv !== 'point') return false;
      const dx = heroX(g) - midX(a);
      const dy = heroY(g) - midY(a);
      if ((dx * D(a, 'ax') + dy * D(a, 'ay')) / (Math.hypot(dx, dy) || 1) < 0.75) return false;
      g.sfx.push('clang');
      g.play('fx:clank', midX(a) + D(a, 'ax') * 8, midY(a) + D(a, 'ay') * 8, 0.25);
      return true;
    },
    states: { reel: (a) => { if (a.t < 1.4) return false; a.stun = Math.max(a.stun, 1.4); return true; } },
    spells: {
      // Round and round, and then it does not know where the wind is.
      gale(a) { special(a, 'reel', 1.4, 'spin'); return true; },
      frost(a, g) { a.d.hinge = g.time + 8; return false; },
      // Everything that flashes goes into the highest iron in the room.
      lightning(a) { a.stun = Math.max(a.stun, 2); return false; },
    },
    pose(a, g) {
      if (a.state === 'special' && a.d.sp === 'reel') return flap(a, g, 14, 'spin', 'front', 'spin', 'rest');
      if (a.state === 'windup' && a.d.mv === 'point' && a.t < 0.14) return 'spin';
      if (a.stun > 0 || (a.state === 'rest' && a.d.after === 'stunned')) return 'stuck';
      return undefined;
    },
  },

  d04_squall_bat: {
    // They sleep on the wing, one behind the other in a ring.
    always(a, g, dt) {
      if (a.d.asleep !== true) return;
      const t = g.time * 1.1 + a.homeX * 0.4;
      const x = a.homeX + Math.cos(t) * 13 - a.x;
      const y = a.homeY + Math.sin(t) * 8 - a.y;
      g.move(a, x * Math.min(1, dt * 4), y * Math.min(1, dt * 4), 'fly', a);
      turn(a, -Math.sin(t), 0);
    },
    // (He has struck the other one: it comes out of turn.)
    when: { cut: (a, g) => D(a, 'angry') > g.time || D(a, 'cool') < -0.9 },
    answer(a, g) {
      for (const o of friends(a, g, 200)) if (o.props.kind === a.props.kind) Object.assign(o.d, { angry: g.time + 2.5, cool: Math.min(D(o, 'cool'), 0.35), saw: true, met: true });
      return false;
    },
    // It cannot turn while it flies through: whoever strikes it as it comes strikes twice as hard.
    soft: (a) => a.state === 'strike' && a.d.mv === 'pass',
    spells: { gale(a) { a.stun = Math.max(a.stun, 2); a.d.soft = 0; return false; } },
    pose(a, g) {
      if (a.d.asleep === true) return flap(a, g, 2.4, 'rest', 'rest', 'beat');
      if (a.stun > 0 && a.state !== 'windup') return 'fall';
      if (a.flash > 0 && a.state !== 'windup') return 'hurt';
      return a.state === 'idle' || a.state === 'rest' || a.state === 'notice' || a.state === 'special' ? flap(a, g, 7, 'rest', 'beat') : undefined;
    },
  },

  d04_hailer: {
    always(a, g) {
      if (D(a, 'snowT') > g.time) a.d.cool = Math.max(D(a, 'cool'), 0.3);
    },
    shapes: { hail: (a, _g, m) => [disc(midX(a), midY(a), m.r ?? 22)] },
    now: { hail: (a, _g, m): Shape[] => [disc(midX(a), midY(a), m.r ?? 22)] },
    tell: { hail: (a, g, _m, dt) => { if (D(a, 'tell') - a.t > 0.3) walkTo(a, g, dt, aimX(a, g), aimY(a, g), 30); } },
    moves: {
      // It goes after him while it falls, slower than he walks.
      hail(a, g, m, dt) {
        walkTo(a, g, dt, aimX(a, g), aimY(a, g), m.speed ?? 16);
        if (Math.floor(a.t * 9) !== Math.floor((a.t - dt) * 9)) g.pop(midX(a) + (g.rand() - 0.5) * 34, midY(a) + (g.rand() - 0.5) * 24, '~spark', '#bfe8ff');
        return PARTS.area!.run(a, g, m, dt);
      },
    },
    // Struck it falls apart for a moment, and the next blow goes through nothing at all. (Not while it is spent, or full.)
    answer(a, g, hit) {
      if (hit.spell || a.frozen > 0 || a.stun > 0) return false;
      if (D(a, 'thinT') > g.time) {
        for (let i = 0; i < 3; i++) g.pop(midX(a), midY(a) - 6, '~puff', '#c6d2e2');
        return true;
      }
      if (free(a)) {
        a.d.thinT = g.time + 1.1;
        a.d.cool = Math.max(D(a, 'cool'), 1.1);
      }
      return false;
    },
    spells: {
      lightning(a) { special(a, 'full', 0.8, 'full'); return true; },
      frost(a, g) { a.d.snowT = g.time + 8; return false; },
      gale(a, g) { a.d.soft = g.time + 2.5; return false; },
    },
    pose(a, g) {
      if (a.state === 'windup' || a.state === 'strike') return undefined;
      if (a.state === 'special' && a.d.sp === 'full') return flap(a, g, 10, 'full', 'full2');
      if (D(a, 'thinT') > g.time || a.stun > 0) return 'thin';
      if (a.flash > 0) return undefined;
      if (D(a, 'snowT') > g.time) return 'snow';
      return a.d.saw === true && a.state === 'idle' ? flap(a, g, 2.5, 'rest', 'drift') : undefined;
    },
  },

  d04_storm_husk: {
    always(a, g) { a.d.shirt = D(a, 'bare') > g.time; },
    // In its shirt it is ashamed, and runs; now and then it stumbles.
    idle(a, g) {
      if (a.d.shirt !== true) return false;
      flee(a, Math.max(0.4, D(a, 'bare') - g.time));
      return true;
    },
    moves: {
      // One sees the end of the sail fly out, all along the lane.
      rope(a, g, m, dt) {
        if (a.d.st === 0) for (let i = 1; i < 9; i++) g.pop(midX(a) + D(a, 'ax') * i * 7, midY(a) + D(a, 'ay') * i * 7 + (i % 2 ? 2 : -1), '~puff', i % 2 ? '#74bf92' : '#d9e2cf');
        return PARTS.area!.run(a, g, m, dt);
      },
    },
    states: {
      unwind: (a) => a.t >= 1,
      // The end of the rope smokes: first of all it stamps on that.
      stamp: (a) => a.t >= 1.5,
    },
    spells: {
      gale(a) {
        // (The stun of the coat coming off is this very spin.)
        a.stun = 0;
        a.flash = 0;
        special(a, 'unwind', 1, 'twirl');
        return true;
      },
      flame(a, g) {
        if (free(a) && a.d.shirt !== true) special(a, 'stamp', 1.5, 'stamp');
        for (let i = 0; i < 4; i++) g.pop(midX(a) - 5, a.y + a.h - 3, '~puff', '#8f8790');
        return false;
      },
    },
    pose(a, g) {
      if (a.state === 'special' && a.d.sp === 'unwind') return flap(a, g, 12, 'twirl', 'twirl2');
      if (a.state === 'special' && a.d.sp === 'stamp') return flap(a, g, 9, 'stamp', 'rest');
      return undefined;
    },
  },

  d04_echo_eye: {
    // (The crystal of the riddle hangs above the picture of whoever stands at the glass.)
    afar: true,
    // It calls as evenly as an echo: no rest but the 1.6 s after each.
    always(a) { a.d.cool = Math.min(D(a, 'cool'), 0); },
    pose(a, g) {
      if (a.frozen > 0) return 'ice';
      if (a.state !== 'idle' || a.flash > 0) return undefined;
      return target(a, g).dist < 240 && g.p.moving ? 'listen' : undefined;
    },
  },
};
/** Does the arrow of the cock already point along its line to him? */
function pointsAt(a: Actor, g: Game): boolean {
  const to = target(a, g);
  const f = FACE[a.facing];
  return to.ux * f.x + to.uy * f.y > 0.9;
}

/** Falls slowly, to and fro, like a leaf. */
const sinks = (from: number, wide: number): ThingDef['update'] => (t, _g, dt) => {
  t.d.z = Math.max(0, from - t.t * 13);
  if (Number(t.d.z) > 0) t.x += Math.cos(t.t * 5) * wide * dt;
};

export const THINGS: Record<string, ThingDef> = {
  fallen_kite: { w: 24, h: 12, life: 2.6, update: sinks(14, 26) },
  swift_feathers: { w: 18, h: 10, life: 2.2, fps: 3, update: sinks(18, 14) },
  broken_horn: { w: 28, h: 14, life: 3 },
  vane_arrow: { w: 24, h: 8, life: 2.2, fps: 6 },
  small_rainbow: { w: 26, h: 14, life: 2, flat: true },
  fallen_sail: { w: 28, h: 12, life: 2.4, flat: true },
};
