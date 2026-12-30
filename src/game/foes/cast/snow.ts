// The snowfields: a hare that throws, a post that flies, and a tusker on his belly.
import type { Game } from '../../game';
import type { Actor } from '../../types';
import { flee, heLooks, special } from '../answers';
import type { FoeCode } from '../cast';
import { D, friends, PARTS, target } from '../parts';
import { reach } from '../shapes';
import { turn } from '../table';
import { lob, type ThingDef } from '../things';
import { living, midX, midY } from '../turns';
import { free, puffs } from './south';

const SNOW = '#eef4f8';
const pack = (a: Actor, g: Game, n = 2): void => { Object.assign(a.d, { wall: n, form: 'wall' }); puffs(a, g, SNOW); g.sfx.push('stuck'); };
const melt = (a: Actor): void => { Object.assign(a.d, { wall: 0, form: '' }); };

export const CAST: Record<string, FoeCode> = {
  frost_wisp: {
    init(a) { Object.assign(a.d, { wall: 0, form: '', balls: 0, wallAt: 0 }); },
    // Two of them, and nobody there: they pelt each other.
    life(a, g) {
      const o = friends(a, g, 90).find((b) => b.d.saw !== true && b.state === 'idle');
      if (!o) return false;
      const k = Math.floor(g.time / 0.9);
      const mine = k % 2 === (a.id < o.id ? 0 : 1);
      const t = g.time % 0.9;
      turn(a, midX(o) - midX(a), 0);
      a.d.play = mine ? (t < 0.5 ? 'wind' : t < 0.7 ? 'kick' : '') : t > 0.6 ? 'duck' : '';
      if (mine && t >= 0.5 && a.d.threw !== k) {
        a.d.threw = k;
        const b = lob(g, 'snowball', midX(a), midY(a), midX(o) + (k % 4 < 2 ? 9 : -9), midY(o) - 2, 0.5, 14);
        Object.assign(b.d, { dmg: 0, r: 0 });
      }
      return true;
    },
    idle(a, g) {
      if (D(a, 'wall') > 0) {
        // Behind its wall it stays, as long as he is about.
        const to = target(a, g);
        turn(a, to.ux, 0);
        if (to.dist < 125) return true;
        melt(a);
        return false;
      }
      if (a.d.form === 'wet') { a.d.form = ''; a.d.wallAt = g.time + 3; }
      if (g.time < D(a, 'wallAt') || target(a, g).dist < 36 || a.ent === null) return false;
      special(a, 'build', 0.8, 'dig');
      return true;
    },
    states: {
      build(a, g) {
        if (a.t % 0.16 < 0.017) g.pop(midX(a) + D(a, 'side') * 8, a.y + a.h, '~puff', SNOW);
        if (a.t < 0.8) return false;
        pack(a, g);
        return true;
      },
      // Into the snow, and out again some way off.
      tunnel(a, g, dt) {
        const down = a.t > 0.12 && a.t < 0.75;
        a.d.under = a.d.hid = down;
        a.d.show = false;
        if (down) {
          g.move(a, D(a, 'hx') * 56 * dt, D(a, 'hy') * 56 * dt, 'ground', a);
          if (a.t % 0.08 < 0.017) g.pop(midX(a), a.y + a.h - 2, '~puff', SNOW);
        }
        if (a.t < 0.95) return false;
        g.sfx.push('emerge');
        return true;
      },
    },
    when: { big: (a) => D(a, 'balls') >= 3 },
    tell: { big(a) { if (D(a, 'wall') > 0) melt(a); a.d.wallAt = 0; } },
    moves: {
      ball(a, g, m, dt) {
        if (a.d.st === 0) a.d.balls = D(a, 'balls') + 1;
        return PARTS.lob!.run(a, g, m, dt);
      },
      big(a, g, m, dt) {
        if (a.d.st === 0) Object.assign(a.d, { balls: 0, wallAt: g.time + 5 });
        return PARTS.lob!.run(a, g, m, dt);
      },
    },
    answer(a, g, hit) {
      if (hit.spell || a.d.form === 'wet') return false;
      if (D(a, 'wall') > 0) {
        a.d.wall = D(a, 'wall') - 1;
        puffs(a, g, SNOW, 8);
        g.sfx.push('stuck');
        if (D(a, 'wall') <= 0) { melt(a); a.d.wallAt = g.time + 6; if (free(a)) a.d.cool = 0.4; }
        return true;
      }
      if (!free(a) || g.time < D(a, 'tunnelAt') || a.ent === null) return false;
      const d = Math.hypot(hit.kx, hit.ky) || 1;
      let [ux, uy] = [hit.kx / d, hit.ky / d];
      if (reach(a, g, ux, uy, 34, 'ground') < 20) [ux, uy] = [-uy, ux];
      a.d.tunnelAt = g.time + 5;
      special(a, 'tunnel', 0.95, 'dig');
      Object.assign(a.d, { hx: ux, hy: uy });
      return true;
    },
    spells: {
      flame(a, g) {
        melt(a);
        for (let i = 0; i < 6; i++) g.pop(midX(a), midY(a), '~puff', '#bfe0ea');
        a.d.form = 'wet';
        special(a, 'sit', 3, 'wet');
        return false;
      },
      // The wrong idea: to a hare that is a present.
      frost(a, g) {
        if (a.d.form === 'wet') return false;
        pack(a, g);
        return true;
      },
    },
    soft: (a) => a.d.form === 'wet',
    pose(a, g) {
      if (a.d.saw !== true && a.d.play && a.state === 'idle' && a.flash <= 0) return friends(a, g, 90).length ? String(a.d.play) : undefined;
      return a.d.form === 'wet' ? '=wet' : undefined;
    },
    dies(a, g) { puffs(a, g, SNOW, 8); },
  },

  post_owl: {
    // Every other one is on its round, with a parcel in its claws.
    init(a) { a.d.parcel = a.ent !== null && Math.floor(a.homeX / 16) % 2 === 0; },
    pieces: (a) => (a.d.parcel === true && a.d.mask !== true ? [{ q: 'parcel', x: midX(a), y: a.y + a.h + 5 - D(a, 'z'), over: true }] : []),
    when: {
      parcel: (a, g) => a.d.parcel === true && (!heLooks(a, g) || living(g) <= 1 || D(a, 'seenT') > 2.5),
      swoop: (a, g) => !heLooks(a, g) || living(g) <= 1 || D(a, 'melted') > g.time || D(a, 'seenT') > 5 || a.ent === null,
      stare: (a, g) => a.ent !== null && D(a, 'melted') < g.time && other(a, g) !== undefined,
    },
    idle(a, g, dt) {
      if (a.ent === null || D(a, 'melted') > g.time || living(g) <= 1) return false;
      a.d.seenT = heLooks(a, g) ? D(a, 'seenT') + dt : 0;
      // Looked at, it is a post.
      return heLooks(a, g);
    },
    moves: {
      swoop(a, g, m, dt) { a.d.seenT = 0; return PARTS.dash!.run(a, g, m, dt); },
      // Return to sender: down it comes, on where he stood.
      parcel(a, g, m, dt) { a.d.seenT = 0; a.d.parcel = false; return PARTS.lob!.run(a, g, m, dt); },
      stare(a, g) {
        const o = other(a, g);
        if (a.d.st === 0 && o) {
          a.d.st = 1;
          g.sfx.push('foe_post_owl_call');
          g.pop(midX(o), o.y - 6, '~spark', '#ffd25a');
          o.d.cool = Math.min(D(o, 'cool'), 0.2);
        }
        return a.t > 0.3;
      },
    },
    spells: {
      flame(a, g) { a.d.melted = g.time + 6; for (let i = 0; i < 6; i++) g.pop(midX(a), a.y - 4, '~puff', '#bfe0ea'); return false; },
      revelation(a) { special(a, 'blind', 4, 'dazzled'); return false; },
    },
    pose(a, g) {
      if (a.d.mask === true) return (g.time + a.homeX * 0.13) % 5 < 0.6 ? 'turned' : 'hidden';
      if (a.state === 'idle' && a.flash <= 0 && a.stun <= 0 && a.d.met === true && D(a, 'melted') < g.time && living(g) > 1 && heLooks(a, g)) return 'hidden';
      return undefined;
    },
  },

  floe_tusker: {
    spells: {
      flame(a, g) {
        Object.assign(a.d, { soft: g.time + 5, swift: 1.6, hasteT: 5, haste: 1.3 });
        for (let i = 0; i < 8; i++) g.pop(a.x + i * 2, a.y, '~puff', '#bfe0ea');
        return false;
      },
      // On ice it only goes farther.
      frost(a) {
        if (a.state === 'strike' && a.d.mv === 'slide') Object.assign(a.d, { slT: 1.1, slx: D(a, 'ax'), sly: D(a, 'ay') });
        return false;
      },
    },
    always(a, g) {
      // Out of its sleep it says so, and every hare in the picture is flat on the ground.
      if (a.d.asleep === true) a.d.napped = true;
      else if (a.d.napped === true && a.state === 'idle' && a.d.met === true) {
        a.d.napped = false;
        special(a, 'bellow', 0.7, 'wind2');
        g.sfx.push('foe_floe_tusker_call');
        g.shake = Math.max(g.shake, 0.12);
        for (const o of friends(a, g, 170)) if (free(o) || (o.state === 'special' && o.d.sp === 'build')) { special(o, 'duck', 1.1, D(o, 'wall') > 0 ? 'hidden' : 'duck'); }
      }
      if (D(a, 'soft') > 0 && D(a, 'soft') < g.time) Object.assign(a.d, { soft: 0, swift: 1 });
    },
    tell: { roll(a) { a.d.after = ''; } },
    pose(a, g) {
      if (a.d.asleep === true) return (g.time * 0.45 + a.homeX * 0.07) % 1 < 0.5 ? 'sleep' : 'sleep2';
      return a.state === 'rest' && a.d.after === 'stunned' ? 'stuck' : undefined;
    },
    dies(a, g) { for (const o of friends(a, g, 120)) if (o.props.kind === 'frost_wisp' && free(o)) flee(o, 1); },
  },
};
/** The other owl that still sits. */
function other(a: Actor, g: Game): Actor | undefined {
  return friends(a, g, 170).find((o) => o.props.kind === 'post_owl' && o.state === 'idle' && o.d.mask !== true && !heLooks(o, g));
}
const cold = (t: Actor, g: Game, spell: string | null): boolean => {
  if (spell !== 'flame') return false;
  t.remove = true;
  for (let i = 0; i < 4; i++) g.pop(midX(t), midY(t), '~puff', '#bfe0ea');
  return true;
};

export const THINGS: Record<string, ThingDef> = {
  snowball: { w: 7, h: 7, life: 1, struck: 'kick', back: 1, bursts: true, own: true, lie: { r: 10, slow: 0.5 }, hit: cold },
  owl_parcel: { w: 12, h: 10, life: 2.2, sfx: 'hit', struck: 'kick', back: 2, own: true },
  // It grows as it goes.
  big_snow: { w: 14, h: 13, life: 0.5, struck: 'kick', back: 3, bursts: true, own: true, push: 18, update: (t) => { t.frame = Math.min(5, Math.floor(t.t * 5)); if (t.state === 'lie') t.remove = true; }, hit: cold },
  hare_run: { w: 12, h: 8, life: 1.2, fps: 9, goes: 'run' },
  tusk_slid: { w: 20, h: 9, life: 2.4, goes: 'slide', update: (t) => { t.frame = t.t < 0.7 ? 0 : 1; } },
  snow_cap: { w: 9, h: 5, life: 2 },
};
