// A quest changes something one can see. For each quest of the four towns in the east: a person, a thing or a piece of the
// land whose condition reads that quest (or a flag that only the quest sets), or somebody who talks about it afterward.

import { describe, expect, it } from 'vitest';
import { QUESTS, SCRIPTS } from '../src/game/data';
import { shippedMaps } from './helpers';

const MAPS = [...shippedMaps().values()];
/** What shows that it is done. `part`: whoever builds it, while it is not in the maps yet; take it out when it is. */
const SEEN: Record<string, { by: RegExp; part?: string }> = {
  q_sh_ore: { by: /seen\.arn_tongs|quest:q_sh_ore=done/, part: 'west: the hammer on the forge wall (interiors.ts); 5: Arn' },
  q_sh_warden: { by: /quest:q_sh_warden=done/, part: '5: the rope on the high path' },
  q_sh_stove: { by: /quest:q_sh_stove=(soup|done)/, part: 'west: stove and soup jars (interiors.ts)' },
  q_fw_apprentice: { by: /seen\.halvenne_letter|quest:q_fw_apprentice/, part: '5: the camp on P7' },
  q_fw_ice: { by: /quest:q_fw_ice=done/, part: '5: nets, poles and people at the hole; west: Sunniva is out' },
  q_su_scarab: { by: /quest:q_su_scarab=done/, part: "5: Ilse's stall" },
  q_su_well: { by: /quest:q_su_well(=done)?/, part: '5: the well' },
  q_em_eel: { by: /quest:q_em_eel=done/, part: '5: Tavin and Mira at the pool; west: they are out' },
  q_em_quench: { by: /quest:q_em_quench=done/, part: 'west: both coats on the hook (interiors.ts)' },
};
const built = (re: RegExp): string[] => MAPS.flatMap((m) => m.entities.filter((e) => e.type !== 'chest' && re.test(String(e.props.cond ?? ''))).map((e) => `${m.id}/${e.id}`));

describe('what a quest leaves behind', () => {
  it('covers every quest of the four towns', () => {
    expect(Object.keys(SEEN).sort()).toEqual(Object.keys(QUESTS).filter((q) => /^q_(sh|fw|su|em)_/.test(q)).sort());
  });
  it.each(Object.entries(SEEN))('%s', (q, { by, part }) => {
    const there = built(by);
    if (part === undefined) expect(there.length, q).toBeGreaterThan(0);
    // Somebody talks differently once it is done, in any case.
    const talk = Object.entries(SCRIPTS).filter(([id, steps]) => id.startsWith('town_') && steps.some((s) => s[0] === 'if' && by.test(String(s[1])))).map(([id]) => id);
    expect(talk.length + there.length, `${q}: nobody and nothing knows of it`).toBeGreaterThan(0);
  });
});
