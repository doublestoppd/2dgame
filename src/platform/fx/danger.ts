// The one look of danger. Whoever is about to strike, and every shot that can
// hurt the hero, wears this rim, on any floor and in any light; and nothing
// else in the game does. It stays with "Reduce flashing", where the white
// blink of a wind-up is the only thing that moves.

import type { Game } from '../../game/game';
import { spriteSize, type SpriteOpts } from '../art';

export const DANGER = '#ff3b2a';
type Put = (id: string, frame: number, x: number, y: number, o?: SpriteOpts) => void;
const SIDES = [[-1, 0], [1, 0], [0, -1], [0, 1]] as const;
const ink: SpriteOpts = {};

/** The outline of a body, one pixel wide. Draw it first, then the body with the same options. */
export function rim(put: Put, id: string, frame: number, x: number, y: number, o: SpriteOpts = {}): void {
  Object.assign(ink, { flip: o.flip ?? false, push: o.push, grow: o.grow, tint: DANGER });
  for (const [dx, dy] of SIDES) put(id, frame, x + dx, y + dy, ink);
}

/** Shots, over the light and the sparks: those of the other side with their rim, his own plain. */
export function drawShots(put: Put, g: Game): void {
  const frame = Math.floor(g.time * 10) % 2;
  for (const s of g.shots) {
    const id = `shot:${s.kind}`;
    // (Most are 8 across; a sweep is larger.)
    const half = spriteSize(id).w / 2;
    if (s.team === 'enemy') rim(put, id, frame, s.x - half, s.y - half);
    put(id, frame, s.x - half, s.y - half);
  }
}
