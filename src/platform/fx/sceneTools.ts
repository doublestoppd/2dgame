// Small helpers for the preview's scenes (dev only).

import type { Action } from '../../core/input';
import type { Stage } from './preview';

/** Press a button at frame `at`. */
export function pressAt(s: Stage, t: number, at: number, button: Action): void {
  if (t === at) s.hold(0, 0, button);
}
