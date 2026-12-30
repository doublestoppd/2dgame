// The hero who goes his own way after the opening: the world has something for
// him wherever he looks, it is true in every order, and after a long while it
// reminds him, softly, that something is going on.

import { describe, expect, it } from 'vitest';
import { LIFE } from '../content-src/world/life';
import { TILE } from '../src/core/config';
import { TERRAIN } from '../src/core/mapFormat';
import { acquireSpell, collectRelic, defeatBoss } from '../src/core/progression';
import { screenOrigin } from '../src/core/world';
import { SCRIPTS } from '../src/game/data';
import { completeDungeon } from '../src/game/debug';
import { heroSpot, mainGoal, nearPlace, wayWords } from '../src/game/goals';
import { NUDGE_AFTER } from '../src/game/nudge';
import { drive, face, shippedMaps, sim, tileFree, walkTo, type Sim } from './helpers';

const MAPS = shippedMaps();
/** Everything one conversation says, read through with the button. */
function talk(s: Sim, script: string): string {
  s.g.run(script);
  return read(s);
}
function read(s: Sim): string {
  const g = s.g;
  let out = '';
  let last: unknown = null;
  for (let i = 0; i < 6000 && g.script.active; i++) {
    const d = g.script.dialog;
    if (d && d !== last) out += `${d.speaker}: ${d.pages.flat().join(' ')}\n`;
    last = d;
    if (d) s.press('interact');
    else s.step(1);
  }
  return out;
}
/** Put him down near a place of the world map. */
function at(s: Sim, id: string): void {
  if (s.g.map.id !== 'overworld') s.g.enterMap('overworld', 'start');
  const e = MAPS.get('overworld')!.entities.find((o) => o.id === `poi_${id}`)!;
  s.place(e.x, e.y);
}

describe('which way', () => {
  const done = ['d01', 'd02', 'd03', 'd04', 'd05', 'd06', 'd07', 'd08'];
  it('is told from where he stands: never the way to a place he is standing in', () => {
    for (let n = 0; n < done.length; n++) {
      for (const from of ['willowbrook', 'leafhollow', 'stillwater', 'stonehaven', 'frostwick', 'sunwell', 'reedbank', 'emberstead', ...done]) {
        const s = sim(MAPS, 'overworld', 'start');
        const g = s.g;
        for (const f of ['vest_scene', 'rook_home', 'seen.flame_out', 'dog.merge_told']) g.setFlag(f);
        for (const d of done.slice(0, n)) completeDungeon(g, d);
        for (let t = 1; t <= 4; t++) g.setFlag(`seen.story_tier_${t}`);
        for (const d of done) g.setFlag(`seen.after_${d}`);
        at(s, from);
        const goal = done[n]!;
        expect(mainGoal(g).id).toBe(goal);
        const text = talk(s, 'dog_talk');
        expect(text, `${goal} from ${from}`).not.toBe('');
        const town = mainGoal(g).target.replace('poi_', '');
        // Near it he does not name the country it is in as if it were far off.
        if (nearPlace(g, goal)) expect(text, `${goal} from ${from}`).not.toMatch(new RegExp(`by ${town}|at ${town}|a long way|North to the crossroads`, 'i'));
        if (from === goal) expect(wayWords(g)).toBe('right here');
        // A compass word is the right one.
        const word = /(north|south)?-?(east|west)? of here/.exec(text);
        if (word && word[0] !== ' of here') {
          const e = MAPS.get('overworld')!.entities.find((o) => o.id === `poi_${goal}`)!;
          const [x, y] = heroSpot(g)!;
          const [dx, dy] = [e.x - x, e.y - y];
          if (word[2] === 'east') expect(dx).toBeGreaterThan(0);
          if (word[2] === 'west') expect(dx).toBeLessThan(0);
          if (word[1] === 'south') expect(dy).toBeGreaterThan(0);
          if (word[1] === 'north') expect(dy).toBeLessThan(0);
        }
      }
    }
  });

  it('knows the door he went in at', () => {
    const s = sim(MAPS, 'sw_inn', 'door');
    const spot = heroSpot(s.g)!;
    const poi = MAPS.get('overworld')!.entities.find((o) => o.id === 'poi_stillwater')!;
    expect(Math.hypot(spot[0] - poi.x, spot[1] - poi.y)).toBeLessThan(15);
    expect(nearPlace(s.g, 'stillwater')).toBe(true);
    expect(nearPlace(s.g, 'willowbrook')).toBe(false);
  });

  it('comes first when he asks the dog, and the chat comes after it', () => {
    const s = sim(MAPS, 'overworld', 'start');
    const first = talk(s, 'dog_talk');
    expect(first).toContain('Overgrown Sanctuary');
    expect(talk(s, 'dog_talk')).toContain('How does he walk on four legs?');
    expect(talk(s, 'dog_talk')).toBe(first);
    expect(talk(s, 'dog_talk')).toContain('still asleep');
    // The game is continued: the way again, whatever they were talking about.
    s.g.loadGame(JSON.parse(JSON.stringify({ ...s.g.save, flags: [...s.g.flags] })));
    read(s);
    expect(talk(s, 'dog_talk')).toContain('Overgrown Sanctuary');
  });
});

describe('a long time without getting on', () => {
  it('points at a far light once, then sends a word, further and further apart', () => {
    const s = sim(MAPS, 'overworld', 'start');
    const g = s.g;
    g.actors = g.actors.filter((a) => a.team !== 'enemy');
    const heard: { at: number; what: string }[] = [];
    let time = 0;
    let pointed = 0;
    const go = (seconds: number): void => {
      for (let i = 0; i < seconds * 60; i++) {
        s.step(1);
        time += 1 / 60;
        // (The ground shakes only when a stone has been taken.)
        expect(g.shake).toBe(0);
        expect(g.sfx).not.toContain('rumble');
        if (g.dog!.point && time - pointed > 5) {
          pointed = time;
          heard.push({ at: time, what: 'light' });
          expect(g.sfx).toContain('whine');
          expect(g.fx.some((p) => p.kind === 'ring')).toBe(true);
        }
        if (g.script.active) heard.push({ at: time, what: read(s) });
      }
    };
    go(NUDGE_AFTER[0]! - 5);
    expect(heard).toEqual([]);
    go(20);
    expect(heard.map((h) => h.what)).toEqual(['light']);
    // The second waits until he comes into another part of the country.
    go(NUDGE_AFTER[1]! + 10);
    expect(heard.length).toBe(1);
    const o = screenOrigin('H8');
    s.place(o.x + 5, o.y + 5);
    for (let y = 0; y < 9 && !tileFree(g, o.x + 5, o.y + y); y++) s.place(o.x + 5, o.y + y + 1);
    g.actors = g.actors.filter((a) => a.team !== 'enemy');
    go(3);
    expect(heard.length).toBe(2);
    expect(heard[1]!.what).toMatch(/^Oswin: /);
    for (let i = 1; i <= 4; i++) expect(JSON.stringify(SCRIPTS[`nudge_${i}`])).not.toMatch(/you should|we must|we have to|go to|hurry/i);
  }, 120_000);

  it('keeps quiet in a fight', () => {
    const s = sim(MAPS, 'overworld', 'start');
    const g = s.g;
    g.cheats.invincible = true;
    s.step(5);
    g.nudge.t = NUDGE_AFTER[0]! + 1;
    const foe = g.spawn('enemy', g.p.x + 60, g.p.y, { kind: 'meadow_slime' }, 'near_foe');
    s.step(60);
    expect(g.nudge.n).toBe(0);
    foe.remove = true;
    s.step(10);
    expect(g.nudge.n).toBe(1);
  });
});

describe('early, and in the wrong order', () => {
  it('coming out of the Sanctuary with the fire and without the stone is worth a word, once', () => {
    const s = sim(MAPS, 'd01_f1', 'entrance');
    const g = s.g;
    g.save.progress = acquireSpell(g.save.progress, 'flame');
    g.enterMap('overworld', 'from_d01');
    expect(read(s)).toContain('What did you do?');
    g.enterMap('d01_f1', 'entrance');
    g.enterMap('overworld', 'from_d01');
    expect(read(s)).toBe('');
    // And in the talks afterwards the fire is not news a second time: only who has not shown it to him hears it there.
    const all = (o: Sim): string => { o.g.save.progress = collectRelic(defeatBoss(o.g.save.progress, 'd01'), 'd01'); o.g.flagVer++; return Array.from({ length: 12 }, () => talk(o, 'dog_talk')).join(' '); };
    expect(all(s)).not.toContain('It never made fire for me');
    const other = sim(MAPS, 'overworld', 'start');
    other.g.save.progress = acquireSpell(other.g.save.progress, 'flame');
    expect(all(other)).toContain('It never made fire for me');
  });

  it('nobody sends him to a gateway that is not next', () => {
    const early = sim(MAPS, 'fw_inn', 'door');
    expect(talk(early, 'town_fw_inn_hilde')).not.toContain('going up there');
    const lake = sim(MAPS, 'sw_inn', 'door');
    // Jasper sends nobody anywhere: he saw the light over the palace, and he talks about his eels.
    const eels = talk(lake, 'town_sw_inn_tobin');
    expect(eels).toContain('Sunken Palace');
    expect(eels).not.toMatch(/\b(go|going) (out|down|over) there|you should|you ought/i);
    // Hilde hears of the tower from the hero himself, and only when it is next.
    const right = sim(MAPS, 'fw_inn', 'door');
    completeDungeon(right.g, 'd01');
    expect(talk(right, 'town_fw_inn_hilde')).not.toContain('going up there');
    completeDungeon(right.g, 'd02');
    expect(talk(right, 'town_fw_inn_hilde')).toContain('going up there');
  });

  it('the Sunken Palace stays shut while the first stone lies in the woods', () => {
    const s = sim(MAPS, 'overworld', 'start');
    const door = MAPS.get('overworld')!.entities.find((e) => e.id === 'to_d02')!;
    expect(s.g.cond(door.props.cond)).toBe(false);
    s.g.save.progress = defeatBoss(s.g.save.progress, 'd01');
    expect(s.g.cond(door.props.cond)).toBe(false);
    completeDungeon(s.g, 'd01');
    expect(s.g.cond(door.props.cond)).toBe(true);
  });

  it('the harbourmaster sees her beacon lit too early, and Rook gets home by himself when he is left out there', () => {
    const s = sim(MAPS, 'overworld', 'start');
    const g = s.g;
    g.setFlag('has_vest', false);
    g.setFlag('beacon_stillwater');
    expect(talk(s, 'town_stillwater_jo')).toContain('middle of the day');
    completeDungeon(g, 'd01');
    g.setFlag('vest_scene');
    s.step(2);
    expect(g.actor('npc_13')!.off).toBe(true);
    completeDungeon(g, 'd02');
    s.step(2);
    expect(g.actor('npc_13')!.off).toBe(false);
    expect(g.actor('rook_boat')!.off).toBe(true);
    expect(talk(s, 'town_stillwater_rook')).toContain('on my own');
    expect(talk(s, 'town_stillwater_jo')).toContain('I put the oars up on the roof');
  });
});

describe('small things on the way', () => {
  it('stand where they can be met, on every early screen', () => {
    const map = MAPS.get('overworld')!;
    const bad: string[] = [];
    for (const [id, list] of Object.entries(LIFE)) {
      const o = screenOrigin(id);
      list.forEach(([kind, x, y], i) => {
        const k = map.collision[(o.y + y) * map.width + o.x + x];
        if (k !== TERRAIN.floor && k !== TERRAIN.shallow) bad.push(`${kind} ${i + 1} on ${id}`);
      });
    }
    expect(bad).toEqual([]);
    const early = 'C3 C4 F4 J4 E5 F5 J5 C5 K5 L6 G7 I7 D7 M7 G8 F8 I8 F9 J9 I10 E10 K10 L10 I11 J12 I12 F12'.split(' ');
    for (const id of early) {
      const o = screenOrigin(id);
      const has = map.entities.some((e) => e.type === 'critter' && e.x >= o.x && e.x < o.x + 10 && e.y >= o.y && e.y < o.y + 9);
      expect(has, id).toBe(true);
    }
  });

  it('take notice of him: every one of them does something when he comes near', () => {
    const s = sim(MAPS, 'overworld', 'start');
    const g = s.g;
    g.cheats.invincible = true;
    for (const [id, list] of Object.entries(LIFE)) {
      const o = screenOrigin(id);
      list.forEach(([kind, x, y], i) => {
        s.place(o.x + x, o.y + y);
        g.p.x += 5;
        s.step(2);
        const a = g.actor(`${id.toLowerCase()}_life_${i + 1}`)!;
        const from = { x: a.homeX, y: a.homeY };
        let most = 0;
        for (let n = 0; n < 90; n++) {
          s.step(1, { x: n % 30 < 15 ? 1 : -1, y: 0 });
          most = Math.max(most, Math.hypot(a.x - from.x, a.y - from.y) + Number(a.d.high ?? 0));
        }
        if (g.script.active) read(s);
        expect(most, `${kind} on ${id}`).toBeGreaterThan(2);
      });
    }
  });

  it('the hare runs, and can be caught by cutting him off', () => {
    const s = sim(MAPS, 'overworld', 'start');
    const g = s.g;
    g.cheats.invincible = true;
    const o = screenOrigin('F8');
    g.actors = g.actors.filter((a) => a.team !== 'enemy');
    s.place(o.x + 8, o.y + 3);
    const crowns = g.save.crowns;
    const hare = g.actor('f8_hare')!;
    for (let i = 0; i < 60 * 90 && hare.state !== 'caught'; i++) s.step(1, { x: Math.sign(Math.round((hare.x + 4 - g.p.x) / 3)), y: Math.sign(Math.round((hare.y + 8 - g.p.y) / 3)) });
    expect(hare.state).toBe('caught');
    expect(g.save.crowns).toBe(crowns + 5);
  });

  it('the bushes count, and a stone skips', () => {
    const s = sim(MAPS, 'overworld', 'start');
    const g = s.g;
    g.actors = g.actors.filter((a) => a.team !== 'enemy');
    let o = screenOrigin('F5');
    s.place(o.x + 4, o.y + 5);
    s.step(2);
    face(s, 'up');
    g.save.hp = 2;
    const words: string[] = [];
    const watch = (n: number): void => {
      for (let i = 0; i < n; i++) {
        s.step(1);
        for (const f of g.fx) if (f.kind === 'word' && !words.includes(String(f.text))) words.push(String(f.text));
      }
    };
    for (let i = 0; i < 9; i++) {
      s.press('interact');
      watch(45);
    }
    expect(words).toContain('9');
    expect(g.save.hp).toBe(4);
    o = screenOrigin('K10');
    s.place(o.x + 5, o.y + 4);
    s.step(2);
    face(s, 'up');
    words.length = 0;
    s.press('interact');
    watch(120);
    expect(Number(words[0])).toBeGreaterThanOrEqual(1);
  });
});

/** A small bot that has read nothing: it walks to random places, screen by screen, and presses the button at whatever is there. */
describe('the first hour, the wrong way round', () => {
  for (const seed of [5, 41, 88]) {
    it(`wanders without getting stuck, and the goal is always there (seed ${seed})`, () => {
      const s = drive(sim(MAPS, 'overworld', 'start').g);
      const g = s.g;
      g.cheats.invincible = true;
      g.setFlag('has_vest', false);
      g.setFlag('dog.s1c');
      let n = seed;
      const r = (k: number): number => {
        n = (Math.imul(n, 1103515245) + 12345) >>> 0;
        return (n >>> 8) % k;
      };
      let screens = 0;
      const seen = new Set<string>();
      for (let hop = 0; hop < 34; hop++) {
        const t: [number, number] = g.map.properties.world === true
          ? [Math.max(1, Math.min(g.map.width - 2, Math.floor(g.p.x / TILE) + r(25) - 12)), Math.max(1, Math.min(g.map.height - 2, Math.floor(g.p.y / TILE) + r(23) - 11))]
          : [g.transitions[0]!.x, g.transitions[0]!.y];
        try {
          walkTo(s, t, { maxFrames: 60 * 20 });
        } catch {
          // (No way there. He turns round.)
        }
        s.press('interact');
        for (let i = 0; i < 40; i++) s.step(1, { x: r(3) - 1, y: r(3) - 1 }, r(9) === 0 ? ['dodge'] : r(6) === 0 ? ['melee'] : []);
        read(s);
        for (let i = 0; i < 200 && g.fade; i++) s.step(1);
        if (g.mode !== 'play') {
          g.ui.open('none');
          g.mode = 'play';
        }
        if (g.room && !seen.has(`${g.map.id}.${g.room.id}`)) {
          seen.add(`${g.map.id}.${g.room.id}`);
          screens++;
        }
        // Never in a wall, never without a next step, and he can always move.
        expect(g.terrain(Math.floor((g.p.x + 5) / TILE), Math.floor((g.p.y + 4) / TILE)), `hop ${hop} on ${g.map.id}`).not.toBe(TERRAIN.solid);
        const from = [g.p.x, g.p.y];
        let moved = 0;
        for (const v of [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }]) {
          s.step(12, v);
          moved = Math.max(moved, Math.hypot(g.p.x - from[0]!, g.p.y - from[1]!));
          if (g.script.active || g.fade) moved = 99;
          read(s);
        }
        expect(moved, `stuck on ${g.map.id} at ${from}`).toBeGreaterThan(1);
        expect(mainGoal(g).title).not.toBe('');
      }
      expect(screens).toBeGreaterThan(4);
    });
  }
});
