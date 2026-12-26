// The voices of creatures. A row's `voice` lists which sounds of its own it has
// (tell, hit, die, call): foe_<id>_<which>, from the `VOICES` of the files beside
// this one. A creature without a tell of its own uses foe_tell_<material>_<size>.

import { n, o, SFX, type SfxLayer } from '../songs';

const files = import.meta.glob<{ VOICES?: Record<string, SfxLayer[]> }>('./*.ts', { eager: true });
export const FOE_VOICES: Record<string, SfxLayer[]> = {};
for (const [path, m] of Object.entries(files)) for (const [id, v] of Object.entries(m.VOICES ?? {})) {
  if (FOE_VOICES[id]) throw new Error(`${path}: ${id} is there twice`);
  FOE_VOICES[id] = v;
}

type Voice = (hz: number, v: number) => SfxLayer[];
// Every warning rises: that is how the ear knows it from a blow.
const wet: Voice = (f, v) => [o('sine', f * 0.6, f * 1.3, 0.16, v), n('lowpass', f * 1.2, f * 2.4, 0.14, v * 0.6)];
const hard: Voice = (f, v) => [o('square', f, f, 0.03, v * 0.4), o('square', f * 1.2, f * 1.2, 0.03, v * 0.4, 0.07), o('square', f * 1.5, f * 1.5, 0.04, v * 0.45, 0.14)];
const throat: Voice = (f, v) => [o('sawtooth', f * 0.5, f * 0.95, 0.22, v * 0.5, 0, { vib: [22, 60] }), n('bandpass', f * 1.5, f * 2.5, 0.18, v * 0.5, 0, { q: 1.4 })];
const air: Voice = (f, v) => [o('triangle', f * 0.9, f * 1.8, 0.24, v * 0.6, 0, { a: 0.06, vib: [7, 40] }), n('highpass', 2400, 4200, 0.2, v * 0.25, 0, { a: 0.08 })];
const leaf: Voice = (f, v) => [n('highpass', 1800, 3800, 0.16, v * 0.7, 0, { a: 0.05 }), o('triangle', f * 0.8, f * 1.4, 0.14, v * 0.5)];
const KIND: Record<string, Voice> = {
  slime: wet, jelly: wet, mud: wet, poison: wet, wax: wet,
  shell: hard, stone: hard, rock: hard, metal: hard, bone: hard, crystal: hard, ice: hard, wood: hard, bark: hard,
  fur: throat, scale: throat, hide: throat,
  ghost: air, veil: air, rift: air, spark: air, flame: air, ember: air, mist: air, water: air, snow: air, sand: air, ash: air, none: air,
  plant: leaf, leaves: leaf, cloth: leaf, paper: leaf, grass: leaf,
};
for (const [mat, voice] of Object.entries(KIND)) {
  FOE_VOICES[`foe_tell_${mat}_small`] = voice(980, 0.12);
  FOE_VOICES[`foe_tell_${mat}_mid`] = voice(460, 0.16);
  FOE_VOICES[`foe_tell_${mat}_big`] = voice(190, 0.24);
}
Object.assign(SFX, FOE_VOICES);
