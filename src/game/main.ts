// Browser entry point: wires input, storage, audio and the canvas to the
// platform-neutral Game.

import { SIM_DT, VIEW_H, VIEW_W } from '../core/config';
import { combineSamples, InputTracker, type InputSource } from '../core/input';
import { createAudio } from '../platform/audio';
import { Freshness, versionOf } from '../platform/fresh';
import { GamepadInput } from '../platform/gamepad';
import { KeyboardInput } from '../platform/keyboard';
import { loadPlaytestWorld, loadShippedWorld } from '../platform/mapSource';
import { drawText, textWidth, wrapText } from '../platform/pixelFont';
import { forgetPlates } from '../platform/plates';
import { renderGame } from '../platform/render';
import { effects } from '../platform/fx/hooks';
import { Losses } from '../platform/lost';
import { rot } from '../platform/rot';
import { setDeckShowsSpell } from '../platform/hud';
import { beginSave, downloadSave, hasOlderSave, pickSaveFile, readSave, readSettings, savedElsewhere, takeSave, writeSave, writeSettings } from '../platform/saves';
import { TouchInput } from '../platform/touch';
import './bosses/index';
import { Game } from './game';
import { musicDirector } from './musicDirector';
import { calm, footing, standAgain } from './resume';
import { openingActive } from './opening';
import { loadSave } from './save';

const params = new URLSearchParams(location.search);
const canvas = document.getElementById('game') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
const touchRoot = document.getElementById('touch') as HTMLElement;
const audio = createAudio();
const director = musicDirector();
// The shell (screen frame, control deck, settings sheet) is laid out by the
// touch layer: see src/platform/touch.ts and touchLayout.ts.
const touch = new TouchInput({
  root: touchRoot,
  canvas,
  frame: document.getElementById('frame') as HTMLElement,
  hint: document.getElementById('hint') as HTMLElement,
  sheet: document.getElementById('sheet') as HTMLElement,
  insets: params.get('safe'),
});
function fitCanvas(): void {
  touch.layout();
}
function showTouchControls(): void {
  touch.show();
}
window.addEventListener('resize', fitCanvas);
window.addEventListener('orientationchange', () => {
  // Every control moves under the fingers: let go of all of them rather than keep a stale hold.
  for (const s of sources) s.reset();
  // Every button has just moved: a running fight waits while the player finds them again.
  if (game && touch.isActive && game.mode === 'play' && !game.script.active && game.ui.screen === 'none' && !game.ui.hasPending) game.ui.open('pause');
  fitCanvas();
  // Some phones report the old size during the rotation: measure again once it has settled.
  setTimeout(fitCanvas, 250);
});
window.visualViewport?.addEventListener('resize', fitCanvas);
fitCanvas();

const keyboard = new KeyboardInput(window);
const sources: InputSource[] = [keyboard, new GamepadInput(), touch];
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
// Any touch brings the deck (back): hybrid laptops get it on first touch, and it returns after keys or a pad put it away.
window.addEventListener('touchstart', showTouchControls, { passive: true });
for (const ev of ['keydown', 'pointerdown', 'touchstart'] as const) window.addEventListener(ev, () => audio.unlock(), { passive: true });

let game: Game | null = null;
// Opening the touch settings pauses a running game.
let sheetPaused = false;
touch.onSheet = (open) => {
  if (!game) return;
  if (open) {
    sheetPaused = game.mode === 'play' && !game.script.active && game.ui.screen === 'none';
    if (sheetPaused) game.ui.open('pause');
  } else {
    // The sheet paused the game by itself: closing it goes straight back to play.
    if (sheetPaused && game.ui.screen === 'pause') game.ui.open('none');
    sheetPaused = false;
  }
};
let errorText = '';
const isPlaytest = params.get('playtest') === '1';

// A newer version is taken up by itself: see src/platform/fresh.ts.
const STOOD = 'eoa.fresh.stood';
/** The player is choosing a save file: the page goes away and comes back, and must stay. */
let picking = false;
/** Something is held down or pushed, on whatever he plays with. */
let pressing = false;
const tabStore = ((): Storage | null => {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
})();
const fresh = new Freshness({
  running: import.meta.env.DEV || isPlaytest ? '' : versionOf(document.documentElement.outerHTML),
  page: location.origin + location.pathname,
  fetch: (url, init) => fetch(url, init),
  store: tabStore,
  now: () => performance.now() / 1000,
  clock: () => Date.now() / 1000,
  place: () => {
    if (!game || document.hidden || picking || touch.isSheetOpen || pressing || navigator.onLine === false) return 'busy';
    if (game.mode === 'title') return game.ui.screen === 'title' && !game.cinema.front ? 'title' : 'busy';
    return calm(game) ? 'calm' : 'busy';
  },
  keep: () => {
    // (Somebody has played on in another tab: his save is not written over just because this one is looked at.)
    if (!game || savedElsewhere() || !writeSave(game.snapshot())) return false;
    try {
      tabStore!.setItem(STOOD, JSON.stringify(footing(game)));
      return true;
    } catch {
      return false;
    }
  },
  reload: () => location.reload(),
});
// What was painted may be gone when the page comes back: see src/platform/lost.ts.
const losses = new Losses({
  sheet: (w, h) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c.getContext('2d')!;
  },
  now: () => performance.now() / 1000,
  clock: () => Date.now() / 1000,
  store: tabStore,
  place: () => fresh.place(),
  online: () => navigator.onLine !== false && !document.hidden && !picking,
  // (Out of doors, and nothing under way that a new start would lose.)
  safe: () => !!game && !isPlaytest && (game.mode === 'play' || game.mode === 'menu') && game.map.kind === 'overworld' && game.dungeonId === '' && !game.script.active && !game.cinema.active && !game.boss && !game.first && !game.fade && !game.slide && !game.p.dead && !openingActive(game),
  keep: () => fresh.keep(),
  reload: () => location.reload(),
});
canvas.addEventListener('contextrestored', () => losses.returned());
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    fresh.returned();
    losses.returned();
  }
});
window.addEventListener('pageshow', (e) => {
  if (e.persisted) {
    fresh.returned();
    losses.returned();
  }
});
/** Loaded again in the middle of play: straight on from where the hero stood. The note holds for one start. */
function goOn(g: Game): void {
  try {
    const note = tabStore?.getItem(STOOD);
    if (!note) return;
    tabStore!.removeItem(STOOD);
    const settings = { ...g.save.settings };
    if (!g.loadGame(takeSave())) return;
    g.save.settings = settings;
    g.ui.open('none');
    standAgain(g, JSON.parse(note));
  } catch {
    // no note, no matter: the title screen has Continue
  }
}

canvas.addEventListener('pointerdown', (e) => {
  if (!game) return;
  const r = canvas.getBoundingClientRect();
  game.ui.tap(game, ((e.clientX - r.left) / r.width) * VIEW_W, ((e.clientY - r.top) / r.height) * VIEW_H);
});

async function boot(): Promise<void> {
  try {
    const world = isPlaytest ? await loadPlaytestWorld() : await loadShippedWorld();
    if (!world) {
      errorText = 'NO TEST MAP WAS FOUND. PRESS PLAYTEST IN THE MAP EDITOR.';
      return;
    }
    for (const p of world.problems) console.warn(p);
    const g = new Game(world.maps, { startMap: world.manifest.startMap, startSpawn: world.manifest.startSpawn, playtest: isPlaytest });
    g.ui.host = {
      hasSave: () => !isPlaytest && readSave() !== null,
      hasOlderSave: () => !isPlaytest && hasOlderSave(),
      loadSave: () => takeSave(),
      exportSave: () => downloadSave(g.snapshot()),
      importSave: async () => {
        picking = true;
        const r = await pickSaveFile().finally(() => (picking = false));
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
      // (Without this the former game would still be there until the first scene is over, and Continue would bring it back.)
      beginSave: () => {
        if (!isPlaytest) beginSave(g.snapshot());
      },
      ...(isPlaytest ? { restartPlaytest: () => location.reload() } : {}),
      saveSettings: (s) => {
        if (!isPlaytest) writeSettings(s);
      },
    };
    // The title screen (music volume, settings menu) uses the stored settings.
    const stored = isPlaytest ? null : readSave();
    // Settings stored on their own win: they also hold what was changed on the title screen.
    const settings = isPlaytest ? null : (readSettings() ?? stored?.settings ?? null);
    if (settings) g.save.settings = { ...settings };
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
    else goOn(g);
    game = g;
  } catch (e) {
    errorText = `THE GAME COULD NOT LOAD: ${(e as Error).message}`.toUpperCase();
    console.error(e);
  }
}

let last = performance.now();
let acc = 0;
/** Milliseconds a frame leaves over, on average. */
let spare = 1.4;
function frame(now: number): void {
  // (Out of sight: nothing is stepped or drawn. Most browsers stop asking by themselves; some web views do not.)
  if (document.hidden) {
    last = now;
    requestAnimationFrame(frame);
    return;
  }
  // Clamp long gaps (tab switch) so the simulation never jumps.
  const passed = Math.min(0.1, (now - last) / 1000);
  acc += passed;
  last = now;
  const g = game;
  if (g) {
    const begun = performance.now();
    // (What he is about to see is still being painted: the game stands still for that moment.)
    if (rot.holds(g)) acc = 0;
    while (acc >= SIM_DT) {
      const samples = sources.map((s) => s.poll());
      // Keys or a pad in use: the key hint has done its job, and an idle touch deck steps aside.
      if (samples[0]!.held.size > 0 || samples[1]!.held.size > 0 || samples[0]!.move.x !== 0 || samples[0]!.move.y !== 0 || samples[1]!.move.x !== 0 || samples[1]!.move.y !== 0) touch.noteOtherInput(now);
      // Prompts name the button of whatever was used last.
      const busy = samples.findIndex((s) => s.held.size > 0 || s.move.x !== 0 || s.move.y !== 0);
      pressing = busy >= 0;
      if (busy >= 0) g.ui.device = (['keys', 'pad', 'touch'] as const)[busy]!;
      else if (touch.isActive) g.ui.device = 'touch';
      input.update(combineSamples(samples));
      g.update(SIM_DT, input);
      acc -= SIM_DT;
    }
    keyboard.textMode = g.ui.wantsText;
    // The music hears about this frame's effects before they are played and cleared.
    const score = director.step(g, passed);
    audio.state(score.state);
    for (const id of score.stings) audio.sting(id);
    for (const id of g.sfx) {
      audio.sfx(id);
      touch.sfx(id); // haptics
    }
    g.ui.touch = touch.isActive;
    touch.sync(g);
    setDeckShowsSpell(touch.isActive);
    g.sfx.length = 0;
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
    fresh.step();
    losses.step();
    renderGame(ctx, g, now / 1000);
    // What is left of this frame may go into painting ahead in the next one: a little more than half of it at most.
    const used = performance.now() - begun - rot.cost.work;
    spare += (Math.min(16.7, Math.max(4, passed * 1000)) * 0.55 - used - spare) * 0.1;
    rot.spare = Math.max(1.4, Math.min(7, spare));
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
Object.assign(window, { __eoa: { get game() { return game; }, input, audio, rot, effects, chill: forgetPlates } });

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
  document.addEventListener('touchmove', (e) => { if (e.touches.length > 1 && e.cancelable) e.preventDefault(); }, { passive: false });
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
