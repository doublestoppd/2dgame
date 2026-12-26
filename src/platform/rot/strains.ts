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
export type Touch = '' | 'moss' | 'rime' | 'glass' | 'bloat' | 'dry' | 'split' | 'slime';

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
  /** Colours of a leaf by its light, dark to light. */
  leaf: readonly [string, string, string, string, string, string];
  /** What comes up where it has died: rows of pixels in `green`. */
  after: readonly string[];
  green: readonly [string, string];
}

const LEAF = ['#1b1022', '#2c1c36', '#472f50', '#5d3f63', '#7b5878', '#9a7892'] as const;
const PLAIN: Strain = {
  touch: '', sprigs: [], own: ['#b06cc0', '#4d2766'], sprig: 0.3, knots: 0, thick: 1, nests: 1, eyes: 0.4, soil: [112, 158], haze: 1,
  mote: ['#a05c92', '#5b3164'], drift: 1, leaf: LEAF, after: ['.g.', 'gGg', '.g.'], green: ['#a8d86a', '#5a9a4a'],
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
    touch: 'slime', own: ['#8fb4d8', '#3d4f86'], sprig: 0.42, knots: 0.12, eyes: 0.5, soil: [96, 140], mote: ['#8f7cc0', '#3f3f7a'],
    sprigs: [['k.k.k', 'k1k1k', 'kakak', '.kbk.'], ['.kkk.', 'k1a1k', 'kbgbk', '.kkk.'], ['..k..', '.k1k.', '.kak.', 'kabk.', '.kk..']],
    after: ['.g.', 'g.g', '.g.'], green: ['#dff4f4', '#7cc4d8'],
  }),
  // d03, the mine: it has grown crystals of its own
  make({
    touch: 'glass', own: ['#e6a8e0', '#8a3f92'], sprig: 0.46, eyes: 0.3, soil: [92, 132], mote: ['#c98bb0', '#5b3164'], drift: 0.6,
    sprigs: [['..k..', '.k1k.', '.k1ak', 'k1a2k', 'ka2bk'], ['.k...', 'k1kk.', 'k1k1k', 'kak2k', 'kb2bk'], ['.k.', 'k1k', 'k2k']],
    after: ['g..', '.G.', '..g'], green: ['#e8dcc0', '#a89070'],
  }),
  // d04, the tower in the snow: frozen stiff, rime on top and icicles under it
  make({
    touch: 'rime', own: ['#e6f0fa', '#a9b6da'], sprig: 0.44, thick: 0.92, eyes: 0.45, soil: [88, 128], mote: ['#cfd8f0', '#8a86b8'], drift: -0.6,
    sprigs: [['..1..', '.1.1.', '1.1.1', '.k1k.'], ['.1.', '121', 'k2k', '.k.'], ['.k1k.', 'k121k', 'k2a2k', '.kkk.']],
    leaf: ['#1b1022', '#30243f', '#55466c', '#7a6a92', '#a99bc0', '#dcdcf0'], after: ['g.g', '.G.', 'g.g'], green: ['#ffffff', '#cfe4f4'],
  }),
  // d05, under the sand: husks, split and dusty
  make({
    touch: 'dry', own: ['#d8b088', '#8a5a5c'], sprig: 0.36, thick: 0.94, nests: 0.9, soil: [92, 130], haze: 0.7, mote: ['#c09a90', '#7a4a6a'],
    sprigs: [['k...k', '1k.k1', 'k2k2k', '.kbk.'], ['.k.k.', 'k1k1k', 'k2b2k', '.kkk.'], ['..k', '.k1', 'k2k']],
    after: ['...', 'gGg', '...'], green: ['#f0d898', '#d0a860'],
  }),
  // d06, the marsh and its dead: swollen, full of something
  make({
    touch: 'bloat', own: ['#c0c898', '#6a7452'], sprig: 0.4, knots: 0.34, thick: 1.05, nests: 1.35, eyes: 0.5, soil: [84, 118], haze: 1.3, mote: ['#a8a078', '#5b3164'],
    sprigs: [['.kkk.', 'k1sak', 'ksabk', 'kabbk', '.kkk.'], ['.kk.', 'k1ak', 'kabk', '.kk.'], ['.kk...', 'k1akk.', 'kabk1k', '.kkabk', '...kk.']],
  }),
  // d07, the fortress on the volcano: a crust like cooled glass, cracked, dull light in the cracks
  make({
    touch: 'glass', own: ['#f0a0b8', '#8e2f70'], sprig: 0.34, thick: 1.05, eyes: 0.4, soil: [70, 104], haze: 0.8, mote: ['#d86a9a', '#6a2a5a'],
    sprigs: [['..k..', '.kak.', 'kagbk', 'kbgbk'], ['kk..k', 'k1kkk', 'kbagk', '.kkk.'], ['.k.', 'kgk', 'kdk']],
    leaf: ['#140c18', '#231528', '#3a2340', '#523454', '#744a6c', '#a06a8c'], after: ['...', '.G.', 'g.g'], green: ['#d8c8c0', '#8a7a80'],
  }),
  // d08, the broken temple: it no longer hangs together, every arm is a little beside itself
  make({
    touch: 'split', own: ['#d8b8f8', '#7a5ab8'], sprig: 0.34, thick: 0.9, nests: 0.8, eyes: 0.7, soil: [84, 124], haze: 0.8, mote: ['#b88ad8', '#5a3a86'],
    sprigs: [['..k..', '.k1k.', 'k121k', '.k2k.', '..k..'], ['k..', '1k.', 'k2k', '.k1', '..k'], ['.k.', 'k1k', '.k.']],
    after: ['g.g', '...', 'g.g'], green: ['#e8dcf8', '#a890d0'],
  }),
];
export const strainOf = (who: number): Strain => STRAINS[who] ?? PLAIN;
