// Sunken Palace (D02): the floor loads, every room can be entered, and the
// critical path works with the real mechanics (keys, switches, patches,
// Frost on water / mechanisms / tentacles, miniboss, boss, relic).

import { describe, expect, it } from 'vitest';
import { PLAYER, TILE } from '../src/core/config';
import { TERRAIN } from '../src/core/mapFormat';
import type { Facing } from '../src/core/movement';
import { hasSpell, isDungeonComplete } from '../src/core/progression';
import '../src/game/bosses/d02_abyssal_maw';
import { TENTACLE, tentacles } from '../src/game/bosses/d02_abyssal_maw';
import '../src/game/bosses/d02_sentinel';
import type { Actor, Hit } from '../src/game/types';
import { shippedMaps, sim, takeTablet, type Sim } from './helpers';

const MAP = 'd02_f1';
const maps = shippedMaps();
const melee: Hit = { dmg: 2, kx: 0, ky: 0, spell: null, kind: 'melee' };
const frost: Hit = { dmg: 1, kx: 0, ky: 0, spell: 'frost', kind: 'spell' };

/** Tile of an interior cell of the room whose grid cell is (cx, cy). */
const at = (cx: number, cy: number, rx: number, ry: number): [number, number] => [cx * 10 + 1 + rx, cy * 9 + 1 + ry];
const tileOf = (w: Sim): [number, number] => [Math.floor((w.g.p.x + PLAYER.hitboxW / 2) / TILE), Math.floor((w.g.p.y + PLAYER.hitboxH / 2) / TILE)];

function stand(w: Sim, t: [number, number], facing: Facing): void {
  w.place(t[0], t[1]);
  w.g.p.facing = facing;
  w.g.p.kx = w.g.p.ky = 0;
  w.step(1);
  // Entering another room slides the camera; input is ignored meanwhile.
  for (let i = 0; i < 40 && w.g.slide; i++) w.step(1);
  w.place(t[0], t[1]);
  w.g.p.facing = facing;
}

function use(w: Sim, t: [number, number], facing: Facing): void {
  stand(w, t, facing);
  w.press('interact');
  w.skipText();
}

/** Wait out the Frost cooldown, then cast it for real. */
function castFrost(w: Sim, t: [number, number], facing: Facing, fly = 45): void {
  stand(w, t, facing);
  for (let i = 0; i < 100 && (w.g.p.cd.frost ?? 0) > 0; i++) {
    w.g.save.hp = 6;
    w.step(1);
  }
  stand(w, t, facing);
  w.press('spell');
  w.step(fly);
}

/** Defeat every enemy of the current room through the normal hit path. */
function clearRoom(w: Sim): void {
  const g = w.g;
  for (const a of g.actors.filter((e) => e.type === 'enemy' && !e.dead && !e.off && e.room === g.room?.id)) {
    for (let i = 0; i < 40 && !a.dead; i++) {
      if (a.def?.armor === 'frost') g.hitActor(a, frost);
      g.hitActor(a, melee);
      g.save.hp = 6;
      w.step(16);
    }
    expect(a.dead).toBe(true);
  }
}

const keys = (w: Sim): number => w.g.save.keys.d02 ?? 0;
const actor = (w: Sim, id: string): Actor => {
  const a = w.g.actor(id);
  if (!a) throw new Error(`missing actor ${id}`);
  return a;
};

describe('d02 Sunken Palace', () => {
  it('loads and every room can be entered', () => {
    const w = sim(maps, MAP, 'entrance');
    const g = w.g;
    expect(g.map.id).toBe(MAP);
    expect(g.dungeonId).toBe('d02');
    expect(g.room?.name).toBe('Tide Gate');
    expect(g.rooms.length).toBe(14);
    for (const r of [...g.rooms]) {
      let spot: [number, number] | null = null;
      for (let ty = r.y / TILE + 1; ty < (r.y + r.h) / TILE - 1 && !spot; ty++) {
        for (let tx = r.x / TILE + 1; tx < (r.x + r.w) / TILE - 1 && !spot; tx++) {
          if (g.terrain(tx, ty) === TERRAIN.floor && !g.blocked(tx * TILE + 3, ty * TILE + 8, PLAYER.hitboxW, PLAYER.hitboxH, 'player')) spot = [tx, ty];
        }
      }
      expect(spot, r.name).not.toBeNull();
      w.place(spot![0], spot![1]);
      g.save.hp = 6;
      w.step(60);
      w.skipText();
      expect(g.room?.id, r.name).toBe(r.id);
    }
  });

  it('has as many key doors as keys, and all required items', () => {
    const m = maps.get(MAP)!;
    const items = m.entities.filter((e) => e.type === 'chest' || e.type === 'pickup').map((e) => String(e.props.item));
    const keyDoors = m.entities.filter((e) => e.type === 'door' && e.props.lock === 'key').length;
    expect(keyDoors).toBe(3);
    expect(items.filter((i) => i === 'key').length).toBe(keyDoors);
    for (const need of ['map', 'compass', 'bosskey', 'fragment', 'ring:tides']) expect(items).toContain(need);
    expect(m.entities.filter((e) => e.type === 'door' && e.props.lock === 'boss').length).toBe(1);
    expect(m.entities.filter((e) => e.type === 'rest').length).toBe(1);
    // What is told here is told by things that stand about. (Which, and how: tests/things.test.ts.)
    expect(m.entities.filter((e) => e.type === 'sign').map((e) => e.id).sort()).toEqual(['thing_d02_lamp', 'thing_d02_table']);
    expect(m.entities.some((e) => e.type === 'relic' && e.props.dungeon === 'd02')).toBe(true);
    // Nothing here may lean on Flame (the sibling spell).
    expect(JSON.stringify(m.entities)).not.toContain('flame');
  });

  it('critical path: keys, water works, Frost, boss, relic', () => {
    const w = sim(maps, MAP, 'entrance');
    const g = w.g;

    // --- Tide Gate: a bar lies across the only way in. The bell lifts it, and somebody answers.
    expect(actor(w, 'r2_3_door_n').solid).toBe(true);
    use(w, [22, 31], 'up');
    w.step(3);
    expect(g.flag('d02.bell')).toBe(true);
    w.step(60);
    expect(actor(w, 'r2_3_door_n').solid).toBe(false);

    // --- Barnacle Hall: the shutter holds while foes live; key A.
    stand(w, at(1, 2, 6, 3), 'left');
    w.step(60);
    expect(actor(w, 'r1_2_door_e').solid).toBe(true);
    clearRoom(w);
    w.step(2);
    expect(actor(w, 'r1_2_door_e').solid).toBe(false);
    // The current to the shrine cannot be crossed yet.
    stand(w, at(1, 2, 2, 3), 'left');
    w.step(60, { x: -1, y: 0 });
    expect(tileOf(w)[0]).toBe(at(1, 2, 2, 3)[0]);
    use(w, at(1, 2, 3, 6), 'left');
    expect(keys(w)).toBe(1);

    // --- Great Cistern: door A (east).
    use(w, at(2, 2, 7, 3), 'right');
    expect(keys(w)).toBe(0);
    expect(g.flags.has(`open.${MAP}.r2_2_door_e`)).toBe(true);
    stand(w, at(2, 2, 7, 3), 'right');
    w.step(50, { x: 1, y: 0 });
    expect(g.room?.name).toBe('Sluice Works');

    // --- Sluice Works: the channel blocks until the crystal is shot.
    stand(w, at(3, 2, 2, 3), 'right');
    w.step(40, { x: 1, y: 0 });
    expect(tileOf(w)[0]).toBe(at(3, 2, 2, 3)[0]);
    stand(w, at(3, 2, 2, 3), 'right');
    // (The crab over there walks into the line now and then: he shoots again.)
    for (let i = 0; i < 5 && !g.flag('t.d02_sluice'); i++) {
      w.press('ranged');
      w.step(40);
    }
    expect(g.flag('t.d02_sluice')).toBe(true);
    w.step(60, { x: 1, y: 0 });
    expect(tileOf(w)[0]).toBeGreaterThan(at(3, 2, 3, 3)[0]);
    clearRoom(w);
    use(w, at(3, 2, 6, 2), 'up');
    expect(g.flags.has('dmap.d02')).toBe(true);

    // --- Flooded Gallery: swim, compass.
    stand(w, at(3, 1, 4, 3), 'right');
    w.step(5);
    expect(g.p.swim).toBe(true);
    use(w, at(3, 1, 7, 3), 'left');
    expect(g.flags.has('compass.d02')).toBe(true);
    // The fragment is ringed by current: out of reach without Frost.
    stand(w, at(3, 1, 2, 1), 'left');
    w.step(60, { x: -1, y: 0 });
    expect(tileOf(w)[0]).toBe(at(3, 1, 2, 1)[0]);
    // The vault stair is still barred from this side.
    expect(actor(w, 'r4_0_door_s').solid).toBe(true);

    // --- Pump Room: move the flood from the upper to the lower channel and back.
    stand(w, at(4, 2, 4, 1), 'down');
    w.step(60, { x: 0, y: 1 });
    expect(tileOf(w)[1]).toBe(at(4, 2, 4, 1)[1]);
    stand(w, at(4, 2, 2, 1), 'up');
    w.press('melee');
    w.step(25);
    expect(g.flag('t.d02_pump')).toBe(true);
    stand(w, at(4, 2, 1, 1), 'down');
    w.step(150, { x: 0, y: 1 });
    expect(tileOf(w)[1]).toBe(at(4, 2, 1, 3)[1]);
    clearRoom(w);
    stand(w, at(4, 2, 6, 3), 'right');
    w.press('melee');
    w.step(25);
    expect(g.flag('t.d02_pump')).toBe(false);
    stand(w, at(4, 2, 1, 3), 'down');
    w.step(150, { x: 0, y: 1 });
    expect(tileOf(w)[1]).toBeGreaterThanOrEqual(at(4, 2, 1, 5)[1]);
    use(w, at(4, 2, 5, 6), 'right');
    expect(keys(w)).toBe(1);

    // --- Door B (Cistern north) and the Drowned Sentinel.
    use(w, at(2, 2, 4, 0), 'up');
    expect(keys(w)).toBe(0);
    stand(w, at(2, 1, 4, 5), 'up');
    const sentinel = actor(w, 'sentinel');
    for (let i = 0; i < 200 && sentinel.state !== 'stalk'; i++) w.step(1);
    expect(sentinel.state).toBe('stalk');
    expect(actor(w, 'r2_1_door_n').solid).toBe(true);
    expect(actor(w, 'r2_1_door_w').solid).toBe(true);
    const full = sentinel.hp;
    g.hitActor(sentinel, melee);
    g.hitActor(sentinel, { dmg: 1, kx: 0, ky: 0, spell: null, kind: 'ranged' });
    expect(sentinel.hp).toBe(full);
    expect(hasSpell(g.save.progress, 'frost')).toBe(false);
    for (let i = 0; i < 6000 && !sentinel.dead; i++) {
      g.save.hp = 6;
      // The hero holds his ground: the Sentinel's body pushes him, and its blows knock him back, toward the open south doorway.
      w.place(...at(2, 1, 4, 5));
      g.p.kx = g.p.ky = 0;
      w.step(1);
      if (sentinel.state === 'recover' || sentinel.state === 'cast') g.hitActor(sentinel, melee);
    }
    expect(sentinel.dead).toBe(true);
    w.skipText();
    expect(g.flags.has('d02.sentinel')).toBe(true);
    expect(hasSpell(g.save.progress, 'frost')).toBe(false);
    takeTablet(w, 'frost');
    expect(hasSpell(g.save.progress, 'frost')).toBe(true);
    expect(g.save.spell).toBe('frost');
    w.step(5);
    expect(actor(w, 'r2_1_door_n').solid).toBe(false);

    // --- Frozen Font: the current blocks; Frost bridges it; melting ice is harmless.
    stand(w, at(2, 0, 4, 3), 'right');
    w.step(40, { x: 1, y: 0 });
    expect(tileOf(w)[0]).toBe(at(2, 0, 4, 3)[0]);
    castFrost(w, at(2, 0, 4, 3), 'right', 20);
    expect(g.terrain(...at(2, 0, 5, 3))).toBe(TERRAIN.ice);
    stand(w, at(2, 0, 5, 3), 'right');
    g.save.hp = 6;
    w.step(560);
    expect(g.terrain(...at(2, 0, 5, 3))).toBe(TERRAIN.current);
    expect(g.terrain(...tileOf(w))).toBe(TERRAIN.floor);
    expect(g.save.hp).toBe(6);
    castFrost(w, at(2, 0, 4, 3), 'right', 10);
    w.step(60, { x: 1, y: 0 });
    expect(tileOf(w)[0]).toBeGreaterThan(at(2, 0, 5, 3)[0]);
    // The saw in the way out bites, and stands still under frost.
    castFrost(w, at(2, 0, 6, 3), 'right', 5);
    expect(actor(w, 'font_blade').frozen).toBeGreaterThan(0);
    g.save.hp = 6;
    w.step(45, { x: 1, y: 0 });
    expect(tileOf(w)[0]).toBeGreaterThan(at(2, 0, 7, 3)[0]);
    expect(g.save.hp).toBe(6);

    // --- Rapids: two crossings, a shellback that only Frost cracks, key C.
    stand(w, at(3, 0, 5, 2), 'down');
    w.step(2);
    const shell = g.actors.find((a) => a.type === 'enemy' && a.props.kind === 'd02_shellback' && a.room === g.room?.id)!;
    const shellHp = shell.hp;
    g.hitActor(shell, melee);
    expect(shell.hp).toBe(shellHp);
    clearRoom(w);
    castFrost(w, at(3, 0, 1, 1), 'right');
    expect(g.terrain(...at(3, 0, 2, 1))).toBe(TERRAIN.ice);
    expect(g.terrain(...at(3, 0, 3, 1))).toBe(TERRAIN.ice);
    w.step(60, { x: 1, y: 0 });
    expect(tileOf(w)[0]).toBeGreaterThanOrEqual(at(3, 0, 4, 1)[0]);
    castFrost(w, at(3, 0, 5, 5), 'right', 15);
    expect(g.terrain(...at(3, 0, 6, 5))).toBe(TERRAIN.ice);
    w.step(50, { x: 1, y: 0 });
    expect(tileOf(w)[0]).toBe(at(3, 0, 7, 5)[0]);
    use(w, at(3, 0, 7, 5), 'down');
    expect(keys(w)).toBe(1);

    // --- Gateway Vault: an L of ice to the island, the gateway key, the shortcut.
    castFrost(w, at(4, 0, 1, 3), 'right');
    for (let rx = 2; rx <= 5; rx++) expect(g.terrain(...at(4, 0, rx, 3))).toBe(TERRAIN.ice);
    castFrost(w, at(4, 0, 5, 3), 'up', 20);
    expect(g.terrain(...at(4, 0, 5, 2))).toBe(TERRAIN.ice);
    w.step(40, { x: 0, y: -1 });
    expect(tileOf(w)).toEqual(at(4, 0, 5, 1));
    use(w, at(4, 0, 5, 1), 'right');
    expect(g.flags.has('bosskey.d02')).toBe(true);
    castFrost(w, at(4, 0, 5, 1), 'down', 30);
    w.step(90, { x: 0, y: 1 });
    expect(tileOf(w)[1]).toBeGreaterThanOrEqual(at(4, 0, 5, 5)[1]);
    clearRoom(w);
    stand(w, at(4, 0, 6, 6), 'right');
    w.press('melee');
    w.step(20);
    expect(g.flags.has('d02.vault_gate')).toBe(true);
    expect(actor(w, 'r4_0_door_s').solid).toBe(false);

    // --- Blade Gallery: freeze the pump (gate), freeze the blades, run through.
    stand(w, at(1, 1, 6, 3), 'left');
    w.step(2);
    clearRoom(w);
    expect(actor(w, 'gate_inner').solid).toBe(true);
    // Unfrozen blades bite.
    stand(w, at(1, 1, 4, 3), 'left');
    g.p.inv = 0;
    g.save.hp = 6;
    w.step(3);
    expect(g.save.hp).toBeLessThan(6);
    g.save.hp = 6;
    castFrost(w, at(1, 1, 6, 6), 'right', 10);
    expect(g.flag('t.d02_valve')).toBe(true);
    expect(actor(w, 'gate_inner').solid).toBe(false);
    castFrost(w, at(1, 1, 5, 3), 'left', 10);
    expect(actor(w, 'blades').frozen).toBeGreaterThan(0);
    g.p.inv = 0;
    g.save.hp = 6;
    // As far as the plate and no further: leaning on the door behind it would turn the key in it.
    for (let i = 0; i < 110 && !g.flag('t.d02_gate_w'); i++) w.step(1, { x: -1, y: 0 });
    w.step(4);
    expect(g.save.hp).toBe(6);
    expect(tileOf(w)[0]).toBe(at(1, 1, 0, 3)[0]);
    expect(g.flag('t.d02_gate_w')).toBe(true);
    // The latch plate keeps the gate open after the pump thaws.
    w.step(400);
    expect(g.flag('t.d02_valve')).toBe(false);
    expect(actor(w, 'gate_inner').solid).toBe(false);
    use(w, at(1, 1, 0, 3), 'left');
    expect(keys(w)).toBe(0);
    expect(g.flags.has(`open.${MAP}.r1_1_door_w`)).toBe(true);

    // --- Still Pool: rest, boss door.
    g.save.hp = 3;
    use(w, at(0, 1, 3, 3), 'up');
    expect(g.save.hp).toBe(6);
    use(w, at(0, 1, 4, 0), 'up');
    expect(g.flags.has(`open.${MAP}.r0_1_door_n`)).toBe(true);

    // --- Abyssal Maw.
    stand(w, at(0, 0, 8, 5), 'up');
    const maw = actor(w, 'maw');
    const relic = actor(w, 'relic');
    w.step(30);
    expect(g.boss).toBe(maw);
    expect(relic.d.shown).toBeFalsy();
    const mawHp = maw.hp;
    g.hitActor(maw, melee);
    g.hitActor(maw, frost);
    g.hitActor(maw, { dmg: 3, kx: 0, ky: 0, spell: 'flame', kind: 'spell' });
    expect(maw.hp).toBe(mawHp);
    let exposures = 0;
    let open = false;
    let blows = 0;
    for (let i = 0; i < 20000 && !maw.dead; i++) {
      g.save.hp = 6;
      w.step(1);
      if (maw.state !== 'exposed') open = false;
      if (maw.state === 'exposed') {
        if (!open) {
          open = true;
          exposures++;
          blows = 0;
        }
        // A realistic opening: at most six wand strikes land before it dives.
        if (blows < 6 && maw.inv <= 0 && g.hitActor(maw, melee)) blows++;
      } else if (maw.state === 'reach' && (g.p.cd.frost ?? 0) <= 0) {
        // Freeze a risen tentacle with a real Frost bolt from the bank beside it.
        const t = tentacles(g).find((o) => o.state !== 'bubble' && o.frozen <= 0);
        if (t) {
          const dx = Number(t.d.dx);
          const dy = Number(t.d.dy);
          w.place(Math.round(t.x / TILE) + dx, Math.round(t.y / TILE) + dy);
          g.p.facing = dx > 0 ? 'left' : dx < 0 ? 'right' : dy > 0 ? 'up' : 'down';
          g.p.kx = g.p.ky = 0;
          w.press('spell');
        }
      } else if (maw.state !== 'sink') {
        // Nothing but the surfaced body can be hurt.
        const before = maw.hp;
        if (i % 30 === 0) g.hitActor(maw, melee);
        expect(maw.hp).toBe(before);
      }
    }
    expect(maw.dead).toBe(true);
    expect(exposures).toBeGreaterThanOrEqual(3);
    w.skipText();
    w.step(5);
    expect(g.flags.has('d02.boss')).toBe(true);
    expect(g.flags.has('restored.d02')).toBe(false); // not before the stone is in the wand
    expect(g.actors.some((a) => a.type === TENTACLE && !a.remove)).toBe(false);
    expect(isDungeonComplete(g.save.progress, 'd02')).toBe(false);
    stand(w, at(0, 0, 1, 3), 'left');
    w.step(30, { x: -1, y: 0 });
    w.skipText();
    expect(isDungeonComplete(g.save.progress, 'd02')).toBe(true);
    expect(g.flags.has('restored.d02')).toBe(true);
    expect(g.relics).toBe(1);
    expect(keys(w)).toBe(0);

    // --- Leaving and coming back re-grants nothing.
    const crowns = g.save.crowns;
    g.enterMap(MAP, 'entrance');
    w.step(5);
    expect(g.actor('maw')).toBeUndefined();
    expect(g.actor('sentinel')).toBeUndefined();
    for (const id of ['chest_key_a', 'chest_key_b', 'chest_key_c', 'chest_map', 'chest_compass', 'chest_bosskey']) expect(actor(w, id).frame, id).toBe(1);
    use(w, at(1, 2, 3, 6), 'left');
    use(w, at(4, 0, 5, 1), 'right');
    stand(w, at(0, 0, 1, 3), 'left');
    w.step(30, { x: -1, y: 0 });
    w.skipText();
    expect(keys(w)).toBe(0);
    expect(g.relics).toBe(1);
    expect(g.save.crowns).toBe(crowns);
    expect(actor(w, 'r2_2_door_e').solid).toBe(false);
    expect(actor(w, 'r1_1_door_w').solid).toBe(false);
    expect(actor(w, 'r4_0_door_s').solid).toBe(false);
  });

  it('optional treasure needs Frost: fragment and Ring of Tides', () => {
    const w = sim(maps, MAP, 'entrance');
    const g = w.g;
    g.grant('spell:frost');
    // Fragment in the Flooded Gallery.
    castFrost(w, at(3, 1, 2, 1), 'left', 15);
    expect(g.terrain(...at(3, 1, 1, 1))).toBe(TERRAIN.ice);
    w.step(50, { x: -1, y: 0 });
    w.skipText();
    expect(g.save.fragments).toBe(1);
    // Ring behind the Barnacle Hall current.
    castFrost(w, at(1, 2, 2, 3), 'left', 15);
    w.step(60, { x: -1, y: 0 });
    expect(tileOf(w)[0]).toBeLessThan(at(1, 2, 1, 3)[0]);
    use(w, at(0, 2, 2, 2), 'right');
    expect(g.save.rings).toContain('tides');
  });

  it('the bosses fight fairly against a hero who stands still', () => {
    for (const [id, spot] of [['sentinel', at(2, 1, 4, 5)], ['maw', at(0, 0, 8, 5)]] as const) {
      const w = sim(maps, MAP, 'entrance');
      const g = w.g;
      w.place(spot[0], spot[1]);
      w.step(180);
      expect(g.save.hp, id).toBeGreaterThan(0);
      expect(g.mode, id).toBe('play');
      let hurt = g.save.hp < 6;
      for (let i = 0; i < 1800; i++) {
        w.step(1);
        if (g.save.hp < 6 || g.mode !== 'play') hurt = true;
        if (g.mode !== 'play') break;
      }
      expect(hurt, id).toBe(true);
      // Never touched without the right opening / spell.
      const boss = g.actor(id);
      expect(boss && boss.hp === boss.maxHp, id).toBe(true);
    }
  });
});
