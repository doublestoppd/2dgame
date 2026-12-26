// Sunken Palace: its creatures and what they leave.
import { K, type Pix } from '../draw';
import { limb, tone, WHITE, type FoePainter, type ThingPainter } from './kit';

const CLAY = tone('#f0ece0');
const CLAYD = '#b9c4cc';
const BLUE = '#3f6fae';
const O = tone('#e07a5a');
/** The jar standing, its foot at the bottom of the picture. */
function jar(p: Pix, x = 12, y = 10): void {
  p.ball(x, y + 7, 7, 6, CLAY.b, CLAYD, '#ffffff');
  p.rect(x - 3, y - 1, 6, 4, CLAY.b);
  p.rect(x + 1, y - 1, 2, 4, CLAYD);
  p.rect(x - 4, y - 2, 8, 1, CLAY.b);
  p.rect(x - 3, y + 12, 7, 1, CLAYD);
  for (let i = -6; i < 6; i++) {
    p.px(x + i, y + 5, BLUE);
    if (i % 3 !== 0) p.px(x + i, y + 9, BLUE);
    if ((i + 6) % 3 === 1) { p.px(x + i, y + 7, BLUE); p.px(x + i, y + 6, BLUE); }
  }
  p.line(x + 3, y + 1, x + 5, y + 4, '#8f9aa8');
}
/** The jar on its side, its mouth to the left; the band of waves turns with it. */
function lying(p: Pix, turn: number): void {
  p.ball(14, 16, 7.4, 6, CLAY.b, CLAYD, '#ffffff');
  p.rect(4, 13, 5, 6, CLAY.b);
  p.rect(4, 17, 5, 2, CLAYD);
  p.rect(3, 12, 1, 8, CLAY.b);
  p.rect(21, 13, 1, 6, CLAYD);
  for (let y = 10; y < 22; y++) {
    p.px(12, y, BLUE);
    if ((y + turn * 2) % 4 < 2) { p.px(16, y, BLUE); p.px(15, y, BLUE); }
  }
}
const face = (p: Pix, x: number, y: number): void => { for (const dx of [0, 4]) { p.rect(x + dx, y, 2, 2, WHITE); p.px(x + dx + 1, y + 1, K); } };

export const FOES: FoePainter[] = [
  {
    id: 'd02_tidecrawler', w: 24, h: 24, shadow: 6,
    poses: ['rest', 'walk', 'wind', 'attack', 'hidden', 'peek', 'drum', 'roll', 'roll2', 'dizzy', 'hurt', 'bare', 'bare2', 'bare_wind', 'bare_attack', 'bare_hurt'],
    paint(p, q) {
      const y = 10;
      if (q.startsWith('bare')) {
        // Out of its jar: a soft head on six short arms.
        const up = q === 'bare_wind' ? -1 : 0;
        const wide = q === 'bare_attack' ? 1.7 : q === 'bare2' ? 0.7 : 1;
        for (const [x, s] of [[6, -3], [9, -1], [14, 1], [17, 3]] as const) {
          if (q === 'bare_wind' && Math.abs(s) === 3) limb(p, [[x, 14], [x + s, 9], [x + s * 0.7, 4]], O.b, O.d);
          else limb(p, [[x, 15], [x + s * wide, 18], [x + s * 1.6 * wide, 21 - (q === 'bare2' && s % 3 === 0 ? 2 : 0)]], O.b, O.d);
        }
        p.ball(12, 11 + up + (q === 'bare_hurt' ? 3 : 0), 6 + (q === 'bare_hurt' ? 1 : 0), q === 'bare_hurt' ? 4.6 : 6.4, O.b, O.d, O.l);
        return () => {
          if (q === 'bare_hurt') { for (const x of [8, 14]) { p.rect(x, 14, 3, 1, K); } p.rect(11, 17, 3, 2, K); return; }
          p.rect(9, 11 + up, 2, 3, WHITE); p.rect(14, 11 + up, 2, 3, WHITE); p.px(10, 13 + up, K); p.px(14, 13 + up, K);
          if (q === 'bare_attack') p.rect(11, 15, 3, 2, K);
          else p.rect(11, 16 + up, 3, 1, K);
        };
      }
      if (q === 'roll' || q === 'roll2' || q === 'dizzy') {
        const t = q === 'roll2' ? 1 : 0;
        lying(p, t);
        if (q === 'dizzy') { limb(p, [[5, 15], [1, 17], [2, 21]], O.b, O.d); limb(p, [[5, 17], [4, 21], [7, 22]], O.b, O.d); p.ball(5, 14, 3, 3, O.b, O.d, O.l); }
        return () => {
          if (q === 'dizzy') { p.px(3, 13, K); p.px(5, 13, K); p.px(4, 14, K); for (const [x, yy] of [[2, 7], [7, 5], [12, 6]] as const) { p.px(x, yy, '#ffd25a'); p.px(x + 1, yy, WHITE); } return; }
          // Only the eyes in the dark of its mouth.
          p.rect(4, 14, 3, 4, K); p.px(5, 14 + t * 2, WHITE); p.px(5, 16 - t * 2, WHITE);
        };
      }
      const jy = q === 'hurt' ? y + 1 : y;
      if (q === 'rest' || q === 'walk' || q === 'drum') {
        const w = q === 'walk' ? 1 : 0;
        p.ball(12, 5 + w, 4.6, 4.2, O.b, O.d, O.l);
        if (q === 'drum') { limb(p, [[8, 8], [4, 9], [4, 14], [6, 16]], O.b, O.d); limb(p, [[16, 8], [21, 7], [20, 3]], O.b, O.d); }
        else { limb(p, [[8, 8], [4, 9 + w], [3 - w, 12 + w], [5 - w * 2, 13 + w * 5]], O.b, O.d); limb(p, [[16, 8], [20, 8 + w], [21 + w, 5 + w * 7]], O.b, O.d); }
        p.rect(9, 7, 6, 3, O.b);
      } else if (q === 'wind') {
        p.ball(12, 5, 5.4, 4.6, O.l, O.b, '#ffd8c0');
        limb(p, [[8, 8], [4, 5], [5, 2]], O.b, O.d);
        limb(p, [[16, 8], [20, 5], [19, 2]], O.b, O.d);
      } else if (q === 'attack') {
        p.ball(12, 6, 4.4, 3.6, O.b, O.d, O.l);
        limb(p, [[8, 9], [3, 13], [1, 19]], O.b, O.d);
        limb(p, [[16, 9], [21, 13], [22, 19]], O.b, O.d);
      } else if (q === 'peek') p.ball(12, 7, 4.4, 3.2, O.b, O.d, O.l);
      else if (q === 'hurt') { p.ball(12, 7, 5.4, 2.8, O.b, O.d, O.l); limb(p, [[7, 9], [3, 6], [1, 7]], O.b, O.d); limb(p, [[17, 9], [21, 6], [22, 7]], O.b, O.d); }
      jar(p, 12, jy);
      if (q === 'rest' || q === 'attack' || q === 'walk') { limb(p, [[10, 9], [9, 12], [10, 15]], O.l, O.d); limb(p, [[14, 9], [15, 12]], O.b, O.d); }
      return () => {
        if (q === 'hidden') { p.rect(9, y - 2, 6, 1, K); return; }
        if (q === 'hurt') { for (const x of [9, 13]) { p.rect(x, 6, 2, 1, K); } p.rect(11, 8, 2, 1, K); return; }
        const e = q === 'peek' ? 5 : q === 'walk' ? 6 : 5;
        face(p, 9, e);
        if (q === 'peek') { p.px(8, 8, '#ffd8c0'); p.px(15, 8, '#ffd8c0'); }
        if (q === 'wind') { p.px(11, 8, K); p.px(12, 8, K); }
        if (q === 'attack') p.rect(11, 8, 2, 2, K);
        if (q === 'rest') { p.px(3, 13, '#ffd8c0'); p.px(21, 6, '#ffd8c0'); }
      };
    },
  },
];
export const THINGS: ThingPainter[] = [
  // A puddle of ink: it creeps outwards, with a violet shine, and dries from the edge.
  {
    id: 'ink', w: 40, h: 26, frames: 3, rim: false,
    paint(p, f) {
      for (const [x, y, r] of [[20, 13, 9], [11, 11, 5], [29, 15, 6], [14, 18, 5], [26, 8, 5]] as const) p.ell(x, y, r + f * 0.6, r * 0.66 + f * 0.4, '#1f1a34');
      for (const [x, y, r] of [[20, 13, 7], [12, 11, 3], [28, 15, 4]] as const) p.ell(x, y, r, r * 0.6, '#2f2a50');
      for (const [x, y] of [[15, 9], [16, 9], [24, 12], [11, 10], [27, 14], [18, 16]] as const) p.px(x + f, y, '#6a5ab0');
      p.px(5 - f, 7, '#1f1a34'); p.px(36, 19 + f, '#1f1a34'); p.px(33, 5, '#1f1a34');
    },
  },
  // Its jar, empty, still rocking.
  { id: 'jar', w: 18, h: 20, frames: 4, paint(p, f) { const s = [0, 1, 0, -1][f]!; jar(p, 9 + s, 5); return () => { p.rect(6 + s, 3, 6, 1, K); }; } },
  { id: 'shards', w: 18, h: 9, frames: 1, paint(p) { p.poly([1, 7, 4, 2, 7, 7], CLAY.b); p.poly([8, 8, 10, 4, 14, 6, 13, 8], CLAYD); p.rect(14, 5, 3, 3, CLAY.b); p.px(4, 5, BLUE); p.px(5, 5, BLUE); p.px(11, 6, BLUE); p.px(15, 6, BLUE); } },
];
