// Ways that open: a key that turns, leaves that slide apart, a chest that
// drops out of nowhere, a gateway that closes for good, the stone it leaves
// behind. A door is small and quick; the gateway and the stone are the two
// greatest moments of a dungeon and take their time.

import { TILE } from '../../../core/config';
import type { Game } from '../../../game/game';
import { DOOR_LIT, lookOf } from '../../../game/looks';
import type { Actor } from '../../../game/types';
import { drawSprite } from '../../art';
import { drawTile } from '../../renderer';
import { on, type Fx } from '../core';
import { inkOf, RAMPS, ramp, type Ramp } from '../palette';
import type { Spray } from '../particles';
import { rewards } from './state';

const DUST: Spray = { ramp: RAMPS.dust, shape: 'puff', speed: [10, 36], up: [3, 14], grav: -5, drag: 0.06, life: [16, 32], size: [4, 1], jitter: 3 };
const BRASS: Spray = { ramp: RAMPS.gold, shape: 'streak', speed: [50, 120], up: [20, 70], z: [4, 8], grav: 300, drag: 0.15, life: [10, 20], size: [4, 1], layer: 'over' };
const CRUMB: Spray = { ramp: ramp('#e6dcc4', '#b5a688', '#6b6470'), shape: 'chip', speed: [6, 26], up: [10, 40], z: [12, 20], grav: 360, drag: 0.4, life: [26, 44], size: [2.4, 1], bounce: 0.3 };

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

// (The end of a dungeon, seal, stone, gateway and ring: bossend.ts.)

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
