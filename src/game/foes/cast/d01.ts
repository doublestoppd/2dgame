// Overgrown Sanctuary.
import type { Game } from '../../game';
import type { Actor } from '../../types';
import { flee, special } from '../answers';
import type { FoeCode, Piece } from '../cast';
import { aimX, D, target } from '../parts';
import { swept } from '../spells';
import { begin, frameOf } from '../table';
import { leave, type ThingDef } from '../things';
import { heroX, heroY, midX, midY } from '../turns';

/** Lies on the floor its whole length, or is on its way there. */
const lies = (a: Actor): boolean => a.d.mv === 'fell' && ((a.state === 'strike' && a.t > 0.06) || (a.state === 'rest' && a.t < 1.25));

// ------------------------------------------------------------------- Snapvine
/** How long its neck is, stretched out. */
const NECK = 36;
interface Neck { x: number; y: number; q: string; flip: boolean; high: number }
const ease = (k: number): number => 1 - (1 - Math.min(1, Math.max(0, k))) ** 3;
/** Where its flower is at this moment (`high` = how far it is off the floor), and which picture of it. */
function flower(a: Actor, g: Game): Neck {
  const x = midX(a);
  const y = midY(a);
  const [ax, ay] = [D(a, 'ax'), D(a, 'ay')];
  const s = a.d.saw === true ? (aimX(a, g) < x ? -1 : 1) : Math.sin(g.time * 0.31 + a.homeX) < 0 ? -1 : 1;
  const sway = Math.sin(g.time * 1.7 + a.homeX);
  const rest: Neck = { x: x + s * 8 + sway * 3, y: y + 2, q: 'head', flip: s > 0, high: 17 + Math.sin(g.time * 2.3 + a.homeY) * 1.5 };
  const mix = (b: Neck, k: number): Neck => ({ x: rest.x + (b.x - rest.x) * k, y: rest.y + (b.y - rest.y) * k, high: rest.high + (b.high - rest.high) * k, q: b.q, flip: b.flip });
  if (a.state === 'special' && a.d.sp === 'pull') return mix({ x, y, q: 'head', flip: s > 0, high: 7 }, Math.min(1, a.t * 12, Math.max(0, (D(a, 'spT') - a.t) * 6)));
  if (a.state === 'special' && a.d.sp === 'long') return { x: x + ax * NECK, y: y + ay * NECK + 3, q: 'stuck', flip: ax > 0, high: Math.abs(Math.sin(a.t * 14)) * 2 };
  if (a.d.mv === 'snap') {
    const out: Neck = { x: x + ax * NECK, y: y + ay * NECK + 3, q: a.state === 'strike' ? 'snap' : 'stuck', flip: ax > 0, high: 0 };
    if (a.state === 'windup') return mix({ x: x - ax * 11, y: y - ay * 7, q: Math.floor(a.t * 9) % 2 ? 'wind2' : 'wind', flip: ax > 0, high: 19 }, ease(a.t / 0.35));
    if (a.state === 'strike') return { ...out, high: Math.max(0, 12 - a.t * 160) };
    if (a.state === 'rest') return a.t < 0.9 ? out : { ...mix(out, 1 - ease((a.t - 0.9) / 0.3)), q: 'head' };
  }
  if (a.d.mv === 'swing') {
    const side = D(a, 'side') || 1;
    const at = (turn: number): Neck => { const t = Math.atan2(ay, ax) + turn * side; const c = Math.cos(t); return { x: x + c * (NECK - 6), y: y + Math.sin(t) * (NECK - 6) + 3, q: 'low', flip: c > 0, high: 0 }; };
    if (a.state === 'windup') return mix(at(-1.6), ease(a.t / 0.4));
    if (a.state === 'strike') return at(-1.6 + 3.2 * Math.min(1, a.t / 0.22));
    if (a.state === 'rest') return a.t < 0.7 ? at(1.6) : mix(at(1.6), 1 - ease((a.t - 0.7) / 0.4));
  }
  return rest;
}

export const CAST: Record<string, FoeCode> = {
  // The Snag of the wood outside, a little weaker. Its second line shows where it will come out.
  d01_rift_mite: {
    pieces: (a) => (a.state === 'windup' && a.d.mv === 'through' ? [{ q: a.t % 0.2 < 0.1 ? 'shut' : 'zip', x: D(a, 'tx'), y: D(a, 'ty') + 7, over: true }] : []),
  },
  d01_mossling: {
    always(a, g) {
      if (a.state === 'special' && a.d.sp === 'dead') a.d.lies = true;
      else if (a.d.lies === true) {
        // It had lain there with one eye open: up, and on as if nothing had been.
        a.d.lies = false;
        g.pop(midX(a), a.y - 2, '~spark', '#a8c86a');
      }
    },
    pose: (a, g) => (a.state === 'special' && a.d.sp === 'dead' ? (a.t % 0.8 > 0.5 || Math.hypot(heroX(g) - midX(a), heroY(g) - midY(a)) < 14 ? 'peek' : 'dead') : a.state === 'special' && a.d.sp === 'roll' ? (a.t % 0.2 < 0.1 ? 'dead' : 'bump') : undefined),
    spells: {
      // Like corn in a pan.
      flame(a, g) {
        for (let i = 0; i < 8; i++) g.pop(midX(a), midY(a), '~spark', i % 2 ? '#fff8e0' : '#a8c86a');
        g.sfx.push('foe_d01_mossling_pop');
        if (a.hp > 0) flee(a, 1.2);
        return false;
      },
      gale(a, g) {
        const d = Math.hypot(midX(a) - heroX(g), midY(a) - heroY(g)) || 1;
        swept(a, (midX(a) - heroX(g)) / d, (midY(a) - heroY(g)) / d);
        g.sfx.push('foe_d01_mossling_call');
        return true;
      },
    },
  },
  d01_thorncrawler: {
    answer(a, _g, hit) {
      // Reared up it has nothing but a soft belly: over it goes.
      if (!hit.spell && a.state === 'windup' && a.d.mv === 'rear') special(a, 'over_back', 2, 'back');
      return false;
    },
    states: { over_back: (a) => a.t >= D(a, 'spT') },
    pose: (a) => (a.state === 'special' && a.d.sp === 'over_back' ? (a.t % 0.3 < 0.15 ? 'back' : 'back2') : undefined),
    spells: {
      // Its thorns go up like matches, one after another, and it runs.
      flame(a, g) {
        for (let i = 0; i < 5; i++) g.pop(a.x + (i * a.w) / 4, a.y - 2 - (i % 2) * 2, '~flame', '#f1a64e');
        if (a.hp > 0) flee(a, 1.4);
        return false;
      },
    },
  },
  d01_vine_stalker: {
    // Its body is the root alone; the neck is put together link by link.
    pose: (a) => (a.flash > 0 ? 'hurt' : 'root'),
    pieces(a, g) {
      const f = flower(a, g);
      const out: Piece[] = [];
      const x0 = midX(a);
      const y0 = a.y + a.h - 6;
      const [x1, y1] = [f.x, f.y + 4 - f.high];
      // The bow of the neck: up out of the root, and only then across.
      const n = 6;
      const lift = f.high > 5 ? 9 : 4;
      const back = f.high > 5 ? -(x1 - x0) * 0.35 : 0;
      for (let i = 1; i < n; i++) {
        const k = i / n;
        const u = Math.sin(k * Math.PI);
        out.push({ q: 'link', x: Math.round(x0 + (x1 - x0) * k + back * u), y: Math.round(y0 + (y1 - y0) * k - lift * u + 3), over: true });
      }
      out.push({ q: f.q, x: Math.round(x1), y: Math.round(y1 + 4), flip: f.flip, over: true });
      return out;
    },
    // While the flower lies out there it can be struck there too.
    always(a, g) {
      const out = (a.state === 'rest' && a.d.mv === 'snap' && a.t < 0.95) || (a.state === 'special' && a.d.sp === 'long');
      const f = out ? flower(a, g) : null;
      let head = g.actors.find((t) => t.type === 'foething' && t.props.thing === 'vine_head' && t.d.of === a.id && !t.remove);
      if (!f) {
        if (head) head.remove = true;
        return;
      }
      if (!head) {
        head = leave(g, 'vine_head', f.x, f.y);
        head.d.of = a.id;
      }
      head.x = f.x - head.w / 2;
      head.y = f.y - head.h / 2;
    },
    answer(a, g, hit) {
      // One blow finds it gone; then for a while it has no more neck to pull in.
      if (hit.spell || (a.state !== 'idle' && a.state !== 'notice') || g.time < D(a, 'no_pull')) return false;
      a.d.no_pull = g.time + 2.5;
      special(a, 'pull', 0.5);
      g.sfx.push('dodge');
      return true;
    },
    states: { pull: (a) => a.t >= D(a, 'spT'), long: (a) => a.t >= D(a, 'spT') },
    spells: {
      flame(a, g) {
        const f = flower(a, g);
        for (let i = 0; i <= 5; i++) g.pop(midX(a) + ((f.x - midX(a)) * i) / 5, a.y + ((f.y - f.high - a.y) * i) / 5, '~flame', '#f1a64e');
        return false;
      },
      // Drawn out by its flower until it lies there like a rope.
      telekinesis(a, g) {
        const to = target(a, g);
        Object.assign(a.d, { ax: to.ux, ay: to.uy, mv: '' });
        special(a, 'long', 3);
        return false;
      },
    },
  },
  d01_husk: {
    always(a, g) {
      const bare = D(a, 'bare') > g.time;
      a.d.swift = bare ? 1.35 : 0;
      if (a.state === 'windup' && a.d.mv === 'fell') a.d.again = false;
      // Without its bark it is light, and lashes out a second time.
      if (bare && a.state === 'rest' && a.d.mv === 'branch' && a.t > 0.15 && a.d.again !== true) {
        begin(a, g, 'branch');
        a.d.again = true;
      } else if (a.state === 'idle') a.d.again = false;
    },
    pose: (a) => (lies(a) ? 'feet' : undefined),
    pieces(a) {
      if (!lies(a)) return [];
      const [ax, ay] = [D(a, 'ax'), D(a, 'ay')];
      const x = midX(a);
      const foot = a.y + a.h;
      if (ax !== 0) return [{ q: 'lie', x: x + ax * 17, y: foot + 2, flip: ax > 0, over: true }];
      return [ay > 0 ? { q: 'front_lie', x, y: foot + 25, flip: false, over: true } : { q: 'back_lie', x, y: foot - 5, flip: false }];
    },
    spells: {
      // The water in its crack turns to ice: a chip snaps off, and that is all.
      frost(a, g) {
        if (D(a, 'bare') > g.time) return false;
        const t = leave(g, 'husk_chip', midX(a) + D(a, 'side') * 13, a.y + a.h - 1);
        t.d.dx = D(a, 'side');
        for (let i = 0; i < 5; i++) g.pop(midX(a) + D(a, 'side') * (4 + i), a.y - 2 + i * 2, '~spark', i % 2 ? '#d2a95c' : '#e3ffff');
        g.sfx.push('foe_d01_husk_hit');
        return false;
      },
    },
    // (It falls as a whole, not as the two feet that stood there.)
    dies(a) {
      a.d.mv = '';
      a.frame = frameOf(a.def!, 'hurt', a.facing);
      return false;
    },
  },
};
export const THINGS: Record<string, ThingDef> = {
  moss_feet: { w: 10, h: 4, life: 1.6, goes: 'run', fps: 12 },
  vine_head: {
    w: 14, h: 12, life: 4,
    update(t, g) {
      const a = g.actor(String(t.d.of));
      if (!a || a.dead || a.off) t.remove = true;
    },
    hit(t, g) {
      const a = g.actor(String(t.d.of));
      if (a && !a.dead && g.blow) g.hitActor(a, g.blow);
      return true;
    },
  },
  vine_links: { w: 22, h: 6, life: 2.2 },
  worm_thorns: { w: 20, h: 4, life: 2 },
  pod_cap: { w: 10, h: 6, life: 1.6, goes: 'roll', fps: 10 },
  husk_chip: { w: 8, h: 6, life: 2, goes: 'roll' },
  husk_logs: { w: 26, h: 10, life: 3 },
};
