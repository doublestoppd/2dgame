// The playable opening: a morning at home, a stranger on the road, a fish, and
// everything that goes wrong after it. The scenes themselves are the scripts
// "opening_1" ... "opening_7" (src/content/scripts/story.json); this module
// decides which one comes next, runs the first fight (what closes the ways out
// meanwhile are things that stand there: sheep, a cart, a goose, thorns), and leaves the world in one and the same state
// whether the opening was played or skipped.
//
// It is active while the flag "op.on" is set. Only Game.newGame sets it, so
// the debug menu and the editor's playtest never see it. How far it has got is kept in the save as well (openingStage):
//   op.home   the scene at home is over
//   op.met    the old man on the road has been met
//   op.caught the first fish is landed
//   has_wand  the wand is in hand (scenes 4 and 5 are over)
//   op.fought the first fight is won
// All "op." flags are gone once the opening is over (settle).

import { PLAYER, TILE } from '../core/config';
import { TERRAIN, type GameMap } from '../core/mapFormat';
import { SCREEN_H, SCREEN_W, screenId, screenOrigin } from '../core/world';
import { FISH } from './data';
import { burstThorns } from './critters';
import { fishFlag } from './fishing';
import { barkOnce, placeDog, putDog } from './dog';
import { toward, turnTo } from './dogwalk';
import type { Game } from './game';
import { atBridge, newMorning, overtake, placeOldMan, updateOldMan } from './morning';
import { maxHp } from './save';
import { defineSprite } from './sprites';
import type { Actor } from './types';

export { talkOswin } from './morning';

export type OpeningStage = 'home' | 'road' | 'lake' | 'fight' | 'after';

const HOME = 'wb_home';
const WORLD = 'overworld';
/** Marks on the maps the opening is played on (spawns and entities, see content-src/maps). */
export const OPENING_MARKS: readonly [map: string, id: string][] = [
  [HOME, 'morning'], [WORLD, 'opening_road'], [WORLD, 'old_man'], [WORLD, 'intro_fish'], [WORLD, 'fishing_breach'], [WORLD, 'to_veil'],
];

/** The fishing cove, where the stranger comes and the first fight is fought. */
export const COVE = 'J10';
/** Village, river bridge and fishing cove: the screens the hero keeps to before the opening is over. */
export const OPENING_SCREENS: readonly string[] = ['H9', 'G10', 'H10', 'G11', 'H11', 'I10', COVE];
/** He never gets nearer than this (in tiles) to the next picture outside it: something stands there. */
const EDGE = 0.6;
/** The old man stands on the bridge. The hero meets him from here on (tiles from the left of that screen), and no picture changes meanwhile. */
const MEET_X = 2.4;

/** A place on a screen, in tiles of the world. */
const on = (screen: string, x: number, y: number): readonly [number, number] => {
  const o = screenOrigin(screen);
  return [o.x + x, o.y + y];
};
/**
 * The way from the house to the fishing spot, as the dog knows it: to the old man first, and then
 * over the bridge. Every place in it is one where he stops, turns round and waits for the hero.
 */
const DOG_WAY = {
  // Past the well; the end of the village; the foot of the bridge, by the old man.
  road: [on('H10', 4, 5), on('H10', 8, 5), on('I10', 1, 5), on('I10', 4, 6)],
  // The middle of the bridge; its far end; where the path turns up to the water; the shore.
  // (Wherever they met, it begins in the village.)
  lake: [on('H10', 4, 5), on('H10', 8, 5), on('I10', 1, 5), on('I10', 4, 5), on('I10', 7, 5), on('I10', 9, 5), on(COVE, 2, 4), on(COVE, 4, 2)],
} as const;

/** Can the hero get here (in tiles) while this part of the opening is on? (Nothing asks this during play; the tests hold the village to it.) */
export function openingAllows(stage: OpeningStage, x: number, y: number): boolean {
  const screens = stage === 'fight' ? [COVE] : OPENING_SCREENS;
  return [[-EDGE, 0], [EDGE, 0], [0, -EDGE], [0, EDGE]].every(([dx, dy]) => screens.includes(screenId(Math.floor((x + dx!) / SCREEN_W), Math.floor((y + dy!) / SCREEN_H))));
}

/** The dog runs ahead to the fishing spot on that first morning: the path he takes (in tiles), or null. */
export function dogWay(g: Game): readonly (readonly [number, number])[] | null {
  const stage = openingStage(g);
  return (stage === 'road' || stage === 'lake') && g.map.id === WORLD ? DOG_WAY[stage] : null;
}

/** The three creatures that follow Vaelkor through, one after another. */
export const FIRST_FOES = ['breach_mite', 'breach_drifter', 'breach_ram'] as const;
export const FOE_ID = 'first_foe';

export interface FightState {
  /** Which of FIRST_FOES is out (-1: none yet). */
  foe: number;
  /** Seconds until the next one comes. */
  wait: number;
  /** Seconds since the one that is out was last hit (its prompt comes back after a while). */
  idle: number;
  /** He has lost twice: they take their time now. */
  gentle?: boolean;
  /** What it and the hero had left in the last frame, and how long it stays where it is after hitting him. */
  foeHp?: number;
  heroHp?: number;
  rest?: number;
}

export function openingActive(g: Game): boolean {
  return g.flags.has('op.on');
}

export function openingStage(g: Game): OpeningStage | null {
  if (!openingActive(g)) return null;
  if (!g.flags.has('op.home')) return 'home';
  if (g.flags.has('has_wand')) return g.flags.has('op.fought') ? 'after' : 'fight';
  return g.flags.has('op.met') ? 'lake' : 'road';
}

/** Are the places the opening needs on these maps? (Tests and the editor may bring worlds of their own.) */
export function openingPossible(maps: Map<string, GameMap>): boolean {
  return OPENING_MARKS.every(([m, id]) => maps.get(m)?.entities.some((e) => e.id === id) === true);
}

/** A new game begins: the hero wakes up at home. */
export function startOpening(g: Game): void {
  g.setFlag('op.on');
  g.morning = newMorning();
  g.enterMap(HOME, 'morning');
}

/** A map was entered while the opening is on (new game, a door, Continue, or trying the fight again). */
export function openingEnter(g: Game): void {
  g.first = null;
  const stage = openingStage(g);
  placeOldMan(g);
  if (stage === 'home') {
    g.script.dark = 1;
    g.run('opening_1');
  } else if (stage === 'fight') startFight(g);
  else if (stage === 'after') g.run('opening_7');
  if (stage === 'fight') {
    // On the open grass, with the light in front of him, not with his back to the water.
    const b = g.map.entities.find((e) => e.id === 'to_veil');
    if (b) {
      g.p.x = g.p.safeX = (b.x - 4) * TILE + (TILE - PLAYER.hitboxW) / 2;
      g.p.y = g.p.safeY = b.y * TILE + TILE - PLAYER.hitboxH;
      g.p.facing = 'right';
      if (g.dog) placeDog(g, g.dog);
      g.snapCamera();
    }
  }
}

function startFight(g: Game): void {
  g.first = freshFight(g);
  g.music = 'battle';
}

/** Whoever has been beaten once does not come back: it goes on with the one that beat him. */
const freshFight = (g: Game): FightState => ({ foe: (g.flags.has('op.foe2') ? 2 : g.flags.has('op.foe1') ? 1 : 0) - 1, wait: 0.9, idle: 0, gentle: g.flags.has('op.lost2') });

/** The hero has fallen in the first fight. */
export function lostFirst(g: Game): void {
  if (g.first) g.setFlag(g.flags.has('op.lost1') ? 'op.lost2' : 'op.lost1');
}

/** What a scene hands back to the game: ["opening", step] in the scripts. */
export function openingStep(g: Game, step: string): void {
  if (step === 'home') g.setFlag('op.home');
  else if (step === 'leave') g.morning.leaving = true;
  else if (step === 'met') {
    g.setFlag('op.met');
    g.morning.leaving = true;
    g.marks.clear();
  }
  else if (step === 'look') faceEachOther(g, true);
  else if (step === 'watch') faceEachOther(g, false);
  else if (step === 'fight') startFight(g);
  else if (step === 'done') settle(g);
}

/** The hero and the dog turn to the old man, wherever they met; when they are talking he turns to them too. */
function faceEachOther(g: Game, both: boolean): void {
  const man = g.actor('old_man');
  if (!man) return;
  const dx = man.x + man.w / 2 - (g.p.x + PLAYER.hitboxW / 2);
  const dy = man.y + man.h / 2 - (g.p.y + PLAYER.hitboxH / 2);
  g.p.facing = toward(dx, dy);
  if (g.dog) {
    g.dog.sit = false;
    turnTo(g.dog, toward(man.x + 2 - g.dog.x, man.y + 2 - g.dog.y));
  }
  if (both) man.facing = toward(-dx, -dy);
}

/** The fish the hero lands that morning: the commonest one of the lake. */
const firstFish = () => (FISH.common ?? []).reduce((m, f) => (f.weight > m.weight ? f : m));

/** The first fish is on the bank. It is not sold: Nell is waiting for it. */
export function openingCatch(g: Game): void {
  if (!g.flags.has('op.caught')) {
    g.save.items.fish_caught = (g.save.items.fish_caught ?? 0) + 1;
    g.setFlag(fishFlag(firstFish()));
    g.setFlag('op.caught');
  }
  g.run('opening_4');
}

/**
 * The opening is over. Played or skipped, this is the state the adventure
 * starts in: wand in hand, full hearts, the hero and the dog in front of the
 * Breach, the way from the village on the map.
 */
export function settle(g: Game): void {
  if (!g.flags.has('op.caught')) {
    g.save.items.fish_caught = (g.save.items.fish_caught ?? 0) + 1;
    g.setFlag(fishFlag(firstFish()));
  }
  for (const f of [...g.flags]) if (f.startsWith('op.')) g.setFlag(f, false);
  g.setFlag('breach_open');
  g.setFlag('has_wand');
  g.first = null;
  g.marks.clear();
  g.breach = { to: 'rest', at: -99 };
  g.actors = g.actors.filter((a) => a.id !== FOE_ID && a.type !== 'drop');
  g.shots = [];
  g.save.hp = maxHp(g.save);
  g.save.map = g.map.id;
  g.save.spawn = 'intro_fish';
  g.music = 'field';
  const b = g.map.entities.find((e) => e.id === 'to_veil');
  if (b) {
    const p = g.p;
    p.x = p.safeX = (b.x - 2) * TILE + (TILE - PLAYER.hitboxW) / 2;
    p.y = p.safeY = (b.y - 2) * TILE + TILE - PLAYER.hitboxH;
    p.facing = 'left';
    p.swim = false;
    p.moving = false;
    p.cd = {};
    if (g.dog) {
      const x = (b.x - 3) * TILE + 2;
      const y = (b.y - 2) * TILE + 4;
      // (Played to the end he stands there already.)
      if (Math.hypot(g.dog.x - x, g.dog.y - y) > 1) putDog(g.dog, x, y);
      turnTo(g.dog, 'right');
      g.dog.sit = false;
    }
    // The way from his door is on the map, however he came here.
    for (const id of ['H10', 'I10', COVE]) {
      const [x, y] = on(id, SCREEN_W / 2, SCREEN_H / 2);
      g.explore(x * TILE, y * TILE);
    }
  }
  g.requestSave();
}

/** Pause menu -> Skip the opening. */
export function skipOpening(g: Game): void {
  g.script.abort(g);
  g.fade = null;
  // (Off first, or arriving at the lake would start the next scene.)
  g.setFlag('op.on', false);
  g.enterMap(WORLD, 'intro_fish');
  g.bannerT = 0;
  settle(g);
  g.snapCamera();
  // What he has missed, in a few words.
  g.run('opening_skipped');
}

/** The debug menu jumps out of the opening: nothing of it may follow the hero. */
export function dropOpening(g: Game): void {
  for (const f of [...g.flags]) if (f.startsWith('op.')) g.setFlag(f, false);
  g.first = null;
}

const tileX = (g: Game): number => (g.p.x + PLAYER.hitboxW / 2) / TILE;
const tileY = (g: Game): number => (g.p.y + PLAYER.hitboxH / 2) / TILE;

/** One frame of free play while the opening is on. */
export function updateOpening(g: Game, dt: number): void {
  const stage = openingStage(g);
  if (stage === null || g.script.active || g.fade) return;
  updateOldMan(g, dt);
  if (g.map.id !== WORLD || g.script.active) return;
  if (stage === 'road') {
    // On the bridge they cannot miss each other.
    const o = screenOrigin('I10');
    const man = g.actor('old_man');
    if (!man || man.off || g.slide || g.room?.id !== 'I10' || tileX(g) < o.x + MEET_X) return;
    if (atBridge(man)) g.run('opening_3');
    else overtake(g, man);
  } else if (stage === 'fight') updateFight(g, dt);
}

// ------------------------------------------------------------ first fight
function updateFight(g: Game, dt: number): void {
  const f = (g.first ??= freshFight(g));
  const foe = g.actor(FOE_ID);
  if (foe && !foe.dead) {
    f.idle = foe.hp < (f.foeHp ?? foe.maxHp) ? 0 : f.idle + dt;
    f.foeHp = foe.hp;
    if (f.gentle) goEasy(g, foe, f, dt);
    warn(g, foe, f, dt);
    if (FIRST_FOES[f.foe] === 'breach_drifter') drift(g, foe, dt, f.idle);
    else if (FIRST_FOES[f.foe] === 'breach_ram' && foe.state === 'idle' && foe.stun <= 0) {
      // It comes looking for the hero until it has him in line, so nobody waits for a fight out of sight.
      const dx = g.p.x - foe.x;
      const dy = g.p.y - foe.y;
      const len = Math.hypot(dx, dy);
      if (len > 56) g.move(foe, (dx / len) * 34 * dt, (dy / len) * 34 * dt, 'ground', foe);
      // Near him it only has to get into line: this is the one that teaches him to dodge, so it must not dither.
      else if (Math.abs(dx) < Math.abs(dy)) g.move(foe, Math.sign(dx) * Math.min(Math.abs(dx), 40 * dt), 0, 'ground', foe);
      else g.move(foe, 0, Math.sign(dy) * Math.min(Math.abs(dy), 40 * dt), 'ground', foe);
    }
    return;
  }
  f.wait -= dt;
  if (f.wait > 0) return;
  // (One is down: it stays down.)
  if (f.foe >= 0) g.setFlag(`op.foe${f.foe + 1}`);
  // Beaten twice already: something for him lies in the grass.
  if (f.gentle && f.foe >= 0 && g.save.hp < maxHp(g.save)) {
    const [x, y] = on(COVE, 1, 6);
    g.spawn('drop', x * TILE + 4, y * TILE + 4, { item: 'heal:2' });
  }
  f.foe++;
  f.idle = 0;
  delete f.foeHp;
  f.wait = 1.1;
  const kind = FIRST_FOES[f.foe];
  if (!kind) {
    g.first = null;
    burstThorns(g);
    g.setFlag('op.fought');
    g.run('opening_7');
    return;
  }
  const b = g.map.entities.find((e) => e.id === 'to_veil')!;
  g.actors = g.actors.filter((a) => a.id !== FOE_ID);
  const a = g.spawn('enemy', b.x * TILE + 2, b.y * TILE + 2, { kind }, FOE_ID);
  a.homeX = a.x;
  a.homeY = a.y;
  g.sfx.push('portal');
  for (let i = 0; i < 18; i++) g.pop(b.x * TILE + 8, b.y * TILE + 6, 'ring', '#c77dff');
}

/** Whoever has lost twice: it comes slowly, and once it has hit him it stands there a moment, surprised. */
function goEasy(g: Game, a: Actor, f: FightState, dt: number): void {
  if (g.save.hp < (f.heroHp ?? g.save.hp)) f.rest = 1.8;
  f.heroHp = g.save.hp;
  f.rest = Math.max(0, (f.rest ?? 0) - dt);
  if (a.def?.ai === 'chase') a.d.pace = f.rest > 0 ? 0 : 0.6;
}

/** The dog sees it coming before the hero does. And whoever has lost twice gets longer to see it, too. */
function warn(g: Game, a: Actor, f: FightState, dt: number): void {
  const about = a.state === 'windup';
  if (about && a.d.warned !== true && g.dog && FIRST_FOES[f.foe] === 'breach_ram') barkOnce(g, g.dog, a);
  a.d.warned = about;
  if (f.gentle && about) a.t -= dt * 0.4;
}

/** The second one hangs back between the hero and the lake, always in the picture, where only the wand reaches it. */
function drift(g: Game, a: Actor, dt: number, idle: number): void {
  // (Over the inlet: there is water below it wherever the hero stands.)
  const [left, top] = on(COVE, 5.4, 1.8);
  // If he keeps out of its way for long, it comes along the shore to where he is.
  const bold = a.d.bold === true || idle > 7;
  a.d.bold = bold;
  // (Above him, wherever that is: behind the stool in the corner he is found as well.)
  const [shore, reeds] = on(COVE, 1.2, 1.4);
  const [, brink] = on(COVE, 0, 0.3);
  const wantX = Math.max(bold ? shore : left, Math.min(left + 1.4, tileX(g))) * TILE - a.w / 2;
  const wantY = (bold ? Math.max(brink, Math.min(reeds, tileY(g) - 1.6)) : top) * TILE + Math.sin(g.time * 2) * 3;
  if (Math.abs(a.y - wantY) < 6) a.d.there = true;
  const far = a.d.there !== true;
  if (far) {
    // On its way there nothing touches it, and it does nothing.
    a.inv = 0.1;
    a.t = 0;
    a.state = 'idle';
  }
  const to = (v: number, want: number, speed: number): number => (Math.abs(want - v) <= speed * dt ? want : v + Math.sign(want - v) * speed * dt);
  a.x = to(a.x, wantX, far ? 60 : bold ? 26 : 9);
  a.y = to(a.y, wantY, far ? 90 : 60);
}

// --------------------------------------------------------------- stage help
/** The free tile next to the hero that is nearest to somebody (where they stand to talk to him). */
export function besideHero(g: Game, who: { x: number; y: number } | null): { x: number; y: number } {
  const hx = Math.floor(tileX(g));
  const hy = Math.floor(tileY(g));
  const from = who ?? g.p;
  let best = { x: hx + 1, y: hy };
  let bestD = Infinity;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, -1], [0, 1]] as const) {
    const x = hx + dx;
    const y = hy + dy;
    if (g.terrain(x, y) !== TERRAIN.floor) continue;
    if (g.actors.some((a) => a !== who && a.solid && !a.off && !a.dead && a.x < x * TILE + TILE && a.x + a.w > x * TILE && a.y < y * TILE + TILE && a.y + a.h > y * TILE)) continue;
    const d = Math.hypot(x * TILE - from.x, y * TILE + 4 - from.y) + (dy !== 0 ? 40 : 0);
    if (d < bestD) {
      bestD = d;
      best = { x, y };
    }
  }
  return best;
}

/**
 * How wide the breach by the fishing spot stands: 0 before Vaelkor came, 1
 * once it is open, a mere line after the Veil is safe. ["breach", "open"]
 * tears it open, ["breach", "wide"] lets somebody through.
 */
export function breachSize(g: Game): number {
  const { to, at } = g.breach;
  const t = g.time - at;
  if (to === 'open' && t < 1.4) return t < 0.5 ? 0.12 : Math.min(1, 0.12 + (t - 0.5) / 0.6);
  if (to !== 'open' && !g.flags.has('breach_open') && !g.flags.has('has_wand')) return 0;
  if (g.flags.has('veil.stabilised')) return 0.12;
  return to === 'wide' ? 1 + 0.35 * Math.max(0, Math.sin(Math.min(1, t / 0.9) * Math.PI)) : 1;
}

// ------------------------------------------------------------ small pictures
const K = '#1f1a24';
/** Oswin's wand and the first fish, as the hero holds them up. */
defineSprite('icon:item_wand', { k: K, w: '#8a5a3c', l: '#c99670', b: '#8ab4ff', s: '#ffffff', g: '#e6c15a' }, [
  '................',
  '...........kkk..',
  '..........kbbbk.',
  '.........kbsbbk.',
  '.........kbbbbk.',
  '.........kgbbk..',
  '........kggkk...',
  '.......klwk.....',
  '......klwk......',
  '.....klwk.......',
  '....klwk........',
  '...klwk.........',
  '..klwk..........',
  '..kwk...........',
  '...k............',
  '................',
]);
defineSprite('icon:item_fish', { k: K, b: '#5b8fa8', l: '#a6d3dc', w: '#eef6f2', e: '#14121a', r: '#d98a7a' }, [
  '................',
  '................',
  '................',
  '......kkkk......',
  '....kkbbbbkk..kk',
  '...kbbbbbbbbkkbk',
  '..kbebblblbbbbbk',
  '.kbbbbblblblbbk.',
  '.krllllllllllbk.',
  '..kwwwwwwllkklbk',
  '...kkwwwwkk..kkk',
  '.....kkkk.......',
  '................',
  '................',
  '................',
  '................',
]);
