// Common input actions. Keyboard, gamepad and touch adapters (src/platform)
// each produce an InputSample; the game only ever sees the merged result.

import { normalizeMove, type Vec } from './movement';

export const ACTIONS = ['interact', 'melee', 'ranged', 'spell', 'dodge', 'wheel', 'inventory', 'map', 'pause'] as const;
export type Action = (typeof ACTIONS)[number];

export interface InputSample {
  move: Vec;
  held: ReadonlySet<Action>;
}

export interface InputSource {
  /** Current state of this device. Called once per rendered frame. */
  poll(): InputSample;
  /** Forget everything held (window blur, tab hidden ...). */
  reset(): void;
}

export const EMPTY_SAMPLE: InputSample = { move: { x: 0, y: 0 }, held: new Set() };

/** Merge devices: movement is summed then clamped to length 1; buttons are OR-ed. */
export function combineSamples(samples: readonly InputSample[]): InputSample {
  let x = 0;
  let y = 0;
  const held = new Set<Action>();
  for (const s of samples) {
    x += s.move.x;
    y += s.move.y;
    for (const a of s.held) held.add(a);
  }
  return { move: normalizeMove(x, y), held };
}

/** Digital direction from opposing booleans; opposite directions cancel. */
export function digitalAxis(negative: boolean, positive: boolean): number {
  return (positive ? 1 : 0) - (negative ? 1 : 0);
}

/** Tracks press/release edges between consecutive frames. */
export class InputTracker {
  move: Vec = { x: 0, y: 0 };
  private held: ReadonlySet<Action> = new Set();
  private pressed = new Set<Action>();
  private released = new Set<Action>();
  private menuDir: Vec = { x: 0, y: 0 };
  private menuStep: Vec = { x: 0, y: 0 };

  update(sample: InputSample): void {
    this.pressed = new Set([...sample.held].filter((a) => !this.held.has(a)));
    for (const a of this.injected) this.pressed.add(a);
    this.injected.clear();
    this.released = new Set([...this.held].filter((a) => !sample.held.has(a)));
    this.held = new Set(sample.held);
    this.move = sample.move;
    // Menu navigation: one step each time the stick/keys cross the threshold.
    const dir = { x: Math.abs(sample.move.x) > 0.5 ? Math.sign(sample.move.x) : 0, y: Math.abs(sample.move.y) > 0.5 ? Math.sign(sample.move.y) : 0 };
    this.menuStep = { x: dir.x !== this.menuDir.x ? dir.x : 0, y: dir.y !== this.menuDir.y ? dir.y : 0 };
    this.menuDir = dir;
  }

  /** Inject a one-frame press (used for taps on the game screen). */
  tapAction(a: Action): void {
    this.injected.add(a);
  }
  private injected = new Set<Action>();
  /** The world stood still this frame (hit-stop): its presses count on the next one. */
  carry(): void {
    for (const a of this.pressed) this.injected.add(a);
  }

  isHeld(a: Action): boolean {
    return this.held.has(a);
  }
  wasPressed(a: Action): boolean {
    return this.pressed.has(a);
  }
  wasReleased(a: Action): boolean {
    return this.released.has(a);
  }
  /** -1 / 0 / +1 on the frame a direction is first pushed (for menus). */
  menuX(): number {
    return this.menuStep.x;
  }
  menuY(): number {
    return this.menuStep.y;
  }
  heldActions(): Action[] {
    return ACTIONS.filter((a) => this.held.has(a));
  }
}
