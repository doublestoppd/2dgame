// The strip of water on the fishing screen, alive: a shadow that comes
// nearer, a float that is pulled under with a splash, the fish leaping out
// (and its price flying to the purse), or the shadow darting off. Drawn over
// the plain strip of ui.ts, which stays what it was.

import { VIEW_W } from '../../../core/config';
import type { Game } from '../../../game/game';
import type { Draw } from '../../../game/types';
import { defineFx } from '../sprites';
import { picture } from './hud';
import { COUNTER } from './state';

/** Water: deep, middle, light, foam. Fish: back, side, belly. One per fishing table. */
const WATERS: Record<string, readonly [string, string, string, string, string, string, string]> = {
  common: ['#15303f', '#1f4a5c', '#3f7d92', '#cfeaf2', '#4a6a4a', '#8fb08a', '#eef6f2'],
  lake: ['#14304a', '#1f4a6e', '#4a82ad', '#e3ffff', '#3a5a8a', '#75a8d0', '#f1f7f7'],
  marsh: ['#1f2f28', '#334a38', '#5f7d5a', '#d7f0a0', '#4a3f2a', '#8a7a4a', '#e0d8a8'],
  north: ['#1f3a58', '#35608a', '#75b8dc', '#ffffff', '#5a7a9a', '#abdcf0', '#ffffff'],
  lava: ['#3a1420', '#7a2a22', '#e4572e', '#ffd68a', '#4a2430', '#c8503a', '#ffd68a'],
};
const waterOf = (table: string): (typeof WATERS)[string] => WATERS[table === 'opening' ? 'lake' : table] ?? WATERS.common!;
for (const [id, c] of Object.entries(WATERS)) {
  for (const rare of [0, 1]) {
    const [back, side, belly] = rare ? ['#b8762c', '#ffd25a', '#fff2a8'] : [c[4], c[5], c[6]];
    defineFx(`catch:${id}:${rare}`, 26, 14, 2, (p, f) => {
      // Tail first, so the body lies over its root.
      const t = f ? 1 : -1;
      p.poly([0, 1 + t, 8, 6, 8, 8, 0, 12 + t, 3, 7], back);
      p.ell(15, 7, 9.4, 5, side);
      p.ell(15, 5.2, 8.4, 3, back);
      p.ell(16, 9.6, 7, 1.8, belly);
      p.poly([12, 3, 18, 3, 15, 0], back);
      p.poly([12, 10, 16, 10, 12, 13 + t], back);
      for (let i = 0; i < 4; i++) p.px(10 + i * 2, 7 + (i % 2), belly);
      p.rect(20, 5, 2, 2, '#ffffff');
      p.px(21, 6, '#14121a');
      p.px(24, 8, '#14121a');
      p.outline('#14121a');
    });
  }
}

const S = { x: 19, y: 48, w: VIEW_W - 38, h: 22 } as const;
const MID = VIEW_W / 2;
const SURFACE = S.y + 9;
/** The fish is sold, but its coins are not at the purse yet: the number waits for the first of them (see `counting`). */
export function fishOnItsWay(g: Game): boolean {
  if (g.ui.screen !== 'fishing') return false;
  const f = g.ui.fish;
  return f.state === 'done' && /^You caught/.test(f.text) && (st.fish !== f || st.state !== 'done' || !st.paid);
}
const UP = 0.42;
const st = { paid: false, fish: null as unknown, state: '', at: -9, text: '', table: '', rare: 0 };

/** Called right after the fishing screen has drawn itself. */
export function drawFishingWater(g: Game, d: Draw): void {
  if (g.ui.screen !== 'fishing' || g.events === null) return;
  const f = g.ui.fish;
  const now = d.time;
  if (st.fish !== f || st.state !== f.state) {
    st.fish = f;
    st.state = f.state;
    st.at = now;
    st.paid = false;
  }
  if (g.ui.arg !== '') st.table = g.ui.arg;
  const t = Math.max(0, now - st.at);
  const [deep, mid, light, foam] = waterOf(st.table);
  const caught = f.state === 'done' && /^You caught/.test(f.text);
  const pay = Number(/for (\d+) crown/.exec(f.text)?.[1] ?? 0);
  // ---- the water: three flat bands, light running along it
  d.rect(S.x + 1, S.y, S.w - 2, S.h, '#0d0c14');
  d.rect(S.x + 1, S.y + 1, S.w - 2, S.h - 2, deep);
  d.rect(S.x + 1, SURFACE - 3, S.w - 2, 7, mid);
  for (let i = 0; i < 9; i++) {
    const y = S.y + 3 + ((i * 7) % 16);
    const x = S.x + 3 + ((i * 29 + now * (5 + (i % 3) * 2)) % (S.w - 14));
    d.rect(x, y, 5 + (i % 3) * 2, 0.5, light, 0.7);
  }
  const ring = (x: number, y: number, r: number, c: string): void => {
    // Lies on the water: wide and flat, in four dashes.
    for (let k = 0; k < 20; k++) {
      if (k % 5 === 4) continue;
      const a = (k / 20) * Math.PI * 2;
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r * 0.32;
      if (px > S.x + 2 && px < S.x + S.w - 3 && py > S.y + 1 && py < S.y + S.h - 2) d.rect(px, py, 1.5, 0.5, c);
    }
  };
  const shadow = (x: number, y: number, dir: number, len: number): void => {
    if (x < S.x + 10 || x > S.x + S.w - 11) return;
    d.rect(x - len / 2, y - 1, len, 2.5, '#0d1a24', 0.75);
    d.rect(x - len / 2 + 2, y - 2, len - 4, 4.5, '#0d1a24', 0.75);
    d.rect(x - dir * (len / 2 + 2) - 1, y - 2 + Math.round(Math.sin(now * 9)), 2.5, 4, '#0d1a24', 0.75);
  };
  const float = (y: number): void => {
    d.rect(MID - 0.5, y - 6, 1, 4, '#efe8d6');
    d.rect(MID - 2.5, y - 2.5, 5, 6, '#0d0c14');
    d.rect(MID - 2, y - 2, 4, 2.5, '#ff6b6b');
    d.rect(MID - 2, y + 0.5, 4, 2.5, '#ffffff');
    d.rect(MID - 1.5, y - 2, 1, 1, '#ffd0d0');
  };
  /** Drops thrown up from a point: `age` seconds ago, so many, so high. */
  const drops = (x: number, y: number, age: number, n: number, high: number): void => {
    for (let i = 0; i < n; i++) {
      const v = ((i * 37) % 11) / 11;
      const vx = ((i / (n - 1)) * 2 - 1) * (22 + v * 16);
      const vy = high * (0.65 + v * 0.5);
      const py = y - vy * age + 130 * age * age;
      if (py > y + 1) continue;
      const big = age < 0.22 && i % 3 !== 2;
      d.rect(x + vx * age, py, big ? 2 : 1, big ? 2 : 1, i % 3 === 0 ? foam : i % 3 === 1 ? light : '#ffffff');
    }
  };
  if (f.state === 'wait') {
    // It has seen the bait: the circles grow smaller.
    const near = Math.max(0, Math.min(1, f.t / Math.max(0.1, f.bite)));
    const sweep = Math.sin(f.t * 1.9 + f.bite * 3);
    shadow(MID + sweep * (46 - near * 30), S.y + 15 + Math.cos(f.t * 1.3) * 2, Math.cos(f.t * 1.9 + f.bite * 3) > 0 ? 1 : -1, 11);
    const age = (now * 0.55) % 1;
    ring(MID, SURFACE + 3, 4 + age * 11, age < 0.6 ? foam : light);
    // The cast: the float has just dropped in.
    if (t < 0.4) drops(MID, SURFACE + 2, t, 7, 34);
    float(SURFACE + (t < 0.12 ? -8 + (t / 0.12) * 8 : Math.round(Math.sin(now * 2.5))));
    return;
  }
  if (f.state === 'bite') {
    // Pulled under, hard; the water stands up round the hole.
    shadow(MID + 3, S.y + 16, 1, 15);
    const tug = Math.round(Math.sin(now * 30));
    for (let k = 0; k < 3; k++) {
      const age = (t * 1.9 + k / 3) % 1;
      if (t * 1.9 + k / 3 >= k / 3 + 0.02) ring(MID, SURFACE + 3, 5 + age * 22, age < 0.5 ? '#ffffff' : light);
    }
    d.rect(MID - 5, SURFACE + 1, 10, 3, '#0d1a24');
    d.rect(MID - 7, SURFACE, 2, 3, foam);
    d.rect(MID + 5, SURFACE, 2, 3, foam);
    d.rect(MID - 0.5, SURFACE - 4 + tug, 1, 5, '#efe8d6');
    drops(MID, SURFACE + 1, t % 0.42, 9, t < 0.42 ? 62 : 34);
    // The mark, big, jumping in.
    const up = t < 0.06 ? 3 : t < 0.12 ? -1 : 0;
    d.rect(MID + 12, S.y - 4 - up, 6, 11, '#0d0c14');
    d.rect(MID + 12, S.y + 8 - up, 6, 6, '#0d0c14');
    d.rect(MID + 13, S.y - 3 - up, 4, 9, '#ffc940');
    d.rect(MID + 13, S.y - 3 - up, 2, 9, '#fff2a8');
    d.rect(MID + 13, S.y + 9 - up, 4, 4, '#ffc940');
    return;
  }
  if (!caught) {
    // Gone: a flick, a last ring, the float alone.
    if (t < 0.5) shadow(MID + 6 + t * t * 260, S.y + 15, 1, 15);
    if (t < 0.7) ring(MID, SURFACE + 3, 5 + t * 34, t < 0.3 ? foam : light);
    if (t < 0.35) drops(MID + 8, SURFACE + 3, t, 7, 30);
    float(SURFACE + Math.round(Math.sin(now * 2.5) * (t < 0.6 ? 2 : 0.6)));
    return;
  }
  // ---- caught: it bursts out, turns over at the top, and hangs there in its light
  const rare = pay >= 20 ? 1 : 0;
  if (t > UP + 0.22 + 0.3) st.paid = true;
  const k = Math.min(1, t / UP);
  const y = SURFACE - 1 - Math.sin(k * Math.PI * 0.72) * 16 + (k >= 1 ? 4 + Math.round(Math.sin(now * 3)) : k * 4);
  if (t < 0.8) for (const o of [0, 0.12]) if (t > o) ring(MID, SURFACE + 4, 6 + (t - o) * 48, t < 0.35 ? '#ffffff' : light);
  // (The rays stand for a second; a rare one keeps a slow glint after that.)
  const LIGHT = rare ? 1.8 : 1;
  if (t > UP && t < UP + LIGHT) {
    const n = rare ? 16 : 8;
    const grow = Math.min(1, (t - UP) / 0.12, (UP + LIGHT - t) / 0.15);
    for (let i = 0; i < n; i++) {
      const a = now * 0.5 + (i * Math.PI * 2) / n;
      for (let r = 14; r < 14 + (rare ? 11 : 5) * grow; r += 2) d.rect(MID + Math.cos(a) * r * 1.15 - 0.5, y + Math.sin(a) * r - 0.5, 1.5, 1.5, r < 20 ? '#fff2a8' : '#d9983a', 0.9);
    }
  }
  if (t < 0.05) for (const [w, h] of [[22, 5], [12, 9]] as const) d.rect(MID - w / 2, SURFACE + 3 - h, w, h, '#ffffff');
  const id = WATERS[st.table] ? st.table : st.table === 'opening' ? 'lake' : 'common';
  // (Stretched as it leaves the water; the tail beats all the way.)
  picture(d, `catch:${id}:${rare}`, Math.floor(now * (t < 1.4 ? 16 : 3)) % 2, MID - 13, y - 7);
  if (t < 0.5) drops(MID, SURFACE + 3, t, 13, 88);
  if (t > UP && t < UP + 1.2 && Math.floor(t * 14) % 3 !== 2) for (let i = 0; i < 3; i++) d.rect(MID - 8 + i * 7, y + 8 + ((t * 40 + i * 5) % 9), 1, 2, foam);
  if (rare && t > UP) {
    // A rare one: gold rain falls round it, and a ring of light runs out over the water.
    if (t < UP + 0.6) for (const r of [0, 0.14]) if (t - UP > r) ring(MID, y + 1, 12 + (t - UP - r) * 90, '#fff2a8');
    for (let i = 0; i < 10; i++) {
      const q = (now * 0.7 + i * 0.137) % 1;
      const c = t > UP + 1.8 ? 0 : 1;
      if (c) d.rect(MID + (((i * 37) % 60) - 30), S.y - 16 + q * 34, 1, i % 3 ? 1 : 2, i % 2 ? '#fff2a8' : '#ffc940');
    }
    const w = (now * 0.8) % 1;
    if (w < 0.24) picture(d, 'find:wink', Math.floor(w / 0.06), MID + 5 - 3.5, y - 3 - 3.5);
  }
  // ---- what it was worth flies to the purse
  const n = Math.min(8, Math.max(1, Math.round(pay / 3)));
  for (let i = 0; i < n; i++) {
    const c = (t - UP - 0.22 - i * 0.05) / 0.3;
    if (c < 0 || c >= 1) continue;
    const e = c * c;
    const a = i * 2.4;
    const x0 = MID + Math.cos(a) * 14;
    const y0 = y + Math.sin(a) * 8;
    picture(d, 'find:coin', Math.floor(c * 12) % 4, x0 + (COUNTER.crowns.x - x0) * e - 3.5, y0 + (COUNTER.crowns.y - y0) * e - Math.sin(c * Math.PI) * 12 - 3.5);
  }
}
