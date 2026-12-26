// How the spell-language sprites move. Pure data, safe to import anywhere.
//
// Every sprite a spell works on has an `idle` list of frames (played at `fps`,
// with long rests written out as repeats, so that a twitch stays a twitch), and
// where it applies: `hit` (played once when the RIGHT spell lands, before the
// thing is gone or open), `on` (loop while it works), `warn` (loop for the last
// two seconds of a timer) and `leaves` (a floor sprite that stays behind).

export interface SpellAnim {
  idle: readonly number[];
  fps: number;
  hit?: readonly number[];
  hitFps?: number;
  on?: readonly number[];
  onFps?: number;
  warn?: readonly number[];
  warnFps?: number;
  leaves?: string;
}

const rest = (n: number, f = 0): number[] => new Array<number>(n).fill(f);

export const SPELL_ANIM: Readonly<Record<string, SpellAnim>> = {
  // ---- Flame
  'obstacle:roots': { idle: [0, 1, 2, 3], fps: 4, hit: [4, 5, 6, 7], hitFps: 7, leaves: 'mark:ash' },
  'obstacle:web': { idle: [0, 1], fps: 1.5, hit: [2, 3], hitFps: 7 },
  'obstacle:ice': { idle: [0, 0, 1, 0, 1], fps: 3, hit: [2, 3, 4], hitFps: 5 },
  torch: { idle: [0, 3, 4, 5], fps: 4, on: [1, 2], onFps: 6, warn: [6, 1], warnFps: 6 },
  // ---- Frost
  'obstacle:steam': { idle: [0, 1, 2, 3], fps: 7, hit: [4, 5], hitFps: 5 },
  'mech:jet': { idle: [1, 2, 5, 6], fps: 8, on: [3], onFps: 1, warn: [4, 3], warnFps: 6 },
  'mech:blade': { idle: [1, 2, 5, 6], fps: 12, on: [3], onFps: 1, warn: [4, 3], warnFps: 6 },
  'mech:saw': { idle: [1, 2, 5, 6], fps: 12, on: [3], onFps: 1, warn: [4, 3], warnFps: 6 },
  saw: { idle: [1, 2, 5, 6], fps: 16, on: [3], onFps: 1, warn: [4, 3], warnFps: 6 },
  'mech:crusher': { idle: [1, 2, 5, 6], fps: 6, on: [3], onFps: 1, warn: [4, 3], warnFps: 6 },
  ice_sheet: { idle: [2], fps: 1, hit: [0, 1, 2], hitFps: 10, warn: [3, 4], warnFps: 5 },
  // ---- Telekinesis
  block_heavy: { idle: [0, 1, 2, 3], fps: 3, on: [4, 5], onFps: 8, hit: [6, 7], hitFps: 10 },
  'obstacle:rubble': { idle: [0, 1, 2, 3], fps: 3, hit: [4, 5, 6], hitFps: 6 },
  // ---- Gale
  'obstacle:fog': { idle: [0, 1, 2, 3], fps: 4, hit: [4, 5, 6], hitFps: 9 },
  turbine: { idle: [0, 0, 3, 3, 0, 0, 4, 4], fps: 4, on: [1, 2], onFps: 10, warn: [0, 0, 1, 2], warnFps: 7 },
  'raft:sail': { idle: [0, 1, 2, 1], fps: 3, on: [3, 4], onFps: 8 },
  // ---- Lightning
  conduit: { idle: [...rest(9), 3, 4, 3, 0, 0, 4, ...rest(5)], fps: 10, on: [1, 2], onFps: 10, warn: [5, 1], warnFps: 7 },
  wire: { idle: [0], fps: 1, on: [1, 2, 3, 4], onFps: 12, warn: [5, 1, 5, 3], warnFps: 6 },
  chain: { idle: [0, 1, 2, 3], fps: 12, on: [4], onFps: 1, warn: [5, 4], warnFps: 6 },
  generator: { idle: [...rest(10), 1, 0, 1, ...rest(4)], fps: 10, on: [2, 3], onFps: 10, warn: [0, 2], warnFps: 6 },
  'obstacle:barrier:lightning': { idle: [...rest(8), 1, 2, 1, 0, 0, 2, ...rest(4)], fps: 10, hit: [4, 5, 6], hitFps: 7 },
  // ---- Revelation
  'obstacle:barrier:revelation': { idle: [...rest(16), 1, 2, 2, 1, ...rest(4)], fps: 8, hit: [1, 2, 3], hitFps: 6 },
  'hidden:bridge': { idle: [...rest(20), 1, 2, 2, 1], fps: 8, on: [4, 5], onFps: 5, warn: [1, 4], warnFps: 7 },
  'hidden:bridge_v': { idle: [...rest(20), 1, 2, 2, 1], fps: 8, on: [4, 5], onFps: 5, warn: [1, 4], warnFps: 7 },
  'hidden:spot': { idle: [...rest(20), 1, 2, 2, 1], fps: 8 },
  // ---- Blink: the near mark runs `idle`, the far mark runs `on`, so one answers the other
  'blink:mark': { idle: [1, 2, 3, 1, 0, 0, 0, 0], fps: 6, on: [0, 0, 0, 0, 1, 2, 3, 1], onFps: 6 },
  'obstacle:barrier:blink': { idle: [0, 1, 2, 3], fps: 4, hit: [4, 5, 6], hitFps: 9 },
  // ---- Echo: struck (`on`, counted from the blow), humming along (`warn`)
  bell: { idle: [...rest(22), 6, 6, ...rest(8)], fps: 8, on: [1, 0, 2, 0], onFps: 9, warn: [3, 4], warnFps: 8 },
  hand: { idle: [0, 1], fps: 1.5, on: [2, 3, 3, 3], onFps: 5 },
  line: { idle: [0], fps: 1, on: [1, 2, 3, 4], onFps: 12, warn: [5, 1, 5, 3], warnFps: 6 },
  // ---- Ground that belongs to one of two worlds
  'rift:wall': { idle: [0, 1, 2, 1], fps: 5, on: [3], onFps: 1, warn: [3, 0], warnFps: 6 },
  'rift:ghost_wall': { idle: [0, 1, 2, 1], fps: 5 },
  'rift:ghost_floor': { idle: [0, 1, 2, 1], fps: 5 },
  'rift:door_ghost': { idle: [0, 1, 2, 1], fps: 5 },
  'obstacle:barrier:rift': { idle: [0, 1, 2, 1], fps: 5, hit: [3, 4], hitFps: 8 },
};

/** The frame of a loop at `time` seconds. `seed` (say x + y in tiles) keeps neighbours out of step. */
export function spellFrame(id: string, time: number, loop: 'idle' | 'on' | 'warn' = 'idle', seed = 0): number {
  const a = SPELL_ANIM[/^(wire|chain|line):/.test(id) ? id.slice(0, id.indexOf(':')) : id];
  if (!a) return 0;
  const list = a[loop] ?? a.idle;
  const fps = (loop === 'on' ? a.onFps : loop === 'warn' ? a.warnFps : a.fps) ?? a.fps;
  const n = Math.floor(time * fps) + Math.floor(seed * 5);
  return list[((n % list.length) + list.length) % list.length]!;
}

/** The frame of the one-shot `hit` animation `t` seconds after the spell landed, or -1 once it is over. */
export function spellHitFrame(id: string, t: number): number {
  const a = SPELL_ANIM[id];
  if (!a?.hit) return -1;
  return a.hit[Math.floor(t * (a.hitFps ?? 8))] ?? -1;
}
