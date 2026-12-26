// Finds a piece by id. New pieces come from pieces/; the original tracks are read from songs.ts until a composer
// writes a piece with the same id, which then takes its place.

import { FALLBACKS } from './catalog';
import { pieceFromTrack, type Piece } from './format';
import { resolveTrackId, TRACKS } from './songs';
import { DEEP } from './pieces/deep';
import { STORY } from './pieces/story';
import { WORLD } from './pieces/world';

const own = (o: object, k: string): boolean => Object.prototype.hasOwnProperty.call(o, k);

const book = new Map<string, Piece>();
for (const p of [...WORLD, ...STORY, ...DEEP]) {
  if (book.has(p.id)) throw new Error(`two pieces are called "${p.id}"`);
  book.set(p.id, p);
}

export const newPieces = (): Piece[] => [...WORLD, ...STORY, ...DEEP];

export function findPiece(id: string): Piece | null {
  const hit = book.get(id);
  if (hit) return hit;
  if (!own(TRACKS, id)) return null;
  let p = pieceFromTrack(id);
  // Cues are written to the length of a picture: they start on the cut, always from the top.
  if (id.startsWith('cue_')) p = { ...p, enter: 'cut', resume: false };
  book.set(id, p);
  return p;
}

/** Any id a map, script or the director may ask for -> the id of a piece that exists ('' = silence). */
export function resolvePiece(id: string): string {
  let at = id;
  for (let i = 0; i < 6; i++) {
    if (!at) return '';
    if (findPiece(at)) return at;
    if (!own(FALLBACKS, at)) break;
    at = FALLBACKS[at]!;
  }
  return resolveTrackId(at);
}
