// Which name the area banner shows. The simulation announces a map's name
// each time the map is entered; this adds the settlement names of the world
// map (walking into a town, or stepping out of one of its houses) and leaves
// out a name that was the last one announced. Pure: no canvas.

import { TILE } from '../core/config';
import { hasScreens, townAt } from '../core/world';
import type { Game } from '../game/game';

/** A settlement counts as entered this many tiles from its map marker, and as left a little further out. */
export const TOWN_ENTER = 11;
export const TOWN_LEAVE = 14;
/** Seconds a settlement name stays up (the same as an area name). */
export const TOWN_BANNER_TIME = 2.5;

export interface PlaceState {
  /** Map the hero was on last frame. */
  map: string;
  /** Settlement the hero is in ('' out in the wilds); kept while he is indoors. */
  town: string;
  /** Last area or settlement name announced. */
  area: string;
  /** The simulation's area banner of this visit repeats the last one: leave it out. */
  mute: boolean;
  /** Game time at which the settlement banner ends. */
  until: number;
}

export const newPlace = (): PlaceState => ({ map: '', town: '', area: '', mute: false, until: -1 });

/** The settlement around the hero on the world map: within `reach` tiles of a town marker. */
export function settlementAt(g: Game, reach: number): string {
  if (g.map.properties.world !== true) return '';
  const tx = g.p.x / TILE;
  const ty = g.p.y / TILE;
  // The overworld knows which of its screens belong to a town: no distances there.
  // (Leaving takes a few steps past the border, as everywhere.)
  if (hasScreens(g.map)) {
    const [x, y, slack] = [Math.floor(tx + 0.3), Math.floor(ty + 0.25), reach > TOWN_ENTER ? 3 : 0];
    return townAt(g.map, x, y) || [[slack, 0], [-slack, 0], [0, slack], [0, -slack]].map(([dx, dy]) => townAt(g.map, x + dx!, y + dy!)).find((t) => t !== '') || '';
  }
  for (const e of g.map.entities) {
    if (e.type !== 'poi' || e.props.icon !== 'town') continue;
    if (Math.max(Math.abs(e.x - tx), Math.abs(e.y - ty)) <= reach) return String(e.props.name ?? '');
  }
  return '';
}

/** Step the tracker once per drawn frame; returns the banner to show now, or null. */
export function placeBanner(g: Game, st: PlaceState): { text: string; t: number } | null {
  const arrived = g.map.id !== st.map;
  st.map = g.map.id;
  const areaUp = g.bannerT > 0 && g.banner === g.map.name;
  const world = g.map.properties.world === true;
  // Still inside the town he was in (a wider ring, so the edge does not flicker)?
  const town = !world ? st.town : st.town !== '' && settlementAt(g, TOWN_LEAVE) === st.town ? st.town : settlementAt(g, TOWN_ENTER);
  const announce = (again: boolean): void => {
    if (again || st.area !== town) st.until = g.time + TOWN_BANNER_TIME;
    st.area = town;
  };
  if (arrived) {
    st.until = -1;
    if (world && town !== '') {
      // Arriving inside a settlement (out of a house, by waystone): its name stands in for the land's.
      st.mute = true;
      announce(false);
    } else {
      st.mute = areaUp && g.banner === st.area;
      if (areaUp) st.area = g.banner;
    }
  } else if (town !== st.town && town !== '') announce(true);
  st.town = town;
  if (g.bannerT > 0 && !areaUp) return { text: g.banner, t: g.bannerT };
  if (world && st.until > g.time && st.town !== '') return { text: st.town, t: st.until - g.time };
  if (areaUp && !st.mute) return { text: g.banner, t: g.bannerT };
  return null;
}

// ---------------------------------------------------------------- gateway
/** Seconds the closing gateway is shown when a dungeon's gateway shuts. */
export const GATE_TIME = 2;

export interface GateState {
  /** The dungeon guardian being fought, and where it last stood. */
  boss: Game['boss'];
  x: number;
  y: number;
  /** Game time at which the gateway began to close. */
  at: number;
  map: string;
}

export const newGate = (): GateState => ({ boss: null, x: 0, y: 0, at: -99, map: '' });

/**
 * Follow the guardian of a dungeon; when it has fallen and its region is restored,
 * the gateway closes where it stood. Returns how far the closing has run
 * (0 to 1), or -1 when there is nothing to show.
 */
export function stepGate(g: Game, st: GateState): number {
  const b = g.boss;
  if (b && !b.dead && typeof b.props.dungeon === 'string' && b.props.dungeon !== '') {
    st.boss = b;
    st.x = b.x + b.w / 2;
    st.y = b.y + b.h / 2;
    st.map = g.map.id;
  } else if (st.boss) {
    // (It falls first; the gateway shuts a while later, when the stone is in the wand.)
    const shut = g.map.id === st.map && g.flags.has(`restored.${String(st.boss.props.dungeon)}`);
    if (shut) st.at = g.time;
    if (shut || !st.boss.dead || g.map.id !== st.map) st.boss = null;
  }
  const k = (g.time - st.at) / GATE_TIME;
  return g.map.id === st.map && k >= 0 && k < 1 ? k : -1;
}
