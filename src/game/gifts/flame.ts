// The sign burns through from behind; fire runs round him; the lamps of the room catch; it all goes into the wand.
import type { Game } from '../game';
import type { Actor } from '../types';
import type { Gift } from './gift';
import { air, crackle, tone } from './voices';

/** The cold lamps of the room burn from now on. */
function lamps(g: Game, tablet: Actor): void {
  for (const a of g.actors) {
    if (a.type !== 'torch' || a.room !== tablet.room || a.d.lit === true) continue;
    a.d.lit = true;
    a.frame = 1;
    if (typeof a.props.flag === 'string' && a.props.flag !== '') g.setFlag(a.props.flag);
  }
}

export const flame: Gift = {
  out: 0.7, show: 1.15, fold: 2.95, into: 3.55, end: 3.95,
  marks: { ring: 1.15, closed: 1.95, lamps: 2.1 },
  sounds: [[0, 'gift_flame_burn'], [0.7, 'gift_flame_out'], [1.15, 'gift_flame_ring'], [2.1, 'gift_flame_lamps'], [2.95, 'gift_fold'], [3.55, 'gift_into_flame']],
  room: [[2.1, lamps]],
  voices: {
    // The stone gets hot from behind: a low roar that comes nearer, and cracks.
    gift_flame_burn: [air(120, 620, 0.75, 0.26, 0, { a: 0.6, flt: 'lowpass' }), tone(55, 82, 0.75, 0.2, 0, { a: 0.5 }), ...crackle(6, 0.1, 0.6, 0.12, 1)],
    gift_flame_out: [air(900, 180, 0.55, 0.34, 0, { flt: 'lowpass', a: 0.02 }), tone(130, 52, 0.4, 0.26), air(3200, 900, 0.3, 0.12), ...crackle(5, 0.12, 0.4, 0.1, 2)],
    // Round him: the roar passes from one side to the other and back.
    gift_flame_ring: [air(360, 900, 0.42, 0.22, 0, { a: 0.18 }), air(900, 420, 0.42, 0.22, 0.4, { a: 0.1 }), air(260, 500, 1.5, 0.15, 0.1, { flt: 'lowpass', a: 0.5 }), ...crackle(14, 0.05, 1.45, 0.1, 3)],
    gift_flame_lamps: [air(1500, 420, 0.24, 0.24), tone(196, 98, 0.2, 0.14), air(1700, 480, 0.24, 0.2, 0.13), tone(220, 110, 0.2, 0.12, 0.13)],
  },
};
