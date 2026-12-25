// Browser entry point for the game: wires platform adapters (input, canvas,
// storage) to the platform-neutral simulation in src/core.

import { cameraFor } from '../core/camera';
import { PLAYER, SIM_DT, TILE, VIEW_H, VIEW_W } from '../core/config';
import { ACTIONS, combineSamples, InputTracker, type InputSource } from '../core/input';
import type { GameMap } from '../core/mapFormat';
import { createWorld, findInteractable, playerFrame, stepWorld, type World } from '../core/world';
import { GamepadInput } from '../platform/gamepad';
import { KeyboardInput } from '../platform/keyboard';
import { loadPlaytestWorld, loadShippedWorld, type LoadedWorld } from '../platform/mapSource';
import { drawText, LINE_HEIGHT, textWidth, wrapText } from '../platform/pixelFont';
import { buildPlaceholderAtlas } from '../platform/placeholderArt';
import { drawCollisionOverlay, drawLayer, type View } from '../platform/renderer';
import { TouchInput } from '../platform/touch';

type Mode = 'play' | 'dialogue' | 'pause' | 'fade';

interface MenuItem {
  label: () => string;
  run: () => void;
}

const params = new URLSearchParams(location.search);
const canvas = document.getElementById('game') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
ctx.imageSmoothingEnabled = false;

// ------------------------------------------------------------ canvas size
const touchRoot = document.getElementById('touch') as HTMLElement;
let touchVisible = false;

function fitCanvas(): void {
  const stage = document.getElementById('stage') as HTMLElement;
  const style = getComputedStyle(stage);
  const availW = stage.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  const availH = stage.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
  // Integer scaling keeps every game pixel the same size.
  const scale = Math.max(1, Math.floor(Math.min(availW / VIEW_W, availH / VIEW_H)));
  canvas.style.width = `${VIEW_W * scale}px`;
  canvas.style.height = `${VIEW_H * scale}px`;
}

function showTouchControls(): void {
  if (touchVisible) return;
  touchVisible = true;
  touchRoot.hidden = false;
  document.body.classList.add('touch');
  fitCanvas();
}

window.addEventListener('resize', fitCanvas);
fitCanvas();

// ------------------------------------------------------------------ input
const keyboard = new KeyboardInput(window);
const gamepad = new GamepadInput();
const touch = new TouchInput(touchRoot, document.getElementById('stick')!, document.getElementById('stick-knob')!);
const sources: InputSource[] = [keyboard, gamepad, touch];
const input = new InputTracker();

function resetInput(): void {
  for (const s of sources) s.reset();
}
window.addEventListener('blur', resetInput);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) resetInput();
});
if (params.get('touch') === '1' || window.matchMedia('(pointer: coarse)').matches) showTouchControls();
window.addEventListener('touchstart', showTouchControls, { once: true, passive: true });

// ------------------------------------------------------------------ state
const atlas = buildPlaceholderAtlas();
let loaded: LoadedWorld | null = null;
let world: World | null = null;
let mode: Mode = 'play';
let isPlaytest = false;
let errorText: string | null = null;

let dialoguePages: string[][] = [];
let dialoguePage = 0;
let menuIndex = 0;
let showCollision = false;
let showInputTest = false;
let bannerText = '';
let bannerTime = 0;

const FADE_TIME = 0.18;
let fadeT = 0;
let fadeOut = true;
let fadeTarget: { map: string; spawn: string } | null = null;

const menu: MenuItem[] = [
  { label: () => 'RESUME', run: () => (mode = 'play') },
  { label: () => `INPUT TEST: ${showInputTest ? 'ON' : 'OFF'}`, run: () => (showInputTest = !showInputTest) },
  { label: () => `COLLISION VIEW: ${showCollision ? 'ON' : 'OFF'}`, run: () => (showCollision = !showCollision) },
  { label: () => 'OPEN MAP EDITOR', run: () => (location.href = 'editor.html') },
];

function enterMap(mapId: string, spawnId: string | null): void {
  const map: GameMap | undefined = loaded?.maps.get(mapId);
  if (!map) {
    errorText = `MAP "${mapId}" NOT FOUND.`;
    return;
  }
  world = createWorld(map, spawnId);
  bannerText = map.name;
  bannerTime = 2.5;
}

function openDialogue(text: string): void {
  const lines = wrapText(text, 36);
  dialoguePages = [];
  for (let i = 0; i < lines.length; i += 3) dialoguePages.push(lines.slice(i, i + 3));
  dialoguePage = 0;
  mode = 'dialogue';
}

function advanceDialogue(): void {
  dialoguePage++;
  if (dialoguePage >= dialoguePages.length) mode = 'play';
}

// Pointer/tap on the canvas: lets touch and mouse users drive menus and
// dialogue directly, in addition to the on-screen buttons.
const MENU_X = 28;
const MENU_Y = 50;
const MENU_ROW = 14;
canvas.addEventListener('pointerdown', (e) => {
  const r = canvas.getBoundingClientRect();
  const y = ((e.clientY - r.top) / r.height) * VIEW_H;
  if (mode === 'dialogue') advanceDialogue();
  else if (mode === 'pause') {
    const i = Math.floor((y - MENU_Y + 4) / MENU_ROW);
    if (i >= 0 && i < menu.length) {
      menuIndex = i;
      menu[i]!.run();
    }
  }
});

// ----------------------------------------------------------------- update
let acc = 0;

function update(dt: number): void {
  input.update(combineSamples(sources.map((s) => s.poll())));
  if (!world) return;
  bannerTime = Math.max(0, bannerTime - dt);

  if (mode === 'pause') {
    const step = input.menuY();
    if (step !== 0) menuIndex = (menuIndex + step + menu.length) % menu.length;
    if (input.wasPressed('interact')) menu[menuIndex]!.run();
    else if (input.wasPressed('pause')) mode = 'play';
    return;
  }
  if (mode === 'dialogue') {
    if (input.wasPressed('interact')) advanceDialogue();
    return;
  }
  if (mode === 'fade') {
    fadeT += dt / FADE_TIME;
    if (fadeT >= 1) {
      if (fadeOut && fadeTarget) {
        enterMap(fadeTarget.map, fadeTarget.spawn);
        fadeOut = false;
        fadeT = 0;
      } else mode = 'play';
    }
    return;
  }

  if (input.wasPressed('pause')) {
    mode = 'pause';
    menuIndex = 0;
    return;
  }
  if (input.wasPressed('interact')) {
    const target = findInteractable(world);
    if (target) {
      openDialogue(String(target.props.text ?? '...'));
      return;
    }
  }

  acc += dt;
  while (acc >= SIM_DT) {
    stepWorld(world, input.move, SIM_DT);
    acc -= SIM_DT;
    if (world.pendingTransition) {
      const t = world.pendingTransition;
      world.pendingTransition = null;
      if (loaded?.maps.has(t.targetMap)) {
        fadeTarget = { map: t.targetMap, spawn: t.targetSpawn };
        fadeOut = true;
        fadeT = 0;
        mode = 'fade';
      } else {
        openDialogue(`This path leads to "${t.targetMap}", which does not exist yet.`);
      }
      acc = 0;
      break;
    }
  }
}

// ----------------------------------------------------------------- render
function panel(x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = '#14121a';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#e8e4d8';
  ctx.fillRect(x + 1, y + 1, w - 2, 1);
  ctx.fillRect(x + 1, y + h - 2, w - 2, 1);
  ctx.fillRect(x + 1, y + 1, 1, h - 2);
  ctx.fillRect(x + w - 2, y + 1, 1, h - 2);
}

function render(): void {
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  if (errorText || !world) {
    const lines = wrapText(errorText ?? 'LOADING...', 38);
    lines.forEach((l, i) => drawText(ctx, l, 4, 4 + i * LINE_HEIGHT, '#e8e4d8'));
    return;
  }
  const { map, player } = world;
  // Render from whole-pixel positions so sprites and tiles never shimmer.
  const px = Math.round(player.x);
  const py = Math.round(player.y);
  const cam = cameraFor(px + PLAYER.hitboxW / 2, py + PLAYER.hitboxH / 2, VIEW_W, VIEW_H, map.width * TILE, map.height * TILE);
  const view: View = { originX: cam.x, originY: cam.y, scale: 1, width: VIEW_W, height: VIEW_H };

  drawLayer(ctx, atlas, map, 'ground', view, world.time);
  drawLayer(ctx, atlas, map, 'objects', view, world.time);
  const src = atlas.player(player.facing, playerFrame(player));
  ctx.drawImage(atlas.image, src.sx, src.sy, PLAYER.spriteW, PLAYER.spriteH, px - PLAYER.hitboxOffsetX - cam.x, py - PLAYER.hitboxOffsetY - cam.y, PLAYER.spriteW, PLAYER.spriteH);
  drawLayer(ctx, atlas, map, 'foreground', view, world.time);

  if (showCollision) {
    drawCollisionOverlay(ctx, map, view);
    ctx.fillStyle = 'rgba(80, 220, 255, 0.7)';
    ctx.fillRect(px - cam.x, py - cam.y, PLAYER.hitboxW, PLAYER.hitboxH);
  }

  if (mode === 'fade') {
    // Stepped fade (4 levels) for a retro feel.
    const t = fadeOut ? fadeT : 1 - fadeT;
    ctx.fillStyle = `rgba(0,0,0,${Math.min(1, Math.ceil(t * 4) / 4)})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  if (bannerTime > 0 && mode !== 'pause') {
    const w = textWidth(bannerText) + 8;
    panel(Math.floor((VIEW_W - w) / 2), 3, w, 11);
    drawText(ctx, bannerText, Math.floor((VIEW_W - w) / 2) + 4, 6, '#e8e4d8');
  }
  if (isPlaytest) drawText(ctx, 'PLAYTEST', VIEW_W - textWidth('PLAYTEST') - 2, VIEW_H - 7, '#ffb347');

  if (showInputTest) {
    const held = input.heldActions().join(' ') || '-';
    const mv = `MOVE ${input.move.x.toFixed(2)} ${input.move.y.toFixed(2)}`;
    ctx.fillStyle = 'rgba(20,18,26,0.8)';
    ctx.fillRect(0, VIEW_H - 24, VIEW_W, 17);
    drawText(ctx, mv, 2, VIEW_H - 22, '#abdcd8');
    drawText(ctx, held, 2, VIEW_H - 15, '#f5e663');
  }

  if (mode === 'dialogue') {
    panel(2, VIEW_H - 34, VIEW_W - 4, 32);
    (dialoguePages[dialoguePage] ?? []).forEach((l, i) => drawText(ctx, l, 8, VIEW_H - 28 + i * LINE_HEIGHT, '#e8e4d8'));
    if (Math.floor(performance.now() / 400) % 2 === 0) drawText(ctx, '>', VIEW_W - 10, VIEW_H - 10, '#f5e663');
  }

  if (mode === 'pause') {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    panel(16, 22, VIEW_W - 32, 100);
    drawText(ctx, 'PAUSED', Math.floor((VIEW_W - textWidth('PAUSED')) / 2), 32, '#f5e663');
    menu.forEach((item, i) => {
      const y = MENU_Y + i * MENU_ROW;
      if (i === menuIndex) drawText(ctx, '>', MENU_X - 6, y, '#f5e663');
      drawText(ctx, item.label(), MENU_X, y, i === menuIndex ? '#ffffff' : '#b9b4a6');
    });
  }
}

// ------------------------------------------------------------------- loop
let last = performance.now();
function frame(now: number): void {
  // Clamp long gaps (tab switch, breakpoint) so the simulation never jumps.
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  update(dt);
  render();
  requestAnimationFrame(frame);
}

async function boot(): Promise<void> {
  try {
    if (params.get('playtest') === '1') {
      loaded = loadPlaytestWorld();
      isPlaytest = loaded !== null;
      if (!loaded) errorText = 'NO PLAYTEST DATA FOUND. PRESS PLAYTEST IN THE EDITOR.';
    } else {
      loaded = await loadShippedWorld();
    }
    if (loaded) {
      for (const p of loaded.problems) console.warn(p);
      enterMap(loaded.manifest.startMap, loaded.manifest.startSpawn);
    }
  } catch (e) {
    errorText = `COULD NOT LOAD THE GAME: ${(e as Error).message}`;
  }
}

// Small handle for automated smoke tests and debugging in the console.
Object.assign(window, {
  __eoa: { get world() { return world; }, get mode() { return mode; }, actions: ACTIONS },
});

void boot();
requestAnimationFrame(frame);
