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
// A picture that changes has one id for each of its states; they fit the same cells, so that one can be put in the
// place of the other. (Only the sapling grows: its trunk stays on its cell.) `frames` is only for what moves by itself.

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
  // Leafhollow. (The boards lie over the whole picture of a house: same corner as the house.)
  ['bowerboards', '-----/--^--/^^^^^/^^-^^'], ['oakboards', '-----/-----/^^-^^/^^-^^', 4], ['stumpboards', '-----/-----/^^-^^/^^-^^'], ['boardstack', '##'],
  ['sapling_a', '.'], ['sapling_b', '#'], ['sapling_c', '^/#'], ['sapling_d', '^^^/^^^/-#-'], ['winterjars', 'WW/##'], ['winterjars_full', 'WW/##'],
  // Willowbrook, Stillwater
  ['boatplanked', '###/###'], ['boatpainted', '###/###'], ['boatout', '^^^/###', 4], ['pinmap0', 'WW'], ['pinmap1', 'WW'], ['pinmap2', 'WW'], ['pinmap3', 'WW'], ['pinmap4', 'WW'], ['pinmap5', 'WW'], ['pie_cut', '^'], ['basketrow', '###'],
  ['loosebarrel', '#'], ['hoopbarrel', '#'], ['garrowchair', '#'], ['namelantern', '#'], ['namelantern_lit', '#', 2],
  // Stonehaven, Frostwick
  ['billsheet', 'W'], ['billsheet_paid', 'W'], ['soupjars1', 'W'], ['soupjars2', 'W'], ['lefthammer', 'W'], ['ragrope2', '##'], ['ragrope3', '###'],
  ['stove_cracked', 'W/#', 4], ['stove_mended', 'W/#', 4], ['strawbed_a', '##'], ['strawbed_b', '##'], ['netpoles', '^^^/###'], ['fishrack_empty', '^^/##'],
  // Sunwell
  ['townwell_pump', '^^/##', 2], ['townwell_dry', '^^/##'], ['townwell_dug', '^^/##'], ['townwell_reeds', '^^/##'], ['wellpipe', '#', 2], ['wellpipe_end', '#', 2], ['cart_over', '^^^/###'], ['cart_mended', '^^^/###'], ['silkstall', '^^/##'],
  // Reedbank, Emberstead, the far east
  ['sickbed_ill', '#/#'], ['sickbed_up', '#/#'], ['sickbed_made', '#/#'], ['frogjar', '#', 4], ['frogjar_empty', '#'], ['walkrope2', '##'], ['walkrope3', '###'], ['twoshadows_a', 'WWW'], ['twoshadows_b', 'WWW'], ['twoshadows_c', 'WWW'],
  ['swordrack', '^^/##'], ['nailrack', '^^/##'], ['smallcoat', 'WW/--'], ['bothcoats', 'WW/##'], ['sillcandle', '^', 2],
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
