// Words that nobody has explained to the player, and the habits of writing the owner has asked three times to be rid of
// (docs/WRITING.md, section 1). The lists are in scripts/wording.ts.

import { describe, expect, it } from 'vitest';
import { playerText } from '../scripts/playertext';
import { banned } from '../scripts/wording';
import { BANNED_LEFT } from './unwritten_words';

const ALL = playerText(process.cwd());
/** People and places may stand alone on a door or a stone: "Bruno." */
const NAMES = new Set(ALL.filter((l) => l.kind === 'person' || l.kind === 'place').flatMap((l) => l.text.toLowerCase().match(/[a-z]+/g) ?? []));

describe('words that are gone', () => {
  it('are found', () => {
    for (const t of ['Two Aetherstones.', 'the Nexus', 'A rift opened.', 'The guardian sleeps.', 'It was old\u2014very old.', 'Old; very old.', "It's not a gift, but a debt.", 'The walls whisper.', 'An ancient door.', 'He came - and went.']) expect(banned(t, 'say'), t).not.toEqual([]);
    for (const t of ['Rope. Old, but it holds.', 'A key.', 'Salt. And a spoon.']) expect(banned(t, 'thing'), t).not.toEqual([]);
    for (const t of ["It's not much, but it's warm.", "I'm not saying it's you, but somebody took a turnip.", 'The Whispering Tower is up north.', 'A lantern-maker from the well-known house.']) expect(banned(t, 'say'), t).toEqual([]);
    expect(banned('Bruno. Still up.', 'thing', new Set(['bruno']))).toEqual([]);
    expect(banned('They ate here.', 'thing')).toEqual([]);
  });

  it('are nowhere in the game', () => {
    const found = new Map<string, string[]>();
    for (const l of ALL) {
      const hits = banned(l.text, l.kind, NAMES);
      if (hits.length > 0) found.set(l.file, [...(found.get(l.file) ?? []), `${l.key}: ${hits.join(', ')}: ${l.text}`]);
    }
    expect([...found].filter(([file]) => !(file in BANNED_LEFT)).map(([file, hits]) => `${file}\n  ${hits.join('\n  ')}`).join('\n')).toBe('');
    expect(Object.keys(BANNED_LEFT).filter((file) => !found.has(file))).toEqual([]);
  });
});
