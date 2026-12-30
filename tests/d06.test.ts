// Hollow Crypt (d06): loads, every room can be entered, and the critical path
// works with the real mechanics (chests, keys, spells, hidden ways, bosses).

import { dropEcho } from '../src/game/echo';
import { describe, expect, it } from 'vitest';
import { TILE } from '../src/core/config';
import type { GameMap } from '../src/core/mapFormat';
import { collectRelic, defeatBoss, hasSpell, isDungeonComplete } from '../src/core/progression';
import '../src/game/bosses/d06_faceless_keeper';
import '../src/game/bosses/d06_the_unseen';
import type { Actor, Hit } from '../src/game/types';
import { shippedMaps, sim, takeTablet, type Sim } from './helpers';

const maps = shippedMaps();
const F1 = 'd06_f1';
const F2 = 'd06_f2';
/** Map tile of interior cell (ix, iy) of the room at grid cell (cx, cy). */
const at = (cx: number, cy: number, ix: number, iy: number): [number, number] => [cx * 10 + 1 + ix, cy * 9 + 1 + iy];
const melee = (dmg: number): Hit => ({ dmg, kx: 0, ky: 0, spell: null, kind: 'melee' });
type Dir = 'up' | 'down' | 'left' | 'right';
const VEC = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };

class Run {
  minKeys = 0;
  constructor(public s: Sim) {}
  get g() {
    return this.s.g;
  }
  keys(): number {
    const k = this.g.save.keys.d06 ?? 0;
    this.minKeys = Math.min(this.minKeys, k);
    return k;
  }
  actor(id: string): Actor {
    const a = this.g.actor(id);
    if (!a) throw new Error(`no actor ${id}`);
    return a;
  }
  /** Teleport, let the camera settle, top up health (this is not a combat test). */
  go(pos: [number, number], facing: Dir = 'down', quiet = true): void {
    this.s.place(pos[0], pos[1]);
    this.s.step(30);
    if (quiet) for (const a of this.g.actors) if (a.type === 'enemy' && a.room === this.g.room?.id) a.dead = true;
    this.g.shots = [];
    this.g.save.hp = 6;
    this.g.p.inv = 0;
    this.g.p.kx = this.g.p.ky = 0;
    this.s.place(pos[0], pos[1]);
    this.g.p.facing = facing;
    this.s.step(1);
  }
  use(): void {
    this.s.press('interact');
    this.s.skipText();
    this.s.step(2);
    this.keys();
  }
  cast(spell: string): void {
    this.g.save.spell = spell;
    this.g.p.cd[spell] = 0;
    this.s.press('spell');
  }
  walk(dir: Dir, tiles: number): void {
    this.s.step(Math.round((tiles * TILE * 60) / 64), VEC[dir]);
  }
  tile(): [number, number] {
    return [Math.floor((this.g.p.x + 5) / TILE), Math.floor((this.g.p.y + 4) / TILE)];
  }
}

function start(map: string, spawn: string): Run {
  const r = new Run(sim(maps, map, spawn));
  for (const sp of ['flame', 'frost', 'telekinesis', 'gale']) r.g.grant(`spell:${sp}`);
  return r;
}

describe('Hollow Crypt (d06)', () => {
  it('loads both floors and every room can be entered', () => {
    let rooms = 0;
    for (const id of [F1, F2]) {
      const map = maps.get(id) as GameMap;
      expect(map, id).toBeDefined();
      expect(map.properties.dungeon).toBe('d06');
      const s = sim(maps, id, id === F1 ? 'entrance' : 'f2_up');
      for (const room of map.entities.filter((e) => e.type === 'room')) {
        rooms++;
        expect(String(room.props.name)).not.toBe('');
        // First plain floor cell of the room that holds nothing.
        let spot: [number, number] | null = null;
        for (let y = room.y + 1; y < room.y + room.h - 1 && !spot; y++) {
          for (let x = room.x + 1; x < room.x + room.w - 1 && !spot; x++) {
            const free = map.collision[y * map.width + x] === 0 && !map.entities.some((e) => e.type !== 'room' && x >= e.x && x < e.x + e.w && y >= e.y && y < e.y + e.h);
            if (free) spot = [x, y];
          }
        }
        expect(spot, room.id).not.toBeNull();
        s.g.save.hp = 6;
        s.place(spot![0], spot![1]);
        s.step(60);
        expect(s.g.room?.id).toBe(room.id);
      }
    }
    expect(rooms).toBeGreaterThanOrEqual(16);
    expect(rooms).toBeLessThanOrEqual(22);
  });

  it('has as many key doors as keys, and the required items', () => {
    const ents = [F1, F2].flatMap((id) => maps.get(id)!.entities);
    const doors = ents.filter((e) => e.type === 'door' && e.props.lock === 'key').length;
    const keys = ents.filter((e) => (e.type === 'chest' || e.type === 'pickup') && e.props.item === 'key').length;
    expect(doors).toBe(5);
    expect(keys).toBe(doors);
    const items = ents.filter((e) => e.type === 'chest').map((e) => String(e.props.item));
    for (const need of ['map', 'compass', 'bosskey', 'fragment', 'ring:shadows']) expect(items).toContain(need);
    expect(ents.filter((e) => e.type === 'tablet').map((e) => e.props.spell)).toEqual(['revelation']);
    expect(items.some((i) => i.startsWith('spell:'))).toBe(false);
    for (const e of ents.filter((o) => o.type === 'chest' && ['key', 'map', 'compass', 'bosskey'].includes(String(o.props.item)))) {
      expect(e.props.hidden, e.id).not.toBe(true);
    }
    expect(ents.filter((e) => e.type === 'door' && e.props.lock === 'boss').length).toBe(1);
    expect(ents.filter((e) => e.type === 'rest').length).toBe(1);
    expect(ents.filter((e) => e.type === 'sign').length).toBeGreaterThanOrEqual(3);
    expect(ents.some((e) => e.type === 'relic' && e.props.dungeon === 'd06')).toBe(true);
    // Never the sibling spell or a later one.
    for (const e of ents) for (const v of Object.values(e.props)) expect(String(v)).not.toMatch(/lightning|blink|rift|echo/);
  });

  it('critical path: keys, miniboss, Revelation, hidden ways, boss, relic', () => {
    const r = start(F1, 'entrance');
    const g = r.g;
    expect(g.save.spawn).toBe('entrance');

    // --- K1: Outer Graves.
    r.go(at(0, 2, 1, 6), 'left');
    r.use();
    expect(r.keys()).toBe(1);
    r.use();
    expect(r.keys()).toBe(1);

    // --- Ossuary: two blocks on two plates open the niche (map + K3).
    r.go(at(2, 2, 3, 3));
    expect(r.actor('r2_2_door_e').solid).toBe(true);
    const blocks = g.actors.filter((a) => a.type === 'block' && a.room === 'r2_2');
    expect(blocks.length).toBe(2);
    const plates = [at(2, 2, 6, 1), at(2, 2, 1, 5)];
    blocks.forEach((b, i) => {
      b.x = plates[i]![0] * TILE;
      b.y = plates[i]![1] * TILE;
    });
    r.s.step(3);
    expect(g.flag('t.oss1') && g.flag('t.oss2')).toBe(true);
    // (The door waits for the light to run to it from the plate.)
    r.s.step(45);
    expect(r.actor('r2_2_door_e').solid).toBe(false);
    r.go(at(3, 2, 2, 3), 'up');
    r.use();
    expect(g.flags.has('dmap.d06')).toBe(true);
    r.go(at(3, 2, 5, 3), 'up');
    r.use();
    expect(r.keys()).toBe(2);

    // --- K2: Bone Mill, Frost stops each blade.
    r.go(at(2, 1, 6, 3), 'down');
    expect(r.actor('mill_blade1').d.on).toBe(true);
    r.cast('frost');
    r.s.step(20);
    expect(r.actor('mill_blade1').frozen).toBeGreaterThan(0);
    r.walk('down', 2);
    expect(r.tile()).toEqual(at(2, 1, 6, 5));
    expect(g.save.hp).toBe(6);
    g.p.facing = 'left';
    r.cast('frost');
    r.s.step(30);
    expect(r.actor('mill_blade2').frozen).toBeGreaterThan(0);
    r.walk('left', 5);
    expect(r.tile()).toEqual(at(2, 1, 1, 5));
    expect(g.save.hp).toBe(6);
    r.use();
    expect(r.keys()).toBe(3);

    // --- D1: Hall of Names -> Embalmers' Hall (Flame lights three torches) -> Sealed Vault.
    r.go(at(1, 1, 0, 3), 'left');
    r.use();
    expect(r.keys()).toBe(2);
    expect(r.actor('r1_1_door_w').solid).toBe(false);
    expect(r.actor('r0_1_door_n').solid).toBe(true);
    for (const [pos, dir] of [[at(0, 1, 0, 1), 'up'], [at(0, 1, 7, 1), 'up'], [at(0, 1, 3, 5), 'down']] as const) {
      r.go(pos, dir);
      r.cast('flame');
      r.s.step(5);
    }
    expect(g.flag('t.torch_r0_1')).toBe(true);
    expect(r.actor('r0_1_door_n').solid).toBe(false);
    r.go(at(0, 0, 5, 1), 'up');
    r.use();
    expect(g.flags.has('compass.d06')).toBe(true);
    expect(r.actor('vault_false').solid).toBe(true);

    // --- D2: Fog Gallery (Gale clears the mist), D3: Keeper's Chamber.
    r.go(at(1, 1, 4, 0), 'up');
    r.use();
    expect(r.keys()).toBe(1);
    r.go(at(1, 0, 3, 5), 'up');
    const fog = g.actors.filter((a) => a.type === 'obstacle' && a.room === 'r1_0');
    expect(fog.length).toBe(2);
    r.cast('gale');
    r.s.step(3);
    expect(g.actors.filter((a) => a.type === 'obstacle' && a.room === 'r1_0' && a.solid).length).toBeLessThan(2);
    r.go(at(1, 0, 7, 3), 'right');
    r.use();
    expect(r.keys()).toBe(0);
    expect(r.actor('r1_0_door_e').solid).toBe(false);

    // --- Miniboss: Faceless Keeper. Cannot be hurt while faded out.
    r.go(at(2, 0, 1, 3), 'right', false);
    const keeper = r.actor('keeper');
    r.s.step(60);
    expect(g.boss).toBe(keeper);
    expect(r.actor('r2_0_door_e').solid).toBe(true);
    let sawGone = false;
    for (let i = 0; i < 6000 && !keeper.dead; i++) {
      r.s.step(1);
      g.save.hp = 6;
      if (keeper.d.gone === true) {
        const hp = keeper.hp;
        g.hitActor(keeper, melee(4));
        expect(keeper.hp).toBe(hp);
        sawGone = true;
      } else if (i % 150 === 0) g.hitActor(keeper, melee(4));
    }
    expect(keeper.dead).toBe(true);
    expect(sawGone).toBe(true);
    expect(g.flags.has('d06.keeper')).toBe(true);
    r.s.skipText();
    r.s.step(5);
    expect(g.save.crowns).toBe(40);
    expect(r.actor('r2_0_door_e').solid).toBe(false);

    // --- The tablet, then the Seeing Shrine: the first hidden walkway.
    expect(hasSpell(g.save.progress, 'revelation')).toBe(false);
    takeTablet(r.s, 'revelation');
    expect(hasSpell(g.save.progress, 'revelation')).toBe(true);
    r.go(at(3, 0, 4, 3), 'down');
    const plank = at(3, 0, 4, 4);
    expect(g.terrain(plank[0], plank[1])).toBe(4);
    r.cast('revelation');
    r.s.step(2);
    expect(g.terrain(plank[0], plank[1])).toBe(0);
    r.walk('down', 3);
    expect(r.tile()).toEqual(at(3, 0, 4, 6));
    expect(g.save.hp).toBe(6);
    // Falling from a faded walkway is free and returns to safe ground.
    g.revealT = 0.01;
    r.s.step(2);
    r.s.place(plank[0], plank[1]);
    r.s.step(80);
    expect(g.save.hp).toBe(6);
    expect(r.tile()).toEqual(at(3, 0, 4, 6));

    // --- Optional: the false wall in the Sealed Vault hides a heart fragment.
    r.go(at(0, 0, 4, 1), 'left');
    r.cast('revelation');
    r.s.step(3);
    expect(g.flags.has('gone.d06_f1.vault_false')).toBe(true);
    r.go(at(0, 0, 2, 1), 'left');
    r.use();
    expect(g.save.fragments).toBe(1);

    // --- Whispering Descent: permanent shortcut, then the stairs.
    r.go(at(3, 1, 1, 3), 'up');
    expect(r.actor('r2_1_door_e').solid).toBe(true);
    r.s.press('melee');
    r.s.step(3);
    expect(g.flags.has('d06.mill_gate')).toBe(true);
    expect(r.actor('r2_1_door_e').solid).toBe(false);
    r.go(at(3, 1, 4, 5), 'right');
    r.walk('right', 1);
    r.s.step(40);
    expect(g.map.id).toBe(F2);
    expect(g.save.spawn).toBe('f2_up');

    // --- Veiled Bridge: east bank -> middle stone (K4) -> west bank, one cast each.
    r.go(at(1, 0, 14, 5), 'left');
    r.cast('revelation');
    r.walk('left', 3);
    r.walk('up', 2);
    r.walk('left', 1);
    expect(r.tile()).toEqual(at(1, 0, 10, 3));
    expect(g.revealT).toBeGreaterThan(0);
    expect(g.save.hp).toBe(6);
    g.p.facing = 'up';
    r.use();
    expect(r.keys()).toBe(1);
    r.go(at(1, 0, 8, 2), 'up');
    r.cast('revelation');
    r.walk('up', 1);
    r.walk('left', 6);
    expect(r.tile()).toEqual(at(1, 0, 2, 1));
    expect(g.revealT).toBeGreaterThan(0);
    expect(g.save.hp).toBe(6);

    // --- Soul Laboratory: the false wall (ring), and the notebook on the chair.
    g.revealT = 0.01;
    r.s.step(2);
    r.go(at(0, 0, 1, 5), 'up');
    expect(r.actor('lab_false').solid).toBe(true);
    // (He cannot leave without a look at the chair: the door sends him back to it.)
    expect(g.flag('seen.lab')).toBe(false);
    r.go(at(0, 0, 4, 6), 'down');
    r.walk('down', 1);
    r.s.step(5);
    expect(g.script.active).toBe(true);
    r.s.skipText();
    expect(g.flag('seen.lab')).toBe(true);
    expect(r.tile()).toEqual(at(0, 0, 2, 2));
    r.go(at(0, 0, 3, 1), 'right');
    r.cast('revelation');
    r.s.step(3);
    expect(g.script.active).toBe(false);
    expect(g.flags.has('gone.d06_f2.lab_false')).toBe(true);
    r.go(at(0, 0, 5, 1), 'right');
    r.use();
    expect(g.save.rings).toContain('shadows');

    // --- Phantom Ward: wraiths bar the shutter and can only be hurt while revealed (K5).
    g.revealT = 0.01;
    r.go(at(0, 1, 4, 1), 'down', false);
    r.s.step(45);
    g.save.hp = 6;
    expect(r.actor('r0_1_door_e').solid).toBe(true);
    const wraiths = g.actors.filter((a) => a.type === 'enemy' && a.room === 'r0_1');
    expect(wraiths.length).toBe(3);
    for (const w of wraiths) {
      g.hitActor(w, melee(9));
      expect(w.hp).toBe(w.maxHp);
    }
    r.cast('revelation');
    for (const w of wraiths) {
      for (let i = 0; i < 10 && !w.dead; i++) {
        g.hitActor(w, melee(4));
        r.s.step(18);
      }
      expect(w.dead).toBe(true);
    }
    r.s.step(5);
    expect(r.actor('r0_1_door_e').solid).toBe(false);
    r.go(at(0, 1, 1, 6), 'left');
    r.use();
    expect(r.keys()).toBe(2);

    // --- Hall of False Faces: a false wall, then D4 and D5.
    r.go(at(1, 1, 1, 1), 'right');
    g.revealT = 0.01;
    r.s.step(2);
    expect(r.actor('hall_false').solid).toBe(true);
    r.cast('revelation');
    r.s.step(3);
    expect(g.flags.has('gone.d06_f2.hall_false')).toBe(true);
    r.go(at(1, 1, 7, 3), 'right');
    r.use();
    expect(r.keys()).toBe(1);
    expect(r.actor('r1_1_door_e').solid).toBe(false);

    // --- Mist Reliquary: Gale (fog) + Revelation (plank) + Flame (torches) -> gateway key.
    r.go(at(2, 1, 1, 3), 'right');
    g.revealT = 0.01;
    r.s.step(2);
    expect(r.actor('bosskey_chest').off).toBe(true);
    r.cast('gale');
    r.s.step(3);
    expect(g.actor('reliq_fog')).toBeUndefined();
    r.go(at(2, 1, 6, 3), 'down');
    const plank2 = at(2, 1, 6, 4);
    expect(g.terrain(plank2[0], plank2[1])).toBe(4);
    r.cast('revelation');
    r.walk('down', 2);
    expect(r.tile()).toEqual(at(2, 1, 6, 5));
    expect(g.save.hp).toBe(6);
    r.cast('flame');
    r.s.step(3);
    r.go(at(2, 1, 3, 5), 'down');
    r.cast('flame');
    r.s.step(3);
    expect(g.flag('t.torch_r2_1')).toBe(true);
    expect(r.actor('bosskey_chest').off).toBe(false);
    r.go(at(2, 1, 5, 5), 'down');
    r.use();
    expect(g.flags.has('bosskey.d06')).toBe(true);
    r.go(at(2, 1, 7, 1), 'up');
    r.s.press('melee');
    r.s.step(3);
    expect(g.flags.has('d06.reliq_gate')).toBe(true);
    expect(r.actor('r1_0_door_s1').solid).toBe(false);

    // --- D5 -> Vigil (rest) -> the boss door.
    r.go(at(1, 1, 4, 6), 'down');
    r.use();
    expect(r.keys()).toBe(0);
    expect(r.actor('r1_1_door_s').solid).toBe(false);
    r.go(at(1, 2, 2, 3), 'up');
    g.save.hp = 2;
    r.use();
    expect(g.save.hp).toBe(6);
    r.go(at(1, 2, 7, 3), 'right');
    r.use();
    expect(r.actor('r1_2_door_e').solid).toBe(false);

    // --- The Unseen: immune until a fresh Revelation, then hurt only while seen.
    g.revealT = 0.01;
    r.go(at(2, 2, 1, 3), 'right', false);
    const boss = r.actor('unseen');
    r.s.step(120);
    expect(g.boss).toBe(boss);
    expect(g.actors.filter((a) => a.props.kind === 'd06_false_copy' && !a.dead).length).toBe(3);
    for (const h of [melee(10), { dmg: 3, kx: 0, ky: 0, spell: null, kind: 'ranged' }, { dmg: 5, kx: 0, ky: 0, spell: 'flame', kind: 'spell' }, { dmg: 5, kx: 0, ky: 0, spell: 'gale', kind: 'spell' }] as Hit[]) {
      g.hitActor(boss, h);
      r.s.step(20);
      expect(boss.hp).toBe(boss.maxHp);
    }
    let casts = 0;
    for (let guard = 0; guard < 40 && !boss.dead; guard++) {
      g.save.hp = 6;
      r.cast('revelation');
      casts++;
      r.s.step(2);
      expect(Number(boss.d.open)).toBeGreaterThan(g.time);
      expect(g.actors.filter((a) => a.props.kind === 'd06_false_copy' && !a.dead).length).toBe(0);
      while (!boss.dead && Number(boss.d.open) > g.time) {
        g.hitActor(boss, melee(4));
        r.s.step(20);
        g.save.hp = 6;
      }
      if (boss.dead) break;
      // Hidden again: blows do nothing until the next cast.
      const hp = boss.hp;
      g.hitActor(boss, melee(4));
      expect(boss.hp).toBe(hp);
      r.s.step(60);
      g.revealT = 0.01;
      r.s.step(2);
    }
    expect(boss.dead).toBe(true);
    expect(casts).toBeGreaterThanOrEqual(4);
    expect(g.flags.has('d06.boss')).toBe(true);
    expect(g.flags.has('restored.d06')).toBe(false); // not before the stone is in the wand
    r.s.skipText();
    expect(isDungeonComplete(g.save.progress, 'd06')).toBe(false);
    r.s.place(...at(2, 2, 0, 5));
    r.s.step(5);
    r.s.skipText();
    expect(isDungeonComplete(g.save.progress, 'd06')).toBe(true);
    expect(g.flags.has('restored.d06')).toBe(true);
    const relics = g.relics;
    expect(r.keys()).toBe(0);
    expect(r.minKeys).toBe(0);

    // --- Re-entering grants nothing twice.
    const snap = { crowns: g.save.crowns, fragments: g.save.fragments };
    g.enterMap(F2, 'f2_up');
    r.s.step(5);
    expect(g.actor('unseen')).toBeUndefined();
    expect(r.actor('k4').frame).toBe(1);
    r.go(at(1, 0, 9, 3), 'left');
    r.use();
    expect(r.keys()).toBe(0);
    expect(r.actor('r1_1_door_s').solid).toBe(false);
    r.s.place(...at(2, 2, 0, 5));
    r.s.step(40);
    r.s.skipText();
    expect(g.relics).toBe(relics);
    g.enterMap(F1, 'entrance');
    r.s.step(5);
    expect(g.actor('keeper')).toBeUndefined();
    expect(r.actor('tablet').state).toBe('spent');
    r.go(at(0, 2, 1, 6), 'left');
    r.use();
    expect(r.keys()).toBe(0);
    expect(g.save.crowns).toBe(snap.crowns);
    expect(g.save.fragments).toBe(snap.fragments);
    expect(r.actor('r1_0_door_e').solid).toBe(false);
  });

  it('both bosses fight fairly against a hero who stands still', () => {
    for (const [map, spawn, pos, id] of [[F1, 'entrance', at(2, 0, 1, 3), 'keeper'], [F2, 'f2_up', at(2, 2, 1, 3), 'unseen']] as const) {
      const s = sim(maps, map, spawn);
      const g = s.g;
      s.place(pos[0], pos[1]);
      s.step(180);
      expect(g.boss?.id, id).toBe(id);
      expect(g.save.hp, id).toBeGreaterThan(0);
      expect(g.mode, id).toBe('play');
      let low = g.save.hp;
      let died = false;
      for (let i = 0; i < 1800; i++) {
        s.step(1);
        low = Math.min(low, g.save.hp);
        if (g.mode !== 'play') died = true;
      }
      expect(low < 6 || died, id).toBe(true);
      // Untouched by any spell, the Unseen never loses health.
      expect(g.actor(id)?.hp, id).toBe(g.actor(id)?.maxHp);
    }
  });
});

// ---------------------------------------------------------------------------
// Review additions: the bosses under attack by everything, and whole fights
// played by a simple scripted hero with real input and no health top-ups.

const ALL_SPELLS = ['flame', 'frost', 'telekinesis', 'gale', 'lightning', 'revelation', 'blink', 'echo'];
const VIGIL_SIDE: [number, number] = at(2, 2, 1, 3);
const KEEPER_SIDE: [number, number] = at(2, 0, 1, 3);

/** A hero as they would arrive: four Aetherstones (tier 3), three hearts, no rings. */
function arrive(map: string, spawn: string, pos: [number, number], relics = 4): Sim {
  const s = sim(maps, map, spawn);
  const g = s.g;
  for (const sp of ['flame', 'frost', 'telekinesis', 'gale', 'revelation']) g.grant(`spell:${sp}`);
  for (const d of ['d01', 'd02', 'd03', 'd04', 'd05'].slice(0, relics)) g.save.progress = collectRelic(defeatBoss(g.save.progress, d), d);
  expect(g.relics).toBe(relics);
  g.save.hp = 6;
  g.save.spell = 'revelation';
  s.place(pos[0], pos[1]);
  s.step(2);
  return s;
}

interface Tally {
  won: boolean;
  seconds: number;
  hpLeft: number;
  biggestHit: number;
  hits: number;
  states: Set<string>;
  phases: Set<number>;
  hurtWhileHidden: number;
}

/**
 * Play a fight with real input. The hero keeps away from anything dangerous,
 * sidesteps warned rushes and shots, casts Revelation when `cast` says so and
 * swings the wand only when `strike` says the boss is open.
 */
function playFight(s: Sim, boss: Actor, rules: { cast(g: Sim['g'], a: Actor): boolean; strike(g: Sim['g'], a: Actor): boolean; rush(a: Actor): boolean; hidden(g: Sim['g'], a: Actor): boolean; phase(a: Actor): number }, maxSeconds: number): Tally {
  const g = s.g;
  const room = g.rooms.find((r) => r.id === boss.room)!;
  const tally: Tally = { won: false, seconds: 0, hpLeft: 0, biggestHit: 0, hits: 0, states: new Set(), phases: new Set(), hurtWhileHidden: 0 };
  let frames = 0;
  for (; frames < maxSeconds * 60 && !boss.dead && g.mode === 'play'; frames++) {
    const px = g.p.x + 5;
    const py = g.p.y + 4;
    const bx = boss.x + boss.w / 2;
    const by = boss.y + boss.h / 2;
    const dx = px - bx;
    const dy = py - by;
    const dist = Math.hypot(dx, dy) || 1;
    let mx = 0;
    let my = 0;
    const held: ('melee' | 'spell')[] = [];
    const hidden = rules.hidden(g, boss);
    const strike = rules.strike(g, boss);
    if (rules.cast(g, boss) && (g.p.cd.revelation ?? 0) <= 0) held.push('spell');

    if (rules.rush(boss)) {
      // Step off the warned line.
      const lx = Number(boss.d.dx);
      const ly = Number(boss.d.dy);
      const side = dx * -ly + dy * lx >= 0 ? 1 : -1;
      mx += -ly * side * 3;
      my += lx * side * 3;
    } else if (strike) {
      // Line up on the nearer axis, just outside its body, and swing.
      const horiz = Math.abs(dx) >= Math.abs(dy);
      const want = boss.w / 2 + 12;
      const tx = bx + (horiz ? Math.sign(dx || 1) * want : 0);
      const ty = by + (horiz ? 0 : Math.sign(dy || 1) * want);
      const ex = tx - px;
      const ey = ty - py;
      if (Math.hypot(ex, ey) > 3) {
        mx += ex / Math.hypot(ex, ey) * 3;
        my += ey / Math.hypot(ex, ey) * 3;
      }
      const along = horiz ? Math.abs(dx) : Math.abs(dy);
      const off = horiz ? Math.abs(dy) : Math.abs(dx);
      if (along < boss.w / 2 + 20 && off < 8) {
        g.p.facing = horiz ? (dx > 0 ? 'left' : 'right') : dy > 0 ? 'up' : 'down';
        if (frames % 2 === 0) held.push('melee');
      }
    } else if (!hidden && dist < 64) {
      mx += (dx / dist) * 2;
      my += (dy / dist) * 2;
    }
    // Lesser threats: minions and shots.
    for (const o of g.actors) {
      if (o === boss || o.dead || o.off || o.team !== 'enemy') continue;
      const ox = px - (o.x + o.w / 2);
      const oy = py - (o.y + o.h / 2);
      const od = Math.hypot(ox, oy) || 1;
      if (od < 44 && !strike) {
        mx += (ox / od) * (44 - od) / 10;
        my += (oy / od) * (44 - od) / 10;
      }
    }
    for (const shot of g.shots) {
      if (shot.team !== 'enemy') continue;
      const rx = px - shot.x;
      const ry = py - shot.y;
      const speed = Math.hypot(shot.vx, shot.vy) || 1;
      const ahead = (rx * shot.vx + ry * shot.vy) / speed;
      const side = (rx * -shot.vy + ry * shot.vx) / speed;
      if (ahead > -4 && ahead < 60 && Math.abs(side) < 14) {
        const sgn = side >= 0 ? 1 : -1;
        mx += (-shot.vy / speed) * sgn * 4;
        my += (shot.vx / speed) * sgn * 4;
      }
    }
    // Stay off the walls.
    const cx = room.x + room.w / 2;
    const cy = room.y + room.h / 2;
    const wallX = Math.min(px - (room.x + 16), room.x + room.w - 16 - px);
    const wallY = Math.min(py - (room.y + 16), room.y + room.h - 16 - py);
    if (wallX < 20) mx += Math.sign(cx - px) * (20 - wallX) / 6;
    if (wallY < 20) my += Math.sign(cy - py) * (20 - wallY) / 6;
    if (!strike && !rules.rush(boss) && Math.hypot(mx, my) < 0.3) {
      // Idle: drift back towards the middle of the room.
      mx = (cx - px) / 60;
      my = (cy - py) / 60;
    }
    const len = Math.hypot(mx, my);
    const move = len > 0.2 ? { x: mx / len, y: my / len } : { x: 0, y: 0 };
    const before = g.save.hp;
    s.input.update({ move, held: new Set(held) });
    g.update(1 / 60, s.input);
    if (g.script.active) s.skipText();
    tally.states.add(boss.state);
    tally.phases.add(rules.phase(boss));
    expect(Number.isFinite(boss.x) && Number.isFinite(boss.y) && Number.isFinite(boss.hp), 'boss numbers').toBe(true);
    expect(Number.isFinite(g.p.x) && Number.isFinite(g.p.y), 'hero numbers').toBe(true);
    for (const shot of g.shots) expect(Number.isFinite(shot.x) && Number.isFinite(shot.vx)).toBe(true);
    if (g.mode === 'play' && g.save.hp < before) {
      tally.hits++;
      tally.biggestHit = Math.max(tally.biggestHit, before - g.save.hp);
      if (hidden) tally.hurtWhileHidden++;
    }
  }
  tally.won = boss.dead;
  tally.seconds = frames / 60;
  tally.hpLeft = g.mode === 'play' ? g.save.hp : 0;
  return tally;
}

const unseenRules = {
  cast: (g: Sim['g'], a: Actor): boolean => Number(a.d.open ?? 0) <= g.time && a.state !== 'sleep',
  strike: (g: Sim['g'], a: Actor): boolean => Number(a.d.open ?? 0) > g.time && (a.state === 'reel' || a.state === 'hunt'),
  rush: (a: Actor): boolean => a.state === 'lashwind' || a.state === 'lash',
  hidden: (g: Sim['g'], a: Actor): boolean => Number(a.d.open ?? 0) <= g.time,
  phase: (a: Actor): number => (a.hp > (a.maxHp * 2) / 3 ? 1 : a.hp > a.maxHp / 3 ? 2 : 3),
};
const keeperRules = {
  cast: (): boolean => false,
  strike: (_g: Sim['g'], a: Actor): boolean => a.state === 'tired',
  rush: (a: Actor): boolean => a.state === 'aim' || a.state === 'dash',
  hidden: (_g: Sim['g'], a: Actor): boolean => a.d.gone === true,
  phase: (a: Actor): number => (a.hp <= a.maxHp / 2 ? 2 : 1),
};

describe('Hollow Crypt (d06) bosses under review', () => {
  it('The Unseen takes no damage from anything until a fresh Revelation, in every hidden state', () => {
    const s = arrive(F2, 'f2_up', VIGIL_SIDE);
    const g = s.g;
    s.step(90);
    const boss = g.actor('unseen')!;
    expect(g.boss).toBe(boss);
    const seen = new Set<string>();
    const kinds: Hit[] = [
      { dmg: 12, kx: 50, ky: 0, spell: null, kind: 'melee' },
      { dmg: 6, kx: 0, ky: 50, spell: null, kind: 'ranged' },
      ...ALL_SPELLS.filter((sp) => sp !== 'revelation').map((sp): Hit => ({ dmg: 9, kx: 0, ky: 0, spell: sp, kind: 'spell' })),
    ];
    expect(kinds.length).toBe(9);
    const spot = { x: boss.x, y: boss.y };
    for (let i = 0; i < 60 * 14; i++) {
      g.save.hp = 6;
      s.step(1);
      seen.add(boss.state);
      const h = kinds[i % kinds.length]!;
      boss.inv = 0;
      g.hitActor(boss, h);
      expect(boss.hp, `${h.kind}/${String(h.spell)} in ${boss.state}`).toBe(boss.maxHp);
      expect(Number(boss.d.open)).toBe(0);
    }
    for (const st of ['shift', 'veil', 'cast']) expect(seen.has(st), st).toBe(true);
    expect(boss.x !== spot.x || boss.y !== spot.y).toBe(true);
    // Frozen or stunned from outside changes nothing either.
    boss.frozen = 5;
    boss.stun = 5;
    g.hitActor(boss, kinds[0]!);
    expect(boss.hp).toBe(boss.maxHp);
    boss.frozen = 0;

    // The real spells, cast by the hero right next to where it hides.
    for (const sp of ['flame', 'frost', 'telekinesis', 'gale', 'lightning', 'blink', 'echo']) {
      g.grant(`spell:${sp}`);
      g.save.hp = 6;
      g.p.x = boss.x - 14;
      g.p.y = boss.y + 4;
      g.p.facing = 'right';
      g.save.spell = sp;
      g.p.cd[sp] = 0;
      s.press('spell');
      s.step(30);
      s.press('melee');
      s.press('ranged');
      s.step(20);
      expect(boss.hp, sp).toBe(boss.maxHp);
    }
    // (His echo has struck along with him all the while. It goes now, or the hand would go for it.)
    dropEcho(g, 'spent');

    // Revelation from the far end of the room still drags it out, and only then does it bleed.
    g.save.hp = 6;
    s.place(VIGIL_SIDE[0], VIGIL_SIDE[1]);
    g.save.spell = 'revelation';
    g.p.cd.revelation = 0;
    g.revealT = 0;
    s.step(3);
    s.press('spell');
    s.step(2);
    expect(Number(boss.d.open)).toBeGreaterThan(g.time);
    expect(boss.state).toBe('reel');
    boss.inv = 0;
    g.hitActor(boss, kinds[0]!);
    expect(boss.hp).toBe(boss.maxHp - 12);
    // Having taken its fill it slips away, and is immune again while the spell still glows.
    s.step(3);
    expect(Number(boss.d.open)).toBe(0);
    expect(g.revealT).toBeGreaterThan(3);
    for (const h of kinds) {
      boss.inv = 0;
      g.hitActor(boss, h);
      s.step(2);
      expect(boss.hp).toBe(boss.maxHp - 12);
    }
  });

  it('a hero with three hearts beats The Unseen by the intended loop, through all three phases', () => {
    for (const [relics, start] of [[4, VIGIL_SIDE], [4, at(2, 2, 9, 6)], [5, at(2, 2, 3, 1)]] as const) {
      const s = arrive(F2, 'f2_up', start as [number, number], relics);
      const g = s.g;
      s.step(30);
      const boss = g.actor('unseen')!;
      const t = playFight(s, boss, unseenRules, 180);
      const note = `relics ${relics} from ${start.join(',')}: ${JSON.stringify({ ...t, states: [...t.states], phases: [...t.phases] })}`;
      expect(t.won, note).toBe(true);
      expect(t.seconds, note).toBeLessThan(180);
      expect(t.biggestHit, note).toBeLessThanOrEqual(2);
      expect([...t.phases].sort(), note).toEqual([1, 2, 3]);
      for (const st of ['shift', 'veil', 'reel']) expect(t.states.has(st), `${st} ${note}`).toBe(true);
      expect(g.flags.has('d06.boss')).toBe(true);
      // It never left its room.
      const room = g.rooms.find((r) => r.id === boss.room)!;
      expect(boss.x >= room.x + 16 && boss.x + boss.w <= room.x + room.w - 16 && boss.y >= room.y + 16 && boss.y + boss.h <= room.y + room.h - 16, note).toBe(true);
    }
  });

  it('a hero with three hearts beats the Faceless Keeper without any spell', () => {
    for (const start of [KEEPER_SIDE, at(2, 0, 4, 6)]) {
      const s = arrive(F1, 'entrance', start);
      const g = s.g;
      g.save.spell = '';
      s.step(30);
      const boss = g.actor('keeper')!;
      const t = playFight(s, boss, keeperRules, 180);
      const note = `from ${start.join(',')}: ${JSON.stringify({ ...t, states: [...t.states], phases: [...t.phases] })}`;
      expect(t.won, note).toBe(true);
      expect(t.biggestHit, note).toBeLessThanOrEqual(2);
      expect([...t.phases].sort(), note).toEqual([1, 2]);
      for (const st of ['drift', 'aim', 'dash', 'tired', 'fade', 'appear']) expect(t.states.has(st), `${st} ${note}`).toBe(true);
      expect(g.flags.has('d06.keeper')).toBe(true);
    }
  });

  it('boss warnings last at least 0.4 s and no single blow takes more than one heart', () => {
    // Measure every wind-up state of both bosses over a long idle fight.
    for (const [map, spawn, pos, id, windups] of [[F1, 'entrance', KEEPER_SIDE, 'keeper', ['aim', 'appear']], [F2, 'f2_up', VIGIL_SIDE, 'unseen', ['cast', 'lashwind']]] as const) {
      const s = arrive(map, spawn, pos as [number, number]);
      const g = s.g;
      const boss = g.actor(id)!;
      const shortest: Record<string, number> = {};
      let prev = boss.state;
      let since = 0;
      let biggest = 0;
      for (let i = 0; i < 60 * 60; i++) {
        const before = g.save.hp;
        if (id === 'unseen' && i % 600 === 300) {
          g.p.cd.revelation = 0;
          s.press('spell');
        } else s.step(1);
        if (g.mode !== 'play') break;
        biggest = Math.max(biggest, before - g.save.hp);
        g.save.hp = 6;
        if (boss.state !== prev) {
          // Only wind-ups that end in their attack count (a Revelation cast may cut one short, harmlessly).
          if ((windups as readonly string[]).includes(prev) && boss.state !== 'reel') shortest[prev] = Math.min(shortest[prev] ?? 99, since / 60);
          prev = boss.state;
          since = 0;
        }
        since++;
      }
      for (const w of windups) {
        expect(shortest[w], `${id} ${w}`).toBeDefined();
        expect(shortest[w]!, `${id} ${w}`).toBeGreaterThanOrEqual(0.4);
      }
      expect(biggest).toBeGreaterThan(0);
      expect(biggest).toBeLessThanOrEqual(2);
    }
  });
});

describe('Hollow Crypt (d06) puzzles by hand', () => {
  it('Ossuary: both stones can really be pushed onto the plates, and the niche opens', () => {
    const r = start(F1, 'entrance');
    const g = r.g;
    r.go(at(2, 2, 3, 3));
    const [b1, b2] = g.actors.filter((a) => a.type === 'block' && a.room === 'r2_2').sort((a, b) => a.x - b.x) as [Actor, Actor];
    const cell = (b: Actor): [number, number] => [Math.round(b.x / TILE), Math.round(b.y / TILE)];
    expect(cell(b1)).toEqual(at(2, 2, 1, 1));
    expect(cell(b2)).toEqual(at(2, 2, 6, 4));
    const push = (from: [number, number], dir: Dir, b: Actor, to: [number, number]): void => {
      r.s.place(from[0], from[1]);
      g.p.facing = dir;
      for (let i = 0; i < 400 && (cell(b)[0] !== to[0] || cell(b)[1] !== to[1] || b.d.moving); i++) r.s.step(1, VEC[dir]);
      expect(cell(b), `push ${dir} to ${to.join(',')}`).toEqual(to);
      r.s.step(10);
      expect(cell(b)).toEqual(to);
    };
    // Stone one: along the top row onto the east plate.
    push(at(2, 2, 0, 1), 'right', b1, at(2, 2, 6, 1));
    expect(g.flag('t.oss1')).toBe(true);
    expect(g.flag('t.oss2')).toBe(false);
    // Stone two: up, west along the clear row, then down onto the west plate (the pits bar the short way).
    push(at(2, 2, 6, 5), 'up', b2, at(2, 2, 6, 3));
    push(at(2, 2, 7, 3), 'left', b2, at(2, 2, 1, 3));
    push(at(2, 2, 1, 2), 'down', b2, at(2, 2, 1, 5));
    expect(g.flag('t.oss2')).toBe(true);
    expect(g.save.hp).toBe(6);
    // (The door waits for the light to run to it from the plate.)
    r.s.step(45);
    expect(r.actor('r2_2_door_e').solid).toBe(false);
    // Walk through the opened door into the niche.
    r.s.place(...at(2, 2, 6, 3));
    r.walk('right', 4);
    expect(g.room?.id).toBe('r3_2');
    // Leaving the floor resets the stones, so a botched push is never permanent.
    g.enterMap(F1, 'entrance');
    r.s.step(5);
    expect(g.flag('t.oss1') || g.flag('t.oss2')).toBe(false);
    const again = g.actors.filter((a) => a.type === 'block' && a.room === 'r2_2').map(cell).sort((a, b) => a[0] - b[0]);
    expect(again).toEqual([at(2, 2, 1, 1), at(2, 2, 6, 4)]);
  });

  it('Veiled Bridge: a fall costs one half-heart at most and puts the hero back on the bank; the far bank cannot be reached unseen', () => {
    const r = start(F2, 'f2_up');
    const g = r.g;
    g.grant('spell:revelation');
    // Plain pit: one half-heart. Where a walkway hides, a blind step costs nothing.
    r.go(at(1, 0, 14, 1), 'left');
    expect(g.revealT).toBe(0);
    r.walk('left', 2);
    r.s.step(60);
    expect(g.save.hp).toBe(5);
    expect(r.tile()).toEqual(at(1, 0, 14, 1));
    r.go(at(1, 0, 14, 5), 'left');
    r.walk('left', 2);
    r.s.step(60);
    expect(g.save.hp).toBe(6);
    expect(r.tile()).toEqual(at(1, 0, 14, 5));
    // Caught out as the spell fades mid-walk: free, and back to the bank.
    g.save.hp = 6;
    g.p.inv = 0;
    r.cast('revelation');
    r.walk('left', 2);
    g.revealT = 0.02;
    r.s.step(80);
    expect(g.save.hp).toBe(6);
    expect(r.tile()).toEqual(at(1, 0, 14, 5));
    // The way home from the west bank works the same way (island, then east bank).
    r.go(at(1, 0, 2, 1), 'right');
    g.p.cd.revelation = 0;
    r.cast('revelation');
    r.walk('right', 5);
    r.walk('down', 1);
    expect(r.tile()).toEqual(at(1, 0, 7, 2));
    expect(g.save.hp).toBe(6);
  });
  it('Soul Laboratory: the notebook is read from the chair or at the door, once, and never keeps him in', () => {
    // He goes to the chair by himself.
    const a = start(F2, 'f2_up');
    a.go(at(0, 0, 2, 2), 'up');
    a.s.press('interact');
    expect(a.g.script.active).toBe(true);
    a.s.skipText();
    expect(a.g.flag('seen.lab')).toBe(true);
    // Now the door lets him by.
    a.go(at(0, 0, 4, 6), 'down');
    a.walk('down', 2);
    expect(a.g.script.active).toBe(false);
    expect(a.tile()[1]).toBeGreaterThanOrEqual(at(0, 0, 4, 7)[1]);
    // He makes for the door, from wherever he stands: he turns around.
    for (const pos of [[4, 6], [3, 6], [5, 5]] as const) {
      const r = start(F2, 'f2_up');
      r.go(at(0, 0, pos[0], pos[1]), 'down');
      r.go(at(0, 0, 4, 6), 'down');
      r.walk('down', 1);
      r.s.step(5);
      expect(r.g.script.active).toBe(true);
      r.s.skipText();
      expect(r.g.flag('seen.lab')).toBe(true);
      expect(r.tile()).toEqual(at(0, 0, 2, 2));
      // A second look is free, and the way out as well.
      r.go(at(0, 0, 4, 6), 'down');
      r.walk('down', 2);
      expect(r.g.script.active).toBe(false);
      expect(r.tile()[1]).toBeGreaterThanOrEqual(at(0, 0, 4, 7)[1]);
    }
  });
});
