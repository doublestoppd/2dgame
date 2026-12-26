// The preview page: any scene with sound in the real game, or any shot in any of its states. Only for development:
//   npx vite            then open  /src/game/cinema/preview/preview.html?show=sample_dawn
import { SIM_DT, VIEW_H, VIEW_W } from '../../../core/config';
import { createAudio } from '../../../platform/audio';
import { SHOTS } from '../../../platform/art/shots/index';
import { envFor, paintShot } from '../../../platform/art/shots/view';
import { loadShippedWorld } from '../../../platform/mapSource';
import { renderGame } from '../../../platform/render';
import { checkWords } from '../check';
import { SCENES } from '../scenes';
import { checkScene, layOut } from '../types';
import { openReel, type Reel } from './reel';

const el = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const screen = el<HTMLCanvasElement>('screen').getContext('2d')!;
screen.imageSmoothingEnabled = false;
const what = el<HTMLSelectElement>('what'), state = el<HTMLSelectElement>('state'), bar = el<HTMLInputElement>('bar');
const calm = el<HTMLInputElement>('calm'), sound = el<HTMLInputElement>('sound'), notes = el('notes');
const audio = createAudio();
const small = document.createElement('canvas');
small.width = VIEW_W;
small.height = VIEW_H;
const smallCtx = small.getContext('2d')!;

const params = new URLSearchParams(location.search);
for (const id of Object.keys(SCENES).sort()) what.add(new Option(`scene  ${id}`, `scene:${id}`));
for (const id of Object.keys(SHOTS).sort()) what.add(new Option(`shot  ${id}`, `shot:${id}`));
const wanted = params.get('show');
if (wanted) what.value = SCENES[wanted] ? `scene:${wanted}` : `shot:${wanted}`;
calm.checked = params.get('calm') === '1';

// (The page is not in the project folder, so the maps are asked for from the root.)
const base = document.createElement('base');
base.href = '/';
document.head.append(base);
const world = await loadShippedWorld();

let reel: Reel | null = null;
let shotT = 0;
let playing = params.get('play') !== '0';
let press = false;
let skip = 0;
let music = '';
const isScene = (): boolean => what.value.startsWith('scene:');
const id = (): string => what.value.slice(what.value.indexOf(':') + 1);

function open(at = 0): void {
  music = 'none';
  audio.music('none');
  state.innerHTML = '';
  if (!isScene()) {
    reel = null;
    shotT = at;
    for (const k of Object.keys(SHOTS[id()]?.states ?? { plain: 1 })) state.add(new Option(k, k));
    if (params.get('state')) state.value = params.get('state')!;
    bar.max = '12';
    notes.textContent = SHOTS[id()]?.layers.map((l) => l.name).join('\n') ?? '';
    return;
  }
  const def = SCENES[id()]!;
  bar.max = String(layOut(def).length);
  reel = openReel(world.maps, [['scene', def.id]], { map: params.get('map') ?? undefined, spawn: params.get('spawn') ?? undefined, calm: calm.checked });
  // Winding forward is playing without looking.
  for (let i = 0; reel.g.cinema.active && reel.g.cinema.clock < at && i < 60 * 300; i++) reel.step(reel.g.script.dialog && i % 4 === 0 ? ['interact'] : []);
  reel.g.sfx.length = 0;
  const problems = [...checkScene(def, (s) => SHOTS[s] !== undefined), ...checkWords(def)];
  notes.textContent = problems.length ? problems.join('\n') : `${layOut(def).length.toFixed(1)} s and ${layOut(def).cues.filter((c) => c.op === 'say').length} lines`;
}

let last = performance.now(), acc = 0;
/** Milliseconds each of the last pictures took to paint: read by the speed check. */
const times: number[] = [];
(window as unknown as { cineTimes: number[] }).cineTimes = times;
function frame(now: number): void {
  acc += Math.min(0.1, (now - last) / 1000);
  last = now;
  const began = performance.now();
  if (reel) {
    for (; acc >= SIM_DT; acc -= SIM_DT) if (playing) {
      reel.step(skip > 0 && skip % 2 === 0 ? ['pause'] : press ? ['interact'] : []);
      if (skip > 0) skip--;
      press = false;
    }
    const g = reel.g;
    if (sound.checked) {
      for (const s of g.sfx) audio.sfx(s);
      if (g.music !== music) audio.music((music = g.music));
    }
    g.sfx.length = 0;
    renderGame(screen, g, now / 1000);
    if (g.cinema.active && document.activeElement !== bar) bar.value = String(g.cinema.clock);
  } else {
    if (playing) shotT = (shotT + acc) % 12;
    acc = 0;
    const s = SHOTS[id()];
    if (s) paintShot(smallCtx, s.id, envFor({ kind: 'shot', shot: s.id, look: s.states?.[state.value] ?? {}, since: {}, t: shotT, dur: 12 }, now / 1000, calm.checked, -1));
    screen.drawImage(small, 0, 0, VIEW_W * 2, VIEW_H * 2);
    if (document.activeElement !== bar) bar.value = String(shotT);
  }
  times.push(performance.now() - began);
  if (times.length > 2000) times.shift();
  requestAnimationFrame(frame);
}
what.onchange = () => open();
calm.onchange = () => open(Number(bar.value));
bar.oninput = () => open(Number(bar.value));
bar.onchange = () => bar.blur();
el('play').onclick = () => { audio.unlock(); playing = true; if (reel && !reel.g.cinema.active) open(); };
el('pause').onclick = () => { playing = false; };
el('skip').onclick = () => { skip = 4; };
addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); press = true; } audio.unlock(); });
open(Number(params.get('t') ?? 0));
requestAnimationFrame(frame);
