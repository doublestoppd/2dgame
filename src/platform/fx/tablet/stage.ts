// The frame every gift of a tablet is played in (README.md here says how to make one). The game runs the scene
// (src/game/tablet.ts) by the times in src/game/gifts/<spell>.ts; a cinematic only draws what belongs to a moment.
// It never keeps a clock of its own: `s.t` is worked out from the game's time in every frame, so picture and sound
// cannot drift apart, and a scene that is skipped or cut off is over here in the same frame.

import { TILE, VIEW_H, VIEW_W } from '../../../core/config';
import { cellIndex, inBounds, type LayerName } from '../../../core/mapFormat';
import type { Game } from '../../../game/game';
import { cornerOf, footAt, signAt, spellOf, tabletHere } from '../../../game/tablet';
import { GIFTS, type Gift, type GiftId } from '../../../game/tabletgift';
import type { Actor } from '../../../game/types';
import { SIGN, signOfSpell, type Sign } from '../../art/tabletsign';
import { setHush } from '../ambience';
import { on, type Fx, type Point } from '../core';
import { inkOf, RAMPS, type Ramp } from '../palette';

/** A thing of the room that can take part. (x, y) is its middle in map pixels; `name` the tile, or the type of the actor. */
export interface Thing extends Point { name: string; actor: Actor | null }

export class Stage {
  /** Frames since the touch (60 a second), and the frame before: `s.hit(...)` compares the two. */
  t = 0;
  was = -1;
  readonly spell: GiftId;
  readonly gift: Gift;
  readonly ramp: Ramp;
  readonly signs: Sign;
  /** Middle of the sign; the foot of the stone; the top left corner of its picture. */
  readonly sign: Point;
  readonly foot: Point;
  readonly corner: Point;
  /** The hero's feet, and the tip of the wand he holds up. */
  readonly hero: Point;
  readonly tip: Point;
  /** Everything in the picture and in this room, nearest to the hero first. */
  readonly things: Thing[];
  /** Whatever the cinematic wants to remember. Filled by its `begin`. */
  readonly mem: Record<string, number> = {};

  constructor(readonly tablet: Actor, readonly fx: Fx, readonly g: Game) {
    this.spell = spellOf(tablet);
    this.gift = GIFTS[this.spell];
    this.ramp = RAMPS[this.spell];
    this.signs = signOfSpell(this.spell);
    this.sign = signAt(tablet);
    this.foot = footAt(tablet);
    this.corner = cornerOf(tablet);
    this.hero = { x: fx.heroX, y: fx.heroY };
    this.tip = { x: fx.heroX, y: fx.heroY - 20 };
    this.things = thingsOf(g, this.hero);
  }
  /** "Reduce flashing" is on: nothing may blink, and the scene must be as clear without it. */
  get calm(): boolean {
    return this.fx.calm;
  }
  /** Frame of a moment of the table: 'out', 'show', 'fold', 'into', 'end', or one of its own marks. */
  at(name: string): number {
    const g = this.gift as unknown as Record<string, unknown>;
    return Math.round((this.gift.marks?.[name] ?? Number(g[name] ?? 0)) * 60);
  }
  /** How far from one moment to another, 0 to 1. */
  part(from: string, to: string): number {
    const a = this.at(from);
    return Math.max(0, Math.min(1, (this.t - a) / Math.max(1, this.at(to) - a)));
  }
  /** Is this the frame of that moment (or `plus` frames after it)? True exactly once. */
  hit(name: string, plus = 0): boolean {
    const f = this.at(name) + plus;
    return this.was < f && this.t >= f;
  }
  during(from: string, to: string): boolean {
    return this.t >= this.at(from) && this.t < this.at(to);
  }
  every(n: number): boolean {
    return Math.floor(this.t / n) !== Math.floor(this.was / n);
  }
  /** Things of the room by name: `s.all(/torch/)`. */
  all(name: RegExp): Thing[] {
    return this.things.filter((o) => name.test(o.name));
  }
  /** Every lamp of the room, lit or not: brackets on the walls, braziers on the floor. */
  get lamps(): Thing[] {
    return this.all(/^(torch|wall_torch_bracket|lamp_sunk2?|candle_cluster|candle_stubs|lantern_\w+)$/);
  }
  /** A cell of the sign in map pixels. */
  cut(c: { x: number; y: number }): Point {
    return { x: this.corner.x + SIGN.x + c.x, y: this.corner.y + SIGN.y + c.y };
  }
  /** Is there floor (0), a wall (1), water (2) or nothing (3)? */
  ground(x: number, y: number): number {
    return this.fx.ground(x, y);
  }
}

const LAYERS: LayerName[] = ['objects', 'foreground'];
function thingsOf(g: Game, from: Point): Thing[] {
  const out: Thing[] = [], r = g.room, map = g.map;
  const x0 = Math.max(0, Math.floor(g.cam.x / TILE)), y0 = Math.max(0, Math.floor(g.cam.y / TILE));
  for (let y = y0; y <= Math.floor((g.cam.y + VIEW_H - 1) / TILE); y++) for (let x = x0; x <= Math.floor((g.cam.x + VIEW_W - 1) / TILE); x++) {
    if (!inBounds(map, x, y) || (r && (x * TILE < r.x || y * TILE < r.y || x * TILE >= r.x + r.w || y * TILE >= r.y + r.h))) continue;
    const i = cellIndex(map, x, y);
    for (const l of LAYERS) {
      const n = map.palette[map.layers[l][i]! - 1];
      if (n && !n.endsWith('_wall')) out.push({ x: x * TILE + 8, y: y * TILE + 8, name: n, actor: null });
    }
  }
  for (const a of g.actors) {
    if (a.off || a.remove || a.dead || a.type === 'tablet' || a.room !== (r?.id ?? null) || a.x + a.w < g.cam.x || a.y + a.h < g.cam.y || a.x > g.cam.x + VIEW_W || a.y > g.cam.y + VIEW_H) continue;
    out.push({ x: a.x + a.w / 2, y: a.y + a.h / 2, name: a.type, actor: a });
  }
  const far = (p: Point): number => Math.hypot(p.x - from.x, p.y - from.y);
  return out.sort((p, q) => far(p) - far(q));
}

type Draw = (ctx: CanvasRenderingContext2D, s: Stage, cx: number, cy: number) => void;
export interface Cinematic {
  /** How dark the room goes while it lasts (what the picture is multiplied by). Leave it out for the usual dusk. */
  dusk?: string;
  /** Once, at the touch: choose the things that take part. */
  begin?(s: Stage, fx: Fx): void;
  /** Every frame: motes, lights, rings, jolts. */
  step(s: Stage, fx: Fx): void;
  /** Pictures of its own: under everybody; over everybody; and above the dusk, for what shines by itself. */
  floor?: Draw;
  mid?: Draw;
  over?: Draw;
}
const made = new Map<GiftId, Cinematic>();
/** Register the cinematic of a spell. One file each: src/platform/fx/tablet/<spell>.ts, listed in index.ts. */
export function cinematic(id: GiftId, c: Cinematic): void {
  made.set(id, c);
}
export const hasCinematic = (id: GiftId): boolean => made.has(id);

const DUSK = '#8c88aa';
/** Frames that run on after the spell is given: the last motes, the light coming back. */
const AFTER = 12;

on('tabletgift', (e, fx, g) => {
  const a = e.actor;
  const c = a && made.get(spellOf(a));
  if (!a || !c) return;
  const s = new Stage(a, fx, g);
  c.begin?.(s, fx);
  setHush(c.dusk ?? DUSK);
  const life = s.at('end') + AFTER;
  // (Skipped, or cut off from outside: the light of the room is back at once, and nothing more is drawn.)
  const over = (): boolean => (a.state !== 'gift' && s.t < s.at('into')) || s.t >= life || s.t < s.was || a.remove || tabletHere(g) !== a;
  fx.act(life * 3, () => {
    s.was = s.t;
    s.t = Math.round((g.time - Number(a.d.gift)) * 60);
    if (over()) {
      setHush(null);
      return false;
    }
    if (s.hit('into')) setHush(null);
    c.step(s, fx);
    return undefined;
  });
  // The wand he holds up: bare wood until the spell is in it, and from then on its tip shines in its colour.
  // (Also after the scene, for as long as he holds it: the spell goes from there to its card.)
  const holds = (): boolean => g.script.poses.get('player')?.name === 'hold';
  fx.act(3600, () => (over() && !(s.t >= s.at('into') && holds() && tabletHere(g) === a) ? false : undefined), (ctx, cx, cy) => {
    if (s.t < s.at('fold') || !holds()) return;
    const x = Math.round(s.tip.x - cx), y = Math.round(s.tip.y - cy), full = s.t >= s.at('into');
    for (let i = 1; i < 6; i++) {
      ctx.fillStyle = '#4a2f26';
      ctx.fillRect(x + i - 1, y + i, 2, 1);
      ctx.fillStyle = '#c08a58';
      ctx.fillRect(x + i - 1, y + i - 1, 2, 1);
    }
    ctx.fillStyle = inkOf(s.ramp[full ? 2 : 3]!);
    ctx.fillRect(x - 2, y - 1, 4, 2);
    ctx.fillRect(x - 1, y - 2, 2, 4);
    ctx.fillStyle = full ? '#ffffff' : inkOf(s.ramp[1]!);
    ctx.fillRect(x - 1, y - 1, 2, 2);
  }, 'over');
  for (const layer of ['floor', 'mid', 'over'] as const) {
    const draw = c[layer];
    if (draw) fx.act(life * 3, () => (over() ? false : undefined), (ctx, cx, cy) => draw(ctx, s, cx, cy), layer);
  }
});
