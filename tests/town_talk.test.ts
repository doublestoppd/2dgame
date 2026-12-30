// What villagers may know, and when: the first morning in Willowbrook, the
// first talk in each town, and side quests that are finished after the ending.

import { describe, expect, it } from 'vitest';
import { ROSTER } from '../content-src/towns/roster';
import { TOWNS } from '../content-src/overworld/towns';
import { QUESTS, SCRIPTS } from '../src/game/data';
import { dialogPages } from '../src/game/script';
import { readScene, shippedMaps, sim, type Sim } from './helpers';

const maps = shippedMaps();
const talk = (s: Sim, script: string): string => {
  s.g.run(script);
  return readScene(s, (_prompt, options) => Math.max(0, options.indexOf('Talk'))).join(' ');
};
const outdoor = TOWNS.flatMap((t) => t.npcs.map((n) => ({ town: t.id, name: n[0], text: n[4], script: n[6] })));
const EARLY = /gateway|purple|wand\b|aetherian|vaelkor|oswin|breach|guardian|veil\b/;

describe('the first morning in Willowbrook', () => {
  const morning = (map: string, spawn: string): Sim => {
    const s = sim(maps, map, spawn);
    s.g.flags.delete('has_wand');
    s.g.flagVer++;
    return s;
  };

  it('nobody has seen anything strange yet, indoors or out', () => {
    for (const [map, people] of Object.entries(ROSTER).filter(([m]) => m.startsWith('wb_'))) {
      for (const who of Object.values(people)) {
        const s = morning(map, 'door');
        for (let n = 0; n < 3; n++) {
          const said = talk(s, who.script);
          expect(said.length, who.name).toBeGreaterThan(20);
          expect(said, who.name).not.toMatch(EARLY);
        }
      }
    }
    for (const v of outdoor.filter((o) => o.town === 'willowbrook')) {
      expect(v.script, v.name).toBeDefined();
      expect(talk(morning('overworld', 'start'), v.script!), v.name).not.toMatch(EARLY);
    }
  });

  it('starts only quests that can be carried out before leaving the village', () => {
    const s = morning('wb_home', 'door');
    for (const [, people] of Object.entries(ROSTER).filter(([m]) => m.startsWith('wb_'))) for (const who of Object.values(people)) talk(s, who.script);
    expect(Object.keys(s.g.save.quests).filter((q) => q.startsWith('q_')).sort()).toEqual(['q_wb_lure', 'q_wb_pie']);
    // The rest are offered once the hero has the wand.
    s.g.setFlag('has_wand');
    talk(s, 'town_wb_boatshop_corwin');
    talk(s, 'town_wb_home_nell'); // (what was that light? sit down)
    expect(s.g.save.quests.q_wb_dog).toBeUndefined();
    talk(s, 'town_wb_home_nell');
    expect(s.g.save.quests.q_wb_boat).toBe('timber');
    expect(s.g.save.quests.q_wb_dog).toBe('fetch');
  });
});

describe('villagers outdoors', () => {
  it('have a line that holds in every state, and a script where the line changes', () => {
    for (const v of outdoor) {
      expect(dialogPages(v.text, true).length, v.name).toBeLessThanOrEqual(2);
      expect(v.text, v.name).not.toMatch(/purple|black water|\{/);
      if (v.script !== undefined) expect(SCRIPTS[v.script]?.some((s) => s[0] === 'say' && s[1] === v.name), `${v.name}: ${v.script}`).toBe(true);
    }
  });

  it('nobody explains how to get past a thing or how to beat it', () => {
    const spells = /\b(Flame|Frost|Telekinesis|Gale|Lightning|Revelation|Blink|Rift|Echo)\b(?! Pike)/;
    for (const [id, steps] of Object.entries(SCRIPTS)) {
      if (!/^(town|quest)_/.test(id)) continue;
      for (const s of steps) if (s[0] === 'say') expect(String(s[2]), id).not.toMatch(spells);
    }
    for (const q of Object.values(QUESTS)) for (const t of Object.values(q.stages)) expect(t).not.toMatch(spells);
  });
});

describe('side quests finished after the ending', () => {
  const ends: [string, string, string, string, string][] = [
    ['wb_home', 'town_wb_home_nell', 'q_wb_dog', 'fetch', 'smoked_fish'],
    // (Not Oswin's letter: it is on the way to the fifth stone, and Halvenne has long read it by then. See people_east.test.ts.)
    ['rb_house1', 'town_rb_house1_odalie', 'q_rb_shadows', 'find', 'soul_lantern'],
  ];
  for (const [map, script, quest, stage, item] of ends) {
    it(`${quest}: Oswin answers only while he is there`, () => {
      const run = (flags: string[]): string => {
        const s = sim(maps, map, 'door');
        for (const f of flags) s.g.setFlag(f);
        s.g.save.quests[quest] = stage;
        s.g.save.items[item] = 1;
        const said = talk(s, script);
        expect(s.g.save.quests[quest]).toBe('done');
        return said;
      };
      expect(run([])).toMatch(/Oswin: /);
      expect(run(['ending.release', 'ending_seen'])).not.toMatch(/Oswin: |Dog: /);
      expect(run(['ending.union', 'ending_seen'])).not.toMatch(/Oswin: /);
    });
  }
});
