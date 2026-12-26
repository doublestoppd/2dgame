// The main story: scripts are well-formed, the intro can be played or
// skipped to the same state, the companion changes with the relic count, the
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

const OPS = new Set([
  'scene', 'shot', 'place', 'pose', 'say', 'choice', 'label', 'goto', 'if', 'end', 'set', 'clear', 'give', 'take', 'quest', 'heal', 'save', 'wait', 'fade', 'tp', 'spawn', 'remove', 'face', 'move',
  'hide', 'show', 'cam', 'fx', 'sfx', 'music', 'shop', 'run', 'ending',
]);
const MINE: Record<string, ScriptStep[]> = {};
for (const [id, steps] of Object.entries({ ...storyScripts, ...veilScripts })) if (!id.startsWith('_')) MINE[id] = steps as ScriptStep[];
const TEXT_OK = /^[A-Za-z0-9 .,!?'\-:()/+{}]*$/;

/** A bare overworld with the stage marks the intro and the finale use. */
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
    for (const id of ['intro', 'dog_talk', 'story_tier_1', 'story_tier_2', 'story_tier_3', 'story_tier_4', 'veil_finale', 'veil_choice']) expect(SCRIPTS[id], id).toBeDefined();
    for (const key of ['ending_release', 'ending_union', 'credits']) expect(TEXT[key], key).toBeTruthy();
    expect(TEXT.credits).toMatch(/ECHOES OF ALDERMERE/);
    expect(TEXT.credits).toMatch(/drawn in code/);
    expect(TEXT.credits).toMatch(/synthesised/);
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
    for (const key of ['ending_release', 'ending_union', 'credits']) expect(TEXT_OK.test(TEXT[key]!.replace(/\n/g, ' ')), key).toBe(true);
  });

  it('only uses stage marks the overworld promises in the intro', () => {
    const marks = new Set<string>(STAGE_MARKS);
    let used = 0;
    for (const step of MINE.intro!) {
      for (const arg of step) {
        if (typeof arg !== 'string' || !arg.startsWith('@')) continue;
        used++;
        expect(marks.has(arg.slice(1).split(':')[0]!), arg).toBe(true);
      }
      if (step[0] === 'tp') {
        expect(step[1]).toBe('overworld');
        expect(marks.has(String(step[2]))).toBe(true);
      }
    }
    expect(used).toBeGreaterThan(2); // (the scenes themselves are checked in cinema_opening.test.ts)
  });
});

describe('intro', () => {
  const start = (): Sim => {
    const s = sim(stubOverworld(), 'overworld', 'start');
    s.g.setFlag('has_wand', false);
    s.g.run('intro');
    return s;
  };
  const state = (g: Game): unknown => ({
    wand: g.flag('has_wand'), map: g.map.id, spawn: g.save.spawn, x: g.p.x, y: g.p.y, facing: g.p.facing, hidden: g.p.hidden, hold: g.p.hold,
    active: g.script.active, cam: g.script.camTarget, dark: g.script.dark, dogX: g.dog?.x, dogY: g.dog?.y,
    extras: g.actors.filter((a) => a.d.scripted || a.id === 'oswin' || a.id === 'vaelkor').map((a) => a.id),
  });

  it('ends in the same state whether it is read or skipped', () => {
    const read = start();
    expect(read.g.script.active).toBe(true);
    const said = play(read);
    expect(said.length).toBeGreaterThan(20);
    expect(said.join(' ')).toMatch(/an old ruin by leafhollow/);

    // One Pause only asks; a second one while the prompt is up skips.
    const skipped = start();
    skipped.press('pause');
    skipped.step(5);
    expect(skipped.g.script.active).toBe(true);
    expect(skipped.g.script.skipAsk).toBeGreaterThan(0);
    expect(skipped.g.flag('has_wand')).toBe(false);
    skipped.press('pause');
    skipped.step(5);

    const a = state(read.g) as Record<string, unknown>;
    expect(a).toEqual(state(skipped.g));
    expect(a.wand).toBe(true);
    expect(a.active).toBe(false);
    expect(a.hidden).toBe(false);
    expect(a.hold).toBe(false);
    expect(a.cam).toBeNull();
    expect(a.extras).toEqual([]);
    expect(a.spawn).toBe('intro_fish');
    expect(a.x).toBe(15 * TILE + 3);
    expect(a.y).toBe(16 * TILE + 8);
    // The player can move again afterwards.
    const x = read.g.p.x;
    read.step(20, { x: 1, y: 0 });
    expect(read.g.p.x).toBeGreaterThan(x);
  });

  it('is short enough to read in about a minute and a half', () => {
    const words = MINE.intro!.filter((s) => s[0] === 'say').map((s) => String(s[2])).join(' ').split(/\s+/).length;
    expect(words).toBeLessThan(360);
  });
});

describe('the companion', () => {
  const talk = (s: Sim): string[] => {
    s.g.run('dog_talk');
    return play(s);
  };

  it('speaks differently at 0, 2, 4, 6 and 8 relics and always says where to go', () => {
    const first = new Set<string>();
    const hints: Record<number, string> = {};
    for (const count of [0, 2, 4, 6, 8]) {
      const s = sim(stubOverworld(), 'overworld', 'start');
      allRelics(s.g, count);
      const lines = new Set<string>();
      for (let i = 0; i < 3; i++) {
        const said = talk(s);
        // Directions come once per map visit; after that only the remark.
        expect(said.length, `relics ${count}`).toBe(i === 0 ? 2 : 1);
        lines.add(said[0]!);
        if (i === 0) hints[count] = said[1]!;
      }
      // Three different remarks per stage, in rotation.
      expect(lines.size, `relics ${count}`).toBe(3);
      for (const l of lines) {
        expect(first.has(l)).toBe(false);
        first.add(l);
      }
    }
    expect(first.size).toBe(15);
    expect(hints[0]).toMatch(/overgrown sanctuary/);
    expect(hints[0]).toMatch(/sunken palace/);
    expect(hints[2]).toMatch(/forgotten mines/);
    expect(hints[4]).toMatch(/buried citadel/);
    expect(hints[6]).toMatch(/shattered fortress/);
    expect(hints[8]).toMatch(/breach/);
  });

  it('points only at the gateway that is still open', () => {
    const s = sim(stubOverworld(), 'overworld', 'start');
    s.g.save.progress = collectRelic(defeatBoss(createProgress(), 'd02'), 'd02');
    const said = talk(s);
    expect(said[1]).toMatch(/overgrown sanctuary/);
    expect(said[1]).not.toMatch(/sunken palace/);
  });

  it('plays each milestone scene', () => {
    for (const n of [1, 2, 3, 4]) {
      const s = sim(stubOverworld(), 'overworld', 'start');
      s.g.run(`story_tier_${n}`);
      const said = play(s).join(' ');
      expect(s.g.script.active).toBe(false);
      expect(said.length).toBeGreaterThan(300);
      expect(said).toMatch([/forgotten mines.*whispering tower/, /buried citadel.*hollow crypt/, /shattered fortress.*fractured temple/, /breach.*fishing spot/][n - 1]!);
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

    // Hall of Step and Shift: Blink over the gap, Rift for the door.
    cast('blink', 5, 25, 'up');
    expect(g.p.y).toBeLessThan(23 * TILE);
    s.step(40);
    expect(g.room?.id).toBe('r0_2');
    expect(g.p.y).toBeLessThan(23 * TILE);
    expect(solid('r0_2_door_e')).toBe(true);
    cast('rift', 7, 22, 'right');
    s.step(5);
    expect(g.phase).toBe('b');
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

  function opener(f: Fight, id: string): void {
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
      if (g.phase === 'b') {
        ready(f);
        cast(f, 'rift', 2); // put the world back
      }
    }
    expect(g.phase).toBe('a');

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
      if (g.phase === 'b') {
        g.p.cd = {};
        g.save.spell = 'rift';
        s.press('spell');
      }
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
    expect(said).toMatch(/the ground holds/);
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
    expect(again.script.dialog?.speaker).toBe('');
    expect((again.script.dialog?.pages ?? []).flat().join(' ').toLowerCase()).toMatch(/barks happily/);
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
        return asked === 1 ? 0 : 1; // look at Release first, think again, then choose Union
      }
      if (prompt.includes('free oswin')) return 1; // "Let me think"
      return 0;
    }).join(' ');
    expect(asked).toBe(2);
    expect(said).toMatch(/the ground holds/);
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
    const seen = framed(s, () => s.g.actors.find((a) => a.type === 'boss'), /^$/);
    expect(seen.length).toBe(4);
    expect(seen.every(Boolean), seen.join(',')).toBe(true);
    expect(s.g.script.active).toBe(false);
    expect(s.g.script.camTarget).toBeNull();
    expect(s.g.p.hold).toBe(false);
    expect(s.g.flag('veil.throne_seen')).toBe(true);
    // The hero has walked up into the same frame, and can move again.
    expect(Math.abs(s.g.p.y - 7.5 * TILE)).toBeLessThan(TILE);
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
      finishPhase(f);
    }
    expect(f.boss.dead).toBe(true);
    f.g.cinema.live = true; // as on the screen: where people stand while a line is said
    const yieldAt = (g: Game) => () => g.actor('vaelkor_yield');
    // (The first line is said over a picture of him.)
    const inRoom = (s: Sim): void => { for (let i = 0; i < 2400 && !/get up/.test(shown(s.g)); i++) s.g.script.dialog ? s.press('interact') : s.step(1); };
    inRoom(f.s);
    let seen = framed(f.s, yieldAt(f.g), /want you to see this/);
    expect(seen.length).toBe(2);
    expect(seen.every(Boolean), seen.join(',')).toBe(true);

    // Resumed after a reload: he kneels by the throne, far from where the hero walks in.
    const s = walkIn(['veil.vaelkor']);
    inRoom(s);
    seen = framed(s, yieldAt(s.g), /want you to see this/);
    expect(seen.length).toBe(2);
    expect(seen.every(Boolean), seen.join(',')).toBe(true);
    // The camera is let go before the journey home and the choice.
    const said = play(s, (prompt) => (prompt.includes('what will you do') ? 1 : 0)).join(' ');
    expect(said).toMatch(/fishing spot/);
    expect(s.g.script.camTarget).toBeNull();
  });

  it('asks for a save once the hero is back at the fishing spot, before the choice', () => {
    const steps = MINE.veil_finale!;
    const tp = steps.findIndex((st) => st[0] === 'tp');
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
    expect(said).not.toMatch(/falls to one knee/);
    expect(again.g.flag('ending.union')).toBe(true);
  });
});

describe('staging and directions', () => {
  const talk = (s: Sim): string[] => {
    s.g.run('dog_talk');
    return play(s);
  };

  it('shows the bolt and the hit in the intro instead of describing a fight', () => {
    const steps = MINE.intro!;
    const text = steps.filter((st) => st[0] === 'say').map((st) => String(st[2])).join(' ');
    expect(text).not.toMatch(/fight/i);
    const s = sim(stubOverworld(), 'overworld', 'start');
    s.g.setFlag('has_wand', false);
    s.g.run('intro');
    s.g.cinema.live = true;
    let up = -1, down = -1, left = false;
    for (let i = 0; i < 12000 && s.g.script.active; i++) {
      const o = s.g.actor('oswin') ?? s.g.actor('body');
      if (s.g.cinema.screen(s.g).pic.shot === 'b4_through') down = Math.max(down, i);
      else if (o && down < 0) up = i;
      if (down > 0 && s.g.cinema.id === 'opening_soul') left ||= !s.g.actor('stranger') && !s.g.actor('vaelkor');
      if (s.g.script.dialog) s.press('interact');
      else s.step(1);
    }
    // He stands, he is hit, and the stranger has gone before the hero comes to him. Nobody tells it.
    expect(up).toBeGreaterThan(0);
    expect(down).toBeGreaterThan(up);
    expect(left).toBe(true);
    expect(s.g.flag('has_wand')).toBe(true);
  });

  it('gives directions once per map visit, however often the dog is spoken to', () => {
    const s = sim(stubOverworld(), 'overworld', 'start');
    allRelics(s.g, 2);
    const counts = [talk(s), talk(s), talk(s)].map((l) => l.length);
    expect(counts).toEqual([2, 1, 1]);
    s.g.enterMap('overworld', 'start');
    expect(talk(s).length).toBe(2);
  });

  it('never sends the hero to the breach once inside the Veil', () => {
    const hint = (flags: string[]): string => {
      const s = sim(stubOverworld(), 'overworld', 'start');
      allRelics(s.g);
      for (const f of flags) s.g.setFlag(f);
      return talk(s)[1]!;
    };
    expect(hint([])).toMatch(/breach/);
    const inside = [hint(['veil.arrived']), hint(['veil.arrived', 'veil.gate_seen']), hint(['veil.arrived', 'veil.gate_seen', 'veil.throne_seen'])];
    for (const h of inside) expect(h).not.toMatch(/breach|fishing spot/);
    expect(inside[0]).toMatch(/blink across/);
    expect(inside[1]).toMatch(/two spells/);
    expect(inside[2]).toMatch(/throne room/);
    expect(new Set(inside).size).toBe(3);
    // Every flag the hint reads is one the Veil's maps really set.
    const once = new Set<string>();
    for (const id of ['veil', 'veil_citadel']) for (const e of world().get(id)!.entities) if (typeof e.props.once === 'string') once.add(e.props.once);
    for (const f of ['veil.arrived', 'veil.gate_seen', 'veil.throne_seen']) expect(once.has(f), f).toBe(true);
  });
});
