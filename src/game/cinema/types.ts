// What a scene is: a list of beats (a picture, the field, or black), each with a length, a way in, and
// cues that fall at exact times. Pure data: nothing here touches the browser. See README.md beside this file.

import type { ScriptStep } from '../types';

export type Arg = string | number | boolean;
/** Named settings a shot reads (state, eye colours, stones lit ...). */
export type Look = Record<string, Arg>;

/**
 * How a beat comes in after the one before.
 * cut: at once. hard: a cut meant to hit (a short dissolve when flashes are reduced). dissolve: ordered dither, time
 * passes. black: down to black and up again. white: up to white and down. iris: a closing and opening circle.
 * wipe: an edge crossing from the left.
 */
export type Cut = 'cut' | 'hard' | 'dissolve' | 'black' | 'white' | 'iris' | 'wipe';

/** Seconds each way in takes when a beat does not say (`inFor`). */
export const CUT_TIME: Record<Cut, number> = { cut: 0, hard: 0, dissolve: 0.6, black: 0.9, white: 0.75, iris: 1, wipe: 0.5 };

/** [seconds from the start of the beat (or of the scene), operation, ...arguments]. The operations are listed in README.md. */
export type Cue = [number, string, ...Arg[]];

export interface Beat {
  /** Exactly one of these three: a picture by id, the field, or black. */
  shot?: string;
  field?: true;
  black?: true;
  /** Seconds. Waiting for the player at a line does not count. */
  for: number;
  /** Settings for the shot; a ["look", key, value] cue changes one on the way. */
  look?: Look;
  in?: Cut;
  inFor?: number;
  /** The same shot as the beat before goes on from where it was instead of beginning again. */
  keep?: true;
  cues?: Cue[];
}

export interface SceneDef {
  id: string;
  beats: Beat[];
  /** Cues timed from the start of the scene, for sound that runs across the cuts. */
  cues?: Cue[];
  /**
   * Script steps run once when the scene is over, however it ended (played, skipped, or in a test): flags, gifts, tp.
   * Where people stand needs no steps: the field cues themselves are applied in full on every way out.
   */
  end?: ScriptStep[];
  /** How the field comes back after the last beat (default cut). */
  out?: Cut;
  /** The last picture stays up while the script goes on (a choice over it), until ["shot"] or the next scene. */
  hold?: true;
  /** false: no bars over the field beats. */
  bars?: false;
}

export interface TimedCue { at: number; op: string; args: Arg[]; beat: number }
export interface TimedBeat { beat: Beat; index: number; at: number; end: number; /** The picture's own clock when the beat begins (above 0 with `keep`). */ from: number }
export interface Timeline { beats: TimedBeat[]; cues: TimedCue[]; length: number }

/** Lay a scene out on one clock. */
export function layOut(def: SceneDef): Timeline {
  const beats: TimedBeat[] = [];
  const cues: TimedCue[] = [];
  let at = 0;
  def.beats.forEach((beat, index) => {
    const prev = beats[index - 1];
    const from = beat.keep && prev && prev.beat.shot === beat.shot ? prev.from + prev.beat.for : 0;
    beats.push({ beat, index, at, end: at + beat.for, from });
    for (const [t, op, ...args] of beat.cues ?? []) cues.push({ at: at + t, op, args, beat: index });
    at += beat.for;
  });
  for (const [t, op, ...args] of def.cues ?? []) cues.push({ at: t, op, args, beat: Math.max(0, beats.findIndex((b) => t < b.end)) });
  // (Array sort is stable: cues at the same moment run in the order they are written.)
  cues.sort((a, b) => a.at - b.at);
  return { beats, cues, length: at };
}

/** The settings of a beat's shot `t` seconds into the beat, and when each last changed (-1: as it began). */
export function lookAt(tb: TimedBeat, cues: readonly TimedCue[], t: number): { look: Look; since: Record<string, number> } {
  const look: Look = { ...tb.beat.look };
  const since: Record<string, number> = {};
  for (const c of cues) {
    if (c.op !== 'look' || c.beat !== tb.index || c.at - tb.at > t + 1e-6) continue;
    look[String(c.args[0])] = c.args[1] ?? true;
    since[String(c.args[0])] = c.at - tb.at;
  }
  return { look, since };
}

/** Problems a person writing a scene would want to hear about. */
export function checkScene(def: SceneDef, hasShot: (id: string) => boolean = () => true): string[] {
  const out: string[] = [];
  const say = (m: string): void => void out.push(`${def.id}: ${m}`);
  if (def.beats.length === 0) say('has no beats');
  const tl = layOut(def);
  for (const b of tl.beats) {
    const kinds = [b.beat.shot !== undefined, b.beat.field === true, b.beat.black === true].filter(Boolean).length;
    if (kinds !== 1) say(`beat ${b.index} must have exactly one of shot, field, black`);
    if (!(b.beat.for > 0)) say(`beat ${b.index} has no length`);
    if (b.beat.shot !== undefined && !hasShot(b.beat.shot)) say(`beat ${b.index} shows "${b.beat.shot}", which nobody has drawn`);
    if ((b.beat.inFor ?? CUT_TIME[b.beat.in ?? 'cut']) > b.beat.for) say(`beat ${b.index} is over before it has come in`);
  }
  for (const c of tl.cues) {
    if (!CUE_OPS.has(c.op)) say(`"${c.op}" at ${c.at.toFixed(1)} s is not a cue (state belongs in "end")`);
    if (c.at < 0 || c.at > tl.length + 1e-6) say(`"${c.op}" at ${c.at.toFixed(1)} s lies outside the scene`);
  }
  for (const b of tl.beats) for (const [t, op] of b.beat.cues ?? []) if (t > b.beat.for + 1e-6) say(`"${op}" at ${t} s is later than beat ${b.index} lasts`);
  // Nobody gets more than two large changes of light in any one second.
  const hits = tl.beats.filter((b) => b.beat.in === 'hard' || b.beat.in === 'white').map((b) => b.at);
  for (const c of tl.cues) if (c.op === 'white') hits.push(c.at);
  hits.sort((a, b) => a - b);
  for (let i = 2; i < hits.length; i++) if (hits[i]! - hits[i - 2]! < 1 - 1e-6) say(`three hard changes of light within a second at ${hits[i]!.toFixed(1)} s`);
  return out;
}

/** Cues that direct the field. They also work as steps of an ordinary script. */
export const FIELD_OPS = new Set([
  'spawn', 'remove', 'hide', 'show', 'face', 'place', 'go', 'pose', 'prop', 'fly', 'emote',
  'bars', 'camera', 'close', 'wide', 'light', 'lamp', 'puff', 'air', 'freeze', 'slow', 'shake', 'white', 'iris', 'bed', 'voice',
]);
export const CUE_OPS = new Set([...FIELD_OPS, 'say', 'caption', 'words', 'look', 'sfx', 'music']);
