// Text dump. Run with: npx tsx scripts/dumptext.ts > textdump.txt
//
// Prints every player-visible string of the game, grouped by source file and
// key, so a reviewer can read the whole game's wording top to bottom:
//   1. content tables (src/content): dungeons, spells, items, rings, fish,
//      shops, enemies, quests, ending texts and credits
//   2. scripts (src/content/scripts): every say / choice line with its
//      speaker, plus one-line notes for the steps that change facts
//      (give, take, quest, shop, decide) so wording can be checked against them
//   3. maps (public/maps): map names, signs and things, NPC names and one-line texts,
//      locked-door and locked-way texts, waystone and marker names
//   4. and on: hints, keepsakes, letters, regions, speech in filmed scenes and
//      fights, interface, test menu, editor, page titles, README
//      (found by scripts/playertext.ts, which the wording tests use as well)
//
// Nothing here is typed by hand: it reads the shipped data. The maps are the
// GENERATED ones, so run "npm run build:maps" first if content-src changed.
//
// For somebody who is to say whether a line sounds like a person, and who must
// not know whose it is:
//   npx tsx scripts/dumptext.ts bare <folder>
// writes bare.txt (all speech, one line each, shuffled, a number and the words
// and nothing else), bare_other.txt (things, notes, keepsakes, the log, the
// same way) and bare_key.tsv (number, speaker, file, place, words). A line
// keeps its number until its words change.

import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { playerText, type Kind, type Line } from './playertext';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path: string): string => readFileSync(resolve(root, path), 'utf8');
const readJson = <T>(path: string): T => JSON.parse(read(path)) as T;
const jsonFiles = (folder: string): string[] => readdirSync(resolve(root, folder)).filter((f) => f.endsWith('.json')).sort();

if (process.argv[2] === 'bare') {
  bare(resolve(process.argv[3] ?? '.'));
  process.exit(0);
}

/** Lines without names, in an order that says nothing. */
function bare(folder: string): void {
  const SPOKEN: readonly Kind[] = ['say', 'choice', 'npc'];
  const OTHER: readonly Kind[] = ['thing', 'letter', 'caption', 'door', 'keepsake', 'item', 'ring', 'spell', 'quest', 'ending'];
  const used = new Set<string>();
  const list = playerText(root).filter((l) => [...SPOKEN, ...OTHER].includes(l.kind) && !l.key.endsWith('.name')).map((l) => {
    // (The number comes from the place without its step, so that a new line above does not renumber the scene.)
    let id = '';
    for (let n = 0; id === '' || used.has(id); n++) id = createHash('sha1').update(`${l.key.replace(/#\d+$|^L\d+$/, '')}|${l.text}|${n}`).digest('hex').slice(0, 5);
    used.add(id);
    // Unspoken lines of a talk (things, narration) go with the things.
    return { id, spoken: SPOKEN.includes(l.kind) && (l.kind !== 'say' || (l.speaker ?? '') !== ''), l };
  }).sort((a, b) => (a.id < b.id ? -1 : 1));
  const words = (l: Line): string => l.text.replace(/\n/g, ' / ');
  mkdirSync(folder, { recursive: true });
  writeFileSync(resolve(folder, 'bare.txt'), list.filter((x) => x.spoken).map((x) => `${x.id} ${words(x.l)}\n`).join(''));
  writeFileSync(resolve(folder, 'bare_other.txt'), list.filter((x) => !x.spoken).map((x) => `${x.id} ${words(x.l)}\n`).join(''));
  writeFileSync(resolve(folder, 'bare_key.tsv'), list.map((x) => `${[x.id, x.l.speaker || x.l.kind, x.l.file, x.l.key, words(x.l)].join('\t')}\n`).join(''));
  process.stdout.write(`${list.filter((x) => x.spoken).length} spoken lines, ${list.filter((x) => !x.spoken).length} others, in ${folder}\n`);
}

const out: string[] = [];
let count = 0;
const head = (title: string): void => { out.push('', '='.repeat(78), title, '='.repeat(78)); };
const sub = (title: string): void => { out.push('', `--- ${title}`); };
/** One player-visible string. */
const line = (key: string, text: string): void => { count++; out.push(`${key}: ${text.replace(/\n/g, ' / ')}`); };
const note = (text: string): void => { out.push(`    [${text}]`); };
const str = (v: unknown): string => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '');

type Row = Record<string, unknown>;
/** Rows of one content file, without the "_comment" keys. */
function rows(path: string): [string, unknown][] {
  return Object.entries(readJson<Row>(path)).filter(([k]) => !k.startsWith('_'));
}

// ------------------------------------------------------------ 1. tables
head('1. CONTENT TABLES (src/content)');

sub('src/content/dungeons.json');
for (const d of readJson<{ dungeons: Row[] }>('src/content/dungeons.json').dungeons) line(`${str(d.id)}.name`, `${str(d.name)}   (pair ${str(d.tier)}, spell ${str(d.spell)})`);

for (const f of jsonFiles('src/content/spells')) {
  sub(`src/content/spells/${f}`);
  for (const [id, v] of rows(`src/content/spells/${f}`)) { const r = v as Row; line(`${id}.name`, str(r.name)); line(`${id}.desc`, str(r.desc)); }
}
for (const f of jsonFiles('src/content/items')) {
  sub(`src/content/items/${f}`);
  for (const [id, v] of rows(`src/content/items/${f}`)) {
    const r = v as Row;
    line(`${id}.name`, str(r.name) + (r.price !== undefined ? `   (price ${str(r.price)})` : ''));
    line(`${id}.desc`, str(r.desc));
  }
}
for (const f of jsonFiles('src/content/rings')) {
  sub(`src/content/rings/${f}`);
  for (const [id, v] of rows(`src/content/rings/${f}`)) {
    const r = v as Row;
    line(`${id}.name`, `${str(r.name)}   (effect ${str(r.effect)} ${str(r.value)})`);
    line(`${id}.desc`, str(r.desc));
  }
}
for (const f of jsonFiles('src/content/fish')) {
  sub(`src/content/fish/${f}`);
  for (const [table, list] of rows(`src/content/fish/${f}`)) for (const fish of list as Row[]) line(`${table}.fish`, `${str(fish.name)}   (${str(fish.crowns)} crowns)`);
}
for (const f of jsonFiles('src/content/shops')) {
  sub(`src/content/shops/${f}`);
  for (const [id, v] of rows(`src/content/shops/${f}`)) {
    const r = v as Row;
    line(`${id}.name`, str(r.name));
    note(`stock: ${((r.stock as Row[]) ?? []).map((s) => `${str(s.item)} ${str(s.price)}c${s.once === true ? ' once' : ''}`).join(', ')}`);
  }
}
for (const f of jsonFiles('src/content/enemies')) {
  sub(`src/content/enemies/${f}`);
  for (const [id, v] of rows(`src/content/enemies/${f}`)) line(`${id}.name`, str((v as Row).name));
}
for (const f of jsonFiles('src/content/quests')) {
  sub(`src/content/quests/${f}   (generated by content-src/towns/gen.ts: edit content-src/towns/people/<town>.ts)`);
  for (const [id, v] of rows(`src/content/quests/${f}`)) {
    const r = v as Row;
    line(`${id}.name`, `${str(r.name)}   (giver: ${str(r.giver)})`);
    for (const [stage, text] of Object.entries((r.stages as Record<string, string>) ?? {})) line(`${id}.${stage}`, text);
  }
}
for (const f of jsonFiles('src/content/text')) {
  sub(`src/content/text/${f}`);
  for (const [id, v] of rows(`src/content/text/${f}`)) {
    out.push(`${id}:`);
    for (const l of str(v).split('\n')) { if (l.trim() !== '') count++; out.push(`    ${l}`); }
  }
}

// ------------------------------------------------------------ 2. scripts
head('2. SCRIPTS (src/content/scripts)   say = SPEAKER: text, choice = ? prompt + options');
const GENERATED = /^(town_|quest_)/;
for (const f of jsonFiles('src/content/scripts')) {
  sub(`src/content/scripts/${f}${GENERATED.test(f) ? '   (generated by content-src/towns/gen.ts: edit content-src/towns/people/<town>.ts)' : ''}`);
  for (const [id, v] of rows(`src/content/scripts/${f}`)) {
    out.push('', `[script ${id}]`);
    (v as unknown[][]).forEach((step, i) => {
      const op = str(step[0]);
      if (op === 'say') line(`  ${i} ${str(step[1]) === '' ? '(narration)' : str(step[1])}`, str(step[2]));
      else if (op === 'choice') {
        line(`  ${i} ? `, str(step[1]));
        for (const opt of (step[2] as string[][]) ?? []) line(`      option -> ${str(opt[1])}`, str(opt[0]));
      } else if (op === 'label') out.push(`  ${i} (label ${str(step[1])})`);
      else if (op === 'if') out.push(`  ${i} (if ${str(step[1])} -> ${str(step[2])})`);
      else if (op === 'goto' || op === 'end') out.push(`  ${i} (${step.map(str).join(' ')})`);
      else if (op === 'letter') line(`  ${i} (letter)`, str(step[1]));
      else if (['give', 'take', 'quest', 'shop', 'decide', 'credits', 'bell', 'run', 'set', 'heal', 'tp'].includes(op)) note(step.map(str).join(' '));
    });
  }
}

// ------------------------------------------------------------ 3. maps
head('3. MAPS (public/maps, generated from content-src/maps and content-src/towns: edit the source)');
interface Ent { id: string; type: string; x: number; y: number; props: Row }
interface MapFile { id: string; name: string; properties: Row; entities: Ent[] }
const mapIds = readJson<{ maps: string[] }>('public/maps/index.json').maps;
for (const id of mapIds) {
  const m = readJson<MapFile>(`public/maps/${id}.json`);
  sub(`public/maps/${id}.json`);
  line('map.name', m.name);
  // Entity positions are in tiles; on the overworld the atlas cell (A1..X24, 10 x 9 tiles) is added so directions can be checked.
  const cellOf = (e: Ent): string => (id === 'overworld' ? ` ${String.fromCharCode(65 + Math.floor(e.x / 10))}${Math.floor(e.y / 9) + 1}` : '');
  const at = (e: Ent): string => `${e.id} @${Math.floor(e.x)},${Math.floor(e.y)}${cellOf(e)}`;
  const extra = (e: Ent): string => [e.props.cond ? `cond ${str(e.props.cond)}` : '', e.props.hidden === true ? 'hidden' : ''].filter((x) => x !== '').join(', ');
  for (const e of m.entities) {
    const x = extra(e) === '' ? '' : `   (${extra(e)})`;
    if (e.type === 'sign') line(`sign ${at(e)}`, str(e.props.text) + x);
    else if (e.type === 'npc') {
      if (str(e.props.name) !== '') line(`npc ${at(e)} name`, str(e.props.name) + x);
      if (str(e.props.text) !== '') line(`npc ${at(e)} text`, str(e.props.text));
      if (str(e.props.script) !== '') note(`script ${str(e.props.script)}`);
    } else if (e.type === 'door' && str(e.props.text) !== '') line(`door ${at(e)} locked`, str(e.props.text));
    else if (e.type === 'transition' && id === 'overworld' && str(e.props.lockedText) === '') note(`door ${at(e)} -> ${str(e.props.targetMap)}${x}`);
    else if (e.type === 'transition' && str(e.props.lockedText) !== '') line(`way ${at(e)} locked`, `${str(e.props.lockedText)}   (opens when ${str(e.props.cond)})`);
    else if (e.type === 'waystone') line(`waystone ${at(e)}`, str(e.props.name));
    else if (e.type === 'poi') line(`marker ${at(e)}`, `${str(e.props.name)}   (${str(e.props.icon)})`);
    else if (e.type === 'room' && str(e.props.name) !== '') line(`room ${at(e)}`, str(e.props.name));
    else if (str(e.props.text) !== '') line(`${e.type} ${at(e)}`, str(e.props.text) + x);
  }
}

// ------------------------------------------------------------ 4. everything else, from scripts/playertext.ts
const ALL = playerText(root);
/** All texts of some kinds, under the file they are written in. */
function rest(title: string, kinds: readonly Kind[], only: (l: Line) => boolean = () => true): void {
  head(title);
  let file = '';
  for (const l of ALL.filter((x) => kinds.includes(x.kind) && only(x))) {
    if (l.file !== file) { file = l.file; sub(file); }
    line(`  ${l.key}${l.speaker ? ` ${l.speaker}` : ''}`, l.text);
  }
}
rest('4. HINTS (only for who asks): a nudge, then the answer', ['hint']);
rest('5. KEEPSAKES AND LETTERS', ['keepsake', 'letter'], (l) => l.kind === 'keepsake' || !l.key.includes('#'));
rest('6. REGIONS', ['place'], (l) => l.file.endsWith('regions.json'));
rest('7. SPEECH AND CAPTIONS IN FILMED SCENES AND IN FIGHTS', ['say', 'caption'], (l) => l.file.endsWith('.ts') && l.file.startsWith('src/'));
rest('8. INTERFACE (found by a scan of the code, {..} is filled in by the game; it also catches a few texts nobody sees)', ['ui']);
rest('9. TEST MENU', ['debug']);
rest('10. EDITOR', ['editor']);
rest('11. PAGE TITLES, WEB MANIFEST, PACKAGE', ['page']);
rest('12. README', ['readme']);

out.push('', `Total: ${count} strings.`);
process.stdout.write(out.join('\n').replace(/^\n/, '') + '\n');
