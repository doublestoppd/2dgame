// The playable opening on the shipped maps: every scene is there and acted,
// it is played through with real input, it can be skipped to the same state,
// every save point resumes, and nothing else ever sees it.

import { describe, expect, it } from 'vitest';
import storyScripts from '../src/content/scripts/story.json';
import { TILE } from '../src/core/config';
import { TERRAIN } from '../src/core/mapFormat';
import { screenOrigin, townAt } from '../src/core/world';
import { acquireSpell, defeatBoss } from '../src/core/progression';
import { completeDungeon, giveSpell, gotoPlace, grantUpToTier } from '../src/game/debug';
import { Game } from '../src/game/game';
import { goalSpot, mainGoal, worldOf } from '../src/game/goals';
import { breachSize, FIRST_FOES, FOE_ID, openingActive, openingAllows, openingStage, type OpeningStage } from '../src/game/opening';
import { currentTip, usedControl } from '../src/game/tips';
import type { ScriptStep } from '../src/game/types';
import { OBJECTS } from '../src/platform/art/objects';
import { drive, shippedMaps, sim, walkTo, type Sim } from './helpers';
import { newLog, playOpening, watchScene } from './opening_play';

const MAPS = shippedMaps();
const SCENES = ['opening_1', 'opening_3', 'opening_4', 'opening_5', 'opening_7'] as const;
const steps = (id: string): ScriptStep[] => (storyScripts as unknown as Record<string, ScriptStep[]>)[id]!;

function fresh(): Sim {
  const g = new Game(MAPS, { startMap: 'overworld', startSpawn: 'start' });
  const s = drive(g);
  g.newGame('Finn', 'Biscuit');
  g.ui.open('none');
  g.mode = 'play';
  return s;
}
/** Continue from the save a game would have written now. */
function reload(s: Sim): Sim {
  const g = new Game(MAPS, { startMap: 'overworld', startSpawn: 'start' });
  expect(g.loadGame(JSON.parse(JSON.stringify(s.g.snapshot())))).toBe(true);
  g.ui.open('none');
  g.mode = 'play';
  return drive(g);
}
/** Everything the opening leaves behind that the adventure could notice. */
function state(g: Game): unknown {
  const { fog: _fog, playtime: _time, ...save } = g.snapshot() as unknown as Record<string, unknown> & { flags: string[] };
  return {
    save: { ...save, flags: save.flags.filter((f) => !f.startsWith('tip')).sort() },
    map: g.map.id, x: g.p.x, y: g.p.y, facing: g.p.facing, hold: g.p.hold, hidden: g.p.hidden,
    dog: [Math.round(g.dog!.x / 8), Math.round(g.dog!.y / 8), g.dog!.facing], music: g.music, active: g.script.active, cam: g.script.camTarget, dark: g.script.dark,
    poses: g.script.poses.size, breach: breachSize(g), first: g.first, screen: g.ui.screen, mode: g.mode, goal: mainGoal(g).id,
    people: g.actors.filter((a) => a.d.scripted || a.team === 'enemy' && a.id === FOE_ID || a.type === 'prop').map((a) => a.id),
  };
}

describe('the scenes of the opening', () => {
  it('use poses that are drawn and places that are on the map', () => {
    const look: Record<string, string> = { player: 'hero', dog: 'dog', oswin: 'hum:oswin', stranger: 'hum:vaelkor' };
    let marks = 0;
    for (const id of SCENES) {
      const world = MAPS.get(id === 'opening_1' ? 'wb_home' : 'overworld')!;
      for (const st of steps(id)) {
        if (st[0] === 'pose' && st.length > 2) expect(OBJECTS[`${look[String(st[1])]}:${String(st[2])}`], `${id}: ${JSON.stringify(st)}`).toBeDefined();
        for (const arg of st) {
          if (typeof arg !== 'string' || !arg.startsWith('@') || /^@(player|beside|old_man)/.test(arg)) continue;
          marks++;
          expect(world.entities.some((e) => e.id === arg.slice(1).split(':')[0]), `${id}: ${arg}`).toBe(true);
        }
      }
    }
    expect(marks).toBeGreaterThan(15); // (the scenes themselves are checked in cinema_opening.test.ts)
  });

  it('have no narration, and name nobody before he is known', () => {
    for (const id of SCENES) for (const st of steps(id)) if (st[0] === 'say') expect(String(st[1]), id).not.toBe('');
    const before = [...steps('opening_1'), ...steps('opening_4')].filter((st) => st[0] === 'say').map((st) => st.join(' ')).join(' ');
    expect(before).not.toMatch(/vaelkor/i);
    const said = steps('opening_3').filter((st) => st[0] === 'say');
    expect(said.filter((st) => st[1] === 'Oswin')).toEqual([]);
    expect(String(said[said.length - 1]![2])).toMatch(/^\{dog\}! Come on, this way!$/); // (The dog would rather go with him.)
    expect(said.filter((st) => /\bOswin\b/.test(String(st[2]))).map((st) => st[1])).toEqual(['Old man']);
  });

  it('stand everybody on dry ground, and never two in one place', () => {
    const s = fresh();
    const g = s.g;
    const bad = new Set<string>();
    const check = (): void => {
      if (!g.script.active || !g.script.dialog || g.fade) return;
      const at: [string, number, number][] = [['hero', g.p.x + 5, g.p.y + 4]];
      if (g.dog) at.push(['dog', g.dog.x + 5, g.dog.y + 4]);
      for (const a of g.actors) if (!a.off && !a.remove && a.type === 'npc' && (a.d.scripted || a.id === 'nell' || a.id === 'old_man')) at.push([a.id, a.x + a.w / 2, a.y + a.h / 2]);
      for (const [who, x, y] of at) {
        if (g.terrain(Math.floor(x / TILE), Math.floor(y / TILE)) !== TERRAIN.floor) bad.add(`${who} in the water or a wall: ${g.script.dialog.pages.flat().join(' ')}`);
        for (const [other, ox, oy] of at) if (who < other && Math.hypot(ox - x, oy - y) < 9) bad.add(`${who} on ${other}: ${g.script.dialog.pages.flat().join(' ')}`);
      }
    };
    const raw = s.step;
    s.step = (n = 1, m, h) => {
      for (let i = 0; i < n; i++) {
        raw(1, m, h);
        check();
      }
    };
    playOpening(s);
    expect([...bad]).toEqual([]);
  });
});

describe('playing the opening', () => {
  it('starts at home, runs through every scene and ends in front of the open breach', () => {
    const s = fresh();
    expect(s.g.map.id).toBe('wb_home');
    expect(s.g.dog).not.toBeNull();
    const { said, seen } = playOpening(s);
    const all = said.join('\n');
    expect(said[0]).toBe('Nell: Morning, Finn. I brought you a loaf. Well, half. He\'s had the rest.');
    for (const line of ["Got one! That's supper.", 'How many people live here?', 'Tell them to leave. I need this land.', 'Close it! Go back!', 'You again. Put that down.', "No, get my wand. It's over there.", 'Give me your hand. Please.', 'My hands. What happened to my hands?', 'Get out of my dog.', "Hey! That's my bucket!", "I don't know. I got scared and took off.", "I'll try. I promise."]) expect(all).toContain(line);
    expect(seen.oswin!.length).toBeGreaterThan(0);
    expect(openingActive(s.g)).toBe(false);
    expect([...s.g.flags].filter((f) => f.startsWith('op.'))).toEqual([]);
    expect(s.g.flag('has_wand')).toBe(true);
    expect(breachSize(s.g)).toBe(1);
    expect(mainGoal(s.g).title).toBe('Close the gateway near Leafhollow');
    expect(goalSpot(s.g)?.id).toBe('poi_leafhollow');
    const x = s.g.p.x;
    s.step(20, { x: -1, y: 0 });
    expect(s.g.p.x).toBeLessThan(x);
  });

  it('leaves the same state when it is skipped, from any point', () => {
    const played = fresh();
    playOpening(played);
    const want = state(played.g);
    for (const at of ['home', 'road', 'lake', 'fight'] as OpeningStage[]) {
      const s = fresh();
      playOpening(s, at);
      if (s.g.script.active) watchScene(s);
      s.press('pause');
      expect(s.g.ui.screen).toBe('pause');
      const go = (label: string): void => {
        const i = s.g.ui.rows.findIndex((r) => r.label === label);
        expect(i, label).toBeGreaterThanOrEqual(0);
        for (let n = 0; n < 40 && s.g.ui.selected !== i; n++) {
          s.step(1, { x: 0, y: 1 });
          s.step(1);
        }
        s.press('interact');
      };
      // It asks once; saying no goes on with the opening.
      go('SKIP THE OPENING');
      expect(s.g.ui.screen).toBe('confirm');
      expect(openingActive(s.g)).toBe(true);
      go('YES, SKIP IT');
      // A few words about what was missed, and then everything is as if it had been played.
      expect(watchScene(s).said.join(' ')).toMatch(/took my bucket.*talking out of my dog.*Vaelkor.*Leafhollow.*I'll try/);
      s.step(2);
      expect(state(s.g), at).toEqual(want);
    }
    // Afterwards the row is gone.
    played.press('pause');
    expect(played.g.ui.rows.some((r) => r.label === 'SKIP THE OPENING')).toBe(false);
  });

  it('skips one scene at a time with Pause', () => {
    const s = fresh();
    const skip = (): void => {
      s.press('pause');
      s.step(3);
      expect(s.g.script.active).toBe(true);
      s.press('pause');
      s.step(3);
    };
    s.step(40);
    skip();
    expect(s.g.script.active).toBe(false);
    expect(openingStage(s.g)).toBe('road');
    expect(s.g.map.id).toBe('wb_home');
    playOpening(s, 'lake');
    s.g.run('opening_4');
    s.step(10);
    skip();
    // The next scene (Oswin) still plays.
    expect(s.g.script.active).toBe(true);
    expect(s.g.flag('has_wand')).toBe(false);
    expect(s.g.actor('oswin')).toBeDefined();
    skip();
    expect(openingStage(s.g)).toBe('fight');
    expect(s.g.actor('oswin')).toBeUndefined();
  });

  it('goes on from every save point', () => {
    const want: [OpeningStage, string][] = [['road', 'wb_home'], ['lake', 'overworld'], ['fight', 'overworld']];
    for (const [stage, map] of want) {
      const s = fresh();
      playOpening(s, stage);
      const c = reload(s);
      c.step(2);
      expect(openingStage(c.g), stage).toBe(stage);
      expect(c.g.map.id).toBe(map);
      const { said } = playOpening(c);
      expect(openingActive(c.g)).toBe(false);
      expect(said.join(' ').includes('Morning, Finn.'), `${stage}: scene 1 again`).toBe(false);
      expect(said.join(' ').includes('Excuse me!'), `${stage}: scene 3 again`).toBe(stage === 'road');
      expect(said.join(' ').includes('Give me your hand.'), `${stage}: scene 5 again`).toBe(stage !== 'fight');
    }
    const end = fresh();
    playOpening(end);
    const c = reload(end);
    c.step(5);
    expect(openingActive(c.g)).toBe(false);
    expect(c.g.script.active).toBe(false);
  });

  it('starts the first fight again after a defeat, not the opening', () => {
    const s = fresh();
    playOpening(s, 'fight');
    for (let i = 0; i < 60 * 240 && s.g.ui.screen !== 'gameover'; i++) s.step(1);
    expect(s.g.ui.screen).toBe('gameover');
    s.step(60);
    s.press('interact');
    s.step(4);
    expect(openingStage(s.g)).toBe('fight');
    expect(s.g.p.dead).toBe(false);
    const { said } = playOpening(s);
    expect(said[0]).toBe("Finn: Hey! That's my bucket!");
    expect(openingActive(s.g)).toBe(false);
  });

  it('sends three creatures, one after another, that leave nothing behind', () => {
    const s = fresh();
    playOpening(s, 'fight');
    const met = new Set<string>();
    let most = 0;
    const raw = s.step;
    s.step = (n = 1, m, h) => {
      for (let i = 0; i < n; i++) {
        raw(1, m, h);
        const foes = s.g.actors.filter((a) => a.team === 'enemy' && !a.off && !a.dead && a.x > s.g.cam.x - 16 && a.x < s.g.cam.x + 160 && a.y > s.g.cam.y - 16 && a.y < s.g.cam.y + 144);
        most = Math.max(most, foes.length);
        for (const f of foes) met.add(String(f.props.kind));
      }
    };
    playOpening(s);
    expect([...met]).toEqual([...FIRST_FOES]);
    expect(most).toBe(1);
    expect(s.g.save.crowns).toBe(0);
  });

  it('plays the stranger, the wand and the first fight on one held picture', () => {
    const s = fresh();
    playOpening(s, 'lake');
    const at = (id: string) => s.g.map.entities.find((e) => e.id === id)!;
    walkTo(s, [at('intro_fish').x, at('intro_fish').y]);
    s.step(30);
    const cams = new Set<string>();
    const out = new Set<string>();
    const raw = s.step;
    s.step = (n = 1, m, h) => {
      for (let i = 0; i < n; i++) {
        raw(1, m, h);
        cams.add(`${s.g.cam.x},${s.g.cam.y}`);
        for (const a of s.g.actors) {
          if (a.id !== FOE_ID || a.off || a.dead) continue;
          if (a.x < s.g.cam.x || a.y < s.g.cam.y || a.x + a.w > s.g.cam.x + 160 || a.y + a.h > s.g.cam.y + 144) out.add(String(a.props.kind));
        }
      }
    };
    playOpening(s);
    expect([...cams]).toEqual([`${90 * TILE},${81 * TILE}`]);
    expect([...out], 'a creature out of the picture').toEqual([]);
    // In the fight he stays on that screen; before it, in the village, on the bridge and in the cove.
    expect(openingAllows('fight', 95, 87)).toBe(true);
    expect(openingAllows('fight', 90.3, 86)).toBe(false);
    expect(openingAllows('road', 90.3, 86)).toBe(true);
    expect(openingAllows('road', 77, 72.3)).toBe(false);
  });

  it('has no enemies and no danger before the wand, and sheep in the one open road out', () => {
    const s = fresh();
    playOpening(s, 'road');
    const door = s.g.transitions[0]!;
    walkTo(s, [door.x, door.y]);
    s.step(60);
    expect(s.g.map.id).toBe('overworld');
    expect(s.g.actors.filter((a) => a.team === 'enemy' && !a.off)).toEqual([]);
    const hp = s.g.save.hp;
    // The one open way out of the village before the wand is the road north, past the tackle shop. (Every
    // other way out, and what it is like to lean on them all, is in tests/stubborn.test.ts.)
    const road = screenOrigin('H9');
    for (const x of [6, 7, 8]) {
      expect(walkTo(s, [road.x + x, road.y + (x === 7 ? 4 : 3)])).toBe(true);
      s.step(40);
      const cam = [s.g.cam.x, s.g.cam.y];
      expect(cam).toEqual([road.x * TILE, road.y * TILE]);
      // He sees what is in his way...
      const flock = s.g.actors.filter((a) => a.sprite === 'critter:sheep' && !a.off && a.y >= cam[1]! && a.y < cam[1]! + 144);
      expect(flock.length).toBe(7);
      for (let i = 0; i < 60 * 4; i++) {
        s.step(1, { x: 0, y: -1 }, i % 40 === 0 ? ['dodge'] : []);
        // ...nobody tells him off, and the picture does not begin to slide to a place he cannot go to.
        expect(s.g.script.active).toBe(false);
        expect([s.g.cam.x, s.g.cam.y]).toEqual(cam);
      }
      expect(Math.floor((s.g.p.y + 4) / TILE)).toBeGreaterThanOrEqual(road.y + 3);
    }
    expect(s.g.save.hp).toBe(hp);
  });

  it('gives another bite after a miss', () => {
    const s = fresh();
    playOpening(s, 'lake');
    const spot = s.g.map.entities.find((e) => e.id === 'intro_fish')!;
    walkTo(s, [spot.x, spot.y]);
    s.step(1, { x: 0, y: -0.01 });
    s.press('interact');
    let bites = 0;
    let was = '';
    for (let i = 0; i < 60 * 60 && bites < 4; i++) {
      s.step(1);
      const now = s.g.ui.fish?.state ?? '';
      if (now === 'bite' && was !== 'bite') bites++;
      was = now;
      expect(s.g.ui.screen).toBe('fishing');
    }
    expect(bites).toBe(4);
    s.press('interact');
    s.step(2);
    expect(watchScene(s, newLog(), () => openingStage(s.g) === 'fight').said[0]).toMatch(/Got one!/);
  });
});

describe('who never sees the opening', () => {
  it('the playtest, the debug menu and a save made without it', () => {
    const p = sim(MAPS, 'overworld', 'start');
    expect(openingActive(p.g)).toBe(false);
    expect(p.g.script.active).toBe(false);

    const d = fresh();
    gotoPlace(d.g, 'overworld', 'intro_fish');
    grantUpToTier(d.g, 2);
    d.step(120);
    expect(openingActive(d.g)).toBe(false);
    expect(d.g.script.active).toBe(false);

    const old = p.g.snapshot() as unknown as { flags: string[] };
    const g = new Game(MAPS, { startMap: 'overworld', startSpawn: 'start' });
    expect(g.loadGame(JSON.parse(JSON.stringify(old)))).toBe(true);
    expect(openingActive(g)).toBe(false);
    expect(currentTip(g)).toBeNull();
  });
});

describe('the main goal', () => {
  it('is always there, points at a place, and follows what is left', () => {
    const s = sim(MAPS, 'overworld', 'start');
    const g = s.g;
    const seen: string[] = [];
    const check = (): void => {
      const goal = mainGoal(g);
      seen.push(goal.id);
      expect(goal.title.length, goal.title).toBeLessThanOrEqual(38);
      expect(goal.text).not.toMatch(/[{}]/);
      expect(goalSpot(g), goal.id).not.toBeNull();
    };
    check();
    // The first gateway, then a way out onto the lake, then the second.
    completeDungeon(g, 'd01');
    g.setFlag('has_vest', false); // (the debug menu hands it out with the stone)
    check();
    expect(mainGoal(g).text).toMatch(/can't swim\. The harbormaster might know what to do\./);
    g.setFlag('beacon_stillwater');
    check();
    g.setFlag('has_vest');
    check();
    completeDungeon(g, 'd02');
    check();
    // Whichever is begun is the one to go on with.
    giveSpell(g, 'gale');
    check();
    // From the fourth stone on he counts them, and at the last one there is a bell to ring.
    for (const id of ['d03', 'd04']) completeDungeon(g, id);
    check();
    expect(mainGoal(g)).toMatchObject({ title: 'Get the stone out of the Citadel', text: expect.stringMatching(/^4 of 8 stones\. It's in the Buried Citadel, [^.]+\.$/) });
    for (const id of ['d05', 'd06', 'd07']) completeDungeon(g, id);
    g.setFlag('bell.last', false);
    check();
    expect(mainGoal(g)).toMatchObject({ title: 'Get the last stone out of the Temple', text: expect.stringMatching(/^7 of 8 stones\. .* Ring the bell first\.$/) });
    completeDungeon(g, 'd08');
    check();
    for (const f of ['veil.arrived', 'veil.gate_seen', 'veil.vaelkor', 'veil.stabilised']) { g.setFlag(f); check(); }
    expect(seen).toEqual(['d01', 'beacon', 'vest', 'd02', 'd03', 'd04', 'd05', 'd08', 'back', 'veil.citadel', 'veil.throne', 'veil.mend', 'lake']);
    // Something waits to be told: no word of the next gateway before that.
    g.setFlag('pending.seven_bell');
    expect(mainGoal(g)).toMatchObject({ id: 'talk', target: '' });
  });

  it('sends nobody back for a stone that lies in front of him', () => {
    const { g } = sim(MAPS, 'd01_f1', 'entrance');
    g.save.progress = defeatBoss(acquireSpell(g.save.progress, 'flame'), 'd01');
    expect(mainGoal(g).title).toBe('Touch the stone');
    g.enterMap('overworld', 'start');
    expect(mainGoal(g).title).toBe('Go back for the stone');
  });

  it('gives directions that are true on the map', () => {
    const world = worldOf(sim(MAPS, 'overworld', 'start').g)!;
    // A town covers two or three screens: directions are from the middle of it.
    const at = (id: string): { x: number; y: number } => {
      const e = world.entities.find((o) => o.id === id)!;
      const town = townAt(world, e.x, e.y);
      if (town === '') return e;
      const all: [number, number][] = [];
      for (let y = 4; y < world.height; y += 9) for (let x = 5; x < world.width; x += 10) if (townAt(world, x, y) === town) all.push([x, y]);
      return { x: all.reduce((n, p) => n + p[0], 0) / all.length, y: all.reduce((n, p) => n + p[1], 0) / all.length };
    };
    const dir = (from: string, to: string): string => {
      const a = at(from);
      const b = at(to);
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const ns = Math.abs(dy) * 2 > Math.abs(dx) ? (dy < 0 ? 'north' : 'south') : '';
      const ew = Math.abs(dx) * 2 > Math.abs(dy) ? (dx < 0 ? 'west' : 'east') : '';
      return [ns, ew].filter(Boolean).join('');
    };
    const claims: [string, string, string][] = [
      ['poi_willowbrook', 'poi_leafhollow', 'northwest'], ['poi_leafhollow', 'to_d01', 'northeast'],
      ['poi_willowbrook', 'poi_stillwater', 'northeast'],
      ['poi_stillwater', 'poi_stonehaven', 'north'], ['poi_stonehaven', 'to_d03', 'east'],
      ['poi_stonehaven', 'poi_frostwick', 'west'], ['poi_frostwick', 'to_d04', 'north'],
      ['poi_stillwater', 'poi_sunwell', 'east'], ['poi_sunwell', 'to_d05', 'northeast'],
      ['poi_willowbrook', 'poi_reedbank', 'west'], ['poi_reedbank', 'to_d06', 'southeast'],
      ['poi_sunwell', 'poi_emberstead', 'south'], ['poi_emberstead', 'to_d07', 'east'],
      ['poi_willowbrook', 'poi_breach', 'east'],
    ];
    expect(claims.map(([a, b]) => `${a} -> ${b}: ${dir(a, b)}`)).toEqual(claims.map(([a, b, want]) => `${a} -> ${b}: ${want}`));
  });
});

describe('the control prompts', () => {
  it('come when they are useful, in the words of the device, and go once done', () => {
    const s = fresh();
    expect(currentTip(s.g)).toBeNull();
    watchScene(s);
    expect(currentTip(s.g)).toEqual({ id: 'move', key: 'W A S D', text: 'Walk' });
    s.g.ui.device = 'touch';
    expect(currentTip(s.g)?.key).toBe('Stick');
    s.g.ui.device = 'pad';
    expect(currentTip(s.g)?.key).toBe('Stick');
    s.step(30, { x: 1, y: 0 });
    s.step(30, { x: 0, y: 1 });
    expect(currentTip(s.g)?.id).not.toBe('move');
    playOpening(s, 'fight');
    s.g.ui.device = 'keys';
    s.step(90);
    expect(currentTip(s.g)).toEqual({ id: 'strike', key: 'J', text: 'Strike' });
    usedControl(s.g, 'strike');
    expect(currentTip(s.g)).toBeNull();
    playOpening(s);
    expect([...s.g.flags]).toEqual(expect.arrayContaining(['tip.move', 'tip.fish', 'tip.strike', 'tip.shot']));
  });
});
