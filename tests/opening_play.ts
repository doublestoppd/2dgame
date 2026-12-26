// Plays the opening the way a player does, through input only: getting up,
// walking to the lake, the talk on the road, the fishing float, the first
// fight and the scenes in between. Used by tests/opening.test.ts and by the
// end-to-end run (tests/e2e_run.ts).

import { expect } from 'vitest';
import { PLAYER, TILE } from '../src/core/config';
import { FIRST_FOES, FOE_ID, openingStage, type OpeningStage } from '../src/game/opening';
import { DIR_VEC, face, walkTo, type Dir, type Sim } from './helpers';

export interface Staged { who: string; tile: [number, number] }
export interface Log {
  /** "Speaker: words", one entry per box. */
  said: string[];
  /** Tiles each figure of the scenes stood on, in order. */
  seen: Record<string, [number, number][]>;
}
export const newLog = (): Log => ({ said: [], seen: {} });

/** Read the running scene with the confirm button, noting what is said and where everybody stands. */
export function watchScene(s: Sim, log: Log = newLog(), stop: () => boolean = () => false): Log {
  const g = s.g;
  let last: unknown = null;
  for (let i = 0; i < 20000 && (g.script.active || g.fade) && !stop(); i++) {
    for (const a of g.actors) {
      if (!a.d.scripted && a.id !== 'old_man' && a.id !== 'nell') continue;
      const list = (log.seen[a.id] ??= []);
      const t: [number, number] = [Math.floor((a.x + a.w / 2) / TILE), Math.floor((a.y + a.h / 2) / TILE)];
      const p = list[list.length - 1];
      if (!p || p[0] !== t[0] || p[1] !== t[1]) list.push(t);
    }
    const d = g.script.dialog;
    if (d && d !== last) {
      last = d;
      log.said.push(`${d.speaker}: ${d.pages.flat().join(' ')}`);
    }
    if (d) s.press('interact');
    else s.step(1);
  }
  return log;
}

/** Walk until a scene starts, the map changes or the hero is there. */
function walkUntilScene(s: Sim, goal: readonly [number, number]): void {
  const map = s.g.map;
  const stop = new Error('scene');
  try {
    expect(walkTo(s, goal, { maxFrames: 6000, tick: () => {
      if (s.g.script.active && s.g.map === map) throw stop;
    } }), `walk to ${goal}`).toBe(true);
  } catch (e) {
    if (e !== stop) throw e;
  }
}

/** The first fight with the wand: strike what comes close, shoot what stays out over the water. */
export function fightFirst(s: Sim, frames = 60 * 90): void {
  const g = s.g;
  for (let i = 0; i < frames && openingStage(g) === 'fight' && !g.script.active && !g.p.dead; i++) {
    const a = g.actor(FOE_ID);
    if (!a || a.dead) {
      s.step(1);
      continue;
    }
    const dx = a.x + a.w / 2 - (g.p.x + PLAYER.hitboxW / 2);
    const dy = a.y + a.h / 2 - (g.p.y + PLAYER.hitboxH / 2);
    const dir: Dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
    const off = Math.min(Math.abs(dx), Math.abs(dy));
    const far = Math.max(Math.abs(dx), Math.abs(dy));
    if (a.state === 'dash' || a.state === 'charge') s.step(1, DIR_VEC[dir === 'left' || dir === 'right' ? 'down' : 'left'], ['dodge']);
    else if (FIRST_FOES[g.first!.foe] === 'breach_drifter') {
      if (Math.abs(dx) > 4) s.step(1, { x: Math.sign(dx), y: 0 });
      else {
        face(s, 'up');
        s.press('ranged');
        s.step(12);
      }
    } else if (off < 9 && far < 22) {
      face(s, dir);
      s.press('melee');
      s.step(8);
    } else s.step(2);
  }
}

/** Play on from wherever the opening is. `until` stops when that stage has been reached. */
export function playOpening(s: Sim, until: OpeningStage | 'end' = 'end', log: Log = newLog()): Log {
  const g = s.g;
  for (let n = 0; n < 40; n++) {
    const stage = openingStage(g);
    if (stage === until && until === 'home') return log;
    if (g.script.active || g.fade) {
      watchScene(s, log, () => until === 'after' && openingStage(g) === 'after');
      if (openingStage(g) === stage && stage === until) return log;
      continue;
    }
    if (stage === null || stage === until) return log;
    if (g.map.id === 'wb_home') {
      const door = g.transitions[0]!;
      walkUntilScene(s, [door.x, door.y]);
    } else if (stage === 'road') {
      const man = g.map.entities.find((e) => e.id === 'old_man')!;
      walkUntilScene(s, [man.x - 1, man.y]);
    }
    else if (stage === 'lake') {
      const spot = g.map.entities.find((e) => e.id === 'intro_fish')!;
      walkUntilScene(s, [spot.x, spot.y]);
      face(s, 'up');
      s.press('interact');
      expect(g.ui.screen).toBe('fishing');
      for (let i = 0; i < 1200 && g.ui.fish?.state !== 'bite'; i++) s.step(1);
      s.press('interact');
      s.step(2);
      expect(g.script.active, 'the first fish is landed').toBe(true);
    } else if (stage === 'fight') {
      fightFirst(s);
      expect(g.p.dead, 'the first fight can be won').toBe(false);
    }
  }
  throw new Error(`the opening does not end (stage ${openingStage(g)}, map ${g.map.id})`);
}
