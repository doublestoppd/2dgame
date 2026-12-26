// Ways that open: a key that turns, leaves that slide apart, a chest that
// drops out of nowhere, a gateway that closes for good, the stone it leaves
// behind. A door is small and quick; the gateway and the stone are the two
// greatest moments of a dungeon and take their time.

import { TILE, VIEW_H } from '../../../core/config';
import type { Game } from '../../../game/game';
import { DOOR_LIT, lookOf } from '../../../game/looks';
import type { Actor } from '../../../game/types';
import { drawSprite } from '../../art';
import { drawTile } from '../../renderer';
import { FEEL } from '../../../game/fx/feel';
import { always, on, type Fx } from '../core';
import { inkOf, RAMPS, ramp, type Ramp } from '../palette';
import type { Spray } from '../particles';
import { RAYS, raysOf, STONE } from './art';
import { rewards } from './state';
import { dim } from './finds';

const DUST: Spray = { ramp: RAMPS.dust, shape: 'puff', speed: [10, 36], up: [3, 14], grav: -5, drag: 0.06, life: [16, 32], size: [4, 1], jitter: 3 };
const BRASS: Spray = { ramp: RAMPS.gold, shape: 'streak', speed: [50, 120], up: [20, 70], z: [4, 8], grav: 300, drag: 0.15, life: [10, 20], size: [4, 1], layer: 'over' };
const CRUMB: Spray = { ramp: ramp('#e6dcc4', '#b5a688', '#6b6470'), shape: 'chip', speed: [6, 26], up: [10, 40], z: [12, 20], grav: 360, drag: 0.4, life: [26, 44], size: [2.4, 1], bounce: 0.3 };
const HOPE: Spray = { ramp: ramp('#fff6d0', '#ffe9a8', '#d2c07a', '#7f9a6a'), shape: 'dot', speed: [0, 5], up: [6, 16], grav: -1, life: [60, 110], size: [2, 1], sway: 4, layer: 'over' };

// ------------------------------------------------------------------- doors
interface Picture { id: string; frame: number }
/** The closed door as it was seen last: its own picture, or the emblem that has just lit up. */
function closed(a: Actor, g: Game): Picture {
  const door = a.twin ?? a;
  const lock = String(door.props.lock ?? 'key');
  if (lock === 'cond') {
    const l = lookOf(door, g);
    if (l && l.frame !== 1) return { id: l.id, frame: l.frame };
    return { id: String(door.d.art ?? 'door:cond'), frame: 0 };
  }
  return { id: door.sprite, frame: 0 };
}
const OPENING = 11;
/** Colours of what opens a door by itself: they light its emblem and the floor before it. */
const SIGNS: Record<string, Ramp> = { torch: RAMPS.flame.slice(0, 4), conduit: RAMPS.lightning, turbine: RAMPS.gale, mechanism: RAMPS.telekinesis };
/** The leaves slide into the wall (a grille goes up), light in the gap first. `wait` frames after now. */
function leaves(fx: Fx, a: Actor, p: Picture, wait: number, r: Ramp, OPEN = OPENING): void {
  const x = a.x;
  const y = a.y;
  const lift = p.id === 'door:shutter';
  fx.act(wait + OPEN, (t) => {
    if (t !== wait + 1) return;
    for (const s of [0, TILE]) fx.spray(DUST, 2, x + s, y + 14);
    fx.spray(CRUMB, 3, x + 8, y + 8);
  }, (ctx, cx, cy, t0) => {
    const t = t0 - wait;
    const k = Math.max(0, t / OPEN);
    const gone = Math.round((OPEN > OPENING ? k ** 1.4 : k * k) * (lift ? TILE : TILE / 2));
    const X = Math.round(x - cx);
    const Y = Math.round(y - cy);
    const half = (left: number, w: number, dx: number, dy: number): void => {
      ctx.save();
      ctx.beginPath();
      ctx.rect(X + left, Y, w, TILE);
      ctx.clip();
      drawSprite(ctx, p.id, p.frame, X + dx, Y + dy);
      ctx.restore();
    };
    if (lift) half(0, TILE, 0, -gone);
    else {
      half(0, TILE / 2 - gone, -gone, 0);
      half(TILE / 2 + gone, TILE / 2 - gone, gone, 0);
    }
    if (t > 0 && t < OPEN * 0.75 && !lift) {
      ctx.fillStyle = inkOf(r[t < OPEN * 0.3 ? 0 : 1]!);
      ctx.fillRect(X + TILE / 2 - gone - 1, Y + 1, 1, TILE - 2);
      ctx.fillRect(X + TILE / 2 + gone, Y + 1, 1, TILE - 2);
    }
  }, 'floor');
}

/** Doors a key is turning in right now: their leaves wait for it. */
let turning = { tick: -99, x: 0, y: 0, wait: 0, r: RAMPS.gold as Ramp };
on('unlock', (e, fx, g) => {
  const great = e.kind === 'boss';
  const reach = 7;
  const turn = great ? 14 : 5;
  turning = { tick: e.tick, x: e.x, y: e.y, wait: reach + turn, r: great ? RAMPS.breach : RAMPS.gold };
  const sprite = great ? 'icon:bosskey' : 'keyicon';
  const size = great ? 16 : 8;
  const x0 = fx.heroX;
  const y0 = fx.heroY - 14;
  void g;
  fx.act(reach + turn, (t) => {
    if (t === reach) fx.play('find:glint', e.x, e.y, { every: 2, layer: 'over' });
    if (t === reach + 2) fx.spray(BRASS, great ? 9 : 5, e.x, e.y);
    if (great && t === reach + 6) fx.ring(e.x, e.y, 4, 20, 12, RAMPS.gold, { thick: 2, flat: 1, layer: 'over' });
  }, (ctx, cx, cy, t) => {
    const k = Math.min(1, t / reach);
    const x = x0 + (e.x - x0) * k;
    const y = y0 + (e.y - y0) * k - Math.sin(k * Math.PI) * 7;
    drawSprite(ctx, sprite, 0, Math.round(x - size / 2 - cx), Math.round(y - size / 2 - cy), { grow: t < reach ? undefined : t < reach + 3 ? [-4, 0] : [0, 0], flip: t >= reach + 3 });
    if (great && t > reach + 3) {
      // Light runs down the seam from the keyhole.
      const h = Math.min(8, t - reach - 3);
      ctx.fillStyle = '#e0c2ff';
      ctx.fillRect(Math.round(e.x - cx) - 1, Math.round(e.y - cy) - h, 2, h * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(e.x - cx), Math.round(e.y - cy) - h, 1, h * 2);
    }
  }, 'over');
  fx.light(e.x, e.y, great ? 40 : 22, 8, great ? '#c77dff' : '#ffd25a', reach + turn + 12, { hold: 0.7 });
  fx.later(reach + turn, () => {
    if (great) {
      fx.spray(BRASS, 6, e.x, e.y);
      for (const s of [-10, -4, 4, 10]) fx.spray(DUST, 3, e.x + s, e.y + 8, Math.sign(s), 0.3);
      return;
    }
    // The padlock drops and rolls aside.
    let z = 6;
    let v = 0.9;
    let x = e.x;
    // Aside, and never onto his feet: at a door in a side wall it is thrown on past the door.
    const beside = Math.abs(e.x - x0) > Math.abs(e.y - y0 - 14);
    const roll = beside ? Math.sign(e.x - x0) * 0.5 : 0.62;
    const down = beside ? -9 : 0;
    fx.act(beside ? 30 : 42, (t) => {
      v -= 0.13;
      z += v;
      if (z <= 0) {
        z = 0;
        v = v < -0.8 ? -v * 0.45 : 0;
      } else x += roll;
      if (beside && t === 14) fx.spray(DUST, 2, x, e.y + 8 + down);
    }, (ctx, cx, cy, t) => {
      if (t > (beside ? 20 : 30) && t % 4 < 2) return;
      fx.cell(ctx, 'find:padlock', 1, x, e.y + 9 + down * Math.min(1, t / 12) - z, 0, 0, cx, cy);
    }, 'mid');
  });
});

on('open', (e, fx, g) => {
  const a = e.actor;
  if (!a) return;
  const door = a.twin ?? a;
  // (A door torn between two worlds swings in its own way.)
  if (door.d.art === 'obstacle:barrier:rift') return;
  if (e.tick - turning.tick <= 1 && Math.abs(turning.x - e.x) + Math.abs(turning.y - e.y) < 24) return leaves(fx, a, closed(a, g), turning.wait - (e.tick - turning.tick), turning.r);
  // (Its emblem lights up first, see looks.ts; when that is over the leaves move.)
  const lit = String(door.props.lock ?? '') === 'cond';
  if (!lit) return leaves(fx, a, closed(a, g), 0, RAMPS.gold);
  // From the first frame: it catches light, and so does the floor before it.
  const kind = /door:cond:(\w+)/.exec(String(door.d.art ?? ''))?.[1] ?? '';
  const r = SIGNS[kind] ?? RAMPS.gold;
  const side = fx.heroY > a.y + 14 ? 1 : fx.heroY < a.y - 2 ? -1 : 0;
  const px = e.x + (side === 0 ? Math.sign(fx.heroX - e.x) * 14 : 0);
  const py = e.y + (side === 0 ? 3 : side * 14);
  fx.light(e.x, e.y, 34, 20, inkOf(r[1]!), 34, { hold: 0.6 });
  fx.act(30, null, (ctx, cx, cy, t) => {
    // The emblem flares in its own colour, then burns; light lies on the floor.
    const X = Math.round(e.x - cx);
    const Y = Math.round(e.y - cy);
    const w = Math.min(9, 3 + t) - Math.max(0, t - 24);
    const f = Math.min(12, 2 + t) - Math.max(0, (t - 22) * 2);
    ctx.fillStyle = inkOf(r[2]!);
    const PX = Math.round(px - cx);
    const PY = Math.round(py - cy);
    for (let j = -5; j <= 5; j++) {
      const q = Math.round(f * Math.sqrt(Math.max(0, 1 - (j / 5.5) ** 2)));
      for (let i = -q; i <= q; i++) if ((PX + i + PY + j) % 2 === 0 && (Math.abs(i) < q * 0.6 || (PY + j) % 2 === 0)) ctx.fillRect(PX + i, PY + j, 1, 1);
    }
    if (t > 17) return;
    ctx.fillStyle = inkOf(r[t < 4 ? 0 : 1]!);
    for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) for (let i = Math.max(5, w - 3); i <= w; i++) ctx.fillRect(X + ax * i, Y + ay * i, 1, 1);
    if (t < 3) ctx.fillRect(X - 3, Y - 3, 6, 6);
  }, 'mid');
  fx.play('find:wink', e.x + 4, e.y - 4, { every: 3, layer: 'over', delay: 4 });
  let pic = closed(a, g);
  fx.act(90, () => {
    const since = g.time - Number(door.d.openAt ?? -9);
    if (since < DOOR_LIT - 0.02) {
      pic = closed(a, g);
      return undefined;
    }
    if (since < 2) leaves(fx, a, pic, 0, r, 16);
    return false;
  });
});
on('shut', (e, fx, g) => {
  // It falls to: down in four frames, a squash, dust from under it and crumbs from above. (It is solid from the first of them.)
  const land = (): void => {
    for (const s of [-7, 0, 7]) fx.spray(DUST, 2, e.x + s, e.y + 8);
    fx.spray(CRUMB, 5, e.x, e.y + 2);
  };
  const a = e.actor;
  if (!a || (a.twin ?? a).d.art === 'obstacle:barrier:rift') return land();
  const FALL = 4;
  const pic = closed(a, g);
  fx.hide(a, FALL + 3);
  fx.act(FALL + 3, (t) => {
    if (t === FALL) land();
  }, (ctx, cx, cy, t) => {
    const z = t < FALL ? Math.round(14 * (1 - (t / FALL) ** 2)) : 0;
    drawSprite(ctx, pic.id, pic.frame, Math.round(a.x - cx), Math.round(a.y - cy) - z, { grow: z > 0 ? [0, 3] : [2, -2] });
  }, 'mid');
});

// ----------------------------------------------------------------- secrets
const seen = (a: Actor): boolean => a.props.hidden === true || a.props.phase !== undefined;
on('appear', (e, fx, g) => {
  const a = e.actor;
  // (What Revelation or Rift shows belongs to them, and a falling bridge makes its own noise.)
  if (!a || seen(a) || g.revealT > 0 || a.props.falls === true || /phase:|is:revealed/.test(String(a.props.cond ?? ''))) return;
  if (e.kind === 'chest' && g.map.entities.some((o) => o.type === 'bound' && o.props.for === a.id)) {
    // It stood there all along, held by chains: they fall away in dust, and it shines.
    for (const s of [-6, 6]) fx.spray(DUST, 5, e.x + s, e.y + 7, s, 0);
    fx.ring(e.x, e.y + 6, 5, 24, 14, RAMPS.gold, { thick: 2, flat: 0.6, layer: 'floor' });
    fx.light(e.x, e.y, 36, 14, '#ffe9a8', 30, { hold: 0.4 });
    fx.play('find:glint', e.x + 5, e.y - 5, { every: 3, layer: 'over' });
    return;
  }
  if (e.kind === 'chest') {
    // It drops out of the air, bounces once, and shines: well done.
    const SIGN = 7;
    const FALL = 11;
    fx.hide(a, SIGN + FALL + 8);
    // First a sign on the floor where it will land.
    fx.play('find:wink', e.x, e.y + 5, { every: 2, layer: 'over' });
    fx.light(e.x, e.y, 40, 14, '#ffe9a8', 46, { hold: 0.5 });
    fx.act(SIGN + FALL + 9, (t0) => {
      const t = t0 - SIGN;
      if (t === FALL) {
        for (const s of [-6, 6]) fx.spray(DUST, 4, e.x + s, e.y + 7, s, 0);
        fx.ring(e.x, e.y + 6, 5, 26, 14, RAMPS.gold, { thick: 2, flat: 0.6, layer: 'floor' });
      }
      if (t === FALL + 7) fx.play('find:glint', e.x + 5, e.y - 5, { every: 3, layer: 'over' });
    }, (ctx, cx, cy, t0) => {
      const t = t0 - SIGN;
      if (t0 < SIGN + 5) {
        // Four corners that close in on the spot.
        const o = 13 - Math.min(5, t0);
        ctx.fillStyle = t0 < 3 ? '#ffffff' : '#ffe9a8';
        for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
          const mx = Math.round(e.x - cx) + sx * o;
          const my = Math.round(e.y + 3 - cy) + sy * Math.round(o * 0.7);
          ctx.fillRect(sx < 0 ? mx : mx - 3, my, 4, 1);
          ctx.fillRect(mx, sy < 0 ? my : my - 2, 1, 3);
        }
      }
      if (t < 0) {
        const w = 3 + t0;
        ctx.fillStyle = 'rgba(31,26,36,0.4)';
        ctx.fillRect(Math.round(a.x - cx) + 8 - w, Math.round(a.y - cy) + 14, w * 2, 2);
        return;
      }
      const k = t / FALL;
      const z = t < FALL ? 34 * (1 - k * k) : Math.max(0, 5 - (t - FALL - 3) ** 2 * 0.5);
      const X = Math.round(a.x - cx);
      const Y = Math.round(a.y - cy);
      ctx.fillStyle = 'rgba(31,26,36,0.4)';
      const w = t < FALL ? 4 + Math.round(k * 8) : 12;
      ctx.fillRect(X + 8 - w / 2, Y + 14, w, 2);
      drawSprite(ctx, a.sprite, a.frame, X, Math.round(Y - z), { grow: t < FALL ? [-2, 3] : t < FALL + 2 ? [4, -4] : undefined });
    }, 'mid');
    return;
  }
  if (e.kind === 'patch') return rise(fx, g, a);
  if (e.kind === 'enemy') {
    // Another one has been waiting for this: dust bursts from the spot, and there it stands.
    fx.spray(DUST, 12, e.x, a.y + a.h);
    fx.ring(e.x, a.y + a.h, 3, 20, 12, RAMPS.dust, { thick: 2, flat: 0.6, layer: 'floor' });
    return;
  }
  if (e.kind === 'pickup' || e.kind === 'keepsake') {
    // A small sibling of the chest: a short drop, one bounce, a glint.
    const H = [[6, 0], [7, 3]] as const;
    fx.hide(a, 14);
    fx.act(14, (t) => {
      if (t === 6) {
        fx.spray(DUST, 3, e.x, a.y + 13);
        fx.ring(e.x, a.y + 12, 2, 13, 9, RAMPS.gold, { thick: 1, flat: 0.6, layer: 'floor' });
      }
      if (t === 12) fx.play('find:glint', e.x + 3, e.y - 3, { every: 3, layer: 'over' });
    }, (ctx, cx, cy, t) => {
      const q = (t - H[0][0]) / H[1][0];
      const z = t < 6 ? 10 * (1 - (t / 6) ** 2) : Math.max(0, H[1][1] * 4 * q * (1 - q));
      ctx.fillStyle = 'rgba(31,26,36,0.35)';
      ctx.fillRect(Math.round(a.x - cx) + 5, Math.round(a.y - cy) + 13, 6, 1);
      drawSprite(ctx, a.sprite, a.frame, Math.round(a.x - cx), Math.round(a.y - z - cy), { flash: t < 2, grow: t < 6 ? [-2, 2] : t < 8 ? [2, -3] : undefined });
    }, 'mid');
  }
});

/** Ground comes up out of the dark: each piece from below with a bright edge, one after the other away from the hero, dust along the rim, one thump at the end. */
function rise(fx: Fx, g: Game, a: Actor): void {
  const cells: { x: number; y: number; d: number }[] = [];
  for (const [i, p] of g.patch) if (p.by === a) cells.push({ x: (i % g.map.width) * TILE, y: Math.floor(i / g.map.width) * TILE, d: 0 });
  if (cells.length === 0 || cells.length > 60) return;
  const far = (c: { x: number; y: number }): number => Math.hypot(c.x + 8 - fx.heroX, c.y + 8 - fx.heroY);
  cells.sort((p, q) => far(p) - far(q));
  cells.forEach((c, i) => (c.d = Math.min(24, i * 3)));
  const tile = g.patch.values().next().value ? [...g.patch.values()].find((p) => p.by === a)!.tile : '';
  if (tile === '') return;
  const UP = 7;
  const end = cells[cells.length - 1]!.d + UP;
  fx.hide(a, end + 1);
  const seat = (x: number, y: number): boolean => cells.some((c) => c.x === x && c.y === y);
  fx.act(end + 5, (t) => {
    for (const c of cells) {
      if (t !== c.d + UP - 1) continue;
      for (const [ox, oy] of [[-TILE, 0], [TILE, 0], [0, -TILE], [0, TILE]] as const) if (!seat(c.x + ox, c.y + oy)) fx.spray(DUST, 2, c.x + 8 + ox / 2, c.y + 8 + oy / 2, Math.sign(ox), Math.sign(oy));
    }
    if (t === end) {
      const m = cells[cells.length - 1]!;
      fx.play('find:wink', m.x + 8, m.y + 8, { every: 3, layer: 'over' });
      fx.spray(CRUMB, 4, m.x + 8, m.y + 14);
    }
  }, (ctx, cx, cy, t) => {
    for (const c of cells) {
      const q = t - c.d;
      if (q < 0) continue;
      const X = Math.round(c.x - cx);
      const Y = Math.round(c.y - cy);
      const low = Math.max(0, Math.round(4 * (1 - q / UP)));
      if (t < end) {
        // (Out of a hole: what is below its own edge is not seen yet.)
        ctx.save();
        ctx.beginPath();
        ctx.rect(X, Y, TILE, TILE);
        ctx.clip();
        drawTile(ctx, tile, 0, X, Y + low, TILE);
        if (low > 1) {
          ctx.fillStyle = 'rgba(31,26,36,0.45)';
          ctx.fillRect(X, Y + low, TILE, TILE);
        }
        ctx.restore();
      }
      if (q < UP + 4 && q >= 0) {
        ctx.fillStyle = q < UP ? '#fff2a8' : '#e6c88a';
        if (!seat(c.x, c.y + TILE)) ctx.fillRect(X, Y + TILE - 1, TILE, 1);
        if (!seat(c.x, c.y - TILE)) ctx.fillRect(X, Y + low, TILE, 1);
        if (!seat(c.x - TILE, c.y)) ctx.fillRect(X, Y + low, 1, TILE - low);
        if (!seat(c.x + TILE, c.y)) ctx.fillRect(X + TILE - 1, Y + low, 1, TILE - low);
      }
    }
  }, 'floor');
}

// ------------------------------------------------------------- the gateway closes
/**
 * Seconds of game time: when the body has gone it stands open, is torn three times, folds to a slit, and is gone with the
 * slam of boss_down_* (0.9 s after the hush; the stop and the slow time before it are part of `u` as well).
 */
const GATE = { open: 0.24, pull: 1.1, shut: 1.34 };
const GATE_FROM = FEEL.bossDown.hush + 0.9 - GATE.shut;
const EDGE = [inkOf(RAMPS.breach[1]!), inkOf(RAMPS.breach[2]!), inkOf(RAMPS.breach[3]!), '#3b1a63', '#160b28'] as const;
/** Half width and half height of the hole at `u` seconds. */
function gateSize(u: number): [number, number] {
  if (u < GATE.open) {
    const k = u / GATE.open;
    return [15 * k * (1.5 - 0.5 * k), 21 * k * (1.5 - 0.5 * k)];
  }
  if (u < GATE.pull) {
    // It holds, and is wrenched smaller, three times.
    const k = ((u - GATE.open) / (GATE.pull - GATE.open)) * 3;
    const n = Math.floor(k);
    const f = Math.min(1, (k - n) * 3);
    const s = 1 - (n + f) * 0.2 + (f < 1 ? 0 : Math.max(0, 0.05 * Math.sin((k - n) * 20)));
    return [15 * s, 21 * (1 - (1 - s) * 0.45)];
  }
  const k = Math.min(1, (u - GATE.pull) / (GATE.shut - GATE.pull));
  return [6 * (1 - k) ** 2 + 0.6, 15 + k * 12];
}
on('gateway', (e, fx, g) => {
  const { x, y } = e;
  const t0 = g.time + GATE_FROM;
  let shut = false;
  let lit = false;
  fx.act(400, (t) => {
    const u = g.time - t0;
    if (u < 0) return undefined;
    if (!lit) {
      lit = true;
      fx.sound('portal');
      fx.light(x, y, 66, 30, '#b06af0', 90, { hold: 0.8 });
    }
    if (u < GATE.shut) {
      const [w, h] = gateSize(u);
      if (t % 2 === 0) {
        // Everything loose is drawn into it, turning as it goes.
        const a = fx.rr(0, Math.PI * 2);
        const far = 34 + fx.r() * 22;
        const born = g.time;
        fx.trail(() => {
          const k = (g.time - born) / 0.42;
          if (k >= 1 || g.time - t0 > GATE.shut) return null;
          const d = far * (1 - k * k);
          const b = a + k * 2.2;
          return { x: x + Math.cos(b) * d, y: y + Math.sin(b) * d * 0.8 };
        }, t % 4 === 0 ? RAMPS.breach : RAMPS.riftB, 6, { width: 2, layer: 'over' });
      }
      if (t % 13 === 0 && u > GATE.open) {
        const a = fx.rr(0, Math.PI * 2);
        fx.arc(x + Math.cos(a) * w, y + Math.sin(a) * h, x + Math.cos(a) * (w + 20), y + Math.sin(a) * (h + 12), 8, RAMPS.breach, { jag: 5 });
      }
      return undefined;
    }
    if (!shut) {
      shut = true;
      fx.sound('slam');
      closedFor(fx, x, y);
    }
    return false;
  }, (ctx, cx, cy, t) => {
    const u = g.time - t0;
    if (u < 0 || u >= GATE.shut) return;
    const [w, h] = gateSize(u);
    const X = Math.round(x - cx);
    const Y = Math.round(y - cy);
    for (let j = -Math.ceil(h); j <= h; j++) {
      const c = Math.sqrt(Math.max(0, 1 - (j * j) / (h * h)));
      const wob = u < GATE.pull ? Math.sin(t * 0.45 + j * 0.5) * 1.4 * c : 0;
      const half = w * c;
      const row = (r: number, col: string): void => {
        if (r < 0.5) return;
        ctx.fillStyle = col;
        ctx.fillRect(Math.round(X - r + wob), Y + j, Math.max(1, Math.round(r * 2)), 1);
      };
      if (c <= 0) continue;
      row(half + 2, EDGE[2]);
      row(half + 1, u > GATE.pull ? '#ffffff' : EDGE[1]);
      row(half - 1, ((j + (t >> 1)) & 3) === 0 ? EDGE[2] : EDGE[3]);
      row(half - 4, EDGE[4]);
      // A swirl in the depth.
      if (half > 7 && ((j * 3 + (t >> 1) * 2) & 7) < 2) {
        ctx.fillStyle = EDGE[2];
        ctx.fillRect(Math.round(X + wob + Math.sin(j * 0.45 + t * 0.12) * (half - 6)), Y + j, 3, 1);
      }
    }
  }, 'floor'); // (Behind everyone, the hero beside it included.)
});
/** The slit is gone. A cut of light, one great ring, and then the room breathes: warm motes rise where the violet was. */
function closedFor(fx: Fx, x: number, y: number): void {
  fx.act(9, null, (ctx, cx, cy, t) => {
    const X = Math.round(x - cx);
    const Y = Math.round(y - cy);
    const h = [30, 38, 30, 20, 12, 6][Math.min(5, t)]!;
    const w = [18, 40, 54, 44, 24, 10][Math.min(5, t)]!;
    ctx.fillStyle = t < 3 ? '#ffffff' : EDGE[0];
    ctx.fillRect(X - (t < 2 ? 1 : 0), Y - h, t < 2 ? 3 : 1, h * 2);
    ctx.fillRect(X - w, Y - (t < 2 ? 1 : 0), w * 2, t < 2 ? 3 : 1);
  }, 'over');
  // (The guardian's end had the flash and the shock: here one ring over the floor is enough, and the script's own flash is left out.)
  fx.dull = fx.now + 2;
  fx.ring(x, y, 6, 80, 30, RAMPS.breach, { thick: 4, flat: 0.7, layer: 'floor' });
  fx.light(x, y, 60, 30, '#ffe9a8', 48, { hold: 0.2 });
  for (let i = 0; i < 6; i++) fx.later(4 + i * 3, () => fx.spray(CRUMB, 2, x + fx.rr(-60, 60), y + fx.rr(-30, 40)));
  for (let i = 0; i < 14; i++) fx.later(12 + i * 5, () => fx.spray(HOPE, 1, x + fx.rr(-58, 58), y + fx.rr(-40, 44)));
}

// ------------------------------------------------------- the stone the guardian leaves
const greeted = new WeakSet<Actor>();
const GLOW: Spray = { ramp: STONE, shape: 'dot', speed: [0, 4], up: [10, 20], grav: -2, life: [36, 60], size: [2, 1], sway: 2, jitter: 6, layer: 'over' };
let stoneNews = -9999;
/** The camera has begun to look for it. */
let looked = false;
on('gateway', (e) => {
  stoneNews = e.tick;
  looked = false;
});
always((fx, g) => {
  if (g.dungeonId === '') return;
  for (const a of g.actors) {
    if (a.type !== 'relic' || a.d.shown !== true || a.d.hid === true || a.remove) continue;
    const x = a.x + 8;
    const y = a.y + 5;
    const news = !greeted.has(a) && g.feel.tick - stoneNews < 3600;
    // It is not there until the light has brought it: when the camera gets to it, or when he does.
    const here = !g.script.active || (looked && !g.slide);
    if (g.script.camTarget) looked = true;
    if (news && !(here && fx.seen(x, y, -6))) {
      fx.hide(a, 4);
      continue;
    }
    if (!fx.seen(x, y, -6)) continue;
    // It breathes, quietly, until somebody takes it.
    if (fx.now % 26 === 0) fx.spray(GLOW, 1, x, y + 6);
    if (!news) continue;
    greeted.add(a);
    fx.hide(a, 9);
    // The first time it is seen: a shaft of light comes down on it.
    fx.act(76, (t) => {
      if (t === 8) fx.ring(x, a.y + 13, 4, 34, 20, STONE, { thick: 3, flat: 0.55, layer: 'floor' });
      if (t === 12) fx.play('find:glint', x + 4, a.y - 1, { every: 4, layer: 'over' });
      if (t > 8 && t % 5 === 0 && t < 60) fx.spray(GLOW, 1, x, y + 6);
    }, (ctx, cx, cy, t) => shaft(ctx, Math.round(x - cx), Math.round(a.y + 14 - cy), t, 76), 'over');
    fx.light(x, y, 52, 26, '#8ff0d0', 90, { hold: 0.6 });
  }
});
/** Light from above, `foot` its lower end: drops in, stands, thins out from its sides. Dithered, so what it falls on stays visible. */
function shaft(ctx: CanvasRenderingContext2D, x: number, foot: number, t: number, life: number): void {
  const down = Math.min(1, t / 7);
  const left = life - t;
  const half = left < 24 ? Math.ceil((left / 24) * 9) : 9;
  for (let y = 0; y < foot * down; y++) {
    for (let i = -half; i < half; i++) {
      const edge = Math.abs(i + 0.5) / half;
      const px = x + i;
      const on2 = (px + y) % 2 === 0;
      if (edge < 0.4 ? !on2 : !(on2 && ((y >> 1) + px) % (edge < 0.75 ? 2 : 4) === 0)) continue;
      ctx.fillStyle = edge < 0.4 ? '#d8fff0' : '#8ff0d0';
      ctx.fillRect(px, y, 1, 1);
    }
  }
}

/** Its own spot in the circle of eight: from the top, clockwise. */
const spot = (i: number, r: number): [number, number] => [Math.sin((i * Math.PI) / 4) * r, -Math.cos((i * Math.PI) / 4) * r];
on('relic', (_e, fx, g) => {
  // He lifts it. The circle of eight shows itself: how many there are, how many he has. The new one takes its place, all
  // of them answer, and their light goes into the wand.
  const have = g.relics;
  const x = fx.heroX;
  const y = Math.max(g.cam.y + 38, Math.min(g.cam.y + VIEW_H - 66, fx.heroY - 47));
  const R = 25;
  const LIFE = 158;
  const RISE = 16;
  const SET = 62;
  const HOME = 118;
  const dark = dim(fx, x, y, HOME + 24);
  let lit = true;
  fx.light(x, y, 78, 40, '#8ff0d0', LIFE, { hold: 0.7, at: () => (lit ? { x, y } : null) });
  // Its own clock: when he has read enough and walks on, the last step comes at once.
  let clock = -1;
  const read = g.feel.tick;
  fx.flash('#d8fff0', 0.4, 8);
  fx.ring(x, fx.heroY, 6, 60, 24, STONE, { thick: 4, flat: 0.6, layer: 'floor' });
  const rays = raysOf(STONE, 72);
  const mine = (have + 7) % 8;
  fx.act(LIFE, () => {
    clock++;
    if (clock < HOME && !g.script.active && g.feel.tick - read > 3) clock = HOME;
    const t = clock;
    if (t === HOME) dark.over = true;
    if (t >= HOME + 14) lit = false;
    if (t > HOME + 14) return false;
    if (t === SET) {
      const [ox, oy] = spot(mine, R);
      fx.play('find:glint', x + ox, y + oy, { every: 3, layer: 'over' });
      fx.ring(x, y, R - 6, R + 20, 18, STONE, { thick: 3, flat: 1, layer: 'over' });
    }
    if (t === HOME) fx.ring(x, fx.heroY - 8, 34, 4, 14, STONE, { thick: 3, flat: 1, layer: 'over' });
    if (t === HOME + 14) {
      fx.play('find:glint', fx.heroX, fx.heroY - 9, { every: 3, layer: 'over' });
      fx.ring(fx.heroX, fx.heroY - 4, 4, 46, 22, STONE, { thick: 3, flat: 0.8, layer: 'over' });
      fx.light(fx.heroX, fx.heroY - 6, 50, 20, '#d8fff0', 24);
      fx.jolt(0, -1, 1);
    }
    return undefined;
  }, (ctx, cx, cy) => {
    const t = clock;
    const away = t > HOME ? Math.min(1, (t - HOME) / 14) : 0;
    if (away >= 1) return;
    const mx = x + (fx.heroX - x) * away * away;
    const my = y + (fx.heroY - 9 - y) * away * away;
    if (t > 8 && t < SET + 4) fx.cell(ctx, rays, (t >> 2) % RAYS, x, y, 0, 0, cx, cy);
    for (let i = 0; i < 8; i++) {
      // The circle is drawn round, one socket after the other.
      if (t < 18 + i * 3) continue;
      const [ox, oy] = spot(i, R * (1 - away));
      const own = i === mine && t < SET;
      const full = i < have && !own;
      const pulse = t > SET + 8 && full && (t - SET - 8) % 34 < 24 && ((t - SET - 8) % 34 >> 2) === i % 8;
      if (away > 0 && !full) continue;
      fx.cell(ctx, 'find:socket', !full ? 0 : pulse || away > 0 ? 2 : 1, mx + ox, my + oy, 0, 0, cx, cy);
    }
    if (t < SET) {
      // The stone: up out of his hands, a moment in the middle, then home.
      const up = Math.min(1, t / RISE);
      const go = Math.max(0, (t - SET + 12) / 12);
      const [ox, oy] = spot(mine, R);
      const px = x + ox * go * go;
      const py = fx.heroY - 14 + (y - fx.heroY + 14) * (1 - (1 - up) ** 3) + oy * go * go + (up >= 1 && (t >> 3) & 1 && go === 0 ? 1 : 0);
      drawSprite(ctx, 'icon:relic', 0, Math.round(px - 8 - cx), Math.round(py - 8 - cy), { flash: t < 4 || (go > 0.75 && !fx.calm), grow: t < 4 ? [-2, 4] : go > 0.5 ? [-6, -6] : undefined });
    }
  }, 'over');
});

// ------------------------------------------------------------- a waystone wakes
/** The green of its own rune. */
const RUNE = ramp('#ffffff', '#d8ffd0', '#a8f0a8', '#7be08a');
on('waystone', (e, fx, g) => {
  const a = e.actor;
  if (!a) return;
  const x = a.x + 8;
  const foot = a.y + 14;
  const FILL = 10;
  const BEAM = 26;
  // (The words come when it stands in its light.)
  rewards(g).hush = { until: g.feel.tick + 32, dialog: null };
  fx.hide(a, FILL);
  fx.light(x, a.y + 7, 60, 34, '#7be08a', 90, { hold: 0.5 });
  fx.act(FILL + BEAM + 8, (t) => {
    if (t === FILL) {
      fx.recoil(a, 0, 1, 1);
      fx.play('find:glint', x, a.y + 6, { every: 3, layer: 'over' });
    }
    if (t === FILL + 4) fx.ring(x, foot - 1, 6, 48, 22, RUNE, { thick: 4, flat: 0.6, layer: 'floor' });
    if (t > FILL && t < FILL + BEAM && t % 3 === 0) fx.spray(WAKE, 1, x, foot);
  }, (ctx, cx, cy, t) => {
    const X = Math.round(a.x - cx);
    const Y = Math.round(a.y - cy);
    if (t < FILL) {
      // The light climbs in it from the foot: grey above the line, awake below.
      const line = Math.round(TILE * (1 - (t + 1) / FILL));
      for (const [f, y, h] of [[0, 0, line], [1, line, TILE - line]] as const) {
        if (h <= 0) continue;
        ctx.save();
        ctx.beginPath();
        ctx.rect(X, Y + y, TILE, h);
        ctx.clip();
        drawSprite(ctx, a.sprite, f, X, Y);
        ctx.restore();
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(X + 3, Y + line, 10, 1);
      return;
    }
    // One beam, straight up, and it thins from both sides.
    const q = t - FILL;
    const top = Math.max(0, Y + 1 - q * 22);
    const w = q < 2 ? 5 : q < BEAM - 6 ? 3 : Math.max(0, 3 - Math.ceil((q - BEAM + 6) / 4));
    if (w <= 0) return;
    ctx.fillStyle = '#7be08a';
    ctx.fillRect(X + 8 - w - 1, top, w * 2 + 2, Y + 2 - top);
    ctx.fillStyle = '#d8ffd0';
    ctx.fillRect(X + 8 - w, top, w * 2, Y + 2 - top);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(X + 8 - Math.max(1, w - 1), top, Math.max(1, w - 1) * 2, Y + 2 - top);
  }, 'over');
});
const WAKE: Spray = { ramp: RUNE, shape: 'dot', speed: [8, 22], up: [30, 60], grav: -4, drag: 0.1, life: [24, 40], size: [3, 1.4], jitter: 7, layer: 'over' };
