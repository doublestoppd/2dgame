// Map editor UI. Desktop mouse + keyboard workflow. All map knowledge comes
// from src/core/mapFormat.ts - the same loader, validator and serializer
// the game uses - so what you edit here is exactly what the game plays.

import { TILE } from '../core/config';
import { ENTITY_TYPE_BY_ID, ENTITY_TYPES, type EntityTypeDef, type PropField } from '../core/entityTypes';
import {
  cellIndex,
  createEmptyMap,
  getTileId,
  inBounds,
  isValidId,
  LAYER_NAMES,
  MAP_KINDS,
  MAX_MAP_DIMENSION,
  parseMap,
  serializeMap,
  validateMap,
  type GameMap,
  type LayerName,
  type MapEntity,
  type MapIssue,
  type MapKind,
} from '../core/mapFormat';
import { TILE_BY_ID, TILES, TILESET_ID } from '../core/tileset';
import { loadShippedWorld, type PlaytestBundle } from '../platform/mapSource';
import { buildPlaceholderAtlas } from '../platform/placeholderArt';
import { drawCollisionOverlay, drawLayer, type View } from '../platform/renderer';
import { KEY_EDITOR_MAPS, KEY_PLAYTEST, loadJson, saveJson } from '../platform/storage';
import { History, metaCommand, replaceCommand, StrokeRecorder, takeMeta } from './history';
import { entityAt, floodFill, paintCell, resizeMap, uniqueEntityId } from './ops';

type Tool = 'paint' | 'erase' | 'fill' | 'collision' | 'select' | 'place';

interface Doc {
  map: GameMap;
  history: History;
}

interface WorkingCopy {
  startMap: string;
  startSpawn: string;
  maps: Record<string, string>;
}

const TOOLS: { id: Tool; label: string; key: string }[] = [
  { id: 'paint', label: 'Paint (B)', key: 'b' },
  { id: 'erase', label: 'Erase (E)', key: 'e' },
  { id: 'fill', label: 'Fill (G)', key: 'g' },
  { id: 'collision', label: 'Collision (C)', key: 'c' },
  { id: 'select', label: 'Select (V)', key: 'v' },
  { id: 'place', label: 'Place (P)', key: 'p' },
];
const ZOOMS = [0.5, 1, 2, 3, 4, 6, 8];

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('view');
const ctx = canvas.getContext('2d')!;
const statusEl = $('status');
const atlas = buildPlaceholderAtlas();

// ------------------------------------------------------------------ state
const docs = new Map<string, Doc>();
let shippedSources = new Map<string, string>();
let startMap = '';
let startSpawn = '';
let currentId = '';
let tool: Tool = 'paint';
let layer: LayerName = 'ground';
let tileId = 'grass';
let selectedId: string | null = null;
const visible: Record<LayerName, boolean> = { ground: true, objects: true, foreground: true };
const view = { originX: 0, originY: 0, zoom: 2 };
let hover: { x: number; y: number } | null = null;
let spaceDown = false;
let dirty = true;

function doc(): Doc {
  return docs.get(currentId)!;
}
function map(): GameMap {
  return doc().map;
}
function allMaps(): Map<string, GameMap> {
  return new Map([...docs].map(([id, d]) => [id, d.map]));
}
function selected(): MapEntity | null {
  return map().entities.find((e) => e.id === selectedId) ?? null;
}
function setStatus(text: string): void {
  statusEl.textContent = text;
}

// ------------------------------------------------------------ persistence
let saveTimer = 0;
function persist(): void {
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    const copy: WorkingCopy = { startMap, startSpawn, maps: {} };
    for (const [id, d] of docs) copy.maps[id] = serializeMap(d.map);
    if (!saveJson(KEY_EDITOR_MAPS, copy)) setStatus('Warning: could not save to browser storage. Export your maps to keep them.');
  }, 250);
}

/** Call after any change to map content. */
function changed(): void {
  persist();
  refreshIssues();
  refreshButtons();
  dirty = true;
}

// ---------------------------------------------------------------- toolbar
function refreshButtons(): void {
  const h = doc().history;
  $<HTMLButtonElement>('btn-undo').disabled = !h.canUndo();
  $<HTMLButtonElement>('btn-redo').disabled = !h.canRedo();
  $<HTMLButtonElement>('btn-revert').disabled = !shippedSources.has(currentId);
  $<HTMLButtonElement>('btn-delete-map').disabled = shippedSources.has(currentId) || docs.size <= 1;
  for (const b of document.querySelectorAll<HTMLButtonElement>('#tools button')) b.classList.toggle('active', b.dataset.tool === tool);
  for (const b of document.querySelectorAll<HTMLButtonElement>('#layers button')) b.classList.toggle('active', b.dataset.layer === layer);
  for (const c of document.querySelectorAll<HTMLCanvasElement>('#palette canvas')) c.classList.toggle('selected', c.dataset.tile === tileId);
  $('tile-name').textContent = TILE_BY_ID.get(tileId)?.name ?? tileId;
}

function setTool(t: Tool): void {
  tool = t;
  refreshButtons();
}

function buildStaticUi(): void {
  const tools = $('tools');
  for (const t of TOOLS) {
    const b = document.createElement('button');
    b.textContent = t.label;
    b.dataset.tool = t.id;
    b.onclick = () => setTool(t.id);
    tools.append(b);
  }
  const layers = $('layers');
  for (const name of [...LAYER_NAMES].reverse()) {
    const row = document.createElement('div');
    row.className = 'layer-row';
    const eye = document.createElement('input');
    eye.type = 'checkbox';
    eye.checked = true;
    eye.title = `Show ${name} layer`;
    eye.onchange = () => {
      visible[name] = eye.checked;
      dirty = true;
    };
    const b = document.createElement('button');
    b.textContent = name;
    b.dataset.layer = name;
    b.onclick = () => {
      layer = name;
      refreshButtons();
    };
    row.append(eye, b);
    layers.append(row);
  }
  const palette = $('palette');
  for (const category of LAYER_NAMES) {
    const label = document.createElement('div');
    label.className = 'group';
    label.textContent = category;
    palette.append(label);
    for (const t of TILES.filter((d) => d.category === category)) {
      const c = document.createElement('canvas');
      c.width = TILE;
      c.height = TILE;
      c.dataset.tile = t.id;
      c.title = `${t.name}${t.solid ? ' (solid)' : ''}`;
      const src = atlas.tile(t.id, 0);
      if (src) c.getContext('2d')!.drawImage(atlas.image, src.sx, src.sy, TILE, TILE, 0, 0, TILE, TILE);
      c.onclick = () => {
        tileId = t.id;
        layer = t.category;
        if (tool !== 'fill') tool = 'paint';
        refreshButtons();
      };
      palette.append(c);
    }
  }
  const typeSelect = $<HTMLSelectElement>('entity-type');
  for (const t of ENTITY_TYPES) typeSelect.add(new Option(t.label, t.type));
  typeSelect.onchange = () => setTool('place');

  for (const id of ['chk-collision', 'chk-entities', 'chk-grid']) $(id).onchange = () => (dirty = true);
  $('btn-undo').onclick = undo;
  $('btn-redo').onclick = redo;
  $('btn-new').onclick = newMap;
  $('btn-resize').onclick = resizeCurrent;
  $('btn-delete-map').onclick = deleteCurrent;
  $('btn-export').onclick = () => download(`${currentId}.json`, serializeMap(map()));
  $('btn-export-all').onclick = exportAll;
  $('btn-import').onclick = () => $<HTMLInputElement>('file-input').click();
  $<HTMLInputElement>('file-input').onchange = importFile;
  $('btn-revert').onclick = revertCurrent;
  $('btn-playtest').onclick = playtest;
  $<HTMLSelectElement>('map-select').onchange = (e) => switchMap((e.target as HTMLSelectElement).value);
}

function refreshMapSelect(): void {
  const sel = $<HTMLSelectElement>('map-select');
  sel.replaceChildren();
  for (const [id, d] of [...docs].sort(([a], [b]) => a.localeCompare(b))) sel.add(new Option(`${d.map.name} (${id})`, id));
  sel.value = currentId;
}

function switchMap(id: string): void {
  if (!docs.has(id)) return;
  currentId = id;
  selectedId = null;
  fitView();
  refreshMapSelect();
  refreshMapProps();
  refreshEntityProps();
  changed();
  setStatus(`Editing "${id}".`);
}

// ------------------------------------------------------------- map dialogs
function askSize(defW: number, defH: number): { w: number; h: number } | null {
  const text = prompt(`Size in tiles as "width x height" (one screen is 10 x 9, max ${MAX_MAP_DIMENSION}):`, `${defW} x ${defH}`);
  if (text === null) return null;
  const m = /^\s*(\d+)\s*[x,\s]\s*(\d+)\s*$/i.exec(text);
  const w = m ? Number(m[1]) : 0;
  const h = m ? Number(m[2]) : 0;
  if (w < 1 || h < 1 || w > MAX_MAP_DIMENSION || h > MAX_MAP_DIMENSION) {
    alert('Please enter a size like "20 x 18".');
    return null;
  }
  return { w, h };
}

function newMap(): void {
  const id = prompt('Id for the new map (lowercase letters, digits, "_" or "-"). This becomes the file name:', 'new_map');
  if (id === null) return;
  if (!isValidId(id) || docs.has(id)) {
    alert(docs.has(id) ? `A map with id "${id}" already exists.` : 'That id is not valid.');
    return;
  }
  const size = askSize(20, 18);
  if (!size) return;
  const m = createEmptyMap(id, id, size.w, size.h, TILESET_ID);
  m.layers.ground.fill(1);
  m.palette.push('grass');
  docs.set(id, { map: m, history: new History() });
  switchMap(id);
}

function resizeCurrent(): void {
  const m = map();
  const size = askSize(m.width, m.height);
  if (!size || (size.w === m.width && size.h === m.height)) return;
  const before = resizeMap(m, m.width, m.height);
  const after = resizeMap(m, size.w, size.h);
  const lost = m.entities.length - after.entities.length;
  if (lost > 0 && !confirm(`${lost} entit${lost === 1 ? 'y is' : 'ies are'} outside the new size and will be removed. Continue?`)) return;
  const cmd = replaceCommand('resize map', before, after);
  cmd.redo(m);
  doc().history.push(cmd);
  refreshMapProps();
  refreshEntityProps();
  changed();
}

function deleteCurrent(): void {
  if (shippedSources.has(currentId) || docs.size <= 1) return;
  if (!confirm(`Remove map "${currentId}" from the editor? Export it first if you want to keep it.`)) return;
  docs.delete(currentId);
  switchMap([...docs.keys()][0]!);
}

function revertCurrent(): void {
  const text = shippedSources.get(currentId);
  if (!text || !confirm(`Discard your browser edits to "${currentId}" and reload the published version?`)) return;
  const parsed = parseMap(text);
  if (!parsed.map) return;
  docs.set(currentId, { map: parsed.map, history: new History() });
  switchMap(currentId);
}

function download(name: string, text: string): void {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function manifestText(): string {
  return `${JSON.stringify({ schemaVersion: 1, startMap, startSpawn, maps: [...docs.keys()].sort() }, null, 2)}\n`;
}

function exportAll(): void {
  let delay = 0;
  for (const [id, d] of docs) {
    setTimeout(() => download(`${id}.json`, serializeMap(d.map)), delay);
    delay += 200;
  }
  setTimeout(() => download('index.json', manifestText()), delay);
  setStatus('Exporting every map plus index.json. Put the files in public/maps/ to publish them.');
}

async function importFile(e: Event): Promise<void> {
  const inputEl = e.target as HTMLInputElement;
  const file = inputEl.files?.[0];
  inputEl.value = '';
  if (!file) return;
  const parsed = parseMap(await file.text());
  if (!parsed.map) {
    alert(`Could not import "${file.name}":\n\n${parsed.issues.map((i) => `- ${i.message}`).join('\n')}`);
    return;
  }
  const id = parsed.map.id;
  if (docs.has(id) && !confirm(`Replace the existing map "${id}" with the imported file?`)) return;
  docs.set(id, { map: parsed.map, history: new History() });
  switchMap(id);
  setStatus(`Imported "${id}" from ${file.name}.`);
}

function playtest(): void {
  const m = map();
  const sel = selected();
  const spawns = m.entities.filter((e) => e.type === 'spawn');
  const spawn =
    sel?.type === 'spawn' ? sel : ((currentId === startMap ? spawns.find((s) => s.id === startSpawn) : undefined) ?? spawns[0]);
  if (!spawn) {
    alert('Add a player spawn to this map first (Place tool > Player spawn).');
    return;
  }
  const world = allMaps();
  const errors = [...world.values()].flatMap((w) => validateMap(w, { world }).filter((i) => i.severity === 'error').map((i) => `[${w.id}] ${i.message}`));
  if (errors.length > 0 && !confirm(`There are validation errors:\n\n${errors.slice(0, 8).join('\n')}\n\nPlaytest anyway?`)) return;
  const bundle: PlaytestBundle = { startMap: currentId, startSpawn: spawn.id, maps: {} };
  // Exactly the text Export writes; the game re-parses it with the shared loader.
  for (const [id, d] of docs) bundle.maps[id] = serializeMap(d.map);
  if (!saveJson(KEY_PLAYTEST, bundle)) {
    alert('Could not store the playtest data in browser storage.');
    return;
  }
  window.open('index.html?playtest=1', 'eoa-playtest');
  setStatus(`Playtest started at spawn "${spawn.id}".`);
}

// ------------------------------------------------------------- undo / redo
function afterHistory(label: string | null, verb: string): void {
  if (label === null) return;
  if (selectedId && !selected()) selectedId = null;
  refreshMapProps();
  refreshEntityProps();
  changed();
  setStatus(`${verb}: ${label}`);
}
function undo(): void {
  afterHistory(doc().history.undo(map()), 'Undid');
}
function redo(): void {
  afterHistory(doc().history.redo(map()), 'Redid');
}

/** Run an entity/property edit as one undoable step. */
function editMeta(label: string, fn: () => void): void {
  const before = takeMeta(map());
  fn();
  doc().history.push(metaCommand(label, before, takeMeta(map())));
  changed();
}

// ----------------------------------------------------------- side panels
function row(label: string, control: HTMLElement): HTMLElement {
  const el = document.createElement('label');
  el.className = 'row';
  const span = document.createElement('span');
  span.textContent = label;
  el.append(span, control);
  return el;
}

function textInput(value: string, onCommit: (v: string) => void): HTMLInputElement {
  const el = document.createElement('input');
  el.value = value;
  el.onchange = () => onCommit(el.value);
  return el;
}

function numberInput(value: number, min: number, onCommit: (v: number) => void): HTMLInputElement {
  const el = document.createElement('input');
  el.type = 'number';
  el.min = String(min);
  el.step = '1';
  el.value = String(value);
  el.onchange = () => {
    const v = Math.round(Number(el.value));
    if (Number.isFinite(v) && v >= min) onCommit(v);
    else el.value = String(value);
  };
  return el;
}

function selectInput(options: [value: string, label: string][], value: string, onCommit: (v: string) => void): HTMLSelectElement {
  const el = document.createElement('select');
  if (!options.some(([v]) => v === value)) options = [[value, value === '' ? '(choose)' : `${value} (missing)`], ...options];
  for (const [v, l] of options) el.add(new Option(l, v));
  el.value = value;
  el.onchange = () => onCommit(el.value);
  return el;
}

function refreshMapProps(): void {
  const m = map();
  const box = $('map-props');
  box.replaceChildren();
  const idEl = document.createElement('input');
  idEl.value = m.id;
  idEl.readOnly = true;
  box.append(row('Id', idEl));
  box.append(
    row(
      'Name',
      textInput(m.name, (v) => {
        editMeta('rename map', () => (m.name = v));
        refreshMapSelect();
      }),
    ),
  );
  box.append(row('Kind', selectInput(MAP_KINDS.map((k) => [k, k]), m.kind, (v) => editMeta('change map kind', () => (m.kind = v as MapKind)))));
  const size = document.createElement('p');
  size.className = 'hint';
  size.textContent = `${m.width} x ${m.height} tiles (${(m.width / 10).toFixed(1)} x ${(m.height / 9).toFixed(1)} screens). Game start: ${startMap} / ${startSpawn}.`;
  box.append(size);
}

function fieldControl(e: MapEntity, f: PropField): HTMLElement {
  const value = String(e.props[f.key] ?? '');
  const commit = (v: string): void => {
    editMeta(`edit ${f.label.toLowerCase()}`, () => (e.props[f.key] = v));
    if (f.kind === 'mapRef') refreshEntityProps();
  };
  switch (f.kind) {
    case 'facing':
      return selectInput([['down', 'down'], ['up', 'up'], ['left', 'left'], ['right', 'right']], value || 'down', commit);
    case 'mapRef':
      return selectInput([...docs.keys()].sort().map((id) => [id, id]), value, commit);
    case 'spawnRef': {
      const target = docs.get(String(e.props.targetMap ?? ''))?.map;
      const spawns = target ? target.entities.filter((s) => s.type === 'spawn').map((s): [string, string] => [s.id, s.id]) : [];
      return selectInput(spawns, value, commit);
    }
    case 'text': {
      const el = document.createElement('textarea');
      el.value = value;
      el.onchange = () => commit(el.value);
      return el;
    }
    default:
      return textInput(value, commit);
  }
}

function refreshEntityProps(): void {
  const box = $('entity-props');
  box.replaceChildren();
  const e = selected();
  if (!e) {
    const p = document.createElement('p');
    p.className = 'hint';
    p.textContent = 'Nothing selected. Use the Select tool and click an entity.';
    box.append(p);
    return;
  }
  const m = map();
  const def: EntityTypeDef | undefined = ENTITY_TYPE_BY_ID.get(e.type);
  const typeEl = document.createElement('input');
  typeEl.value = def?.label ?? `${e.type} (unknown type)`;
  typeEl.readOnly = true;
  box.append(row('Type', typeEl));
  box.append(
    row(
      'Id',
      textInput(e.id, (v) => {
        if (!isValidId(v) || m.entities.some((o) => o !== e && o.id === v)) {
          alert(isValidId(v) ? `Id "${v}" is already used on this map.` : 'Ids use lowercase letters, digits, "_" or "-".');
        } else {
          editMeta('rename entity', () => (e.id = v));
          selectedId = v;
        }
        refreshEntityProps();
      }),
    ),
  );
  box.append(row('X (tile)', numberInput(e.x, 0, (v) => editMeta('move entity', () => (e.x = v)))));
  box.append(row('Y (tile)', numberInput(e.y, 0, (v) => editMeta('move entity', () => (e.y = v)))));
  if (def?.sized) {
    box.append(row('Width', numberInput(e.w, 1, (v) => editMeta('resize entity', () => (e.w = v)))));
    box.append(row('Height', numberInput(e.h, 1, (v) => editMeta('resize entity', () => (e.h = v)))));
  }
  for (const f of def?.fields ?? []) box.append(row(f.label, fieldControl(e, f)));
  if (e.type === 'spawn') {
    const b = document.createElement('button');
    b.textContent = 'Make this the game start';
    b.onclick = () => {
      startMap = currentId;
      startSpawn = e.id;
      refreshMapProps();
      persist();
      setStatus(`Game start set to ${startMap} / ${startSpawn}. Use "Export all" to get the updated index.json.`);
    };
    box.append(b);
  }
  const del = document.createElement('button');
  del.textContent = 'Delete entity';
  del.className = 'danger';
  del.onclick = deleteSelected;
  box.append(del);
}

function deleteSelected(): void {
  const e = selected();
  if (!e) return;
  editMeta('delete entity', () => (map().entities = map().entities.filter((o) => o !== e)));
  selectedId = null;
  refreshEntityProps();
}

function refreshIssues(): void {
  const list = $('issues');
  list.replaceChildren();
  const issues: MapIssue[] = validateMap(map(), { world: allMaps() });
  if (issues.length === 0) {
    const li = document.createElement('li');
    li.className = 'ok';
    li.textContent = 'No problems found.';
    list.append(li);
    return;
  }
  for (const issue of issues) {
    const li = document.createElement('li');
    li.className = issue.severity;
    li.textContent = `${issue.severity === 'error' ? 'Error' : 'Warning'}: ${issue.message}`;
    if (issue.entityId) {
      li.dataset.entity = issue.entityId;
      li.title = 'Click to select';
      li.onclick = () => selectEntity(issue.entityId!, true);
    }
    list.append(li);
  }
}

function selectEntity(id: string | null, center = false): void {
  selectedId = id;
  const e = selected();
  if (e && center) {
    view.originX = (e.x + e.w / 2) * TILE - canvas.width / view.zoom / 2;
    view.originY = (e.y + e.h / 2) * TILE - canvas.height / view.zoom / 2;
  }
  refreshEntityProps();
  dirty = true;
}

// ------------------------------------------------------------------- view
function fitView(): void {
  const m = map();
  const fit = ZOOMS.filter((z) => m.width * TILE * z <= canvas.width - 40 && m.height * TILE * z <= canvas.height - 40).pop() ?? ZOOMS[0]!;
  view.zoom = Math.min(fit, 4);
  view.originX = (m.width * TILE) / 2 - canvas.width / view.zoom / 2;
  view.originY = (m.height * TILE) / 2 - canvas.height / view.zoom / 2;
  dirty = true;
}

function resizeCanvas(): void {
  const wrap = $('canvas-wrap');
  const w = Math.max(100, wrap.clientWidth);
  const h = Math.max(100, wrap.clientHeight);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
    dirty = true;
  }
}

function cellFromEvent(e: MouseEvent): { x: number; y: number } {
  const r = canvas.getBoundingClientRect();
  const px = ((e.clientX - r.left) / r.width) * canvas.width;
  const py = ((e.clientY - r.top) / r.height) * canvas.height;
  return { x: Math.floor((px / view.zoom + view.originX) / TILE), y: Math.floor((py / view.zoom + view.originY) / TILE) };
}

function sx(mapPx: number): number {
  return Math.round((mapPx - view.originX) * view.zoom);
}
function sy(mapPx: number): number {
  return Math.round((mapPx - view.originY) * view.zoom);
}

function draw(): void {
  const m = map();
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#121017';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const v: View = { originX: view.originX, originY: view.originY, scale: view.zoom, width: canvas.width, height: canvas.height };
  const mw = m.width * TILE;
  const mh = m.height * TILE;
  ctx.fillStyle = '#2c2937';
  ctx.fillRect(sx(0), sy(0), sx(mw) - sx(0), sy(mh) - sy(0));
  const time = performance.now() / 1000;
  for (const name of LAYER_NAMES) if (visible[name]) drawLayer(ctx, atlas, m, name, v, time);
  if ($<HTMLInputElement>('chk-collision').checked) drawCollisionOverlay(ctx, m, v);

  if ($<HTMLInputElement>('chk-grid').checked && view.zoom >= 1) {
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    for (let x = 0; x <= m.width; x++) ctx.fillRect(sx(x * TILE), sy(0), 1, sy(mh) - sy(0));
    for (let y = 0; y <= m.height; y++) ctx.fillRect(sx(0), sy(y * TILE), sx(mw) - sx(0), 1);
    // Heavier lines every screen (10 x 9 tiles) as a layout guide.
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    for (let x = 0; x <= m.width; x += 10) ctx.fillRect(sx(x * TILE), sy(0), 1, sy(mh) - sy(0));
    for (let y = 0; y <= m.height; y += 9) ctx.fillRect(sx(0), sy(y * TILE), sx(mw) - sx(0), 1);
  }

  if ($<HTMLInputElement>('chk-entities').checked) {
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textBaseline = 'top';
    for (const e of m.entities) {
      const color = ENTITY_TYPE_BY_ID.get(e.type)?.color ?? '#ff5cf0';
      const x = sx(e.x * TILE);
      const y = sy(e.y * TILE);
      const w = sx((e.x + e.w) * TILE) - x;
      const h = sy((e.y + e.h) * TILE) - y;
      ctx.globalAlpha = 0.3;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = e.id === selectedId ? '#ffffff' : color;
      ctx.lineWidth = e.id === selectedId ? 3 : 2;
      ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
      if (view.zoom >= 2) {
        const label = e.id;
        const tw = ctx.measureText(label).width;
        ctx.fillStyle = 'rgba(18,16,23,0.85)';
        ctx.fillRect(x, y - 14, tw + 6, 14);
        ctx.fillStyle = color;
        ctx.fillText(label, x + 3, y - 12);
      }
    }
  }

  if (hover && inBounds(m, hover.x, hover.y)) {
    ctx.strokeStyle = '#f5e663';
    ctx.lineWidth = 1;
    ctx.strokeRect(sx(hover.x * TILE) + 0.5, sy(hover.y * TILE) + 0.5, TILE * view.zoom - 1, TILE * view.zoom - 1);
  }
}

// ---------------------------------------------------------------- pointer
type Drag =
  | { kind: 'pan'; lastX: number; lastY: number }
  | { kind: 'stroke'; rec: StrokeRecorder; last: { x: number; y: number }; label: string; apply: (x: number, y: number) => void }
  | { kind: 'move'; entity: MapEntity; dx: number; dy: number; before: ReturnType<typeof takeMeta>; moved: boolean };
let drag: Drag | null = null;

function line(a: { x: number; y: number }, b: { x: number; y: number }, fn: (x: number, y: number) => void): void {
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

function placeEntity(x: number, y: number): void {
  const m = map();
  if (!inBounds(m, x, y)) return;
  const def = ENTITY_TYPE_BY_ID.get($<HTMLSelectElement>('entity-type').value);
  if (!def) return;
  const props: Record<string, string> = {};
  for (const f of def.fields) props[f.key] = f.default;
  const id = uniqueEntityId(m, def.type);
  editMeta(`place ${def.label.toLowerCase()}`, () => m.entities.push({ id, type: def.type, x, y, w: 1, h: 1, props }));
  selectEntity(id);
  setStatus(`Placed ${def.label.toLowerCase()} "${id}". Edit it in the panel on the right.`);
}

canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  const m = map();
  const cell = cellFromEvent(e);
  if (e.button !== 0 || spaceDown) {
    drag = { kind: 'pan', lastX: e.clientX, lastY: e.clientY };
    return;
  }
  if (e.altKey) {
    const picked = getTileId(m, layer, cell.x, cell.y);
    if (picked) {
      tileId = picked;
      setTool('paint');
    }
    return;
  }
  const auto = $<HTMLInputElement>('chk-auto').checked;
  if (tool === 'paint' || tool === 'erase') {
    const rec = new StrokeRecorder(m);
    const tile = tool === 'paint' ? tileId : null;
    const apply = (x: number, y: number): void => paintCell(m, rec, layer, x, y, tile, auto);
    apply(cell.x, cell.y);
    drag = { kind: 'stroke', rec, last: cell, label: `${tool} ${layer}`, apply };
  } else if (tool === 'collision') {
    if (!inBounds(m, cell.x, cell.y)) return;
    const rec = new StrokeRecorder(m);
    const value = m.collision[cellIndex(m, cell.x, cell.y)] ? 0 : 1;
    const apply = (x: number, y: number): void => {
      if (inBounds(m, x, y)) rec.set('collision', cellIndex(m, x, y), value);
    };
    apply(cell.x, cell.y);
    drag = { kind: 'stroke', rec, last: cell, label: value ? 'add collision' : 'remove collision', apply };
  } else if (tool === 'fill') {
    const rec = new StrokeRecorder(m);
    floodFill(m, rec, layer, cell.x, cell.y, tileId, auto);
    doc().history.push(rec.finish(`fill ${layer}`));
    changed();
  } else if (tool === 'select') {
    const hit = $<HTMLInputElement>('chk-entities').checked ? entityAt(m, cell.x, cell.y) : null;
    selectEntity(hit?.id ?? null);
    if (hit) drag = { kind: 'move', entity: hit, dx: cell.x - hit.x, dy: cell.y - hit.y, before: takeMeta(m), moved: false };
  } else if (tool === 'place') {
    placeEntity(cell.x, cell.y);
  }
  dirty = true;
});

canvas.addEventListener('pointermove', (e) => {
  const cell = cellFromEvent(e);
  if (!hover || hover.x !== cell.x || hover.y !== cell.y) {
    hover = cell;
    dirty = true;
    const m = map();
    if (inBounds(m, cell.x, cell.y)) {
      const tiles = LAYER_NAMES.map((n) => getTileId(m, n, cell.x, cell.y) ?? '-').join(' / ');
      setStatus(`Tile ${cell.x}, ${cell.y}  |  ${tiles}  |  ${m.collision[cellIndex(m, cell.x, cell.y)] ? 'solid' : 'walkable'}  |  zoom ${view.zoom}x`);
    }
  }
  if (!drag) return;
  if (drag.kind === 'pan') {
    const r = canvas.getBoundingClientRect();
    const k = canvas.width / r.width / view.zoom;
    view.originX -= (e.clientX - drag.lastX) * k;
    view.originY -= (e.clientY - drag.lastY) * k;
    drag.lastX = e.clientX;
    drag.lastY = e.clientY;
  } else if (drag.kind === 'stroke') {
    line(drag.last, cell, drag.apply);
    drag.last = cell;
  } else {
    const m = map();
    const nx = Math.max(0, Math.min(m.width - drag.entity.w, cell.x - drag.dx));
    const ny = Math.max(0, Math.min(m.height - drag.entity.h, cell.y - drag.dy));
    if (nx !== drag.entity.x || ny !== drag.entity.y) {
      drag.entity.x = nx;
      drag.entity.y = ny;
      drag.moved = true;
    }
  }
  dirty = true;
});

function endDrag(): void {
  if (!drag) return;
  if (drag.kind === 'stroke') {
    doc().history.push(drag.rec.finish(drag.label));
    changed();
  } else if (drag.kind === 'move' && drag.moved) {
    doc().history.push(metaCommand('move entity', drag.before, takeMeta(map())));
    refreshEntityProps();
    changed();
  }
  drag = null;
}
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);
canvas.addEventListener('pointerleave', () => {
  hover = null;
  dirty = true;
});

canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    const r = canvas.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * canvas.width;
    const py = ((e.clientY - r.top) / r.height) * canvas.height;
    const i = ZOOMS.indexOf(view.zoom);
    const next = ZOOMS[Math.max(0, Math.min(ZOOMS.length - 1, i + (e.deltaY < 0 ? 1 : -1)))]!;
    if (next === view.zoom) return;
    // Keep the map point under the cursor fixed while zooming.
    const mx = px / view.zoom + view.originX;
    const my = py / view.zoom + view.originY;
    view.zoom = next;
    view.originX = mx - px / next;
    view.originY = my - py / next;
    dirty = true;
  },
  { passive: false },
);

// --------------------------------------------------------------- keyboard
function typing(): boolean {
  const el = document.activeElement;
  return el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement;
}

window.addEventListener('keydown', (e) => {
  const mod = e.ctrlKey || e.metaKey;
  const key = e.key.toLowerCase();
  if (mod && key === 'z' && !typing()) {
    e.preventDefault();
    if (e.shiftKey) redo();
    else undo();
    return;
  }
  if (mod && key === 'y' && !typing()) {
    e.preventDefault();
    redo();
    return;
  }
  if (mod || typing()) return;
  if (e.code === 'Space') {
    spaceDown = true;
    e.preventDefault();
    return;
  }
  if (key === 'delete' || key === 'backspace') {
    deleteSelected();
    return;
  }
  const t = TOOLS.find((x) => x.key === key);
  if (t) setTool(t.id);
});
window.addEventListener('keyup', (e) => {
  if (e.code === 'Space') spaceDown = false;
});
window.addEventListener('blur', () => {
  spaceDown = false;
  endDrag();
});
window.addEventListener('resize', resizeCanvas);

// ------------------------------------------------------------------- boot
function loop(): void {
  resizeCanvas();
  // Animated tiles need a steady repaint; twice a second is enough.
  if (dirty || Math.floor(performance.now() / 500) !== lastTick) {
    lastTick = Math.floor(performance.now() / 500);
    dirty = false;
    draw();
  }
  requestAnimationFrame(loop);
}
let lastTick = 0;

async function boot(): Promise<void> {
  buildStaticUi();
  try {
    const shipped = await loadShippedWorld();
    shippedSources = shipped.sources;
    startMap = shipped.manifest.startMap;
    startSpawn = shipped.manifest.startSpawn;
    for (const [id, m] of shipped.maps) docs.set(id, { map: m, history: new History() });
    for (const p of shipped.problems) console.warn(p);
  } catch (e) {
    console.warn('Published maps could not be loaded:', e);
  }
  // Working copies saved in this browser override the published maps.
  const copy = loadJson<WorkingCopy>(KEY_EDITOR_MAPS);
  let restored = 0;
  if (copy && typeof copy.maps === 'object' && copy.maps !== null) {
    for (const [id, text] of Object.entries(copy.maps)) {
      const parsed = parseMap(text);
      if (parsed.map && parsed.map.id === id) {
        if (shippedSources.get(id) !== text) restored++;
        docs.set(id, { map: parsed.map, history: new History() });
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
    docs.set(m.id, { map: m, history: new History() });
  }
  resizeCanvas();
  switchMap(docs.has(startMap) ? startMap : [...docs.keys()][0]!);
  setStatus(
    restored > 0
      ? `Restored ${restored} map(s) with unsaved browser edits. Use Revert to go back to the published version.`
      : 'Ready. Edits are kept in this browser; use Export to save map files.',
  );
  requestAnimationFrame(loop);
}

// Handle for automated smoke tests and console debugging.
Object.assign(window, { __editor: { docs, map, serializeMap, view, get startMap() { return startMap; } } });

void boot();
