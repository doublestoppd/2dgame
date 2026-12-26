// The open country.
import type { FoeCode } from '../cast';
import { D, friends, thump } from '../parts';
import { turn, walkTo } from '../table';
import { midX, midY } from '../turns';

export const CAST: Record<string, FoeCode> = {
  ledge_ram: {
    always(a) {
      // He was gone when it ran: nobody stops it, and the wall is harder than he is.
      if (a.state === 'windup' && a.d.lock === true) a.d.harder = true;
    },
    // Two of them, and nobody there: heads together, some steps back, again.
    life(a, g, dt) {
      const o = friends(a, g, 72).find((b) => b.props.kind === 'ledge_ram' && b.state === 'idle' && b.d.saw !== true);
      if (!o) return false;
      const s = midX(a) < midX(o) || (midX(a) === midX(o) && a.id < o.id) ? -1 : 1;
      const cx = (a.homeX + o.homeX) / 2 + a.w / 2;
      const cy = (a.homeY + o.homeY) / 2 + a.h / 2;
      const k = (g.time * 0.45) % 1;
      const far = k < 0.55 ? 26 : k < 0.7 ? 26 : 9;
      walkTo(a, g, dt, cx + s * far, cy, k >= 0.7 ? 90 : 18);
      turn(a, -s, 0);
      a.d.butt = k >= 0.55 && k < 0.7 ? 'wind' : k >= 0.7 && k < 0.95 ? 'attack' : '';
      if (k >= 0.7 && D(a, 'knock') === 0 && Math.abs(midX(a) - midX(o)) < 24 && Math.abs(midY(a) - midY(o)) < 6) {
        a.d.knock = 1;
        if (s === -1) {
          thump(a, g, cx, midY(a), 0.8);
          g.sfx.push('foe_ledge_ram_hit');
        }
      }
      if (k < 0.5) a.d.knock = 0;
      return true;
    },
    pose: (a) => (a.state === 'idle' && a.d.saw !== true && a.d.butt ? String(a.d.butt) : a.state === 'rest' && a.d.after === 'teeter' ? (a.t % 0.3 < 0.15 ? 'teeter' : 'teeter2') : undefined),
    spells: {
      // Frozen in the middle of its run it goes on, into whatever is there.
      frost(a) {
        if (a.state === 'strike' && a.d.mv === 'charge') Object.assign(a.d, { slT: 0.9, slx: D(a, 'ax'), sly: D(a, 'ay') });
        return false;
      },
    },
  },
};
