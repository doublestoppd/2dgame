// Shared types for the game simulation. Nothing here touches the browser.

import type { MapEntity, PropValue } from '../core/mapFormat';
import type { Facing } from '../core/movement';
import type { Game } from './game';

// ------------------------------------------------------------ content data
export interface EnemyDef {
  name: string;
  /** Sprite body generator + three colours (see src/platform/art/creatures.ts). */
  body: string;
  colors: [string, string, string];
  hp: number;
  dmg: number;
  speed: number;
  ai: 'wander' | 'chase' | 'lunge' | 'shoot' | 'burst' | 'ambush' | 'erratic' | 'heavy' | 'turret' | 'charger';
  sight?: number;
  shot?: { speed: number; dmg: number; kind?: string; reflect?: boolean };
  flying?: boolean;
  swims?: boolean;
  freezable?: boolean;
  tk?: boolean;
  /** Invisible and untouchable unless Revelation is active. */
  ghost?: boolean;
  /** Keeps a shield toward the one it goes for: a blow lands only from behind (see shield.ts). */
  faceShield?: boolean;
  /** Its lunge does not stop at the edge of a pit: it runs in and is gone (see shield.ts). */
  fallsIn?: boolean;
  /** Takes no damage until struck by this spell (armour drops for a while). */
  armor?: string;
  weak?: string[];
  immune?: string[];
  size?: [number, number];
  kbResist?: boolean;
  /** Damage of a "heavy" enemy's slam (half-hearts); its touch still does `dmg`. Defaults to `dmg`. */
  slam?: number;
  crowns?: number;
  /** Seconds a "charger" gathers itself before it runs (default 0.5). */
  windup?: number;
}

export interface LookDef {
  species?: 'human' | 'sylvan' | 'cairn' | 'veil' | 'wizard' | 'vaelkor';
  skin?: string;
  hair?: string;
  coat?: string;
  legs?: string;
  hat?: 'none' | 'straw' | 'hood' | 'cap' | 'point' | 'crown';
  hatColor?: string;
}

export interface SpellDef {
  name: string;
  cooldown: number;
  damage: number;
  range: number;
  duration?: number;
  desc: string;
}

export interface ItemDef {
  name: string;
  desc: string;
  heal?: number;
  price?: number;
  /** A treasure that helps as long as it is carried: the same keys as a ring's effect (see Game.ring), and `spyglass`, `nose`, `glow`. */
  effect?: string;
  value?: number;
}

export interface RingDef {
  name: string;
  desc: string;
  /** Effect key read by game code via Game.ring(key). */
  effect: string;
  value: number;
}

export interface QuestDef {
  name: string;
  giver?: string;
  /** stage id -> journal text. The special stage "done" completes it. */
  stages: Record<string, string>;
}

export interface ShopDef {
  name: string;
  /** `cond`: on sale only while it holds (such goods come last, so that a row keeps its number). */
  stock: { item: string; price: number; once?: boolean; cond?: string }[];
}

export interface FishDef {
  name: string;
  weight: number;
  crowns: number;
  /** Quest that asks for this fish: while it is at stage "fish", the fish is certain after a run of other catches. */
  quest?: string;
}

/** One cutscene / dialogue instruction: [op, ...args]. See script.ts. */
export type ScriptStep = (string | number | boolean | (string | number)[][])[];

// ------------------------------------------------------------------ actors
export interface Actor {
  id: string;
  type: string;
  /** Hitbox top-left in pixels. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Blocks movement of the player and other actors. */
  solid: boolean;
  props: Record<string, PropValue>;
  ent: MapEntity | null;
  hp: number;
  maxHp: number;
  team: 'enemy' | 'neutral';
  dead: boolean;
  /** Not present right now (condition false, hidden). */
  off: boolean;
  remove: boolean;
  facing: Facing;
  state: string;
  /** Seconds spent in the current state. */
  t: number;
  inv: number;
  frozen: number;
  stun: number;
  burn: number;
  kx: number;
  ky: number;
  /** Sprite id understood by the art registry, plus frame. */
  sprite: string;
  frame: number;
  /** 'floor' draws under everything, 'main' is y-sorted, 'over' on top. */
  layer: 'floor' | 'main' | 'over';
  flash: number;
  room: string | null;
  homeX: number;
  homeY: number;
  def: EnemyDef | null;
  /** Behaviour-private scratch data. */
  d: Record<string, number | string | boolean>;
  /** A `doorback`: the door or obstacle whose other side this is (see doorbacks in game.ts). */
  twin?: Actor;
  /** A door or obstacle in such a doorway: where its other side is, in pixels. */
  back?: { x: number; y: number };
}

export interface Hit {
  dmg: number;
  kx: number;
  ky: number;
  spell: string | null;
  kind: 'melee' | 'ranged' | 'spell';
  /** Only on the plain wand strike: his own, or his echo's. */
  by?: 'hero' | 'echo';
}

export interface Behavior {
  init?(a: Actor, g: Game): void;
  update?(a: Actor, g: Game, dt: number): void;
  /** Player pressed interact while facing the actor. Return true if handled. */
  interact?(a: Actor, g: Game): boolean;
  /** The hero's hands or shoulder are on it: a sound at once, and it shivers (see `feel` in behaviors.ts). */
  touch?(a: Actor, g: Game): string | void;
  /** Return true to cancel the default damage handling. */
  hit?(a: Actor, g: Game, hit: Hit): boolean | void;
  /** A spell effect touched the actor (in addition to any damage). */
  spell?(a: Actor, g: Game, spell: string): void;
  draw?(a: Actor, g: Game, d: Draw): void;
}

export interface BossDef extends Behavior {
  name: string;
  w: number;
  h: number;
  hp: number;
  /** Music track id while fighting. */
  music?: string;
  /** The boss limits the damage of one opening itself (and ends the opening); the engine's cap is not applied. */
  ownCap?: boolean;
  /**
   * Is there a body to bump into right now? Leave out for a boss that always has one. Return false
   * while it is burrowed, airborne or faded: the hero is then not pushed out of it.
   */
  body?(a: Actor, g: Game): boolean;
  /**
   * What an echo does to it: 'lure' (the default) draws it for a while, then it sees through every echo for a
   * while (BOSS_LURE in echo.ts); 'always' is for a fight built on Echo, 'ignore' for one it would break. Or a
   * function, for a guardian that changes its mind. `mark(a, g)` gives the answer.
   */
  echo?: 'lure' | 'always' | 'ignore' | ((a: Actor, g: Game) => 'lure' | 'always' | 'ignore');
  /** His blow and the echo's in the same strike both reach it (everything else counts such a pair once). */
  bothBlows?: boolean;
  /** It is fixed to its spot: it never backs off from a hero it has pinned against a wall. */
  rooted?: boolean;
  /** What it draws on the floor, under everybody: warnings, the light of an eye. */
  floor?(a: Actor, g: Game, d: Draw): void;
  /** The hero walked out of the boss's room while it was alive. */
  leave?(a: Actor, g: Game): void;
}

export interface Shot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  dmg: number;
  team: 'player' | 'enemy';
  kind: string;
  life: number;
  spell: string | null;
  reflect: boolean;
  dead: boolean;
}

export interface Fx {
  kind: string;
  x: number;
  y: number;
  t: number;
  life: number;
  vx: number;
  vy: number;
  color: string;
  /** kind 'word': a number or a "z" over somebody's head, as it is. kind 'text': words on the screen, or the name of a sign the renderer draws instead (SIGNS in render.ts). */
  text?: string;
  /** kind 'sprite': a small animation played once, centred on (x, y). */
  sprite?: string;
}

export interface Room {
  id: string;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  dark: boolean;
}

/** Drawing interface implemented by the platform renderer. */
export interface Draw {
  /** `scale` and `crop` ([sx, sy, w, h] inside the frame) are honoured by the interface layer only. */
  sprite(id: string, frame: number, x: number, y: number, opts?: { flip?: boolean; alpha?: number; flash?: boolean; scale?: number; crop?: readonly [number, number, number, number] }): void;
  rect(x: number, y: number, w: number, h: number, color: string, alpha?: number): void;
  /** World text is the tiny 3x5 face; the interface layer draws the hi-res face unless opts.font is 'tiny'. */
  text(text: string, x: number, y: number, color: string, opts?: import('../platform/pixelFont').TextOpts): void;
  /** Camera offset already applied to world-space calls when true. */
  time: number;
  /**
   * Optional (interface layer only): paint a busy, rarely changing picture once and reuse it
   * while `key` stays the same. `paint` draws with (0, 0) at the picture's top-left corner;
   * x and y must be whole game pixels. Callers fall back to painting directly when absent.
   */
  cached?(id: string, key: string, x: number, y: number, w: number, h: number, paint: (d: Draw) => void): void;
}
