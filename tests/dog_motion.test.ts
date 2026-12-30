// How the dog moves, frame by frame: over the whole opening, over long walks
// about the country, through scenes. He never flickers between standing and
// going or from one facing to another, never jumps, never stands in a wall.

import { describe, expect, it } from 'vitest';
import { TILE, VIEW_H, VIEW_W } from '../src/core/config';
import { cellIndex, createEmptyMap, setTile, TERRAIN, type GameMap } from '../src/core/mapFormat';
import { dogPicture } from '../src/game/dog';
import { inPicture } from '../src/game/dogwalk';
import { Game } from '../src/game/game';
import { dogWay, openingStage } from '../src/game/opening';
import { OBJECTS } from '../src/platform/art/objects';
import { DOG_FRAME } from '../src/platform/art/dog';
import { Pix } from '../src/platform/art/draw';
import { drive, openMap, shippedMaps, sim, walkTo, type Sim } from './helpers';
import { playOpening, watchScene } from './opening_play';

const MAPS = shippedMaps();
const setTerrain = (m: GameMap, x: number, y: number, k: number): void => void (m.collision[cellIndex(m, x, y)] = k);

function fresh(): Sim {
  const g = new Game(MAPS, { startMap: 'overworld', startSpawn: 'start' });
  const s = drive(g);
  g.newGame('Finn', 'Biscuit');
  g.ui.open('none');
  g.mode = 'play';
  return s;
}

/** Everything that would look wrong, written down as it happens. */
interface Watch { frames: number; went: number; bad: string[]; led: number }
function watch(s: Sim): Watch {
  const g = s.g;
  const w: Watch = { frames: 0, went: 0, bad: [], led: 0 };
  let was: { dog: unknown; x: number; y: number; px: number; py: number; facing: string; moving: boolean; speed: number; shown: boolean } | null = null;
  let turned = -99;
  let changes: number[] = [];
  let step: { x: number; y: number; at: number }[] = [];
  let leapt = false;
  let pic = { name: '', since: 0, shown: false };
  const raw = s.step;
  s.step = (n = 1, m, h) => {
    for (let i = 0; i < n; i++) {
      raw(1, m, h);
      const d = g.dog;
      w.frames++;
      const f = w.frames;
      const note = (what: string): void => void w.bad.push(`${what} (frame ${f}, ${g.map.id}, dog ${Math.round(d!.x)},${Math.round(d!.y)}, hero ${Math.round(g.p.x)},${Math.round(g.p.y)}${g.script.active ? ', in a scene' : ''})`);
      if (!d) {
        was = null;
        continue;
      }
      const shown = inPicture(g, d) && !g.fade && g.script.dark < 1 && !g.cinema.covers(g);
      if (was && was.dog === d) {
        const came = Math.hypot(d.x - was.x, d.y - was.y);
        if (came > 3) {
          // Put down somewhere: only where nobody sees it.
          if (shown && was.shown) note(`jumps ${came.toFixed(1)} px`);
          changes = [];
          step = [];
        } else {
          w.went += came;
          if (!d.leap && !leapt && Math.abs(d.speed - was.speed) > 40) note(`speed from ${was.speed.toFixed(0)} to ${d.speed.toFixed(0)}`);
          if (d.facing !== was.facing) {
            if (f - turned < 8) note(`turns twice in ${f - turned} frames`);
            turned = f;
          }
          if (d.moving !== was.moving) {
            changes = [...changes.filter((c) => f - c < 60), f];
            if (changes.length > 2) note(`starts and stops ${changes.length} times in a second`);
          }
          // The pixel he is drawn on never goes to and fro.
          for (const k of ['x', 'y'] as const) {
            const by = k === 'x' ? d.px - was.px : d.py - was.py;
            if (by === 0) continue;
            const last = step.filter((o) => f - o.at < 12 && o[k] !== 0).map((o) => Math.sign(o[k]));
            const back = last.lastIndexOf(-Math.sign(by));
            if (back > 0 && last.lastIndexOf(Math.sign(by), back) >= 0) note(`trembles along ${k}`);
            step = [...step.filter((o) => f - o.at < 12), { x: k === 'x' ? by : 0, y: k === 'y' ? by : 0, at: f }];
          }
          if (Math.hypot(d.px - d.x, d.py - d.y) > 2.2) note('is drawn beside himself');
          if (!d.moving && came > 0.61) note('slides while he stands');
        }
      }
      // No picture of him flashes up and is gone again. (In the water he has only the one.)
      const wet = g.terrainAtPx(d.x + 6, d.y + 4) === TERRAIN.deep;
      // (A pose the scene holds for him lasts as long as the scene wants, and ends when it wants.)
      const name = wet ? 'swim' : (!d.moving && g.script.poses.has('dog') && 'scene') || dogPicture(d);
      if (!was || was.dog !== d || pic.name === 'scene' || name === 'scene') pic = { name, since: -99, shown };
      else if (name !== pic.name) {
        if (f - pic.since < 6 && pic.shown && shown && pic.name !== 'swim' && name !== 'swim') note(`shows "${pic.name}" for ${f - pic.since} frames, then "${name}"`);
        // (Out of the water he is on his feet already.)
        pic = { name, since: pic.name === 'swim' ? -99 : f, shown };
      }
      const on = g.terrainAtPx(d.x + 6, d.y + 4);
      if (!d.leap && (on === TERRAIN.solid || on === TERRAIN.pit || on === TERRAIN.lava || on === TERRAIN.current)) note(`stands in terrain ${on}`);
      // Running ahead he is always in the picture with the hero.
      if (d.ahead && dogWay(g) && !g.slide && !g.script.active && !g.fade) {
        w.led++;
        if (d.x < g.cam.x - 1 || d.x + 12 > g.cam.x + VIEW_W + 1 || d.y < g.cam.y - 1 || d.y + 8 > g.cam.y + VIEW_H + 1) if (d.ahead.wait > 0) note('waits out of the picture');
      }
      leapt = d.leap !== null;
      was = { dog: d, x: d.x, y: d.y, px: d.px, py: d.py, facing: d.facing, moving: d.moving, speed: d.speed, shown };
    }
  };
  return w;
}

/** A small generator of our own, so every walk is the same walk each time. */
const dice = (seed: number) => (): number => {
  seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
  return (seed >>> 8) / 16777216;
};

/** Wander about like somebody who does not know where he wants to go: long ways, short steps, stops, rolls. */
function wander(s: Sim, frames: number, seed: number): void {
  const r = dice(seed);
  const g = s.g;
  for (let n = 0; n < frames; ) {
    if (g.script.active || g.fade) {
      s.press('interact');
      n += 2;
      continue;
    }
    if (g.mode !== 'play') {
      g.ui.open('none');
      g.mode = 'play';
    }
    const kind = r();
    const len = kind < 0.2 ? 4 + Math.floor(r() * 10) : 20 + Math.floor(r() * 80);
    const move = kind > 0.8 ? { x: 0, y: 0 } : { x: Math.floor(r() * 3) - 1, y: Math.floor(r() * 3) - 1 };
    for (let i = 0; i < len && !g.script.active && !g.fade; i++) s.step(1, move, kind > 0.7 && kind < 0.8 && i === 5 ? ['dodge'] : []);
    n += len;
  }
}

describe('the dog on the first morning', () => {
  it('moves like a dog from the bed to the lake and through every scene', () => {
    const s = fresh();
    s.g.cinema.live = true; // (The scenes take their time, as they do on a screen.)
    const w = watch(s);
    playOpening(s);
    expect(w.bad).toEqual([]);
    expect(w.went).toBeGreaterThan(500);
    expect(w.led).toBeGreaterThan(120);
  });

  it('runs ahead in bursts, waits, and only goes on when the hero comes near', () => {
    const s = fresh();
    const g = s.g;
    playOpening(s, 'road');
    walkTo(s, [5, 8]);
    s.step(60);
    expect(g.map.id).toBe('overworld');
    const w = watch(s);
    // He runs off, and then he stays where he is and looks at the hero, however long it takes.
    s.step(90);
    const at = { x: g.dog!.x, y: g.dog!.y };
    expect(Math.hypot(at.x - g.p.x, at.y - g.p.y)).toBeGreaterThan(44);
    s.step(600);
    expect([g.dog!.x, g.dog!.y]).toEqual([at.x, at.y]);
    expect(g.dog!.facing).toBe('left');
    // A little nearer, and on he goes.
    const barks = g.sfx.filter((x) => x === 'bark').length;
    expect(barks).toBeGreaterThan(0);
    // The hero stops, turns back, rolls, dithers. None of it makes him nervous.
    s.step(20, { x: 0, y: 1 });
    for (const [n, x, y] of [[50, 1, 0], [40, 0, 0], [30, -1, 0], [6, 1, 0], [6, -1, 0], [6, 1, 0], [20, 0, 0], [40, 1, 1], [40, 1, -1], [3, 1, 0], [3, 0, 0], [3, 1, 0], [3, 0, 0], [40, 1, 0]] as const) if (!g.script.active) s.step(n, { x, y });
    expect(g.dog!.x).toBeGreaterThan(at.x);
    expect(w.bad).toEqual([]);
    expect(w.led).toBeGreaterThan(600);
  });

  it('is ahead of a hero who simply walks on, and never runs through him', () => {
    for (const pause of [0, 40, 300]) {
      const s = fresh();
      const g = s.g;
      playOpening(s, 'road');
      walkTo(s, [5, 8]);
      s.step(30 + pause);
      const w = watch(s);
      let ahead = 0;
      let all = 0;
      let on = 0;
      const look = (): void => {
        if (g.script.active || g.fade || !g.dog) return;
        all++;
        if (g.dog.x > g.p.x + 12) ahead++;
        if (Math.abs(g.dog.x + 1 - g.p.x) < 9 && Math.abs(g.dog.y - g.p.y) < 9) on++;
      };
      const man = g.map.entities.find((e) => e.id === 'old_man')!;
      for (let i = 0; i < 600 && !g.script.active; i++) {
        s.step(1, { x: 1, y: g.p.y < 85 * TILE + 8 ? 1 : 0 });
        look();
      }
      expect(g.script.active, 'they meet').toBe(true);
      watchScene(s);
      const spot = g.map.entities.find((e) => e.id === 'intro_fish')!;
      expect(walkTo(s, [spot.x, spot.y], { maxFrames: 2000, tick: look })).toBe(true);
      expect(g.p.x / TILE).toBeGreaterThan(man.x);
      expect(ahead / all, `after ${pause}`).toBeGreaterThan(0.8);
      expect(on).toBe(0);
      expect(w.bad).toEqual([]);
    }
  });

  it('comes back when the hero goes elsewhere, and then leads on again', () => {
    const s = fresh();
    const g = s.g;
    playOpening(s, 'road');
    walkTo(s, [5, 8]);
    s.step(120);
    const w = watch(s);
    expect(walkTo(s, [68, 86], { maxFrames: 3000 })).toBe(true);
    expect(g.dog!.ahead).toBeNull();
    s.step(60);
    expect(Math.hypot(g.dog!.x - g.p.x, g.dog!.y - g.p.y)).toBeLessThan(30);
    expect(walkTo(s, [75, 86], { maxFrames: 3000 })).toBe(true);
    s.step(80);
    expect(g.dog!.ahead).not.toBeNull();
    expect(g.dog!.x).toBeGreaterThan(g.p.x + 20);
    expect(w.bad).toEqual([]);
  });

  it('is on his marks when the talking starts', () => {
    const s = fresh();
    playOpening(s, 'lake');
    if (s.g.script.active) watchScene(s);
    expect(openingStage(s.g)).toBe('lake');
    const spot = s.g.map.entities.find((e) => e.id === 'intro_fish')!;
    walkTo(s, [spot.x, spot.y]);
    s.step(40);
    s.g.run('opening_4');
    for (let i = 0; i < 400 && !s.g.script.dialog; i++) s.step(1);
    expect([s.g.dog!.x, s.g.dog!.y, s.g.dog!.moving]).toEqual([(spot.x + 1) * TILE + 2, spot.y * TILE + 4, false]);
  });
});

describe('the dog at the hero\'s heels', () => {
  it('stands beside the hero, not above him behind the hat, and goes round him to get there', () => {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const s = sim(openMap(40, 40, 20, 20), 'test', 's');
      s.step(20);
      const w = watch(s);
      for (let round = 0; round < 6; round++) {
        s.step(50 + round * 7, { x: dx, y: dy });
        let on = 0;
        for (let i = 0; i < 120; i++) {
          s.step(1);
          if (Math.abs(s.g.dog!.x + 1 - s.g.p.x) < 9 && Math.abs(s.g.dog!.y - s.g.p.y) < 7) on++;
        }
        expect(on).toBeLessThan(3);
        expect(Math.abs(s.g.dog!.x + 1 - s.g.p.x)).toBeGreaterThan(12);
        s.step(50 + round * 7, { x: -dx, y: -dy });
        s.step(120);
      }
      expect(w.bad).toEqual([]);
    }
  });

  it('sets off soon after a hero who goes on after a short stop', () => {
    const s = sim(openMap(60, 12, 4, 6), 'test', 's');
    s.step(120, { x: 1, y: 0 });
    const w = watch(s);
    let far = 0;
    for (let i = 0; i < 6; i++) {
      s.step(25 + i * 4);
      for (let n = 0; n < 70; n++) {
        s.step(1, { x: 1, y: 0 });
        far = Math.max(far, s.g.p.x - s.g.dog!.x);
      }
    }
    expect(far).toBeLessThan(52);
    expect(w.bad).toEqual([]);
  });

  it('keeps his eyes on an enemy, teeth out, behind the hero, and never sits down', () => {
    const m = openMap(24, 14, 6, 7);
    m.entities.push({ id: 'e', type: 'enemy', x: 9, y: 7, w: 1, h: 1, props: { kind: 'breach_ram' } });
    const s = sim(m, 'test', 's');
    s.g.cheats.invincible = true;
    s.step(5);
    const e = s.g.actor('e')!;
    e.def = { ...e.def!, ai: 'chase', speed: 0 };
    const w = watch(s);
    let growls = 0;
    for (let i = 0; i < 600; i++) {
      s.step(1);
      const d = s.g.dog!;
      expect(d.sit && dogPicture(d) === 'sit').toBe(false);
      if (dogPicture(d) === 'growl') {
        growls++;
        if (i > 90) expect(d.facing).toBe('right');
      }
    }
    expect(growls).toBeGreaterThan(400);
    expect(s.g.dog!.x).toBeLessThan(s.g.p.x);
    s.g.damage(e, 99);
    s.step(400);
    expect(dogPicture(s.g.dog!)).toBe('sit');
    expect(w.bad).toEqual([]);
  });

  const walks: [string, number, number, number][] = [['start', 74, 86, 11], ['by the lake, swimming', 93, 84, 23], ['the lane south of the village', 72, 93, 37], ['the north of the village', 73, 77, 41]];
  for (const [name, x, y, seed] of walks) {
    it(`a long walk without aim: ${name}`, () => {
      const s = sim(MAPS, 'overworld', 'start');
      s.g.cheats.invincible = true;
      s.place(x, y);
      s.step(40);
      const w = watch(s);
      wander(s, 9000, seed);
      expect(w.bad).toEqual([]);
      expect(w.went).toBeGreaterThan(1500);
    });
  }

  it('trots steadily behind a hero who walks steadily, at the same speed', () => {
    const s = sim(openMap(60, 12, 4, 6), 'test', 's');
    s.step(60, { x: 1, y: 0 });
    const d = s.g.dog!;
    for (let i = 0; i < 300; i++) {
      s.step(1, { x: 1, y: 0 });
      expect(d.moving).toBe(true);
      expect(d.facing).toBe('right');
      if (i > 60) {
        expect(Math.abs(d.speed - 64)).toBeLessThan(4);
        expect(d.run).toBe(false);
      }
    }
    expect(s.g.p.x - d.x).toBeGreaterThan(14);
    expect(s.g.p.x - d.x).toBeLessThan(28);
  });

  it('does not shake against the hero where the picture moves with them', () => {
    for (const move of [{ x: 1, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 }]) {
      const s = sim(openMap(70, 70, 12, 12), 'test', 's');
      s.step(140, move);
      const gaps = new Set<string>();
      for (let i = 0; i < 120; i++) {
        s.step(1, move);
        gaps.add(`${move.x ? s.g.dog!.px - Math.round(s.g.p.x) : 0},${move.y ? s.g.dog!.py - Math.round(s.g.p.y) : 0}`);
      }
      expect(gaps.size, JSON.stringify(move)).toBeLessThanOrEqual(2);
    }
  });

  it('goes round a wall, and along a lane one tile wide', () => {
    const m = openMap(24, 16, 4, 8);
    for (let y = 2; y < 14; y++) setTerrain(m, 8, y, TERRAIN.solid);
    for (let x = 9; x < 20; x++) {
      setTerrain(m, x, 1, TERRAIN.solid);
      setTerrain(m, x, 3, TERRAIN.solid);
    }
    const s = sim(m, 'test', 's');
    s.step(30);
    s.place(10, 8);
    const w = watch(s);
    s.step(200);
    expect(Math.hypot(s.g.dog!.x - s.g.p.x, s.g.dog!.y - s.g.p.y)).toBeLessThan(24);
    s.place(4, 0);
    s.step(260);
    expect(walkTo(s, [4, 2], { maxFrames: 600 })).toBe(true);
    s.place(15, 2);
    s.step(300);
    expect(Math.hypot(s.g.dog!.x - s.g.p.x, s.g.dog!.y - s.g.p.y)).toBeLessThan(24);
    expect(w.bad).toEqual([]);
  });

  it('goes round people, and does not stay where somebody stands', () => {
    const m = openMap(20, 12, 4, 5);
    m.entities.push({ id: 'n', type: 'npc', x: 9, y: 5, w: 1, h: 1, props: { look: 'villager' } });
    const s = sim(m, 'test', 's');
    s.step(30);
    const n = s.g.actor('n')!;
    s.place(13, 5);
    let on = 0;
    for (let i = 0; i < 200; i++) {
      s.step(1);
      if (Math.abs(s.g.dog!.x + 6 - n.x - 8) < 11 && Math.abs(s.g.dog!.y + 4 - n.y - 6) < 7) on++;
    }
    expect(on).toBe(0);
    expect(s.g.dog!.x).toBeGreaterThan(n.x + 16);
    n.x = s.g.dog!.x;
    n.y = s.g.dog!.y;
    s.step(120);
    expect(Math.abs(s.g.dog!.x + 6 - n.x - 8) >= 13 || Math.abs(s.g.dog!.y + 4 - n.y - 6) >= 9).toBe(true);
  });

  it('jumps down a ledge after the hero', () => {
    const m = openMap(12, 14, 5, 4);
    for (let x = 0; x < 12; x++) {
      setTerrain(m, x, 6, TERRAIN.solid);
      setTile(m, 'objects', x, 6, 'ledge_s');
    }
    const s = sim(m, 'test', 's');
    s.step(30);
    const w = watch(s);
    s.step(90, { x: 0, y: 1 });
    expect(s.g.p.y).toBeGreaterThan(7 * TILE);
    s.step(120);
    expect(s.g.dog!.y).toBeGreaterThan(7 * TILE - 4);
    expect(w.bad).toEqual([]);
  });

  it('waits where he cannot follow, and comes running once he is out of the picture', () => {
    const m: GameMap = createEmptyMap('test', '', 60, 9, 't');
    m.entities.push({ id: 's', type: 'spawn', x: 5, y: 4, w: 1, h: 1, props: {} });
    for (let y = 0; y < 9; y++) for (let x = 10; x < 14; x++) setTerrain(m, x, y, TERRAIN.solid);
    const s = sim(m, 'test', 's');
    s.step(20);
    s.place(15, 4);
    s.step(120);
    expect(s.g.dog!.x).toBeLessThan(10 * TILE);
    // (Wherever he is put, he is not seen appearing.)
    const w = watch(s);
    s.step(400, { x: 1, y: 0 });
    s.step(120);
    expect(Math.hypot(s.g.dog!.x - s.g.p.x, s.g.dog!.y - s.g.p.y)).toBeLessThan(30);
    expect(w.bad).toEqual([]);
  });
});

describe('what the dog does when nothing happens', () => {
  it('sits, has a sniff and lies down, and is up at once when the hero goes', () => {
    const s = sim(openMap(30, 20, 10, 10), 'test', 's');
    s.step(60, { x: 1, y: 0 });
    const d = s.g.dog!;
    const seen = new Set<string>();
    for (let i = 0; i < 60 * 27; i++) {
      s.step(1);
      seen.add(d.act?.name ?? (d.sit ? 'sit' : 'stand'));
    }
    expect([...seen]).toEqual(['stand', 'sit', 'sniff', 'lie']);
    const x = d.x;
    s.step(60, { x: 1, y: 0 });
    expect(d.act).toBeNull();
    expect(d.sit).toBe(false);
    expect(d.x).toBeGreaterThan(x + 20);
  });

  it('shakes himself when he comes out of the water', () => {
    const m = openMap(30, 12, 3, 5);
    for (let y = 0; y < 12; y++) for (let x = 6; x < 12; x++) setTerrain(m, x, y, TERRAIN.deep);
    const s = sim(m, 'test', 's');
    const w = watch(s);
    // At once, on the bank, while the hero walks on. Then he comes after him.
    let swam = 0;
    let shook = 0;
    for (let i = 0; i < 600; i++) {
      s.step(1, i < 480 ? { x: 1, y: 0 } : { x: 0, y: 0 });
      const d = s.g.dog!;
      if (d.wet) swam++;
      if (d.act?.name !== 'shake') continue;
      shook++;
      expect(d.x).toBeGreaterThan(12 * TILE - 7);
      expect(d.x).toBeLessThan(14.5 * TILE);
    }
    expect(swam).toBeGreaterThan(60);
    expect(shook).toBeGreaterThan(20);
    expect(s.g.dog!.wet).toBe(false);
    expect(Math.hypot(s.g.dog!.x - s.g.p.x, s.g.dog!.y - s.g.p.y)).toBeLessThan(30);
    expect(w.bad).toEqual([]);
  });

  it('walks to what is buried and only then digs', () => {
    const m = openMap(20, 12, 4, 5);
    m.entities.push({ id: 'dig_1', type: 'dig', x: 8, y: 5, w: 1, h: 1, props: { item: 'crowns:5' } });
    const s = sim(m, 'test', 's');
    s.step(20);
    const w = watch(s);
    walkTo(s, [7, 5]);
    s.step(60);
    s.g.p.facing = 'right';
    s.press('interact');
    s.step(150);
    expect(s.g.flag('got.test.dig_1')).toBe(true);
    expect(w.bad).toEqual([]);
  });
});

it('birds that have flown up fly off while people talk', () => {
  const m = openMap(24, 14, 6, 7);
  m.entities.push({ id: 'b', type: 'critter', x: 9, y: 7, w: 1, h: 1, props: { kind: 'bird' } });
  const s = sim(m, 'test', 's');
  const b = s.g.actor('b')!;
  for (let i = 0; i < 120 && b.d.away !== true; i++) s.step(1, { x: 1, y: 0 });
  expect(b.d.away).toBe(true);
  s.g.say('', 'A bird!');
  s.step(1);
  expect(s.g.script.active).toBe(true);
  const x = b.x;
  s.step(60);
  expect(s.g.script.active).toBe(true);
  expect(Math.abs(b.x - x)).toBeGreaterThan(40);
});

describe('the pictures of the dog', () => {
  it('turns his back to us in every pose he takes facing up', () => {
    const cream = '#f6e3bc';
    for (const id of ['dog:sit', 'dog:wag', 'dog:paw', 'dog:paws', 'dog:away', 'dog:low', 'dog:growl', 'dog:sniff']) {
      for (const f of [2, 3]) {
        const p = new Pix(DOG_FRAME.w, DOG_FRAME.h);
        OBJECTS[id]!.paint(p, f);
        let belly = 0;
        for (let y = 14; y < 17; y++) for (let x = 10; x < 14; x++) if (p.get(x, y) === cream) belly++;
        expect(belly, `${id} ${f}`).toBe(0);
      }
    }
  });

  const frame = (id: string, f: number): string => {
    const p = new Pix(DOG_FRAME.w, DOG_FRAME.h);
    OBJECTS[id]!.paint(p, f);
    return p.d.map((c) => c ?? '.').join();
  };
  const size = { w: DOG_FRAME.w, h: DOG_FRAME.h };
  it('has different steps to a trot and to a run, for every way he can face', () => {
    for (const id of ['dog:trot', 'dog:run']) {
      expect(OBJECTS[id]).toMatchObject({ ...size, frames: 32 });
      for (let k = 0; k < 4; k++) expect(new Set([0, 1, 2, 3, 4, 5, 6, 7].map((f) => frame(id, k * 8 + f))).size, `${id} ${k}`).toBeGreaterThanOrEqual(k < 2 ? 4 : 8);
    }
    for (const id of ['dog:sit', 'dog:lie', 'dog:wag', 'dog:shake']) {
      expect(OBJECTS[id]).toMatchObject({ ...size, frames: 8 });
      for (let k = 0; k < 4; k++) expect(frame(id, k * 2), `${id} ${k}`).not.toBe(frame(id, k * 2 + 1));
    }
  });
});
