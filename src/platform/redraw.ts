// A menu stands still most of the time, and yet it is hundreds of small
// squares (its icons). This pen writes down what a page wants drawn; only when
// that is not what the last picture was made of is it painted again.

import type { Draw } from '../game/types';

type Entry = unknown;
/** Written end to end: the kind, then what it was called with. */
export class Notes {
  private now: Entry[] = [];
  private was: Entry[] = [];
  private jobs: (() => void)[] = [];
  /** Pictures that were painted anew (for tests). */
  painted = 0;

  /** Forget the last picture: the next one is painted whatever it is. */
  forget(): void { this.was.length = 0; }
  /** Let `draw` write with a pen that only takes notes; if anything has changed, `clear` and then the same strokes with `real`. True when it was painted. */
  redraw(real: Draw, draw: (pen: Draw) => void, clear: () => void): boolean {
    const { now, jobs } = this;
    now.length = jobs.length = 0;
    const bag = (o: object | undefined): void => {
      if (!o) { now.push(null); return; }
      for (const k in o) { const v = (o as Record<string, unknown>)[k]; if (Array.isArray(v)) now.push(k, v.length, ...v); else now.push(k, v); }
    };
    const pen: Draw = {
      time: real.time,
      sprite: (id, frame, x, y, o) => { now.push('s', id, frame, x, y); bag(o); jobs.push(() => real.sprite(id, frame, x, y, o)); },
      rect: (x, y, w, h, color, alpha) => { now.push('r', x, y, w, h, color, alpha); jobs.push(() => real.rect(x, y, w, h, color, alpha)); },
      text: (text, x, y, color, o) => { now.push('t', text, x, y, color); bag(o); jobs.push(() => real.text(text, x, y, color, o)); },
      // (Its own key says what is in it.)
      cached: (id, key, x, y, w, h, paint) => { now.push('c', id, key, x, y, w, h); jobs.push(() => real.cached!(id, key, x, y, w, h, paint)); },
    };
    draw(pen);
    const old = this.was;
    let same = old.length === now.length && old.length > 0;
    for (let i = 0; same && i < now.length; i++) if (!Object.is(old[i], now[i])) same = false;
    if (!same) {
      this.painted++;
      clear();
      for (const j of jobs) j();
      this.was = now;
      this.now = old;
    }
    jobs.length = 0;
    return !same;
  }
}
