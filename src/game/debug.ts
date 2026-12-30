// Debug helpers behind the DEBUG screen (Pause -> Debug). They change the
// current save like any other play does, so use a spare save for testing.
// The cheat switches themselves (Game.cheats) are never saved.

import { PLAYER, TILE } from '../core/config';
import { TERRAIN } from '../core/mapFormat';
import { acquireSpell, collectRelic, completedTiers, defeatBoss, isDungeonComplete } from '../core/progression';
import { pendingScenes } from './beats';
import { BOSSES } from './bossapi';
import { DUNGEONS, RINGS, SPELL_ORDER } from './data';
import type { Game } from './game';
import { dropOpening } from './opening';
import type { Room } from './types';
import { BASE_HP, FRAGMENTS_PER_HEART, maxHp } from './save';

export interface BossSpot {
  /** Boss id (key of BOSSES). */
  boss: string;
  name: string;
  map: string;
  entity: string;
  x: number;
  y: number;
  flag: string;
  kind: 'boss' | 'miniboss' | 'final' | 'optional';
  /** Dungeon the fight belongs to ('' outside dungeons). */
  dungeon: string;
}

/** Every boss fight placed on any map, in story order. */
export function bossSpots(g: Game): BossSpot[] {
  const out: BossSpot[] = [];
  for (const [id, m] of g.maps) {
    for (const e of m.entities) {
      if (e.type !== 'boss') continue;
      const boss = String(e.props.boss ?? '');
      const own = String(e.props.dungeon ?? '');
      const inDungeon = String(m.properties.dungeon ?? '');
      const kind = own !== '' ? 'boss' : inDungeon !== '' ? 'miniboss' : boss === 'vaelkor' ? 'final' : 'optional';
      out.push({ boss, name: BOSSES[boss]?.name ?? boss, map: id, entity: e.id, x: e.x, y: e.y, flag: String(e.props.flag ?? ''), kind, dungeon: own || inDungeon });
    }
  }
  const rank = (s: BossSpot): string => `${s.kind === 'optional' ? 'z' : s.kind === 'final' ? 'y' : s.dungeon}${s.kind === 'miniboss' ? 0 : 1}${s.map}`;
  return out.sort((a, b) => rank(a).localeCompare(rank(b)));
}

/** Mark a dungeon as finished: spell learned, boss beaten, relic taken. */
export function completeDungeon(g: Game, id: string): void {
  const def = DUNGEONS.find((d) => d.id === id);
  if (!def) return;
  let p = acquireSpell(g.save.progress, def.spell);
  p = collectRelic(defeatBoss(p, id), id);
  g.save.progress = p;
  if (!g.save.spell) g.save.spell = def.spell;
  g.setFlag(`restored.${id}`);
  for (const s of bossSpots(g)) if (s.dungeon === id && s.flag !== '') g.setFlag(s.flag);
}

/** The guardian is back, and with it everything that hangs on it (src/game/bossend.ts). The spell and the keys stay. */
function reopenDungeon(g: Game, id: string): void {
  const p = g.save.progress;
  g.save.progress = { ...p, dungeons: { ...p.dungeons, [id]: { ...p.dungeons[id]!, bossDefeated: false, riftClosed: false, relicCollected: false } } };
  const tier = DUNGEONS.find((d) => d.id === id)?.tier ?? 0;
  for (const f of [`restored.${id}`, `seen.after_${id}`, `seen.story_tier_${tier}`]) g.setFlag(f, false);
  storyUpTo(g);
}

/** What has been said by the time he has this many stones (and, for the crypt, whether he has been in there). */
function toldBy(g: Game): Record<string, boolean> {
  const n = g.relics;
  const crypt = isDungeonComplete(g.save.progress, 'd06');
  return {
    'seen.lab': crypt, 'seen.quarrel': crypt, 'seen.next_door': crypt && n >= 6, 'seen.story_seven': n >= 7,
    'seen.last_door': n >= 8, 'seen.last_bell': n >= 8, 'bell.last': n >= 8,
    // (Never set by a jump, only taken back: the last evening is there to be walked into.)
    ...(n < 8 ? { 'seen.ball': false, 'seen.evening': false } : {}),
  };
}

/** Bring the flags of the main story in step with the stones, so that a jump lands in a story that could have come to this. */
export function storyUpTo(g: Game): void {
  for (const id of pendingScenes(g)) g.setFlag(`pending.${id}`, false);
  for (const [f, on] of Object.entries(toldBy(g))) g.setFlag(f, on);
}

/** Give the wand and finish every dungeon of the tiers before `tier`. */
export function grantUpToTier(g: Game, tier: number): void {
  g.setFlag('has_wand');
  if (isDungeonComplete(g.save.progress, 'd01') || tier > 1) giveVest(g);
  for (const d of DUNGEONS) if (d.tier < tier && !isDungeonComplete(g.save.progress, d.id)) completeDungeon(g, d.id);
  // The talks that follow each finished tier count as heard, or they would play one by one on leaving later dungeons.
  const done = completedTiers(DUNGEONS, g.save.progress);
  for (let t = 1; t <= done; t++) g.setFlag(`seen.story_tier_${t}`);
  for (const d of DUNGEONS) if (isDungeonComplete(g.save.progress, d.id)) g.setFlag(`seen.after_${d.id}`);
  storyUpTo(g);
  // A hero this far along has found hearts on the way: 3 plus one for each finished tier (never fewer than the save already has).
  g.save.fragments = Math.max(g.save.fragments, heartsForTiers(done) * FRAGMENTS_PER_HEART - (BASE_HP / 2) * FRAGMENTS_PER_HEART);
}

/** Hearts a debug jump starts with after `tiers` finished tiers: 3, 4, 5, 6, 7. */
export function heartsForTiers(tiers: number): number {
  return BASE_HP / 2 + Math.max(0, tiers);
}

/** The cork vest: whatever lies past dungeon 1 may need swimming. */
export function giveVest(g: Game): void {
  g.save.items.cork_vest = 1;
  g.setFlag('has_vest');
}

export function giveSpell(g: Game, spell: string): void {
  g.save.progress = acquireSpell(g.save.progress, spell);
  if (!g.save.spell) g.save.spell = spell;
}

function takeSpell(g: Game, spell: string): void {
  const p = g.save.progress;
  g.save.progress = { ...p, spells: p.spells.filter((s) => s !== spell) };
  if (g.save.spell === spell) g.save.spell = g.save.progress.spells[0] ?? null;
}

function arrive(g: Game, map: string, spawn: string): boolean {
  if (!g.maps.has(map)) return false;
  dropOpening(g);
  g.script.abort(g);
  g.fade = null;
  g.save.hp = maxHp(g.save);
  g.enterMap(map, spawn);
  g.mode = 'play';
  return true;
}

/** Go to a dungeon's front door with everything earned before it. */
export function gotoDungeon(g: Game, id: string): boolean {
  const def = DUNGEONS.find((d) => d.id === id);
  if (!def) return false;
  grantUpToTier(g, def.tier);
  if (id === 'd02') completeDungeon(g, 'd01');
  if (id !== 'd01') giveVest(g);
  return arrive(g, `${id}_f1`, 'entrance');
}

/** The open tile of a waiting scene's trigger that lies farthest from the boss, or null. */
function sceneEdge(g: Game, spot: BossSpot, room: Room | null): [number, number] | null {
  let best: [number, number] | null = null;
  let far = 0;
  for (const t of g.triggers) {
    if (!g.triggerReady(t)) continue;
    for (let y = t.y; y < t.y + t.h; y++) {
      for (let x = t.x; x < t.x + t.w; x++) {
        if (g.roomAt(x * TILE + 8, y * TILE + 8) !== room || g.terrain(x, y) !== TERRAIN.floor || g.blocked(x * TILE + 3, y * TILE + 8, PLAYER.hitboxW, PLAYER.hitboxH, 'player')) continue;
        // Farthest up or down the room first, then nearest to its middle line.
        const d = Math.abs(y - spot.y) * 100 - Math.abs(x - spot.x);
        if (d > far) {
          far = d;
          best = [x, y];
        }
      }
    }
  }
  return best;
}

/**
 * Go straight to a boss fight. Earlier tiers are finished, a main boss also
 * gets its own dungeon's spell (the fight needs it), the final boss gets all
 * eight, and the boss is revived if it was already beaten.
 */
export function gotoBoss(g: Game, spot: BossSpot): boolean {
  const def = DUNGEONS.find((d) => d.id === spot.dungeon);
  if (spot.kind === 'final') grantUpToTier(g, 99);
  else if (spot.kind === 'optional') {
    g.setFlag('has_wand');
    giveVest(g);
  } else if (def) {
    grantUpToTier(g, def.tier);
    if (def.id !== 'd01') giveVest(g);
    if (spot.kind === 'boss') {
      giveSpell(g, def.spell);
      g.save.spell = def.spell;
      g.setFlag(`bosskey.${def.id}`);
      // The whole of it once more: the stone back in its seal, the gateway open, the ring dead, the dog's news unsaid.
      reopenDungeon(g, def.id);
    }
    // The miniboss once more, and its tablet asleep: the spell goes back into the stone.
    if (spot.kind === 'miniboss') takeSpell(g, def.spell);
  }
  if (spot.flag !== '') g.setFlag(spot.flag, false);
  if (!arrive(g, spot.map, 'entrance') && !arrive(g, spot.map, 'door')) return false;
  // Stand a few tiles from the boss, inside its room, on open floor.
  const boss = g.actor(spot.entity);
  const room = g.roomAt(spot.x * TILE + 8, spot.y * TILE + 8);
  const seen = new Set<string>([`${spot.x},${spot.y}`]);
  let frontier: [number, number, number][] = [[spot.x, spot.y, 0]];
  let best: [number, number, number] | null = null;
  while (frontier.length > 0) {
    const next: [number, number, number][] = [];
    for (const [x, y, d] of frontier) {
      const k = g.terrain(x, y);
      const open = k === TERRAIN.floor && !g.blocked(x * TILE + 3, y * TILE + 8, PLAYER.hitboxW, PLAYER.hitboxH, 'player', boss ?? null);
      const below = y > spot.y ? 1 : 0; // prefer facing the boss from below
      if (open && d >= 3 && (!best || d + below > best[2])) best = [x, y, d + below];
      if (d >= 5) continue;
      for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]] as const) {
        const nx = x + dx;
        const ny = y + dy;
        const key = `${nx},${ny}`;
        if (seen.has(key) || g.terrain(nx, ny) === TERRAIN.solid) continue;
        if (room && !(nx * TILE >= room.x && ny * TILE >= room.y && nx * TILE < room.x + room.w && ny * TILE < room.y + room.h)) continue;
        seen.add(key);
        next.push([nx, ny, d + 1]);
      }
    }
    frontier = next;
  }
  // A scene still to be played on the way in (Vaelkor's throne): arrive on the near edge of its trigger, so it
  // plays before the fight and not in the middle of it.
  const scene = g.sceneWaiting(boss?.room ?? null) ? sceneEdge(g, spot, room) : null;
  const [px, py] = scene ?? best ?? [spot.x, spot.y + 2, 0];
  g.p.x = g.p.safeX = px * TILE + (TILE - PLAYER.hitboxW) / 2;
  g.p.y = g.p.safeY = py * TILE + TILE - PLAYER.hitboxH;
  g.p.facing = py > spot.y ? 'up' : py < spot.y ? 'down' : px > spot.x ? 'left' : 'right';
  g.room = g.roomAt(g.p.x + 5, g.p.y + 4);
  g.roomT = 0;
  g.transitionArmed = true;
  g.snapCamera();
  return true;
}

export function giveAllSpells(g: Game): void {
  g.setFlag('has_wand');
  for (const s of SPELL_ORDER) giveSpell(g, s);
}

export function giveAllRings(g: Game): void {
  for (const id of Object.keys(RINGS)) if (!g.save.rings.includes(id)) g.save.rings.push(id);
}

export function wakeAllWaystones(g: Game): void {
  for (const m of g.maps.values()) for (const e of m.entities) if (e.type === 'waystone') g.setFlag(`ws.${e.id}`);
  g.save.fog = '1'.repeat(g.save.fog.length);
}

/** Named places to jump to: the start, every waystone, the Veil. */
export function places(g: Game): { name: string; map: string; spawn: string }[] {
  const out = [{ name: 'Start (Willowbrook)', map: g.opts.startMap, spawn: g.opts.startSpawn }];
  for (const [id, m] of g.maps) for (const e of m.entities) if (e.type === 'waystone') out.push({ name: String(e.props.name ?? e.id), map: id, spawn: `at_${e.id}` });
  if (g.maps.has('veil')) out.push({ name: 'The Shattered Veil', map: 'veil', spawn: 'entrance' });
  if (g.maps.has('veil_citadel')) out.push({ name: "Vaelkor's Citadel", map: 'veil_citadel', spawn: 'entrance' });
  return out;
}

export function gotoPlace(g: Game, map: string, spawn: string): boolean {
  g.setFlag('has_wand');
  if (spawn !== g.opts.startSpawn) giveVest(g);
  return arrive(g, map, spawn);
}
