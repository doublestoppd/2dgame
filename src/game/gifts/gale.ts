// A draft, a gust that nearly throws him over, all round the room, closing in; he spins in the air; and leaves come down.
import type { Gift } from './gift';
import { air, tone } from './voices';

export const gale: Gift = {
  out: 0.6, show: 1.0, fold: 2.8, into: 3.35, end: 4.2,
  marks: { round: 1.0, whirl: 1.75 },
  sounds: [[0, 'gift_gale_draft'], [0.6, 'gift_gale_gust'], [1.0, 'gift_gale_round'], [1.75, 'gift_gale_whirl'], [2.8, 'gift_fold'], [3.35, 'gift_into_gale'], [3.45, 'gift_gale_leaves']],
  voices: {
    // It whistles through the cuts of the stone.
    gift_gale_draft: [tone(880, 1175, 0.6, 0.035, 0, { a: 0.35, vib: [6, 22] }), tone(1319, 1568, 0.45, 0.018, 0.15, { a: 0.3, vib: [7, 26] }), air(900, 2200, 0.65, 0.12, 0, { a: 0.5, q: 3 })],
    // And out: a door blown open.
    gift_gale_gust: [air(300, 1700, 0.5, 0.42, 0, { a: 0.05 }), air(180, 500, 0.6, 0.3, 0.02, { a: 0.06, flt: 'lowpass' }), tone(98, 60, 0.3, 0.2), air(3000, 1200, 0.35, 0.1, 0.06, { a: 0.04 })],
    // Round the room: past one ear, past the other, each time sooner and higher.
    gift_gale_round: [air(500, 1300, 0.3, 0.26, 0, { a: 0.16 }), air(1300, 520, 0.28, 0.26, 0.24, { a: 0.1 }), air(620, 1600, 0.24, 0.24, 0.46, { a: 0.12 }), air(1600, 700, 0.22, 0.24, 0.64, { a: 0.08 }), ...Array.from({ length: 8 }, (_, i) => air(3600 + (i % 3) * 600, 2400, 0.03, 0.05, 0.1 + i * 0.08))],
    gift_gale_whirl: [
      ...Array.from({ length: 6 }, (_, i) => air(700 + i * 130, 1700 + i * 200, 0.2, 0.2 - i * 0.012, i * 0.165, { a: 0.09 })),
      tone(349, 698, 1.05, 0.06, 0, { a: 0.7, vib: [9, 16] }), tone(523, 1047, 1, 0.03, 0.08, { a: 0.7, vib: [10, 20] }), air(240, 620, 1.1, 0.24, 0, { a: 0.6, flt: 'lowpass' }),
    ],
    // Still. Only the leaves.
    gift_gale_leaves: [air(1100, 500, 0.7, 0.07, 0, { a: 0.2, flt: 'lowpass' }), ...[0.12, 0.3, 0.42, 0.63, 0.8, 1.04].map((at, i) => air(2600 + (i % 3) * 500, 1900, 0.05, 0.05 - i * 0.004, at, { a: 0.02 }))],
  },
};
