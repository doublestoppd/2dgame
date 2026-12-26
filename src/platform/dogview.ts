// Which picture of the dog is shown, and where: for the renderer, and for whoever draws him a second time (his reflection).
//
// The rules say what he does (game/dog.ts); this says how it looks. Between two poses that lie far apart, and when he
// turns right round, he shows a picture half way for a moment. Nothing here changes the game.

import type { Facing } from '../core/movement';
import { TERRAIN } from '../core/mapFormat';
import { dogPicture, type DogState } from '../game/dog';
import { leapHeight } from '../game/dogwalk';
import type { Game } from '../game/game';
import { growlBeat, poseBeat } from '../game/script';
import { DOG_FRAME, DOG_STEP } from './art/dog';
import { OBJECTS } from './art/objects';

export interface DogView { id: string; frame: number; x: number; y: number; how: 'land' | 'leap' | 'swim' }

const DIR: Record<Facing, number> = { down: 0, up: 1, left: 2, right: 3 };
const ROUND: Record<Facing, Facing> = { left: 'right', right: 'left', up: 'down', down: 'up' };
/** Seconds a picture half way stays: getting down or up, turning round, and getting up to go. */
const HALF = { pose: 0.1, turn: 0.07, go: 0.05 } as const;

/** How he holds himself: these poses differ by a jump. */
type Hold = 'up' | 'sit' | 'lie' | 'nose' | 'free';
const HOLD: Record<string, Hold> = { sit: 'sit', paw: 'sit', paws: 'sit', away: 'sit', lie: 'lie', still: 'lie', low: 'lie', sniff: 'nose', dig: 'nose', tumble: 'lie', swim: 'free', leap: 'free', growl: 'free', run: 'free' };
const holdOf = (pic: string): Hold => HOLD[pic] ?? 'up';
/** The picture between two poses, or ''. */
export function between(from: string, to: string): string {
  const a = holdOf(from), b = holdOf(to === 'run' ? 'trot' : to);
  if (a === b || a === 'free' || b === 'free') return '';
  return a === 'lie' || b === 'lie' ? 'lying' : a === 'nose' || b === 'nose' ? 'bow' : 'sitting';
}

interface Shown { pic: string; facing: Facing; half: string; via: Facing | null; until: number; time: number }
const shown = new WeakMap<DogState, Shown>();

/** The pose he is in, its beat, and whether his legs carry him. */
function pose(g: Game, d: DogState): { pic: string; beat: number } {
  const held = d.moving ? undefined : g.script.poses.get('dog');
  // (A name nobody has drawn shows the plain figure rather than nothing.)
  if (held) return OBJECTS[`dog:${held.name}`] ? { pic: held.name, beat: poseBeat(held, g.time) } : { pic: 'stand', beat: 0 };
  if (g.terrainAtPx(d.x + 6, d.y + 4) === TERRAIN.deep) return { pic: 'swim', beat: Math.floor(g.time * (d.moving ? 5 : 2)) % 2 };
  const p = dogPicture(d);
  // By the ground he has covered, so his feet never slide.
  if (p === 'run' || p === 'trot') return { pic: p, beat: Math.floor(d.stride / DOG_STEP[p]) % 8 };
  const a = d.act;
  const beat = (rate: number): number => Math.floor((a ? a.t : d.idle) * rate) % 2;
  switch (p) {
    case 'growl': return { pic: p, beat: growlBeat(a?.t ?? 0) };
    case 'bark': return { pic: p, beat: beat(6) };
    case 'sniff': return a?.name === 'dig' ? { pic: 'dig', beat: beat(11) } : { pic: p, beat: beat(5) };
    case 'shake': return { pic: p, beat: beat(18) };
    case 'lie': return { pic: p, beat: beat(0.7) };
    case 'paw': return { pic: p, beat: beat(9) };
  }
  if (a?.name === 'wag') return { pic: 'wag', beat: beat(7) };
  // Sitting he beats the ground with his tail now and then; standing he hardly moves it.
  // (Not while people talk: what he feels then, the scene says.)
  const now = !g.script.active && d.idle % 3 > 2.2;
  return { pic: p === 'wag' ? 'stand' : p, beat: now ? Math.floor(d.idle * 6) % 2 : 0 };
}

const PER: Record<string, number> = { trot: 8, run: 8, leap: 1, sitting: 1, lying: 1, bow: 1 };

/** The dog as he is to be drawn now. Asked twice in one moment it says the same twice. */
export function dogView(g: Game): DogView | null {
  const d = g.dog;
  if (!d) return null;
  // (The pixel his legs have settled on, see endStep in dogwalk.ts.)
  const x = (Math.abs(d.px - d.x) < 3 ? d.px : Math.round(d.x)) + DOG_FRAME.x;
  const y = (Math.abs(d.py - d.y) < 3 ? d.py : Math.round(d.y)) + DOG_FRAME.y;
  let { pic, beat } = d.leap ? { pic: 'leap', beat: 0 } : pose(g, d);
  let facing = d.facing;
  const t = g.time;
  let s = shown.get(d);
  if (!s || t < s.time || t - s.time > 0.25) shown.set(d, (s = { pic, facing, half: '', via: null, until: 0, time: t }));
  if (s.pic !== pic) {
    s.half = between(s.pic, pic);
    s.until = t + (d.moving ? HALF.go : HALF.pose);
    s.pic = pic;
  }
  if (s.facing !== facing) {
    // Right round: past the side that lies between.
    s.via = facing === ROUND[s.facing] && holdOf(pic) === 'up' ? (facing === 'left' || facing === 'right' ? 'down' : s.facing === 'down' ? 'left' : 'right') : null;
    if (s.via) s.until = Math.max(s.until, t + HALF.turn);
    s.facing = facing;
  }
  s.time = t;
  if (t < s.until) {
    if (s.half) { pic = s.half; beat = 0; }
    if (s.via) facing = s.via;
  } else { s.half = ''; s.via = null; }
  const how = pic === 'leap' ? 'leap' : pic === 'swim' ? 'swim' : 'land';
  const per = PER[pic] ?? 2;
  return { id: `dog:${pic}`, frame: DIR[facing] * per + (beat % per), x, y: y + (how === 'leap' ? -leapHeight(d) : how === 'swim' ? 4 : 0), how };
}
