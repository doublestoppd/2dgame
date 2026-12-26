// Grazing animals, 16 x 16, seen from three sides (left is right, turned
// over). Every sheet has the ten pictures of src/core/grazers.ts for each:
// standing, four of a walk, two of eating, chewing, looking at you, a fright.
// The hens and ducks are painted in fowl.ts.
// To add one: an entry in FLOCK that paints one picture (see `sheep`).

import { GRAZER_DIRS, GRAZER_FRAMES, GRAZER_POSES as POSE, type GrazerKind } from '../../core/grazers';
import { groundShadow, rim } from './creatures';
import type { Pix, SpriteDef } from './draw';
import { duck, DRAKE, DUCK, hen, HEN_BROWN, HEN_WHITE } from './fowl';

type View = (typeof GRAZER_DIRS)[number];
/** `f` counts through GRAZER_POSES. */
type Painter = (p: Pix, view: View, f: number) => void;

const WOOL = { W: '#ffffff', w: '#f1ede0', d: '#c4bba6', D: '#a59b8a' };
const SKIN = { f: '#4a4048', g: '#655963', e: '#ffffff', n: '#2c252c' };
const PAL = { ...WOOL, ...SKIN, G: '#7fb358' };
const LEG = '#3b3640', FAR = '#625866';

const FLEECE: Record<View, string[]> = {
  right: [
    '....WWWw..w.....',
    '..wWWWWwwWwww...',
    '.wWWWwwWWwwwwd..',
    '.WWWwwWWwwwwwd..',
    '.WWwwwwwwdwwwd..',
    '.wwwdwwwwwdwwd..',
    '.wwdwwwdwwwwdd..',
    '.dwwwdwwwwdwdD..',
    '..ddwwwddwddD...',
    '....dddDddD.....',
  ],
  down: [
    '.....wWWww......',
    '...wWWWWwwww....',
    '..wWWWwwwwwwd...',
    '..WWWwwwwwwwd...',
    '..WWwwwwwwwdd...',
    '..wwwwwwwwwwd...',
    '..wwdwwwwwwdd...',
    '..dwwwwwwwdwD...',
    '...ddwwwwddD....',
    '....dddDddD.....',
  ],
  up: [
    '.....wWWww......',
    '...wWWWWwwww....',
    '..wWWWwwWwwwd...',
    '..WWWwwWwwwwd...',
    '..WWwwwwwwdwd...',
    '..wwwwwwdwwdd...',
    '..wwdwwWwwwwd...',
    '..dwdwWwwdwdD...',
    '...ddwwwdddD....',
    '....dddddDD.....',
  ],
};

/** Four legs, one off the ground at a time: hind and fore of the near side, hind and fore of the far one. */
function legs(p: Pix, view: View, step: number | null): void {
  const at = view === 'right' ? [[3, 0, LEG], [9, 3, LEG], [5, 2, FAR], [11, 1, FAR]] as const : [[4, 0, LEG], [10, 2, LEG], [6, 3, FAR], [8, 1, FAR]] as const;
  for (const [x, later, c] of [...at].reverse()) {
    const beat = step === null ? 1 : (step + later) % 4;
    const swing = view === 'right' && step !== null ? [1, 0, -1, 0][beat]! : 0;
    const short = c === FAR ? 1 : 0;
    p.rect(x, 12, 1, 1, c);
    if (beat === 3) p.px(x, 13, short ? null : c);
    else p.rect(x + swing, 13, 1, 2 - (view === 'right' ? 0 : short), c);
  }
}

const HEADS: Record<'side' | 'sideLook' | 'sideLow' | 'sideTear' | 'front' | 'frontLook' | 'frontLow' | 'back', string[]> = {
  side: ['..wWw.', '.ggfff', 'gfffef', '..fffff', '...ffn'].map((r) => r.padEnd(7, '.')),
  sideLook: ['..wWw..', '.ffwff.', 'ggfffgg', '.gefef.', '..fff..', '..fnf..'],
  sideLow: ['ww.....', 'dwWw...', '.gffw..', 'ggfff..', '..ffef.', '...fff.', '...fnn.'],
  sideTear: ['ww.....', 'dwWw...', '.gffw..', 'ggffe..', '..ffff.', '..fff..', '..nnf..'],
  front: ['..wWWWw..', 'gfwfffwfg', 'g.fffff.g', '..fefef..', '..fffff..', '...fff...', '...nnn...'],
  frontLook: ['g.wWWWw.g', 'gffwfwffg', '..fffff..', '..fefef..', '..fffff..', '...fff...', '...nnn...'],
  frontLow: ['..wWWWw..', '.dwWwwwd.', 'gfwwwwwfg', 'g.fffff.g', '..fgfgf..', '...fff...'],
  back: ['...wWw...', '..WWwww..', 'gfWwwwwfg', 'g.ddddd.g'],
};

/** A white sheep with a dark face. */
const sheep: Painter = (p, view, n) => {
  const f = n === POSE.start ? POSE.look : n;
  const step = f >= POSE.walk && f < POSE.eat ? f - POSE.walk : null;
  const eats = f === POSE.eat || f === POSE.eat + 1;
  const tears = f === POSE.eat + 1;
  // The weight goes up and down once a pair of legs.
  const oy = step !== null && step % 2 === 1 ? -1 : 0;
  const head = (rows: string[], x: number, y: number): void => p.stamp(rows, PAL, x, y + oy);
  legs(p, view, step);
  p.stamp(FLEECE[view], PAL, 0, 3 + oy);
  if (view === 'up') {
    // From behind: the poll and the ears over the wool.
    if (!eats) head(HEADS.back, f === POSE.look ? 4 : 3, 1);
    if (f === POSE.chew) p.px(3, 4, WOOL.d);
    // the tail, and it flicks while she eats
    const x = tears ? 8 : 7;
    p.rect(7, 7 + oy, 1, 1, WOOL.W);
    p.rect(x, 8 + oy, 1, 3, WOOL.w); p.rect(x + 1, 8 + oy, 1, 3, WOOL.D);
    return;
  }
  if (view === 'right') {
    if (f === POSE.look) return head(HEADS.sideLook, 8, 2);
    if (eats) { head(tears ? HEADS.sideTear : HEADS.sideLow, 9, 7); p.px(tears ? 13 : 14, 14, PAL.G); return; }
    head(HEADS.side, 9, 3);
    if (f === POSE.chew) { p.px(13, 7, null); p.px(14, 7, null); p.px(12, 8, SKIN.f); p.px(13, 8, SKIN.n); p.px(13, 7, SKIN.f); p.px(14, 8, PAL.G); }
    return;
  }
  if (eats) { head(HEADS.frontLow, 3, tears ? 9 : 8); p.px(tears ? 6 : 8, 14, PAL.G); return; }
  head(f === POSE.look ? HEADS.frontLook : HEADS.front, 3, 4);
  if (f === POSE.chew) { p.rect(6, 10, 3, 1, SKIN.f); p.rect(7, 11, 3, 1, SKIN.n); p.px(10, 11, PAL.G); }
};

/** `w`: how wide a picture is, if not 16. On the water nobody throws a shadow, and nobody has a dark rim round his wake. */
const FLOCK: Record<GrazerKind, { paint: Painter; shadow?: [cx: number, half: number]; w?: number; rimmed?: false }> = {
  ewe: { paint: sheep, shadow: [7, 6] },
  hen: { paint: hen(HEN_BROWN), shadow: [8, 4] },
  hen_white: { paint: hen(HEN_WHITE), shadow: [8, 4] },
  mallard: { paint: duck(DRAKE), w: 24, rimmed: false },
  mallard_hen: { paint: duck(DUCK), w: 24, rimmed: false },
};

export function registerFlock(reg: Record<string, SpriteDef>): void {
  for (const [kind, { paint, shadow, w = 16, rimmed = true }] of Object.entries(FLOCK)) {
    reg[`critter:${kind}`] = {
      w, h: 16, frames: GRAZER_FRAMES * GRAZER_DIRS.length,
      paint: (p, f) => { paint(p, GRAZER_DIRS[Math.floor(f / GRAZER_FRAMES)]!, f % GRAZER_FRAMES); if (rimmed) rim(p); if (shadow) groundShadow(p, shadow[0], shadow[1]); },
    };
  }
}
