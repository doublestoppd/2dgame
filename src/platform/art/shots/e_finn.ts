// Two more ways for Finn to be on the screen in a scene (the step `pose`):
//   stand    on his two feet with nothing in his hands: no wand at his belt, no water round his neck. A rate makes him walk.
//   ground   sitting on the ground with his legs crossed, for places without a chair. Beat 1: he breathes. (Some of the Veil can do it, too.)
import { LOOKS } from '../../../game/data';
import { type Dir, type Look, body, groundShadow, paintHumanoid, rim } from '../creatures';
import { Pix, type SpriteDef, darken, lighten } from '../draw';
import { OBJECTS } from '../objects';

const hero = () => LOOKS.hero ?? {};
OBJECTS['hero:stand'] = { w: 16, h: 16, frames: 8, paint: (p, f) => paintHumanoid(p, hero(), f) };
/** Anybody, sitting on the ground. */
const seated = (look: () => Look): SpriteDef => ({
  w: 16, h: 16, frames: 8,
  paint: (p, f) => {
    const L = look(), d = Math.floor(f / 2) % 4, dir: Dir = d === 0 ? 'down' : d === 1 ? 'up' : 'side', s = new Pix(16, 16);
    body(s, L, dir, 0);
    const legs = L.legs ?? '#3b3350', lit = lighten(legs, 0.22), shoe = darken(legs, 0.4);
    for (let y = 11; y >= 0; y--) for (let x = 0; x < 16; x++) { const c = s.get(x, y); if (c) p.px(x, y + 2 + (f % 2 && y < 8 ? 1 : 0), c); }
    if (dir === 'down') { p.rect(3, 13, 10, 1, lit); p.rect(2, 14, 12, 1, legs); p.rect(5, 14, 2, 1, shoe); p.rect(9, 14, 2, 1, shoe); }
    else if (dir === 'up') { p.rect(3, 14, 10, 1, legs); }
    else { p.rect(3, 13, 8, 1, lit); p.rect(2, 14, 9, 1, legs); p.rect(2, 14, 2, 1, shoe); }
    rim(p);
    groundShadow(p, 8, 6);
    if (d === 3) p.mirror();
  },
});
OBJECTS['hero:ground'] = seated(hero);
// The people on the other side sit down where they stand.
for (const who of ['veil_guard', 'veil_child', 'veil_elder', 'vaelkor_bare']) OBJECTS[`hum:${who}:ground`] = seated(() => LOOKS[who] ?? {});

// Vaelkor without his crown: a palm laid on the ground, and both hands lifted out of the way.
const bare = (paint: (p: Pix, L: Look, dir: Dir, step: number) => void): SpriteDef => ({
  w: 16, h: 16, frames: 8,
  paint: (p, f) => { const d = Math.floor(f / 2) % 4; paint(p, LOOKS.vaelkor_bare ?? {}, d === 0 ? 'down' : d === 1 ? 'up' : 'side', f % 2); rim(p); groundShadow(p, 8, 6); if (d === 3) p.mirror(); },
});
OBJECTS['hum:vaelkor_bare:kneel'] = bare((p, L, dir, step) => {
  const s = new Pix(16, 16), coat = L.coat ?? '#74538e', lit = lighten(coat, 0.35), skin = L.skin ?? '#9a86c0';
  body(s, L, dir, 0);
  // Bent over, one knee up.
  for (let y = 12; y >= 0; y--) for (let x = 0; x < 16; x++) { const c = s.get(x, y); if (c) p.px(x - (dir === 'side' && y < 8 ? 1 : 0), y + 2, c); }
  p.rect(4, 14, 8, 1, L.legs ?? '#1f1a24');
  if (dir === 'side') { p.rect(3, 11, 3, 1, lit); p.rect(2, 12, 2, 1, coat); p.rect(1 - step, 13, 2, 1, skin); p.px(1 - step, 13, lighten(skin, 0.4)); }
  else if (dir === 'down') { p.rect(9, 11, 2, 2, lit); p.rect(9, 13, 2, 1, skin); p.px(10, 14, lighten(skin, 0.4)); }
});
OBJECTS['hum:vaelkor_bare:look'] = bare((p, L, dir) => {
  const coat = L.coat ?? '#74538e', lit = lighten(coat, 0.35), skin = lighten(L.skin ?? '#9a86c0', 0.3);
  body(p, L, dir, 0);
  if (dir === 'side') { p.rect(3, 9, 3, 2, lit); p.rect(2, 7, 2, 2, coat); p.rect(1, 5, 2, 2, skin); }
  else for (const x of [1, 13]) { p.rect(x, 9, 2, 2, lit); p.rect(x, 7, 2, 2, coat); p.rect(x, 5, 2, 2, skin); }
});

// His coat, laid over a dog who lies under it: the back rises, a sleeve hangs down in front.
OBJECTS['prop:coat_over'] = { w: 32, h: 16, frames: 1, paint: (p) => {
  const L = hero(), c = L.coat ?? '#2f6f8f', hi = lighten(c, 0.3), lo = darken(c, 0.3);
  p.rect(9, 5, 13, 2, c); p.rect(7, 7, 18, 3, c); p.rect(6, 10, 20, 3, c); p.rect(7, 13, 18, 1, lo);
  p.rect(10, 5, 8, 1, hi); p.rect(8, 7, 5, 1, hi); p.rect(7, 10, 3, 1, hi);
  for (const [x, y, n] of [[15, 7, 5], [20, 8, 5], [11, 10, 3], [24, 10, 3]] as const) p.rect(x, y, 1, n, lo);
  p.rect(16, 10, 3, 4, hi); p.rect(16, 14, 3, 1, L.skin ? darken(c, 0.45) : lo);
  rim(p);
} };
// A beetle that climbs a blade of grass and drops off again.
OBJECTS['prop:beetle'] = { w: 16, h: 16, frames: 1, paint: (p) => { p.rect(6, 11, 3, 2, '#2f6a52'); p.px(6, 10, '#7fd0a8'); p.px(7, 10, '#2f6a52'); p.rect(7, 11, 1, 2, '#173a30'); p.rect(5, 11, 1, 2, '#1f1a24'); p.px(4, 10, '#1f1a24'); p.px(6, 13, '#1f1a24'); p.px(8, 13, '#1f1a24'); } };
