// The seam between the game and its special effects. The game says what
// happened ("hit", here, that way, on slime, this hard); effects listen. A
// game nobody listens to (tests, the solvers) spends nothing on it, and no
// effect can ever answer back: events only leave the simulation.
//
// Two ways in:
//  - `g.emit(...)` where a thing happens and leaves no trace (a blow, a cast);
//  - `watch()`, called once a frame, which compares the world with the frame
//    before (a torch now lit, a door now open, the hero now in the water).
//    Prefer it: it needs no edit where the thing happens.

import { PLAYER } from '../../core/config';
import { TERRAIN } from '../../core/mapFormat';
import type { Facing } from '../../core/movement';
import type { Game } from '../game';
import { striker } from '../echo';
import type { Actor, Hit } from '../types';
import { FEEL } from './feel';
import { floorAt, floorNamed, materialOf, wallAt, type Material } from './materials';
import { regionOf } from './regions';

export type FxName =
  // blows
  | 'swing' | 'spin' | 'hit' | 'kill' | 'resist' | 'tap' | 'hurt' | 'die' | 'graze'
  // hero and beasts on the move
  | 'step' | 'dodge' | 'dodgeend' | 'fall' | 'land' | 'swim' | 'dry' | 'push'
  // wand, spells and shots
  | 'cast' | 'fizzle' | 'shoot' | 'shotend' | 'blink' | 'echo_cast' | 'echo_strike' | 'echo_hurt' | 'echo_gone' | 'echo_pair' | 'guard_look' | 'reveal' | 'revealend' | 'freeze' | 'thaw' | 'ice' | 'melt' | 'burn' | 'burnout' | 'stun'
  // creatures and guardians
  | 'act' | 'slam' | 'wake' | 'phase' | 'cue' | 'bossdown'
  // puzzle pieces
  | 'bell' | 'way_kept' | 'ignite' | 'douse' | 'power' | 'unpower' | 'press' | 'release' | 'open' | 'shut' | 'unlock' | 'clear' | 'lift' | 'thump' | 'sink' | 'feel' | 'appear' | 'vanish'
  // finds and places
  | 'gateway' | 'breach' | 'heal' | 'dig' | 'rustle' | 'splash' | 'hop' | 'hopland' | 'crash' | 'wire' | 'took' | 'wrong' | 'lure' | 'bare' | 'parry' | 'deny' | 'choose' | 'crowns'
  | 'chest' | 'drop' | 'pickup' | 'grant' | 'relic' | 'sealed' | 'unseal' | 'tabletcharge' | 'tabletwake' | 'tabletdull' | 'tabletgift' | 'tabletspent' | 'tabletgive' | 'wayring' | 'wayout' | 'wayin' | 'waystone' | 'enter' | 'room';

export interface FxEvent {
  name: FxName;
  /** Frame of play it happened in (`g.feel.tick`). */
  tick: number;
  /** Where, in map pixels: the point of contact, else the middle of the thing. */
  x: number;
  y: number;
  /** Which way, as a unit vector; (0, 0) when it has no direction. */
  dx: number;
  dy: number;
  /** How hard: 1 is an ordinary strike, 0.5 light, 2 heavy, 3 the greatest there is. */
  power: number;
  mat: Material;
  /** The sort: spell id, shot kind, enemy kind, item spec, state ... (see README.md, table of events). */
  kind: string;
  /** The spell a thing is waiting for ('' when it waits for none). Only with 'wrong'. */
  need: string;
  who: 'hero' | 'dog' | 'foe' | 'thing' | '';
  /** The creature or thing itself. READ ONLY. It may be gone a moment later: keep x and y. */
  actor: Actor | null;
  /** The other end: where a blink landed, where a bolt struck, how far a cone reached. */
  tx: number;
  ty: number;
  /** Further points, x and y in turn (the jumps of a lightning bolt). */
  path: readonly number[] | null;
}

const MAX_QUEUE = 240;

export function pushEvent(g: Game, name: FxName, x: number, y: number, more?: Partial<FxEvent>): void {
  const q = g.events;
  // (Nobody has drained it for a while: a hidden tab.)
  if (!q || q.length >= MAX_QUEUE) return;
  q.push({ name, tick: g.feel.tick, x, y, dx: 0, dy: 0, power: 1, mat: 'none', kind: '', need: '', who: '', actor: null, tx: x, ty: y, path: null, ...more });
}

const UNIT: Record<Facing, { x: number; y: number }> = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
const heroX = (g: Game): number => g.p.x + PLAYER.hitboxW / 2;
const heroY = (g: Game): number => g.p.y + PLAYER.hitboxH / 2;
const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

// ------------------------------------------------------------------ blows
/** Direction of a blow on `a`: its push when it has one, else straight from the hero. */
function blowDir(g: Game, a: Actor, kx: number, ky: number): { x: number; y: number } {
  if (g.blow?.kind === 'melee') return UNIT[striker(g).facing];
  let x = kx;
  let y = ky;
  if (x === 0 && y === 0) {
    x = a.x + a.w / 2 - heroX(g);
    y = a.y + a.h / 2 - heroY(g);
  }
  const l = Math.hypot(x, y) || 1;
  return { x: x / l, y: y / l };
}

/** Where a blow from that side lands on the body. */
function contact(g: Game, a: Actor, d: { x: number; y: number }): { x: number; y: number } {
  const flat = Math.abs(d.x) >= Math.abs(d.y);
  const from = striker(g);
  return {
    x: flat ? (d.x > 0 ? a.x + 1 : a.x + a.w - 1) : clamp(from.x, a.x + 2, a.x + a.w - 2),
    y: (flat ? clamp(from.y, a.y + 2, a.y + a.h - 2) : d.y > 0 ? a.y + 1 : a.y + a.h - 1) - 3,
  };
}

/** A blow has hurt an enemy: weight (hit-stop, a knock of the camera) and the event. Called by Game.damage. */
export function struck(g: Game, a: Actor, dealt: number, kx: number, ky: number): void {
  const how = g.blow?.kind ?? 'spell';
  const weak = g.blow?.spell != null && a.def?.weak?.includes(g.blow.spell) === true;
  const power = clamp((how === 'ranged' ? 0.6 : how === 'spell' ? 1.2 : 1) * (weak ? 1.4 : 1) + dealt * 0.03, 0.4, 2);
  const d = blowDir(g, a, kx, ky);
  g.feel.stop(how === 'ranged' ? FEEL.bolt : how === 'melee' ? (a.type === 'boss' ? FEEL.guardian : FEEL.strike) : FEEL.spell);
  g.feel.knock(d.x, d.y, how === 'ranged' ? 1 : 2, how === 'ranged' ? 4 : 7);
  if (!g.events) return;
  const p = contact(g, a, d);
  g.emit('hit', p.x, p.y, { dx: d.x, dy: d.y, power, mat: materialOf(a), kind: g.blow?.spell ?? how, who: 'foe', actor: a });
}

/** An enemy has fallen. Called by Game.kill. */
export function fell(g: Game, a: Actor): void {
  // (It ran over an edge: nobody struck it down, and nothing of it is left up here.)
  if (a.d.plunge !== undefined) return;
  const d = blowDir(g, a, a.kx, a.ky);
  const boss = a.type === 'boss';
  const heavy = a.maxHp >= 8;
  if (boss) {
    g.feel.stop(FEEL.bossDown.stop);
    g.feel.slow(FEEL.bossDown.slow, FEEL.bossDown.rate);
    g.feel.knock(d.x, d.y, 4, 24);
  } else {
    g.feel.stop(heavy ? FEEL.heavyKill : FEEL.kill);
    g.feel.knock(d.x, d.y, heavy ? 3 : 2, 9);
  }
  g.emit(boss ? 'bossdown' : 'kill', a.x + a.w / 2, a.y + a.h / 2, { dx: d.x, dy: d.y, power: boss ? 3 : heavy ? 2 : 1, mat: materialOf(a), kind: String(a.props.boss ?? a.props.kind ?? ''), who: 'foe', actor: a });
}

/** A blow that did nothing: armour, the wrong spell, a thing that only rings. */
export function shrugged(g: Game, a: Actor, hit: Hit): void {
  if (!g.events || a.d.hid === true || (a.def?.ghost && g.revealT <= 0)) return;
  if (a.team !== 'enemy' && (hit.spell !== null || a.type === 'switch' || a.type === 'bell' || a.type === 'npc')) return;
  const d = blowDir(g, a, hit.kx, hit.ky);
  const p = contact(g, a, d);
  g.emit(a.team === 'enemy' ? 'resist' : 'tap', p.x, p.y, { dx: d.x, dy: d.y, mat: materialOf(a), kind: hit.spell ?? hit.kind, who: a.team === 'enemy' ? 'foe' : 'thing', actor: a });
}

/** The hero is hurt: `from` is where it came from. */
export function stung(g: Game, dmg: number, fromX: number, fromY: number): void {
  const x = heroX(g) - fromX;
  const y = heroY(g) - fromY;
  const l = Math.hypot(x, y) || 1;
  g.feel.stop(FEEL.hurt);
  g.feel.knock(x / l, y / l, 3, 10);
  g.emit('hurt', heroX(g), heroY(g) - 4, { dx: x / l, dy: y / l, power: clamp(dmg, 1, 3), who: 'hero', kind: String(g.save.hp) });
}

const lastGraze = new WeakMap<Game, number>();
/** Something would have hurt him, but he was rolling: a dodge at the right moment. Once per roll. */
export function grazed(g: Game, fromX: number, fromY: number): void {
  if (!g.events || g.p.dodgeT <= 0 || g.feel.tick - (lastGraze.get(g) ?? -99) < 24) return;
  lastGraze.set(g, g.feel.tick);
  g.emit('graze', heroX(g), heroY(g) - 3, { dx: g.p.dx, dy: g.p.dy, who: 'hero', tx: fromX, ty: fromY });
}

/** The wand has been swung; `hits` is what it met. Bare walls ring too. */
export function swung(g: Game, hits: number): void {
  if (!g.events) return;
  const f = UNIT[g.p.facing];
  g.emit('swing', heroX(g), heroY(g), { dx: f.x, dy: f.y, who: 'hero', power: hits > 0 ? 1 : 0.5 });
  if (hits > 0) return;
  const x = heroX(g) + f.x * 13;
  const y = heroY(g) + f.y * 12 - 2;
  const a = g.actors.find((o) => o.solid && !o.off && !o.dead && !o.remove && o.type !== 'npc' && x >= o.x && x < o.x + o.w && y >= o.y && y < o.y + o.h);
  if (a || g.terrainAtPx(x, y) === TERRAIN.solid) g.emit('tap', x - f.x * 3, y - f.y * 3 - 2, { dx: f.x, dy: f.y, power: 0.5, mat: a ? materialOf(a) : wallAt(g, x, y), kind: 'melee', who: 'thing', actor: a ?? null });
}

// ------------------------------------------------------------- the watcher
interface Seen {
  x: number;
  y: number;
  walked: number;
  dead: boolean;
  off: boolean;
  remove: boolean;
  state: string;
  tele: boolean;
  frozen: boolean;
  burn: boolean;
  stun: boolean;
  solid: boolean;
  frame: number;
  on: boolean;
  phase: number;
}
interface Watch {
  map: unknown;
  room: unknown;
  near: Map<Actor, Seen>;
  hero: { x: number; y: number; walked: number; swim: boolean; dodge: boolean; fall: boolean; dead: boolean };
  dog: { x: number; y: number; walked: number; wet: boolean };
  ice: Set<number>;
  reveal: boolean;
  breach: number;
  hp: number;
  crowns: number;
  spell: string;
}
const watches = new WeakMap<Game, Watch>();

/** Guardians change at a third of their health unless they keep count themselves. */
const phaseOf = (a: Actor): number => (typeof a.d.phase === 'number' ? a.d.phase : a.hp > (a.maxHp * 2) / 3 ? 1 : a.hp > a.maxHp / 3 ? 2 : 3);
const isOn = (a: Actor, g: Game): boolean => {
  switch (a.type) {
    case 'torch': return a.d.lit === true;
    case 'switch': case 'plate': case 'turbine': case 'conduit': return g.flag(String(a.props.flag ?? ''));
    case 'block': return a.d.moving === true;
    case 'raft': return Number(a.d.vx ?? 0) !== 0 || Number(a.d.vy ?? 0) !== 0;
    case 'relic': return a.d.shown === true;
    case 'patch': return a.d.on === true;
    default: return false;
  }
};
const ON_OFF: Record<string, readonly [FxName, FxName]> = {
  torch: ['ignite', 'douse'], switch: ['press', 'release'], plate: ['press', 'release'], turbine: ['power', 'unpower'], conduit: ['power', 'unpower'], block: ['lift', 'thump'], raft: ['lift', 'thump'], relic: ['appear', 'vanish'],
};

function look(a: Actor, g: Game, s: Seen): Seen {
  s.x = a.x;
  s.y = a.y;
  s.dead = a.dead;
  s.off = a.off;
  s.remove = a.remove;
  s.state = a.state;
  s.tele = a.d.tele === true;
  s.frozen = a.frozen > 0;
  s.burn = a.burn > 0;
  s.stun = a.stun > 0;
  s.solid = a.solid;
  s.frame = a.frame;
  s.on = isOn(a, g);
  s.phase = a.type === 'boss' ? phaseOf(a) : 0;
  return s;
}
const blank = (): Seen => ({ x: 0, y: 0, walked: 0, dead: false, off: false, remove: false, state: '', tele: false, frozen: false, burn: false, stun: false, solid: false, frame: 0, on: false, phase: 0 });

/** Compare the world with the frame before and say what changed. Only runs when somebody listens. */
export function watch(g: Game): void {
  if (!g.events || !g.map) return;
  let w = watches.get(g);
  const p = g.p;
  const cx = heroX(g);
  const cy = heroY(g);
  if (!w || w.map !== g.map) {
    w = { map: g.map, room: g.room, near: new Map(), hero: { x: p.x, y: p.y, walked: 0, swim: p.swim, dodge: false, fall: false, dead: p.dead }, dog: { x: g.dog?.x ?? 0, y: g.dog?.y ?? 0, walked: 0, wet: false }, ice: new Set(g.ice.keys()), reveal: g.revealT > 0, breach: g.breach.at, hp: g.save.hp, crowns: g.save.crowns, spell: g.save.spell ?? '' };
    watches.set(g, w);
    g.emit('enter', cx, cy, { kind: regionOf(g) });
  } else if (w.room !== g.room) {
    w.room = g.room;
    w.near.clear();
    g.emit('room', cx, cy, { kind: g.room?.id ?? '' });
  }
  heroMoves(g, w, cx, cy);
  const s0 = g.save;
  // (After a defeat the hearts are filled up for the next try: nobody was healed.)
  if (s0.hp > w.hp && !p.dead) g.emit('heal', cx, cy, { who: 'hero', power: clamp((s0.hp - w.hp) / 2, 0.5, 3), kind: String(s0.hp) });
  w.hp = s0.hp;
  if (s0.crowns !== w.crowns) g.emit('crowns', cx, cy, { who: 'hero', power: clamp(Math.abs(s0.crowns - w.crowns) / 10, 0.5, 3), kind: String(s0.crowns - w.crowns) });
  w.crowns = s0.crowns;
  const chosen = s0.spell ?? '';
  if (chosen !== w.spell) g.emit('choose', cx, cy, { who: 'hero', kind: chosen });
  w.spell = chosen;
  if (g.breach.at !== w.breach) {
    w.breach = g.breach.at;
    const e = g.map.entities.find((o) => o.id === 'to_veil');
    if (e) g.emit('breach', e.x * 16 + 8, e.y * 16 + 3, { kind: g.breach.to, mat: 'rift', power: 3 });
  }
  dogMoves(g, w);

  // ---- magic that fills the room
  if (g.revealT > 0 !== w.reveal) {
    w.reveal = !w.reveal;
    g.emit(w.reveal ? 'reveal' : 'revealend', cx, cy, { kind: 'revelation' });
  }
  const mw = g.map.width;
  for (const i of g.ice.keys()) {
    if (w.ice.has(i)) continue;
    w.ice.add(i);
    g.emit('ice', (i % mw) * 16 + 8, Math.floor(i / mw) * 16 + 8, { mat: 'ice', kind: 'frost' });
  }
  for (const i of w.ice) {
    if (g.ice.has(i)) continue;
    w.ice.delete(i);
    g.emit('melt', (i % mw) * 16 + 8, Math.floor(i / mw) * 16 + 8, { mat: 'ice', kind: 'frost' });
  }

  // ---- everything near the picture
  for (const [a, s] of w.near) {
    // Things that have just left the world (they are already out of g.actors).
    if (a.remove && !s.remove) {
      const x = a.x + a.w / 2;
      const y = a.y + a.h / 2;
      if ((a.type === 'pickup' || a.type === 'drop' || a.type === 'keepsake') && Math.hypot(x - cx, y - cy) < 26) g.emit('pickup', x, y, { kind: String(a.props.item ?? a.props.kind ?? ''), who: 'thing', actor: a });
      w.near.delete(a);
    }
  }
  const lx = g.cam.x - 40;
  const ly = g.cam.y - 40;
  for (const a of g.actors) {
    if (a.remove || a.type === 'mark' || a.type === 'spent' || a.x + a.w < lx || a.x > lx + 240 || a.y + a.h < ly || a.y > ly + 224) {
      if (w.near.size > 0 && a.type !== 'boss') w.near.delete(a);
      continue;
    }
    const s = w.near.get(a);
    if (!s) {
      const fresh = look(a, g, blank());
      w.near.set(a, fresh);
      if (a.type === 'drop' && a.t < 0.1) g.emit('drop', a.x + a.w / 2, a.y + a.h / 2, { kind: String(a.props.item ?? ''), who: 'thing', actor: a });
      continue;
    }
    changes(g, a, s);
    look(a, g, s);
  }
}

function changes(g: Game, a: Actor, s: Seen): void {
  const x = a.x + a.w / 2;
  const y = a.y + a.h / 2;
  const foe = a.team === 'enemy';
  const say = (name: FxName, more?: Partial<FxEvent>): void => g.emit(name, x, y, { who: foe ? 'foe' : 'thing', mat: materialOf(a), actor: a, ...more });
  if (a.off !== s.off) return say(a.off ? 'vanish' : 'appear', { kind: a.type });
  if (a.off || a.dead) return;
  const on = isOn(a, g);
  if (a.type === 'patch') {
    // Ground that comes and goes with a flag or Revelation.
    if (on !== s.on) say(on ? 'appear' : 'vanish', { kind: 'patch', mat: floorNamed(String(a.props.tile ?? '')) });
    return;
  }
  const change = ON_OFF[a.type];
  if (change && on !== s.on) say(change[on ? 0 : 1], { kind: a.type, dx: Math.sign(a.x - s.x), dy: Math.sign(a.y - s.y) });
  // (Of a door between two rooms, the side the hero is on.)
  if ((a.type === 'door' || (a.type === 'doorback' && a.twin?.type === 'door')) && a.solid !== s.solid && (!g.room || a.room === g.room.id)) say(a.solid ? 'shut' : 'open', { kind: String((a.twin ?? a).props.lock ?? 'key') });
  if (a.type === 'chest' && a.frame !== s.frame && a.frame === 1) say('chest', { kind: String(a.props.item ?? ''), power: a.props.big === true ? 2 : 1 });
  if (a.type === 'waystone' && a.frame !== s.frame && a.frame === 1) say('waystone');
  if (a.frozen > 0 !== s.frozen) say(a.frozen > 0 ? 'freeze' : 'thaw', { kind: a.type });
  if (!foe) return;
  if (a.burn > 0 !== s.burn) say(a.burn > 0 ? 'burn' : 'burnout');
  if (a.stun > 0 && !s.stun) say('stun');
  const to = { x: heroX(g) - x, y: heroY(g) - y };
  const l = Math.hypot(to.x, to.y) || 1;
  if (a.state !== s.state) {
    say('act', { kind: a.state, dx: to.x / l, dy: to.y / l, power: a.type === 'boss' ? 2 : 1 });
    if (a.def?.moves) return void (s.walked = 0);
    if (a.def?.ai === 'heavy' && s.state === 'windup' && a.state === 'rest') say('slam', { power: 1.5 });
    if (a.def?.ai === 'charger' && s.state === 'lunge' && a.stun > 0) say('slam', { power: 1 });
  }
  if (a.type === 'boss') {
    const ph = phaseOf(a);
    if (ph > s.phase && s.phase > 0) say('phase', { kind: String(ph), power: 2 });
    return;
  }
  s.walked += Math.hypot(a.x - s.x, a.y - s.y);
  if (s.walked > 11) {
    const heavy = a.def?.ai === 'heavy';
    if (!a.def?.flying && !a.def?.swims) g.emit('step', x, a.y + a.h, { dx: Math.sign(a.x - s.x), dy: Math.sign(a.y - s.y), who: 'foe', power: heavy ? 1.5 : 0.5, mat: floorAt(g, x, a.y + a.h - 2), actor: a });
    s.walked = 0;
  }
}

function heroMoves(g: Game, w: Watch, cx: number, cy: number): void {
  const p = g.p;
  const h = w.hero;
  const mx = p.x - h.x;
  const my = p.y - h.y;
  const d = Math.hypot(mx, my);
  const feet = p.y + PLAYER.hitboxH;
  const dir = { dx: d > 0 ? mx / d : 0, dy: d > 0 ? my / d : 0, who: 'hero' as const };
  if (p.dead && !h.dead) g.emit('die', cx, cy, { who: 'hero', power: 3 });
  if (p.swim !== h.swim) g.emit(p.swim ? 'swim' : 'dry', cx, cy, { ...dir, mat: floorAt(g, cx, cy) });
  const dodge = p.dodgeT > 0;
  if (dodge !== h.dodge) g.emit(dodge ? 'dodge' : 'dodgeend', cx, feet, { dx: p.dx, dy: p.dy, who: 'hero', mat: floorAt(g, cx, cy) });
  const fall = p.fallT > 0;
  if (fall !== h.fall) g.emit(fall ? 'fall' : 'land', cx, cy, { who: 'hero', mat: floorAt(g, cx, cy), power: fall ? 1.5 : 1 });
  // (A leap, a door or a blink is not a step.)
  if (d < 6 && !fall) h.walked += d;
  const stride = p.swim ? 9 : 12;
  if (h.walked >= stride && !dodge) {
    h.walked = 0;
    g.emit('step', cx, feet, { ...dir, mat: floorAt(g, cx, cy), power: 0.7, kind: p.swim ? 'swim' : 'walk' });
  }
  h.x = p.x;
  h.y = p.y;
  h.swim = p.swim;
  h.dodge = dodge;
  h.fall = fall;
  h.dead = p.dead;
}

function dogMoves(g: Game, w: Watch): void {
  const d = g.dog;
  if (!d) return;
  const s = w.dog;
  const m = Math.hypot(d.x - s.x, d.y - s.y);
  const mat = floorAt(g, d.x + 6, d.y + 4);
  const wet = mat === 'water';
  if (wet !== s.wet && m < 6) g.emit(wet ? 'swim' : 'dry', d.x + 6, d.y + 6, { who: 'dog', mat, power: 0.6 });
  s.wet = wet;
  if (m < 6) s.walked += m;
  if (s.walked >= 10) {
    s.walked = 0;
    g.emit('step', d.x + 6, d.y + 8, { dx: (d.x - s.x) / (m || 1), dy: (d.y - s.y) / (m || 1), who: 'dog', mat, power: 0.4, kind: wet ? 'swim' : 'walk' });
  }
  s.x = d.x;
  s.y = d.y;
}

/** Sounds a guardian made this frame ('slam', 'emerge', 'burst' ...) are moments worth showing: `from` is where they begin in g.sfx. */
export function cues(g: Game, a: Actor, from: number): void {
  if (!g.events) return;
  for (let i = from; i < g.sfx.length; i++) g.emit('cue', a.x + a.w / 2, a.y + a.h / 2, { kind: g.sfx[i]!, who: 'foe', mat: materialOf(a), actor: a, power: 2 });
}
