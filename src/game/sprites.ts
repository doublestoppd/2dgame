// Registry for sprites authored as ASCII pixel maps. Pure data (no browser
// APIs) so boss and creature files can define their own art next to their
// logic; src/platform/art.ts turns these into images on demand.
//
//   defineSprite('boss:hollow_bloom', { a: '#37694a', k: '#1f1a24' }, [
//     '..kk..',
//     '.kaak.',   // one string per pixel row, '.' = transparent
//   ], [ ...second frame... ]);

export interface AsciiSprite {
  palette: Record<string, string>;
  frames: string[][];
}

export const ASCII_SPRITES: Record<string, AsciiSprite> = {};

/**
 * Give an outline frame a pale edge: every empty pixel just right of a `key` pixel becomes `rim`.
 * A dark outline then reads on dark floors as well as pale ones.
 */
export function rimmed(frame: string[], key: string, rim: string): string[] {
  return frame.map((row) => row.replace(new RegExp(`${key}\\.`, 'g'), key + rim));
}

export function defineSprite(id: string, palette: Record<string, string>, ...frames: string[][]): void {
  ASCII_SPRITES[id] = { palette, frames };
}
