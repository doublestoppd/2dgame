// The dog companion: what is on his mind. He follows, comes to heel, runs ahead
// when he knows the way, points at what he smells, digs, makes room, and does
// as he is told in a scene. He never blocks anybody or takes damage, swims
// along, and waits outside dungeons (he is simply not created on dungeon
// maps). How he gets anywhere is in dogwalk.ts. Talking to him runs the
// "dog_talk" script.

import { PLAYER } from '../core/config';
import { TERRAIN } from '../core/mapFormat';
import type { Facing } from '../core/movement';
import { SCRIPTS } from './data';
import { isGateway, playPending } from './beats';
import { canReach, DOG_H, DOG_W, dogFits, endStep, GAIT, go, inPicture, keepOff, leapTo, type Legs, mayGo, nearestFit, newLegs, outOfSight, placeFrom, rest, setDown, type Spot, tooNear, toward, turnTo, wayTo } from './dogwalk';
import type { Echo } from './echo';
import { FACE, type Game } from './game';
import { noise } from './foes/life';
import { startleSheep } from './critters';
import { rightWay } from './morning';
import { breachSize, dogWay, openingActive, openingStage } from './opening';
import type { Actor } from './types';

/** What he does while he stands (drawn as "dog:<act>", see src/platform/art/dog.ts). */
export type DogAct = 'wag' | 'bark' | 'sniff' | 'shake' | 'lie' | 'wait' | 'dig' | 'paw' | 'growl';

interface Ahead {
  way: unknown;
  stops: { x: number; y: number; at: number }[];
  to: number;
  wait: number;
  there: boolean;
  /** How far along the way the hero is, and how fast he gets on (pixels a second). */
  hero: number;
  pace: number;
  /** The hero is right behind him: he may run on out of the picture. */
  out: boolean;
}

export interface DogState extends Legs {
  sit: boolean;
  act: { name: DogAct; t: number; time: number } | null;
  /** Seconds he has stood where he is. */
  idle: number;
  /** He has been swimming, and there is water in his coat; how far he has come since, and for how long. */
  wet: boolean;
  dry: number;
  dryT: number;
  /** Running ahead of the hero: the stops along the way, the one he is at or going to, and how long he has waited there. */
  ahead: Ahead | null;
  /** Off to fetch the hero, who has gone the wrong way (or has not gone at all): up to him, a few steps back the right way, and a look round. */
  fetch: { phase: 'come' | 'go' | 'wait'; t: number; to: Spot | null } | null;
  /** He has heard something a long way off: he looks there for a moment. */
  point: { dir: Facing; t: number } | null;
  /** How long he has been waiting for the hero to come along, and how often he has said so. */
  astray: number;
  calls: number;
  /** The side of the hero he is going to. */
  heel: { x: number; y: number; hx: number; hy: number } | null;
  /** Where the hero stood when he last came to heel: he has found his place beside him there. */
  settled: Spot | null;
  /** How long the two have been standing in each other's picture. */
  under: number;
  /** Digging here; `there` once he has got to it (the digging waits for him). */
  dig: { x: number; y: number; there: boolean; t: number; face?: Facing } | null;
  /** Pointing at something buried nearby: which, and seconds until the next whine. */
  nose: string;
  sniff: number;
  /** The hero has walked off from this one: he leaves it alone. */
  bored: string;
  /** The enemy he is watching. */
  foe: Actor | null;
  /** The hero as he last saw him: where, how fast, and how long he has stood still. */
  hero: { x: number; y: number; vx: number; vy: number; still: number };
  /** Where the hero jumped a ledge or crossed a gap: he does it after him. */
  hop: { from: Spot; to: Spot } | null;
  /** How long he has had no way to the hero. */
  lost: number;
  /** A scene is moving him: how long the walk has taken. */
  told: { x: number; y: number; t: number } | null;
  /** Told to go somewhere in this frame. */
  led: boolean;
  /** Out of the reach of a gateway he has been left beside. */
  off: Spot | null;
  /** The hero has sat down for a while: where he lies meanwhile, which way he looks, and where the hero sat. */
  bed: { x: number; y: number; face: Facing; hx: number; hy: number } | null;
}

const minds = (): Omit<DogState, keyof Legs> => ({
  sit: false, act: null, idle: 0, wet: false, dry: 0, dryT: 0, ahead: null, fetch: null, point: null, astray: 0, calls: 0, heel: null, settled: null, under: 0, dig: null, nose: '', sniff: 0, bored: '', foe: null, hero: { x: NaN, y: NaN, vx: 0, vy: 0, still: 0 }, hop: null, lost: 0, told: null, led: false, off: null, bed: null,
});

export function newDog(): DogState {
  return { ...newLegs(), ...minds(), sit: true };
}

const inDeep = (g: Game, d: Spot): boolean => g.terrainAtPx(d.x + DOG_W / 2, d.y + DOG_H / 2) === TERRAIN.deep;

/** Put him somewhere without a walk: out of sight, behind a fade, at the start of a scene. */
export function putDog(d: DogState, x: number, y: number, facing: Facing = d.facing): void {
  setDown(d, x, y, facing);
  Object.assign(d, minds());
}

/** Straight above the hero he would be half hidden behind his hat: there he keeps this far off, and only if there is no better place. */
const ABOVE = -20;

/**
 * The open gateway on this screen that he keeps two tiles away from, or null: the front door of a dungeon that has not been
 * shut, and the light at the fishing spot until they have gone through it. The light pulls at the one who is in him.
 * Nobody says a word about it. (A scene moves him wherever it likes.)
 */
export function pull(g: Game): Spot | null {
  if (!g.screens || openingActive(g)) return null;
  for (const t of g.transitions) {
    if (!isGateway(t) || g.roomAt(t.x * 16 + 8, t.y * 16 + 8) !== g.room) continue;
    const open = t.id === 'to_veil' ? breachSize(g) > 0 && !g.flags.has('veil.arrived') : g.cond(t.props.cond) && !g.flags.has(`restored.${t.id.slice(3)}`);
    if (open) return { x: (t.x + t.w / 2) * 16, y: (t.y + t.h / 2) * 16 };
  }
  return null;
}

export function placeDog(g: Game, d: DogState): void {
  const gate = pull(g);
  keepOff(gate);
  setBeside(g, d);
  if (gate && tooNear(d, gate)) {
    const at = placeFrom(g, { x: g.p.x - 1, y: g.p.y }, (s) => !tooNear(s, gate) && inScreen(g, s) && !covers(g, s));
    if (at) putDog(d, at.x, at.y, toward(g.p.x - at.x, g.p.y - at.y));
    d.sit = true;
  }
  keepOff(null);
}

/** Wholly in the picture of this screen? */
function inScreen(g: Game, s: Spot): boolean {
  const r = g.screens ? g.room : null;
  return r === null || (s.x >= r.x + 2 && s.x + DOG_W <= r.x + r.w - 2 && s.y >= r.y + 8 && s.y + DOG_H <= r.y + r.h - 1);
}

function setBeside(g: Game, d: DogState): void {
  // Sit beside the hero (first free side), not on top of them.
  const p = g.p;
  let at: Spot = { x: p.x - 1, y: p.y + 1 };
  // Dry ground first; with none about he treads water beside a swimming hero.
  // (On the side he is going to run off to, if he is.)
  const side = (dogWay(g)?.[1]?.[0] ?? 0) * 16 > p.x ? 16 : -16;
  search: for (const wade of [false, true]) {
    for (const [ox, oy] of [[side, 0], [-side, 0], [0, 14], [0, ABOVE]] as const) {
      if (dogFits(g, p.x - 1 + ox, p.y + oy, wade)) {
        at = { x: p.x - 1 + ox, y: p.y + oy };
        break search;
      }
    }
  }
  putDog(d, at.x, at.y);
  d.sit = !inDeep(g, d);
}

/** How he keeps to the hero. All in pixels, and pixels a second. */
const FOLLOW = {
  /** He trots this far behind, sets off once the hero is so far away, and stops when he is close. */
  gap: 20, go: 30, near: 15,
  /** He comes closer than that when the hero stands. */
  heel: 20,
  fast: 118, heelSpeed: 62,
  /** This far away he is left behind. */
  lost: 210,
};
/** Running ahead: how near the hero must come before he goes on, how near behind him he must be for him not to stop at all, how far off the way he may stray. */
const LEAD = { near: 44, on: 76, stray: 60, back: 40, speed: 106, far: 104 };
/** Standing about, in seconds: he sits, looks about, sniffs the ground, lies down. */
const IDLE = { sit: 1.5, look: 4, sniff: 10, lie: 24 };

/** From the middle of the hero to the middle of him. */
const offHero = (g: Game, d: Spot): Spot => ({ x: g.p.x - 1 - d.x, y: g.p.y - d.y });

/** Do the two pictures (16 x 16 each) lie over each other? */
const covers = (g: Game, d: Spot): boolean => Math.abs(d.x + 1 - g.p.x) < 12 && d.y - g.p.y < 11 && d.y - g.p.y > ABOVE + 1.5;

/** Places beside the hero, and how much farther he would go for a better one: left or right of him, then before him, above him last of all. */
const HEEL = [[-17, 0, 0], [17, 0, 0], [-17, 9, 6], [17, 9, 6], [-17, -9, 16], [17, -9, 16], [0, 15, 26], [0, ABOVE, 200]] as const;

/**
 * Where he sits down: the best free spot beside the hero, never the one the hero is looking at, and
 * wholly in the picture. With an enemy about it is behind the hero.
 */
function heelSpot(g: Game, d: DogState): Spot | null {
  const p = g.p;
  const f = FACE[p.facing];
  const free: (Spot & { far: number })[] = [];
  for (const [ox, oy, worse] of HEEL) {
    if (ox * f.x + oy * f.y > 0) continue;
    const at = { x: p.x + ox - 1, y: p.y + oy };
    if (!inScreen(g, at) || !dogFits(g, at.x, at.y, p.swim)) continue;
    free.push({ ...at, far: Math.hypot(at.x - d.x, at.y - d.y) + worse - (d.foe ? Math.hypot(at.x - d.foe.x, at.y - d.foe.y) * 3 : 0) });
  }
  free.sort((a, b) => a.far - b.far);
  return free.find((s) => canReach(g, d, s)) ?? null;
}

const act = (d: DogState, name: DogAct, time: number): void => {
  d.act = { name, t: 0, time };
};
function bark(g: Game, d: DogState): void {
  act(d, 'bark', 0.7);
  noise(g, d.x + 4, d.y + 4, 60);
  d.sit = false;
  g.sfx.push('bark');
  startleSheep(g);
}
/** He sees something coming: one bark, straight at it. */
export function barkOnce(g: Game, d: DogState, at: { x: number; y: number }): void {
  if (!d.moving) turnTo(d, toward(at.x - d.x, at.y - d.y, d.facing));
  bark(g, d);
}

/** Something far off: he stands, looks that way and whines. */
export function pointDog(g: Game, d: DogState, dir: Facing): void {
  g.sfx.push('whine');
  d.point = { dir, t: 2.6 };
}

/** Off he goes: nothing he did while he stood goes with him. */
function walk(g: Game, d: DogState, to: Spot, speed: number, dt: number, how: { round?: boolean; soon?: boolean } = {}): boolean {
  const was = d.moving;
  const there = go(g, d, to, { speed, ...how }, dt);
  if (d.moving && !was) {
    d.sit = false;
    d.act = null;
    d.idle = 0;
  }
  return there;
}

export function updateDog(g: Game, d: DogState, dt: number): void {
  actOver(d);
  const gate = pull(g);
  if (gate && tooNear(d, gate) && !d.leap) comeAway(g, d, gate, dt);
  else {
    d.off = null;
    keepOff(gate);
    think(g, d, dt);
    keepOff(null);
    // The hero is over there with it: he sits where he is and does not take his eyes off him.
    if (gate && !d.moving && !d.foe && !d.act && Math.hypot(g.p.x + 5 - gate.x, g.p.y + 4 - gate.y) < 56) {
      if (d.idle > 0.4) d.sit = true;
      turnTo(d, toward(offHero(g, d).x, offHero(g, d).y, d.facing));
    }
  }
  after(g, d, dt);
}

/** A scene has left him by the gateway: he takes himself off again. */
function comeAway(g: Game, d: DogState, gate: Spot, dt: number): void {
  watchHero(g, d, dt);
  d.off ??= placeFrom(g, d, (s) => !tooNear(s, gate) && inScreen(g, s) && !covers(g, s));
  if (d.off) walk(g, d, d.off, FOLLOW.heelSpeed, dt, { round: true, soon: true });
  else rest(g, d, dt);
}

/**
 * The hero sits down for a while. Since the first door he does not lie beside him: indoors he lies down by the door, and out
 * in the open a little way off, with his face to where the road goes on.
 */
export function dogRests(g: Game): void {
  const d = g.dog;
  if (!d || openingActive(g) || !g.flags.has('seen.first_door')) return;
  const hero = { x: g.p.x - 1, y: g.p.y };
  const r = g.room;
  const door = g.screens ? null : (g.transitions.find((t) => g.maps.get(String(t.props.targetMap ?? ''))?.properties.world === true) ?? g.transitions[0]);
  let at: Spot | null = null;
  let face: Facing = 'down';
  if (door) {
    const by = (s: Spot): number => Math.hypot(s.x + DOG_W / 2 - (door.x + door.w / 2) * 16, s.y + DOG_H / 2 - (door.y + door.h / 2) * 16);
    // (Beside it, not in it: a tile to the left or the right of the way in.)
    at = placeFrom(g, hero, (s, tx) => by(s) < 30 && tx !== door.x && !covers(g, s), 40) ?? placeFrom(g, hero, (s) => by(s) < 34 && !covers(g, s), 40);
    if (at) face = toward((door.x + 0.5) * 16 - at.x - 6, (door.y + 0.5) * 16 - at.y - 4);
  } else if (r) {
    const edge = (tx: number, ty: number): boolean => tx * 16 <= r.x || ty * 16 <= r.y || (tx + 1) * 16 >= r.x + r.w || (ty + 1) * 16 >= r.y + r.h;
    const way = wayTo(g, hero, edge);
    const end = way[way.length - 1];
    at = way.slice(2).find((s) => inScreen(g, s) && !covers(g, s)) ?? null;
    if (at && end) face = end.x === at.x && end.y === at.y ? toward(at.x - hero.x, at.y - hero.y) : toward(end.x - at.x, end.y - at.y);
  }
  if (at) d.bed = { ...at, face, hx: g.p.x, hy: g.p.y };
}

/** On his way to where he lies while the hero rests, or lying there. False once the hero is up and about. */
function abed(g: Game, d: DogState, dt: number): boolean {
  const b = d.bed;
  if (!b) return false;
  if (Math.hypot(g.p.x - b.hx, g.p.y - b.hy) > 20 || d.foe) {
    d.bed = d.act = null;
    d.sit = false;
    return false;
  }
  if (Math.hypot(b.x - d.x, b.y - d.y) > 3 || d.moving) {
    if (d.act?.name === 'wait') d.act = null;
    walk(g, d, b, FOLLOW.heelSpeed, dt, { round: true, soon: true });
    if (d.cut && !d.moving) d.bed = null;
    return true;
  }
  turnTo(d, b.face);
  d.sit = true;
  if (d.act?.name !== 'wait') act(d, 'wait', Infinity);
  return true;
}

/** What he did is done. (Before he thinks, so that the next thing follows without a picture in between.) */
function actOver(d: DogState): void {
  if (d.act && d.act.t >= d.act.time) d.act = null;
}

/** The picture he shows (its id is "dog:" and this) while nobody holds a pose for him: what he does, or how he stands. */
export const dogPicture = (d: DogState): string => d.pic;
function picture(d: DogState, dt: number): void {
  const want = d.moving ? (d.run ? 'run' : 'trot') : d.act ? (d.act.name === 'dig' ? 'sniff' : d.act.name) : d.sit ? 'sit' : 'wag';
  d.picT += dt;
  // (Setting off he shows it at once: go() sees to it that he has stood long enough.)
  const off = d.moving && d.pic !== 'run' && d.pic !== 'trot';
  if (want === d.pic || (!off && d.picT < GAIT.picture)) return;
  d.pic = want;
  d.picT = 0;
}

/** During a scene: he does what the script tells him, and otherwise comes to a stand and keeps still. */
export function dogInScene(g: Game, d: DogState, dt: number): void {
  actOver(d);
  if (d.act?.name === 'growl' || (d.act?.name === 'sniff' && d.act.time === Infinity)) d.act = null;
  d.ahead = null;
  d.heel = null;
  // (Asked where they are going, he shows it as soon as they have stopped talking.)
  if (d.fetch?.phase !== 'go') d.fetch = null;
  if (d.led) d.bed = null;
  if (!d.led && abed(g, d, dt)) d.idle = 0;
  else if (!d.led) {
    d.told = null;
    rest(g, d, dt);
    d.idle = d.moving ? 0 : d.idle + dt;
    // People talk for a long time.
    if (d.idle > 3.5 && !d.act && !inDeep(g, d)) d.sit = true;
  }
  d.led = false;
  watchHero(g, d, dt);
  after(g, d, dt);
}

/** Walk to a mark of a scene. True once he is there. It cannot fail, only take a little longer. */
export function dogToMark(g: Game, d: DogState, to: Spot, speed: number, dt: number): boolean {
  if (d.told?.x !== to.x || d.told.y !== to.y) d.told = { ...to, t: 0 };
  d.led = true;
  d.dig = null;
  const m = d.told;
  const far = Math.hypot(to.x - d.x, to.y - d.y);
  // Not a walk but a new place.
  if (speed > 500) {
    const at = nearestFit(g, to.x, to.y);
    putDog(d, at.x, at.y);
    return true;
  }
  m.t += dt;
  if (far < 0.6) {
    d.told = null;
    rest(g, d, dt);
    return !d.moving || far === 0;
  }
  // (Somebody stands on the mark, or there is no way round: he pushes through, as the script wants it.)
  const through = far < 20 || d.cut || m.t > 4;
  const there = go(g, d, to, { speed, through, round: !through }, dt);
  if (d.moving) {
    d.sit = false;
    d.act = null;
    d.idle = 0;
  }
  if (!there && m.t < 9) return false;
  if (!there) setDown(d, to.x, to.y);
  d.told = null;
  return true;
}

/** One step of a scene that has its own clock and path (src/game/cinema): on his own legs, but exactly where the scene wants him. */
export function dogGlide(d: DogState, x: number, y: number, dt: number): void {
  const dx = x - d.x;
  const dy = y - d.y;
  const far = Math.hypot(dx, dy);
  d.led = true;
  if (far < 0.001) return;
  if (!d.moving) d.sinceGo = d.stride = 0;
  Object.assign(d, { x, y, moving: true, hx: dx / far, hy: dy / far, speed: dt > 0 ? far / dt : d.speed, sit: false, act: null, idle: 0, path: [], look: null });
  d.stride += far;
}
/** And there he is: he stands at once. */
export function dogStands(d: DogState): void {
  if (d.moving) d.sinceStop = 0;
  Object.assign(d, { moving: false, run: false, speed: 0, path: [], told: null, led: true });
}

/** Clocks, water in his coat, and the pixel he is drawn on. */
function after(g: Game, d: DogState, dt: number): void {
  if (d.act) d.act.t += dt;
  if (inDeep(g, d)) {
    d.wet = true;
    d.dry = d.dryT = 0;
    d.sit = false;
    if (d.act?.name !== 'bark') d.act = null;
  }
  if (d.wet && !inDeep(g, d)) {
    d.dry += d.speed * dt;
    d.dryT += dt;
    // (He has run himself dry.)
    if (d.dryT > 2.5 && d.act?.name !== 'shake') d.wet = false;
  }
  endStep(g, d, dt);
  picture(d, dt);
}

function watchHero(g: Game, d: DogState, dt: number): void {
  const p = g.p;
  const h = d.hero;
  const dx = p.x - h.x;
  const dy = p.y - h.y;
  if (p.hop) d.hop = { from: { x: p.hop.x0 - 1, y: p.hop.y0 }, to: { x: p.hop.x1 - 1, y: p.hop.y1 } };
  if (!(Math.hypot(dx, dy) < 12)) {
    // Gone from there and here at once: over a gap, or a long way off.
    if (Math.hypot(dx, dy) < 90) d.hop = { from: { x: h.x - 1, y: h.y }, to: { x: p.x - 1, y: p.y } };
    h.vx = h.vy = 0;
  } else {
    const k = Math.min(1, dt * 10);
    h.vx += (dx / dt - h.vx) * k;
    h.vy += (dy / dt - h.vy) * k;
  }
  h.still = Math.hypot(dx, dy) > 0.05 ? 0 : h.still + dt;
  h.x = p.x;
  h.y = p.y;
}

/** The echo he has had a good sniff at, or is on his way to. */
const met = new WeakMap<DogState, { echo: Echo; t: number; done: boolean }>();
/** Two of him? He goes over once, sniffs at the one that stands still, and comes back. */
function metEcho(g: Game, d: DogState, dt: number): boolean {
  const e = g.echo;
  if (!e) return false;
  let m = met.get(d);
  if (m?.echo !== e) {
    if (Math.hypot(e.x - g.p.x, e.y - g.p.y) < 18 || Math.hypot(e.x - d.x, e.y - d.y) > 90) return false;
    met.set(d, (m = { echo: e, t: 0, done: false }));
  }
  const o = offHero(g, d);
  if (m.done || Math.hypot(o.x, o.y) > 100 || (m.t += dt) > 5) {
    m.done = true;
    return false;
  }
  const to = { x: e.x + (d.x < e.x ? -15 : 13), y: e.y + 1 };
  if (d.act?.name !== 'sniff' && !walk(g, d, to, FOLLOW.fast, dt)) return true;
  rest(g, d, dt);
  if (d.moving) return true;
  if (d.act?.name !== 'sniff') {
    turnTo(d, to.x < e.x ? 'right' : 'left');
    act(d, 'sniff', 1.3);
    m.t = 0;
  } else if (d.act.t > 1.1) m.done = true;
  return true;
}

function think(g: Game, d: DogState, dt: number): void {
  watchHero(g, d, dt);
  const under = g.terrainAtPx(d.x + DOG_W / 2, d.y + DOG_H / 2);
  // Standing over a drop (a bridge faded under him): he is at the hero's side at once.
  if (!d.leap && (under === TERRAIN.pit || under === TERRAIN.lava)) return placeDog(g, d);
  if (d.leap) return rest(g, d, dt);
  if (d.dig) return digHere(g, d, dt);
  if (d.act?.name === 'dig') d.act = null;
  // He shakes himself before anything else, unless there is somewhere to go.
  if (d.act?.name === 'shake' && !d.moving) {
    const o = offHero(g, d);
    if (Math.hypot(o.x, o.y) < 110) return drip(g, d);
    d.act = null;
  }
  // A tile or so from the water the whole coat has to go round once, wherever the hero is off to.
  if (d.wet && d.dry > 14 && d.moving && d.sinceGo > 0.6 && !g.slide && Math.hypot(offHero(g, d).x, offHero(g, d).y) < 90) {
    rest(g, d, dt);
    if (!d.moving) shakeOff(g, d);
    return;
  }
  watchFoe(g, d);
  if (abed(g, d, dt)) return;
  const way = dogWay(g);
  // (On the first morning there is only one thing on his mind.)
  if (!way && !d.foe && nose(g, d, dt)) return;
  if (!way && !d.foe && metEcho(g, d, dt)) return;
  if (d.act?.name === 'sniff' && d.act.time === Infinity) d.act = null;
  if (leftBehind(g, d, dt)) return;
  if (d.point) {
    d.point.t -= dt;
    rest(g, d, dt);
    if (!d.moving) turnTo(d, d.point.dir);
    if (d.point.t <= 0) d.point = null;
    return;
  }
  if (d.fetch && fetchHero(g, d, dt)) return;
  if (way && lead(g, d, way, dt)) return;
  if (!way) {
    d.ahead = null;
    if (atHome(g, d, dt)) return;
  }
  follow(g, d, dt);
}

// ------------------------------------------------------------- following
function follow(g: Game, d: DogState, dt: number): void {
  const o = offHero(g, d);
  const dist = Math.hypot(o.x, o.y);
  const h = d.hero;
  const pace = Math.hypot(h.vx, h.vy);
  // On the overworld he does not stop half out of the picture when the hero has just walked into the next screen.
  const r = g.screens ? g.room : null;
  const halfOut = r !== null && (d.x < r.x + 2 || d.x + DOG_W > r.x + r.w - 2 || d.y < r.y + 4 || d.y + DOG_H > r.y + r.h - 1);
  // (He walks to and fro on the spot, or stands.)
  d.under = covers(g, d) && pace < 30 ? d.under + dt : 0;
  if (h.still > 0.2 || d.under > 0.35) {
    // The hero stands: beside him is where he belongs.
    if (d.heel && (Math.hypot(d.heel.hx - g.p.x, d.heel.hy - g.p.y) > 3 || d.cut)) d.heel = null;
    const placed = d.settled !== null && Math.hypot(d.settled.x - g.p.x, d.settled.y - g.p.y) < 3;
    const wants = (!placed && Math.abs(o.x) < 12) || dist > FOLLOW.heel + (d.foe ? 6 : 0) || halfOut || covers(g, d) || crowded(g, d) !== null || (d.foe !== null && exposed(g, d, d.foe));
    if (!d.heel && wants && mayGo(d, false, d.under > 0)) {
      const s = heelSpot(g, d) ?? (crowded(g, d) ? aside(g, d) : null);
      if (s) d.heel = { ...s, hx: g.p.x, hy: g.p.y };
      else d.settled = { x: g.p.x, y: g.p.y };
    }
    if (d.heel) {
      const far = Math.hypot(d.heel.x - d.x, d.heel.y - d.y);
      // (He takes his time over a short way: he has only just got up.)
      const calm = d.sinceGo < 0.6 ? Math.max(18, far / (0.65 - d.sinceGo)) : Infinity;
      if (!walk(g, d, d.heel, Math.min(calm, far > 70 ? FOLLOW.fast : Math.min(FOLLOW.heelSpeed + Math.max(0, far - 24), Math.max(34, far * 2.4))), dt, { round: true, soon: d.under > 0 })) return void (d.moving || standing(g, d, dt));
      d.heel = null;
      d.settled = { x: g.p.x, y: g.p.y };
    } else rest(g, d, dt);
    return standing(g, d, dt);
  }
  d.heel = null;
  if (!d.moving && dist < FOLLOW.go && !(halfOut && dist > 12)) return standing(g, d, dt);
  if (d.moving && dist < FOLLOW.near && !halfOut) return rest(g, d, dt);
  // He goes as fast as the hero goes away from him, and a little more or less until the distance is right.
  const away = dist > 1 ? Math.max(0, (h.vx * o.x + h.vy * o.y) / dist) : 0;
  const speed = Math.min(Math.max(FOLLOW.fast, pace * 1.5), Math.max(halfOut ? 50 : 26, away + (dist - FOLLOW.gap) * 2.6));
  // (Right up to the hero, which happens at the edge of a screen, he slows down first.)
  walk(g, d, { x: g.p.x - 1, y: g.p.y }, Math.min(speed, Math.max(20, dist * 5)), dt, { soon: dist > 34 && away > 20 });
  if (!d.moving) standing(g, d, dt);
}

/** Somebody else stands where he stands. */
function crowded(g: Game, d: DogState): Actor | null {
  if (d.idle < 0.35) return null;
  return g.actors.find((a) => a.type === 'npc' && !a.off && !a.remove && Math.abs(d.x + 6 - a.x - a.w / 2) < 13 && Math.abs(d.y + 4 - a.y - a.h / 2) < 9) ?? null;
}
/** Nobody wants a dog on his feet: a step or two aside. */
function aside(g: Game, d: DogState): Spot | null {
  const a = crowded(g, d);
  if (!a) return null;
  const spots = [[-1, 0], [1, 0], [0, 1], [0, -1]].map(([x, y]) => ({ x: a.x + a.w / 2 - 6 + x! * 17, y: a.y + a.h / 2 - 4 + y! * 14 }));
  return spots.filter((s) => dogFits(g, s.x, s.y) && !covers(g, s)).sort((m, n) => Math.hypot(m.x - d.x, m.y - d.y) - Math.hypot(n.x - d.x, n.y - d.y))[0] ?? null;
}

/**
 * The hero is somewhere he cannot follow, or far off. Where the hero jumped, he jumps as well.
 * Otherwise he waits, and once he is out of the picture he comes running into it from its edge.
 */
function leftBehind(g: Game, d: DogState, dt: number): boolean {
  const o = offHero(g, d);
  const dist = Math.hypot(o.x, o.y);
  const no = d.cut && d.path.length > 0;
  if (d.hop && !g.p.hop && (no || !d.moving)) {
    const j = d.hop;
    if (dist < FOLLOW.go || !dogFits(g, nearestFit(g, j.to.x, j.to.y).x, nearestFit(g, j.to.x, j.to.y).y, true) || (!no && canReach(g, d, { x: g.p.x - 1, y: g.p.y }))) {
      if (dist < FOLLOW.go || !no) d.hop = null;
    } else if (canReach(g, d, j.from)) {
      if (!mayGo(d, true)) standing(g, d, dt);
      else if (Math.hypot(j.from.x - d.x, j.from.y - d.y) < 4) {
        const to = nearestFit(g, j.to.x, j.to.y);
        leapTo(d, to.x, to.y);
        d.hop = null;
        d.cut = false;
      } else walk(g, d, j.from, 100, dt);
      return true;
    } else d.hop = null;
  }
  if (dist <= FOLLOW.lost && !no) d.lost = 0;
  else d.lost += dt;
  if (d.lost < 0.6 && dist < FOLLOW.lost * 1.6) return false;
  if (inPicture(g, d) && dist < FOLLOW.lost * 1.6) return false;
  if (g.p.hop || g.p.fallT > 0) return false;
  const at = outOfSight(g, { x: g.p.x - 1, y: g.p.y });
  if (at) {
    putDog(d, at.x, at.y, toward(g.p.x - at.x, g.p.y - at.y));
    watchHero(g, d, dt);
  } else placeDog(g, d);
  return true;
}

// ------------------------------------------------------- standing about
/** What he looks at when nothing else goes on: somebody, or something, that is near. */
function curious(g: Game, d: DogState): Facing {
  let best: { x: number; y: number } = { x: g.p.x + 5, y: g.p.y + 4 };
  let near = 60;
  for (const a of g.actors) {
    if (a.off || a.remove || a.dead || !['npc', 'enemy', 'chest', 'sign', 'fishing', 'waystone'].includes(a.type)) continue;
    const far = Math.hypot(a.x + a.w / 2 - d.x - 6, a.y + a.h / 2 - d.y - 4);
    if (far < near) {
      near = far;
      best = { x: a.x + a.w / 2, y: a.y + a.h / 2 };
    }
  }
  return toward(best.x - d.x - 6, best.y - d.y - 4, d.facing);
}

/** He stands. After a while he sits, looks round, has a sniff, and in the end lies down. */
function standing(g: Game, d: DogState, dt: number): void {
  if (d.moving) return;
  const was = d.idle;
  d.idle += dt;
  const at = (t: number): boolean => was < t && d.idle >= t;
  if (d.foe) return onGuard(g, d, d.foe);
  if (d.act?.name === 'growl') d.act = null;
  // (The next one is coming, and he knows it.)
  if (g.first) d.idle = Math.min(d.idle, 1);
  if (inDeep(g, d)) return;
  if (d.wet && d.idle > 0.3 && !d.act) return shakeOff(g, d);
  const t = d.idle;
  if (at(IDLE.sit)) d.sit = true;
  if (t < IDLE.sniff && at(IDLE.look)) turnTo(d, curious(g, d));
  if (at(IDLE.look + 2.5)) turnTo(d, toward(offHero(g, d).x, offHero(g, d).y, d.facing));
  if (at(IDLE.sniff)) {
    d.sit = false;
    act(d, 'sniff', 2.2);
  }
  if (at(IDLE.sniff + 2.6)) d.sit = true;
  if (at(IDLE.sniff + 6)) turnTo(d, curious(g, d));
  if (at(IDLE.lie)) act(d, 'lie', Infinity);
}

function shakeOff(g: Game, d: DogState): void {
  d.wet = false;
  d.sit = false;
  act(d, 'shake', 0.6);
  g.sfx.push('splash');
}

// ------------------------------------------------------- enemies about
/** The nearest living enemy he can see. He keeps his eye on it until it is clearly gone, or another one is clearly nearer. */
function watchFoe(g: Game, d: DogState): void {
  const off = (a: Actor): number => Math.min(Math.hypot(a.x + a.w / 2 - d.x - 6, a.y + a.h / 2 - d.y - 4), Math.hypot(a.x + a.w / 2 - g.p.x - 5, a.y + a.h / 2 - g.p.y - 4));
  let best: Actor | null = null;
  let near = 72;
  for (const a of g.actors) {
    if (a.team !== 'enemy' || a.dead || a.off || a.remove || a.d.hid === true || (g.room && a.room !== null && a.room !== g.room.id && a.ent)) continue;
    const far = off(a) - (a === d.foe ? 16 : 0);
    if (far < near) {
      near = far;
      best = a;
    }
  }
  // One bark for each of the first three, and then his teeth.
  if (best && best !== d.foe && g.first) {
    d.foe = best;
    barkOnce(g, d, best);
  }
  d.foe = best;
}

/** He stands with his teeth showing, and does not take his eyes off it. */
function onGuard(g: Game, d: DogState, a: Actor): void {
  if (d.sinceTurn > 0.4) turnTo(d, toward(a.x + a.w / 2 - d.x - 6, a.y + a.h / 2 - d.y - 4, d.facing));
  d.sit = false;
  d.idle = Math.min(d.idle, 1);
  if (inDeep(g, d)) return;
  if (!d.act || (d.act.name !== 'growl' && d.act.name !== 'bark' && d.act.name !== 'shake')) act(d, 'growl', Infinity);
}

/** It comes too near to him, or the hero is not between them: a few steps back. */
function exposed(g: Game, d: DogState, a: Actor): boolean {
  if (d.sinceStop < 1.1) return false;
  const mine = Math.hypot(a.x + a.w / 2 - d.x - 6, a.y + a.h / 2 - d.y - 4);
  return mine < 34 && mine < Math.hypot(a.x + a.w / 2 - g.p.x - 5, a.y + a.h / 2 - g.p.y - 4) + 6;
}

/** The water flies. */
function drip(g: Game, d: DogState): void {
  const n = Math.floor((d.act?.t ?? 0) * 30);
  if (n % 2 === 1) return;
  const a = n * 2.4;
  g.fx.push({ kind: 'puff', x: d.x + 6 + Math.cos(a) * 6, y: d.y - 1 + Math.sin(a) * 4, t: 0, life: 0.3, vx: Math.cos(a) * 34, vy: Math.sin(a) * 22 - 8, color: '#cfeaf2' });
}

// -------------------------------------------------------- running ahead
/** How far along the way a place is, and how far off it. */
function along(way: readonly { x: number; y: number; at: number }[], x: number, y: number): { at: number; off: number } {
  let best = { at: 0, off: Infinity };
  for (let i = 1; i < way.length; i++) {
    const a = way[i - 1]!;
    const b = way[i]!;
    const len = b.at - a.at || 1;
    const k = Math.max(0, Math.min(1, ((x - a.x) * (b.x - a.x) + (y - a.y) * (b.y - a.y)) / (len * len)));
    const off = Math.hypot(a.x + (b.x - a.x) * k - x, a.y + (b.y - a.y) * k - y);
    if (off < best.off) best = { at: a.at + len * k, off };
  }
  return best;
}

/**
 * On the first morning he knows where they are going. He runs to the next place worth a stop (a
 * corner, the bridge, the old man, the shore), turns round and waits, and only goes on when the
 * hero comes near. False when he should follow as usual, because the hero has gone elsewhere.
 */
function lead(g: Game, d: DogState, way: readonly (readonly [number, number])[], dt: number): boolean {
  let s = d.ahead;
  const fresh = s?.way !== way;
  if (!s || fresh) {
    let at = 0;
    const stops = way.map(([x, y], i) => {
      const p = way[i - 1];
      if (p) at += Math.hypot(x - p[0], y - p[1]) * 16;
      return { x: x * 16 + 2, y: y * 16 + 4, at };
    });
    s = { way, stops, to: -1, wait: 0, there: false, hero: NaN, pace: 0, out: false };
  }
  const hero = along(s.stops, g.p.x - 1, g.p.y);
  const o = offHero(g, d);
  const dist = Math.hypot(o.x, o.y);
  // Off he goes somewhere else? Then back to him, and after a while he tries to fetch him.
  if (hero.off > (d.ahead ? LEAD.stray : LEAD.back) || dist > (d.ahead ? 150 : 110)) {
    if (d.ahead) d.astray = 0;
    d.ahead = null;
    if (nagging(d, dt, FETCH.out)) d.fetch = { phase: 'come', t: 0, to: null };
    else follow(g, d, dt);
    return true;
  }
  if (fresh) d.sit = false;
  d.ahead = s;
  // The hero has come to a stand right on top of him: a step aside first.
  if (d.hero.still > 0.25 && (d.heel || (!d.moving && covers(g, d)))) {
    follow(g, d, dt);
    return true;
  }
  d.heel = null;
  const mine = along(s.stops, d.x, d.y).at;
  const last = s.stops.length - 1;
  const by = Math.abs(hero.at - s.hero) < 12 ? (hero.at - s.hero) / dt : 0;
  s.pace += (by - s.pace) * Math.min(1, dt * 5);
  s.hero = hero.at;
  const coming = s.pace > 24;
  const near = dist < LEAD.near || hero.at > mine - 8;
  const goal = s.stops[Math.max(s.to, 0)]!;
  // On to the next one, once the hero has come near (or gone by). With the hero at his heels he does not even stop there.
  const past = coming && dist < LEAD.on && Math.hypot(goal.x - d.x, goal.y - d.y) < 26;
  if (s.to < 0 || (s.to < last && ((s.there && near && s.wait > 0.35) || past))) {
    let n = s.to < 0 ? 0 : past ? s.to + 1 : s.to;
    while (n < last && s.stops[n]!.at < Math.max(mine + 14, hero.at + 34)) n++;
    s.to = n;
    s.there = false;
    s.wait = 0;
  }
  // (The hero does not wait for him: then there is no point in stopping there any more.)
  while (s.to < last && hero.at > s.stops[s.to]!.at - 22) {
    s.to++;
    s.there = false;
    s.wait = 0;
  }
  const stop = s.stops[s.to]!;
  let to: Spot = { x: stop.x, y: stop.y };
  // At the edge of the picture he waits, in full view, until the hero is close behind him. Then he
  // is through first: no farther than its very rim, from where he runs on as soon as the hero is
  // through as well. If nobody comes he looks round the corner again.
  if (coming && (near || dist < LEAD.on)) {
    if (!s.out) s.wait = Math.min(s.wait, 0.4);
    s.out = true;
  }
  else if (d.hero.still > 0.7 || s.pace < -16) s.out = false;
  const r = g.screens ? g.room : null;
  const rim = s.out ? 16 : 0;
  if (r) to = { x: Math.max(r.x + 6 - rim, Math.min(r.x + r.w - 17 + rim, to.x)), y: Math.max(r.y + 12 - rim, Math.min(r.y + r.h - 14 + rim, to.y)) };
  const edge = to.x !== stop.x || to.y !== stop.y;
  // (On the rim he stands beside the way, not in it.)
  if (s.out && to.x !== stop.x && Math.abs(to.y - g.p.y) < 13) {
    const y = [g.p.y + 14, g.p.y - 14].find((v) => dogFits(g, to.x, v));
    if (y !== undefined) to = { x: to.x, y };
  }
  const left = Math.hypot(to.x - d.x, to.y - d.y);
  if ((d.moving && !s.there) || left > (s.there ? 24 : 6)) {
    if (s.out) s.wait = 0;
    if (!walk(g, d, to, LEAD.speed, dt, { round: true, soon: coming || near }) && (d.moving || !d.cut)) {
      if (!d.moving) standing(g, d, dt);
      return true;
    }
  }
  // (Out there nobody sees what he does.)
  if (r && (d.x < r.x - 1 || d.x + DOG_W > r.x + r.w + 1 || d.y < r.y - 1 || d.y + DOG_H > r.y + r.h + 1)) {
    s.there = !edge;
    s.wait = 0;
    rest(g, d, dt);
    if (!d.moving) turnTo(d, toward(o.x, o.y, d.facing));
    return true;
  }
  // There: he turns round, wags, barks when it takes long, has a sniff, sits down.
  if (!edge) s.there = true;
  const was = s.wait;
  s.wait += dt;
  d.idle += dt;
  const at = (t: number): boolean => was < t && s.wait >= t;
  const end = s.to === last && !edge;
  const look = toward(o.x, o.y, d.facing);
  // (At the water he looks at the water.)
  if (s.wait > 0.12 && !(end && dist < 48 && s.wait > 1.6)) turnTo(d, look);
  if (at(0.4)) {
    d.sit = false;
    act(d, 'wag', 1.6);
  }
  if (end && at(0.8)) bark(g, d);
  if (end && s.wait > 1.6 && dist < 48) turnTo(d, 'up');
  if (at(2.4)) d.sit = true;
  // He calls once, twice, and then he comes and gets him. Each time he leaves it for longer.
  if (at(5)) bark(g, d);
  if (at(9)) act(d, 'sniff', 1.6);
  if (at(11)) d.sit = true;
  if (at(16)) {
    bark(g, d);
    g.sfx.push('whine');
  }
  if (at(18)) act(d, 'paw', 1.8);
  if (at(20)) d.sit = true;
  if (at(30)) act(d, 'lie', 9);
  if (s.wait > 40 && !(end && dist < 48)) {
    s.wait = 1;
    d.fetch = { phase: 'come', t: 0, to: null };
  }
  return true;
}

/** When he comes to fetch the hero, in seconds since he began to wait: less and less often. */
const FETCH = { out: [5, 20, 60], home: [22, 48, 90], every: 70, steps: 4 };

/** Has he waited long enough to say so (again)? */
function nagging(d: DogState, dt: number, when: readonly number[]): boolean {
  d.astray += dt;
  const next = when[d.calls] ?? when[when.length - 1]! + (d.calls - when.length + 1) * FETCH.every;
  if (d.astray < next) return false;
  d.calls++;
  return true;
}

/** In a house on the first morning: when nothing happens for a while he goes to the door and scratches at it. */
function atHome(g: Game, d: DogState, dt: number): boolean {
  const stage = openingStage(g);
  if (stage !== 'road' && stage !== 'lake') return false;
  if (!nagging(d, dt, FETCH.home)) return false;
  d.fetch = { phase: 'go', t: 0, to: null };
  return true;
}

/** A few steps the right way from where he is, never out of the picture. */
function ahead(g: Game, d: DogState): Spot | null {
  const way = rightWay(g, [Math.floor((d.x + DOG_W / 2) / 16), Math.floor((d.y + DOG_H / 2) / 16)]);
  if (!way) return null;
  const home = dogWay(g) === null;
  let at: Spot | null = null;
  way.slice(0, home ? way.length : FETCH.steps).forEach(([x, y]) => {
    const s = { x: x * 16 + 2, y: y * 16 + 4 };
    const r = g.screens ? g.room : null;
    if (r && (s.x < r.x + 2 || s.x + DOG_W > r.x + r.w - 2 || s.y < r.y + 8 || s.y + DOG_H > r.y + r.h - 2)) return;
    at = s;
  });
  return at;
}

/** Up to the hero with a bark, a few steps back towards the lake (or to the door), a look over his shoulder. */
function fetchHero(g: Game, d: DogState, dt: number): boolean {
  const f = d.fetch!;
  f.t += dt;
  const o = offHero(g, d);
  const dist = Math.hypot(o.x, o.y);
  if (f.phase === 'come') {
    if (dist > 28 && f.t < 4) {
      walk(g, d, { x: g.p.x - 1, y: g.p.y }, LEAD.speed, dt);
      return true;
    }
    rest(g, d, dt);
    if (d.moving) return true;
    turnTo(d, toward(o.x, o.y, d.facing));
    bark(g, d);
    d.fetch = { phase: 'go', t: -0.7, to: null };
    return true;
  }
  if (f.phase === 'go') {
    // (He says it to the end.)
    if (f.t < 0 || (f.t < 1 && d.act?.name === 'bark')) return true;
    f.to ??= ahead(g, d);
    if (f.to && f.t < 4 && !walk(g, d, f.to, LEAD.speed, dt, { round: true }) && !(d.cut && !d.moving)) return true;
    if (!f.to) rest(g, d, dt);
    if (d.moving) return true;
    d.fetch = { phase: 'wait', t: 0, to: f.to };
    return true;
  }
  const was = f.t - dt;
  const at = (t: number): boolean => was < t && f.t >= t;
  const door = dogWay(g) === null;
  d.idle += dt;
  if (door) {
    // Scratch, scratch. A look back. Scratch.
    if (at(0.2)) {
      turnTo(d, 'down');
      act(d, 'paw', 1.1);
      g.sfx.push('step');
    }
    if (at(1.5)) {
      turnTo(d, toward(o.x, o.y, d.facing));
      if (d.calls % 2 === 1) bark(g, d);
      else g.sfx.push('whine');
    }
    if (at(2.8)) {
      turnTo(d, 'down');
      act(d, 'paw', 1.1);
      g.sfx.push('step');
    }
    if (at(4)) d.sit = true;
  } else {
    if (at(0.2)) turnTo(d, toward(o.x, o.y, d.facing));
    if (at(0.4)) act(d, 'wag', 2.2);
  }
  if (f.t < (door ? 9 : 3) && dist < 90) return true;
  d.fetch = null;
  return false;
}

// ---------------------------------------------------- what his nose says
/** Something is here that no eye can see: he stops, looks straight at it and wonders. Revelation shows what he means. */
function wonder(g: Game, d: DogState, dt: number): boolean {
  const it = g.revealT > 0 ? undefined : g.actors.find((a) => (a.type === 'chest' || a.type === 'pickup') && a.props.hidden === true && !a.remove && !g.flags.has(`got.${g.map.id}.${a.id}`) && (!g.room || a.room === g.room.id) && Math.hypot(a.x + 8 - g.p.x - 5, a.y + 8 - g.p.y - 4) < 60);
  if (!it) {
    d.sniff = 0;
    return false;
  }
  d.sniff -= dt;
  if (d.sniff <= 0) {
    d.sniff = 4;
    g.sfx.push('bark');
    g.pop(d.x + 6, d.y - 12, 'text', '#b5e48c', '?');
  }
  // For a moment he will not come along.
  if (d.sniff < 2.6) return false;
  rest(g, d, dt);
  if (!d.moving) {
    d.sit = false;
    turnTo(d, toward(it.x + 2 - d.x, it.y + 4 - d.y, d.facing));
  }
  return true;
}

/** Something is buried within his nose's reach: he goes to it, stops and points, and whines now and then. */
function nose(g: Game, d: DogState, dt: number): boolean {
  if (g.dungeonId !== '' || g.p.swim) return false;
  const reach = 44 + g.ring('nose');
  const spot = g.actors.find((a) => a.type === 'dig' && a.frame === 0 && !a.off && (!g.room || a.room === g.room.id) && Math.hypot(a.x + 8 - g.p.x - 5, a.y + 8 - g.p.y - 4) < (d.nose === a.id ? reach + 14 : reach));
  if (!spot) {
    d.nose = d.bored = '';
    return wonder(g, d, dt);
  }
  // The hero goes on without a look: then he comes along, and leaves it at that until they are back.
  const o = offHero(g, d);
  if (d.nose === spot.id && Math.hypot(o.x, o.y) > 34 && d.hero.vx * o.x + d.hero.vy * o.y > 30 * Math.hypot(o.x, o.y)) d.bored = spot.id;
  if (d.bored === spot.id && d.hero.still > 0.8) d.bored = '';
  if (d.bored === spot.id) {
    d.nose = '';
    return false;
  }
  // He stands beside the spot, on whichever side he came from.
  const sides = (d.x + 6 < spot.x + 8 ? [-12, 12] : [12, -12]).map((o) => ({ x: spot.x + 2 + o, y: spot.y + 4 }));
  if (d.nose !== spot.id) {
    if (!sides.some((s) => dogFits(g, s.x, s.y) && canReach(g, d, s))) return false;
    d.nose = spot.id;
    d.sniff = 0;
  }
  const to = Math.hypot(sides[0]!.x - d.x, sides[0]!.y - d.y) < 3 || dogFits(g, sides[0]!.x, sides[0]!.y) ? sides[0]! : sides[1]!;
  if (Math.hypot(to.x - d.x, to.y - d.y) > 2 || d.moving) {
    walk(g, d, to, 84, dt);
    return true;
  }
  turnTo(d, to.x + 6 < spot.x + 8 ? 'right' : 'left');
  d.sit = false;
  d.sniff -= dt;
  if (!d.act || d.act.name === 'growl' || d.act.name === 'lie' || d.act.name === 'wait') act(d, 'sniff', Infinity);
  if (d.sniff <= 0) {
    d.sniff = 2.6;
    bark(g, d);
    g.pop(d.x + 6, d.y - 12, 'text', '#f9d77a', '!');
  }
  return true;
}

/** He has been asked: over to it, and the earth flies. */
function digHere(g: Game, d: DogState, dt: number): void {
  const at = d.dig!;
  at.t += dt;
  // (No way to it, or too far: he digs where he got to, and has it all the same.)
  if (!at.there && (walk(g, d, at, 100, dt) || at.t > 2)) at.there = true;
  if (!at.there) return;
  rest(g, d, dt);
  d.sit = false;
  if (at.face) turnTo(d, at.face);
  if (d.act?.name !== 'dig') act(d, 'dig', Infinity);
}

/** Talk to the dog when the player faces him: he must be ahead, within reach, and not off to one side. */
export function interactDog(g: Game, d: DogState): boolean {
  if (!SCRIPTS.dog_talk || !dogAhead(g, d)) return false;
  // (There is something that has been waiting to be said.)
  if (playPending(g)) return true;
  g.run('dog_talk');
  // Before the wand he has only one word for it, and four legs to show it with.
  const stage = openingStage(g);
  if (stage === 'road' || stage === 'lake') d.fetch = { phase: 'go', t: -0.1, to: null };
  return true;
}

export function dogAhead(g: Game, d: DogState): boolean {
  const p = g.p;
  // Centre of the dog (he is drawn about 12 x 8) against the centre of the hero.
  const dx = d.x + DOG_W / 2 - (p.x + PLAYER.hitboxW / 2);
  const dy = d.y + DOG_H / 2 - (p.y + PLAYER.hitboxH / 2);
  const f = FACE[p.facing];
  const along = dx * f.x + dy * f.y;
  const across = Math.abs(dx * f.y) + Math.abs(dy * f.x);
  // (He sits anywhere within 18 px, often at a diagonal, so the reach is generous to the side.)
  return along >= 4 && along <= 22 && across <= 14;
}
