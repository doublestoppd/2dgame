// The scene before the title menu, and the pictures behind the menu and the credits. The menu opens on
// `opening_dawn` once each time the page is loaded; any button or a tap ends it. Its last picture, the lake with the
// name of the game over it, stays behind the menu, and is there again whenever the player comes back to it.
import type { Game } from '../game';

const SCENE = 'opening_dawn';
let seen = false, running = false;

/** Once a frame while the game is at its title. Returns true when the menu must wait. */
export function titleScene(g: Game, dt: number): boolean {
  const c = g.cinema;
  if (!c.live || g.opts.playtest) return false;
  if (c.front) {
    c.stepFront(g, dt);
    running = c.front;
    return true; // (The press that ends the scene must not choose something in the menu as well.)
  }
  if (g.ui.screen !== 'title' || c.frontHeld) return false;
  c.start(g, SCENE, true);
  if (seen) c.skip(g);
  seen = true;
  running = c.front;
  return true;
}
/** A game that is begun from outside the menu while the scene still runs (a test, a tool) does not wait for it. */
export function leaveTitle(g: Game): void {
  if (running && g.cinema.front) g.cinema.skip(g);
  running = false;
}

/** Seconds that `release` takes longer than the other credits: the village once more, when the last line has gone. */
const HOME = 6;
/** How far the last picture is darkened behind the credits. `t` is their clock, `end` when the last line has gone. */
export function creditsDim(g: Game, ending: string, t: number, end: number): number {
  const c = g.cinema;
  if (!c.held) return 1;
  if (ending === 'release' && t > end) {
    if (c.held.shot !== 'a2_village') c.op(g, ['shot', 'a2_village', 'state', 'evening'], false);
    return Math.max(0, 0.66 - (t - end) * 0.6);
  }
  return Math.min(0.66, t / 3);
}
export const creditsExtra = (g: Game, ending: string): number => (g.cinema.held && ending === 'release' ? HOME : 0);
