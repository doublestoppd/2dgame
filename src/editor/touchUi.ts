// Pure helpers for the editor's phone and tablet layout (unit tested in
// tests/editor.test.ts). Nothing in this file touches the page.

/** How the editor lays itself out for a window size (CSS pixels). */
export type LayoutMode = 'desktop' | 'portrait' | 'landscape';

/** Widest window that still gets the touch layout (bottom dock + sheets). */
export const COMPACT_MAX_WIDTH = 1023;
/** A wide window this short is a phone on its side: rails left and right. */
export const LANDSCAPE_MAX_HEIGHT = 560;

export function layoutMode(width: number, height: number): LayoutMode {
  if (width > COMPACT_MAX_WIDTH) return 'desktop';
  return width > height && height <= LANDSCAPE_MAX_HEIGHT ? 'landscape' : 'portrait';
}

export type SheetSnap = 'closed' | 'half' | 'full';

/** Height in pixels of each resting position of a bottom sheet. */
export function sheetHeights(available: number): { half: number; full: number } {
  const full = Math.max(160, Math.round(available));
  return { half: Math.min(full, Math.max(160, Math.round(available * 0.46))), full };
}

/**
 * Where a dragged sheet comes to rest. `height` is where the finger let go,
 * `velocity` is in pixels per millisecond (positive = moving up / growing).
 * A quick flick moves one step in its direction; otherwise the nearest
 * resting height wins, and a sheet dragged almost shut closes.
 */
export function snapSheet(height: number, velocity: number, available: number): SheetSnap {
  const { half, full } = sheetHeights(available);
  const FLICK = 0.5;
  if (velocity > FLICK) return height > half ? 'full' : 'half';
  if (velocity < -FLICK) return height < half ? 'closed' : 'half';
  if (height < half * 0.55) return 'closed';
  return height > (half + full) / 2 ? 'full' : 'half';
}

/** Most recent first, no duplicates, at most `max` entries. Returns a new list. */
export function pushRecent(list: readonly string[], id: string, max = 12): string[] {
  return [id, ...list.filter((x) => x !== id)].slice(0, Math.max(0, max));
}

/** Clean up a stored "recent" list: strings only, known ids only, no repeats. */
export function cleanRecent(input: unknown, known: (id: string) => boolean, max = 12): string[] {
  if (!Array.isArray(input)) return [];
  const out: string[] = [];
  for (const x of input) if (typeof x === 'string' && known(x) && !out.includes(x)) out.push(x);
  return out.slice(0, max);
}

/** Finger travel (CSS px) below which a touch still counts as a tap. */
export const TAP_SLOP = 10;
/** Holding still this long (ms) is a long-press. */
export const LONG_PRESS_MS = 450;

/** How long a toast stays up (ms): long enough to read, never for ever. */
export function toastDuration(text: string): number {
  return Math.max(2600, Math.min(9000, 1600 + text.length * 45));
}

export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/**
 * Map origin and zoom that centre a point (in map pixels) inside the part of
 * the canvas that is not covered by toolbars and sheets.
 */
export function centredOrigin(cx: number, cy: number, zoom: number, canvasW: number, canvasH: number, insets: Insets): { originX: number; originY: number } {
  const freeW = Math.max(1, canvasW - insets.left - insets.right);
  const freeH = Math.max(1, canvasH - insets.top - insets.bottom);
  return { originX: cx - (insets.left + freeW / 2) / zoom, originY: cy - (insets.top + freeH / 2) / zoom };
}

/** The largest zoom step at which a map fits the free part of the canvas. */
export function fitZoom(zooms: readonly number[], mapW: number, mapH: number, canvasW: number, canvasH: number, insets: Insets, margin = 24, cap = 4): number {
  const freeW = canvasW - insets.left - insets.right - margin;
  const freeH = canvasH - insets.top - insets.bottom - margin;
  const fit = zooms.filter((z) => mapW * z <= freeW && mapH * z <= freeH).pop() ?? zooms[0] ?? 1;
  return Math.min(fit, cap);
}

/** Short problem count for a badge: errors win over warnings. */
export function issueBadge(errors: number, warnings: number): { text: string; level: 'error' | 'warning' | 'ok' } {
  const cap = (n: number): string => (n > 99 ? '99+' : String(n));
  if (errors > 0) return { text: cap(errors), level: 'error' };
  if (warnings > 0) return { text: cap(warnings), level: 'warning' };
  return { text: '', level: 'ok' };
}

/** The small line under a map's name in the top bar: its id, and a dot while it differs from the shipped map. */
export function mapTitleNote(id: string, changed: boolean): string {
  return `(${id})${changed ? ' \u25CF' : ''}`;
}
