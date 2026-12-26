// He may take as long as he likes. But the world does not stand still while he
// looks at butterflies: when nothing has moved in the story for a good while,
// the ground shakes once, far off, and the dog turns to where it comes from and
// whines. The next time it is a word from Oswin, as they come into another part
// of the country. Never in a fight, never in a house or a dungeon, never an
// order, and each time with a longer pause before it.

import { regionAt } from '../core/world';
import { toward } from './dogwalk';
import { pointDog } from './dog';
import type { Game } from './game';
import { mainGoal, wayAngle } from './goals';
import { openingActive } from './opening';

export interface Nudge {
  /** Seconds of play since the goal last changed (or the last nudge). */
  t: number;
  /** How many there have been for this goal. */
  n: number;
  goal: string;
  region: string;
  /** Oswin's lines take turns. */
  line: number;
  /** Seconds since the hero last asked the dog. */
  asked: number;
}
export const newNudge = (): Nudge => ({ t: 0, n: 0, goal: '', region: '', line: 0, asked: 0 });

/** Minutes of nothing before the first, the second and every later one. */
export const NUDGE_AFTER = [8, 12, 15].map((m) => m * 60);
/** After so long the dog begins with where they were going, not with whatever is on his mind. */
export const FORGOTTEN = 300;
const LINES = 4;

export function updateNudge(g: Game, dt: number): void {
  const n = g.nudge;
  if (g.flags.has('t.dog_goal')) {
    n.asked += dt;
    if (n.asked > FORGOTTEN) g.setFlag('t.dog_goal', false);
  } else n.asked = 0;
  if (openingActive(g) || !g.dog || g.map.properties.world !== true || g.script.active || g.flags.has('ending_seen')) return;
  const goal = mainGoal(g).id;
  if (goal !== n.goal) {
    Object.assign(n, { goal, t: 0, n: 0 });
    return;
  }
  n.t += dt;
  const region = regionAt(g.map, Math.floor((g.p.x + 5) / 16), Math.floor((g.p.y + 4) / 16));
  const crossed = region !== '' && n.region !== '' && region !== n.region;
  if (region !== '') n.region = region;
  if (n.t < NUDGE_AFTER[Math.min(n.n, NUDGE_AFTER.length - 1)]! || !quiet(g)) return;
  // Every other time it is a word, and that waits until he comes into another part of the country.
  if (n.n % 2 === 1) {
    if (!crossed) return;
    n.line = (n.line % LINES) + 1;
    g.run(`nudge_${n.line}`);
  } else {
    const w = wayAngle(g);
    if (w === null) return;
    g.shake = Math.max(g.shake, 0.5);
    g.sfx.push('rumble');
    // The light, a long way off, just inside the picture.
    const x = g.cam.x + 80 + Math.cos(w) * 74;
    const y = g.cam.y + 72 + Math.sin(w) * 62;
    for (let i = 0; i < 10; i++) g.pop(x, y, 'ring', i % 2 ? '#c77dff' : '#7a4fb0');
    pointDog(g, g.dog, toward(Math.cos(w), Math.sin(w)));
  }
  // (Asked now, the dog says what it was.)
  g.setFlag('t.dog_goal', false);
  n.t = 0;
  n.n++;
}

/** Nobody is after him and he is not in the middle of anything. */
function quiet(g: Game): boolean {
  if (g.slide || g.fade || g.p.swim || g.p.dead || g.boss || g.p.fallT > 0 || g.ui.screen !== 'none') return false;
  return !g.actors.some((a) => a.team === 'enemy' && !a.off && !a.dead && (a.room === g.room?.id || Math.hypot(a.x - g.p.x, a.y - g.p.y) < 120));
}
