// The dog, large, from the front: his head and his bust in the 64 x 64 box of cast.ts, with smooth edges, any light,
// eyes that look somewhere, and ears and brows that act. The small one is in ../dog.ts, his face beside the words in
// ../dogface.ts; it is one dog. His mark is his odd pair of ears, and it is never mirrored: his RIGHT ear (on the left of a picture
// from the front) is tan and stands up, his LEFT ear is dark brown and hangs. No blaze: his forehead is tan, only the muzzle cream.

import { RAMPS, type Ramp, type Sheet } from './kit';
import { pen, piece, type Pen } from './d_tools';
import { OSWIN_EYES } from '../dogface';

export interface DogRamps { tan: Ramp; cream: Ramp; ear: Ramp }
export const DAY: DogRamps = { tan: RAMPS.tan, cream: RAMPS.cream, ear: RAMPS.ear };
export interface DogLook {
  /** Colours of the eyes on the left and right of the picture. */
  left?: 'blue' | 'brown'; right?: 'blue' | 'brown';
  /** Where he looks, in units of the box. */
  gaze?: readonly [number, number];
  shut?: boolean; panting?: boolean;
  /** He does not know what to make of it: brows up in the middle, a mouth that goes down. */
  unsure?: boolean;
  /** How far each ear is lifted, 0 to 1: the standing one (left in the picture) stretches, the hanging one swings out. */
  ears?: readonly [number, number];
}
const INK = '#2f1c26', DARK = '#1c1018';
/** The pen of his head box: its point (32, 27), between the eyes, falls on (ox, oy). */
export const dogPen = (s: Sheet, ox: number, oy: number, k: number, turn = 0): Pen => pen(s, ox, oy, k, turn, 32, 27);

/** Chest, collar and tag, under the head. */
export function dogBust(p: Sheet, ox: number, oy: number, k: number, turn: number, r: DogRamps = DAY, ink = INK): void {
  const at = (s: Sheet): Pen => dogPen(s, ox, oy, k, turn), { tan, cream } = r, red = RAMPS.collar;
  piece(p, (s) => {
    at(s).blob([10, 80, 12, 64, 15, 53, 21, 46, 43, 46, 49, 53, 52, 64, 54, 80], tan[2]!);
    s.inside((q) => { const d = at(q); d.blob([43, 46, 49, 52, 54, 64, 56, 82, 45, 82, 46, 62], tan[1]!); d.blob([22, 51, 42, 51, 45, 60, 42, 82, 22, 82, 19, 60], cream[2]!); d.blob([39, 51, 43, 51, 46, 60, 43, 82, 36, 82, 40, 62], cream[1]!); });
  }, ink);
  piece(p, (s) => {
    at(s).poly([17, 46, 47, 46, 48.4, 50.6, 41, 54.8, 32, 56, 23, 54.8, 15.6, 50.6], red[1]);
    s.inside((q) => { const d = at(q); d.poly([39, 46, 50, 46, 50, 51, 41, 57, 36, 57], red[0]); d.stroke([17, 50.4, 23.6, 53, 31, 54], [1, 1.2, 0.8], red[2]); });
  }, ink);
  piece(p, (s) => { at(s).ell(32, 57.4, 3.6, 3.6, '#f6d76a'); s.inside((q) => { const d = at(q); d.ell(33.6, 59.4, 2.8, 2, '#d8a63e'); d.ell(30.8, 56, 1.2, 1.1, '#fff8e0'); }); }, ink);
}

export function dogHead(p: Sheet, ox: number, oy: number, k: number, turn: number, r: DogRamps = DAY, look: DogLook = {}, ink = INK): Pen {
  const at = (s: Sheet): Pen => dogPen(s, ox, oy, k, turn);
  const { tan, cream, ear } = r, [gx, gy] = look.gaze ?? [0, 0], [up, out] = look.ears ?? [0, 0];
  // The right ear stands, a triangle with its tip just bent; the skull stands in front of its root.
  piece(p, (s) => {
    at(s).poly([11, 27, 10, 15 - up, 8.4, 6 - up * 2, 8.8, 2.6 - up * 2.4, 10.4, 1.4 - up * 2.6, 14, 3 - up * 1.6, 20.5, 8.6 - up * 0.6, 26, 15, 20, 24], tan[2]!);
    s.inside((q) => { const d = at(q); d.poly([13.6, 24, 12.6, 13 - up, 11.6, 6.4 - up * 2, 16, 9.2 - up, 20.6, 14.4, 18, 24], tan[1]!); d.poly([14.8, 24, 13.8, 12.6 - up, 18, 15.6, 18, 24], tan[0]!); d.stroke([9.8, 18, 9.2, 8 - up * 2, 9.8, 2.4 - up * 2.4], [0.8, 1.3, 0.8], tan[3]!); });
  }, ink);
  piece(p, (s) => {
    const c = at(s);
    // An untidy tuft on the crown, the skull, and a tuft on each cheek.
    c.poly([21, 13, 25.6, 9.4, 24.6, 5, 29, 7.4, 30.6, 2.6, 34, 6.6, 38.6, 4, 38.2, 9, 43, 13], tan[2]!);
    c.blob([12.4, 24, 15, 15.6, 21, 10.6, 32, 8.4, 43, 10.6, 49, 16, 51.4, 24, 51.2, 33, 48, 41, 41, 47, 32, 48, 23, 47, 16, 41, 12.8, 33], tan[2]!);
    c.poly([14.6, 34, 14.6, 43.6, 19.4, 43, 23, 46, 23, 36], tan[2]!); c.poly([49.4, 34, 49.4, 43.6, 44.6, 43, 41, 46, 41, 36], tan[2]!);
    s.inside((q) => {
      const d = at(q);
      d.blob([13.4, 27, 15.4, 17, 21.6, 12, 30, 10.2, 37.6, 11.4, 33, 14.4, 25, 17.4, 19.6, 23, 17, 30, 14.6, 32], tan[3]!); d.poly([29.4, 9, 30.8, 3.6, 32.6, 7, 31.6, 11], tan[3]!);
      d.blob([46, 10, 53, 20, 53, 36, 52, 46, 44, 48, 38, 48, 43.6, 41, 46.6, 32, 47, 22], tan[1]!);
    });
  }, ink);
  // The muzzle: cream, wide and low, a beard in points under it.
  const c = at(p);
  c.blob([27, 30, 32, 26.8, 37, 30, 42.6, 33.6, 45.6, 39.4, 43.6, 45, 38, 48.4, 32, 49.4, 26, 48.4, 20.4, 45, 18.4, 39.4, 21.4, 33.6], cream[2]!);
  piece(p, (s) => {
    const q = at(s);
    q.poly([22, 45, 20.8, 47, 25, 47, 26.4, 50.4, 29.6, 48.6, 32, 52, 34.4, 48.6, 37.6, 50.4, 39, 47, 43.2, 47, 42, 45], cream[2]!); q.poly([33.6, 47.4, 32, 52, 34.4, 48.6, 37.6, 50.4, 39, 47, 43.2, 47, 42, 45, 37, 46], cream[1]!);
  });
  c.blob([44.2, 35, 46, 40, 43.6, 45.4, 38, 48.6, 33, 49.6, 37.4, 45.6, 41, 41, 42.6, 37], cream[1]!);
  c.blob([20.4, 38.6, 22.4, 34.6, 26, 32.4, 25.6, 35.4, 23.4, 38.6, 21.4, 41], cream[3]!);
  // Eyes: tall, dark, wet. The colour is a ring round a large pupil.
  for (const m of [0, 1]) {
    const ex = m ? 41.4 : 22.6, ey = 27.2, blue = (m ? look.right : look.left) === 'blue', f = (v: readonly number[]): number[] => v.map((q, i) => (i % 2 ? q : m ? 64 - q : q));
    // His brows, which do his asking for him.
    if (look.unsure) c.stroke(f([17.4, 21.6, 21.4, 18.8, 26, 17.2]), [1.2, 2.4, 1.4], tan[m ? 0 : 1]!);
    else c.stroke(f([18.6, 20, 22.4, 18.2, 26, 18.8]), [1, 2.2, 1], tan[3]!);
    if (look.shut) { c.stroke([ex - 3.8, ey, ex, ey + 2.6, ex + 3.8, ey], [1, 1.8, 1], DARK); continue; }
    // The coloured ring turns with the pupil; a sliver of white is left on the side he looks away from.
    const ix = ex + gx * 0.8, iy = ey + gy * 0.3;
    c.ell(ex, ey, 4, 5, DARK); c.ell(ex, ey, 3.1, 4.1, gx || gy ? '#f6e3bc' : DARK);
    c.ell(ix, iy, 3.2, 4.2, blue ? OSWIN_EYES.deep : '#5a3320'); c.ell(ix, iy + 1.5, 2.4, 2.1, blue ? OSWIN_EYES.light : '#8e5a34');
    c.ell(ix, iy - 0.2, 1.9, 2.6, DARK);
    c.dot(ix - 1.7, iy - 3, '#ffffff', Math.max(1, Math.round(k * 1.9)), Math.max(1, Math.round(k * 1.9)));
  }
  // Nose and mouth.
  if (look.panting) { c.blob([27, 41.6, 37, 41.6, 36, 46.4, 32, 48.2, 28, 46.4], '#7a2a30'); c.blob([29.2, 43.6, 34.8, 43.6, 34.6, 49, 32, 50.8, 29.4, 49], '#f1909c'); c.stroke([32, 44.6, 32, 48], [0.8, 0.6], '#c4687c'); }
  c.stroke([32, 37, 32, 41], [1, 1], ear[1]!);
  c.curve(look.unsure ? [26.4, 42.8, 29, 41.8, 32, 41, 35, 41.8, 37.6, 42.8] : [25, 40.6, 28.4, 42.6, 32, 41, 35.6, 42.6, 39, 40.6], ear[1]!);
  c.blob([26.8, 33.6, 29, 31.4, 35, 31.4, 37.2, 33.6, 35.6, 37, 32, 38.4, 28.4, 37], '#1f1a24');
  c.blob([28.6, 32.8, 30.2, 32, 32.2, 32.4, 31, 34, 29, 34.2], '#7c6f78');
  // The left ear, dark: folded at the root, it hangs over the side of the head, past the jaw.
  piece(p, (s) => {
    const e = at(s), f = (v: readonly number[]): number[] => v.map((q, i) => { const low = Math.max(0, (v[i % 2 ? i : i + 1]! - 14) / 28) * out; return i % 2 ? q - low * 13 - out * 1.6 : q + low * 5; });
    e.blob(f([39.4, 11.4, 43, 8.4, 48, 7.6, 53.4, 10.4, 59, 18, 62.4, 29, 61.8, 38, 57.4, 43, 53, 39.4, 50.8, 30, 48.4, 21.6, 43.6, 16.6]), ear[2]!);
    s.inside((q) => {
      const d = at(q);
      d.blob(f([57, 12, 60, 18, 64, 29, 63, 39, 57.4, 45, 53, 41, 57.4, 34, 58.6, 24]), ear[1]!); d.blob(f([43.6, 16, 48.6, 20, 51.6, 29, 54.4, 41, 51, 40, 48, 27, 42, 18]), ear[1]!);
      d.blob(f([42, 11.6, 46, 9.2, 51.4, 11, 55.4, 16, 55, 18, 50, 14.4, 45.6, 13.8]), ear[3]!);
    });
  }, ink);
  return c;
}
