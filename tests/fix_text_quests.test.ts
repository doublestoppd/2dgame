// Wording fixes from playtesting: Nell's request happens in front of her, the
// Heartseed directions describe the real route, and no hint ends on a stray word.

import { describe, expect, it } from 'vitest';
import quests from '../src/content/quests/quests.json';
import leafhollow from '../src/content/scripts/quest_leafhollow.json';
import leafhollowTown from '../src/content/scripts/town_leafhollow.json';
import willowbrook from '../src/content/scripts/quest_willowbrook.json';
import story from '../src/content/scripts/story.json';
import veil from '../src/content/scripts/veil.json';
import { TERRAIN } from '../src/core/mapFormat';
import { dialogPages } from '../src/game/script';
import { wrapUiText } from '../src/platform/pixelFont';
import { shippedMaps } from './helpers';
import { allAuthored } from './world_state';

type Steps = (string | number | unknown[])[][];
const says = (steps: unknown): string[] => (steps as Steps).filter((s) => s[0] === 'say').map((s) => String(s[2]));
const scriptsOf = (file: unknown, prefix: string): string =>
  Object.entries(file as Record<string, unknown>).filter(([id]) => !id.startsWith('_') && id.startsWith(prefix)).flatMap(([, steps]) => says(steps)).join(' ');

describe('quest wording', () => {
  it('has Nell react to the dog in front of her, and send both of them off', () => {
    const offer = says((willowbrook as Record<string, unknown>).quest_wb_dog_offer).join(' ');
    const remind = says((willowbrook as Record<string, unknown>).quest_wb_dog_remind).join(' ');
    expect(offer).not.toMatch(/I came in|was sitting|he was turning/);
    expect(offer).toMatch(/\{dog\}/);
    expect(offer).toMatch(/Jasper/);
    expect(remind).not.toMatch(/watch \{dog\}/);
    expect(remind).toMatch(/Jasper at the Stillwater inn/);
    // A neighbour does not explain the map: the quest log says where the town is.
    expect(remind).not.toMatch(/north-?east/);
    expect((quests as unknown as Record<string, { stages: Record<string, string> }>).q_wb_dog!.stages.fetch).toMatch(/Stillwater is northeast of Willowbrook/);
  });

  it('describes the real way to the Mossy Hollow: out by the north, across the river, then west and south', () => {
    const texts = [
      (quests as unknown as Record<string, { stages: Record<string, string> }>).q_lh_seed!.stages.find!,
      // (The village has promised not to talk about it. The one who knows the way back tells it all the same.)
      says((leafhollowTown as Record<string, unknown>).town_leafhollow_yarrow).join(' '),
    ];
    for (const t of texts) {
      expect(t).toMatch(/north road/);
      expect(t).toMatch(/the river/);
      expect(t, 'the quest is offered before the hero can swim').not.toMatch(/swim/);
      expect(t).toMatch(/west, (and )?then south/);
      expect(t).not.toMatch(/a cave west of (here|Leafhollow)\./);
    }
    const offer = says((leafhollow as Record<string, unknown>).quest_lh_seed_offer).join(' ');
    expect(offer).toMatch(/Mossy Hollow/);
    expect(offer, 'Yarrow is the one to ask').toMatch(/Yarrow's the one who carried it there, so he knows the way/);
    expect(offer).not.toMatch(/swim|a cave west of (here|Leafhollow)\./);
    // The reminder does not read the log aloud, but it still names the cave and the swim.
    const remind = says((leafhollow as Record<string, unknown>).quest_lh_seed_remind).join(' ');
    expect((leafhollow as unknown as Record<string, unknown[][]>).quest_lh_seed_remind![0]).toEqual(['if', 'has_vest', 'wet']);
    expect(remind).toMatch(/Mossy Hollow/);
    expect(remind).toMatch(/It's across the river\. I used to swim that/);
    // The quest log footer shows five lines at most.
    expect(wrapUiText(texts[0]!, 136).length).toBeLessThanOrEqual(5);

    // The map agrees: no way on foot, a way with a swim, and the swim is north of the village.
    const m = shippedMaps().get('overworld')!;
    const from = m.entities.find((e) => e.id === 'at_leafhollow')!;
    const cave = m.entities.find((e) => e.id === 'to_cave_01')!;
    const reach = (ok: (t: number) => boolean): { found: boolean; swam: [number, number][] } => {
      const prev = new Int32Array(m.width * m.height).fill(-2);
      const start = from.y * m.width + from.x;
      const goal = (cave.y + 1) * m.width + cave.x;
      prev[start] = -1;
      const queue = [start];
      for (let i = 0; i < queue.length; i++) {
        const k = queue[i]!;
        const x = k % m.width;
        const y = (k - x) / m.width;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= m.width || ny >= m.height) continue;
          const n = ny * m.width + nx;
          if (prev[n] !== -2 || !ok(m.collision[n]!)) continue;
          prev[n] = k;
          queue.push(n);
        }
      }
      const swam: [number, number][] = [];
      if (prev[goal] === -2) return { found: false, swam };
      for (let k = goal; k >= 0; k = prev[k]!) if (m.collision[k] === TERRAIN.deep) swam.push([k % m.width, Math.floor(k / m.width)]);
      return { found: true, swam };
    };
    if (!allAuthored) return; // stand-ins have no river between the two banks yet
    const dry = (t: number): boolean => t === TERRAIN.floor || t === TERRAIN.shallow;
    expect(reach(dry).found).toBe(false);
    const wet = reach((t) => dry(t) || t === TERRAIN.deep);
    expect(wet.found).toBe(true);
    expect(wet.swam.length).toBeGreaterThan(0);
    for (const [x, y] of wet.swam) {
      expect(y).toBeLessThan(from.y); // the crossing is north of the village
      expect(x).toBeLessThan(from.x); // and west of it
    }
    expect(cave.x).toBeLessThan(from.x);
  });

  it('uses the new names for the renamed villagers wherever they are mentioned', () => {
    const all = [scriptsOf(story, ''), scriptsOf(veil, ''), scriptsOf(willowbrook, ''), scriptsOf(leafhollow, '')].join(' ');
    expect(all).not.toMatch(/\bCorin\b|Farmer Wenna|Elder Yarrow|Forgemaster Ulla/);
  });
});

describe('the dog\'s directions', () => {
  it('never leave a last page of one or two words', () => {
    const steps = (story as unknown as Record<string, Steps>).dog_talk!;
    const at = steps.findIndex((s) => s[0] === 'label' && s[1] === 'hint');
    const end = steps.findIndex((s) => s[0] === 'label' && s[1] === 'plain');
    const hints = says(steps.slice(at, end));
    expect(hints.length).toBeGreaterThan(20);
    for (const h of hints) {
      const pages = dialogPages(h.replace(/\{hero\}/g, 'Wilhelmina').replace(/\{dog\}/g, 'Biscuit').replace(/\{way\}/g, 'a long way northwest of here'), true);
      const last = pages[pages.length - 1]!.join(' ');
      expect(pages.length, h).toBeLessThanOrEqual(3);
      if (pages.length > 1) expect(last.split(' ').length, `${h} -> "${last}"`).toBeGreaterThan(2);
    }
  });
});
