// The weight of a blow: hit-stop, slow time and the jolt of the camera.
//
// These are the only effects that touch the simulation. All of them are fixed
// counts of 60 Hz frames, so the same inputs give the same game on every
// machine, with the picture on or off.

import type { Game } from '../game';

export const FEEL = {
  /** No stop is ever longer than this many frames. */
  maxStop: 5,
  /** A light stop so soon after the last one is left out: quick blows must not stutter. */
  gap: 8,
  strike: 3,
  /** The wand on a guardian: more weight than on a small creature. */
  guardian: 4,
  bolt: 2,
  spell: 3,
  kill: 4,
  heavyKill: 5,
  hurt: 2,
  /** A new spell hangs in its light this long before a word is said (seconds). */
  spellFound: 0.8,
  /** The last blow on a guardian: a full stop, then slow time, and words only after it (`find`: when what it guarded is named). */
  bossDown: { stop: 5, slow: 48, rate: 0.25, hush: 1.65, find: 1.5 },
};

export class Feel {
  /** Frames of play since the game began, hit-stop included: the clock of the effects. */
  tick = 0;
  /** Preview only: the game as it was, without any of this. */
  off = false;
  /** A frame of play is being worked out right now (see Game.update). */
  live = false;
  private stopN = 0;
  private freeAt = 0;
  private slowN = 0;
  private slowK = 1;
  private jolt = { x: 0, y: 0, amp: 0, n: 0, len: 1 };

  /** Hold everything still for a few frames. */
  stop(frames: number): void {
    if (this.off || !this.live) return;
    const n = Math.min(FEEL.maxStop, Math.round(frames));
    if (this.stopN === 0 && n < FEEL.kill && this.tick < this.freeAt) return;
    this.stopN = Math.max(this.stopN, n);
  }

  /** Let the next `frames` frames pass at `rate` of their length. */
  slow(frames: number, rate: number): void {
    if (this.off || !this.live) return;
    this.slowN = Math.max(this.slowN, Math.round(frames));
    this.slowK = Math.max(0.1, Math.min(1, rate));
  }

  /** Knock the camera along a direction: `amp` pixels, dying away over `frames`. No direction: a tremble. */
  knock(dx: number, dy: number, amp: number, frames = 8): void {
    const j = this.jolt;
    if (j.n > 0 && (j.amp * j.n) / j.len > amp) return;
    j.x = dx;
    j.y = dy;
    j.amp = Math.min(4, amp);
    j.n = j.len = Math.max(1, Math.round(frames));
  }

  get stopped(): boolean {
    return this.stopN > 0;
  }
  get slowed(): boolean {
    return this.slowN > 0;
  }

  /** One frame of play: how much time the world gets (0 while it stands still). */
  step(g: Game, dt: number): number {
    if (this.jolt.n > 0) this.jolt.n--;
    if (this.stopN > 0) {
      this.stopN--;
      this.freeAt = this.tick + FEEL.gap;
      // Whatever was pressed meanwhile counts on the first frame after it.
      g.input.carry();
      return 0;
    }
    if (this.slowN > 0) {
      this.slowN--;
      return dt * this.slowK;
    }
    return dt;
  }

  private out = { x: 0, y: 0 };
  /** Where the camera is pushed this frame, in whole pixels. The object is reused. */
  offset(g: Game): { x: number; y: number } {
    const o = this.out;
    o.x = o.y = 0;
    if (g.mode !== 'play' || stillCamera(g)) return o;
    const j = this.jolt;
    if (j.n > 0) {
      const k = j.n / j.len;
      const beat = Math.floor((j.len - j.n) / 2) % 2 === 0 ? 1 : -0.6;
      const a = j.amp * k * beat;
      if (j.x === 0 && j.y === 0) {
        o.x = Math.round(a);
        o.y = Math.round(this.tick % 4 < 2 ? a * 0.5 : -a * 0.5);
      } else {
        // The picture goes with the blow, so the camera goes against it.
        o.x = -Math.round(j.x * a);
        o.y = -Math.round(j.y * a);
      }
    }
    if (g.shake > 0) {
      // A rumble (slams, quakes): strongest at first, a single pixel at the end.
      const amp = g.shake > 0.12 ? 2 : 1;
      o.x += RUMBLE_X[this.tick % 7]! * amp;
      o.y += RUMBLE_Y[this.tick % 7]!;
    }
    return o;
  }
}
const RUMBLE_X = [1, -1, 0, 1, -1, 1, 0];
const RUMBLE_Y = [0, 1, -1, 0, 1, 0, -1];

/** Does the player want a camera that never shakes? (Its own setting when there is one, else "Reduce flashing".) */
export function stillCamera(g: Game): boolean {
  const s = g.save.settings as { reduceFlash: boolean; reduceShake?: boolean };
  return s.reduceShake ?? s.reduceFlash;
}
