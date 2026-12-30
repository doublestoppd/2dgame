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

  // ---- A creature with moves of its own (src/game/foes; docs/ENGINE.md "Creatures"). Without `moves` it behaves by `ai`.
  moves?: MoveDef[];
  /** 0 to 4: how early in the journey it lives (least tell and opening, how many attack at once). */
  tier?: number;
  /** Uses the picture of this other kind (`en:<sprite>`). */
  sprite?: string;
  /** The names of its pictures, in the painter's order; the first is always `rest`. */
  poses?: string[];
  /** F: one picture for all directions; S: from the side, mirrored; 3: side, front and back. */
  view?: 'F' | 'S' | '3';
  /** What it is made of (src/game/fx/materials.ts), for blows and for its end. */
  mat?: string;
  life?: FoeLife;
  place?: FoePlace;
  answer?: AnswerDef[];
  /** What a spell does to it besides what it does to everybody. */
  on?: Record<string, SpellAnswer>;
  /** Kinds it works with. */
  bond?: string[];
  /** Its touch always hurts (thorns, fire). */
  thorns?: boolean;
  /** Small and light: wind carries it over edges, frozen it slides, telekinesis throws it. */
  light?: boolean;
  /** Ducks at a noise. */
  timid?: boolean;
  /** Which sounds of its own it has (src/platform/audio/foes): foe_<id>_tell, _hit, _die, _call. */
  voice?: ('tell' | 'hit' | 'die' | 'call')[];
  /** Another ending than its material's (a key of ENDS in fx/combat/kills.ts). */
  die?: string;
  /** What is left of it for a moment. */
  leave?: { thing: string; life?: number };
}

export interface FoeWhen {
  /** Distance to him, middle to middle, in pixels. */
  near?: number;
  far?: number;
  /** He stands in its lane, this wide. (A side-view creature has only the lane left and right.) */
  line?: number;
  /** At most this part of its health is left. */
  hp?: number;
  /** Nobody else alive in the room. */
  alone?: boolean;
  /** At least one living friend within this many pixels (of the kinds in `bond` when it has any). */
  friend?: number;
  /** This entry of `a.d` is set, or not. */
  is?: string;
  not?: string;
  /** He swims; he stands still; he looks at it; he looks away. */
  swims?: boolean;
  still?: boolean;
  looks?: boolean;
  away?: boolean;
}

/** One move: when, how long it warns, what it does, how long it is open. `part` names the step (src/game/foes/parts.ts). */
export interface MoveDef {
  id: string;
  part: string;
  when?: FoeWhen;
  tell: number;
  /** Picture of the wind-up; two with a comma between blink in turn. */
  pose: string;
  /** Picture while it happens (default `attack`) and afterwards (default `rest`). */
  act?: string;
  after?: string;
  /** false: the body shows it well enough, nothing is drawn on the floor. */
  mark?: boolean;
  open: number;
  dmg: number;
  /** Seconds until this very move may come again. */
  again?: number;
  /** While it lasts nobody else begins an attack. */
  solo?: boolean;
  /** Its first use after he came in is not slower (a rhythm that a puzzle needs). */
  steady?: boolean;
  /** Backs away this many pixels while it warns. */
  back?: number;
  /** Needs no free line to him. */
  over?: boolean;
  /** A lane of an area begins this far in front of it: nearer than that he is safe. */
  from?: number;
  /** Half extent of an area or a spot; how far a dash, arc, line or ring goes. */
  r?: number;
  far?: number;
  /** Width of a lane; opening of a wedge or a fan in degrees. */
  w?: number;
  arc?: number;
  shape?: 'disc' | 'lane' | 'wedge' | 'spot';
  speed?: number;
  /** Seconds in the air, or that an area, a wind, a stance lasts. */
  air?: number;
  time?: number;
  high?: number;
  n?: number;
  step?: number;
  /** Degrees left open in a ring. */
  gap?: number;
  /** Pixels he is pushed (or, below 0, pulled), never over an edge. */
  push?: number;
  /** Seconds he walks at 60%, or is held (at most 0.8). */
  slow?: number;
  hold?: number;
  /** A dash: seconds it is stunned at a wall, or stands swaying at an edge; walls it bounces off; hurt it does to others in its way. */
  stick?: number;
  teeter?: number;
  bounce?: number;
  crash?: number;
  /** A swoop: low enough to hurt and to be struck on the way. */
  low?: boolean;
  /** Thrown or laid (THINGS in src/game/foes/cast). */
  thing?: string;
  way?: 'spot' | 'roll' | 'back';
  kind?: string;
  /** Speeds friends up by this much. */
  haste?: number;
  /** step: comes out at him, or behind his back. */
  at?: 'him' | 'behind';
  /** Runs at him with this speed during the wind-up. */
  chase?: number;
  /** burst: it lives on. */
  keep?: boolean;
}

export interface FoeLife {
  /** Pictures it goes through while nobody is near. */
  play?: string[];
  beat?: number;
  walk?: boolean;
  /** asleep; `mask`: looks like something else; `under`: in the ground, water or soil. Wakes when he is within `wake`. */
  start?: 'awake' | 'asleep' | 'mask' | 'under';
  wake?: number;
  /** Climbs onto a big one that stands near it when he comes in (see `bond`). */
  ride?: boolean;
}
export interface FoePlace {
  /** near: comes close and circles; far: keeps its distance; line: steps into his row or column; still: stays; wander: does not care; mirror: steps as he stepped 0.45 s ago. */
  like: 'near' | 'far' | 'line' | 'still' | 'wander' | 'mirror';
  dist?: number;
}
export interface AnswerDef {
  /** hop: jumps aside; shut: closes; flee: runs; dead: plays dead; over: jumps over a shot; swallow: eats a shot and spits it back. */
  do: 'hop' | 'shut' | 'flee' | 'dead' | 'over' | 'swallow';
  /** What it answers: a blow, a wand shot, being looked at from near, having been hurt. */
  to: 'blow' | 'shot' | 'look' | 'hurt';
  time?: number;
  again?: number;
  near?: number;
  /** Only from the front. */
  front?: boolean;
  is?: string;
  not?: string;
  pose?: string;
  speed?: number;
}
export interface SpellAnswer {
  /** stun: dizzy; flee: runs; soft: blows count double; roll: is swept along; fall: ends. Or a name from the creature's own code. */
  do: 'stun' | 'flee' | 'soft' | 'roll' | 'fall' | 'none';
  time?: number;
  pose?: string;
}

export interface LookDef {
  /** What he always has in his hands (a name from HOLDS in platform/art/carried.ts). */
  holds?: string;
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
  /** What is written on it: the Items menu opens it as a sheet of paper. */
  letter?: string;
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
