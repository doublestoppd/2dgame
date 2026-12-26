// What a hand finds out. He leans on a door, a crystal, a wheel, a wall of
// roots, and it answers in that very frame: a few grains of what it is made
// of, and a glint in the colour of what it waits for. Never more than a hint of
// the real thing, so that nobody takes it for having worked.

import { flagsOf } from '../../../game/looks';
import { on } from '../core';
import { type Ramp, RAMPS, ramp, stuff } from '../palette';
import type { Spray } from '../particles';

const DUST: Spray = { ramp: RAMPS.dust, shape: 'puff', speed: [4, 14], up: [2, 10], grav: -4, drag: 0.08, life: [12, 22], size: [2.6, 1], jitter: 4 };
const BITS: Spray = { ramp: RAMPS.dust, shape: 'chip', speed: [8, 26], up: [14, 32], z: [2, 5], grav: 240, drag: 0.3, life: [14, 26], size: [1.6, 1], jitter: 4, bounce: 0.2 };
const MOTES: Spray = { ramp: RAMPS.white, shape: 'dot', speed: [5, 16], up: [8, 22], grav: 20, life: [12, 22], size: [1.6, 1], jitter: 3, layer: 'over' };
const LINK: Spray = { ramp: ramp('#ffffff', '#e8e8f0', '#a8a6b4', '#5e5c6a'), shape: 'dot', speed: [0, 4], up: [0, 3], grav: 0, life: [14, 26], size: [2.2, 1], jitter: 1, layer: 'over' };
const DRIFT: Spray = { ramp: RAMPS.steam, shape: 'puff', speed: [10, 26], up: [2, 8], grav: -6, drag: 0.06, life: [16, 30], size: [4, 1.4], jitter: 6 };

const CRYSTAL = ramp('#ffffff', '#ffd0c0', '#ff5a5a', '#c4303a');
const WARM = ramp('#ffffff', '#fff3d2', '#e8c9a0', '#b1946a');
/** The colour of each thing a door, a crystal or a barrier waits for. */
const COLOURS: Record<string, Ramp> = {
  switch: CRYSTAL, plate: WARM, torch: RAMPS.ember, conduit: RAMPS.lightning, turbine: RAMPS.gale, mechanism: RAMPS.frost, key: RAMPS.gold, boss: RAMPS.gold,
  flame: RAMPS.ember, frost: RAMPS.frost, telekinesis: RAMPS.telekinesis, gale: RAMPS.gale, lightning: RAMPS.lightning, revelation: RAMPS.revelation, blink: RAMPS.blink, echo: RAMPS.echo, bell: RAMPS.echo,
};

on('feel', (e, fx, g) => {
  const a = e.actor;
  if (!a) return;
  const { x, y, tx, ty } = e;
  const own = COLOURS[e.need];
  switch (e.kind) {
    case 'door':
      // Dust out of the frame, and the emblem (or the lock) catches the light for an instant.
      for (const s of [-1, 1]) fx.spray(DUST, 2, a.x + 8 + s * 7, a.y + 14, s, 0);
      if (own) fx.spray({ ...MOTES, ramp: own }, 3, a.x + 8, a.y + 7);
      break;
    case 'switch':
      fx.spray({ ...MOTES, ramp: CRYSTAL }, 4, a.x + 8, a.y + 5);
      fx.light(a.x + 8, a.y + 6, 9, 16, '#ff8a7a', 14);
      break;
    case 'torch':
      // Cold ash; from a burning one a few sparks.
      if (a.d.lit === true) fx.spray({ ...MOTES, ramp: RAMPS.ember }, 5, a.x + 8, a.y + 3);
      else fx.spray({ ...BITS, ramp: RAMPS.soot }, 5, a.x + 8, a.y + 6);
      break;
    case 'turbine':
      fx.spray({ ...DRIFT, ramp: RAMPS.gale, size: [2.4, 1] }, 3, a.x + 8, a.y + 6, -e.dy, e.dx);
      break;
    case 'conduit':
      fx.spray({ ...MOTES, ramp: RAMPS.lightning }, 4, a.x + 8, a.y + 3);
      fx.light(a.x + 8, a.y + 4, 14, 6, '#ffe066', 8);
      break;
    case 'obstacle': {
      const kind = String(a.props.kind ?? 'roots');
      if (kind === 'fog' || kind === 'steam') fx.spray(DRIFT, 5, x, y, e.dx, e.dy);
      else if (kind === 'barrier') {
        fx.spray({ ...MOTES, ramp: own ?? RAMPS.white }, 5, x, y, -e.dx, -e.dy);
        fx.light(tx, ty, 8, 16, '#e8dcff', 12);
      } else fx.spray({ ...BITS, ramp: stuff(e.mat) }, 6, x, y - 3, -e.dx, -e.dy);
      break;
    }
    case 'bound': {
      // The chains rattle, and a glint runs along the floor to every keeper that holds one of them.
      fx.spray({ ...BITS, ramp: stuff('metal') }, 4, a.x + 8, a.y + 10);
      const kept = g.actors.find((o) => o.id === a.props.for);
      const flags = flagsOf(kept?.props.cond);
      for (const foe of g.actors) {
        if (foe.off || foe.dead || foe.remove || foe.team !== 'enemy' || !flags.includes(String(foe.props.flag ?? ''))) continue;
        const far = Math.hypot(foe.x + foe.w / 2 - a.x - 8, foe.y + foe.h / 2 - a.y - 8);
        const n = Math.max(10, Math.round(far / 4));
        fx.act(n, (t) => {
          const k = t / (n - 1);
          fx.spray(LINK, 3, a.x + 8 + (foe.x + foe.w / 2 - a.x - 8) * k, a.y + 10 + (foe.y + foe.h - a.y - 10) * k);
          if (t < n - 1) return;
          fx.ring(foe.x + foe.w / 2, foe.y + foe.h / 2, 5, 13, 12, RAMPS.white, { thick: 1, flat: 0.8, layer: 'over' });
        });
      }
      break;
    }
    case 'raft':
      for (const s of [-1, 1]) fx.spray(DUST, 2, a.x + a.w / 2 + s * 7, y, s, 0);
      break;
    default:
      fx.spray(DUST, 3, x, y);
  }
});
