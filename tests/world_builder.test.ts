// What the builder of the overworld refuses, and that it says so plainly.

import { describe, expect, it } from 'vitest';
import { ATLAS, composeWorld, defineRegion, type Region, type Screen } from '../content-src/world/compose';
import { REGIONS } from '../content-src/world/regions';
import { standIn } from '../content-src/world/standin';
import { spread } from '../content-src/world/stamps';

const south = REGIONS.south!;
const home = south.screens.H10!;
/** The errors about H10 when it is written like this. */
const errors = (screen: Partial<Screen>, id = 'H10', region: Partial<Region> = {}): string[] =>
  composeWorld([defineRegion({ ...south, screens: { [id]: { ...home, ...screen } }, ...region })]).problems.filter((p) => !p.warning && p.screen === id).map((p) => p.text);
const rows = (change: Record<number, string>): string[] => home.map.map((r, i) => change[i] ?? r);

describe('the builder of the overworld', () => {
  it('takes what is written now without a complaint, and stands in for the rest', () => {
    const w = composeWorld(Object.values(REGIONS));
    expect(w.problems.filter((p) => !p.warning)).toEqual([]);
    expect([w.map.width, w.map.height]).toEqual([160, 108]);
    expect(w.standIns.every((id) => !Object.values(REGIONS).some((r) => r.screens[id]))).toBe(true);
    // Every stand-in keeps the atlas: openings, entities, enemies.
    expect(composeWorld([]).problems.filter((p) => !p.warning)).toEqual([]);
  });

  it('wrong size', () => {
    expect(errors({ map: home.map.slice(1) })[0]).toMatch(/`map` has 8 rows, it needs 9/);
    expect(errors({ map: rows({ 5: '::::::W::' }) })[0]).toMatch(/row 5 .* is 9 wide, it needs 10/);
    expect(errors({ top: ['..........'] })[0]).toMatch(/`top` has 1 rows/);
  });

  it('a character, tile, id or screen nobody knows', () => {
    expect(errors({ map: rows({ 6: '.,::.?.:::' }) })[0]).toMatch(/row 6, column 5: the legend has no "\?"/);
    expect(errors({ stamps: [...home.stamps!, spread('gras', [4, 5])] })[0]).toMatch(/there is no tile "gras"/);
    expect(errors({ put: [['sign_nowhere', 4, 5]] })[0]).toMatch(/"sign_nowhere" is not in the catalogue/);
    expect(errors({ put: [['frag_02', 4, 5]] })[0]).toMatch(/"frag_02" belongs on J10/);
    expect(composeWorld([{ ...south, screens: { A1: home } }]).problems.some((p) => p.screen === 'A1' && /no such screen/.test(p.text))).toBe(true);
    expect(composeWorld([{ ...south, screens: { K8: standIn('K8') } }]).problems.some((p) => p.screen === 'K8' && /belongs to region 4, not 1/.test(p.text))).toBe(true);
  });

  it('a border that does not match the neighbour, closed or open', () => {
    expect(errors({ map: rows({ 5: ':::::::::T' }) }).join('\n')).toMatch(/east border, cell \(9, 5\) is blocked, but the way to I10 is open there/);
    expect(errors({ map: rows({ 3: '.....,:::.' }) }).join('\n')).toMatch(/east border, cell \(9, 3\) is open, but I10 is closed there \(the opening is 4 to 6\)/);
  });

  it('a tile of arrival that is blocked or watched', () => {
    expect(errors({ map: rows({ 5: '::::::::T:' }) }).join('\n')).toMatch(/\(8, 5\) is blocked: the tile behind an opening \(to I10\) stays clear/);
    expect(errors({ foes: [['meadow_slime', 8, 5]] }).join('\n')).toMatch(/h10_meadow_slime_1 stands at \(8, 5\), where the hero arrives from I10/);
    expect(errors({ add: [['chest', 'box', 1, 5, { item: 'crowns:1' }]] }).join('\n')).toMatch(/h10_box blocks \(1, 5\), where the hero arrives from G10/);
  });

  it('something required that is missing, or placed where nobody can stand', () => {
    expect(errors({ stamps: home.stamps!.slice(1) }).join('\n')).toMatch(/"to_wb_home" is missing: the atlas places it on this screen/);
    const cove = south.screens.J10!;
    expect(errors({ ...cove, put: cove.put!.filter((p) => p[0] !== 'frag_02') }, 'J10').join('\n')).toMatch(/"frag_02" is missing/);
    expect(errors({ ...cove, put: cove.put!.map((p) => (p[0] === 'frag_02' ? ['frag_02', 6, 1] as const : p)) }, 'J10').join('\n')).toMatch(/frag_02 at \(6, 1\) is on ground nobody can stand on \(water\)/);
  });

  it('a stamp or a thing that sticks out of its screen', () => {
    expect(errors({ stamps: [...home.stamps!, spread('fence', [10, 2])] })[0]).toMatch(/sticks out of the screen at \(10, 2\)/);
    expect(errors({ add: [['patch', 'x', 9, 4, { cond: 'x', terrain: 0 }, 2, 1]] })[0]).toMatch(/outside the screen/);
  });

  it('hints when a guard guards nothing', () => {
    const cove = south.screens.J10!;
    const w = composeWorld([{ ...south, screens: { J10: { ...cove, map: cove.map.map((r, i) => (i === 3 ? 'b...w....r' : r)) } } }]);
    expect(w.problems.filter((p) => p.screen === 'J10').map((p) => p.text).join('\n')).toMatch(/frag_02 can be reached on foot, but cork vest should guard it/);
  });

  it('gives every screen of the atlas what its neighbour gives back', () => {
    const next = { n: [0, -1, 's'], e: [1, 0, 'w'], s: [0, 1, 'n'], w: [-1, 0, 'e'] } as const;
    for (const [id, a] of Object.entries(ATLAS)) {
      for (const [side, [dx, dy, back]] of Object.entries(next) as ['n' | 'e' | 's' | 'w', readonly [number, number, 'n' | 'e' | 's' | 'w']][]) {
        const to = `${String.fromCharCode(id.charCodeAt(0) + dx)}${Number(id.slice(1)) + dy}`;
        expect(ATLAS[to]?.exits[back] ?? null, `${id} ${side}`).toEqual(a.exits[side] ?? null);
      }
    }
  });
});
