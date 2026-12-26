// Scenes: the same end however they are left, time that waits for the reader, field direction from scripts, the
// "reduce flashes" setting, guardians' entrances, and pictures that really paint and are painted only once.

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SFX, TRACKS } from '../src/platform/audio/songs';
import { SIM_DT, TILE, VIEW_H, VIEW_W } from '../src/core/config';
import { installSoftCanvas, SoftCanvas } from '../src/game/cinema/preview/softcanvas';
import { play, sceneIds, shotFrame, shotIds, statesOf } from '../src/game/cinema/preview/render';
import { openReel, type Reel } from '../src/game/cinema/preview/reel';
import { checkWords } from '../src/game/cinema/check';
import { BAND, Cinema } from '../src/game/cinema/cinema';
import { SCENES } from '../src/game/cinema/scenes';
import { worstSecond } from '../src/game/cinema/safety';
import { BEDS } from '../src/game/cinema/sound';
import { Stage } from '../src/game/cinema/stage';
import { checkScene, layOut, type SceneDef } from '../src/game/cinema/types';
import type { ScriptStep } from '../src/game/types';
import { SHOTS } from '../src/platform/art/shots/index';
import { envFor, filmBackdrop, forgetShots, paintAhead, paintShot, prepare } from '../src/platform/art/shots/view';
import { renderGame } from '../src/platform/render';
import { shippedMaps } from './helpers';

installSoftCanvas();
const maps = shippedMaps();

const TEST: SceneDef = {
  id: 'test_scene',
  beats: [
    { shot: 'a1_lake', for: 2, look: { state: 'predawn' }, cues: [[0.5, 'sfx', 'peg'], [1, 'say', 'Oswin', 'One. {hero}.'], [1.5, 'caption', 'Later']] },
    {
      field: true, for: 3, in: 'dissolve',
      cues: [
        [0, 'spawn', 'guest', 'oswin', '@intro_fish:4:0', 'left'], [0.1, 'light', 'violet', 1], [0.2, 'go', 'guest', '@intro_fish:2:0', 20],
        [0.3, 'go', 'player', '@intro_fish:-1:0', 60], [1, 'say', '', 'Two.'], [1.5, 'prop', 'hat', 'oswin', '@intro_fish:3:1'], [2, 'camera', 'nudge', 20, 0, 0.5], [2.5, 'music', 'field'],
      ],
    },
    { black: true, for: 0.5 },
  ],
  end: [['set', 'test_scene_seen'], ['give', 'item:tonic_gold']],
};
beforeEach(() => { SCENES.test_scene = TEST; });
afterEach(() => { delete SCENES.test_scene; });

const reel = (steps: ScriptStep[], live = true): Reel => {
  const r = openReel(new Map(maps), []);
  r.g.cinema.live = live;
  r.g.run(steps);
  return r;
};
/** Run on until nothing is left to run. Lines are closed at once. */
function until(r: Reel, done: () => boolean, limit = 40): void {
  for (let i = 0; i < limit * 60 && !done(); i++) r.step(r.g.script.dialog && i % 4 === 0 ? ['interact'] : []);
  expect(done(), 'it came to an end').toBe(true);
}
const over = (r: Reel) => (): boolean => !r.g.script.active && !r.g.cinema.active;
const state = (r: Reel): unknown => {
  const { g } = r;
  const at = (v: { x: number; y: number }): number[] => [Math.round(v.x), Math.round(v.y)];
  return {
    player: [...at(g.p), g.p.facing], cast: g.actors.filter((a) => a.d.scripted).map((a) => [a.id, a.sprite, ...at(a), a.facing]).sort(),
    flags: [...g.flags].sort(), music: g.music, bag: { ...g.save.items }, pictures: [g.cinema.held, g.cinema.active, g.script.dialog],
  };
};

describe('a scene ends in one state', () => {
  const run: ScriptStep[] = [['scene', 'test_scene'], ['set', 'after_scene']];
  const watched = (): Reel => { const r = reel(run); until(r, over(r)); return r; };

  it('watched, skipped at any moment, or played where nobody can see it', () => {
    const want = state(watched());
    expect(JSON.stringify(want)).toContain('test_scene_seen');
    expect(JSON.stringify(want)).toContain('after_scene');
    expect(JSON.stringify(want)).toContain('"tonic_gold":1');
    for (const wait of [2, 45, 100, 170, 260]) {
      const r = reel(run);
      for (let i = 0; i < wait; i++) r.step(r.g.script.dialog && i % 4 === 0 ? ['interact'] : []);
      for (let i = 0; i < 12 && r.g.script.active; i++) r.step(i % 2 === 0 ? ['pause'] : []);
      until(r, over(r), 2);
      expect(state(r), `skipped after ${wait} frames`).toEqual(want);
    }
    const quiet = reel(run, false);
    until(quiet, over(quiet), 2);
    expect(state(quiet)).toEqual(want);
  });

  it('takes no time at all in a test but still shows its lines', () => {
    const r = reel(run, false);
    expect(r.g.script.dialog?.pages.flat().join(' ')).toBe('One. Finn.');
    const before = r.time;
    until(r, over(r), 2);
    expect(r.time - before).toBeLessThan(1);
  });

  it('can be left twice in a row, and an unknown scene stops nothing', () => {
    const r = reel([['scene', 'test_scene'], ['scene', 'nobody_wrote_this'], ['scene', 'test_scene'], ['set', 'both']], false);
    until(r, over(r), 3);
    expect(r.g.flags.has('both')).toBe(true);
  });
});

describe('the clock', () => {
  it('waits while a line is read, and lands on its cues to the frame', () => {
    const r = reel([['scene', 'test_scene']]);
    for (let i = 0; i < 300; i++) r.step();
    expect(r.g.cinema.clock).toBeCloseTo(1, 5);
    expect(r.g.script.dialog?.speaker).toBe('Oswin');
    r.step(['interact']); r.step(); r.step(['interact']); r.step(); r.step(['interact']);
    for (let i = 0; i < 60 && r.g.script.dialog; i++) r.step(i % 4 === 0 ? ['interact'] : []);
    const t0 = r.time;
    while (r.g.cinema.clock < 2 && r.time - t0 < 3) r.step();
    expect(r.time - t0).toBeCloseTo(1, 1);
  });

  it('is not slowed by slow motion or a frozen field, which only hold the field', () => {
    const r = reel([['spawn', 'guest', 'oswin', '@intro_fish:4:0', 'left'], ['freeze', 0.5], ['wait', 0.1], ['set', 'thawed']]);
    let t = 0;
    while (!r.g.flags.has('thawed') && t < 3) { r.step(); t += SIM_DT; }
    expect(t).toBeGreaterThan(0.55);
    expect(t).toBeLessThan(0.75);
  });
});

describe('field direction from ordinary scripts', () => {
  it('moves people, sets light and bars, and clears up when the script is over', () => {
    const r = reel([['bars'], ['light', 'violet', 0.2], ['spawn', 'guest', 'oswin', '@intro_fish:4:0', 'left'], ['go', 'guest', '@intro_fish:2:0', 60], ['close', 'guest'], ['emote', 'guest', '!'], ['wait', 1.2], ['say', '', 'Now.']]);
    for (let i = 0; i < 100; i++) r.step();
    const c = r.g.cinema;
    const mark = r.g.map.entities.find((e) => e.id === 'intro_fish')!;
    expect(c.stage.bars).toBe(1);
    expect(c.stage.light.amount).toBeGreaterThan(0.3);
    expect(c.stage.near).toEqual(['guest']);
    expect(Math.round(r.g.actor('guest')!.x)).toBe((mark.x + 2) * TILE);
    expect(c.bare).toBe(true);
    until(r, () => over(r)() && c.idle, 10);
    expect(c.stage.near).toBeNull();
  });

  it('pans with an eased camera that comes home', () => {
    const r = reel([['camera', 'nudge', 0, 40, 1], ['wait', 1.2], ['camera', 'home', 0.5], ['wait', 0.8]]);
    const y0 = r.g.cam.y;
    const seen: number[] = [];
    for (let i = 0; i < 66; i++) { r.step(); seen.push(r.g.cam.y - y0); }
    const speed = seen.slice(1).map((v, i) => v - seen[i]!);
    expect(Math.max(...seen)).toBeGreaterThan(20);
    expect(speed[3]!).toBeLessThan(Math.max(...speed) / 2);
    until(r, over(r), 4);
    for (let i = 0; i < 30; i++) r.step();
    expect(Math.abs(r.g.cam.y - y0)).toBeLessThan(2);
  });

  it('uses the nearest pose that has been drawn, or the plain figure', () => {
    const { g } = reel([]);
    const known = Stage.known;
    Stage.known = (id) => id === 'hero:look';
    expect(g.cinema.stage.poseFor(g, 'player', 'look')).toBe('look');
    expect(g.cinema.stage.poseFor(g, 'player', 'kneel')).toBe('look');
    expect(g.cinema.stage.poseFor(g, 'player', 'cartwheel')).toBe('');
    Stage.known = known;
  });
});

describe('reduce flashes', () => {
  it('leaves out white and shaking, and turns hard cuts into short dissolves', () => {
    SCENES.test_scene = { id: 'test_scene', beats: [{ black: true, for: 1 }, { shot: 'a1_lake', in: 'hard', for: 1, cues: [[0.5, 'white'], [0.5, 'shake', 1]] }] };
    for (const calm of [false, true]) {
      const r = reel([['scene', 'test_scene']]);
      r.g.save.settings.reduceFlash = calm;
      while (r.g.cinema.clock < 1.05) r.step();
      expect(r.g.cinema.screen(r.g).cut).toBe(calm ? 'dissolve' : 'cut');
      while (r.g.cinema.clock < 1.55) r.step();
      expect(r.g.cinema.stage.whiteT >= 0).toBe(!calm);
      expect(r.g.shake > 0).toBe(!calm);
    }
  });

  it('never lets white come twice in half a second, and the meter counts swings', () => {
    const r = reel([['white'], ['wait', 0.2], ['white'], ['wait', 0.05], ['say', '', 'x']]);
    for (let i = 0; i < 17; i++) r.step();
    expect(r.g.cinema.stage.whiteT).toBeGreaterThan(0.2);
    expect(worstSecond([0, 0, 1, 1, 0, 1, 0, 0, 0, 0], 10)).toBe(4);
    expect(worstSecond(Array.from({ length: 60 }, (_, i) => i / 60), 30)).toBe(1);
  });
});

describe('every scene that has been written', () => {
  it('has nothing in it that nothing answers to', () => {
    for (const def of Object.values(SCENES)) expect([...checkScene(def, (s) => SHOTS[s] !== undefined), ...checkWords(def)]).toEqual([]);
    expect(checkScene({ id: 'x', beats: [{ shot: 'none', for: 1, cues: [[2, 'juggle']] }] }, () => false).length).toBeGreaterThanOrEqual(2);
  });

  it('plays from end to end in the renderer without flickering', () => {
    for (const id of sceneIds().filter((s) => s !== 'test_scene')) {
      const levels: number[] = [];
      play(id, 6, (image) => levels.push(image.level()), { read: 0.2 });
      expect(levels.length).toBeGreaterThan(3);
      expect(worstSecond(levels, 6), id).toBeLessThanOrEqual(2);
      expect(layOut(SCENES[id]!).length).toBeGreaterThan(1);
    }
  });

  it('has sounds for its beds', () => {
    for (const bed of Object.values(BEDS)) for (const v of Object.values(bed)) expect(SFX[v.sfx], v.sfx).toBeDefined();
    expect(TRACKS.cue_dawn).toBeDefined();
  });
});

describe('shots', () => {
  it('fill the whole screen in every state, the same way every time', () => {
    for (const id of shotIds()) for (const name of statesOf(id)) {
      const look = SHOTS[id]!.states![name]!;
      const a = shotFrame(id, look, 2.5);
      expect(Buffer.from(shotFrame(id, look, 2.5).data).equals(Buffer.from(a.data)), `${id} ${name}`).toBe(true);
      const tones = new Set<string | null>();
      for (let y = 0; y < VIEW_H; y++) for (let x = 0; x < VIEW_W; x++) tones.add(a.at(x, y));
      expect(tones.has(null)).toBe(false);
      expect(tones.size).toBeGreaterThan(5); // (the blow, b3 and b4, is meant to have almost no colours)
    }
  });

  it('are painted once: a scene that has been prepared paints nothing new while it plays', () => {
    let painted = 0;
    SHOTS.test_shot = {
      id: 'test_shot', size: [160, 144],
      layers: [{ name: 'a', frames: 2, by: ['lamp'], paint: (p, f, k) => { painted++; p.rect(0, 0, 160, 144, f ? '#102030' : k.lamp ? '#405060' : '#203040'); } }],
    };
    SCENES.test_scene = { id: 'test_scene', beats: [{ shot: 'test_shot', for: 2, look: { lamp: 0 }, cues: [[1, 'look', 'lamp', 1]] }] };
    forgetShots();
    prepare('test_scene');
    while (paintAhead(50) > 0);
    expect(painted).toBe(4);
    const c = new SoftCanvas(VIEW_W, VIEW_H).getContext() as unknown as CanvasRenderingContext2D;
    for (const lamp of [0, 1]) for (let t = 0; t < 2; t += 0.1) paintShot(c, 'test_shot', envFor({ kind: 'shot', shot: 'test_shot', look: { lamp }, since: {}, t, dur: 2 }, t, false, -1));
    expect(painted).toBe(4);
    delete SHOTS.test_shot;
  });
});

describe('outside the game', () => {
  it('plays before the title, ends at any button, and its last picture stays behind the menu', () => {
    SCENES.test_scene = { id: 'test_scene', beats: [{ black: true, for: 1 }, { shot: 'a1_lake', for: 5 }], hold: true };
    const r = reel([]);
    const { g } = r;
    g.mode = 'title';
    g.ui.screen = 'title';
    g.cinema.start(g, 'test_scene', true);
    for (let i = 0; i < 90; i++) r.step();
    expect(g.cinema.front).toBe(true);
    const c = new SoftCanvas(VIEW_W * 2, VIEW_H * 2);
    const draw = (): void => renderGame(c.getContext() as unknown as CanvasRenderingContext2D, g, 1);
    draw();
    expect(c.level()).toBeGreaterThan(0.05);
    r.step(['interact']);
    expect(g.cinema.front).toBe(false);
    expect(g.cinema.held?.shot).toBe('a1_lake');
    expect(filmBackdrop(c.getContext() as unknown as CanvasRenderingContext2D, g, 1)).toBe(true);
    draw();
  });
});

describe('a guardian comes in', () => {
  it('once in each visit, holding everything still, and never without a picture or a viewer', () => {
    const { g } = reel([]);
    const had = Cinema.entrances;
    Cinema.entrances = new Set(['big']);
    expect(g.cinema.entrance(g, 'small', 'Small')).toBe(false);
    expect(g.cinema.entrance(g, 'big', 'Big')).toBe(true);
    let t = 0;
    while (g.cinema.step(g, SIM_DT) === null && t < 5) t += SIM_DT;
    expect(t).toBeCloseTo(BAND.end, 1);
    expect(g.cinema.entrance(g, 'big', 'Big'), 'a breath before the fight').toBe(true);
    for (let i = 0; i < 40; i++) g.cinema.step(g, SIM_DT);
    expect(g.cinema.entrance(g, 'big', 'Big')).toBe(false);
    g.cinema.live = false;
    Cinema.entrances = new Set(['other']);
    expect(g.cinema.entrance(g, 'other', 'Other')).toBe(false);
    Cinema.entrances = had;
  });
});
