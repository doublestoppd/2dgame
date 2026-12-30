// The Ash: fire that walks, iron that crawls, coals that fly.
import { FACE, type Game } from '../../game';
import type { Actor } from '../../types';
import { special } from '../answers';
import type { FoeCode, Piece } from '../cast';
import { D, friends, PARTS, target } from '../parts';
import { landing } from '../shapes';
import { walkTo } from '../table';
import { fetched, leave, lob, type ThingDef } from '../things';
import { heroX, heroY, midX, midY } from '../turns';
import { lying, puffs } from './south';

const cool = (a: Actor, g: Game): void => {
  if (a.d.cold === true) return;
  Object.assign(a.d, { cold: true, form: 'cold', coldT: g.time + 3.5, struck: 0, swift: 0.6 });
  puffs(a, g, '#7a7078');
  g.sfx.push('freeze');
};

export const CAST: Record<string, FoeCode> = {
  ember_crawler: {
    init(a) { Object.assign(a.d, { cold: false, form: '', struck: 0 }); },
    when: { run: (a) => a.d.cold !== true, bellows: (a, g) => a.d.cold === true || friends(a, g, 90).length > 0 || target(a, g).dist < 30 },
    idle(a, g) {
      // Its own bellows bring the fire back.
      if (a.d.cold !== true || g.time < D(a, 'coldT')) return false;
      special(a, 'stoke', 0.8);
      return true;
    },
    states: {
      stoke(a, g) {
        if (a.t < 0.8) return false;
        Object.assign(a.d, { cold: false, form: '', struck: 0, swift: 1 });
        for (let i = 0; i < 6; i++) g.pop(a.x + i * 3, a.y, '~flame', '#f1a64e');
        g.sfx.push('ignite');
        return true;
      },
    },
    moves: {
      run(a, g, m, dt) {
        const over = PARTS.dash!.run(a, g, m, dt);
        if (D(a, 'fanT') > g.time) for (const t of g.actors) if (t.type === 'foething' && t.props.thing === 'ember_trail' && t.t < 0.05) t.d.life = 2.4;
        return over;
      },
    },
    answer(a, g, hit) {
      if (!hit.spell && hit.dmg > 0) {
        a.d.struck = D(a, 'struck') + 1;
        if (D(a, 'struck') >= 3) cool(a, g);
      }
      return false;
    },
    spells: {
      frost(a, g) { cool(a, g); a.d.soft = g.time + 3; return false; },
      // The wrong idea.
      gale(a, g) { a.d.fanT = g.time + 6; for (let i = 0; i < 5; i++) g.pop(a.x + i * 4, a.y - 2, '~flame', '#ffd68a'); return false; },
    },
    pose(a) {
      if (a.state === 'special' && a.d.sp === 'stoke') return a.t % 0.3 < 0.15 ? '=wind' : '=wind2';
      if (a.d.cold === true && a.d.mv === 'bellows' && (a.state === 'windup' || a.state === 'strike')) return a.state === 'strike' ? '=blow' : a.t % 0.2 < 0.1 ? '=wind' : '=wind2';
      return undefined;
    },
  },

  crucible_snail: {
    when: { pour: (a) => a.d.set !== true, splash: (a) => a.d.set !== true },
    states: {
      set(a) { a.d.set = a.t < 5; return a.t >= 5; },
      spin(a, g) {
        // Round goes the pot, and what is in it goes the other way.
        if (a.t % 0.2 < 0.017) { a.d.side = -(D(a, 'side') || 1); g.pop(midX(a) + D(a, 'side') * 12, midY(a), '~flame', '#f1a64e'); }
        return a.t >= 1.4;
      },
    },
    spells: {
      frost(a, g) {
        special(a, 'set', 5, 'cold');
        a.d.set = true;
        a.d.soft = g.time + 5;
        g.sfx.push('freeze');
        return true;
      },
      gale(a) { special(a, 'spin', 1.4, 'splash'); return true; },
    },
    dies(a, g) { leave(g, 'iron_drop', midX(a) - D(a, 'side') * 6, a.y + a.h, 1).d.mine = true; },
  },

  cinder_imp: {
    init(a) { Object.assign(a.d, { coals: 3, empty: false, form: '' }); },
    always(a) { a.d.empty = D(a, 'coals') <= 0; },
    when: { throws: (a) => D(a, 'coals') >= 3 || a.ent === null },
    moves: {
      throws(a, g, m) {
        const i = D(a, 'st');
        if (i < 3 && a.t >= i * 0.36) {
          a.d.st = i + 1;
          a.d.coals = 2 - i;
          const to = target(a, g);
          const s = landing(a, g, to.x, to.y, 'fly');
          Object.assign(lob(g, 'glow_coal', midX(a), a.y - 8, s.x, s.y, 0.62, 22).d, { dmg: m.dmg, r: m.r ?? 11, by: a.id });
          g.sfx.push('swing');
        }
        return a.t >= 1.1;
      },
    },
    idle(a, g, dt) {
      if (D(a, 'coals') >= 3) return false;
      if (a.d.sulk === true) { a.d.sulk = false; special(a, 'sulk', 2, 'sulk'); return true; }
      // It wants them back, whoever stands beside them.
      const t = lying(g, 'glow_coal', a, 150);
      a.d.lackT = t ? 0 : D(a, 'lackT') + dt;
      if (t) {
        walkTo(a, g, dt, midX(t), midY(t), a.def!.speed * 1.7);
        if (Math.hypot(midX(t) - midX(a), midY(t) - midY(a)) > 11) return true;
        t.remove = true;
        a.d.coals = D(a, 'coals') + 1;
        special(a, 'pick', 0.45, 'pick');
        return true;
      }
      if (D(a, 'lackT') < 1.6) return false;
      a.d.lackT = 0;
      a.d.coals = 3;
      for (let i = 0; i < 4; i++) g.pop(midX(a), a.y - 6, '~flame', '#ffd68a');
      g.sfx.push('ignite');
      return true;
    },
    spells: {
      frost(a, g) { a.d.coals = 0; a.d.sulk = true; for (let i = 0; i < 3; i++) g.pop(midX(a) - 6 + i * 6, a.y - 10, '~puff', '#6d6670'); return false; },
      telekinesis(a, g) {
        if (D(a, 'coals') <= 0) return false;
        a.d.coals = 0;
        const f = FACE[g.p.facing];
        fetched(leave(g, 'glow_coal', heroX(g) + f.x * 14, heroY(g) + f.y * 14));
        return false;
      },
    },
    pose(a, g) {
      if (a.flash > 0 || a.stun > 0) return undefined;
      if (a.state === 'strike' && a.d.mv === 'throws') return Math.floor(a.t / 0.18) % 2 ? 'throw2' : 'throw';
      if (a.state === 'idle' && a.d.empty === true) return Math.floor(g.time * 5) % 2 ? 'empty' : 'empty2';
      if (a.state === 'idle' && D(a, 'coals') >= 3 && Math.floor(g.time * 5 + a.homeX) % 3 === 0) return (g.time + a.homeX) % 5 < 1.2 ? 'oneleg' : 'juggle';
      return undefined;
    },
    pieces(a, g) {
      const n = Math.min(3, D(a, 'coals'));
      const list: Piece[] = [];
      const high = a.state === 'windup' ? 1 + Math.min(1, a.t / 0.3) : 1;
      for (let i = 0; i < n; i++) {
        const t = (((g.time * 1.1 + i / 3) % 1) + 1) % 1;
        list.push({ q: a.frozen > 0 ? 'coal2' : 'coal', x: midX(a) + Math.cos(t * Math.PI * 2) * 7, y: a.y + a.h - 17 - (Math.sin(t * Math.PI * 2) * 0.5 + 0.5) * 9 * high, over: true });
      }
      return list;
    },
  },
};

const out = (t: Actor, g: Game, spell: string | null): boolean => {
  if (spell !== 'frost') return false;
  t.remove = true;
  g.pop(midX(t), midY(t), '~puff', '#6d6670');
  return true;
};
export const THINGS: Record<string, ThingDef> = {
  glow_coal: { w: 7, h: 7, life: 7, struck: 'kick', back: 2, fps: 6, sfx: 'ignite', hit: out },
  ember_trail: { w: 9, h: 7, life: 1.2, flat: true, fps: 7, lie: { r: 5, dmg: 1 }, hit: out },
  // (It has burnt once, as it was poured. After that it is only tough.)
  hot_iron: { w: 22, h: 12, life: 1.8, flat: true, fps: 3, lie: { r: 9, slow: 0.4 }, hit: out },
  iron_drop: { w: 12, h: 8, life: 1, flat: true, fps: 5, lie: { r: 6, dmg: 1 }, sfx: 'stuck', hit: out },
  newt_crust: { w: 20, h: 6, life: 2 },
  pot: { w: 15, h: 9, life: 2.4, goes: 'rock' },
  mittens: { w: 16, h: 6, life: 2 },
};
