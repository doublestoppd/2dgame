// Platform-neutral movement maths: input normalisation and facing choice.

export interface Vec {
  x: number;
  y: number;
}

export type Facing = 'up' | 'down' | 'left' | 'right';
export const FACINGS: readonly Facing[] = ['down', 'up', 'left', 'right'];

/**
 * Clamp a movement vector to length <= 1. Digital diagonals (1,1) become
 * (0.707, 0.707) so diagonal movement is never faster than cardinal movement.
 * Analog magnitudes below 1 are preserved.
 */
export function normalizeMove(x: number, y: number): Vec {
  const len = Math.hypot(x, y);
  if (len === 0 || !Number.isFinite(len)) return { x: 0, y: 0 };
  if (len <= 1) return { x, y };
  return { x: x / len, y: y / len };
}

/**
 * Radial dead zone: inputs inside the dead zone become zero, and the rest is
 * rescaled so the output still covers the full 0..1 range.
 */
export function applyDeadzone(x: number, y: number, deadzone: number): Vec {
  const len = Math.hypot(x, y);
  if (!Number.isFinite(len) || len <= deadzone) return { x: 0, y: 0 };
  const clamped = Math.min(len, 1);
  const scaled = (clamped - deadzone) / (1 - deadzone);
  return { x: (x / len) * scaled, y: (y / len) * scaled };
}

const DIAGONAL_TOLERANCE = 0.2;

/**
 * Deterministic four-direction facing for eight-direction movement.
 * - No movement: keep the previous facing.
 * - Clearly horizontal or vertical: face that way.
 * - Diagonal: keep the previous facing if it matches one of the two pressed
 *   directions (so adding a second direction never flips the sprite);
 *   otherwise prefer the horizontal direction.
 */
export function chooseFacing(prev: Facing, move: Vec): Facing {
  const ax = Math.abs(move.x);
  const ay = Math.abs(move.y);
  if (ax === 0 && ay === 0) return prev;
  const horizontal: Facing = move.x < 0 ? 'left' : 'right';
  const vertical: Facing = move.y < 0 ? 'up' : 'down';
  const max = Math.max(ax, ay);
  if (ax - ay > max * DIAGONAL_TOLERANCE) return horizontal;
  if (ay - ax > max * DIAGONAL_TOLERANCE) return vertical;
  if (prev === horizontal || prev === vertical) return prev;
  return horizontal;
}
