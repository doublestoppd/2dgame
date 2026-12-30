// What data cannot say about a creature: one file per place in ./cast, gathered here.
// Each may export CAST (creatures by kind) and THINGS (what they throw and lay).

import type { Game } from '../game';
import type { Actor, Hit, MoveDef } from '../types';
import type { Shape } from './shapes';
import type { ThingDef } from './things';

/** One frame of a move while it happens; `a.t` runs from 0. True: it is over. */
export type Step = (a: Actor, g: Game, m: MoveDef, dt: number) => boolean;

export interface FoeCode {
  init?(a: Actor, g: Game): void;
  /** While it has not noticed him / while it has, between its moves. True: it has moved itself this frame. */
  life?(a: Actor, g: Game, dt: number): boolean | void;
  idle?(a: Actor, g: Game, dt: number): boolean | void;
  /** Every frame in which it is neither frozen nor stunned, before all else. */
  always?(a: Actor, g: Game, dt: number): void;
  /** One more condition for a move, by its id. */
  when?: Record<string, (a: Actor, g: Game) => boolean>;
  /** Something during the wind-up. */
  tell?: Record<string, (a: Actor, g: Game, m: MoveDef, dt: number) => void>;
  /** Takes the place of the part. */
  moves?: Record<string, Step>;
  /** The marks of a move, and what hurts at this moment, where they are not those of its part. */
  shapes?: Record<string, (a: Actor, g: Game, m: MoveDef) => Shape[]>;
  now?: Record<string, (a: Actor, g: Game, m: MoveDef) => Shape[]>;
  /** Special states by name (see `special` in answers.ts). True: over. */
  states?: Record<string, (a: Actor, g: Game, dt: number) => boolean>;
  /** A blow, before the answers of the row. True: it did nothing. */
  answer?(a: Actor, g: Game, hit: Hit): boolean | void;
  /** True: what this spell does to everybody is left out. */
  spells?: Record<string, (a: Actor, g: Game) => boolean | void>;
  /** Is it open by itself right now, whatever coat or shield it has? Does a blow count double? (Asked at the blow, also in ice.) */
  open?(a: Actor, g: Game): boolean;
  soft?(a: Actor, g: Game): boolean;
  /** Spells that its shield does not stop, wherever they come from. */
  past?: readonly string[];
  /** It calls from outside the picture as well: only for what goes slowly, is seen coming and belongs to a riddle. */
  afar?: boolean;
  /** At no health left. True: it gets up again (or falls into pieces). Not asked when the blow was 10 more than it had. */
  dies?(a: Actor, g: Game): boolean | void;
  /** It is gone without an end of its own: he has left the place, or one blow was far more than it had. */
  left?(a: Actor, g: Game): void;
  /** Another picture than the state would give. */
  pose?(a: Actor, g: Game): string | undefined;
  /** More pictures of the same sheet, drawn with it: links of a tail, a tongue, a swarm. Pure: the renderer asks. */
  pieces?(a: Actor, g: Game): Piece[];
}
/** Its picture `q`, with the middle of its foot line at (x, y). Behind the body, or `over` it. */
export interface Piece { q: string; x: number; y: number; flip?: boolean; over?: boolean }

const files = import.meta.glob('./cast/*.ts', { eager: true }) as Record<string, { CAST?: Record<string, FoeCode>; THINGS?: Record<string, ThingDef> }>;
let casts: Map<string, FoeCode> | null = null;
let things: Map<string, ThingDef> | null = null;
function gather(): void {
  casts = new Map();
  things = new Map();
  for (const f of Object.values(files)) {
    for (const [k, v] of Object.entries(f.CAST ?? {})) casts.set(k, v);
    for (const [k, v] of Object.entries(f.THINGS ?? {})) {
      if (things.has(k)) throw new Error(`two things are called "${k}"`);
      things.set(k, v);
    }
  }
}
const NONE: FoeCode = {};
export function codeOf(a: Actor): FoeCode {
  if (!casts) gather();
  return casts!.get(String(a.props.kind)) ?? NONE;
}
export function thingOf(name: string): ThingDef | undefined {
  if (!things) gather();
  return things!.get(name);
}
export function thingNames(): string[] {
  if (!things) gather();
  return [...things!.keys()];
}
