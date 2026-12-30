// Things that tell something by standing there: a tag on a board, a bowl on a grave, a coat with a square cut out.
// A thing has its own picture (a tile, or a picture of several cells whose tiles are called `<tile>_<column><row>`),
// and, if he can look at it, a line or two of text or a scene. It is never a signpost.
//
//   thing('bruno_tag', 'board_tag', "Bruno. Still up.")                              looked at: one or two lines
//   thing('lab_note', 'lab_desk', '', { script: 'lab_notebook', cond: '!seen.lab' }) looked at: a scene
//   thing('soup', 'soupjar')                                                         only there to be seen
//   thing('board_new', 'shiftboard', 'Everybody. Down.', { cond: 'dungeon:d03' })    there only when
//
// Where it goes: putThing(builder, x, y, t) for a map drawn in code; ['thing', t] in the legend of a dungeon room
// (buildFloor); { thing: t } in the legend of a house (towns/ascii.ts); `things: [[x, y, t]]` on a screen of the world.
// (x, y) is always the upper left cell of the picture.
//
// With a condition nothing of it is in the map's own layers: it comes and goes with the condition, pictures, walls and
// words together. Two states of one thing are two things on the same cells with opposite conditions.

import { TERRAIN, type LayerName } from '../../src/core/mapFormat';
import { TILE_BY_ID, TILE_IDS } from '../../src/core/tileset';
import { wrapUiText } from '../../src/platform/pixelFont';
import { dialogTextWidth } from '../../src/game/uikit';
import type { MapBuilder, Props } from './builder';

export interface ThingCell { x: number; y: number; tile: string; layer: LayerName; solid: boolean }
export interface Thing {
  id: string;
  /** Its picture, without the cell. */
  tile: string;
  text: string;
  script: string;
  cond: string;
  /** Cells he looks at, from (bx, by): the solid part of the picture, or all of it. */
  bx: number; by: number; w: number; h: number;
  /** He can walk over some of those cells. */
  flat: boolean;
  cells: readonly ThingCell[];
}

export const THING_LINES = 2;
export const THING_LETTERS = 94;

function cellsOf(id: string, tile: string): ThingCell[] {
  const cell = (t: string, x: number, y: number): ThingCell => {
    const def = TILE_BY_ID.get(t)!;
    return { x, y, tile: t, layer: def.category === 'foreground' ? 'foreground' : 'objects', solid: def.category !== 'foreground' && def.terrain !== TERRAIN.floor };
  };
  if (TILE_IDS.has(tile)) return [cell(tile, 0, 0)];
  const out: ThingCell[] = [];
  for (let y = 0; y < 10; y++) for (let x = 0; x < 10; x++) if (TILE_IDS.has(`${tile}_${x}${y}`)) out.push(cell(`${tile}_${x}${y}`, x, y));
  if (out.length === 0) throw new Error(`thing "${id}": there is no tile "${tile}" and no picture "${tile}_<column><row>"`);
  return out;
}

export function thing(id: string, tile: string, text = '', opts: { cond?: string; script?: string; w?: number; h?: number } = {}): Thing {
  const fail = (why: string): never => { throw new Error(`thing "${id}": ${why}`); };
  if (tile === 'sign_post') fail('a thing is not a signpost: give it a picture of its own');
  if (text !== '' && opts.script) fail('either a text or a script');
  if (text.length > THING_LETTERS) fail(`${text.length} letters, at most ${THING_LETTERS}: ${text}`);
  const lines = text === '' ? 0 : wrapUiText(text, dialogTextWidth(false)).length;
  if (lines > THING_LINES) fail(`${lines} lines, at most ${THING_LINES}: ${text}`);
  const cells = cellsOf(id, tile);
  const hard = cells.filter((c) => c.solid);
  const on = hard.length > 0 ? hard : cells;
  const bx = Math.min(...on.map((c) => c.x)), by = Math.min(...on.map((c) => c.y));
  const w = opts.w ?? Math.max(...on.map((c) => c.x)) - bx + 1, h = opts.h ?? Math.max(...on.map((c) => c.y)) - by + 1;
  const solidAt = (x: number, y: number): boolean => hard.some((c) => c.x === x && c.y === y);
  let flat = false;
  for (let y = by; y < by + h; y++) for (let x = bx; x < bx + w; x++) if (!solidAt(x, y)) flat = true;
  return { id, tile, text, script: opts.script ?? '', cond: opts.cond ?? '', bx, by, w, h, flat, cells };
}

/** Where a thing is laid down: a map under construction, whichever way it is written. */
export interface Ground {
  tile(layer: LayerName, x: number, y: number, tile: string): void;
  ent(type: string, x: number, y: number, props: Props, id: string, w: number, h: number): void;
}

export function layThing(on: Ground, x: number, y: number, t: Thing): void {
  const when: Props = t.cond === '' ? {} : { cond: t.cond };
  for (const c of t.cells) {
    if (t.cond === '') on.tile(c.layer, x + c.x, y + c.y, c.tile);
    else on.ent('mark', x + c.x, y + c.y, { tile: c.tile, ...(c.layer === 'foreground' ? { over: true } : {}), ...when }, `${t.id}_${c.x}${c.y}`, 1, 1);
  }
  // What comes and goes stands in his way only while it is there. (A tile stands in his way by itself.)
  if (t.cond !== '') {
    for (const row of new Set(t.cells.filter((c) => c.solid).map((c) => c.y))) {
      const xs = t.cells.filter((c) => c.solid && c.y === row).map((c) => c.x).sort((a, b) => a - b);
      for (let i = 0; i < xs.length;) {
        let n = 1;
        while (xs[i + n] === xs[i]! + n) n++;
        on.ent('patch', x + xs[i]!, y + row, { ...when, terrain: TERRAIN.solid, tile: '' }, `${t.id}_body_${xs[i]!}${row}`, n, 1);
        i += n;
      }
    }
  }
  if (t.script !== '') on.ent('critter', x + t.bx, y + t.by, { kind: 'spot', script: t.script, ...when }, t.id, t.w, t.h);
  else if (t.text !== '') on.ent('sign', x + t.bx, y + t.by, { text: t.text, bare: true, ...(t.flat ? { flat: true } : {}), ...when }, t.id, t.w, t.h);
}

/** Put a thing into a map that is drawn in code. */
export function putThing(b: MapBuilder, x: number, y: number, t: Thing): void {
  layThing({ tile: (layer, cx, cy, tile) => b.set(layer, cx, cy, tile), ent: (type, cx, cy, props, id, w, h) => b.ent(type, cx, cy, props, id, w, h) }, x, y, t);
}
