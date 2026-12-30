// What the story and the errands leave behind out of doors: things that come, grow and go, and people who are somewhere
// else for a while. (Laid down in content-src/world/regions.)

import { describe, expect, it } from 'vitest';
import { cell } from '../content-src/lib/places';
import type { MapEntity } from '../src/core/mapFormat';
import { TERRAIN } from '../src/core/mapFormat';
import { collectRelic, defeatBoss } from '../src/core/progression';
import { DUNGEONS } from '../src/game/data';
import { Game } from '../src/game/game';
import { shippedMaps, sim } from './helpers';

const MAPS = shippedMaps();
const land = MAPS.get('overworld')!;
const on = (screen: string): MapEntity[] => {
  const c = cell(screen);
  return land.entities.filter((e) => e.x >= c.x && e.x < c.x + 10 && e.y >= c.y && e.y < c.y + 9);
};
/** A game with so many stones, these errands done, and these flags. */
function day(stones: number, done: readonly string[] = [], flags: readonly string[] = []): Game {
  const g = new Game(MAPS, { startMap: 'overworld', startSpawn: 'start' });
  g.newGame('Tester', 'Dog');
  for (const f of ['opening_done', 'has_wand', ...flags]) g.setFlag(f);
  for (const d of DUNGEONS.slice(0, stones)) {
    g.setFlag(`restored.${d.id}`);
    g.save.progress = collectRelic(defeatBoss(g.save.progress, d.id), d.id);
  }
  for (const q of done) g.save.quests[q] = 'done';
  g.flagVer++;
  return g;
}
const tiles = (g: Game, screen: string, what: RegExp): string[] => [...new Set(on(screen).filter((e) => e.type === 'mark' && what.test(String(e.props.tile)) && g.cond(e.props.cond)).map((e) => String(e.props.tile).replace(/_\d\d$/, '')))];

describe('things that change', () => {
  it('the test counts stones as the game does', () => {
    for (const n of [0, 3, 8]) expect(day(n).relics).toBe(n);
  });
  it.each([
    ['the Heartseed', 'E5', 'q_lh_seed', /^sapling_[a-d]_0?.$|^sapling_[bcd]/, ['sapling_a', 'sapling_a', 'sapling_a', 'sapling_b', 'sapling_b', 'sapling_b', 'sapling_c', 'sapling_c', 'sapling_d']],
    ["Corwin's boat", 'H11', 'q_wb_boat', /^boat(frame|planked|painted|out)/, ['boatplanked', 'boatplanked', 'boatplanked', 'boatpainted', 'boatout', 'boatout', 'boatout', 'boatout', 'boatout']],
    ['the well', 'O7', 'q_su_well', /^townwell/, ['townwell_pump', 'townwell_pump', 'townwell_pump', 'townwell_pump', 'townwell_pump', 'townwell_reeds', 'townwell_reeds', 'townwell_reeds', 'townwell_reeds']],
  ] as const)('%s has one picture at every time, and it is the right one', (_name, screen, quest, what, want) => {
    // (The shoot on the pear stump is always there.)
    const seen = (g: Game): string[] => tiles(g, screen, what).filter((t) => t !== 'sapling_a' || on('E5').some((e) => e.id.startsWith('e5_tree_a') && g.cond(e.props.cond)));
    want.forEach((w, n) => expect(seen(day(n, [quest])), `${n} stones`).toEqual([w]));
  });
  it('before anybody has helped: ribs, no tree, and a well that runs dry with the Citadel', () => {
    for (let n = 0; n <= 8; n++) {
      expect(tiles(day(n), 'H11', /^boat(frame|planked|painted|out)/)).toEqual(['boatframe']);
      expect(tiles(day(n), 'E5', /^sapling_[bcd]/)).toEqual([]);
      expect(tiles(day(n), 'O7', /^townwell/)).toEqual([n < 5 ? 'townwell_pump' : 'townwell_dry']);
    }
    const g = day(5);
    g.save.quests.q_su_well = 'fetch';
    expect(tiles(g, 'O7', /^townwell/)).toEqual(['townwell_dug']);
  });
  it('Leafhollow takes its boards down after the first stone, Reedbank its ropes after the crypt, and Emberstead has nails after the Fortress', () => {
    for (const s of ['C6', 'D6', 'E6']) expect([tiles(day(0), s, /boards$|boards_/).length, tiles(day(1), s, /boards_/).length], s).toEqual([1, 0]);
    expect([tiles(day(0), 'C6', /^boardstack/).length, tiles(day(1), 'C6', /^boardstack/).length]).toEqual([0, 1]);
    for (const s of ['B9', 'C9', 'D9']) expect([tiles(day(5), s, /^walkrope/).length, tiles(day(6), s, /^walkrope/).length], s).toEqual([1, 0]);
    const racks = (n: number): number => ['M10', 'N10', 'O10'].flatMap((s) => tiles(day(n), s, /^swordrack/)).length;
    expect([0, 1, 4, 6, 7].map(racks)).toEqual([0, 1, 2, 3, 0]);
    for (const s of ['M10', 'N10', 'O10']) expect(tiles(day(7), s, /^nailrack/)).toEqual(['nailrack']);
  });
  it('on the shore they keep watch from the first stone on, and from the second somebody else has been there', () => {
    const at = (n: number): string[] => tiles(day(n), 'J10', /stool|cowbell|prints|rings|basketrow/).sort();
    expect(at(0)).toEqual([]);
    expect(at(1)).toEqual(['cowbell_post', 'watch_stool']);
    expect(at(2)).toEqual(['bucket_rings', 'cowbell_post', 'watch_stool', 'wet_prints_v']);
    expect(tiles(day(8, [], ['ending_seen']), 'J10', /basketrow/)).toEqual(['basketrow']);
  });
  it('whatever a condition brings can be looked at: its words are there exactly as long as its picture', () => {
    for (const e of land.entities.filter((q) => q.type === 'sign' && q.props.bare === true && q.props.cond)) {
      const marks = land.entities.filter((q) => q.type === 'mark' && /^_\d\d$/.test(q.id.slice(e.id.length)) && q.id.startsWith(e.id));
      expect(marks.length, e.id).toBeGreaterThan(0);
      for (const m of marks) expect(m.props.cond, m.id).toBe(e.props.cond);
    }
  });
});

describe('people who are not where they were', () => {
  const where = (g: Game, name: string): string[] => land.entities.filter((e) => e.type === 'npc' && String(e.props.name).endsWith(name) && g.cond(e.props.cond)).map((e) => `${String.fromCharCode(65 + Math.floor(e.x / 10))}${Math.floor(e.y / 9) + 1}`);
  it('Brakka sits by the board until the last tag hangs there, and Slate is in town from then on', () => {
    expect([where(day(2), 'Brakka'), where(day(2), 'Slate')]).toEqual([['L4'], []]);
    expect([where(day(3), 'Brakka'), where(day(3), 'Slate')]).toEqual([['L4'], []]);
    const g = day(3, [], ['seen.slate_tag']);
    expect([where(g, 'Brakka'), where(g, 'Slate')]).toEqual([[], ['J4']]);
  });
  it('Brannoch and Halvenne camp on the way to their ruin as long as it is open and not done, and nothing else is about there', () => {
    expect([1, 2, 3, 4, 5].map((n) => where(day(n), 'Brannoch').join())).toEqual(['', 'H2', 'H2', '', '']);
    expect([3, 4, 5].map((n) => where(day(n), 'Halvenne').join())).toEqual(['', 'P7', '']);
    for (const s of ['H2', 'P7']) expect(on(s).filter((e) => e.type === 'enemy'), s).toEqual([]);
  });
  it('one Bram, one Torsten, one Jo, one Arn, one Ilse, one Nan, whatever has been done', () => {
    for (let n = 0; n <= 8; n++) for (const done of [[], ['q_fw_ice', 'q_su_scarab', 'q_sh_ore'], ['q_fw_ice', 'q_su_scarab', 'q_sh_ore', 'q_sw_festival'], ['q_fw_ice', 'q_sh_warden', 'q_sw_festival']]) for (const flags of [[], ['seen.evening'], ['seen.evening', 'veil.stabilised'], ['seen.evening', 'veil.stabilised', 'ending_seen', 'seen.lantern_night'], ['seen.evening', 'veil.stabilised', 'ending_seen', 'seen.lantern_night', 'seen.lanterns_out']]) {
      if (flags.length > 0 && n < 8) continue; // the last evening and the days after it only come with all eight
      if (flags.includes('seen.lantern_night') && !done.some((q) => q === 'q_sw_festival')) continue; // no lanterns without the errand
      const g = day(n, done, flags);
      for (const name of ['Bram', 'Torsten', 'Granit', 'Jo', 'Arn', 'Ilse', 'Nan', 'Burner']) expect(where(g, name).length, `${name}, ${n} stones, ${done.join()} ${flags.join()}`).toBe(1);
    }
    expect([2, 3, 4, 7].map((n) => where(day(n), 'Bram').join())).toEqual(['H11', 'J10', 'H11', 'J10']);
  });
  it('the night of the lanterns: whoever he has helped is there, at most six and the one who made them, until he leaves the town', () => {
    const all = ['q_sw_festival', 'q_wb_boat', 'q_lh_seed', 'q_sh_warden', 'q_sh_stove', 'q_fw_ice', 'q_su_well'];
    const guests = (g: Game): number => land.entities.filter((e) => e.type === 'npc' && /^k[78]_/.test(e.id) && !/_(jo|garrow)$/.test(e.id) && g.cond(e.props.cond)).length;
    const homes = (g: Game): string[] => ['Thistlewane', 'Corwin', 'Granit', 'Hilde', 'Nadim', 'Lisbet', 'Torsten', 'Harbormaster Jo'].flatMap((name) => {
      const n = [...MAPS.values()].flatMap((m) => m.entities).filter((e) => e.type === 'npc' && String(e.props.name ?? '').endsWith(name) && g.cond(e.props.cond) && !/^k7_/.test(e.id)).length;
      return n > 1 ? [`${name} ${n}`] : [];
    });
    // Before he has set foot on the quay only those are there whom he sees as it begins; the ones on the dock are still at home.
    expect(guests(day(8, all, ['ending_seen']))).toBe(3);
    expect(homes(day(8, all, ['ending_seen']))).toEqual([]);
    expect(guests(day(8, all, ['ending_seen', 'seen.lantern_night']))).toBe(7);
    expect(homes(day(8, all, ['ending_seen', 'seen.lantern_night']))).toEqual([]);
    expect(guests(day(8, ['q_sw_festival', 'q_wb_boat'], ['ending_seen', 'seen.lantern_night']))).toBe(2);
    expect(guests(day(8, all, ['ending_seen', 'seen.lantern_night', 'seen.lanterns_out']))).toBe(0);
    expect(guests(day(8, all))).toBe(0);
  });
});

describe('the shore on the last evening', () => {
  it('leaves the lane, the way in from the north and the light free, and one can talk to every one of them', () => {
    const g = day(8, [], ['seen.evening', 'seen.ball']);
    const c = cell('J10');
    const taken = new Set(on('J10').filter((e) => (['npc', 'rest'].includes(e.type) || (e.type === 'patch' && Number(e.props.terrain) === TERRAIN.solid)) && g.cond(e.props.cond)).flatMap((e) => Array.from({ length: e.w }, (_, i) => `${e.x + i - c.x},${e.y - c.y}`)));
    for (const [x, y] of [...Array.from({ length: 10 }, (_, x) => [x, 5]), [1, 1], [1, 2], [1, 3], [1, 4], [6, 6], [6, 7], [7, 6], [7, 7]]) expect(taken.has(`${x},${y}`), `${x},${y}`).toBe(false);
    for (const who of ['maren', 'jo', 'nell', 'dagny', 'slate']) {
      const s = sim(MAPS, 'overworld', 'from_veil');
      for (const f of ['opening_done', 'has_wand', 'seen.evening', 'seen.ball']) s.g.setFlag(f);
      s.step(3);
      const e = land.entities.find((q) => q.id === `j10_${who}`)!;
      expect(s.g.actor(e.id)?.off, who).toBe(false);
      const free = ([[0, 1], [0, -1], [1, 0], [-1, 0]] as const).some(([dx, dy]) => { const [x, y] = [e.x + dx, e.y + dy]; return s.g.terrain(x, y) === TERRAIN.floor && !taken.has(`${x - c.x},${y - c.y}`); });
      expect(free, who).toBe(true);
    }
  });
});

describe('what happens by itself', () => {
  it('the lanterns are lit once, he can walk on, and when he leaves the town the guests have gone home', () => {
    const s = sim(MAPS, 'overworld', 'out_sw_inn');
    for (const f of ['opening_done', 'has_wand', 'seen.evening', 'veil.stabilised', 'ending_seen']) s.g.setFlag(f);
    s.g.save.quests.q_sw_festival = 'done';
    s.g.flagVer++;
    const at = (screen: string, x: number, y: number): void => { const c = cell(screen); s.g.p.x = (c.x + x) * 16 + 3; s.g.p.y = (c.y + y) * 16 + 8; };
    at('K7', 6, 5);
    for (let i = 0; i < 1200 && (i < 60 || s.g.script.active); i++) s.step(1);
    expect(s.g.script.active).toBe(false);
    expect([s.g.flags.has('seen.lantern_night'), s.g.flags.has('seen.lanterns_out')]).toEqual([true, false]);
    const t = land.entities.find((e) => e.id === 'l7_home')!;
    s.g.p.x = t.x * 16 + 3; s.g.p.y = t.y * 16 + 8;
    s.step(120);
    expect(s.g.flags.has('seen.lanterns_out')).toBe(true);
  });
  it('one hears him knock at the pit until he is out', () => {
    for (const [stones, want] of [[2, 1], [3, 0]] as const) {
      const s = sim(MAPS, 'overworld', 'out_sh_hall');
      const g = day(stones);
      s.g.setFlag('opening_done');
      s.g.save.progress = g.save.progress;
      s.g.flagVer++;
      const heard: string[] = [];
      const t = land.entities.find((e) => e.id === 'm4_knocks')!;
      s.g.p.x = t.x * 16 + 3; s.g.p.y = t.y * 16 + 8;
      const start = s.g.script.start.bind(s.g.script);
      s.g.script.start = (game, steps) => { heard.push(JSON.stringify(steps)); start(game, steps); };
      s.step(120);
      expect(heard.filter((h) => h.includes('"knock"')).length, `${stones} stones`).toBe(want);
    }
  });
});
