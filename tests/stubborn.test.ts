// The player who will not do what he is supposed to. On the first morning he
// goes everywhere but to the lake, talks to everybody again and again, stays
// in bed, stands still for minutes, leans on every hedge and will not fight.
// Nothing may stall, break or let him out, nothing nags him, somebody always
// comes for him, and the opening can still be finished afterwards. Then the
// first hour: random walks over the open country in every order.

import { describe, expect, it } from 'vitest';
import { PLAYER, TILE } from '../src/core/config';
import type { Action } from '../src/core/input';
import { TERRAIN } from '../src/core/mapFormat';
import { screenOrigin } from '../src/core/world';
import { Game } from '../src/game/game';
import { mainGoal } from '../src/game/goals';
import { PATIENCE } from '../src/game/morning';
import { FIRST_FOES, FOE_ID, openingActive, openingAllows, openingStage, OPENING_SCREENS, type OpeningStage } from '../src/game/opening';
import { drive, face, shippedMaps, tileFree, tileOf, walkTo, type Sim } from './helpers';
import { newLog, playOpening, watchScene } from './opening_play';

const MAPS = shippedMaps();
const STILL = { x: 0, y: 0 };

function fresh(): Sim {
  const g = new Game(MAPS, { startMap: 'overworld', startSpawn: 'start' });
  const s = drive(g);
  g.newGame('Finn', 'Biscuit');
  g.ui.open('none');
  g.mode = 'play';
  return s;
}
/** At this stage of the opening, out of doors, nobody talking. */
function outside(stage: 'road' | 'lake' | 'fight'): Sim {
  const s = fresh();
  playOpening(s, stage);
  if (s.g.script.active) watchScene(s);
  if (s.g.map.id === 'wb_home') {
    walkTo(s, [s.g.transitions[0]!.x, s.g.transitions[0]!.y]);
    s.step(60);
  }
  expect(s.g.map.id).toBe('overworld');
  expect(openingStage(s.g)).toBe(stage);
  return s;
}
const dice = (seed: number) => (): number => {
  seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
  return (seed >>> 8) / 16777216;
};
/** Every tile the hero can get to on foot from where he is. */
function reach(g: Game): [number, number][] {
  const W = g.map.width;
  const seen = new Set<number>();
  const [sx, sy] = tileOf(g);
  const todo: [number, number][] = [[sx, sy]];
  seen.add(sy * W + sx);
  for (let n = 0; n < todo.length; n++) {
    const [x, y] = todo[n]!;
    for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]] as const) {
      const k = (y + dy) * W + x + dx;
      if (seen.has(k) || !tileFree(g, x + dx, y + dy)) continue;
      seen.add(k);
      todo.push([x + dx, y + dy]);
    }
  }
  return todo;
}

/** What must never happen while the opening is on, looked at in every frame. */
function guard(s: Sim): { bad: string[]; said: string[]; barks: number[]; frames: number } {
  const w = { bad: [] as string[], said: [] as string[], barks: [] as number[], frames: 0 };
  const raw = s.step;
  const g = s.g;
  let last: unknown = null;
  let was = { x: g.p.x, y: g.p.y, map: g.map, up: true };
  let heard = g.sfx.length;
  const put = s.place;
  s.place = (x, y) => {
    put(x, y);
    was = { x: g.p.x, y: g.p.y, map: g.map, up: !g.p.dead };
  };
  s.step = (n = 1, m, h) => {
    for (let i = 0; i < n; i++) {
      raw(1, m, h);
      w.frames++;
      const d = g.script.dialog;
      if (d && d !== last) w.said.push(`${d.speaker}: ${d.pages.flat().join(' ')}`);
      last = d;
      if (g.sfx.length < heard) heard = 0;
      for (const id of g.sfx.slice(heard)) if (id === 'bark' && !g.script.active) w.barks.push(w.frames);
      heard = g.sfx.length;
      const note = (t: string): void => void (w.bad.length < 10 && w.bad.push(`${t} at ${(g.p.x / TILE).toFixed(2)},${(g.p.y / TILE).toFixed(2)} on ${g.map.id}, frame ${w.frames}`));
      if (openingActive(g) && g.map.id === 'overworld') {
        const x = (g.p.x + PLAYER.hitboxW / 2) / TILE;
        const y = (g.p.y + PLAYER.hitboxH / 2) / TILE;
        if (!openingAllows(openingStage(g)!, x, y)) note('got out');
        // (He may paddle.)
        if (g.terrain(Math.floor(x), Math.floor(y)) !== TERRAIN.floor && g.terrain(Math.floor(x), Math.floor(y)) !== TERRAIN.shallow) note(`stands in terrain ${g.terrain(Math.floor(x), Math.floor(y))}`);
      }
      // (Trying again after a defeat puts him back in front of the light.)
      const free = !g.script.active && !g.fade && !g.slide && !g.p.dead && was.up;
      if (free && was.map === g.map && Math.hypot(g.p.x - was.x, g.p.y - was.y) > 8) note('jumped');
      was = { x: g.p.x, y: g.p.y, map: g.map, up: !g.p.dead };
    }
  };
  return w;
}

/** Plays like somebody who has not listened: any button, any way, any door. */
function mess(s: Sim, frames: number, seed: number, done: () => boolean = () => false): void {
  const r = dice(seed);
  const g = s.g;
  const buttons: Action[] = ['interact', 'interact', 'interact', 'dodge', 'melee', 'ranged', 'spell', 'wheel', 'inventory', 'map', 'pause'];
  for (let n = 0; n < frames && !done(); ) {
    if (g.script.active || g.fade) {
      // (Now and then he picks the other answer.)
      if (g.script.dialog?.options && r() < 0.5) s.step(1, { x: 0, y: 1 });
      s.press('interact');
      n += 3;
      continue;
    }
    if (g.ui.screen === 'gameover') {
      s.step(60);
      s.press('interact');
      n += 62;
      continue;
    }
    if (g.ui.screen === 'fishing') {
      s.step(1 + Math.floor(r() * 90));
      s.press(r() < 0.7 ? 'interact' : 'pause');
      n += 60;
      continue;
    }
    if (g.p.dead) {
      s.step(1);
      n++;
      continue;
    }
    if (g.mode !== 'play') {
      g.ui.open('none');
      g.mode = 'play';
    }
    const move = r() < 0.12 ? STILL : { x: Math.floor(r() * 3) - 1, y: Math.floor(r() * 3) - 1 };
    const len = r() < 0.2 ? 5 : 20 + Math.floor(r() * 90);
    const press = r() < 0.35 ? buttons[Math.floor(r() * buttons.length)]! : null;
    for (let i = 0; i < len && !g.script.active && !g.fade && g.mode === 'play'; i++) s.step(1, move, press && i === 3 ? [press] : []);
    n += len;
  }
}

/** The opening can still be played to its end from here, with ordinary input. */
function finish(s: Sim, where: string): void {
  const g = s.g;
  if (g.mode !== 'play' && g.ui.screen !== 'gameover' && !g.p.dead) {
    g.ui.open('none');
    g.mode = 'play';
  }
  for (let i = 0; i < 6 && openingActive(g); i++) {
    for (let n = 0; n < 600 && g.p.dead && g.ui.screen !== 'gameover'; n++) s.step(1);
    if (g.ui.screen === 'gameover') {
      s.step(60);
      s.press('interact');
      s.step(4);
    }
    // (Out of whatever house he has got into.)
    if (g.map.id !== 'overworld' && g.map.id !== 'wb_home' && !g.script.active) {
      walkTo(s, [g.transitions[0]!.x, g.transitions[0]!.y]);
      s.step(60);
    }
    try {
      playOpening(s);
    } catch (e) {
      if (!g.p.dead) throw new Error(`${where}: ${(e as Error).message}`);
    }
  }
  expect(openingActive(g), where).toBe(false);
  expect(g.flag('has_wand'), where).toBe(true);
}

describe('what closes the village on the first morning', () => {
  for (const stage of ['road', 'lake', 'fight'] as const) {
    it(`stands there to be seen: nobody can walk out at the stage "${stage}"`, () => {
      const s = outside(stage);
      s.step(80);
      const tiles = reach(s.g);
      expect(tiles.length).toBeGreaterThan(stage === 'fight' ? 25 : 150);
      const out = tiles.filter(([x, y]) => !openingAllows(stage, x + 0.5, y + 0.5));
      expect(out).toEqual([]);
      const screens = new Set(tiles.map(([x, y]) => s.g.roomAt(x * TILE + 8, y * TILE + 8)!.id));
      expect([...screens].sort()).toEqual(stage === 'fight' ? ['J10'] : [...OPENING_SCREENS].sort());
    });

    it(`leaves him free after leaning on every edge of it at the stage "${stage}"`, () => {
      const s = outside(stage);
      const g = s.g;
      g.cheats.invincible = true;
      s.step(80);
      const w = guard(s);
      const tiles = reach(g);
      const inside = new Set(tiles.map(([x, y]) => `${x},${y}`));
      // Every tile from which the next one is another world, and every way it can be pushed at.
      for (const [x, y] of tiles) {
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          if (inside.has(`${x + dx},${y + dy}`) || openingAllows(stage, x + dx * 1.5 + 0.5, y + dy * 1.5 + 0.5)) continue;
          for (const how of ['walk', 'roll', 'strike'] as const) {
            if (g.map.id !== 'overworld') return;
            s.place(x, y);
            s.step(2);
            if (g.script.active) break;
            for (let i = 0; i < 40; i++) s.step(1, { x: dx, y: dy }, how === 'roll' && i === 2 ? ['dodge'] : how === 'strike' && i % 20 === 2 ? ['melee'] : []);
            if (g.script.active) watchScene(s);
            // And back again.
            const px = g.p.x;
            const py = g.p.y;
            if (tileFree(g, x - dx, y - dy)) {
              s.step(30, { x: -dx, y: -dy });
              expect(Math.hypot(g.p.x - px, g.p.y - py), `stuck at ${x},${y} after ${how} to ${dx},${dy}`).toBeGreaterThan(6);
            }
          }
          g.p.hold = false;
          if (openingStage(g) !== stage) return;
        }
      }
      expect(w.bad).toEqual([]);
      // Not one box of text came up by itself.
      expect(w.said).toEqual([]);
      g.cheats.invincible = false;
    });
  }

  it('is gone when the opening is over: the ways are open to the wand', () => {
    const s = fresh();
    playOpening(s);
    s.step(5);
    const left = s.g.actors.filter((a) => !a.off && a.type === 'critter' && ['sheep', 'goose', 'thorn', 'spot'].includes(String(a.props.kind)));
    expect(left.map((a) => a.id)).toEqual([]);
    const north = screenOrigin('H9');
    expect([6, 7, 8].every((x) => tileFree(s.g, north.x + x, north.y))).toBe(true);
    const brush = s.g.actor('gate_brush_j10e')!;
    s.place(brush.ent!.x - 1, brush.ent!.y);
    face(s, 'right');
    s.press('melee');
    s.step(20);
    expect(s.g.actor('gate_brush_j10e')).toBeUndefined();
  });

  it('is cut by nothing while the first fight is on', () => {
    const s = outside('fight');
    s.g.cheats.invincible = true;
    s.step(60);
    const brush = s.g.actor('gate_brush_j10e')!;
    s.place(brush.ent!.x - 1, brush.ent!.y);
    face(s, 'right');
    for (let i = 0; i < 6; i++) {
      s.press('melee');
      s.step(24);
    }
    expect(s.g.actor('gate_brush_j10e')).toBeDefined();
    expect(tileFree(s.g, brush.ent!.x, brush.ent!.y)).toBe(false);
  });
});

describe('the hero who goes the other way', () => {
  it('finds sheep in the lane, and a man who never gets to seven', () => {
    const s = outside('road');
    const g = s.g;
    const o = screenOrigin('H9');
    expect(walkTo(s, [o.x + 7, o.y + 4])).toBe(true);
    const w = guard(s);
    const words = new Set<string>();
    for (let i = 0; i < 60 * 14; i++) {
      s.step(1);
      for (const f of g.fx) if (f.kind === 'word') words.add(String(f.text));
    }
    expect([...words].sort()).toEqual(['1', '2', '3', '4', '5', '6', 'z']);
    face(s, 'up');
    for (let i = 0; i < 3; i++) {
      s.press('interact');
      watchScene(s);
    }
    expect(new Set(w.said).size).toBe(w.said.length);
    expect(w.said.length).toBeGreaterThanOrEqual(4);
    // Leaning on a sheep has an answer, and does not move it.
    expect(walkTo(s, [o.x + 6, o.y + 3])).toBe(true);
    const y = g.p.y;
    let baa = 0;
    for (let i = 0; i < 120; i++) {
      s.step(1, { x: 0, y: -1 });
      if (g.sfx.includes('baa')) baa++;
    }
    expect(y - g.p.y).toBeLessThan(TILE);
    expect(baa).toBeGreaterThan(0);
    expect(w.bad).toEqual([]);
  });

  it('is told something new by everybody the second and the third time', () => {
    const s = outside('road');
    const g = s.g;
    const people = g.actors.filter((a) => a.type === 'npc' && !a.off && a.id !== 'old_man' && a.room !== null && OPENING_SCREENS.includes(a.room));
    expect(people.length).toBeGreaterThanOrEqual(6);
    const folk = [...people.map((a) => String(a.props.script))];
    for (const id of ['wb_home', 'wb_elder', 'wb_store', 'wb_tackle', 'wb_boatshop', 'wb_house1']) for (const e of MAPS.get(id)!.entities) if (e.type === 'npc') folk.push(String(e.props.script));
    for (const script of folk) {
      const said: string[] = [];
      for (let i = 0; i < 5; i++) {
        g.run(script);
        for (let n = 0; n < 4000 && g.script.active; n++) {
          const d = g.script.dialog;
          if (d?.options) {
            // Talk, or no thanks to an errand.
            s.step(1, { x: 0, y: 1 });
            s.step(1);
          } else if (d) {
            const line = d.pages.flat().join(' ');
            if (said[said.length - 1] !== line) said.push(line);
          }
          if (d) s.press('interact');
          else s.step(1);
        }
        if (g.mode !== 'play') {
          g.ui.open('none');
          g.mode = 'play';
        }
      }
      expect(new Set(said).size, `${script}: ${said.join(' / ')}`).toBeGreaterThanOrEqual(3);
    }
  });

  it('is fetched by the dog: he comes, barks, runs a few steps the right way and looks round', () => {
    const s = outside('road');
    const g = s.g;
    expect(walkTo(s, [screenOrigin('G10').x + 5, screenOrigin('G10').y + 5])).toBe(true);
    const w = guard(s);
    let led = 0;
    for (let i = 0; i < 60 * 60; i++) {
      s.step(1);
      if (g.dog!.fetch?.phase === 'wait' && g.dog!.x > g.p.x + 24) led++;
    }
    expect(led).toBeGreaterThan(60);
    // Two or three times in a minute, further and further apart.
    expect(w.barks.length).toBeGreaterThanOrEqual(2);
    expect(w.barks.length).toBeLessThanOrEqual(4);
    const gaps = w.barks.slice(1).map((b, i) => b - w.barks[i]!);
    for (let i = 1; i < gaps.length; i++) expect(gaps[i]!).toBeGreaterThan(gaps[i - 1]!);
    expect(w.bad).toEqual([]);
    // Asked, he shows it at once.
    s.step(200);
    const [hx, hy] = [g.p.x, g.p.y];
    g.dog!.fetch = null;
    g.p.facing = g.dog!.x > hx ? 'right' : 'left';
    g.run('dog_talk');
    watchScene(s);
    expect([g.p.x, g.p.y]).toEqual([hx, hy]);
  });

  it('does not get out of bed: the dog goes to the door, and Nell holds it open', () => {
    const s = fresh();
    const g = s.g;
    playOpening(s, 'road');
    expect(g.map.id).toBe('wb_home');
    const w = guard(s);
    const door = g.transitions[0]!;
    let there = 0;
    for (let i = 0; i < 60 * 120; i++) {
      s.step(1);
      if (Math.hypot(g.dog!.x - door.x * TILE - 2, g.dog!.y - (door.y - 1) * TILE - 4) < 6) there++;
    }
    expect(there).toBeGreaterThan(300);
    expect(w.barks.length).toBeLessThanOrEqual(4);
    // Back to bed? No.
    const bed = g.actor('bed')!;
    walkTo(s, [bed.ent!.x, bed.ent!.y + 1]);
    face(s, 'up');
    s.press('interact');
    expect(watchScene(s).said.join(' ')).toContain("That's my blanket!");
    // Nell has had enough.
    for (let i = 0; i < 4; i++) {
      g.run('town_wb_home_nell');
      watchScene(s);
    }
    const nell = g.actor('nell')!;
    expect(Math.hypot(nell.x / TILE - door.x, nell.y / TILE - door.y)).toBeLessThan(2);
    expect(w.bad).toEqual([]);
    finish(s, 'a morning in bed');
  });
});

describe('the old man on the bridge', () => {
  it('waits, and then comes to the hero wherever he stands in the village', () => {
    const base = outside('road');
    const all = reach(base.g).filter(([x, y]) => !base.g.transitions.some((t) => x >= t.x && x < t.x + t.w && y >= t.y && y < t.y + t.h) && base.g.roomAt(x * TILE, y * TILE)!.id !== 'I10' && base.g.roomAt(x * TILE, y * TILE)!.id !== 'J10');
    const step = Math.ceil(all.length / 14);
    for (let n = 0; n < all.length; n += step) {
      const s = outside('road');
      const g = s.g;
      const [x, y] = all[n]!;
      s.place(x, y);
      const w = guard(s);
      g.morning.out = PATIENCE - 2;
      for (let i = 0; i < 60 * 60 && !g.script.active; i++) s.step(1);
      const where = `standing at ${x},${y}`;
      expect(g.script.active, where).toBe(true);
      const spots: string[] = [];
      const log = newLog();
      watchScene(s, log, () => {
        if (g.script.dialog) {
          const at: [string, number, number][] = [['hero', g.p.x + 5, g.p.y + 4], ['dog', g.dog!.x + 6, g.dog!.y + 4], ['Oswin', g.actor('old_man')!.x + 8, g.actor('old_man')!.y + 6]];
          for (const [who, px, py] of at) {
            if (g.terrainAtPx(px, py) !== TERRAIN.floor) spots.push(`${who} stands in ${g.terrainAtPx(px, py)}`);
            for (const [other, ox, oy] of at) if (who < other && Math.hypot(ox - px, oy - py) < 9) spots.push(`${who} on ${other}`);
          }
        }
        return false;
      });
      expect(log.said[0], where).toContain('Excuse me! Do you live around here?');
      expect(spots, where).toEqual([]);
      expect(openingStage(g), where).toBe('lake');
      // He goes up the road, and there are sheep in it.
      s.step(60 * 25);
      const man = g.actor('old_man')!;
      expect([Math.round(man.x / TILE), Math.floor(man.y / TILE)], where).toEqual([screenOrigin('H9').x + 8, screenOrigin('H9').y + 4]);
      expect(w.bad, where).toEqual([]);
      if (n === 0) finish(s, where);
    }
  });

  it('comes into the picture of a hero who stands at the edge of it', () => {
    const s = outside('road');
    const g = s.g;
    const home = g.actor('old_man')!;
    const at = [home.x, home.y] as const;
    const rim = reach(g).filter(([x, y]) => {
      const r = g.roomAt(x * TILE + 8, y * TILE + 8)!;
      const [ox, oy] = [x - r.x / TILE, y - r.y / TILE];
      return !['I10', 'J10'].includes(r.id) && (ox === 0 || oy === 0 || ox === 9 || oy === 8) && !g.transitions.some((t) => x >= t.x && x < t.x + t.w && y >= t.y && y < t.y + t.h);
    });
    expect(rim.length).toBeGreaterThan(15);
    for (const [x, y] of rim) {
      g.actor('old_man')!.x = at[0];
      g.actor('old_man')!.y = at[1];
      g.morning = { out: PATIENCE - 1, coming: false, leaving: false, path: [], think: 0 };
      s.place(x, y);
      for (let i = 0; i < 60 * 30 && !g.script.active; i++) s.step(1);
      const man = g.actor('old_man')!;
      expect(g.script.active, `standing at ${x},${y}, the old man at ${(man.x / TILE).toFixed(1)},${(man.y / TILE).toFixed(1)}`).toBe(true);
      expect(g.roomAt(man.x + 8, man.y + 6)).toBe(g.room);
      g.script.abort(g);
      g.marks.clear();
    }
  });

  it('shuts nobody in while he waits by the sheep, wherever the hero was when he came', () => {
    const s = outside('road');
    const g = s.g;
    const lane = screenOrigin('H9');
    const all = reach(g).filter(([x, y]) => !openingAllows('fight', x + 0.5, y + 0.5) && !g.transitions.some((t) => x >= t.x && x < t.x + t.w && y >= t.y && y < t.y + t.h));
    g.setFlag('op.met');
    g.morning.leaving = true;
    const man = g.actor('old_man')!;
    for (const [x, y] of all) {
      // He comes up the lane, and the hero is there already.
      man.x = (lane.x + 8) * TILE;
      man.y = (lane.y + 6) * TILE + TILE - man.h;
      man.d.waits = false;
      g.morning.path = [];
      s.place(x, y);
      for (let i = 0; i < 400 && !man.d.waits; i++) s.step(1);
      s.step(5);
      expect(man.d.waits, `at ${x},${y}`).toBe(true);
      const n = reach(g).length;
      if (n > 100) continue;
      throw new Error(`shut in at ${x},${y}: ${n} tiles`);
    }
    // And on foot: out from beside Wat, past him.
    s.place(lane.x + 8, lane.y + 3);
    s.step(120);
    expect(g.p.y / TILE).toBeLessThan(lane.y + 4);
    s.step(60, { x: 0, y: 1 });
    expect(g.p.y / TILE).toBeGreaterThan(lane.y + 5);
    s.step(10);
    expect(man.solid).toBe(true);
    // (Leaning on him from below, he lets by as well.)
    s.step(90, { x: 0, y: -1 });
    expect(g.p.y / TILE).toBeLessThan(lane.y + 4);
  });

  it('is not kept from him by somebody standing in the only gap', () => {
    const s = outside('road');
    const g = s.g;
    const o = screenOrigin('G11');
    s.place(o.x + 4, o.y + 7);
    s.step(2);
    const robin = g.actor('npc_5')!;
    g.morning.out = PATIENCE;
    const man = g.actor('old_man')!;
    man.x = (o.x + 6) * TILE;
    man.y = (o.y + 5) * TILE + 4;
    for (let i = 0; i < 60 * 8 && !g.script.active; i++) {
      robin.x = (o.x + 5) * TILE;
      robin.y = (o.y + 5) * TILE + 4;
      s.step(1);
    }
    expect(watchScene(s).said[0]).toContain('Excuse me! Do you live around here?');
    expect(openingStage(g)).toBe('lake');
  });

  it('is by the sheep when he is followed, and has something to say', () => {
    const s = outside('road');
    const g = s.g;
    const o = screenOrigin('H9');
    // He is on his way while the hero still calls the dog back: every frame from the bridge on is looked at.
    const seen = new Set<string>();
    const raw = s.step;
    s.step = (...how) => {
      raw(...how);
      const m = g.actor('old_man')!;
      if (g.morning.leaving && !m.off && m.room !== null) seen.add(g.roomAt(m.x + 8, m.y + 6)!.id);
    };
    playOpening(s, 'lake');
    if (g.script.active) watchScene(s);
    // Right behind him.
    walkTo(s, [o.x + 8, o.y + 6]);
    expect([...seen]).toEqual(expect.arrayContaining(['H10', 'H9']));
    s.step(60 * 4);
    walkTo(s, [o.x + 8, o.y + 5]);
    face(s, 'up');
    const said: string[] = [];
    for (let i = 0; i < 3; i++) {
      s.press('interact');
      said.push(watchScene(s).said.join(' '));
    }
    expect(new Set(said).size).toBe(3);
    expect(said[2]).toMatch(/You go on ahead/);
    finish(s, 'after following Oswin');
  });

  it('cannot be passed by: whoever runs to the bridge while he is in the village meets him there', () => {
    const s = outside('road');
    const g = s.g;
    g.morning.out = PATIENCE;
    const o = screenOrigin('G11');
    walkTo(s, [o.x + 6, o.y + 3], { tick: () => {
      if (g.script.active) throw new Error('too soon');
    }, maxFrames: 60 * 6 });
    // He is somewhere in the village now. (Out of sight, for this.)
    const man = g.actor('old_man')!;
    man.x = screenOrigin('G10').x * TILE + 80;
    man.y = screenOrigin('G10').y * TILE + 4 * TILE + 4;
    const b = screenOrigin('I10');
    s.place(b.x, b.y + 5);
    for (let i = 0; i < 600 && !g.script.active; i++) s.step(1, { x: 1, y: 0 });
    expect(watchScene(s).said[0]).toContain('Excuse me! Do you live around here?');
    expect(openingStage(g)).toBe('lake');
    finish(s, 'over the bridge');
  });

  it('is at the door when the hero has spent the morning in other people\'s houses', () => {
    const s = outside('road');
    const g = s.g;
    g.enterMap('wb_store', 'door');
    s.step(60 * (PATIENCE + 3));
    walkTo(s, [g.transitions[0]!.x, g.transitions[0]!.y]);
    for (let i = 0; i < 60 * 12 && !g.script.active; i++) s.step(1);
    expect(g.map.id).toBe('overworld');
    expect(watchScene(s).said[0]).toContain('Excuse me! Do you live around here?');
  });
});

describe('a careless morning', () => {
  for (const seed of [3, 17, 58, 104, 211, 377]) {
    it(`any button, any way, any door (seed ${seed})`, () => {
      const s = fresh();
      const w = guard(s);
      mess(s, 60 * 150, seed, () => !openingActive(s.g));
      expect(w.bad).toEqual([]);
      if (openingActive(s.g)) finish(s, `seed ${seed}`);
      expect(mainGoal(s.g).id).not.toMatch(/^op\./);
    });
  }
  for (const [stage, seed] of [['lake', 7], ['lake', 90], ['fight', 7], ['fight', 23], ['fight', 61]] as [OpeningStage, number][]) {
    it(`from the stage "${stage}" (seed ${seed})`, () => {
      const s = outside(stage as 'lake');
      const w = guard(s);
      mess(s, 60 * 120, seed, () => !openingActive(s.g));
      expect(w.bad).toEqual([]);
      if (openingActive(s.g)) finish(s, `${stage}, seed ${seed}`);
    });
  }
});

describe('the hero who will not fight', () => {
  it('is found by every one of them, wherever he stands', () => {
    const o = screenOrigin('J10');
    for (let foe = 0; foe < FIRST_FOES.length; foe++) {
      for (const [x, y] of [[1, 2], [1, 6], [2, 7], [8, 7]] as const) {
        const s = outside('fight');
        const g = s.g;
        for (let i = 1; i <= foe; i++) g.setFlag(`op.foe${i}`);
        g.first = null;
        const hp = g.save.hp;
        for (let i = 0; i < 60 * 40 && g.save.hp === hp; i++) {
          if (Math.hypot(g.p.x - (o.x + x) * TILE, g.p.y - (o.y + y) * TILE) > 20) s.place(o.x + x, o.y + y);
          s.step(1);
        }
        expect(g.save.hp, `${FIRST_FOES[foe]} against somebody at ${x},${y}`).toBeLessThan(hp);
      }
    }
  });

  it('gets an easier first one too after two defeats', () => {
    const beaten = (lost: number): number => {
      const s = outside('fight');
      const g = s.g;
      for (let i = 1; i <= lost; i++) g.setFlag(`op.lost${i}`);
      g.first = null;
      let n = 0;
      while (!g.p.dead && n < 60 * 90) {
        s.step(1);
        n++;
      }
      expect(g.p.dead).toBe(true);
      expect(g.first!.foe).toBe(0);
      return n;
    };
    expect(beaten(2)).toBeGreaterThan(beaten(0) * 1.4);
  });

  it('cannot hide from the second one after he has hit it once', () => {
    const s = outside('fight');
    const g = s.g;
    const o = screenOrigin('J10');
    g.setFlag('op.foe1');
    g.first = null;
    for (let i = 0; i < 600 && g.actor(FOE_ID)?.d.there !== true; i++) s.step(1);
    g.damage(g.actor(FOE_ID)!, 1);
    expect(g.actor(FOE_ID)!.hp).toBe(1);
    s.place(o.x + 1, o.y + 7);
    s.step(2);
    const hp = g.save.hp;
    let n = 0;
    for (; n < 60 * 40 && g.save.hp === hp; n++) s.step(1);
    expect(g.save.hp).toBeLessThan(hp);
    // Its prompt comes back too.
    expect(g.first!.idle).toBeGreaterThan(5);
  });

  it('goes on with the one that beat him, and after two defeats they give him time', () => {
    const s = outside('fight');
    const g = s.g;
    const until = (what: () => boolean): void => {
      for (let i = 0; i < 60 * 200 && !what(); i++) s.step(1);
      expect(what()).toBe(true);
    };
    until(() => g.actor(FOE_ID) !== undefined);
    // The first one falls. Then he puts his hands in his pockets.
    g.damage(g.actor(FOE_ID)!, 99);
    until(() => g.first?.foe === 1);
    const tele: number[] = [];
    for (let n = 0; n < 3; n++) {
      until(() => g.ui.screen === 'gameover');
      s.step(60);
      s.press('interact');
      s.step(2);
      until(() => g.actor(FOE_ID) !== undefined);
      expect(g.first!.foe).toBe(1);
      expect(g.first!.gentle).toBe(n >= 1);
      until(() => g.actor(FOE_ID)!.state === 'windup');
      let f = 0;
      while (g.actor(FOE_ID)!.state === 'windup' && f < 200) {
        s.step(1);
        f++;
      }
      tele.push(f);
    }
    expect(tele[2]!).toBeGreaterThan(tele[0]! * 1.4);
    finish(s, 'after three defeats');
  });
});
