// The scenes of the gateways, the memories and the Veil: sound data, and every order of a pair covered.
import { describe, expect, it } from 'vitest';
import gateways from '../src/content/scenes/c_gateways';
import memories from '../src/content/scenes/c_memories';
import veil from '../src/content/scenes/c_veil';
import { checkWords } from '../src/game/cinema/check';
import { checkScene, layOut } from '../src/game/cinema/types';
import { SHOTS } from '../src/platform/art/shots';

const all = [...gateways, ...memories, ...veil];
describe('gateway, memory and Veil scenes', () => {
  it('show only pictures, sounds and words that exist, within the limits of light', () => {
    for (const s of all) expect([...checkScene(s, (id) => id in SHOTS), ...checkWords(s)]).toEqual([]);
  });
  it('have one scene for each gateway and each number of stones it can bring', () => {
    const ids = new Set(gateways.map((s) => s.id));
    expect([...ids].filter((id) => id.startsWith('gateway_')).length).toBe(16);
    // What the first two do to the land is shown when he stands outside again.
    expect([...ids].filter((id) => !id.startsWith('gateway_'))).toEqual(['healed_d01', 'healed_d02']);
    for (let d = 1; d <= 8; d++) for (const n of [Math.ceil(d / 2) * 2 - 1, Math.ceil(d / 2) * 2]) expect(ids.has(`gateway_d0${d}_${n}`)).toBe(true);
  });
  it('end every pose, light and bed they begin', () => {
    for (const s of all) {
      const last = new Map<string, string>();
      for (const c of layOut(s).cues) if (['pose', 'light', 'bed', 'air'].includes(c.op)) last.set(c.op, String(c.args[c.op === 'pose' ? 1 : 0] ?? ''));
      for (const [op, v] of last) expect([s.id, op, op === 'pose' ? '' : op === 'light' ? 'day' : 'off']).toEqual([s.id, op, v]);
    }
  });
});
