// One root system for a whole map. The roots are the ways a trickle would take
// back to the gateway, so they join like the arms of a river and get thicker
// the nearer they come: follow them from thin to thick and there is the door.
// Every piece of work here is cut into slices (generators), so that no frame
// ever waits for it (see index.ts).

import { hash } from '../art/draw';
import { LIE, type Land } from './land';

/** Half a tile between two knots of the net. */
export const STEP = 8;
/** How far it reaches out of doors, in pixels of way: four to five screens, less wherever the way is crooked. */
export const REACH = 860;

export interface Net {
  land: Land;
  w: number;
  h: number;
  /** What the knot lies on. */
  lie: Uint8Array;
  /** Way back to the heart in pixels (Infinity = out of reach), next knot on that way, how much runs through, which gateway it belongs to. */
  dist: Float32Array;
  next: Int32Array;
  flow: Float32Array;
  who: Uint8Array;
  /** How sick the ground is there, 0 to 1. */
  sick: Float32Array;
  /** 1 = runs along the foot of something or up it, 0 = out on the open floor, where it sinks in. */
  rise: Uint8Array;
  px: Float32Array;
  py: Float32Array;
  /** How many arms come in here. */
  kids: Uint8Array;
  /** By cell: how sick (leaves, haze, water), and whose. */
  ill: Float32Array;
  whose: Uint8Array;
  /** Middle of each doorway out of doors, and its top, in pixels. */
  mouths: (readonly [number, number])[];
}

export function* growNet(land: Land): Generator<void, Net> {
  const { map, wild, lie: cell } = land, W = map.width, H = map.height, w = W * 2, h = H * 2, n = w * h, seed = 17;
  // Price of a step over an open floor's middle (high keeps it along the walls), and how many threads end out there.
  const shy = wild ? 2.6 : 3.8, bare = wild ? 0.5 : 0.26, reach = wild ? REACH : 60000;
  const lie = new Uint8Array(n), px = new Float32Array(n), py = new Float32Array(n), rise = new Uint8Array(n), cost = new Float32Array(n);
  const at = (x: number, y: number): number => (x < 0 || y < 0 || x >= W || y >= H ? LIE.never : cell[y * W + x]!);
  const hard = (t: number): boolean => t === LIE.climb || t === LIE.under;
  const rock = (t: number): boolean => t === LIE.climb || (wild && t === LIE.under);
  const shut = (t: number): boolean => t === LIE.never || t === LIE.skip;
  // (in an opening it lies flat: nothing may look like a bar across the way)
  const gap = (u: number, v: number): boolean => !rock(at(u, v)) && ((rock(at(u - 1, v)) && rock(at(u + 1, v))) || (rock(at(u, v - 1)) && rock(at(u, v + 1))));
  // (The bodies of the long loops are functions of their own: a generator's loops stay slow.)
  const knots = (j: number): void => {
    for (let i = 0; i < w; i++) {
      const k = j * w + i, cx = i >> 1, cy = j >> 1, own = at(cx, cy), sx = i & 1 ? 1 : -1, sy = j & 1 ? 1 : -1;
      lie[k] = own;
      if (own === LIE.never) { cost[k] = Infinity; continue; }
      const side = at(cx + sx, cy), over = at(cx, cy + sy), edge = at(cx + sx, cy + sy);
      // it leans on what stands beside it, and wanders where nothing does
      let x = i * STEP + 4 + (hash(i, j, seed) - 0.5) * 5, y = j * STEP + 4 + (hash(i, j, seed + 1) - 0.5) * 5;
      if (own === LIE.open || own === LIE.wet) {
        if (hard(side)) x = i * STEP + 4 + sx * (1 + hash(i, j, seed + 2) * 2);
        if (hard(over)) y = j * STEP + 4 + sy * (0.5 + hash(i, j, seed + 3) * 2);
        if (shut(side)) x -= sx * 2.5;
        if (shut(over)) y -= sy * 2.5;
      }
      px[k] = x; py[k] = y;
      const foot = hard(side) || hard(over) || hard(edge);
      const base = own === LIE.open ? (foot ? 1 : shy) : own === LIE.wet ? 1.9 : own === LIE.climb ? 4 : own === LIE.under ? 2.4 : own === LIE.skip ? 7 : 1;
      if (own === LIE.climb || own === LIE.under || own === LIE.mouth || ((own === LIE.open || own === LIE.wet) && (rock(side) || rock(over) || rock(edge)))) rise[k] = 1;
      if (own === LIE.open && (gap(cx, cy) || (!wild && (gap(cx - 1, cy) || gap(cx + 1, cy) || gap(cx, cy - 1) || gap(cx, cy + 1))))) rise[k] = 0;
      cost[k] = base * (0.55 + hash(i, j, seed + 4) * 1.5);
    }
  };
  for (let j = 0; j < h; j++) { knots(j); if ((j & 3) === 3) yield; }
  const dist = new Float32Array(n).fill(Infinity), price = new Float32Array(n).fill(Infinity), next = new Int32Array(n).fill(-1), who = new Uint8Array(n);
  // a small heap of knots, cheapest first
  const heap: number[] = [];
  const up = (k: number): void => { let i = heap.push(k) - 1; while (i > 0) { const p = (i - 1) >> 1; if (price[heap[p]!]! <= price[k]!) break; heap[i] = heap[p]!; i = p; } heap[i] = k; };
  const pop = (): number => {
    const top = heap[0]!, last = heap.pop()!;
    if (heap.length > 0) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && price[heap[c + 1]!]! < price[heap[c]!]!) c++; if (price[heap[c]!]! >= price[last]!) break; heap[i] = heap[c]!; i = c; } heap[i] = last; }
    return top;
  };
  for (const c of land.hearts) for (const [a, b] of [[0, 1], [1, 1], [0, 0], [1, 0]] as const) { const k = (c.y * 2 + b) * w + c.x * 2 + a; if (wild && b === 0) continue; price[k] = 0; dist[k] = 0; who[k] = c.who; up(k); }
  const done = new Uint8Array(n), order: number[] = [], roomOf = (i: number, j: number): number => land.room[(j >> 1) * W + (i >> 1)]!;
  const reachOut = (): void => {
    const k = pop();
    if (done[k]) return;
    done[k] = 1; order.push(k);
    const i = k % w, j = (k / w) | 0;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      if (!a && !b) continue;
      const u = i + a, v = j + b;
      if (u < 0 || v < 0 || u >= w || v >= h) continue;
      const q = v * w + u;
      if (done[q] || cost[q] === Infinity) continue;
      // (never cut across the corner of something it may not touch)
      if (a && b && (cost[j * w + u] === Infinity || cost[v * w + i] === Infinity)) continue;
      // from room to room only where there is a way through, as everybody else: so it comes in by the door that leads to its heart
      if (!wild && roomOf(i, j) !== roomOf(u, v) && (hard(lie[k]!) || hard(lie[q]!))) continue;
      const len = Math.hypot(px[q]! - px[k]!, py[q]! - py[k]!), d = dist[k]! + len, c = price[k]! + len * (cost[q]! + Math.min(cost[k]!, 4)) / 2;
      if (d > reach || c >= price[q]!) continue;
      price[q] = c; dist[q] = d; next[q] = k; who[q] = who[k]!; up(q);
    }
  };
  while (heap.length > 0) { for (let n1 = 0; n1 < 300 && heap.length > 0; n1++) reachOut(); yield; }
  // How sick: out of doors by the way back to the door, below by the number of doors to the gateway.
  const flow = new Float32Array(n), sick = new Float32Array(n), kids = new Uint8Array(n);
  const seep = (): void => { for (let k = 0; k < n; k++) if (dist[k]! < Infinity) sick[k] = wild ? Math.max(0, 1 - dist[k]! / reach) : (land.ill[roomOf(k % w, (k / w) | 0)] ?? 0.2); };
  seep();
  yield;
  // tips: the sicker the land the more of them; each sends its thread all the way home
  const thread = (o: number): void => {
    const k = order[o]!, i = k % w, j = (k / w) | 0, s = sick[k]!, l = lie[k]!;
    // up a wall that faces us it climbs gladly, into the mass of one only here and there
    const below = at(i >> 1, (j >> 1) + 1), face = l === LIE.climb && (below === LIE.open || (wild && at(i >> 1, (j >> 1) + 2) === LIE.open));
    const want = l === LIE.under || l === LIE.pass || l === LIE.skip || l === LIE.mouth ? 0 : l === LIE.climb ? (face ? 0.36 : 0.05) * s : rise[k] ? (wild ? 0.4 : 0.3) * s * s + 0.05 * s : (0.34 * s * s + 0.03 * s) * bare;
    if (hash(i, j, seed + 5) < want) flow[k]! += 1;
    if (flow[k]! > 0 && next[k]! >= 0) { flow[next[k]!]! += flow[k]!; kids[next[k]!]!++; }
  };
  for (let o = order.length - 1; o >= 0; o--) { thread(o); if (o % 1500 === 0) yield; }
  // By cell, and a little way into what it cannot enter (a crown of leaves, a pond).
  const ill = new Float32Array(W * H), whose = new Uint8Array(W * H);
  const settle = (y: number): void => { for (let x = 0; x < W; x++) for (let q = 0; q < 4; q++) { const k = (y * 2 + (q >> 1)) * w + x * 2 + (q & 1), c = y * W + x; if (sick[k]! > ill[c]!) { ill[c] = sick[k]!; whose[c] = who[k]!; } } };
  for (let y = 0; y < H; y++) { settle(y); if ((y & 15) === 15) yield; }
  if (wild) (() => {
    // (Leaves, water and air sicken later than the ground: the far edge is a root in green grass.)
    for (let c = 0; c < ill.length; c++) ill[c] = ill[c]! ** 1.45;
    const from = (c: number, q: number): void => { const v = ill[q]! - 0.07; if (v > ill[c]!) { ill[c] = v; whose[c] = whose[q]!; } };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = y * W + x; if (x > 0) from(c, c - 1); if (y > 0) from(c, c - W); }
    for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) { const c = y * W + x; if (x < W - 1) from(c, c + 1); if (y < H - 1) from(c, c + W); }
    for (let c = 0; c < ill.length; c++) if (land.clean[c]) ill[c] = 0;
  })();
  yield;
  return { land, w, h, lie, dist, next, flow, who, sick, rise, px, py, kids, ill, whose, mouths: wild ? land.hearts.map((c) => [c.x * 16 + 8, c.y * 16] as const) : [] };
}
/** All of it at once (tests, previews). */
export function whole<T>(work: Generator<void, T>): T {
  for (;;) { const r = work.next(); if (r.done) return r.value; }
}
