// A4, the float, close, seen from the bank. `glass` true: the bobbing dies away and the water becomes a perfect mirror
// of nothing. `line` true: one straight violet line slides in under the float.

import { along, hash, mix, noise, Sheet, type Ramp } from './kit';
import { between, type Env, type Shot } from './shot';

const X = 8, Y = 4, W = 176, H = 152;
/** Where the float stands in the water. */
const AT = { x: 92, y: 74 };
const DAY: Ramp = ['#2f5f8a', '#3a719c', '#4a82ad', '#5f9dc0', '#75b8cd', '#96cdd5'];
const dying = (e: Env): number => (e.look.glass === true ? between(e.since('glass') > 1e5 ? 9 : e.since('glass'), 0, 0.9) : 0);

function lake(p: Sheet, f: number): void {
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const v = y / H, a = (f / 3) * Math.PI * 2;
    const swell = Math.sin(y * 0.16 + noise(x, y, 40, 3) * 5 + a) * 0.07 * (0.4 + v);
    p.px(x, y, along(DAY, 0.98 - v * 0.86 + swell + (noise(x * 0.5, y * 2.4, 22, 9) - 0.5) * 0.22, x, y, 0.35));
  }
  // The sky in it: pale strokes, longer and further apart as they come nearer.
  for (let y = 3; y < H; y += 3 + Math.floor(y / 26)) {
    const v = y / H;
    for (let i = 0; i < (v < 0.26 ? 4 : 6); i++) {
      const cx = hash(i, y, 11) * W, len = (4 + v * 26 * hash(i, y, 12)) * (0.65 + 0.45 * Math.sin((f / 3 + hash(i, y, 13)) * Math.PI * 2));
      const pale = noise(cx, y, 44, 15) > 0.5;
      // The light lies in a few patches; round the float the water is left to the rings.
      if (Math.hypot((cx - AT.x - 8) / 62, (y - AT.y - 4) / 26) < 1 || (pale && v < 0.5 && noise(cx, y * 2.2, 26, 19) < 0.52)) continue;
      const c = pale ? (v < 0.5 ? '#d5ece2' : '#96cdd5') : v < 0.5 ? '#5f9dc0' : '#28547e';
      p.rect(Math.round(cx - len / 2), y, Math.round(len), 1, c);
      if (v > 0.35) p.rect(Math.round(cx - len / 2 + len * 0.3), y + 1, Math.round(len * 0.55), 1, c);
    }
  }
}

const RED: Ramp = ['#7a2430', '#a8343a', '#c4493e', '#e27a62', '#f6b49a'];
const CREAM: Ramp = ['#a08f78', '#c5b499', '#f6e3bc', '#fff4dc'];
/** Cap, body and stalk; the waterline is at row 38 of a 28 x 44 sheet. */
function float(p: Sheet, upside: boolean, broken = false): void {
  const s = new Sheet(28, 44);
  const round = (y: number): number => Math.sqrt(Math.max(0, 1 - ((y - 27) / 14) ** 2)) * 9;
  for (let y = 14; y < 38; y++) {
    const r = round(y);
    for (let x = Math.round(14 - r); x < Math.round(14 + r); x++) {
      const u = (x + 0.5 - 14) / Math.max(1, r), red = y < 26, k = u < -0.62 ? 1 : u < -0.28 ? 3 : u < 0.36 ? 2 : u < 0.72 ? 1 : 0;
      s.px(x, y, (red ? RED : CREAM)[red ? k + (k === 3 ? 0 : 0) : Math.min(3, k)]!);
    }
  }
  for (let y = 25; y < 27; y++) for (let x = 0; x < 28; x++) if (s.get(x, y)) s.px(x, y, '#fff4dc');
  for (let y = 27; y < 28; y++) for (let x = 0; x < 28; x++) if (s.get(x, y)) s.px(x, y, '#7e6a58');
  s.rect(9, 18, 2, 4, RED[4]!); s.px(9, 23, RED[4]!);
  s.rect(13, 5, 2, 9, '#5b4030'); s.rect(13, 5, 1, 9, '#bd9a68'); s.rect(12, 3, 4, 2, '#c4493e'); s.px(12, 3, '#f6b49a');
  s.outline('#1f1a24');
  for (let x = 0; x < 28; x++) for (let y = 38; y < 44; y++) s.d[y * 28 + x] = null;
  if (!upside) { p.lay(s); return; }
  // Its image: the thing itself turned over, one step darker, with no line drawn round it.
  for (let y = 0; y < 38; y++) for (let x = 0; x < 28; x++) { const c = s.get(x, 37 - y); if (c && c !== '#1f1a24') p.px(x, y, mix(mix(c, '#28547e', 0.42), '#101a3a', 0.18)); }
  if (!broken) return;
  // On moving water it comes apart into level slices.
  for (let y = 5; y < 38; y++) if ((y * 7) % 5 < (y > 20 ? 3 : 2)) for (let x = 0; x < 28; x++) p.d[y * 28 + x] = null;
}

const bob = (e: Env): number => { const a = 1 - dying(e); return Math.round(Math.sin(e.loop * 3.1) * 1.9 * a + Math.sin(e.loop * 7) * 0.6 * a); };
const lean = (e: Env): number => Math.round(Math.sin(e.loop * 2.2) * 1.2 * (1 - dying(e)));

export const SHOTS: readonly Shot[] = [{
  id: 'a4_float', size: [W, H], ground: '#28416a',
  layers: [
    { name: 'glass', by: [], paint: (p) => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) p.px(x, y, along(['#21375c', '#274470', '#2c4d7c'], 0.95 - (y / H) * 0.9, x, y, 0.1)); } },
    { name: 'lake', paint: lake, by: [], frames: 3, fps: 2.6, push: [2, 0], show: (e) => (dying(e) >= 1 ? false : 1 - between(dying(e), 0.25, 1)) },
    {
      name: 'rings',
      live: (b, e) => {
        // A ring for every bob. When the bobbing stops no new ones are born, and the old ones run out.
        const stop = e.look.glass === true ? e.loop - (e.since('glass') > 1e5 ? 99 : e.since('glass')) - 0.15 : 1e9;
        const every = 1.02;
        for (let i = 0; i < 4; i++) {
          const born = (Math.floor(e.loop / every) - i) * every, k = (e.loop - born) / (every * 3.4);
          if (born > stop || k >= 1) continue;
          const rx = 11 + k * 62, ry = 3 + k * 17;
          const n = Math.round(rx * 1.5);
          for (let j = 0; j < n; j++) {
            const a = (j / n) * Math.PI * 2;
            if (hash(j, i + Math.floor(born * 10), 5) < k * 0.8 - 0.1 + dying(e) * 0.75 + (e.look.line === true ? 1 : 0)) continue;
            const y = AT.y + Math.sin(a) * ry, top = Math.sin(a) < 0;
            b.rect(AT.x + Math.cos(a) * rx - 1, y, 2 + Math.abs(Math.sin(a)) * 4, 1, top ? (k < 0.5 ? '#f2fbf6' : '#b8e0dc') : k < 0.5 ? '#b8e0dc' : '#4a82ad');
            if (!top && k < 0.5) b.rect(AT.x + Math.cos(a) * rx - 1, y + 1, 4, 1, '#2f5f8a');
          }
        }
      },
    },
    { name: 'image', size: [28, 38], at: [AT.x - 14, AT.y], by: [], frames: 2, frame: (e) => (dying(e) >= 1 ? 1 : 0), paint: (p, f) => float(p, true, f === 0), move: (e) => [lean(e), 0], wave: (e) => (dying(e) >= 1 ? null : { amp: 1.4 * (1 - dying(e)), length: 9, speed: 0.8 }) },
    {
      // It slides in under the float, thin, a point in front, and shines through the image.
      name: 'violet', show: (e) => e.look.line === true,
      live: (b, e) => {
        const t = e.since('line') > 1e5 ? 9 : e.since('line'), x = Math.round(172 - between(t, 0, 0.75) * 190), y = AT.y + 8;
        b.rect(x + 10, y, 200, 1, '#c77dff'); b.rect(x + 4, y, 6, 1, '#8b4fc9'); b.rect(x, y, 4, 1, '#4b2a78');
        const l = Math.max(x + 14, AT.x - 20);
        if (l < AT.x + 26) { b.rect(l - 6, y, AT.x + 32 - l, 1, '#dcb4ff'); b.rect(l, y, AT.x + 20 - l, 1, '#f4e8ff'); }
        b.rect(x + 22, y + 1, 200, 1, '#4b2a78');
      },
    },
    { name: 'float', size: [28, 44], at: [AT.x - 14, AT.y - 38], by: [], paint: (p) => float(p, false), move: (e) => [lean(e), bob(e)], mask: () => (y) => (y < AT.y + 1 ? [0, 160] : null) },
    {
      name: 'collar',
      live: (b, e) => {
        if (e.look.line === true) return;
        const c = dying(e) >= 1 ? '#5b86ad' : '#d5ece2', x = AT.x + lean(e);
        b.rect(x - 9, AT.y + 1, 18, 1, c); b.rect(x - 11, AT.y, 3, 1, c); b.rect(x + 8, AT.y, 3, 1, c);
        // Two sparks of sun on the water, until there is no movement to make them.
        if (dying(e) < 0.4) for (let i = 0; i < 9; i++) { const on = (e.loop * 0.7 + hash(i, 1, 3)) % 1; if (on < 0.3) b.rect(12 + hash(i, 2, 3) * 136, 10 + hash(i, 3, 3) * 96, on < 0.15 ? 3 : 1, 1, '#f2fbf6'); }
      },
    },
    {
      // The line, from the top of the rod in the corner to the float, tied low on its side.
      name: 'line',
      live: (b, e) => {
        const x0 = 49, y0 = 113, x1 = AT.x - 7 + lean(e), y1 = AT.y - 3 + bob(e), sag = 8 - bob(e);
        let py = y0;
        for (let x = x0; x <= x1; x++) {
          const u = (x - x0) / (x1 - x0), y = Math.round(y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * sag);
          b.rect(x, Math.min(y, py), 1, Math.max(1, Math.abs(y - py)), '#f2fbf6'); py = y;
        }
      },
    },
    {
      name: 'rod', by: [],
      paint: (p) => {
        p.stroke([-6 + X, 152 + Y, 20 + X, 132 + Y, 50 + X, 113 + Y], [8, 5.4, 2.2], '#1f1a24');
        p.stroke([-6 + X, 151.6 + Y, 20 + X, 131.8 + Y, 49 + X, 113.4 + Y], [6, 3.6, 0.8], '#8f6a42');
        p.stroke([-6 + X, 150 + Y, 20 + X, 130.6 + Y, 48 + X, 113 + Y], [2, 1.2, 0.4], '#d9b880');
        for (const [x, y] of [[8, 141], [30, 125.5]] as const) p.stroke([x - 2 + X, y - 4 + Y, x + 2.6 + X, y + 3 + Y], [2.4, 2.4], '#c4493e');
        p.ell(50 + X, 113 + Y, 2.2, 2.2, '#1f1a24'); p.px(49 + X, 112 + Y, '#f0dba8'); p.px(50 + X, 112 + Y, '#f0dba8');
      },
    },
  ],
  states: { alive: {}, glass: { glass: true }, line: { glass: true, line: true } },
}];
