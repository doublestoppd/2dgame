// When the scenes of the story play that are not simply walked into: on leaving a dungeon, on the next quiet screen, and
// at a doorstep he has come to on his own feet. (Before a stone is taken: beforeStone in bossend.ts.)

import { hasSpell, isDungeonComplete } from '../core/progression';
import type { MapEntity } from '../core/mapFormat';
import { DUNGEONS, SCRIPTS } from './data';
import type { Game } from './game';
import { openingActive } from './opening';

/** Seconds a screen of the world has to have been quiet before a scene that is waiting plays there. */
export const QUIET = 0.8;
/** The scene of the second stone of a pair; what plays at the third pair hangs on the crypt and on the number of stones. */
const pairFlag = (tier: number): string => `seen.story_tier_${tier}`;

/**
 * He has just come out of a dungeon: which scene plays, or '' for none. Sets every flag that says "he has been told":
 * `seen.after_d0N` for each finished dungeon and `seen.story_tier_N` for each finished pair, whichever scene it is that
 * tells him, and the scene's own `seen.<script>`.
 */
export function exitScene(g: Game, was: string): string {
  const pr = g.save.progress;
  const news = DUNGEONS.filter((d) => isDungeonComplete(pr, d.id) && !g.flags.has(`seen.after_${d.id}`)).map((d) => d.id);
  for (const d of news) g.setFlag(`seen.after_${d}`);
  for (const { tier } of DUNGEONS) if (DUNGEONS.every((d) => d.tier !== tier || isDungeonComplete(pr, d.id))) g.setFlag(pairFlag(tier));
  // (Which door he came out of, for as long as he is on this map: a scene that waits may say a word about it.)
  g.setFlag(`t.from_${was}`);
  const play = (id: string): string => {
    if (!SCRIPTS[id]) return '';
    g.setFlag(`seen.${id}`);
    return id;
  };
  // He has read what the old man wrote in the crypt, and comes out with it, stone or no stone.
  if (was === 'd06' && g.flags.has('seen.lab') && !g.flags.has('seen.quarrel')) return play('quarrel');
  // Out again with the first spell, and the stone still in there: that is worth a word as well.
  if (hasSpell(pr, 'flame') && pr.dungeons.d01?.bossDefeated !== true && !g.flags.has('seen.flame_out')) return play('flame_out');
  const now = news.includes(was) ? was : news[news.length - 1];
  if (now === undefined) return '';
  switch (g.relics) {
    case 2: return play('story_tier_1');
    case 4:
      // Up at the tower somebody sits with the dog. What the stones have to show waits for the next quiet screen.
      if (now !== 'd04') return play('story_tier_2');
      g.setFlag('pending.story_tier_2');
      return play('after_d04');
    case 7: return play('story_seven');
    case 8:
      for (const id of pendingScenes(g)) g.setFlag(`pending.${id}`, false);
      return play('story_tier_4');
    default: return play(`after_${now}`);
  }
}

/** Scenes that wait for a quiet moment: the flags `pending.<script>`. */
export function pendingScenes(g: Game): string[] {
  const out: string[] = [];
  for (const f of g.flags) if (f.startsWith('pending.') && SCRIPTS[f.slice(8)]) out.push(f.slice(8));
  return out.sort();
}

/** Play a waiting scene now. False when none waits. */
export function playPending(g: Game): boolean {
  const id = pendingScenes(g)[0];
  if (id === undefined || g.script.active) return false;
  g.setFlag(`pending.${id}`, false);
  g.run(id);
  return true;
}

/** Is this one of the holes in the world: the front door of a dungeon, or the light at the fishing spot? */
export const isGateway = (e: { id: string }): boolean => /^to_(?:d0\d|veil)$/.test(e.id);

/** From the evening at the hole until the light is whole again it is evening everywhere on this side: the picture is tinted (render.ts). */
export const isEvening = (g: Game): boolean => g.map.properties.world === true && g.flags.has('seen.evening') && !g.flags.has('veil.stabilised');

export class Beats {
  /** The screen on which the scene that waits was first put off: it plays on another one. */
  private home = '';
  private quietT = 0;
  private ver = -1;
  private any = false;
  /** Triggers with `armed` that he has stood outside of, on this screen, or walked up to from another. */
  private ready = new Set<string>();

  /** A map was entered: whoever stands on a doorstep now was put there. */
  entered(): void {
    this.ready.clear();
    this.quietT = 0;
    this.ver = -1;
  }

  /** A new game, or one that is taken up again. */
  reset(): void {
    this.home = '';
    this.entered();
  }

  /** He has walked over the edge of the screen: a doorstep right behind it counts. */
  crossed(g: Game): void {
    for (const t of this.armedHere(g)) this.ready.add(t.id);
  }

  private armedHere(g: Game): MapEntity[] {
    return g.triggers.filter((t) => t.props.armed === true && g.roomAt((t.x + t.w / 2) * 16, (t.y + t.h / 2) * 16) === g.room);
  }

  /** May this trigger go off? Once a frame for each trigger he does not stand in, `outside` is called. */
  armed(t: MapEntity): boolean {
    return t.props.armed !== true || this.ready.has(t.id);
  }
  outside(g: Game, t: MapEntity): void {
    if (t.props.armed === true && !this.ready.has(t.id) && this.armedHere(g).includes(t)) this.ready.add(t.id);
  }

  /** Every frame of play. True when a scene has begun. */
  update(g: Game, dt: number): boolean {
    if (this.ver !== g.flagVer) {
      this.ver = g.flagVer;
      this.any = pendingScenes(g).length > 0;
      if (!this.any) this.home = '';
    }
    if (!this.any || g.map.properties.world !== true || !g.room || openingActive(g)) return false;
    const here = `${g.map.id}.${g.room.id}`;
    if (this.home === '') this.home = here;
    const p = g.p;
    const quiet = here !== this.home && !g.slide && !g.fade && !g.boss && !p.dead && !p.swim && !p.hop && p.fallT <= 0 && p.raftId === '' && g.hostiles(g.room.id) === 0 && !g.sceneWaiting(g.room.id);
    this.quietT = quiet ? this.quietT + dt : 0;
    return this.quietT >= QUIET && playPending(g);
  }
}

/**
 * A game taken up again between Vaelkor's surrender and the credits goes on by itself: on the way home, at the question,
 * or, once that is answered (["decide", id]), with the last scene. Nobody is asked twice. '' when there is nothing open.
 */
export function unfinished(g: Game): string {
  if (!g.flags.has('veil.stabilised') || g.flags.has('ending_seen')) return '';
  if (chosen(g) !== '') return 'ending_last';
  return g.save.spawn === 'from_veil' ? 'veil_choice' : 'veil_finale';
}

/** What he decided by the lake: "release", "union", or '' before that. */
export const chosen = (g: Game): string => (g.flags.has('ending.release') ? 'release' : g.flags.has('ending.union') ? 'union' : '');
