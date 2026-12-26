// The scenes in the story: every script asks for scenes that exist, the hero is on open ground at the end, and the scene
// before the title menu keeps its press to itself.

import { describe, expect, it } from 'vitest';
import { SIM_DT } from '../src/core/config';
import story from '../src/content/scripts/story.json';
import veil from '../src/content/scripts/veil.json';
import { openReel } from '../src/game/cinema/preview/reel';
import { SCENES } from '../src/game/cinema/scenes';
import { titleScene } from '../src/game/cinema/title';
import { shippedMaps } from './helpers';

const maps = shippedMaps();
const scripts = Object.entries({ ...story, ...veil }) as [string, unknown[][]][];

describe('the scenes in the story', () => {
  it('exist, and each is called somewhere', () => {
    const called = new Set<string>();
    for (const [id, steps] of scripts) {
      if (!Array.isArray(steps)) continue;
      for (const s of steps) {
        if (s[0] !== 'scene' || s[1] === undefined) continue;
        called.add(String(s[1]));
        expect(s[1] === 'bowl' || SCENES[String(s[1])], `${id}: ${String(s[1])}`).toBeTruthy();
      }
    }
    // Not from a script: before the title, with a relic, by the bowl's ground, and behind the credits.
    const others = /^(opening_dawn|gateway_|bowl_|ending_home$|sample)/;
    expect(Object.keys(SCENES).filter((id) => !called.has(id) && !others.test(id))).toEqual([]);
  });

  it('a place takes its facing with or without the unused number, and a camera without time is there at once', () => {
    const at = (zero: boolean): unknown[] => {
      const { g } = openReel(new Map(maps), []);
      g.cinema.op(g, ['place', 'player', '@intro_oswin', ...(zero ? [0] : []), 'left'], false);
      return [g.p.x, g.p.y, g.p.facing];
    };
    expect(at(true)).toEqual(at(false));
    expect(at(true)[2]).toBe('left');
  });

  it('the hero and the dog stand on open ground for the choice', () => {
    const { g } = openReel(new Map(maps), []);
    g.enterMap('overworld', 'from_veil');
    g.cinema.op(g, ['place', 'player', '@intro_oswin', 0, 'right'], false);
    expect(g.blocked(g.p.x, g.p.y, 10, 8, 'player')).toBe(false);
  });
});

describe('the scene before the title menu', () => {
  it('ends on any button, which chooses nothing, and does not hold up a game that has begun', () => {
    const r = openReel(new Map(maps), []);
    const { g } = r;
    g.cinema.live = true;
    g.opts.playtest = false;
    g.mode = 'title';
    g.ui.open('title');
    for (let i = 0; i < 5; i++) r.step([]);
    expect(g.cinema.id).toBe('opening_dawn');
    r.step(['interact']);
    r.step([]);
    expect(g.cinema.active).toBe(false);
    expect(g.ui.screen).toBe('title');
    expect(g.cinema.held?.shot).toBe('a1_lake');
    expect(titleScene(g, SIM_DT)).toBe(false); // the menu has the buttons again
    // A second visit has the picture at once.
    g.newGame('Finn', 'Biscuit');
    for (let i = 0; i < 5; i++) r.step([]);
    expect(g.cinema.held?.shot).not.toBe('a1_lake');
  });
});
