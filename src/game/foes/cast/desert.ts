// The desert: the big cousin of the Hay Roller, a snake with a house of clay, five beads of glass, and a hole with jaws.
import type { Game } from '../../game';
import type { Actor } from '../../types';
import { flee, special } from '../answers';
import type { FoeCode, Piece } from '../cast';
import { D, PARTS, target } from '../parts';
import { reach } from '../shapes';
import { leave, type ThingDef } from '../things';
import { midX, midY } from '../turns';
import { free, OFF, puffs, roller } from './south';
import { begin } from '../table';

const CLAY = '#c8743e';
function shatter(a: Actor, g: Game): void {
  if (a.d.naked === true) return;
  Object.assign(a.d, { naked: true, form: 'broken' });
  leave(g, 'shards', midX(a), a.y + a.h - 3);
  puffs(a, g, CLAY, 8);
  g.sfx.push('crumble');
}
/** How far its head is out along the ground. */
const out = (a: Actor): number => {
  if (a.d.mv !== 'strike' || a.d.naked === true) return 0;
  const far = Math.min(38, D(a, 'len') + 6);
  if (a.state === 'strike') return far * Math.min(1, a.t / 0.08);
  return a.state === 'rest' ? far * Math.max(0, Math.min(1, (0.85 - a.t) / 0.25)) : 0;
};

/** Places of the five beads about the first: while they stand about, and at the end of a run. */
const SPOTS: readonly (readonly [number, number])[] = [[-11, -4], [10, -6], [-7, 6], [12, 4]];
const beads = (a: Actor): number => Math.max(1, Math.min(5, Math.ceil((a.hp / a.maxHp) * 5)));

// The Hay Roller kicks its ball at him; this one is first of all a rider. It kicks once he has seen that, or if he is too near.
const base = roller('sand_ball', '#e0c48a', 'dune_off');
const scarab: FoeCode = {
  ...base,
  when: { ...base.when, kick: (a, g) => a.d.ball === true && (a.d.rode === true || target(a, g).dist < 30) },
  moves: { ...base.moves, ride(a, g, m, dt) { a.d.rode = true; return base.moves!.ride!(a, g, m, dt); } },
};

export const CAST: Record<string, FoeCode> = {
  sand_skitter: scarab,

  jar_cobra: {
    init(a) { Object.assign(a.d, { naked: false, form: '', knocks: 0 }); },
    when: { strike: (a) => a.d.naked !== true, spit: (a) => a.d.naked !== true, lash: (a) => a.d.naked === true },
    always(a) {
      // House and all: it hops.
      if (a.d.naked !== true && free(a) && a.d.mask !== true) a.d.z = Math.abs(Math.sin((D(a, 'gone') / 7) * Math.PI)) * 3;
    },
    answer(a, g, hit) {
      if (hit.spell || hit.dmg <= 0 || a.d.naked === true || !free(a)) return false;
      // Its head is in: what rings is the jar.
      a.d.knocks = D(a, 'knocks') + 1;
      g.sfx.push('clang');
      puffs(a, g, CLAY, 3);
      if (D(a, 'knocks') >= 2) {
        shatter(a, g);
        flee(a, 1.6);
      } else a.d.cool = Math.min(D(a, 'cool'), 0.25);
      return true;
    },
    spells: {
      telekinesis(a, g) {
        if (a.d.naked === true) return false;
        shatter(a, g);
        flee(a, 1.6);
        return true;
      },
      lightning(a, g) { g.damage(a, 2); return false; },
    },
    pose(a, g) {
      if (a.d.mask === true) return (g.time + a.homeX * 0.1) % 4 < 0.7 ? 'peek' : 'hidden';
      if (a.d.naked !== true && a.state === 'rest' && a.d.mv === 'strike' && a.t < 0.85) return 'attack';
      if (a.d.naked !== true && free(a) && a.flash <= 0 && a.stun <= 0 && D(a, 'z') > 1) return 'hop';
      return undefined;
    },
    pieces(a) {
      const n = out(a);
      if (n < 8) return [];
      const s = D(a, 'ax') < 0 ? -1 : 1;
      const list: Piece[] = [];
      for (let i = 12; i < n - 4; i += 6) list.push({ q: 'neck', x: midX(a) + s * i, y: a.y + a.h + 1, over: true });
      list.push({ q: 'head', x: midX(a) + s * n, y: a.y + a.h + 1, over: true });
      return list;
    },
  },

  glass_tick: {
    always(a, _g, dt) {
      // They draw together, run in a row, or stand about.
      const to = a.d.mask === true ? 1 : a.state === 'windup' ? 0.75 : a.state === 'rest' || a.flash > 0 || (a.state === 'special' && a.d.sp === 'flee') ? 1.7 : 1;
      a.d.wide = D(a, 'wide') + (to - D(a, 'wide')) * Math.min(1, dt * 9);
    },
    when: { pile: (a) => beads(a) >= 3 },
    spells: { lightning(a, g) { g.damage(a, 2); return false; } },
    pose: (a) => (a.d.mask === true ? 'hidden' : a.state === 'windup' && a.d.mv === 'pile' && a.t < D(a, 'tell') * 0.35 ? 'stand' : undefined),
    pieces(a, g) {
      const pose = String(a.d.pose);
      if (pose.startsWith('pile')) return [];
      const list: Piece[] = [];
      const run = a.state === 'strike' && a.d.mv === 'swarm';
      for (let i = 1; i < beads(a); i++) {
        const [u, v] = SPOTS[i - 1]!;
        const w = D(a, 'wide') || 1;
        const t = g.time * 3 + i * 1.7;
        const x = run ? -D(a, 'ax') * i * 7 : u * w + (a.d.mask === true ? 0 : Math.sin(t) * 1.5);
        const y = run ? -D(a, 'ay') * i * 7 + Math.sin(t * 6) : v * w + (a.d.mask === true ? 0 : Math.cos(t * 1.3));
        const q = a.d.mask === true ? 'hidden' : a.state === 'windup' ? (Math.floor(g.time * 9 + i) % 2 ? 'stand' : 'stand2') : a.state === 'idle' && Math.sin(t) < 0 ? 'walk' : 'rest';
        list.push({ q, x: midX(a) + x, y: a.y + a.h + y, over: y > 0 });
      }
      return list;
    },
    dies(a, g) { for (let i = 0; i < 6; i++) g.pop(midX(a) + i * 3 - 8, midY(a), '~spark', '#c8f0ea'); },
  },

  sand_lurker: {
    init(a) { Object.assign(a.d, { form: '', foot: false, blows2: 0 }); },
    when: { funnel: (a) => a.d.foot !== true, jaws: (a) => a.d.foot !== true, nip: (a) => a.d.foot === true },
    idle(a, g, dt) {
      const to = target(a, g);
      if (a.d.foot === true) {
        // Out of its hole it is small, and knows it.
        if (g.time > D(a, 'footT')) { Object.assign(a.d, { foot: false, form: '' }); dig(a, g); return true; }
        flee(a, 1);
        return true;
      }
      // He keeps out of its reach: it comes to him, under the sand.
      a.d.awayT = to.dist > 46 ? D(a, 'awayT') + dt : 0;
      if (D(a, 'awayT') < 2) return true;
      dig(a, g, to.ux, to.uy);
      return true;
    },
    states: {
      ridge(a, g, dt) {
        const down = a.t < 1.25;
        a.d.under = down;
        if (down) {
          g.move(a, D(a, 'hx') * 46 * dt, D(a, 'hy') * 46 * dt, 'ground', a);
          if (a.t % 0.12 < 0.017) g.pop(midX(a) - D(a, 'hx') * 8, a.y + a.h, '~puff', '#e0c48a');
          return false;
        }
        g.sfx.push('emerge');
        puffs(a, g, '#e0c48a');
        a.d.awayT = 0;
        return true;
      },
    },
    moves: {
      funnel(a, g, m, dt) {
        const r = m.r ?? 44;
        for (const o of g.actors) {
          if (o === a || o.remove || o.dead || (o.type !== 'foething' && !(o.type === 'enemy' && o.def?.light && !o.def.flying)) || o.room !== a.room) continue;
          const [dx, dy] = [midX(a) - midX(o), midY(a) - midY(o)];
          const d = Math.hypot(dx, dy);
          if (d < r && d > 10) g.move(o, (dx / d) * 26 * dt, (dy / d) * 26 * dt, 'ground', o);
        }
        const over = PARTS.force!.run(a, g, m, dt);
        // He is where it wants him: no pause between that and the jaws.
        if (over && target(a, g).dist < 24 && a.ent !== null) begin(a, g, 'jaws');
        return over;
      },
    },
    answer(a, _g, hit) {
      if (!hit.spell && hit.dmg > 0 && a.d.foot !== true) a.d.blows2 = D(a, 'blows2') + 1;
      if (D(a, 'blows2') >= 3 && free(a)) dig(a, _g);
      return false;
    },
    spells: {
      // Hard sand: the jaws stand open.
      frost(a) { a.stun = Math.max(a.stun, 4); a.d.soft = 1e9; a.d.iced = true; return true; },
      telekinesis(a, g) {
        Object.assign(a.d, { foot: true, form: 'foot', footT: g.time + 5 });
        puffs(a, g, '#e0c48a', 8);
        return false;
      },
    },
    always(a) { if (a.d.iced === true) Object.assign(a.d, { iced: false, soft: 0 }); },
    pose(a, g) {
      if (a.d.iced === true && a.stun > 0) return 'stuck';
      if (a.d.foot === true && (a.state === 'windup' || a.state === 'strike')) return '=foot_wind';
      if (a.state === 'special' && a.d.sp === 'ridge') return a.t < 1.25 ? (a.t % 0.2 < 0.1 ? '=ridge' : '=ridge2') : 'rest';
      if (a.d.foot === true || a.flash > 0 || a.d.hid === true) return undefined;
      const turn = a.state === 'strike' && a.d.mv === 'funnel' ? 14 : a.state === 'windup' && a.d.mv === 'funnel' ? 8 : a.state === 'idle' ? 3 : 0;
      return turn ? ['rest', 'pit2', 'pit3'][Math.floor(g.time * turn) % 3] : undefined;
    },
  },
};
/** Away under the sand: to the side, or (ux, uy). */
function dig(a: Actor, g: Game, ux?: number, uy?: number): void {
  const to = target(a, g);
  const s = D(a, 'side') || 1;
  let [x, y] = ux === undefined ? [-to.uy * s, to.ux * s] : [ux, uy!];
  if (reach(a, g, x, y, 40, 'ground') < 20) [x, y] = [-x, -y];
  special(a, 'ridge', 1.4);
  Object.assign(a.d, { hx: x, hy: y, blows2: 0 });
  g.sfx.push('emerge');
}

export const THINGS: Record<string, ThingDef> = {
  sand_ball: { w: 14, h: 12, life: 9, struck: 'kick', back: 2, own: true, fps: 9, update: (t) => { if (t.state === 'lie') t.frame = 0; }, meets: (t, _g, foe) => { if (t.d.by === foe.id) special(foe, 'flip', 2, '=flip'); } },
  dune_off: OFF,
  dune_shell: { w: 16, h: 10, life: 2 },
  shards: { w: 16, h: 6, life: 3 },
  glass_bead: { w: 5, h: 5, life: 1.2, goes: 'roll' },
  jaw_shell: { w: 12, h: 6, life: 2 },
};
