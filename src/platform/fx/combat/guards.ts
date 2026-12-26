// One line for each guardian: its colours, how it gathers itself before each
// attack, and what hangs in the air of its room once it is angry.
// The times are those of src/game/bosses/*; none of this decides anything.

import type { Game } from '../../../game/game';
import { vaelkorOpen, vaelkorPhase } from '../../../game/bosses/vaelkor';
import type { Actor } from '../../../game/types';
import { RAMPS, ramp, stuff, type Ramp } from '../palette';
import type { Anger, AirPic, Trace } from './room';

/** Besides the light it draws in: dust under its feet, sparks, pebbles that lift, drops, tongues of fire, wind. */
export type How = 'dust' | 'arcs' | 'pebbles' | 'drops' | 'fire' | 'wind' | 'light';
export interface Guard {
  ramp: Ramp;
  /** State of the wind-up: its length in seconds and its manner. */
  winds: Readonly<Record<string, readonly [number, How]>>;
  /** What its anger does to the room, from the second phase on. */
  anger: Anger;
  /** It turns angry once, at half its health. (The others have phases.) */
  half?: true;
  /** Its slams land elsewhere than under its own body. */
  far?: true;
}

const anger = (tint: string, trace: Trace, air: AirPic, way: Anger['way'], speed: number): Anger => ({ tint, trace, air, way, speed });
const SPORE = ramp('#fff4e0', '#f0c8e8', '#c070b8', '#5a3a6a');
const LEAF = ramp('#f4f8c8', '#c2d98a', '#7fae48', '#4a6a2a');
const PALE = ramp('#ffffff', '#e8dcf8', '#a898c8', '#5a4a78');
const DUSK = ramp('#ffffff', '#ffe3f0', '#d8a8e0', '#7a5a98');
const GLASS = ramp('#ffffff', '#fff2c8', '#c9e6d8', '#7a9a98');
// (Never down to red: that is the colour of warnings.)
const COAL = ramp('#fff2c8', '#ffd68a', '#f1a64e', '#8a5a3c');
const STEEL = ramp('#ffffff', '#ffe9b0', '#c9a86a', '#6d6a7a');

export const GUARDS: Readonly<Record<string, Guard>> = {
  d01_warden: { ramp: LEAF, winds: { slamWind: [0.7, 'dust'], chargeWind: [0.6, 'dust'] }, anger: anger('#c8d890', 'leaves', 'leaf', 'across', 26), half: true },
  d01_hollow_bloom: { ramp: SPORE, winds: { spores: [0.7, 'light'], spiral: [0.7, 'light'], summon: [0.8, 'light'] }, anger: anger('#d8a8d0', 'petals', 'petal', 'down', 16), far: true },
  d02_sentinel: { ramp: RAMPS.water, winds: { windup: [0.6, 'dust'], cast: [0.7, 'drops'] }, anger: anger('#90b8d8', 'puddle', 'drop', 'down', 110), half: true },
  d02_abyssal_maw: { ramp: RAMPS.water, winds: { reach: [0.7, 'drops'], sink: [0.6, 'drops'] }, anger: anger('#80a8d0', 'puddle', 'drop', 'down', 110), far: true },
  d03_burrower: { ramp: stuff('sand'), winds: { rumble: [0.6, 'pebbles'] }, anger: anger('#e0c080', 'sand', 'grit', 'down', 70), half: true },
  d03_crystal_colossus: { ramp: stuff('crystal'), winds: { slam: [0.7, 'pebbles'], shards: [0.6, 'light'], rain: [0.9, 'light'], rebuild: [1.2, 'light'] }, anger: anger('#a8b0e8', 'shards', 'glint', 'up', 12) },
  d04_storm_sentinel: { ramp: RAMPS.gale, winds: { aim: [0.6, 'wind'], charge: [0.6, 'wind'] }, anger: anger('#a0c8b0', 'streaks', 'gust', 'across', 120), half: true },
  d04_tempest_wyrm: { ramp: RAMPS.gale, winds: { aim: [0.6, 'wind'], rise: [0.7, 'wind'] }, anger: anger('#90a8c0', 'puddle', 'gust', 'across', 140) },
  d05_arc_sentinel: { ramp: RAMPS.lightning, winds: { charge: [0.7, 'arcs'] }, anger: anger('#d8c880', 'scorch', 'spark', 'up', 30), half: true },
  d05_living_engine: { ramp: STEEL, winds: { aim: [0.6, 'arcs'], surge: [0.8, 'arcs'], ring: [0.7, 'arcs'], purge: [0.7, 'arcs'], overload: [0.5, 'arcs'] }, anger: anger('#d8a880', 'oil', 'puff', 'up', 26), far: true },
  d06_faceless_keeper: { ramp: PALE, winds: { aim: [0.6, 'light'], appear: [0.7, 'light'] }, anger: anger('#b0a0c8', 'scraps', 'scrap', 'across', 18), half: true },
  d06_the_unseen: { ramp: DUSK, winds: { lashwind: [0.5, 'light'] }, anger: anger('#c8a0c8', 'eyes', 'petal', 'up', 14) },
  d07_rift_knight: { ramp: RAMPS.breach, winds: { slash: [0.5, 'light'] }, anger: anger('#c090b8', 'seam', 'glint', 'across', 24), half: true },
  d07_severed_titan: { ramp: RAMPS.breach, winds: { wind_wave: [0.8, 'pebbles'], wind_bar: [0.7, 'pebbles'], wind_slam: [0.6, 'pebbles'] }, anger: anger('#b098c0', 'rubble', 'grit', 'up', 14), far: true },
  d08_choirmaster: { ramp: RAMPS.echo, winds: { raise: [0.7, 'light'] }, anger: anger('#d8c8a0', 'scraps', 'scrap', 'across', 24), half: true },
  d08_veilkeeper: { ramp: PALE, winds: { ring: [0.8, 'light'], close: [0.8, 'light'], gather: [0.8, 'light'], fan: [0.6, 'light'], line: [0.8, 'light'] }, anger: anger('#b8a0d8', 'scraps', 'scrap', 'across', 30) },
  opt_rootmaw: { ramp: LEAF, winds: { spitWind: [0.6, 'light'], biteWind: [0.5, 'dust'], rootWind: [0.8, 'pebbles'] }, anger: anger('#b0a880', 'roots', 'leaf', 'down', 20), half: true },
  opt_gloomwing: { ramp: PALE, winds: { shriek: [0.7, 'wind'], wind: [0.5, 'wind'] }, anger: anger('#a098b8', 'scales', 'puff', 'down', 14), half: true },
  opt_cragback: { ramp: stuff('rock'), winds: { wind: [0.7, 'pebbles'] }, anger: anger('#c0b0a0', 'rubble', 'grit', 'down', 80), half: true },
  opt_rimefang: { ramp: RAMPS.frost, winds: { wind: [0.5, 'light'] }, anger: anger('#a0c8e8', 'frost', 'flake', 'across', 40), half: true },
  opt_glass_scarab: { ramp: GLASS, winds: { wind: [0.5, 'light'], wind2: [0.7, 'light'] }, anger: anger('#d8c8a0', 'glass', 'glint', 'up', 12), half: true },
  opt_cinderlord: { ramp: COAL, winds: { fanWind: [0.8, 'fire'], callWind: [0.8, 'fire'], eruptWind: [0.8, 'fire'] }, anger: anger('#d89878', 'ash', 'ember', 'up', 34), half: true },
  vaelkor: { ramp: RAMPS.breach, winds: { tele: [0.8, 'light'] }, anger: anger('#a888d0', 'tiles', 'glint', 'up', 22), far: true },
};
const VAELKOR_WIND: Record<string, number> = { fan: 0.7, ring: 0.8, erupt: 0.9, volley: 0.7, cross: 0.9, cage: 1 };

export const idOf = (a: Actor): string => String(a.props.boss ?? '');
/** It stands among false images just now: nothing may tell which one is real. */
export function secret(a: Actor, g: Game): boolean {
  const id = idOf(a);
  if (id === 'd06_the_unseen') return !['reel', 'hunt', 'lashwind', 'lash'].includes(a.state);
  return id === 'vaelkor' && vaelkorPhase(a) === 3 && a.state !== 'shift' && !vaelkorOpen(a, g);
}
/** How far it is into gathering itself for a blow: 0 to 1, or -1 when it is not. */
export function gathering(a: Actor, g: Game): number {
  const w = GUARDS[idOf(a)]?.winds[a.state];
  if (!w || a.dead || a.frozen > 0 || secret(a, g)) return -1;
  if (a.state === 'reach') {
    // (The Maw spits only now and then while its arms are out: it notes the moment beforehand.)
    const left = Number(a.d.spitAt ?? 0) - a.t;
    return a.d.spit === true && left > 0 && left < w[0] ? 1 - left / w[0] : -1;
  }
  const sec = a.state === 'tele' ? (VAELKOR_WIND[String(a.d.kind)] ?? w[0]) : w[0];
  return a.t >= sec ? -1 : a.t / sec;
}
