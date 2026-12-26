// Whole fights for the preview (dev only): several creatures that do what they
// like, and a hero who walks up to the nearest, strikes, rolls and casts.
// Everything has to stay readable in these, at every moment.

import type { Scene } from '../scenes';
import type { Stage } from '../preview';

const SPELLS = ['flame', 'frost', 'lightning', 'gale'];
function brawl(s: Stage, t: number): void {
  const g = s.g;
  g.save.hp = 6;
  if (t % 90 === 0) g.save.spell = SPELLS[(t / 90) % SPELLS.length]!;
  const foes = g.actors.filter((a) => (a.type === 'enemy' || a.type === 'boss') && !a.dead && !a.off);
  const far = (a: { x: number; y: number; w: number }): number => Math.hypot(a.x + a.w / 2 - g.p.x - 5, a.y - g.p.y);
  const f = foes.sort((a, b) => far(a) - far(b))[0];
  if (!f) return;
  const dx = f.x + f.w / 2 - g.p.x - 5;
  const dy = f.y + f.h / 2 - g.p.y - 4;
  const near = Math.hypot(dx, dy);
  const wide = Math.abs(dx) > Math.abs(dy);
  const [mx, my] = wide ? [Math.sign(dx), 0] : [0, Math.sign(dy)];
  if (near < 26 && t % 20 === 0) s.hold(mx, my, 'melee');
  else if (t % 90 === 45) s.hold(mx, my, 'spell');
  else if (t % 130 === 100) s.hold(-mx, -my, 'dodge');
  else if (near > 20) s.hold(mx, my);
}
const crowd = (ground: string, wall: string, foes: string[], more: Partial<Scene> = {}): Scene => ({
  ground, wall, crop: [160, 144], from: 40, cells: 24, run: brawl, ...more,
  things: foes.map((kind, i) => ({ type: 'enemy', x: [7, 7, 2, 5, 2][i]!, y: [2, 6, 2, 6, 6][i]!, props: { kind } })),
});
export const CROWDS: Record<string, Scene> = {
  fight_field: crowd('grass', 'tree', ['field_beetle', 'meadow_slime', 'd01_thorncrawler']),
  fight_snow: crowd('snow', 'tree', ['frost_wisp', 'rock_crab', 'd04_hailer', 'ice_mite']),
  fight_desert: crowd('sand', 'd05_wall', ['d05_spark_wisp', 'd05_citadel_golem', 'd05_dune_skitter']),
  fight_d01: crowd('d01_floor', 'd01_wall', ['d01_husk', 'd01_thorncrawler', 'd01_sporeling', 'd01_mossling', 'd01_rift_mite']),
  fight_d07: crowd('d07_floor', 'd07_wall', ['d07_magma_golem', 'd07_slag_crawler', 'cinder_imp', 'd07_rift_turret', 'd07_cinder_bat']),
  fight_d08: crowd('d08_floor', 'd08_wall', ['d08_veil_acolyte', 'd08_riftbound_sentinel', 'd08_phase_mite', 'd08_veil_acolyte']),
};
/** Guardians left to fight as they please. */
for (const [n, id] of [['warden', 'd01_warden'], ['tide', 'd02_sentinel'], ['titan', 'd07_severed_titan'], ['vaelkor', 'vaelkor']] as const) {
  const d = id[0] === 'd' ? id.slice(0, 3) : 'd08';
  CROWDS[`fight_${n}`] = { ground: `${d}_floor`, wall: `${d}_wall`, things: [{ type: 'boss', x: 4, y: 3, props: { boss: id } }], crop: [160, 144], from: 120, cells: 24, setup: (s) => s.place(4, 6), run: brawl };
}
