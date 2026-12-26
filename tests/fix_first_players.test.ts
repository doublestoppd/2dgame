// What people who had never seen the game ran into, kept from coming back:
// where a defeat puts them, walls that were doors, blows into deep water,
// coils that seemed to do nothing, and the way to the lake.

import { describe, expect, it } from 'vitest';
import { PLAYER, TILE, VIEW_H, VIEW_W } from '../src/core/config';
import { TERRAIN } from '../src/core/mapFormat';
import { Game } from '../src/game/game';
import { goalSpot } from '../src/game/goals';
import { doorLamps, lookOf } from '../src/game/looks';
import { FOE_ID } from '../src/game/opening';
import { currentTip, usedThing } from '../src/game/tips';
import { deckButtons } from '../src/platform/touchLayout';
import { drive, openMap, shippedMaps, sim, walkTo, type Sim } from './helpers';
import { playOpening } from './opening_play';

const MAPS = shippedMaps();
function fresh(): Sim {
  const g = new Game(MAPS, { startMap: 'overworld', startSpawn: 'start' });
  const s = drive(g);
  g.newGame('Finn', 'Biscuit');
  g.ui.open('none');
  g.mode = 'play';
  return s;
}
const dist = (g: Game, x: number, y: number): number => Math.hypot(g.p.x / TILE - x, g.p.y / TILE - y);

describe('where he comes back to', () => {
  it('is the last dungeon door or waystone he was near, after a defeat and on Continue', () => {
    const s = sim(MAPS, 'overworld', 'start');
    const g = s.g;
    for (const id of ['from_d01', 'at_leafhollow', 'at_stillwater', 'from_d02']) {
      const e = g.map.entities.find((o) => o.id === id)!;
      s.place(e.x, e.y + 1);
      g.script.abort(g);
      s.step(2);
      expect(g.save.spawn).toBe(id);
      s.place(e.x + 30, e.y + 30);
      const again = new Game(MAPS, { startMap: 'overworld', startSpawn: 'start', playtest: true });
      expect(again.loadGame(JSON.parse(JSON.stringify(g.snapshot())))).toBe(true);
      expect(dist(again, e.x, e.y)).toBeLessThan(2);
    }
    g.respawn();
    expect(g.save.spawn).toBe('from_d02');
  });
  it('is never a waystone on another screen: there may be a gate in between', () => {
    const s = sim(MAPS, 'overworld', 'from_d01');
    const g = s.g;
    s.step(2);
    expect(g.save.spawn).toBe('from_d01');
    for (const w of g.map.entities.filter((e) => e.type === 'waystone')) {
      const right = (Math.floor(w.x / 10) + 1) * 10;
      s.place(right, w.y);
      g.script.abort(g);
      // (Nothing is looked at while the picture slides over: let it come to rest first.)
      g.cheats.invincible = true;
      for (let i = 0; i < 120 && (i < 5 || g.slide); i++) s.step(1);
      expect(g.slide, w.id).toBeNull();
      expect(g.roomAt(g.p.x, g.p.y)?.id, w.id).not.toBe(g.actor(w.id)!.room);
      g.save.spawn = 'start';
      s.step(5);
      expect(g.save.spawn, w.id).not.toBe(`at_${w.id}`);
    }
  });
  it('a waystone also mends him', () => {
    const { g } = sim(MAPS, 'overworld', 'at_leafhollow');
    g.save.hp = 1;
    const stone = g.actor('leafhollow')!;
    g.p.facing = 'up';
    g.p.x = stone.x + 3;
    g.p.y = stone.y + stone.h + 1;
    expect(g.facingActor()).toBe(stone);
    g.setFlag('ws.leafhollow');
    g.p.hold = false;
    const s = drive(g);
    s.press('interact');
    expect(g.save.hp).toBe(6);
  });
});

describe('a door between two rooms', () => {
  it('can be seen and tried from both of them, on every map', () => {
    let doors = 0;
    for (const [id, map] of MAPS) {
      if (!map.entities.some((e) => e.type === 'room')) continue;
      const g = sim(MAPS, id, map.entities.find((e) => e.type === 'spawn')!.id).g;
      for (const a of g.actors) {
        if ((a.type !== 'door' && a.type !== 'obstacle') || !a.ent || a.w > TILE || a.h > TILE) continue;
        const r = g.rooms.find((o) => o.id === a.room);
        if (!r) continue;
        const tx = a.x / TILE;
        const ty = a.y / TILE;
        const outs = ([[tx - 1, ty, a.x === r.x], [tx + 1, ty, a.x + TILE === r.x + r.w], [tx, ty - 1, a.y === r.y], [tx, ty + 1, a.y + TILE === r.y + r.h]] as const).filter((o) => o[2]);
        if (outs.length !== 1) continue;
        const [x, y] = outs[0]!;
        const next = g.roomAt(x * TILE + 8, y * TILE + 8);
        if (!next || next === r || map.collision[y * map.width + x] !== TERRAIN.floor) continue;
        const there = g.actors.filter((o) => o !== a && !o.remove && o.x === x * TILE && o.y === y * TILE && o.type !== 'patch');
        expect(there.length, `${id} ${a.id}`).toBeGreaterThan(0);
        doors++;
      }
    }
    expect(doors).toBeGreaterThan(80);
  });
  it('answers from the far side, opens there with its key, and is one door', () => {
    const { g } = sim(MAPS, 'd01_f1', 'entrance');
    const back = g.actors.find((a) => a.twin?.type === 'door' && a.twin.props.lock === 'key')!;
    const door = back.twin!;
    expect(back.solid).toBe(true);
    // From the middle of the room to the doorway.
    const r = g.rooms.find((o) => o.id === back.room)!;
    const dx = Math.sign(back.x + 8 - (r.x + r.w / 2)) * Number(back.x === r.x || back.x + TILE === r.x + r.w);
    const dy = dx !== 0 ? 0 : Math.sign(back.y + 8 - (r.y + r.h / 2));
    g.p.x = back.x + 3 - dx * 14;
    g.p.y = back.y + 5 - dy * 13;
    g.p.facing = dx < 0 ? 'left' : dx > 0 ? 'right' : dy < 0 ? 'up' : 'down';
    expect(g.facingActor()).toBe(back);
    const s = drive(g);
    s.step(30);
    s.press('interact');
    expect(g.script.dialog!.pages.flat().join(' ')).toMatch(/locked/);
    s.skipText();
    g.save.keys.d01 = 1;
    s.press('interact');
    s.step(3);
    expect(door.solid).toBe(false);
    expect(back.solid).toBe(false);
    expect(g.save.keys.d01).toBe(0);
  });
});

describe('blows and currents', () => {
  it('no blow knocks him off the bank into deep water', () => {
    const m = openMap();
    for (let y = 0; y < 8; y++) for (let x = 0; x < 20; x++) m.collision[y * 20 + x] = TERRAIN.deep;
    const s = sim(m);
    s.place(10, 8);
    s.g.p.grace = s.g.p.inv = 0;
    s.g.hurt(1, s.g.p.x + 5, s.g.p.y + 40);
    s.step(40);
    expect(s.g.p.swim).toBe(false);
    expect(s.g.save.hp).toBe(5);
  });
  it('a current throws him back with a splash instead of being a wall', () => {
    const m = openMap();
    for (let x = 0; x < 20; x++) m.collision[8 * 20 + x] = TERRAIN.current;
    const s = sim(m);
    s.place(10, 9);
    s.step(12, { x: 0, y: -1 });
    expect(s.g.fx.some((f) => f.kind === 'splash')).toBe(true);
    expect(s.g.save.hp).toBe(6);
    expect(s.g.terrainAtPx(s.g.p.x + 5, s.g.p.y + 4)).toBe(TERRAIN.floor);
  });
});

describe('a door that waits for power', () => {
  it('catches and dies when the lightning hits the door itself', () => {
    const m = openMap();
    m.entities.push(
      { id: 'coil', type: 'conduit', x: 4, y: 12, w: 1, h: 1, props: { flag: 'on' } },
      { id: 'gate', type: 'door', x: 10, y: 6, w: 1, h: 1, props: { lock: 'cond', cond: 'on' } },
    );
    const s = sim(m);
    s.g.save.progress.spells.push('lightning');
    s.g.save.spell = 'lightning';
    s.place(10, 9);
    s.step(1, { x: 0, y: -0.01 });
    s.press('spell');
    const gate = s.g.actor('gate')!;
    const seen = new Set<number>();
    for (let i = 0; i < 20; i++) {
      seen.add(lookOf(gate, s.g)!.frame);
      s.step(1);
    }
    expect(seen.has(2)).toBe(true);
    s.step(20);
    expect(lookOf(gate, s.g)!.frame).toBe(0);
    expect(gate.solid).toBe(true);
    expect(s.g.flag('on')).toBe(false);
  });
  it('has a lamp for each thing it needs, and shows when one more is done', () => {
    const { g } = sim(MAPS, 'd05_f2', MAPS.get('d05_f2')!.entities.find((e) => e.type === 'spawn')!.id);
    const s = drive(g);
    const door = [...g.actors].find((a) => a.type === 'door' && String(a.props.cond) === 'd05.bus_w,d05.bus_s')!;
    expect(doorLamps(door, g)).toEqual([false, false]);
    g.setFlag('d05.bus_w');
    s.step(1);
    expect(doorLamps(door, g)).toEqual([true, false]);
    expect(g.cues.glow !== null || g.cues.glance !== null).toBe(true);
    expect(door.solid).toBe(true);
  });
});

describe('the way to the lake', () => {
  it('the dog runs ahead, stays in the picture, and ends at the fishing spot', () => {
    const s = fresh();
    playOpening(s, 'lake');
    const g = s.g;
    const spot = g.map.entities.find((e) => e.id === 'intro_fish')!;
    const end = { x: (spot.x + 1) * TILE, y: spot.y * TILE };
    let out = 0;
    let ahead = 0;
    const look = (): void => {
      const d = g.dog!;
      if (d.x < g.cam.x - 8 || d.x > g.cam.x + VIEW_W || d.y < g.cam.y - 8 || d.y > g.cam.y + VIEW_H) out++;
      if (Math.hypot(d.x - end.x, d.y - end.y) < Math.hypot(g.p.x - end.x, g.p.y - end.y)) ahead++;
    };
    // Over the bridge.
    expect(walkTo(s, [89, 86], { maxFrames: 4000, tick: look })).toBe(true);
    expect(walkTo(s, [spot.x, spot.y], { maxFrames: 4000, tick: look })).toBe(true);
    s.step(90);
    expect(out).toBe(0);
    expect(ahead).toBeGreaterThan(100);
    expect(Math.hypot(g.dog!.x - end.x, g.dog!.y - end.y)).toBeLessThan(20);
    expect(goalSpot(g)?.id).toBe('fishing_breach');
  });
  it('walking up to the water stops at the edge, with the fishing spot in reach', () => {
    const s = fresh();
    playOpening(s, 'lake');
    s.g.script.abort(s.g);
    const spot = s.g.map.entities.find((e) => e.id === 'intro_fish')!;
    s.place(spot.x, spot.y + 2);
    s.step(120, { x: 0, y: -1 });
    expect(s.g.script.active).toBe(false);
    expect(s.g.p.swim).toBe(false);
    expect(s.g.facingActor()?.type).toBe('fishing');
    expect(currentTip(s.g)?.id).toBe('fish');
  });
});

describe('the first fight', () => {
  it('starts on the grass facing the light, also when it is tried again', () => {
    const s = fresh();
    playOpening(s, 'fight');
    const light = s.g.map.entities.find((e) => e.id === 'to_veil')!;
    const at = (): number[] => [Math.floor((s.g.p.x + PLAYER.hitboxW / 2) / TILE), Math.floor((s.g.p.y + PLAYER.hitboxH / 2) / TILE)];
    expect(at()).toEqual([light.x - 4, light.y]);
    s.g.respawn();
    expect(at()).toEqual([light.x - 4, light.y]);
    expect(s.g.p.facing).toBe('right');
  });
  it('keeps the second creature in the picture', () => {
    const s = fresh();
    playOpening(s, 'fight');
    const g = s.g;
    g.first = { foe: 0, wait: 0, idle: 0 };
    s.step(120);
    const foe = g.actor(FOE_ID)!;
    expect(foe.props.kind).toBe('breach_drifter');
    for (let i = 0; i < 300; i++) {
      g.save.hp = 6;
      s.step(1);
      expect(foe.y).toBeGreaterThan(g.cam.y);
    }
  });
});

describe('prompts and buttons', () => {
  it('each kind of thing gets its word once, not only the first', () => {
    const s = fresh();
    playOpening(s);
    const g = s.g;
    g.setFlag('tip.move');
    g.setFlag('tip.talk');
    for (const type of ['sign', 'chest', 'waystone']) {
      const a = g.spawn(type, g.p.x - 3 - 14, g.p.y - 4, { text: 'x', item: 'crowns:1', name: 'x' });
      g.p.facing = 'left';
      expect(currentTip(g)?.id, type).toBe('talk');
      usedThing(g, type);
      expect(currentTip(g), type).toBeNull();
      a.remove = true;
      g.actors = g.actors.filter((o) => !o.remove);
    }
  });
  it('the button under the thumb says what it does while a name is typed', () => {
    const view = { mode: 'menu', script: false, dialog: false, choice: false, cancel: false, screen: 'name', hasWand: false, spell: null, facing: '', swimming: false } as const;
    expect(deckButtons(view as never)[0]!.caption).toBe('PICK');
  });
});
