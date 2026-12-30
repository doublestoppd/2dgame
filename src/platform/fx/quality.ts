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
  /** The step bought back last, and the highest that may still be. */
  private climbed = -1;
  private top = 3;
  /** Calm windows at the highest step that may be, and how many buy another try of the next (about six minutes, and every time twice as many). */
  private still = 0;
  private patience = 500;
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

  /** A picture that was not drawn, or work that is not ours: this gap says nothing about the phone. */
  rest(): void {
    this.lastAt = this.clock();
    this.spent = 0;
  }

  /** Close one drawn frame; returns the level to use from now on. */
  frame(): number {
    const now = this.clock();
    const gap = now - this.lastAt;
    this.lastAt = now;
    this.last = this.spent;
    // (One hitch is no sign of anything: it counts as a dear frame, not as fifty.)
    this.sum += Math.min(this.spent, BUDGET * 5);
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
    if (cost > BUDGET && this.level > 0) this.down();
    else if (this.blame && wait > SLOW_FRAME && cost > 0.5 && this.level > 0) {
      this.down();
      this.lateAt = wait;
    } else if (cost < BUDGET * 0.35 && wait < SLOW_FRAME && this.level < this.top) {
      // Twenty calm windows (about 15 s) buy one step back.
      if (++this.good >= 20) {
        this.climbed = ++this.level;
        this.good = 0;
      }
    } else this.good = 0;
    // (Six bad moments in an hour are no reason to do without for the rest of the day.)
    if (cost < BUDGET * 0.35 && wait < SLOW_FRAME && this.level === this.top && this.top < 3) {
      if (++this.still >= this.patience) { this.top++; this.still = 0; this.patience *= 2; }
    } else this.still = 0;
    return this.level;
  }
  /** One step down. From a step that had been bought back: it was too much twice, and is not tried again. So the picture never goes back and forth. */
  private down(): void {
    if (this.climbed === this.level) this.top = this.level - 1;
    this.level--;
    this.good = 0;
  }
}
