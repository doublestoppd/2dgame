// What the finds in the world and the interface share: the item on its way
// from the chest to its card, whatever flies to the counters, and the small
// kicks the counters give when it arrives. Read only towards the game.

import { VIEW_H, VIEW_W } from '../../../core/config';
import type { Game } from '../../../game/game';
import { openingActive } from '../../../game/opening';
import { maxHp } from '../../../game/save';
import type { Dialog } from '../../../game/script';
import { always } from '../core';

export type Slot = 'crowns' | 'keys' | 'hearts' | 'spell';

/** Something on its way to the interface, in picture pixels. */
export interface Flyer {
  sprite: string;
  /** An `fx` picture instead of a sprite of the game. */
  fx?: boolean;
  frame: number;
  x0: number; y0: number;
  x1: number; y1: number;
  /** How far the path bows, in pixels, upwards. */
  bow: number;
  scale0: number; scale1: number;
  t: number;
  life: number;
  to: Slot | 'card' | '';
  /** Which heart. */
  n: number;
}

/** The card of a find waits while the thing itself rises: until `until`, unless the player presses on. */
interface Hold { spec: string; until: number; seen: boolean }

/** What the counters still keep back: a thing is counted when it has got there, never before. */
interface Held {
  hearts: { hp: number; max: number; since: number; then: (() => void) | null } | null;
  keys: { n: number; since: number } | null;
  spell: { id: string; was: string; since: number } | null;
}
/** Nothing is kept back longer than this once nobody is bringing it any more. */
const PATIENCE = 70;

export class Rewards {
  /** The save as it was at the end of the last frame: what the counters showed before the find. */
  was = { hp: -1, max: -1, keys: 0, spell: '', map: null as unknown };
  held: Held = { hearts: null, keys: null, spell: null };
  /** Plain words (no card) that wait until the thing they speak of has been seen. */
  hush: { until: number; dialog: Dialog | null } = { until: -1, dialog: null };
  flyers: Flyer[] = [];
  hold: Hold | null = null;
  /** What somebody has just handed him in a scene: a letter from a friend does not come white-hot like treasure. */
  gift = '';
  /** Arrivals the interface has not shown yet. */
  arrived: { slot: Slot; n: number }[] = [];
  constructor(readonly g: Game) {}

  fly(f: Partial<Flyer> & Pick<Flyer, 'sprite' | 'x0' | 'y0' | 'x1' | 'y1' | 'life' | 'to'>): void {
    if (this.flyers.length < 24) this.flyers.push({ frame: 0, bow: 10, scale0: 1, scale1: 1, t: 0, n: 0, ...f });
  }
  /** When the first of the coins now in the air will be at the purse: the number waits for it. */
  purseAt = 0;
  /** Is the slot of the readied spell on the picture (the touch deck shows it elsewhere)? Told by the interface. */
  slotShown = false;
  /** Is somebody still bringing something for this slot? */
  private coming(to: Slot, since: number): boolean {
    return this.hold !== null || this.flyers.some((f) => f.to === to) || (this.g.script.dialog?.item !== undefined) || this.g.feel.tick - since < PATIENCE;
  }
  holdHearts(then: (() => void) | null = null): void {
    if (this.was.hp < 0) return;
    this.held.hearts ??= { hp: this.was.hp, max: this.was.max, since: this.g.feel.tick, then };
    if (then) this.held.hearts.then = then;
    this.held.hearts.since = this.g.feel.tick;
  }
  /** It is there: the row may show it. */
  arrive(to: Slot, n = 0): void {
    if (to === 'hearts') {
      const h = this.held.hearts;
      this.held.hearts = null;
      h?.then?.();
    } else if (to === 'keys') this.held.keys = null;
    else if (to === 'spell') this.held.spell = null;
    if (this.arrived.length < 40) this.arrived.push({ slot: to, n });
  }
  step(): void {
    const s = this.g.save;
    const h = this.held;
    if (this.was.map !== this.g.map) h.hearts = h.keys = h.spell = null;
    // (A blow that falls meanwhile is shown at once.)
    if (h.hearts && s.hp < this.was.hp) h.hearts.hp = Math.max(0, h.hearts.hp - (this.was.hp - s.hp));
    this.was.map = this.g.map;
    this.was.hp = s.hp;
    this.was.max = maxHp(s) / 2;
    this.was.keys = s.keys[this.g.dungeonId] ?? 0;
    this.was.spell = s.spell ?? '';
    for (let i = 0; i < this.flyers.length; i++) {
      const f = this.flyers[i]!;
      if (++f.t < f.life) continue;
      this.flyers.splice(i--, 1);
      if (f.to !== '' && f.to !== 'card') this.arrive(f.to, f.n);
    }
    if (this.hold && this.g.feel.tick >= this.hold.until + 60) this.hold = null;
    if (h.hearts && !this.coming('hearts', h.hearts.since)) this.arrive('hearts');
    if (h.keys && !this.coming('keys', h.keys.since)) this.arrive('keys');
    this.bringSpell();
  }
  /** The new spell drops into its slot when the scene is over and the slot is there to be seen. */
  private bringSpell(): void {
    const w = this.held.spell;
    if (!w || this.g.script.active || this.g.mode !== 'play' || this.hold) return;
    if (this.g.save.spell !== w.id || !this.slotShown || this.g.feel.tick - w.since > 7200) return this.arrive('spell');
    if (this.flyers.some((f) => f.to === 'spell')) return;
    const from = onScreen(this.g, this.g.p.x + 5, this.g.p.y - 6);
    this.fly({ sprite: `icon:spell_${w.id}`, x0: from.x, y0: from.y, x1: SLOT.x, y1: SLOT.y, life: 16, to: 'spell', bow: 14 });
  }
}

let last: Rewards | null = null;
export function rewards(g: Game): Rewards {
  if (last?.g !== g) last = new Rewards(g);
  return last;
}
always((_fx, g) => rewards(g).step());

/** Are the hearts and counters on the picture? (The same rule as in render.ts.) */
export const hudUp = (g: Game): boolean => g.mode === 'play' && (!g.script.active || (g.script.dialog !== null && !g.script.dialog.top && !openingActive(g)));

/** A point of the map in the picture, kept inside it. */
export function onScreen(g: Game, x: number, y: number): { x: number; y: number } {
  return { x: Math.max(6, Math.min(VIEW_W - 6, x - g.cam.x)), y: Math.max(6, Math.min(VIEW_H - 6, y - g.cam.y)) };
}
/** Where the flyers go. */
export const COUNTER = { crowns: { x: VIEW_W - 20, y: 8 }, keys: { x: VIEW_W - 16, y: 17 } } as const;
export const heartAt = (i: number): { x: number; y: number } => ({ x: 8 + (i % 8) * 8, y: 8 + Math.floor(i / 8) * 8 });
/** Middle of the slot of the readied spell. */
export const SLOT = { x: 13, y: VIEW_H - 13 } as const;
/** Middle of the picture on an item card. */
export const CARD_X = VIEW_W / 2;
export const CARD_Y = 81;
