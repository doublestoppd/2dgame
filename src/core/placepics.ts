// The things a place tells its story by, in the dungeons, beyond the gateway and in the towns: beds with a doorway
// set through them, a table under water, a guard's coat with a square cut out. Pure data; the pictures are drawn in
// src/platform/art/placesdungeon.ts and placestown.ts and cut into tiles `<picture>_<column><row>`.
//
// The cells of a picture, one row after the other, divided by '/':
//   W  part of a wall: goes INTO the wall cell (objects layer) and draws the wall of the room behind itself; solid
//   #  stands on the ground (objects layer), solid
//   .  lies on the ground (objects layer), he walks over it
//   ^  stands behind him who is north of it: foreground layer, painted over the walker
//   -  nothing there
// A picture that changes has one id for each of its states, all of the same size, so that one can be put in the
// place of the other. `frames` is only for what moves by itself.

export type PlacePic = readonly [id: string, cells: string, frames?: number];
export const PLACE_PICS: readonly PlacePic[] = [
  // the Sanctuary, the Palace
  ['stonebeds', '####/####/####'], ['glovebed', '##/##'], ['potvine', 'WWWW/.#..'], ['feasttable', '^^^^^^/######'], ['trunks', 'WW/##'], ['lampcap', 'W'],
  // the Mines, the Tower
  ['shiftboard', '^^/##'], ['crystalcarts', '^^^/###'], ['dustpipe', 'WW/##'], ['pindesk', 'WWW/###'], ['dusthat', '..'], ['bigglass', '^^/##'],
  // the Citadel, the Crypt
  ['sawnstar', '..../..../..../....'], ['labelbags', '####/####'], ['bigswitch', '^^^/###'], ['darklamps', 'WWWW/####'], ['grave_a', '^/#'], ['grave_b', '^/#'], ['namebowl', '#'], ['soullamp', '#', 2], ['soullamp_lit', '#', 2],
  // the Fortress, the Temple
  ['guardcoat', 'WWWW/####'], ['guardcoat_gone', 'WWWW/####'], ['sealedletters', '^^/##'], ['crossednames', 'WWWW/WWWW'], ['choirmural', 'WWWW/WWWW'], ['walkermural', 'WWWW/WWWW'], ['chiselbench', '^^^/###'],
  // the other side
  ['bridgelamp', '^/#', 2], ['bridgestub_e', '.'], ['bridgestub_w', '.'], ['chalkedge', '.'], ['ropebell', '^^/##', 4], ['deadrows', '.../...'], ['deadrows_wet', '.../...'],
];

export interface PlaceCell { tile: string; layer: 'objects' | 'foreground'; x: number; y: number; solid: boolean; wall: boolean }
const CELLS = new Map<string, { w: number; h: number; frames: number; cells: PlaceCell[] }>();
for (const [id, rows, frames = 1] of PLACE_PICS) {
  const lines = rows.split('/'), cells: PlaceCell[] = [];
  lines.forEach((row, y) => [...row].forEach((c, x) => { if (c !== '-') cells.push({ tile: `${id}_${x}${y}`, layer: c === '^' ? 'foreground' : 'objects', x, y, solid: c === '#' || c === 'W', wall: c === 'W' }); }));
  CELLS.set(id, { w: lines[0]!.length, h: lines.length, frames, cells });
}
/** How a picture is laid into a map: its size and what goes into which cell. */
export function placePic(id: string): { w: number; h: number; frames: number; cells: readonly PlaceCell[] } {
  const c = CELLS.get(id);
  if (!c) throw new Error(`no picture of a place called "${id}"`);
  return c;
}
