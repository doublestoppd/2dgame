// Tiny original 3x5 pixel font (PLACEHOLDER) so text stays crisp at the
// native 160x144 resolution. Upper case only; unknown characters are blank.
// The hi-res interface face (upper and lower case) is further down.

import { UI_SCALE } from '../core/config';

const GLYPHS: Record<string, string> = {
  A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110',
  E: '111100110100111', F: '111100110100100', G: '011100101101011', H: '101101111101101',
  I: '111010010010111', J: '001001001101010', K: '101101110101101', L: '100100100100111',
  M: '101111111101101', N: '110101101101101', O: '010101101101010', P: '110101110100100',
  Q: '010101101110011', R: '110101110101101', S: '011100010001110', T: '111010010010010',
  U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101',
  Y: '101101010010010', Z: '111001010100111',
  '0': '111101101101111', '1': '010110010010111', '2': '110001010100111', '3': '110001010001110',
  '4': '101101111001001', '5': '111100110001110', '6': '011100111101111', '7': '111001010010010',
  '8': '111101111101111', '9': '111101111001110',
  '.': '000000000000010', ',': '000000000010100', '!': '010010010000010', '?': '110001010000010',
  "'": '010010000000000', '-': '000000111000000', ':': '000010000010000', '/': '001001010100100',
  '(': '001010010010001', ')': '100010010010100', '>': '100010001010100', '+': '000010111010000',
  // Not used by shipped text today; here so that edited content never shows holes.
  '"': '101101000000000', ';': '000010000010100', '<': '001010100010001', '=': '000111000111000',
  '[': '011010010010011', ']': '110010010010110', '_': '000000000000111', '*': '000101010101000',
  '%': '101001010100101', '&': '010101010101011', '#': '101111101111101', '~': '000001111100000',
};

export const FONT_ADVANCE = 4;
export const FONT_HEIGHT = 5;
export const LINE_HEIGHT = 7;

export function textWidth(text: string): number {
  return text.length === 0 ? 0 : text.length * FONT_ADVANCE - 1;
}

export function drawText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color: string): void {
  ctx.fillStyle = color;
  const upper = text.toUpperCase();
  for (let i = 0; i < upper.length; i++) {
    const g = GLYPHS[upper[i]!];
    if (!g) continue;
    for (let p = 0; p < 15; p++) {
      if (g[p] === '1') ctx.fillRect(x + i * FONT_ADVANCE + (p % 3), y + Math.floor(p / 3), 1, 1);
    }
  }
}

const outlined = new Map<string, HTMLCanvasElement>();

/**
 * Text with a 1px dark edge, for words drawn straight over the world (HUD
 * numbers, floating combat text). Rendered once per distinct string and
 * cached; (x,y) is the top-left of the glyphs, as with drawText.
 */
export function drawTextOutlined(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color: string, edge = '#14121a'): void {
  if (text === '') return;
  if (typeof document === 'undefined') {
    drawText(ctx, text, x, y, color);
    return;
  }
  const key = `${color}|${edge}|${text}`;
  let c = outlined.get(key);
  if (!c) {
    if (outlined.size > 300) outlined.clear();
    c = document.createElement('canvas');
    c.width = textWidth(text) + 2;
    c.height = FONT_HEIGHT + 2;
    const cc = c.getContext('2d')!;
    for (const [dx, dy] of [[0, 1], [2, 1], [1, 0], [1, 2], [0, 0], [2, 0], [0, 2], [2, 2]] as const) drawText(cc, text, dx, dy, edge);
    drawText(cc, text, 1, 1, color);
    outlined.set(key, c);
  }
  ctx.drawImage(c, x - 1, y - 1);
}

/** Greedy word wrap to a maximum number of characters per line. */
export function wrapText(text: string, maxChars: number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split('\n')) {
    let line = '';
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      let w = word;
      while (w.length > maxChars) {
        if (line) lines.push(line);
        lines.push(w.slice(0, maxChars));
        w = w.slice(maxChars);
        line = '';
      }
      if (line === '') line = w;
      else if (line.length + 1 + w.length <= maxChars) line += ` ${w}`;
      else {
        lines.push(line);
        line = w;
      }
    }
    lines.push(line);
  }
  return lines;
}

// =====================================================================
// Hi-res UI font ("Aldermere Sans"): an ORIGINAL proportional bitmap face
// with upper and lower case. It is drawn on the hi-res UI layer, where one
// font pixel is 1 / UI_SCALE of a game pixel, so it takes about as much
// room as the 3x5 face above while carrying twice the detail.
//
// Metrics in font pixels: cap height 8, x-height 6, descent 2. Each glyph
// is its rows from the top of the cap line, separated by '/'; an empty row
// is blank. All measuring functions below answer in GAME pixels.

const UI_GLYPHS: Record<string, string> = {
  A: '.###./#...#/#...#/#...#/#####/#...#/#...#/#...#',
  B: '####./#...#/#...#/####./#...#/#...#/#...#/####.',
  C: '.###./#...#/#..../#..../#..../#..../#...#/.###.',
  D: '####./#...#/#...#/#...#/#...#/#...#/#...#/####.',
  E: '#####/#..../#..../####./#..../#..../#..../#####',
  F: '#####/#..../#..../####./#..../#..../#..../#....',
  G: '.###./#...#/#..../#..../#..##/#...#/#...#/.###.',
  H: '#...#/#...#/#...#/#####/#...#/#...#/#...#/#...#',
  I: '###/.#./.#./.#./.#./.#./.#./###',
  J: '..##/...#/...#/...#/...#/...#/#..#/.##.',
  K: '#...#/#..#./#.#../##.../##.../#.#../#..#./#...#',
  L: '#.../#.../#.../#.../#.../#.../#.../####',
  M: '#.....#/##...##/#.#.#.#/#..#..#/#.....#/#.....#/#.....#/#.....#',
  N: '#...#/##..#/##..#/#.#.#/#.#.#/#..##/#..##/#...#',
  O: '.###./#...#/#...#/#...#/#...#/#...#/#...#/.###.',
  P: '####./#...#/#...#/#...#/####./#..../#..../#....',
  Q: '.###./#...#/#...#/#...#/#...#/#.#.#/#..#./.##.#',
  R: '####./#...#/#...#/#...#/####./#.#../#..#./#...#',
  S: '.###./#...#/#..../.##../...#./....#/#...#/.###.',
  T: '#####/..#../..#../..#../..#../..#../..#../..#..',
  U: '#...#/#...#/#...#/#...#/#...#/#...#/#...#/.###.',
  V: '#...#/#...#/#...#/.#.#./.#.#./.#.#./..#../..#..',
  W: '#.....#/#.....#/#.....#/#..#..#/#..#..#/#.#.#.#/#.#.#.#/.#...#.',
  X: '#...#/#...#/.#.#./..#../..#../.#.#./#...#/#...#',
  Y: '#...#/#...#/.#.#./.#.#./..#../..#../..#../..#..',
  Z: '#####/....#/...#./..#../..#../.#.../#..../#####',
  a: '//.###./....#/.####/#...#/#...#/.####',
  b: '#..../#..../####./#...#/#...#/#...#/#...#/####.',
  c: '//.###./#...#/#..../#..../#...#/.###.',
  d: '....#/....#/.####/#...#/#...#/#...#/#...#/.####',
  e: '//.###./#...#/#####/#..../#...#/.###.',
  f: '..##/.#../####/.#../.#../.#../.#../.#..',
  g: '//.####/#...#/#...#/#...#/#...#/.####/....#/.###.',
  h: '#..../#..../####./#...#/#...#/#...#/#...#/#...#',
  i: '#//#/#/#/#/#/#',
  j: '..#//..#/..#/..#/..#/..#/..#/..#/##.',
  k: '#.../#.../#..#/#.#./##../#.#./#..#/#..#',
  l: '#/#/#/#/#/#/#/#',
  m: '//###.##./#..#..#/#..#..#/#..#..#/#..#..#/#..#..#',
  n: '//####./#...#/#...#/#...#/#...#/#...#',
  o: '//.###./#...#/#...#/#...#/#...#/.###.',
  p: '//####./#...#/#...#/#...#/#...#/####./#..../#....',
  q: '//.####/#...#/#...#/#...#/#...#/.####/....#/....#',
  r: '//#.##/##../#.../#.../#.../#...',
  s: '//.####/#..../.###./....#/....#/####.',
  t: '.#../.#../####/.#../.#../.#../.#../..##',
  u: '//#...#/#...#/#...#/#...#/#...#/.####',
  v: '//#...#/#...#/#...#/.#.#./.#.#./..#..',
  w: '//#.....#/#..#..#/#..#..#/#..#..#/#.#.#.#/.#...#.',
  x: '//#...#/.#.#./..#../..#../.#.#./#...#',
  y: '//#...#/#...#/#...#/#...#/#...#/.####/....#/.###.',
  z: '//#####/...#./..#../.#.../#..../#####',
  '0': '.###./#...#/#..##/#.#.#/#.#.#/##..#/#...#/.###.',
  '1': '.#./##./.#./.#./.#./.#./.#./###',
  '2': '.###./#...#/....#/...#./..#../.#.../#..../#####',
  '3': '.###./#...#/....#/..##./....#/....#/#...#/.###.',
  '4': '...#./..##./.#.#./.#.#./#..#./#####/...#./...#.',
  '5': '#####/#..../#..../####./....#/....#/#...#/.###.',
  '6': '.###./#...#/#..../####./#...#/#...#/#...#/.###.',
  '7': '#####/....#/...#./...#./..#../..#../.#.../.#...',
  '8': '.###./#...#/#...#/.###./#...#/#...#/#...#/.###.',
  '9': '.###./#...#/#...#/#...#/.####/....#/#...#/.###.',
  '.': '//////##/##',
  ',': '//////.#/.#/#.',
  '!': '#/#/#/#/#//#/#',
  '?': '.###./#...#/....#/...#./..#../..#..//..#..',
  "'": '.#/.#/#.',
  '"': '#.#/#.#/#.#',
  '-': '////####',
  ':': '//##/##///##/##',
  ';': '//.#/.#///.#/.#/#.',
  '/': '...#/...#/..#./..#./.#../.#../#.../#...',
  '\\': '#.../#.../.#../.#../..#./..#./...#/...#',
  '(': '..#/.#./#../#../#../#../.#./..#',
  ')': '#../.#./..#/..#/..#/..#/.#./#..',
  '+': '//..#../..#../#####/..#../..#..',
  '=': '///#####//#####',
  '<': '//..#/.#./#../.#./..#',
  '>': '//#../.#./..#/.#./#..',
  '[': '##/#./#./#./#./#./#./##',
  ']': '##/.#/.#/.#/.#/.#/.#/##',
  '{': '..#/.#./.#./#../.#./.#./.#./..#',
  '}': '#../.#./.#./..#/.#./.#./.#./#..',
  '|': '#/#/#/#/#/#/#/#',
  _: '////////#####',
  '*': '/#.#/.#./#.#',
  '%': '##..#/##.#./...#./..#../..#../.#.../.#.##/#..##',
  '&': '.##../#..#./#..#./.##../#.#.#/#..#./#..#./.##.#',
  '#': '.#.#./.#.#./#####/.#.#./.#.#./#####/.#.#./.#.#.',
  '~': '///.##..#/#..##.',
  '@': '.####./#....#/#..###/#.#..#/#.#..#/#..###/#...../.####.',
  // A few extras for interface text.
  '\u2022': '///.##./####/####/.##.',
  '\u00d7': '///#...#/.#.#./..#../.#.#./#...#',
  '\u2026': '//////#.#.#/#.#.#',
};

/** Font pixels: cap height, rows below the baseline, space width, letter gap. */
export const UI_CAP = 8;
export const UI_DESCENT = 2;
const UI_SPACE = 3;
const UI_GAP = 1;
/** Usual distance between two lines of UI text, in game pixels. */
export const UI_LINE = 13 / UI_SCALE;

interface UiGlyph { w: number; rows: string[] }
const UI_PARSED = new Map<string, UiGlyph>();
for (const [ch, src] of Object.entries(UI_GLYPHS)) {
  const rows = src.split('/');
  UI_PARSED.set(ch, { w: Math.max(...rows.map((r) => r.length)), rows });
}

export interface TextOpts {
  /** 'tiny' = the 3x5 capitals-only face at game-pixel size (small labels). Default: the hi-res UI face. */
  font?: 'ui' | 'tiny';
  /** Heavier strokes (one font pixel wider). */
  bold?: boolean;
  /** Whole-number magnification of the hi-res face (titles). */
  size?: number;
  align?: 'left' | 'center' | 'right';
  /** A dark edge all around, for words drawn straight over the world. */
  outline?: boolean;
  alpha?: number;
}

/** True when the hi-res face can paint this character. */
export function hasUiGlyph(ch: string): boolean {
  return ch === ' ' || UI_PARSED.has(ch);
}

/** Width in FONT pixels at size 1. */
function uiWidthPx(text: string, bold: boolean): number {
  let w = 0;
  for (const ch of text) {
    const g = UI_PARSED.get(ch);
    w += (ch === ' ' ? UI_SPACE : g ? g.w + (bold ? 1 : 0) : UI_SPACE) + UI_GAP;
  }
  return text.length === 0 ? 0 : w - UI_GAP;
}

/** Width of a piece of text in GAME pixels, in either face. */
export function measureText(text: string, opts?: TextOpts): number {
  if (opts?.font === 'tiny') return textWidth(text);
  return (uiWidthPx(text, opts?.bold === true) * (opts?.size ?? 1)) / UI_SCALE;
}

/**
 * Greedy word wrap by MEASURED width (game pixels). A word wider than the
 * line is split so that nothing can ever overflow its box.
 */
export function wrapUiText(text: string, maxWidth: number, opts?: TextOpts): string[] {
  const lines: string[] = [];
  const fits = (s: string): boolean => measureText(s, opts) <= maxWidth;
  for (const paragraph of text.split('\n')) {
    let line = '';
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      let w = word;
      while (!fits(w) && w.length > 1) {
        if (line) lines.push(line);
        let n = w.length - 1;
        while (n > 1 && !fits(w.slice(0, n))) n--;
        lines.push(w.slice(0, n));
        w = w.slice(n);
        line = '';
      }
      if (line === '') line = w;
      else if (fits(`${line} ${w}`)) line += ` ${w}`;
      else {
        lines.push(line);
        line = w;
      }
    }
    lines.push(line);
  }
  return lines;
}

// One strip of glyphs per colour and weight, built on first use.
interface Atlas { image: HTMLCanvasElement; at: Map<string, { x: number; w: number }> }
const atlases = new Map<string, Atlas>();
const ATLAS_H = UI_CAP + UI_DESCENT + 1;

function paintGlyph(c: CanvasRenderingContext2D, g: UiGlyph, x: number, y: number, bold: boolean, unit: number): void {
  for (let r = 0; r < g.rows.length; r++) {
    const row = g.rows[r]!;
    for (let i = 0; i < row.length; i++) {
      if (row[i] !== '#') continue;
      // Runs of pixels become one rectangle.
      let n = 1;
      while (row[i + n] === '#') n++;
      c.fillRect(x + i * unit, y + r * unit, (n + (bold ? 1 : 0)) * unit, unit);
      i += n - 1;
    }
  }
}

function atlas(color: string, bold: boolean): Atlas {
  const key = `${color}|${bold ? 1 : 0}`;
  let a = atlases.get(key);
  if (a) return a;
  if (atlases.size > 80) atlases.clear();
  const image = document.createElement('canvas');
  let w = 0;
  for (const g of UI_PARSED.values()) w += g.w + 2;
  image.width = w;
  image.height = ATLAS_H;
  const c = image.getContext('2d')!;
  c.fillStyle = color;
  const at = new Map<string, { x: number; w: number }>();
  let x = 0;
  for (const [ch, g] of UI_PARSED) {
    paintGlyph(c, g, x, 0, bold, 1);
    at.set(ch, { x, w: g.w + (bold ? 1 : 0) });
    x += g.w + 2;
  }
  a = { image, at };
  atlases.set(key, a);
  return a;
}

const UI_EDGE = '#0d0c14';

function uiRun(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color: string, bold: boolean, size: number): void {
  if (typeof document === 'undefined') {
    // No canvas factory (tests): paint the pixels directly.
    ctx.fillStyle = color;
    for (const ch of text) {
      const g = UI_PARSED.get(ch);
      if (g) paintGlyph(ctx, g, x, y, bold, size);
      x += ((ch === ' ' || !g ? UI_SPACE : g.w + (bold ? 1 : 0)) + UI_GAP) * size;
    }
    return;
  }
  // A string that stays on screen (a menu row, a label, a finished line of dialogue) is painted
  // once into a strip of its own and then costs a single blit per frame instead of one per letter.
  const strip = text.length > 1 ? stripOf(text, color, bold, size, false) : null;
  if (strip) ctx.drawImage(strip, x, y);
  else glyphRun(ctx, text, x, y, color, bold, size);
}
/** The strip of a string that has been drawn a few times in a row, or null. `edged`: with its dark edge round it, and room for that on every side. */
function stripOf(text: string, color: string, bold: boolean, size: number, edged: boolean): HTMLCanvasElement | null {
  const key = `${color}|${bold ? 1 : 0}|${edged ? -size : size}|${text}`;
  const strip = runs.get(key);
  if (strip) return strip;
  const seen = (runSeen.get(key) ?? 0) + 1;
  if (seen < RUN_AFTER) {
    if (runSeen.size >= RUN_MAX * 4) runSeen.clear();
    runSeen.set(key, seen);
    return null;
  }
  if (runs.size >= RUN_MAX) runs.clear();
  runSeen.delete(key);
  const c = document.createElement('canvas'), pad = edged ? size : 0;
  c.width = Math.max(1, (uiWidthPx(text, bold) + 2) * size + pad * 2);
  c.height = ATLAS_H * size + pad * 3;
  const cc = c.getContext('2d')!;
  cc.imageSmoothingEnabled = false;
  if (edged) for (const [dx, dy] of EDGES) glyphRun(cc, text, pad + dx * size, pad + dy * size, UI_EDGE, bold, size);
  glyphRun(cc, text, pad, pad, color, bold, size);
  runs.set(key, c);
  return c;
}
/** Where the dark edge lies round a letter: one step all round, and one more below. */
const EDGES = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1], [0, 2], [-1, 2], [1, 2]] as const;

const runs = new Map<string, HTMLCanvasElement>();
const runSeen = new Map<string, number>();
/** Frames a string must be drawn before it earns a strip (typewriter text and counters never do). */
const RUN_AFTER = 4;
const RUN_MAX = 320;

function glyphRun(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color: string, bold: boolean, size: number): void {
  const a = atlas(color, bold);
  for (const ch of text) {
    const g = a.at.get(ch);
    if (g) ctx.drawImage(a.image, g.x, 0, g.w, ATLAS_H, x, y, g.w * size, ATLAS_H * size);
    x += ((g ? g.w : UI_SPACE) + UI_GAP) * size;
  }
}

/**
 * Draw hi-res UI text. (x, y) are in BACKING-STORE pixels of the UI layer
 * (game pixels times UI_SCALE): y is the top of the capitals, x the left
 * edge, the centre or the right edge depending on opts.align.
 */
export function drawUiText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color: string, opts?: TextOpts): void {
  if (text === '') return;
  const bold = opts?.bold === true;
  const size = opts?.size ?? 1;
  const w = uiWidthPx(text, bold) * size;
  if (opts?.align === 'center') x -= Math.floor(w / 2);
  else if (opts?.align === 'right') x -= w;
  const prev = ctx.globalAlpha;
  if (opts?.alpha !== undefined) ctx.globalAlpha = prev * opts.alpha;
  if (opts?.outline) {
    // (Whole, edge and all, in one picture. Not while it fades: the edge lies over itself there.)
    const strip = ctx.globalAlpha === 1 && color[0] === '#' && color.length === 7 && typeof document !== 'undefined' ? stripOf(text, color, bold, size, true) : null;
    if (strip) {
      ctx.drawImage(strip, x - size, y - size);
      ctx.globalAlpha = prev;
      return;
    }
    for (const [dx, dy] of EDGES) uiRun(ctx, text, x + dx * size, y + dy * size, UI_EDGE, bold, size);
  }
  uiRun(ctx, text, x, y, color, bold, size);
  ctx.globalAlpha = prev;
}
