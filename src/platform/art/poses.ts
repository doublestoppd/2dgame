// Acting poses: what people DO in a scene, so that a line need not say it.
//
// Every pose is a 16x16 sprite of 8 frames in the order of `hum:*`:
// down0 down1 up0 up1 left0 left1 right0 right1, i.e. facing * 2 + beat.
// Ids are the plain sprite's id plus ":<pose>":
//   hum:vaelkor:kneel look strike      hum:oswin:raise run fallen reach
//   hero:kneel back raise hold lift push
// (Those of the dog are in dog.ts.)

import { LOOKS } from '../../game/data';
import { type Dir, HERO_LOOK, type Look, body, groundShadow, rim } from './creatures';
import { K, Pix, type SpriteDef, darken, lighten } from './draw';

const WOOD = '#8f6a42', TIP = '#65e0e8', TIPL = '#e3ffff';

/** Copy rows y0..y1 of `src`, moved by (dx,dy). */
function shift(p: Pix, src: Pix, y0: number, y1: number, dx: number, dy: number): void {
  for (let y = y0; y <= y1; y++) for (let x = 0; x < src.w; x++) { const c = src.get(x, y); if (c) p.px(x + dx, y + dy, c); }
}
function base(look: Look, dir: Dir, step = 0): Pix {
  const s = new Pix(16, 16);
  body(s, look, dir, step);
  return s;
}
function glow(p: Pix, x: number, y: number, on: boolean, c = TIP): void {
  if (!on) { p.px(x, y, '#5a6f7a'); return; }
  p.px(x, y, '#ffffff');
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) if (p.get(x + dx, y + dy) == null || p.get(x + dx, y + dy) === K) p.px(x + dx, y + dy, c);
}

type Beat = (p: Pix, dir: Dir, step: number) => ((p: Pix) => void) | void;
/** `paint` draws the figure facing down, up or LEFT; right is its mirror image. The returned hook runs after the outline. */
function pose(reg: Record<string, SpriteDef>, id: string, half: number, paint: Beat, outline = true): void {
  reg[id] = {
    w: 16, h: 16, frames: 8,
    paint: (p, frame) => {
      const d = Math.floor(frame / 2) % 4;
      const dir: Dir = d === 0 ? 'down' : d === 1 ? 'up' : 'side';
      const post = paint(p, dir, frame % 2);
      if (outline) rim(p);
      if (half > 0) groundShadow(p, 8, half);
      post?.(p);
      if (d === 3) p.mirror();
    },
  };
}

const look = (id: string, fallback: Look = {}): Look => LOOKS[id] ?? fallback;

export function registerPoses(reg: Record<string, SpriteDef>): void {
  // ------------------------------------------------------------ Vaelkor
  // Down on one knee at the water's edge, bowed over it, one hand under the surface.
  pose(reg, 'hum:vaelkor:kneel', 6, (p, dir, step) => {
    const L = look('vaelkor', { species: 'vaelkor' }), s = base(L, dir), arm = L.coat ?? '#74538e', glowC = L.skin ?? '#65e0e8', legs = L.legs ?? '#33233f';
    if (dir === 'side') {
      shift(p, s, 7, 12, 2, 2); // cape and torso settle
      p.rect(5, 13, 3, 2, legs); p.rect(5, 12, 3, 1, arm); p.rect(10, 14, 5, 1, '#231730'); // near knee, cape pooled behind
      shift(p, s, 0, 6, -1, 4); // the helm bows forward
      p.rect(3, 11, 3, 1, lighten(arm, 0.4)); p.px(2, 12, arm); p.px(2, 13, glowC); // the arm goes down into the water
      return (q) => { for (const x of step ? [0, 1, 4, 5] : [1, 3, 4]) q.px(x, 14, '#e3f6f0'); for (const x of step ? [1, 2, 3, 4] : [0, 2, 5]) q.px(x, 15, '#abdcd8'); };
    }
    if (dir === 'down') {
      shift(p, s, 7, 13, 0, 1); shift(p, s, 0, 6, 0, 3);
      p.rect(4, 13, 3, 2, arm); p.rect(4, 14, 3, 1, legs); p.rect(9, 14, 4, 1, legs);
      p.rect(8, 11, 1, 3, lighten(arm, 0.4)); p.px(8, 14, glowC);
      return (q) => { for (const x of step ? [6, 7, 9, 10] : [7, 9]) q.px(x, 14, '#e3f6f0'); for (const x of step ? [7, 8, 9] : [5, 6, 10, 11]) q.px(x, 15, '#abdcd8'); };
    }
    shift(p, s, 7, 14, 0, 1); shift(p, s, 0, 6, 0, 4); p.rect(2, 14, 12, 1, '#231730');
    return undefined;
  });
  // His own hand held up in front of him, the helm bent towards it.
  pose(reg, 'hum:vaelkor:look', 6, (p, dir, step) => {
    const L = look('vaelkor', { species: 'vaelkor' }), s = base(L, dir), arm = L.coat ?? '#74538e', al = lighten(arm, 0.4), hand = L.skin ?? '#9a86c0', hl = lighten(hand, 0.55);
    shift(p, s, 7, 15, 0, 0);
    if (dir === 'up') { shift(p, s, 0, 6, 0, 1); p.rect(12, 8, 2, 2, arm); return undefined; }
    if (dir === 'side') {
      shift(p, s, 0, 6, -1, 1);
      p.rect(3, 11, 4, 2, arm); p.rect(3, 11, 4, 1, al); // forearm forward, palm up
      p.rect(1, 9, 2, 3, hand); p.px(1, 9, hl); p.px(2, 9, hl); p.px(0, step ? 10 : 8, hl); p.px(1, step ? 9 : 8, hl);
      return undefined;
    }
    shift(p, s, 0, 6, 0, 1);
    p.rect(3, 10, 3, 3, arm); p.rect(3, 12, 4, 1, al);
    p.rect(5, 9, 3, 3, hand); p.rect(5, 9, 3, 1, hl); p.px(8, step ? 10 : 11, hl); if (step) p.rect(5, 8, 3, 1, hl); else { p.px(5, 8, hl); p.px(7, 8, hl); }
    return undefined;
  });
  // Arm thrown out, light in the palm.
  pose(reg, 'hum:vaelkor:strike', 6, (p, dir, step) => {
    const L = look('vaelkor', { species: 'vaelkor' }), s = base(L, dir, 1), arm = L.coat ?? '#74538e', al = lighten(arm, 0.4);
    shift(p, s, 0, 15, 0, 0);
    let x = 1, y = 9;
    if (dir === 'side') { p.rect(2, 9, 5, 2, arm); p.rect(2, 9, 5, 1, al); }
    else if (dir === 'down') { p.rect(3, 9, 2, 5, arm); p.rect(3, 9, 1, 5, al); x = 3; y = 14; }
    else { p.rect(12, 5, 2, 4, arm); p.rect(12, 5, 1, 4, al); x = 13; y = 4; }
    return (q) => { glow(q, x, y, true); if (step) for (const [i, j] of [[-1, -1], [1, 1], [-1, 1], [1, -1]] as const) q.px(x + i, y + j, TIPL); };
  });

  // ------------------------------------------------------------ Oswin
  const oswin = (): Look => ({ ...look('oswin', { species: 'wizard' }), emptyHanded: true });
  // The wand held high, sleeve fallen back. Beat 1 flares.
  pose(reg, 'hum:oswin:raise', 5, (p, dir, step) => {
    const L = oswin(), s = base(L, dir), robe = L.coat ?? '#3d4a8c', rl = lighten(robe, 0.3), skin = L.skin ?? '#e0b090';
    shift(p, s, 0, 15, dir === 'side' ? 1 : 0, 0);
    let x: number;
    if (dir === 'side') { p.rect(4, 9, 3, 2, robe); p.rect(2, 8, 3, 2, rl); p.px(1, 7, skin); p.px(1, 6, skin); p.rect(1, 3, 1, 3, WOOD); x = 1; }
    else if (dir === 'down') { p.rect(2, 8, 3, 2, rl); p.rect(1, 6, 2, 2, robe); p.px(1, 5, skin); p.rect(1, 2, 1, 3, WOOD); x = 1; }
    else { p.rect(11, 8, 3, 2, robe); p.rect(13, 6, 2, 2, robe); p.px(14, 5, skin); p.rect(14, 2, 1, 3, WOOD); x = 14; }
    return (q) => { glow(q, x, 1, true); if (step) for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [2, 0], [-2, 0]] as const) if (q.get(x + i, 1 + j) == null) q.px(x + i, 1 + j, TIPL); };
  });
  // Running: head first, robe and hat flying behind, both feet working.
  pose(reg, 'hum:oswin:run', 6, (p, dir, step) => {
    const L = oswin(), s = base(L, dir, step), robe = L.coat ?? '#3d4a8c', rd = darken(robe, 0.3), rl = lighten(robe, 0.3), skin = L.skin ?? '#e0b090', shoe = '#4a3426';
    if (dir === 'side') {
      shift(p, s, 9 + step, 12, 1, 0);
      p.poly([6, 11, 12, 10, 15, step ? 12 : 11, 15, step ? 14 : 13, 10, 13, 5, 13], robe); p.rect(12, step ? 13 : 12, 3, 1, '#e0c070'); p.rect(8, 12, 4, 1, rd);
      if (step) { p.rect(3, 14, 3, 1, shoe); p.px(5, 13, skin); p.rect(11, 14, 3, 1, shoe); } else { p.rect(6, 14, 3, 1, shoe); p.px(9, 13, skin); }
      shift(p, s, 0, 8 + step, -1, step ? -1 : 0);
      p.rect(3, 10, 3, 1, rl); p.px(2, 10, skin); p.px(1, 9, WOOD); p.px(0, 8, WOOD);
      return (q) => glow(q, 0, 7, true);
    }
    const up = dir === 'up';
    shift(p, s, 9, 12, 0, 0); shift(p, s, 0, 8, 0, 0);
    p.rect(3, 12, 10, 2, robe); p.rect(3, 13, 10, 1, '#e0c070'); p.rect(step ? 9 : 4, 14, 3, 1, shoe); p.px(step ? 3 : 12, 13, null);
    const wx = up ? 13 : 2;
    p.rect(up ? 11 : 3, 8, 2, 2, rl); p.px(wx, 7 - step, skin); p.rect(wx, 4 - step, 1, 3, WOOD);
    return (q) => glow(q, wx, 3 - step, true);
  });
  // Flat on his back, head to the left, the hat rolled away, the wand by his open hand.
  const lying = (p: Pix, reach: number): void => {
    const L = oswin(), robe = L.coat ?? '#3d4a8c', skin = L.skin ?? '#e0b090', beard = L.hair ?? '#e8e8e8';
    const rd = darken(robe, 0.3), rl = lighten(robe, 0.3), bd = darken(beard, 0.2), g = '#e0c070';
    if (reach === 0) {
      p.stamp([
        '.bbbb...........',
        'bbsssbbrRRRr....',
        'bskssbBbrrrrrgo.',
        'bssssBBbbrrrrgoo',
        'bskssbBbrrrrrg..',
        '.bsssbbrdddddgoo',
        '..bb..dd....ddo.',
      ], { b: beard, B: bd, s: skin, k: K, r: robe, R: rl, d: rd, g, o: '#4a3426' }, 0, 7);
      p.px(2, 9, darken(skin, 0.35)); p.px(2, 11, darken(skin, 0.35)); // eyes shut
      p.rect(7, 13, 2, 1, robe); p.px(7, 14, skin); // an arm thrown out, open hand
      p.stamp(['....h.', '...hh.', '.hhhd.', 'hggghh'], { h: robe, d: rd, g }, 8, 2); // his hat
      return;
    }
    // propped on one elbow, the other arm held out with the wand
    const up = reach - 1;
    p.stamp([
      '...bbbb.........',
      '..bsssbb........',
      '..kskssb........',
      '..sssssbb.......',
      '..bbbbbbrr......',
      '...bBbbrRRrr....',
      '...bbbrrrrrrrrg.',
      '....brrrrrrrrrgo',
      '....sddddddddgoo',
    ], { b: beard, B: bd, s: skin, k: K, r: robe, R: rl, d: rd, g, o: '#4a3426' }, 2, 6);
    p.px(4, 8, skin); p.px(5, 8, K); p.px(7, 8, K); p.px(6, 8, skin);
    p.rect(3, 12 - up, 4, 1, rl); p.px(2, 12 - up, skin); p.px(1, 11 - up, WOOD); p.px(1, 10 - up, WOOD); p.px(0, 9 - up, WOOD);
  };
  pose(reg, 'hum:oswin:fallen', 0, (p) => { lying(p, 0); });
  pose(reg, 'hum:oswin:reach', 0, (p, _dir, step) => { lying(p, 1 + step); return (q) => glow(q, 0, 8 - step, true); });

  // ------------------------------------------------------------ the hero
  const hero = (): Look => LOOKS.hero ?? HERO_LOOK;
  // Dropped to one knee beside someone, bent over them, a hand held out.
  pose(reg, 'hero:kneel', 6, (p, dir, step) => {
    const L = hero(), s = base(L, dir), coat = L.coat ?? '#2f6f8f', cl = lighten(coat, 0.32), legs = L.legs ?? '#3b3350', skin = L.skin ?? '#f0c8a0', shoe = darken(legs, 0.4);
    if (dir === 'side') {
      p.rect(5, 13, 3, 1, lighten(legs, 0.2)); p.rect(5, 14, 2, 1, shoe); p.rect(8, 14, 5, 1, legs); p.rect(12, 13, 2, 2, shoe); // front knee up, back shin on the ground
      for (let y = 9; y <= 11; y++) p.rect(6 + (y > 9 ? 1 : 0), y + 1, 5, 1, y === 11 ? darken(coat, 0.3) : coat);
      shift(p, s, 0, 8, -1, 3);
      p.rect(4, 12, 3, 1, cl); p.px(3, 12 + step, skin); p.px(2, 12 + step, skin);
      return undefined;
    }
    shift(p, s, 9, 11, 0, 2);
    p.rect(4, 13, 3, 1, lighten(legs, 0.2)); p.rect(4, 14, 3, 1, shoe); p.rect(9, 14, 4, 1, legs); p.px(12, 14, shoe);
    shift(p, s, 0, 8, 0, 3);
    if (dir === 'down') { p.rect(8, 12, 1, 2, cl); p.px(8, 14 - (step ? 0 : 1), skin); p.px(9, 14 - (step ? 0 : 1), skin); }
    return undefined;
  });
  // Recoiling: weight on the back foot, both hands up in front.
  pose(reg, 'hero:back', 5, (p, dir, step) => {
    const L = hero(), s = base(L, dir), coat = L.coat ?? '#2f6f8f', cl = lighten(coat, 0.32), legs = L.legs ?? '#3b3350', skin = L.skin ?? '#f0c8a0', shoe = darken(legs, 0.4);
    if (dir === 'side') {
      p.rect(10 + step, 13, 2, 1, legs); p.rect(10 + step, 14, 3, 1, shoe); p.px(6, 13, legs); p.px(5, 13, legs); p.rect(3, 14, 2, 1, shoe); p.px(4, 13, shoe);
      shift(p, s, 9, 12, 1, 0); shift(p, s, 0, 8, 3, 0);
      p.rect(4, 9, 3, 1, cl); p.rect(5, 11, 3, 1, coat); p.rect(3, 7 + step, 1, 2, skin); p.px(4, 11 - step, skin); p.px(4, 10 - step, skin);
      return undefined;
    }
    const oy = dir === 'down' ? -1 : 0;
    shift(p, s, 9, 12, 0, 0); shift(p, s, 0, 8, 0, oy);
    p.rect(4, 13, 2, 1, legs); p.rect(3, 14, 2, 1, shoe); p.rect(10, 13, 2, 1, legs); p.rect(11, 14 - step, 2, 1, shoe);
    p.px(4, 12, null); p.px(11, 12, null); p.px(4, 11, null); p.px(11, 11, null);
    p.rect(2, 8, 2, 2, cl); p.rect(12, 8, 2, 2, darken(coat, 0.3)); p.rect(1, 6 + step, 2, 2, skin); p.rect(13, 6 + (step ? 0 : 1), 2, 2, skin);
    return undefined;
  });
  // The wand raised as high as he can. Beat 0: the tip is dead. Beat 1: it is lit.
  pose(reg, 'hero:raise', 5, (p, dir, step) => {
    const L = hero(), s = base(L, dir), coat = L.coat ?? '#2f6f8f', cl = lighten(coat, 0.32), skin = L.skin ?? '#f0c8a0';
    shift(p, s, 0, 15, dir === 'side' ? 1 : 0, 0);
    let x: number, y = 0;
    if (dir === 'side') { p.rect(4, 9, 4, 1, coat); p.rect(3, 8, 2, 1, cl); p.rect(2, 7, 1, 2, skin); p.px(1, 6, WOOD); p.px(1, 5, WOOD); p.px(0, 4, WOOD); p.px(0, 3, WOOD); x = 0; y = 2; }
    else if (dir === 'down') { p.rect(4, 9, 1, 4, null); p.rect(2, 8, 2, 2, cl); p.rect(1, 6, 1, 2, cl); p.px(1, 5, skin); p.rect(1, 2, 1, 3, WOOD); x = 1; y = 1; }
    else { p.rect(11, 10, 1, 3, null); p.rect(12, 8, 2, 2, coat); p.rect(14, 6, 1, 2, coat); p.px(14, 5, skin); p.rect(14, 2, 1, 3, WOOD); x = 14; y = 1; }
    return (q) => { glow(q, x, y, step === 1); if (step) for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) if (q.get(x + i, y + j) == null) q.px(x + i, y + j, TIPL); };
  });
  // Against a stone: arms straight, head down between them, one leg braced far behind; the feet change places.
  pose(reg, 'hero:push', 5, (p, dir, step) => {
    const L = hero(), s = base(L, dir), coat = L.coat ?? '#2f6f8f', cl = lighten(coat, 0.32), cd = darken(coat, 0.3), legs = L.legs ?? '#3b3350', skin = L.skin ?? '#f0c8a0', shoe = darken(legs, 0.4);
    if (dir === 'side') {
      // legs: the near one under him, the far one stretched out
      p.rect(6 + step, 13, 2, 1, legs); p.rect(5 + step * 2, 14, 2, 1, shoe);
      p.rect(9 + step, 12, 2, 1, legs); p.rect(10 + step, 13, 2, 1, legs); p.rect(11 + step, 14, 2, 1, shoe);
      // the back slants into the push
      p.rect(5, 8, 5, 2, coat); p.rect(6, 10, 5, 2, coat); p.rect(7, 12, 4, 1, cd); p.rect(9, 9, 1, 3, cd);
      shift(p, s, 0, 7, -1, 1 + step);
      p.rect(2, 9, 5, 1, cl); p.rect(3, 11, 4, 1, coat); p.rect(0, 8, 2, 2, skin); p.rect(1, 10, 2, 2, skin);
      return undefined;
    }
    if (dir === 'up') {
      p.rect(5, 13 - step, 2, 1 + step, legs); p.rect(5, 14 - step, 2, 1, shoe); p.rect(9, 12 + step, 2, 1, legs); p.rect(9, 13 + step, 2, 1, shoe);
      shift(p, s, 7, 12, 0, 0); shift(p, s, 0, 7, 0, 1 - step);
      p.rect(2, 5, 2, 5, cl); p.rect(12, 5, 2, 5, cd); p.rect(2, 3, 2, 2, skin); p.rect(12, 3, 2, 2, skin); p.px(4, 11, null); p.px(11, 11, null);
      return undefined;
    }
    p.rect(5, 12 + step, 2, 1, legs); p.rect(5, 13 + step, 2, 1, shoe); p.rect(9, 13 - step, 2, 1, legs); p.rect(9, 14 - step, 2, 1, shoe);
    shift(p, s, 7, 11, 0, 0); shift(p, s, 0, 7, 0, 1 + step);
    p.rect(3, 9, 2, 4, cl); p.rect(11, 9, 2, 4, cd); p.rect(3, 13, 2, 2, skin); p.rect(11, 13, 2, 2, skin);
    return undefined;
  });
  // The wand held high in one hand and leaning in, so that its tip is right over his hat (shaft and tip stand above the picture: fx/tablet/stage.ts).
  pose(reg, 'hero:hold', 5, (p, _dir, step) => {
    const L = hero(), s = base(L, 'down'), coat = L.coat ?? '#2f6f8f', skin = L.skin ?? '#f0c8a0';
    shift(p, s, 0, 15, 0, 1);
    p.rect(11, 10, 1, 4, null);
    p.rect(13, 4 - step, 1, 6 + step, darken(coat, 0.3)); p.rect(12, 9, 1, 2, coat);
    p.rect(12, 2 - step, 2, 2, skin); p.px(12, 1 - step, WOOD);
  });
  // Both arms up, holding something over his head (the thing itself is drawn above him).
  pose(reg, 'hero:lift', 5, (p, _dir, step) => {
    const L = hero(), s = base(L, 'down'), coat = L.coat ?? '#2f6f8f', skin = L.skin ?? '#f0c8a0';
    shift(p, s, 0, 15, 0, 1);
    p.rect(4, 10, 1, 4, null); p.rect(11, 10, 1, 4, null);
    p.rect(2, 4, 1, 6, lighten(coat, 0.32)); p.px(3, 9, coat); p.px(3, 10, coat); p.rect(13, 4, 1, 6, darken(coat, 0.3)); p.px(12, 9, coat); p.px(12, 10, coat);
    p.rect(2, 2 - step, 2, 2 + step, skin); p.rect(12, 2 - step, 2, 2 + step, skin);
  });
}
