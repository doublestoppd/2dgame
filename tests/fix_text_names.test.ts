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
import { acquireSpell, collectRelic, defeatBoss } from '../src/core/progression';
import { DUNGEONS, ITEMS } from '../src/game/data';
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
    // The hero answers him now, so he is a speaker too. Nobody else is.
    expect(new Set(speakers(steps(stillwater, 'town_sw_inn_tobin')))).toEqual(new Set(['Jasper', '{hero}']));
    expect(new Set(speakers(steps(willowbrook, 'quest_wb_dog_tobin')))).toEqual(new Set(['Jasper', '{hero}']));
    expect(says(steps(willowbrook, 'quest_wb_dog_remind')).join(' ')).toMatch(/ask Jasper at the Stillwater inn/);
    expect((quests as unknown as Record<string, { stages: Record<string, string> }>).q_wb_dog!.stages.fetch).toMatch(/\. Ask Jasper at the Stillwater inn/);
    expect(ROSTER.sw_inn!.tobin!.name).toBe('Jasper');
    for (const file of [stillwater, willowbrook, willowbrookTown, veil]) expect(everything(file)).not.toMatch(/\bTobin\b|\bTovin\b/);
    expect(JSON.stringify(quests)).not.toMatch(/\bTobin\b/);
  });

  it('the lamp keeper of the Veil is Keeper Arlen, and he gives none of the halls away', () => {
    const keeper = steps(veil, 'veil_keeper');
    expect(new Set(speakers(keeper))).toEqual(new Set(['Keeper Arlen']));
    expect(says(keeper).join(' ')).toMatch(/lamps/);
    expect(says(keeper).join(' ')).not.toMatch(/Flame|Frost|Telekinesis|Gale|Lightning|Revelation|Blink|Echo|Rift/);
  });

  it('the fish still reaches the dog: Nell asks, Jasper gives it, Nell rewards', () => {
    const home = sim(maps, 'wb_home', 'door');
    home.g.setFlag('has_wand');
    // On the evening of the light she has other things to ask first.
    expect(talk(home, 'town_wb_home_nell')).toMatch(/Nell: .*did you eat\?/i);
    expect(home.g.save.quests.q_wb_dog).toBeUndefined();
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

  it('Marta quotes no price but her own, and leaves what the bait does to the shop window', () => {
    const s = sim(maps, 'wb_tackle', 'door');
    s.g.save.quests.q_wb_lure = 'done';
    const said = talk(s, 'town_wb_tackle_marta');
    const bait = price('wb_tackle', (x) => JSON.stringify(x).includes('bait'));
    expect(bait).toBeGreaterThan(0);
    // She used to quote a price that was two tunings old. Any price she names must be the one on her shelf.
    for (const quoted of said.matchAll(/(\d+) crowns/g)) expect(Number(quoted[1])).toBe(bait);
    expect(said).not.toMatch(/bait/);
    expect(ITEMS.bait!.desc).toMatch(/bite sooner, and better ones come/);
  });

  it('Hobb quotes the price his heart fragment sells for, and what bait does once it is sold', () => {
    const fragment = price('wb_store', (x) => JSON.stringify(x).includes('fragment'));
    const s = sim(maps, 'wb_store', 'door');
    s.g.setFlag('met.wb_store_hobb'); // (first he wants to hear about the light)
    expect(talk(s, 'town_wb_store_hobb')).toContain(`${fragment} crowns`);
    s.g.setFlag('bought.wb_store.2');
    expect(talk(s, 'town_wb_store_hobb')).toMatch(/bite sooner with it, and you catch better ones/);
  });

  it('Marta sends him after a fish that lives in the lake, and does not promise more money for lake fish', () => {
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
    expect(said).toMatch(/got their lake back.*go up there for catfish/);
    expect(lake.map((f) => f.name)).toContain('Whiskered Catfish');
    expect(said).not.toMatch(/sells? for more|mirror carp/); // (the carp is Old Garrow's)
  });
});

describe('Corwin', () => {
  const during = (flags: string[]): string => {
    const s = sim(maps, 'wb_boatshop', 'door');
    s.g.save.quests.q_wb_boat = 'timber';
    for (const f of flags) s.g.setFlag(f);
    return talk(s, 'town_wb_boatshop_corwin');
  };

  it('says that his shop is open while his plank quest is, and does not recite the stock', () => {
    for (const said of [during([]), during([`bought.wb_boatshop.${shops.wb_boatshop.stock.findIndex((i) => i.item === 'ring:brook')}`])]) {
      expect(said).toMatch(/ironwood plank/);
      expect(said).toMatch(/still open/);
      expect(said).not.toMatch(/ring|tonics/);
    }
  });

  it('has no line that can never play', () => {
    const all = says(steps(willowbrookTown, 'town_wb_boatshop_corwin')).join(' ');
    expect(all).not.toMatch(/I build boats here|good weather for launching/);
    // Finished quest: the plank is in, the next time the last nail, then the paint dries, and then his brother is out in her.
    for (const [flags, set, words] of [[[], ['t.wb_boat_wet'], /the plank's in/], [[], [], /one more nail, and she's done/], [[], ['q.wb_boat.nail'], /the paint has to dry/], [['d01', 'd02', 'd03', 'd04'], ['q.wb_boat.nail'], /ned was out in her at six/]] as const) {
      const s = sim(maps, 'wb_boatshop', 'door');
      s.g.save.quests.q_wb_boat = 'done';
      let pr = s.g.save.progress;
      for (const f of set) s.g.setFlag(f);
      for (const id of flags) pr = collectRelic(defeatBoss(acquireSpell(pr, DUNGEONS.find((d) => d.id === id)!.spell), id), id);
      s.g.save.progress = pr;
      s.g.flagVer++;
      expect(talk(s, 'town_wb_boatshop_corwin')).toMatch(words);
    }
  });
});

describe('nobody in the market hall is a signpost', () => {
  it('neither Idris nor Zafira explains the way to the Buried Citadel: the log has it', () => {
    const idris = says(steps(sunwell, 'town_su_market_idris')).join(' ');
    expect(idris).not.toMatch(/north-?east|citadel/i);
    expect(idris).toMatch(/full when I left the well/);
    const s = sim(maps, 'su_market', 'door');
    s.g.save.quests.q_su_scarab = 'done';
    expect(talk(s, 'town_su_market_zafira')).not.toMatch(/north-?east|citadel/i);
  });
});
