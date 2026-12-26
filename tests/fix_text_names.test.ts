// Third text pass: names that were one letter apart, lines that quoted old
// prices, and a shopkeeper who never said what he sold.

import { describe, expect, it } from 'vitest';
import fish from '../src/content/fish/fish.json';
import quests from '../src/content/quests/quests.json';
import shops from '../src/content/shops/shops.json';
import stillwater from '../src/content/scripts/town_stillwater.json';
import sunwell from '../src/content/scripts/town_sunwell.json';
import willowbrookTown from '../src/content/scripts/town_willowbrook.json';
import willowbrook from '../src/content/scripts/quest_willowbrook.json';
import veil from '../src/content/scripts/veil.json';
import { ROSTER } from '../content-src/towns/roster';
import { readScene, shippedMaps, sim, type Sim } from './helpers';

const maps = shippedMaps();
type Steps = (string | number | unknown[])[][];
const steps = (file: unknown, id: string): Steps => (file as Record<string, Steps>)[id]!;
const says = (s: Steps): string[] => s.filter((x) => x[0] === 'say').map((x) => String(x[2]));
const speakers = (s: Steps): string[] => s.filter((x) => x[0] === 'say').map((x) => String(x[1]));
const everything = (file: unknown): string =>
  Object.entries(file as Record<string, Steps>).filter(([id]) => !id.startsWith('_')).flatMap(([, s]) => [...says(s), ...speakers(s)]).join(' ');
const talk = (s: Sim, script: string): string => {
  s.g.run(script);
  return readScene(s, (_prompt, options) => Math.max(0, options.indexOf('Talk'))).join(' ');
};

describe('names that were too close', () => {
  it('the Stillwater trader is Jasper wherever he speaks or is named, under his old script ids', () => {
    expect(new Set(speakers(steps(stillwater, 'town_sw_inn_tobin')))).toEqual(new Set(['Jasper']));
    expect(new Set(speakers(steps(willowbrook, 'quest_wb_dog_tobin')))).toEqual(new Set(['Jasper']));
    expect(says(steps(willowbrook, 'quest_wb_dog_remind')).join(' ')).toMatch(/ask Jasper at the Stillwater inn/);
    expect((quests as unknown as Record<string, { stages: Record<string, string> }>).q_wb_dog!.stages.fetch).toMatch(/^Ask Jasper at the Stillwater inn/);
    expect(ROSTER.sw_inn!.tobin!.name).toBe('Jasper');
    for (const file of [stillwater, willowbrook, willowbrookTown, veil]) expect(everything(file)).not.toMatch(/\bTobin\b|\bTovin\b/);
    expect(JSON.stringify(quests)).not.toMatch(/\bTobin\b/);
  });

  it('the lamp keeper of the Veil is Keeper Arlen and still gives the four spell pairs', () => {
    const keeper = steps(veil, 'veil_keeper');
    expect(new Set(speakers(keeper))).toEqual(new Set(['Keeper Arlen']));
    expect(says(keeper).join(' ')).toMatch(/Flame and Frost.*Telekinesis and Gale.*Lightning and Revelation.*Blink and Rift/);
  });

  it('the fish still reaches the dog: Nell asks, Jasper gives it, Nell rewards', () => {
    const home = sim(maps, 'wb_home', 'door');
    home.g.setFlag('has_wand');
    expect(talk(home, 'town_wb_home_nell')).toMatch(/Nell: .*ask jasper at the inn/i);
    expect(home.g.save.quests.q_wb_dog).toBe('fetch');
    const inn = sim(maps, 'sw_inn', 'door');
    inn.g.save.quests.q_wb_dog = 'fetch';
    const got = talk(inn, 'town_sw_inn_tobin');
    expect(got).toMatch(/Jasper: /);
    expect(inn.g.flag('q.wb_dog.item')).toBe(true);
  });
});

describe('lines that quote the tuning', () => {
  const stockOf = (shop: string): { item?: string; price: number }[] =>
    (shops as unknown as Record<string, { stock: { item?: string; price: number }[] }>)[shop]!.stock;
  const price = (shop: string, what: (s: Record<string, unknown>) => boolean): number =>
    (stockOf(shop) as unknown as Record<string, unknown>[]).filter(what).map((s) => Number(s.price))[0]!;

  it('Marta says both things the bait does and quotes no price but her own', () => {
    const s = sim(maps, 'wb_tackle', 'door');
    s.g.save.quests.q_wb_lure = 'done';
    const said = talk(s, 'town_wb_tackle_marta');
    const bait = price('wb_tackle', (x) => JSON.stringify(x).includes('bait'));
    expect(bait).toBeGreaterThan(0);
    // She used to quote a price that was two tunings old. Any price she names must be the one on her shelf.
    for (const quoted of said.matchAll(/(\d+) crowns/g)) expect(Number(quoted[1])).toBe(bait);
    expect(said).toMatch(/i sell fine bait/);
    expect(said).toMatch(/bite sooner/);
    expect(said).toMatch(/better fish bite more often/);
  });

  it('Hobb quotes the price his heart fragment sells for, and what bait does once it is sold', () => {
    const fragment = price('wb_store', (x) => JSON.stringify(x).includes('fragment'));
    expect(talk(sim(maps, 'wb_store', 'door'), 'town_wb_store_hobb')).toContain(`${fragment} crowns`);
    const s = sim(maps, 'wb_store', 'door');
    s.g.setFlag('bought.wb_store.2');
    expect(talk(s, 'town_wb_store_hobb')).toMatch(/bite sooner on the bait, and you catch better ones/);
  });

  it('Marta only promises more for the one lake fish that is worth more than every river fish', () => {
    const tables = fish as unknown as Record<string, unknown>;
    const worth = (water: string): { name: string; price: number }[] => {
      const out: { name: string; price: number }[] = [];
      const visit = (v: unknown): void => {
        if (Array.isArray(v)) v.forEach(visit);
        else if (v && typeof v === 'object') {
          const o = v as Record<string, unknown>;
          if (typeof o.name === 'string' && typeof o.crowns === 'number') out.push({ name: o.name, price: o.crowns });
          else Object.values(o).forEach(visit);
        }
      };
      visit(tables[water]);
      return out;
    };
    const river = worth('common');
    const lake = worth('lake');
    expect(river.length).toBeGreaterThan(0);
    expect(lake.length).toBeGreaterThan(0);
    const best = Math.max(...river.map((f) => f.price));
    expect(lake.filter((f) => f.price > best).map((f) => f.name)).toEqual(['Mirror Carp']);
    const s = sim(maps, 'wb_tackle', 'door');
    s.g.save.quests.q_wb_lure = 'done';
    s.g.setFlag('restored.d02');
    const said = talk(s, 'town_wb_tackle_marta');
    expect(said).toMatch(/a mirror carp from the lake sells for more than any river fish/);
    expect(said).not.toMatch(/lake fish sell for more/);
  });
});

describe('Corwin', () => {
  const during = (flags: string[]): string => {
    const s = sim(maps, 'wb_boatshop', 'door');
    s.g.save.quests.q_wb_boat = 'timber';
    for (const f of flags) s.g.setFlag(f);
    return talk(s, 'town_wb_boatshop_corwin');
  };

  it('says what he sells while his plank quest is open, and drops the ring once it is bought', () => {
    const before = during([]);
    expect(before).toMatch(/ironwood plank/);
    expect(before).toMatch(/i sell bait, tonics and a ring that helps you swim/);
    const after = during(['bought.wb_boatshop.0']);
    expect(after).toMatch(/ironwood plank/);
    expect(after).toMatch(/i sell bait and tonics\./);
    expect(after).not.toMatch(/ring/);
  });

  it('has no line that can never play', () => {
    const all = says(steps(willowbrookTown, 'town_wb_boatshop_corwin')).join(' ');
    expect(all).not.toMatch(/I build boats here|good weather for launching/);
    // Finished quest: both states of the ring still have a line.
    for (const flags of [[], ['bought.wb_boatshop.0']]) {
      const s = sim(maps, 'wb_boatshop', 'door');
      s.g.save.quests.q_wb_boat = 'done';
      for (const f of flags) s.g.setFlag(f);
      expect(talk(s, 'town_wb_boatshop_corwin')).toMatch(/i still sell bait/);
    }
  });
});

describe('directions said once per room', () => {
  it('Idris leaves the way to the Buried Citadel to Zafira beside him', () => {
    const idris = says(steps(sunwell, 'town_su_market_idris')).join(' ');
    expect(idris).not.toMatch(/north-east/);
    expect(idris).toMatch(/half of it spills/);
    const s = sim(maps, 'su_market', 'door');
    s.g.save.quests.q_su_scarab = 'done';
    expect(talk(s, 'town_su_market_zafira')).toMatch(/buried citadel, north-east of here/);
  });
});
