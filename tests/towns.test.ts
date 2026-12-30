// Settlements, townsfolk, shops, rings, side quests and optional caves.
import { describe, expect, it } from 'vitest';
import { CAVE_IDS, INTERIOR_IDS, SETTLEMENTS } from '../content-src/lib/places';
import { TERRAIN, type GameMap, type MapEntity } from '../src/core/mapFormat';
import '../src/game/bosses';
import { BOSSES } from '../src/game/bossapi';
import { DUNGEONS, ENEMIES, FISH, ITEMS, LOOKS, QUESTS, RINGS, SCRIPTS, SHOPS } from '../src/game/data';
import { maxHp } from '../src/game/save';
import { ASCII_SPRITES } from '../src/game/sprites';
import type { ScriptStep } from '../src/game/types';
import { acquireSpell, collectRelic, defeatBoss } from '../src/core/progression';
import { shippedMaps, sim, type Sim } from './helpers';

const maps = shippedMaps();
const MINE = [...INTERIOR_IDS, ...CAVE_IDS];
const mine = (): GameMap[] => MINE.map((id) => maps.get(id)!);
const ents = (m: GameMap, type: string): MapEntity[] => m.entities.filter((e) => e.type === type);
const PEOPLES_SCENES = ['brakka_board', 'slate_rest', 'slate_tag', 'arn_tongs', 'brannoch_wand', 'halvenne_letter', 'halvenne_camp'];
const myScripts = (): [string, ScriptStep[]][] => Object.entries(SCRIPTS).filter(([id]) => id.startsWith('town_') || id.startsWith('quest_') || PEOPLES_SCENES.includes(id));
const FONT = /^[A-Za-z0-9 .,!?'\-:()/+{}]*$/;
const DUNGEON_RINGS = ['ember', 'tides', 'stability', 'haste', 'vigor', 'shadows', 'nimble', 'protection'];

/** Every item spec used by my maps, scripts and shops, with where it is. */
function specs(): { spec: string; where: string }[] {
  const out: { spec: string; where: string }[] = [];
  for (const m of mine()) {
    for (const e of m.entities) {
      if ((e.type === 'chest' || e.type === 'pickup') && typeof e.props.item === 'string') out.push({ spec: e.props.item, where: `${m.id}/${e.id}` });
      if (e.type === 'boss' && typeof e.props.drop === 'string') out.push({ spec: e.props.drop, where: `${m.id}/${e.id}` });
    }
  }
  for (const [id, steps] of myScripts()) for (const s of steps) if (s[0] === 'give') out.push({ spec: String(s[1]), where: id });
  for (const [id, shop] of Object.entries(SHOPS)) for (const st of shop.stock) out.push({ spec: st.item, where: `shop ${id}` });
  return out;
}

/** Tiles reachable on foot from a spawn (entities are ignored; only terrain counts). */
function reach(m: GameMap, from: MapEntity): Set<number> {
  const ok = (x: number, y: number): boolean => {
    if (x < 0 || y < 0 || x >= m.width || y >= m.height) return false;
    const k = m.collision[y * m.width + x];
    return k === TERRAIN.floor || k === TERRAIN.shallow || k === TERRAIN.ice;
  };
  const seen = new Set<number>([from.y * m.width + from.x]);
  const queue = [[from.x, from.y]];
  while (queue.length > 0) {
    const [x, y] = queue.pop()!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x! + dx!;
      const ny = y! + dy!;
      if (!ok(nx, ny) || seen.has(ny * m.width + nx)) continue;
      seen.add(ny * m.width + nx);
      queue.push([nx, ny]);
    }
  }
  return seen;
}
const touches = (m: GameMap, seen: Set<number>, e: MapEntity): boolean =>
  [[1, 0], [-1, 0], [0, 1], [0, -1], [0, 0]].some(([dx, dy]) => seen.has((e.y + dy!) * m.width + e.x + dx!));

/** Stand next to an entity, face it and interact until the talk ends ("Talk" at a shop counter). */
function talk(s: Sim, id: string): void {
  const g = s.g;
  const e = g.map.entities.find((x) => x.id === id);
  if (!e) throw new Error(`no ${id} on ${g.map.id}`);
  const sides = [[0, 1, 'up'], [-1, 0, 'right'], [1, 0, 'left'], [0, -1, 'down']] as const;
  const side = sides.find(([dx, dy]) => g.terrain(e.x + dx, e.y + dy) === TERRAIN.floor && !g.map.entities.some((o) => o !== e && o.x === e.x + dx && o.y === e.y + dy && o.type !== 'room'));
  if (!side) throw new Error(`cannot stand next to ${id}`);
  s.place(e.x + side[0], e.y + side[1]);
  g.p.facing = side[2];
  g.save.hp = maxHp(g.save);
  s.press('interact');
  for (let i = 0; i < 300 && (g.script.active || g.fade); i++) {
    const d = g.script.dialog;
    if (d?.options) g.script.choose(g, d.options.indexOf('Talk'));
    else s.press('interact');
    s.step(3);
    if (g.mode !== 'play') throw new Error(`talking to ${id} opened a menu`);
  }
}

describe('interiors and caves', () => {
  it('every interior and cave exists with a door spawn and a correct exit', () => {
    expect(INTERIOR_IDS.length).toBe(27);
    expect(CAVE_IDS.length).toBe(12);
    for (const id of MINE) {
      const m = maps.get(id);
      expect(m, id).toBeDefined();
      expect(m!.kind, id).toBe('interior');
      const door = m!.entities.find((e) => e.type === 'spawn' && e.id === 'door');
      expect(door, `${id} spawn door`).toBeDefined();
      expect(m!.collision[door!.y * m!.width + door!.x], `${id} door stands on floor`).toBe(TERRAIN.floor);
      const exits = ents(m!, 'transition');
      expect(exits.length, id).toBe(1);
      expect(exits[0]!.props.targetMap, id).toBe('overworld');
      expect(exits[0]!.props.targetSpawn, id).toBe(`out_${id}`);
      // The spawn is just inside the exit, not on it.
      expect(Math.abs(exits[0]!.x - door!.x) + Math.abs(exits[0]!.y - door!.y), id).toBe(1);
      expect(m!.properties.music, id).toBe(CAVE_IDS.includes(id) ? 'cave' : 'town');
      expect(m!.width, id).toBeGreaterThanOrEqual(10);
      expect(m!.height, id).toBeGreaterThanOrEqual(9);
    }
  });

  it('interiors are small, lived in, and everything in them can be walked up to', () => {
    let npcs = 0;
    const bedridden: string[] = [];
    for (const id of INTERIOR_IDS) {
      const m = maps.get(id)!;
      expect(m.width <= 20 && m.height <= 18, id).toBe(true);
      const people = ents(m, 'npc');
      expect(people.length, id).toBeGreaterThanOrEqual(1);
      expect(people.length, id).toBeLessThanOrEqual(3);
      npcs += people.length;
      for (const p of people) if (p.props.cond === '!is:wand') bedridden.push(`${id}/${p.id}`);
      const seen = reach(m, m.entities.find((e) => e.id === 'door')!);
      for (const e of m.entities) if (['npc', 'rest', 'sign', 'chest'].includes(e.type)) expect(touches(m, seen, e), `${id}/${e.id} reachable`).toBe(true);
      for (const p of people) {
        expect(String(p.props.name), `${id}/${p.id}`).not.toBe('');
        expect(SCRIPTS[String(p.props.script)], `${id}/${p.id} script ${String(p.props.script)}`).toBeDefined();
        expect(LOOKS[String(p.props.look)], `${id}/${p.id} look`).toBeDefined();
        const town = SETTLEMENTS.find((s) => id.startsWith(`${s.prefix}_`))!;
        expect(LOOKS[String(p.props.look)]!.species, `${id}/${p.id}`).toBe(town.id === 'leafhollow' ? 'sylvan' : town.id === 'stonehaven' ? 'cairn' : 'human');
      }
    }
    // The 41 of the roster, and Fen: he is drawn in the bed, and lends only his face to what he says from it.
    expect(bedridden).toEqual(['rb_elder/fen']);
    expect(npcs - bedridden.length).toBe(41);
    const home = maps.get('wb_home')!;
    expect(ents(home, 'rest').length).toBe(1);
    expect(ents(home, 'sign').length).toBeGreaterThanOrEqual(1);
    for (const inn of ['sw_inn', 'fw_inn']) expect(ents(maps.get(inn)!, 'rest').length, inn).toBe(1);
  });

  it('cave rewards, quest items and bosses are reachable on foot; enemies and bosses exist', () => {
    let bosses = 0;
    for (const id of CAVE_IDS) {
      const m = maps.get(id)!;
      const seen = reach(m, m.entities.find((e) => e.id === 'door')!);
      for (const e of m.entities) {
        if (e.type === 'enemy') expect(ENEMIES[String(e.props.kind)], `${id} enemy ${String(e.props.kind)}`).toBeDefined();
        if (e.type === 'boss') {
          bosses++;
          expect(BOSSES[String(e.props.boss)], `${id} boss`).toBeDefined();
          expect(String(e.props.boss).startsWith('opt_')).toBe(true);
          expect(e.props.dungeon, `${id} optional boss has no dungeon`).toBeUndefined();
          expect(e.props.flag).toBe(`${id}.boss`);
          expect(String(e.props.drop ?? '')).not.toBe('');
          expect(touches(m, seen, e), `${id} boss reachable`).toBe(true);
        }
        if (e.type === 'chest' && e.id !== 'chest_secret') expect(touches(m, seen, e), `${id}/${e.id} reachable`).toBe(true);
      }
      if (m.width > 10 || m.height > 9) expect(ents(m, 'room').length, `${id} rooms`).toBeGreaterThanOrEqual(2);
    }
    expect(bosses).toBe(6);
    // Every spell opens an optional secret somewhere; all eight are used.
    const secretCaves = CAVE_IDS.filter((id) => maps.get(id)!.entities.some((e) => e.id === 'chest_secret'));
    expect(secretCaves.length).toBe(8);
    // Optional boss sprites are rectangular and use only their palette.
    for (const id of Object.keys(BOSSES).filter((b) => b.startsWith('opt_'))) {
      const spr = ASCII_SPRITES[`boss:${id}`];
      expect(spr, id).toBeDefined();
      expect(BOSSES[id]!.hp).toBeGreaterThanOrEqual(14);
      expect(BOSSES[id]!.hp).toBeLessThanOrEqual(40);
      for (const f of spr!.frames) for (const row of f) {
        expect(row.length, id).toBe(f[0]!.length);
        for (const ch of row) expect(ch === '.' || ch in spr!.palette, `${id} "${ch}"`).toBe(true);
      }
    }
  });
});

describe('tables', () => {
  it('24 rings, each with a known effect, and every non-dungeon ring can be obtained', () => {
    expect(Object.keys(RINGS).length).toBe(24);
    for (const id of DUNGEON_RINGS) expect(RINGS[id], id).toBeDefined();
    expect(RINGS.ember!.effect).toBe('embers');
    const effects = ['angler', 'embers', 'fortune', 'haste', 'magnet', 'nimble', 'protection', 'recovery', 'shadows', 'stability', 'tides', 'vigor', 'might', 'reach', 'focus', 'antidote', 'fishmonger', 'feather'];
    for (const [id, r] of Object.entries(RINGS)) {
      expect(effects, id).toContain(r.effect);
      expect(r.value, id).toBeGreaterThan(0);
      expect(FONT.test(r.name) && FONT.test(r.desc), id).toBe(true);
    }
    const sources = specs().filter((s) => s.spec.startsWith('ring:')).map((s) => s.spec.slice(5));
    for (const id of Object.keys(RINGS)) if (!DUNGEON_RINGS.includes(id)) expect(sources.filter((s) => s === id).length, `ring ${id} has exactly one source`).toBe(1);
  });

  it('every item, ring and shop referenced by maps, scripts and shops exists', () => {
    for (const { spec, where } of specs()) {
      const [kind, id = '', n = ''] = spec.split(':');
      if (kind === 'ring') expect(RINGS[id], `${where}: ${spec}`).toBeDefined();
      else if (kind === 'item') expect(ITEMS[id], `${where}: ${spec}`).toBeDefined();
      else if (kind === 'crowns') expect(Number(id), `${where}: ${spec}`).toBeGreaterThan(0);
      else expect(['fragment'], `${where}: ${spec}`).toContain(kind);
      if (n !== '') expect(Number(n)).toBeGreaterThan(0);
    }
    expect(ITEMS.potion).toBeDefined();
    expect(ITEMS.bait).toBeDefined();
    for (const [id, steps] of myScripts()) {
      for (const s of steps) {
        if (s[0] === 'shop') expect(SHOPS[String(s[1])], `${id} shop ${String(s[1])}`).toBeDefined();
        if (s[0] === 'take' && s[1] !== 'crowns') expect(ITEMS[String(s[1])], `${id} takes ${String(s[1])}`).toBeDefined();
      }
    }
    // At least one shop per settlement, each selling tonics and bait.
    for (const town of SETTLEMENTS) {
      const shops = Object.keys(SHOPS).filter((id) => id.startsWith(`${town.prefix}_`));
      expect(shops.length, town.id).toBeGreaterThanOrEqual(1);
      for (const id of shops) {
        expect(maps.has(id), `shop ${id} is an interior`).toBe(true);
        expect(myScripts().some(([, steps]) => steps.some((s) => s[0] === 'shop' && s[1] === id)), `shop ${id} is opened by someone`).toBe(true);
      }
      const stock = shops.flatMap((id) => SHOPS[id]!.stock.map((s) => s.item));
      expect(stock, town.id).toContain('item:potion');
      expect(stock, town.id).toContain('item:bait');
    }
  });

  it('twelve heart fragments are spread over shops, quests and caves', () => {
    const frags = specs().filter((s) => s.spec === 'fragment');
    expect(frags.length).toBe(12);
    expect(frags.filter((f) => f.where.startsWith('shop')).length).toBe(3);
    // (One of the five is in a scene of the main story: Halvenne reads the letter.)
    expect(frags.filter((f) => f.where.startsWith('quest_') || f.where.startsWith('halvenne_letter')).length).toBe(5);
    expect(frags.filter((f) => f.where.startsWith('cave_')).length).toBe(4);
    for (const shop of Object.values(SHOPS)) for (const st of shop.stock) if (st.item === 'fragment' || st.item.startsWith('ring:')) expect(st.once).toBe(true);
  });

  it('fishing tables', () => {
    for (const id of ['common', 'lake', 'marsh', 'north', 'lava']) {
      const t = FISH[id];
      expect(t, id).toBeDefined();
      expect(t!.length).toBeGreaterThanOrEqual(3);
      for (const f of t!) expect(f.weight > 0 && f.crowns > 0 && FONT.test(f.name), `${id} ${f.name}`).toBe(true);
    }
    // Fish that quests ask for exist in a table.
    const names = Object.values(FISH).flat().map((f) => `fish.${f.name.toLowerCase().replace(/\W+/g, '_')}`);
    for (const flag of ['fish.mirror_carp', 'fish.frost_pike', 'fish.cinder_eel']) expect(names).toContain(flag);
  });
});

describe('scripts and quests', () => {
  it('scripts are well formed: labels, sub-scripts, stages and drawable text', () => {
    for (const [id, steps] of myScripts()) {
      const labels = new Set(steps.filter((s) => s[0] === 'label').map((s) => String(s[1])));
      for (const s of steps) {
        if (s[0] === 'if') expect(labels.has(String(s[2])), `${id}: label ${String(s[2])}`).toBe(true);
        if (s[0] === 'goto') expect(labels.has(String(s[1])), `${id}: label ${String(s[1])}`).toBe(true);
        if (s[0] === 'choice') for (const [, target] of s[2] as [string, string][]) expect(labels.has(target), `${id}: label ${target}`).toBe(true);
        if (s[0] === 'run') expect(SCRIPTS[String(s[1])], `${id} runs ${String(s[1])}`).toBeDefined();
        if (s[0] === 'say') expect(FONT.test(String(s[1])) && FONT.test(String(s[2])), `${id}: ${String(s[2])}`).toBe(true);
        if (s[0] === 'quest') {
          expect(QUESTS[String(s[1])], `${id}: quest ${String(s[1])}`).toBeDefined();
          expect(QUESTS[String(s[1])]!.stages[String(s[2])], `${id}: stage ${String(s[2])}`).toBeDefined();
        }
      }
    }
    for (const m of mine()) for (const e of ents(m, 'sign')) expect(FONT.test(String(e.props.text)), `${m.id}/${e.id}`).toBe(true);
  });

  it('20 quests over all 8 settlements, each with a path to "done" and a single reward', () => {
    const ids = Object.keys(QUESTS).filter((q) => q.startsWith('q_'));
    expect(ids.length).toBe(20);
    for (const town of SETTLEMENTS) expect(ids.filter((q) => q.startsWith(`q_${town.prefix}_`)).length, town.id).toBeGreaterThanOrEqual(2);
    const all = myScripts();
    for (const q of ids) {
      expect(QUESTS[q]!.stages.done, q).toBeDefined();
      const finish = all.filter(([, steps]) => steps.some((s) => s[0] === 'quest' && s[1] === q && s[2] === 'done'));
      expect(finish.length, `${q} has a script that completes it`).toBe(1);
      expect(all.some(([, steps]) => steps.some((s) => s[0] === 'quest' && s[1] === q && s[2] !== 'done')), `${q} can be started`).toBe(true);
      // Every reward in the finishing scene is guarded by a once-flag.
      for (const s of finish[0]![1]) if (s[0] === 'give') expect(typeof s[2] === 'string' && s[2] !== '', `${q} reward ${String(s[1])} has a once flag`).toBe(true);
      // Someone actually runs the finishing scene.
      expect(all.some(([, steps]) => steps.some((s) => s[0] === 'run' && s[1] === finish[0]![0])), `${q} turn-in is reachable`).toBe(true);
    }
    // Once-flags are never shared between two different gifts.
    const flags = all.flatMap(([, steps]) => steps.filter((s) => s[0] === 'give' && typeof s[2] === 'string').map((s) => String(s[2])));
    expect(new Set(flags).size).toBe(flags.length);
    // Quest items found in caves sit in chests that only exist while wanted.
    for (const [cave, chestId, item] of [['cave_01', 'chest_seed', 'heartseed'], ['cave_05', 'chest_ore', 'starmetal'], ['cave_07', 'chest_frostcap', 'frostcap'], ['cave_10', 'chest_lantern', 'soul_lantern']] as const) {
      const c = maps.get(cave)!.entities.find((e) => e.id === chestId);
      expect(c?.props.item, cave).toBe(`item:${item}`);
      expect(String(c?.props.cond), cave).toMatch(/^quest:q_/);
    }
  });

  it('a delivery quest plays end to end and pays exactly once', () => {
    const s = sim(maps, 'wb_house1', 'door');
    const g = s.g;
    expect(g.save.quests.q_wb_pie).toBeUndefined();
    // After the light nobody thinks of pie: it is an errand of the first morning.
    talk(s, 'odette');
    expect(g.save.quests.q_wb_pie).toBeUndefined();
    g.setFlag('has_wand', false);
    talk(s, 'odette');
    expect(g.save.quests.q_wb_pie).toBe('deliver');
    expect(g.save.items.warm_pie).toBe(1);
    // Asking again only reminds: no second pie.
    talk(s, 'odette');
    expect(g.save.items.warm_pie).toBe(1);

    g.enterMap('wb_elder', 'door');
    s.step(2);
    const before = g.save.crowns;
    talk(s, 'maren');
    expect(g.save.quests.q_wb_pie).toBe('done');
    expect(g.save.items.warm_pie).toBe(0);
    expect(g.save.crowns).toBe(before + 25);
    expect(g.flag('q.wb_pie.reward')).toBe(true);
    // Talking again is just chatter.
    talk(s, 'maren');
    talk(s, 'maren');
    expect(g.save.crowns).toBe(before + 25);
    expect(g.save.quests.q_wb_pie).toBe('done');
    g.enterMap('wb_house1', 'door');
    s.step(2);
    talk(s, 'odette');
    expect(g.save.items.warm_pie).toBe(0);
    expect(g.save.quests.q_wb_pie).toBe('done');
  });

  it('a cave quest: offer only after the rift closes, find the item, turn it in once', () => {
    const s = sim(maps, 'lh_elder', 'door');
    const g = s.g;
    talk(s, 'thistlewane');
    expect(g.save.quests.q_lh_seed).toBeUndefined();
    g.setFlag('restored.d01');
    talk(s, 'thistlewane');
    expect(g.save.quests.q_lh_seed).toBe('find');
    g.enterMap('cave_01', 'door');
    s.step(2);
    const chest = g.actor('chest_seed')!;
    expect(chest.off).toBe(false);
    talk(s, 'chest_seed');
    expect(g.save.items.heartseed).toBe(1);
    g.enterMap('lh_elder', 'door');
    s.step(2);
    talk(s, 'thistlewane');
    expect(g.save.quests.q_lh_seed).toBe('done');
    expect(g.save.items.heartseed).toBe(0);
    expect(g.save.crowns).toBe(70);
    expect(g.save.items.potion).toBe(1);
    talk(s, 'thistlewane');
    expect(g.save.crowns).toBe(70);
    expect(g.save.items.potion).toBe(1);
  });

  it('a once-only shop item can be bought a single time', () => {
    const s = sim(maps, 'wb_store', 'door');
    const g = s.g;
    g.save.crowns = 200;
    g.setFlag('met.wb_store_hobb'); // (first he wants to hear about the light)
    const e = g.map.entities.find((x) => x.id === 'hobb')!;
    s.place(e.x, e.y + 1);
    g.p.facing = 'up';
    s.press('interact');
    s.step(4);
    // Hobb asks: Buy or Talk. "Buy" is the first choice.
    expect(g.script.dialog?.options).toEqual(['Buy', 'Talk']);
    s.press('interact');
    s.step(3);
    expect(g.mode).toBe('menu');
    const ui = g.ui as unknown as { items: { label: string; right?: string; act(): void }[] };
    const pick = (): { label: string; right?: string; act(): void } => ui.items.find((i) => i.label === 'Heart Fragment')!;
    expect(pick().right).toBe('90C');
    pick().act();
    expect(g.save.crowns).toBe(110);
    expect(g.save.fragments).toBe(1);
    expect(pick().right).toBe('SOLD');
    pick().act();
    pick().act();
    expect(g.save.crowns).toBe(110);
    expect(g.save.fragments).toBe(1);
    // Ordinary stock can be bought again and again.
    const tonic = (): { act(): void } => ui.items.find((i) => i.label === 'Red Tonic')!;
    tonic().act();
    tonic().act();
    expect(g.save.items.potion).toBe(2);
    expect(g.save.crowns).toBe(50);
    // Too poor now for anything else.
    tonic().act();
    tonic().act();
    expect(g.save.crowns).toBe(20);
    tonic().act();
    expect(g.save.crowns).toBe(20);
  });
});

describe('optional bosses', () => {
  const lairs = CAVE_IDS.map((id) => ({ id, boss: maps.get(id)!.entities.find((e) => e.type === 'boss') })).filter((c) => c.boss);
  for (const { id, boss } of lairs) {
    it(`${String(boss!.props.boss)} in ${id} fights for 20 seconds and pays out once`, () => {
      const s = sim(maps, id, 'door');
      const g = s.g;
      // Step into the lair, a few tiles from the boss.
      s.place(boss!.x - 3, boss!.y + 2);
      s.step(30);
      const a = g.actor('boss')!;
      expect(a.type).toBe('boss');
      expect(g.boss).toBe(a);
      const moves = [{ x: 1, y: 0 }, { x: 0, y: -1 }, { x: -1, y: 0 }, { x: 0, y: 1 }];
      for (let f = 0; f < 1200; f++) {
        g.save.hp = maxHp(g.save);
        if (g.mode !== 'play') break;
        s.step(1, moves[Math.floor(f / 45) % 4]!, f % 40 === 0 ? ['melee'] : f % 40 === 20 ? ['ranged'] : []);
      }
      expect(g.mode).toBe('play');
      expect(a.dead).toBe(false);
      expect(a.state).not.toBe('sleep');
      expect(Number.isFinite(a.x) && Number.isFinite(a.y) && Number.isFinite(a.hp)).toBe(true);

      const drop = String(boss!.props.drop);
      const count = (): number => (drop === 'fragment' ? g.save.fragments : g.save.rings.filter((r) => `ring:${r}` === drop).length);
      expect(count()).toBe(0);
      g.damage(a, 999);
      expect(a.dead).toBe(true);
      expect(g.flag(`${id}.boss`)).toBe(true);
      expect(count()).toBe(1);
      g.damage(a, 999);
      g.kill(a);
      s.skipText();
      expect(count()).toBe(1);
      // Gone for good: coming back finds an empty lair and no second prize.
      g.enterMap(id, 'door');
      s.step(5);
      expect(g.actor('boss')).toBeUndefined();
      s.place(boss!.x - 3, boss!.y + 2);
      s.step(30);
      expect(g.boss).toBeNull();
      expect(count()).toBe(1);
    });
  }
});

describe('every side quest can be finished, and pays once', () => {
  /** `run`: somebody out of doors (his script; where he stands is content-src/world's business). `count`: so many of a thing in his bag. */
  type Step = ['talk', string, string] | ['run', string] | ['flag', string] | ['count', string, number] | ['stones', number];
  const T = (map: string, who: string): Step => ['talk', map, who];
  const F = (flag: string): Step => ['flag', flag];
  const O = (script: string): Step => ['run', script];
  const WALK: Record<string, Step[]> = {
    q_wb_pie: [F('!has_wand'), T('wb_house1', 'odette'), T('wb_elder', 'maren')],
    q_wb_lure: [T('wb_tackle', 'marta'), ['count', 'fish_caught', 5], T('wb_tackle', 'marta')],
    q_wb_dog: [F('met.wb_home_nell.light'), T('wb_home', 'nell'), T('sw_inn', 'tobin'), T('wb_home', 'nell')],
    q_wb_boat: [T('wb_boatshop', 'corwin'), T('lh_shop', 'burrlin'), T('wb_boatshop', 'corwin')],
    q_lh_seed: [F('restored.d01'), T('lh_elder', 'thistlewane'), T('cave_01', 'chest_seed'), T('lh_elder', 'thistlewane')],
    q_lh_burrow: [T('lh_shop', 'burrlin'), F('cave_02.boss'), ['count', 'winter_jar', 1], T('lh_shop', 'burrlin')],
    q_sw_catch: [F('restored.d02'), T('sw_house1', 'garrow'), F('fish.mirror_carp'), T('sw_house1', 'garrow')],
    q_sw_letter: [T('sw_inn', 'brisa'), F('seen.brakka_board'), F('seen.slate_tag'), T('sh_hall', 'brakka'), T('sw_inn', 'brisa')],
    q_sw_festival: [F('restored.d02'), ['stones', 2], T('sw_house1', 'lisbet'), O('town_stillwater_jo'), ['stones', 3], O('town_stillwater_jo'), T('sw_house1', 'lisbet'), F('met.wb_elder_maren'), T('wb_elder', 'maren'), T('lh_elder', 'thistlewane'), T('sw_house1', 'lisbet')],
    q_sh_ore: [T('sh_forge', 'dorrum'), T('cave_05', 'chest_ore'), T('sh_forge', 'dorrum')],
    q_sh_warden: [F('seen.brakka_board'), F('seen.slate_tag'), O('town_stonehaven_granit'), F('cave_06.boss'), O('town_stonehaven_granit'), T('sh_hall', 'brakka')],
    q_sh_stove: [F('restored.d03'), T('sh_forge', 'dorrum'), T('fw_inn', 'hilde'), T('sh_forge', 'dorrum')],
    q_fw_apprentice: [F('restored.d04'), F('seen.brannoch_wand'), T('fw_inn', 'brannoch'), T('su_sage', 'halvenne')],
    q_fw_ice: [T('fw_house1', 'sunniva'), F('fish.frost_pike'), T('fw_house1', 'sunniva')],
    q_su_scarab: [T('su_market', 'zafira'), F('cave_09.boss'), O('town_sunwell_ilse'), T('su_market', 'zafira')],
    q_su_well: [F('restored.d05'), T('su_house1', 'nadim'), T('rb_shop', 'sedge'), O('town_stonehaven_slate'), T('su_house1', 'nadim')],
    q_rb_remedy: [F('met.rb_elder_wenna'), T('rb_elder', 'wenna'), T('cave_07', 'chest_frostcap'), T('rb_elder', 'wenna')],
    q_rb_shadows: [T('rb_house1', 'odalie'), T('cave_10', 'chest_lantern'), T('rb_house1', 'odalie')],
    q_em_eel: [T('em_house1', 'tavin'), F('fish.cinder_eel'), T('em_house1', 'tavin')],
    q_em_quench: [['count', 'guard_coat', 1], T('em_forge', 'valka')],
  };

  it('has a walkthrough for all 20 quests', () => {
    expect(Object.keys(WALK).sort()).toEqual(Object.keys(QUESTS).sort());
  });

  for (const [q, steps] of Object.entries(WALK)) {
    it(q, () => {
      const s = sim(maps, 'wb_home', 'door');
      const g = s.g;
      const go = (map: string, who: string): void => {
        g.enterMap(map, 'door');
        s.step(2);
        talk(s, who);
      };
      const wealth = (): string => JSON.stringify([g.save.crowns, g.save.fragments, [...g.save.rings].sort(), g.save.items, g.save.quests]);
      let before = wealth();
      const opens = steps.findIndex((st) => st[0] === 'talk' || st[0] === 'run');
      const outside = (script: string): void => {
        g.enterMap('wb_home', 'door');
        s.step(2);
        g.run(script);
        s.skipText();
      };
      steps.forEach((st, i) => {
        if (st[0] === 'run') outside(st[1]);
        else if (st[0] === 'flag') g.setFlag(st[1].replace('!', ''), !st[1].startsWith('!'));
        else if (st[0] === 'count') g.save.items[st[1]] = st[2];
        else if (st[0] === 'stones') {
          for (const d of DUNGEONS.slice(0, st[1])) g.save.progress = collectRelic(defeatBoss(acquireSpell(g.save.progress, d.spell), d.id), d.id);
          g.flagVer++;
        }
        else go(st[1], st[2]);
        if (i === opens) expect(g.save.quests[q], `${q} starts`).toBeDefined();
        if (i < steps.length - 1) expect(g.save.quests[q], `${q} not done before the last step`).not.toBe('done');
      });
      expect(g.save.quests[q]).toBe('done');
      expect(wealth(), `${q} gives a reward`).not.toBe(before);
      // Quest items are used up. (Except Oswin's letter: he can read it again, in the menu.)
      expect(g.save.items.oswin_letter ?? 0).toBe(q === 'q_fw_apprentice' ? 1 : 0);
      for (const [id, n] of Object.entries(g.save.items)) if (!['oswin_letter', 'potion', 'tonic_gold', 'bait', 'fish_caught'].includes(id)) expect(n, `${q} leaves no ${id} behind`).toBe(0);
      // Visiting everyone again changes nothing.
      // (They may offer a different quest, but never pay or hand out items again.)
      const purse = (): string => JSON.stringify([g.save.crowns, g.save.fragments, [...g.save.rings].sort(), g.save.items, g.save.quests[q]]);
      before = purse();
      for (const st of steps) if (st[0] === 'run') outside(st[1]); else if (st[0] === 'talk' && !st[1].startsWith('cave_')) go(st[1], st[2]);
      for (const st of steps) if (st[0] === 'run') outside(st[1]); else if (st[0] === 'talk' && !st[1].startsWith('cave_')) go(st[1], st[2]);
      expect(purse()).toBe(before);
    });
  }

  it('townsfolk change their talk when the nearby rift closes', () => {
    const heard = (map: string, who: string, flag: string): [string, string] => {
      const s = sim(maps, map, 'door');
      const said = (): string => {
        // Run chatter after any quest offers have been made.
        let last = '';
        for (let n = 0; n < 4; n++) {
          const e = s.g.map.entities.find((x) => x.id === who)!;
          s.place(e.x, e.y + 1);
          s.g.p.facing = 'up';
          s.press('interact');
          last = '';
          for (let i = 0; i < 200 && s.g.script.active; i++) {
            const d = s.g.script.dialog;
            if (d?.options) s.g.script.choose(s.g, d.options.indexOf('Talk'));
            else {
              if (d) last = d.pages.flat().join(' ');
              s.press('interact');
            }
            s.step(3);
          }
        }
        return last;
      };
      const a = said();
      s.g.setFlag(flag);
      return [a, said()];
    };
    for (const [map, who, flag] of [['lh_house1', 'mosswick', 'restored.d01'], ['sw_shop', 'quill', 'restored.d02'], ['sh_shop', 'kessa', 'restored.d03'], ['fw_inn', 'hilde', 'restored.d04'], ['su_house1', 'sefa', 'restored.d05'], ['rb_shop', 'sedge', 'restored.d06'], ['em_forge', 'bruno', 'restored.d07']] as const) {
      const [a, b] = heard(map, who, flag);
      expect(a, `${who} speaks`).not.toBe('');
      expect(b, `${who} reacts to ${flag}`).not.toBe(a);
    }
  });
});

describe('cave puzzles and spell secrets', () => {
  const enter = (id: string): Sim => {
    const s = sim(maps, id, 'door');
    s.step(2);
    return s;
  };
  const cast = (s: Sim, spell: string, tx: number, ty: number, facing: 'up' | 'down' | 'left' | 'right'): void => {
    s.g.save.spell = spell;
    s.place(tx, ty);
    s.g.p.facing = facing;
    s.step(30); // let the camera slide into the room
    s.place(tx, ty);
    s.g.p.facing = facing;
    s.g.p.cd = {};
    s.g.save.hp = maxHp(s.g.save);
    s.press('spell');
    s.step(40);
    s.g.save.hp = maxHp(s.g.save);
  };
  const open = (s: Sim, id: string): boolean => s.g.actor(id)!.solid === false;

  it('cave_01: Flame burns the roots in front of the fragment', () => {
    const s = enter('cave_01');
    expect(s.g.actor('roots')?.solid).toBe(true);
    cast(s, 'flame', 7, 4, 'down');
    expect(s.g.flag('gone.cave_01.roots')).toBe(true);
    s.place(7, 6);
    s.g.p.facing = 'right';
    s.press('interact');
    s.skipText();
    expect(s.g.save.fragments).toBe(1);
  });

  it('cave_03: two blocks on two plates open the gate; Frost bridges the current', () => {
    const s = enter('cave_03');
    const g = s.g;
    expect(open(s, 'gate')).toBe(false);
    // Push the first block down its column until it rests on plate_a by the wall.
    s.place(3, 1);
    s.step(400, { x: 0, y: 1 });
    expect(g.flag('t.c3_a')).toBe(true);
    // Second block: one push down, then along the row onto plate_b.
    s.place(7, 4);
    s.step(45, { x: 0, y: 1 });
    s.place(8, 6);
    s.step(500, { x: -1, y: 0 });
    expect(g.flag('t.c3_b')).toBe(true);
    s.step(2);
    expect(open(s, 'gate')).toBe(true);
    // The current stops walkers until it is frozen.
    s.place(13, 2);
    s.step(40, { x: 1, y: 0 });
    expect(g.p.x).toBeLessThan(14 * 16);
    cast(s, 'frost', 13, 2, 'right');
    expect(g.terrain(14, 2)).toBe(TERRAIN.ice);
    s.step(50, { x: 1, y: 0 });
    expect(g.p.x).toBeGreaterThan(15 * 16);
  });

  it('cave_06: Telekinesis shoves the heavy block out of the way', () => {
    const s = enter('cave_06');
    const b = s.g.actor('heavy')!;
    s.place(1, 5);
    s.step(60, { x: 0, y: -1 });
    expect(Math.round(b.y / 16)).toBe(4); // too heavy to push by hand
    cast(s, 'telekinesis', 1, 5, 'up');
    expect(Math.round(b.y / 16)).toBe(1);
    s.place(2, 2);
    s.g.p.facing = 'right';
    s.press('interact');
    s.skipText();
    expect(s.g.flag('got.cave_06.chest_secret')).toBe(true);
  });

  it('cave_07 Gale, cave_09 Lightning and cave_11 Flame open their gates', () => {
    let s = enter('cave_07');
    expect(open(s, 'gate')).toBe(false);
    cast(s, 'gale', 13, 2, 'up');
    expect(open(s, 'gate')).toBe(true);
    s = enter('cave_09');
    expect(open(s, 'gate')).toBe(false);
    cast(s, 'lightning', 11, 2, 'up');
    expect(open(s, 'gate')).toBe(true);
    s = enter('cave_11');
    cast(s, 'flame', 2, 2, 'up');
    expect(open(s, 'gate')).toBe(false);
    cast(s, 'flame', 7, 2, 'up');
    expect(open(s, 'gate')).toBe(true);
    // Blink crosses the chasm; walking in only falls.
    cast(s, 'blink', 13, 4, 'right');
    expect(s.g.p.x).toBeGreaterThanOrEqual(16 * 16);
  });

  it('cave_10 Revelation shows its hidden chest, cave_12 wants an echo at the crystal', () => {
    let s = enter('cave_10');
    expect(s.g.actor('chest_secret')!.off).toBe(true);
    cast(s, 'revelation', 12, 6, 'down');
    expect(s.g.actor('chest_secret')!.off).toBe(false);
    s = enter('cave_12');
    expect([open(s, 'gate_in'), open(s, 'gate_out')]).toEqual([false, true]);
    cast(s, 'echo', 14, 5, 'down');
    s.place(13, 1);
    s.g.p.facing = 'left';
    s.press('melee');
    s.step(10);
    expect(open(s, 'gate_in')).toBe(true);
  });

  it('new ring effects change the numbers they describe', async () => {
    const { meleeDamage } = await import('../src/game/player');
    const s = enter('cave_01');
    const g = s.g;
    const base = meleeDamage(g);
    g.save.rings.push('might');
    g.save.equipped = ['might'];
    expect(meleeDamage(g)).toBe(base + 1);
    g.save.equipped = ['brook', 'tides'];
    expect(g.ring('tides')).toBeCloseTo(0.75);
    g.save.equipped = ['focus'];
    g.save.spell = 'flame';
    s.place(2, 4);
    s.step(2);
    s.press('spell');
    expect(g.p.cd.flame).toBeLessThan(1);
    expect(g.p.cd.flame).toBeGreaterThan(0.6);
  });
});
