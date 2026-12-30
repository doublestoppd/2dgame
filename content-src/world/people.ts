// People who are not always at home. Whoever lives in a house has his name, look and lines from the roster of the towns
// (content-src/towns); whoever has a place out of doors has them from the catalog. Here only: where he is, and when.
// The other half, that he is not at home meanwhile, is the same condition turned round, in the towns.

import type { Props } from '../lib/builder';
import { ROSTER } from '../towns/roster';
import { CATALOG } from './catalog';

/** The last evening: from the talk at the hole until the light is mended. Everybody of it is at the lake, and nowhere else. */
export const EVENING = 'seen.evening,!veil.stabilised';
/** When something is so, but not on that evening. */
export const butNotThen = (cond = ''): string => {
  const c = cond === '' ? '' : `${cond},`;
  return `${c}!seen.evening|${c}veil.stabilised`;
};
/** The same for the night of the lanterns at Stillwater: from the first light until the hero leaves the town (or comes by where they live). */
export const notThatNight = (cond = ''): string => {
  const c = cond === '' ? '' : `${cond},`;
  return `${c}!seen.lantern_night|${c}seen.lanterns_out`;
};

/** `who`: a person of the catalog ("npc_10") or of a house ("wb_elder.maren"). `pose`: sits, or holds something (src/platform/art/carried.ts). */
export function person(who: string, more: Props = {}): Props {
  const [house = '', name = ''] = who.split('.');
  const p = name === '' ? CATALOG.get(who)?.props : ROSTER[house]?.[name];
  if (!p) throw new Error(`nobody is called "${who}"`);
  const { wander: _w, cond: _c, ...rest } = p as Props;
  return { ...rest, ...more };
}
/** Somebody of a town who has no house and no fixed place: his lines are in content-src/towns/people. */
export const talks = (name: string, look: string, script: string, cond: string, more: Props = {}): Props => ({ name, look, script, cond, ...more });
/** Somebody with one line and no script. */
export const speaks = (name: string, look: string, text: string, cond: string, more: Props = {}): Props => ({ name, look, text, cond, ...more });
