// Overgrown Sanctuary: its creatures and what they leave.
import { K, type Pix } from '../draw';
import { WHITE, type FoePainter, type ThingPainter } from './kit';

const MOSS = '#6f9a4a';
const MOSSD = '#3a5a34';
const MOSSL = '#a8c86a';
const MOSSH = '#cfe39a';
const SKIN = '#e8b098';
const SKIND = '#b57a6c';
const DUST = '#c9bca1';

/** A big bare foot, seen from in front; (x, y) = its upper left corner. */
function foot(p: Pix, x: number, y: number, lift = 0): void {
  p.rect(x + 1, y - lift - 2, 2, 2, SKIND);
  p.rect(x, y - lift, 5, 2, SKIN);
  p.px(x + 1, y - lift + 1, SKIND);
  p.px(x + 3, y - lift + 1, SKIND);
}
/** A sole with its toes: it lies on its back. */
function sole(p: Pix, x: number, y: number): void {
  p.rect(x, y, 4, 4, SKIN);
  p.rect(x + 1, y + 2, 2, 2, SKIND);
  for (const i of [0, 2]) p.px(x + i, y - 1, SKIN);
}
/** The one leaf on its head, on a stalk: up like a feather, lying to one side, or nodding. */
function leaf(p: Pix, x: number, y: number, q: 'up' | 'side' | 'nod'): void {
  p.line(x, y, x, y - 2, MOSSD);
  if (q === 'up') { p.poly([x - 1, y - 6, x + 1, y - 7, x + 3, y - 5, x + 1, y - 2, x - 1, y - 3], MOSSL); p.line(x, y - 3, x + 1, y - 6, MOSSD); }
  else if (q === 'side') { p.poly([x, y - 3, x + 3, y - 4, x + 7, y - 2, x + 4, y, x + 1, y - 1], MOSSL); p.line(x + 1, y - 2, x + 5, y - 2, MOSSD); }
  else { p.poly([x, y - 3, x + 2, y - 5, x + 5, y - 5, x + 5, y - 3, x + 3, y - 1, x + 1, y - 1], MOSSL); p.line(x + 1, y - 2, x + 4, y - 4, MOSSD); }
}
/** The shaggy tuft, w x h round (cx, cy): hair hangs over a dark gap, out of which it looks. `face` = the row of the gap, -1: none. */
function tuft(p: Pix, cx: number, cy: number, w: number, h: number, face: number): void {
  const top = cy - h;
  p.ell(cx, cy, w, h, MOSS);
  // The underside, ragged.
  for (let x = Math.ceil(cx - w); x < cx + w; x++) for (let y = Math.floor(cy); y < cy + h + 2; y++) {
    if (p.get(x, y) !== MOSS) continue;
    if (y > cy + h * 0.45 + ((x * 5) % 3) * 0.6) p.px(x, y, '#507a40');
  }
  for (let x = Math.ceil(cx - w) + 1; x < cx + w - 1; x += 3) { const y = cy + h * Math.sqrt(Math.max(0, 1 - ((x + 0.5 - cx) / w) ** 2)); p.rect(x, Math.floor(y), 1, 2, '#507a40'); }
  // Wild ends to both sides.
  for (const [dy, n] of [[-1, 1], [2, 1]] as const) { p.px(cx - w - n + 0.5, cy + dy, MOSS); p.px(cx + w + n - 1, cy + dy, '#507a40'); }
  // The light cap, its fringe in locks of different length.
  for (let x = Math.ceil(cx - w); x < cx + w; x++) for (let y = Math.floor(top); y < cy; y++) {
    if (p.get(x, y) !== MOSS) continue;
    if (y < top + h * 0.62 + [1, 2, 0, 2, 1][(x + 5) % 5]! * 0.8 - Math.max(0, x - cx) * 0.25) p.px(x, y, MOSSL);
  }
  for (const [dx, dy] of [[-0.45, 0.34], [-0.2, 0.2], [-0.55, 0.62]] as const) { p.px(cx + dx * w, top + dy * h, MOSSH); p.px(cx + dx * w + 1, top + dy * h, MOSSH); }
  for (const [dx, dy] of [[0.5, 0.75], [0.15, 0.8]] as const) p.px(cx + dx * w, top + dy * h, MOSS);
  if (face >= 0) for (let x = Math.ceil(cx - w * 0.72); x < cx + w * 0.72 - 0.5; x++) { p.rect(x, face, 1, 3, MOSSD); if (x % 3 === 1) p.px(x, face, MOSSL); }
}

export const FOES: FoePainter[] = [
  {
    id: 'd01_mossling', w: 16, h: 18, shadow: 5, noShadow: ['bump'],
    poses: ['rest', 'walk', 'back', 'step', 'bump', 'sit', 'dead', 'peek', 'hurt'],
    paint(p, q) {
      if (q === 'dead' || q === 'peek') {
        // On its back: a flat cushion, both soles up in the air, the leaf lying beside it.
        tuft(p, 8, 13, 6.6, 3.6, -1);
        sole(p, 2, q === 'peek' ? 7 : 5);
        sole(p, 10, 5);
        return () => {
          if (q === 'peek') { p.rect(6, 11, 4, 3, WHITE); p.rect(8, 12, 2, 2, K); p.rect(6, 10, 4, 1, MOSSD); }
          else { p.rect(4, 12, 3, 1, K); p.rect(9, 12, 3, 1, K); p.px(8, 14, SKIND); }
        };
      }
      if (q === 'back') {
        // It sits where it fell, feet stretched out in front, and does not know where it is.
        tuft(p, 8, 10, 6.4, 5, 9);
        leaf(p, 8, 5, 'side');
        sole(p, 1, 13);
        sole(p, 11, 13);
        return () => { for (const x of [4, 9]) { p.px(x, 9, WHITE); p.px(x + 2, 9, WHITE); p.px(x + 1, 10, WHITE); p.px(x, 11, WHITE); p.px(x + 2, 11, WHITE); } };
      }
      if (q === 'bump') {
        // Head first, both feet off the ground behind it.
        p.rect(2, 3, 5, 2, SKIN); p.rect(3, 5, 2, 2, SKIND);
        p.rect(9, 2, 5, 2, SKIN); p.rect(10, 4, 2, 3, SKIND);
        tuft(p, 8, 11, 6.4, 5, 12);
        return () => { p.rect(4, 13, 3, 1, WHITE); p.rect(9, 13, 3, 1, WHITE); p.px(1, 7, MOSSL); p.px(14, 6, MOSSL); p.px(0, 10, MOSSL); };
      }
      const tall = q === 'step' || q === 'sit';
      const y = q === 'walk' ? 9 : q === 'hurt' ? 11 : tall ? 10 : 10;
      foot(p, 2, 15, q === 'step' ? 2 : 0);
      foot(p, 9, 15, q === 'walk' ? 2 : 0);
      tuft(p, 8, y, q === 'hurt' ? 6.8 : 6, q === 'hurt' ? 3.6 : 5, y - 1);
      leaf(p, q === 'walk' ? 7 : 8, y - 4, tall ? 'up' : q === 'hurt' ? 'side' : 'nod');
      return () => {
        const e = y - 1;
        if (q === 'hurt') { for (const x of [4, 9]) { p.px(x, e, WHITE); p.px(x + 1, e + 1, WHITE); p.px(x + 2, e, WHITE); } return; }
        // Two glints under the fringe; before it runs they are wide open.
        for (const x of [5, 9]) {
          if (tall) { p.rect(x - 1, e - 1, 3, 4, WHITE); p.rect(x, e + 1, 1, 2, K); }
          else { p.rect(x, e, 2, 2, WHITE); p.px(x + 1, e + 1, K); }
        }
        if (q === 'step') { p.rect(1, 17, 2, 1, DUST); p.rect(14, 17, 2, 1, DUST); }
      };
    },
  },
];
export const THINGS: ThingPainter[] = [
  // Two bare feet that run off without the rest.
  {
    id: 'moss_feet', w: 14, h: 8, frames: 2,
    paint(p, f) { foot(p, 1, 5, f ? 2 : 0); foot(p, 8, 5, f ? 0 : 2); },
  },
];
