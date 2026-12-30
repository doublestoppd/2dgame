// Whoever is stuck may ask (the Hint row of the pause menu). Nobody else gives a puzzle away: no thing, sign, person, scene,
// letter, item or log entry names a spell or says what to do to what is in the way. (tests/show_not_tell looks at the
// obstacles themselves; this reads everything.)

import { describe, expect, it } from 'vitest';
import { playerText, type Kind } from '../scripts/playertext';
import { solution } from '../scripts/wording';
import { SOLUTION_LEFT } from './unwritten_words';

/** Where help is asked for, or a spell is shown under its own name. */
const MAY: ReadonlySet<Kind> = new Set<Kind>(['hint', 'spell', 'ui', 'debug', 'editor', 'readme', 'page', 'fish', 'enemy', 'room']);
const ALL = playerText(process.cwd()).filter((l) => !MAY.has(l.kind));

describe('nobody gives a puzzle away', () => {
  it('knows it when it sees it', () => {
    for (const t of ['Try Flame on those.', 'Burn the roots down.', "You'll have to melt that ice.", 'Push the block onto the plate.', 'Blow the fog away.', 'Strike the crystal by the door.']) expect(solution(t), t).not.toEqual([]);
    for (const t of ["We haven't seen a Frost Pike in weeks.", 'He burned the soup.', 'Thick roots. They\'re bone dry.', "I'd melt.", 'Somebody took a turnip.', 'It moved into the cave by the rocks.']) expect(solution(t), t).toEqual([]);
  });

  it('in anything that is said, written or carried', () => {
    expect(ALL.length).toBeGreaterThan(1200);
    const found = new Map<string, string[]>();
    for (const l of ALL) {
      const hits = solution(l.text);
      if (hits.length > 0) found.set(l.file, [...(found.get(l.file) ?? []), `${l.key}: ${hits.join(', ')}: ${l.text}`]);
    }
    expect([...found].filter(([file]) => !(file in SOLUTION_LEFT)).map(([file, hits]) => `${file}\n  ${hits.join('\n  ')}`).join('\n')).toBe('');
    expect(Object.keys(SOLUTION_LEFT).filter((file) => !found.has(file))).toEqual([]);
  });
});
