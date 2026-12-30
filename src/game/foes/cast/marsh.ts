// The marsh: the lamp with a mouth, the frogs on stilts, the gnats that both of them eat.
import type { Game } from '../../game';
import type { Actor } from '../../types';
import { special } from '../answers';
import type { FoeCode } from '../cast';
import { D, friends, target } from '../parts';
import { reach } from '../shapes';
import { walkTo } from '../table';
import type { ThingDef } from '../things';
import { midX, midY } from '../turns';
import { free } from './south';

const MUD = '#8a7f62';
/** Lamp in, and under the mud to somewhere else. */
function sink(a: Actor, g: Game): void {
  const to = target(a, g);
  const s = D(a, 'side') || 1;
  let [x, y] = to.dist > 26 ? [to.ux, to.uy] : [-to.uy * s, to.ux * s];
  if (reach(a, g, x, y, 34, 'ground') < 16) [x, y] = [-x, -y];
  special(a, 'sink', 1.5);
  // (Up beside him, not under his feet.)
  a.d.sinkFar = to.dist > 26 ? Math.min(48, to.dist - 20) : 48;
  Object.assign(a.d, { hx: x, hy: y, got2: 0, sinkAt: g.time + 5 });
  g.sfx.push('stuck');
}

export const CAST: Record<string, FoeCode> = {
  bog_slime: {
    init(a) { Object.assign(a.d, { dark: false, form: '', got2: 0 }); },
    always(a, g) { if (a.d.dark === true && g.time > D(a, 'darkT')) Object.assign(a.d, { dark: false, form: '' }); },
    when: { snap: (a) => a.d.dark !== true },
    idle(a, g, dt) {
      // Blind it goes wherever it goes.
      if (a.d.dark === true) return false;
      a.d.idleT = D(a, 'idleT') + dt;
      if (g.time < D(a, 'sinkAt') || (D(a, 'got2') < 2 && D(a, 'idleT') < 2.6)) return false;
      a.d.idleT = 0;
      sink(a, g);
      return true;
    },
    states: {
      sink(a, g, dt) {
        a.d.under = a.t < 1.3;
        if (a.t > 0.2 && a.t < 1.3 && (a.t - 0.2) * 44 < D(a, 'sinkFar')) {
          g.move(a, D(a, 'hx') * 44 * dt, D(a, 'hy') * 44 * dt, 'ground', a);
          if (a.t % 0.16 < 0.017) g.pop(midX(a), a.y + a.h, '~puff', MUD);
        }
        return a.t >= 1.5;
      },
    },
    // (Struck from afar, it comes to him at once.)
    answer(a, g, hit) { if (!hit.spell && hit.dmg > 0) a.d.got2 = D(a, 'got2') + (target(a, g).dist > 34 ? 2 : 1); return false; },
    spells: {
      lightning(a, g) {
        Object.assign(a.d, { dark: true, form: 'dark', darkT: g.time + 4 });
        for (let i = 0; i < 6; i++) g.pop(midX(a) - 8, a.y - 8, '~spark', '#f4ffd8');
        g.sfx.push('burst');
        g.damage(a, 2);
        return false;
      },
      // The mud sets while its mouth is open.
      frost(a) { a.stun = Math.max(a.stun, 4); a.d.jam = true; return true; },
      revelation(a) { a.d.got2 = 0; return false; },
    },
    pose(a, g) {
      if (a.stun > 0 && a.d.jam === true) return '=stuck';
      a.d.jam = false;
      if (a.state === 'special' && a.d.sp === 'sink') return a.t < 1.3 ? '=ripple' : '=hidden';
      if (a.d.hid === true) return (g.time + a.homeX * 0.1) % 1 < 0.5 ? 'hidden' : 'hidden2';
      return undefined;
    },
    soft: (a) => a.d.jam === true && a.stun > 0,
  },

  stilt_croaker: {
    life(a, g) {
      // One, two, and the third a little late.
      if (a.d.mask !== true) return false;
      const row = [a, ...friends(a, g, 130).filter((o) => o.d.mask === true)].map((o) => o.id).sort();
      const i = row.indexOf(a.id);
      const t = (g.time % 4.2) - [0, 0.7, 1.7, 2.6, 3.2][Math.min(4, i)]!;
      const beat = Math.floor(g.time / 4.2);
      a.d.croak = t >= 0 && t < 0.4;
      if (t >= 0 && t < 0.4 && a.d.beat !== beat && target(a, g).dist > 50) {
        a.d.beat = beat;
        g.sfx.push('foe_stilt_croaker_call');
      }
      return false;
    },
    always(a, g) { if (a.d.mask === true) CAST.stilt_croaker!.life!(a, g, 0); },
    // The head comes down with it: that is the moment.
    soft: (a) => a.state === 'rest' && a.d.mv === 'leap',
    spells: { gale(a) { a.stun = Math.max(a.stun, 2.5); a.d.tipped = true; return true; } },
    pose(a) {
      if (a.stun > 0 && a.d.tipped === true) return 'tipped';
      a.d.tipped = false;
      return undefined;
    },
  },

  gnat_cloud: {
    always(a, g) {
      a.d.form = a.hp >= a.maxHp ? '' : a.hp >= a.maxHp * 0.5 ? 'few' : 'last';
      if (free(a)) a.d.z = 5 + Math.sin(g.time * 2.6 + a.homeX) * 2;
    },
    life(a, g, dt) {
      // To the nearest light. It is not a good idea.
      const lamp = friends(a, g, 90).find((o) => o.props.kind === 'bog_slime');
      if (!lamp) return false;
      const t = g.time * 1.3 + a.homeX;
      walkTo(a, g, dt, midX(lamp) + Math.cos(t) * 18, midY(lamp) - 6 + Math.sin(t) * 10, 26);
      return true;
    },
    soft: (a) => (a.state === 'windup' || a.state === 'strike') && a.d.mv === 'needle',
    spells: {
      gale(a, g) { for (let i = 0; i < 14; i++) g.pop(midX(a), midY(a), '~puff', '#d8e0c8'); a.hp = -99; g.kill(a); return true; },
      flame(a, g) { for (let i = 0; i < 10; i++) g.pop(a.x + (i % 5) * 4, a.y + (i % 3) * 4, '~spark', '#ffb060'); a.hp = -99; g.kill(a); return true; },
    },
    pose: (a, g) => (free(a) && a.flash <= 0 && a.stun <= 0 ? (Math.floor(g.time * 9 + a.homeX) % 2 ? 'walk' : 'rest') : undefined),
  },
};

export const THINGS: Record<string, ThingDef> = {
  tripod: { w: 14, h: 6, life: 2 },
  gnat: { w: 4, h: 3, life: 2, fps: 12, goes: 'sail' },
  dead_lamp: { w: 6, h: 6, life: 2, update: (t) => { t.frame = t.t > 1.2 ? 1 : 0; } },
};
