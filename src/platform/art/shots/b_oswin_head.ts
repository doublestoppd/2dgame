// Oswin's head from the side, one drawing for every picture that shows him so. It is thought out upright and looking
// to the right, around the middle of the skull (u forward, v down, skull 26 across), and laid wherever a picture wants it.

import { area } from './b_flesh';
import { mix, Sheet, type Ramp } from './kit';

export type Lay = (...pts: number[]) => number[];
/** Puts head units on a sheet: the middle of the skull at (x, y), turned by `turn` radians, `z` times as large. */
export const laid = (x: number, y: number, turn = 0, z = 1): Lay => (...pts) => {
  const c = Math.cos(turn) * z, s = Math.sin(turn) * z, out: number[] = [];
  for (let i = 0; i < pts.length; i += 2) out.push(x + pts[i]! * c - pts[i + 1]! * s, y + pts[i]! * s + pts[i + 1]! * c);
  return out;
};

/** Without hat, eye or outline. `beard` is its outline in the same units; `skin` and `hair` go from deep to light. */
export function oswinHead(p: Sheet, T: Lay, z: number, skin: Ramp, hair: Ramp, beard: readonly number[], blush = '#d9705e'): void {
  const w = (...v: number[]): number[] => v.map((n) => n * z);
  // Skull and face in one shape: high bare forehead, a step under the brow, cheek and jaw.
  p.blob(T(-1, -14, 6, -13, 11, -8.5, 13, -3, 12.5, 2, 13, 7, 12.5, 12, 8, 16, 0, 15, -8, 10, -12, 2, -11, -7, -7, -12), skin[2]!);
  area(p, T(-14, -14, -3, -12, 1, -6, 2, 2, 3, 9, 8, 18, -14, 18), () => skin[1]);
  area(p, T(3, -14, 9, -12, 13, -7, 11, -5, 7, -8), () => skin[3]);
  // The cheek, which is always a little red.
  area(p, T(5, 5, 9, 4.5, 11, 7, 9, 10, 5, 9), () => mix(skin[2]!, blush, 0.22));
  // The hair he has goes round the back from ear to ear.
  p.blob(T(-3, -12, -9, -17, -17, -11, -20, 1, -19, 10, -12, 16, -6, 15, -4, 8, -4.5, 1, -3, -5), hair[2]!);
  p.stroke(T(-5, -9, -9, -3, -9, 5, -8, 13), w(1, 2.6, 2.6, 1), hair[1]!);
  p.stroke(T(-10, -8, -13, 0, -12, 10), w(1, 2, 1), hair[1]!);
  // Ear.
  p.blob(T(-3, -1, 0, -1.6, 1.6, 1.6, 0.4, 5.6, -2, 6.4, -3.4, 3), skin[2]!); p.stroke(T(-1.4, 1, -0.2, 2.6, -1.4, 4.4), w(1, 1.4, 1), skin[0]!);
  // Beard: one mass, with the shade under it and three long parts.
  p.blob(T(...beard), hair[2]!);
}

/** The parts that lie over the beard, and make him himself: whiskers, that nose, that brow. */
export function oswinFeatures(p: Sheet, T: Lay, z: number, skin: Ramp, hair: Ramp, blush = '#d9705e'): void {
  const w = (...v: number[]): number[] => v.map((n) => n * z);
  // Moustache: it stands away from the beard, with a line of shade under it.
  p.stroke(T(14.4, 13.2, 11, 16, 6, 18.4, 0.6, 18.6), w(3, 5, 4, 0.8), hair[0]!);
  p.stroke(T(14.6, 11, 11, 13.4, 6, 16, 0, 16.4), w(4.4, 6.6, 5, 0.8), hair[3]!);
  // Nose: a ball on a short bridge.
  const pink = mix(skin[2]!, blush, 0.45);
  p.blob(T(11, 0, 13.6, 1.6, 18, 3.4, 20, 7, 18, 10.6, 13.6, 11, 11, 8), pink);
  area(p, T(10, 7, 14, 8.6, 18.6, 8.4, 22, 8, 18, 14, 10, 12), () => mix(skin[1]!, mix(blush, '#5a2434', 0.3), 0.35));
  p.blob(T(15, 4, 17.4, 4.4, 18, 6.6, 15.6, 6.6), mix(skin[3]!, mix(blush, '#fff0e4', 0.7), 0.35));
  // Brow: a heavy white tuft that hangs over the eye and off the edge of the face.
  p.blob(T(3, 0.6, 5, -3.6, 10, -5.4, 14.6, -4.6, 17, -1.8, 14, -1, 11, -1.4, 7, -0.8), hair[3]!);
  p.stroke(T(4, 0.6, 8, -0.4, 12, -0.6, 15.6, -1.6), w(1, 1.4, 1.4, 0.8), hair[1]!);
}
