// Pictures without a browser: contact sheets of shots and scenes, and frames of a scene played in the real game.
// Run by film.mjs beside this file (Node, through Vite, so that content is loaded exactly as in the game).

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { VIEW_H, VIEW_W } from '../../../core/config';
import { parseMap, type GameMap } from '../../../core/mapFormat';
import { SHOTS } from '../../../platform/art/shots/index';
import { isLive } from '../../../platform/art/shots/shot';
import { envFor, forgetShots, paintAhead, paintShot, prepare } from '../../../platform/art/shots/view';
import { drawText } from '../../../platform/pixelFont';
import { renderGame } from '../../../platform/render';
import type { ScriptStep } from '../../types';
import { worstSecond } from '../safety';
import { SCENES } from '../scenes';
import { checkWords } from '../check';
import { checkScene, layOut, type Look } from '../types';
import { openReel, type Place, type Reel } from './reel';
import { installSoftCanvas, SoftCanvas } from './softcanvas';

installSoftCanvas();
type Ctx = CanvasRenderingContext2D;
const ctxOf = (c: SoftCanvas): Ctx => c.getContext('2d') as unknown as Ctx;
const asImage = (c: SoftCanvas): CanvasImageSource => c as unknown as CanvasImageSource;

export const shotIds = (): string[] => Object.keys(SHOTS).sort();
export const sceneIds = (): string[] => Object.keys(SCENES).sort();
export const statesOf = (id: string): string[] => Object.keys(SHOTS[id]?.states ?? {});

/** One moment of a shot, at its own size. */
export function shotFrame(id: string, look: Look, t: number, dur = 8, calm = false, since: Record<string, number> = {}): SoftCanvas {
  const c = new SoftCanvas(VIEW_W, VIEW_H);
  paintShot(ctxOf(c), id, envFor({ kind: 'shot', shot: id, look, since, t, dur }, t, calm, -1));
  return c;
}

function sheet(cells: { image: SoftCanvas; label: string }[], cols: number, zoom: number): SoftCanvas {
  const gap = 8, bar = 14;
  const w = cells[0]!.image.width === VIEW_W ? VIEW_W * zoom : cells[0]!.image.width;
  const k = w / cells[0]!.image.width, h = cells[0]!.image.height * k;
  const rows = Math.ceil(cells.length / cols);
  const out = new SoftCanvas(cols * (w + gap) + gap, rows * (h + bar + gap) + gap);
  const c = ctxOf(out);
  c.fillStyle = '#26232e';
  c.fillRect(0, 0, out.width, out.height);
  cells.forEach((cell, i) => {
    const x = gap + (i % cols) * (w + gap), y = gap + Math.floor(i / cols) * (h + bar + gap);
    c.save();
    c.translate(x, y);
    c.scale(2, 2);
    drawText(c, cell.label.toUpperCase(), 0, 0, '#d8d2e6');
    c.restore();
    c.drawImage(asImage(cell.image), x, y + bar, w, h);
  });
  return out;
}

/** A contact sheet of a shot: `n` moments of each state over `dur` seconds, and one tiny copy (the squint test). */
export function shotSheet(id: string, o: { state?: string; look?: Look; dur?: number; n?: number; zoom?: number; calm?: boolean; at?: number[] }): { image: SoftCanvas; notes: string[] } {
  const s = SHOTS[id];
  if (!s) throw new Error(`No shot "${id}". There are: ${shotIds().join(', ')}`);
  forgetShots();
  const all: Record<string, Look> = o.state !== undefined ? { [o.state]: s.states?.[o.state] ?? { state: o.state } } : { ...(s.states ?? { plain: {} }) };
  const dur = o.dur ?? 6, zoom = o.zoom ?? 4;
  const cells: { image: SoftCanvas; label: string }[] = [];
  const times = o.at ?? Array.from({ length: o.n ?? 4 }, (_, i) => (dur * i) / Math.max(1, (o.n ?? 4) - 1));
  const began = performance.now();
  for (const [name, look] of Object.entries(all)) for (const t of times) cells.push({ image: shotFrame(id, { ...look, ...o.look }, t, dur, o.calm), label: `${id}  ${name}  ${t.toFixed(2)} S` });
  const took = performance.now() - began;
  const tones = new Set<string>();
  for (const cell of cells) for (let y = 0; y < VIEW_H; y++) for (let x = 0; x < VIEW_W; x++) tones.add(cell.image.at(x, y) ?? '');
  const image = sheet(cells, Math.min(times.length, 4), zoom);
  const small = new SoftCanvas(80, 72);
  ctxOf(small).drawImage(asImage(cells[0]!.image), 0, 0, 80, 72);
  return { image, notes: [`${id}: ${s.layers.length} layers, ${s.layers.reduce((n, l) => n + (isLive(l) ? 0 : (l.frames ?? 1)), 0)} drawings a state, ${tones.size} colours over the sheet, ${Math.round(took)} ms`] };
}

// ------------------------------------------------------------- scenes
function maps(dir: string): Map<string, GameMap> {
  const out = new Map<string, GameMap>();
  if (existsSync(dir)) for (const f of readdirSync(dir)) {
    if (!f.endsWith('.json') || f === 'index.json') continue;
    const m = parseMap(readFileSync(`${dir}/${f}`, 'utf8')).map;
    if (m) out.set(m.id, m);
  }
  return out;
}

export interface Film extends Reel { canvas: SoftCanvas }
/** The game standing at a place, about to run some steps, drawing into a software canvas. */
export function openFilm(steps: ScriptStep[], o: Place & { maps?: string } = {}): Film {
  return Object.assign(openReel(maps(o.maps ?? 'public/maps'), steps, o), { canvas: new SoftCanvas(VIEW_W * 2, VIEW_H * 2) });
}
export function look(f: Film): SoftCanvas {
  renderGame(ctxOf(f.canvas), f.g, f.time);
  return f.canvas;
}

/**
 * Play a scene (or a script) in the game and hand over a picture every 1/fps second. Lines are read for `read` seconds
 * and then closed. Returns what happened, second by second, and the light meter.
 */
export function play(what: string | ScriptStep[], fps: number, each: (image: SoftCanvas, t: number, clock: number) => void, o: Parameters<typeof openFilm>[1] & { read?: number; limit?: number } = {}): string[] {
  const film = openFilm(typeof what === 'string' ? [['scene', what]] : what, o);
  const { g } = film;
  const notes: string[] = [];
  const levels: number[] = [];
  const every = Math.max(1, Math.round(60 / fps));
  let shown = 0;
  let music = g.music;
  for (let i = 0; i < 60 * (o.limit ?? 180); i++) {
    const d = g.script.dialog;
    shown = d ? shown + 1 : 0;
    const sounds = g.sfx.splice(0);
    const at = `${film.time.toFixed(2).padStart(6)}  scene ${g.cinema.clock.toFixed(2).padStart(6)}`;
    if (sounds.length > 0) notes.push(`${at}  sound ${sounds.join(', ')}`);
    if (g.music !== music) notes.push(`${at}  music ${(music = g.music) || 'none'}`);
    if (shown === 1) notes.push(`${at}  ${d!.speaker || '(text)'}: ${d!.pages.flat().join(' ')}`);
    if (i % every === 0) { look(film); levels.push(film.canvas.level()); each(film.canvas, film.time, g.cinema.clock); }
    if (!g.script.active && g.cinema.idle) break;
    film.step(shown > (o.read ?? 1.5) * 60 && shown % 8 === 0 ? ['interact'] : []);
  }
  notes.push(`length ${film.time.toFixed(1)} s; at most ${worstSecond(levels, fps)} large changes of light in one second (2 is the limit, measured at ${fps} frames a second)`);
  return notes;
}

/** A contact sheet of a scene: one picture for every beat and more for the long ones, or every `step` seconds. */
export function sceneSheet(id: string, o: { step?: number; zoom?: number; cols?: number } & Parameters<typeof openFilm>[1] = {}): { image: SoftCanvas; notes: string[] } {
  const def = SCENES[id];
  if (!def) throw new Error(`No scene "${id}". There are: ${sceneIds().join(', ')}`);
  const tl = layOut(def);
  const wanted: number[] = [];
  if (o.step) for (let t = 0; t < tl.length; t += o.step) wanted.push(t);
  else for (const b of tl.beats) { const n = Math.max(1, Math.round((b.end - b.at) / 2)); for (let i = 0; i < n; i++) wanted.push(b.at + ((i + 0.6) * (b.end - b.at)) / n); }
  const cells: { image: SoftCanvas; label: string }[] = [];
  const notes = play(id, 20, (image, _t, clock) => {
    if (wanted.length === 0 || clock < wanted[0]! - 0.02) return;
    while (wanted.length > 0 && clock >= wanted[0]! - 0.02) wanted.shift();
    const copy = new SoftCanvas(image.width, image.height);
    copy.data.set(image.data);
    cells.push({ image: copy, label: `${clock.toFixed(1)} S` });
  }, o);
  return { image: sheet(cells, o.cols ?? 4, o.zoom ?? 4), notes: [...checkScene(def, (s) => SHOTS[s] !== undefined), ...checkWords(def), ...notes] };
}

/** Milliseconds to paint every drawing of a scene. */
export function paintTime(id: string): number {
  forgetShots();
  prepare(id);
  const t = performance.now();
  while (paintAhead(1000) > 0);
  return performance.now() - t;
}
