// Shared ids and planning coordinates, so maps authored in separate files
// agree with each other. Cells use the atlas notation from the design
// document: column letter A-X, row 1-24. One cell is 10 x 9 tiles.

export const CELL = { w: 10, h: 9 };

/** Top-left tile of an atlas cell such as "K20". */
export function cell(name: string): { x: number; y: number } {
  const col = name.charCodeAt(0) - 65;
  const row = Number(name.slice(1)) - 1;
  return { x: col * CELL.w, y: row * CELL.h };
}

/** The design's 24 x 24 region grid (row 1 first). */
export const REGION_GRID = [
  '~~~~~~~~~~~~~~~~~~~~~~~~',
  '~~~~~~~NNNNNNNN~~~~~~~~~',
  '~~~~~NNNNNNNNNNHHHH~~~~~',
  '~~~~NNNNNNNNNNHHHHHHXX~~',
  '~~~FFNNNNNNNNNHHHHHHXXX~',
  '~~FFFFNNNNNNNHHHHHHHXXX~',
  '~~FFFFFFNNNNNHHHHHHHXXX~',
  '~FFFFFFFFNNNPPHHHHHHXXX~',
  '~FFFFFFFFFPPPPPHHHHHXXX~',
  '~FFFFFFFFPPPPPPPHHHHDDD~',
  '~FFFFFFFFPPPPPPPDDDDDDD~',
  '~FFFFFFFPPPPPLLLDDDDDDD~',
  '~FFFFFFPPPPPLLLLDDDDDDD~',
  '~MMMMFFPPPPPLLLLLDDDDDD~',
  '~MMMMMMPPPPLLLLLLDDDDDD~',
  '~MMMMMMSSSSLLLLLLDDDDVV~',
  '~MMMMMMSSSSSLLLLLDDDVVV~',
  '~MMMMMMSSSSSSLLLLVVVVVV~',
  '~~MMMMMSSSSSSSLLVVVVVVV~',
  '~~MMMMMSSSSSSSSVVVVVVV~~',
  '~~~MMMSSSSSSSSSSVVVVVV~~',
  '~~~~SSSSSSSSSSSSVVVVV~~~',
  '~~~~~~SSSSSSSSSSVVV~~~~~',
  '~~~~~~~~~~~~~~~~~~~~~~~~',
] as const;

export const DUNGEON_SITES = [
  { id: 'd01', name: 'Overgrown Sanctuary', cell: 'G9', tier: 1 },
  { id: 'd02', name: 'Sunken Palace', cell: 'O15', tier: 1 },
  { id: 'd03', name: 'Forgotten Mines', cell: 'R6', tier: 2 },
  { id: 'd04', name: 'Whispering Tower', cell: 'K4', tier: 2 },
  { id: 'd05', name: 'Buried Citadel', cell: 'U12', tier: 3 },
  { id: 'd06', name: 'Hollow Crypt', cell: 'E18', tier: 3 },
  { id: 'd07', name: 'Shattered Fortress', cell: 'U21', tier: 4 },
  { id: 'd08', name: 'Fractured Temple', cell: 'V7', tier: 4 },
] as const;

/**
 * Settlements and the interiors behind their doors. Interior map id =
 * `<prefix>_<place>`; the overworld door leads to (<mapId>, 'door') and the
 * interior's exit leads back to ('overworld', 'out_<mapId>').
 */
export const SETTLEMENTS = [
  { id: 'willowbrook', name: 'Willowbrook', cell: 'K20', prefix: 'wb', style: 'wood', places: ['home', 'elder', 'store', 'tackle', 'boatshop', 'house1'] },
  { id: 'leafhollow', name: 'Leafhollow', cell: 'F10', prefix: 'lh', style: 'leaf', places: ['elder', 'shop', 'house1'] },
  { id: 'stillwater', name: 'Stillwater', cell: 'Q14', prefix: 'sw', style: 'stone', places: ['inn', 'shop', 'house1'] },
  { id: 'stonehaven', name: 'Stonehaven', cell: 'P7', prefix: 'sh', style: 'stone', places: ['forge', 'shop', 'hall'] },
  { id: 'frostwick', name: 'Frostwick', cell: 'J6', prefix: 'fw', style: 'log', places: ['inn', 'shop', 'house1'] },
  { id: 'sunwell', name: 'Sunwell', cell: 'T13', prefix: 'su', style: 'sand', places: ['market', 'sage', 'house1'] },
  { id: 'reedbank', name: 'Reedbank', cell: 'D17', prefix: 'rb', style: 'reed', places: ['elder', 'shop', 'house1'] },
  { id: 'emberstead', name: 'Emberstead', cell: 'R20', prefix: 'em', style: 'ember', places: ['forge', 'shop', 'house1'] },
] as const;

/** Every interior map id, e.g. "wb_home". */
export const INTERIOR_IDS: string[] = SETTLEMENTS.flatMap((s) => s.places.map((p) => `${s.prefix}_${p}`));

/** Waystone entity ids (flag `ws.<id>`, arrival spawn `at_<id>`). */
export const WAYSTONES = [
  { id: 'willowbrook', name: 'Willowbrook', cell: 'K20' },
  { id: 'fishermans_crossing', name: "Fisherman's Crossing", cell: 'M18' },
  { id: 'leafhollow', name: 'Leafhollow', cell: 'F10' },
  { id: 'elderwood', name: 'Elderwood', cell: 'E7' },
  { id: 'stillwater', name: 'Stillwater', cell: 'Q14' },
  { id: 'ancient_crossroads', name: 'Ancient Crossroads', cell: 'L11' },
  { id: 'stonehaven', name: 'Stonehaven', cell: 'P7' },
  { id: 'summit_pass', name: 'Summit Pass', cell: 'Q4' },
  { id: 'frostwick', name: 'Frostwick', cell: 'J6' },
  { id: 'sunwell', name: 'Sunwell', cell: 'T13' },
  { id: 'sandstone_pass', name: 'Sandstone Pass', cell: 'R10' },
  { id: 'reedbank', name: 'Reedbank', cell: 'D17' },
  { id: 'forgotten_causeway', name: 'Forgotten Causeway', cell: 'C14' },
  { id: 'emberstead', name: 'Emberstead', cell: 'R20' },
  { id: 'ashen_crossing', name: 'Ashen Crossing', cell: 'T17' },
  { id: 'veils_edge', name: "Veil's Edge", cell: 'U6' },
] as const;

/** Optional caves: map ids cave_01..cave_12, entrances placed on the overworld. */
export const CAVE_IDS: string[] = Array.from({ length: 12 }, (_, i) => `cave_${String(i + 1).padStart(2, '0')}`);

/**
 * Stage marks the overworld must provide as `spawn` entities (ids below).
 * They sit at the secluded fishing spot east of Willowbrook (cell L20/M20),
 * on open ground with at least 3 clear tiles around `intro_portal`.
 */
export const STAGE_MARKS = ['start', 'intro_fish', 'intro_portal', 'intro_oswin', 'intro_vaelkor', 'from_veil'] as const;

/** The final region. Entered from the breach beside `intro_portal`. */
export const VEIL = { map: 'veil', spawn: 'entrance', citadel: 'veil_citadel' } as const;
