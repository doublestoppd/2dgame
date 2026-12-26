// The signs on the eight ancient tablets: each is the emblem of its spell, cut into the stone as channels two pixels
// wide. The light runs through them from the bottom to the top, so every pixel of a sign has its turn. No pictures here,
// only numbers: the stone (tablet.ts), the light of the charge and the pictures of the gift (../fx/tablet) all ask.

import type { SPELL_INK } from './spellart';

export type SpellId = keyof typeof SPELL_INK;
type Line = readonly (readonly [number, number])[];
interface Cut { lines: readonly Line[]; /** Full shapes: rows of [x, y, width]. */ fill?: readonly (readonly [number, number, number])[] }

/** The picture of a tablet, in pixels. */
export const TABLET_W = 48, TABLET_H = 44;
/** Pictures of the light running into the sign; after them BREATH pictures of the full sign, then the rest that stays. */
export const FILL = 20, BREATH = 4, REST = FILL + 1 + BREATH;
/** A sign is this large, and sits here in the picture of a tablet (48 x 44). */
export const SIGN = { w: 27, h: 24, x: 11, y: 6 };

const round = (cx: number, cy: number, rx: number, ry: number, from = 0, to = Math.PI * 2, n = 28): Line =>
  Array.from({ length: n + 1 }, (_, i) => { const a = from + ((to - from) * i) / n; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry] as const; });
const close = (l: Line): Line => [...l, l[0]!];
const lozenge = (x: number, y: number, r: number): Line => close([[x, y - r], [x + r, y], [x, y + r], [x - r, y]]);
/** Somebody standing: a round head, a coat, one arm up with the wand (`side` -1 left, 1 right). */
const figure = (x: number, side: number): Line[] => [round(x, 6, 2.6, 2.6, 0, Math.PI * 2, 14), [[x, 10], [x - 3.5, 22], [x + 3.5, 22], [x, 10]], [[x, 13], [x + side * 5, 9], [x + side * 5, 2]]];

const CUTS: Record<SpellId, Cut> = {
  // A tall tongue with a smaller one inside it.
  flame: { lines: [[[13, 23], [8, 22], [4.5, 18], [4, 13.5], [6, 9.5], [8.6, 12], [9.5, 7], [13, 0.5], [14.5, 5], [18, 9], [19.4, 7.5], [21.6, 12], [21.6, 17], [18.5, 21.5], [13, 23]], [[13, 19.5], [10.4, 17.4], [11, 14.4], [13.2, 11], [15.4, 14.4], [15.8, 17.4], [13, 19.5]]] },
  // A flake with six arms and barbs on every one.
  frost: { lines: [[[13, 23], [13, 0]], [[3, 6], [23, 17]], [[3, 17], [23, 6]], [[9.5, 2], [13, 5], [16.5, 2]], [[9.5, 21], [13, 18], [16.5, 21]], [[3, 10.5], [7, 8.5], [6.4, 4]], [[23, 10.5], [19, 8.5], [19.6, 4]], [[3, 12.5], [7, 14.5], [6.4, 19]], [[23, 12.5], [19, 14.5], [19.6, 19]]] },
  // A block that hangs over the floor, and what holds it there.
  telekinesis: { lines: [close([[7, 1.5], [19, 1.5], [19, 12], [7, 12]]), [[13, 1.5], [13, 6.5]], [[2, 22.5], [24, 22.5]], [[7, 19.5], [7, 16]], [[13, 19.5], [13, 15.5]], [[19, 19.5], [19, 16]], [[2, 19], [2, 9]], [[24, 19], [24, 9]]] },
  // Two gusts that curl over at the end.
  gale: { lines: [[[1, 11], [17, 11], ...round(18, 6.5, 5, 4.6, Math.PI / 2, -Math.PI * 0.95, 16), [15.5, 7.4]], [[4, 15], [18, 15], ...round(18.6, 18.8, 4.2, 3.8, -Math.PI / 2, Math.PI * 0.85, 14)], [[1, 19], [11, 19]], [[3, 6.6], [9, 6.6]]] },
  // One stroke, thick in the middle.
  lightning: { lines: [close([[18, 0.5], [6, 13], [12, 13], [8, 23], [21, 9.4], [14.6, 9.4], [18, 0.5]]), [[15, 4.5], [10, 11]], [[13.6, 11.4], [16, 11.4]], [[12, 17], [15, 12.6]]] },
  // An open eye, and what it sees goes out from it.
  revelation: { lines: [close([[1, 12], [6, 7.6], [13, 5.8], [20, 7.6], [25, 12], [20, 16.4], [13, 18.2], [6, 16.4]]), round(13, 12, 3.7, 3.7, 0, Math.PI * 2, 18), [[13, 0], [13, 2.8]], [[5, 1.6], [7, 4.2]], [[21, 1.6], [19, 4.2]], [[13, 23], [13, 21.2]], [[5, 22.4], [7, 19.8]], [[21, 22.4], [19, 19.8]]] },
  // Here, and there.
  blink: { lines: [lozenge(7, 16.5, 6), lozenge(19, 6.5, 6), [[13, 13], [13.2, 12.8]], [[7, 16.5], [7.2, 16.5]], [[19, 4.8], [19, 8]], [[17.4, 6.5], [20.6, 6.5]], [[17, 18.6], [21, 14.6]], [[5, 8.4], [9, 4.4]]] },
  // Two who stand face to face and are the same.
  echo: { lines: [...figure(7, 1), ...figure(20, -1)] },
};

export interface Sign {
  /** Every pixel of it: x, y in the sign, and its turn from 0 (first) to 1 (last). */
  cells: { x: number; y: number; at: number }[];
  has(x: number, y: number): boolean;
}
const made = new Map<SpellId, Sign>();

export function signOfSpell(id: SpellId): Sign {
  const known = made.get(id);
  if (known) return known;
  const { w, h } = SIGN;
  const on = new Uint8Array(w * h);
  const put = (x: number, y: number): void => {
    // Two pixels wide, so that it reads from the other end of the room.
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
      const X = Math.floor(x) + dx, Y = Math.floor(y) + dy;
      if (X >= 0 && Y >= 0 && X < w && Y < h) on[Y * w + X] = 1;
    }
  };
  for (const l of CUTS[id].lines) for (let i = 0; i + 1 < l.length; i++) {
    const [x0, y0] = l[i]!, [x1, y1] = l[i + 1]!, n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2));
    for (let k = 0; k <= n; k++) put(x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n);
  }
  for (const [x, y, n] of CUTS[id].fill ?? []) for (let i = 0; i < n; i++) put(x + i, y);
  // The light comes in from below and follows the channels. What hangs by itself is reached when the light is as high as
  // its lowest point.
  const far = new Float32Array(w * h).fill(1e9);
  const from: number[] = [];
  const spread = (): void => {
    while (from.length > 0) {
      from.sort((p, q) => far[q]! - far[p]!);
      const i = from.pop()!, x = i % w, y = (i / w) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const X = x + dx, Y = y + dy, j = Y * w + X;
        if ((!dx && !dy) || X < 0 || Y < 0 || X >= w || Y >= h || !on[j]) continue;
        // (Upwards it goes at once, sideways and back down it takes its time.)
        const d = far[i]! + (dy < 0 ? 1 : dy === 0 ? 1.15 : 1.5);
        if (d < far[j]! - 1e-4) { far[j] = d; from.push(j); }
      }
    }
  };
  for (let y = h - 1; y >= 0; y--) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (!on[i] || far[i]! < 1e8) continue;
    far[i] = h - 1 - y;
    from.push(i);
    spread();
  }
  let most = 1;
  for (let i = 0; i < on.length; i++) if (on[i]) most = Math.max(most, far[i]!);
  const cells: Sign['cells'] = [];
  for (let i = 0; i < on.length; i++) if (on[i]) cells.push({ x: i % w, y: (i / w) | 0, at: far[i]! / most });
  cells.sort((p, q) => p.at - q.at);
  const sign: Sign = { cells, has: (x, y) => x >= 0 && y >= 0 && x < w && y < h && on[y * w + x] === 1 };
  made.set(id, sign);
  return sign;
}
