// Shared ids and planning coordinates, so maps authored in separate files
// agree with each other. Cells use the atlas notation from the design
// document: column letter A-P, row 1-12. One cell is 10 x 9 tiles.

export const CELL = { w: 10, h: 9 };

/** Top-left tile of an atlas cell such as "K20". */
export function cell(name: string): { x: number; y: number } {
  const col = name.charCodeAt(0) - 65;
  const row = Number(name.slice(1)) - 1;
  return { x: col * CELL.w, y: row * CELL.h };
}

/**
 * The regions of the overworld by digit, one character per screen: 16 columns
 * (A to P) by 12 rows, '.' where there is no screen. The screens themselves
 * are listed in content-src/world/atlas.json.
 */
export const REGION_GRID = [
  '...66666665...8.',
  '...6666665555.88',
  '..22666665555588',
  '.222226655555588',
  '2222223333555788',
  '2222233333447777',
  '.222233344444777',
  '8888333344447777',
  '8888333144447777',
  '8888111111117777',
  '.8881111111.7777',
  '....111111..77..',
] as const;

export const DUNGEON_SITES = [
  { id: 'd01', name: 'Overgrown Sanctuary', cell: 'E4', tier: 1 },
  { id: 'd02', name: 'Sunken Palace', cell: 'J8', tier: 1 },
  { id: 'd03', name: 'Forgotten Mines', cell: 'M4', tier: 2 },
  { id: 'd04', name: 'Whispering Tower', cell: 'H1', tier: 2 },
  { id: 'd05', name: 'Buried Citadel', cell: 'P6', tier: 3 },
  { id: 'd06', name: 'Hollow Crypt', cell: 'D10', tier: 3 },
  { id: 'd07', name: 'Shattered Fortress', cell: 'P10', tier: 4 },
  { id: 'd08', name: 'Fractured Temple', cell: 'P4', tier: 4 },
] as const;

/**
 * Settlements and the interiors behind their doors. Interior map id =
 * `<prefix>_<place>`; the overworld door leads to (<mapId>, 'door') and the
 * interior's exit leads back to ('overworld', 'out_<mapId>').
 */
export const SETTLEMENTS = [
  { id: 'willowbrook', name: 'Willowbrook', cell: 'H9', prefix: 'wb', style: 'wood', places: ['home', 'elder', 'store', 'tackle', 'boatshop', 'house1'] },
  { id: 'leafhollow', name: 'Leafhollow', cell: 'E6', prefix: 'lh', style: 'leaf', places: ['elder', 'shop', 'house1'] },
  { id: 'stillwater', name: 'Stillwater', cell: 'K7', prefix: 'sw', style: 'stone', places: ['inn', 'shop', 'house1'] },
  { id: 'stonehaven', name: 'Stonehaven', cell: 'L4', prefix: 'sh', style: 'stone', places: ['forge', 'shop', 'hall'] },
  { id: 'frostwick', name: 'Frostwick', cell: 'H3', prefix: 'fw', style: 'log', places: ['inn', 'shop', 'house1'] },
  { id: 'sunwell', name: 'Sunwell', cell: 'O7', prefix: 'su', style: 'sand', places: ['market', 'sage', 'house1'] },
  { id: 'reedbank', name: 'Reedbank', cell: 'B9', prefix: 'rb', style: 'reed', places: ['elder', 'shop', 'house1'] },
  { id: 'emberstead', name: 'Emberstead', cell: 'N10', prefix: 'em', style: 'ember', places: ['forge', 'shop', 'house1'] },
] as const;

/** Every interior map id, e.g. "wb_home". */
export const INTERIOR_IDS: string[] = SETTLEMENTS.flatMap((s) => s.places.map((p) => `${s.prefix}_${p}`));

/** Waystone entity ids (flag `ws.<id>`, arrival spawn `at_<id>`). */
export const WAYSTONES = [
  { id: 'willowbrook', name: 'Willowbrook', cell: 'H9' },
  { id: 'fishermans_crossing', name: "Fisherman's Crossing", cell: 'I9' },
  { id: 'leafhollow', name: 'Leafhollow', cell: 'E6' },
  { id: 'elderwood', name: 'Elderwood', cell: 'D4' },
  { id: 'stillwater', name: 'Stillwater', cell: 'K7' },
  { id: 'ancient_crossroads', name: 'Ancient Crossroads', cell: 'H6' },
  { id: 'stonehaven', name: 'Stonehaven', cell: 'L4' },
  { id: 'summit_pass', name: 'Summit Pass', cell: 'K2' },
  { id: 'frostwick', name: 'Frostwick', cell: 'H3' },
  { id: 'sunwell', name: 'Sunwell', cell: 'O7' },
  { id: 'sandstone_pass', name: 'Sandstone Pass', cell: 'L5' },
  { id: 'reedbank', name: 'Reedbank', cell: 'B9' },
  { id: 'forgotten_causeway', name: 'Forgotten Causeway', cell: 'B8' },
  { id: 'emberstead', name: 'Emberstead', cell: 'N10' },
  { id: 'ashen_crossing', name: 'Ashen Crossing', cell: 'N8' },
  { id: 'veils_edge', name: "Veil's Edge", cell: 'O3' },
] as const;

/** Optional caves: map ids cave_01..cave_12, entrances placed on the overworld. */
export const CAVE_IDS: string[] = Array.from({ length: 12 }, (_, i) => `cave_${String(i + 1).padStart(2, '0')}`);

/**
 * Stage marks the overworld must provide as `spawn` entities (ids below).
 * They sit at the secluded fishing spot east of Willowbrook (screen J10),
 * on open ground with at least 3 clear tiles around `intro_portal`.
 */
export const STAGE_MARKS = ['start', 'intro_fish', 'intro_portal', 'intro_oswin', 'intro_vaelkor', 'from_veil'] as const;

/** The final region. Entered from the breach beside `intro_portal`. */
export const VEIL = { map: 'veil', spawn: 'entrance', citadel: 'veil_citadel' } as const;
