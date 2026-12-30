// D6, the end of one story: the first picture of the game again, in the evening. Somebody fishes, his dog asleep
// against him, and a blue hat hangs on the mooring post. The lake is A1's own (state 'evening').
// Settings: `breeze` false leaves the hat hanging still.

import type { Look } from '../../../game/cinema/types';
import { hash, mix, RAMPS, type Ramp, type Sheet } from './kit';
import { LAKE } from './lake';
import { clean, dome, hill, model, pen, piece, ridge } from './d_tools';
import { stage, type Env, type Layer, type LiveLayer, type Shot } from './shot';

const X = 24, Y = 4;
/** This picture hardly moves: a third of A1's drift. */
const CALM = 0.34;
const INK = '#1a1428', RIM = '#ffd68a', RIM2 = '#f1a64e';
/** Against the sun: everything a good deal darker and redder than by day. */
const back = (r: Ramp, k = 0.42): string[] => r.map((c) => mix(mix(c, '#c4693e', 0.2), '#2a1c3a', k));
const STRAW = back(RAMPS.straw, 0.34), SHIRT = back(['#1c3040', ...RAMPS.shirt], 0.38), HAIR = back(RAMPS.hair, 0.35), ROBE = back(['#1c2042', ...RAMPS.robe], 0.16), TAN = back([mix(RAMPS.tan[0], '#2a1c3a', 0.4), ...RAMPS.tan], 0.3), EAR = back(RAMPS.ear, 0.2), CREAM = back(RAMPS.cream, 0.28), SKIN = back(RAMPS.skin, 0.3);

/** Where the rod ends and where the float sits, on the screen. */
const TIP = [93, 66] as const, FLOAT = [91, 92] as const;

function fisher(p: Sheet, breath: number): void {
  const at = (s: Sheet) => pen(s, 132 + X, 0 + Y, 1, 0, 132, 0);
  const lift = -breath;
  // Trousers and the bank he sits on.
  piece(p, (s) => { const c = at(s); c.blob([114, 126, 120, 118, 144, 118, 151, 126, 150, 136, 114, 136], back(RAMPS.trousers, 0.3)[1]!); s.rim(back(RAMPS.trousers, 0.1)[3]!, -1, -1, 1); }, INK);
  // His back, a little round, one shoulder lower where the arm reaches for the rod.
  piece(p, (s) => {
    const c = at(s);
    c.blob([119, 104 + lift, 126, 99 + lift, 138, 99 + lift, 146, 103 + lift, 150, 113, 149, 124, 147, 130, 117, 130, 115, 122, 116, 111], SHIRT[2]!);
    model(s, c, (x, y) => 14 * dome(x, y, 132, 118, 19, 24) - 1.8 * ridge(x, y, 132, 102, 131.5, 126, 5) + 1.6 * hill(x, y, 125, 108, 6, 7) + 1.6 * hill(x, y, 140, 108, 6, 7), [-0.75, -0.9, 0.5], SHIRT, { base: -0.02, gain: 0.95 });
    clean(s);
    // Folds that run to the armpits and out of the belt.
    c.stroke([121, 121, 126, 118, 129, 113], [0.6, 1.4, 0.4], SHIRT[1]!); c.stroke([144, 122, 139, 119, 136, 114], [0.6, 1.4, 0.4], SHIRT[0]!);
    c.stroke([118, 127, 128, 129, 140, 129, 147, 127], [1.4, 1.6, 1.6, 1.4], SHIRT[0]!);
    s.rim(RIM2, -1, -1, 1, (x, y) => y > 112 + Y || x > 140 + X);
    s.rim(RIM, -1, -1, 1, (x, y) => y > 106 + Y || x > 126 + X);
  }, INK);
  // Neck and hair under the hat.
  piece(p, (s) => { const c = at(s); c.blob([128, 94, 136, 94, 137, 101, 127, 101], SKIN[1]!); c.blob([123, 88, 141, 88, 141.4, 94, 138, 98, 132, 99.4, 126, 98, 122.6, 94], HAIR[1]!); for (let i = 0; i < 9; i++) c.stroke([124 + i * 2, 90, 124.3 + i * 1.9, 94, 125 + i * 1.7, 97 + (i % 3)], [1.4, 1.4, 0.3], HAIR[i % 3 === 0 ? 2 : i % 2 ? 0 : 1]!); s.rim(RIM2, -1, 0, 1, (_x, y) => y > 96 + Y); }, INK);
  // The hat: brim first, then the low crown with its band.
  piece(p, (s) => {
    const c = pen(s, 132 + X, 88 + Y + lift, 1, -0.06);
    c.ell(0, 0, 20, 5.2, STRAW[1]!);
    s.map((x, y) => { const [u, v] = c.back(x + 0.5, y + 0.5); return v > 1.6 + u * 0.02 ? STRAW[0]! : v < -1.4 && u < 6 ? STRAW[2]! : undefined; });
    for (const r of [0.72, 0.88]) for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; if (i % 3) c.dot(Math.cos(a) * 20 * r, Math.sin(a) * 5.2 * r, STRAW[0]!); }
    s.rim(RIM, 0, -1, 1, (x) => x > 146 + X);
    s.rim(RIM, -1, 0, 1);
  }, INK);
  piece(p, (s) => {
    const c = pen(s, 132 + X, 88 + Y + lift, 1, -0.06);
    c.blob([-10.4, 0.6, -10.6, -5, -8.6, -10, -4, -12.4, 3, -12.6, 8, -10.6, 10.4, -5.6, 10.6, 0.6, 5, 2.2, -5, 2.2], STRAW[2]!);
    model(s, c, (x, y) => 9 * dome(x, y, 0, 0, 12, 14), [-0.85, -0.75, 0.6], STRAW, { base: 0, gain: 0.95 });
    clean(s);
    s.rim(RIM, -1, -1, 1, (x) => x > 134 + X);
    c.blob([-10.6, -1.4, -5, 0.4, 5, 0.4, 10.6, -1.4, 10.8, 1.4, 5, 3, -5, 3, -10.8, 1.4], '#3a2838');
    c.dot(-10.4, -1, RIM2, 1, 3);
  }, INK);
}

/** The arm on the dog's side: over his neck, and the hand lying on his shoulder, one light shape. */
function arms(p: Sheet, f: number): void {
  const o = (v: number, i: number): number => v + (i % 2 ? Y - (i > 5 ? f : 0) : X);
  piece(p, (s) => { s.stroke([111, 106, 104, 107, 97, 110.4].map(o), [5.4, 5, 4.6], SKIN[2]!); s.blob([99, 107.4, 93.4, 108.4, 88.6, 111.4, 87.6, 114, 90, 115.6, 95, 115, 100, 113].map(o), SKIN[3]!); s.rim(SKIN[1]!, 0, 1, 2); s.rim(RIM, 0, -1, 1); s.curve([90, 114.4, 93.6, 112.6].map(o), SKIN[0]!); }, INK);
  piece(p, (s) => { s.stroke([124, 105, 117, 105, 109, 106.4].map((v, i) => v + (i % 2 ? Y : X)), [9.6, 9, 7.4], SHIRT[2]!); s.rim(SHIRT[1]!, 0, 1, 3); s.rim(RIM, 0, -1, 1); s.rect(107 + X, 103 + Y, 2, 7, SHIRT[4]!); }, INK);
}
/** The other fist, out at his side, with the end of the rod in it. */
function fist(p: Sheet): void {
  const o = (v: number, i: number): number => v + (i % 2 ? Y : X);
  p.stroke([141, 107, 156, 122].map(o), [3, 3.4], INK); p.curve([146, 112, 155, 121].map(o), '#7a4a3c');
  piece(p, (s) => { s.stroke([143, 104, 150.6, 109, 152, 116].map(o), [8, 8.4, 6.6], SHIRT[1]!); s.rim(SHIRT[0]!, 0, 1, 2); s.rim(RIM2, 1, -1, 1); }, INK);
  piece(p, (s) => { s.blob([147.6, 116, 151, 114.4, 154.4, 116.4, 154.6, 120, 151.4, 121.6, 148, 120].map(o), SKIN[2]!); s.rim(RIM, 0, -1, 1); for (const x of [149.6, 152]) s.curve([x, 117.4, x - 0.4, 120.4].map(o), SKIN[0]!); }, INK);
}

/** The dog, stretched along the bank, chin and forepaws on his friend's knee. f: breath, tail. */
function sleeper(p: Sheet, f: number): void {
  const b = f % 2, tail = f >= 2;
  const o = (v: number, i: number): number => v + (i % 2 ? Y : X);
  // The tail, out in the grass; its pale end stirs once.
  piece(p, (s) => { const t = tail ? [66, 130, 58, 130, 53, 125, 52, 119] : [66, 130, 58, 132.4, 51, 130, 46.6, 125.6]; s.stroke(t.map(o), [5.6, 6, 5.4, 1.6], TAN[2]!); s.inside((q) => q.stroke(t.slice(4).map(o), [6, 7], CREAM[3]!)); s.rim(RIM, 0, -1, 1); }, INK);
  // One long curve from the neck over the back to the haunch.
  piece(p, (s) => {
    s.blob([104, 116, 96, 111.4 - b, 87, 110.6 - b, 78, 112.6 - b, 70, 114.6, 64.6, 119, 62.4, 126, 64, 135, 84, 137, 104, 136].map(o), TAN[2]!);
    s.inside((q) => { q.blob([84, 126, 94, 124, 106, 124, 106, 140, 78, 140].map(o), TAN[1]!); q.blob([66, 120, 71, 116, 80, 114 - b, 90, 112.4 - b, 98, 113.4 - b, 90, 116.4 - b, 80, 118, 72, 121].map(o), TAN[3]!); });
    s.rim(RIM, 0, -1, 1);
  }, INK);
  // The haunch, folded, and the hind foot under it.
  p.stroke([79, 118.6, 83.4, 123, 83, 129.6, 78, 133].map(o), [0.6, 1.6, 1.6, 0.8], TAN[0]!);
  piece(p, (s) => { s.blob([75, 131, 82, 129.6, 88, 131, 89, 134.4, 84, 136, 74, 136].map(o), CREAM[2]!); s.rim(RIM2, 0, -1, 1); }, INK);
  // The knee it all rests on, and a paw across it.
  const T = back(RAMPS.trousers, 0.3);
  piece(p, (s) => { s.blob([98, 131, 102, 127, 112, 126, 122, 125, 126, 130, 126, 138, 98, 138].map(o), T[1]!); s.rim(T[2]!, 0, -1, 2); }, INK);
  piece(p, (s) => { s.stroke([92, 126, 99, 129.4, 111, 129.6].map(o), [7, 6, 5.4], TAN[2]!); s.inside((q) => q.blob([105, 124, 117, 124, 117, 135, 105, 135].map(o), CREAM[2]!)); s.rim(TAN[1]!, 0, 1, 1, (x) => x > 104 + X); }, INK);
}
/** His head, from the side, asleep: his right side, so the tan ear is the near one, laid back; of the dark one there is a fold over the brow. */
function sleepyHead(p: Sheet): void {
  const at = (s: Sheet) => pen(s, 99 + X, 118.4 + Y, 1.14, 0.05);
  piece(p, (s) => { at(s).stroke([-8.6, -3, -10, 2, -8.4, 8], [3.6, 3.8, 3.4], back(RAMPS.collar, 0.12)[1]!); s.rim(back(RAMPS.collar, 0.12)[0]!, 1, 0, 1); }, INK);
  piece(p, (s) => { at(s).blob([0, -5, 2.4, -9.6, 7, -11, 11.6, -9, 14, -4.6, 12.6, -1.4, 9, -2, 5, -4], EAR[2]!); s.inside((q) => at(q).blob([7, -5, 10, -7, 15, -6, 14, 0, 8, -1], EAR[1]!)); s.rim(RIM2, 0, -1, 1); }, INK);
  piece(p, (s) => {
    const c = at(s);
    c.blob([-9.6, 2, -8, -4.6, -2, -8.4, 4, -8, 8, -4.4, 10.6, -2, 14.6, -1.4, 17, 1.4, 16.4, 5.6, 12.6, 7.6, 4, 8, -5, 8], TAN[3]!);
    s.inside((q) => { const d = at(q); d.blob([-10, 3, -2, 5, 5, 2, 8, 8, 0, 11, -10, 10], TAN[2]!); d.blob([10, -2.6, 18, -3, 19, 9, 8, 9.6, 5, 6.6, 6.4, 2.4], CREAM[3]!); d.blob([7, 6.4, 13, 5.6, 18, 3.6, 18, 10, 6, 10], CREAM[1]!); });
    s.rim(RIM, 0, -1, 1);
  }, INK);
  const c = at(p);
  c.blob([13.6, -1.6, 16.4, -1.4, 17.8, 0.6, 17, 2.8, 14.8, 2.6, 13.2, 0.6], '#1a1420'); c.dot(15, -1, '#b09890', 2, 1);
  c.curve([16, 4.2, 13, 5, 9.6, 4.2], '#5a3438');
  c.stroke([2.8, -1.4, 5, 0, 7.4, -1], [1, 1.5, 1], '#1f1220');
  // The ear that stands when he is awake: a pointed one, fallen back along his neck.
  piece(p, (s) => {
    const d = at(s); d.poly([1.4, -6.4, -3.4, -8, -9, -7, -14, -3.4, -17, 1, -16.6, 2.8, -12, 3, -6, 2.4, -1.6, 0.4, 1, -3], TAN[3]!);
    s.inside((q) => { const e = at(q); e.poly([-1.4, -4.6, -5, -5.4, -10, -3.8, -14.4, 1, -9.6, 0.8, -5, 0, -2.4, -1.4], TAN[1]!); e.poly([-2.4, -3.4, -5.6, -3.8, -10, -1.6, -12, 0.4, -8, -0.4, -4.4, -1.4], TAN[0]!); });
    s.rim(RIM, 0, -1, 1);
  }, INK);
}

/** The hat on the post. f 0 hangs, 1 stirs, 2 lifted, 3 on its way down. */
function hat(p: Sheet, f: number): void {
  const c0 = (s: Sheet) => pen(s, 65 + X, 103 + Y, 0.9, 0.1);
  piece(p, (s) => {
    const c = c0(s);
    const sag = [0, 0.4, 1, 0.4][f]!;
    c.blob([-15, 1.6, -8, -2, 0, -3, 8, -2, 15, 0.6 - sag, 16, 3 - sag, 9, 4.6, 0, 5, -9, 5, -15.6, 4], ROBE[2]!);
    s.map((x, y) => { const [u, v] = c.back(x + 0.5, y + 0.5); return v > 2.8 ? ROBE[1]! : v < 0.2 && u < 4 ? ROBE[3]! : undefined; });
    s.rim(RIM, 0, -1, 1, (x) => x > 70 + X); s.rim(RIM, -1, 0, 1);
  }, INK);
  piece(p, (s) => {
    const c = c0(s);
    // The cone, and its tip, which has always fallen over.
    const tip = ([[16, -9], [17.6, -12], [18.6, -18], [18, -14]] as const)[f]!;
    const mid = ([[12, -15], [12.6, -16.6], [12.4, -19], [12.8, -17]] as const)[f]!;
    c.blob([-9.4, 1.4, -8, -5, -4.6, -12, 0.6, -18, 6, -20.4, mid[0], mid[1] - 2.6, tip[0], tip[1], tip[0] - 1.6, tip[1] + 1, mid[0] - 1.6, mid[1] + 2.4, 6.6, -12.4, 7, -6, 9.4, 1, 4, 2.6, -4, 2.8], ROBE[2]!);
    model(s, c, (x, y) => 9 * dome(x, y, 0, -4, 11, 20) + 2 * ridge(x, y, 4, -17, mid[0], mid[1], 4) - 1.6 * ridge(x, y, -4, -9, 6, -12, 2), [-0.85, -0.6, 0.6], ROBE, { base: 0.02, gain: 0.98 });
    clean(s);
    s.rim(RIM, -1, -1, 1, (x, y) => x > 75 + X || y > 104 + Y);
    // Its gold band, frayed, and the red bead.
    c.blob([-9.8, -1.8, -4, -0.4, 4, -0.6, 9.2, -2, 9.8, 1, 4, 2.8, -4, 3, -10, 1.6], '#a8763c');
    c.blob([-9.8, -1.8, -4, -0.4, 0, -0.4, 0, 2.9, -4, 3, -10, 1.6], '#e8b85c');
    c.dot(3.4, 0, '#b8402f', 2, 2);
    c.curve([6, 2.4, 6.6, 4.4], '#a8763c');
  }, INK);
}

const gust = (e: Env): number => {
  if (e.look.breeze === false) return 0;
  const t = e.t < 40 ? e.t - 4.6 : (e.t % 11) - 4;
  return t < 0 || t > 2.4 ? 0 : [1, 2, 2, 3, 2, 1, 3, 0][Math.min(7, Math.floor(t / 0.3))]!;
};

const front = 15 * CALM;
/** The boat lies a little further off and has no rod in it (he is holding it), the spit has no reeds, the post stands clear. */
const BOAT = -9, POST = 62;
const quiet = (name: string, p: Sheet, look: Look): void => {
  if (name.startsWith('boat')) p.map((x, y) => (y < 92 + Y && x < 46 + X ? null : undefined));
  if (name.startsWith('spit')) p.map((x, y) => (y < 71 + Y && x > 100 + X ? null : undefined));
  if (name.startsWith('water')) {
    // Away from the sun's path only the long strokes stay.
    for (const [a, z] of [[0, 90 + X], [124 + X, p.w - 1]] as const) for (let y = 53 + Y; y < 84 + Y; y++) for (let x = a, from = a; x < z; x++) if (p.get(x, y) !== p.get(x + 1, y)) {
      if (x + 1 - from < 15 && from > a) p.rect(from, y, x + 1 - from, 1, p.get(from - 1, y)!); else if (x + 1 - from >= 15) from = x + 1;
      from = Math.max(from, x + 1);
    }
  }
  if (name.startsWith('bank')) {
    const land = '#1c1a32';
    p.map((x, y) => (x > 58 + X && x < 82 + X && y < 129 + Y ? null : undefined));
    p.rect(POST + X, 106 + Y, 6, 32, '#2a2440'); p.rect(POST + X, 106 + Y, 1, 28, '#7a4a48'); p.rect(POST + X, 105 + Y, 6, 1, RIM2);
    for (let i = 0; i < 16; i++) { const x = POST - 4 + i * 1.6 + X, h = 6 + hash(i, 2, 77) * 9; p.stroke([x, 134 + Y, x + (hash(i, 3, 77) - 0.4) * 3, 134 - h * 0.5 + Y, x + (hash(i, 3, 77) - 0.4) * 7, 134 - h + Y], [2, 1.4, 0.3], i % 3 ? land : '#2c2844'); }
  }
  void look;
};
const base = LAKE.layers.map((l): Layer | LiveLayer => {
  const push = l.push ? ([l.push[0] * CALM, l.push[1] * CALM] as const) : undefined;
  if ('live' in l) return l.name === 'rope' ? {
    name: 'rope', live: (b, e) => {
      const x0 = 61 + BOAT + Math.round(8 * CALM * e.k), y0 = 90 + stage((e.loop * 0.42) % 1, 0.5), x1 = POST + 1 + Math.round(front * e.k), y1 = 112;
      const y = (v: number): number => Math.round(y0 + (y1 - y0) * v ** 0.6 + Math.sin(v * Math.PI) * 4);
      for (let x = x0; x <= x1; x++) { const u = (x - x0) / (x1 - x0), a = y(u), n = y(Math.min(1, u + 1 / (x1 - x0))); b.rect(x, Math.min(a, n), 1, Math.max(1, Math.abs(n - a)), '#b8763f'); }
    },
  } : { ...l, push, live: (b, e) => l.live(b, { ...e, k: e.k * CALM }) };
  const paint: Layer['paint'] = (p, f, look) => { l.paint(p, f, look); quiet(l.name, p, look); };
  return l.name === 'boat' ? { ...l, push, paint, at: [BOAT - X, -Y] } : { ...l, push, paint };
});
/** Round the sun the sky is lit in four plain rings. */
const SUN: Layer = {
  name: 'sun', size: LAKE.size, by: [], push: [CALM, 0],
  paint: (p) => {
    const cx = 107.5 + X, cy = 47 + Y, rings = [[46, 27, '#d87a44'], [34, 20.5, '#ee9c52'], [23, 14.5, '#fbc872'], [13.5, 9.5, '#ffe6a8']] as const;
    for (const [rx, ry, c] of rings) for (let y = 0; y < 56 + Y; y++) for (let x = 0; x < p.w; x++) { const d = Math.hypot((x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry); if (d < 1 || (d < 1 + 1.3 / ry && (x + y) % 2 === 0)) p.px(x, y, c); }
    p.ell(cx, cy, 7.4, 7.4, '#fff6d8');
  },
};
base.splice(base.findIndex((l) => l.name === 'clouds'), 0, SUN);
export const SHOTS: readonly Shot[] = [{
  id: 'd6_release', size: LAKE.size, ground: '#2c2a50',
  layers: [
    ...base,
    {
      name: 'float', live: (b, e) => {
        const dx = Math.round(6 * CALM * e.k), bob = stage((e.loop / 2.6) % 1, 0.5), x = FLOAT[0] + dx, y = FLOAT[1] + bob;
        const r = (e.loop / 5.2) % 1, w = 4 + r * 12;
        if (r < 0.8) { b.rect(x - w, y + 3, w * 0.7, 1, '#ffe0a0', 0.8 - r * 0.8); b.rect(x + 2 + w * 0.3, y + 3, w * 0.7, 1, '#ffe0a0', 0.8 - r * 0.8); b.rect(x - w * 0.5, y + 4 + r * 2, w, 1, '#f1a64e', 0.8 - r * 0.8); }
        b.rect(x - 1, y - 5, 1, 2, '#2c2030'); b.rect(x - 2, y - 3, 3, 3, '#d04a34'); b.rect(x - 2, y - 3, 1, 3, '#ffb080'); b.rect(x - 2, y, 3, 2, '#ffe9c0'); b.rect(x - 1, y + 2, 2, 1, '#7a4a5c'); b.rect(x - 1, y + 4, 2, 2, '#8a3440');
        // The line, from the tip of the rod.
        const tx = TIP[0] + Math.round(front * e.k), ty = TIP[1];
        for (let j = 0; j <= y - 5 - ty; j++) { const v = j / (y - 5 - ty); b.px(tx + (x - 1 - tx) * v, ty + j, '#ffe6a8'); }
      },
    },
    { name: 'hat', paint: hat, frames: 4, by: [], push: [front, 0], frame: gust },
    {
      name: 'rod', by: [], push: [front, 0],
      paint: (p) => { const c = [128 + X, 110 + Y, 118 + X, 94 + Y, 106 + X, 78 + Y, TIP[0] + X, TIP[1] + Y]; p.stroke(c, [3, 2.6, 2, 1], INK); },
    },
    { name: 'fisher', paint: (p, f) => fisher(p, f), frames: 2, by: [], push: [front, 0], frame: (e) => stage((e.loop / 4) % 1, 0.5) },
    { name: 'fist', paint: (p) => fist(p), by: [], push: [front, 0] },
    { name: 'sleeper', paint: sleeper, frames: 4, by: [], push: [front, 0], frame: (e) => stage((e.loop / 3.2) % 1, 0.45) + ((e.t % 13) > 8.6 && (e.t % 13) < 9.5 ? 2 : 0) },
    { name: 'dozing', paint: (p) => sleepyHead(p), by: [], push: [front, 0] },
    { name: 'arms', paint: arms, frames: 2, frame: (e) => stage((e.loop / 3.2) % 1, 0.45), by: [], push: [front, 0] },
    {
      name: 'sedge', by: [], frames: 3, fps: 1.6, order: [0, 1, 2, 1], push: [front, 0],
      paint: (p, f) => {
        // Grass in front of them, so that they sit in it and not on it.
        for (let i = 0; i < 120; i++) {
          const x = 64 + X + hash(i, 1, 5) * 106, y = 139 + Y + hash(i, 4, 5) * 3, h = 6 + hash(i, 2, 5) * 8 * (x > 72 + X && x < 122 + X ? 0.34 : 1), b = (hash(i, 3, 5) - 0.35) * 6 + (f - 1) * 0.5;
          p.stroke([x, y, x + b * 0.3, y - h * 0.5, x + b, y - h], [2, 1.5, 0.3], ['#1c1a32', '#2c2844', '#241f3a', '#5a4658'][i % 4]!);
        }
        p.rect(0, 138 + Y, p.w, 12, '#1c1a32');
      },
    },
  ],
  states: { evening: { state: 'evening' } },
}];
