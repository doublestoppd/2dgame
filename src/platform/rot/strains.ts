// What each dungeon makes of the sickness. The colours, the arms, the eyes and
// the way it moves are the same everywhere; a strain only adds the last touch
// of its place. TO MAKE A DUNGEON'S OWN VERSION change its entry in STRAINS
// (every field is optional) and look at it with scripts/rotshots.mjs.

/** One set of colours, everywhere. */
export const INK = {
  rim: '#170b20', deep: '#2f1740', body: '#4d2766', back: '#7a3f92', shine: '#b06cc0',
  /** Veins in the floor. */
  vein: '#4a1f5e', vein2: '#6c2f80',
  /** Light in it: only in seams, eyes and the beat. */
  ember: '#7d2a86', glow: '#b8389f', spark: '#de64c0', bone: '#e3c4cf', boneDark: '#a47c98',
  /** Dead and dry. */
  dry: ['#cdbeb2', '#a89692', '#7a6870', '#564654'],
} as const;

/** What happens to an arm's skin. */
export type Touch = '' | 'moss' | 'rime' | 'glass' | 'bloat' | 'crust' | 'dry' | 'split' | 'slime' | 'ore';

export interface Strain {
  touch: Touch;
  /** Small things that grow on the arms: rows of pixels (k rim, d deep, b body, a back, s shine, e/g/p light, 1 and 2 the place's own two colours). The last row stands on the arm. */
  sprigs: readonly (readonly string[])[];
  /** The place's own two colours, light and dark. */
  own: readonly [string, string];
  /** How many of the places where a sprig fits have one, 0 to 1. */
  sprig: number;
  /** Share of the arm that swells into knots. */
  knots: number;
  /** Arms as thick as this (1 = as usual). */
  thick: number;
  /** How far an arm strays from its straight way, in pixels (0 = as usual). */
  wander: number;
  /** Pods and eyes: how many (1 = as usual), and how many of them are eyes. */
  nests: number;
  eyes: number;
  /** Strength of the bruise on the ground: [thin tone, thick tone], 0 to 255. (Dark ground needs less.) */
  soil: readonly [number, number];
  /** Low haze: 0 none, 1 as usual. */
  haze: number;
  /** Motes: colour, and how they go (1 up, -1 down). */
  mote: readonly [string, string];
  drift: number;
  /** Below ground: how much it winds on an open floor (0 = as straight as chance lets it). */
  wind: number;
  /** How many arms climb the front of the dungeon round its door (1 = as usual). */
  grip: number;
  /** Colours of a leaf by its light, dark to light. */
  leaf: readonly [string, string, string, string, string, string];
  /** The thinnest a thread on the open floor may be, in pixels from its middle (0 = as usual; dark floors need more). */
  least: number;
  /** What comes up where it has died: small plants of that land, rows of pixels (G and g the two greens or petals, d stem, o heart), the last row on the ground. */
  blooms: readonly (readonly string[])[];
  green: readonly [string, string];
  stem: string;
  heart: string;
}

const LEAF = ['#1b1022', '#2c1c36', '#472f50', '#5d3f63', '#7b5878', '#9a7892'] as const;
const PLAIN: Strain = {
  touch: '', sprigs: [], own: ['#b06cc0', '#4d2766'], sprig: 0.3, knots: 0, thick: 1, wander: 0, nests: 1, eyes: 0.4, soil: [112, 158], haze: 1,
  mote: ['#a05c92', '#5b3164'], drift: 1, wind: 0, grip: 1, leaf: LEAF, least: 0,
  blooms: [['.G.', 'GoG', '.G.', '.d.', 'gdg'], ['g...g', '.g.g.', '.gdg.', '..d..'], ['GG.', 'oG.', '.d.', 'gd.']], green: ['#fdf6e8', '#8fd05a'], stem: '#3f8a3e', heart: '#f4c040',
};
const make = (s: Partial<Strain>): Strain => ({ ...PLAIN, ...s });

export const STRAINS: readonly Strain[] = [
  PLAIN,
  // d01, the garden: roots with bark on them, and toadstools with a wet cap, and buds that never open
  make({
    touch: 'moss', own: ['#d59ac8', '#6f5a72'], sprig: 0.5, nests: 1.1, eyes: 0.34,
    sprigs: [
      ['.kkk.', 'ka1sk', 'kbbbk', '.k1k.', '.k2k.'],
      ['..kkkk.', '.ks1abk', 'kabbbbk', '.kk1kk.', '..k2k..', '..k2k..'],
      ['.kk..', 'ksak.', 'kbbkk', '.kdsk', '.kdk.'],
      ['.k.', 'kgk', 'kbk', 'kdk'],
    ],
  }),
  // d02, the lake: slime with a skin of water on it, polyps that open like shells
  make({
    touch: 'slime', own: ['#8fb4d8', '#3d4f86'], sprig: 0.44, knots: 0.12, wander: 6, eyes: 0.5, soil: [96, 140], mote: ['#8f7cc0', '#3f3f7a'],
    sprigs: [
      ['k.k.k.k', '1k1k1k1', 'k1k1k1k', 'kaasabk', '.kbbbk.', '.kbdbk.'],
      ['.kk.....', 'k11k.kk.', 'kggkk11k', '.kakkggk', '.kbk.kbk', '.kbkkbk.', '..kbbk..'],
      ['..kk.', '.k1ak', '.kabk', '.kkk.', 'k1kb.', '.kdk.'],
      ['.k..', 'k1k.', 'kabk', '.kbk'],
    ],
    blooms: [['.G.', 'GoG', '.G.', '.d.', 'gdg'], ['...o', 'g..o', 'g..d', '.g.d', '.gdd'], ['G.G', '.o.', 'G.G', '.d.']], green: ['#e4fbff', '#74d0b0'], stem: '#3f8a68', heart: '#f0c850',
  }),
  // d03, the mine: it has grown crystals of its own
  make({
    touch: 'ore', own: ['#d293c4', '#7f3a86'], sprig: 0.6, wander: 5, eyes: 0.3, soil: [92, 132], mote: ['#c98bb0', '#5b3164'], drift: 0.6,
    sprigs: [
      ['...kk...', '..k1ak..', '..k1ak..', '.kk1bkk.', 'k1k1bk1k', 'k1ab2kak', '.kabdbk.'],
      ['...kk', '..k1k', '.k1ak', '.k1bk', 'k1bk.', 'kab2k'],
      ['.k...', 'k1k..', 'k1kk.', 'ka1ak', 'kb2bk'],
      ['.k.', 'k1k', 'kak', 'k2k'],
    ],
    blooms: [['G.G.G', '.GoG.', 'G.G.G', '..d..', '.gdg.'], ['.g.g.', 'g.d.g', '.gdg.', '..d..'], ['.GG', '.oG', '.d.', 'gdg']], green: ['#fff4dc', '#a4c860'], stem: '#587a34', heart: '#e8b038',
  }),
  // d04, the tower in the snow: frozen stiff, rime on top and icicles under it
  make({
    touch: 'rime', own: ['#e6f0fa', '#a9b6da'], sprig: 0.44, thick: 0.92, eyes: 0.45, soil: [88, 128], mote: ['#cfd8f0', '#8a86b8'], drift: -0.6,
    sprigs: [['..1..', '.1.1.', '1.1.1', '.k1k.'], ['.1.', '121', 'k2k', '.k.'], ['.k1k.', 'k121k', 'k2a2k', '.kkk.']],
    leaf: ['#1b1022', '#30243f', '#55466c', '#7a6a92', '#a99bc0', '#dcdcf0'], blooms: [['G.G', 'GGG', 'oGo', '.d.', 'gdg'], ['.dd.', 'd..G', 'd.GG', 'dg.G', 'd...'], ['g...g', '.g.g.', '.gdg.']], green: ['#ffd84e', '#58b878'], stem: '#2f7a50', heart: '#f09a30',
  }),
  // d05, the citadel under the sand: dead wood, burst open, with thorns and empty seed heads
  make({
    touch: 'dry', own: ['#d8b088', '#8a5a5c'], sprig: 0.36, thick: 0.94, nests: 0.9, soil: [92, 130], haze: 0.7, mote: ['#c09a90', '#7a4a6a'],
    sprigs: [['...k', '..k1', '.k1k', 'k2bk'], ['k..k.', '1k.1k', 'k1k2k', '.k2bk', '..kk.'], ['.k.k.k', 'k1k1k1', 'k22k2k', '.k1gk.', '..kk..', '..k2..'], ['..k', '.k1', 'k2k']],
    blooms: [['G.G.G', '.GoG.', '.ggg.', '.gdg.', '..d..'], ['.G.', 'GoG', '.d.', 'gdg'], ['g...g', 'g.g.g', '.gdg.', '..d..']], green: ['#ffe07a', '#6fae4e'], stem: '#3f7a44', heart: '#f0603a',
  }),
  // d06, the marsh and its dead: swollen, full of something
  make({
    touch: 'bloat', own: ['#c0c898', '#6a7452'], sprig: 0.4, knots: 0, thick: 1, wander: 8, nests: 1.35, eyes: 0.5, soil: [84, 118], haze: 1.3, mote: ['#a8a078', '#5b3164'],
    sprigs: [['.kkk.', 'k1sak', 'ksabk', 'kabbk', '.kkk.'], ['.kk.', 'k1ak', 'kabk', '.kk.'], ['.kk...', 'k1akk.', 'kabk1k', '.kkabk', '...kk.']],
    blooms: [['.G.', 'GoG', '.G.', '.d.', 'gdg'], ['.o..', '.o.g', '.d.g', 'gdg.', '.d..'], ['g...g', '.g.g.', '.gdg.', '..d..']], green: ['#fbf4d0', '#7fd05a'], stem: '#3f7a44', heart: '#d89838',
  }),
  // d07, the fortress on the volcano: a crust like cooled glass, cracked, dull light in the cracks
  make({
    touch: 'crust', own: ['#f0a0b8', '#8e2f70'], sprig: 0.34, thick: 1.1, wander: 5, eyes: 0.4, least: 1.02, soil: [136, 184], haze: 0.8, mote: ['#a8527e', '#5e2850'],
    sprigs: [['..k..', '.kak.', 'kagbk', 'kbgbk'], ['kk..k', 'k1kkk', 'kbagk', '.kkk.'], ['.k.', 'kgk', 'kdk']],
    leaf: ['#140c18', '#231528', '#3a2340', '#523454', '#744a6c', '#a06a8c'], blooms: [['..G..', '.GgG.', 'gGgGg', 'ddgdd'], ['G...G', '.g.g.', '.gdg.', '..d..'], ['.G.', 'GoG', '.g.', 'dgd']], green: ['#d4f47c', '#6cc04a'], stem: '#3f7434', heart: '#fbffc8',
  }),
  // d08, the broken temple: it no longer hangs together either (broken.ts), and splinters of it stay in the air
  make({
    touch: 'split', own: ['#d8b8f8', '#7a5ab8'], sprig: 0.34, thick: 1.12, nests: 0.9, eyes: 0.7, wind: 1, grip: 2.4, soil: [84, 124], haze: 0.8, mote: ['#b88ad8', '#5a3a86'],
    sprigs: [['..k..', '.k1k.', '.k1ak', 'k1abk', 'kabk.', '.kk..', '.....', '.....'], ['..kk', '.k1k', 'k1ak', 'kbk.', '.k..', '....', '....'], ['.k.', 'k1k', 'kbk', '.k.', '...'], ['...k', '..k1', '.k1a', 'k1ab', 'kabk']],
    blooms: [['G.G', '.o.', 'G.G', '.d.', 'gdg'], ['.G.', 'GoG', '.G.', '.d.', '.d.'], ['g...g', '.g.g.', '.gdg.', '..d..']], green: ['#f4f8ff', '#7ce4cc'], stem: '#3f9a90', heart: '#ffe890',
  }),
];
export const strainOf = (who: number): Strain => STRAINS[who] ?? PLAIN;
