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

export function defineSprite(id: string, palette: Record<string, string>, ...frames: string[][]): void {
  ASCII_SPRITES[id] = { palette, frames };
}
