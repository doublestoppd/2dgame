// The overworld is a sheet of screens, each exactly as large as the view.
// The camera holds on one and slides to the next, as it does between dungeon
// rooms. A map takes part by carrying the property `screens` (one character
// per screen, row by row: the digit of its region, '.' for a blank); its
// screens are named by column letter and row number ("J10").

import type { GameMap } from './mapFormat';

export const SCREEN_W = 10;
export const SCREEN_H = 9;

export const screenId = (col: number, row: number): string => `${String.fromCharCode(65 + col)}${row + 1}`;

/** Top-left tile of a screen such as "K8". */
export function screenOrigin(id: string): { x: number; y: number } {
  return { x: (id.charCodeAt(0) - 65) * SCREEN_W, y: (Number(id.slice(1)) - 1) * SCREEN_H };
}

/** Is this map a sheet of held screens? */
export const hasScreens = (map: GameMap): boolean => typeof map.properties.screens === 'string' && map.properties.screens !== '';

function charAt(map: GameMap, key: string, tx: number, ty: number): string {
  const v = map.properties[key];
  if (typeof v !== 'string' || tx < 0 || ty < 0 || tx >= map.width || ty >= map.height) return '';
  const c = v[Math.floor(ty / SCREEN_H) * Math.floor(map.width / SCREEN_W) + Math.floor(tx / SCREEN_W)] ?? '';
  return c === '.' ? '' : c;
}

/** Region digit of the screen a tile lies on ('' on a blank screen or an ordinary map). */
export const regionAt = (map: GameMap, tx: number, ty: number): string => charAt(map, 'screens', tx, ty);

/** Name of the settlement whose screens hold this tile, or ''. (`townScreens` holds letters into the `towns` list.) */
export function townAt(map: GameMap, tx: number, ty: number): string {
  const c = charAt(map, 'townScreens', tx, ty);
  return c === '' ? '' : (String(map.properties.towns ?? '').split('|')[c.charCodeAt(0) - 97] ?? '');
}
