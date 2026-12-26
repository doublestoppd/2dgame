// Map editor UI (mouse, keyboard and touch). All map knowledge comes from
// src/core/mapFormat.ts - the same loader, validator and serializer the game
// uses - so what you edit here is exactly what the game plays. Pure editing
// logic lives in ops.ts / history.ts / checks.ts / testSave.ts (unit tested);
// this file only wires it to the page.

import { TILE } from '../core/config';
import { ENTITY_TYPE_BY_ID, ENTITY_TYPES, type EntityTypeDef, type PropField } from '../core/entityTypes';
import {
  cellIndex,
  cloneEntity,
  createEmptyMap,
  getTileId,
  inBounds,
  isValidId,
  LAYER_NAMES,
  MAP_KINDS,
  MAX_MAP_DIMENSION,
  parseManifest,
  parseMap,
  serializeMap,
  TERRAIN_NAMES,
  type GameMap,
  type LayerName,
  type MapEntity,
  type MapKind,
  type PropValue,
  type WorldManifest,
} from '../core/mapFormat';
import { TILE_BY_ID, TILES, TILESET_ID } from '../core/tileset';
import { DUNGEONS, ENEMIES, LOOKS, RINGS, SCRIPTS, SPELL_ORDER, SPELLS } from '../game/data';
import { loadShippedWorld, type PlaytestBundle } from '../platform/mapSource';
import { drawMillSails, millsOf } from '../platform/mills';
import { drawCollisionOverlay, drawLayer, drawTile, type View } from '../platform/renderer';
import { KEY_EDITOR_MAPS, KEY_PLAYTEST, loadJson, saveJson } from '../platform/storage';
import { checkMap, checkWorld, sortIssues, type ContentTables, type EditorIssue } from './checks';
import { $, button, check, checkbox, comboInput, download, h, hint, icon, iconButton, numberInput, openDialog, put, row, selectInput, textArea, textInput, withSuggestions, type IconName } from './dom';
import { History, metaCommand, replaceCommand, StrokeRecorder, takeMeta, type MetaSnapshot } from './history';
import {
  autoTerrainRect,
  changedMapTexts,
  clipRect,
  coerceLoose,
  coerceProp,
  defaultProps,
  duplicateEntity,
  entityAt,
  entityIdProblem,
  entitySpriteId,
  extraPropKeys,
  fieldValue,
  fillRect,
  floodFill,
  floodTerrain,
  looseTypeOf,
  mapDungeon,
  moveEntity,
  paintBrush,
  pickTile,
  playtestMapTexts,
  propKeyProblem,
  resizeEntity,
  resizeMap,
  terrainBrush,
  terrainRect,
  uniqueEntityId,
  withTempSpawn,
  type LooseType,
} from './ops';
import {
  centredOrigin,
  cleanRecent,
  fitZoom,
  issueBadge,
  layoutMode,
  LONG_PRESS_MS,
  pushRecent,
  sheetHeights,
  snapSheet,
  TAP_SLOP,
  mapTitleNote,
  toastDuration,
  type Insets,
  type LayoutMode,
  type SheetSnap,
} from './touchUi';
import { buildTestSave, KEY_TEST_INVENTORY, MAX_HEARTS, MIN_HEARTS, normalizeTestInventory, type TestInventory } from './testSave';

// ------------------------------------------------------------- vocabulary
type Mode = 'brush' | 'rect' | 'fill' | 'pick' | 'select' | 'place' | 'pan' | 'playhere';
type Ink = 'tile' | 'erase' | 'terrain';
type TabName = 'tiles' | 'terrain' | 'things' | 'maps';

interface Cell {
  x: number;
  y: number;
}

interface Doc {
  map: GameMap;
  history: History;
  /** Cached export text; null after any change. */
  text: string | null;
  /** Where the user was looking when they left this map. */
  view: { originX: number; originY: number; zoom: number } | null;
}

interface WorkingCopy {
  startMap: string;
  startSpawn: string;
  /** Only maps that differ from the published version. */
  maps: Record<string, string>;
}

type PanelName = 'tiles' | 'terrain' | 'things' | 'maps' | 'layers' | 'map' | 'thing' | 'problems' | 'more';

const TOOLS: { id: Mode; label: string; short: string; icon: IconName; key: string; title: string }[] = [
  { id: 'brush', label: 'Brush', short: 'Brush', icon: 'brush', key: 'b', title: 'Drag to paint tile by tile' },
  { id: 'rect', label: 'Box', short: 'Box', icon: 'rect', key: 'r', title: 'Drag a box; it is filled when you let go' },
  { id: 'fill', label: 'Fill', short: 'Fill', icon: 'fill', key: 'g', title: 'Press an area to fill everything connected to it' },
  { id: 'pick', label: 'Pick', short: 'Pick', icon: 'pick', key: 'i', title: 'Press a tile on the map to paint with it (also: Alt + click with any tool, or hold a finger on the map)' },
  { id: 'select', label: 'Select', short: 'Select', icon: 'select', key: 'v', title: 'Press a thing to edit it, drag to move it, drag its corner to resize it' },
  { id: 'place', label: 'Place', short: 'Place', icon: 'place', key: 'p', title: 'Press the map to place the thing chosen in the Things tab' },
  { id: 'pan', label: 'Move view', short: 'Move', icon: 'pan', key: 'h', title: 'Drag to move around the map' },
  { id: 'playhere', label: 'Play here', short: 'Play here', icon: 'playhere', key: 't', title: 'Press any tile to start a playtest with the hero standing there' },
];

// The phone and tablet layout: where each panel lives in the page, what its
// sheet is called, and the tabs along the bottom (or the right-hand rail).
const PANEL_EL: Record<PanelName, string> = {
  tiles: 'tab-tiles',
  terrain: 'tab-terrain',
  things: 'tab-things',
  maps: 'tab-maps',
  layers: 'panel-layers',
  map: 'panel-map',
  thing: 'panel-thing',
  problems: 'panel-problems',
  more: 'panel-more',
};
const PANEL_TITLES: Record<PanelName, string> = {
  tiles: 'Paint',
  terrain: 'Paint',
  things: 'Paint',
  maps: 'Maps',
  layers: 'Brush and layers',
  map: 'Map settings',
  thing: 'Selected thing',
  problems: 'Problems',
  more: 'More',
};
const PAINT_PANELS: readonly PanelName[] = ['tiles', 'terrain', 'things'];
const SIDE_TABS: readonly PanelName[] = ['tiles', 'terrain', 'things', 'maps'];
type DockTab = 'paint' | 'layers' | 'maps' | 'map' | 'problems' | 'more';
const DOCK_TABS: { id: DockTab; label: string; icon: IconName; title: string }[] = [
  { id: 'paint', label: 'Paint', icon: 'grid', title: 'Tiles, terrain and things to put on the map' },
  { id: 'layers', label: 'Layers', icon: 'layers', title: 'Brush size, layers and what is shown' },
  { id: 'maps', label: 'Maps', icon: 'maps', title: 'All maps of the game' },
  { id: 'map', label: 'Settings', icon: 'settings', title: 'Overview, name and properties of this map' },
  { id: 'problems', label: 'Problems', icon: 'warn', title: 'What still needs fixing' },
  { id: 'more', label: 'More', icon: 'more', title: 'New map, import, export, help...' },
];
const KEY_RECENT_TILES = 'eoa.editor.recentTiles.v1';
const KEY_LAST_MAP = 'eoa.editor.lastMap.v1';
const INKS: { id: Ink; label: string; title: string }[] = [
  { id: 'tile', label: 'Tile', title: 'Paint the tile selected in the Tiles tab' },
  { id: 'erase', label: 'Eraser (E)', title: 'Remove tiles from the active layer' },
  { id: 'terrain', label: 'Terrain (C)', title: 'Paint what the ground does (wall, water, pit...) without changing how it looks' },
];
const DRAW_MODES: readonly Mode[] = ['brush', 'rect', 'fill'];
const ZOOMS = [0.25, 0.375, 0.5, 0.75, 1, 2, 3, 4, 6, 8];

const LAYER_LABELS: Record<LayerName, string> = { ground: 'Ground', objects: 'Objects (on the ground)', foreground: 'Foreground (over the hero)' };
const CATEGORY_LABELS: Record<LayerName, string> = { ground: 'Ground tiles', objects: 'Object tiles', foreground: 'Foreground tiles (drawn over the hero)' };
const KIND_LABELS: Record<MapKind, string> = { overworld: 'Overworld', interior: 'Interiors (houses, caves)', dungeon: 'Dungeons', test: 'Test maps' };
const ENTITY_GROUP_LABELS: Record<string, string> = { core: 'Basics', story: 'Story and characters', items: 'Items and treasure', puzzle: 'Puzzles and doors', combat: 'Enemies', world: 'World' };

// Same colours as the terrain overlay in src/platform/renderer.ts.
const TERRAIN_COLORS = ['rgba(255,255,255,0.06)', 'rgba(255,40,60,0.6)', 'rgba(40,90,255,0.6)', 'rgba(90,200,255,0.5)', 'rgba(0,0,0,0.8)', 'rgba(255,140,0,0.7)', 'rgba(150,60,200,0.65)', 'rgba(0,220,220,0.65)', 'rgba(255,255,255,0.6)'];
const TERRAIN_HELP = [
  'Normal ground. The hero walks freely.',
  'A wall. Nothing can walk through.',
  'The hero swims here.',
  'The hero walks through with splashes.',
  'The hero falls in, is hurt and returns to safe ground.',
  'Burns the hero.',
  'The hero can wade but is hurt every few moments.',
  'Too strong to cross until it is frozen.',
  'Slippery ground.',
];

// Copied from the notes at the top of src/core/entityTypes.ts.
const COND_CHEATSHEET = [
  'flag:NAME - a story flag is set   (!flag:NAME - is NOT set)',
  'relics>=2 - the hero has at least 2 Aetherstones',
  'tiers>=1 - at least 1 dungeon pair is finished',
  'spell:flame - the hero knows that spell',
  'dungeon:d01 - that dungeon is complete',
  'boss:d01 - that dungeon\'s guardian is beaten',
  'quest:ID=STAGE - a quest is at that stage',
  'phase:b - the Rift spell has switched the map to phase b',
  'is:revealed - Revelation is active',
  'Join with , for AND and | for OR. Put ! in front for NOT.',
  'Example: flag:gate_open,spell:frost',
];
const ITEM_CHEATSHEET = [
  'key - a small key for this dungeon',
  'bosskey - the gateway key',
  'map - the dungeon map      compass - the compass',
  'crowns:50 - money (any amount)',
  'fragment - a heart fragment',
  'ring:ID - a ring      spell:ID - a spell',
  'item:ID - another item      heal:2 - restore one heart',
];

const canvas = $<HTMLCanvasElement>('view');
const ctx = canvas.getContext('2d')!;
const mini = $<HTMLCanvasElement>('minimap');
const miniCtx = mini.getContext('2d')!;
const statusEl = $('status');

// ------------------------------------------------------------------ state
const docs = new Map<string, Doc>();
/** Published maps as the editor would export them (id -> text). */
const baseline = new Map<string, string>();
let shippedManifest: WorldManifest | null = null;
let startMap = '';
let startSpawn = '';
let currentId = '';
let mode: Mode = 'brush';
let ink: Ink = 'tile';
let layer: LayerName = 'ground';
let tileId = 'grass';
let terrainKind = 1;
let placeType = 'spawn';
let brushSize = 1;
let selectedId: string | null = null;
let clipboard: MapEntity | null = null;
let tab: TabName = 'tiles';
const visible: Record<LayerName, boolean> = { ground: true, objects: true, foreground: true };
const view = { originX: 0, originY: 0, zoom: 2 };
let hover: Cell | null = null;
let spaceDown = false;
let dirty = true;
let inventory: TestInventory = normalizeTestInventory(loadJson<unknown>(KEY_TEST_INVENTORY));
let recentTiles: string[] = cleanRecent(loadJson<unknown>(KEY_RECENT_TILES), (id) => TILE_BY_ID.has(id));
/** 'desktop' until applyLayout() has looked at the window. */
let layout: LayoutMode = 'desktop';
let sheetPanel: PanelName | null = null;
let sheetSnap: SheetSnap = 'closed';
/** How much of the map the open sheet covers right now (CSS pixels). */
let sheetNow = 0;
let ready = false;

function doc(): Doc {
  return docs.get(currentId)!;
}
function map(): GameMap {
  return doc().map;
}
function newDoc(m: GameMap): Doc {
  return { map: m, history: new History(), text: null, view: null };
}
function allMaps(): Map<string, GameMap> {
  return new Map([...docs].map(([id, d]) => [id, d.map]));
}
function selected(): MapEntity | null {
  return map().entities.find((e) => e.id === selectedId) ?? null;
}
function isCompact(): boolean {
  return layout !== 'desktop';
}

// The status line has two parts: the last message, and what is under the
// pointer. On phones the message is a toast and the pointer readout sits
// above the toolbar, so nothing wraps over the map.
let statusMsg: HTMLElement | null = null;
let statusInfo: HTMLElement | null = null;
function statusParts(): { msg: HTMLElement; info: HTMLElement } {
  if (!statusMsg || !statusInfo) {
    statusEl.textContent = '';
    statusMsg = h('span', { class: 'msg' });
    statusInfo = h('span', { class: 'info' });
    put(statusEl, statusMsg, statusInfo);
  }
  return { msg: statusMsg, info: statusInfo };
}
function toast(text: string): void {
  const box = $('toasts');
  box.textContent = '';
  const el = h('div', { class: 'toast', role: 'status' }, text);
  const close = (): void => {
    el.classList.add('out');
    window.setTimeout(() => el.remove(), 220);
  };
  el.onclick = close;
  window.setTimeout(close, toastDuration(text));
  box.appendChild(el);
}
function setStatus(text: string): void {
  const { msg } = statusParts();
  msg.textContent = text;
  msg.title = text;
  if (ready && isCompact() && text !== '') toast(text);
}
/** What is under the pointer (never a toast). */
function setInfo(text: string): void {
  statusParts().info.textContent = text;
  $('cursor-info').textContent = text;
}
/** "Tap" on touch layouts, "Click" otherwise - for messages. */
function press(): string {
  return isCompact() ? 'Tap' : 'Click';
}
function docText(d: Doc): string {
  return (d.text ??= serializeMap(d.map));
}
function isChanged(id: string): boolean {
  const d = docs.get(id);
  return d !== undefined && baseline.get(id) !== docText(d);
}
function changedIds(): string[] {
  return [...docs.keys()].filter(isChanged).sort();
}
function tables(): ContentTables {
  return { enemies: Object.keys(ENEMIES), looks: Object.keys(LOOKS), scripts: Object.keys(SCRIPTS), dungeons: DUNGEONS.map((d) => d.id) };
}
function manifest(): WorldManifest {
  return { schemaVersion: 1, startMap, startSpawn, maps: [...docs.keys()].sort() };
}

// ---------------------------------------------------------- optional art
// The sprite module is loaded only if it exists, so the editor keeps
// working (with plain coloured boxes) while the art is still being made.
interface ArtApi {
  drawSprite(ctx: CanvasRenderingContext2D, id: string, frame: number, x: number, y: number, opts?: unknown): void;
  spriteSize(id: string): { w: number; h: number };
}
let art: ArtApi | null = null;
const badSprites = new Set<string>();
async function loadArt(): Promise<void> {
  const mods = import.meta.glob(['../platform/art.ts', '../platform/art/index.ts']);
  for (const load of Object.values(mods)) {
    try {
      const m = (await load()) as Partial<ArtApi>;
      if (typeof m.drawSprite === 'function' && typeof m.spriteSize === 'function') {
        art = m as ArtApi;
        dirty = true;
        return;
      }
    } catch (e) {
      console.warn('Sprite art could not be loaded; things are shown as coloured boxes.', e);
    }
  }
}

// ------------------------------------------------------------ persistence
let saveTimer = 0;
function showBanner(text: string): void {
  const el = $('banner');
  el.hidden = text === '';
  el.textContent = text;
}

/** Keep the changed maps in this browser. Never throws; warns when full. */
function persistNow(): void {
  window.clearTimeout(saveTimer);
  saveTimer = 0;
  if (docs.size === 0) return;
  const texts = new Map<string, string>();
  for (const [id, d] of docs) texts.set(id, docText(d));
  const copy: WorkingCopy = { startMap, startSpawn, maps: changedMapTexts(texts, baseline) };
  let ok = false;
  try {
    ok = saveJson(KEY_EDITOR_MAPS, copy);
  } catch {
    ok = false;
  }
  showBanner(
    ok
      ? ''
      : 'Warning: this browser\'s storage is full or switched off, so your latest edits are NOT being kept if you close this page. Click "Export changed maps" now to save your work as files.',
  );
  refreshMapList();
}
function persist(): void {
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(persistNow, 400);
}

/**
 * Call after any change to the current map's content. Pass true when no
 * tile or terrain changed (or the changed cells were already reported with
 * touchCells), so the zoomed-out picture does not need a full rebuild.
 */
function changed(tilesKnown = false): void {
  if (!tilesKnown) lowCache.clear();
  doc().text = null;
  // The "changed" dot shows at once; the full check (an edit can also undo itself back to the original) follows with the save.
  const small = $('map-title').querySelector('small');
  if (small) small.textContent = mapTitleNote(currentId, true);
  persist();
  scheduleIssues();
  scheduleMinimap();
  refreshButtons();
  // The readout under the pointer describes the tile as it is now, not as it was before the edit.
  showHoverInfo();
  dirty = true;
}

/** Describe the tile under the pointer in the status line. */
function showHoverInfo(): void {
  const m = map();
  const cell = hover;
  if (!cell || !inBounds(m, cell.x, cell.y)) return;
  const thing = entityAt(m, cell.x, cell.y);
  const terrain = TERRAIN_NAMES[m.collision[cellIndex(m, cell.x, cell.y)]!] ?? '?';
  if (isCompact()) setInfo(`${cell.x}, ${cell.y} \u00B7 ${terrain}${thing ? ` \u00B7 ${thing.id}` : ''}`);
  else {
    const tiles = LAYER_NAMES.map((n) => getTileId(m, n, cell.x, cell.y) ?? '-').join(' / ');
    setInfo(`Tile ${cell.x}, ${cell.y}  |  ${tiles}  |  terrain: ${terrain}${thing ? `  |  ${ENTITY_TYPE_BY_ID.get(thing.type)?.label ?? thing.type} "${thing.id}"` : ''}  |  zoom ${view.zoom}x`);
  }
}

// ---------------------------------------------------------------- toolbar
function refreshButtons(): void {
  const hist = doc().history;
  for (const b of document.querySelectorAll<HTMLButtonElement>('[data-act="undo"]')) b.disabled = !hist.canUndo();
  for (const b of document.querySelectorAll<HTMLButtonElement>('[data-act="redo"]')) b.disabled = !hist.canRedo();
  for (const b of document.querySelectorAll<HTMLButtonElement>('#btn-revert, [data-act="revert"]')) b.disabled = !baseline.has(currentId);
  for (const b of document.querySelectorAll<HTMLButtonElement>('#btn-delete-map, [data-act="delete-map"]')) b.disabled = baseline.has(currentId) || docs.size <= 1;
  for (const b of document.querySelectorAll<HTMLButtonElement>('button[data-tool]')) b.classList.toggle('active', b.dataset.tool === mode);
  for (const b of document.querySelectorAll<HTMLButtonElement>('button[data-ink]')) b.classList.toggle('active', b.dataset.ink === ink);
  for (const b of document.querySelectorAll<HTMLButtonElement>('#layers button')) b.classList.toggle('active', b.dataset.layer === layer);
  for (const c of document.querySelectorAll<HTMLCanvasElement>('.swatches canvas[data-tile]')) c.classList.toggle('selected', c.dataset.tile === tileId);
  for (const b of document.querySelectorAll<HTMLButtonElement>('#terrain-kinds button')) b.classList.toggle('active', Number(b.dataset.kind) === terrainKind);
  for (const b of document.querySelectorAll<HTMLButtonElement>('#entity-palette button')) b.classList.toggle('active', b.dataset.type === placeType);
  for (const b of document.querySelectorAll<HTMLButtonElement>('#tabs button')) b.classList.toggle('active', b.dataset.tab === tab);
  refreshPanels();
  refreshSwatch();
  $('tile-name').textContent = TILE_BY_ID.get(tileId)?.name ?? tileId;
  $('zoom-label').textContent = `${view.zoom}x`;
  $<HTMLSelectElement>('brush-size').value = String(brushSize);
  canvas.style.cursor = mode === 'pan' || spaceDown ? 'grab' : mode === 'select' ? 'default' : 'crosshair';
}

function setMode(m: Mode): void {
  mode = m;
  if (m === 'place') tab = 'things';
  refreshButtons();
  dirty = true;
}
function setInk(i: Ink): void {
  ink = i;
  if (!DRAW_MODES.includes(mode)) mode = 'brush';
  if (i === 'terrain') tab = 'terrain';
  if (i === 'tile') tab = 'tiles';
  refreshButtons();
}
function setTab(t: TabName): void {
  tab = t;
  refreshButtons();
  if (t === 'maps') refreshMapList();
}

function buildStaticUi(): void {
  const tools = $('tools');
  for (const t of TOOLS) {
    const b = iconButton(t.icon, t.label, `${t.title} (${t.key.toUpperCase()})`, () => setMode(t.id));
    b.appendChild(h('kbd', {}, t.key.toUpperCase()));
    b.dataset.tool = t.id;
    tools.appendChild(b);
  }
  // Header and zoom buttons written in editor.html get their icon here.
  for (const b of document.querySelectorAll<HTMLButtonElement>('button[data-icon]')) {
    const label = (b.textContent ?? '').trim();
    b.textContent = '';
    b.setAttribute('aria-label', label);
    put(b, icon(b.dataset.icon as IconName), h('span', { class: 'lbl' }, label));
  }
  $('btn-title').appendChild(icon('chevron'));
  buildCompactUi();
  const inks = $('inks');
  for (const i of INKS) {
    const b = button(i.label, i.title, () => setInk(i.id));
    b.dataset.ink = i.id;
    inks.appendChild(b);
  }
  $<HTMLSelectElement>('brush-size').onchange = (e) => {
    brushSize = Number((e.target as HTMLSelectElement).value) || 1;
    dirty = true;
  };
  $('btn-title').onclick = () => (isCompact() ? toggleSheet('maps') : setTab('maps'));

  const layers = $('layers');
  [...LAYER_NAMES].reverse().forEach((name) => {
    const eye = checkbox(true, (v) => {
      visible[name] = v;
      dirty = true;
      scheduleMinimap();
    });
    eye.title = `Show or hide the ${name} layer`;
    const b = button(`${LAYER_LABELS[name]} (${LAYER_NAMES.indexOf(name) + 1})`, `Paint on the ${name} layer`, () => {
      layer = name;
      refreshButtons();
    });
    b.dataset.layer = name;
    put(layers, h('div', { class: 'layer-row' }, eye, b));
  });

  buildTilePalette();
  buildTerrainKinds();
  buildEntityPalette();

  for (const b of document.querySelectorAll<HTMLButtonElement>('#tabs button')) b.onclick = () => setTab(b.dataset.tab as TabName);
  $<HTMLInputElement>('tile-search').oninput = filterTiles;
  $<HTMLInputElement>('entity-search').oninput = filterEntities;
  $<HTMLInputElement>('map-search').oninput = refreshMapList;
  for (const id of ['chk-collision', 'chk-entities', 'chk-grid']) $(id).onchange = () => (dirty = true);

  $('btn-undo').onclick = undo;
  $('btn-redo').onclick = redo;
  $('btn-new').onclick = newMapDialog;
  $('btn-resize').onclick = resizeDialog;
  $('btn-delete-map').onclick = deleteCurrent;
  $('btn-export').onclick = exportCurrent;
  $('btn-export-all').onclick = exportDialog;
  $('btn-import').onclick = () => $<HTMLInputElement>('file-input').click();
  $<HTMLInputElement>('file-input').onchange = (e) => void importFiles(e);
  $('btn-revert').onclick = revertCurrent;
  $('btn-playtest').onclick = () => startPlaytest();
  $('btn-inventory').onclick = inventoryDialog;
  $('btn-help').onclick = helpDialog;
  $('btn-zoom-in').onclick = () => zoomStep(1);
  $('btn-zoom-out').onclick = () => zoomStep(-1);
  $('btn-zoom-fit').onclick = fitView;
  $('btn-auto-terrain').onclick = recalcTerrain;
  $<HTMLDetailsElement>('world-issues-box').ontoggle = () => {
    if ($<HTMLDetailsElement>('world-issues-box').open) refreshWorldIssues();
  };
}

function exportCurrent(): void {
  download(`${currentId}.json`, docText(doc()));
  setStatus(`Downloaded ${currentId}.json. To publish it, put the file in the game's public/maps/ folder (replace the old one).`);
}

// ------------------------------------------------- phone and tablet chrome
function paintPanel(): PanelName {
  return mode === 'place' ? 'things' : ink === 'terrain' ? 'terrain' : 'tiles';
}
function dockTabOf(panel: PanelName | null): DockTab | null {
  if (panel === null || panel === 'thing') return null;
  return PAINT_PANELS.includes(panel) ? 'paint' : (panel as DockTab);
}

function buildCompactUi(): void {
  const list = $('dock-tool-list');
  for (const t of TOOLS) {
    if (t.id === 'place') continue;
    const b = iconButton(t.icon, t.short, t.title, () => setMode(t.id));
    b.dataset.tool = t.id;
    list.appendChild(b);
    if (t.id === 'brush') {
      const er = iconButton('eraser', 'Erase', 'Rub tiles out of the active layer with the brush, box or fill. Press again to paint tiles.', () => setInk(ink === 'erase' ? 'tile' : 'erase'));
      er.dataset.ink = 'erase';
      list.appendChild(er);
    }
  }
  $('swatch').onclick = () => toggleSheet(paintPanel());

  const tabs = $('dock-tabs');
  for (const t of DOCK_TABS) {
    const b = iconButton(t.icon, t.label, t.title, () => toggleSheet(t.id === 'paint' ? paintPanel() : t.id));
    b.dataset.dock = t.id;
    if (t.id === 'problems') b.appendChild(h('i', { class: 'badge', id: 'problem-badge' }));
    tabs.appendChild(b);
  }

  const hist = $('hist-pill');
  const u = iconButton('undo', 'Undo', 'Undo the last change', undo, 'icon-only');
  u.dataset.act = 'undo';
  const r = iconButton('redo', 'Redo', 'Redo', redo, 'icon-only');
  r.dataset.act = 'redo';
  put(hist, u, r);

  const seg = $('sheet-seg');
  for (const [panel, label] of [['tiles', 'Tiles'], ['terrain', 'Terrain'], ['things', 'Things']] as const) {
    const b = button(label, '', () => openSheet(panel, sheetSnap === 'closed' ? 'half' : sheetSnap));
    b.dataset.seg = panel;
    seg.appendChild(b);
  }
  $('sheet-close').appendChild(icon('close'));
  $('sheet-close').setAttribute('aria-label', 'Close this panel');
  $('sheet-close').onclick = closeSheet;
  $('sheet-size').appendChild(icon('chevron'));
  $('sheet-size').setAttribute('aria-label', 'Make this panel taller or shorter');
  $('sheet-size').onclick = () => {
    sheetSnap = sheetSnap === 'full' ? 'half' : 'full';
    layoutSheet();
  };
  $('sel-chip').onclick = () => {
    openSheet('thing', 'half');
    const e = selected();
    if (e) revealCell(e.x + e.w / 2, e.y + e.h / 2);
  };

  // "More": everything the desktop header offers, as big rows.
  const more = $('more-list');
  const rowBtn = (name: IconName, label: string, sub: string, fn: () => void, cls = ''): HTMLButtonElement => {
    const b = h('button', { type: 'button', class: cls }, icon(name), h('span', {}, label, h('small', {}, sub)));
    b.onclick = () => {
      closeSheet();
      fn();
    };
    return b;
  };
  const revert = rowBtn('revert', 'Revert this map', 'Back to the published version', revertCurrent);
  revert.dataset.act = 'revert';
  const del = rowBtn('trash', 'Delete this map', 'Only maps you added', deleteCurrent, 'danger');
  del.dataset.act = 'delete-map';
  const game = h('a', { href: 'index.html' }, icon('open'), h('span', {}, 'Open the game', h('small', {}, 'Leaves the editor')));
  put(
    more,
    rowBtn('export', 'Export changed maps', 'Save your work as files', exportDialog, 'wide'),
    rowBtn('export', 'Export map', 'Just this one', exportCurrent),
    rowBtn('import', 'Import', 'Open map files', () => $<HTMLInputElement>('file-input').click()),
    rowBtn('newmap', 'New map', 'Start an empty map', newMapDialog),
    rowBtn('resize', 'Resize map', 'Bigger or smaller', resizeDialog),
    rowBtn('bag', 'Test inventory', 'What the hero carries', inventoryDialog),
    rowBtn('help', 'Help', 'How the editor works', helpDialog),
    revert,
    del,
    game,
  );

  // Dragging the sheet's handle resizes it; a tap on the handle toggles
  // between half and full height.
  const head = $('sheet-head');
  let grab: { id: number; y: number; h: number; lastY: number; lastT: number; v: number; moved: boolean } | null = null;
  head.addEventListener('pointerdown', (e) => {
    if (layout !== 'portrait' || (e.target as Element).closest('button')) return;
    grab = { id: e.pointerId, y: e.clientY, h: sheetNow, lastY: e.clientY, lastT: e.timeStamp, v: 0, moved: false };
    try {
      head.setPointerCapture(e.pointerId);
    } catch {
      // not critical
    }
  });
  head.addEventListener('pointermove', (e) => {
    if (!grab || e.pointerId !== grab.id) return;
    if (!grab.moved && Math.abs(e.clientY - grab.y) < 6) return;
    grab.moved = true;
    const dt = Math.max(1, e.timeStamp - grab.lastT);
    grab.v = 0.6 * grab.v + 0.4 * ((grab.lastY - e.clientY) / dt);
    grab.lastY = e.clientY;
    grab.lastT = e.timeStamp;
    document.body.classList.add('sheet-drag');
    layoutSheet(Math.max(40, Math.min(sheetHeights(sheetAvail()).full, grab.h + grab.y - e.clientY)));
  });
  const release = (e: PointerEvent): void => {
    if (!grab || e.pointerId !== grab.id) return;
    const g = grab;
    grab = null;
    document.body.classList.remove('sheet-drag');
    if (!g.moved) {
      if ((e.target as Element).closest('#sheet-grab') && e.type === 'pointerup') sheetSnap = sheetSnap === 'full' ? 'half' : 'full';
      return layoutSheet();
    }
    const snap = e.type === 'pointercancel' ? sheetSnap : snapSheet(sheetNow, g.v, sheetAvail());
    if (snap === 'closed') closeSheet();
    else {
      sheetSnap = snap;
      layoutSheet();
    }
  };
  head.addEventListener('pointerup', release);
  head.addEventListener('pointercancel', release);

  // A field that gets the keyboard needs room: grow the sheet to full.
  $('sheet-body').addEventListener('focusin', (e) => {
    const t = e.target;
    const texty = t instanceof HTMLTextAreaElement || (t instanceof HTMLInputElement && !['checkbox', 'radio', 'button', 'range'].includes(t.type));
    if (texty && layout === 'portrait' && sheetSnap === 'half' && matchMedia('(pointer: coarse)').matches) {
      sheetSnap = 'full';
      layoutSheet();
    }
  });
  const vv = window.visualViewport;
  const onViewport = (): void => {
    const kb = vv ? Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)) : 0;
    document.body.style.setProperty('--kb', `${kb}px`);
    document.body.classList.toggle('kb-open', kb > 120);
  };
  vv?.addEventListener('resize', onViewport);
  vv?.addEventListener('scroll', onViewport);

  attachTileTips($('palette'));
  attachTileTips($('recent'));
  // Safari: stop the page itself from being pinch-zoomed by the chrome.
  document.addEventListener('gesturestart', (e) => e.preventDefault());
}

/** Space between the top bar and the dock that a sheet may fill. */
function sheetAvail(): number {
  const bar = $('bar').getBoundingClientRect();
  const dock = $('dock').getBoundingClientRect();
  return Math.max(160, dock.top - bar.bottom - 6);
}

/** Apply the sheet's state to the page. `dragPx` is a height while dragging. */
function layoutSheet(dragPx?: number): void {
  const sheet = $('sheet');
  const open = isCompact() && sheetPanel !== null && sheetSnap !== 'closed';
  let px = 0;
  if (open) {
    if (layout === 'landscape') px = sheet.offsetWidth;
    else {
      const hts = sheetHeights(sheetAvail());
      px = dragPx ?? (sheetSnap === 'full' ? hts.full : hts.half);
      sheet.style.setProperty('--sheet-h', `${px}px`);
    }
  }
  sheetNow = px;
  sheet.classList.toggle('open', open);
  sheet.classList.toggle('paint', sheetPanel !== null && PAINT_PANELS.includes(sheetPanel));
  sheet.setAttribute('aria-hidden', open ? 'false' : 'true');
  document.body.style.setProperty('--sheet-now', `${px}px`);
  document.body.classList.toggle('sheet-full', open && layout === 'portrait' && sheetSnap === 'full' && dragPx === undefined);
  $('sheet-size').classList.toggle('flip', sheetSnap !== 'full');
  for (const b of document.querySelectorAll<HTMLButtonElement>('#dock-tabs button')) b.classList.toggle('active', open && b.dataset.dock === dockTabOf(sheetPanel));
  for (const b of document.querySelectorAll<HTMLButtonElement>('#sheet-seg button')) b.classList.toggle('active', b.dataset.seg === sheetPanel);
}

function sheetTitle(): void {
  const el = $('sheet-title');
  el.textContent = '';
  if (sheetPanel === null) return;
  let title = PANEL_TITLES[sheetPanel];
  let sub = '';
  const e = selected();
  if (sheetPanel === 'thing' && e) {
    title = ENTITY_TYPE_BY_ID.get(e.type)?.label ?? e.type;
    sub = e.id;
  } else if (sheetPanel === 'problems') sub = $('issue-count').textContent ?? '';
  else if (sheetPanel === 'map') sub = currentId;
  put(el, title, sub !== '' ? h('small', {}, sub) : null);
}

function openSheet(panel: PanelName, snap: SheetSnap = 'half'): void {
  if (!isCompact()) {
    if (SIDE_TABS.includes(panel)) setTab(panel as TabName);
    return;
  }
  const changedPanel = panel !== sheetPanel;
  sheetPanel = panel;
  sheetSnap = snap === 'closed' ? 'half' : snap;
  if (SIDE_TABS.includes(panel)) tab = panel as TabName;
  sheetTitle();
  refreshButtons();
  if (panel === 'maps') refreshMapList();
  if (panel === 'problems') refreshWorldIssues();
  layoutSheet();
  if (changedPanel) $('sheet-body').scrollTop = 0;
  dirty = true;
}
function closeSheet(): void {
  if (sheetSnap === 'closed') return;
  sheetSnap = 'closed';
  const active = document.activeElement;
  if (active instanceof HTMLElement && $('sheet').contains(active)) active.blur();
  layoutSheet();
}
function toggleSheet(panel: PanelName): void {
  if (sheetSnap !== 'closed' && dockTabOf(sheetPanel) === dockTabOf(panel) && sheetPanel !== 'thing') closeSheet();
  else openSheet(panel);
}
/** After choosing something to paint with: make sure the map shows again. */
function settleSheet(): void {
  if (layout === 'portrait' && sheetSnap === 'full') {
    sheetSnap = 'half';
    layoutSheet();
  }
}

/** Show the right panels for the layout: sidebars, or the one open sheet. */
function refreshPanels(): void {
  const compact = isCompact();
  for (const [name, id] of Object.entries(PANEL_EL) as [PanelName, string][]) {
    $(id).hidden = compact ? name !== sheetPanel : SIDE_TABS.includes(name) ? name !== tab : false;
  }
  $('sheet-seg').hidden = sheetPanel === null || !PAINT_PANELS.includes(sheetPanel);
}

/** The current ink, shown on the dock button that opens the palette. */
function refreshSwatch(): void {
  const c = $<HTMLCanvasElement>('swatch-canvas');
  const sctx = c.getContext('2d');
  if (!sctx) return;
  sctx.clearRect(0, 0, c.width, c.height);
  const badge = $('swatch-badge');
  badge.textContent = '';
  let badgeIcon: IconName | null = null;
  let label = '';
  if (mode === 'place') {
    const def = ENTITY_TYPE_BY_ID.get(placeType);
    sctx.fillStyle = def?.color ?? '#ff5cf0';
    sctx.fillRect(3, 3, c.width - 6, c.height - 6);
    badgeIcon = 'place';
    label = `Placing: ${def?.label ?? placeType}`;
  } else if (ink === 'terrain') {
    sctx.fillStyle = '#2c2937';
    sctx.fillRect(0, 0, c.width, c.height);
    sctx.fillStyle = TERRAIN_COLORS[terrainKind] ?? '#f0f';
    sctx.fillRect(0, 0, c.width, c.height);
    badgeIcon = 'layers';
    label = `Painting terrain: ${TERRAIN_NAMES[terrainKind] ?? ''}`;
  } else if (ink === 'erase') {
    badgeIcon = 'eraser';
    label = `Erasing the ${layer} layer`;
  } else {
    try {
      drawTile(sctx, tileId, 0, 0, 0, TILE);
    } catch {
      // No picture yet.
    }
    label = `Painting: ${TILE_BY_ID.get(tileId)?.name ?? tileId}`;
  }
  badge.hidden = badgeIcon === null;
  if (badgeIcon) badge.appendChild(icon(badgeIcon));
  $('swatch').setAttribute('aria-label', `${label}. Press to choose.`);
}

/** The floating "selected thing" button that opens its properties sheet. */
function refreshSelChip(): void {
  const el = $('sel-chip');
  const e = selected();
  el.hidden = !e;
  el.textContent = '';
  if (!e) return;
  const def = ENTITY_TYPE_BY_ID.get(e.type);
  const edit = h('span', { class: 'go' }, 'Edit');
  edit.appendChild(icon('settings'));
  put(el, chip(def?.color ?? '#ff5cf0'), h('span', { class: 'name' }, def?.label ?? e.type, h('small', {}, e.id)), edit);
  if (sheetPanel === 'thing') sheetTitle();
}

// Panels live in the sidebars on a wide screen and move into the sheet on a
// phone or tablet. A comment node marks each one's place for the way back.
const moved: { el: HTMLElement; home: Comment }[] = [];
function moveTo(el: HTMLElement, target: HTMLElement): void {
  const home = document.createComment('home');
  el.parentNode?.insertBefore(home, el);
  target.appendChild(el);
  moved.push({ el, home });
}
function applyLayout(): void {
  const next = layoutMode(window.innerWidth, window.innerHeight);
  if (next === layout) return;
  const was = isCompact();
  layout = next;
  const now = isCompact();
  document.body.classList.toggle('compact', now);
  document.body.classList.toggle('landscape', next === 'landscape');
  const playLabel = $('btn-playtest').querySelector('.lbl');
  if (playLabel) playLabel.textContent = now ? 'Play' : 'Playtest';
  if (now && !was) {
    for (const id of Object.values(PANEL_EL)) {
      const el = $(id);
      if (el instanceof HTMLDetailsElement) el.open = true;
      moveTo(el, $('sheet-body'));
    }
    moveTo($('zoom-box'), $('zoom-slot'));
  } else if (!now && was) {
    for (const m of moved.splice(0).reverse()) {
      m.home.parentNode?.insertBefore(m.el, m.home);
      m.home.remove();
    }
    sheetSnap = 'closed';
    $('toasts').textContent = '';
  }
  refreshPanels();
  layoutSheet();
  resizeCanvas();
  if (docs.has(currentId)) clampView();
  dirty = true;
}

/** Hold a finger on a palette tile to read its name without choosing it. */
function attachTileTips(box: HTMLElement): void {
  const tip = $('tip');
  let timer = 0;
  let hideTimer = 0;
  let swallowClick = false;
  let start = { x: 0, y: 0 };
  const stop = (): void => {
    window.clearTimeout(timer);
    timer = 0;
  };
  box.addEventListener('pointerdown', (e) => {
    swallowClick = false;
    stop();
    const c = (e.target as Element).closest<HTMLCanvasElement>('canvas[data-tile]');
    if (!c || e.pointerType === 'mouse') return;
    start = { x: e.clientX, y: e.clientY };
    timer = window.setTimeout(() => {
      timer = 0;
      swallowClick = true;
      const def = TILE_BY_ID.get(c.dataset.tile ?? '');
      const r = c.getBoundingClientRect();
      tip.textContent = '';
      put(tip, def?.name ?? c.dataset.tile ?? '', h('small', {}, `${def?.category ?? ''} layer \u00B7 ${TERRAIN_NAMES[def?.terrain ?? 0] ?? 'floor'}`));
      tip.hidden = false;
      tip.style.left = `${Math.max(90, Math.min(window.innerWidth - 90, r.left + r.width / 2))}px`;
      tip.style.top = `${Math.max(60, r.top - 8)}px`;
      try {
        navigator.vibrate?.(12);
      } catch {
        // not critical
      }
      window.clearTimeout(hideTimer);
      hideTimer = window.setTimeout(() => (tip.hidden = true), 2600);
    }, LONG_PRESS_MS);
  });
  box.addEventListener('pointermove', (e) => {
    if (timer !== 0 && Math.hypot(e.clientX - start.x, e.clientY - start.y) > TAP_SLOP) stop();
  });
  for (const type of ['pointerup', 'pointercancel', 'pointerleave'] as const) box.addEventListener(type, stop);
  box.addEventListener(
    'click',
    (e) => {
      if (!swallowClick) return;
      swallowClick = false;
      e.stopPropagation();
      e.preventDefault();
    },
    true,
  );
  box.addEventListener('contextmenu', (e) => e.preventDefault());
}

function chooseTile(id: string): void {
  const def = TILE_BY_ID.get(id);
  if (!def) return;
  tileId = id;
  layer = def.category;
  setInk('tile');
  settleSheet();
  if (isCompact()) setStatus(`Painting with ${def.name} on the ${layer} layer.`);
}

/** Remember a tile that was just painted with, for the "Recently used" row. */
function noteRecent(id: string): void {
  if (recentTiles[0] === id) return;
  recentTiles = pushRecent(recentTiles, id);
  saveJson(KEY_RECENT_TILES, recentTiles);
  buildRecent();
}
function buildRecent(): void {
  const box = $('recent');
  box.textContent = '';
  $('recent-box').hidden = recentTiles.length === 0;
  for (const id of recentTiles) {
    const def = TILE_BY_ID.get(id);
    if (!def) continue;
    const c = h('canvas', { width: TILE, height: TILE, title: def.name, class: id === tileId ? 'selected' : '' });
    c.dataset.tile = id;
    try {
      drawTile(c.getContext('2d')!, id, 0, 0, 0, TILE);
    } catch {
      // No picture yet.
    }
    c.onclick = () => chooseTile(id);
    box.appendChild(c);
  }
}

// ----------------------------------------------------------- tile palette
function buildTilePalette(): void {
  const palette = $('palette');
  for (const category of LAYER_NAMES) {
    const inCat = TILES.filter((d) => d.category === category);
    if (inCat.length === 0) continue;
    put(palette, h('div', { class: 'cat' }, CATEGORY_LABELS[category]));
    for (const group of [...new Set(inCat.map((t) => t.group))]) {
      const tiles = inCat.filter((t) => t.group === group);
      const grid = h('div', { class: 'swatches' });
      for (const t of tiles) {
        const c = h('canvas', { width: TILE, height: TILE, title: `${t.name} - ${TERRAIN_NAMES[t.terrain] ?? 'floor'}` });
        c.dataset.tile = t.id;
        c.dataset.search = `${t.id} ${t.name} ${t.group} ${t.category}`.toLowerCase();
        try {
          drawTile(c.getContext('2d')!, t.id, 0, 0, 0, TILE);
        } catch {
          // No picture yet: the swatch stays blank but still works.
        }
        c.onclick = () => chooseTile(t.id);
        grid.appendChild(c);
      }
      put(palette, h('details', { class: 'group', open: true }, h('summary', {}, `${group} (${tiles.length})`), grid));
    }
  }
  buildRecent();
}

function filterTiles(): void {
  const q = $<HTMLInputElement>('tile-search').value.trim().toLowerCase();
  for (const g of document.querySelectorAll<HTMLDetailsElement>('#palette details')) {
    let any = false;
    for (const c of g.querySelectorAll<HTMLCanvasElement>('canvas')) {
      const show = q === '' || (c.dataset.search ?? '').includes(q);
      c.hidden = !show;
      any ||= show;
    }
    g.hidden = !any;
    if (q !== '' && any) g.open = true;
  }
  hideEmptyHeadings($('palette'));
}

/** Hide each ".cat" heading whose entries are all filtered away. */
function hideEmptyHeadings(box: HTMLElement): void {
  let heading: HTMLElement | null = null;
  let any = false;
  for (const el of [...box.children] as HTMLElement[]) {
    if (el.classList.contains('cat')) {
      if (heading) heading.hidden = !any;
      heading = el;
      any = false;
    } else if (!el.hidden && !el.classList.contains('hint')) any = true;
  }
  if (heading) heading.hidden = !any;
  box.querySelector('.none')?.remove();
  if (![...box.children].some((el) => !(el as HTMLElement).hidden)) put(box, h('p', { class: 'hint none' }, 'Nothing matches your search.'));
}

function chip(color: string): HTMLElement {
  const el = h('i', { class: 'chip' });
  el.style.background = color;
  return el;
}

function buildTerrainKinds(): void {
  const box = $('terrain-kinds');
  TERRAIN_NAMES.forEach((name, kind) => {
    const b = button('', TERRAIN_HELP[kind] ?? '', () => {
      terrainKind = kind;
      setInk('terrain');
      settleSheet();
      if (isCompact()) setStatus(`Painting terrain: ${name}. The picture of the map does not change.`);
    }, 'kind');
    b.dataset.kind = String(kind);
    put(b, chip(TERRAIN_COLORS[kind] ?? '#f0f'), h('span', {}, h('b', {}, name), h('small', {}, TERRAIN_HELP[kind] ?? '')));
    box.appendChild(b);
  });
}

function buildEntityPalette(): void {
  const box = $('entity-palette');
  for (const group of [...new Set(ENTITY_TYPES.map((t) => t.group))]) {
    put(box, h('div', { class: 'cat' }, ENTITY_GROUP_LABELS[group] ?? group));
    for (const t of ENTITY_TYPES.filter((d) => d.group === group)) {
      const b = button('', `Place: ${t.label}${t.sized ? ' (can cover several tiles)' : ''}`, () => {
        placeType = t.type;
        setMode('place');
        settleSheet();
        setStatus(`${press()} the map to place: ${t.label}.`);
      }, 'kind');
      b.dataset.type = t.type;
      b.dataset.search = `${t.type} ${t.label} ${group}`.toLowerCase();
      put(b, chip(t.color), h('span', {}, t.label));
      box.appendChild(b);
    }
  }
}

function filterEntities(): void {
  const q = $<HTMLInputElement>('entity-search').value.trim().toLowerCase();
  for (const b of document.querySelectorAll<HTMLButtonElement>('#entity-palette button')) b.hidden = q !== '' && !(b.dataset.search ?? '').includes(q);
  hideEmptyHeadings($('entity-palette'));
}

// --------------------------------------------------------------- map list
function refreshMapList(): void {
  const title = $('map-title');
  const d = docs.get(currentId);
  if (d) {
    title.textContent = '';
    put(title, h('b', {}, d.map.name), ' ', h('small', {}, mapTitleNote(currentId, isChanged(currentId))));
    title.title = `${d.map.name} (${currentId})`;
  }
  if (sheetPanel === 'map') sheetTitle();
  if (tab !== 'maps') return;
  const q = $<HTMLInputElement>('map-search').value.trim().toLowerCase();
  const box = $('map-list');
  (box.textContent = '');
  let shown = 0;
  for (const kind of MAP_KINDS) {
    const list = [...docs.values()]
      .filter((x) => x.map.kind === kind && (q === '' || `${x.map.id} ${x.map.name}`.toLowerCase().includes(q)))
      .sort((a, b) => a.map.id.localeCompare(b.map.id));
    if (list.length === 0) continue;
    put(box, h('div', { class: 'cat' }, `${KIND_LABELS[kind]} (${list.length})`));
    for (const x of list) {
      const m = x.map;
      const marks = `${isChanged(m.id) ? ' \u25CF' : ''}${m.id === startMap ? ' \u2605' : ''}`;
      const b = button('', `${m.width} x ${m.height} tiles${m.id === startMap ? ' - the game starts here' : ''}${isChanged(m.id) ? ' - changed' : ''}`, () => {
        closeSheet();
        switchMap(m.id);
      }, m.id === currentId ? 'kind active' : 'kind');
      put(b, h('span', {}, h('b', {}, m.name + marks), h('small', {}, `${m.id} \u00B7 ${m.width} x ${m.height}`)));
      box.appendChild(b);
      shown++;
    }
  }
  if (shown === 0) put(box, hint('No map matches your search.'));
}

function switchMap(id: string, focus?: Cell): void {
  if (!docs.has(id)) return;
  if (docs.has(currentId)) doc().view = { ...view };
  currentId = id;
  selectedId = null;
  cancelDrag();
  const saved = doc().view;
  if (saved) Object.assign(view, saved);
  else fitView();
  if (focus) centerOn(focus.x + 0.5, focus.y + 0.5, Math.max(view.zoom, 2));
  refreshMapList();
  refreshMapProps();
  refreshEntityProps();
  refreshButtons();
  scheduleIssues();
  rebuildMinimap();
  dirty = true;
  if (ready) saveJson(KEY_LAST_MAP, id);
  setStatus(`Editing "${doc().map.name}" (${id}).`);
}

// ------------------------------------------------------------ map dialogs
function errorLine(): HTMLElement {
  return h('p', { class: 'error-line', hidden: true });
}
function showError(el: HTMLElement, text: string): void {
  el.textContent = text;
  el.hidden = text === '';
}

function newMapDialog(): void {
  const idEl = textInput('new_map', () => undefined);
  const nameEl = textInput('New map', () => undefined);
  const kindEl = selectInput(MAP_KINDS.map((k) => [k, k] as const), 'interior', () => undefined);
  const wEl = numberInput(20, () => undefined, { min: 1, max: MAX_MAP_DIMENSION });
  const hEl = numberInput(18, () => undefined, { min: 1, max: MAX_MAP_DIMENSION });
  const groundTiles = TILES.filter((t) => t.category === 'ground').map((t) => [t.id, t.name] as const);
  const fillEl = selectInput([['', '(leave empty)'], ...groundTiles], TILE_BY_ID.get(tileId)?.category === 'ground' ? tileId : (groundTiles[0]?.[0] ?? ''), () => undefined);
  const dungeonEl = selectInput([['', '(not part of a dungeon)'], ...DUNGEONS.map((d) => [d.id, `${d.id} - ${d.name}`] as const)], '', () => undefined);
  const error = errorLine();
  const body = h(
    'div',
    {},
    row('Id', idEl, 'Becomes the file name. Lowercase letters, digits, _ and - only.'),
    hint('The id becomes the file name (for example "old_mill" is saved as old_mill.json). Use lowercase letters, digits, "_" or "-".'),
    row('Name', nameEl),
    row('Kind', kindEl),
    row('Width', wEl),
    row('Height', hEl),
    hint(`Sizes are in tiles. One game screen is 10 wide and 9 high. The largest allowed is ${MAX_MAP_DIMENSION}.`),
    row('Ground', fillEl, 'The whole map starts covered with this tile'),
    row('Dungeon', dungeonEl, 'Only for rooms of one of the eight dungeons'),
    error,
  );
  openDialog('New map', body, [
    { label: 'Cancel' },
    {
      label: 'Create map',
      primary: true,
      onClick: () => {
        const id = idEl.value.trim();
        const w = Math.round(Number(wEl.value));
        const ht = Math.round(Number(hEl.value));
        if (!isValidId(id)) return showError(error, 'That id cannot be used. Use only lowercase letters, digits, "_" or "-" and no spaces.'), false;
        if (docs.has(id)) return showError(error, `There is already a map with the id "${id}". Choose a different id.`), false;
        if (!(w >= 1 && ht >= 1 && w <= MAX_MAP_DIMENSION && ht <= MAX_MAP_DIMENSION)) return showError(error, `Width and height must be whole numbers from 1 to ${MAX_MAP_DIMENSION}.`), false;
        const m = createEmptyMap(id, nameEl.value.trim() || id, w, ht, TILESET_ID);
        m.kind = kindEl.value as MapKind;
        if (fillEl.value !== '') {
          m.palette.push(fillEl.value);
          m.layers.ground.fill(1);
          const rec = new StrokeRecorder(m);
          autoTerrainRect(m, rec, 0, 0, w - 1, ht - 1);
        }
        if (dungeonEl.value !== '') m.properties.dungeon = dungeonEl.value;
        docs.set(id, newDoc(m));
        switchMap(id);
        persist();
        setStatus(`Created map "${id}". Add a "Player spawn" from the Things tab so other maps can lead here.`);
        return true;
      },
    },
  ]);
}

function resizeDialog(): void {
  const m = map();
  const wEl = numberInput(m.width, () => undefined, { min: 1, max: MAX_MAP_DIMENSION });
  const hEl = numberInput(m.height, () => undefined, { min: 1, max: MAX_MAP_DIMENSION });
  const axEl = selectInput([['left', 'the left edge (add or remove on the right)'], ['center', 'the middle (both sides)'], ['right', 'the right edge (add or remove on the left)']], 'left', () => undefined);
  const ayEl = selectInput([['top', 'the top edge (add or remove at the bottom)'], ['center', 'the middle (both sides)'], ['bottom', 'the bottom edge (add or remove at the top)']], 'top', () => undefined);
  const error = errorLine();
  const body = h(
    'div',
    {},
    hint(`"${m.name}" is ${m.width} x ${m.height} tiles now. One game screen is 10 x 9 tiles.`),
    row('New width', wEl),
    row('New height', hEl),
    row('Keep fixed', axEl, 'Which side of the existing map stays where it is, left to right'),
    row('Keep fixed', ayEl, 'Which side of the existing map stays where it is, top to bottom'),
    hint('Anything that ends up outside the new size is removed. You can undo a resize.'),
    error,
  );
  openDialog('Resize map', body, [
    { label: 'Cancel' },
    {
      label: 'Resize',
      primary: true,
      onClick: () => {
        const w = Math.round(Number(wEl.value));
        const ht = Math.round(Number(hEl.value));
        if (!(w >= 1 && ht >= 1 && w <= MAX_MAP_DIMENSION && ht <= MAX_MAP_DIMENSION)) return showError(error, `Width and height must be whole numbers from 1 to ${MAX_MAP_DIMENSION}.`), false;
        if (w === m.width && ht === m.height) return true;
        const dx = axEl.value === 'left' ? 0 : axEl.value === 'right' ? w - m.width : Math.floor((w - m.width) / 2);
        const dy = ayEl.value === 'top' ? 0 : ayEl.value === 'bottom' ? ht - m.height : Math.floor((ht - m.height) / 2);
        const before = resizeMap(m, m.width, m.height);
        const after = resizeMap(m, w, ht, dx, dy);
        const lost = m.entities.length - after.entities.length;
        if (lost > 0 && !confirm(`${lost} thing${lost === 1 ? '' : 's'} (characters, chests, doors...) would be outside the new size and will be removed. Continue?`)) return false;
        const cmd = replaceCommand('resize map', before, after);
        cmd.redo(m);
        doc().history.push(cmd);
        if (selectedId && !selected()) selectedId = null;
        view.originX += dx * TILE;
        view.originY += dy * TILE;
        refreshMapProps();
        refreshEntityProps();
        changed();
        rebuildMinimap();
        setStatus(`Map resized to ${w} x ${ht} tiles.`);
        return true;
      },
    },
  ]);
}

function deleteCurrent(): void {
  if (baseline.has(currentId) || docs.size <= 1) return;
  if (!confirm(`Remove the map "${currentId}" from the editor? This cannot be undone. Export it first if you want to keep it.`)) return;
  docs.delete(currentId);
  const next = docs.has(startMap) ? startMap : [...docs.keys()][0]!;
  currentId = '';
  switchMap(next);
  persist();
}

function revertCurrent(): void {
  const text = baseline.get(currentId);
  if (!text || !confirm(`Throw away ALL your edits to "${currentId}" and go back to the published version? This cannot be undone.`)) return;
  const parsed = parseMap(text);
  if (!parsed.map) return;
  docs.set(currentId, newDoc(parsed.map));
  switchMap(currentId);
  persist();
}

function recalcTerrain(): void {
  const m = map();
  if (!confirm('Work out the terrain of the whole map again from its tiles? Any terrain you painted by hand on this map is replaced. (You can undo this.)')) return;
  const rec = new StrokeRecorder(m);
  autoTerrainRect(m, rec, 0, 0, m.width - 1, m.height - 1);
  doc().history.push(rec.finish('recalculate terrain'));
  changed();
}

// ---------------------------------------------------------- export/import
const BUNDLE_TAG = 'eoa-maps';

function manifestText(): string {
  return `${JSON.stringify(manifest(), null, 2)}\n`;
}
function manifestChanged(): boolean {
  if (!shippedManifest) return true;
  const now = manifest();
  return now.startMap !== shippedManifest.startMap || now.startSpawn !== shippedManifest.startSpawn || now.maps.join() !== [...shippedManifest.maps].sort().join();
}

function exportDialog(): void {
  const ids = changedIds();
  const all = checkbox(false, () => undefined);
  const listText = ids.length === 0 ? 'You have not changed any map.' : `Changed maps (${ids.length}): ${ids.join(', ')}`;
  const body = h(
    'div',
    {},
    h('p', {}, listText),
    manifestChanged() ? hint('The list of maps or the game start changed too, so the file index.json is included.') : null,
    h('label', { class: 'check' }, all, `Include maps I did not change (all ${docs.size} maps)`),
    h('h3', {}, 'Separate files - for publishing'),
    hint('Downloads one .json file per map. Put the files in the game\'s folder public/maps/ and replace the old files with the same names. Your browser may ask permission to download several files - choose "Allow".'),
    h('h3', {}, 'One bundle file - for backup or sharing'),
    hint('Downloads a single file with all the maps inside. Open it again with the Import button, here or on another computer. A bundle cannot be put into public/maps/ directly.'),
  );
  const chosen = (): string[] => (all.checked ? [...docs.keys()].sort() : ids);
  openDialog('Export maps', body, [
    { label: 'Cancel' },
    {
      label: 'Download one bundle file',
      onClick: () => {
        const maps: Record<string, string> = {};
        for (const id of chosen()) maps[id] = docText(docs.get(id)!);
        download('aldermere-maps-bundle.json', JSON.stringify({ bundle: BUNDLE_TAG, version: 1, startMap, startSpawn, maps }));
        setStatus(`Downloaded a bundle with ${Object.keys(maps).length} map(s). Open it again with Import.`);
      },
    },
    {
      label: 'Download separate files',
      primary: true,
      onClick: () => {
        const list = chosen();
        const withIndex = all.checked || manifestChanged();
        if (list.length === 0 && !withIndex) return setStatus('There is nothing to export: no map was changed.'), true;
        let delay = 0;
        for (const id of list) {
          window.setTimeout(() => download(`${id}.json`, docText(docs.get(id)!)), delay);
          delay += 250;
        }
        if (withIndex) window.setTimeout(() => download('index.json', manifestText()), delay);
        setStatus(`Downloading ${list.length} map file(s)${withIndex ? ' plus index.json' : ''}. Put them in the folder public/maps/ of the game to publish them.`);
        return true;
      },
    },
  ]);
}

/** Read one or many files: maps, an editor bundle, or index.json. */
async function importFiles(e: Event): Promise<void> {
  const inputEl = e.target as HTMLInputElement;
  const files = [...(inputEl.files ?? [])];
  inputEl.value = '';
  if (files.length === 0) return;
  const found: GameMap[] = [];
  const problems: string[] = [];
  let newStart: WorldManifest | null = null;
  const takeMap = (source: string, input: unknown): void => {
    const parsed = parseMap(input);
    if (parsed.map) found.push(parsed.map);
    else problems.push(`${source} is not a usable map: ${parsed.issues.map((i) => i.message).slice(0, 3).join(' ')}`);
  };
  for (const file of files) {
    let data: unknown;
    try {
      data = JSON.parse(await file.text());
    } catch {
      problems.push(`${file.name} could not be read. It does not look like a map file saved by this editor.`);
      continue;
    }
    const rec = typeof data === 'object' && data !== null ? (data as Record<string, unknown>) : {};
    if (rec.bundle === BUNDLE_TAG && typeof rec.maps === 'object' && rec.maps !== null) {
      for (const [id, text] of Object.entries(rec.maps as Record<string, unknown>)) takeMap(`Map "${id}" in ${file.name}`, text);
    } else if (rec.layers === undefined && Array.isArray(rec.maps)) {
      const man = parseManifest(data);
      if (man) newStart = man;
      else problems.push(`${file.name} looks like an index file but could not be understood.`);
    } else takeMap(file.name, data);
  }
  const replaced = found.filter((m) => docs.has(m.id)).map((m) => m.id);
  if (replaced.length > 0 && !confirm(`These maps are already in the editor and will be replaced by the imported files:\n\n${replaced.join(', ')}\n\nContinue?`)) return;
  for (const m of found) docs.set(m.id, newDoc(m));
  if (newStart && docs.has(newStart.startMap)) {
    startMap = newStart.startMap;
    startSpawn = newStart.startSpawn;
  }
  if (found.length > 0) {
    const first = found[0]!.id;
    if (first === currentId) currentId = '';
    switchMap(first);
  } else refreshMapProps();
  persist();
  setStatus(`Imported ${found.length} map(s)${problems.length > 0 ? `, ${problems.length} file(s) had problems` : ''}.`);
  if (problems.length > 0) openDialog('Some files could not be imported', h('ul', {}, ...problems.map((p) => h('li', {}, p))));
}

// --------------------------------------------------------------- playtest
function saveInventory(): void {
  saveJson(KEY_TEST_INVENTORY, inventory);
}

function inventoryDialog(): void {
  const inv = inventory;
  const set = <K extends keyof TestInventory>(key: K, value: TestInventory[K]): void => {
    inv[key] = value;
    saveInventory();
  };
  const toggleIn = (key: 'spells' | 'completed' | 'rings', id: string, on: boolean): void => set(key, on ? [...new Set([...inv[key], id])] : inv[key].filter((x) => x !== id));
  const dungeon = mapDungeon(map());
  const dungeonIds = DUNGEONS.length > 0 ? DUNGEONS.map((d) => d.id) : ['d01', 'd02', 'd03', 'd04', 'd05', 'd06', 'd07', 'd08'];
  const dName = (id: string): string => DUNGEONS.find((d) => d.id === id)?.name ?? '';
  const ringIds = Object.keys(RINGS);
  const body = h(
    'div',
    { class: 'inventory' },
    hint('These choices are only used when you press Playtest. They never change a real saved game, and they are remembered in this browser.'),
    h('h3', {}, 'Hero'),
    check('Has the wand (needed to cast spells)', inv.wand, (v) => set('wand', v)),
    row('Hearts', numberInput(inv.hearts, (v) => set('hearts', v), { min: MIN_HEARTS, max: MAX_HEARTS }), `From ${MIN_HEARTS} to ${MAX_HEARTS}`),
    row('Crowns', numberInput(inv.crowns, (v) => set('crowns', v), { min: 0, max: 99999 }), 'Money'),
    h('h3', {}, 'Spells'),
    h('div', { class: 'grid2' }, ...SPELL_ORDER.map((id) => check(SPELLS[id]?.name ?? id, inv.spells.includes(id), (v) => toggleIn('spells', id, v)))),
    h('h3', {}, 'Dungeon items'),
    hint(
      dungeon !== ''
        ? `These apply to the dungeon of the map you are editing: ${dungeon}${dName(dungeon) ? ` (${dName(dungeon)})` : ''}.`
        : 'The map you are editing is not part of a dungeon (its "dungeon" property is empty), so these four are ignored for now.',
    ),
    row('Small keys', numberInput(inv.keys, (v) => set('keys', v), { min: 0, max: 99 })),
    h('div', { class: 'grid2' }, check('Gateway key', inv.bossKey, (v) => set('bossKey', v)), check('Dungeon map', inv.dungeonMap, (v) => set('dungeonMap', v)), check('Compass', inv.compass, (v) => set('compass', v))),
    h('h3', {}, 'Dungeons already completed'),
    hint('A completed dungeon means the guardian is beaten, the gateway is closed and the Aetherstone is taken. Tick the spell too if the hero should have it.'),
    h('div', { class: 'grid2' }, ...dungeonIds.map((id) => check(`${id}${dName(id) ? ` ${dName(id)}` : ''}`, inv.completed.includes(id), (v) => toggleIn('completed', id, v)))),
    ringIds.length > 0 ? h('h3', {}, 'Rings') : null,
    ringIds.length > 0 ? h('div', { class: 'grid2' }, ...ringIds.map((id) => check(RINGS[id]?.name ?? id, inv.rings.includes(id), (v) => toggleIn('rings', id, v)))) : null,
    h('h3', {}, 'Extra story flags'),
    hint('For testing story situations. Type flag names separated by commas, for example: gate_open, met_elder'),
    textArea(inv.extraFlags, (v) => set('extraFlags', v)),
  );
  openDialog('Test inventory for playtests', body, [
    {
      label: 'Reset to a fresh hero',
      onClick: () => {
        inventory = normalizeTestInventory(null);
        saveInventory();
        window.setTimeout(inventoryDialog, 0);
      },
    },
    { label: 'Done' },
    {
      label: 'Playtest now',
      primary: true,
      onClick: () => {
        window.setTimeout(() => startPlaytest(), 0);
      },
    },
  ]);
}

/** Open the game in playtest mode. `at` starts on that tile instead of a spawn. */
function startPlaytest(at?: Cell): void {
  const m = map();
  let spawnId = '';
  let override: GameMap | null = null;
  if (at) {
    if (!inBounds(m, at.x, at.y)) return setStatus('Click a tile inside the map to play from there.');
    const temp = withTempSpawn(m, at.x, at.y);
    override = temp.map;
    spawnId = temp.spawnId;
  } else {
    const sel = selected();
    const spawns = m.entities.filter((e) => e.type === 'spawn');
    const spawn = sel?.type === 'spawn' ? sel : ((currentId === startMap ? spawns.find((s) => s.id === startSpawn) : undefined) ?? spawns[0]);
    if (!spawn) {
      alert('This map has no player spawn yet, so the game does not know where to put the hero.\n\nEither add one (Things tab > Player spawn), or choose the "Play here" tool and click the tile where you want to start.');
      return;
    }
    spawnId = spawn.id;
  }
  const errors = checkMap(m, allMaps(), tables()).filter((i) => i.severity === 'error');
  if (errors.length > 0 && !confirm(`This map has ${errors.length} problem(s) that may break the game:\n\n${errors.slice(0, 6).map((i) => `- ${i.message}`).join('\n')}\n\nPlaytest anyway?`)) return;

  const testSave = buildTestSave(inventory, { map: currentId, spawn: spawnId, dungeon: mapDungeon(m), spellOrder: SPELL_ORDER, dungeons: DUNGEONS.length > 0 ? DUNGEONS : undefined });
  // The bundle carries only maps that differ from the published ones (new
  // maps, edited maps, and this map when it has the temporary start); the
  // game fetches every other map from public/maps as usual. The text is
  // exactly what Export writes and is re-parsed with the shared loader.
  const texts = new Map<string, string>();
  for (const [id, d] of docs) texts.set(id, docText(d));
  const bundle: PlaytestBundle = { startMap: currentId, startSpawn: spawnId, maps: playtestMapTexts(texts, baseline, currentId, override ? serializeMap(override) : null), testSave };
  let ok = false;
  try {
    ok = saveJson(KEY_PLAYTEST, bundle);
  } catch {
    ok = false;
  }
  if (!ok) {
    alert('The playtest could not be started because this browser\'s storage is full or switched off.\n\nUse "Export changed maps" to save your work as files, then "Revert" maps you have finished editing to free some space, and try again.');
    return;
  }
  window.open('index.html?playtest=1', 'eoa-playtest');
  setStatus(`Playtest started ${at ? `at tile ${at.x}, ${at.y}` : `at spawn "${spawnId}"`} with your test inventory.`);
}

// ------------------------------------------------------------ undo / redo
function afterHistory(label: string | null, verb: string): void {
  if (label === null) return;
  if (selectedId && !selected()) selectedId = null;
  refreshMapProps();
  refreshEntityProps();
  changed();
  rebuildMinimap();
  setStatus(`${verb}: ${label}`);
}
function undo(): void {
  cancelDrag();
  afterHistory(doc().history.undo(map()), 'Undid');
}
function redo(): void {
  cancelDrag();
  afterHistory(doc().history.redo(map()), 'Redid');
}

/** Run an entity/property edit as one undoable step. */
function editMeta(label: string, fn: () => void): void {
  const before = takeMeta(map());
  fn();
  doc().history.push(metaCommand(label, before, takeMeta(map())));
  changed(true);
}

// ----------------------------------------------------------- side panels
const LOOSE_TYPES: readonly (readonly [LooseType, string])[] = [['text', 'text'], ['number', 'number'], ['yesno', 'yes / no']];

/**
 * Editor for free-form name/value properties (map properties, and entity
 * properties its type does not describe). Values keep their type.
 */
function propsEditor(props: () => Record<string, PropValue>, keys: () => string[], what: string, suggestions: readonly string[], rerender: () => void): HTMLElement {
  const box = h('div', { class: 'props' });
  for (const key of keys()) {
    const value = props()[key]!;
    const type = looseTypeOf(value);
    const set = (v: PropValue): void => editMeta(`change ${what} "${key}"`, () => (props()[key] = v));
    const control =
      type === 'yesno'
        ? checkbox(value === true, set)
        : type === 'number'
          ? numberInput(value as number, set, { integer: false })
          : textInput(String(value), set);
    const typeEl = selectInput(LOOSE_TYPES, type, (t) => {
      set(coerceLoose(t as LooseType, props()[key]));
      rerender();
    });
    typeEl.title = 'What kind of value this is';
    const del = button('\u2715', `Remove the property "${key}"`, () => {
      editMeta(`remove ${what} "${key}"`, () => delete props()[key]);
      rerender();
    }, 'small danger');
    put(box, h('div', { class: 'prop-row' }, h('span', { class: 'prop-key', title: key }, key), typeEl, control, del));
  }
  const nameEl = textInput('', () => undefined, 'new property name');
  const typeEl = selectInput(LOOSE_TYPES, 'text', () => undefined);
  const error = errorLine();
  const add = button('Add', 'Add a new property with this name', () => {
    const key = nameEl.value.trim();
    const problem = propKeyProblem(Object.keys(props()), key);
    if (problem) return showError(error, problem);
    editMeta(`add ${what} "${key}"`, () => (props()[key] = coerceLoose(typeEl.value as LooseType, '')));
    rerender();
  }, 'small');
  put(box, h('div', { class: 'prop-row add' }, withSuggestions(nameEl, suggestions), typeEl, add), error);
  return box;
}

function refreshMapProps(): void {
  const m = map();
  const box = $('map-props');
  (box.textContent = '');
  const idEl = h('input', { readonly: true, title: 'The id is also the file name and cannot be changed here.' });
  idEl.value = m.id;
  put(box, 
    row('Id', idEl),
    row('Name', textInput(m.name, (v) => {
      editMeta('rename map', () => (m.name = v));
      refreshMapList();
    })),
    row('Kind', selectInput(MAP_KINDS.map((k) => [k, k] as const), m.kind, (v) => {
      editMeta('change map kind', () => (m.kind = v as MapKind));
      refreshMapList();
    })),
    hint(`${m.width} x ${m.height} tiles (${(m.width / 10).toFixed(1)} x ${(m.height / 9).toFixed(1)} screens). The game starts on map "${startMap}" at spawn "${startSpawn}".`),
    h('h3', {}, 'Map properties'),
    hint('Optional settings the game reads, for example: dungeon = d01 (which dungeon this map belongs to), music = the music to play, quiet = true (no name banner), noDog = true.'),
    propsEditor(() => m.properties, () => Object.keys(m.properties).sort(), 'map property', ['dungeon', 'music', 'quiet', 'noDog', 'world'], refreshMapProps),
  );
}

/** Suggestions for plain-text fields whose valid values the editor knows. */
function suggestionsFor(e: MapEntity, f: PropField): string[] {
  if (f.key === 'kind' && e.type === 'enemy') return Object.keys(ENEMIES).sort();
  if (f.key === 'look') return Object.keys(LOOKS).sort();
  if (f.key === 'script') return Object.keys(SCRIPTS).sort();
  if (f.key === 'dungeon' || f.key === 'dimensional') return DUNGEONS.map((d) => d.id);
  if (f.key === 'tile' || f.key === 'offTile') return TILES.map((t) => t.id);
  return [];
}

function cheatSheet(title: string, lines: readonly string[]): HTMLElement {
  return h('details', { class: 'cheat' }, h('summary', {}, title), h('pre', {}, lines.join('\n')));
}

function fieldControl(e: MapEntity, f: PropField): HTMLElement {
  const value = fieldValue(e, f);
  const commit = (raw: unknown): void => {
    editMeta(`change ${f.label.toLowerCase()}`, () => (e.props[f.key] = coerceProp(f.kind, raw, f.default)));
    // The list of spawns depends on the chosen target map.
    if (f.kind === 'mapRef') refreshEntityProps();
  };
  switch (f.kind) {
    case 'facing':
      return selectInput([['down', 'down'], ['up', 'up'], ['left', 'left'], ['right', 'right']], String(value) || 'down', commit);
    case 'enum':
      return selectInput((f.options ?? []).map((o) => [o, o === '' ? '(none)' : o] as const), String(value), commit);
    case 'mapRef':
      return comboInput([...docs.values()].map((d) => [d.map.id, `${d.map.name} (${d.map.id})`] as const).sort((a, b) => a[0].localeCompare(b[0])), String(value), commit, 'Type the id of the map (for a map that does not exist yet):');
    case 'spawnRef': {
      const targetId = String(e.props.targetMap ?? '');
      const target = docs.get(targetId)?.map;
      const spawns = target ? target.entities.filter((s) => s.type === 'spawn').map((s) => [s.id, s.id] as const) : [];
      return comboInput(spawns, String(value), commit, 'Type the id of the spawn on the target map:');
    }
    case 'number':
      return numberInput(value as number, commit, { integer: false });
    case 'bool':
      return checkbox(value === true, commit);
    case 'text':
      return textArea(String(value), commit);
    case 'cond':
      return textInput(String(value), commit, 'empty = always');
    case 'item':
      return textInput(String(value), commit, 'e.g. crowns:10');
    default:
      return withSuggestions(textInput(String(value), commit), suggestionsFor(e, f));
  }
}

function refreshEntityProps(): void {
  const box = $('entity-props');
  (box.textContent = '');
  refreshSelChip();
  const e = selected();
  if (!e) {
    put(box, hint('Nothing selected. Choose the Select tool and press a thing on the map, or pick one in the Things tab to place a new one.'));
    if (sheetPanel === 'thing') closeSheet();
    return;
  }
  const m = map();
  const def: EntityTypeDef | undefined = ENTITY_TYPE_BY_ID.get(e.type);
  const typeEl = h('input', { readonly: true });
  typeEl.value = def?.label ?? `${e.type} (unknown type)`;
  const idError = errorLine();
  const idEl = textInput(e.id, (v) => {
    const id = v.trim();
    const problem = id === e.id ? null : entityIdProblem(m, e, id);
    if (problem) {
      showError(idError, problem);
      idEl.value = e.id;
      return;
    }
    showError(idError, '');
    if (id === e.id) return;
    window.setTimeout(refreshSelChip, 0);
    const old = e.id;
    const refs = e.type === 'spawn' ? [...docs.values()].flatMap((d) => d.map.entities.filter((t) => t.type === 'transition' && t.props.targetMap === m.id && t.props.targetSpawn === old)).length : 0;
    editMeta('rename thing', () => (e.id = id));
    selectedId = id;
    if (startMap === m.id && startSpawn === old && e.type === 'spawn') {
      startSpawn = id;
      refreshMapProps();
    }
    if (refs > 0) setStatus(`Renamed to "${id}". ${refs} map transition(s) still point to the old id "${old}" - see Problems > Other maps.`);
  });
  put(box, row('Type', typeEl), row('Id', idEl, 'A short name for this thing. Must be different from every other id on this map.'), idError);

  const xEl = numberInput(e.x, (v) => {
    editMeta('move thing', () => moveEntity(m, e, v, e.y));
    xEl.value = String(e.x);
  }, { min: 0, max: m.width - 1 });
  const yEl = numberInput(e.y, (v) => {
    editMeta('move thing', () => moveEntity(m, e, e.x, v));
    yEl.value = String(e.y);
  }, { min: 0, max: m.height - 1 });
  put(box, h('div', { class: 'pair' }, row('X', xEl, 'Tile column, counted from 0 at the left'), row('Y', yEl, 'Tile row, counted from 0 at the top')));
  if (def?.sized || e.w > 1 || e.h > 1) {
    const wEl = numberInput(e.w, (v) => {
      editMeta('resize thing', () => resizeEntity(m, e, v, e.h));
      wEl.value = String(e.w);
    }, { min: 1, max: m.width });
    const hEl = numberInput(e.h, (v) => {
      editMeta('resize thing', () => resizeEntity(m, e, e.w, v));
      hEl.value = String(e.h);
    }, { min: 1, max: m.height });
    put(box, h('div', { class: 'pair' }, row('Width', wEl, 'In tiles'), row('Height', hEl, 'In tiles')), hint('You can also drag the white corner square on the map to resize.'));
  }

  for (const f of def?.fields ?? []) {
    put(box, row(f.label + (f.required ? ' *' : ''), fieldControl(e, f), f.help ?? ''));
    if (f.help) put(box, hint(f.help));
    if (f.kind === 'cond') put(box, cheatSheet('How to write a condition', COND_CHEATSHEET));
    if (f.kind === 'item') put(box, cheatSheet('How to write an item', ITEM_CHEATSHEET));
  }
  if (def?.fields.some((f) => f.required)) put(box, hint('* must be filled in.'));

  put(box, 
    h('h3', {}, 'Extra properties'),
    hint('Other settings stored on this thing that the list above does not cover.'),
    propsEditor(() => e.props, () => extraPropKeys(e, def), 'property', [], refreshEntityProps),
  );

  const actions = h('div', { class: 'actions' });
  if (e.type === 'transition') {
    put(actions, button('Go to target', 'Open the map this transition leads to, centred on the target spawn', () => goToTarget(e)));
  }
  if (e.type === 'spawn') {
    put(actions, 
      button('Make this the game start', 'A new game will begin here', () => {
        startMap = currentId;
        startSpawn = e.id;
        refreshMapProps();
        persist();
        setStatus(`A new game now starts on "${startMap}" at "${startSpawn}". "Export changed maps" will include the updated index.json.`);
      }),
    );
  }
  put(actions, 
    button('Playtest from here', 'Start a playtest with the hero standing on this spot', () => (e.type === 'spawn' ? startPlaytest() : startPlaytest({ x: e.x, y: e.y }))),
    button('Duplicate', 'Make a copy next to this one (Ctrl+D)', duplicateSelected),
    button('Copy', 'Copy, then paste with Ctrl+V - also onto another map (Ctrl+C)', copySelected),
    button('Delete', 'Remove this thing from the map (Delete key)', deleteSelected, 'danger'),
  );
  box.appendChild(actions);
}

function goToTarget(e: MapEntity): void {
  const targetId = String(e.props.targetMap ?? '');
  const target = docs.get(targetId)?.map;
  if (!target) return setStatus(targetId === '' ? 'Choose a target map for this transition first.' : `The target map "${targetId}" does not exist in the editor.`);
  const spawnId = String(e.props.targetSpawn ?? '');
  const spawn = target.entities.find((s) => s.type === 'spawn' && s.id === spawnId);
  if (targetId === currentId) {
    if (spawn) selectEntity(spawn.id, true);
  } else {
    switchMap(targetId, spawn ? { x: spawn.x, y: spawn.y } : undefined);
    if (spawn) selectEntity(spawn.id);
  }
  setStatus(spawn ? `Showing spawn "${spawnId}" on map "${targetId}".` : `Opened map "${targetId}", but it has no spawn called "${spawnId}".`);
}

function deleteSelected(): void {
  const e = selected();
  if (!e) return;
  editMeta('delete thing', () => (map().entities = map().entities.filter((o) => o !== e)));
  selectedId = null;
  refreshEntityProps();
}

function addEntity(e: MapEntity, label: string): void {
  editMeta(label, () => map().entities.push(e));
  mode = 'select';
  selectEntity(e.id);
  refreshButtons();
}

function duplicateSelected(): void {
  const e = selected();
  if (!e) return setStatus('Select a thing first, then duplicate it.');
  addEntity(duplicateEntity(map(), e), 'duplicate thing');
  setStatus('Duplicated. Drag the copy to where you want it.');
}

function copySelected(): void {
  const e = selected();
  if (!e) return setStatus('Select a thing first, then copy it.');
  clipboard = cloneEntity(e);
  setStatus(`Copied "${e.id}". Press Ctrl+V to paste it under the mouse pointer (you can switch maps first).`);
}

function pasteClipboard(): void {
  if (!clipboard) return setStatus('Nothing to paste yet. Select a thing and press Ctrl+C first.');
  const m = map();
  const at = hover && inBounds(m, hover.x, hover.y) ? hover : { x: clipboard.x + 1, y: clipboard.y + 1 };
  const copy = duplicateEntity(m, clipboard, at.x, at.y);
  addEntity(copy, 'paste thing');
  setStatus(`Pasted as "${copy.id}".`);
}

function placeEntity(x: number, y: number): void {
  const m = map();
  if (!inBounds(m, x, y)) return;
  const def = ENTITY_TYPE_BY_ID.get(placeType);
  if (!def) return;
  const id = uniqueEntityId(m, def.type);
  editMeta(`place ${def.label.toLowerCase()}`, () => m.entities.push({ id, type: def.type, x, y, w: 1, h: 1, props: defaultProps(def) }));
  selectEntity(id);
  setStatus(`Placed ${def.label} "${id}". ${isCompact() ? 'Tap its button above the toolbar to change its settings' : 'Change its settings in the panel on the right'}${def.sized ? ', and drag its corner with the Select tool to make it bigger' : ''}.`);
}

function selectEntity(id: string | null, center = false): void {
  selectedId = id;
  const e = selected();
  if (e && center) centerOn(e.x + e.w / 2, e.y + e.h / 2, Math.max(view.zoom, 2));
  refreshEntityProps();
  dirty = true;
}

// ------------------------------------------------------------ validation
let issueTimer = 0;
let worldTimer = 0;
function scheduleIssues(): void {
  window.clearTimeout(issueTimer);
  issueTimer = window.setTimeout(refreshIssues, 150);
  window.clearTimeout(worldTimer);
  worldTimer = window.setTimeout(refreshWorldIssues, 1200);
}

function jumpToIssue(issue: EditorIssue): void {
  if (issue.mapId && issue.mapId !== currentId && docs.has(issue.mapId)) switchMap(issue.mapId);
  if (issue.entityId && map().entities.some((e) => e.id === issue.entityId)) {
    mode = 'select';
    refreshButtons();
    selectEntity(issue.entityId, true);
  } else if (issue.x !== undefined && issue.y !== undefined) centerOn(issue.x + 0.5, issue.y + 0.5, Math.max(view.zoom, 2));
}

function renderIssues(list: HTMLElement, issues: EditorIssue[], showMap: boolean, emptyText: string): void {
  (list.textContent = '');
  if (issues.length === 0) {
    put(list, h('li', { class: 'ok' }, emptyText));
    return;
  }
  const LIMIT = 150;
  for (const issue of sortIssues(issues).slice(0, LIMIT)) {
    const where = showMap && issue.mapId ? `[${issue.mapId}] ` : '';
    const li = h('li', { class: issue.severity }, `${issue.severity === 'error' ? 'Must fix' : 'Check'}: ${where}${issue.message}`);
    if (issue.entityId !== undefined || issue.x !== undefined || (issue.mapId && issue.mapId !== currentId)) {
      li.dataset.jump = '1';
      li.title = 'Press to go there';
      li.onclick = () => {
        settleSheet();
        jumpToIssue(issue);
      };
    }
    list.appendChild(li);
  }
  if (issues.length > LIMIT) put(list, h('li', { class: 'warning' }, `...and ${issues.length - LIMIT} more. Fix some of the problems above to see the rest.`));
}

function countText(issues: EditorIssue[]): string {
  const errors = issues.filter((i) => i.severity === 'error').length;
  const warnings = issues.length - errors;
  return issues.length === 0 ? '(none)' : `(${errors} to fix, ${warnings} to check)`;
}

function refreshIssues(): void {
  if (!docs.has(currentId)) return;
  const issues = checkMap(map(), allMaps(), tables());
  $('issue-count').textContent = countText(issues);
  const errors = issues.filter((i) => i.severity === 'error').length;
  const badge = issueBadge(errors, issues.length - errors);
  $('problem-badge').textContent = badge.text;
  $('problem-badge').className = `badge ${badge.level}`;
  if (sheetPanel === 'problems') sheetTitle();
  renderIssues($('issues'), issues, false, 'No problems found on this map.');
}

/** Problems on all the other maps, and with the game start. */
function refreshWorldIssues(): void {
  if (!docs.has(currentId)) return;
  const issues = checkWorld(manifest(), allMaps(), tables()).filter((i) => i.mapId !== currentId);
  $('world-issue-count').textContent = countText(issues);
  if ($<HTMLDetailsElement>('world-issues-box').open) renderIssues($('world-issues'), issues, true, 'No problems found on the other maps.');
}

// ------------------------------------------------------------------- view
function clampView(): void {
  const m = map();
  const vw = canvas.width / view.zoom;
  const vh = canvas.height / view.zoom;
  // Never lose the map completely: keep at least a few tiles on screen.
  const margin = 3 * TILE;
  view.originX = Math.max(margin - vw, Math.min(m.width * TILE - margin, view.originX));
  view.originY = Math.max(margin - vh, Math.min(m.height * TILE - margin, view.originY));
  dirty = true;
}

/**
 * How much of each edge of the canvas is covered by toolbars and the open
 * sheet (canvas pixels). All zero on a wide screen, where nothing overlaps.
 */
function insets(): Insets {
  if (!isCompact()) return { top: 0, right: 0, bottom: 0, left: 0 };
  const r = canvas.getBoundingClientRect();
  const k = r.width > 0 ? canvas.width / r.width : 1;
  const bar = $('bar').getBoundingClientRect();
  if (layout === 'landscape') {
    const tools = $('dock-tools').getBoundingClientRect();
    const tabs = $('dock-tabs').getBoundingClientRect();
    return { top: 0, left: Math.max(0, tools.right - r.left) * k, right: (Math.max(0, r.right - tabs.left) + sheetNow) * k, bottom: 0 };
  }
  const dock = $('dock').getBoundingClientRect();
  // A full-height sheet hides the map anyway; plan for when it is half open.
  const sheet = sheetSnap === 'full' ? sheetHeights(sheetAvail()).half : sheetNow;
  return { top: Math.max(0, bar.bottom - r.top) * k, left: 0, right: 0, bottom: (Math.max(0, r.bottom - dock.top) + sheet) * k };
}

/** Centre the view on a point given in tiles. */
function centerOn(tx: number, ty: number, zoom = view.zoom): void {
  view.zoom = zoom;
  Object.assign(view, centredOrigin(tx * TILE, ty * TILE, zoom, canvas.width, canvas.height, insets()));
  clampView();
  refreshButtons();
}

/** Bring a point (in tiles) into the uncovered part of the map view. */
function revealCell(tx: number, ty: number): void {
  const i = insets();
  const px = (tx * TILE - view.originX) * view.zoom;
  const py = (ty * TILE - view.originY) * view.zoom;
  const pad = 28;
  if (px < i.left + pad || px > canvas.width - i.right - pad || py < i.top + pad || py > canvas.height - i.bottom - pad) centerOn(tx, ty);
}

function fitView(): void {
  const m = map();
  centerOn(m.width / 2, m.height / 2, fitZoom(ZOOMS, m.width * TILE, m.height * TILE, canvas.width, canvas.height, insets(), isCompact() ? 8 : 24));
}

/** Zoom keeping the map point under a canvas pixel fixed. */
function zoomAt(px: number, py: number, next: number): void {
  if (next === view.zoom) return;
  const mx = px / view.zoom + view.originX;
  const my = py / view.zoom + view.originY;
  view.zoom = next;
  view.originX = mx - px / next;
  view.originY = my - py / next;
  clampView();
  refreshButtons();
}
function zoomStep(dir: number, px?: number, py?: number): void {
  const free = insets();
  px ??= free.left + (canvas.width - free.left - free.right) / 2;
  py ??= free.top + (canvas.height - free.top - free.bottom) / 2;
  const i = ZOOMS.indexOf(nearestZoom(view.zoom));
  zoomAt(px, py, ZOOMS[Math.max(0, Math.min(ZOOMS.length - 1, i + dir))]!);
}
function nearestZoom(z: number): number {
  return ZOOMS.reduce((best, c) => (Math.abs(Math.log(c / z)) < Math.abs(Math.log(best / z)) ? c : best));
}

function resizeCanvas(): void {
  const wrap = $('canvas-wrap');
  const w = Math.max(100, wrap.clientWidth);
  const ht = Math.max(100, wrap.clientHeight);
  if (canvas.width !== w || canvas.height !== ht) {
    canvas.width = w;
    canvas.height = ht;
    dirty = true;
  }
}

function canvasPoint(clientX: number, clientY: number): { px: number; py: number } {
  const r = canvas.getBoundingClientRect();
  return { px: ((clientX - r.left) / r.width) * canvas.width, py: ((clientY - r.top) / r.height) * canvas.height };
}
function cellAt(clientX: number, clientY: number): Cell {
  const { px, py } = canvasPoint(clientX, clientY);
  return { x: Math.floor((px / view.zoom + view.originX) / TILE), y: Math.floor((py / view.zoom + view.originY) / TILE) };
}
function sx(mapPx: number): number {
  return Math.round((mapPx - view.originX) * view.zoom);
}
function sy(mapPx: number): number {
  return Math.round((mapPx - view.originY) * view.zoom);
}

// ---------------------------------------------------------------- drawing
/** Draw the game's sprite for an entity. False when there is none. */
function drawEntitySprite(e: MapEntity, x: number, y: number): boolean {
  const id = entitySpriteId(e, map());
  if (!art || id === null || badSprites.has(id) || view.zoom < 1) return false;
  let ok = false;
  ctx.save();
  try {
    const size = art.spriteSize(id);
    if (size.w > 0 && size.h > 0) {
      ctx.translate(x, y);
      ctx.scale(view.zoom, view.zoom);
      // Sprites stand with their feet at the bottom-centre of the tile.
      art.drawSprite(ctx, id, 0, Math.round((TILE - size.w) / 2), TILE - size.h);
      ok = true;
    }
  } catch {
    ok = false;
  }
  ctx.restore();
  if (!ok) badSprites.add(id);
  return ok;
}

// Zoomed out, a big map shows tens of thousands of tiles at once. Drawing
// them one by one for every repaint is slow, so the picture is kept in
// square chunks of CHUNK x CHUNK tiles that are only redrawn after an edit.
const CHUNK = 32;
const lowCache = new Map<number, HTMLCanvasElement>();
let lowKey = '';

/** Report edited cells so only their chunks are redrawn. */
function touchCells(x0: number, y0: number, x1: number, y1: number): void {
  if (lowCache.size === 0) return;
  for (let cy = Math.floor(Math.max(0, y0) / CHUNK); cy <= Math.floor(Math.max(0, y1) / CHUNK); cy++) {
    for (let cx = Math.floor(Math.max(0, x0) / CHUNK); cx <= Math.floor(Math.max(0, x1) / CHUNK); cx++) lowCache.delete(cy * 4096 + cx);
  }
}

function drawTilesZoomedOut(m: GameMap): void {
  const overlay = $<HTMLInputElement>('chk-collision').checked;
  const key = `${currentId}|${view.zoom}|${m.width}x${m.height}|${LAYER_NAMES.map((n) => visible[n]).join()}|${overlay}`;
  if (key !== lowKey) {
    lowKey = key;
    lowCache.clear();
  }
  const px = CHUNK * TILE * view.zoom;
  const cx0 = Math.max(0, Math.floor(view.originX / TILE / CHUNK));
  const cy0 = Math.max(0, Math.floor(view.originY / TILE / CHUNK));
  const cx1 = Math.min(Math.ceil(m.width / CHUNK) - 1, Math.floor((view.originX + canvas.width / view.zoom) / TILE / CHUNK));
  const cy1 = Math.min(Math.ceil(m.height / CHUNK) - 1, Math.floor((view.originY + canvas.height / view.zoom) / TILE / CHUNK));
  for (let cy = cy0; cy <= cy1; cy++) {
    for (let cx = cx0; cx <= cx1; cx++) {
      let c = lowCache.get(cy * 4096 + cx);
      if (!c) {
        c = h('canvas', { width: px, height: px });
        const cctx = c.getContext('2d')!;
        cctx.imageSmoothingEnabled = false;
        const cv: View = { originX: cx * CHUNK * TILE, originY: cy * CHUNK * TILE, scale: view.zoom, width: px, height: px };
        for (const name of LAYER_NAMES) if (visible[name]) drawLayer(cctx, m, name, cv, 0);
        if (visible.objects) drawMillSails(cctx, millsOf(m), cv.originX, cv.originY, px, px, 0, view.zoom);
        if (overlay) drawCollisionOverlay(cctx, m, cv);
        lowCache.set(cy * 4096 + cx, c);
      }
      ctx.drawImage(c, sx(cx * CHUNK * TILE), sy(cy * CHUNK * TILE));
    }
  }
}

function draw(): void {
  const m = map();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#121017';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const v: View = { originX: view.originX, originY: view.originY, scale: view.zoom, width: canvas.width, height: canvas.height };
  const mw = m.width * TILE;
  const mh = m.height * TILE;
  ctx.fillStyle = '#2c2937';
  ctx.fillRect(sx(0), sy(0), sx(mw) - sx(0), sy(mh) - sy(0));
  const time = performance.now() / 1000;
  if (view.zoom < 1) drawTilesZoomedOut(m);
  else {
    // drawLayer only draws the cells that are on screen, so huge maps stay fast.
    for (const name of LAYER_NAMES) if (visible[name]) drawLayer(ctx, m, name, v, time);
    if (visible.objects) drawMillSails(ctx, millsOf(m), v.originX, v.originY, v.width, v.height, time, v.scale);
    if ($<HTMLInputElement>('chk-collision').checked) drawCollisionOverlay(ctx, m, v);
  }

  // Visible tile range, for the grid and for skipping off-screen things.
  const x0 = Math.max(0, Math.floor(view.originX / TILE));
  const y0 = Math.max(0, Math.floor(view.originY / TILE));
  const x1 = Math.min(m.width, Math.ceil((view.originX + canvas.width / view.zoom) / TILE));
  const y1 = Math.min(m.height, Math.ceil((view.originY + canvas.height / view.zoom) / TILE));

  if ($<HTMLInputElement>('chk-grid').checked) {
    const top = sy(y0 * TILE);
    const left = sx(x0 * TILE);
    const gh = sy(y1 * TILE) - top;
    const gw = sx(x1 * TILE) - left;
    if (view.zoom >= 1) {
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      for (let x = x0; x <= x1; x++) ctx.fillRect(sx(x * TILE), top, 1, gh);
      for (let y = y0; y <= y1; y++) ctx.fillRect(left, sy(y * TILE), gw, 1);
    }
    // Heavier lines every screen (10 x 9 tiles) as a layout guide.
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    for (let x = Math.ceil(x0 / 10) * 10; x <= x1; x += 10) ctx.fillRect(sx(x * TILE), top, 1, gh);
    for (let y = Math.ceil(y0 / 9) * 9; y <= y1; y += 9) ctx.fillRect(left, sy(y * TILE), gw, 1);
  }

  if ($<HTMLInputElement>('chk-entities').checked) {
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textBaseline = 'top';
    for (const e of m.entities) {
      if (e.x >= x1 || e.y >= y1 || e.x + e.w <= x0 || e.y + e.h <= y0) continue;
      const def = ENTITY_TYPE_BY_ID.get(e.type);
      const color = def?.color ?? '#ff5cf0';
      const isSel = e.id === selectedId;
      // Zoomed far out, keep markers big enough to spot.
      const w = Math.max(7, sx((e.x + e.w) * TILE) - sx(e.x * TILE));
      const ht = Math.max(7, sy((e.y + e.h) * TILE) - sy(e.y * TILE));
      const x = sx(e.x * TILE);
      const y = sy(e.y * TILE);
      const sprite = e.w === 1 && e.h === 1 && drawEntitySprite(e, x, y);
      ctx.globalAlpha = sprite ? 0.12 : 0.3;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, ht);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = isSel ? '#ffffff' : color;
      ctx.lineWidth = isSel ? 3 : sprite ? 1 : 2;
      ctx.strokeRect(x + 1, y + 1, w - 2, ht - 2);
      if (view.zoom >= 2 || isSel) {
        const tw = ctx.measureText(e.id).width;
        ctx.fillStyle = 'rgba(18,16,23,0.85)';
        ctx.fillRect(x, y - 14, tw + 6, 14);
        ctx.fillStyle = color;
        ctx.fillText(e.id, x + 3, y - 12);
      }
      if (isSel && mode === 'select' && (def?.sized || e.w > 1 || e.h > 1)) {
        // Resize handle at the bottom-right corner.
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x + w - 6, y + ht - 6, 12, 12);
        ctx.strokeStyle = '#121017';
        ctx.lineWidth = 1;
        ctx.strokeRect(x + w - 5.5, y + ht - 5.5, 11, 11);
      }
    }
  }

  // Box being dragged.
  if (drag?.kind === 'rect') {
    const r = clipRect(m, drag.start.x, drag.start.y, drag.end.x, drag.end.y);
    if (r) {
      const x = sx(r.x0 * TILE);
      const y = sy(r.y0 * TILE);
      const w = sx((r.x1 + 1) * TILE) - x;
      const ht = sy((r.y1 + 1) * TILE) - y;
      ctx.fillStyle = 'rgba(245,230,99,0.2)';
      ctx.fillRect(x, y, w, ht);
      ctx.strokeStyle = '#f5e663';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, w - 2, ht - 2);
      const label = `${r.x1 - r.x0 + 1} x ${r.y1 - r.y0 + 1}`;
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textBaseline = 'top';
      ctx.fillStyle = 'rgba(18,16,23,0.85)';
      ctx.fillRect(x, y - 16, ctx.measureText(label).width + 8, 16);
      ctx.fillStyle = '#f5e663';
      ctx.fillText(label, x + 4, y - 14);
    }
  } else if (hover && inBounds(m, hover.x, hover.y)) {
    // Outline of the cell (or brush) under the pointer.
    const size = mode === 'brush' ? brushSize : 1;
    const o = Math.floor((size - 1) / 2);
    ctx.strokeStyle = '#f5e663';
    ctx.lineWidth = 1;
    ctx.strokeRect(sx((hover.x - o) * TILE) + 0.5, sy((hover.y - o) * TILE) + 0.5, TILE * view.zoom * size - 1, TILE * view.zoom * size - 1);
  }
}

// ---------------------------------------------------------------- minimap
// One pixel per tile, rebuilt a moment after edits. Colours come from the
// average colour of each tile's picture.
const tileColors = new Map<string, [number, number, number]>();
let probe: CanvasRenderingContext2D | null = null;
let miniImage: HTMLCanvasElement | null = null;
let miniTimer = 0;

function tileColor(id: string): [number, number, number] {
  let c = tileColors.get(id);
  if (c) return c;
  c = [90, 90, 100];
  try {
    probe ??= h('canvas', { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
    if (probe) {
      probe.imageSmoothingEnabled = true;
      probe.clearRect(0, 0, 1, 1);
      drawTile(probe, id, 0, 0, 0, 1);
      const d = probe.getImageData(0, 0, 1, 1).data;
      if (d[3]! > 0) c = [d[0]!, d[1]!, d[2]!];
    }
  } catch {
    // keep the neutral colour
  }
  tileColors.set(id, c);
  return c;
}

function rebuildMinimap(): void {
  window.clearTimeout(miniTimer);
  if (!docs.has(currentId)) return;
  const m = map();
  const img = new ImageData(m.width, m.height);
  const colors = m.palette.map(tileColor);
  const order: LayerName[] = ['objects', 'ground'];
  const size = m.width * m.height;
  for (let i = 0; i < size; i++) {
    let c: [number, number, number] = [44, 41, 55];
    for (const name of order) {
      const ref = visible[name] ? m.layers[name][i]! : 0;
      if (ref) {
        c = colors[ref - 1] ?? c;
        break;
      }
    }
    img.data[i * 4] = c[0];
    img.data[i * 4 + 1] = c[1];
    img.data[i * 4 + 2] = c[2];
    img.data[i * 4 + 3] = 255;
  }
  miniImage = h('canvas', { width: m.width, height: m.height });
  miniImage.getContext('2d')!.putImageData(img, 0, 0);
  dirty = true;
}
function scheduleMinimap(): void {
  window.clearTimeout(miniTimer);
  miniTimer = window.setTimeout(rebuildMinimap, 400);
}

/** Where the map sits inside the minimap canvas. */
function miniLayout(): { s: number; ox: number; oy: number } {
  const m = map();
  const s = Math.min(mini.width / m.width, mini.height / m.height);
  return { s, ox: (mini.width - m.width * s) / 2, oy: (mini.height - m.height * s) / 2 };
}

function drawMinimap(): void {
  const m = map();
  const w = Math.max(120, mini.clientWidth || 240);
  const ht = Math.round(Math.max(60, Math.min(w, (w * m.height) / m.width)));
  if (mini.width !== w || mini.height !== ht) {
    mini.width = w;
    mini.height = ht;
  }
  const { s, ox, oy } = miniLayout();
  miniCtx.imageSmoothingEnabled = s < 1;
  miniCtx.fillStyle = '#121017';
  miniCtx.fillRect(0, 0, mini.width, mini.height);
  if (miniImage) miniCtx.drawImage(miniImage, ox, oy, m.width * s, m.height * s);
  // The part of the map currently on screen.
  miniCtx.strokeStyle = '#f5e663';
  miniCtx.lineWidth = 1.5;
  miniCtx.strokeRect(ox + (view.originX / TILE) * s, oy + (view.originY / TILE) * s, (canvas.width / view.zoom / TILE) * s, (canvas.height / view.zoom / TILE) * s);
}

function miniJump(e: PointerEvent): void {
  const r = mini.getBoundingClientRect();
  const { s, ox, oy } = miniLayout();
  const px = ((e.clientX - r.left) / r.width) * mini.width;
  const py = ((e.clientY - r.top) / r.height) * mini.height;
  centerOn((px - ox) / s, (py - oy) / s);
}
mini.addEventListener('pointerdown', (e) => {
  try {
    mini.setPointerCapture(e.pointerId);
  } catch {
    // not critical
  }
  miniJump(e);
});
mini.addEventListener('pointermove', (e) => {
  if (e.buttons !== 0 || e.pointerType === 'touch') miniJump(e);
});

// ---------------------------------------------------------------- pointer
type Drag =
  | { kind: 'pan'; lastX: number; lastY: number }
  | { kind: 'pinch'; dist: number; zoom: number; midX: number; midY: number }
  | { kind: 'stroke'; rec: StrokeRecorder; last: Cell; label: string; apply: (x: number, y: number) => void }
  | { kind: 'rect'; start: Cell; end: Cell }
  | { kind: 'tap'; cell: Cell; x: number; y: number; moved: boolean }
  | { kind: 'move'; entity: MapEntity; dx: number; dy: number; before: MetaSnapshot; ox: number; oy: number }
  | { kind: 'resize'; entity: MapEntity; before: MetaSnapshot; ow: number; oh: number };
let drag: Drag | null = null;
const pointers = new Map<number, { x: number; y: number }>();

/** Walk the cells on a straight line from a to b (so fast strokes have no gaps). */
function line(a: Cell, b: Cell, fn: (x: number, y: number) => void): void {
  let { x, y } = a;
  const dx = Math.abs(b.x - x);
  const dy = -Math.abs(b.y - y);
  const stepX = x < b.x ? 1 : -1;
  const stepY = y < b.y ? 1 : -1;
  let error = dx + dy;
  for (;;) {
    fn(x, y);
    if (x === b.x && y === b.y) break;
    const e2 = 2 * error;
    if (e2 >= dy) {
      error += dy;
      x += stepX;
    }
    if (e2 <= dx) {
      error += dx;
      y += stepY;
    }
  }
}

function inkLabel(): string {
  return ink === 'terrain' ? `terrain (${TERRAIN_NAMES[terrainKind]})` : ink === 'erase' ? `erase ${layer}` : `paint ${layer}`;
}
function autoTerrain(): boolean {
  return $<HTMLInputElement>('chk-auto').checked;
}

/** Abandon the current drag and put back whatever it changed so far. */
function cancelDrag(): void {
  if (!drag) return;
  if (drag.kind === 'stroke') {
    drag.rec.cancel();
    lowCache.clear();
  } else if (drag.kind === 'move') {
    drag.entity.x = drag.ox;
    drag.entity.y = drag.oy;
  } else if (drag.kind === 'resize') {
    drag.entity.w = drag.ow;
    drag.entity.h = drag.oh;
  }
  drag = null;
  dirty = true;
}

function pinchState(): { dist: number; midX: number; midY: number } {
  const [a, b] = [...pointers.values()];
  return { dist: Math.max(1, Math.hypot(a!.x - b!.x, a!.y - b!.y)), midX: (a!.x + b!.x) / 2, midY: (a!.y + b!.y) / 2 };
}

/** True when a screen point is on the selected entity's resize handle. */
function onResizeHandle(e: MapEntity, clientX: number, clientY: number): boolean {
  if (!(ENTITY_TYPE_BY_ID.get(e.type)?.sized || e.w > 1 || e.h > 1)) return false;
  const { px, py } = canvasPoint(clientX, clientY);
  return Math.abs(px - sx((e.x + e.w) * TILE)) <= 12 && Math.abs(py - sy((e.y + e.h) * TILE)) <= 12;
}

function pickAt(cell: Cell): void {
  const m = map();
  if (!inBounds(m, cell.x, cell.y)) return;
  if (ink === 'terrain') {
    terrainKind = m.collision[cellIndex(m, cell.x, cell.y)]!;
    setStatus(`Picked terrain: ${TERRAIN_NAMES[terrainKind]}.`);
  } else {
    // Take the tile from the active layer, or the topmost layer that has one.
    const from = [layer, ...[...LAYER_NAMES].reverse()].find((n) => pickTile(m, n, cell.x, cell.y) !== null);
    if (!from) return setStatus('There is no tile here to pick.');
    tileId = pickTile(m, from, cell.x, cell.y)!;
    layer = from;
    ink = 'tile';
    setStatus(`Picked tile: ${TILE_BY_ID.get(tileId)?.name ?? tileId} (${from} layer).`);
  }
  if (!DRAW_MODES.includes(mode)) mode = 'brush';
  if (ink === 'tile') noteRecent(tileId);
  refreshButtons();
}

/** Tools that act on a single press: fill, place a thing, play from here. */
function tapAction(cell: Cell): void {
  const m = map();
  if (mode === 'pick') pickAt(cell);
  else if (mode === 'fill') {
    if (!inBounds(m, cell.x, cell.y)) return;
    const rec = new StrokeRecorder(m);
    if (ink === 'terrain') floodTerrain(m, rec, cell.x, cell.y, terrainKind);
    else floodFill(m, rec, layer, cell.x, cell.y, ink === 'tile' ? tileId : null, autoTerrain());
    if (ink === 'tile') noteRecent(tileId);
    doc().history.push(rec.finish(`fill: ${inkLabel()}`));
    changed();
  } else if (mode === 'place') placeEntity(cell.x, cell.y);
  else if (mode === 'playhere') startPlaytest(cell);
}

// Holding a finger still on the map picks what is under it: a thing is
// selected, otherwise the tile (or terrain) becomes what you paint with.
let hold: { id: number; x: number; y: number; timer: number } | null = null;
function cancelHold(): void {
  if (!hold) return;
  window.clearTimeout(hold.timer);
  hold = null;
}
function longPress(cell: Cell): void {
  hold = null;
  if (pointers.size !== 1) return;
  // Whatever the finger started (a dab of paint, a move) is taken back.
  cancelDrag();
  const m = map();
  if (!inBounds(m, cell.x, cell.y)) return;
  try {
    navigator.vibrate?.(12);
  } catch {
    // not critical
  }
  // Big areas (rooms, zones) cover whole screens: holding inside one picks
  // the tile. They are selected with the Select tool instead.
  const found = $<HTMLInputElement>('chk-entities').checked ? entityAt(m, cell.x, cell.y) : null;
  const hit = found && found.w * found.h <= 4 ? found : null;
  if (hit) {
    mode = 'select';
    selectEntity(hit.id);
    refreshButtons();
    setStatus(`Selected ${ENTITY_TYPE_BY_ID.get(hit.type)?.label ?? hit.type} "${hit.id}". Drag it to move it, or tap its button to edit it.`);
  } else pickAt(cell);
  dirty = true;
}

canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointerdown', (e) => {
  try {
    canvas.setPointerCapture(e.pointerId);
  } catch {
    // not critical
  }
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  // Two fingers: pan and pinch-zoom. Whatever one finger started is undone.
  if (pointers.size === 2) {
    cancelHold();
    cancelDrag();
    drag = { kind: 'pinch', zoom: view.zoom, ...pinchState() };
    return;
  }
  if (pointers.size > 2) return;
  const m = map();
  const cell = cellAt(e.clientX, e.clientY);
  hover = cell;
  dirty = true;
  const touch = e.pointerType === 'touch';
  if (touch) {
    cancelHold();
    hold = { id: e.pointerId, x: e.clientX, y: e.clientY, timer: window.setTimeout(() => longPress(cell), LONG_PRESS_MS) };
  }
  if (e.button !== 0 || spaceDown || mode === 'pan') {
    drag = { kind: 'pan', lastX: e.clientX, lastY: e.clientY };
    return;
  }
  if (e.altKey) return pickAt(cell);
  // With a finger, one-press tools wait until it lifts, so that starting a
  // two-finger pan or a long-press never fills, places or plays by accident.
  if (touch && (mode === 'pick' || mode === 'fill' || mode === 'place' || mode === 'playhere')) {
    drag = { kind: 'tap', cell, x: e.clientX, y: e.clientY, moved: false };
    return;
  }

  if (mode === 'brush') {
    const rec = new StrokeRecorder(m);
    const tile = ink === 'tile' ? tileId : null;
    const kind = terrainKind;
    const size = brushSize;
    const auto = autoTerrain();
    const paintLayer = layer;
    const paint = ink === 'terrain' ? (x: number, y: number): void => terrainBrush(m, rec, x, y, size, kind) : (x: number, y: number): void => paintBrush(m, rec, paintLayer, x, y, size, tile, auto);
    const apply = (x: number, y: number): void => {
      paint(x, y);
      touchCells(x - size, y - size, x + size, y + size);
    };
    apply(cell.x, cell.y);
    drag = { kind: 'stroke', rec, last: cell, label: inkLabel(), apply };
  } else if (mode === 'rect') {
    drag = { kind: 'rect', start: cell, end: cell };
  } else if (mode === 'select') {
    const sel = selected();
    if (sel && onResizeHandle(sel, e.clientX, e.clientY)) {
      drag = { kind: 'resize', entity: sel, before: takeMeta(m), ow: sel.w, oh: sel.h };
      return;
    }
    const hit = $<HTMLInputElement>('chk-entities').checked ? entityAt(m, cell.x, cell.y) : null;
    selectEntity(hit?.id ?? null);
    if (hit) drag = { kind: 'move', entity: hit, dx: cell.x - hit.x, dy: cell.y - hit.y, before: takeMeta(m), ox: hit.x, oy: hit.y };
  } else tapAction(cell);
});

canvas.addEventListener('pointermove', (e) => {
  if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (hold && hold.id === e.pointerId && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > TAP_SLOP) cancelHold();
  if (drag?.kind === 'tap' && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > TAP_SLOP) drag.moved = true;
  if (drag?.kind === 'pinch') {
    if (pointers.size < 2) return;
    const now = pinchState();
    const r = canvas.getBoundingClientRect();
    const k = canvas.width / r.width / view.zoom;
    view.originX -= (now.midX - drag.midX) * k;
    view.originY -= (now.midY - drag.midY) * k;
    drag.midX = now.midX;
    drag.midY = now.midY;
    const mid = canvasPoint(now.midX, now.midY);
    zoomAt(mid.px, mid.py, nearestZoom((drag.zoom * now.dist) / drag.dist));
    clampView();
    return;
  }
  const cell = cellAt(e.clientX, e.clientY);
  if (!hover || hover.x !== cell.x || hover.y !== cell.y) {
    hover = cell;
    dirty = true;
    if (!drag || drag.kind === 'rect') showHoverInfo();
  }
  if (!drag) return;
  const m = map();
  if (drag.kind === 'pan') {
    const r = canvas.getBoundingClientRect();
    const k = canvas.width / r.width / view.zoom;
    view.originX -= (e.clientX - drag.lastX) * k;
    view.originY -= (e.clientY - drag.lastY) * k;
    drag.lastX = e.clientX;
    drag.lastY = e.clientY;
    clampView();
  } else if (drag.kind === 'stroke') {
    line(drag.last, cell, drag.apply);
    drag.last = cell;
  } else if (drag.kind === 'rect') {
    drag.end = cell;
  } else if (drag.kind === 'move') {
    moveEntity(m, drag.entity, cell.x - drag.dx, cell.y - drag.dy);
  } else if (drag.kind === 'resize') {
    resizeEntity(m, drag.entity, cell.x - drag.entity.x + 1, cell.y - drag.entity.y + 1);
  }
  dirty = true;
});

function endDrag(): void {
  if (!drag) return;
  const d = drag;
  drag = null;
  const m = map();
  if (d.kind === 'tap') {
    if (!d.moved) tapAction(d.cell);
  } else if (d.kind === 'stroke') {
    doc().history.push(d.rec.finish(d.label));
    if (ink === 'tile') noteRecent(tileId);
    changed(true);
  } else if (d.kind === 'rect') {
    if (ink === 'tile') noteRecent(tileId);
    const rec = new StrokeRecorder(m);
    if (ink === 'terrain') terrainRect(m, rec, d.start.x, d.start.y, d.end.x, d.end.y, terrainKind);
    else fillRect(m, rec, layer, d.start.x, d.start.y, d.end.x, d.end.y, ink === 'tile' ? tileId : null, autoTerrain());
    doc().history.push(rec.finish(`box: ${inkLabel()}`));
    touchCells(Math.min(d.start.x, d.end.x), Math.min(d.start.y, d.end.y), Math.max(d.start.x, d.end.x), Math.max(d.start.y, d.end.y));
    changed(true);
  } else if (d.kind === 'move' && (d.entity.x !== d.ox || d.entity.y !== d.oy)) {
    doc().history.push(metaCommand('move thing', d.before, takeMeta(m)));
    refreshEntityProps();
    changed(true);
  } else if (d.kind === 'resize' && (d.entity.w !== d.ow || d.entity.h !== d.oh)) {
    doc().history.push(metaCommand('resize thing', d.before, takeMeta(m)));
    refreshEntityProps();
    changed(true);
  }
  dirty = true;
}

function pointerEnd(e: PointerEvent): void {
  pointers.delete(e.pointerId);
  if (hold?.id === e.pointerId) cancelHold();
  if (e.pointerType === 'touch' && pointers.size === 0) {
    // A finger leaves no pointer behind: drop the outline and the readout.
    hover = null;
    setInfo('');
    dirty = true;
  }
  if (drag?.kind === 'pinch') {
    // Wait until every finger is up before a tool can be used again.
    if (pointers.size < 2) drag = null;
    return;
  }
  if (e.type === 'pointercancel') cancelDrag();
  else endDrag();
}
canvas.addEventListener('pointerup', pointerEnd);
canvas.addEventListener('pointercancel', pointerEnd);
canvas.addEventListener('pointerleave', () => {
  if (drag) return;
  hover = null;
  setInfo('');
  dirty = true;
});

canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    const { px, py } = canvasPoint(e.clientX, e.clientY);
    zoomStep(e.deltaY < 0 ? 1 : -1, px, py);
  },
  { passive: false },
);

// --------------------------------------------------------------- keyboard
function typing(): boolean {
  const el = document.activeElement;
  return el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement || document.querySelector('dialog[open]') !== null;
}

const ARROWS: Record<string, [number, number]> = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] };

window.addEventListener('keydown', (e) => {
  const mod = e.ctrlKey || e.metaKey;
  const key = e.key.toLowerCase();
  if (key === 'f1') {
    e.preventDefault();
    if (!document.querySelector('dialog[open]')) helpDialog();
    return;
  }
  if (typing()) return;
  if (mod) {
    const action: Record<string, () => void> = { z: e.shiftKey ? redo : undo, y: redo, d: duplicateSelected, c: copySelected, v: pasteClipboard, enter: () => startPlaytest() };
    const fn = action[key];
    if (fn) {
      e.preventDefault();
      fn();
    }
    return;
  }
  if (e.code === 'Space') {
    spaceDown = true;
    e.preventDefault();
    refreshButtons();
    return;
  }
  const arrow = ARROWS[key];
  if (arrow) {
    e.preventDefault();
    const sel = selected();
    if (e.shiftKey && sel) {
      // Shift + arrows nudge the selected thing by one tile.
      const before = takeMeta(map());
      if (moveEntity(map(), sel, sel.x + arrow[0], sel.y + arrow[1])) {
        doc().history.push(metaCommand('move thing', before, takeMeta(map())));
        refreshEntityProps();
        changed();
      }
    } else {
      const step = (Math.max(2, Math.round(canvas.width / view.zoom / TILE / 8)) * TILE);
      view.originX += arrow[0] * step;
      view.originY += arrow[1] * step;
      clampView();
    }
    return;
  }
  if (key === 'delete' || key === 'backspace') return deleteSelected();
  if (key === 'escape') {
    if (drag) cancelDrag();
    else selectEntity(null);
    return;
  }
  if (key === '+' || key === '=') return zoomStep(1);
  if (key === '-' || key === '_') return zoomStep(-1);
  if (key === '0') return fitView();
  if (key === '?') return helpDialog();
  if (key === 'e') return setInk('erase');
  if (key === 'c') return setInk('terrain');
  if (key === '1' || key === '2' || key === '3') {
    layer = LAYER_NAMES[Number(key) - 1]!;
    return refreshButtons();
  }
  const t = TOOLS.find((x) => x.key === key);
  if (t) {
    // B always means "paint tiles with the brush".
    if (t.id === 'brush' && ink === 'erase') ink = 'tile';
    setMode(t.id);
  }
});
window.addEventListener('keyup', (e) => {
  if (e.code === 'Space') {
    spaceDown = false;
    refreshButtons();
  }
});
window.addEventListener('blur', () => {
  spaceDown = false;
  pointers.clear();
  cancelHold();
  if (drag?.kind === 'pinch' || drag?.kind === 'pan' || drag?.kind === 'tap') drag = null;
  else endDrag();
});
window.addEventListener('resize', () => {
  applyLayout();
  resizeCanvas();
  layoutSheet();
});
window.addEventListener('beforeunload', () => {
  if (saveTimer !== 0) persistNow();
});

// ------------------------------------------------------------------- help
function helpDialog(): void {
  const keys: [string, string][] = [
    ['B', 'Brush: drag to paint'],
    ['R', 'Box: drag a rectangle to fill it'],
    ['G', 'Fill: fill a whole connected area'],
    ['I  or  Alt + click', 'Pick the tile (or terrain) under the pointer'],
    ['E', 'Eraser (paint with "nothing")'],
    ['C', 'Terrain: paint walls, water, pits... without changing the picture'],
    ['1 / 2 / 3', 'Work on the ground / objects / foreground layer'],
    ['V', 'Select things: click to edit, drag to move, drag the white corner to resize'],
    ['P', 'Place the thing chosen in the Things tab'],
    ['T', 'Play here: click a tile to playtest from that spot'],
    ['H  or  hold Space', 'Drag to move the view (also: middle or right mouse button)'],
    ['Arrow keys', 'Move the view'],
    ['Shift + arrow keys', 'Nudge the selected thing by one tile'],
    ['Mouse wheel,  +  and  -', 'Zoom in and out'],
    ['0', 'Show the whole map'],
    ['Ctrl + Z   /   Ctrl + Y', 'Undo / redo'],
    ['Ctrl + C  /  Ctrl + V', 'Copy the selected thing / paste it under the pointer (works across maps)'],
    ['Ctrl + D', 'Duplicate the selected thing'],
    ['Delete', 'Remove the selected thing'],
    ['Esc', 'Cancel what you are dragging, or deselect'],
    ['Ctrl + Enter', 'Playtest'],
    ['F1  or  ?', 'This help'],
  ];
  const table = h('table', { class: 'keys' });
  for (const [k, text] of keys) put(table, h('tr', {}, h('td', {}, h('kbd', {}, k)), h('td', {}, text)));
  const body = h(
    'div',
    { class: 'help' },
    h('h3', {}, 'The basics'),
    h(
      'ul',
      {},
      h('li', {}, 'A map has three picture layers: Ground at the bottom, Objects on top of it (trees, walls, furniture) and Foreground, which is drawn over the hero (treetops, arches).'),
      h('li', {}, 'Terrain is separate from the picture: it says what a tile does (wall, deep water, pit, lava...). It is normally set for you when you paint a tile. Use the Terrain tab to change it by hand.'),
      h('li', {}, '"Things" are everything that is not a tile: where the hero appears (Player spawn), doors between maps (Map transition), characters, chests, enemies, switches...'),
      h('li', {}, 'To connect two maps, place a Map transition, then choose its target map and target spawn in the panel on the right. "Go to target" takes you there.'),
      h('li', {}, 'The Problems list on the right tells you in plain words what still needs fixing. Click a problem to jump to it.'),
    ),
    h('h3', {}, 'Saving your work'),
    h(
      'ul',
      {},
      h('li', {}, 'Your edits are kept automatically in this browser on this computer. Maps you changed are marked with a dot.'),
      h('li', {}, 'To put maps into the game (or to keep a safe copy), use "Export changed maps". The downloaded files go into the game\'s folder public/maps/, replacing the old ones.'),
      h('li', {}, '"Revert" throws away your edits to the current map and goes back to the published version.'),
    ),
    h('h3', {}, 'Playtesting'),
    h(
      'ul',
      {},
      h('li', {}, '"Playtest" opens the game in a new tab on the map you are editing, at the selected spawn (or the first one).'),
      h('li', {}, 'With the "Play here" tool you can click any tile to start right there.'),
      h('li', {}, '"Test inventory" decides what the hero has in a playtest: spells, hearts, keys, finished dungeons. Playtests never touch a real saved game.'),
    ),
    h('h3', {}, 'Keyboard shortcuts'),
    table,
  );
  const touchHelp = [
    h('h3', {}, 'On a phone or tablet'),
    h(
      'ul',
      {},
      h('li', {}, 'One finger uses the current tool. Two fingers move the view; pinch to zoom. The "Move" tool lets one finger pan. The zoom buttons sit just above the toolbar, next to Undo and Redo.'),
      h('li', {}, 'The square at the left of the toolbar shows what you are painting with. Tap it (or "Paint") to choose a tile, a terrain or a thing. Drag the panel\'s handle up for more room, down to close it.'),
      h('li', {}, 'Hold a finger still on the map to pick the tile under it. If a thing is there, it is selected instead, and a button with its name appears: tap it to change its settings.'),
      h('li', {}, 'In the tile list, hold a tile to read its name. The tiles you used last are in the "Recently used" row.'),
      h('li', {}, '"Erase" rubs tiles out with the brush, box or fill. Fill, Pick, Play here and placing things happen when you lift your finger, so a two-finger move never triggers them.'),
      h('li', {}, 'Messages appear briefly at the top; tap one to dismiss it. The Play button at the top right is always there.'),
    ),
  ];
  // Touch layouts read the touch section first.
  if (isCompact()) body.prepend(...touchHelp);
  else for (const el of touchHelp) body.insertBefore(el, table.previousSibling);
  openDialog('Map editor help', body);
}

// ------------------------------------------------------------------- boot
let lastTick = 0;
function loop(): void {
  resizeCanvas();
  // Animated tiles need a steady repaint; twice a second is enough (and is
  // skipped when zoomed far out, where a repaint is expensive).
  const tick = Math.floor(performance.now() / 500);
  if (dirty || (view.zoom >= 1 && tick !== lastTick)) {
    lastTick = tick;
    dirty = false;
    draw();
    drawMinimap();
  }
  requestAnimationFrame(loop);
}

async function boot(): Promise<void> {
  buildStaticUi();
  applyLayout();
  void loadArt();
  let loadProblem = '';
  try {
    const shipped = await loadShippedWorld();
    shippedManifest = shipped.manifest;
    startMap = shipped.manifest.startMap;
    startSpawn = shipped.manifest.startSpawn;
    for (const [id, m] of shipped.maps) {
      const d = newDoc(m);
      docs.set(id, d);
      // Compare against the editor's own export text, so that formatting
      // differences in the published files never count as "changed".
      baseline.set(id, docText(d));
    }
    for (const p of shipped.problems) console.warn(p);
    if (shipped.problems.length > 0) loadProblem = `${shipped.problems.length} published map(s) could not be opened. `;
  } catch (e) {
    console.warn('Published maps could not be loaded:', e);
    loadProblem = 'The published maps could not be loaded, so you are starting with an empty editor. ';
  }
  // Working copies saved in this browser override the published maps.
  const copy = loadJson<WorkingCopy>(KEY_EDITOR_MAPS);
  let restored = 0;
  if (copy && typeof copy.maps === 'object' && copy.maps !== null) {
    for (const [id, text] of Object.entries(copy.maps)) {
      const parsed = parseMap(text);
      if (parsed.map && parsed.map.id === id) {
        const d = newDoc(parsed.map);
        docs.set(id, d);
        if (baseline.get(id) !== docText(d)) restored++;
      }
    }
    if (isValidId(copy.startMap) && docs.has(copy.startMap) && isValidId(copy.startSpawn)) {
      startMap = copy.startMap;
      startSpawn = copy.startSpawn;
    }
  }
  if (docs.size === 0) {
    const m = createEmptyMap('new_map', 'New map', 20, 18, TILESET_ID);
    m.palette.push('grass');
    m.layers.ground.fill(1);
    docs.set(m.id, newDoc(m));
  }
  resizeCanvas();
  // Reopen the map that was being edited last, if it still exists.
  const lastMap = loadJson<unknown>(KEY_LAST_MAP);
  switchMap(typeof lastMap === 'string' && docs.has(lastMap) ? lastMap : docs.has(startMap) ? startMap : [...docs.keys()].sort()[0]!);
  ready = true;
  document.body.classList.add('ready');
  setStatus(
    loadProblem +
      (restored > 0
        ? `Welcome back: ${restored} map(s) have edits kept in this browser (marked with a dot in the Maps tab). Use Revert to go back to the published version.`
        : isCompact()
          ? 'Ready. Your edits are kept in this browser. Help and Export are under "More".'
          : 'Ready. Your edits are kept in this browser; use "Export changed maps" to save them as files. Press F1 for help.'),
  );
  requestAnimationFrame(loop);
}

// Handle for automated smoke tests and console debugging.
Object.assign(window, {
  __editor: {
    docs,
    map,
    serializeMap,
    view,
    switchMap,
    startPlaytest,
    openSheet,
    closeSheet,
    get layout() {
      return layout;
    },
    get sheet() {
      return { panel: sheetPanel, snap: sheetSnap, px: sheetNow };
    },
    get selectedId() {
      return selectedId;
    },
    get tool() {
      return { mode, ink, layer, tileId, placeType };
    },
    get startMap() {
      return startMap;
    },
    get inventory() {
      return inventory;
    },
  },
});

boot().catch((e: unknown) => {
  console.error(e);
  const where = e instanceof Error && e.stack ? ` [${e.stack.split('\n').slice(0, 3).join(' < ').slice(0, 300)}]` : '';
  setStatus(`The editor could not start: ${e instanceof Error ? e.message : String(e)}${where}. Reload the page; if it keeps happening, please report this message.`);
});
