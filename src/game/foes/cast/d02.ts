// Sunken Palace.
import type { Game } from '../../game';
import type { Actor } from '../../types';
import { special } from '../answers';
import type { FoeCode } from '../cast';
import { D, go } from '../parts';
import { leave, type ThingDef } from '../things';
import { walkTo } from '../table';
import { heroX, heroY, midX, midY } from '../turns';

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
    leave(g, 'shards', midX(a), a.y + a.h - 3);
    for (let i = 0; i < 8; i++) g.pop(midX(a), midY(a), '~puff', '#f0ece0');
  }
}
export const CAST: Record<string, FoeCode> = {
  d02_tidecrawler: {
    init(a) { a.d.jar = JAR; },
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
};
export const THINGS: Record<string, ThingDef> = {
  ink: { w: 30, h: 18, life: 2, flat: true, lie: { r: 16, slow: 0.4 }, fps: 1.5 },
  jar: { w: 12, h: 8, life: 9, struck: 'kick', back: 2, fps: 6, sfx: 'stuck' },
  shards: { w: 12, h: 6, life: 3 },
};
