// The right words at the right time: what somebody says or wants depends on the evening at the lake, on the days of the
// quarrel, on the night of the lanterns and on what has been brought to whom. And a few things a scene must not do.

import { describe, expect, it } from 'vitest';
import { TILE, VIEW_H } from '../src/core/config';
import { collectRelic, defeatBoss } from '../src/core/progression';
import { DUNGEONS } from '../src/game/data';
import { spared } from '../src/platform/fx/ambience';
import { hudShown, wearsVest } from '../src/platform/render';
import { readScene, shippedMaps, sim, type Sim } from './helpers';

const MAPS = shippedMaps();
/** A game that far on. `flags`, quests as "q_x=stage", things in the bag. */
function at(map: string, spawn: string, stones: number, flags: readonly string[], quests: Record<string, string> = {}, items: Record<string, number> = {}): Sim {
  const s = sim(MAPS, map, spawn), g = s.g;
  for (const d of DUNGEONS.slice(0, stones)) { g.setFlag(`restored.${d.id}`); g.save.progress = collectRelic(defeatBoss(g.save.progress, d.id), d.id); }
  for (const f of ['opening_done', 'has_wand', 'has_vest', 'vest_scene', ...flags]) g.setFlag(f);
  Object.assign(g.save.quests, quests);
  Object.assign(g.save.items, items);
  g.flagVer++;
  g.script.abort(g);
  s.step(2);
  return s;
}
const talk = (s: Sim, script: string): string => { s.g.run(script); return readScene(s, (_p, options) => Math.max(0, options.indexOf('Talk'))).join('\n'); };
const EVENING = ['seen.quarrel', 'seen.next_door', 'seen.ball', 'seen.evening'];
const END = [...EVENING, 'veil.stabilised', 'ending_seen'];

describe('on the last evening', () => {
  it.each([
    ['Dagny', 'town_em_forge_valka', { q_em_quench: 'coat' }, { guard_coat: 1 }],
    ['Nell', 'town_wb_home_nell', { q_wb_dog: 'fetch' }, { smoked_fish: 1 }],
    ['Jo', 'town_stillwater_jo', { q_sw_festival: 'ask' }, {}],
    ['Jo again', 'town_stillwater_jo', { q_sw_festival: 'wait' }, {}],
    ['Maren', 'town_wb_elder_maren', { q_sw_festival: 'invite', q_wb_pie: 'deliver' }, { warm_pie: 1 }],
    ['Slate', 'town_stonehaven_slate', { q_su_well: 'fetch' }, {}],
  ] as const)('%s sits at the lake and speaks of the lake; what he has brought can wait, and is not lost', (_who, script, quests, items) => {
    const s = at('overworld', 'from_veil', 8, EVENING, { ...quests }, { ...items });
    const said = talk(s, script);
    expect(said).not.toBe('');
    expect(s.g.save.quests).toMatchObject(quests);
    expect(s.g.save.items).toMatchObject(items);
    // The day after it all goes on.
    const later = at('overworld', 'from_veil', 8, END, { ...quests }, { ...items });
    talk(later, script);
    talk(later, script);
    expect([later.g.save.quests, later.g.save.items, [...later.g.flags].filter((f) => /^(q\.|su_well)/.test(f))]).not.toEqual([quests, items, []]);
  });
});

describe('in the days of the quarrel', () => {
  const COLD = ['seen.lab', 'seen.quarrel'];
  it.each([
    ['Odalie holds the lamp up', 'quest_rb_shadows_turnin', { q_rb_shadows: 'find' }, { soul_lantern: 1 }],
    ['Nell gives him his fish', 'quest_wb_dog_turnin', { q_wb_dog: 'fetch' }, { smoked_fish: 1 }],
  ] as const)('%s, and Oswin says nothing', (_what, script, quests, items) => {
    const cold = at('overworld', 'start', 6, COLD, { ...quests }, { ...items });
    expect(talk(cold, script)).not.toContain('Oswin:');
    expect(Object.values(cold.g.save.quests)).toEqual(['done']);
    const warm = at('overworld', 'start', 6, [...COLD, 'seen.next_door'], { ...quests }, { ...items });
    expect(talk(warm, script)).toContain('Oswin:');
  });
  it('and Nell does not ask later who it was that thanked her', () => {
    const s = at('wb_home', 'door', 6, [...COLD, 'met.wb_home_nell.light'], { q_wb_dog: 'fetch' }, { smoked_fish: 1 });
    talk(s, 'quest_wb_dog_turnin');
    s.g.setFlag('seen.next_door');
    expect([talk(s, 'town_wb_home_nell'), talk(s, 'town_wb_home_nell')].join()).not.toContain('thank you');
  });
});

describe('nobody tells of a thing before it has happened', () => {
  it('Maren danced on the night of the lanterns, and not before', () => {
    const night = { q_sw_festival: 'done' };
    expect(talk(at('wb_elder', 'door', 8, END, night), 'town_wb_elder_maren')).not.toContain('danced till two');
    expect(talk(at('wb_elder', 'door', 8, [...END, 'seen.lantern_night'], night), 'town_wb_elder_maren')).toContain('danced till two');
  });
  it('Jo has lit a lantern only when there were lanterns', () => {
    expect(talk(at('overworld', 'at_stillwater', 8, [...END, 'rook_home']), 'town_stillwater_jo')).not.toContain('lit the first one');
    expect(talk(at('overworld', 'at_stillwater', 8, [...END, 'rook_home'], { q_sw_festival: 'done' }), 'town_stillwater_jo')).toContain('lit the first one');
  });
  it('Wick knows that Fen is up again', () => {
    expect(talk(at('overworld', 'at_reedbank', 5, []), 'town_reedbank_wick')).toContain('in bed');
    expect(talk(at('overworld', 'at_reedbank', 5, [], { q_rb_remedy: 'done' }), 'town_reedbank_wick')).not.toContain('in bed');
  });
});

describe('a scene', () => {
  it('Ilse is not switched off under his eyes: she goes while the picture is dark', () => {
    const s = at('overworld', 'at_sunwell', 5, ['cave_09.boss'], { q_su_scarab: 'hunt' }), g = s.g;
    const e = MAPS.get('overworld')!.entities.find((q) => q.id === 'p8_ilse')!;
    s.place(e.x, e.y + 1);
    s.step(3);
    expect(g.actor('p8_ilse')?.off).toBe(false);
    g.run('quest_su_scarab_silk');
    let was = -1;
    for (let i = 0; i < 4000 && (g.script.active || i < 5); i++) {
      if (g.script.dialog) s.press('interact'); else s.step(1);
      if (was < 0 && g.actor('p8_ilse')?.off) was = g.script.dark;
    }
    expect(was).toBeGreaterThan(0.95);
    expect(g.script.dark).toBe(0);
  });
  it('the box is on top when what is read about stands low', () => {
    const s = at('d05_f2', '', 5, []), g = s.g;
    const e = g.map.entities.find((q) => q.id === 'thing_d05_bags')!;
    s.place(e.x - 1, e.y);
    s.step(3);
    const a = g.actor('thing_d05_bags')!;
    expect(a.y - g.cam.y).toBeGreaterThan(VIEW_H / 2);
    g.p.facing = 'right';
    s.press('interact');
    expect(g.script.dialog?.top).toBe(true);
  });
  it('hearts and counters leave a picture on the wall alone while he looks up at it', () => {
    const s = at('d08_f2', '', 7, []), g = s.g;
    s.place(12, 20);
    s.step(3);
    g.snapCamera();
    g.p.facing = 'up';
    // (Not in a fight.)
    expect(hudShown(g)).toBe(true);
    for (const a of g.actors) if (a.type === 'enemy') a.dead = a.remove = true;
    expect(hudShown(g)).toBe(false);
    g.p.facing = 'down';
    expect(hudShown(g)).toBe(true);
  });
  it('he has the vest on from the time Jo ties it until the boy is home', () => {
    const s = at('overworld', 'at_stillwater', 1, []);
    expect(wearsVest(s.g)).toBe(true);
    s.g.setFlag('rook_home');
    expect(wearsVest(s.g)).toBe(false);
  });
  it('the dog walks round the hero, not through him', () => {
    const s = at('overworld', 'at_stillwater', 1, []), g = s.g;
    const [x, y] = [Math.floor((g.p.x + 5) / TILE), Math.floor((g.p.y + 4) / TILE)];
    g.run([['go', 'dog', '@player:-2:0', 0, 9999], ['arrive'], ['go', 'dog', '@player:2:0', 0, 60], ['arrive']]);
    let near = 99;
    for (let i = 0; i < 900 && g.script.active; i++) { s.step(1); near = Math.min(near, Math.hypot(g.dog!.x + 6 - g.p.x - 5, g.dog!.y + 6 - g.p.y - 4)); }
    expect(g.script.active).toBe(false);
    expect(g.terrain(x - 2, y) + g.terrain(x + 2, y)).toBe(0);
    expect(near).toBeGreaterThan(8);
  });
  it('evening light is warm, and night light is not', () => {
    const { g } = at('overworld', 'at_stillwater', 1, []);
    const s = at('overworld', 'at_stillwater', 1, []);
    s.g.run([['light', 'evening', 0.1], ['wait', 1], ['light', 'night', 0.1], ['wait', 1]]);
    s.step(40);
    expect(s.g.cinema.stage.light).toMatchObject({ warm: true });
    s.step(70);
    expect(s.g.cinema.stage.light).toMatchObject({ warm: false, tint: '#0d1430' });
    expect(g.cinema.stage.light.amount).toBe(0);
  });
  it('violet light draws back from the boy and his dog in a scene, and only there, and only violet', () => {
    const { g } = at('overworld', 'at_stillwater', 1, []);
    const violet = { color: '#8b4fc9', r: 20 };
    expect(spared(g, g.p.x, g.p.y, violet)).toBe(1);
    g.script.staged = true;
    expect(spared(g, g.p.x, g.p.y, violet)).toBeLessThan(0.5);
    expect(spared(g, g.p.x + 200, g.p.y, violet)).toBe(1);
    expect(spared(g, g.p.x, g.p.y, { color: '#ffd27a', r: 20 })).toBe(1);
  });
});
