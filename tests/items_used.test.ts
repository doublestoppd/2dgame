// Every item in the table can be had somewhere: a script, a shop, a chest or the ground gives it. One that nobody gives
// anymore is taken out of the table (and out of ITEM_ART in src/game/uikit.ts).

import { describe, expect, it } from 'vitest';
import { ITEMS, SCRIPTS, SHOPS } from '../src/game/data';
import { ITEM_ART, itemIcon } from '../src/game/uikit';
import { shippedMaps } from './helpers';
import { ITEMS_LEFT } from './unwritten_words';

describe('items', () => {
  it('can all be had, and have a picture', () => {
    const given = new Set<string>();
    // ("item:tonic", "item:tonic:2", "item:bait x3")
    const add = (spec: unknown): void => {
      const m = typeof spec === 'string' ? /^item:([a-z0-9_]+)/.exec(spec) : null;
      if (m) given.add(m[1]!);
    };
    for (const steps of Object.values(SCRIPTS)) for (const s of steps) if (s[0] === 'give') add(s[1]);
    for (const shop of Object.values(SHOPS)) for (const row of shop.stock) add(row.item);
    for (const m of shippedMaps().values()) for (const e of m.entities) for (const v of Object.values(e.props)) add(v);
    const ids = Object.keys(ITEMS);
    expect(ids.filter((id) => !given.has(id) && !(id in ITEMS_LEFT))).toEqual([]);
    expect(Object.keys(ITEMS_LEFT).filter((id) => given.has(id))).toEqual([]);
    expect([...given].filter((id) => !ids.includes(id))).toEqual([]);
    expect(ids.filter((id) => itemIcon(id, Number(ITEMS[id]!.heal ?? 0) > 0) === 'icon:item')).toEqual([]);
    expect([...ITEM_ART].filter((id) => !ids.includes(id))).toEqual([]);
  });
});
