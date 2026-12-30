// The light of each place: the tint it lies in, how far lights glow there,
// and everything in it that shines by itself (lamps, lava, crystals, lit
// torches, shots, the breach). Tables first: tune them, not the code.

import { TILE, VIEW_H, VIEW_W } from '../../core/config';
import { cellIndex, inBounds, TERRAIN, type LayerName, type MapEntity } from '../../core/mapFormat';
import { echoWear } from '../../game/echo';
import { regionOf, type RegionId } from '../../game/fx/regions';
import type { Game } from '../../game/game';
import { lookOf } from '../../game/looks';
import { filled, signAt, spellOf } from '../../game/tablet';
import type { GiftId } from '../../game/tabletgift';
import { breachSize, openingActive } from '../../game/opening';
import { lineLit } from '../../game/wires';
import { mix } from '../art/draw';
import type { Fx } from './core';
import type { Pool } from './light';
import { nearby } from './world/scan';

/** tint: what the picture is multiplied by ('#ffffff' leaves it alone). glow: how much lights add on top of it. */
export interface Air { tint: string; glow: number }
export const AIR: Record<RegionId, Air> = {
  willow: { tint: '#ffffff', glow: 0.14 }, plains: { tint: '#ffffff', glow: 0.14 }, woods: { tint: '#eef2e2', glow: 0.18 }, lake: { tint: '#f6f9fe', glow: 0.16 }, mountain: { tint: '#f2f2fa', glow: 0.16 },
  snow: { tint: '#e6f0ff', glow: 0.14 }, desert: { tint: '#fff6e0', glow: 0.12 }, ash: { tint: '#e2dce0', glow: 0.22 }, marsh: { tint: '#dcead8', glow: 0.2 }, temple: { tint: '#e2d6f6', glow: 0.22 },
  house: { tint: '#f8ead6', glow: 0.2 }, cave: { tint: '#c8c6dc', glow: 0.24 }, icecave: { tint: '#cce0f6', glow: 0.2 },
  d01: { tint: '#d0e2c4', glow: 0.24 }, d02: { tint: '#c2deee', glow: 0.24 }, d03: { tint: '#cec6e2', glow: 0.26 }, d04: { tint: '#d6e2f2', glow: 0.22 }, d05: { tint: '#f2dfc0', glow: 0.22 }, d06: { tint: '#c6cae6', glow: 0.26 },
  d07: { tint: '#f0cebc', glow: 0.26 }, d08: { tint: '#d2caf0', glow: 0.26 }, veil: { tint: '#d2cef0', glow: 0.28 },
};
/** Moods of the day, laid over the tint of the place out of doors. */
export type Mood = 'day' | 'dawn' | 'evening' | 'night' | 'storm';
export const MOODS: Record<Mood, Air> = { day: { tint: '#ffffff', glow: 0 }, dawn: { tint: '#ffd8d2', glow: 0.12 }, evening: { tint: '#ffdec4', glow: 0.2 }, night: { tint: '#6e7cb0', glow: 0.18 }, storm: { tint: '#b4bed2', glow: 0.1 } };
/** A dark room: nothing but its pools of light. */
export const DARK: Air = { tint: '#1c182a', glow: 0.16 };

const INDOORS = new Set<RegionId>(['house', 'cave', 'icecave', 'd01', 'd02', 'd03', 'd04', 'd05', 'd06', 'd07', 'd08', 'veil']);
let asked: Mood | null = null;
let mood: Mood = 'day';
/** Hold the light at one time of day; null = by itself (see byItself). */
export function setMood(m: Mood | null): void {
  asked = m;
}
export const moodNow = (): Mood => asked ?? mood;

const mixed = new Map<string, string>();
function times(a: string, b: string): string {
  if (a === '#ffffff') return b;
  if (b === '#ffffff') return a;
  const key = a + b;
  let c = mixed.get(key);
  if (!c) {
    const ch = (s: string, i: number): number => parseInt(s.slice(i, i + 2), 16);
    c = `#${[1, 3, 5].map((i) => Math.round((ch(a, i) * ch(b, i)) / 255).toString(16).padStart(2, '0')).join('')}`;
    mixed.set(key, c);
  }
  return c;
}

/** Weather lays its own tint over the open country ('#ffffff' = none). */
let sky = '#ffffff';
export function setSky(tint: string): void {
  sky = tint;
}
/**
 * A tablet gives its spell: the room steps back into the dusk for as long as it lasts (null: over). `sign`: how much of
 * the stone's own light is left, 0 to 1. `cut`: at once, not step by step (the room seen by a stroke of lightning).
 */
let hush: string | null = null;
let hushSign = 1;
let hushCut = false;
export function setHush(tint: string | null, sign = 1, cut = false): void {
  hush = tint;
  hushSign = tint === null ? 1 : sign;
  hushCut = cut;
}
/** Seconds of play from one morning to the next; the last part of it is evening. */
const DAY = 1500;
const EVENING = 1140;
/** The time of day by itself: dawn on the first morning, then long days with an evening at the end. */
function byItself(g: Game): Mood {
  // (A scene brings its own hour with it: two evenings on top of each other are a murky brown.)
  if (g.cinema.bare) return 'day';
  if (openingActive(g)) return breachSize(g) === 0 ? 'dawn' : 'day';
  const t = g.save.playtime % DAY;
  return t >= EVENING ? 'evening' : 'day';
}

const now: Air = { tint: '#ffffff', glow: 0.3 };
const EASE = 48;
const ease = { map: null as unknown, from: '#ffffff', to: '', glow0: 0, glow1: 0, at: 0 };
const blends = new Map<string, string>();
function blend(a: string, b: string, step: number): string {
  const key = `${a}${b}${step}`;
  let c = blends.get(key);
  if (!c) {
    if (blends.size > 300) blends.clear();
    blends.set(key, (c = mix(a, b, step / 6)));
  }
  return c;
}
export function airOf(g: Game): Air {
  mood = asked ?? byItself(g);
  if (g.room?.dark && g.revealT <= 0) {
    ease.map = null;
    return DARK;
  }
  const id = regionOf(g);
  const a = AIR[id];
  const inside = INDOORS.has(id);
  const m = inside ? MOODS.day : MOODS[mood];
  // (Whoever leaves the map in the middle of it does not take the dusk along.)
  if (ease.map !== g.map) setHush(null);
  const to = times(times(a.tint, m.tint), inside ? (hush ?? '#ffffff') : sky);
  const glow = a.glow + m.glow;
  // From one light to the next in six quiet steps; at once where the picture changes anyway.
  if (to !== ease.to || ease.map !== g.map) {
    const cut = ease.map !== g.map || (inside && hushCut);
    ease.from = cut ? to : now.tint;
    ease.glow0 = cut ? glow : now.glow;
    ease.to = to;
    ease.glow1 = glow;
    ease.at = g.feel.tick;
    ease.map = g.map;
  }
  const k = Math.max(0, Math.min(6, Math.floor(((g.feel.tick - ease.at) / EASE) * 6)));
  now.tint = k >= 6 ? to : blend(ease.from, to, k);
  now.glow = ease.glow0 + ((ease.glow1 - ease.glow0) * k) / 6;
  return now;
}

// --------------------------------------------------------------- what shines
export interface Shine { color: string; r: number; flicker?: boolean; /** an open fire: beats in two broad steps */ fire?: boolean; /** only after dark */ late?: boolean; /** in a field of them, one tile in four is enough */ sparse?: boolean; pool?: Pool }
export const TILE_LIGHT: Record<string, Shine> = {
  lantern_post: { color: '#ffc05a', r: 28, flicker: true }, lantern_hang: { color: '#ffc870', r: 24, flicker: true }, fireplace: { color: '#ff9a4a', r: 46, fire: true }, forge_fire: { color: '#ff8a3a', r: 52, fire: true }, cauldron: { color: '#a8e08a', r: 18, flicker: true },
  candle_cluster: { color: '#ffd28a', r: 18, flicker: true }, wall_crystal: { color: '#a48cf0', r: 20 }, wall_magma_crack: { color: '#ff7a3a', r: 20, flicker: true }, magma_vent: { color: '#ff8a3a', r: 22, flicker: true },
  lava_vent: { color: '#ff8a3a', r: 26, flicker: true }, mushroom_glow: { color: '#7fe0c8', r: 18 }, crystal: { color: '#8ec8f4', r: 16 }, rift_shard: { color: '#b478f0', r: 22, flicker: true },
  rift_crack: { color: '#b06af0', r: 26, flicker: true }, wall_rift_seam: { color: '#b06af0', r: 24, flicker: true }, corruption: { color: '#8a4ac8', r: 16, sparse: true }, floor_rune: { color: '#8fb8f0', r: 14 }, wall_conduit_node: { color: '#ffe066', r: 16, flicker: true },
  ember_bloom: { color: '#ff9a4a', r: 12 }, veil_bloom: { color: '#c48af4', r: 12 }, wall_window_slit: { color: '#dce8f4', r: 16 }, light_warm: { color: '#ffcf7a', r: 20 }, fruit_lamp: { color: '#ffd06a', r: 18 }, lamp_sunk: { color: '#ffc870', r: 18, flicker: true }, hatpost: { color: '#ffc870', r: 14, flicker: true }, grave_lamp: { color: '#9fe8c8', r: 20, flicker: true },
  bigfire_00: { color: '#ff9a4a', r: 38, fire: true }, bigfire_10: { color: '#ff9a4a', r: 38, fire: true }, firepath_11: { color: '#ff9a4a', r: 24, flicker: true }, firepail_00: { color: '#ff9a4a', r: 16, flicker: true }, candle_stubs: { color: '#ffd28a', r: 14, flicker: true }, kiln_11: { color: '#ff8a3a', r: 20, flicker: true }, kiln_01: { color: '#ff8a3a', r: 20, flicker: true },
  lavacrack_00: { color: '#ff7a34', r: 18, flicker: true }, lava_well: { color: '#ff7a34', r: 18, flicker: true }, lantern_pole: { color: '#ffc05a', r: 26, flicker: true }, lantern_wall: { color: '#ffc870', r: 22, flicker: true }, lamp_sunk2: { color: '#ffc870', r: 18, flicker: true }, burnttrain_11: { color: '#ff8a3a', r: 18, flicker: true }, sparkcable_00: { color: '#ffe066', r: 12, flicker: true },
  window_wood: { color: '#ffb85a', r: 30, late: true, pool: 'fall' }, window_stone: { color: '#ffb85a', r: 30, late: true, pool: 'fall' }, ore_pile: { color: '#a48cf0', r: 12 },
};
for (let i = 0; i < 8; i++) TILE_LIGHT[`menhir_lit_${i}`] = { color: '#8ecbf4', r: 18 };
for (const c of ['21', '31', '32', '33', '23', '13', '12', '11', '22']) TILE_LIGHT[`round_lit_${c}`] = { color: '#8ecbf4', r: 12 };
const SHOT_LIGHT: Record<string, Shine> = {
  bolt: { color: '#8fe0ea', r: 14 }, orb: { color: '#e0668a', r: 14 }, frost: { color: '#abdcf0', r: 16 }, ice: { color: '#bfe9ee', r: 12 }, spore: { color: '#a8d070', r: 10 }, fire: { color: '#ff9a4a', r: 18, flicker: true }, rock: { color: '#c0b8a8', r: 10 }, void: { color: '#b06af0', r: 14 },
  page: { color: '#f4ecd0', r: 10 }, seed: { color: '#a8d070', r: 8 }, spine: { color: '#d8c0e8', r: 8 }, spark: { color: '#ffd25a', r: 14 }, lamp: { color: '#ffe08a', r: 18 }, gaze: { color: '#6fe0d0', r: 14 },
};
const BODY_LIGHT: Record<string, number> = { wisp: 18, crystal: 14 };
const FIRE = '#ffab5a';
/** The light of a charged tablet. */
export const SIGN_LIGHT: Record<GiftId, string> = { flame: '#ff9a4a', frost: '#9ad8f4', telekinesis: '#b488f0', gale: '#a0ecb8', lightning: '#ffe066', revelation: '#ffa8d0', blink: '#5ae0f0', echo: '#ffe0a0' };

interface Lit { x: number; y: number; s: Shine }
interface Cells { x: number; y: number; color: string }
let cache: { map: unknown; key: string; list: Lit[]; lava: Cells[] } = { map: null, key: '', list: [], lava: [] };
const LAYERS: LayerName[] = ['ground', 'objects', 'foreground'];
// (Soft: the lava's own picture is bright already.)
const LAVA = '#7a3414';

/** Tiles in view that shine. Looked up again only when the camera crosses a tile or a patch changes. */
function tilesLit(g: Game): Lit[] {
  const tx = Math.floor(g.cam.x / TILE);
  const ty = Math.floor(g.cam.y / TILE);
  // Only what is in the picture: a light whose lamp cannot be seen looks like a mistake.
  let x1 = Math.ceil((g.cam.x + VIEW_W) / TILE) - 1;
  let y1 = Math.ceil((g.cam.y + VIEW_H) / TILE) - 1;
  const key = `${tx}|${ty}|${x1}|${y1}|${g.flagVer}|${g.room?.id}`;
  if (cache.map === g.map && cache.key === key) return cache.list;
  const map = g.map;
  const pal = map.palette.map((id) => TILE_LIGHT[id]);
  const list: Lit[] = [];
  const lava: Cells[] = [];
  let x0 = tx;
  let y0 = ty;
  const r = g.dungeonId !== '' ? g.room : null;
  if (r) [x0, y0, x1, y1] = [Math.max(x0, r.x / TILE), Math.max(y0, r.y / TILE), Math.min(x1, (r.x + r.w) / TILE - 1), Math.min(y1, (r.y + r.h) / TILE - 1)];
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (!inBounds(map, x, y)) continue;
      const i = cellIndex(map, x, y);
      const p = g.patch.get(i);
      if (g.terrain(x, y) === TERRAIN.lava) lava.push({ x: x * TILE, y: y * TILE, color: LAVA });
      for (const layer of LAYERS) {
        const s = layer === 'ground' && p && p.tile !== '' ? TILE_LIGHT[p.tile] : pal[map.layers[layer][i]! - 1];
        if (!s || (s.sparse && ((x & 1) !== 0 || (y & 1) !== 0))) continue;
        list.push({ x: x * TILE + 8, y: y * TILE + 8, s });
      }
    }
  }
  cache = { map, key, list, lava };
  return list;
}

const LINE_GLOW: Readonly<Record<string, string>> = { plate: '#ffe6b8', switch: '#ff8a7a', torch: '#ffb347', turbine: '#a9e6bc', bell: '#ffe9b0' };
const NONE: Cells[] = [];
let breachMap: unknown = null;
let breachEnt: MapEntity | null = null;
function breachOf(g: Game): MapEntity | null {
  if (breachMap !== g.map) {
    breachMap = g.map;
    breachEnt = g.map.entities.find((e) => e.id === 'to_veil') ?? null;
  }
  return breachEnt;
}

/** In a scene the violet glow of a crack draws back from the hero and his dog: laid over fur and skin it is a bright red. */
export function spared(g: Game, x: number, y: number, s: { color: string; r: number }): number {
  if (!g.script.staged || !VIOLET.test(s.color)) return 1;
  let near = Infinity;
  for (const o of [g.p, g.dog]) if (o) near = Math.min(near, Math.hypot(o.x + 5 - x, o.y + 4 - y));
  return Math.max(0.2, Math.min(1, (near - 10) / s.r));
}
const VIOLET = /^#[89ab][0-9a-f][4-7][0-9a-f][c-f]/;

/** Gather every light of this frame into the light map. */
export function gather(fx: Fx, g: Game): void {
  const L = fx.lights;
  L.begin();
  // (In broad daylight a spell or a find lights the ground only a little: a full disc there looks painted on.)
  const day = !INDOORS.has(regionOf(g)) && mood !== 'evening' && mood !== 'night';
  fx.shine(day ? 0.5 : 0.85);
  const beat = Math.floor(fx.now / 8);
  const flick = (s: Shine, i: number): number => (s.fire ? (((beat >> 1) * 5 + i * 3) % 4 < 1 ? s.r - 6 : s.r) : s.flicker && (beat * 7 + i * 3) % 5 < 2 ? s.r - 2 : s.r);
  const dark = g.room?.dark === true;
  const room = g.dungeonId !== '' ? g.room : null;
  if (dark && !g.p.hidden) L.add(g.p.x + 5, g.p.y + 2, 48 + g.ring('glow'), '#fff2dc', 0);
  // (His echo carries the same light, and a small one by day.)
  // (Less of it with every blow.)
  if (g.echo) L.add(g.echo.x + 5, g.echo.y + 2, (dark ? 48 + g.ring('glow') : 20) * (1 - 0.18 * echoWear(g.echo)), dark ? '#fff2dc' : '#ffe9b0', 0);
  let n = 0;
  for (const s of g.shots) {
    const l = SHOT_LIGHT[s.kind] ?? SHOT_LIGHT.orb!;
    if (fx.seen(s.x, s.y)) L.add(s.x, s.y, flick(l, n++), l.color, 0.8);
  }
  for (const a of nearby(g)) {
    if (a.off || a.remove || a.dead || a.x > g.cam.x + VIEW_W + 40 || a.x + a.w < g.cam.x - 40 || a.y > g.cam.y + VIEW_H + 40 || a.y + a.h < g.cam.y - 40) continue;
    const x = a.x + a.w / 2;
    const y = a.y + a.h / 2;
    // (Nothing shines through the wall from the next room.)
    if (room && (x < room.x || y < room.y || x > room.x + room.w || y > room.y + room.h)) continue;
    n++;
    if (a.burn > 0) L.add(x, y, 20 + ((beat + n) % 2) * 2, FIRE, 0.7);
    switch (a.type) {
      case 'torch':
        if (a.d.lit === true) L.add(x, y - 4, 38 + ((beat + n) % 3 === 0 ? 2 : 0), FIRE, dark ? 0.8 : 0.45);
        // (A cold brazier keeps a last ember: in the dark he can see that there is one.)
        else if (dark) L.add(x, y - 2, 12 + ((beat + n) % 3), '#d9784a', 0.5);
        break;
      case 'doorback':
      case 'door': {
        // In the dark a torch door glows by itself, and brighter with every flame that is lit for it.
        const t = a.twin ?? a;
        if (dark && t.d.art === 'door:cond:torch') L.add(x, y, t.solid ? 14 + 3 * (lookOf(t, g)?.frame ?? 0) + ((beat + n) % 3 === 0 ? 1 : 0) : 30, FIRE, 0.75);
        break;
      }
      case 'rest': L.add(x, y, 38 + ((beat + n) % 3 === 0 ? 2 : 0), FIRE, 0.8); break;
      case 'waystone': if (a.frame === 1) L.add(x, y, 24, '#8ecbf4', 0.6); break;
      case 'relic': if (a.d.shown === true && a.d.seal === 'off') L.add(x, y, 30 + (beat % 4 < 2 ? 2 : 0), '#a8f4dc', 1); break;
      case 'tablet': {
        // It fills with light, and lights the room for as long as it waits.
        // (Once the spell is in the wand, there is no light left in the stone.)
        const k = filled(a, g) * (a.state !== 'gift' ? 1 : Number(a.d.empty ?? -1) >= Number(a.d.gift) ? 0 : hushSign);
        const s = signAt(a);
        if (k > 0) L.add(s.x, s.y + 6, 16 + Math.floor(k * 4) * 8 + (k === 1 && !fx.calm && Math.floor(fx.now / 38) % 2 ? 4 : 0), SIGN_LIGHT[spellOf(a)], 0.9);
        break;
      }
      case 'conduit': if (a.frame > 0) L.add(x, y, 20 + ((beat + n) % 2) * 2, '#ffe066', 0.7); break;
      case 'switch': L.add(x, y, 14, a.frame > 0 ? '#ffd25a' : '#7fd6ea', 0.5); break;
      case 'enemy': {
        const r = BODY_LIGHT[a.def?.body ?? ''];
        if (r && a.def && !(a.def.ghost && g.revealT <= 0) && a.d.hid !== true) L.add(x, y, r, a.def.colors[0], 0.4);
        break;
      }
      default: break;
    }
  }
  // The lines that are full of light shine through the dark.
  if (dark) for (const w of g.lines) if (w.at !== -1) for (const c of w.cells) if (!c.over && lineLit(g, w, c) && fx.seen(c.x * TILE + 8, c.y * TILE + 8) && (!room || (c.x * TILE >= room.x && c.y * TILE >= room.y && c.x * TILE < room.x + room.w && c.y * TILE < room.y + room.h))) L.add(c.x * TILE + 8, c.y * TILE + 8, 6, LINE_GLOW[w.coil.type] ?? '#ffe6b8', 0.2);
  // The breach lights the land around it, and so does every gateway left open.
  const tear = g.map.properties.world === true ? breachSize(g) : 0;
  if (tear > 0) {
    const e = breachOf(g);
    const beatR = [0, 4, 8, 4][Math.floor(fx.now / 14) % 4]!;
    if (e && fx.seen(e.x * TILE + 8, e.y * TILE, 60)) L.add(e.x * TILE + 8, e.y * TILE + 14, 26 + tear * 28 + beatR, '#a850e8', 1.1 * spared(g, e.x * TILE + 8, e.y * TILE + 8, { color: '#a850e8', r: 40 }), 'floor');
  }
  const late = mood === 'evening' || mood === 'night';
  for (const t of tilesLit(g)) {
    n++;
    if (!t.s.late || late) L.add(t.x, t.y, flick(t.s, n), t.s.color, (t.s.late || t.s.fire ? 1 : 0.55) * spared(g, t.x, t.y, t.s), t.s.pool);
    // (The panes themselves, brightest of all.)
    if (t.s.late && late) L.add(t.x, t.y - 1, 6, '#ffd070', 1);
  }
  L.beat = Math.floor(fx.now / 22) & 1;
  L.banks(dark ? NONE : cache.lava);
}
