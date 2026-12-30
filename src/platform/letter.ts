// A sheet of paper over the picture: ["letter", text]. One page, all of it there at once, closed like any box.

import { VIEW_H, VIEW_W } from '../core/config';
import type { Dialog } from '../game/script';
import type { Draw } from '../game/types';
import { UI_LINE, wrapUiText } from './pixelFont';

const W = 132;
const PAD = 11;
/** Lines that fit on the sheet. */
export const LETTER_LINES = 13;
const PAPER = { sheet: '#efe3c4', shade: '#d6c49a', edge: '#6a5638', fold: '#dccca4', ink: '#3b2f28' };

export const letterLines = (text: string): string[] => wrapUiText(text, W - PAD * 2);

/** The box a letter is read in. (Cut off at the foot when it is too long: tests/story_engine.test.ts looks at every letter there is.) */
export function letterDialog(text: string): Dialog {
  return { speaker: '', pages: [letterLines(text).slice(0, LETTER_LINES)], page: 0, options: null, targets: [], index: 0, shown: 9999, letter: true };
}

export function drawLetter(d: Draw, dl: Dialog): void {
  const lines = dl.pages[0] ?? [];
  const h = Math.max(48, lines.length * UI_LINE + PAD * 2);
  const x = (VIEW_W - W) / 2;
  const y = Math.round((VIEW_H - h) / 2);
  d.rect(0, 0, VIEW_W, VIEW_H, '#000000', 0.35);
  d.rect(x + 2, y + 2, W, h, '#000000', 0.35);
  d.rect(x - 1, y - 1, W + 2, h + 2, PAPER.edge);
  d.rect(x, y, W, h, PAPER.sheet);
  // Folded twice, and carried about for a while.
  for (const f of [1 / 3, 2 / 3]) {
    d.rect(x, Math.round(y + h * f), W, 1, PAPER.fold);
    d.rect(x, Math.round(y + h * f) + 1, W, 0.5, '#f8efd8');
  }
  d.rect(x + W - 1, y, 1, h, PAPER.shade);
  d.rect(x, y + h - 1, W, 1, PAPER.shade);
  d.rect(x + W - 7, y + h - 7, 8, 8, PAPER.edge);
  d.rect(x + W - 7, y + h - 7, 6, 6, PAPER.shade);
  lines.forEach((l, i) => d.text(l, x + PAD, y + PAD + i * UI_LINE, PAPER.ink));
  if (Math.floor(d.time * 4) % 2 === 0) d.rect(x + W - 14, y + h - 6, 3, 3, PAPER.ink, 0.7);
}
