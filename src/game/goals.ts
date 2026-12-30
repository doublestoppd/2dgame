// The one thing the main story asks for next, worked out from the state of the
// game (never stored, so it cannot go stale). It is the entry pinned to the
// top of the quest log, the "Goal" mark on the world map and the short notice
// when it changes. The texts are written for somebody who has not played for
// a week: who or what, where that is, and nothing about how to do it.

import type { MapEntity } from '../core/mapFormat';
import { hasSpell, isDungeonComplete, isTierUnlocked } from '../core/progression';
import { pendingScenes } from './beats';
import { DUNGEONS } from './data';
import type { Game } from './game';
import { openingStage } from './opening';
import { inPicture, tabletHere, tabletOf } from './tablet';

export interface Goal {
  id: string;
  title: string;
  text: string;
  /** Entity of the world map the mark goes on ('' = none): a town, or the area where there is no town near. */
  target: string;
}

/**
 * The gateways in the order the story suggests them. The first two are closed
 * in this order (the second lies under deep water, and the cork vest comes in
 * between); of each later pair either may be closed first, and the first one
 * here is the one the game points at (docs/STORY.md).
 */
interface Place {
  id: string;
  /** What the goal is called, and where the place is. */
  title: string;
  name: string;
  /** The name in short, for "Get the stone out of ...". */
  short: string;
  where: string;
  target: string;
}
const PLACES: readonly Place[] = [
  { id: 'd01', title: 'Close the gateway near Leafhollow', name: 'the Overgrown Sanctuary', short: 'the Sanctuary', where: 'just northeast of Leafhollow, a village in the woods northwest of Willowbrook', target: 'poi_leafhollow' },
  { id: 'd02', title: 'Close the gateway near Stillwater', name: 'the Sunken Palace', short: 'the Palace', where: 'out in the lake by Stillwater, a town northeast of Willowbrook', target: 'poi_stillwater' },
  { id: 'd03', title: 'Close the gateway near Stonehaven', name: 'the Forgotten Mines', short: 'the Mines', where: 'just east of Stonehaven, a town in the mountains north of Stillwater', target: 'poi_stonehaven' },
  { id: 'd04', title: 'Close the gateway near Frostwick', name: 'the Whispering Tower', short: 'the Tower', where: 'just north of Frostwick, a village in the snow west of Stonehaven', target: 'poi_frostwick' },
  { id: 'd05', title: 'Close the gateway near Sunwell', name: 'the Buried Citadel', short: 'the Citadel', where: 'just northeast of Sunwell, a town in the desert east of Stillwater', target: 'poi_sunwell' },
  { id: 'd06', title: 'Close the gateway near Reedbank', name: 'the Hollow Crypt', short: 'the Crypt', where: 'just southeast of Reedbank, a village in the marsh west of Willowbrook', target: 'poi_reedbank' },
  { id: 'd07', title: 'Close the gateway near Emberstead', name: 'the Shattered Fortress', short: 'the Fortress', where: 'just east of Emberstead, a town by the volcano south of Sunwell', target: 'poi_emberstead' },
  { id: 'd08', title: 'Close the gateway in the far east', name: 'the Fractured Temple', short: 'the Temple', where: 'in the far east of the land, well past Stonehaven and the Forgotten Mines', target: 'poi_d08' },
];

/** Between the first gateway and the second: somebody has to get him out onto the lake. */
const VEST: Goal = {
  id: 'vest', title: 'Find a way out onto the lake', target: 'poi_stillwater',
  text: "The next gateway is in the Sunken Palace, out in the lake at Stillwater, a town northeast of Willowbrook. You can't swim. The harbormaster might know what to do. That's Jo, on the breakwater south of town.",
};
/** As long as nobody has lit the beacon on the breakwater. It says the same: that there is something to light he finds out there. */
const BEACON: Goal = { ...VEST, id: 'beacon' };

/** He has the vest, and the boy it was lent for is still out there. */
const ROOK: Goal = {
  id: 'rook', title: 'Bring Rook back', target: 'poi_stillwater',
  text: "Harbormaster Jo's son is stuck on the rocks in his little boat, just off the breakwater south of Stillwater. You've got the cork vest on now.",
};

/** Has the hero begun this dungeon: learned its spell, or seen more of it than the way in? */
function started(g: Game, id: string): boolean {
  if (hasSpell(g.save.progress, DUNGEONS.find((d) => d.id === id)?.spell ?? '')) return true;
  let rooms = 0;
  for (const f of g.flags) if (f.startsWith(`vis.${id}_`)) rooms++;
  return rooms > 2;
}

/** The gateway to go to next: a stone left behind first, then the one already begun, then the suggested one. */
export function nextGateway(g: Game): { place: Place; left: boolean } | null {
  const pr = g.save.progress;
  const open = PLACES.filter((p) => {
    const d = DUNGEONS.find((o) => o.id === p.id);
    return d !== undefined && isTierUnlocked(DUNGEONS, pr, d.tier) && !isDungeonComplete(pr, p.id);
  });
  const left = open.find((p) => pr.dungeons[p.id]?.bossDefeated === true);
  if (left) return { place: left, left: true };
  const here = open.find((p) => p.id === g.dungeonId);
  const place = here ?? open.find((p) => started(g, p.id)) ?? open[0];
  return place ? { place, left: false } : null;
}

function openingGoal(g: Game): Goal | null {
  switch (openingStage(g)) {
    case null: return null;
    case 'fight': return { id: 'op.fight', title: 'Stay alive', text: "Something came out of the light at your fishing spot. You've got the old man's wand.", target: 'poi_breach' };
    case 'after': return { id: 'op.after', title: 'Talk to {dog}', text: "Something happened to him.", target: 'poi_breach' };
    default: return { id: 'op.fish', title: 'Go fishing with {dog}', text: 'Your fishing spot is by the lake, just east of Willowbrook. {dog} knows the way.', target: 'fishing_breach' };
  }
}

function endGoal(g: Game): Goal {
  if (g.flags.has('ending_seen')) return { id: 'end', title: 'Go fishing', target: '', text: 'The hole at your fishing spot is still open, if you want to visit.' };
  const base = { target: 'poi_breach' };
  // (On the way home, and until the last scene is over, one scene follows the other: this is only read in the quest log.)
  if (g.flags.has('veil.stabilised')) return { ...base, id: 'lake', title: 'Go home', text: 'The lake is just east of Willowbrook.' };
  // Whoever has gone home in between is told the way back in.
  const over = g.map?.id.startsWith('veil') === true ? '' : ' The way over there is the hole at your fishing spot, just east of Willowbrook.';
  if (g.flags.has('veil.vaelkor')) return { ...base, id: 'veil.mend', title: 'Go down to the light', text: `All eight stones belong in it.${over}` };
  if (g.flags.has('veil.gate_seen')) return { ...base, id: 'veil.throne', title: 'Find Vaelkor', text: `He's at the very top of the citadel.${over}` };
  if (g.flags.has('veil.arrived')) return { ...base, id: 'veil.citadel', title: 'Find Vaelkor', text: `He's in the citadel, north past the big light.${over}` };
  return { ...base, id: 'back', title: 'Take the stones back', text: 'Go through the hole Vaelkor made at your fishing spot, just east of Willowbrook. All eight stones belong on the other side.' };
}

/** The main goal right now. {hero} and {dog} are already filled in. */
export function mainGoal(g: Game): Goal {
  const goal = openingGoal(g) ?? gatewayGoal(g) ?? endGoal(g);
  const fill = (t: string): string => t.replace(/\{hero\}/g, g.save.hero).replace(/\{dog\}/g, g.save.dog);
  return { ...goal, title: fill(goal.title), text: fill(goal.text) };
}

function gatewayGoal(g: Game): Goal | null {
  // Back to the dog first: he has something to say before the next one.
  const tier = DUNGEONS.find((d) => d.id === g.dungeonId)?.tier ?? 0;
  if (tier > 0 && isDungeonComplete(g.save.progress, g.dungeonId)) {
    const pair = DUNGEONS.filter((d) => d.tier === tier).every((d) => isDungeonComplete(g.save.progress, d.id));
    if (!g.flags.has(pair ? `seen.story_tier_${tier}` : `seen.after_${g.dungeonId}`)) {
      return { id: 'out', title: 'Go back outside to {dog}', text: "{dog}'s waiting outside.", target: '' };
    }
  }
  // Something is waiting to be told: that comes before the next one.
  if (g.dog && pendingScenes(g).length > 0) return { id: 'talk', title: 'Talk to {dog}', text: "He's right behind you.", target: '' };
  const next = nextGateway(g);
  if (!next) return null;
  const { place: p, left } = next;
  if (p.id === 'd02' && !left && g.dungeonId === '') {
    if (!g.canSwim) return g.flags.has('beacon_stillwater') ? VEST : BEACON;
    if (g.flags.has('vest_scene') && !g.flags.has('rook_home')) return ROOK;
  }
  // With the last stone goes the last gateway: the bell beside it comes first.
  const bell = g.relics === DUNGEONS.length - 1 && !g.flags.has('bell.last') ? ' Ring the bell first.' : '';
  // (Still in there with it: the stone is a few steps away.)
  if (left && p.id === g.dungeonId) {
    if (bell) return { id: `pick.${p.id}`, title: 'Ring the bell first', text: "It's on the wall by the stone. The people on the other side will hear it, and they can get off their land in time.", target: '' };
    return { id: `pick.${p.id}`, title: 'Touch the stone', text: `You can take the stone now. That shuts the gateway in ${p.name}.`, target: '' };
  }
  if (left) return { id: `left.${p.id}`, title: 'Go back for the stone', text: `You left the stone in ${p.name}, ${p.where}.${bell}`, target: p.target };
  // The miniboss is down, and the spell is still in the stone in its room: whoever walked past it is sent back.
  const tablet = tabletOf(g, p.id);
  if (tablet?.state === 'waiting') {
    const where = tablet.name === '' ? 'where you had the fight' : `in the room called the ${tablet.name.replace(/^The /, '')}`;
    if (g.dungeonId === p.id) {
      const here = g.map.id === tablet.map && g.room?.id === tablet.room;
      return { id: `${here ? 'touch' : 'tablet'}.${p.id}`, title: here ? 'Touch the glowing tablet' : 'Go back to the glowing tablet', text: `The big stone tablet ${here ? '' : `${where} `}has lit up. Touch it.`, target: '' };
    }
    return { id: `tablet.${p.id}`, title: 'Go back to the glowing tablet', text: `The big stone tablet has lit up in ${p.name}, ${p.where}. Touch it.`, target: p.target };
  }
  // Halfway through he counts them. (Nothing about the dog: it is true before the quarrel and after it.)
  if (g.relics >= 4) {
    const last = g.relics === DUNGEONS.length - 1;
    return { id: p.id, title: `Get the ${last ? 'last ' : ''}stone out of ${p.short}`, text: `${g.relics} of ${DUNGEONS.length} stones. It's in ${p.name}, ${p.where}.${bell}`, target: p.target };
  }
  // (The very first one also says what the hero is looking for in there.)
  const first = p.id === 'd01' && g.relics === 0;
  return { id: p.id, title: p.title, text: first ? `Take the stone that holds it open. It's in ${p.name}, an old ruin ${p.where}.` : `It's in ${p.name}, ${p.where}.`, target: p.target };
}

/** The world map, whichever map the hero is on. */
export function worldOf(g: Game) {
  for (const m of g.maps.values()) if (m.properties.world === true) return m;
  return null;
}

/** Where the goal's mark goes on the world map, or null. */
export function goalSpot(g: Game): MapEntity | null {
  const { target } = mainGoal(g);
  return target === '' ? null : (worldOf(g)?.entities.find((e) => e.id === target) ?? null);
}

// ------------------------------------------------------- where he is, seen from the goal
/** Where the hero is on the world map (in tiles): on it, or by the door he went in at. Null where that means nothing (the Veil). */
export function heroSpot(g: Game): [number, number] | null {
  if (g.map.properties.world === true) return [Math.floor((g.p.x + 5) / 16), Math.floor((g.p.y + 4) / 16)];
  const w = worldOf(g);
  if (!w || inVeil(g)) return null;
  const at = (id: string): [number, number] | null => {
    const e = w.entities.find((o) => o.id === id);
    return e ? [e.x, e.y] : null;
  };
  for (const t of g.transitions) {
    const spot = t.props.targetMap === w.id ? at(String(t.props.targetSpawn)) : null;
    if (spot) return spot;
  }
  return g.dungeonId === '' ? null : at(`poi_${g.dungeonId}`);
}
export const inVeil = (g: Game): boolean => g.map.id.startsWith('veil');

/** The place itself the goal is about: the gateway, not the town beside it. */
function placeSpot(g: Game): [number, number] | null {
  const id = mainGoal(g).id;
  const gate = /d0\d/.exec(id)?.[0];
  const e = (gate ? worldOf(g)?.entities.find((o) => o.id === `poi_${gate}`) : null) ?? goalSpot(g);
  return e ? [e.x, e.y] : null;
}

/** So near (in tiles) a place counts as "here": about two screens. */
const NEAR = 22;
/** Is the hero near this place of the world map ("willowbrook", "d03", "breach": the entity poi_<id>)? In a house of the town he is. */
export function nearPlace(g: Game, id: string): boolean {
  const here = heroSpot(g);
  const e = worldOf(g)?.entities.find((o) => o.id === `poi_${id}`);
  return here !== null && e !== undefined && Math.hypot(here[0] - e.x, here[1] - e.y) <= NEAR;
}

const POINTS = ['east', 'southeast', 'south', 'southwest', 'west', 'northwest', 'north', 'northeast'] as const;
/** Which way the goal is from where the hero stands, in words that fit after "It's ...". */
export function wayWords(g: Game): string {
  const from = heroSpot(g);
  const to = placeSpot(g);
  if (!from || !to) return 'not far from here';
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const d = Math.hypot(dx, dy);
  if (d < 7) return 'right here';
  const point = POINTS[(Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8]!;
  return d <= NEAR ? `just ${point} of here` : d > 75 ? `a long way ${point} of here` : `${point} of here`;
}
/** The direction itself, for the dog's nose. */
export function wayAngle(g: Game): number | null {
  const from = heroSpot(g);
  const to = placeSpot(g);
  return from && to && Math.hypot(to[0] - from[0], to[1] - from[1]) >= 7 ? Math.atan2(to[1] - from[1], to[0] - from[0]) : null;
}

/** Watches the goal during play and hands the interface a short notice when it is a new one. */
export class GoalWatch {
  /** Notice waiting to be shown (the interface takes it). */
  note = '';
  /** The goal last announced ('' once it is out of date): a notice still up for another one goes away. */
  title = '';
  private last = '';
  private t = 0;
  /** Seconds until the notice comes. */
  private hold = 0;

  /** A game was begun or continued: the goal is announced afresh. */
  reset(): void {
    this.last = '';
    this.note = '';
    this.hold = 0;
    this.t = 0;
  }

  update(g: Game, dt: number): void {
    // (Looked at a few times a second: it only changes with the story.)
    if (this.hold > 0 && (this.hold -= dt) <= 0) this.note = this.title;
    this.t -= dt;
    if (this.t > 0) return;
    this.t = 0.4;
    const goal = mainGoal(g);
    if (goal.id === this.last) return;
    // (The spell of the tablet is in the wand: what he was after before is still the same, and no news.)
    const known = goal.id === /^(?:touch|tablet)\.(\w+)$/.exec(this.last)?.[1] || (goal.id === 'vest' && this.last === 'beacon') || goal.id === 'lake';
    this.last = goal.id;
    if (known) {
      this.title = this.note = '';
      this.hold = 0;
      return;
    }
    // The first fight speaks for itself, and so does a stone that hangs there free and calls, or a tablet that glows where he sees it.
    const stone = goal.id.startsWith('touch.') ? tabletHere(g) : undefined;
    this.title = goal.id === 'op.fight' || goal.id.startsWith('pick.') || (stone && inPicture(stone, g)) ? '' : goal.title;
    // (The way out is a ring of light. Only whoever does not walk to it is told.)
    this.hold = goal.id === 'out' ? 7 : 0;
    this.note = this.hold > 0 ? '' : this.title;
  }
}
