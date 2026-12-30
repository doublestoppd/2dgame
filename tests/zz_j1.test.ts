import { it } from 'vitest';
import { appendFileSync } from 'node:fs'; const log = (...a: unknown[]): void => appendFileSync('/tmp/claude-0/s/113129140302/scratchpad/foes/job1/z.log', a.join(' ') + '\n');
import { act, cast, put, start } from './echo_kit';
import { openMap } from './helpers';
it('x', () => { const m = openMap(24, 20); const id = put(m, 'enemy', 12, 10, { kind: 'sheaf_crow' }); const s = start(m, 9, 10); const a = act(s, id); const g = s.g; g.p.facing = 'right';
 Object.assign(a.d, { saw: true, met: true, mask: false, asleep: false, hid: false, under: false });
 cast(s); s.place(12, 13); a.hp = a.maxHp = 50; s.step(20); a.x = 192; a.y = 160; a.state = 'idle'; a.t = a.stun = 0;
 g.hitActor(a, { dmg: 1, kx: 0, ky: 0, spell: null, kind: 'ranged' });
 for (let i = 0; i < 240; i++) { g.p.inv = 0; g.p.grace = 0; g.save.hp = 6; s.step(1); if (i % 12 === 0) log(i, a.state, a.d.mv, a.d.sp, a.d.pose, Math.round(a.x), Math.round(a.y), Math.round(g.p.x), Math.round(g.p.y), a.d.cool, a.d.angry); }
});
