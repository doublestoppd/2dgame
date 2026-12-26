// Light safety: how often a picture changes brightness over a large part of the screen.

/** White never comes back sooner than this, whatever a scene asks for (at most two a second for anybody). */
export const WHITE_GAP = 0.5;

/** A change counts as large when the average brightness (0..1) moves by this much. */
export const LARGE = 0.1;

/**
 * The most large changes of brightness in any one second of a run of frames.
 * `levels` holds the average brightness of each frame. Slow changes count once, however far they go.
 */
export function worstSecond(levels: readonly number[], fps: number): number {
  const at: number[] = [];
  let from = levels[0] ?? 0;
  let dir = 0;
  let peak = from;
  levels.forEach((v, i) => {
    if (dir === 0) {
      if (Math.abs(v - from) >= LARGE) {
        dir = Math.sign(v - from);
        peak = v;
        at.push(i);
      }
      return;
    }
    // Follow the swing to its end; a new one begins when it turns back by a large step.
    if ((v - peak) * dir > 0) peak = v;
    else if ((peak - v) * dir >= LARGE) {
      dir = -dir;
      peak = v;
      at.push(i);
    }
  });
  let worst = 0;
  for (let i = 0; i < at.length; i++) {
    let n = 0;
    for (let j = i; j < at.length && at[j]! - at[i]! < fps; j++) n++;
    worst = Math.max(worst, n);
  }
  return worst;
}
