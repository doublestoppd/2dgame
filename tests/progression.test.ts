import { describe, expect, it } from 'vitest';
import data from '../src/content/dungeons.json';
import {
  acquireSpell,
  canEnterDungeon,
  collectRelic,
  completedTiers,
  createProgress,
  defeatBoss,
  guaranteedSpells,
  hasSpell,
  isDungeonComplete,
  isFinaleUnlocked,
  isRelicAvailable,
  isTierUnlocked,
  relicCount,
  type DungeonDef,
  type ProgressState,
} from '../src/core/progression';

const defs: DungeonDef[] = data.dungeons;
const tier = (t: number): DungeonDef[] => defs.filter((d) => d.tier === t);

function complete(state: ProgressState, d: DungeonDef): ProgressState {
  return collectRelic(defeatBoss(acquireSpell(state, d.spell), d.id), d.id);
}
function completeTiers(upTo: number): ProgressState {
  return defs.filter((d) => d.tier <= upTo).reduce(complete, createProgress());
}

describe('dungeon data', () => {
  it('has eight dungeons in four pairs with eight distinct spells', () => {
    expect(defs).toHaveLength(8);
    for (const t of [1, 2, 3, 4]) expect(tier(t)).toHaveLength(2);
    expect(new Set(defs.map((d) => d.spell)).size).toBe(8);
    expect(new Set(defs.map((d) => d.id)).size).toBe(8);
  });
});

describe('start of the game', () => {
  const s = createProgress();
  it('opens only the first dungeon', () => {
    // The second of the first pair lies under deep water, and the vest comes after the first.
    for (const d of defs) expect(canEnterDungeon(defs, s, d.id)).toBe(d.id === 'd01');
    expect(isFinaleUnlocked(defs, s)).toBe(false);
    expect(relicCount(defs, s)).toBe(0);
  });
  it('refuses unknown dungeons', () => {
    expect(canEnterDungeon(defs, s, 'nope')).toBe(false);
  });
});

describe('dungeon completion', () => {
  const d = tier(1)[0]!;
  it('needs boss, rift and relic', () => {
    let s = createProgress();
    expect(isDungeonComplete(s, d.id)).toBe(false);
    s = defeatBoss(s, d.id);
    expect(s.dungeons[d.id]).toEqual({ bossDefeated: true, riftClosed: true, relicCollected: false });
    expect(isDungeonComplete(s, d.id)).toBe(false);
    expect(isRelicAvailable(s, d.id)).toBe(true);
    s = collectRelic(s, d.id);
    expect(isDungeonComplete(s, d.id)).toBe(true);
  });
  it('does not hand out the relic before the boss is defeated', () => {
    const s = collectRelic(createProgress(), d.id);
    expect(relicCount(defs, s)).toBe(0);
    expect(isDungeonComplete(s, d.id)).toBe(false);
  });
  it('never duplicates a relic or loses completion on re-entry', () => {
    const once = complete(createProgress(), d);
    const again = collectRelic(defeatBoss(once, d.id), d.id);
    expect(relicCount(defs, again)).toBe(1);
    expect(isDungeonComplete(again, d.id)).toBe(true);
    expect(isRelicAvailable(again, d.id)).toBe(false);
  });
  it('stays recoverable if play stops between boss defeat and relic pickup', () => {
    const saved = JSON.parse(JSON.stringify(defeatBoss(createProgress(), d.id))) as ProgressState;
    expect(isRelicAvailable(saved, d.id)).toBe(true);
    expect(isDungeonComplete(collectRelic(saved, d.id), d.id)).toBe(true);
  });
});

describe('paired tier gating: the first pair in order, every later pair in both orders', () => {
  for (const t of [1, 2, 3, 4]) {
    for (const order of t === 1 ? [[0, 1]] as const : [[0, 1], [1, 0]] as const) {
      const [first, second] = [tier(t)[order[0]]!, tier(t)[order[1]]!];
      it(`tier ${t}: ${first.name} then ${second.name}`, () => {
        let s = completeTiers(t - 1);
        expect(canEnterDungeon(defs, s, first.id)).toBe(true);
        expect(canEnterDungeon(defs, s, second.id)).toBe(t > 1);

        s = complete(s, first);
        // One dungeon of the pair is never enough for the next tier.
        expect(isTierUnlocked(defs, s, t + 1)).toBe(false);
        for (const next of tier(t + 1)) expect(canEnterDungeon(defs, s, next.id)).toBe(false);
        expect(isFinaleUnlocked(defs, s)).toBe(false);
        expect(canEnterDungeon(defs, s, second.id)).toBe(true);
        expect(completedTiers(defs, s)).toBe(t - 1);

        s = complete(s, second);
        expect(completedTiers(defs, s)).toBe(t);
        if (t < 4) {
          expect(isTierUnlocked(defs, s, t + 1)).toBe(true);
          for (const next of tier(t + 1)) expect(canEnterDungeon(defs, s, next.id)).toBe(true);
          for (const later of tier(t + 2)) expect(canEnterDungeon(defs, s, later.id)).toBe(false);
          expect(isFinaleUnlocked(defs, s)).toBe(false);
        } else {
          expect(isFinaleUnlocked(defs, s)).toBe(true);
          expect(relicCount(defs, s)).toBe(8);
        }
      });
    }
  }
});

describe('spells', () => {
  it('are kept when the dungeon is left unfinished, and never unlock a tier', () => {
    let s = createProgress();
    for (const d of tier(1)) s = acquireSpell(s, d.spell);
    expect(hasSpell(s, 'flame')).toBe(true);
    expect(hasSpell(s, 'frost')).toBe(true);
    expect(isTierUnlocked(defs, s, 2)).toBe(false);
    expect(relicCount(defs, s)).toBe(0);
  });
  it('a boss defeated without the relic does not unlock the next tier', () => {
    let s = createProgress();
    for (const d of tier(1)) s = defeatBoss(acquireSpell(s, d.spell), d.id);
    expect(isTierUnlocked(defs, s, 2)).toBe(false);
  });
  it('are stored identically whatever the acquisition order', () => {
    const a = acquireSpell(acquireSpell(createProgress(), 'frost'), 'flame');
    const b = acquireSpell(acquireSpell(acquireSpell(createProgress(), 'flame'), 'frost'), 'flame');
    expect(a.spells).toEqual(b.spells);
  });
  it('guaranteed spells per tier match the design table', () => {
    expect(guaranteedSpells(defs, 1)).toEqual([]);
    expect(guaranteedSpells(defs, 2)).toEqual(['flame', 'frost']);
    expect(guaranteedSpells(defs, 3)).toEqual(['flame', 'frost', 'gale', 'telekinesis']);
    expect(guaranteedSpells(defs, 4)).toEqual(['flame', 'frost', 'gale', 'lightning', 'revelation', 'telekinesis']);
    expect(guaranteedSpells(defs, 5)).toHaveLength(8);
  });
});

describe('final gate', () => {
  it('stays shut with seven of eight dungeons complete, whichever one is missing', () => {
    for (const missing of defs) {
      const s = defs.filter((d) => d !== missing).reduce(complete, createProgress());
      expect(isFinaleUnlocked(defs, s)).toBe(false);
    }
  });
  it('stays shut when the last relic is still uncollected', () => {
    const last = defs[7]!;
    const s = defeatBoss(defs.slice(0, 7).reduce(complete, createProgress()), last.id);
    expect(isFinaleUnlocked(defs, s)).toBe(false);
    expect(isFinaleUnlocked(defs, collectRelic(s, last.id))).toBe(true);
  });
  it('progress survives a save/load round trip', () => {
    const s = completeTiers(2);
    const loaded = JSON.parse(JSON.stringify(s)) as ProgressState;
    expect(loaded).toEqual(s);
    expect(isTierUnlocked(defs, loaded, 3)).toBe(true);
    expect(isTierUnlocked(defs, loaded, 4)).toBe(false);
  });
});

describe('the road through the game', () => {
  it('dungeon 1, the vest, dungeon 2, then the pairs in either order', () => {
    for (const flip of [false, true]) {
      let s = createProgress();
      const open = (): string[] => defs.filter((d) => canEnterDungeon(defs, s, d.id) && !isDungeonComplete(s, d.id)).map((d) => d.id);
      expect(open()).toEqual(['d01']);
      s = complete(s, defs.find((d) => d.id === 'd01')!);
      expect(open()).toEqual(['d02']);
      s = complete(s, defs.find((d) => d.id === 'd02')!);
      for (const t of [2, 3, 4]) {
        const pair = flip ? [...tier(t)].reverse() : tier(t);
        expect(open().sort()).toEqual(pair.map((d) => d.id).sort());
        s = complete(s, pair[0]!);
        expect(open()).toEqual([pair[1]!.id]);
        s = complete(s, pair[1]!);
      }
      expect(isFinaleUnlocked(defs, s)).toBe(true);
    }
  });
});
