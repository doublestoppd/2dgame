// What people of the story carry, and the people carrying it.
//
// The bucket is one stamp for the whole game: on the grass, in Vaelkor's hands, in the arms of a child. Wood, two iron
// hoops, and a handle of thick blue rope that stands up over it: the blue bow is how it is known again.
//
//   prop:bucket           0 empty, 1 water, 2-3 a fish turning in the water, 4 tipped over, water running out
//   prop:bread_basket     Nell's: loaves under a cloth;  prop:empty_basket
//   prop:jo_lantern       0-1 lit, 2 dark
//   hum:<look>:<what>     people with something in their hands, 8 frames in the order of `hum:*`, 24 x 20 or wider,
//                         feet where those of the plain figure are (render.ts sets every figure by its feet)

import { LOOKS } from '../../game/data';
import { type Dir, type Look, body, groundShadow, rim } from './creatures';
import { K, Pix, type SpriteDef, darken, lighten } from './draw';

type Reg = Record<string, SpriteDef>;
const W = '#b07c48';
/** The colors of the bucket; the painted scenes use the same. */
export const BUCKET = { rope: '#2f62e6', ropeHi: '#8dbbff', ropeLo: '#1c3a9c', wood: W, woodHi: '#e2b67c', woodLo: '#7d5230', iron: '#565463', ironHi: '#a5a5b6', ironLo: '#383642', dark: '#3a2618', water: '#58b4dc', waterHi: '#d6f4fb', fish: '#f08a34', fishHi: '#ffc87a', fishLo: '#b04f22' } as const;
const PAL = { k: K, b: BUCKET.rope, B: BUCKET.ropeHi, c: BUCKET.ropeLo, w: W, h: BUCKET.woodHi, d: BUCKET.woodLo, g: BUCKET.iron, G: BUCKET.ironHi, i: BUCKET.ironLo, o: BUCKET.dark, a: BUCKET.water, A: BUCKET.waterHi, f: BUCKET.fish, F: BUCKET.fishHi, e: BUCKET.fishLo, s: '#ffffff' };
/** Handle up, seen a little from above, 11 x 12. */
const PAIL = [
  '...kkkkk...',
  '.kkBBBbbkk.',
  '.kBkkkkkck.',
  'kBk.....kck',
  'kBk.....kck',
  'kbhhhhhhhck',
  'khooooooodk',
  'khhooooowdk',
  'kwhhhhhhwdk',
  '.kGGgggiik.',
  '.kwhwdwddk.',
  '..kkkkkkk..',
];
const WET = ['AAaaaaa', '.aaaaa.'];
const FISH = [
  ['......kk.', '.kkk.kfek', 'kfFFkkfk.', 'ksffffek.', '.kfffekk.'],
  ['.kk......', 'kefk.kkk.', '.kfkkFFfk', '.kefffFsk', '.kkeeffk.'],
];
/** The bucket with its upper left corner at x, y. */
export function pail(p: Pix, x: number, y: number, what: 'empty' | 'water' | 'fish' | 'turned' = 'empty'): void {
  p.stamp(PAIL, PAL, x, y);
  if (what === 'empty') return;
  p.stamp(WET, PAL, x + 2, y + 6);
  if (what === 'water') return;
  p.stamp(FISH[what === 'fish' ? 0 : 1]!, PAL, x + 1, y + 3);
  p.stamp(['.aa.a.a.'], PAL, x + 2, y + 7);
}
/** Lying on its side, the mouth to the left. */
const TIPPED = [
  '...kkkkkkk.',
  '.kkhhgwwgdk',
  'kookwGwwGdk',
  'kookwgwwgdk',
  'kookwgwwgdk',
  'kookwgwdgdk',
  '.kkddidddk.',
  '...kkkkkkk.',
];

const LOAF = { c: '#d9944a', C: '#f6cf8c', d: '#9a5a2c' };
const BASKET = [
  '....kkkkk....',
  '..kkwhhhwkk..',
  '.kwkkkkkkkdk.',
  '.kwk.....kdk.',
  'kkkkkkkkkkkkk',
  'khwhwhwhwhwdk',
  'kwdwdwdwdwddk',
  'khwhwhwhwhwdk',
  'kwdwdwdwdwddk',
  '.kwhwhwhwddk.',
  '..kkkkkkkkk..',
];
/** A wicker basket, 13 x 11; with bread in it the loaves stand up over the rim beside a checked cloth. */
export function basket(p: Pix, x: number, y: number, bread = true): void {
  p.stamp(BASKET, PAL, x, y);
  if (!bread) { p.stamp(['ooooooooo'], PAL, x + 2, y + 5); return; }
  p.stamp(['.kkk.kkkk.', 'kCCckCCcck', 'kCdcckCdcd', 'kcccckcccd'].map((r) => r.padEnd(11, 'k')), { ...LOAF, k: K }, x + 1, y + 1);
  p.stamp(['rrr', 'rsr', 'srs'], { r: '#c4493e', s: '#f4efd0' }, x + 9, y + 3);
  p.px(x + 12, y + 3, K); p.px(x + 12, y + 4, K); p.px(x + 10, y + 2, K); p.px(x + 11, y + 2, K); p.px(x + 9, y + 2, K);
}
const LAMP = [
  '..kkkk..',
  '.kGggik.',
  '.k.kk.k.',
  'kkGggikk',
  'kGgggiik',
  '.klLLyk.',
  '.kLsLyk.',
  '.kLsLyk.',
  '.klLyyk.',
  'kGgggiik',
  '.kkkkkk.',
];
/** Jo's lantern: iron and four panes, 8 x 11. */
export function lamp(p: Pix, x: number, y: number, lit = 0): void {
  p.stamp(LAMP, { ...PAL, l: lit === 1 ? '#ffd27a' : '#f6b84c', L: '#ffe9a0', y: '#f1983c', s: lit === 1 ? '#fff6d8' : '#ffffff', ...(lit === 2 ? { l: '#5f7c8c', L: '#7fa0ae', y: '#486270', s: '#b7d3dc' } : {}) }, x, y);
}

const sprite = (reg: Reg, id: string, w: number, h: number, frames: number, paint: (p: Pix, f: number) => void): void => { reg[id] = { w, h, frames, paint }; };

/** Somebody with something in his hands: `paint` gets the bare figure's painter and lays the thing before or behind it. */
type Hold = (p: Pix, dir: Dir, step: number, who: () => void, look: Look, cx: number) => void;
function holding(reg: Reg, id: string, look: Look, w: number, hold: Hold): void {
  const cx = w / 2, big = look.species === 'vaelkor' || look.species === 'cairn';
  reg[id] = { w, h: 20, frames: 8, paint: (p, f) => {
    const d = Math.floor(f / 2) % 4, dir: Dir = d === 0 ? 'down' : d === 1 ? 'up' : 'side';
    const who = (): void => {
      const s = new Pix(16, 16);
      body(s, look, dir, f % 2); rim(s);
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const c = s.get(x, y); if (c) p.px(cx - 8 + x, y + 4, c); }
    };
    hold(p, dir, f % 2, who, look, cx);
    groundShadow(p, cx, big ? 6 : 5);
    if (d === 3) p.mirror();
  } };
}
const arms = (L: Look): [string, string, string] => { const c = L.species === 'vaelkor' ? L.coat ?? '#74538e' : L.coat ?? '#5f7f4e'; return [c, lighten(c, 0.35), L.species === 'veil' || L.species === 'vaelkor' ? lighten(L.skin ?? '#9a86c0', 0.3) : L.skin ?? '#f0c8a0']; };

/** One thing carried in front with both arms round it. `iw`, `ih`: its size; `grip`: the row where the hands lie on its sides. */
const before = (iw: number, ih: number, draw: (p: Pix, x: number, y: number) => void, grip: number): Hold => (p, dir, step, who, L, cx) => {
  const [arm, armHi, skin] = arms(L), y = 18 - ih + step;
  if (dir === 'up') { // seen past his side: he carries it a little to the right
    draw(p, cx + 1, y); who(); p.rect(cx + 3, y + grip - 3, 2, 3, darken(arm, 0.2)); p.px(cx + 4, y + grip, skin); return;
  }
  if (dir === 'down') { // (nearly as big as they are: at one side, so that the face stays free. The tall one has both hands on it.)
    const tall = L.species === 'vaelkor', x = cx - iw - (L.species === 'veil' ? 0 : tall ? 3 : 2);
    if (!tall) draw(p, x, y);
    who();
    if (tall) { draw(p, x, y); p.rect(cx - 5, y + grip + 2, 7, 2, arm); p.rect(cx - 5, y + grip + 2, 7, 1, armHi); p.rect(cx - 6, y + grip + 2, 2, 2, skin); }
    p.rect(cx - 6, y + grip - 2, 3, 2, arm); p.rect(cx - 6, y + grip - 2, 3, 1, armHi); p.rect(cx - 8 + (tall ? 1 : 0), y + grip - 1, 2, 2, skin); return;
  }
  who();
  draw(p, cx - iw - 1, y);
  p.rect(cx - 4, y + grip - 2, 4, 2, arm); p.rect(cx - 4, y + grip - 2, 4, 1, armHi); p.rect(cx - 6, y + grip - 1, 2, 2, skin); p.rect(cx - 6, y + grip + 1, 2, 1, K);
};
/** Two things, one in each hand; walking one is ahead of him and one behind. */
const both = (iw: number, ih: number, draw: (p: Pix, x: number, y: number) => void): Hold => (p, dir, step, who, L, cx) => {
  const [arm, armHi, skin] = arms(L), y = 18 - ih;
  if (dir === 'side') { draw(p, cx + 4, y + 1 - step); who(); draw(p, cx - iw - 1, y + step); p.rect(cx - 5, y + step + 1, 4, 2, arm); p.rect(cx - 5, y + step + 1, 4, 1, armHi); p.rect(cx - 7, y + step, 2, 2, skin); return; }
  who();
  draw(p, cx - 6 - iw, y + step); draw(p, cx + 6, y + 1 - step);
  p.rect(cx - 9, y + step, 3, 2, skin); p.rect(cx - 7, y + step + 1, 2, 2, arm); p.px(cx - 7, y + step + 1, armHi);
  p.rect(cx + 6, y + 1 - step, 3, 2, skin); p.rect(cx + 5, y + 2 - step, 2, 2, darken(arm, 0.25));
};

/** A lantern held out in one hand. */
const light: Hold = (p, dir, step, who, L, cx) => {
  const [arm, armHi, skin] = arms(L), y = 7 + step;
  if (dir === 'up') { lamp(p, cx + 4, y, step); who(); p.rect(cx + 4, y + 1, 3, 2, darken(arm, 0.25)); p.rect(cx + 7, y, 2, 1, skin); return; }
  who();
  const x = dir === 'down' ? cx - 13 : cx - 14;
  lamp(p, x, y, step); p.rect(x + 7, y + 3, dir === 'down' ? 2 : 6, 2, arm); p.rect(x + 7, y + 3, dir === 'down' ? 2 : 6, 1, armHi); p.rect(x + 4, y + 1, 3, 2, skin); p.px(x + 7, y + 2, arm);
};
const RUNG = { wood: '#c99a5e', hi: '#f0cd94', lo: '#8a5f34' };
/** A ladder from (x, y): two rails `gap` apart, upright or on its side. */
export function ladder(p: Pix, x: number, y: number, len: number, gap: number, flat = false): void {
  const q = new Pix(p.w, p.h), r = (a: number, b: number, w: number, h: number, c: string): void => { if (flat) q.rect(x + b, y + a, h, w, c); else q.rect(x + a, y + b, w, h, c); };
  for (let i = 2; i < len - 1; i += 4) { r(1, i, gap, 1, RUNG.wood); if (!flat) r(1, i, gap, 1, RUNG.hi); }
  r(0, 0, 2, len, RUNG.wood); r(0, 0, 1, len, RUNG.hi); r(gap, 0, 2, len, RUNG.wood); r(gap + 1, 0, 1, len, RUNG.lo);
  q.outline(K);
  q.d.forEach((c, i) => { if (c) p.d[i] = c; });
}
const climbing: Hold = (p, dir, step, who, L, cx) => {
  const [arm, armHi, skin] = arms(L);
  if (dir === 'side') { ladder(p, cx - 15, 11 + step, 30, 3, true); const q = new Pix(p.w, p.h), own = p.d.slice(); p.d.fill(null); who(); q.d.splice(0, q.d.length, ...p.d); p.d.splice(0, p.d.length, ...own);
    // the head in front of it, the rest of him behind
    q.d.forEach((c, i) => { const yy = Math.floor(i / p.w); if (c && (yy < 11 + step || p.d[i] == null)) p.d[i] = c; });
    p.rect(cx - 2, 14 + step, 3, 3, arm); p.rect(cx - 2, 14 + step, 3, 1, armHi); p.rect(cx - 3, 11 + step, 3, 2, skin); return; }
  if (dir === 'down') { ladder(p, cx + 2, 1 + step, 17, 5); who(); p.rect(cx + 3, 11 + step, 3, 2, darken(arm, 0.25)); p.rect(cx + 6, 10 + step, 2, 2, skin); return; }
  who(); ladder(p, cx - 11, 1 + step, 17, 5); p.rect(cx - 6, 11 + step, 3, 2, arm); p.rect(cx - 7, 10 + step, 2, 2, skin);
};
const SPEAR = { shaft: '#a98a5e', shaftLo: '#6f5538', head: '#dfe9f2', headLo: '#8fa6bd', tie: '#65b7bc' };
const spear: Hold = (p, dir, step, who, L, cx) => {
  const skin = arms(L)[2], x = dir === 'up' ? cx + 5 : dir === 'down' ? cx - 6 : cx - 5;
  const pole = (): void => { const q = new Pix(p.w, p.h); q.rect(x, 5, 1, 13, SPEAR.shaft); q.rect(x, 12, 1, 6, SPEAR.shaftLo); q.px(x, 5, SPEAR.tie); q.rect(x, 1, 1, 4, SPEAR.head); q.rect(x + 1, 2, 1, 2, SPEAR.headLo); q.px(x - 1, 3, SPEAR.head); q.outline(K); q.d.forEach((c, i) => { if (c) p.d[i] = c; }); };
  who(); pole(); p.rect(x, 12 + step, 2, 2, skin); p.px(x + (dir === 'up' ? -1 : 1), 12 + step, skin);
};
/** Arn's new hammer, carried upright: a short pale shaft with a red grip, and a small bright head, as it hangs on the wall of the forge later on. */
const hammer: Hold = (p, dir, step, who, L, cx) => {
  const skin = arms(L)[2], x = dir === 'up' ? cx + 5 : cx - 7;
  const tool = (): void => { const q = new Pix(p.w, p.h); q.rect(x, 5, 2, 11, '#d9b483'); q.rect(x + 1, 5, 1, 11, '#a98a5e'); q.rect(x, 13, 2, 3, '#a84a4c'); q.rect(x - 3, 3, 8, 3, '#8fb4c8'); q.rect(x - 3, 3, 8, 1, '#f0ffff'); q.rect(x - 3, 5, 8, 1, '#4a6a80'); q.outline(K); q.d.forEach((c, i) => { if (c) p.d[i] = c; }); };
  who(); tool(); p.rect(x, 11 + step, 2, 2, skin); p.px(x + (dir === 'up' ? -1 : 2), 11 + step, skin);
};
/** A sheet of paper with five lines on it, held up before the chest to be read. */
const paper = (p: Pix, x: number, y: number): void => { p.rect(x, y, 9, 8, K); p.rect(x + 1, y + 1, 7, 6, '#f4ead0'); p.rect(x + 1, y + 1, 7, 1, '#ffffff'); for (const [a, w] of [[2, 5], [4, 4], [5, 5]] as const) p.rect(x + 2, y + a, w, 1, '#8a7a68'); };
const reading: Hold = (p, dir, step, who, L, cx) => {
  const [arm, , skin] = arms(L), y = 11 + step;
  if (dir === 'up') { paper(p, cx - 4, y - 1); who(); return; }
  who();
  if (dir === 'down') { paper(p, cx - 4, y); p.rect(cx - 6, y + 4, 2, 2, skin); p.rect(cx + 5, y + 4, 2, 2, skin); p.rect(cx - 6, y + 6, 2, 1, arm); p.rect(cx + 5, y + 6, 2, 1, arm); return; }
  p.rect(cx - 10, y - 1, 4, 9, K); p.rect(cx - 9, y, 2, 7, '#f4ead0'); p.rect(cx - 9, y, 1, 7, '#ffffff'); p.rect(cx - 7, y + 4, 2, 2, skin); p.rect(cx - 5, y + 4, 3, 2, arm);
};
/** The ore crate from the mine yard, 14 x 11: a flat lid of three planks to sit on, iron corners, a pick burnt into its side. */
const CRATE = [
  '.kkkkkkkkkkkk.',
  'khhhwhhhhwhhwk',
  'kwhhhwhhhhwhhk',
  'kdddddddddddik',
  'kGkwwwwwwwwkik',
  'kgkwwkkkkwdkik',
  'kgkwkwkwwkdkik',
  'kdddddkddddddk',
  'kGkwwwkwwwdkik',
  'kgkdddddddDkik',
  '.kkkkkkkkkkkk.',
];
export function crate(p: Pix, x: number, y: number): void { p.stamp(CRATE, { ...PAL, w: '#a08058', h: '#cbb084', d: '#6b5138', D: '#553f2c' }, x, y); }

/** Everything somebody can have in his hands: how wide the picture is, and how he holds it. */
const HOLDS: Record<string, { w: number; hold: Hold }> = {
  bucket: { w: 30, hold: before(11, 12, (p, x, y) => pail(p, x, y, 'water'), 7) },
  fishbucket: { w: 30, hold: before(11, 12, (p, x, y) => pail(p, x, y, 'fish'), 7) },
  buckets: { w: 40, hold: both(11, 12, (p, x, y) => pail(p, x, y, 'water')) },
  basket: { w: 34, hold: before(13, 11, (p, x, y) => basket(p, x, y), 6) },
  lantern: { w: 30, hold: light },
  ladder: { w: 32, hold: climbing },
  crate: { w: 36, hold: before(14, 11, crate, 6) },
  spear: { w: 20, hold: spear },
  hammer: { w: 26, hold: hammer },
  letter: { w: 24, hold: reading },
};
/** Who holds what in a scene: `["pose", <who>, <what>]` puts it in his hands, `["pose", <who>, ""]` takes it away. */
export const CARRIERS: Record<string, readonly string[]> = {
  vaelkor: ['bucket', 'buckets'], veil_child: ['fishbucket', 'bucket'], fisher: ['lantern'], villager: ['ladder'], wb_home_nell: ['basket'], em_house1_mira: ['bucket'], cairn: ['crate'], cairn_smith: ['crate'], veil_guard: ['spear', 'basket'],
  arn: ['hammer'], sh_forge_dorrum: ['hammer'], su_sage_halvenne: ['letter'],
};
/** Who sits (on a chair, a stool or a crate that stands in his own cell). */
export const SITTERS = ['sh_hall_brakka', 'cairn', 'cairn_smith', 'fw_inn_brannoch', 'wb_elder_maren', 'elder', 'su_sage_halvenne', 'wb_home_nell', 'fisher', 'em_forge_valka', 'sw_house1_garrow', 'em_house1_tavin', 'hero'] as const;
const SEAT = 3;
function sitting(p: Pix, L: Look, f: number): void {
  const d = Math.floor(f / 2) % 4, dir: Dir = d === 0 ? 'down' : d === 1 ? 'up' : 'side', s = new Pix(16, 16), cairn = L.species === 'cairn';
  body(s, L, dir, 0);
  const legs = L.legs ?? '#3b3350', lit = lighten(legs, 0.22), shoe = darken(legs, 0.4);
  // (Beat 1: he breathes, head and shoulders one lower.)
  for (let y = 12; y >= 0; y--) for (let x = 0; x < 16; x++) { const c = s.get(x, y); if (c) p.px(x, y + 4 - SEAT + (f % 2 && y < 9 ? 1 : 0), c); }
  const w = cairn ? 3 : 2;
  if (dir === 'down') for (const x of [cairn ? 4 : 5, 9]) { p.rect(x, 14, w, 2, lit); p.rect(x, 16, w, 2, legs); p.rect(x, 18, w, 1, shoe); }
  if (dir === 'side') { p.rect(4, 14, 6, 2, lit); p.rect(4, 15, 6, 1, legs); p.rect(4, 16, 2, 2, legs); p.rect(3, 18, 3, 1, shoe); }
  if (d === 3) p.mirror();
  rim(p);
}

const look = (id: string): Look => LOOKS[id] ?? {};
export function registerCarried(reg: Reg): void {
  sprite(reg, 'prop:bucket', 16, 16, 5, (p, f) => {
    if (f === 4) {
      p.stamp(TIPPED, PAL, 2, 7);
      p.stamp(['..kkk', '.kBbbk', 'kBk.kck', 'kBk.kck', '.kbbck', '..kkk'], PAL, 9, 9);
      return groundShadow(p, 8, 6);
    }
    pail(p, 2, 3, (['empty', 'water', 'fish', 'turned'] as const)[f]);
    groundShadow(p, 8, 5);
  });
  sprite(reg, 'prop:bread_basket', 16, 16, 1, (p) => { basket(p, 1, 4); groundShadow(p, 8, 6); });
  sprite(reg, 'prop:empty_basket', 16, 16, 1, (p) => { basket(p, 1, 4, false); groundShadow(p, 8, 6); });
  sprite(reg, 'prop:jo_lantern', 16, 16, 3, (p, f) => { lamp(p, 4, 4, f); groundShadow(p, 8, 4); });
  sprite(reg, 'prop:ore_crate', 16, 16, 1, (p) => { crate(p, 1, 4); groundShadow(p, 8, 7); });
  // The tongs, lying open on the ground beside the anvil: two long jaws, a rivet, two handles.
  sprite(reg, 'prop:tongs', 16, 16, 1, (p) => {
    const q = new Pix(16, 16), at = (pts: readonly (readonly [number, number])[], c: string): void => { for (const [x, y] of pts) { q.px(x, y, c); q.px(x + 1, y, c); } };
    at([[2, 5], [3, 6], [5, 7], [7, 8], [9, 9], [11, 10], [12, 11]], '#8a8fa0'); at([[2, 11], [3, 10], [5, 9], [7, 8], [9, 7], [11, 6], [12, 5]], '#c3cad8');
    q.rect(7, 8, 2, 1, '#ffffff'); q.px(1, 6, '#e4872e'); q.px(1, 10, '#e4872e'); q.outline(K);
    q.d.forEach((c, i) => { if (c) p.d[i] = c; });
  });
  sprite(reg, 'prop:ladder', 16, 32, 1, (p) => { ladder(p, 4, 1, 30, 6); groundShadow(p, 8, 5); });
  for (const [who, what] of Object.entries(CARRIERS)) for (const w of what) holding(reg, `hum:${who}:${w}`, look(who), HOLDS[w]!.w, HOLDS[w]!.hold);
  for (const [id, L] of Object.entries(LOOKS)) if (L.holds && HOLDS[L.holds]) holding(reg, `hum:${id}`, L, HOLDS[L.holds]!.w, HOLDS[L.holds]!.hold);
  for (const who of SITTERS) reg[who === 'hero' ? 'hero:sit' : `hum:${who}:sit`] = { w: 16, h: 20, frames: 8, paint: (p, f) => sitting(p, look(who), f) };
}
