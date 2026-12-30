// E1, one cloud: he hears thunder and looks up. A clear afternoon over the tops of the woods, and one white cloud in it.

import { hash, noise, type Ramp, type Sheet } from './kit';
import type { Shot } from './shot';

const SKY: Ramp = ['#4a86c0', '#66a3d0', '#8cc3dc', '#b8dfe2'];
const FAR: Ramp = ['#4f8a72', '#6aa57c'], NEAR: Ramp = ['#1f4a3c', '#2f6a48', '#4f8f4c', '#83b45c'];

/** The wood from below: round crowns shoulder to shoulder, each lit from the upper left. */
function crowns(p: Sheet, low: number, n: number, size: number, r: Ramp, seed: number): void {
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) / n) * p.w + (hash(i, 1, seed) - 0.5) * 6, s = size * (0.8 + hash(i, 2, seed) * 0.45), y = low - hash(i, 3, seed) * size * 0.5;
    p.ell(x, y, s, s * 0.95, r[0]!); p.rect(x - s, y, s * 2, 90, r[0]!);
    p.ell(x - s * 0.12, y - s * 0.1, s * 0.86, s * 0.8, r[1]!);
    if (r[2]) for (let k = 0; k < 26; k++) {
      const a = hash(k, i, seed + 1) * 6.28, d = Math.sqrt(hash(k, i, seed + 2)) * 0.8, u = Math.cos(a) * d - 0.12, v = Math.sin(a) * d - 0.15;
      p.ell(x + u * s, y + v * s, 2.6, 1.7, u + v < -0.35 ? r[3]! : u + v < 0.15 ? r[2]! : r[0]!);
    }
  }
}

export const SHOTS: readonly Shot[] = [{
  id: 'e1_cloud', size: [184, 160], ground: '#4a86c0',
  layers: [
    { name: 'sky', by: [], paint: (p) => { p.blend(0, 0, p.w, 132, SKY, 0.5); } },
    { name: 'cloud', by: [], size: [90, 44], at: [38, 22], drift: [1.6, 0], paint: (p) => {
      for (const [x, y, w, h] of [[14, 26, 9, 6], [28, 20, 12, 10], [45, 15, 15, 13], [61, 21, 11, 9], [74, 27, 8, 5]] as const) p.ell(x, y, w, h, '#f4fafa');
      p.rect(4, 31, 80, 20, null); p.rect(8, 26, 70, 5, '#f4fafa');
      // Grey only underneath, where it is thick.
      p.map((x, y) => { const low = 31 - y; return low < 4 + noise(x, 3, 9, 7) * 5 && low >= 0 ? (low < 2 ? '#a9c6d6' : '#cfe2ea') : undefined; });
      p.rect(8, 30, 3, 1, null); p.rect(75, 30, 4, 1, null);
    } },
    { name: 'far', by: [], push: [2, 0], paint: (p) => crowns(p, 134, 15, 9, FAR, 5) },
    { name: 'near', by: [], push: [5, 0], paint: (p) => crowns(p, 150, 8, 17, NEAR, 9) },
    { name: 'birds', live: (b, e) => { for (const [i, x0] of [0, 9, 15].entries()) { const x = 24 + x0 + e.t * 5, y = 84 + i * 3 + Math.sin(e.t * 1.4 + i) * 1.5, up = Math.floor(e.loop * 5 + i) % 2; b.px(x, y, '#2f5f8a'); b.px(x - 1, y - up, '#2f5f8a'); b.px(x + 1, y - up, '#2f5f8a'); b.px(x - 2, y - up, '#2f5f8a'); b.px(x + 2, y - up, '#2f5f8a'); } } },
  ],
  states: { plain: {} },
}];
