// What the story pass runs on: scenes that wait for a quiet screen, doorsteps, things to look at, letters, the dog and the
// open gateways, the evening. (The order of the scenes: story_orders.test.ts. Flags and names: flags.test.ts.)

import { afterEach, describe, expect, it } from 'vitest';
import { layThing, putThing, thing, type Ground } from '../content-src/lib/things';
import { buildFloor } from '../content-src/lib/dungeon';
import { MapBuilder } from '../content-src/lib/builder';
import { paint } from '../content-src/towns/ascii';
import { TILE } from '../src/core/config';
import { TERRAIN, type GameMap } from '../src/core/mapFormat';
import { PLACE_PICS, placePic } from '../src/core/placepics';
import { collectRelic, defeatBoss } from '../src/core/progression';
import { MAIN_THINGS } from '../src/core/tileset';
import { QUIET, isEvening, unfinished } from '../src/game/beats';
import { DUNGEONS, SCRIPTS } from '../src/game/data';
import { dogRests, placeDog, pull, putDog } from '../src/game/dog';
import type { Game } from '../src/game/game';
import { calm } from '../src/game/resume';
import type { ScriptStep } from '../src/game/types';
import { LETTER_LINES, letterLines } from '../src/platform/letter';
import { openMap, shippedMaps, sim, type Sim } from './helpers';

const MAPS = shippedMaps();
const world = MAPS.get('overworld')!;
/** Scripts of these tests only. */
const mine = (id: string, steps: ScriptStep[]): void => { SCRIPTS[id] = steps; };
afterEach(() => { for (const id of Object.keys(SCRIPTS)) if (id.startsWith('zz_')) delete SCRIPTS[id]; });

/** Four screens of nothing: two across, two down. */
function plain(): GameMap {
  const m = openMap(20, 18, 5, 4);
  m.id = 'overworld';
  m.properties.world = true;
  m.properties.screens = '20x18';
  return m;
}

describe('a scene that waits', () => {
  it('plays on the next quiet screen, once, and not where it was put off', () => {
    mine('zz_wait', [['set', 'zz_told'], ['say', 'Finn', 'Now.']]);
    const s = sim(plain(), 'overworld', 's');
    s.g.setFlag('pending.zz_wait');
    s.step(120);
    expect(s.g.script.active, 'not here').toBe(false);
    s.place(12, 4);
    s.step(Math.round(QUIET * 60) - 12);
    expect(s.g.script.active, 'not at once').toBe(false);
    s.step(60);
    expect(s.g.flag('zz_told')).toBe(true);
    expect(s.g.flag('pending.zz_wait')).toBe(false);
    s.skipText();
    s.place(5, 4);
    s.step(120);
    expect(s.g.script.active).toBe(false);
  });
  it('waits for a screen without enemies and without a scene of its own', () => {
    mine('zz_wait', [['set', 'zz_told']]);
    mine('zz_own', [['set', 'zz_own_told']]);
    const m = plain();
    m.entities.push({ id: 'e', type: 'enemy', x: 17, y: 2, w: 1, h: 1, props: { kind: 'meadow_slime' } });
    m.entities.push({ id: 't', type: 'trigger', x: 5, y: 16, w: 1, h: 1, props: { script: 'zz_own', once: 'zz_own_once' } });
    const s = sim(m, 'overworld', 's');
    s.g.cheats.invincible = true;
    s.g.setFlag('pending.zz_wait');
    s.step(3);
    s.place(11, 7);
    s.step(90);
    expect(s.g.flag('zz_told'), 'with an enemy about').toBe(false);
    s.place(2, 12);
    s.step(90);
    expect(s.g.flag('zz_told'), 'before the scene of this screen').toBe(false);
    s.place(5, 16);
    s.step(3);
    expect(s.g.flag('zz_own_told')).toBe(true);
    s.step(90);
    expect(s.g.flag('zz_told')).toBe(true);
  });
  it('plays at once when he talks to the dog, and before he goes through a gateway', () => {
    mine('zz_wait', [['set', 'zz_told']]);
    const s = sim(MAPS, 'overworld', 'from_d05');
    for (const d of ['d01', 'd02', 'd03', 'd04']) { s.g.save.progress = collectRelic(defeatBoss(s.g.save.progress, d), d); s.g.setFlag(`restored.${d}`); }
    const gate = world.entities.find((e) => e.id === 'to_d05')!;
    s.step(30);
    s.g.setFlag('pending.zz_wait');
    s.place(gate.x, gate.y + 1);
    for (let i = 0; i < 40 && !s.g.flag('zz_told'); i++) s.step(1, { x: 0, y: -1 });
    expect(s.g.flag('zz_told')).toBe(true);
    expect(s.g.map.id, 'told before he is through').toBe('overworld');
    s.g.setFlag('zz_told', false);
    s.g.setFlag('pending.zz_wait');
    s.place(4 + Math.floor(gate.x / 10) * 10, gate.y + 4);
    s.step(5);
    s.g.p.facing = 'down';
    putDog(s.g.dog!, s.g.p.x - 1, s.g.p.y + 14);
    s.press('interact');
    expect(s.g.flag('zz_told')).toBe(true);
  });
});

describe('a doorstep', () => {
  const step = (): GameMap => {
    const m = plain();
    m.entities.push({ id: 't', type: 'trigger', x: 4, y: 3, w: 3, h: 2, props: { script: 'zz_step', once: 'seen.zz_step', armed: true } });
    m.entities.push({ id: 'edge', type: 'trigger', x: 10, y: 0, w: 1, h: 9, props: { script: 'zz_edge', once: 'seen.zz_edge', armed: true } });
    return m;
  };
  it('does nothing to somebody who is put down on it, and goes off once he has stepped off and comes back', () => {
    mine('zz_step', [['wait', 0.1]]);
    const s = sim(step(), 'overworld', 's');
    s.step(300);
    s.step(20, { x: 1, y: 0 });
    expect(s.g.flag('seen.zz_step'), 'not by walking about on it').toBe(false);
    s.place(8, 4);
    s.step(5);
    s.step(60, { x: -1, y: 0 });
    expect(s.g.flag('seen.zz_step')).toBe(true);
  });
  it('is there for whoever comes over from the next screen right onto it, and forgets when the map is entered again', () => {
    mine('zz_step', [['wait', 0.1]]);
    mine('zz_edge', [['wait', 0.1]]);
    const s = sim(step(), 'overworld', 's');
    s.place(8, 4);
    s.step(60, { x: 1, y: 0 });
    expect(s.g.flag('seen.zz_edge')).toBe(true);
    const t = sim(step(), 'overworld', 's');
    t.place(8, 4);
    t.step(5);
    t.g.enterMap('overworld', 's');
    t.step(60);
    expect(t.g.flag('seen.zz_step')).toBe(false);
  });
  it('lets a page be loaded anew: which door he came from is nothing he would lose', () => {
    const s = sim(plain(), 'overworld', 's');
    s.step(3);
    s.g.opts.playtest = false;
    s.g.setFlag('t.from_d06');
    expect(calm(s.g)).toBe(true);
    s.g.setFlag('t.else');
    expect(calm(s.g)).toBe(false);
  });
});

describe('a letter', () => {
  it('is one page, all there at once, and closes like any box', () => {
    mine('zz_letter', [['letter', 'Dear {hero},\nI left the doors alone, as you said.'], ['set', 'zz_read']]);
    const s = sim(openMap());
    s.g.run('zz_letter');
    s.step(2);
    expect(s.g.script.dialog).toMatchObject({ letter: true, options: null });
    expect(s.g.script.dialog!.pages[0]!.join(' ')).toContain('Dear Tester,');
    s.step(20);
    s.press('interact');
    s.step(2);
    expect(s.g.flag('zz_read')).toBe(true);
    expect(s.g.script.active).toBe(false);
  });
  it('fits on its sheet, every one there is', () => {
    for (const [id, steps] of Object.entries(SCRIPTS)) for (const st of steps) {
      if (st[0] === 'letter') expect(letterLines(String(st[1]).replace(/\{\w+\}/g, 'Wilhelmina')).length, id).toBeLessThanOrEqual(LETTER_LINES);
    }
  });
});

describe('the ending in two steps', () => {
  it('the answer is written down first, the credits come later, and nobody is asked twice', () => {
    mine('zz_yes', [['decide', 'union']]);
    mine('zz_end', [['credits']]);
    const s = sim(MAPS, 'overworld', 'from_veil');
    s.g.save.spawn = 'start';
    s.g.setFlag('veil.stabilised');
    expect(unfinished(s.g)).toBe('veil_finale');
    s.g.save.spawn = 'from_veil';
    expect(unfinished(s.g)).toBe('veil_choice');
    s.g.run('zz_yes');
    s.step(3);
    expect(s.g.flag('ending.union')).toBe(true);
    expect(s.g.flag('ending_seen')).toBe(false);
    expect(s.g.ui.screen).toBe('none');
    expect(unfinished(s.g)).toBe('ending_last');
    s.g.run('zz_end');
    s.step(3);
    expect(s.g.flag('ending_seen')).toBe(true);
    expect(s.g.ui.screen).toBe('credits');
    expect(unfinished(s.g)).toBe('');
  });
});

describe('the dog and the open gateways', () => {
  const far = (g: Game, gate: { x: number; y: number }): number => Math.hypot(g.dog!.x + 6 - gate.x * TILE - 8, g.dog!.y + 4 - gate.y * TILE - 8);
  const all = (s: Sim, but: string[]): void => {
    for (const d of DUNGEONS) if (!but.includes(d.id)) { s.g.save.progress = collectRelic(defeatBoss(s.g.save.progress, d.id), d.id); s.g.setFlag(`restored.${d.id}`); s.g.setFlag(`seen.after_${d.id}`); }
    for (const n of [1, 2, 3, 4]) s.g.setFlag(`seen.story_tier_${n}`);
    s.g.setFlag('has_vest');
    s.g.setFlag('seen.flame_out');
  };
  it.each(DUNGEONS.map((d) => d.id))('%s: two tiles off, wherever the hero stands; and not once it is shut', (id) => {
    const s = sim(MAPS, 'overworld', `from_${id}`);
    const { g } = s;
    const tier = DUNGEONS.find((d) => d.id === id)!.tier;
    all(s, DUNGEONS.filter((d) => d.tier > tier || d.id === id).map((d) => d.id));
    if (id === 'd02') g.setFlag('restored.d01');
    g.setFlag('seen.first_door');
    g.cheats.invincible = true;
    const gate = world.entities.find((e) => e.id === `to_${id}`)!;
    // (With a foe about he watches that, on his feet.)
    g.actors = g.actors.filter((a) => a.team !== 'enemy');
    placeDog(g, g.dog!);
    expect(pull(g), 'the gateway is open').not.toBeNull();
    const from = world.entities.find((e) => e.id === `from_${id}`)!;
    for (const [x, y] of [[from.x, from.y], [from.x, from.y + 1], [from.x, from.y + 2], [from.x, from.y]] as const) {
      if (g.terrain(x, y) !== TERRAIN.floor && g.terrain(x, y) !== TERRAIN.shallow) continue;
      if (g.room !== g.roomAt(x * TILE + 8, y * TILE + 8)) continue;
      s.place(x, y);
      for (let i = 0; i < 240 && !g.script.active; i++) {
        s.step(1);
        expect(far(g, gate), `${x},${y} frame ${i}`).toBeGreaterThanOrEqual(2 * TILE - 2);
      }
    }
    if (!g.script.active) expect(g.dog!.sit, 'he sits').toBe(true);
    g.setFlag(`restored.${id}`);
    expect(pull(g)).toBeNull();
  });
  it('the light at the fishing spot, until they have been through it', () => {
    const s = sim(MAPS, 'overworld', 'from_veil');
    all(s, []);
    s.g.setFlag('has_wand');
    expect(pull(s.g)).not.toBeNull();
    s.g.setFlag('veil.arrived');
    expect(pull(s.g)).toBeNull();
  });
  it('a scene puts him where it likes, and afterwards he takes himself off', () => {
    const s = sim(MAPS, 'overworld', 'from_d01');
    s.g.setFlag('seen.first_door');
    const gate = world.entities.find((e) => e.id === 'to_d01')!;
    mine('zz_near', [['move', 'dog', '@from_d01:0:0', 0, 999], ['wait', 1]]);
    s.place(gate.x + 2, gate.y + 2);
    s.step(5);
    s.g.run('zz_near');
    s.step(30);
    expect(far(s.g, gate)).toBeLessThan(2 * TILE - 2);
    s.step(260);
    expect(far(s.g, gate)).toBeGreaterThanOrEqual(2 * TILE - 2);
  });
});

describe('while the hero sits by a fire', () => {
  const rested = (s: Sim, first: boolean): void => {
    if (first) s.g.setFlag('seen.first_door');
    dogRests(s.g);
    s.step(300);
  };
  it('the dog lies by the door of the house, once the first door is behind them, and gets up when he does', () => {
    const s = sim(MAPS, 'wb_home', 'door');
    s.g.setFlag('opening_done');
    s.place(3, 3);
    placeDog(s.g, s.g.dog!);
    rested(s, false);
    expect(s.g.dog!.bed).toBeNull();
    rested(s, true);
    const d = s.g.dog!, door = s.g.transitions[0]!;
    expect(d.act?.name).toBe('wait');
    expect(Math.hypot(d.x + 6 - door.x * TILE - 8, d.y + 4 - door.y * TILE - 8)).toBeLessThan(35);
    const at = [d.x, d.y];
    s.step(120);
    expect([d.x, d.y]).toEqual(at);
    s.step(60, { x: 1, y: 0 });
    s.step(30, { x: 0, y: 1 });
    expect(d.bed).toBeNull();
    expect(d.act?.name).not.toBe('wait');
  });
  it('out in the open he lies a little way off, with his face to where the road goes on', () => {
    const s = sim(plain(), 'overworld', 's');
    placeDog(s.g, s.g.dog!);
    s.place(5, 5);
    rested(s, true);
    const d = s.g.dog!;
    expect(d.act?.name).toBe('wait');
    expect(Math.hypot(d.x - s.g.p.x, d.y - s.g.p.y)).toBeGreaterThan(24);
    expect(d.facing).toBe('down');
  });
});

describe('the evening', () => {
  it('is over the world from the cove to the light, and nowhere else', () => {
    const s = sim(MAPS, 'overworld', 'start');
    expect(isEvening(s.g)).toBe(false);
    s.g.setFlag('seen.evening');
    expect(isEvening(s.g)).toBe(true);
    s.g.enterMap('wb_home', 'door');
    expect(isEvening(s.g)).toBe(false);
    s.g.enterMap('overworld', 'start');
    s.g.setFlag('veil.stabilised');
    expect(isEvening(s.g)).toBe(false);
  });
});

describe('things', () => {
  it('are never a signpost, never more than two lines, and never without a picture', () => {
    expect(() => thing('a', 'sign_post', 'Hello.')).toThrow(/signpost/);
    expect(() => thing('a', 'no_such_tile', 'Hello.')).toThrow(/no tile/);
    expect(() => thing('a', 'table', 'x'.repeat(95))).toThrow(/at most 94/);
    expect(() => thing('a', 'table', 'MMMM '.repeat(18))).toThrow(/lines/);
    expect(() => thing('a', 'table', 'Hello.', { script: 'dog_talk' })).toThrow(/either/);
  });
  it('stand on the map with their own picture, and are read', () => {
    const b = new MapBuilder('m', '', 12, 12);
    b.fill('ground', 0, 0, 11, 11, 'grass').ent('spawn', 5, 6, {}, 's');
    putThing(b, 5, 5, thing('bowl', 'table', "Mina. She doesn't like fish."));
    const s = sim(b.done(), 'm', 's');
    expect(b.get('objects', 5, 5)).toBe('table');
    expect(s.g.actor('bowl')!.sprite).toBe('');
    s.g.p.facing = 'up';
    s.press('interact');
    s.step(40);
    expect(s.g.script.dialog!.pages[0]!.join(' ')).toBe("Mina. She doesn't like fish.");
  });
  it('come and go with their condition: picture, body and scene', () => {
    mine('zz_look', [['set', 'zz_seen']]);
    const b = new MapBuilder('m', '', 12, 12);
    b.fill('ground', 0, 0, 11, 11, 'grass').ent('spawn', 5, 6, {}, 's');
    putThing(b, 5, 5, thing('desk', 'table', '', { script: 'zz_look', cond: 'zz_there' }));
    const s = sim(b.done(), 'm', 's');
    expect(b.get('objects', 5, 5)).toBeNull();
    s.step(2);
    s.g.p.facing = 'up';
    s.press('interact');
    expect(s.g.flag('zz_seen')).toBe(false);
    expect(s.g.terrain(5, 5)).toBe(TERRAIN.floor);
    s.g.setFlag('zz_there');
    s.step(2);
    expect(s.g.terrain(5, 5)).toBe(TERRAIN.solid);
    const pic = s.g.actor('desk_00')!;
    expect([pic.off, pic.sprite, pic.props.tile]).toEqual([false, 'tile', 'table']);
    s.press('interact');
    s.step(2);
    expect(s.g.flag('zz_seen')).toBe(true);
  });
  it('a picture of several cells: its body is what stands in the way, the rest hangs in front or lies about', () => {
    const laid: string[] = [];
    const on: Ground = { tile: (l, x, y, t) => laid.push(`${l} ${x},${y} ${t}`), ent: (t, x, y, p, id, w, h) => laid.push(`${t} ${id} ${x},${y} ${w}x${h}${p.flat ? ' flat' : ''}${p.over ? ' over' : ''}`) };
    const pic = { ...thing('p', 'table', 'A long table.'), cells: [
      { x: 0, y: 0, tile: 'a', layer: 'foreground' as const, solid: false }, { x: 0, y: 1, tile: 'b', layer: 'objects' as const, solid: true }, { x: 1, y: 1, tile: 'c', layer: 'objects' as const, solid: true }], by: 1, w: 2 };
    layThing(on, 3, 3, pic);
    expect(laid).toEqual(['foreground 3,3 a', 'objects 3,4 b', 'objects 4,4 c', 'sign p 3,4 2x1']);
    laid.length = 0;
    layThing(on, 3, 3, { ...pic, cond: 'x' });
    expect(laid).toEqual(['mark p_00 3,3 1x1 over', 'mark p_01 3,4 1x1', 'mark p_11 4,4 1x1', 'patch p_body_01 3,4 2x1', 'sign p 3,4 2x1']);
  });
  it('lie under everybody when a scene puts down what lies on the ground, unless it says otherwise', () => {
    const s = sim(plain(), 'overworld', 's');
    s.g.run([['prop', 'hat', 'prop:oswin_hat', 3, 3], ['prop', 'cake', 'prop:gray_cake:1', 4, 3], ['prop', 'held', 'prop:gray_cake', 5, 3, 'over'], ['prop', 'pail', 'prop:bucket', 6, 3], ['prop', 'low', 'prop:bucket', 7, 3, 'floor'], ['wait', 1]]);
    s.step(1);
    expect(['hat', 'cake', 'held', 'pail', 'low'].map((id) => s.g.actor(id)!.layer)).toEqual(['floor', 'floor', 'over', 'over', 'floor']);
  });
  it('of the drawn ones can all be laid down, into walls as well', () => {
    for (const id of [...PLACE_PICS.map((p) => p[0]), ...MAIN_THINGS.map((p) => p[0])]) {
      const b = new MapBuilder('zz', '', 12, 12, 'dungeon');
      putThing(b, 2, 2, thing(id, id));
      const n = [...b.map.layers.objects, ...b.map.layers.foreground].filter(Boolean).length;
      expect(n, id).toBe(PLACE_PICS.some((p) => p[0] === id) ? placePic(id).cells.length : MAIN_THINGS.find((p) => p[0] === id)![1] * MAIN_THINGS.find((p) => p[0] === id)![2]);
    }
  });
  it('go into the legend of a dungeon room and of a house', () => {
    const t = thing('tag', 'table', 'Bruno. Still up.');
    const f = buildFloor({ id: 'd03_x', name: '', dungeon: 'd03', theme: 'd03', grid: [1, 1], rooms: [{ at: [0, 0], entry: { side: 's', map: 'overworld', spawn: 'x' }, legend: { Q: ['thing', t] }, rows: ['........', '...Q....', '........', '........', '........', '........', '........'] }] });
    expect(f.get('objects', 4, 2)).toBe('table');
    expect(f.map.entities.find((e) => e.id === 'tag')).toMatchObject({ type: 'sign', x: 4, y: 2, props: { bare: true } });
    const h = paint({ id: 'x', name: '', floor: 'wood_floor', floor2: 'wood_floor', wall: 'house_wall', music: 'town', exitTile: 'stairs', rows: ['######', '#.Q..#', '#....#', '##D###'], legend: { Q: { thing: t } } });
    expect(h.entities.find((e) => e.id === 'tag')).toMatchObject({ type: 'sign', x: 2, y: 1 });
  });
});
