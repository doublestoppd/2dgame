// Voice pass after the playtest round: shopkeepers stop offering goods that
// are sold, the dog's hints are short and name one gateway each, Elder Maren says who to see
// instead of repeating the dog, and the three fishing quests end differently.

import { describe, expect, it } from 'vitest';
import quests from '../src/content/quests/quests.json';
import shops from '../src/content/shops/shops.json';
import story from '../src/content/scripts/story.json';
import veil from '../src/content/scripts/veil.json';
import { acquireSpell, collectRelic, defeatBoss } from '../src/core/progression';
import { DUNGEONS } from '../src/game/data';
import { mainGoal } from '../src/game/goals';
import { dialogPages } from '../src/game/script';
import { readScene, shippedMaps, sim, type Sim } from './helpers';
import sceneVaelkor from '../src/content/scenes/d_vaelkor';

const maps = shippedMaps();
type Steps = (string | number | unknown[])[][];
const says = (steps: unknown): string[] => (steps as Steps).filter((s) => s[0] === 'say').map((s) => String(s[2]));

/** Runs a script with nobody watching and returns everything said, lower case. */
function talk(s: Sim, script: string): string {
  s.g.run(script);
  return readScene(s, (_prompt, options) => Math.max(0, options.indexOf('Talk'))).join(' ');
}

describe('shop talk', () => {
  // shop, keeper script, flags that make the keeper's other lines play, side quests to put out of the way, and what each one-off is called.
  const keepers: { shop: string; script: string; later: string[]; quests: string[]; words: RegExp[] }[] = [
    { shop: 'wb_store', script: 'town_wb_store_hobb', later: [], quests: [], words: [/heart fragment/] },
    { shop: 'wb_boatshop', script: 'town_wb_boatshop_corwin', later: [], quests: ['q_wb_boat'], words: [/ring/] },
    { shop: 'lh_shop', script: 'town_lh_shop_burrlin', later: ['restored.d01'], quests: ['q_lh_burrow'], words: [/ring/] },
    { shop: 'sw_shop', script: 'town_sw_shop_quill', later: ['restored.d02'], quests: [], words: [/ring/, /heart fragment/] },
    { shop: 'sh_shop', script: 'town_sh_shop_kessa', later: ['restored.d03'], quests: [], words: [/ring/] },
    { shop: 'fw_shop', script: 'town_fw_shop_yorick', later: ['restored.d04'], quests: [], words: [/ring/] },
    { shop: 'su_market', script: 'town_su_market_zafira', later: ['restored.d05'], quests: ['q_su_scarab'], words: [/ring/, /heart fragment/] },
    { shop: 'rb_shop', script: 'town_rb_shop_sedge', later: ['restored.d06'], quests: [], words: [/ring/] },
    { shop: 'em_shop', script: 'town_em_shop_cinda', later: ['restored.d07'], quests: [], words: [/bulwark band/] },
  ];

  it('covers every shop that sells a one-off', () => {
    const withOnce = Object.entries(shops as unknown as Record<string, { stock?: { once?: boolean }[] }>).filter(([, v]) => v.stock?.some((x) => x.once)).map(([k]) => k);
    expect(keepers.map((k) => k.shop).sort()).toEqual(withOnce.sort());
  });

  for (const k of keepers) {
    it(`${k.script} mentions a one-off only while it is still for sale`, () => {
      const stock = (shops as unknown as Record<string, { stock: { once?: boolean }[] }>)[k.shop]!.stock;
      const once = stock.map((x, i) => (x.once ? i : -1)).filter((i) => i >= 0);
      expect(once.length).toBe(k.words.length);
      const fresh = (flags: string[]): Sim => {
        const s = sim(maps, k.shop, 'door');
        s.g.setFlag('met.wb_store_hobb'); // (first he wants to hear about the light)
        for (const q of k.quests) s.g.save.quests[q] = 'done';
        for (const f of flags) s.g.setFlag(f);
        return s;
      };
      // The shop window shows the goods, so only the first shop of the game also names its one-off.
      // Nobody recites the stock ("I've got tonics, bait and ...").
      const before = talk(fresh([]), k.script);
      expect(before.length).toBeGreaterThan(20);
      if (k.shop === 'wb_store') for (const w of k.words) expect(before).toMatch(w);
      else for (const w of [...k.words, /tonics(,| and) (golden tonics and )?bait/, /bait(,| and) tonics/]) expect(before, before).not.toMatch(w);
      once.forEach((index, n) => {
        const after = talk(fresh([`bought.${k.shop}.${index}`]), k.script);
        expect(after, after).not.toMatch(k.words[n]!);
      });
      // With everything bought, no state of the town brings a sold one-off back.
      const all = once.map((i) => `bought.${k.shop}.${i}`);
      for (const state of [[], k.later]) {
        const after = talk(fresh([...all, ...state]), k.script);
        expect(after.length).toBeGreaterThan(20);
        for (const w of k.words) expect(after, after).not.toMatch(w);
      }
    });
  }
});

describe('directions', () => {
  const dog = (story as unknown as Record<string, Steps>).dog_talk!;
  const hintAt = (label: string): string => {
    const at = dog.findIndex((s) => s[0] === 'label' && s[1] === label);
    return String(dog.slice(at).find((s) => s[0] === 'say')![2]);
  };

  it('each hint names one gateway and the town it is by in two boxes, and the quest log has the exact way', () => {
    const all = ['Overgrown Sanctuary', 'Sunken Palace', 'Forgotten Mines', 'Whispering Tower', 'Buried Citadel', 'Hollow Crypt', 'Shattered Fortress', 'Fractured Temple'];
    // Oswin is not a signpost: the compass bearings are in the quest log.
    const goals: [string, string, RegExp, string, RegExp][] = [
      ['h1', 'Overgrown Sanctuary', /Leafhollow/, 'd01', /just northeast of Leafhollow/], ['h1_b', 'Sunken Palace', /Stillwater/, 'd02', /in the lake by Stillwater/],
      ['h2', 'Forgotten Mines', /Stonehaven/, 'd03', /just east of Stonehaven/], ['h2_b', 'Whispering Tower', /Frostwick/, 'd04', /just north of Frostwick/],
      ['h3', 'Buried Citadel', /Sunwell/, 'd05', /just northeast of Sunwell/], ['h3_b', 'Hollow Crypt', /Reedbank/, 'd06', /just southeast of Reedbank/],
      ['h4', 'Shattered Fortress', /Emberstead/, 'd07', /just east of Emberstead/], ['h4_b', 'Fractured Temple', /as far east as you can go/i, 'd08', /in the far east/],
    ];
    for (const [label, place, where, id, exact] of goals) {
      const h = hintAt(label);
      expect(all.filter((p) => h.includes(p)), h).toEqual([place]);
      expect(h).toMatch(where);
      expect(h, 'a bearing from a town belongs in the log').not.toMatch(/(north|south|east|west) of [A-Z]/);
      const s = sim(maps, 'overworld', 'start');
      let pr = s.g.save.progress;
      for (const d of DUNGEONS.filter((o) => Number(o.id.slice(1)) < Number(id.slice(1)))) pr = collectRelic(defeatBoss(acquireSpell(pr, d.spell), d.id), d.id);
      s.g.save.progress = pr;
      s.g.flagVer++;
      expect(mainGoal(s.g).text).toContain(place);
      expect(mainGoal(s.g).text).toMatch(exact);
      expect(dialogPages(h, true).length, h).toBeLessThanOrEqual(2);
    }
  });

  it('Elder Maren names who to see, and does not repeat the dog word for word', () => {
    const places = [/leafhollow/, /stillwater/, /stonehaven/, /frostwick/, /sunwell/, /reedbank/, /emberstead/];
    // Aetherstones collected, who she sends the hero to, and where that person lives. One place at a time.
    const visits: [relics: number, who: RegExp, where: RegExp, also: RegExp[]][] = [
      [0, /elder thistlewane/, /leafhollow/, []],
      [1, /harbormaster/, /stillwater/, []],
      [2, /brakka/, /stonehaven/, [/stillwater/]], // north of Stillwater, where he has just been
      [3, /hilde/, /frostwick/, []],
      [4, /halvenne/, /sunwell/, [/stillwater/]],
      [5, /elder wenna/, /reedbank/, []],
      [6, /dagny/, /emberstead/, []],
    ];
    for (const [count, who, where, also] of visits) {
      const s = sim(maps, 'wb_elder', 'door');
      let pr = s.g.save.progress;
      for (const d of DUNGEONS.slice(0, count)) pr = collectRelic(defeatBoss(acquireSpell(pr, d.spell), d.id), d.id);
      s.g.save.progress = pr;
      s.g.flagVer++;
      const said = talk(s, 'town_wb_elder_maren');
      expect(said).toMatch(who);
      expect(said).toMatch(where);
      const others = places.filter((p) => String(p) !== String(where) && !also.some((a) => String(a) === String(p)));
      for (const p of others) expect(said, said).not.toMatch(p);
      expect(said).not.toMatch(/either order/);
    }
  });
});

describe('fishing quests', () => {
  const q = quests as unknown as Record<string, { stages: Record<string, string> }>;

  it('each giver does something different with the news', () => {
    const cases: [map: string, keeper: string, quest: string, fish: string, heard: RegExp][] = [
      ['sw_house1', 'town_sw_house1_garrow', 'q_sw_catch', 'mirror_carp', /you tell old garrow about the fish/],
      ['fw_house1', 'town_fw_house1_sunniva', 'q_fw_ice', 'frost_pike', /eskil! go tell torsten! no, tell him i caught it/],
      ['em_house1', 'town_em_house1_tavin', 'q_em_eel', 'cinder_eel', /Mira: i heard him\. fine\. you get the rods/],
    ];
    for (const [map, keeper, quest, fish, heard] of cases) {
      const s = sim(maps, map, 'door');
      s.g.setFlag('restored.d02'); // nobody fishes the black lake
      const offer = talk(s, keeper);
      expect(s.g.save.quests[quest]).toBe('fish');
      expect(offer.length).toBeGreaterThan(40);
      s.g.setFlag(`fish.${fish}`);
      const end = talk(s, keeper);
      expect(end, end).toMatch(heard);
      expect(s.g.save.quests[quest]).toBe('done');
    }
    expect(q.q_sw_catch!.stages.fish).toMatch(/what it looked like/);
    expect(q.q_fw_ice!.stages.fish).toMatch(/puts a net out/);
    expect(q.q_em_eel!.stages.fish).toMatch(/make sure Mira hears it/);
  });
});

describe('the last scene', () => {
  it('has Vaelkor say plainly that he is beaten', () => {
    const lines = says((veil as unknown as Record<string, Steps>).veil_finale);
    expect(lines.join(' ')).not.toMatch(/Finish it, then|may as well end it|meet as friends/);
    expect(JSON.stringify(sceneVaelkor)).toContain('Let me speak to Ysmere first. She will have to move them without me.');
  });
});
