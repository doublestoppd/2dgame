// The format of a shot: a full-screen picture made of layers. A layer is painted once per drawing (never per
// frame) and then only moved, so a picture that is alive costs a handful of blits. See src/game/cinema/README.md.

import type { Look } from '../../../game/cinema/types';
import type { Sheet } from './kit';

/** What a layer may ask about the moment being drawn. */
export interface Env {
  /** Seconds on the picture's clock. It waits while the player reads a line; `loop` never does. */
  t: number;
  /** Seconds the picture was planned to last. */
  dur: number;
  /** 0 to 1 over the picture, eased, with a moment of stillness at both ends. */
  k: number;
  loop: number;
  /** "Reduce flashes" is on: no trembling, nothing quick. */
  calm: boolean;
  look: Look;
  /** Seconds since a ["look", key, ...] cue changed this setting; a very large number when it stands as it began. */
  since(key: string): number;
  /** The option highlighted in a choice on the screen, or -1. */
  choice: number;
}

/** A shape for masks: for each screen row the span [from, to) it covers, or null. */
export type Shape = (y: number) => readonly [number, number] | null;

interface Placed {
  name: string;
  /** Where the layer's top-left corner stands on the screen. Default: centred, the spare width shared. */
  at?: readonly [number, number];
  /** Pixels a second sideways and down, on the picture's clock. */
  drift?: readonly [number, number];
  /** Pixels over the whole picture, eased: nearer layers move further. */
  push?: readonly [number, number];
  /** Anything else (a tremble, a bob). Added to the rest and rounded once. */
  move?: (e: Env) => readonly [number, number];
  /** Not drawn when false; a number from 0 to 1 dissolves the layer in dots. */
  show?: (e: Env) => boolean | number;
  /** Only the part of the layer inside this shape is drawn. */
  mask?: (e: Env) => Shape | null;
  /** Rows of dots along the edge of the mask (default 0, a clean edge). */
  soft?: number;
}

export interface Layer extends Placed {
  /** Pixels; default the size of the shot. */
  size?: readonly [number, number];
  /** Paints drawing `f` of the layer. Called once for each drawing and each value of the settings in `by`. */
  paint: (p: Sheet, f: number, look: Look) => void;
  frames?: number;
  /** Drawings a second for a loop. More than 6 becomes 3 when flashes are reduced. */
  fps?: number;
  /** The order the loop shows them in, e.g. [0, 1, 2, 1]. */
  order?: readonly number[];
  /** Which drawing to show, instead of a loop. */
  frame?: (e: Env) => number;
  /** The settings that change how the layer is painted (default: 'state'). */
  by?: readonly string[];
  /** The layer goes round and round sideways (a strip that scrolls). */
  wrap?: boolean;
  /** Rows slide from side to side: heat, a reflection in water. */
  wave?: (e: Env) => { amp: number; length: number; speed: number; from?: number; to?: number } | null;
}

/** Small moving things painted every frame: sparks, drops, a blink of light. Keep to a few dozen rectangles. */
export interface LiveLayer extends Placed {
  live: (b: Brush, e: Env) => void;
}

export interface Brush {
  /** Whole screen pixels; the layer's own movement is already in it. */
  rect(x: number, y: number, w: number, h: number, color: string, alpha?: number): void;
  px(x: number, y: number, color: string, alpha?: number): void;
  /** A pool of light in rings of dots, `level` 0 to 1 at its centre. */
  pool(x: number, y: number, r: number, color: string, level?: number): void;
  /** `n` small things whose place is a pure function of time: `path` gets a number 0..1 along its life, and its own dice. */
  motes(n: number, seed: number, period: number, path: (k: number, dice: (i: number) => number) => { x: number; y: number; color: string; size?: number; alpha?: number } | null): void;
}

export interface Shot {
  id: string;
  /** Size of the layers. A little more than 160 x 144, so that they can drift. */
  size?: readonly [number, number];
  /** Painted behind everything, in case a layer slides away from an edge. */
  ground?: string;
  /** A guardian's colour: the rule above its name. */
  accent?: string;
  layers: readonly (Layer | LiveLayer)[];
  /** Values of `look` worth a contact sheet, by name. */
  states?: Readonly<Record<string, Look>>;
}

export const isLive = (l: Layer | LiveLayer): l is LiveLayer => 'live' in l;

/** 0 to 1 over a picture, eased, still for the first and last 0.3 s. */
export function easedOver(t: number, dur: number): number {
  const rest = Math.min(0.3, dur * 0.1);
  const k = Math.max(0, Math.min(1, (t - rest) / Math.max(0.01, dur - rest * 2)));
  return k * k * (3 - 2 * k);
}
/** 0 before `from` seconds, 1 after `to`, smooth between. */
export function between(t: number, from: number, to: number): number {
  const k = Math.max(0, Math.min(1, (t - from) / Math.max(1e-6, to - from)));
  return k * k * (3 - 2 * k);
}
/** The number of steps passed: stage(t, 1.2, 1.5, 2) is 0 before 1.2 s, then 1, 2, 3. */
export const stage = (t: number, ...at: number[]): number => at.filter((x) => t >= x).length;

// ------------------------------------------------------------- shapes
export const oval = (cx: number, cy: number, rx: number, ry: number): Shape => (y) => {
  const d = (y + 0.5 - cy) / ry;
  if (ry <= 0 || rx <= 0 || d * d >= 1) return null;
  const h = rx * Math.sqrt(1 - d * d);
  return [Math.round(cx - h), Math.round(cx + h)];
};
export const circle = (cx: number, cy: number, r: number): Shape => oval(cx, cy, r, r);
export const box = (x: number, y: number, w: number, h: number): Shape => (v) => (v >= y && v < y + h ? [x, x + w] : null);
/** Everything left of an edge that leans by `lean` pixels over the height of the screen. */
export const leftOf = (x: number, lean = 0): Shape => (y) => [-999, Math.round(x + (lean * y) / 144)];
