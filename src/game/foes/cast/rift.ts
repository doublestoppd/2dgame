// What leaks out of the rift: tears that step through each other, and a stag that is two.
import type { Game } from '../../game';
import type { Actor } from '../../types';
import { special } from '../answers';
import type { FoeCode } from '../cast';
import { aimX, aimY, D, friends, strikeIn } from '../parts';
import { landing, lane, reach, type Shape } from '../shapes';
import { heroX, heroY, midX, midY } from '../turns';
import { leave, type ThingDef } from '../things';
import { free, puffs } from './south';

const VIOLET = '#c77dff';
const seam = (a: Actor, m: { w?: number }): Shape => lane(midX(a), midY(a), D(a, 'ax') < 0 ? -1 : 1, 0, Math.max(12, D(a, 'span')), m.w ?? 16);

/** One again for a while, and nothing hurts it more than being struck then. */
function calm(a: Actor, g: Game): void {
  if (a.state === 'special' && a.d.sp === 'calm') return;
  special(a, 'calm', 2.5, 'whole');
  Object.assign(a.d, { apart: 0, span: 0 });
  g.sfx.push('stuck');
  for (let i = 0; i < 6; i++) g.pop(midX(a), midY(a) - 10 + i * 3, '~spark', i % 2 ? '#1fb0a0' : '#d0389a');
}

/** The Snag, in the wood and behind the first gateway alike. */
export const SNAG: FoeCode = {
  // The second line, where it will come out.
  pieces: (a) => (a.state === 'windup' && a.d.mv === 'through' ? [{ q: a.t % 0.2 < 0.1 ? 'shut' : 'zip', x: D(a, 'tx'), y: D(a, 'ty') + 7, over: true }] : []),
  states: {
    // All of them shut, and open again in a triangle round him.
    fold(a, g) {
      const n = 0.45 + D(a, 'nth') * 0.4;
      const gone = a.t > 0.1 && a.t < n;
      a.d.hid = a.d.under = gone;
      a.d.show = false;
      if (a.t < n) return false;
      if (a.d.st === 0) {
        a.d.st = 1;
        const t = D(a, 'nth') * 2.1 + D(a, 'turn0');
        const to = landing(a, g, aimX(a, g) + Math.cos(t) * 36, aimY(a, g) + Math.sin(t) * 36, 'ground');
        a.x = to.x - a.w / 2;
        a.y = to.y - a.h / 2;
        puffs(a, g, VIOLET, 4);
        g.sfx.push('dodge');
      }
      return a.t > n + 0.2;
    },
  },
  answer(a, g, hit) {
    if (hit.dmg <= 0 || g.time < D(a, 'foldAt')) return false;
    const all = [a, ...friends(a, g, 130)].filter((o) => o.props.kind === a.props.kind && o.ent !== null && o.frozen <= 0 && o.stun <= 0 && free(o));
    if (all.length < 2 || hit.dmg >= a.hp) return false;
    all.slice(0, 3).forEach((o, i) => {
      special(o, 'fold', 1, 'shut');
      Object.assign(o.d, { nth: i, turn0: (g.time * 2) % 6, foldAt: g.time + 7 });
    });
    return false;
  },
  // Who else goes where there is nothing in between, pulls every seam tight.
  spells: {
    blink(a, g) {
      for (const o of [a, ...friends(a, g, 44)]) if (free(o) || o === a) {
        Object.assign(o.d, { drawn: true, hid: false, under: false, tele: false });
        o.state = 'idle';
        o.stun = Math.max(o.stun, 3);
        puffs(o, g, VIOLET, 3);
      }
      return true;
    },
  },
  always(a) { a.d.drawn = false; },
  pose: (a) => (a.d.drawn === true && a.stun > 0 ? (a.stun % 0.5 < 0.1 ? 'zip' : 'shut') : a.state === 'special' && a.d.sp === 'fold' ? (a.d.st === 1 ? 'zip' : 'shut') : undefined),
};

export const CAST: Record<string, FoeCode> = {
  rift_mite: SNAG,

  veil_shade: {
    tell: {
      snap(a, g) {
        // Its fore half goes and stands on the other side of him.
        const s = D(a, 'ax') < 0 ? -1 : 1;
        const want = Math.min(92, Math.abs(aimX(a, g) - midX(a)) + 26);
        if (a.d.lock !== true && D(a, 'tell') - a.t > 0.3) a.d.span = Math.max(16, Math.min(want, reach(a, g, s, 0, want, 'fly')));
        a.d.apart = D(a, 'span') * Math.min(1, a.t / 0.28);
        // He has stepped out of nowhere right between its halves: they meet in him, and it is whole.
        const leapt = Math.hypot(heroX(g) - D(a, 'hx0'), heroY(g) - D(a, 'hy0')) > 14 && D(a, 'hx0') > 0;
        const along = (heroX(g) - midX(a)) * s;
        Object.assign(a.d, { hx0: heroX(g), hy0: heroY(g) });
        if (leapt && along > -6 && along < D(a, 'span') + 6 && Math.abs(heroY(g) - midY(a)) < 14) calm(a, g);
      },
      // It turns its back on him, and that is no good sign.
      kick(a) { a.d.side = D(a, 'ax') < 0 ? 1 : -1; },
    },
    shapes: { snap: (a, _g, m) => [seam(a, m)] },
    now: { snap: (a, _g, m) => [seam(a, m)] },
    moves: {
      snap(a, g, m, dt) {
        if (a.d.st === 0) Object.assign(a.d, { st: 1, got: false, gotEcho: false });
        strikeIn(a, g, m, [seam(a, m)], a.d);
        const k = Math.min(1, a.t / 0.2);
        const s = D(a, 'ax') < 0 ? -1 : 1;
        const n = ((D(a, 'span') / 2) * dt) / 0.2;
        if (k < 1) g.move(a, s * n, 0, 'ground', a);
        a.d.apart = D(a, 'span') * (1 - k);
        if (k < 1) return false;
        Object.assign(a.d, { apart: 0, span: 0, after: 'whole' });
        g.sfx.push('stuck');
        for (let i = 0; i < 6; i++) g.pop(midX(a), midY(a) - 10 + i * 3, '~spark', i % 2 ? '#1fb0a0' : '#d0389a');
        return true;
      },
    },
    answer(a, g, hit) {
      // Into the seam, while it is closed: for a while it is one again, and glad of it.
      if (hit.spell || a.state !== 'rest' || a.d.mv !== 'snap' || g.time < D(a, 'calmAt')) return false;
      a.d.calmAt = g.time + 8;
      calm(a, g);
      return false;
    },
    states: { calm: (a) => a.t >= 2.5 },
    soft: (a) => a.state === 'special' && a.d.sp === 'calm',
    spells: { lightning(a, g) { g.damage(a, 2); return false; }, blink(a, g) { calm(a, g); return true; } },
    pose(a, g) {
      if (a.state !== 'windup' && a.state !== 'strike') a.d.apart = 0;
      if (a.d.mv === 'snap' && D(a, 'apart') > 14 && (a.state === 'windup' || a.state === 'strike')) return a.state === 'strike' ? '=hind_walk' : '=hind';
      if (a.d.mv === 'snap' && a.state === 'strike') return 'attack';
      if (a.state === 'special' && a.d.sp === 'calm') return a.t % 1.2 < 0.6 ? 'whole' : 'whole2';
      if (a.d.saw !== true && a.state === 'idle' && a.flash <= 0) { const t = (g.time + a.homeX * 0.1) % 5; return t < 1.4 ? 'wide' : t < 2.6 ? 'wind' : undefined; }
      return undefined;
    },
    pieces(a) {
      if (a.d.mv !== 'snap' || D(a, 'apart') <= 14 || (a.state !== 'windup' && a.state !== 'strike')) return [];
      const s = D(a, 'ax') < 0 ? -1 : 1;
      return [{ q: a.state === 'strike' || (a.t > 0.28 && a.t % 0.3 < 0.15) ? 'fore_low' : a.t < 0.28 ? 'fore_walk' : 'fore', x: midX(a) + s * D(a, 'apart'), y: a.y + a.h }];
    },
    dies(a, g) { leave(g, 'stag_bow', midX(a), a.y + a.h - 4); for (let i = 0; i < 10; i++) g.pop(midX(a) + (i % 2 ? 8 : -8), a.y + a.h - i * 3, '~spark', i % 2 ? '#1fb0a0' : '#d0389a'); },
  },
};

export const THINGS: Record<string, ThingDef> = {
  snag_point: { w: 6, h: 8, life: 1, update: (t) => { t.frame = Math.min(3, Math.floor(t.t * 8)); t.d.z = 3; if (t.t > 0.75) t.remove = true; } },
  stag_bow: { w: 18, h: 6, life: 1.9, update: (t) => { t.frame = t.t < 0.5 ? 0 : t.t < 1.25 ? 1 : t.t < 1.55 ? 2 : 3; } },
};
