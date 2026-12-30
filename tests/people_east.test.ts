// The people of Stonehaven, Frostwick, Sunwell and Emberstead: everybody has something of his own to say while his town is in
// trouble, something else afterward, and something else again at the very end; no two of them say the same thing; and nobody
// talks longer than one can stand to read.

import { describe, expect, it } from 'vitest';
import { QUESTS, SCRIPTS } from '../src/game/data';
import { dialogPages } from '../src/game/script';
import { readScene, shippedMaps, sim, type Sim } from './helpers';

const maps = shippedMaps();
/** script, map, flag of the ruin by his town. */
const PEOPLE: [script: string, map: string, ruin: string, name: string][] = [
  ...['forge_dorrum:Dorrum', 'shop_kessa:Kessa', 'hall_brakka:Warden Brakka', 'hall_olm:Olm'].map((p): [string, string, string, string] => [`town_sh_${p.split(':')[0]}`, `sh_${p.split('_')[0]}`, 'd03', p.split(':')[1]!]),
  ...['granit:Granit', 'slate:Slate', 'arn:Arn', 'pebble:Pebble', 'tessa:Tessa'].map((p): [string, string, string, string] => [`town_stonehaven_${p.split(':')[0]}`, 'overworld', 'd03', p.split(':')[1]!]),
  ...['inn_hilde:Hilde', 'inn_brannoch:Old Brannoch', 'shop_yorick:Yorick', 'house1_sunniva:Sunniva', 'house1_mika:Eskil'].map((p): [string, string, string, string] => [`town_fw_${p.split(':')[0]}`, `fw_${p.split('_')[0]}`, 'd04', p.split(':')[1]!]),
  ...['inga:Inga', 'bjarn:Bjarn', 'odda:Little Odda', 'halvar:Torsten'].map((p): [string, string, string, string] => [`town_frostwick_${p.split(':')[0]}`, 'overworld', 'd04', p.split(':')[1]!]),
  ...['market_zafira:Zafira', 'market_idris:Idris', 'sage_halvenne:Sage Halvenne', 'house1_nadim:Nadim', 'house1_sefa:Auntie Sefa'].map((p): [string, string, string, string] => [`town_su_${p.split(':')[0]}`, `su_${p.split('_')[0]}`, 'd05', p.split(':')[1]!]),
  ...['azim:Azim', 'nerith:Nerith', 'dalia:Dalia', 'kesh:Kesh', 'ilse:Ilse'].map((p): [string, string, string, string] => [`town_sunwell_${p.split(':')[0]}`, 'overworld', 'd05', p.split(':')[1]!]),
  ...['forge_valka:Forgemaster Dagny', 'forge_bruno:Bruno', 'shop_cinda:Cinda', 'house1_tavin:Old Tavin', 'house1_mira:Mira'].map((p): [string, string, string, string] => [`town_em_${p.split(':')[0]}`, `em_${p.split('_')[0]}`, 'd07', p.split(':')[1]!]),
  ...['ulla:Smith Ulla', 'ashby:Ashby', 'garnet:Garnet', 'bryn:Bryn'].map((p): [string, string, string, string] => [`town_emberstead_${p.split(':')[0]}`, 'overworld', 'd07', p.split(':')[1]!]),
];
const TOWNS = /^town_(stonehaven|frostwick|sunwell|emberstead|sh|fw|su|em)_/;
const MINE_Q = /^q_(sh|fw|su|em)_/;
const SCENES = ['brakka_board', 'slate_rest', 'slate_tag', 'arn_tongs', 'brannoch_wand', 'halvenne_letter', 'halvenne_camp'];
const mine = Object.entries(SCRIPTS).filter(([id]) => TOWNS.test(id) || /^quest_(sh|fw|su|em)_/.test(id) || SCENES.includes(id));
const words = (steps: readonly unknown[][]): string[] => steps.filter((s) => s[0] === 'say').map((s) => String(s[2]));

/** What he says from now on: talked to until nothing new comes. */
function settled(s: Sim, script: string): string {
  let last = '';
  for (let i = 0; i < 9; i++) {
    s.g.run(script);
    last = readScene(s, (_p, options) => Math.max(0, options.indexOf('Talk'))).join(' ');
  }
  return last;
}
/** What each of them wants of the hero. */
const WANTS: Record<string, string[]> = { Dorrum: ['q_sh_ore', 'q_sh_stove'], Arn: ['q_sh_ore'], Granit: ['q_sh_warden'], Sunniva: ['q_fw_ice'], Zafira: ['q_su_scarab'], Ilse: ['q_su_scarab'], Nadim: ['q_su_well'], 'Old Tavin': ['q_em_eel'], 'Old Brannoch': ['q_fw_apprentice'], 'Sage Halvenne': ['q_fw_apprentice'] };
/** A game in which that is out of the way, so that he talks about what he thinks and not about what he wants. */
function game(map: string, name: string, flags: string[]): Sim {
  const s = sim(maps, map, map === 'overworld' ? 'start' : 'door');
  for (const q of WANTS[name] ?? []) s.g.save.quests[q] = 'done';
  for (const f of ['seen.brakka_board', 'seen.brannoch_wand', 'seen.halvenne_letter', 'seen.halvenne_camp', 'seen.slate_tag', ...flags]) s.g.setFlag(f);
  return s;
}

describe('everybody in the four towns of the east', () => {
  it('is on this list', () => {
    expect(Object.keys(SCRIPTS).filter((id) => TOWNS.test(id)).sort()).toEqual(PEOPLE.map((p) => p[0]).sort());
  });
  it.each(PEOPLE)('%s has a line before, a line after and a last line, all different', (script, map, ruin, name) => {
    const said = [[], [`restored.${ruin}`], [`restored.${ruin}`, 'ending.release', 'ending_seen']].map((f) => settled(game(map, name, f), script));
    for (const t of said) expect(t).toContain(`${name}: `);
    // (Slate is in the mine before. With the others it is their own quest that makes the difference, not the ruin: next test.)
    if (!['Slate', 'Ilse', 'Arn', 'Sunniva', 'Nadim', 'Kesh'].includes(name)) expect(said[0], said[0]).not.toBe(said[1]);
    expect(said[2]).not.toBe(said[1]);
    expect(said[2]).not.toBe(said[0]);
  });
  it.each([['Arn', 'town_stonehaven_arn', 'q_sh_ore'], ['Ilse', 'town_sunwell_ilse', 'q_su_scarab'], ['Nadim', 'town_su_house1_nadim', 'q_su_well'], ['Kesh', 'town_sunwell_kesh', 'q_su_scarab'], ['Sunniva', 'town_fw_house1_sunniva', 'q_fw_ice'], ['Torsten', 'town_frostwick_halvar', 'q_fw_ice'], ['Mira', 'town_em_house1_mira', 'q_em_eel'], ['Bruno', 'town_em_forge_bruno', 'q_em_quench'], ['Idris', 'town_su_market_idris', 'q_su_well']])('%s talks differently when the quest is done', (_name, script, quest) => {
    const at = (done: boolean): string => {
      const s = sim(maps, 'wb_home', 'door');
      if (done) s.g.save.quests[quest] = 'done';
      return settled(s, script);
    };
    expect(at(true)).not.toBe(at(false));
  });
  it('those who were close to Oswin say one thing when he is gone and another when he is part of the dog', () => {
    for (const [script, map, name] of [['town_fw_inn_brannoch', 'fw_inn', 'Old Brannoch'], ['town_su_sage_halvenne', 'su_sage', 'Sage Halvenne'], ['town_fw_house1_mika', 'fw_house1', 'Eskil']] as const) {
      const [r, u] = ['release', 'union'].map((e) => {
        const s = game(map, name, ['restored.d04', 'restored.d05', `ending.${e}`, 'ending_seen']);
        s.g.run(script);
        const first = readScene(s).join(' ');
        return [first, settled(s, script)];
      }) as [string[], string[]];
      expect(r[0]).not.toBe(u[0]);
      expect(r[1]).not.toBe(u[1]);
      expect(r.join(' '), 'he is gone').not.toMatch(/Oswin: |Dog: /);
      expect(u.join(' '), 'he is the dog').not.toMatch(/Oswin: /);
    }
  });
  it('no line is said by two people, or twice in two places', () => {
    const at = new Map<string, string>();
    for (const [id, steps] of mine) for (const s of steps) {
      if (s[0] !== 'say' && s[0] !== 'choice') continue;
      const t = String(s[0] === 'say' ? s[2] : s[1]).toLowerCase();
      if (t.length < 12) continue;
      expect(at.get(t) ?? id, `"${t}"`).toBe(id);
      at.set(t, id);
    }
  });
  it('every keeper has a greeting of his own, and three of them: before, after, and at the end', () => {
    const all = new Set<string>();
    let shops = 0;
    for (const [id, steps] of mine) {
      const ask = steps.filter((s) => s[0] === 'choice').map((s) => String(s[1]));
      if (ask.length === 0) continue;
      shops++;
      expect(ask.length, id).toBe(3);
      for (const a of ask) {
        expect(all.has(a), a).toBe(false);
        all.add(a);
      }
    }
    expect(shops).toBe(4);
  });
});

describe('how long they talk', () => {
  it('a line is two boxes at most, and no sentence is cut in the middle', () => {
    for (const [id, steps] of mine) for (const t of words(steps)) {
      const pages = dialogPages(t.replace('{hero}', 'Bartholomew'), true);
      expect(pages.length, `${id}: ${t}`).toBeLessThanOrEqual(2);
      for (const p of pages) expect(p.join(' '), `${id}: ${t}`).toMatch(/[.!?,]$/);
    }
  });
  it('no talk is longer than fourteen boxes in a row', () => {
    const count = (id: string, open: string[] = []): number => {
      if (open.includes(id)) return 0;
      let n = 0;
      for (const s of SCRIPTS[id]!) {
        if (s[0] === 'say') n += dialogPages(String(s[2]), true).length;
        if (s[0] === 'label' && !/^(both|dig|ask|hid|open|look|looked|again|camp|behind|snow|over|told|quiet|n\d|not\d)$/.test(String(s[1]))) n = 0;
        if (s[0] === 'end') n = 0;
        if (s[0] === 'run' && /^quest_\w+_tell$/.test(String(s[1]))) n += count(String(s[1]), [...open, id]);
        // (Halvenne's letter and Miners' Rest are scenes of the main story, worded in the plan: they may take a little longer.)
        expect(n, `${id}: ${String(s[2])}`).toBeLessThanOrEqual(SCENES.includes(id) ? 20 : 14);
      }
      return n;
    };
    for (const [id] of mine) count(id);
  });
  it('the log says one thing for every stage, in at most 230 letters', () => {
    for (const [id, q] of Object.entries(QUESTS)) if (MINE_Q.test(id)) for (const [stage, t] of Object.entries(q.stages)) expect(t.length, `${id}=${stage}`).toBeLessThanOrEqual(230);
  });
});

describe('the scenes that belong to them', () => {
  const play = (map: string, script: string, set: (s: Sim) => void = () => undefined): { s: Sim; said: string[] } => {
    const s = sim(maps, map, map === 'overworld' ? 'start' : 'door');
    set(s);
    s.g.run(script);
    return { s, said: readScene(s) };
  };
  it('the board: she sends him away when the mine is shut, and does not send him in when it is open', () => {
    const shut = play('overworld', 'brakka_board').said.join(' ');
    expect(shut).toMatch(/thirty-two people went down, and thirty-one came up/);
    expect(shut).toMatch(/come back when it is/);
    expect(shut).not.toMatch(/slate/i);
    const open = play('overworld', 'brakka_board', (s) => {
      for (const d of ['d01', 'd02']) s.g.save.progress.dungeons[d] = { bossDefeated: true, riftClosed: true, relicCollected: true };
      s.g.flagVer++;
      expect(s.g.cond('tier:2')).toBe(true);
    }).said.join(' ');
    expect(open).toMatch(/i'm not sending you/);
    expect(open).toMatch(/slate/i);
    expect(open).not.toMatch(/come back when it is/);
  });
  it('Slate tells it once, and then knocks', () => {
    const { s, said } = play('overworld', 'slate_rest');
    expect(said.join(' ')).toMatch(/hessa[\s\S]*closing it tomorrow/);
    s.g.run('slate_rest');
    expect(readScene(s).join(' ')).toMatch(/^Slate: i knock so they'll know/);
  });
  it('the tag is the last thing that changes, and it hangs there only once', () => {
    const { s, said } = play('overworld', 'slate_tag');
    expect(said).toEqual(["Slate: hi, brakka. sorry it took so long.", "Warden Brakka: that's all thirty-two. go home and lie down, slate."]);
    expect(s.g.flag('seen.slate_tag')).toBe(true);
    s.g.run('slate_tag');
    expect(readScene(s)).toEqual([]);
  });
  it('nobody of them is doubled or gone in an instant: Slate and Brakka walk out of the yard, Arn is there in his own scene', () => {
    const watch = (flags: (g: Sim['g']) => void, script: string, x: number, y: number, each: (g: Sim['g']) => void): Sim => {
      const s = sim(maps, 'overworld', 'start');
      flags(s.g);
      s.place(x, y);
      s.g.flagVer++;
      s.step(2);
      s.g.run(script);
      for (let i = 0; i < 6000 && s.g.script.active; i++) { if (s.g.script.dialog) s.press('interact'); else s.step(1); each(s.g); }
      return s;
    };
    const out = (g: Sim['g'], a: { x: number; y: number }): boolean => a.x + 15 <= g.cam.x || a.x + 1 >= g.cam.x + 160;
    let clicked = false, brakka = { x: 0, y: 0 };
    const { g } = watch((q) => q.setFlag('seen.slate_tag', false), 'slate_tag', 114, 34, (q) => {
      const b = q.actor('l4_brakka')!;
      if (!b.off) brakka = { x: b.x, y: b.y };
      // (The tag goes up at the click, while she is still sitting there.)
      if (q.flag('tag.slate') && !q.flag('seen.slate_tag')) { clicked = true; expect([q.actor('l4_tags_full')!.off, q.actor('l4_tags')!.off, b.off]).toEqual([false, true, false]); }
    });
    expect(clicked).toBe(true);
    expect(g.actor('slate_home')).toBeUndefined();
    expect(g.actors.filter((a) => a.type === 'npc' && !a.off && a.props.name === 'Slate')).toHaveLength(1);
    expect(out(g, brakka)).toBe(true);
    let last = { x: 0, y: 0 };
    const arn = watch((q) => { q.save.quests.q_sh_ore = 'done'; }, 'arn_tongs', 92, 31, (q) => {
      const a = q.actor('j4_arn_anvil')!;
      if (!q.flag('seen.arn_tongs')) { expect(a.off).toBe(false); last = { x: a.x, y: a.y }; }
    });
    expect(arn.g.flag('seen.arn_tongs')).toBe(true);
    expect(out(arn.g, last)).toBe(true);
    expect(arn.g.actor('dorrum')).toBeUndefined();
  });
  it('Brannoch knows the wand wherever he is met first, and only then', () => {
    const { s, said } = play('fw_inn', 'town_fw_inn_brannoch');
    expect(said.join(' ')).toMatch(/that's oswin's wand/);
    expect(said.at(-1)).toMatch(/tell him his chair's free/);
    expect(s.g.flag('seen.brannoch_wand')).toBe(true);
    s.g.run('town_fw_inn_brannoch');
    expect(readScene(s).join(' ')).not.toMatch(/oswin's wand/);
  });
  it('Halvenne reads the letter once, wherever she is, and pays with a heart fragment', () => {
    const { s, said } = play('su_sage', 'town_su_sage_halvenne', (x) => { x.g.save.quests.q_fw_apprentice = 'deliver'; x.g.save.items.oswin_letter = 1; });
    expect(said.join(' ')).toMatch(/Oswin: i never said you quit/);
    expect([s.g.save.quests.q_fw_apprentice, s.g.save.fragments]).toEqual(['done', 1]);
    s.g.run('town_su_sage_halvenne');
    expect(readScene(s).join(' ')).not.toMatch(/i never said you quit/);
    expect(s.g.save.fragments).toBe(1);
  });
  it('whoever has no letter yet is asked about the wand', () => {
    expect(play('su_sage', 'town_su_sage_halvenne').said.join(' ')).toMatch(/where'd you get that wand/);
  });
  it('after the ending Zafira gets her silk from him alone: Ilse has walked home, and he is paid once', () => {
    const late = (x: Sim): void => { x.g.setFlag('ending_seen'); x.g.setFlag('cave_09.boss'); x.g.save.quests.q_su_scarab = 'hunt'; };
    const { s, said } = play('su_market', 'quest_su_scarab_where', late);
    expect(said.join(' ')).not.toMatch(/ilse/i);
    expect(said.join(' ')).toMatch(/here's your silk/);
    expect(s.g.save.quests.q_su_scarab).toBe('done');
    const paid = s.g.save.crowns;
    s.g.run('quest_su_scarab_turnin');
    readScene(s);
    expect(s.g.save.crowns).toBe(paid);
  });
  it('Dagny is shown the coat, and it is gone from the picture when she has it', () => {
    const { s, said } = play('em_forge', 'quest_em_quench_turnin', (x) => { x.g.save.items.guard_coat = 1; });
    expect(said.join(' ')).toMatch(/where'd you get that/);
    expect(s.g.actor('coat')).toBeUndefined();
    expect(s.g.save.items.guard_coat ?? 0).toBe(0);
  });
  it('Arn gives the hammer back one stone after he got it, not before', () => {
    const s = sim(maps, 'sh_forge', 'door');
    const { g } = s;
    const stones = (n: number): void => {
      for (let i = 1; i <= n; i++) g.save.progress.dungeons[`d0${i}`] = { bossDefeated: true, riftClosed: true, relicCollected: true };
      g.flagVer++;
    };
    stones(3);
    g.save.quests.q_sh_ore = 'find';
    g.save.items.starmetal = 1;
    g.run('town_sh_forge_dorrum');
    readScene(s);
    expect(g.save.quests.q_sh_ore).toBe('done');
    g.run('town_stonehaven_arn');
    expect(readScene(s).join(' ')).toMatch(/i keep missing with this hand/);
    stones(4);
    g.run('town_stonehaven_arn');
    expect(readScene(s).join(' ')).toMatch(/hold the tongs[\s\S]*all day/);
    g.run('town_stonehaven_arn');
    expect(readScene(s).join(' ')).toMatch(/one hand/);
  });
});
