// The only thing the renderer knows about the effects: `effects`. It attaches
// itself to the game, runs one step per frame of play, draws the layers at
// their places in the scene, and keeps an eye on what they cost.

import { UI_SCALE, VIEW_H, VIEW_W } from '../../core/config';
import type { FxEvent } from '../../game/fx/events';
import type { Game } from '../../game/game';
import type { Actor } from '../../game/types';
import type { SpriteOpts } from '../art';
import { airOf, gather } from './ambience';
import { Fx } from './core';
import { Quality } from './quality';
import { makeAhead } from './sprites';

// Every file in effects/ registers itself: a new effect needs no entry anywhere.
import.meta.glob('./effects/*.ts', { eager: true });

/** Steps made up for at most when a slow frame covered several frames of play. */
const CATCH_UP = 6;

class Effects {
  /** False draws the game as it was before (previews and comparisons). */
  on = true;
  private fx: Fx | null = null;
  private game: Game | null = null;
  private last = 0;
  private flashWas = 0;
  private batch: FxEvent[] = [];
  readonly quality = new Quality();

  /** The running effects of a game (made on first use). */
  of(g: Game): Fx {
    if (this.game !== g || !this.fx) {
      if (!this.fx) makeAhead();
      this.game = g;
      this.fx = new Fx();
      this.fx.g = g;
      this.last = g.feel.tick;
      this.fx.setLevel(this.quality.level);
    }
    return this.fx;
  }

  /** Once per drawn frame, before the world is painted. */
  frame(g: Game): void {
    if (!this.on) {
      g.events = null;
      return;
    }
    this.quality.begin();
    const fx = this.of(g);
    g.events ??= [];
    const due = g.feel.tick - this.last;
    if (due > 0) {
      for (let tick = g.feel.tick - Math.min(due, CATCH_UP) + 1; tick <= g.feel.tick; tick++) {
        this.batch.length = 0;
        for (const e of g.events) if (e.tick === tick) this.batch.push(e);
        fx.step(g, this.batch);
      }
      this.last = g.feel.tick;
      g.events.length = 0;
    } else if (due < 0) this.last = g.feel.tick;
    // Flashes the game asks for by itself go through the same guard.
    if (g.flashT > this.flashWas + 0.02 && fx.now - fx.dull > 3) fx.flash('#ffffff', 0.35, 6);
    this.flashWas = g.flashT;
    this.quality.end();
  }

  /** On the floor, under everybody. */
  floor(ctx: CanvasRenderingContext2D, g: Game, cx: number, cy: number): void {
    this.layer(ctx, g, 'floor', cx, cy);
  }
  /** Over everybody, under the tree tops. */
  mid(ctx: CanvasRenderingContext2D, g: Game, cx: number, cy: number): void {
    this.layer(ctx, g, 'mid', cx, cy);
  }
  /** The light of the place, then whatever shines by itself. False when the old darkness has to be drawn instead. */
  light(ctx: CanvasRenderingContext2D, g: Game, cx: number, cy: number): boolean {
    if (!this.on) return false;
    this.quality.begin();
    const fx = this.of(g);
    const air = airOf(g);
    gather(fx, g);
    // (The lowest step of quality keeps the darkness and its pools, and lets the mere glow go.)
    fx.lights.draw(ctx, cx, cy, air.tint, fx.level > 0 ? air.glow : 0);
    fx.draw(ctx, 'over', cx, cy);
    this.quality.end();
    return true;
  }
  private layer(ctx: CanvasRenderingContext2D, g: Game, which: 'floor' | 'mid', cx: number, cy: number): void {
    if (!this.on) return;
    this.quality.begin();
    this.of(g).draw(ctx, which, cx, cy);
    this.quality.end();
  }

  /** Over the hearts and counters. */
  overlay(out: CanvasRenderingContext2D, g: Game, wall: number): void {
    if (!this.on) return;
    this.quality.begin();
    out.save();
    out.scale(UI_SCALE, UI_SCALE);
    this.of(g).paintOver(out, g, wall);
    out.restore();
    this.quality.end();
  }

  /** What bends the finished picture of the world. */
  post(ctx: CanvasRenderingContext2D, g: Game, cx: number, cy: number): void {
    if (!this.on) return;
    this.quality.begin();
    this.of(g).post(ctx, cx, cy);
    this.quality.end();
  }

  /** The sprite options of a creature, bent by the blow it has just taken. */
  body(g: Game, a: Actor, o: SpriteOpts): SpriteOpts {
    return this.on ? this.of(g).body(a, o) : o;
  }

  /** An effect is about to reveal this: not drawn yet. */
  hides(g: Game, a: Actor): boolean {
    return this.on && this.of(g).hides(a);
  }

  /** An effect stands in for the hero just now. */
  heroGone(g: Game): boolean {
    return this.on && this.of(g).gone > this.of(g).now;
  }

  /** He has just come out of a blink: he is seen, though he cannot be hurt. */
  heroSteady(g: Game): boolean {
    return this.on && this.of(g).steady > this.of(g).now;
  }

  /** The same for the hero (see Fx.jolt). */
  hero(g: Game): SpriteOpts | undefined {
    return this.on ? this.of(g).hero() : undefined;
  }

  /** Last of all, over the finished picture: a flash (rare, capped, off with "Reduce flashing"). */
  screen(out: CanvasRenderingContext2D, g: Game): void {
    let color = '#ffffff';
    let amount = 0;
    if (!this.on) amount = g.flashT > 0 ? Math.min(0.7, g.flashT * 4) : 0;
    else {
      const f = this.of(g).flashNow;
      // (What flashes in the world is not seen through a picture that covers it.)
      if (f && g.mode === 'play' && !g.cinema.covers(g)) ({ color, amount } = f);
      const level = this.quality.frame();
      if (level !== this.of(g).level) this.of(g).setLevel(level);
    }
    if (amount <= 0) return;
    out.globalAlpha = amount;
    out.fillStyle = color;
    out.fillRect(0, 0, VIEW_W * UI_SCALE, VIEW_H * UI_SCALE);
    out.globalAlpha = 1;
  }
}
export const effects = new Effects();
