// Names in a scene that nothing answers to: a sound, a light, a sign, a bed. Used by the preview and the tests.
import { SFX, TRACK_ALIASES, TRACKS } from '../../platform/audio/songs';
import { BEDS } from './sound';
import { EMOTES, LIGHTS, MOTES } from './stage';
import { layOut, type SceneDef } from './types';

export function checkWords(def: SceneDef): string[] {
  const out: string[] = [];
  for (const { op, args, at } of layOut(def).cues) {
    const [a, b] = args.map(String);
    const known =
      op === 'sfx' ? a! in SFX
      : op === 'music' ? a === undefined || a === 'none' || a in TRACKS || a in TRACK_ALIASES
      : op === 'light' ? a! in LIGHTS
      : op === 'bed' ? a === undefined || a === 'off' || a in BEDS
      : op === 'emote' ? b === undefined || (EMOTES as readonly string[]).includes(b)
      : op === 'puff' || op === 'air' ? a === 'off' || a! in MOTES
      : true;
    if (!known) out.push(`${def.id}: nothing is called "${op === 'emote' ? b : a}" (${op} at ${at.toFixed(1)} s)`);
  }
  return out;
}
