// The interface's single source of truth: colours, metrics and the few
// shapes every menu, the HUD and the dialogue box are built from. Everything
// is drawn through the three Draw calls (rect / sprite / text), in the
// 160x144 game space; halves of a game pixel land on the hi-res UI grid.

import { VIEW_H, VIEW_W } from '../core/config';
import { measureText, UI_LINE, type TextOpts } from '../platform/pixelFont';
import type { Draw } from './types';

export const THEME = {
  // surfaces
  ink: '#0d0c14',
  panel: '#1a192a',
  plate: '#25233b',
  sel: '#373360',
  line: '#3b3858',
  // trim
  trim: '#c9a253',
  trimDim: '#6f5f3a',
  // text
  text: '#efe8d6',
  dim: '#a5a0bb',
  faint: '#6b6786',
  white: '#ffffff',
  // accents
  gold: '#f4c95d',
  teal: '#62d2c3',
  tealDim: '#2a6a6e',
  ok: '#a8dd7b',
  bad: '#ff6b6b',
  blue: '#9fd3e6',
  violet: '#c9a2ff',
  /** Nothing is drawn closer than this to the edge of the screen (the page rounds the corners). */
  margin: 2,
  /** Least height of anything that can be tapped, in game pixels. */
  row: 14,
  /** Header strip of a menu panel. */
  header: 16,
} as const;

const T = THEME;

/** A filled box with its four corner pixels cut off. */
export function plate(d: Draw, x: number, y: number, w: number, h: number, color: string, alpha?: number): void {
  d.rect(x + 1, y, w - 2, h, color, alpha);
  d.rect(x, y + 1, 1, h - 2, color, alpha);
  d.rect(x + w - 1, y + 1, 1, h - 2, color, alpha);
}

/** The standard framed panel: ink edge, body, and a fine brass line just inside. */
export function panel(d: Draw, x: number, y: number, w: number, h: number, fill: string = T.panel): void {
  plate(d, x, y, w, h, T.ink);
  plate(d, x + 1, y + 1, w - 2, h - 2, fill);
  d.rect(x + 3, y + 2, w - 6, 0.5, T.trim);
  d.rect(x + 2, y + 3, 0.5, h - 6, T.trim);
  d.rect(x + 3, y + h - 2.5, w - 6, 0.5, T.trimDim);
  d.rect(x + w - 2.5, y + 3, 0.5, h - 6, T.trimDim);
  for (const [cx, cy] of [[x + 2.5, y + 2.5], [x + w - 3, y + 2.5], [x + 2.5, y + h - 3], [x + w - 3, y + h - 3]] as const) d.rect(cx, cy, 0.5, 0.5, T.trim);
}

/** A small inset well (icon slots, sliders, key caps). */
export function well(d: Draw, x: number, y: number, w: number, h: number, on = false): void {
  plate(d, x, y, w, h, on ? T.teal : T.ink);
  plate(d, x + 0.5, y + 0.5, w - 1, h - 1, on ? T.sel : T.plate);
}

// ---------------------------------------------------------------- icons
// 16x16 bitmaps on the hi-res grid (8x8 game pixels): '#' main colour, '+' second colour.
const ICONS: Record<string, string[]> = {
  menu: ['', '', '', '..##.#########', '..##.#########', '', '', '..##.#########', '..##.#########', '', '', '..##.#########', '..##.#########'],
  bag: ['', '.....######', '....##....##', '....#......#', '..############', '.#++++++++++++#', '.#++++####++++#', '.#++++#..#++++#', '.#++++####++++#', '.#++++++++++++#', '.#++++++++++++#', '.#++++++++++++#', '.#++++++++++++#', '..############'],
  ring: ['', '......++++', '.....++++++', '......++++', '.....######', '....##....##', '...##......##', '...#........#', '...#........#', '...#........#', '...##......##', '....##....##', '.....######'],
  scroll: ['', '..###########', '.#+.........#', '.#+.........##', '..#.+++++++.#.#', '..#.........###', '..#.+++++...#', '..#.........#', '..#.+++++++.#', '..#.........#', '..#.++++....#', '.##.........#', '#.#.........#', '#..##########', '.###########'],
  map: ['', '.####....####', '.#..######..###', '.#....#.......#', '.#.+..#..+.+..#', '.#..+.#...+...#', '.#...+#..+.+..#', '.#....+.......#', '.#....#+.+....#', '.#....#..+....#', '.#....#.......#', '.###..#.....###', '...######.###', '........###'],
  sliders: ['', '', '....++', '.##.++.########', '....++', '', '..........++', '.########.++.##', '..........++', '', '......++', '.####.++.######', '......++'],
  pad: ['', '', '', '..############', '.#............#', '#...#.......+..#', '#..###....+...+#', '#...#.......+..#', '#..............#', '#...########...#', '.#.#........#.#', '..#..........#'],
  bug: ['', '.....#....#', '......#..#', '.......##', '.....######', '....#++++++#', '.##.#++++++#.##', '...##++++++##', '.####++++++####', '...##++++++##', '.##.#++++++#.##', '....#++++++#', '.....######'],
  eye: ['', '', '', '', '.....######', '...##......##', '..#....++....#', '.#....+##+....#', '#.....+##+.....#', '.#....+##+....#', '..#....++....#', '...##......##', '.....######'],
  play: ['', '', '....##', '....####', '....######', '....########', '....##########', '....##########', '....########', '....######', '....####', '....##'],
  exit: ['', '.########', '.#......#', '.#......#...#', '.#......#...##', '.#....#######+#', '.#....#++++++++#', '.#....#######+#', '.#......#...##', '.#......#...#', '.#......#', '.########'],
  close: ['', '', '', '...##......##', '....##....##', '.....##..##', '......####', '.......##', '......####', '.....##..##', '....##....##', '...##......##'],
  back: ['', '', '', '......##', '.....##', '....##', '...###########', '...###########', '....##', '.....##', '......##'],
  check: ['', '', '', '............##', '...........##', '..........##', '..##.....##', '...##...##', '....##.##', '.....###', '......#'],
  stone: ['', '......####', '.....#++++#', '....#++##++#', '....#+#++#+#', '....#+#++#+#', '....#++##++#', '....#++++++#', '....#++++++#', '....#++++++#', '...##++++++##', '..############', '.##############'],
  pin: ['', '.....######', '....##++++##', '....#++++++#', '....#++++++#', '....##++++##', '.....######', '......####', '.......##', '.......##', '.......##', '.......##'],
  skull: ['', '....########', '...#++++++++#', '..#++++++++++#', '..#+##++++##+#', '..#+##++++##+#', '..#++++##++++#', '...#++++++++#', '....#+#++#+#', '....#+#++#+#', '.....######'],
  key: ['', '', '..####', '.#++++#', '.#+..+#########', '.#+..+#++++++++#', '.#++++####+#+##', '..####....#.#'],
  clock: ['', '....########', '...#++++++++#', '..#++++#+++++#', '..#++++#+++++#', '..#++++#+++++#', '..#++++####++#', '..#++++++++++#', '..#++++++++++#', '...#++++++++#', '....########'],
  star: ['', '.......##', '.......##', '......####', '.##############', '..############', '...##########', '....########', '....########', '...####..####', '...##......##', '..##........##'],
  fish: ['', '', '', '.....#####....#', '...##+++++##.##', '..#+++++++++###', '.#+#++++++++++#', '..#+++++++++###', '...##+++++##.##', '.....#####....#'],
  music: ['', '......#########', '......#+++++++#', '......#########', '......#.......#', '......#.......#', '......#.......#', '......#.......#', '...####....####', '..#++##...#++##', '..#++##...#++##', '...###.....###'],
  sound: ['', '', '.......##', '......#+#...#', '.....#++#....#', '.####+++#.#..#', '.#++++++#..#.#', '.#++++++#..#.#', '.####+++#.#..#', '.....#++#....#', '......#+#...#', '.......##'],
  flash: ['', '.........###', '........###', '.......###', '......###', '.....########', '.........###', '........###', '.......###', '......###', '.....##', '....#'],
  save: ['', '.############', '.#+#......#+##', '.#+#......#++#', '.#+#......#++#', '.#+########++#', '.#+++++++++++#', '.#++#######++#', '.#++#.....#++#', '.#++#.....#++#', '.#++#.....#++#', '.#############'],
  up: ['......##', '.....####', '....######', '...########'],
  down: ['...########', '....######', '.....####', '......##'],
  heart: ['', '', '..###...###', '.#+++#.#+++#', '#+++++#+++++#', '#+++++++++++#', '#+++++++++++#', '.#+++++++++#', '..#+++++++#', '...#+++++#', '....#+++#', '.....#+#', '......#'],
};

export type IconId = keyof typeof ICONS;

/** Draw a 16x16 hi-res icon (8x8 game pixels) with its top-left at (x, y). */
export function icon(d: Draw, id: string, x: number, y: number, color: string, second: string = color): void {
  const rows = ICONS[id];
  if (!rows) return;
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r]!;
    for (let i = 0; i < row.length; i++) {
      const ch = row[i]!;
      if (ch === '.') continue;
      let n = 1;
      while (row[i + n] === ch) n++;
      d.rect(x + i / 2, y + r / 2, n / 2, 0.5, ch === '#' ? color : second);
      i += n - 1;
    }
  }
}

/** Text helpers shared by the menus and the HUD. */
export const centerText = (d: Draw, t: string, cx: number, y: number, color: string, opts?: TextOpts): void => d.text(t, cx, y, color, { ...opts, align: 'center' });
export const rightText = (d: Draw, t: string, x: number, y: number, color: string, opts?: TextOpts): void => d.text(t, x, y, color, { ...opts, align: 'right' });

// ------------------------------------------------------------- dialogue
/** Lines per page of dialogue. */
export const DIALOG_LINES = 3;
const DLG_X = T.margin + 1;
const DLG_W = VIEW_W - DLG_X * 2;
const DLG_PAD = 6;
const PORTRAIT = 22;
/** Tells a keyboard or gamepad player that a question can be left (the Dodge button goes back everywhere). */
export const BACK_HINT = 'Dodge: back';
/** How far the name plate stands above the dialogue box. */
export const NAME_PLATE_RISE = 8;

/** Room for one line of dialogue text, in game pixels. A named speaker gets a portrait slot. */
export function dialogTextWidth(named: boolean): number {
  return DLG_W - DLG_PAD * 2 - (named ? PORTRAIT + 3 : 0);
}

export interface DialogLayout {
  box: { x: number; y: number; w: number; h: number };
  /** Top-left of the portrait slot (named speakers only). */
  portrait: { x: number; y: number; size: number } | null;
  textX: number;
  textY: number;
  /** One tappable row per choice. */
  options: { x: number; y: number; w: number; h: number }[];
  /** Frame around the choices. */
  optionsBox: { x: number; y: number; w: number; h: number } | null;
}

/** Where the dialogue box, its portrait, its text and its choices sit: at the foot of the picture, or at the head of it (see dialogOnTop). */
export function dialogLayout(named: boolean, lines: number, options: number, card = false, top = false, small = false): DialogLayout {
  if (small && options > 0) {
    // One short question and its answers in one small box, as far from the middle of the picture as it goes.
    const w = 96;
    const h = UI_LINE + 8 + options * T.row;
    const at = { x: (VIEW_W - w) / 2, y: top ? T.margin : VIEW_H - T.margin - h, w, h };
    return {
      box: at, portrait: null, textX: at.x + 7, textY: at.y + 5.5, optionsBox: null,
      options: Array.from({ length: options }, (_, i) => ({ x: at.x + 2, y: at.y + UI_LINE + 6 + i * T.row, w: w - 4, h: T.row })),
    };
  }
  const h = options > 0 ? Math.max(1, Math.min(2, lines)) * UI_LINE + 9 : DIALOG_LINES * UI_LINE + 10;
  const y = card ? 84 : top ? T.margin + NAME_PLATE_RISE : VIEW_H - T.margin - h;
  const box = { x: DLG_X, y, w: DLG_W, h: card ? VIEW_H - T.margin - y : h };
  const portrait = named && options === 0 && !card ? { x: DLG_X + 4, y: y + Math.floor((h - PORTRAIT) / 2), size: PORTRAIT } : null;
  const textX = DLG_X + DLG_PAD + (portrait ? PORTRAIT + 3 : 0);
  const rows: DialogLayout['options'] = [];
  let optionsBox: DialogLayout['optionsBox'] = null;
  if (options > 0) {
    const w = 112;
    const oh = options * T.row + 4;
    // A name plate straddles the top edge of the box: the choices then sit above it.
    optionsBox = { x: VIEW_W - T.margin - 1 - w, y: top ? y + h + 1 : y - 1 - (named ? NAME_PLATE_RISE : 0) - oh, w, h: oh };
    for (let i = 0; i < options; i++) rows.push({ x: optionsBox.x + 2, y: optionsBox.y + 2 + i * T.row, w: w - 4, h: T.row });
  }
  return { box, portrait, textX, textY: y + (card ? 26 : 5.5), options: rows, optionsBox };
}

/**
 * Does the box go at the head of the picture? Only when it hides fewer of the people talking there than at the foot.
 * `people`: where they stand in the picture, feet and all.
 */
export function dialogOnTop(people: readonly Box[]): boolean {
  const hides = (b: Box): number => people.filter((p) => p.y + p.h > b.y + 2 && p.y + 2 < b.y + b.h).length;
  const foot = dialogLayout(true, DIALOG_LINES, 0).box;
  return hides(foot) > hides(dialogLayout(true, DIALOG_LINES, 0, false, true).box);
}

/** Strip for BACK_HINT: just past the right end of the choices, level with nothing that can be tapped. */
export function backHintBox(options: { x: number; y: number; w: number; h: number }, top = false): { x: number; y: number; w: number; h: number } {
  const w = measureText(BACK_HINT) + 8;
  return { x: options.x + options.w - w, y: top ? options.y + options.h + 1 : options.y - 11, w, h: 10 };
}

/** The text itself when it fits `maxWidth` (game pixels), otherwise cut short with an ellipsis. */
export function fitText(text: string, maxWidth: number, opts?: TextOpts): string {
  if (measureText(text, opts) <= maxWidth) return text;
  let t = text;
  while (t.length > 1 && measureText(`${t}\u2026`, opts) > maxWidth) t = t.slice(0, -1);
  return `${t.trimEnd()}\u2026`;
}

/** Items with a picture of their own in the art module (`icon:item_<id>`). */
export const ITEM_ART: ReadonlySet<string> = new Set([
  'cork_vest', 'warm_pie', 'smoked_fish', 'ironwood', 'heartseed', 'letter_brakka', 'invite', 'starmetal', 'stove_plate',
  'oswin_letter', 'reed_filter', 'frostcap', 'soul_lantern', 'glacier_shard', 'bait',
  'guard_coat', 'iron_hoops', 'soup_jar', 'oilskin_lantern', 'winter_jar', 'reeds', 'tonic_gold',
  'spyglass', 'acorn_whistle', 'cork_float', 'seal_boots', 'owl_feather', 'weathervane', 'oak_heart', 'farm_quilt', 'miner_helmet', 'glow_jar',
]);

/** The sprite an item is shown with: its own picture, the red tonic bottle for anything else that heals, or the parcel. */
export function itemIcon(id: string, heal = false): string {
  return ITEM_ART.has(id) ? `icon:item_${id}` : heal ? 'icon:heal' : 'icon:item';
}

export interface Box { x: number; y: number; w: number; h: number }
export interface MapName { x: number; y: number; t: string }

/**
 * Where the place names of the zoomed world map go. Each name is centred
 * under its marker at (x, y), kept inside `area`; if it would touch a name
 * already placed or one of the `avoid` boxes (the cursor, the caption), it is
 * tried above the marker instead, and left out if that collides too.
 */
export function placeMapNames(names: readonly MapName[], area: Box, avoid: readonly Box[], width: (t: string) => number): (Box & { t: string })[] {
  const out: (Box & { t: string })[] = [];
  const hits = (a: Box, b: Box): boolean => a.x < b.x + b.w + 1 && b.x < a.x + a.w + 1 && a.y < b.y + b.h + 1 && b.y < a.y + a.h + 1;
  const h = 6;
  for (const n of names) {
    const w = width(n.t);
    const x = Math.max(area.x + 1, Math.min(area.x + area.w - w - 1, n.x - w / 2));
    for (const y of [n.y + 3, n.y - 4 - h]) {
      const box = { x, y, w, h, t: n.t };
      if (y < area.y + 1 || y + h > area.y + area.h - 1) continue;
      if (avoid.some((b) => hits(box, b)) || out.some((b) => hits(box, b))) continue;
      out.push(box);
      break;
    }
  }
  return out;
}
