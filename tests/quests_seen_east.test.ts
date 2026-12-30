// A quest changes something one can see. For each quest of the four towns in the east: a person, a thing or a piece of the
// land whose condition reads that quest (or a flag that only the quest sets), or somebody who talks about it afterward.

import { describe, expect, it } from 'vitest';
import { QUESTS, SCRIPTS } from '../src/game/data';
import { shippedMaps } from './helpers';

const MAPS = [...shippedMaps().values()];
/** What shows that it is done. */
const SEEN: Record<string, { by: RegExp }> = {
  q_sh_ore: { by: /seen\.arn_tongs|quest:q_sh_ore=done/ },
  q_sh_warden: { by: /quest:q_sh_warden=done/ },
  q_sh_stove: { by: /quest:q_sh_stove=(soup|done)/ },
  q_fw_apprentice: { by: /seen\.halvenne_letter|quest:q_fw_apprentice/ },
  q_fw_ice: { by: /quest:q_fw_ice=done/ },
  q_su_scarab: { by: /quest:q_su_scarab=done/ },
  q_su_well: { by: /quest:q_su_well(=done)?/ },
  q_em_eel: { by: /quest:q_em_eel=done/ },
  q_em_quench: { by: /quest:q_em_quench=done/ },
};
const built = (re: RegExp): string[] => MAPS.flatMap((m) => m.entities.filter((e) => e.type !== 'chest' && re.test(String(e.props.cond ?? ''))).map((e) => `${m.id}/${e.id}`));

describe('what a quest leaves behind', () => {
  it('covers every quest of the four towns', () => {
    expect(Object.keys(SEEN).sort()).toEqual(Object.keys(QUESTS).filter((q) => /^q_(sh|fw|su|em)_/.test(q)).sort());
  });
  it.each(Object.entries(SEEN))('%s', (q, { by }) => {
    const there = built(by);
    expect(there.length, q).toBeGreaterThan(0);
    // Somebody talks differently once it is done, in any case.
    const talk = Object.entries(SCRIPTS).filter(([id, steps]) => id.startsWith('town_') && steps.some((s) => s[0] === 'if' && by.test(String(s[1])))).map(([id]) => id);
    if (q !== 'q_fw_apprentice') expect(talk.length, `${q}: nobody and nothing knows of it`).toBeGreaterThan(0);
  });
});
