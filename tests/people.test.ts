// The people of the towns: everybody has something to say while the trouble lasts, something else after it, and a last
// word when all is over; nobody says what somebody else says; and what they say fits its box.

import { describe, expect, it } from 'vitest';
import { TOWNS } from '../content-src/overworld/towns';
import { ROSTER } from '../content-src/towns/roster';
import { acquireSpell, collectRelic, defeatBoss } from '../src/core/progression';
import { DUNGEONS, QUESTS, SCRIPTS } from '../src/game/data';
import { dialogPages } from '../src/game/script';
import { readScene, shippedMaps, sim } from './helpers';
import { UNWRITTEN } from './unwritten';

const maps = shippedMaps();
/** The four towns in the east are written by somebody else: until their scenes are there, only the west is looked at. */
const EAST = ['stonehaven', 'frostwick', 'sunwell', 'emberstead'];
const eastOwed = 'brakka_board' in UNWRITTEN || 'slate_tag' in UNWRITTEN;
/** How many stones he has when the ruin by this town is done. (Willowbrook has none: the nights there change by the third.) */
const DONE: Readonly<Record<string, number>> = { willowbrook: 3, leafhollow: 1, stillwater: 2, stonehaven: 3, frostwick: 4, sunwell: 5, reedbank: 6, emberstead: 7 };
const PREFIX: Readonly<Record<string, string>> = { wb: 'willowbrook', lh: 'leafhollow', sw: 'stillwater', sh: 'stonehaven', fw: 'frostwick', su: 'sunwell', rb: 'reedbank', em: 'emberstead' };

interface Who { town: string; name: string; script: string; map: string }
const everybody: Who[] = [
  ...Object.entries(ROSTER).flatMap(([map, people]) => Object.values(people).map((p) => ({ town: PREFIX[map.slice(0, 2)]!, name: p.name, script: p.script, map }))),
  ...TOWNS.flatMap((t) => t.npcs.map(([name, , , , , , script]) => ({ town: t.id, name, script: script ?? '', map: 'overworld' }))),
].filter((w) => !(eastOwed && EAST.includes(w.town)));

/** All that this person says in a few visits, one after the other. (Quests begin on the way, as they do in the game; `done`: he has been through with all of them.) */
function hear(w: Who, stones: number, flags: string[], done = false): string[] {
  const s = sim(maps, w.map, w.map === 'overworld' ? 'start' : 'door');
  for (const d of DUNGEONS.slice(0, stones)) {
    s.g.save.progress = collectRelic(defeatBoss(acquireSpell(s.g.save.progress, d.spell), d.id), d.id);
    s.g.setFlag(`restored.${d.id}`);
  }
  if (stones >= 2) for (const f of ['has_vest', 'rook_home']) s.g.setFlag(f);
  for (const f of flags) s.g.setFlag(f);
  if (done) for (const q of Object.keys(QUESTS)) s.g.save.quests[q] = 'done';
  s.g.flagVer++;
  const said: string[] = [];
  for (let n = 0; n < 6; n++) {
    s.g.run(w.script);
    said.push(...readScene(s, (_prompt, options) => Math.max(0, options.indexOf('Talk'))).filter((l) => l.startsWith(`${w.name}: `)));
  }
  return said;
}

describe('everybody in the towns', () => {
  it('has a script', () => {
    expect(everybody.filter((w) => !SCRIPTS[w.script]).map((w) => w.name)).toEqual([]);
    expect(everybody.length).toBeGreaterThanOrEqual(eastOwed ? 36 : 74);
  });
  for (const w of everybody) {
    it(`${w.name} (${w.town}) has a word before, another one after, and a last one`, () => {
      // (Fen lies in bed while it lasts, and Slate sits in the mine: what they say there are scripts of those places.)
      const there: Partial<Who> = { town_reedbank_fen: { script: 'fen_in_bed', map: 'rb_elder' }, town_stonehaven_slate: { script: 'slate_rest' } }[w.script] ?? {};
      const before = hear({ ...w, ...there }, DONE[w.town]! - 1 - (w.town === 'willowbrook' ? 2 : 0), []);
      const after = [...hear(w, DONE[w.town]!, []), ...hear(w, DONE[w.town]!, [], true)];
      const last = hear(w, 8, ['ending_seen', 'ending.release', 'veil.stabilised'], true);
      expect(before.length, 'before').toBeGreaterThan(0);
      expect(after.filter((l) => !before.includes(l)).length, 'after').toBeGreaterThan(0);
      expect(last.filter((l) => !before.includes(l) && !after.includes(l)).length, 'the last word').toBeGreaterThan(0);
      expect(after, 'the last word stays').not.toContain(last.at(-1));
    });
  }
  // Whoever knew the old man, or looks at the dog closely, sees which way it went.
  const TWO = ['Nell', 'Elder Maren', 'Odalie', 'Old Brannoch', 'Sage Halvenne'];
  it('five of them have two last words, one for each ending', () => {
    for (const w of everybody.filter((o) => TWO.includes(o.name))) {
      const release = hear(w, 8, ['ending_seen', 'ending.release', 'veil.stabilised'], true);
      const union = hear(w, 8, ['ending_seen', 'ending.union', 'veil.stabilised'], true);
      expect(release.some((l) => !union.includes(l)), `${w.name}: release`).toBe(true);
      expect(union.some((l) => !release.includes(l)), `${w.name}: union`).toBe(true);
    }
    expect(everybody.filter((o) => TWO.includes(o.name)).length).toBe(eastOwed ? 3 : 5);
  });
});

describe('what they say', () => {
  const quest = (id: string): string => ({ wb: 'willowbrook', lh: 'leafhollow', sw: 'stillwater', sh: 'stonehaven', fw: 'frostwick', su: 'sunwell', rb: 'reedbank', em: 'emberstead' })[/^quest_(\w\w)_/.exec(id)?.[1] ?? ''] ?? '';
  const scripts = Object.entries(SCRIPTS).filter(([id]) => /^(town|quest)_/.test(id) && !(eastOwed && (everybody.every((w) => w.script !== id) && id.startsWith('town_') || EAST.includes(quest(id)))));
  const lines = scripts.flatMap(([id, steps]) => steps.filter((s) => s[0] === 'say').map((s) => ({ id, who: String(s[1]), text: String(s[2]) })));

  it('no two shopkeepers greet alike, and each has at least three greetings', () => {
    const asks = scripts.map(([id, steps]) => ({ id, texts: steps.filter((s) => s[0] === 'choice' && JSON.stringify(s[2]).startsWith('[["Buy"')).map((s) => String(s[1])) })).filter((a) => a.texts.length > 0);
    expect(asks.length).toBe(eastOwed ? 6 : 10);
    for (const a of asks) expect(new Set(a.texts).size, a.id).toBeGreaterThanOrEqual(3);
    const all = asks.flatMap((a) => a.texts);
    expect(all.filter((t, i) => all.indexOf(t) !== i)).toEqual([]);
  });
  it('nobody says what somebody else says', () => {
    const by = new Map<string, Set<string>>();
    for (const l of lines) if (l.who !== '' && l.who !== '{hero}') (by.get(l.text) ?? by.set(l.text, new Set()).get(l.text)!).add(l.who);
    expect([...by].filter(([, who]) => who.size > 1).map(([t, who]) => `${[...who].join(', ')}: ${t}`)).toEqual([]);
  });
  it('nothing is longer than two pages of its box', () => {
    expect(lines.filter((l) => dialogPages(l.text, l.who !== '').length > 2).map((l) => `${l.id}: ${l.text}`)).toEqual([]);
  });
  it('nobody goes on for more than fourteen boxes', () => {
    for (const [id, steps] of scripts) {
      let boxes = 0;
      for (const s of steps) {
        if (s[0] === 'say') boxes += dialogPages(String(s[2]), s[1] !== '').length;
        else if (s[0] === 'end') boxes = 0;
        expect(boxes, id).toBeLessThanOrEqual(14);
      }
    }
  });
});
