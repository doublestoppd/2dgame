// Browser entry point: wires input, storage, audio and the canvas to the
// platform-neutral Game.

import { SIM_DT, VIEW_H, VIEW_W } from '../core/config';
import { combineSamples, InputTracker, type InputSource } from '../core/input';
import { createAudio } from '../platform/audio';
import { GamepadInput } from '../platform/gamepad';
import { KeyboardInput } from '../platform/keyboard';
import { loadPlaytestWorld, loadShippedWorld } from '../platform/mapSource';
import { drawText, textWidth, wrapText } from '../platform/pixelFont';
import { renderGame } from '../platform/render';
import { downloadSave, pickSaveFile, readSave, writeSave } from '../platform/saves';
import { TouchInput } from '../platform/touch';
import './bosses/index';
import { Game } from './game';
import { loadSave } from './save';

const params = new URLSearchParams(location.search);
const canvas = document.getElementById('game') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
const touchRoot = document.getElementById('touch') as HTMLElement;
const audio = createAudio();
let touchVisible = false;

function fitCanvas(): void {
  const stage = document.getElementById('stage') as HTMLElement;
  const W = window.innerWidth;
  const H = window.innerHeight;
  if (touchVisible) {
    // Layout classes for the on-screen controls (see game.css).
    document.body.classList.toggle('wide', W > H);
    document.body.classList.toggle('compact', W < 370 || (W > H && H < 480));
  }
  stage.style.paddingLeft = '';
  stage.style.paddingRight = '';
  const style = getComputedStyle(stage);
  const padL = parseFloat(style.paddingLeft);
  const padR = parseFloat(style.paddingRight);
  let availW = stage.clientWidth - padL - padR;
  const availH = stage.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
  // Integer scaling keeps every game pixel the same size. The factor is a
  // whole number of DEVICE pixels, so phones with a fractional pixel ratio
  // (2.625, 3.5 ...) stay sharp and use more of the screen.
  const dpr = window.devicePixelRatio > 0 ? window.devicePixelRatio : 1;
  const pick = (w: number): number => {
    const fit = Math.min(w / VIEW_W, availH / VIEW_H);
    return Number.isInteger(dpr) ? Math.max(1, Math.floor(fit)) : Math.max(1, Math.floor(fit * dpr)) / dpr;
  };
  let scale = pick(availW);
  if (touchVisible && W > H) {
    // Landscape: keep the screen clear of the stick (left) and the buttons
    // (right) when it still fits between them at the same size.
    let left = 0;
    let right = W;
    for (const el of touchRoot.querySelectorAll<HTMLElement>('button, #stick')) {
      const r = el.getBoundingClientRect();
      if (r.left + r.width / 2 < W / 2) left = Math.max(left, r.right + 4);
      else right = Math.min(right, r.left - 4);
    }
    left = Math.max(left, padL);
    right = Math.min(right, W - padR);
    if (pick(right - left) === scale) {
      stage.style.paddingLeft = `${left}px`;
      stage.style.paddingRight = `${W - right}px`;
      availW = right - left;
      scale = pick(availW);
    }
  }
  canvas.style.width = `${VIEW_W * scale}px`;
  canvas.style.height = `${VIEW_H * scale}px`;
  // Centring can land on half a pixel, which would blur everything: snap to whole device pixels.
  canvas.style.transform = '';
  const r = canvas.getBoundingClientRect();
  const snap = (v: number): number => Math.round(v * dpr) / dpr - v;
  const dx = snap(r.left);
  const dy = snap(r.top);
  if (dx !== 0 || dy !== 0) canvas.style.transform = `translate(${dx}px, ${dy}px)`;
}

function showTouchControls(): void {
  if (touchVisible) return;
  touchVisible = true;
  touchRoot.hidden = false;
  document.body.classList.add('touch');
  fitCanvas();
}
window.addEventListener('resize', fitCanvas);
window.addEventListener('orientationchange', fitCanvas);
window.visualViewport?.addEventListener('resize', fitCanvas);
fitCanvas();

const keyboard = new KeyboardInput(window);
const sources: InputSource[] = [keyboard, new GamepadInput(), new TouchInput(touchRoot, document.getElementById('stick')!, document.getElementById('stick-knob')!)];
const input = new InputTracker();
const resetInput = (): void => sources.forEach((s) => s.reset());
keyboard.onText = (ch) => {
  if (game) game.ui.typeChar(game, ch);
};
window.addEventListener('blur', resetInput);
window.addEventListener('pagehide', resetInput);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) resetInput();
});
if (params.get('touch') === '1' || window.matchMedia('(pointer: coarse)').matches) showTouchControls();
window.addEventListener('touchstart', showTouchControls, { once: true, passive: true });
for (const ev of ['keydown', 'pointerdown', 'touchstart'] as const) window.addEventListener(ev, () => audio.unlock(), { passive: true });

let game: Game | null = null;
let errorText = '';
const isPlaytest = params.get('playtest') === '1';

canvas.addEventListener('pointerdown', (e) => {
  if (!game) return;
  const r = canvas.getBoundingClientRect();
  game.ui.tap(game, ((e.clientX - r.left) / r.width) * VIEW_W, ((e.clientY - r.top) / r.height) * VIEW_H);
});

async function boot(): Promise<void> {
  try {
    const world = isPlaytest ? await loadPlaytestWorld() : await loadShippedWorld();
    if (!world) {
      errorText = 'NO PLAYTEST DATA FOUND. PRESS PLAYTEST IN THE EDITOR.';
      return;
    }
    for (const p of world.problems) console.warn(p);
    const g = new Game(world.maps, { startMap: world.manifest.startMap, startSpawn: world.manifest.startSpawn, playtest: isPlaytest });
    g.ui.host = {
      hasSave: () => !isPlaytest && readSave() !== null,
      loadSave: () => readSave(),
      exportSave: () => downloadSave(g.snapshot()),
      importSave: async () => {
        const r = await pickSaveFile();
        if (r.status !== 'ok') return r.status;
        // Only a file that validated replaces anything; the old save stays as the backup copy.
        if (g.mode !== 'title' || !g.loadGame(r.save)) return 'bad';
        g.ui.screen = 'none';
        if (!isPlaytest) writeSave(g.snapshot());
        g.saveDirty = false;
        return 'ok';
      },
      openEditor: () => (location.href = 'editor.html'),
      saveNow: () => {
        if (!isPlaytest && !g.p.dead) writeSave(g.snapshot());
        g.saveDirty = false;
      },
    };
    // The title screen (music volume, settings menu) uses the stored settings.
    const stored = isPlaytest ? null : readSave();
    if (stored) g.save.settings = { ...stored.settings };
    if (isPlaytest) {
      // Editor playtest: straight into the map with a throwaway test save.
      const test = world.testSave ? loadSave(world.testSave) : null;
      if (test) g.loadGame({ ...test, map: world.manifest.startMap, spawn: world.manifest.startSpawn });
      else {
        g.newGame('TESTER', 'DOG');
        g.setFlag('has_wand');
      }
      g.ui.screen = 'none';
      g.ui.open('none');
    }
    game = g;
  } catch (e) {
    errorText = `COULD NOT LOAD THE GAME: ${(e as Error).message}`.toUpperCase();
    console.error(e);
  }
}

let last = performance.now();
let acc = 0;
let musicNow = '';
function frame(now: number): void {
  // Clamp long gaps (tab switch) so the simulation never jumps.
  acc += Math.min(0.1, (now - last) / 1000);
  last = now;
  const g = game;
  if (g) {
    while (acc >= SIM_DT) {
      input.update(combineSamples(sources.map((s) => s.poll())));
      g.update(SIM_DT, input);
      acc -= SIM_DT;
    }
    keyboard.textMode = g.ui.wantsText;
    for (const id of g.sfx) audio.sfx(id);
    g.sfx.length = 0;
    if (g.music !== musicNow) {
      musicNow = g.music;
      audio.music(musicNow);
    }
    audio.volumes(g.save.settings.music / 10, g.save.settings.sfx / 10);
    if (g.saveDirty && g.mode !== 'title') {
      g.saveDirty = false;
      // Playtests never touch the real save.
      if (!isPlaytest && (!g.script.active || g.saveNow) && !g.p.dead) {
        g.saveNow = false;
        writeSave(g.snapshot());
      }
      else if (!isPlaytest) g.saveDirty = true;
    }
    renderGame(ctx, g, now / 1000);
  } else {
    ctx.fillStyle = '#14121a';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // Loading, or a readable reason why the game could not start.
    const lines = errorText ? wrapText(errorText, 36) : ['LOADING...'];
    lines.forEach((l, i) => drawText(ctx, l, Math.max(2, Math.floor((VIEW_W - textWidth(l)) / 2)), 60 + i * 8, errorText ? '#ff6b6b' : '#8a8698'));
  }
  requestAnimationFrame(frame);
}

// Handle for automated tests and console debugging (not needed for play).
Object.assign(window, { __eoa: { get game() { return game; }, input } });

void boot();
requestAnimationFrame(frame);

// ---------------------------------------------------------- zoom guard
// Phones (iOS Safari in particular) ignore "user-scalable=no": fast taps on
// the buttons count as a double-tap zoom and two fingers pinch the page.
// Since the page also blocks gestures, the player could then not zoom back
// out. Block every way of zooming, and undo a zoom that slipped through.
{
  const stop = (e: Event): void => e.preventDefault();
  for (const type of ['gesturestart', 'gesturechange', 'gestureend', 'dblclick']) document.addEventListener(type, stop, { passive: false });
  document.addEventListener('touchmove', (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
  let lastTouchEnd = 0;
  document.addEventListener('touchend', (e) => {
    const now = performance.now();
    if (now - lastTouchEnd < 350 && e.cancelable) e.preventDefault(); // second tap of a double-tap
    lastTouchEnd = now;
  }, { passive: false });
  window.addEventListener('wheel', (e) => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });
  // If the page is zoomed anyway, re-applying the viewport tag resets it.
  const vv = window.visualViewport;
  const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
  if (vv && meta) {
    const content = meta.content;
    vv.addEventListener('resize', () => {
      if (vv.scale <= 1.01) return;
      meta.content = 'width=device-width, initial-scale=1, minimum-scale=1, maximum-scale=1, user-scalable=no';
      requestAnimationFrame(() => (meta.content = content));
    });
  }
}
