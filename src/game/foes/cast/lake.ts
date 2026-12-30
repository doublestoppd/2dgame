// The Great Lake: the pike under the planks, and the spider that fishes for him.
import { TERRAIN } from '../../../core/mapFormat';
import { mark } from '../../echo';
import type { Game } from '../../game';
import type { Actor } from '../../types';
import { special } from '../answers';
import type { FoeCode } from '../cast';
import { aimX, aimY, D, friends, blow, PARTS, target, thump } from '../parts';
import { disc, lane, landing, meets, touch } from '../shapes';
import { turn } from '../table';
import type { ThingDef } from '../things';
import { midX, midY } from '../turns';
import { free } from './south';

const wet = (g: Game, x: number, y: number): boolean => { const k = g.terrainAtPx(x, y); return k === TERRAIN.deep || k === TERRAIN.shallow; };
/** Where a leap at (x, y) ends: in the water behind him, else on the boards before his feet. */
function beyond(a: Actor, g: Game, x: number, y: number): { x: number; y: number; dry: boolean } {
  const d = Math.hypot(x - midX(a), y - midY(a)) || 1;
  const [ux, uy] = [(x - midX(a)) / d, (y - midY(a)) / d];
  for (let n = 14; n <= 40 && d + n < 78; n += 6) {
    const [px, py] = [x + ux * n, y + uy * n];
    const r = g.room;
    if (r && (px < r.x + 12 || py < r.y + 12 || px > r.x + r.w - 12 || py > r.y + r.h - 12)) break;
    if (!wet(g, px, py)) continue;
    const s = landing(a, g, px, py, 'swim');
    if (Math.hypot(s.x - px, s.y - py) < 6) return { ...s, dry: false };
  }
  return { ...landing(a, g, x, y, 'ground'), dry: true };
}

export const CAST: Record<string, FoeCode> = {
  snapper: {
    when: { leap: (a, g) => (mark(a, g).echo || (!g.p.swim && g.p.dodgeT <= 0)) && !wet(g, aimX(a, g), aimY(a, g)) && wet(g, midX(a), midY(a)) },
    tell: {
      leap(a, g) {
        const s = beyond(a, g, D(a, 'tx'), D(a, 'ty'));
        Object.assign(a.d, { lx: s.x, ly: s.y, dry: s.dry });
        if (a.t % 0.12 < 0.017) g.pop(midX(a) + (g.time * 60) % 9 - 4, midY(a), '~puff', '#e8f6fa');
      },
    },
    shapes: { leap: (a, _g, m) => { const [dx, dy] = [D(a, 'lx') - midX(a), D(a, 'ly') - midY(a)]; const d = Math.hypot(dx, dy) || 1; return [lane(midX(a), midY(a), dx / d, dy / d, d + 6, m.w ?? 14)]; } },
    moves: {
      leap(a, g, m) {
        if (a.d.st === 0) {
          Object.assign(a.d, { st: 1, x0: midX(a), y0: midY(a), got: false, gotEcho: false });
          turn(a, D(a, 'lx') - midX(a), 0);
          g.sfx.push('splash');
          g.pop(midX(a), midY(a), '~puff', '#e8f6fa');
        }
        const k = Math.min(1, a.t / 0.55);
        a.x = D(a, 'x0') + (D(a, 'lx') - D(a, 'x0')) * k - a.w / 2;
        a.y = D(a, 'y0') + (D(a, 'ly') - D(a, 'y0')) * k - a.h / 2;
        a.d.z = Math.sin(k * Math.PI) * 11;
        blow(a, g, m, (b) => touch(a, 2)(b) && meets(g, disc(midX(a), midY(a), 12))(b), (b) => { const [x, y] = [b.cx - midX(a), b.cy - midY(a)]; const d = Math.hypot(x, y) || 1; return { x: x / d, y: y / d }; }, a.d);
        if (k < 1) return false;
        a.d.z = 0;
        if (a.d.dry === true) {
          thump(a, g, midX(a), midY(a), 0.7);
          Object.assign(a.d, { after: 'beached', open: 1.7, ashore: true });
        } else g.sfx.push('splash');
        return true;
      },
    },
    idle(a) {
      if (a.d.ashore !== true) return false;
      // Flop, flop, and in again.
      a.d.ashore = false;
      special(a, 'flop', 0.4, 'leap');
      Object.assign(a.d, { fx: a.x, fy: a.y });
      return true;
    },
    states: {
      flop(a, g) {
        const k = Math.min(1, a.t / 0.4);
        a.x = D(a, 'fx') + (D(a, 'x0') - a.w / 2 - D(a, 'fx')) * k;
        a.y = D(a, 'fy') + (D(a, 'y0') - a.h / 2 - D(a, 'fy')) * k;
        a.d.z = Math.sin(k * Math.PI) * 8;
        if (k < 1) return false;
        a.d.z = 0;
        g.sfx.push('splash');
        return true;
      },
      // Down, and up again somewhere else.
      dive(a, g, dt) {
        a.d.under = a.t < 1.3;
        if (a.t < 1.3) g.move(a, D(a, 'hx') * 40 * dt, D(a, 'hy') * 40 * dt, 'swim', a);
        else if (a.d.st === 0) { a.d.st = 1; g.sfx.push('emerge'); }
        return a.t >= 1.5;
      },
    },
    answer(a, g, hit) {
      if (hit.spell || hit.kind !== 'ranged' || !free(a) || g.time < D(a, 'diveAt')) return false;
      a.d.diveAt = g.time + 4;
      const to = target(a, g);
      special(a, 'dive', 1.5, 'hidden');
      const s = D(a, 'side') || 1;
      Object.assign(a.d, { hx: -to.uy * s, hy: to.ux * s });
      g.sfx.push('splash');
      return true;
    },
    pose(a, g) {
      if (a.state === 'rest' && a.d.after === 'beached') return a.t % 0.3 < 0.15 ? 'beached' : 'beached2';
      if (a.d.hid === true || (a.state === 'special' && a.d.sp === 'dive' && a.t < 1.3) || (a.state === 'windup' && a.d.mv === 'leap')) return (g.time + a.homeX * 0.1) % 0.8 < 0.4 ? 'hidden' : 'hidden2';
      return undefined;
    },
  },

  net_skimmer: {
    init(a) { Object.assign(a.d, { netless: false, form: '' }); },
    always(a, g) {
      if (a.d.netless === true && g.time > D(a, 'netAt')) Object.assign(a.d, { netless: false, form: '' });
    },
    when: { cast: (a) => a.d.netless !== true },
    moves: {
      cast(a, g, m, dt) {
        const over = PARTS.lob!.run(a, g, m, dt);
        if (D(a, 'netAt') < g.time) {
          Object.assign(a.d, { netless: true, form: 'empty', netAt: g.time + 3.6 });
          // Whoever hunts here knows what a net in the water means.
          for (const o of friends(a, g, 110)) if (o.props.kind === 'snapper') { o.d.saw = true; o.d.cool = 0; }
        }
        return over;
      },
    },
    spells: {
      gale(a, g) {
        const f = g.p.facing;
        special(a, 'slide', 1.1, 'tip');
        Object.assign(a.d, { hx: f === 'left' ? -1 : f === 'right' ? 1 : 0, hy: f === 'up' ? -1 : f === 'down' ? 1 : 0 });
        return true;
      },
      frost(a) { a.d.soft = 0; return false; },
    },
    states: {
      slide(a, g, dt) {
        const r = g.move(a, D(a, 'hx') * 120 * dt, D(a, 'hy') * 120 * dt, 'swim', a);
        if (r.hitX || r.hitY) a.t = Math.max(a.t, 0.9);
        return a.t >= 1.1;
      },
    },
    pose: (a) => (a.d.netless === true && (a.state === 'windup' || a.state === 'strike' || a.flash > 0) ? (a.state === 'windup' ? '=empty2' : a.state === 'strike' ? (a.d.mv === 'cast' ? '=throw' : '=hop') : '=hurt') : undefined),
  },
};

export const THINGS: Record<string, ThingDef> = {
  cast_net: { w: 34, h: 22, life: 2.6, flat: true, lie: { r: 17, slow: 0.5 }, sfx: 'splash' },
};
