// The playable opening: a morning at home, a stranger on the road, a fish, and
// everything that goes wrong after it. The scenes themselves are the scripts
// "opening_1" ... "opening_7" (src/content/scripts/story.json); this module
// decides which one comes next, keeps the hero near the lake until it is
// over, runs the first fight, and leaves the world in one and the same state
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
import type { Facing } from '../core/movement';
import { SCREEN_H, SCREEN_W, screenId, screenOrigin } from '../core/world';
import { FISH } from './data';
import { fishFlag } from './fishing';
import { placeDog } from './dog';
import type { Game } from './game';
import { maxHp } from './save';
import { defineSprite } from './sprites';
import type { Actor } from './types';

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
/** He turns round this far (in tiles) before the picture would slide on. */
const EDGE = 0.6;
/** The old man stands on the bridge. The hero meets him from here on (tiles from the left of that screen), and no picture changes meanwhile. */
const MEET_X = 2.4;

/** A place on a screen, in tiles of the world. */
const on = (screen: string, x: number, y: number): readonly [number, number] => {
  const o = screenOrigin(screen);
  return [o.x + x, o.y + y];
};
/** The way from the house to the fishing spot, as the dog knows it: to the old man first, and then over the bridge. */
const DOG_WAY = {
  road: [on('H10', 5, 5), on('I10', 4, 5)],
  lake: [on('I10', 5, 5), on(COVE, 0, 5), on(COVE, 2, 4), on(COVE, 3, 3), on(COVE, 4, 2)],
} as const;

/** May the hero stand here (in tiles) while this part of the opening is on? */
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
  /** Seconds the one that is out has been left untouched (its prompt comes back after a while). */
  idle: number;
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
  g.enterMap(HOME, 'morning');
}

/** A map was entered while the opening is on (new game, a door, Continue, or trying the fight again). */
export function openingEnter(g: Game): void {
  g.first = null;
  const stage = openingStage(g);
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
  g.first = { foe: -1, wait: 0.9, idle: 0 };
  g.music = 'battle';
}

/** What a scene hands back to the game: ["opening", step] in the scripts. */
export function openingStep(g: Game, step: string): void {
  if (step === 'home') g.setFlag('op.home');
  else if (step === 'met') g.setFlag('op.met');
  else if (step === 'look') faceEachOther(g, true);
  else if (step === 'watch') faceEachOther(g, false);
  else if (step === 'fight') startFight(g);
  else if (step === 'done') settle(g);
}

/** The hero and the dog turn to the old man, wherever they met; when they are talking he turns to them too. */
function faceEachOther(g: Game, both: boolean): void {
  const man = g.actor('old_man');
  if (!man) return;
  const toward = (dx: number, dy: number): Facing => (Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down');
  const dx = man.x + man.w / 2 - (g.p.x + PLAYER.hitboxW / 2);
  const dy = man.y + man.h / 2 - (g.p.y + PLAYER.hitboxH / 2);
  g.p.facing = toward(dx, dy);
  if (g.dog) {
    g.dog.sit = false;
    g.dog.facing = toward(man.x + 2 - g.dog.x, man.y + 2 - g.dog.y);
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
    p.y = p.safeY = b.y * TILE + TILE - PLAYER.hitboxH;
    p.facing = 'right';
    p.swim = false;
    p.moving = false;
    p.cd = {};
    if (g.dog) {
      g.dog.x = (b.x - 1) * TILE + 2;
      g.dog.y = (b.y - 1) * TILE + 4;
      g.dog.facing = 'left';
      g.dog.moving = false;
      g.dog.sit = false;
      g.dog.trail = [];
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
  if (stage === null || g.map.id !== WORLD || g.script.active || g.fade) return;
  const x = tileX(g);
  const y = tileY(g);
  if (!openingAllows(stage, x, y)) return turnBack(g, stage);
  const last = g.backTrail[g.backTrail.length - 1];
  if (!last || Math.hypot(last.x - g.p.x, last.y - g.p.y) > 12) g.backTrail.push({ x: g.p.x, y: g.p.y });
  if (g.backTrail.length > 3) g.backTrail.shift();
  if (stage === 'road') {
    const man = g.actor('old_man');
    if (man && !g.slide && x >= Math.floor(man.x / TILE / SCREEN_W) * SCREEN_W + MEET_X) g.run('opening_3');
  } else if (stage === 'fight') updateFight(g, dt);
}

/** He will not wander off this morning: he says why, and walks a few steps back. */
function turnBack(g: Game, stage: OpeningStage): void {
  const words = stage === 'fight'
    ? "If I run, they'll follow me to the village."
    : "The fishing spot is the other way. It's east of the village, by the lake.";
  const to = g.backTrail[0] ?? { x: g.p.x, y: g.p.y };
  g.backTrail = [];
  g.run([['say', '{hero}', words], ['move', 'player', Math.floor((to.x + PLAYER.hitboxW / 2) / TILE), Math.floor((to.y + PLAYER.hitboxH / 2) / TILE), 64]]);
}

// ------------------------------------------------------------ first fight
function updateFight(g: Game, dt: number): void {
  const f = (g.first ??= { foe: -1, wait: 0.9, idle: 0 });
  const foe = g.actor(FOE_ID);
  if (foe && !foe.dead) {
    f.idle = foe.hp < foe.maxHp ? 0 : f.idle + dt;
    if (FIRST_FOES[f.foe] === 'breach_drifter') drift(g, foe, dt);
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
  f.foe++;
  f.idle = 0;
  f.wait = 1.1;
  const kind = FIRST_FOES[f.foe];
  if (!kind) {
    g.first = null;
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

/** The second one hangs back between the hero and the lake, always in the picture, where only the wand reaches it. */
function drift(g: Game, a: Actor, dt: number): void {
  // (Over the inlet: there is water below it wherever the hero stands.)
  const [left, top] = on(COVE, 5.4, 1.8);
  const wantX = Math.max(left, Math.min(left + 1.4, tileX(g))) * TILE - a.w / 2;
  const wantY = top * TILE + Math.sin(g.time * 2) * 3;
  if (Math.abs(a.y - wantY) < 6) a.d.there = true;
  const far = a.d.there !== true;
  if (far) {
    // On its way there nothing touches it, and it does nothing.
    a.inv = 0.1;
    a.t = 0;
    a.state = 'idle';
  }
  const to = (v: number, want: number, speed: number): number => (Math.abs(want - v) <= speed * dt ? want : v + Math.sign(want - v) * speed * dt);
  a.x = to(a.x, wantX, far ? 60 : 9);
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
