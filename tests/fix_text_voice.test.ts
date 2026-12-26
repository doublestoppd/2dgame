// Voice pass after the playtest round: shopkeepers stop offering goods that
// are sold, the dog's two-gateway hints are short, Elder Maren says who to see
// instead of repeating the dog, and the three fishing quests end differently.

import { describe, expect, it } from 'vitest';
import quests from '../src/content/quests/quests.json';
import shops from '../src/content/shops/shops.json';
import story from '../src/content/scripts/story.json';
import veil from '../src/content/scripts/veil.json';
import { dialogPages } from '../src/game/script';
import { readScene, shippedMaps, sim, type Sim } from './helpers';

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
        for (const q of k.quests) s.g.save.quests[q] = 'done';
        for (const f of flags) s.g.setFlag(f);
        return s;
      };
      // Before anything is bought the first talk names every one-off.
      // (Corwin's stock line plays with his plank reminder instead; tests/fix_text_names.test.ts covers it.)
      const before = talk(fresh([]), k.script);
      if (k.shop !== 'wb_boatshop') for (const w of k.words) expect(before).toMatch(w);
      // Each one-off drops out of the talk when it is bought, and the others stay.
      once.forEach((index, n) => {
        const after = talk(fresh([`bought.${k.shop}.${index}`]), k.script);
        expect(after, after).not.toMatch(k.words[n]!);
        if (k.shop !== 'wb_boatshop') expect(after).toMatch(/tonics/);
        k.words.forEach((w, m) => { if (m !== n) expect(after).toMatch(w); });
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

  it('the two-gateway hints fit two boxes, name both places and do not share an opening', () => {
    const pairs: [string, RegExp, RegExp][] = [
      ['h1', /Overgrown Sanctuary.*north of Leafhollow/, /Sunken Palace.*Stillwater/],
      ['h2', /Forgotten Mines.*east of the town/, /Whispering Tower.*north of it/],
      ['h3', /Buried Citadel is north-east of Sunwell/, /Hollow Crypt is south-east of Reedbank/],
      ['h4', /Shattered Fortress is east of Emberstead/, /Fractured Temple.*Veil's Edge waystone/],
    ];
    const openings = new Set<string>();
    for (const [label, a, b] of pairs) {
      const h = hintAt(label);
      expect(h).toMatch(a);
      expect(h).toMatch(b);
      // The first pair has an order: the Sunken Palace lies in deep water, and the vest comes after the Sanctuary.
      expect(h).toMatch(label === 'h1' ? /\bfirst\b.*\bwait\b/ : /either|\bOr\b/);
      expect(h.length, h).toBeLessThanOrEqual(180);
      expect(dialogPages(h, true).length, h).toBeLessThanOrEqual(2);
      openings.add(h.split(' ').slice(0, 3).join(' '));
    }
    expect(openings.size).toBe(4);
  });

  it('Elder Maren names who to see, and does not repeat the dog word for word', () => {
    const s = sim(maps, 'wb_elder', 'door');
    const first = talk(s, 'town_wb_elder_maren');
    expect(first).toMatch(/elder thistlewane/);
    expect(first).toMatch(/brisa/);
    expect(first).toMatch(/overgrown sanctuary/);
    expect(first).toMatch(/sunken palace/);
    expect(first).not.toMatch(/either order/);
  });
});

describe('fishing quests', () => {
  const q = quests as unknown as Record<string, { stages: Record<string, string> }>;

  it('each giver does something different with the news', () => {
    const cases: [map: string, keeper: string, quest: string, fish: string, heard: RegExp][] = [
      ['sw_house1', 'town_sw_house1_garrow', 'q_sw_catch', 'mirror_carp', /you tell old garrow about the fish/],
      ['fw_house1', 'town_fw_house1_sunniva', 'q_fw_ice', 'frost_pike', /eskil, run and tell halvar and bjarn/],
      ['em_house1', 'town_em_house1_tavin', 'q_em_eel', 'cinder_eel', /Mira: a cinder eel\? all right, father/],
    ];
    for (const [map, keeper, quest, fish, heard] of cases) {
      const s = sim(maps, map, 'door');
      const offer = talk(s, keeper);
      expect(s.g.save.quests[quest]).toBe('fish');
      expect(offer.length).toBeGreaterThan(40);
      s.g.setFlag(`fish.${fish}`);
      const end = talk(s, keeper);
      expect(end, end).toMatch(heard);
      expect(s.g.save.quests[quest]).toBe('done');
    }
    expect(q.q_sw_catch!.stages.fish).toMatch(/what it looked like/);
    expect(q.q_fw_ice!.stages.fish).toMatch(/set its nets/);
    expect(q.q_em_eel!.stages.fish).toMatch(/tell his daughter Mira/);
  });
});

describe('the last scene', () => {
  it('has Vaelkor say plainly that he is beaten', () => {
    const lines = says((veil as unknown as Record<string, Steps>).veil_finale);
    expect(lines.join(' ')).not.toMatch(/Finish it, then|may as well end it|meet as friends/);
    expect(lines).toContain("I can't get up. Kill me, if that is what you came here for.");
  });
});
