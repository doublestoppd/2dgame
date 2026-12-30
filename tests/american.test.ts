// The owner: "make sure to use american english spelling for everything, no british spelling." Every text a player can
// see, and the editor, the pages and the README, against a list of whole British words with their forms. (Whole words, never
// endings: an ending would find "your", "noise" and "called".) A new text is read here without anybody adding it.

import { describe, expect, it } from 'vitest';
import { playerText, type Line } from '../scripts/playertext';
import { british } from '../scripts/wording';
import { BRITISH_LEFT, LIFT_LEFT } from './unwritten_words';

const ALL = playerText(process.cwd());

/** Code in the README is code. */
const plain = (l: Line): string => (l.kind === 'readme' || l.kind === 'editor' ? l.text.replace(/`[^`]*`/g, ' ') : l.text);

describe('American English', () => {
  it('reads every kind of text there is', () => {
    const count: Record<string, number> = {};
    for (const l of ALL) count[l.kind] = (count[l.kind] ?? 0) + 1;
    // (Lower than what there is, and far above what a broken reader would find.)
    const least: Record<string, number> = { say: 800, choice: 20, letter: 1, thing: 12, npc: 10, door: 15, person: 70, place: 100, room: 140, item: 50, ring: 48, spell: 16, fish: 20, shop: 10, enemy: 80, keepsake: 64, quest: 50, hint: 300, ending: 1, ui: 450, debug: 30, editor: 400, page: 60, readme: 200 };
    for (const [kind, n] of Object.entries(least)) expect(count[kind] ?? 0, kind).toBeGreaterThanOrEqual(n);
    // Some that a reader of files could easily miss.
    for (const t of ['Choose a spell', 'You again. Put that down.', 'Playtest', 'You went down.'])
      expect(ALL.some((l) => l.text.toLowerCase().includes(t.toLowerCase())), t).toBe(true);
  });

  it('finds British words and leaves American ones alone', () => {
    for (const t of ['The harbourmaster.', 'A coloured rag', 'Mum!', 'north-west of here', 'It looks grey.', "I've learnt it", 'Mind the step', 'Have you got a minute?', 'Go on, then.', 'synthesised', 'a traveller', 'for ever']) expect(british(t), t).not.toEqual([]);
    for (const t of ['Your four chairs rise there with a noise, and they called.', 'She smelled a rat, gray and colored.', 'A forever traveler, northwest, toward the harbor', 'It is a surprise. I promise to exercise.', 'The armory door is around the corner', 'Any more bread?', "Don't mind him"]) expect(british(t), t).toEqual([]);
  });

  it('is the only English in the game, the editor, the pages and the README', () => {
    const found = new Map<string, string[]>();
    for (const l of ALL) {
      const hits = british(plain(l));
      if (hits.length > 0) found.set(l.file, [...(found.get(l.file) ?? []), `${l.key}: ${hits.join(', ')}: ${l.text}`]);
    }
    const mine = [...found].filter(([file]) => !(file in BRITISH_LEFT)).map(([file, hits]) => `${file}\n  ${hits.join('\n  ')}`);
    expect(mine.join('\n')).toBe('');
    // A file that has been put right leaves the list, so that it stays right.
    expect(Object.keys(BRITISH_LEFT).filter((file) => !found.has(file))).toEqual([]);
  });

  it('says torch, lift and biscuit only where an American would say it', () => {
    // A torch here burns, a lift is something going up, and Biscuit is the dog. (Autumn is as good as fall.)
    const odd = ALL.filter((l) => !['editor', 'readme', 'page', 'debug'].includes(l.kind)).flatMap((l) => [
      /\bbiscuits?\b/i.test(l.text.replace(/^biscuit$/i, '')) ? 'biscuit' : '',
      /\btorch(?:es)?\b.*\b(?:batter(?:y|ies)|switch|pocket)\b|\b(?:batter(?:y|ies)|switch|pocket)\b.*\btorch/i.test(l.text) ? 'torch' : '',
      /\b(?:the|a|this|that) lift\b(?! home)/i.test(l.text) ? 'lift' : '',
    ].filter((w) => w !== '').map((w) => `${l.file} ${l.key}: ${w}: ${l.text}`));
    expect(odd.filter((o) => !Object.keys(LIFT_LEFT).some((f) => o.startsWith(f)))).toEqual([]);
    expect(Object.keys(LIFT_LEFT).filter((f) => !odd.some((o) => o.startsWith(f)))).toEqual([]);
  });
});
