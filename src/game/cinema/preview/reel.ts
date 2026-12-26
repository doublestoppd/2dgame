// The real game, standing at a place and about to run some steps: what the preview page and the contact sheets film.
import { SIM_DT } from '../../../core/config';
import { InputTracker, type Action } from '../../../core/input';
import type { GameMap } from '../../../core/mapFormat';
import '../../bosses/index';
import { Game } from '../../game';
import type { ScriptStep } from '../../types';

export interface Place { map?: string; spawn?: string; calm?: boolean }
export interface Reel { g: Game; time: number; step(held?: Action[]): void }

export function openReel(maps: Map<string, GameMap>, steps: ScriptStep[], o: Place = {}): Reel {
  const g = new Game(maps, { startMap: o.map ?? 'overworld', startSpawn: o.spawn ?? 'intro_fish', playtest: true });
  g.cinema.live = true;
  g.newGame('Finn', 'Biscuit');
  g.ui.open('none');
  g.mode = 'play';
  g.save.settings.reduceFlash = o.calm === true;
  // (Playtest starts without the story's opening; its label has no place in a picture.)
  (g.opts as { playtest?: boolean }).playtest = false;
  const input = new InputTracker();
  const reel: Reel = {
    g, time: 0,
    step(held = []) {
      input.update({ move: { x: 0, y: 0 }, held: new Set(held) });
      g.update(SIM_DT, input);
      reel.time += SIM_DT;
    },
  };
  reel.step();
  g.bannerT = 0;
  g.sfx.length = 0;
  g.run(steps);
  return reel;
}
