// Watches what the effects cost and steps their quality down (or, after a
// long calm, up again) by itself. Two signs count: the time spent in the
// effects' own code, and pictures that keep arriving late.

const WINDOW = 45;
/** Milliseconds per frame the effects may take on average before a step down. */
export const BUDGET = 1.6;
const SLOW_FRAME = 21;

export class Quality {
  level = 3;
  /** Held at one level (previews, tests); null = automatic. */
  fixed: number | null = null;
  private t0 = 0;
  private spent = 0;
  private sum = 0;
  private late = 0;
  private n = 0;
  private lastAt = 0;
  private good = 0;
  private ups = 0;
  /** Average interval when the last step down for late pictures was made: if it did not help, we were not the cause. */
  private lateAt = 0;
  private blame = true;
  /** Cost of the last frame, ms. */
  last = 0;
  /** Cost of the last window, ms per frame (for the stress page). */
  cost = 0;

  constructor(private clock: () => number = () => performance.now()) {}

  begin(): void {
    this.t0 = this.clock();
  }
  end(): void {
    this.spent += this.clock() - this.t0;
  }

  /** Close one drawn frame; returns the level to use from now on. */
  frame(): number {
    const now = this.clock();
    const gap = now - this.lastAt;
    this.lastAt = now;
    this.sum += this.last = this.spent;
    this.spent = 0;
    // (Long gaps are a hidden tab or a loading map, not a slow phone.)
    if (gap < 200) this.late += gap;
    else this.late += 16;
    if (++this.n < WINDOW) return this.fixed ?? this.level;
    const cost = (this.cost = this.sum / this.n);
    const wait = this.late / this.n;
    this.sum = this.late = this.n = 0;
    if (this.fixed !== null) return this.fixed;
    if (this.lateAt > 0) {
      if (wait > this.lateAt * 0.93) {
        // No better for it: the display is simply slow, so give the picture back.
        this.blame = false;
        this.level = Math.min(3, this.level + 1);
      }
      this.lateAt = 0;
    }
    if (cost > BUDGET && this.level > 0) {
      this.level--;
      this.good = 0;
    } else if (this.blame && wait > SLOW_FRAME && cost > 0.5 && this.level > 0) {
      this.level--;
      this.lateAt = wait;
      this.good = 0;
    } else if (cost < BUDGET * 0.35 && wait < SLOW_FRAME && this.level < 3) {
      // Twenty calm windows (about 15 s) buy one step back, at most twice.
      if (++this.good >= 20 && this.ups < 2) {
        this.level++;
        this.ups++;
        this.good = 0;
      }
    } else this.good = 0;
    return this.level;
  }
}
