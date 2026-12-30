// The first time a control is useful, its button is shown with one or two
// words, and it is gone for good once it has been used. A prompt names a
// button, never a way to solve something. It speaks the language of the device
// in hand. A new game has the prompts (flag "tips"), the editor's
// playtest does not. What has been used is remembered
// as "tip.*" flags. (Those are not part of what the opening leaves behind:
// somebody who skips it still meets every prompt once.)

import { SPELLS } from './data';
import type { Game } from './game';
import { FIRST_FOES, FOE_ID } from './opening';
import { tabletOf } from './tablet';
import type { Actor } from './types';

export type TipId = 'move' | 'talk' | 'fish' | 'strike' | 'shot' | 'dodge' | 'cast' | 'wheel' | 'spin';
export type Device = 'keys' | 'pad' | 'touch';

/** The names on the buttons, as the controls help gives them (HELP_PAGES in ui.ts). */
const KEYS: Record<TipId, Record<Device, string>> = {
  move: { keys: 'W A S D', pad: 'Stick', touch: 'Stick' },
  talk: { keys: 'E', pad: 'A', touch: 'ACT' },
  fish: { keys: 'E', pad: 'A', touch: 'FISH' },
  strike: { keys: 'J', pad: 'X', touch: 'STRIKE' },
  shot: { keys: 'K', pad: 'B', touch: 'SHOT' },
  dodge: { keys: 'Space', pad: 'RB', touch: 'DODGE' },
  cast: { keys: 'L', pad: 'RT', touch: 'SPELL' },
  wheel: { keys: 'Q', pad: 'LB', touch: 'SPELL' },
  spin: { keys: 'J', pad: 'X', touch: 'STRIKE' },
};
export const WORDS: Record<TipId, string> = { move: 'Walk', talk: 'Talk', fish: 'Fish', strike: 'Strike', shot: 'Wand shot', dodge: 'Dodge', cast: 'Cast', wheel: 'Choose a spell', spin: 'then let go' };
/** The touch deck renames its ACT button after what is in front of the hero. */
const TOUCH_ACT: Record<string, string> = { npc: 'TALK', dog: 'PET', sign: 'LOOK', chest: 'OPEN', waystone: 'WAKE', rest: 'REST', fishing: 'FISH', door: 'OPEN', tablet: 'TOUCH' };
const USE_WORDS: Record<string, string> = { npc: 'Talk', dog: 'Talk', sign: 'Look', chest: 'Open', waystone: 'Touch', rest: 'Rest', tablet: 'Touch' };

/** (On the touch deck the buttons say what they do, so there the prompt is "Tap" and the button: `text` is empty.) */
export interface Tip { id: TipId; key: string; text: string; verb?: string }

/** The button for something, by the name printed on the device in use. */
export function keyName(id: TipId, device: Device): string {
  return KEYS[id][device];
}

const has = (g: Game, id: TipId): boolean => g.flags.has(`tip.${id}`);

/** Has the hero done this to this kind of thing before (talked to somebody, looked at a sign, opened a chest ...)? */
const didUse = (g: Game, type: string): boolean => g.flags.has(`tip.use.${type}`);

/** The hero has used something with the interact button: that prompt is done, the ones for other things are not. */
export function usedThing(g: Game, type: string): void {
  usedControl(g, type === 'fishing' ? 'fish' : 'talk');
  // (A cold tablet has not taught him anything yet.)
  if (type === 'tablet' && tabletOf(g, g.dungeonId)?.state !== 'waiting') return;
  if (g.flags.has('tips') && !didUse(g, type)) g.setFlag(`tip.use.${type}`);
}

/** Prompts for things that can wait: they step aside after a while and come back later. */
const PATIENT = new Set<TipId>(['cast', 'wheel', 'dodge', 'shot', 'spin']);
const SHOW_FOR = 7;
const REST_FOR = 40;

/** A control has been used: its prompt never comes (back). */
export function usedControl(g: Game, id: TipId): void {
  if (g.flags.has('tips') && !has(g, id)) g.setFlag(`tip.${id}`);
}

function nearestFoe(g: Game): { a: Actor; dist: number; lined: boolean } | null {
  let best: { a: Actor; dist: number; lined: boolean } | null = null;
  for (const a of g.actors) {
    if (a.team !== 'enemy' || a.off || a.dead || a.remove || a.d.hid === true) continue;
    if (g.rooms.length > 0 && a.room !== (g.room?.id ?? null)) continue;
    const dx = a.x + a.w / 2 - (g.p.x + 5);
    const dy = a.y + a.h / 2 - (g.p.y + 4);
    const dist = Math.hypot(dx, dy);
    if (!best || dist < best.dist) best = { a, dist, lined: Math.min(Math.abs(dx), Math.abs(dy)) < 14 };
  }
  return best;
}

/** How many creatures are close about him. */
function crowd(g: Game): number {
  const near = (a: Actor): boolean => Math.hypot(a.x + a.w / 2 - g.p.x - 5, a.y + a.h / 2 - g.p.y - 4) < 64;
  return g.actors.filter((a) => a.team === 'enemy' && !a.off && !a.dead && !a.remove && a.d.hid !== true && near(a) && (g.rooms.length === 0 || a.room === (g.room?.id ?? null))).length;
}

/** The prompt to show right now, or null. */
export function currentTip(g: Game): Tip | null {
  const t = tipNow(g);
  return t && PATIENT.has(t.id) && g.first === null && (g.tipRest[t.id] ?? -1) > g.time ? null : t;
}

function tipNow(g: Game): Tip | null {
  if (!g.flags.has('tips') || g.mode !== 'play' || g.script.active || g.fade || !g.map || g.ui.screen !== 'none') return null;
  const dev = g.ui.device;
  const tip = (id: TipId, text = WORDS[id], key = KEYS[id][dev]): Tip => ({ id, key, text: dev === 'touch' && id !== 'move' ? '' : text });
  const wand = g.flags.has('has_wand') && !g.p.swim;
  const foe = wand ? nearestFoe(g) : null;
  if (foe) {
    // In the first fight each creature brings out one button; anywhere else, what suits the distance.
    const first = foe.a.id === FOE_ID && g.first !== null ? FIRST_FOES[g.first.foe] : '';
    // (Used, but still not one blow landed: it comes back.)
    const lost = (g.first?.idle ?? 0) > 5;
    if (first === 'breach_mite') return has(g, 'strike') && !lost ? null : tip('strike');
    if (first === 'breach_drifter') return has(g, 'shot') && !lost ? null : tip('shot');
    if (first === 'breach_ram') return !has(g, 'dodge') ? tip('dodge') : lost ? tip('strike') : null;
    if (!has(g, 'strike') && foe.dist < 44) return tip('strike');
    if (has(g, 'strike') && !has(g, 'shot') && foe.dist > 36 && foe.dist < 90 && foe.lined) return tip('shot');
    if (has(g, 'strike') && has(g, 'shot') && !has(g, 'dodge') && foe.dist < 60) return tip('dodge');
    // Several at once: that is what the spin is for.
    if (g.first === null && has(g, 'strike') && has(g, 'dodge') && !has(g, 'spin') && (g.p.cd.spin ?? 0) <= 0 && foe.dist < 50 && crowd(g) > 1) return { ...tip('spin'), verb: 'Hold', text: WORDS.spin };
  }
  if (wand && g.save.spell && !has(g, 'cast')) return tip('cast', `Cast ${SPELLS[g.save.spell]?.name ?? ''}`.trim());
  if (wand && g.save.progress.spells.length > 1 && !has(g, 'wheel')) return dev === 'touch' ? { ...tip('wheel'), verb: 'Hold', text: 'to switch' } : tip('wheel');
  if (!has(g, 'move')) return tip('move');
  const a = g.facingActors()[0];
  if (a?.type === 'fishing' && !has(g, 'fish')) return tip('fish');
  if (a && !didUse(g, a.type) && USE_WORDS[a.type] && !(a.type === 'chest' && a.frame === 1) && !(a.type === 'tablet' && a.state !== 'charged')) return tip('talk', USE_WORDS[a.type], dev === 'touch' ? (TOUCH_ACT[a.type] ?? 'ACT') : KEYS.talk[dev]);
  return null;
}

/** Notice which controls are being used (one frame of play). */
export function watchControls(g: Game, dt: number): void {
  if (!g.flags.has('tips')) return;
  const up = currentTip(g);
  if (up?.id !== g.tipUp.id) g.tipUp = { id: up?.id ?? '', t: 0 };
  else if (up && PATIENT.has(up.id) && (g.tipUp.t += dt) > SHOW_FOR) g.tipRest[up.id] = g.time + REST_FOR;
  const p = g.p;
  if (p.moving && p.dodgeT <= 0 && !has(g, 'move') && (g.walked += dt) > 0.6) usedControl(g, 'move');
  if (p.dodgeT > 0) usedControl(g, 'dodge');
  if (p.attackT > 0) usedControl(g, 'strike');
  if (p.spinT > 0) usedControl(g, 'spin');
  if (g.shots.some((s) => s.team === 'player' && s.kind === 'bolt' && s.spell === null)) usedControl(g, 'shot');
  if (g.save.progress.spells.some((id) => (p.cd[id] ?? 0) > 0)) usedControl(g, 'cast');
}

