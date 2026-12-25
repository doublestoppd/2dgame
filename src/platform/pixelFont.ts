// Tiny original 3x5 pixel font (PLACEHOLDER) so text stays crisp at the
// native 160x144 resolution. Upper case only; unknown characters are blank.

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
