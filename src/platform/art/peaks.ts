// Small things of region 5, the mountains and Stonehaven, each made for one
// place: prints that stop in clean snow, what is left of a pit prop, a cleft
// to squeeze through, a bridge folded up against its hinge, setts of a road
// that the sand has taken. (The great hall is among the fronts, fronts.ts.)

import { darken, hash, mix, Pix } from './draw';
import { OAK, piece, TIMBER, type Tone } from './south';
import { TILE_PAINTERS as T, TILE_VARIANTS, type TilePainter } from './tiles';
import { TREE_H, TREE_X, treePix } from './trees';

const INK = '#1f1a24', NIGHT = '#0f0c14';
const SHADE = 'rgba(21,15,31,0.30)', SHADE2 = 'rgba(21,15,31,0.16)';
const ROCK: Tone = { deep: '#38343a', dark: '#5a544e', base: '#7f786d', light: '#a89f8e', hi: '#d6cebb' };
const SLATE: Tone = { deep: '#2f3040', dark: '#444758', base: '#5f6476', light: '#848a9b', hi: '#b4bac6' };

/** One boot in the snow, pointing north: the sole, the heel, the far rim lit. */
function boot(p: Pix, x: number, y: number, left: boolean): void {
  const d = '#a3c0d4', dd = '#7f9fbc', l = '#ffffff';
  p.rect(x, y + 1, 3, 3, d); p.rect(x + (left ? 1 : 0), y, 2, 1, dd); p.rect(x, y + 1, 1, 3, dd);
  p.rect(x + (left ? 0 : 1), y + 5, 2, 2, d); p.rect(x + (left ? 0 : 1), y + 5, 2, 1, dd);
  p.rect(x + 3, y + 1, 1, 3, l); p.rect(x + (left ? 0 : 1), y + 7, 2, 1, l);
}
/** A stride: one foot ahead of the other. */
T.strides = (p) => { boot(p, 9, 1, false); boot(p, 4, 9, true); };
/** Here he stood still, with both feet together. */
T.strides_end = (p) => { boot(p, 4, 5, true); boot(p, 9, 4, false); };

/** Setts of an old road, coming through what lies over it. */
T.setts = (p, _f, v = 0) => {
  const lay = ([
    [[1, 2, 4], [7, 1, 3], [12, 3, 3], [4, 6, 4], [10, 7, 4], [1, 10, 3], [6, 11, 4], [12, 12, 3]],
    [[2, 0, 3], [6, 0, 4], [11, 1, 4], [0, 4, 3], [5, 5, 3], [9, 8, 4], [3, 12, 4]],
    [[9, 2, 4], [2, 4, 3], [6, 6, 4], [12, 8, 3], [3, 9, 3], [8, 12, 3], [0, 12, 2], [13, 13, 3]],
    // where the road is all but gone
    [[2, 3, 4], [11, 1, 3], [7, 8, 3], [12, 11, 4]],
    [[1, 6, 3], [6, 11, 4], [12, 5, 3]],
    [[8, 3, 4], [3, 8, 3], [13, 12, 3], [2, 13, 3], [12, 7, 2]],
  ] as const)[v % 6]!;
  for (const [x, y, w] of lay) {
    if (hash(x, y, 511) < 0.12) continue;
    const c = ['#99958b', '#a39f94', '#8f8b81'][Math.floor(hash(x, y, 512) * 3)]!;
    p.rect(x, y, w, 3, c); p.rect(x, y, w - 1, 1, '#bcb8ab'); p.rect(x + 1, y + 2, w - 1, 1, '#7b776e'); p.rect(x + 1, y + 3, w, 1, SHADE); p.px(x + w, y + 2, SHADE2);
  }
};

TILE_VARIANTS.setts = 6;

/** A pole at the wayside, a long ribbon on it that shows where the wind goes. */
T.ribbon_pole = (p) => {
  for (let x = 4; x < 12; x++) p.px(x, 15, x < 9 ? SHADE : SHADE2);
  piece(p, (q) => { q.rect(3, 1, 2, 14, TIMBER.light); q.rect(4, 1, 1, 14, TIMBER.dark); q.rect(2, 0, 4, 1, TIMBER.hi); }, INK);
  // two ends, the long one flying, the short one hanging from the knot
  piece(p, (q) => {
    for (let x = 5; x < 16; x++) {
      const a = (x - 5) * 0.7, y = Math.round(3.4 - Math.sin(a) * 1.9 + (x - 5) * 0.05), up = Math.cos(a) > 0;
      q.rect(x, y, 1, 2, up ? '#62aecb' : '#2f6f8f'); if (x === 15) q.px(x, y + 1, null);
    }
    for (let y = 5; y < 12; y++) q.rect(6 + (y > 8 ? 1 : 0), y, 2, 1, y > 7 ? '#2f6f8f' : '#4a8fb0');
    q.px(8, 11, null);
  }, '#1b2f42');
  p.rect(2, 3, 4, 2, '#d9a441'); p.rect(2, 3, 3, 1, '#f6dc8c');
};

/** What is left of a pit prop: squared, snapped off, the splinters pale. */
const stub = (p: Pix, x: number, top: number, w: number): void => piece(p, (q) => {
  for (let i = 0; i < w; i++) {
    const y = top + [2, 0, 3, 1, 4][i % 5]!;
    q.rect(x + i, y, 1, 15 - y, i === 0 ? '#9c7a58' : i >= w - 2 ? '#57402f' : '#7a5c42');
    q.rect(x + i, y, 1, 2, i >= w - 2 ? '#c49a6a' : '#e6c08c');
  }
  q.rect(x + 2, top + 7, 1, 4, '#57402f');
}, '#231813');
T.prop_stub = (p) => {
  for (let x = 5; x < 14; x++) p.px(x, 15, SHADE);
  stub(p, 5, 4, 5);
  p.rect(12, 13, 3, 1, '#c49a6a'); p.px(2, 12, '#c49a6a'); p.px(3, 13, '#7a5c42');
};
/** The other one, with a rag tied to it: the only washing up here. */
T.rag_stub = (p) => {
  for (let x = 6; x < 15; x++) p.px(x, 15, SHADE);
  stub(p, 6, 0, 4);
  piece(p, (q) => {
    q.poly([10, 5, 15, 6, 14, 9, 15.6, 13, 12, 11.4, 10, 12], '#a8433f');
    q.line(10, 5, 14, 6, '#d9705c'); q.line(12, 7, 12, 10, '#7a2f35'); q.px(14, 11, '#7a2f35');
  }, '#3a1d26');
  p.rect(5, 5, 6, 2, '#a8433f'); p.rect(5, 5, 5, 1, '#d9705c'); p.px(5, 7, '#7a2f35');
};

/** Roofing slate, split and stacked on two bearers: a low stack, clear of what stands in front of it. */
T.slate_stack = (p) => {
  for (let x = 3; x < 16; x++) { p.px(x, 11, SHADE); if (x > 4 && x < 15) p.px(x, 12, SHADE2); }
  piece(p, (q) => {
    for (const x of [3, 11]) q.rect(x, 9, 2, 2, OAK.dark);
    for (let k = 0; k < 3; k++) {
      const y = 7 - k * 2, a = 1 + Math.round(hash(k, 1, 521) * 1.6), b = 15 - Math.round(hash(k, 2, 521) * 1.6);
      q.rect(a, y, b - a, 2, SLATE.base); q.rect(a, y, b - a, 1, SLATE.light); q.rect(b - 3, y, 3, 2, SLATE.dark); q.rect(a, y + 1, b - a - 2, 1, SLATE.dark); q.px(a, y, SLATE.hi);
    }
    // the top sheets, seen from above, one of them askew
    q.poly([2, 3, 4, 0.6, 14, 0.6, 13, 3], SLATE.light); q.rect(4, 1, 6, 1, SLATE.hi); q.line(9, 1, 8, 2, SLATE.base); q.line(11, 2, 13, 1, SLATE.dark);
  }, INK);
};

/** The flank of a cleft: broken rock on both sides, the dark between. `low`: its foot, where the light still reaches. */
const cleft = (low: boolean) => (p: Pix): void => {
  for (let y = 0; y < 16; y++) {
    const Y = y + (low ? 16 : 0), l = 3 + Math.round(Math.sin(Y * 0.55) * 0.9 + hash(Y >> 2, 1, 531) * 1.8) + (Y < 5 ? 5 - Y : 0), r = 3 + Math.round(Math.sin(Y * 0.47 + 2) * 0.9 + hash(Y >> 2, 2, 531) * 1.8) + (Y < 4 ? 4 - Y : 0);
    for (let x = 0; x < l; x++) p.px(x, y, x === l - 1 ? ROCK.dark : (Y + x) % 7 === 0 ? ROCK.dark : x === 0 ? ROCK.light : ROCK.base);
    for (let x = 16 - r; x < 16; x++) p.px(x, y, x === 16 - r ? ROCK.light : (Y + x) % 6 === 0 ? ROCK.deep : ROCK.dark);
    const k = low ? 0.72 - y * 0.045 : 0.86;
    for (let x = l; x < 16 - r; x++) p.px(x, y, `${NIGHT}${Math.round(Math.max(0, x === l ? k + 0.2 : k) * 255 > 255 ? 255 : Math.max(0, x === l ? k + 0.2 : k) * 255).toString(16).padStart(2, '0')}`);
    p.px(l, y, INK);
  }
};
T.cleft_top = cleft(false);
T.cleft_low = cleft(true);

/** Where a brook comes out from under a cliff: a low mouth in the foot of the rock, the water still dark. Two tiles by two. */
const spring = (ox: number, oy: number) => (p: Pix): void => {
  const w = new Pix(32, 32), roof = (x: number): number => 15 - 9.4 * Math.sqrt(Math.max(0, 1 - ((x - 15.5) / 14.6) ** 2)) + Math.sin(x * 1.1) * 0.7;
  for (let x = 0; x < 32; x++) {
    const y0 = Math.round(roof(x));
    if (x < 1 || x > 30) continue;
    w.px(x, y0 - 2, ROCK.light); w.px(x, y0 - 1, x > 22 ? ROCK.dark : ROCK.base); if (x % 7 === 3) w.px(x, y0 - 1, ROCK.deep);
    for (let y = y0; y < 24; y++) w.px(x, y, y < 16 ? (y === y0 ? INK : NIGHT) : `#10203a${Math.round(255 - (y - 16) * 30).toString(16).padStart(2, '0')}`);
  }
  // two threads of light on the dark water
  for (const [x, y, n] of [[7, 17, 5], [17, 19, 7], [11, 21, 4]] as const) w.rect(x, y, n, 1, '#5f9dbf');
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const c = w.get(x + ox, y + oy); if (c) p.px(x, y, c); }
};
T.spring_00 = spring(0, 0); T.spring_10 = spring(16, 0); T.spring_01 = spring(0, 16); T.spring_11 = spring(16, 16);

/** The old builders' bridge, folded: its leaves stand side by side like the pages of a book, held by a chain. Two tiles. */
const folded = (oy: number) => (p: Pix): void => {
  const w = new Pix(16, 32);
  piece(w, (q) => {
    for (let k = 0; k < 4; k++) {
      const x = 1 + k * 3.5, y0 = 1 + (k % 2), X = Math.round(x);
      // the edge of a leaf from above, board by board, and its end that faces us
      for (let y = y0; y < 24; y++) { const b = (y - y0) % 5 === 4; q.rect(X, y, 3, 1, b ? OAK.dark : k === 0 ? OAK.hi : OAK.light); q.px(X + 2, y, b ? OAK.deep : OAK.base); }
      q.rect(X, 24, 3, 7 - (k % 2), OAK.base); q.rect(X, 24, 1, 7 - (k % 2), OAK.light); q.rect(X + 2, 24, 1, 7 - (k % 2), OAK.dark); q.rect(X, 24, 3, 1, OAK.hi);
      if (k < 3) q.rect(X + 3, y0 + 1, 1, 29 - (k % 2), '#2b1d16');
      // iron at the hinges
      for (const y of [4, 19]) { q.rect(X, y, 3, 2, '#5e5c6a'); q.rect(X, y, 2, 1, '#a8a6b4'); }
    }
  }, '#2b1d16');
  // the chain that holds them
  for (let x = 0; x < 16; x++) { const y = 12 + Math.round(Math.sin((x / 15) * Math.PI) * 1.6); w.px(x, y, x % 3 === 2 ? '#3a3542' : '#c9c5d2'); w.px(x, y + 1, x % 3 === 0 ? '#7d7a88' : '#3a3542'); }
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const c = w.get(x, y + oy); if (c) p.px(x, y, c); }
};
T.bridge_folded_n = folded(0);
T.bridge_folded_s = folded(16);

/** Thin snow left lying on bare stone: flat, no rim and no shadow, only a wet edge where it melts. */
T.snow_melt = (p, _f, v = 0) => {
  const lay = ([[[5, 5, 5, 2.4], [11, 10, 4, 2]], [[9, 6, 5.4, 2.6], [4, 12, 3.2, 1.6]], [[6, 9, 4.4, 2.2], [12.4, 4, 2.6, 1.5], [12, 13, 2, 1]]] as const)[v % 3]!;
  const deep = (x: number, y: number): number => Math.max(...lay.map(([cx, cy, rx, ry], i) => {
    const a = Math.atan2((y + 0.5 - cy) / ry, (x + 0.5 - cx) / rx);
    return 1 + 0.22 * Math.sin(a * 3 + v + i * 2) + 0.12 * Math.sin(a * 5 + i) - Math.hypot((x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry);
  }));
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const d = deep(x, y);
    if (d > 0) p.px(x, y, d > 0.2 ? '#e4f1f1' : '#cfe0e6');
    else if (deep(x - 1, y - 1) > 0 || deep(x, y - 1) > 0) p.px(x, y, 'rgba(60,66,78,0.28)');
  }
};
TILE_VARIANTS.snow_melt = 3;

// ---------------------------------------------------------------- the tarn under the summit
/** What the still water shows is cut into bands by the ripples; every band slips a little to one side. */
function mirrored(src: Pix, p: Pix, ox: number, oy: number, f: number): void {
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const Y = y + oy, band = Math.floor(Y / 5), r = Y % 5;
    // a thread of open water between two bands, broken here and there
    if (Y > 3 && r === 4 && hash((x + ox + band * 5 + f * 2) >> 2, band, 541) < 0.5) continue;
    const c = src.get(x + ox + Math.round(Math.sin(band * 1.9 + f * 1.4) * (0.6 + Y / 50)), Y);
    if (c) p.px(x, y, c);
  }
}
/** The summit, upside down: ridges at the top, the white peak at the bottom. Three tiles by two. */
const SUMMIT = ((): Pix => {
  const q = new Pix(48, 32), tip = 26;
  for (let y = 1; y < 31; y++) {
    const k = (30.5 - y) / 29.5, l = Math.round(tip - 23 * k ** 1.12 + Math.sin(y * 0.8) * 0.9), r = Math.round(tip + 19 * k ** 0.92 + Math.sin(y * 0.65 + 2) * 1.1);
    // the ridge that comes down from the peak and parts the lit side from the dark one
    const ridge = tip + Math.round(Math.sin(y * 0.42) * 2.2 + (30 - y) * 0.12);
    for (let x = l; x <= r; x++) {
      const lit = x < ridge, u = lit ? (ridge - x) / Math.max(1, ridge - l) : (x - ridge) / Math.max(1, r - ridge);
      const snow = y > 17 + Math.sin(x * 0.9) * 2.4 + (u > 0.5 ? 2.5 : 0) || (lit && y > 9 && Math.abs(x - ridge + 5 + (y - 14) * 0.5) < 1.4);
      const cleft = (x * 2 + y * (lit ? 1 : -1) + 80) % 13 < 2;
      q.px(x, y, snow ? (lit ? '#f4fbfb' : '#a3c3d6') : lit ? (cleft ? '#3f6d90' : '#5a89a8') : cleft ? '#234a6c' : '#2f5c80');
    }
  }
  return q;
})();
for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) T[`summit_${i}${j}`] = (p, f) => mirrored(SUMMIT, p, i * 16, j * 16, f);
/** The pine at the edge, upside down beside it: trunk above, tip below. */
const PINE_BELOW = ((): Pix => {
  const q = new Pix(16, 16);
  q.rect(7, 1, 2, 2, '#4a5a6a');
  for (let y = 2; y < 16; y++) {
    const tier = (y - 2) % 5, half = Math.max(0.6, 6.2 - (y - 2) * 0.42 - (tier > 2 ? 1.6 : 0));
    for (let x = Math.round(8 - half); x < Math.round(8 + half); x++) q.px(x, y, tier === 0 ? (x < 9 ? '#cfe4ec' : '#8fb4c8') : x < 8 ? '#3f7486' : '#2c566e');
  }
  return q;
})();
T.pine_mirror = (p, f) => mirrored(PINE_BELOW, p, 0, 0, f);
/**
 * The pine itself, on a block of the cliff that juts out over the water, snow on its back. It stands lower than other
 * trees, so that its crown hides only half of what lies on the ledge behind it. Two tiles, the upper one over the walker.
 */
const ledgePine = (up: boolean): TilePainter => (p) => {
  const t = treePix('snow_pine', 1, true);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const Y = y - 3 + (up ? 0 : 16); const c = Y >= 0 && Y < TREE_H ? t.get(x + TREE_X + 2, Y) : null; if (c && (up || y < 14)) p.px(x, y, c); }
  if (up) return;
  piece(p, (q) => {
    q.poly([0, 13, 2, 11, 14, 11, 16, 13, 16, 16, 0, 16], '#8291a8');
    q.rect(3, 11, 10, 2, '#f4fafa'); q.rect(1, 12, 13, 1, '#f4fafa'); q.rect(1, 13, 4, 1, '#dce9ef'); q.rect(7, 13, 3, 1, '#dce9ef');
    q.rect(5, 13, 1, 3, '#5c6a83'); q.rect(10, 13, 5, 3, '#5c6a83'); q.rect(1, 14, 3, 1, '#b4c2d2'); q.rect(7, 14, 2, 1, '#b4c2d2'); q.px(12, 14, '#8291a8');
  }, '#414e66');
  for (let x = 3; x < 13; x++) if (x < 6 || x > 9) p.px(x, 11, 'rgba(77,116,164,0.35)');
};
T.ledge_pine = ledgePine(false);
T.ledge_pine_top = ledgePine(true);

/** Rails whose ground has gone: they run a hand's breadth out over the pit, bend, and one sleeper still hangs from them. */
T.rails_over = (p) => {
  piece(p, (q) => {
    for (const [y0, n, drop] of [[3, 9, 3.4], [10, 6, 2.2]] as const) for (let i = 0; i < n; i++) {
      const y = Math.round(y0 + drop * (i / n) ** 2);
      q.px(15 - i, y, '#dcd8e6'); q.px(15 - i, y + 1, '#9a96a8');
    }
    // the sleeper, by one nail
    q.line(9, 5, 7, 12, '#9a7650'); q.line(10, 5, 8, 12, '#7a5a3a'); q.px(7, 13, '#4a3424');
  }, '#17141b');
};

/** Where a road is lost in a meadow: worn earth, thinner and thinner to the west, the grass standing in between. */
T.path_end = (p) => {
  for (let y = 1; y < 15; y++) for (let x = 0; x < 16; x++) {
    const off = Math.abs(y - 7.5 + Math.sin(x * 0.5) * 1.2) / 6.5, d = (x + 1) / 16 - off * off * 0.7;
    const n = hash(x >> 1, y >> 1, 551) * 0.6 + hash((x + 1) >> 2, (y + 1) >> 1, 552) * 0.4;
    if (d > n) p.px(x, y, d > n + 0.4 ? '#e2cd97' : '#cdb682');
  }
};

/** The same road where it still shows: it runs in under the edge of the grass. */
T.path_in = (p) => {
  for (let x = 0; x < 6; x++) for (let y = 3; y < 13; y++) if (Math.abs(y - 7.6) < 3.4 + x * 0.25 + Math.sin(x * 1.3) * 0.8) p.px(x, y, '#e2cd97');
};

/** A ground that runs out over the next one in tongues, from the left edge of the cell (or, turned, from its upper edge). */
const fray = (c: string, rim: string, down: boolean) => (p: Pix, _f: number, v = 0): void => {
  const long = (y: number): number => 4 + 4.5 * Math.sin(y * 0.62 + v * 2 + (down ? 1.4 : 0)) + 2.6 * Math.sin(y * 1.35 + v) - (Math.max(0, 3 - y) + Math.max(0, y - 12)) * 1.6;
  const crumb = (x: number, y: number): boolean => [[11, 4, 1.6], [9, 11, 1.2], [13, 9, 1]].some(([a, b, r]) => Math.hypot((x - a!) * 0.7, y - b!) < r!);
  const put = (x: number, y: number, k: string): void => (down ? p.px(y, x, k) : p.px(x, y, k));
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    if (x < long(y) || crumb(x, y)) put(x, y, c);
    else if (x < long(y - 1) || crumb(x, y - 1)) put(x, y, rim);
  }
};
T.fray_snow = fray('#c2d9e6', 'rgba(58,47,58,0.14)', false);
/** Its root, on the last columns (and rows) of the cell it comes from. */
T.fray_snow_in = (p) => { for (let y = 1; y < 15; y++) p.rect(y < 3 || y > 12 ? 13 : 11, y, 5, 1, '#c2d9e6'); };
T.fray_sand_in = (p) => { for (let i = 1; i < 14; i++) { p.rect(13, i, 3, 1, '#e3cf9c'); if (i > 1 && (i < 5 || i > 10)) p.rect(i, 13, 1, 3, '#e3cf9c'); } p.rect(12, 13, 3, 2, '#e3cf9c'); };
T.fray_sand = fray('#e3cf9c', 'rgba(58,47,58,0.14)', false);
T.fray_sand_s = fray('#e3cf9c', 'rgba(58,47,58,0.14)', true);

/** Tone of the hall of Stonehaven and of the rock it is cut from. */
export const HALL: Tone = { deep: '#45413f', dark: '#6b665d', base: '#918b7e', light: '#b6af9f', hi: '#dcd5c2' };
/** One of the two who look down from above the door of the hall. `lost`: his nose is gone, and somebody has carved him a small new one. */
export function giant(p: Pix, cx: number, top: number, lost: boolean): void {
  const t = HALL;
  piece(p, (q) => {
    const X = (d: number): number => cx + d;
    // shoulders of the block he is cut from, beard, cheeks, brow, cap
    q.poly([X(-12), top + 4, X(12), top + 4, X(12), top + 19, X(8), top + 27, X(4), top + 31, X(-4), top + 31, X(-8), top + 27, X(-12), top + 19], t.base);
    q.map((x, y) => (x < X(-8) ? t.light : x >= X(8) ? t.dark : y > top + 23 && (x - cx + 40) % 4 === 0 ? t.dark : undefined));
    q.rect(X(-13), top, 26, 5, t.light); q.rect(X(-13), top, 26, 1, t.hi); q.rect(X(-13), top + 4, 26, 1, t.dark); q.rect(X(10), top + 1, 3, 4, t.dark);
    for (const d of [-9, -3, 3]) { q.rect(X(d), top + 2, 3, 2, t.base); q.px(X(d), top + 2, t.dark); }
    // brows that jut out, deep eyes under them
    q.rect(X(-10), top + 7, 20, 2, t.hi); q.rect(X(6), top + 7, 4, 2, t.light); q.px(X(-10), top + 7, t.light);
    for (const d of [-9, 2]) {
      q.rect(X(d), top + 9, 7, 5, t.deep); q.rect(X(d + 1), top + 11, 5, 2, '#cfc7b2'); q.rect(X(d + 3), top + 11, 2, 2, INK); q.rect(X(d), top + 14, 7, 1, t.light);
    }
    // cheekbones, mouth
    q.rect(X(-8), top + 15, 4, 1, t.light); q.rect(X(4), top + 16, 4, 1, t.dark);
    q.rect(X(-6), top + 22, 12, 1, t.deep); q.rect(X(-5), top + 23, 9, 1, t.light); q.rect(X(-7), top + 20, 5, 1, t.light); q.rect(X(2), top + 20, 5, 1, t.dark); q.px(X(-7), top + 21, t.dark); q.px(X(6), top + 21, t.dark);
    if (!lost) {
      q.poly([X(-2), top + 7, X(2), top + 7, X(4), top + 19, X(-4), top + 19], t.light); q.rect(X(-2), top + 8, 1, 10, t.hi); q.poly([X(1), top + 8, X(2), top + 8, X(4), top + 19, X(1), top + 19], t.dark); q.rect(X(-4), top + 19, 8, 1, t.deep);
    } else {
      // a rough scar, and in it a nose that would suit a child, of fresher stone
      q.poly([X(-2), top + 8, X(2), top + 9, X(4), top + 17, X(1), top + 19, X(-3), top + 18, X(-4), top + 15], mix(t.base, t.dark, 0.55));
      for (const [x, y] of [[-2, 10], [0, 12], [2, 16], [-3, 16], [1, 18]] as const) q.px(X(x), top + y, t.deep);
      q.rect(X(-1), top + 13, 2, 4, '#efe7d2'); q.rect(X(-2), top + 15, 4, 2, '#efe7d2'); q.px(X(1), top + 15, '#b6a98c'); q.px(X(1), top + 16, '#b6a98c'); q.rect(X(-2), top + 17, 4, 1, t.deep);
    }
  }, darken(t.deep, 0.35));
}
