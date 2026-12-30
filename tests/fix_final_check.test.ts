// Final check round: the items the batch engineers reported as needing a
// file they did not own. Fishing rules live on the fishing screen, gifts
// name their giver, shop prompts carry a name plate, drops avoid water and
// pits, and Cast says why it does nothing before the first spell.

import { describe, expect, it } from 'vitest';
import { TILE } from '../src/core/config';
import { cellIndex } from '../src/core/mapFormat';
import { TERRAIN } from '../src/core/terrain';
import { FISH, SCRIPTS } from '../src/game/data';
import { FISHING } from '../src/game/fishing';
import { NO_SPELLS } from '../src/game/game';
import { dialogPages } from '../src/game/script';
import { openMap, sim, type Sim } from './helpers';

type FishState = { fish: { state: string; text: string } };

/** Cast and reel in once on the fishing screen; returns the result line. */
function reelOnce(s: Sim, table: string): string {
  const ui = s.g.ui as unknown as FishState;
  s.g.ui.open('fishing', table);
  s.step(2);
  for (let i = 0; i < 600 && ui.fish.state !== 'bite'; i++) s.step(1);
  expect(ui.fish.state).toBe('bite');
  s.press('interact');
  return ui.fish.text;
}

describe('fishing screen uses the fishing rules', () => {
  it('with Fine Bait the commonest fish never bites, and each catch uses one bait', () => {
    const s = sim(openMap());
    const table = FISH.common!;
    const commonest = table.reduce((m, f) => (f.weight > m.weight ? f : m));
    s.g.save.items.bait = 12;
    for (let i = 0; i < 12; i++) {
      const text = reelOnce(s, 'common');
      expect(text).toMatch(/^You caught an? /);
      expect(text).not.toContain(commonest.name);
      s.g.ui.open('none');
    }
    expect(s.g.save.items.bait).toBe(0);
  });

  it('a fish a quest is waiting for is on the line by the capped catch', () => {
    const tableId = Object.keys(FISH).find((t) => FISH[t]!.some((f) => f.quest !== undefined))!;
    const wanted = FISH[tableId]!.find((f) => f.quest !== undefined)!;
    const s = sim(openMap());
    s.g.save.quests[wanted.quest!] = 'fish';
    s.g.save.items[`fishrun_${wanted.quest!}`] = FISHING.questCap - 1;
    expect(reelOnce(s, tableId)).toContain(wanted.name);
  });
});

describe('gifts and shop prompts', () => {
  it('a gift with a giver says who gave it', () => {
    const s = sim(openMap());
    expect(s.g.grant('crowns:25', '', 'Elder Maren')).toBe('Elder Maren gave you 25 crowns.');
    expect(s.g.grant('fragment', '', 'Nell')).toMatch(/^Nell gave you a heart fragment!/);
    expect(s.g.grant('ring:angler', '', 'Marta')).toMatch(/^Marta gave you the /);
    expect(s.g.grant('item:potion', '', 'Burrlin')).toMatch(/^Burrlin gave you a /);
    expect(s.g.grant('crowns:5')).toBe('You found 5 crowns.');
  });

  it('every quest reward and quest item handed over in talk names its giver', () => {
    let gifts = 0;
    for (const [id, steps] of Object.entries(SCRIPTS)) {
      if (!id.startsWith('quest_')) continue;
      for (const st of steps) {
        if (st[0] !== 'give') continue;
        gifts++;
        expect(typeof st[3] === 'string' && st[3] !== '', `${id} ${String(st[1])}`).toBe(true);
      }
    }
    expect(gifts).toBeGreaterThan(20);
  });

  it('the announcement in the script uses the giver and still shows the item card', () => {
    const s = sim(openMap());
    s.g.script.start(s.g, [['say', 'Marta', 'Take this.'], ['give', 'ring:angler', 'test.gift', 'Marta']]);
    s.step(2);
    s.press('interact');
    s.step(40);
    s.press('interact');
    s.step(4);
    const d = s.g.script.dialog!;
    expect(d.speaker).toBe('');
    expect(d.pages.flat().join(' ')).toMatch(/^Marta gave you the /);
    expect(d.item).toBe('ring:angler');
  });

  it('a shopkeeper asks under a name plate, not with the name in the text', () => {
    let shops = 0;
    for (const [id, steps] of Object.entries(SCRIPTS)) {
      // Every keeper has words of his own for it, and other ones as things change: each of them is looked at.
      const asks = steps.filter((st) => st[0] === 'choice' && JSON.stringify(st[2]) === '[["Buy","buy"],["Talk","talk"]]');
      if (asks.length === 0) continue;
      shops++;
      for (const choice of asks) {
      expect(typeof choice[3] === 'string' && choice[3] !== '', id).toBe(true);
      // One box of one or two lines: the answers stand over it.
      expect(String(choice[1]).length, id).toBeGreaterThan(4);
      expect(dialogPages(String(choice[1]), true).length, `${id}: ${String(choice[1])}`).toBe(1);
      expect(dialogPages(String(choice[1]), true)[0]!.length, `${id}: ${String(choice[1])}`).toBeLessThanOrEqual(2);
      expect(String(choice[1]), id).toMatch(/^[A-Z].*[.?!]$/);
      expect(String(choice[1]), id).not.toContain(String(choice[3]));
      const s = sim(openMap());
      s.g.script.start(s.g, [choice, ['label', 'buy'], ['label', 'talk']]);
      s.step(2);
      expect(s.g.script.dialog!.speaker, id).toBe(choice[3]);
      expect(s.g.script.dialog!.options, id).toEqual(['Buy', 'Talk']);
      }
    }
    expect(shops).toBeGreaterThanOrEqual(10);
  });
});

describe('drops and the Cast button', () => {
  it('a drop over water, a pit or lava lands on the nearest floor instead', () => {
    for (const k of [TERRAIN.deep, TERRAIN.pit, TERRAIN.lava, TERRAIN.poison, TERRAIN.current]) {
      const m = openMap();
      for (let x = 4; x <= 6; x++) m.collision[cellIndex(m, x, 5)] = k;
      const s = sim(m);
      const at = s.g.dropSpot(5 * TILE + 4, 5 * TILE + 4);
      const tx = Math.floor((at.x + 4) / TILE);
      const ty = Math.floor((at.y + 4) / TILE);
      expect(s.g.terrain(tx, ty), `terrain ${k}`).toBe(TERRAIN.floor);
      expect(Math.abs(tx - 5) + Math.abs(ty - 5), `terrain ${k}`).toBe(1);
    }
    const s = sim(openMap());
    expect(s.g.dropSpot(83, 91)).toEqual({ x: 83, y: 91 });
  });

  it('Cast before the first spell says there are no spells yet', () => {
    const s = sim(openMap());
    s.g.save.progress.spells = [];
    s.g.save.spell = '';
    s.press('spell');
    expect(s.g.script.toasts).toEqual([NO_SPELLS]);
    s.press('spell');
    expect(s.g.script.toasts).toEqual([NO_SPELLS]);
  });
});
