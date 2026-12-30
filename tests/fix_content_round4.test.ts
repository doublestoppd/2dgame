// Content fixes of the fourth round: outdoor lines, names, door words, the
// order of the reveals, the companion's two unused flags, one signpost and
// the fronts of the eight dungeons.

import { describe, expect, it } from 'vitest';
import fish from '../src/content/fish/fish.json';
import { TERRAIN } from '../src/core/mapFormat';
import { acquireSpell, collectRelic, defeatBoss } from '../src/core/progression';
import { DUNGEONS, SCRIPTS } from '../src/game/data';
import { SHUT } from '../src/game/behaviors';
import { doorSprite } from '../src/game/looks';
import type { Game } from '../src/game/game';
import { putDog } from '../src/game/dog';
import { mainGoal } from '../src/game/goals';
import { dialogPages } from '../src/game/script';
import { readScene, shippedMaps, sim, tileFree, walkTo, type Sim } from './helpers';
import { authored } from './world_state';

const maps = shippedMaps();
const world = maps.get('overworld')!;
const byId = (map: string, id: string) => maps.get(map)!.entities.find((e) => e.id === id)!;
const outdoor = (name: string) => world.entities.find((e) => e.type === 'npc' && e.props.name === name)!;
const talk = (s: Sim, script: string): string => {
  s.g.run(script);
  return readScene(s).join(' | ');
};
function relics(g: Game, count: number): void {
  let pr = g.save.progress;
  for (const d of DUNGEONS.slice(0, count)) pr = collectRelic(defeatBoss(acquireSpell(pr, d.spell), d.id), d.id);
  g.save.progress = pr;
  g.flagVer++;
}

describe('outdoor villagers', () => {
  it('Old Rill and Garnet do not repeat the elder, and what they say is true', () => {
    // (What Rill had on his hook that night, and what he gets when it's quiet again.)
    const rill = (SCRIPTS.town_reedbank_rill ?? []).filter((s) => s[0] === 'say').map((s) => String(s[2])).join(' ');
    // (What Garnet tells of the night it started.)
    const garnet = String((SCRIPTS.town_emberstead_garnet ?? []).find((s) => s[0] === 'say' && /west road/.test(String(s[2])))?.[2]);
    expect(rill).not.toMatch(/Hollow Crypt/);
    expect(garnet).not.toMatch(/Shattered Fortress/);
    for (const t of [String(outdoor('Old Rill').props.text), garnet]) expect(dialogPages(t, true).length, t).toBe(1);
    // A marsh fishing spot in the southwest corner of Reedbank, with those fish in it.
    expect(rill).toMatch(/Loach/);
    expect(rill).toMatch(/Lantern Gar/);
    const town = byId('overworld', 'poi_reedbank');
    const spot = world.entities.find((e) => e.type === 'fishing' && e.props.table === 'marsh' && Math.abs(e.x - town.x) <= 11 && Math.abs(e.y - town.y) <= 8)!;
    if (authored('B9')) {
      expect(spot.x).toBeLessThan(town.x);
      expect(spot.y).toBeGreaterThan(town.y);
    }
    const names = fish.marsh.map((f) => f.name);
    expect(names).toContain('Lantern Gar');
    expect(names[0]).toBe('Mud Loach');
    // The west road of Emberstead: over the raised bridge, and on to Willowbrook.
    expect(garnet).toMatch(/west road.*Willowbrook/);
    const [from, over, to] = ['emberstead', 'gate_barrier_willowbrook_e', 'willowbrook'].map((id) => byId('overworld', id));
    expect(over!.x).toBeLessThan(from!.x);
    expect(to!.x).toBeLessThan(over!.x);
    expect(byId('overworld', 'emberstead').type).toBe('waystone');
  });

  it("Sunniva's child is called Eskil everywhere, and is a face in the house", () => {
    expect(byId('fw_house1', 'mika').props.name).toBe('Eskil');
    const s = sim(maps, 'fw_house1', 'door');
    expect(talk(s, 'town_fw_house1_mika')).toMatch(/^Eskil: /);
    s.g.save.quests.q_fw_ice = 'done';
    expect(talk(s, 'town_fw_house1_mika')).toMatch(/i told torsten that mama caught it/);
    s.g.save.quests.q_fw_ice = 'fish';
    s.g.setFlag('fish.frost_pike');
    expect(talk(s, 'town_fw_house1_sunniva')).toMatch(/eskil! go tell torsten!/);
  });
});

describe('doors', () => {
  it('every such door of the shipped game shows what opens it, and does not say it', () => {
    let seen = 0;
    const vague: string[] = [];
    for (const m of maps.values()) {
      if (!m.entities.some((e) => e.type === 'door' && e.props.lock === 'cond')) continue;
      const g = sim(maps, m.id, m.entities.find((e) => e.type === 'spawn')!.id).g;
      for (const a of g.actors.filter((o) => o.type === 'door' && o.props.lock === 'cond')) {
        seen++;
        const words = String(a.props.text ?? a.props.message ?? '') || SHUT;
        if (/Something elsewhere|will not open yet/.test(words)) vague.push(`${m.id}/${a.id}`);
        // The plain picture tells the player nothing about what opens it.
        if (doorSprite(a, g) === 'door:cond') vague.push(`${m.id}/${a.id}: no picture (${String(a.props.cond)})`);
      }
    }
    expect(vague).toEqual([]);
    expect(seen).toBeGreaterThan(30);
  });

  it('the wind lock doors open with the turbine of the Squall Engine and do not say so', () => {
    const fan = byId('d04_f2', 'd04_windlock_fan');
    expect([fan.type, fan.props.flag]).toEqual(['turbine', 'd04.windlock']);
    const room = maps.get('d04_f2')!.entities.find((e) => e.type === 'room' && fan.x >= e.x && fan.x < e.x + e.w && fan.y >= e.y && fan.y < e.y + e.h)!;
    expect(room.props.name).toBe('Squall Engine');
    // South-west corner of that room.
    expect(fan.x - room.x).toBeLessThanOrEqual(1);
    expect(room.y + room.h - 1 - fan.y).toBeLessThanOrEqual(1);
    const doors = ['d04_f1', 'd04_f2'].flatMap((id) => maps.get(id)!.entities.filter((e) => e.type === 'door' && e.props.cond === 'd04.windlock').map((e) => [id, e] as const));
    expect(doors.length).toBe(3);
    for (const [id, e] of doors) expect(String(e.props.text), `${id} ${e.id}`).toMatch(/^It won't open( from this side)?\.$/);
    // Trying the door shows it, and the flag opens the door.
    const s = sim(maps, 'd04_f1', 'entrance');
    const door = s.g.actor('r1_1_door_e')!;
    s.place(18, 13);
    s.step(1, { x: 1, y: 0 });
    s.press('interact');
    expect(readScene(s).join(' ')).toMatch(/it won't open/);
    s.g.setFlag('d04.windlock');
    s.step(2);
    expect(door.solid).toBe(false);
  });
});

describe('the order of the reveals', () => {
  /** What the builders did over there, and what he did himself: whoever says it before he has seen it gives it away. */
  const broke = /everything over there (dried up|died)|took eight stones|took their ground/;

  it('Olm and Halvenne say nothing of the broken world until Oswin has read it in the stones', () => {
    for (const count of [0, 2, 3]) {
      const olm = sim(maps, 'sh_hall', 'door');
      const sage = sim(maps, 'su_sage', 'door');
      for (const s of [olm, sage]) {
        relics(s.g, count);
        s.g.save.quests.q_fw_apprentice = 'done';
        s.g.setFlag('restored.d03', count === 3);
      }
      for (let i = 0; i < 4; i++) {
        expect(talk(olm, 'town_sh_hall_olm'), `${count} relics`).not.toMatch(broke);
        expect(talk(sage, 'town_su_sage_halvenne'), `${count} relics`).not.toMatch(broke);
      }
    }
    // Four relics: the way out of the dungeon leads outdoors, and there Oswin tells it first.
    const s = sim(maps, 'd04_f1', 'entrance');
    relics(s.g, 4);
    s.g.setFlag('restored.d04');
    s.g.setFlag('seen.story_tier_1');
    s.g.enterMap('overworld', 'from_d04');
    s.step(120);
    // (At the tower he says something else first. What the stones show comes with the next quiet moment, and that is what the goal says.)
    expect(s.g.flag('pending.story_tier_2')).toBe(true);
    s.skipText();
    expect(mainGoal(s.g).id).toBe('talk');
    s.g.p.facing = 'down';
    putDog(s.g.dog!, s.g.p.x - 1, s.g.p.y + 14);
    s.press('interact');
    expect(s.g.flag('pending.story_tier_2')).toBe(false);
    expect(s.g.flag('seen.story_tier_2')).toBe(true);
    expect(readScene(s).join(' ')).toMatch(/took too much, and the other world broke/);
    s.g.save.quests.q_fw_apprentice = 'done';
    s.g.enterMap('su_sage', 'door');
    s.step(5);
    s.g.setFlag('seen.halvenne_letter');
    s.g.setFlag('seen.halvenne_camp');
    let said = '';
    for (let i = 0; i < 4; i++) said += talk(s, 'town_su_sage_halvenne');
    expect(said).toMatch(broke);
    relics(s.g, 7);
    s.g.enterMap('sh_hall', 'door');
    s.step(5);
    // Slate has told him who cut the marks in the mine. The rest he hears from the hero, who has to have seen it.
    s.g.setFlag('restored.d03');
    let olm = '';
    for (let i = 0; i < 3; i++) olm += talk(s, 'town_sh_hall_olm');
    expect(olm).toMatch(/hessa/);
    expect(olm).not.toMatch(broke);
    s.g.setFlag('seen.story_seven');
    expect(talk(s, 'town_sh_hall_olm')).toMatch(broke);
  });
});

describe('what the dog makes of it', () => {
  const at = (count: number, flags: string[]): Sim => {
    const s = sim(maps, 'overworld', 'start');
    relics(s.g, count);
    for (const f of flags) s.g.setFlag(f);
    return s;
  };
  const merge = /two souls in one body become one/;

  it('the hero tells Oswin once about the writing in the Hollow Crypt, then the hint follows', () => {
    const s = at(4, ['d06.lore_merge']);
    const first = talk(s, 'dog_talk');
    expect(first).toMatch(merge);
    expect(first).toMatch(/Oswin: i was afraid of that/);
    const next = talk(s, 'dog_talk');
    expect(next).toMatch(/buried citadel/);
    expect(next).not.toMatch(merge);
  });

  it('not before it has been read, and not after the third story scene has dealt with it', () => {
    expect(talk(at(4, []), 'dog_talk')).not.toMatch(merge);
    expect(talk(at(6, ['d06.lore_merge', 'seen.story_tier_3']), 'dog_talk')).not.toMatch(merge);
  });

  it('after the Release ending he does not know the name Oswin; he is told once', () => {
    const s = at(8, ['veil.vaelkor', 'veil.stabilised', 'ending.release', 'ending_seen', 'dog_plain']);
    const said = [0, 1, 2, 3, 4].map(() => talk(s, 'dog_talk'));
    expect(said[0]).toMatch(/barks happily/);
    expect(said[1]).toMatch(/you say oswin's name/);
    expect(said[2]).toMatch(/drops a stick/);
    expect(said[3]).toMatch(/barks happily/);
    expect(said[4]).toMatch(/drops a stick/);
    const union = at(8, ['veil.vaelkor', 'veil.stabilised', 'ending.union', 'ending_seen']);
    for (let i = 0; i < 4; i++) expect(talk(union, 'dog_talk')).not.toMatch(/you say oswin's name/);
  });
});

describe('the fingerposts', () => {
  it('point the way the places lie', () => {
    const DIR: Record<string, [number, number]> = { North: [0, -1], East: [1, 0], South: [0, 1], West: [-1, 0] };
    const posts = world.entities.filter((e) => e.type === 'sign' && e.id.startsWith('post_'));
    expect(posts.length).toBeGreaterThanOrEqual(3);
    for (const post of posts) {
      for (const [, dir, names] of String(post.props.text).matchAll(/(North|East|South|West): ([^.]+)\./g)) {
        for (const name of names!.split(', ')) {
          const goal = world.entities.find((e) => e.type === 'waystone' && e.props.name === name)!;
          expect(goal, name).toBeDefined();
          const [dx, dy] = DIR[dir!]!;
          expect((goal.x - post.x) * dx + (goal.y - post.y) * dy, `${post.id}: ${dir}: ${name}`).toBeGreaterThan(0);
        }
      }
    }
  });
});

describe('dungeon fronts', () => {
  const W = world.width;
  const tile = (layer: 'ground' | 'objects', x: number, y: number): string => world.palette[world.layers[layer][y * W + x]! - 1] ?? '';
  const HALF: Record<string, [hw: number, ht: number]> = { d01: [3, 3], d02: [3, 3], d03: [3, 2], d04: [2, 3], d05: [4, 2], d06: [2, 2], d07: [4, 3], d08: [3, 3] };

  // The ground of the walk, from the door outwards: the slabs of the house, or what lies before this one (snow, sand, a mine road).
  const three = (t: string): string[] => [t, t, t];
  const WALK: Record<string, string[]> = { d01: three('d01_floor2'), d02: three('d02_floor2'), d03: three('dirt_path'), d04: three('snow'), d05: ['d05_floor', 'sand', 'sand'], d06: three('d06_floor2'), d07: three('d07_floor'), d08: three('d08_floor2') };

  for (const [id, [hw, ht]] of Object.entries(HALF)) {
    it(`${id} has a front of its own, closed all round, with an open way to the door`, () => {
      const door = byId('overworld', `to_${id}`);
      const land = byId('overworld', `from_${id}`);
      expect([land.x, land.y]).toEqual([door.x, door.y + 1]);
      const used = new Set<string>();
      let plain = 0;
      for (let y = door.y - ht; y <= door.y; y++) for (let x = door.x - hw; x <= door.x + hw; x++) {
        const isDoor = x === door.x && y === door.y;
        expect(world.collision[y * W + x], `${x},${y}`).toBe(isDoor ? TERRAIN.floor : TERRAIN.solid);
        const t = tile('objects', x, y);
        used.add(t);
        if (t === `${id}_wall`) plain++;
      }
      // Its mark is its own picture (src/platform/art/fronts.ts): most of the front is that, and nothing of another gateway's.
      const own = [...used].filter((t) => t.startsWith(`front_${id}_`)), foreign = [...used].filter((t) => /^front_d\d\d_/.test(t) && !own.includes(t));
      expect(own.length, [...used].join(' ')).toBeGreaterThan(((ht + 1) * (hw * 2 + 1)) / 2);
      expect(foreign, id).toEqual([]);
      expect(used.size).toBeGreaterThanOrEqual(6);
      expect(plain).toBeLessThan(((ht + 1) * (hw * 2 + 1)) / 2);
      // The paved walk is clear, and walking up it goes in.
      const s = sim(maps, 'overworld', `from_${id}`);
      relics(s.g, 8);
      for (let t = 1; t <= 4; t++) s.g.setFlag(`seen.story_tier_${t}`);
      for (let y = door.y + 1; y <= door.y + 3; y++) {
        expect(tile('ground', door.x, y)).toBe(WALK[id]![y - door.y - 1]);
        expect(tileFree(s.g, door.x, y), `${door.x},${y}`).toBe(true);
      }
      s.place(door.x, door.y + 3);
      expect(walkTo(s, [door.x, door.y], { tick: () => { s.g.p.inv = 1; } })).toBe(true);
      s.step(60);
      expect(s.g.map.id).toBe(`${id}_f1`);
    });
  }
});

describe('the first gateway door', () => {
  it('the dog stops there and says why, once, and the hero can go in', () => {
    // (The first is always the Overgrown Sanctuary: the other of the first pair lies under deep water.)
    for (const id of ['d01']) {
      const s = sim(maps, 'overworld', `from_${id}`);
      const door = maps.get('overworld')!.entities.find((e) => e.id === `to_${id}`)!;
      s.place(door.x, door.y + 4);
      s.step(5);
      expect(s.g.script.active).toBe(false);
      s.step(40, { x: 0, y: -1 });
      expect(s.g.flag('seen.first_door'), id).toBe(true);
      expect(readScene(s).join(' ')).toMatch(/i can't go in there.*holding the gateway open.*i was going to/);
      expect(s.g.script.active).toBe(false);
      s.step(90, { x: 0, y: -1 });
      expect(s.g.map.id).toBe(`${id}_f1`);
      // The other door says nothing more.
      s.g.enterMap('overworld', 'from_d02');
      s.step(10);
      s.step(30, { x: 0, y: 1 });
      expect(s.g.script.active).toBe(false);
    }
  });
});
