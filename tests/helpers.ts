// Shared helpers for simulation tests: build a Game from maps and drive it
// with scripted input, no browser needed.

import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PLAYER, SIM_DT, TILE } from '../src/core/config';
import { InputTracker, type Action } from '../src/core/input';
import { createEmptyMap, parseMap, type GameMap } from '../src/core/mapFormat';
import { Game } from '../src/game/game';

/** Every shipped map from public/maps (run `npm run build:maps` first). */
export function shippedMaps(): Map<string, GameMap> {
  const dir = resolve(import.meta.dirname, '../public/maps');
  const maps = new Map<string, GameMap>();
  for (const f of readdirSync(dir)) {
    if (!f.endsWith('.json') || f === 'index.json') continue;
    const r = parseMap(readFileSync(resolve(dir, f), 'utf8'));
    if (!r.map) throw new Error(`${f}: ${r.issues.map((i) => i.message).join(' ')}`);
    maps.set(r.map.id, r.map);
  }
  return maps;
}

/** An empty floor map with one spawn "s" (tile coords). */
export function openMap(w = 20, h = 20, sx = 10, sy = 10): GameMap {
  const m = createEmptyMap('test', '', w, h, 't');
  m.entities.push({ id: 's', type: 'spawn', x: sx, y: sy, w: 1, h: 1, props: {} });
  return m;
}

export interface Sim {
  g: Game;
  input: InputTracker;
  /** Advance n frames holding a direction and/or buttons. */
  step(n?: number, move?: { x: number; y: number }, held?: Action[]): void;
  /** Press a button for one frame, then release for one frame. */
  press(a: Action): void;
  /** Put the player's feet on a tile. */
  place(tx: number, ty: number): void;
  /** Press interact until no dialogue / cutscene is running. */
  skipText(max?: number): void;
}

/** Start a game already in play mode (no title screen, no intro). */
export function sim(maps: Map<string, GameMap> | GameMap, startMap = '', startSpawn = 's'): Sim {
  const all = maps instanceof Map ? maps : new Map([[maps.id, maps]]);
  const g = new Game(all, { startMap: startMap || [...all.keys()][0]!, startSpawn, playtest: true });
  const input = new InputTracker();
  g.newGame('Tester', 'Dog');
  g.setFlag('has_wand');
  g.ui.open('none');
  g.mode = 'play';
  const s: Sim = {
    g,
    input,
    step(n = 1, move = { x: 0, y: 0 }, held = []) {
      for (let i = 0; i < n; i++) {
        input.update({ move, held: new Set(held) });
        g.update(SIM_DT, input);
      }
    },
    press(a) {
      s.step(1, { x: 0, y: 0 }, [a]);
      s.step(1);
    },
    place(tx, ty) {
      g.p.x = tx * TILE + (TILE - PLAYER.hitboxW) / 2;
      g.p.y = ty * TILE + TILE - PLAYER.hitboxH;
    },
    skipText(max = 400) {
      for (let i = 0; i < max && (g.script.active || g.fade); i++) {
        s.press('interact');
        s.step(4);
      }
    },
  };
  s.step(1);
  return s;
}
