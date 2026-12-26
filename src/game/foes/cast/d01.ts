// Overgrown Sanctuary.
import { flee } from '../answers';
import type { FoeCode } from '../cast';
import { swept } from '../spells';
import { heroX, heroY, midX, midY } from '../turns';
import type { ThingDef } from '../things';

export const CAST: Record<string, FoeCode> = {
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
};
export const THINGS: Record<string, ThingDef> = {
  moss_feet: { w: 10, h: 4, life: 1.6, goes: 'run', fps: 12 },
};
