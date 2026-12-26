// Colours of the effects: whole-colour ramps in the game's palette, light to
// dark. A particle walks down its ramp as it ages; nothing fades by alpha.
// Colours are interned to small numbers so that drawing can go colour by colour.

import { coloursOf, type Material } from '../../game/fx/materials';
import type { Actor } from '../../game/types';
import { darken, lighten } from '../art/draw';

const inks: string[] = [];
const index = new Map<string, number>();
export function ink(c: string): number {
  let i = index.get(c);
  if (i === undefined) {
    // (More than this can only be a colour made up anew each frame: fold it onto an old one.)
    if (inks.length >= 512) return 0;
    i = inks.length;
    inks.push(c);
    index.set(c, i);
  }
  return i;
}
export const inkOf = (i: number): string => inks[i]!;
export const inkCount = (): number => inks.length;

export type Ramp = readonly number[];
export const ramp = (...c: string[]): Ramp => c.map(ink);

/** One ramp per spell (VISUALS.md) and per stuff. */
export const RAMPS = {
  // spells
  flame: ramp('#fff6d0', '#ffd68a', '#f1a64e', '#e4572e', '#a83a24', '#4a2a2a'),
  frost: ramp('#ffffff', '#e3ffff', '#abdcf0', '#75b8dc', '#4a82ad'),
  telekinesis: ramp('#f0e0ff', '#c9a2f5', '#a06be8', '#6a429e', '#443052'),
  gale: ramp('#f4fff6', '#d2f5dc', '#a9e6bc', '#74bf92'),
  lightning: ramp('#ffffff', '#fff59d', '#ffe066', '#d9a43a', '#7a5a2e'),
  revelation: ramp('#ffffff', '#ffe3f0', '#ffb8d8', '#d987b0'),
  blink: ramp('#ffffff', '#c4fbff', '#4fe0f0', '#2f9fb8', '#235a78'),
  echo: ramp('#ffffff', '#ffe9b0', '#d9b878', '#5a6fb0', '#27407e'),
  // (the two worlds, for creatures and places of the temple and the Veil)
  // stuff
  wand: ramp('#ffffff', '#e3ffff', '#8fe0ea', '#4aa0bc', '#1f6f86'),
  ember: ramp('#fff2c8', '#ffd68a', '#f1783a', '#a83a24', '#3a2430'),
  soot: ramp('#6b5f66', '#4a424c', '#332d38'),
  ash: ramp('#8f8790', '#6b6470', '#4a424c'),
  steam: ramp('#ffffff', '#e8f4f6', '#c4d8e0', '#98b0c0'),
  dust: ramp('#efe6cc', '#cfc0a0', '#b5a688', '#8f8068'),
  gold: ramp('#ffffff', '#fff2a8', '#ffd25a', '#d9983a'),
  heart: ramp('#ffe0e8', '#ff8fa8', '#e0466a', '#8f2448'),
  water: ramp('#ffffff', '#e3ffff', '#b8e0dc', '#75b8cd', '#4a82ad'),
  breach: ramp('#ffffff', '#e0c2ff', '#c77dff', '#74538e', '#3b1a63'),
  white: ramp('#ffffff'),
  dark: ramp('#1f1a24'),
} as const;

const STUFF: Record<Material, Ramp> = {
  slime: ramp('#d7f0a0', '#6fae5a', '#3f7a3a'), jelly: ramp('#f3ecff', '#b9a6e8', '#5a4a9a'), shell: ramp('#e6d5a1', '#8a5a3c', '#4a2f22'), fur: ramp('#8a7a9a', '#5b4a6e', '#2c2438'), plant: ramp('#c8e890', '#5f9a4a', '#2f5a2a'),
  bark: ramp('#c9a67a', '#7d6b4f', '#3a2f26'), scale: ramp('#f1f7f7', '#75b8cd', '#284b73'), hide: ramp('#d9c2f0', '#8a5fa8', '#3f2c54'), ghost: ramp('#f3fff9', '#a9e2d4', '#31485a'), flame: RAMPS.flame, spark: RAMPS.lightning, rift: ramp('#a9f0ec', '#65b7bc', '#74538e', '#443052'),
  stone: ramp('#c9bca1', '#99958b', '#5e5c5a'), metal: ramp('#ffffff', '#fff2a8', '#c0ccd6', '#6d7a8a'), crystal: ramp('#ffffff', '#c9f1f7', '#8fb0e8', '#6a5ab0'), ice: RAMPS.frost, bone: ramp('#fbf7e6', '#d8d2bc', '#8d8a7a'), wood: ramp('#e0b880', '#a87748', '#5f4028'), ember: RAMPS.ember,
  grass: ramp('#c2d98a', '#8db45c', '#5f9a4a'), tallgrass: ramp('#c2d98a', '#7fb35a', '#4a8a45'), dirt: ramp('#d9b98a', '#b58f62', '#80603e'), sand: ramp('#fff0c0', '#e6c88a', '#b8925a'), snow: ramp('#ffffff', '#dcecf6', '#a9c4da'), mud: ramp('#8a7f62', '#5f5a48', '#3f4238'),
  ash: ramp('#a39aa2', '#756c78', '#4a424c'), rock: ramp('#c0b4a8', '#8a8078', '#544c50'), cloth: ramp('#f0dcc0', '#c08878', '#7a4450'), leaves: ramp('#c2d98a', '#d2a877', '#7f9a4a'), veil: ramp('#d9c8ff', '#8a78b8', '#4a3a68'),
  paper: ramp('#fffdf0', '#e8dcc0', '#a8906a'), wax: ramp('#fff4d8', '#e8cf98', '#a87f50'), mist: ramp('#f4fbff', '#c2d6e0', '#7f97a8'),
  shallow: RAMPS.water, water: RAMPS.water, current: RAMPS.water, poison: ramp('#e8c8f0', '#a86ab8', '#5a3468'), lava: RAMPS.ember, pit: ramp('#4a424c', '#1f1a24'), none: RAMPS.dust,
};
export const stuff = (m: Material): Ramp => STUFF[m];

const creature = new Map<string, Ramp>();
/** Chips of this very creature: light, body and dark in its own colours. */
export function chipsOf(a: Actor | null, m: Material): Ramp {
  const c = a ? coloursOf(a) : null;
  if (!c) return STUFF[m];
  const key = c.join();
  let r = creature.get(key);
  if (!r) creature.set(key, (r = ramp(lighten(c[2], 0.25), lighten(c[0], 0.2), c[0], darken(c[0], 0.35))));
  return r;
}
