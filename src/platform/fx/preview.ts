// Dev only (open /fxcheck.html under `vite`, or run scripts/fxstrip.mjs):
// plays a scene of scenes.ts and lays it out as a filmstrip, the old look in
// the upper row and the effects in the lower one. Not part of the build.

import { SIM_DT, TILE, UI_SCALE, VIEW_H, VIEW_W } from '../../core/config';
import { InputTracker, type Action } from '../../core/input';
import { createEmptyMap, parseMap, TERRAIN, type GameMap, type MapEntity } from '../../core/mapFormat';
import '../../game/bosses/index';
import { Game } from '../../game/game';
import type { Actor } from '../../game/types';
import { renderGame } from '../render';
import { drawText } from '../pixelFont';
import { setMood, type Mood } from './ambience';
import { effects } from './hooks';
import { SCENES, type Scene } from './scenes';

/** What a scene works with. */
export interface Stage {
  g: Game;
  /** The first creature of the scene. */
  foe: Actor;
  /** Hold a direction and buttons for this frame. */
  hold(x: number, y: number, ...buttons: Action[]): void;
  /** Put the hero on a tile (fractions allowed). */
  place(tx: number, ty: number): void;
}

const COLS = 10;
const ROWS = 9;
function arena(sc: Scene): GameMap {
  const m = createEmptyMap('arena', '', COLS, ROWS, 't');
  const id = (t: string): number => {
    let i = m.palette.indexOf(t);
    if (i < 0) i = m.palette.push(t) - 1;
    return i + 1;
  };
  const wall = sc.wall ?? 'tree';
  for (let i = 0; i < COLS * ROWS; i++) {
    m.layers.ground[i] = id(sc.ground ?? 'grass');
    const x = i % COLS;
    const y = Math.floor(i / COLS);
    if (x === 0 || y === 0 || x === COLS - 1 || y === ROWS - 1) {
      m.layers.objects[i] = id(wall);
      m.collision[i] = TERRAIN.solid;
    }
  }
  const ent = (type: string, n: number, x: number, y: number, props: Record<string, unknown>): MapEntity => ({ id: `${type}${n}`, type, x, y, w: 1, h: 1, props }) as MapEntity;
  m.entities.push(ent('spawn', 0, 3, 4, {}));
  m.entities[0]!.id = 's';
  if (sc.foe) m.entities.push(ent('enemy', 0, sc.at?.[0] ?? 5, sc.at?.[1] ?? 4, { kind: sc.foe }));
  sc.things?.forEach((t, i) => m.entities.push(ent(t.type, i + 1, t.x, t.y, t.props ?? {})));
  return m;
}

async function load(id: string): Promise<GameMap> {
  const r = parseMap(await (await fetch(`./maps/${id}.json`)).text());
  if (!r.map) throw new Error(id);
  return r.map;
}

export class Player {
  readonly g: Game;
  private input = new InputTracker();
  private move = { x: 0, y: 0 };
  private held = new Set<Action>();
  readonly stage: Stage;
  t = 0;
  constructor(private sc: Scene, map: GameMap, fancy: boolean) {
    const g = (this.g = new Game(new Map([[map.id, map]]), { startMap: map.id, startSpawn: sc.map?.spawn ?? 's', playtest: false }));
    g.newGame('Finn', 'Biscuit');
    g.setFlag('has_wand');
    for (const s of ['flame', 'frost', 'telekinesis', 'gale', 'lightning', 'revelation', 'blink', 'rift']) g.setFlag(`spell.${s}`);
    g.ui.open('none');
    g.mode = 'play';
    g.fade = null;
    g.save.hp = 6;
    // (No button prompts over the picture.)
    g.flags.delete('tips');
    g.feel.off = !fancy;
    effects.on = fancy;
    if (!sc.dog) g.dog = null;
    const place = (tx: number, ty: number): void => {
      g.p.x = tx * TILE + 3;
      g.p.y = ty * TILE + 7;
    };
    this.stage = {
      g,
      get foe() { return g.actors.find((a) => a.type === 'enemy' || a.type === 'boss')!; },
      hold: (x, y, ...b) => {
        this.move = { x, y };
        this.held = new Set(b);
      },
      place,
    };
    g.goals.update = () => {};
    if (sc.map) {
      // In the real game: let the camera arrive and the creatures wake first.
      place(...sc.map.at);
      for (let i = 0; i < 60; i++) {
        g.p.grace = 1;
        this.input.update({ move: this.move, held: this.held });
        g.update(SIM_DT, this.input);
        if (fancy) effects.frame(g);
      }
      g.sfx.length = 0;
      place(...sc.map.at);
    }
    g.snapCamera();
    g.p.facing = sc.facing ?? 'right';
    sc.setup?.(this.stage);
  }
  frame(): void {
    this.move = { x: 0, y: 0 };
    this.held.clear();
    this.sc.run(this.stage, this.t++);
    this.input.update({ move: this.move, held: this.held });
    this.g.update(SIM_DT, this.input);
    this.g.sfx.length = 0;
    this.g.bannerT = 0;
  }
}

const screen = document.createElement('canvas');
export function shoot(g: Game, wall: number): HTMLCanvasElement {
  renderGame(screen.getContext('2d')!, g, wall);
  return screen;
}

/** The filmstrip of a scene as a canvas. */
export async function strip(name: string, o: { every?: number; from?: number; cells?: number; cols?: number; scale?: number; rows?: string; full?: boolean } = {}): Promise<HTMLCanvasElement> {
  const sc = SCENES[name];
  if (!sc) throw new Error(`no scene "${name}" (have: ${Object.keys(SCENES).join(', ')})`);
  const map = sc.map ? await load(sc.map.id) : arena(sc);
  const every = o.every ?? 2;
  const from = o.from ?? sc.from ?? 0;
  const cells = o.cells ?? sc.cells ?? 16;
  const cols = o.cols ?? 8;
  const scale = o.scale ?? 4;
  const [w, h] = o.full ? [VIEW_W, VIEW_H] : (sc.crop ?? [80, 64]);
  const rows = (o.rows ?? 'before,after').split(',');
  const lines = Math.ceil(cells / cols);
  const out = document.createElement('canvas');
  const cw = w * scale + 4;
  const ch = h * scale + 4;
  out.width = cols * cw + 4;
  out.height = lines * rows.length * (ch + 14) + 4;
  const c = out.getContext('2d')!;
  c.imageSmoothingEnabled = false;
  c.fillStyle = '#14121a';
  c.fillRect(0, 0, out.width, out.height);
  effects.quality.fixed = 3;
  rows.forEach((row, ri) => {
    setMood((sc.mood ?? 'day') as Mood);
    const pl = new Player(sc, structuredClone(map), row === 'after');
    for (let t = 0, n = 0; n < cells; t++) {
      pl.frame();
      const pic = shoot(pl.g, t / 60);
      if (t < from || (t - from) % every !== 0) continue;
      const focus = sc.focus?.(pl.stage) ?? { x: pl.g.p.x + 24, y: pl.g.p.y };
      const x = o.full ? 0 : Math.max(0, Math.min(VIEW_W - w, Math.round(focus.x - pl.g.cam.x - w / 2)));
      const y = o.full ? 0 : Math.max(0, Math.min(VIEW_H - h, Math.round(focus.y - pl.g.cam.y - h / 2)));
      const px = 4 + (n % cols) * cw;
      const py = 14 + (Math.floor(n / cols) * rows.length + ri) * (ch + 14);
      c.drawImage(pic, x * UI_SCALE, y * UI_SCALE, w * UI_SCALE, h * UI_SCALE, px, py, w * scale, h * scale);
      drawText(c, `${row.toUpperCase()} ${t}`, px, py - 9, row === 'after' ? '#ffd68a' : '#99958b');
      n++;
    }
  });
  effects.on = true;
  setMood(null);
  effects.quality.fixed = null;
  return out;
}

export interface Cost { mean: number; p95: number; whole: number; level: number; load: string }
/** What a scene costs, played as the game plays it: one frame per picture. `level` holds the quality; left out, it steps by itself. */
export async function measure(name: string, frames: number, fancy: boolean, level: number | null = null): Promise<Cost> {
  const sc = SCENES[name]!;
  setMood((sc.mood ?? 'day') as Mood);
  const pl = new Player(sc, sc.map ? await load(sc.map.id) : arena(sc), fancy);
  effects.quality.fixed = level;
  effects.quality.level = level ?? 3;
  if (fancy) effects.of(pl.g).setLevel(level ?? 3);
  let whole = 0;
  const each: number[] = [];
  let peak = '';
  let most = -1;
  for (let i = 0; i < frames; i++) {
    await new Promise<number>((r) => requestAnimationFrame(r));
    pl.frame();
    const t0 = performance.now();
    shoot(pl.g, i / 60);
    whole += performance.now() - t0;
    if (!fancy) continue;
    // (The first second also draws every picture for the first time.)
    if (i > 60) each.push(effects.quality.last);
    const l = effects.of(pl.g).load;
    if (l.bits + l.anims > most) {
      most = l.bits + l.anims;
      peak = JSON.stringify(l);
    }
  }
  const at = effects.quality.level;
  effects.on = true;
  effects.quality.fixed = null;
  setMood(null);
  each.sort((a, b) => a - b);
  return { mean: each.reduce((a, b) => a + b, 0) / (each.length || 1), p95: each[Math.floor(each.length * 0.95)] ?? 0, whole: whole / frames, level: at, load: peak };
}

declare global {
  interface Window { fxNames(): string[]; fxStrip(name: string, o?: Parameters<typeof strip>[1]): Promise<string>; fxMeasure: typeof measure }
}
window.fxNames = () => Object.keys(SCENES);
window.fxStrip = async (name, o) => (await strip(name, o)).toDataURL('image/png');
window.fxMeasure = measure;

// By hand: pick a scene, watch it loop, or see its strip.
const bar = document.getElementById('bar');
if (bar && !new URLSearchParams(location.search).has('quiet')) {
  const view = document.getElementById('view')!;
  let run = 0;
  for (const name of Object.keys(SCENES)) {
    const b = document.createElement('button');
    b.textContent = name;
    b.onclick = async () => {
      const mine = ++run;
      const film = await strip(name, { scale: 2 });
      const live = document.createElement('canvas');
      live.style.width = '640px';
      view.replaceChildren(live, film);
      const sc = SCENES[name]!;
      while (mine === run) {
        const pl = new Player(sc, sc.map ? await load(sc.map.id) : arena(sc), true);
        setMood((sc.mood ?? 'day') as Mood);
        for (let i = 0; i < Math.max(150, (sc.from ?? 0) + (sc.cells ?? 16) * 2 + 60) && mine === run; i++) {
          await new Promise(requestAnimationFrame);
          pl.frame();
          const pic = shoot(pl.g, i / 60);
          live.width = pic.width;
          live.height = pic.height;
          live.getContext('2d')!.drawImage(pic, 0, 0);
        }
      }
    };
    bar.append(b);
  }
}
