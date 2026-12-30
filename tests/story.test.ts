// The main story (the opening has tests of its own in opening.test.ts):
// scripts are well-formed, the companion changes with the relic count, the
// final region loads, the citadel's halls answer to their spells, Vaelkor
// can only be hurt through each phase's pair of spells, and both endings
// reach the credits and leave a loadable save.

import { describe, expect, it } from 'vitest';
import { STAGE_MARKS } from '../content-src/lib/places';
import storyScripts from '../src/content/scripts/story.json';
import veilScripts from '../src/content/scripts/veil.json';
import { TILE } from '../src/core/config';
import { createEmptyMap, TERRAIN, type GameMap } from '../src/core/mapFormat';
import { acquireSpell, collectRelic, createProgress, defeatBoss } from '../src/core/progression';
import '../src/game/bosses/vaelkor';
import { VAELKOR, VAELKOR_PAIRS, vaelkorOpen, vaelkorPhase } from '../src/game/bosses/vaelkor';
import { DUNGEONS, ENEMIES, LOOKS, SCRIPTS, SHOPS, SPELL_ORDER, TEXT } from '../src/game/data';
import { Game } from '../src/game/game';
import type { Actor, ScriptStep } from '../src/game/types';
import { shippedMaps, sim, type Sim } from './helpers';
import { UNWRITTEN } from './unwritten';

const OPS = new Set([
  'scene', 'shot', 'place', 'pose', 'say', 'choice', 'label', 'goto', 'if', 'end', 'set', 'clear', 'give', 'take', 'quest', 'heal', 'save', 'wait', 'fade', 'tp', 'spawn', 'remove', 'face', 'move',
  'hide', 'show', 'cam', 'fx', 'sfx', 'music', 'shop', 'run', 'decide', 'credits', 'pose', 'pan',
  'go', 'arrive', 'prop', 'fly', 'caption', 'breach', 'scene', 'checkpoint', 'opening', 'calm', 'bell', 'letter', 'box',
  // (Words of the cinema that a script may use, too: src/game/cinema/README.md.)
  'puff', 'emote', 'light', 'camera', 'close', 'wide', 'bars', 'shake', 'air', 'bed',
]);
const MINE: Record<string, ScriptStep[]> = {};
for (const [id, steps] of Object.entries({ ...storyScripts, ...veilScripts })) if (!id.startsWith('_')) MINE[id] = steps as ScriptStep[];
const TEXT_OK = /^[A-Za-z0-9 .,!?'\-:()/+{}]*$/;

/** A bare overworld with the stage marks the finale uses. */
function stubOverworld(): GameMap {
  const m = createEmptyMap('overworld', '', 30, 30, 't');
  const marks: Record<string, [number, number]> = { start: [5, 5], intro_fish: [15, 16], intro_portal: [15, 10], intro_oswin: [13, 13], intro_vaelkor: [15, 12], from_veil: [17, 16] };
  for (const id of STAGE_MARKS) m.entities.push({ id, type: 'spawn', x: marks[id]![0], y: marks[id]![1], w: 1, h: 1, props: {} });
  return m;
}

function world(): Map<string, GameMap> {
  const maps = shippedMaps();
  maps.set('overworld', stubOverworld());
  return maps;
}

function allRelics(g: Game, count = 8): void {
  let pr = createProgress();
  for (const d of DUNGEONS.slice(0, count)) pr = collectRelic(defeatBoss(acquireSpell(pr, d.spell), d.id), d.id);
  g.save.progress = pr;
  g.flagVer++;
}

/** Text of the dialogue box that is showing, in one lowercase line. */
function shown(g: Game): string {
  return (g.script.dialog?.pages ?? []).flat().join(' ').toLowerCase();
}

/** Advance a cutscene with the confirm button, answering choices with `pick`. Returns everything said. */
function play(s: Sim, pick: (prompt: string, options: string[]) => number = () => 0, max = 6000): string[] {
  const said: string[] = [];
  let last: unknown = null;
  for (let i = 0; i < max && (s.g.script.active || s.g.fade); i++) {
    const d = s.g.script.dialog;
    if (d && d !== last) {
      last = d;
      said.push(`${d.speaker}: ${shown(s.g)}`);
    }
    if (d?.options) s.g.script.choose(s.g, pick(shown(s.g), d.options));
    else if (d) s.press('interact');
    else s.step(1);
  }
  return said;
}

describe('story scripts', () => {
  it('has every script the engine looks for', () => {
    for (const id of ['opening_1', 'opening_3', 'opening_4', 'opening_5', 'opening_7', 'dog_talk', 'quarrel', 'next_door', 'last_door', 'last_bell', 'last_bell_auto', 'story_tier_1', 'story_tier_2', 'story_seven', 'seven_bell', 'story_tier_4', 'veil_landing', 'veil_throne', 'veil_throne_2', 'veil_finale', 'veil_choice', 'ending_last']) expect(SCRIPTS[id], id).toBeDefined();
    expect(TEXT.credits).toBeTruthy();
    // What the endings used to tell in scrolling lines is seen now: nothing scrolls but the credits.
    expect(Object.keys(TEXT).filter((k) => /^ending_/.test(k))).toEqual([]);
    expect(TEXT.credits).toMatch(/ECHOES OF ALDERMERE/);
    expect(TEXT.credits).toMatch(/drawn in code/);
    expect(TEXT.credits).toMatch(/synthesized/);
  });

  it('uses only known ops, labels, scripts and printable text', () => {
    for (const [id, steps] of Object.entries(MINE)) {
      const labels = new Set(steps.filter((s) => s[0] === 'label').map((s) => String(s[1])));
      for (const step of steps) {
        const [op, a, b] = step;
        expect(OPS.has(String(op)), `${id}: op ${String(op)}`).toBe(true);
        if (op === 'goto') expect(labels.has(String(a)), `${id}: goto ${String(a)}`).toBe(true);
        if (op === 'if') expect(labels.has(String(b)), `${id}: if -> ${String(b)}`).toBe(true);
        if (op === 'choice') {
          expect(TEXT_OK.test(String(a)), `${id}: ${String(a)}`).toBe(true);
          for (const [label, target] of b as unknown as [string, string][]) {
            expect(labels.has(target), `${id}: choice -> ${target}`).toBe(true);
            expect(TEXT_OK.test(label), `${id}: ${label}`).toBe(true);
          }
        }
        if (op === 'run') expect(SCRIPTS[String(a)], `${id}: run ${String(a)}`).toBeDefined();
        if (op === 'shop') expect(SHOPS[String(a)], `${id}: shop ${String(a)}`).toBeDefined();
        if (op === 'say') {
          expect(TEXT_OK.test(String(a)), `${id}: speaker ${String(a)}`).toBe(true);
          expect(TEXT_OK.test(String(b)), `${id}: ${String(b)}`).toBe(true);
          expect(String(b).length, `${id}: line too long: ${String(b)}`).toBeLessThanOrEqual(260);
        }
        if (op === 'spawn') expect(LOOKS[String(b)], `${id}: look ${String(b)}`).toBeDefined();
      }
    }
    expect(TEXT_OK.test(TEXT.credits!.replace(/\n/g, ' ')), 'credits').toBe(true);
  });
});

describe('the companion', () => {
  const talk = (s: Sim): string[] => {
    s.g.run('dog_talk');
    return play(s);
  };

  it('speaks differently at 0, 2, 4, 6 and 8 relics, and says where to go whenever he is spoken to twice', () => {
    const first = new Set<string>();
    const hints: Record<number, string> = {};
    for (const count of [0, 2, 4, 6, 8]) {
      const s = sim(stubOverworld(), 'overworld', 'start');
      allRelics(s.g, count);
      const lines = new Set<string>();
      const n = [4, 3, 3, 3, 3][count / 2]!; // (what hangs on a flag, a letter or the order of the gateways comes on top)
      for (let i = 0; i < n; i++) {
        // The goal comes first; a remark stands by itself (four short boxes at most) with the next talk.
        const goal = talk(s);
        expect(goal.length, `relics ${count}`).toBe(1);
        if (i === 0) hints[count] = goal[0]!;
        else expect(goal[0]).toBe(hints[count]);
        const said = talk(s);
        expect(said.length, `relics ${count}`).toBeGreaterThanOrEqual(1);
        expect(said.length, `relics ${count}`).toBeLessThanOrEqual(4);
        lines.add(said[0]!);
      }
      // Once the remarks are used up he only repeats the goal.
      for (let i = 0; i < 3; i++) expect(talk(s)).toEqual([hints[count]]);
      // Every remark of a stage is another one.
      expect(lines.size, `relics ${count}`).toBe(n);
      for (const l of lines) {
        expect(first.has(l)).toBe(false);
        first.add(l);
      }
    }
    expect(first.size).toBe(16);
    // One goal at a time: the second gateway of a pair is not mentioned yet.
    expect(hints[0]).toMatch(/overgrown sanctuary/);
    expect(hints[0]).not.toMatch(/sunken palace/);
    expect(hints[2]).toMatch(/forgotten mines/);
    expect(hints[4]).toMatch(/buried citadel/);
    expect(hints[6]).toMatch(/shattered fortress/);
    expect(hints[8]).toMatch(/hole by the lake/);
  });

  it('points only at the gateway that is still open', () => {
    const s = sim(stubOverworld(), 'overworld', 'start');
    s.g.save.progress = collectRelic(defeatBoss(createProgress(), 'd02'), 'd02');
    for (let i = 0; i < 2; i++) {
      const said = [...talk(s), ...talk(s)].join(' ');
      expect(said).toMatch(/overgrown sanctuary/);
      expect(said).not.toMatch(/sunken palace/);
    }
  });

  it('after the first gateway of a pair he names the one that is left, and the scene outside leaves nobody behind', () => {
    for (const [done, next] of [['d01', 'd02'], ['d03', 'd04'], ['d04', 'd03'], ['d05', 'd06'], ['d06', 'd05'], ['d07', 'd08'], ['d08', 'd07']] as const) {
      const s = sim(stubOverworld(), 'overworld', 'start');
      const tier = DUNGEONS.find((d) => d.id === done)!.tier;
      let pr = createProgress();
      for (const d of DUNGEONS.filter((x) => x.tier < tier || x.id === done)) pr = collectRelic(defeatBoss(acquireSpell(pr, d.spell), d.id), d.id);
      s.g.save.progress = pr;
      s.g.flagVer++;
      const place = DUNGEONS.find((d) => d.id === next)!.name.toLowerCase();
      const goal = talk(s);
      expect(goal.length, done).toBe(1);
      expect(goal[0], done).toContain(place);
      expect(talk(s).length, done).toBeLessThanOrEqual(4); // a remark
      const later = talk(s);
      expect(later.length, done).toBeLessThanOrEqual(4);
      expect(later[later.length - 1], done).toContain(place);
      // What changed is seen and said outside, once: the scene leaves nobody behind, and says where to go where there is somebody to ask.
      // (Out of the last two he always comes with the seventh stone or the eighth, and they have scenes of their own.)
      if (tier === 4) expect(SCRIPTS[`after_${done}`]).toBeUndefined();
      s.g.run(tier === 4 ? 'story_seven' : `after_${done}`);
      if (tier === 4) expect(play(s).length, 'story_seven').toBeGreaterThan(0);
      else {
        const said = play(s).join(' ');
        const way: Record<string, RegExp> = { d01: /stillwater/, d03: /frostwick/, d04: /sunwell/, d05: /crypt/, d06: /./ };
        expect(said, done).toMatch(way[done]!);
      }
      expect(s.g.actors.filter((a) => a.d.scripted)).toEqual([]);
    }
  });

  it('plays each milestone scene', () => {
    for (const [id, n] of [['story_tier_1', 1], ['story_tier_2', 2], ['story_seven', 3], ['story_tier_4', 4]] as const) {
      const s = sim(stubOverworld(), 'overworld', 'start');
      s.g.run(id);
      const said = play(s).join(' ');
      expect(s.g.script.active).toBe(false);
      if (!(id in UNWRITTEN)) expect(said.length, id).toBeGreaterThan(300);
      // No list of places in a scene like this; the people of the memory are gone again.
      expect(said).not.toMatch(/whispering tower|hollow crypt|fractured temple/);
      // Where to go next the dog says when he is asked. One goal, not two.
      allRelics(s.g, [2, 4, 7, 8][n - 1]!);
      if (n === 3) {
        // (After the seventh the bell comes first, if nobody has heard it yet.)
        expect(s.g.flag('pending.seven_bell')).toBe(true);
        expect(talk(s).length).toBeGreaterThan(1);
        expect(s.g.flag('pending.seven_bell')).toBe(false);
      }
      const goal = talk(s);
      expect(goal.length, id).toBe(1);
      expect(goal[0], id).toMatch([/forgotten mines/, /buried citadel/, /fractured temple/, /hole by the lake/][n - 1]!);
      expect(goal[0], id).not.toMatch(/whispering tower|hollow crypt|shattered fortress/);
      expect(s.g.actors.filter((a) => a.id.startsWith('mem_'))).toEqual([]);
    }
  });
});

describe('the Shattered Veil', () => {
  it('loads as an open region with the dog, peaceful folk and a way home', () => {
    const maps = world();
    const veil = maps.get('veil')!;
    expect(veil.width).toBe(40);
    expect(veil.height).toBe(36);
    expect(veil.properties.dungeon).toBeUndefined();
    expect(veil.properties.noDog).toBeUndefined();
    expect(veil.properties.music).toBe('veil');
    const exit = veil.entities.find((e) => e.type === 'transition' && e.props.targetMap === 'overworld');
    expect(exit?.props.targetSpawn).toBe('from_veil');
    expect(veil.entities.filter((e) => e.type === 'npc').length).toBeGreaterThanOrEqual(4);
    expect(veil.entities.some((e) => e.type === 'rest')).toBe(true);
    for (const e of [...veil.entities, ...maps.get('veil_citadel')!.entities]) {
      if (e.type === 'enemy') expect(ENEMIES[String(e.props.kind)], String(e.props.kind)).toBeDefined();
      if (e.type === 'npc') expect(LOOKS[String(e.props.look)], String(e.props.look)).toBeDefined();
      if (e.type === 'npc' && e.props.script) expect(SCRIPTS[String(e.props.script)], String(e.props.script)).toBeDefined();
      if (e.type === 'trigger') expect(SCRIPTS[String(e.props.script)], String(e.props.script)).toBeDefined();
    }

    const s = sim(maps, 'veil', 'entrance');
    expect(s.g.dog).not.toBeNull();
    s.step(5);
    expect(s.g.script.active).toBe(true); // Oswin's first look at the place
    play(s);
    expect(s.g.flag('veil.arrived')).toBe(true);
    // Stand in each area for a moment; talk to everyone.
    for (const [x, y] of [[20, 26], [20, 21], [7, 21], [33, 21], [32, 12], [20, 11], [20, 5]] as const) {
      expect(veil.collision[y * veil.width + x]).toBe(TERRAIN.floor);
      s.place(x, y);
      s.step(40);
      play(s);
      expect(s.g.save.hp).toBeGreaterThan(0);
    }
    for (const id of ['veil_elder', 'veil_elder', 'veil_child', 'veil_keeper', 'veil_farmer', 'veil_vaelkor_after']) {
      s.g.run(id);
      expect(play(s).length).toBeGreaterThan(0);
    }
    s.g.setFlag('veil.stabilised');
    for (const id of ['veil_elder', 'veil_child', 'veil_keeper', 'veil_farmer']) {
      s.g.run(id);
      expect(play(s).length).toBe(1);
    }
    // The fallen bridge is a two-tile gap that Blink crosses.
    allRelics(s.g);
    s.g.save.hp = 6;
    s.place(20, 17);
    s.g.p.facing = 'up';
    s.g.save.spell = 'blink';
    s.g.p.cd = {};
    s.press('spell');
    expect(s.g.p.y).toBeLessThan(15 * TILE);
    s.step(40);
    expect(s.g.save.hp).toBe(6);
    // Walking onto the citadel stairs leads inside.
    s.place(20, 3);
    s.step(5);
    play(s); // Oswin's remark at the gate
    s.step(30, { x: 0, y: -1 });
    s.step(40);
    expect(s.g.map.id).toBe('veil_citadel');
    expect(s.g.dog).not.toBeNull();
  });

  it('lets every room of the citadel be entered', () => {
    const maps = world();
    const cit = maps.get('veil_citadel')!;
    expect(String(cit.properties.dungeon ?? '')).toBe('');
    const rooms = cit.entities.filter((e) => e.type === 'room');
    expect(rooms.length).toBe(6);
    const s = sim(maps, 'veil_citadel', 'entrance');
    for (const r of rooms) {
      let spot: [number, number] | null = null;
      for (let y = r.y + r.h - 2; y > r.y && !spot; y--) {
        for (let x = r.x + 1; x < r.x + r.w - 1 && !spot; x++) {
          if (cit.collision[y * cit.width + x] === TERRAIN.floor && !cit.entities.some((e) => e.type !== 'room' && e.type !== 'trigger' && e.x === x && e.y === y)) spot = [x, y];
        }
      }
      expect(spot, r.id).not.toBeNull();
      s.place(spot![0], spot![1]);
      s.g.p.inv = 5;
      s.step(45);
      play(s);
      expect(s.g.room?.id, r.id).toBe(r.id);
      s.step(30);
      expect(s.g.mode).toBe('play');
    }
  });

  it('opens each hall with its two spells, all eight across the gauntlet', () => {
    const s = sim(world(), 'veil_citadel', 'entrance');
    const g = s.g;
    allRelics(g);
    const cast = (id: string, tx: number, ty: number, facing: 'up' | 'down' | 'left' | 'right'): void => {
      s.place(tx, ty);
      g.p.facing = facing;
      g.p.inv = 30;
      g.save.spell = id;
      g.p.cd = {};
      s.step(40); // let the camera settle into the room
      s.press('spell');
    };
    const solid = (id: string): boolean => g.actor(id)?.solid === true;

    // Hall of Thorn and Tide: Flame burns the roots, Frost bridges the current.
    const roots = g.actors.find((a) => a.type === 'obstacle' && a.props.weak === 'flame')!;
    cast('flame', 15, 38, 'up');
    s.step(5);
    expect(g.actors.includes(roots)).toBe(false);
    s.place(15, 41);
    s.step(30, { x: 0, y: -1 });
    expect(g.p.y).toBeGreaterThan(40 * TILE); // the current holds you back
    cast('frost', 15, 41, 'up');
    s.step(20);
    s.step(50, { x: 0, y: -1 });
    expect(g.p.y).toBeLessThan(39 * TILE);

    // Hall of Weight and Wind: Telekinesis lands the block on the plate, Gale clears the mist and spins the wheel.
    expect(solid('r1_3_door_w')).toBe(true);
    cast('telekinesis', 11, 29, 'right');
    s.step(90);
    expect(g.flag('veil.c2_plate')).toBe(true);
    cast('gale', 16, 33, 'right');
    s.step(10);
    expect(g.flag('veil.c2_wind')).toBe(true);
    expect(solid('r1_3_door_w')).toBe(false);

    // Hall of Storm and Sight: Lightning wakes the engine, Revelation shows the switch.
    cast('lightning', 6, 33, 'left');
    s.step(5);
    expect(g.flag('veil.c3_power')).toBe(true);
    expect(solid('r0_3_door_n')).toBe(true);
    s.place(3, 28);
    g.p.facing = 'left';
    s.step(40);
    s.press('melee');
    expect(g.flag('veil.c3_seen')).toBe(false);
    cast('revelation', 3, 28, 'left');
    s.step(30);
    s.press('melee');
    expect(g.flag('veil.c3_seen')).toBe(true);
    s.step(5);
    expect(solid('r0_3_door_n')).toBe(false);

    // Hall of Two Sides: a bell on either side of the gap. One alone does nothing; an echo at one, Blink to the other.
    const ring = (tx: number, ty: number, facing: 'up' | 'right'): void => {
      s.place(tx, ty);
      g.p.facing = facing;
      s.step(5);
      s.press('melee');
      s.step(30);
    };
    ring(6, 25, 'right');
    ring(2, 21, 'up');
    expect(g.flag('veil.c4_bells')).toBe(false);
    cast('echo', 6, 25, 'right');
    expect(g.echo).not.toBeNull();
    cast('blink', 5, 25, 'up');
    expect(g.p.y).toBeLessThan(23 * TILE);
    s.step(40);
    expect(g.room?.id).toBe('r0_2');
    expect(g.p.y).toBeLessThan(23 * TILE);
    expect(solid('r0_2_door_e')).toBe(true);
    expect(g.echo).not.toBeNull();
    ring(2, 21, 'up');
    expect(g.flag('veil.c4_bells')).toBe(true);
    expect(solid('r0_2_door_e')).toBe(false);
  });
});

describe('Vaelkor', () => {
  interface Fight { s: Sim; g: Game; boss: Actor }

  function enterThrone(): Fight {
    const s = sim(world(), 'veil_citadel', 'entrance');
    const g = s.g;
    allRelics(g);
    s.place(19, 14);
    s.step(45);
    expect(g.script.active).toBe(true); // words before the fight
    play(s);
    const boss = g.actors.find((a) => a.type === 'boss')!;
    expect(boss.maxHp).toBe(VAELKOR.hp);
    // He waits for the hero to come up to him, and then they talk again.
    s.step(120);
    expect(boss.state).toBe('sleep');
    for (let i = 0; i < 200 && !g.script.active; i++) s.step(1, { x: 0, y: -1 });
    expect(g.script.active).toBe(true);
    play(s);
    for (let i = 0; i < 200 && boss.state === 'sleep'; i++) {
      g.p.inv = 30;
      s.step(1);
    }
    expect(g.boss).toBe(boss);
    return { s, g, boss };
  }

  /** Hold him still, ward up and ready, with the player just to his left. */
  function ready(f: Fight, gap = 13): void {
    const { g, boss } = f;
    for (let i = 0; i < 400 && (boss.state === 'shift' || boss.state === 'warp_out' || boss.state === 'warp_in'); i++) {
      g.p.inv = 30;
      f.s.step(1);
    }
    boss.state = 'idle';
    boss.t = 0;
    boss.d.open = 0;
    boss.d.lock = 0;
    boss.d.hintT = g.time + 99;
    boss.frozen = 0;
    boss.inv = 0;
    g.revealT = 0;
    g.shots = [];
    for (const id of ['t.vk_pa', 't.vk_pb']) g.setFlag(id, false);
    g.p.x = boss.x - gap;
    g.p.y = boss.y + 4;
    g.p.facing = 'right';
    g.p.kx = g.p.ky = 0;
    g.p.inv = 30;
    g.p.cd = {};
  }

  function cast(f: Fight, id: string, frames = 12): void {
    f.g.save.spell = id;
    f.g.p.cd = {};
    f.s.press('spell');
    for (let i = 0; i < frames; i++) {
      f.boss.t = Math.min(f.boss.t, 0.2); // never lets him start an attack mid-check
      f.g.p.inv = 30;
      f.s.step(1);
    }
  }

  /** An echo at one hand of light, the hero at the other, and one strike for both. */
  function bothHands(f: Fight): void {
    const { s, g } = f;
    for (let i = 0; i < 90 && !g.actor('vk_hand_b'); i++) {
      f.boss.t = Math.min(f.boss.t, 0.2);
      g.p.inv = 30;
      s.step(1);
    }
    const under = (id: string): void => {
      const h = g.actor(id)!;
      g.p.x = h.x + 3;
      g.p.y = h.y + 16;
      g.p.facing = 'up';
      g.p.cd = {};
    };
    under('vk_hand_a');
    cast(f, 'echo', 2);
    expect(g.echo).not.toBeNull();
    under('vk_hand_b');
    s.press('melee');
    s.step(1);
  }

  function opener(f: Fight, id: string): void {
    if (id === 'echo' && vaelkorPhase(f.boss) === 4) {
      ready(f, 13);
      return bothHands(f);
    }
    ready(f, id === 'blink' ? 46 : 13);
    cast(f, id, id === 'frost' ? 12 : 4);
  }

  function checkPhase(f: Fight, phase: number): void {
    const { s, g, boss } = f;
    const pair = VAELKOR_PAIRS[phase - 1]!;
    expect(vaelkorPhase(boss), `phase ${phase}`).toBe(phase);
    const hp = boss.hp;
    expect(hp).toBe(VAELKOR.hp - (phase - 1) * VAELKOR.phaseHp);

    // Plain wand attacks do nothing.
    ready(f);
    s.press('melee');
    s.step(4);
    ready(f, 30);
    s.press('ranged');
    for (let i = 0; i < 25; i++) {
      boss.t = 0;
      s.step(1);
    }
    expect(boss.hp, `phase ${phase}: plain attacks`).toBe(hp);
    expect(vaelkorOpen(boss, g)).toBe(false);

    // Neither do the six spells that belong to other phases.
    for (const id of SPELL_ORDER) {
      if (pair.includes(id)) continue;
      opener(f, id);
      s.press('melee');
      s.step(3);
      expect(vaelkorOpen(boss, g), `phase ${phase}: ${id} must not open him`).toBe(false);
      expect(boss.hp, `phase ${phase}: ${id} must not hurt him`).toBe(hp);
    }

    // Either spell of the pair opens him; then the wand bites.
    for (const id of pair) {
      const before = boss.hp;
      opener(f, id);
      expect(vaelkorOpen(boss, g), `phase ${phase}: ${id} opens him`).toBe(true);
      g.p.x = boss.x - 13;
      g.p.y = boss.y + 4;
      g.p.facing = 'right';
      boss.inv = 0;
      g.p.cd = {};
      s.press('melee');
      expect(boss.hp, `phase ${phase}: hurt after ${id}`).toBeLessThan(before);
      expect(before - boss.hp).toBeLessThanOrEqual(VAELKOR.hitCap * 2);
    }
  }

  /** Fight on until the current phase ends (or he falls). Returns openings used. */
  function finishPhase(f: Fight): number {
    const { s, g, boss } = f;
    const phase = vaelkorPhase(boss);
    let openings = 0;
    for (let i = 0; i < 300 && !boss.dead && vaelkorPhase(boss) === phase; i++) {
      if (!vaelkorOpen(boss, g)) {
        opener(f, VAELKOR_PAIRS[phase - 1]![i % 2]!);
        openings++;
      }
      g.p.x = boss.x - 13;
      g.p.y = boss.y + 4;
      g.p.facing = 'right';
      g.p.inv = 30;
      g.p.cd = {};
      boss.inv = 0;
      s.press('melee');
    }
    return openings;
  }

  it('can only be hurt through each phase\'s pair of spells, through all four phases', () => {
    const f = enterThrone();
    const { g, boss } = f;
    for (let phase = 1; phase <= 4; phase++) {
      checkPhase(f, phase);
      const openings = finishPhase(f);
      expect(openings, `phase ${phase} takes more than one opening`).toBeGreaterThanOrEqual(1);
      if (phase < 4) {
        expect(boss.dead).toBe(false);
        expect(boss.hp).toBe(VAELKOR.hp - phase * VAELKOR.phaseHp);
        expect(boss.state).toBe('shift');
        if (phase + 1 === 3) {
          f.s.step(2);
          expect(g.actor('vk_pylon_a')).toBeDefined();
        }
      }
    }
    expect(boss.dead).toBe(true);
    expect(g.flag('veil.vaelkor')).toBe(true);
    expect(g.actor('vk_pylon_a')?.remove ?? true).toBe(true);
    expect(g.script.active).toBe(true); // the finale has begun

    // Finale, Release.
    const said = play(f.s, (prompt) => (prompt.includes('what will you do') ? 0 : 0)).join(' ');
    expect(said).toMatch(/vaelkor: it has stopped/i);
    expect(g.flag('veil.stabilised')).toBe(true);
    expect(g.flag('ending.release')).toBe(true);
    expect(g.flag('ending.union')).toBe(false);
    expect(g.flag('dog_plain')).toBe(true);
    expect(g.flag('ending_seen')).toBe(true);
    expect(g.map.id).toBe('overworld');
    expect(g.save.spawn).toBe('from_veil');
    expect(g.script.active).toBe(false);
    f.s.step(3);
    expect(g.ui.screen).toBe('credits');
    expect(g.mode).toBe('ending');

    // The save still loads, at peace, and the dog is only a dog.
    const again = new Game(world(), { startMap: 'overworld', startSpawn: 'start', playtest: true });
    expect(again.loadGame(g.snapshot())).toBe(true);
    expect(again.map.id).toBe('overworld');
    expect(again.dog).not.toBeNull();
    again.run('dog_talk');
    expect(again.script.dialog?.speaker).toBe('Dog');
    expect((again.script.dialog?.pages ?? []).flat().join(' ').toLowerCase()).toBe('woof!');
  });

  it('opens when the hero Blinks out of his closing walls, and when a pylon is overloaded', () => {
    const f = enterThrone();
    const { s, g, boss } = f;
    // Phase 3: lightning on a pylon.
    boss.hp = VAELKOR.hp - 2 * VAELKOR.phaseHp;
    boss.d.ph = 2;
    ready(f);
    boss.hp += 1;
    boss.d.open = g.time + 5;
    s.press('melee'); // the last point of phase 2
    expect(vaelkorPhase(boss)).toBe(3);
    ready(f);
    s.step(2);
    const pylon = g.actor('vk_pylon_a')!;
    g.p.x = pylon.x + 30;
    g.p.y = pylon.y + 4;
    g.p.facing = 'left';
    cast(f, 'lightning', 3);
    expect(vaelkorOpen(boss, g)).toBe(true);

    // Phase 4: the cage.
    boss.hp = VAELKOR.hp - 3 * VAELKOR.phaseHp + 1;
    boss.inv = 0;
    g.p.x = boss.x - 13;
    g.p.y = boss.y + 4;
    g.p.facing = 'right';
    g.p.cd = {};
    s.press('melee');
    expect(vaelkorPhase(boss)).toBe(4);
    ready(f);
    g.p.x = boss.x - 60;
    g.p.inv = 0;
    boss.d.atk = 0; // the cage comes first in this phase
    boss.t = 5;
    s.step(2);
    expect(boss.state).toBe('tele');
    expect(boss.d.kind).toBe('cage');
    const hp = g.save.hp;
    s.step(70); // more than a second of warning
    expect(boss.state).toBe('cage');
    expect(g.save.hp).toBe(hp);
    g.p.facing = 'down';
    g.save.spell = 'blink';
    g.p.cd = {};
    s.press('spell');
    s.step(110);
    expect(g.save.hp).toBe(hp);
    expect(vaelkorOpen(boss, g)).toBe(true);
  });

  /** Straight into the last phase, with a cage about to begin. */
  function lastPhase(): Fight {
    const f = enterThrone();
    f.boss.hp = VAELKOR.phaseHp + 1;
    f.boss.d.ph = 3;
    ready(f);
    f.boss.d.open = f.g.time + 5;
    f.s.press('melee');
    expect(vaelkorPhase(f.boss)).toBe(4);
    ready(f);
    return f;
  }
  /** His walls, from the first sign to the end; the hero keeps out of the way. Returns where they stood. */
  function cage(f: Fight, x: number, y: number): { x: number; y: number } {
    const { s, g, boss } = f;
    boss.state = 'idle';
    boss.d.open = 0;
    boss.d.lockMin = 0;
    boss.d.atk = 0;
    boss.d.warped = true;
    boss.t = 5;
    g.p.x = x;
    g.p.y = y;
    s.step(1);
    // (Out of his sight he comes closer first.)
    for (let i = 0; i < 300 && boss.state !== 'tele'; i++) {
      g.p.inv = 30;
      s.step(1);
    }
    expect(boss.state).toBe('tele');
    expect(boss.d.kind).toBe('cage');
    const at = { x: Number(boss.d.cgx), y: Number(boss.d.cgy) };
    for (let i = 0; i < 200 && (boss.state === 'tele' || boss.state === 'cage'); i++) {
      g.p.inv = 30;
      s.step(1);
    }
    return at;
  }

  it('walls that close on the echo burst and open him; the next ones go for the hero himself', () => {
    const f = lastPhase();
    const { s, g, boss } = f;
    const by = boss.homeY + 5 * TILE;
    g.p.x = boss.homeX - 3 * TILE;
    g.p.y = by;
    cast(f, 'echo', 2);
    const echo = { x: g.echo!.x + 5, y: g.echo!.y + 4 };
    const away = boss.homeX + 4 * TILE;
    const hp = boss.hp;
    let at = cage(f, away, by);
    expect(Math.hypot(at.x - echo.x, at.y - echo.y)).toBeLessThan(2);
    expect(vaelkorOpen(boss, g)).toBe(true);
    expect(g.echo, 'spent').toBeNull();
    expect(boss.hp).toBe(hp);

    // A new echo: he does not fall for it twice running.
    g.p.x = boss.homeX - 3 * TILE;
    g.p.y = by;
    boss.d.open = 0;
    ready(f);
    g.p.x = boss.homeX - 3 * TILE;
    g.p.y = by;
    cast(f, 'echo', 2);
    at = cage(f, away, by);
    expect(Math.hypot(at.x - away - 5, at.y - by - 4)).toBeLessThan(2);
    expect(vaelkorOpen(boss, g)).toBe(false);
    expect(g.echo).not.toBeNull();
    // After that one he does again.
    at = cage(f, away, by);
    expect(at.x).toBeLessThan(boss.homeX);
    expect(vaelkorOpen(boss, g)).toBe(true);
    s.step(1);
  });

  it('an echo that was put out before the walls closed opens nothing', () => {
    const f = lastPhase();
    const { s, g, boss } = f;
    g.p.x = boss.homeX - 3 * TILE;
    g.p.y = boss.homeY + 5 * TILE;
    cast(f, 'echo', 2);
    boss.t = 5;
    boss.d.warped = true;
    boss.d.atk = 0;
    g.p.x = boss.homeX + 4 * TILE;
    for (let i = 0; i < 60 && boss.state !== 'tele'; i++) s.step(1);
    g.echo = null;
    for (let i = 0; i < 200 && (boss.state === 'tele' || boss.state === 'cage'); i++) {
      g.p.inv = 30;
      s.step(1);
    }
    expect(vaelkorOpen(boss, g)).toBe(false);
  });

  it('one hand of light alone does nothing, however often it is struck, and they go when he is open', () => {
    const f = lastPhase();
    const { s, g, boss } = f;
    for (let i = 0; i < 90 && !g.actor('vk_hand_b'); i++) {
      boss.t = 0;
      s.step(1);
    }
    // (Not while his ward still settles: that is what `ready` has skipped.)
    for (let k = 0; k < 12; k++) {
      const h = g.actor(k % 2 ? 'vk_hand_a' : 'vk_hand_b')!;
      g.p.x = h.x + 3;
      g.p.y = h.y + 16;
      g.p.facing = 'up';
      g.p.cd = {};
      g.p.inv = 30;
      boss.t = 0;
      s.press('melee');
      expect(vaelkorOpen(boss, g)).toBe(false);
      s.step(10);
    }
    boss.state = 'idle';
    boss.t = 0;
    bothHands(f);
    expect(vaelkorOpen(boss, g)).toBe(true);
    s.step(2);
    expect(g.actor('vk_hand_a')).toBeUndefined();
    expect(g.actor('vk_hand_b')).toBeUndefined();
    // Shut again, and nothing hangs there until the ward has settled.
    boss.d.open = 0;
    s.step(30);
    expect(Number(boss.d.lock)).toBeGreaterThan(g.time);
    expect(g.actor('vk_hand_a')).toBeUndefined();
  });

  it('the last phase falls to either of its two spells alone', () => {
    for (const id of ['echo', 'blink']) {
      const f = lastPhase();
      for (let i = 0; i < 200 && !f.boss.dead; i++) {
        if (!vaelkorOpen(f.boss, f.g)) opener(f, id);
        f.g.p.x = f.boss.x - 13;
        f.g.p.y = f.boss.y + 4;
        f.g.p.facing = 'right';
        f.g.p.inv = 30;
        f.g.p.cd = {};
        f.boss.inv = 0;
        f.s.press('melee');
      }
      expect(f.boss.dead, id).toBe(true);
    }
  });

  it('gives fair warning before every attack', () => {
    const f = enterThrone();
    const { s, g, boss } = f;
    // Let him fight on his own for a while with an untouchable observer and time his wind-ups.
    let teleStart = -1;
    let shortest = 99;
    let attacks = 0;
    let prev = boss.state;
    for (let i = 0; i < 60 * 40; i++) {
      g.p.inv = 30;
      s.step(1);
      if (boss.state === 'tele' && prev !== 'tele') teleStart = g.time;
      if (prev === 'tele' && boss.state !== 'tele' && teleStart >= 0) {
        shortest = Math.min(shortest, g.time - teleStart);
        attacks++;
      }
      prev = boss.state;
    }
    expect(attacks).toBeGreaterThan(8);
    expect(shortest).toBeGreaterThanOrEqual(0.5);
    expect(boss.hp).toBe(VAELKOR.hp);
  });

  it('reaches the Union ending through the resumable finale', () => {
    const s = sim(world(), 'veil_citadel', 'entrance');
    const g = s.g;
    allRelics(g);
    g.setFlag('veil.vaelkor'); // he already fell; the finale was interrupted
    s.place(19, 12);
    s.step(45);
    expect(g.script.active).toBe(true);
    let asked = 0;
    const said = play(s, (prompt, options) => {
      if (prompt.includes('what will you do')) {
        asked++;
        expect(options.length).toBe(2);
        return asked === 1 ? 0 : 1; // look at letting him go first, think again, then choose Union
      }
      if (prompt.includes('let oswin go')) return 1; // "Let me think"
      return 0;
    }).join(' ');
    expect(asked).toBe(2);
    expect(said).toMatch(/vaelkor: it has stopped/i);
    expect(g.flag('ending.union')).toBe(true);
    expect(g.flag('ending.release')).toBe(false);
    expect(g.flag('dog_plain')).toBe(false);
    s.step(3);
    expect(g.ui.screen).toBe('credits');

    // Loaded again: the finale never repeats, and the companion is someone new.
    const again = sim(world(), 'veil_citadel', 'entrance');
    expect(again.g.loadGame(g.snapshot())).toBe(true);
    again.g.ui.open('none');
    again.g.mode = 'play';
    expect(again.g.map.id).toBe('overworld');
    again.g.run('dog_talk');
    expect(again.g.script.dialog?.speaker).toBe('Dog');
    play(again);
    again.g.run('veil_finale');
    expect(again.g.script.active).toBe(false);
    again.g.enterMap('veil_citadel', 'entrance');
    again.place(19, 12);
    again.step(45);
    expect(again.g.script.active).toBe(false);
    expect(again.g.actors.some((a) => a.type === 'boss')).toBe(false);
  });

  /** Play a running scene; for every text box until `until` matches, report whether actor `who` is in the clear part of the screen. */
  function framed(s: Sim, who: () => Actor | undefined, until: RegExp): boolean[] {
    const seen: boolean[] = [];
    let last: unknown = null;
    for (let i = 0; i < 4000 && s.g.script.active; i++) {
      const d = s.g.script.dialog;
      if (d && d !== last) {
        last = d;
        if (until.test(shown(s.g)) || d.options) break;
        const a = who();
        const x = a ? a.x + a.w / 2 - s.g.cam.x : -1;
        const y = a ? a.y + a.h / 2 - s.g.cam.y : -1;
        // The text box covers roughly the bottom 44 pixels of the 160 x 144 view.
        seen.push(x >= 8 && x <= 152 && y >= 8 && y <= 96);
      }
      if (d) s.press('interact');
      else s.step(1);
    }
    return seen;
  }

  /** Walk into the throne room through its south door, as a player does (the room's camera slide ends before anything fires). */
  function walkIn(flags: string[] = []): Sim {
    const s = sim(world(), 'veil_citadel', 'entrance');
    allRelics(s.g);
    for (const f of flags) s.g.setFlag(f);
    s.place(15, 17);
    s.step(30);
    s.g.cinema.live = true; // as on the screen
    let y = 0;
    for (let i = 0; i < 200 && !s.g.script.active; i++) {
      y = s.g.p.y;
      s.step(1, { x: 0, y: -1 });
    }
    expect(s.g.script.active).toBe(true);
    expect(y).toBeGreaterThan(15 * TILE); // it fires on the bottom rows, a screen below the throne
    return s;
  }

  it('shows Vaelkor on his throne for every line before the fight, then gives the camera back', () => {
    const s = walkIn();
    // (While he speaks somebody stands in for the boss, who comes back at the end.)
    const seen = framed(s, () => s.g.actor('lord') ?? s.g.actors.find((a) => a.type === 'boss'), /^$/);
    expect(seen.length).toBe(12);
    expect(seen.every(Boolean), seen.join(',')).toBe(true);
    expect(s.g.script.active).toBe(false);
    expect(s.g.script.camTarget).toBeNull();
    expect(s.g.p.hold).toBe(false);
    expect(s.g.flag('veil.throne_seen')).toBe(true);
    // The hero has walked up into the same frame, and can move again.
    expect(Math.abs(s.g.p.y - 11.5 * TILE)).toBeLessThan(TILE);
    const x = s.g.p.x;
    s.g.p.inv = 30;
    s.step(10, { x: -1, y: 0 });
    expect(s.g.p.x).toBeLessThan(x);
  });

  it('keeps the kneeling Vaelkor on screen through the surrender, where he fell or at the throne', () => {
    // Beaten away from the throne.
    const f = enterThrone();
    for (let phase = 1; phase <= 4; phase++) {
      checkPhase(f, phase);
      if (phase === 4) f.g.cinema.live = true; // as on the screen: where people stand while a line is said
      finishPhase(f);
    }
    expect(f.boss.dead).toBe(true);
    const yieldAt = (g: Game) => () => g.actor('vaelkor') ?? g.actor('vaelkor_yield');
    // (The first line is said over a picture of him.)
    const inRoom = (s: Sim): void => { for (let i = 0; i < 2400 && !/not going to kill you/.test(shown(s.g)); i++) s.g.script.dialog ? s.press('interact') : s.step(1); };
    // (The scene starts once, though he fell inside the zone that starts it for whoever comes back later.)
    inRoom(f.s);
    let seen = framed(f.s, yieldAt(f.g), /off the bridge/);
    expect(seen.length).toBe(1);
    expect(seen.every(Boolean), seen.join(',')).toBe(true);
    // Then all three stand at the light in the Veil, and he stays in view to the end of the scene.
    seen = framed(f.s, yieldAt(f.g), /i told you i'd try/);
    expect(seen.length).toBeGreaterThan(10);
    expect(seen.every(Boolean), seen.join(',')).toBe(true);

    // Resumed after a reload: he kneels by the throne, far from where the hero walks in.
    const s = walkIn(['veil.vaelkor']);
    inRoom(s);
    seen = framed(s, yieldAt(s.g), /it has stopped/);
    expect(seen.length).toBeGreaterThan(2);
    expect(seen.every(Boolean), seen.join(',')).toBe(true);
    // The camera is let go before the journey home and the choice.
    const said = play(s, (prompt) => (prompt.includes('what will you do') ? 1 : 0), 20000).join(' ');
    expect(said).toMatch(/i told you i'd try/);
    expect(s.g.script.active).toBe(false);
    expect(s.g.map.id).toBe('overworld');
    expect(s.g.script.camTarget).toBeNull();
  });

  it('asks for a save once the hero is back at the fishing spot, before the choice', () => {
    const steps = MINE.veil_finale!;
    const tp = steps.findIndex((st) => st[0] === 'tp' && st[1] === 'overworld');
    const set = steps.findIndex((st) => st[0] === 'scene' && st[1] === 'veil_mend'); // (sets veil.stabilised at its end)
    const run = steps.findIndex((st) => st[0] === 'run' && st[1] === 'veil_choice');
    expect(set).toBeGreaterThan(0);
    expect(tp).toBeGreaterThan(set);
    expect(steps.slice(tp, run).some((st) => st[0] === 'save')).toBe(true);
    // A save taken at the choice resumes at the choice, through the dog.
    const s = sim(world(), 'veil_citadel', 'entrance');
    allRelics(s.g);
    s.g.setFlag('veil.vaelkor');
    s.g.run('veil_finale');
    for (let i = 0; i < 4000 && !s.g.script.dialog?.options; i++) {
      if (s.g.script.dialog) s.press('interact');
      else s.step(1);
    }
    expect(s.g.script.dialog?.options?.length).toBe(2);
    const again = sim(world(), 'veil_citadel', 'entrance');
    expect(again.g.loadGame(s.g.snapshot())).toBe(true);
    again.g.ui.open('none');
    again.g.mode = 'play';
    expect(again.g.map.id).toBe('overworld');
    expect(again.g.flag('veil.stabilised')).toBe(true);
    again.g.run('dog_talk');
    const said = play(again, (prompt) => (prompt.includes('what will you do') ? 1 : 0)).join(' ');
    expect(said).not.toMatch(/what you came for/);
    expect(again.g.flag('ending.union')).toBe(true);
  });
});

describe('staging and directions', () => {
  const talk = (s: Sim): string[] => {
    s.g.run('dog_talk');
    return play(s);
  };

  it('repeats the goal in the same words however often the dog is spoken to', () => {
    const s = sim(stubOverworld(), 'overworld', 'start');
    allRelics(s.g, 2);
    const goals = [0, 1, 2, 3, 4].map(() => {
      const goal = talk(s);
      talk(s); // a remark
      return goal[goal.length - 1];
    });
    expect(new Set(goals).size).toBe(1);
    expect(goals[0]).toMatch(/forgotten mines/);
  });

  it('never sends the hero to the breach once inside the Veil', () => {
    const hint = (flags: string[]): string => {
      // (He is where the flags say he has got to: in the other world, once he has arrived there.)
      const s = flags.length > 0 ? sim(world(), 'veil', 'entrance') : sim(stubOverworld(), 'overworld', 'start');
      allRelics(s.g);
      play(s);
      for (const f of flags) s.g.setFlag(f);
      const said = talk(s); // the goal comes first
      return said[said.length - 1]!;
    };
    expect(hint([])).toMatch(/hole by the lake/);
    const inside = [hint(['veil.arrived']), hint(['veil.arrived', 'veil.gate_seen']), hint(['veil.arrived', 'veil.gate_seen', 'veil.throne_seen'])];
    for (const h of inside) expect(h).not.toMatch(/breach|fishing spot|our spot|lake/);
    expect(inside[0]).toMatch(/in the citadel, north/);
    expect(inside[1]).toMatch(/all the way at the top/);
    expect(inside[2]).toMatch(/right above us/);
    // Where, never how: no hint names a spell.
    const spells = new RegExp(SPELL_ORDER.join('|'));
    for (const h of [hint([]), ...inside]) expect(h).not.toMatch(spells);
    expect(new Set(inside).size).toBe(3);
    // Every flag the hint reads is one the Veil's maps really set.
    const once = new Set<string>();
    for (const id of ['veil', 'veil_citadel']) for (const e of world().get(id)!.entities) if (typeof e.props.once === 'string') once.add(e.props.once);
    for (const f of ['veil.arrived', 'veil.gate_seen', 'veil.throne_seen']) expect(once.has(f), f).toBe(true);
  });
});
