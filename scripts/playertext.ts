// Every text a player (or somebody at the editor) can see, as a list: what kind of text, where it is written, who says it.
// Read from the shipped files, never from a copy, so that a new text is in it by itself. Used by scripts/dumptext.ts (the
// reading copies) and by tests/american, tests/banned_words and tests/no_solution. The maps are the built ones.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export type Kind =
  | 'say' | 'choice' | 'letter' | 'caption' // scenes and talk
  | 'thing' | 'npc' | 'door' // what the maps say when touched
  | 'person' | 'place' | 'room' // names
  | 'item' | 'ring' | 'spell' | 'fish' | 'shop' | 'enemy' | 'keepsake'
  | 'quest' | 'hint' | 'ending' | 'ui' | 'debug' | 'editor' | 'page' | 'readme';

export interface Line {
  kind: Kind;
  /** The file to change (for generated files: the file they are made from). */
  file: string;
  /** Where in it. */
  key: string;
  text: string;
  speaker?: string;
}

type Row = Record<string, unknown>;
const str = (v: unknown): string => (typeof v === 'string' ? v : '');

/** The town of an indoor map, by the first letters of its name. */
const TOWN: Readonly<Record<string, string>> = { wb: 'willowbrook', lh: 'leafhollow', sw: 'stillwater', sh: 'stonehaven', fw: 'frostwick', su: 'sunwell', rb: 'reedbank', em: 'emberstead' };

/** Every string literal of a TypeScript source with its line number; comments and regular expressions are skipped. */
export function literals(src: string): { line: number; text: string; code: string }[] {
  const found: { line: number; text: string; code: string }[] = [];
  const lines = src.split('\n');
  let i = 0;
  let ln = 1;
  const n = src.length;
  while (i < n) {
    const c = src[i]!;
    if (c === '\n') { ln++; i++; continue; }
    if (c === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '/' && src[i + 1] === '*') { while (i < n && !(src[i] === '*' && src[i + 1] === '/')) { if (src[i] === '\n') ln++; i++; } i += 2; continue; }
    if (c === '/') {
      // A regular expression (after an operator or opening bracket), not a division: skip it whole.
      let k = i - 1;
      while (k >= 0 && (src[k] === ' ' || src[k] === '\t')) k--;
      if (k < 0 || '(,=:[!&|?{};\n'.includes(src[k]!)) {
        let j = i + 1;
        let cls = false;
        while (j < n && src[j] !== '\n' && (cls || src[j] !== '/')) { if (src[j] === '\\') j++; else if (src[j] === '[') cls = true; else if (src[j] === ']') cls = false; j++; }
        if (src[j] === '/') { i = j + 1; continue; }
      }
      i++;
      continue;
    }
    if (c === "'" || c === '"' || c === '`') {
      const start = ln;
      let text = '';
      i++;
      while (i < n && src[i] !== c) {
        if (src[i] === '\\') {
          const e = src[i + 1]!;
          text += e === 'n' ? '\n' : e;
          i += 2;
          continue;
        }
        if (c === '`' && src[i] === '$' && src[i + 1] === '{') {
          let depth = 1;
          i += 2;
          const from = i;
          while (i < n && depth > 0) { if (src[i] === '{') depth++; else if (src[i] === '}') depth--; if (src[i] === '\n') ln++; i++; }
          // (What the code between the braces puts in may be wording as well.)
          for (const l of literals(src.slice(from, i - 1))) found.push({ line: ln, text: l.text, code: (lines[start - 1] ?? '').trim() });
          text += '{..}';
          continue;
        }
        if (src[i] === '\n') ln++;
        text += src[i];
        i++;
      }
      i++;
      found.push({ line: start, text, code: (lines[start - 1] ?? '').trim() });
      continue;
    }
    i++;
  }
  return found;
}

/** True when a literal reads like wording and not like an id, a color, a path, a condition or a row of a picture. */
export function looksLikeText(text: string, code: string): boolean {
  const t = text.trim();
  if (t.length < 2) return false;
  if (/^(import|export \* from|export \{)/.test(code) || /console\.|new Error\(|defineSprite\(/.test(code)) return false;
  if (/^[#./@]/.test(t) || (/^\d/.test(t) && !/[a-z]{3}/.test(t))) return false;
  if (/^(bold |italic )?\d+px /.test(t) || /^rgba?\(/.test(t)) return false;
  if (/^[a-z0-9_.:<>=!|,-]+$/.test(t)) return false; // ids, flags, conditions
  if (/^[a-z][A-Za-z0-9]*$/.test(t)) return false; // names in code
  const words = /[A-Za-z]{2,}[.,!?:]? +[A-Za-z{/&]/.test(t) || /^[A-Z][a-z]+[.!?:]*$/.test(t) || /^[A-Z][A-Z +/-]{1,}[.!?:]*$/.test(t);
  return words && (/[A-Za-z]{2,}[.,!?:]? +(?:[A-Za-z/&] +){0,2}[A-Za-z{]{2,}/.test(t) || /^[A-Za-z]+[.!?:]*$/.test(t));
}

/** Code whose literals reach the screen. */
const CODE_DIRS = ['src/game', 'src/game/bosses'];
const CODE_FILES = ['hud.ts', 'touch.ts', 'touchLayout.ts', 'saves.ts', 'gamepad.ts', 'keyboard.ts', 'mapSource.ts', 'letter.ts', 'render.ts'].map((f) => `src/platform/${f}`);

/** A quoted text in code: 'x' or "x". */
const Q = String.raw`(?:'((?:\\.|[^'\\])*)'|"((?:\\.|[^"\\])*)")`;
const unquote = (t: string): string => t.replace(/\\n/g, '\n').replace(/\\(.)/g, '$1');

export function playerText(root: string): Line[] {
  const out: Line[] = [];
  const read = (path: string): string => readFileSync(resolve(root, path), 'utf8');
  const json = <T>(path: string): T => JSON.parse(read(path)) as T;
  const files = (folder: string, ext: string): string[] => readdirSync(resolve(root, folder)).filter((f) => f.endsWith(ext)).sort();
  const add = (kind: Kind, file: string, key: string, text: unknown, speaker?: string): void => {
    if (typeof text === 'string' && text.trim() !== '') out.push(speaker === undefined ? { kind, file, key, text } : { kind, file, key, text, speaker });
  };
  const rows = (path: string): [string, Row][] => Object.entries(json<Record<string, Row>>(path)).filter(([k]) => !k.startsWith('_'));

  // ---- tables
  for (const [folder, kind] of [['spells', 'spell'], ['items', 'item'], ['rings', 'ring'], ['shops', 'shop'], ['enemies', 'enemy']] as const) {
    for (const f of files(`src/content/${folder}`, '.json')) {
      const file = `src/content/${folder}/${f}`;
      for (const [id, r] of rows(file)) {
        add(kind, file, `${id}.name`, r.name);
        add(kind, file, `${id}.desc`, r.desc);
        add('letter', file, `${id}.letter`, r.letter);
      }
    }
  }
  for (const d of json<{ dungeons: Row[] }>('src/content/dungeons.json').dungeons) add('place', 'src/content/dungeons.json', str(d.id), d.name);
  for (const f of files('src/content/fish', '.json')) for (const [table, list] of Object.entries(json<Record<string, unknown>>(`src/content/fish/${f}`))) if (Array.isArray(list)) for (const fish of list as Row[]) add('fish', `src/content/fish/${f}`, table, fish.name);
  for (const [id, k] of Object.entries(json<{ keepsakes: Record<string, Row> }>('src/content/keepsakes.json').keepsakes)) {
    add('keepsake', 'src/content/keepsakes.json', `${id}.name`, k.name);
    add('keepsake', 'src/content/keepsakes.json', `${id}.text`, k.text);
  }
  for (const [id, r] of Object.entries(json<{ regions: Record<string, Row> }>('src/content/regions.json').regions)) {
    add('place', 'src/content/regions.json', id, r.name);
    add('place', 'src/content/regions.json', `${id}.east`, (r.east as Row | undefined)?.name);
  }
  for (const f of files('src/content/hints', '.json')) for (const [map, list] of rows(`src/content/hints/${f}`)) for (const [room, pair] of Object.entries(list)) (pair as string[]).forEach((t, i) => add('hint', `src/content/hints/${f}`, `${map}/${room}.${i === 0 ? 'nudge' : 'answer'}`, t));
  for (const f of files('src/content/text', '.json')) for (const [id, t] of rows(`src/content/text/${f}`)) add('ending', `src/content/text/${f}`, id, t as unknown);
  // (Made by content-src/towns/gen.ts, so the town's own file is the one to change.)
  const town = (id: string): string => `content-src/towns/people/${id}.ts`;
  for (const f of files('src/content/quests', '.json')) for (const [id, q] of rows(`src/content/quests/${f}`)) {
    const file = town(TOWN[id.slice(2, 4)] ?? 'willowbrook');
    add('quest', file, `${id}.name`, q.name);
    for (const [stage, t] of Object.entries((q.stages as Record<string, string> | undefined) ?? {})) add('quest', file, `${id}.${stage}`, t);
  }

  // ---- scripts
  for (const f of files('src/content/scripts', '.json')) {
    const made = /^(?:town|quest)_(\w+)\.json$/.exec(f);
    const file = made ? town(made[1]!) : `src/content/scripts/${f}`;
    for (const [id, steps] of rows(`src/content/scripts/${f}`)) (steps as unknown as unknown[][]).forEach((s, i) => {
      const key = `${id}#${i}`;
      if (s[0] === 'say') add('say', file, key, s[2], str(s[1]));
      else if (s[0] === 'letter') add('letter', file, key, s[1]);
      else if (s[0] === 'caption') add('caption', file, key, s[1]);
      else if (s[0] === 'choice') {
        add('say', file, key, s[1], '');
        for (const o of (s[2] as string[][] | undefined) ?? []) add('choice', file, key, o[0]);
      }
    });
  }

  // ---- what is said inside filmed scenes
  for (const f of files('src/content/scenes', '.ts')) {
    const src = read(`src/content/scenes/${f}`);
    const at = (i: number): string => `L${src.slice(0, i).split('\n').length}`;
    for (const m of src.matchAll(new RegExp(String.raw`'say',\s*${Q},\s*${Q}`, 'g'))) add('say', `src/content/scenes/${f}`, at(m.index), unquote(m[3] ?? m[4] ?? ''), unquote(m[1] ?? m[2] ?? ''));
    for (const m of src.matchAll(new RegExp(String.raw`'(?:caption|words)',\s*${Q}`, 'g'))) add('caption', `src/content/scenes/${f}`, at(m.index), unquote(m[1] ?? m[2] ?? '').replace(/\|/g, ' '));
  }

  // ---- maps
  for (const id of json<{ maps: string[] }>('public/maps/index.json').maps) {
    const m = json<{ name: string; entities: { id: string; type: string; props: Row }[] }>(`public/maps/${id}.json`);
    const inside = TOWN[id.split('_')[0]!];
    const map = id === 'overworld' ? 'content-src/world' : /^d0\d/.test(id) ? `content-src/maps/${id.slice(0, 3)}.ts` : id.startsWith('cave') ? 'content-src/maps/caves.ts' : id.startsWith('veil') ? 'content-src/maps/veil.ts' : 'content-src/maps/interiors.ts';
    const people = id === 'overworld' ? 'content-src/overworld/towns.ts' : inside ? town(inside) : map;
    add('place', map, `${id}.name`, m.name);
    for (const e of m.entities) {
      const key = `${id}/${e.id}`;
      const p = e.props;
      if (e.type === 'npc') {
        add('person', people, key, p.name);
        add('npc', people, key, p.text, str(p.name));
      } else if (e.type === 'room') add('room', map, key, p.name);
      else if (e.type === 'poi' || e.type === 'waystone') add('place', map, key, p.name);
      else {
        for (const k of ['text', 'message', 'lockedText']) add(e.type === 'door' || e.type === 'transition' ? 'door' : 'thing', map, key, p[k]);
        add('place', map, key, p.name);
      }
    }
  }

  // ---- code
  for (const file of [...CODE_DIRS.flatMap((d) => files(d, '.ts').map((f) => `${d}/${f}`)), ...CODE_FILES]) {
    if (!existsSync(resolve(root, file))) continue;
    const src = read(file);
    // The test menu is for testers only.
    const a = file === 'src/game/ui.ts' ? src.slice(0, src.indexOf("case 'debug': {")).split('\n').length : Infinity;
    const b = file === 'src/game/ui.ts' ? src.slice(0, src.indexOf("case 'gameover':")).split('\n').length : 0;
    for (const l of literals(src)) {
      if (!looksLikeText(l.text, l.code)) continue;
      const said = /^(Oswin|Vaelkor): (.+)$/s.exec(l.text);
      const by = new RegExp(String.raw`\bsay\(${Q}, ${Q}`).exec(l.code);
      if (by && unquote(by[3] ?? by[4] ?? '') === l.text && (by[1] ?? by[2] ?? '') !== '') add('say', file, `L${l.line}`, l.text, by[1] ?? by[2]);
      else if (said) add('say', file, `L${l.line}`, said[2], said[1]);
      else add(file === 'src/game/debug.ts' || (l.line > a && l.line < b) ? 'debug' : 'ui', file, `L${l.line}`, l.text);
    }
  }

  // ---- editor, pages, README
  for (const file of [...files('src/editor', '.ts').map((f) => `src/editor/${f}`), 'src/core/entityTypes.ts']) for (const l of literals(read(file))) if (looksLikeText(l.text, l.code)) add('editor', file, `L${l.line}`, l.text);
  for (const file of ['index.html', 'editor.html']) {
    const html = read(file).replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style)[\s\S]*?<\/\1>/g, '');
    for (const m of html.matchAll(/>([^<>]*[A-Za-z]{2}[^<>]*)</g)) add('page', file, 'text', m[1]!.trim().replace(/\s+/g, ' '));
    for (const m of html.matchAll(/(title|alt|aria-label|placeholder|content)="([^"]*[A-Za-z]{2} [^"]*)"/g)) add('page', file, m[1]!, m[2]);
  }
  for (const [k, v] of Object.entries(json<Row>('public/manifest.webmanifest'))) if (['name', 'short_name', 'description'].includes(k)) add('page', 'public/manifest.webmanifest', k, v);
  add('page', 'package.json', 'description', json<Row>('package.json').description);
  read('README.md').split('\n').forEach((t, i) => add('readme', 'README.md', `L${i + 1}`, t));
  return out;
}
