// The turning part of a windmill. The tower is a still picture cut into tiles
// (plains.ts, tiles_buildings.ts); the sails are painted here for every step of
// a turn, from their true measure, so they are as long and as sharp lying askew
// as upright. src/platform/mills.ts lays them over the tower.

import { Pix } from './draw';

/** Pictures in one whole turn: 24 to the quarter, less than two pixels at the tips from one to the next. */
export const MILL_STEPS = 96;
/** Seconds for a turn of the great mill. */
const TURN = 10;

export interface Mill {
  /** The tile that says where one stands: the upper left corner of the picture. */
  readonly tile: string;
  readonly w: number;
  readonly h: number;
  /** The axle, in the picture, and the line on which the tower stands. */
  readonly hub: readonly [number, number];
  readonly foot: number;
  /** From the axle to the tip, to where the cloth begins, and how wide the cloth is. */
  readonly long: number;
  readonly from: number;
  readonly wide: number;
  /** Which of the four has been lost: only its splintered stump goes round. */
  readonly lost?: number;
  /** Seconds for a turn, as a part of TURN. */
  readonly pace: number;
}
export const MILLS: readonly Mill[] = [
  { tile: 'mill_00', w: 64, h: 64, hub: [32, 23], foot: 61, long: 20, from: 5.4, wide: 7.6, lost: 1, pace: 1 },
  { tile: 'windmill_tl', w: 32, h: 48, hub: [16, 14], foot: 47, long: 12.6, from: 3.4, wide: 4.6, pace: 0.8 },
];
/** How long the stump of a lost sail is. */
export const STUMP = 12;

const SPAR = '#d2a877', SPARD = '#6b4a2f', LATH = '#a8895c', SEAM = '#dcc899', NEAR = '#ecdcb4', CLOTH = '#f8eccc';

/** Along sail `k` at this step, from the axle outwards. They go round against the clock, the bare spar ahead of the cloth. */
export function sailWay(step: number, k: number): [number, number] {
  const a = k * (Math.PI / 2) - (step / MILL_STEPS) * Math.PI * 2;
  return [Math.sin(a), -Math.cos(a)];
}

/** The sails alone, axle at the hub, for one step of the turn. */
export function paintSails(p: Pix, mill: Mill, step: number): void {
  const [cx, cy] = mill.hub, { long, from, wide } = mill;
  for (let k = 0; k < 4; k++) {
    const [ax, ay] = sailWay(step, k);
    // Every line is one pixel to the row or to the column, whichever way it leans.
    const line = Math.max(Math.abs(ax), Math.abs(ay)), lost = k === mill.lost;
    const laths = [from + (long - from) * 0.36, from + (long - from) * 0.7];
    // (only the box this one lies in)
    const x0 = Math.floor(cx + Math.min(0, ax * long) + Math.min(ay, -ay * wide) - 1), x1 = Math.ceil(cx + Math.max(0, ax * long) + Math.max(ay, -ay * wide) + 1);
    const y0 = Math.floor(cy + Math.min(0, ay * long) + Math.min(-ax, ax * wide) - 1), y1 = Math.ceil(cy + Math.max(0, ay * long) + Math.max(-ax, ax * wide) + 1);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy, t = dx * ax + dy * ay, j = dy * ax - dx * ay;
      if (t < 0 || t > long || j < -line || j > wide) continue;
      if (lost) {
        // broken off slantwise, the stubs of two laths still on it
        if (j < line) { if (t < STUMP + (j < 0 ? 1 : -2)) p.px(x, y, j < 0 ? (t > STUMP - 1 ? '#f0cf98' : SPAR) : SPARD); }
        else if (Math.abs(t - from) <= line / 2 ? j < 4.4 : Math.abs(t - laths[0]!) <= line / 2 && j < 3) p.px(x, y, LATH);
      } else if (j < line) p.px(x, y, j < 0 ? SPAR : SPARD);
      else if (t >= from) p.px(x, y, j > wide - line || t > long - line || t < from + line ? LATH : laths.some((q) => Math.abs(t - q) <= line / 2) ? SEAM : j < line + 1.4 ? NEAR : CLOTH);
    }
    if (lost) {
      // a rag of the cloth: whichever way the stump points, it hangs straight down
      const x = Math.floor(cx + ax * 8.5), y = Math.floor(cy + ay * 8.5), sway = step % 12 < 6 ? 0 : 1;
      p.rect(x - 1, y + 1, 3, 3, CLOTH); p.px(x + 1, y + 2, SEAM); p.px(x + 1, y + 3, SEAM); p.rect(x - 1 + sway, y + 4, 2, 1, NEAR); p.px(x - 1 + sway, y + 5, SEAM);
    }
  }
}

/** The sails alone on a picture of their own. */
export function millSails(mill: Mill, step: number): Pix {
  const p = new Pix(mill.w, mill.h);
  paintSails(p, mill, step);
  return p;
}
/** What is laid over the tower at this step: the sails with their dark edge and the axle, and what they shade of the wall behind them. */
export function millFrame(mill: Mill, tower: Pix, sails: Pix): Pix {
  const out = new Pix(mill.w, mill.h), [cx, cy] = mill.hub;
  for (let i = 0; i < sails.d.length; i++) if (sails.d[i] !== null) out.d[i] = sails.d[i]!;
  out.outline();
  for (let y = 3; y < mill.h; y++) for (let x = 2; x < mill.w; x++) {
    const i = y * mill.w + x, on = tower.d[i];
    if (out.d[i] === null && on != null && on[0] === '#' && sails.d[i - 3 * mill.w - 2] !== null) out.d[i] = MILL_SHADE;
  }
  // the iron head of the axle stands still in the middle of it all
  const r = mill.lost === undefined ? 1.8 : 2.6;
  out.ell(cx, cy, r, r, '#46301f');
  out.rect(cx - 1, cy - 1, 2, 2, '#e0c070');
  out.px(cx - 1, cy - 1, '#f8eccc');
  return out;
}
export const MILL_SHADE = 'rgba(21,15,31,0.26)';

/** The light comes from the upper left: whatever is h high throws its shade h * LEAN to the right and h * FALL down the picture. */
const LEAN = 0.7, FALL = 0.56;
/** Size of the picture of the shade; its left edge is the left edge of the mill, its upper edge the foot. */
export const shadeSize = (mill: Mill): [number, number] => [Math.ceil(mill.w + mill.foot * LEAN), Math.ceil((mill.foot + 1) * FALL)];
/** The mill thrown on the grass at this step. */
export function millShade(mill: Mill, tower: Pix, sails: Pix): Pix {
  const [w, h] = shadeSize(mill), out = new Pix(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const up = (y + 0.5) / FALL, sx = Math.floor(x + 0.5 - up * LEAN), sy = Math.floor(mill.foot - up), on = tower.get(sx, sy);
    if ((on !== null && on[0] === '#') || sails.get(sx, sy) !== null) out.px(x, y, '#150f1f');
  }
  return out;
}

/**
 * Which picture shows at this time. Heavy and slow; with a sail missing the wheel is out of balance, so it hurries a little
 * when the heavy side comes down and labours when it goes up. Now and then the wind freshens. It never stops or runs back.
 */
export function millStep(mill: Mill, time: number): number {
  const base = (time / (TURN * mill.pace)) * Math.PI * 2, wind = 0.35 * Math.sin(time * 0.31);
  const a = base + wind, turn = a + (mill.lost === undefined ? 0 : 0.2 * Math.sin(a));
  const s = Math.floor((turn / (Math.PI * 2)) * MILL_STEPS);
  return ((s % MILL_STEPS) + MILL_STEPS) % MILL_STEPS;
}
