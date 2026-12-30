// Reading copy of the whole game, in the order a normal player meets its text.
// Run with: npx tsx scripts/playorder.ts <outDir>
//
// Writes six plain play scripts (speakers, stage directions, signs, items when
// they are first found, the quest log whenever it changes). Nothing is typed by
// hand except the route and the words for what can be SEEN: every line of text
// comes out of the real game. The script walks a real Game through the story,
// touches the people and things on the way, and plays the scenes they start
// step by step, so conditions, orders and variants are the game's own.
//
// It ends with a list (on the terminal) of spoken lines and signs that this
// route did not meet: other orders, late visits, the second ending.
//
// The maps are the generated ones: run "npm run build:maps" first.

import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import type { GameMap, MapEntity } from '../src/core/mapFormat';
import type { Game } from '../src/game/game';
import type { Actor, ScriptStep } from '../src/game/types';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = process.argv[2];
if (!outDir) {
  console.error('Usage: npx tsx scripts/playorder.ts <outDir>');
  process.exit(1);
}

// The game loads its content the way vite does, so vite loads it here as well.
const vite = await createServer({ root, configFile: false, logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true } });
const load = <T>(path: string): Promise<T> => vite.ssrLoadModule(path) as Promise<T>;
const { parseMap } = await load<typeof import('../src/core/mapFormat')>('/src/core/mapFormat.ts');
const { Game: GameClass } = await load<typeof import('../src/game/game')>('/src/game/game.ts');
const { BEHAVIORS } = await load<typeof import('../src/game/behaviors')>('/src/game/behaviors.ts');
const { BOSSES } = await load<typeof import('../src/game/bossapi')>('/src/game/bossapi.ts');
await load('/src/game/bosses/index.ts');
const { BARKS } = await load<typeof import('../src/game/bosses/vaelkor')>('/src/game/bosses/vaelkor.ts');
const { ITEMS, QUESTS, RINGS, SCRIPTS, SHOPS, SPELLS, TEXT } = await load<typeof import('../src/game/data')>('/src/game/data.ts');
const { pendingScenes, playPending } = await load<typeof import('../src/game/beats')>('/src/game/beats.ts');
const { BEFORE_STONE } = await load<typeof import('../src/game/bossend')>('/src/game/bossend.ts');
const { SCENES } = await load<typeof import('../src/game/cinema/scenes')>('/src/game/cinema/scenes.ts');
const { letterIn } = await load<typeof import('../src/game/ui')>('/src/game/ui.ts');
const { mainGoal } = await load<typeof import('../src/game/goals')>('/src/game/goals.ts');
const { openingStep } = await load<typeof import('../src/game/opening')>('/src/game/opening.ts');
const { keyName, WORDS } = await load<typeof import('../src/game/tips')>('/src/game/tips.ts');

const HERO = 'Finn';
const DOG = 'Biscuit';

const maps = new Map<string, GameMap>();
for (const f of readdirSync(resolve(root, 'public/maps')).filter((n) => n.endsWith('.json') && n !== 'index.json')) {
  const { map } = parseMap(readFileSync(resolve(root, 'public/maps', f), 'utf8'));
  if (!map) throw new Error(`${f} cannot be read`);
  maps.set(map.id, map);
}
const world = maps.get('overworld')!;
const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const place = (id: string): MapEntity => {
  const e = world.entities.find((o) => o.id === id);
  if (!e) throw new Error(`no "${id}" on the world map`);
  return e;
};

// ---------------------------------------------------------------- the page
let page: string[] = [];
const parts: { name: string; text: string }[] = [];
/** Raw texts met so far, to report what was not. */
const met = new Set<string>();
/** Consecutive stage directions, printed as one. */
let stage: string[] = [];
const flushStage = (): void => {
  if (stage.length > 0) page.push(`(${stage.join(' ')})`, '');
  stage = [];
};
const see = (text: string): void => {
  if (text !== '' && !stage.includes(text)) stage.push(text);
};
const put = (text: string): void => {
  flushStage();
  page.push(text, '');
};
const heading = (text: string): void => put(`\n${text.toUpperCase()}\n${'-'.repeat(text.length)}`);
const screen = (text: string): void => put(`[On screen: ${text}]`);
const fill = (t: string): string => t.replace(/\{hero\}/g, HERO).replace(/\{dog\}/g, DOG);
function part(name: string, title: string): void {
  endPart();
  parts.push({ name, text: '' });
  page = [title.toUpperCase(), '='.repeat(title.length), ''];
}
function endPart(): void {
  flushStage();
  if (parts.length > 0) parts[parts.length - 1]!.text = `${page.join('\n').replace(/\n{3,}/g, '\n\n\n').trim()}\n`;
}

// ---------------------------------------------------------------- the game
const g: Game = new GameClass(maps, { startMap: 'overworld', startSpawn: 'start' });
/** Scenes the game asked for: played here, line by line, and never by the engine. */
let queue: ScriptStep[][] = [];
g.run = (s: string | ScriptStep[]): void => {
  const steps = typeof s === 'string' ? SCRIPTS[s] : s;
  if (!steps) throw new Error(`no script "${String(s)}"`);
  queue.push(steps);
};

/** What people on the stage are called when somebody describes the picture. */
const LOOKS: Record<string, string> = {
  oswin: 'the old man', vaelkor: 'a tall man with a crown', aetherian: 'a pale figure in golden robes', veilfolk: 'a figure with purple skin', veil_child: 'a purple-skinned child',
};
let cast = new Map<string, string>();
const CAST: Record<string, string> = { stranger: 'the stranger', old_man: 'the old man', nell: 'Nell', vaelkor_yield: 'Vaelkor', oswin: 'Oswin' };
const who = (id: unknown): string => {
  const k = String(id);
  if (k === 'player') return HERO;
  if (k === 'dog') return DOG;
  return cast.get(k) ?? CAST[k] ?? 'somebody';
};
const cap = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);
const POSES: Record<string, string> = {
  away: '{} turns his head away.', back: '{} backs off, hands up.', bark: '{} barks.', fallen: '{} lies on his back.', growl: '{} growls, his hackles up.',
look: '{} looks at his own hand.', paw: '{} holds up a paw.', paws: '{} looks at his paws.',
  raise: '{} raises the wand.', reach: '{} props himself up and holds out the wand.', run: '{} comes running, wand raised.', sniff: '{} sniffs.',
  still: '{} lies still on his side.', strike: 'Purple light shoots from his hand.', tumble: '{} tries to stand and falls over his own legs.',
};
const PROPS: Record<string, string> = { fish: `${HERO} holds up a fish.`, wand: `${HERO} holds up the wand.`, soul: 'A blue light rises and hangs in the air.' };
/** Marks people walk to, in words. */
const MARKS: Record<string, string> = {
  to_veil: 'to the purple light', player: `up to ${HERO}`, dog: `up to ${DOG}`, beside: `up to ${HERO}`, old_man: 'up to the old man', opening_road: 'away up the road',
  vaelkor: 'up to Vaelkor', vaelkor_yield: 'up to Vaelkor',
};
const VIEWS: Record<string, string> = {
  'veil:8': 'The view moves over a few houses and a small field on a broken island.', 'veil:20': 'The view moves north to a dark castle.',
  '@to_veil': 'The view moves along the shore.', '@relic': 'The view moves to a stone lying on the floor.',
};

const mark = (at: unknown): string => MARKS[str(at).replace(/^@/, '').split(':')[0]!] ?? '';
/** Where the figures of a memory stand, in tiles from the hero. */
const spots = new Map<string, number>();
function walk(id: unknown, to: unknown, speed: unknown): void {
  const m = str(to);
  if (id === 'player' && m === '@player:0:2') return see(`${HERO} walks away.`);
  // (Placed before the picture fades in, or steps of a tile or two on the spot.)
  if (Number(speed) > 500 || (id === 'player' && m.startsWith('@player')) || (id === 'dog' && m.startsWith('@dog'))) return;
  if (id === 'dog' && m.startsWith('@player')) return see(`${DOG} runs around ${HERO}.`);
  if (id === 'player' && m === '@opening_road') return;
  if (/^mem_/.test(String(id))) {
    // Memories act beside the hero: nearer to him, or away.
    const x = Number(m.split(':')[1] ?? 0);
    const was = spots.get(String(id)) ?? 0;
    spots.set(String(id), x);
    return see(`${cap(who(id))} ${Number(speed) > 80 ? 'runs' : 'walks'} ${Math.abs(x) > Math.abs(was) ? 'away' : Math.abs(x) < Math.abs(was) ? 'closer' : 'across'}.`);
  }
  if (id === 'nell' || mark(to) === '') return;
  if (id === 'old_man' && m.startsWith('@opening_road')) return see('The old man walks away north.');
  if (id === 'stranger' && m.startsWith('@intro_fish')) return see("The stranger walks to the water's edge.");
  if (id === 'stranger') return;
  if (id === 'oswin') return see(m === '@intro_fish:1:1' ? 'He is thrown back.' : m === '@intro_fish:2:1' ? `He puts himself between ${HERO} and the stranger.` : '');
  see(`${cap(who(id))} ${id === 'dog' ? 'runs' : 'walks'} ${mark(to)}.`);
}

const seenItems = new Set<string>();
/** The announcement of a find. The same one again is only mentioned. */
function announceText(text: string): void {
  met.add(text);
  // (Words on a wall that a scene shows once more.)
  if ([...signsRead].some((k) => k.endsWith(`|${text}`))) return;
  const kind = g.lastGrant && g.lastGrant.text === text ? g.lastGrant.spec : '';
  // (Finds are described once. Plain messages and new spells are always written down.)
  if (seenItems.has(text) && kind !== '' && !kind.startsWith('spell')) {
    if (kind.startsWith('crowns')) return;
    const what: Record<string, string> = { key: 'a small key', bosskey: 'the gateway key', compass: 'a compass', fragment: 'a heart fragment' };
    see(`${HERO} finds ${what[kind.split(':')[0]!] ?? 'another one'}.`);
    return;
  }
  seenItems.add(text);
  const [k, id = ''] = kind.split(':');
  if (k === 'spell') {
    put(`[A card with a picture: ${SPELLS[id]?.name ?? id}] ${text}`);
    put(`[In the list of spells: ${SPELLS[id]?.name ?? id}. ${SPELLS[id]?.desc ?? ''}]`);
    const learned = g.save.progress.spells.length;
    if (learned === 1) prompt('cast');
    else if (learned === 2) prompt('wheel');
  } else put(kind !== '' ? `[A card with a picture] ${text}` : `[Message] ${text}`);
  const paper = k === 'item' ? letterIn(id) : '';
  if (paper !== '') put(`[In the list of items he can open it and read]\n${fill(paper)}`);
}

const shopsSeen = new Set<string>();
const itemName = (spec: string): [string, string] => {
  const [k, id = ''] = spec.split(':');
  if (k === 'ring') return [RINGS[id]!.name, RINGS[id]!.desc];
  if (k === 'item') return [ITEMS[id]!.name, ITEMS[id]!.desc];
  return ['Heart Fragment', ''];
};
const described = new Set<string>();
function shop(id: string): void {
  if (shopsSeen.has(id)) return;
  shopsSeen.add(id);
  const rows = SHOPS[id]!.stock.filter((s) => g.cond(s.cond)).map((s) => {
    const [name, desc] = itemName(s.item);
    const more = desc !== '' && !described.has(name) ? ` ${desc}` : '';
    described.add(name);
    return `  ${name}, ${s.price} crowns.${more}`;
  });
  put(`[Shop: ${SHOPS[id]!.name}]\n${rows.join('\n')}`);
}

/** Answers for the choices of a scene: option label -> yes. Anything else takes the first option. */
let answers: string[] = [];

/** Play a scene: what is said, what is seen, and everything it changes. */
function play(first: ScriptStep[]): void {
  const stack: { steps: ScriptStep[]; pc: number }[] = [{ steps: first, pc: 0 }];
  cast = new Map();
  let bought = false;
  const jump = (label: string): void => {
    const f = stack[stack.length - 1]!;
    const i = f.steps.findIndex((s) => s[0] === 'label' && s[1] === label);
    f.pc = i < 0 ? f.steps.length : i + 1;
  };
  for (let guard = 0; guard < 3000 && stack.length > 0; guard++) {
    const f = stack[stack.length - 1]!;
    const s = f.steps[f.pc++];
    if (!s) {
      stack.pop();
      continue;
    }
    const [op, a, b, c, d] = s as unknown[];
    switch (op) {
      case 'say': {
        met.add(str(b));
        const name = fill(str(a));
        if (name === '') announceText(fill(str(b)));
        else put(`${name.toUpperCase()}: ${fill(str(b))}`);
        break;
      }
      case 'choice': {
        const opts = b as [string, string][];
        const isShop = opts.some((o) => o[1] === 'buy');
        const f0 = f.pc - 1;
        if (isShop) {
          // First a look at the goods, then a talk.
          if (!shopsSeen.has(shopOf(f.steps))) put(`${str(c).toUpperCase()}: ${fill(str(a))}   [${opts.map((o) => o[0]).join(' / ')}]`);
          if (!bought) {
            bought = true;
            shop(shopOf(f.steps));
          }
          jump('talk');
          break;
        }
        met.add(str(a));
        const pick = opts.find((o) => answers.includes(o[1])) ?? opts[0]!;
        put(`[Choice: ${fill(str(a))}]\n${opts.map((o) => `  - ${o[0]}`).join('\n')}`);
        see(`${HERO} chooses: ${pick[0]}.`);
        jump(pick[1]);
        if (f.pc === f0) throw new Error('a choice led nowhere');
        break;
      }
      case 'goto': jump(str(a)); break;
      case 'if': if (g.cond(a)) jump(str(b)); break;
      case 'end': f.pc = f.steps.length; break;
      case 'set': g.setFlag(str(a)); break;
      case 'clear': g.setFlag(str(a), false); break;
      case 'give': {
        const text = g.grant(str(a), str(b), fill(str(c)));
        if (text) announceText(text);
        break;
      }
      case 'take':
        if (a === 'crowns') g.save.crowns = Math.max(0, g.save.crowns - Number(b));
        else g.save.items[str(a)] = Math.max(0, (g.save.items[str(a)] ?? 0) - (Number(b) || 1));
        break;
      case 'quest': {
        const id = str(a);
        const was = g.save.quests[id];
        g.save.quests[id] = str(b);
        if (was !== str(b)) {
          const q = QUESTS[id]!;
          met.add(q.stages[str(b)] ?? '');
          put(`[Notice: ${b === 'done' ? 'Quest complete' : was ? 'Quest updated' : 'New quest'}: ${q.name}]`);
          put(`[Quest log: ${q.name}] ${q.stages[str(b)] ?? ''}`);
        }
        break;
      }
      case 'run': stack.push({ steps: SCRIPTS[str(a)]!, pc: 0 }); break;
      case 'tp':
        g.enterMap(str(a), str(b));
        see(str(a) === 'veil' ? 'They are outside again, in front of the big light among the broken islands.' : 'They are back at the fishing spot by the lake.');
        break;
      case 'spawn': {
        const name = CAST[str(a)] ?? LOOKS[str(b)] ?? 'somebody';
        const again = f.steps.slice(0, f.pc - 1).some((o) => o[0] === 'spawn' && o[1] === a);
        if (a === 'stranger') see('A tall man with purple skin and a crown steps out of the light.');
        else if (a === 'oswin') { /* His pose says that he comes running. */ }
        else if (a === 'vaelkor_yield') { if (!again) see('Vaelkor sinks down.'); }
        else see(`In the light, ${LOOKS[str(b)] ?? 'a figure'} appears.`);
        spots.set(str(a), Number(str(c).split(':')[1] ?? 0));
        cast.set(str(a), CAST[str(a)] ? name : (LOOKS[str(b)] ?? 'the figure').replace(/^a /, 'the '));
        break;
      }
      case 'remove':
        if (/^mem_/.test(str(a))) see(`${cap(who(a))} fades.`);
        else if (a === 'stranger') see('He walks back into the purple light and is gone. It stays open.');
        else if (a === 'oswin') see('The old man is gone.');
        break;
      case 'pose':
        if (b === 'kneel') see(a === 'stranger' ? 'He kneels and puts his hand in the water.' : `${cap(who(a))} kneels.`);
        else if (typeof b === 'string' && POSES[b]) see(POSES[b]!.replace('{}', cap(who(a))));
        break;
      case 'face':
        if (a === 'stranger' && b !== 'right') {
          const knelt = f.steps.slice(0, f.pc).some((o) => o[0] === 'pose' && o[1] === a && o[2] === 'kneel');
          see(knelt ? (b === 'left' ? `He looks at ${HERO}.` : '') : b === 'up' ? 'He looks at the lake.' : b === 'left' ? 'He looks the other way.' : '');
        }
        break;
      case 'move':
      case 'go': walk(a, b, d); break;
      case 'prop': if (PROPS[str(a)]) see(PROPS[str(a)]!); break;
      case 'fly':
        if (a === 'soul' && str(b).startsWith('@intro_fish:2')) see(`The light goes into ${DOG}.`);
        else if (a === 'spark') see('A spark leaves the wand, sputters and dies.');
        break;
      case 'pan': {
        const v = VIEWS[typeof a === 'number' ? `${g.map.id}:${a}` : str(a).split(':')[0]!];
        if (v) see(v);
        break;
      }
      case 'fade': see(a === 'out' ? 'The picture goes dark.' : 'The picture comes back.'); break;
      case 'fx': {
        if (a === 'shake') see('The ground shakes.');
        else if (a === 'flash') see('A flash of light.');
        else if (a === 'burst' && d === '#5b4a6e') see('Ground breaks away and falls.');
        else if (a === 'burst' && d === '#c77dff' && /^@player:[012]:1$/.test(str(b)) && cast.has('mem_a')) see('Purple light streams across to the figure in golden robes.');
        else if (a === 'light') see('A soft light rises.');
        break;
      }
      case 'breach': if (a === 'open') see('A purple light tears open by the shore.'); break;
      case 'caption': screen(fill(str(a))); break;
      case 'lesson': see(`The wand casts ${SPELLS[str(a)]?.name ?? str(a)} once by itself.`); break;
      case 'wait': if (Number(a) >= 1.8) see('Nobody speaks.'); break;
      case 'opening': openingStep(g, str(a)); break;
      case 'scene':
        if (a !== undefined) {
          film(str(a));
          stack.push({ steps: SCENES[str(a)]?.end ?? [], pc: 0 });
        }
        break;
      case 'letter': see('On the paper:'); screen(fill(str(a))); break;
      case 'bell': if (b === 'ring') see('A bell rings.'); break;
      case 'decide': g.setFlag(`ending.${str(a)}`); break;
      case 'credits':
        g.setFlag('ending_seen');
        if (!met.has('credits')) scroll(TEXT.credits!);
        met.add('credits');
        stack.length = 0;
        break;
      default: break;
    }
  }
}
/** What is said and written in a filmed scene (what is seen in it, nobody could tell in words). */
function film(id: string): void {
  see(`A painted scene: ${id.replace(/_/g, ' ')}.`);
  for (const beat of SCENES[id]?.beats ?? []) {
    for (const cue of [...(beat.cues ?? [])].sort((x, y) => Number(x[0]) - Number(y[0]))) {
      const [, op, a, b] = cue as unknown[];
      if (op === 'say') {
        met.add(str(b));
        put(str(a) === '' ? `[Written: ${fill(str(b))}]` : `${fill(str(a)).toUpperCase()}: ${fill(str(b))}`);
      } else if (op === 'caption' || op === 'words') screen(fill(str(a)).replace(/\|/g, ' '));
    }
  }
}
const shopOf = (steps: ScriptStep[]): string => str(steps.find((s) => s[0] === 'shop')?.[1]);
const scroll = (text: string): void => put(`[Words roll over the picture]\n${fill(text).split('\n').map((l) => l.trim()).filter((l, i, all) => l !== '' || all[i - 1] !== '').join('\n')}`);

/** Play everything the game has asked for, then show the main goal if it is a new one. */
let goalId = '';
function drain(): void {
  while (queue.length > 0) play(queue.shift()!);
  // (A scene that waits for a quiet screen: the next one he comes to is quiet.)
  while (g.map.id === 'overworld' && pendingScenes(g).length > 0 && playPending(g)) while (queue.length > 0) play(queue.shift()!);
  const goal = mainGoal(g);
  if (goal.id !== goalId) {
    goalId = goal.id;
    put(`[Quest log, main story: ${goal.title}] ${goal.text}`);
  }
}

// ------------------------------------------------------------ people and things
const heard = new Set<string>();
/** Talk to somebody until nothing new comes. What was already heard is not written down again. */
function talk(key: string, name: string, run: () => void): void {
  let stale = false;
  let told = 0;
  for (let i = 0; i < 9; i++) {
    const page0 = page;
    const stage0 = stage;
    page = [];
    stage = [];
    run();
    const steps = queue;
    queue = [];
    for (const s of steps) play(s);
    flushStage();
    const block = page.join('\n');
    page = page0;
    stage = stage0;
    // (Nothing in it that this person has not said before.)
    const lines = block.split('\n').filter((l) => l !== '' && !l.startsWith('('));
    const fresh = lines.length > 0 ? lines.filter((l) => !heard.has(`${key}|${l}`)) : heard.has(`${key}|${block}`) ? [] : [block];
    // (The dog says something of his own and the way to go by turns, so one old line is not the end.)
    if (fresh.length === 0) {
      if (key === 'dog' && !stale) {
        stale = true;
        continue;
      }
      break;
    }
    stale = false;
    for (const l of [...lines, block]) heard.add(`${key}|${l}`);
    see(key.startsWith('spot.') ? `${HERO} looks closely at something.` : told++ === 0 ? `${HERO} talks to ${name}.` : `${HERO} talks to ${name} again.`);
    flushStage();
    page.push(...block.split('\n'), '');
  }
  drain();
}
const here = (a: Actor): boolean => a.ent !== null && g.cond(a.props.cond);
const use = (a: Actor): void => {
  BEHAVIORS[a.type]!.interact?.(a, g);
};
function meet(a: Actor): void {
  const name = str(a.props.name);
  talk(`${g.map.id}.${a.id}`, name === '' ? 'somebody' : name.replace(/^Old man$/, 'the old man'), () => use(a));
}
/** Pages of one diary, in the order of their days. */
const byDay = (a: Actor, b: Actor): number => Number(/^Day (\d+)/.exec(str(a.props.text))?.[1] ?? 0) - Number(/^Day (\d+)/.exec(str(b.props.text))?.[1] ?? 0);
const signsRead = new Set<string>();
function read(a: Actor): void {
  const text = str(a.props.text);
  if (text === '' || signsRead.has(`${a.id}|${text}`)) return;
  signsRead.add(`${a.id}|${text}`);
  met.add(text);
  const tile = a.ent ? (g.map.palette[(g.map.layers.objects[Math.floor(a.ent.y) * g.map.width + Math.floor(a.ent.x)] ?? 0) - 1] ?? '') : '';
  put(`[${/journal/i.test(a.id) ? 'An open journal' : /sign/.test(tile) ? 'A sign' : /poster/.test(tile) ? 'A paper on the wall' : `${HERO} looks at something`}] ${text}`);
}
const once = new Set<string>();
/** Something that plays a scene when it is touched (a `critter` of the kind "spot"), once for every state of it. */
function touch(a: Actor): void {
  const id = str(a.props.script);
  if (id === '' || str(a.props.kind) !== 'spot' || !SCRIPTS[id]) return;
  talk(`spot.${id}`, 'a thing here', () => g.run(id));
}
/** A thing that says the same wherever it stands: written down the first time only. */
function look(a: Actor, what: string): void {
  use(a);
  const steps = queue;
  queue = [];
  const text = str(steps[0]?.[0]?.[2]);
  if (text === '' || once.has(text)) return;
  once.add(text);
  met.add(text);
  put(`[${HERO} looks at ${what}] ${text}`);
}
const OBSTACLE: Record<string, string> = {
  flame: 'roots across the way', frost: 'racing water', telekinesis: 'heavy fallen rock', gale: 'a bank of fog', lightning: 'a glowing barrier', revelation: 'a wall', blink: 'a barrier he can see through', echo: 'a thing that wants two',
};
const DOORS: Record<string, string> = { key: 'a locked door', boss: 'a big locked door', shutter: 'a barred door', cond: 'a shut door' };

/** The dog, wherever he is. */
function dog(): void {
  if (!g.flags.has('has_wand') && once.has('dog')) return;
  once.add('dog');
  talk('dog', DOG, () => g.run('dog_talk'));
}

// ------------------------------------------------------------ dungeons and caves
const byRoom = (rooms: MapEntity[], e: MapEntity): number => rooms.findIndex((r) => e.x >= r.x && e.x < r.x + r.w && e.y >= r.y && e.y < r.y + r.h);

/** Go through every room of these floors in the order they were laid out, the guardian's last. */
function explore(floors: string[], spawn: string): void {
  let floor = '';
  const go = (id: string): void => {
    if (floor === id) return;
    g.enterMap(id, floor === '' ? spawn : maps.get(id)!.entities.find((e) => e.type === 'spawn')!.id);
    drain();
    screen(maps.get(id)!.name);
    floor = id;
  };
  const visits: { map: string; room: MapEntity | null; last: boolean }[] = [];
  for (const id of floors) {
    const rooms = maps.get(id)!.entities.filter((e) => e.type === 'room');
    const all = maps.get(id)!.entities;
    if (rooms.length === 0) visits.push({ map: id, room: null, last: false });
    rooms.forEach((room, n) => visits.push({ map: id, room, last: all.some((e) => e.type === 'boss' && byRoom(rooms, e) === n && (str(e.props.dungeon) !== '' || id.startsWith('cave_'))) }));
  }
  for (const v of [...visits.filter((q) => !q.last), ...visits.filter((q) => q.last)]) {
    go(v.map);
    const rooms = maps.get(v.map)!.entities.filter((e) => e.type === 'room');
    const inside = g.actors.filter((a) => a.ent && (v.room === null || rooms[byRoom(rooms, a.ent)] === v.room));
    const before = page.length;
    page.push(`\n-- ${v.room && str(v.room.props.name) !== '' ? `A room. The map calls it "${str(v.room.props.name)}".` : 'Inside.'} --`, '');
    const top = page.length;
    // Whoever has the spell uses it where there is something to find.
    if (g.save.progress.spells.includes('revelation')) g.revealT = 1;
    const zones = maps.get(v.map)!.entities.filter((o) => o.type === 'trigger' && g.cond(o.props.cond) && (v.room === null || rooms[byRoom(rooms, o)] === v.room));
    // (What has to be uncovered first is found after what stands in plain view.)
    const uncovered = (e: MapEntity): boolean => str(e.props.cond).includes('is:revealed');
    for (const e of zones.filter((o) => !uncovered(o))) trigger(e);
    for (const a of inside.filter((o) => o.type === 'sign' && here(o)).sort(byDay)) read(a);
    for (const e of zones.filter(uncovered)) trigger(e);
    for (const a of inside.filter((o) => o.type === 'critter' && here(o))) touch(a);
    for (const a of inside.filter((o) => o.type === 'obstacle')) look(a, OBSTACLE[str(a.props.weak)] ?? 'something in the way');
    for (const a of inside.filter((o) => o.type === 'door')) {
      a.solid = true;
      const had = g.save.keys[g.dungeonId] ?? 0;
      const big = g.flags.has(`bosskey.${g.dungeonId}`);
      g.save.keys[g.dungeonId] = 0;
      if (!(big && a.props.lock === 'boss')) look(a, DOORS[str(a.props.lock) || 'key'] ?? 'a shut door');
      g.save.keys[g.dungeonId] = had;
    }
    for (const a of inside.filter((o) => o.type === 'boss')) boss(a);
    for (const a of inside.filter((o) => o.type === 'chest' || o.type === 'pickup')) {
      if (g.flags.has(`got.${g.map.id}.${a.id}`)) continue;
      const text = g.grant(str(a.props.item), `got.${g.map.id}.${a.id}`);
      if (text) g.announce(str(a.props.item), text);
      drain();
    }
    for (const a of inside.filter((o) => o.type === 'rest')) look(a, 'a campfire');
    for (const a of inside.filter((o) => o.type === 'relic')) {
      // (The last one has to wait until a bell has been rung.)
      for (const b of BEFORE_STONE) if (g.cond(b.when)) {
        see(`${HERO} touches the stone.`);
        g.setFlag(`seen.${b.script}`);
        g.run(b.script);
        drain();
        if (g.cond(b.when)) {
          see(`${HERO} rings the bell on the wall. Three strokes answer, far away.`);
          g.setFlag('bell.last');
        }
      }
      see(`${HERO} touches the stone; the wand takes it in, and the gateway shuts.`);
      g.takeRelic(str(a.props.dungeon));
      drain();
    }
    flushStage();
    if (page.length === top) page.length = before;
  }
}
/** A spot on the floor that starts a scene when the hero walks over it (never drawn, so it is no actor). */
function trigger(a: MapEntity): void {
  const flag = str(a.props.once);
  if (flag !== '') {
    if (g.flags.has(flag)) return;
    g.setFlag(flag);
  }
  if (str(a.props.script) !== '') g.run(str(a.props.script));
  drain();
}
function boss(a: Actor): void {
  const def = BOSSES[str(a.props.boss)]!;
  if (g.flags.has(str(a.props.flag))) return;
  screen(def.name);
  see('A big fight.');
  if (a.props.boss === 'vaelkor') {
    for (const lines of BARKS) for (const l of lines) screen(l);
    g.setFlag(str(a.props.flag));
  } else {
    see('It falls.');
    (g as unknown as { bossDefeated(b: Actor): void }).bossDefeated(a);
  }
  drain();
}

// ------------------------------------------------------------ the open world
/** Cheapest walk over the world map between two places, on the roads where there are any. */
function route(from: MapEntity, to: MapEntity): [number, number][] {
  const W = world.width;
  const N = W * world.height;
  const start = from.y * W + from.x;
  const goal = to.y * W + to.x;
  const dist = new Float64Array(N).fill(Infinity);
  const prev = new Int32Array(N).fill(-1);
  const buckets: number[][] = [[start]];
  dist[start] = 0;
  const cost = (i: number): number => {
    if (i === goal) return 1;
    const t = world.collision[i];
    if (t === 1) return Infinity;
    const tile = world.palette[(world.layers.ground[i] ?? 0) - 1] ?? '';
    return t !== 0 ? 20 : /path|road|cobble|bridge|board/.test(tile) ? 1 : 4;
  };
  for (let d = 0; d < buckets.length; d++) {
    for (const i of buckets[d] ?? []) {
      if (dist[i] !== d) continue;
      if (i === goal) { d = buckets.length; break; }
      const x = i % W;
      for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) {
        if (j < 0 || j >= N) continue;
        const n = d + cost(j);
        if (n < dist[j]!) {
          dist[j] = n;
          prev[j] = i;
          (buckets[n] ??= []).push(j);
        }
      }
    }
  }
  const out: [number, number][] = [];
  for (let i = goal; i >= 0; i = prev[i]!) out.unshift([i % W, Math.floor(i / W)]);
  return out;
}
let at = 'to_wb_home';
/** Walk from where the hero is to a place, reading what stands by the way. */
function travel(to: string): void {
  /** The sign at the door itself is read once he stands there (arrive). */
  const own = to.replace(/^to_/, 'sign_');
  if (g.map.id !== 'overworld') g.enterMap('overworld', 'start');
  drain();
  const way = route(place(at), place(to));
  at = to;
  const passed = new Set<Actor>();
  for (const [x, y] of way) {
    for (const a of g.actors) {
      if (!a.ent || passed.has(a) || Math.max(Math.abs(a.ent.x - x), Math.abs(a.ent.y - y)) > 4 || !here(a)) continue;
      if (!['sign', 'waystone', 'obstacle', 'rest', 'critter'].includes(a.type) || a.id === own) continue;
      passed.add(a);
      if (a.type === 'critter') { if (Math.max(Math.abs(a.ent.x - x), Math.abs(a.ent.y - y)) < 3) touch(a); continue; }
      if (a.type === 'sign') {
        // The same words stand on both sides of a closed road.
        if (/^sign_\d+$/.test(a.id) && once.has(`road ${str(a.props.text)}`)) { signsRead.add(`${a.id}|${str(a.props.text)}`); continue; }
        if (/^sign_\d+$/.test(a.id)) once.add(`road ${str(a.props.text)}`);
        read(a);
      } else if (a.type === 'waystone') {
        if (g.flags.has(`ws.${a.id}`)) continue;
        use(a);
        const text = str(queue.shift()?.[0]?.[2]);
        queue = [];
        met.add(text);
        if (once.has('waystone')) see(`${HERO} touches a tall stone. It lights up. "${str(a.props.name)}"`);
        else put(`[${HERO} touches a tall stone by the road] ${text}`);
        once.add('waystone');
      } else look(a, a.type === 'rest' ? 'a campfire' : (OBSTACLE[str(a.props.weak)] ?? 'something in the way'));
    }
  }
  flushStage();
}

function arrive(text: string, id: string): void {
  heading(text);
  const sign = g.actors.find((a) => a.id === `sign_${id}`);
  if (sign) read(sign);
}

const TOWNS: Record<string, [prefix: string, looks: string]> = {
  willowbrook: ['wb', 'A small village by a river'], leafhollow: ['lh', 'A village among big trees'], stillwater: ['sw', 'A town with docks on a big lake'],
  stonehaven: ['sh', 'A stone town in the mountains'], frostwick: ['fw', 'A village in the snow'], sunwell: ['su', 'A town in the desert'],
  reedbank: ['rb', 'A village on boardwalks in a marsh'], emberstead: ['em', 'A town of smiths near a volcano'],
};
const visited = new Set<string>();
/** Everybody in a town, first outside, then house by house. */
function town(id: string): void {
  const [prefix, looks] = TOWNS[id]!;
  if (at !== `poi_${id}`) {
    // (Later visits go by waystone: the road has been walked already.)
    if (visited.has(id)) at = `poi_${id}`;
    else travel(`poi_${id}`);
  }
  if (g.map.id !== 'overworld') g.enterMap('overworld', 'start');
  drain();
  flushStage();
  const before = page.length;
  heading(visited.has(id) ? `${looks}, later` : looks);
  const top = page.length;
  if (!visited.has(id)) screen(str(place(`poi_${id}`).props.name));
  visited.add(id);
  const c = place(`poi_${id}`);
  const people = g.actors.filter((a) => a.type === 'npc' && a.id !== 'old_man' && a.ent && Math.max(Math.abs(a.ent.x - c.x), Math.abs(a.ent.y - c.y)) < 18 && here(a));
  for (const a of people) meet(a);
  const doors = world.entities.filter((e) => e.type === 'transition' && str(e.props.targetMap).startsWith(`${prefix}_`)).map((e) => str(e.props.targetMap));
  for (const m of doors) {
    g.enterMap(m, 'door');
    drain();
    const mark0 = page.length;
    flushStage();
    const mark1 = page.length;
    for (const a of g.actors.filter((o) => o.type === 'sign' && here(o))) read(a);
    for (const a of g.actors.filter((o) => o.type === 'npc' && here(o))) meet(a);
    flushStage();
    if (page.length > mark1) page.splice(mark1, 0, `\n-- Inside a house. The name "${maps.get(m)!.name}" appears. --`, '');
    else page.length = mark0;
  }
  flushStage();
  // Nobody had anything new to say.
  if (page.length === top) page.length = before;
  for (const m of doors) (SHOPS[m]?.stock ?? []).forEach((s, i) => s.once && g.setFlag(`bought.${m}.${i}`));
  g.enterMap('overworld', 'start');
  drain();
}
const DUNGEON_LOOKS: Record<string, string> = {
  d01: 'A stone door in a forest', d02: 'A palace door on the lake', d03: 'A mine entrance in the mountains', d04: 'The door of a tall tower in the snow',
  d05: 'A stone door half under the sand', d06: 'A crypt door in the marsh', d07: 'A broken fortress gate under a volcano', d08: 'A temple door at the edge of a cliff',
};
/** Every scene that waits on the ground within a few steps of a place. */
function doorstep(id: string): void {
  const c = place(id);
  for (const e of world.entities) if (e.type === 'trigger' && Math.abs(e.x + e.w / 2 - c.x) < 6 && Math.abs(e.y + e.h / 2 - c.y) < 5 && g.cond(e.props.cond)) trigger(e);
}
function dungeon(id: string): void {
  travel(`to_${id}`);
  arrive(DUNGEON_LOOKS[id]!, id);
  if (!g.cond(place(`to_${id}`).props.cond)) throw new Error(`${id} is still shut on this route`);
  doorstep(`to_${id}`);
  explore([...maps.keys()].filter((m) => m.startsWith(`${id}_f`)).sort(), 'entrance');
  heading(`${DUNGEON_LOOKS[id]!}, outside again`);
  g.enterMap('overworld', `from_${id}`);
  drain();
  dog();
}
/** A door on this route that will not open yet. */
function shut(id: string, what: string): void {
  const text = str(place(id).props.lockedText);
  met.add(text);
  if (!once.has(text)) put(`[${HERO} tries ${what}] ${text}`);
  once.add(text);
}
function cave(id: string): void {
  travel(`to_${id}`);
  arrive('A cave mouth', id);
  explore([id], 'door');
  g.enterMap('overworld', 'start');
  drain();
}
const catchFish = (name: string): void => {
  see(`${HERO} fishes and catches a ${name}.`);
  g.setFlag(`fish.${name.toLowerCase().replace(/ /g, '_')}`);
};
function prompt(id: keyof typeof WORDS): void {
  screen(`${keyName(id, 'keys')}  ${WORDS[id]}`);
}

// ================================================================ the route
part('1_opening_and_willowbrook', 'Part 1. The first morning');
heading('Inside a small house');
g.newGame(HERO, DOG);
drain();
prompt('move');
prompt('talk');
{
  for (const a of g.actors.filter((o) => o.type === 'sign' && here(o))) read(a);
  for (const a of g.actors.filter((o) => o.type === 'npc' && here(o))) meet(a);
  dog();
}
g.enterMap('overworld', 'start');
town('willowbrook');
heading('The road out of the village');
put(`[${HERO} walks the wrong way]`);
{
  const { updateOpening } = await load<typeof import('../src/game/opening')>('/src/game/opening.ts');
  const { x, y } = g.p;
  // (The north road out of the village.)
  g.p.x = 77 * 16;
  g.p.y = 71 * 16;
  updateOpening(g, 0);
  drain();
  g.p.x = x;
  g.p.y = y;
}
heading('The lane by the sheep pen');
for (const id of ['opening_wat', 'opening_lane', 'opening_cart', 'opening_washing']) {
  g.run(id);
  drain();
}
heading('An old man stands on the bridge on the way to the lake');
g.run('opening_3');
drain();
travel('fishing_breach');
heading('The shore of a big lake');
prompt('fish');
g.setFlag('op.caught');
g.setFlag('fish.river_minnow');
g.save.items.fish_caught = 1;
g.run('opening_4');
drain();
see('A small creature comes out of the purple light.');
prompt('strike');
see('A second one hangs in the air over the water.');
prompt('shot');
see('A third one lowers its head and charges.');
prompt('dodge');
see('All three are gone.');
g.setFlag('op.fought');
g.run('opening_7');
drain();
shut('to_veil', 'to walk into the purple light');
dog();
see(`${HERO} fishes for a while and catches four more.`);
g.save.items.fish_caught = 5;
town('willowbrook');

part('2_leafhollow_and_first_dungeon', 'Part 2. The woods');
heading('The road north');
town('leafhollow');
cave('cave_02');
town('leafhollow');
{
  // He may come out in the middle with the first spell and no stone. (Then in again.)
  const before = g.snapshot();
  g.save.progress.spells = ['flame'];
  g.enterMap('d01_f1', 'entrance');
  heading('The stone door in the forest, coming out with a spell and no stone');
  g.enterMap('overworld', 'from_d01');
  drain();
  dog();
  g.loadGame(before);
  queue = [];
}
dungeon('d01');
town('leafhollow');

part('3_stillwater_and_second_dungeon', 'Part 3. The lake');
heading('The road to the lake');
town('stillwater');
heading('The breakwater south of the town');
see(`${HERO} lights the cold beacon with a spell of fire. A boat drifts out of the dark.`);
g.setFlag('beacon_stillwater');
g.setFlag('vest_scene');
g.run('vest_scene');
drain();
town('stillwater');
see(`${HERO} swims out to the boat and brings it back to the quay.`);
g.setFlag('rook_home');
g.run('vest_home');
drain();
town('stillwater');
cave('cave_04');
dungeon('d02');
town('stillwater');
catchFish('Mirror Carp');
town('stillwater');
town('willowbrook');
cave('cave_01');
town('leafhollow');
town('willowbrook');
cave('cave_03');
town('stillwater');

part('4_middle_towns_and_dungeons', 'Part 4. The mountains and the snow');
heading('The road into the mountains');
town('stonehaven');
cave('cave_05');
cave('cave_06');
town('stonehaven');
dungeon('d03');
town('stonehaven');
heading('A stone door half under the sand');
shut('to_d05', 'the door');
heading('The road into the snow');
town('frostwick');
catchFish('Frost Pike');
town('frostwick');
dungeon('d04');
town('frostwick');
cave('cave_08');
town('stonehaven');
town('stillwater');
town('willowbrook');
town('leafhollow');

part('5_late_towns_and_dungeons', 'Part 5. The desert, the marsh, the volcano and the far east');
heading('The road into the desert');
town('sunwell');
cave('cave_09');
town('sunwell');
dungeon('d05');
town('sunwell');
at = 'poi_willowbrook';
heading('The road into the marsh');
town('reedbank');
cave('cave_07');
cave('cave_10');
town('reedbank');
dungeon('d06');
town('reedbank');
for (const t of ['sunwell', 'willowbrook', 'leafhollow', 'stillwater', 'stonehaven', 'frostwick']) town(t);
at = 'poi_sunwell';
heading('The road to the volcano');
town('emberstead');
catchFish('Cinder Eel');
town('frostwick');
town('emberstead');
cave('cave_12');
dungeon('d07');
for (const t of ['emberstead', 'sunwell', 'willowbrook']) town(t);
at = 'poi_stonehaven';
heading('The road to the far east');
cave('cave_11');
dungeon('d08');
for (const t of Object.keys(TOWNS)) town(t);

part('6_veil_and_endings', 'Part 6. The other side, and home');
heading('The bank of the river, on the way to the lake');
doorstep('opening_road');
heading('The purple light at the fishing spot');
g.enterMap('overworld', 'start');
doorstep('to_veil');
for (const a of g.actors.filter((o) => o.type === 'npc' && o.ent && here(o) && Math.abs(o.ent.x - place('to_veil').x) < 9 && Math.abs(o.ent.y - place('to_veil').y) < 7)) meet(a);
dog();
g.enterMap('veil', 'entrance');
heading('Broken islands in a dark sky');
screen(g.map.name);
{
  const at6 = (type: string, ids?: string[]): Actor[] => g.actors.filter((a) => a.type === type && here(a) && (!ids || ids.includes(a.id)));
  const step = (id: string): void => trigger(g.map.entities.find((e) => e.id === id)!);
  step('arrival');
  dog();
  for (const a of at6('sign')) if (a.id !== 'sign_nexus') read(a);
  for (const a of at6('npc')) meet(a);
  heading('A great light between the islands');
  for (const a of at6('sign', ['sign_nexus'])) read(a);
  step('nexus_seen');
  heading('The gate of a dark castle');
  step('gate_hint');
  dog();
}
heading('Inside the castle');
explore(['veil_citadel'], 'entrance');
dog();
heading('The throne room, after the fight');
{
  // The last scene leads to a choice. Both answers are played, from the same moment.
  const before = g.snapshot();
  const all = (): void => {
    for (const id of Object.keys(TOWNS)) town(id);
    heading('Broken islands, now standing still');
    g.enterMap('veil', 'entrance');
    for (const a of g.actors.filter((o) => o.type === 'npc' && here(o))) meet(a);
  };
  answers = ['c_release', 'release'];
  g.run('veil_finale');
  drain();
  heading('The same place, some days later');
  dog();
  all();
  heading('The other answer: let them stay together');
  g.loadGame(before);
  queue = [];
  g.setFlag('veil.stabilised');
  g.enterMap('overworld', 'from_veil');
  goalId = mainGoal(g).id;
  drain();
  answers = ['c_union', 'union'];
  g.run('veil_choice');
  drain();
  heading('The same place, some days later');
  dog();
}
endPart();
await vite.close();

mkdirSync(outDir, { recursive: true });
let total = 0;
for (const p of parts) {
  const words = p.text.split(/\s+/).filter((w) => /\w/.test(w)).length;
  total += words;
  writeFileSync(resolve(outDir, `${p.name}.txt`), p.text);
  console.log(`${String(words).padStart(6)} words  ${p.name}.txt`);
}
console.log(`${String(total).padStart(6)} words in all`);

// What this route did not meet.
const missing: string[] = [];
for (const [id, steps] of Object.entries(SCRIPTS)) for (const s of steps) if (s[0] === 'say' && !met.has(str(s[2])) && !met.has(fill(str(s[2])))) missing.push(`${id}: ${str(s[1])}: ${str(s[2])}`);
for (const m of maps.values()) for (const e of m.entities) if (e.type === 'sign' && str(e.props.text) !== '' && !met.has(str(e.props.text))) missing.push(`${m.id} ${e.id}: ${str(e.props.text)}`);
for (const [id, q] of Object.entries(QUESTS)) for (const [stageId, text] of Object.entries(q.stages)) if (!met.has(text)) missing.push(`quest ${id}.${stageId}: ${text}`);
console.log(`\nNot met on this route (other orders and later visits): ${missing.length}`);
for (const l of missing) console.log(`  ${l}`);
process.exit(0);
