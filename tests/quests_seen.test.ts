// Every side quest leaves something that can be seen: a thing, a person or a piece of ground whose condition asks for it.

import { describe, expect, it } from 'vitest';
import { INTERIOR_IDS } from '../content-src/lib/places';
import type { MapEntity } from '../src/core/mapFormat';
import { acquireSpell, collectRelic, defeatBoss } from '../src/core/progression';
import { DUNGEONS, QUESTS, SCRIPTS } from '../src/game/data';
import { shippedMaps, sim } from './helpers';
import { UNPLACED } from './unwritten';

const maps = shippedMaps();
/** What stands or walks around. (A chest that waits for a quest is not what the quest leaves behind.) */
const SEEN = new Set(['mark', 'patch', 'npc', 'critter', 'sign']);
/** Shown out of doors only: they come with the rest of the land. */
const LAND = ['q_wb_boat', 'q_lh_seed', 'q_sh_ore', 'q_sh_warden', 'q_fw_ice', 'q_su_scarab', 'q_su_well', 'q_em_eel'];
const landOwed = UNPLACED.some((u) => u.part === 'part 5');

/** Flags that nothing but the scripts of this quest sets: "fen.3" is Marsh Fever as much as quest:q_rb_remedy is. */
const setters = new Map<string, Set<string>>();
for (const [id, steps] of Object.entries(SCRIPTS)) for (const s of steps) if (s[0] === 'set' || s[0] === 'give') {
  const f = String(s[0] === 'set' ? s[1] : s[2] ?? '');
  if (f !== '') (setters.get(f) ?? setters.set(f, new Set()).get(f)!).add(id);
}
const own = (quest: string): string[] => [...setters].filter(([, by]) => [...by].every((id) => id.startsWith(`quest_${quest.slice(2)}_`))).map(([f]) => f);
const asks = (e: MapEntity, quest: string, flags: readonly string[]): boolean => {
  const terms = String(e.props.cond ?? '').split(/[|,]/).map((t) => t.replace(/^!/, ''));
  return terms.some((t) => t === `quest:${quest}` || t.startsWith(`quest:${quest}=`) || flags.includes(t));
};

describe('what a quest leaves behind', () => {
  for (const quest of Object.keys(QUESTS)) {
    it(quest, () => {
      const flags = own(quest);
      const found = [...maps.values()].flatMap((m) => m.entities.filter((e) => SEEN.has(e.type) && asks(e, quest, flags)).map((e) => `${m.id}: ${e.id}`));
      // The letter of the main story changes who is where, not a thing in a room.
      if (quest === 'q_fw_apprentice') return void expect(Object.keys(SCRIPTS)).toContain('halvenne_letter');
      if (landOwed && LAND.includes(quest)) return;
      expect(found.length, quest).toBeGreaterThan(0);
    });
  }
});

describe('the rooms in every state', () => {
  const states: [string, number, string[], boolean][] = [];
  for (let stones = 0; stones <= 8; stones++) for (const done of [false, true]) states.push([`${stones} stones, quests ${done ? 'done' : 'not begun'}`, stones, [], done]);
  for (const end of ['ending.release', 'ending.union']) for (const done of [false, true]) states.push([end, 8, ['ending_seen', end, 'veil.stabilised'], done]);
  for (const [name, stones, flags, done] of states) {
    it(name, () => {
      const s = sim(maps, 'wb_home', 'door');
      for (const d of DUNGEONS.slice(0, stones)) {
        s.g.save.progress = collectRelic(defeatBoss(acquireSpell(s.g.save.progress, d.spell), d.id), d.id);
        s.g.setFlag(`restored.${d.id}`);
      }
      for (const f of flags) s.g.setFlag(f);
      if (done) {
        for (const q of Object.keys(QUESTS)) s.g.save.quests[q] = 'done';
        // (He may have got the medicine a while ago, or just now.)
        s.g.setFlag(`fen.${stones % 2 ? stones : Math.max(0, stones - 1)}`);
        for (const w of ['lake', 'lava'].slice(0, stones % 3)) s.g.setFlag(`pin.${w}`);
      }
      s.g.flagVer++;
      for (const id of INTERIOR_IDS) {
        s.g.enterMap(id, 'door');
        s.step(2);
        const m = s.g.map;
        const seen = new Map<string, number>();
        for (const a of s.g.actors) if (a.type === 'mark' && !a.off) seen.set(`${a.props.over === true ? 'over' : 'on'} ${a.ent!.x},${a.ent!.y}`, (seen.get(`${a.props.over === true ? 'over' : 'on'} ${a.ent!.x},${a.ent!.y}`) ?? 0) + 1);
        expect([...seen].filter(([, n]) => n > 1), `${id}: two states of a thing at once`).toEqual([]);
        // A thing that hangs in the wall is the wall: there is always one of its states, or the wall behind it.
        for (const e of m.entities.filter((x) => x.type === 'mark' && x.y === 0)) {
          const under = m.layers.objects[e.y * m.width + e.x];
          expect(under !== 0 || seen.has(`on ${e.x},0`), `${id}: a hole in the wall at ${e.x},0`).toBe(true);
        }
      }
    });
  }
});
