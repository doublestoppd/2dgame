// The dog's head, from the front, for the pictures of files d_*.ts: the shapes of `dog` in cast.ts (same 64 x 64 box),
// with smooth edges, any light, eyes that look somewhere, and ears and brows that act.

import { RAMPS, type Ramp, type Sheet } from './kit';
import { pen, piece, type Pen } from './d_tools';

export interface DogRamps { tan: Ramp; cream: Ramp; ear: Ramp }
export const DAY: DogRamps = { tan: RAMPS.tan, cream: RAMPS.cream, ear: RAMPS.ear };
export interface DogLook {
  /** Colours of the eyes on the left and right of the picture. */
  left?: 'blue' | 'brown'; right?: 'blue' | 'brown';
  /** Where he looks, in units of the box. */
  gaze?: readonly [number, number];
  shut?: boolean; panting?: boolean;
  /** Each ear, 0 hanging to 1 pricked. */
  ears?: readonly [number, number];
}
const INK = '#2f1c26', DARK = '#1c1018';

export function dogHead(p: Sheet, ox: number, oy: number, k: number, turn: number, r: DogRamps = DAY, look: DogLook = {}, ink = INK): Pen {
  const at = (s: Sheet): Pen => pen(s, ox, oy, k, turn, 32, 27);
  const { tan, cream, ear } = r, [gx, gy] = look.gaze ?? [0, 0];
  // Three spikes of hair, the middle one highest.
  for (const [x, dx, h] of [[28, -3.4, 5.4], [36, 3.4, 5.4], [32, 0.6, 8]] as const) piece(p, (s) => at(s).stroke([x, 13, x + dx * 0.4, 9, x + dx, 8.6 - h], [6, 4, 0.8], tan[2]!), ink);
  piece(p, (s) => {
    const c = at(s);
    c.blob([18, 12, 24, 8.4, 32, 7.4, 40, 8.4, 46, 12, 50, 20, 51, 28, 48.6, 37, 43, 43.6, 32, 46, 21, 43.6, 15.4, 37, 13, 28, 14, 20], tan[2]!);
    s.inside((q) => { const d = at(q); d.blob([15, 26, 16, 17, 21, 11.4, 29, 9.4, 38, 11, 33, 15, 27, 18, 23, 23, 18, 26], tan[3]!); d.blob([47, 13, 52, 21, 52, 34, 45, 44, 38, 46, 44, 38, 46.6, 28, 46, 20], tan[1]!); });
  }, ink);
  const c = at(p);
  // Blaze and muzzle in one.
  c.blob([32, 10.6, 33.8, 15, 34.8, 22, 37.4, 27.4, 43, 31.4, 45.6, 37.6, 44, 43.6, 39, 47.4, 32, 48.8, 25, 47.4, 20, 43.6, 18.4, 37.6, 21, 31.4, 26.6, 27.4, 29.2, 22, 30.2, 15], cream[2]!);
  p.map((x, y, o) => {
    if (o !== cream[2]) return undefined;
    const [u, v] = c.back(x + 0.5, y + 0.5);
    if (v < 9 || v > 50 || Math.abs(u - 32) > 15) return undefined;
    return ((u - 30.6) / 13) ** 2 + ((v - 37) / 9.4) ** 2 > 1 && v > 33 ? cream[1]! : undefined;
  });
  c.blob([21.6, 36.4, 23.4, 32.6, 27, 31, 26.4, 34.4, 24.4, 37.6, 22.4, 39.4], cream[3]!);
  // Eyes: round, dark, wet. The colour is a ring round a large pupil.
  for (const m of [0, 1]) {
    const ex = m ? 40.2 : 23.8, ey = 26.4, col = (m ? look.right : look.left) ?? 'brown';
    // A pale spot of brow, higher towards the middle: he is always asking something.
    c.stroke(m ? [37.6, 18.6, 40.4, 18.8, 42.6, 20.6] : [21.4, 20.6, 23.6, 18.8, 26.4, 18.6], [1.2, 2.6, 1.2], m ? tan[3]! : cream[2]!);
    if (look.shut) { c.stroke([ex - 3.6, ey, ex, ey + 2.6, ex + 3.6, ey], [1, 1.7, 1], DARK); continue; }
    // The coloured ring turns with the pupil; a sliver of white is left on the side he looks away from.
    const blue = col === 'blue', ix = ex + gx * 0.8, iy = ey + gy * 0.3;
    c.ell(ex, ey, 4, 4.6, DARK); c.ell(ex, ey, 3.1, 3.7, '#f6e3bc');
    c.ell(ix, iy, 3.2, 3.8, blue ? '#4a7ccc' : '#6c3f26'); c.ell(ix, iy + 1.3, 2.3, 1.9, blue ? '#8ab4ff' : '#a06a3a');
    c.ell(ix, iy, 1.9, 2.3, DARK);
    c.dot(ix - 1.6, iy - 2.6, '#ffffff', Math.max(1, Math.round(k * 1.9)), Math.max(1, Math.round(k * 1.9)));
  }
  // Nose and mouth.
  if (look.panting) { c.blob([28.4, 42, 35.6, 42, 35, 46.6, 32, 48, 29, 46.6], '#6a2c38'); c.blob([29.6, 43.6, 34.4, 43.6, 34, 48.4, 32, 49.6, 30, 48.4], '#f1909c'); }
  c.stroke([32, 36, 32, 41.4], [1, 1], ear[0]!);
  c.curve([24.4, 39.4, 27.6, 42, 32, 41.4, 36.4, 42, 39.6, 39.4], ear[0]!);
  c.blob([27, 32.4, 29.4, 30.6, 34.6, 30.6, 37, 32.4, 35.4, 36, 32, 37.8, 28.6, 36], '#2a1f26');
  c.blob([28.6, 32, 30.2, 31.2, 32.2, 31.6, 31, 33.2, 29, 33.4], '#8c7a88');
  // Ears: high on the head, hanging past the jaw, widest near the bottom.
  for (const m of [0, 1]) piece(p, (s) => {
    const e = at(s), a = look.ears?.[m] ?? 0, f = (v: readonly number[]): number[] => v.map((q, i) => (i % 2 ? q - a * (q > 15 ? 5 * (q / 43) : 3) : m ? 64 - q + (q < 14 ? a * 2.4 : 0) : q - (q < 14 ? a * 2.4 : 0)));
    e.blob(f([22.4, 10.4, 17, 8, 11.6, 11.4, 7.4, 20, 4.8, 31, 5.8, 40.6, 10, 44.4, 14.4, 42, 17, 34, 17, 23.6, 21.4, 16.6]), m ? ear[1]! : ear[2]!);
    s.inside((q) => { const d = at(q); if (m) d.blob(f([4, 24, 3, 42, 11, 47, 14, 43, 9, 40, 8, 31, 9, 22]), ear[0]!); else { d.blob(f([14, 12.4, 17.4, 11.4, 15.6, 17, 12, 24, 10.6, 32, 8.4, 33, 8.2, 25, 10.4, 17]), ear[3]!); d.blob(f([17.6, 22, 17.8, 36, 13, 45, 8, 45, 12.8, 39, 14.4, 30]), ear[1]!); } });
  }, ink);
  return c;
}
