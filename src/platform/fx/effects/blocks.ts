// Stones pushed by hand, and the plates that wait for them. Nothing here
// glitters: dust, grit and worn floor for the stone; a warm white light, the
// colour of no spell, for the plate, its line and its door.

import { leaps, LINE_SPEED } from '../../../game/wires';
import { on } from '../core';
import { RAMPS, ramp } from '../palette';
import type { Spray } from '../particles';
import { defineFx } from '../sprites';

const GRIT: Spray = { ramp: ramp('#efe0bd', '#b1946a', '#7c6247'), shape: 'chip', speed: [8, 30], up: [14, 34], z: [1, 3], grav: 260, drag: 0.3, life: [14, 24], size: [1.6, 1], jitter: 2, bounce: 0.25 };
const DUST: Spray = { ramp: RAMPS.dust, shape: 'puff', speed: [5, 20], up: [3, 12], grav: -4, drag: 0.08, life: [16, 30], size: [3.6, 1], jitter: 3 };
const GLINT: Spray = { ramp: ramp('#ffffff', '#fff3d2', '#e8c9a0'), shape: 'dot', speed: [4, 18], up: [12, 30], grav: 20, life: [14, 26], size: [1.6, 1], jitter: 4, layer: 'over' };
const BEAD: Spray = { ramp: ramp('#ffffff', '#fff3d2', '#e8c9a0'), shape: 'dot', speed: [0, 3], up: [0, 2], grav: 0, life: [9, 16], size: [2.4, 1], jitter: 1, layer: 'over' };
const WARM = ramp('#ffffff', '#fff3d2', '#e8c9a0', '#b1946a');
const LIGHT = '#ffe6b8';

/** Fresh scratches behind a stone that has just been pushed. */
defineFx('scratch', 16, 12, 2, (p, f) => {
  for (const y of [1, 9]) for (let x = 0; x < 16; x++) {
    // (Broken up, so that the floor shows through: a scratch, not a rail.)
    const n = (x * 7 + y * 3 + f * 5) % 9;
    if (n < 5) p.px(x, y, '#4a3f42');
    if (n === 1 || n === 6) p.px(x, y + 1, '#b7a582');
  }
});

on('push', (e, fx, g) => {
  const b = e.actor;
  if (!b) return;
  if (e.kind !== 'gives') {
    // It knocks against what is behind it (or does not stir at all): one puff there, and that is the end of it.
    fx.spray(DUST, 2, b.x + 8 + e.dx * 8, b.y + 12 + e.dy * 3);
    return;
  }
  // It has given: grit from under it at once, and a trickle for as long as he leans.
  const foot = b.y + 14;
  if (e.dx !== 0) {
    fx.spray(GRIT, 4, b.x + 8 - e.dx * 6, foot, -e.dx, 0);
    fx.spray(DUST, 3, b.x + 8 + e.dx * 7, foot, e.dx, 0);
  } else for (const s of [-1, 1]) {
    // (Up or down: out to the sides, or it would hide him, or the stone.)
    fx.spray(GRIT, 2, b.x + 8 + s * 8, foot, s, 0);
    fx.spray(DUST, 2, b.x + 8 + s * 8, foot, s, 0);
  }
  fx.act(24, (t) => {
    if (g.p.push?.b !== b || b.d.moving || t % 5 !== 0) return;
    fx.spray(GRIT, 1, b.x + fx.rr(1, 15), foot);
    fx.spray(DUST, 1, b.x + 8 + (e.dx || (t % 2 ? 1 : -1)) * 8, foot);
  });
});

on('lift', (e, fx) => {
  const b = e.actor;
  if (e.kind !== 'block' || !b || b.props.heavy === true) return;
  const dx = Math.sign(Number(b.d.tx) - b.x);
  fx.decal('scratch', b.x + 8, b.y + 8, 600, { turn: dx !== 0 ? 0 : 1 });
  fx.act(30, (t) => {
    if (!b.d.moving || b.remove || t % 3 !== 0) return;
    const s = dx !== 0 ? -dx : t % 2 ? 1 : -1;
    fx.spray(DUST, 1, b.x + 8 + s * 7, b.y + 13, s, 0);
    if (t % 6 === 0) fx.spray(GRIT, 1, b.x + 8 + s * 7, b.y + 13, s, 0);
  });
});

on('thump', (e, fx) => {
  const b = e.actor;
  if (e.kind !== 'block' || !b || b.props.heavy === true) return;
  // It settles: dust out to both sides of its foot.
  for (const s of [-1, 1]) fx.spray(DUST, 3, b.x + 8 + s * 7, b.y + 14, s, 0);
  fx.recoil(b, 0, 1, 0.4);
});

on('sink', (e, fx) => {
  // Down into the floor, or up out of it: grit thrown out all round.
  for (const s of [-1, 1]) fx.spray(DUST, 5, e.x + s * 6, e.y, s, 0);
  fx.spray(GRIT, 7, e.x, e.y);
  fx.act(20, (t) => {
    if (t % 4 === 0) fx.spray(DUST, 2, e.x + fx.rr(-7, 7), e.y);
  });
});

on('press', (e, fx, g) => {
  if (e.kind !== 'plate') return;
  fx.ring(e.x, e.y, 7, 15, 12, WARM, { thick: 1, flat: 0.8, layer: 'floor' });
  fx.spray(DUST, 4, e.x, e.y + 6);
  fx.light(e.x, e.y, 10, 24, LIGHT, 22);
  // No line can cross a pit or a wall: there the light leaps, in an arc, to what the plate works.
  for (const to of e.actor ? leaps(g, e.actor) : []) {
    const far = Math.hypot(to.x - e.x, to.y - e.y);
    const n = Math.max(6, Math.min(18, Math.round(far / 5)));
    fx.act(n, (t) => {
      const k = Math.min(1, t / (n - 1));
      const x = e.x + (to.x - e.x) * k;
      const y = e.y + (to.y - e.y) * k - Math.sin(k * Math.PI) * Math.min(14, far / 4);
      fx.spray(BEAD, 3, x, y);
      if (t < n - 1) return;
      fx.spray(GLINT, 9, to.x, to.y);
      fx.light(to.x, to.y, 26, 10, LIGHT, 20);
    });
  }
});
on('release', (e, fx) => {
  if (e.kind !== 'plate') return;
  for (const s of [-1, 1]) fx.spray(DUST, 2, e.x + s * 6, e.y + 6, s, 0);
});

// The light runs along the line (drawn by the game), and strikes what it works.
on('wire', (e, fx, g) => {
  if (e.kind !== 'line' || e.actor?.type === 'bell') return;
  const line = g.lines.find((w) => w.coil === e.actor);
  for (const end of line?.ends ?? []) {
    const a = g.actors.find((o) => o.id === end.id);
    if (!a) continue;
    fx.later(Math.round((end.n * 60) / LINE_SPEED), () => {
      // (He has stepped off meanwhile.)
      if (line!.at === -1 || (a.type === 'door' && !g.cond(a.props.cond))) return;
      fx.spray(GLINT, 7, a.x + 8, a.y + 8);
      fx.light(a.x + 8, a.y + 8, 26, 10, LIGHT, 20);
    });
  }
});
