// Vaelkor, lord of the Shattered Veil: the four-phase final fight.
//
// He has 88 health in four phases of 22. In every phase he is protected by a
// ward that plain wand attacks cannot pass; either spell of that phase's
// pair breaks it for a few seconds ("an opening"):
//   1  thorn-ward + cold flame   Flame burns the thorns / Frost stills the flame
//   2  orbiting rubble           Telekinesis tears it away / Gale scatters it
//                                (rubble he throws can also be knocked back at him)
//   3  hidden among copies       Revelation shows the true body / Lightning
//                                overloads a pylon (or strikes the true body)
//   4  held by two hands         Echo: both hands struck in one strike, or his
//                                walls shut on the echo / Blink out of his
//                                closing walls (or Blink right onto him)
// One opening is worth at most 11 damage, so each phase takes two openings, and
// after each of them he makes two attacks before the ward can be broken again.
// Oswin and Vaelkor call out (banner text) at the start of each phase and
// again every few seconds while the ward is up; nobody says which spell to use.
// Every attack is telegraphed for at least 0.7 s. On defeat the script "veil_finale" runs.

import { struck } from '../fx/events';
import { PLAYER, TILE, VIEW_H, VIEW_W } from '../../core/config';
import { aim, go, registerBoss, ringShots, touch } from '../bossapi';
import { SCRIPTS } from '../data';
import { breakEcho, echoAt, mark, strikeBox } from '../echo';
import { FACE, type Game } from '../game';
import { inBox } from '../harm';
import { defineSprite } from '../sprites';
import type { Actor, Draw, Hit } from '../types';

export const VAELKOR = {
  hp: 88,
  phaseHp: 22,
  /** Most damage one hit can do, and most damage one opening allows. */
  hitCap: 4,
  openingCap: 11,
  /**
   * After an opening the ward cannot be broken again until he has finished this many attacks
   * (or `lockMax` seconds have passed, so nothing can keep it shut for good). Answering one of his
   * own attacks - rubble knocked back, a Blink out of the cage - works sooner, after `lock` seconds.
   */
  attacks: 2,
  lock: 1.5,
  lockMax: 12,
} as const;

/** The two spells that break the ward in each phase (index = phase - 1). */
export const VAELKOR_PAIRS: readonly (readonly [string, string])[] = [
  ['flame', 'frost'],
  ['telekinesis', 'gale'],
  ['lightning', 'revelation'],
  ['blink', 'echo'],
];

/**
 * What the two of them call out in each phase (banner text, about 40 letters): one line as the phase
 * begins, then the other two in turn. They react to what can be seen and never name a spell. The
 * third is also what is called while only an answer to his own attack works (his walls, in phase 4).
 */
export const BARKS: readonly (readonly [string, string, string])[] = [
  ['Oswin: It just bounces off him!', 'Vaelkor: Put the wand down.', 'Oswin: Are those thorns? Watch out!'],
  ["Oswin: The floor! He's got the floor!", 'Vaelkor: I will not lose another one.', 'Oswin: Rocks! Look up!'],
  ["Oswin: Oh no, there's more of him!", 'Vaelkor: Give me the wand.', 'Oswin: That one! That one smells right!'],
  ["Oswin: He's using both hands now!", 'Vaelkor: Stay down.', 'Oswin: Get out from in there!'],
];

/** Places he warps between, in tiles relative to his throne. */
const ANCHORS: readonly (readonly [number, number])[] = [[0, 0], [-5, 3], [5, 3], [0, 6], [-5, 8], [5, 8]];
/** How near the hero comes before they talk (px). */
const WORDS = 4.6 * TILE;
/** The two hands that hold his last ward, in tiles from his throne, and the flag they set when both are struck at once. */
const HANDS: readonly (readonly [string, number, number])[] = [['vk_hand_a', -3, 6], ['vk_hand_b', 3, 6]];
const HANDS_FLAG = 't.vk_hands';
const PYLONS: readonly (readonly [string, string, number, number])[] = [['vk_pylon_a', 't.vk_pa', -7, 5], ['vk_pylon_b', 't.vk_pb', 7, 5]];

const SPR = 'boss:vaelkor';
const mirror = (rows: string[]): string[] => rows.map((r) => r + [...r].reverse().join(''));
const BODY = [
  '......c..c',
  '......ckkc',
  '.....kcccc',
  '.....kssss',
  '.....kswcs',
  '.....kssss',
  '....kkdsss',
  '...kppkddd',
  '..kpppkppp',
  '.kpppdkppp',
  '.kppdpkppg',
  '.kppdpkppp',
  'kpppdpkppp',
  'kppdppkppp',
  'kppdppkppp',
  'kpddppkppp',
  'kpdpppkppp',
  'kpdpppkddd',
];
const HEM_A = ['.kdpppkppp', '.kdppkkppp', '..kdpk.kpp', '..kkk..kdd', '.......kkk', '..........'];
const HEM_B = ['kpdpppkppp', 'kdpppkkppp', '.kdpk..kpp', '.kkk...kdd', '.......kkk', '..........'];
const BLANK = '..........';
defineSprite(
  SPR,
  // Dark robes with a pale rim: his old mid-violet vanished into the citadel floor.
  { k: '#efe6ff', p: '#2e2248', d: '#171029', s: '#b9a6e0', c: '#7fe3ea', w: '#ffffff', g: '#ffd166' },
  mirror([...BODY, ...HEM_A]),
  mirror([...BODY.slice(0, 4), '.....kswws', ...BODY.slice(5), ...HEM_B]),
  // Kneeling: the same figure sunk low.
  mirror([BLANK, BLANK, BLANK, BLANK, BLANK, BLANK, ...BODY]),
);
defineSprite('shot:vdebris', { k: '#1f1a24', a: '#5b4a6e', b: '#9a86c0' }, ['..kkkk..', '.kabbak.', 'kabbaaak', 'kbbaaaak', 'kbaaaaak', 'kaaaaaak', '.kaaaak.', '..kkkk..'], ['..kkkk..', '.kaaaak.', 'kaaabbak', 'kaaabbbk', 'kaaaabak', 'kaaaaaak', '.kaaaak.', '..kkkk..']);

const n = (a: Actor, k: string): number => Number(a.d[k] ?? 0);
const mid = (a: Actor): { x: number; y: number } => ({ x: a.x + a.w / 2, y: a.y + a.h / 2 });
const pmid = (g: Game): { x: number; y: number } => ({ x: g.p.x + PLAYER.hitboxW / 2, y: g.p.y + PLAYER.hitboxH / 2 });

/** 1..4 */
export function vaelkorPhase(a: Actor): number {
  return Math.max(1, Math.min(4, n(a, 'ph') || 1));
}

export function vaelkorOpen(a: Actor, g: Game): boolean {
  return n(a, 'open') > g.time;
}

function bark(g: Game, text: string): void {
  g.banner = text;
  g.bannerT = 3.5;
}

function busy(a: Actor): boolean {
  return a.state === 'sleep' || a.state === 'shift' || a.state === 'warp_out';
}

function canOpen(a: Actor, g: Game): boolean {
  return !a.dead && !busy(a) && !vaelkorOpen(a, g) && g.time >= n(a, 'lock');
}

/** The same for turning his own attack against him, which need not wait for the ward to settle. */
function canCounter(a: Actor, g: Game): boolean {
  return !a.dead && !busy(a) && !vaelkorOpen(a, g) && g.time >= n(a, 'lockMin');
}

/** Hold the ward shut until he has made his attacks. */
function lockWard(a: Actor, g: Game): void {
  a.d.need = VAELKOR.attacks;
  a.d.lockMin = g.time + VAELKOR.lock;
  a.d.lock = g.time + VAELKOR.lockMax;
}

/** An attack has run its course: one step nearer to a ward that can be broken. */
function attackDone(a: Actor, g: Game): void {
  go(a, 'idle');
  a.d.need = n(a, 'need') - 1;
  if (n(a, 'need') > 0 || n(a, 'lock') <= g.time) return;
  a.d.lock = g.time;
  g.sfx.push('power');
  const c = mid(a);
  // (Not in phase 3: it would show which of the three figures is real.)
  if (vaelkorPhase(a) !== 3) for (let i = 0; i < 10; i++) g.pop(c.x, c.y, 'ring', '#ffe066');
}

function open(a: Actor, g: Game, seconds: number, word: string): void {
  a.d.open = g.time + seconds;
  a.d.took = 0;
  a.d.volley = 0;
  go(a, 'stagger');
  g.sfx.push('clang');
  g.shake = Math.max(g.shake, 0.2);
  bark(g, 'Oswin: Now! Now! Go!');
  const c = mid(a);
  g.pop(c.x, a.y - 14, 'text', '#ffe066', word);
  for (let i = 0; i < 10; i++) g.pop(c.x, c.y, 'spark', '#ffe066');
  for (const [, flag] of PYLONS) g.setFlag(flag, false);
  removeHands(g);
}

function closeOpening(a: Actor, g: Game): void {
  a.d.open = 0;
  lockWard(a, g);
  a.d.hintT = g.time + 5;
  a.frozen = 0;
  for (const [, flag] of PYLONS) g.setFlag(flag, false);
  go(a, 'warp_out');
}

/** They hang there while the ward can be broken, and only then. */
function hands(a: Actor, g: Game): void {
  if (!canOpen(a, g) || a.state === 'stagger') return;
  if (g.flag(HANDS_FLAG)) {
    open(a, g, 4.5, 'GUARD OPEN');
    return;
  }
  for (const [id, dx, dy] of HANDS) {
    if (g.actor(id)) continue;
    const h = g.spawn('bell', a.homeX - 1 + dx * TILE, a.homeY + dy * TILE, { set: HANDS_FLAG, look: 'hand' }, id);
    h.room = a.room;
    h.d.came = g.time;
    for (let i = 0; i < 8; i++) g.pop(h.x + 8, h.y + 2, 'ring', '#ffe9b0');
    g.sfx.push('emerge');
  }
}
function removeHands(g: Game): void {
  for (const [id] of HANDS) {
    const h = g.actor(id);
    if (!h || h.remove) continue;
    h.remove = true;
    for (let i = 0; i < 6; i++) g.pop(h.x + 8, h.y + 2, 'spark', '#ffe9b0');
  }
  g.setFlag(HANDS_FLAG, false);
}

function removePylons(g: Game): void {
  removeHands(g);
  for (const [id, flag] of PYLONS) {
    const p = g.actor(id);
    if (p) p.remove = true;
    g.setFlag(flag, false);
  }
}

function setPhase(a: Actor, g: Game, ph: number): void {
  a.d.ph = ph;
  a.d.open = 0;
  // The first ward can be broken at once; the later ones follow an opening like any other.
  a.d.lock = 0;
  if (ph > 1) lockWard(a, g);
  a.d.atk = 0;
  a.d.hintI = 0;
  // The shout about the walls in phase 4 must come before the first cage (3.6 s in).
  a.d.hintT = g.time + (ph === 4 ? 1.5 : 7);
  a.frozen = 0;
  bark(g, BARKS[ph - 1]![0]);
  removePylons(g);
  if (ph === 3) {
    for (const [id, flag, dx, dy] of PYLONS) g.spawn('conduit', a.homeX - 1 + dx * TILE, a.homeY + dy * TILE, { flag, timer: 5 }, id);
  }
}

/** Can the hero see him (the whole body, so the flash that warns of an attack is not missed)? */
export function vaelkorSeen(a: Actor, g: Game): boolean {
  return a.x >= g.cam.x && a.x + a.w <= g.cam.x + VIEW_W && a.y + a.h - 24 >= g.cam.y && a.y + a.h <= g.cam.y + VIEW_H;
}

function warp(a: Actor, g: Game): void {
  const cur = n(a, 'anchor');
  // He arrives where the hero can see him whenever one of his places is in view.
  const seen = ANCHORS.map((_, i) => i).filter((i) => {
    const x = a.homeX + ANCHORS[i]![0] * TILE;
    const y = a.homeY + ANCHORS[i]![1] * TILE;
    return i !== cur && x >= g.cam.x && x + a.w <= g.cam.x + VIEW_W && y + a.h - 24 >= g.cam.y && y + a.h <= g.cam.y + VIEW_H && Math.hypot(x - g.p.x, y - g.p.y) > 28;
  });
  let pick = cur;
  if (seen.length > 0) pick = seen[Math.floor(g.rand() * seen.length)]!;
  for (let i = 0; i < 8 && pick === cur; i++) pick = Math.floor(g.rand() * ANCHORS.length);
  if (pick === cur) pick = (cur + 1) % ANCHORS.length;
  a.d.anchor = pick;
  a.x = a.homeX + ANCHORS[pick]![0] * TILE;
  a.y = a.homeY + ANCHORS[pick]![1] * TILE;
  // Two false images stand on other anchors (only shown in phase 3).
  const d1 = (pick + 1 + Math.floor(g.rand() * 2)) % ANCHORS.length;
  const d2 = (pick + 3 + Math.floor(g.rand() * 2)) % ANCHORS.length;
  a.d.d1x = a.homeX + ANCHORS[d1]![0] * TILE;
  a.d.d1y = a.homeY + ANCHORS[d1]![1] * TILE;
  a.d.d2x = a.homeX + ANCHORS[d2]![0] * TILE;
  a.d.d2y = a.homeY + ANCHORS[d2]![1] * TILE;
  a.d.d1gone = 0;
  a.d.d2gone = 0;
}

/** Seconds a false image stays scattered after the hero strikes it. */
const COPY_GONE = 2.5;

/** A wand strike or a bolt that lands on a false image scatters it for a moment. Returns how many were hit. */
function hitCopies(a: Actor, g: Game, x: number, y: number, w: number, h: number): number {
  let hits = 0;
  for (const k of ['d1', 'd2']) {
    if (n(a, `${k}gone`) > g.time) continue;
    const cx = n(a, `${k}x`);
    const cy = n(a, `${k}y`);
    if (!(x < cx + a.w && x + w > cx && y < cy + a.h && y + h > cy)) continue;
    a.d[`${k}gone`] = g.time + COPY_GONE;
    for (let i = 0; i < 8; i++) g.pop(cx + a.w / 2, cy + a.h / 2, 'puff', i % 2 ? '#c77dff' : '#65b7bc');
    g.pop(cx + a.w / 2, cy - 14, 'text', '#c77dff', 'A COPY');
    g.sfx.push('deny');
    hits++;
  }
  return hits;
}

function pickAttack(a: Actor, g: Game, unseen = false): string {
  const i = n(a, 'atk');
  a.d.atk = i + 1;
  const tables: readonly (readonly string[])[] = [
    ['fan', 'erupt', 'ring'],
    ['volley', 'ring', 'volley', 'erupt'],
    ['fan', 'erupt', 'ring'],
    ['cage', 'cross', 'fan', 'cage', 'ring'],
  ];
  const t = tables[vaelkorPhase(a) - 1]!;
  let kind = t[i % t.length]!;
  // Out of the hero's sight he only uses attacks whose warning appears around the hero.
  if (unseen && kind !== 'erupt' && kind !== 'cage') kind = 'erupt';
  const p = pmid(g);
  if (kind === 'erupt') {
    // Three marked spots: under the player and two nearby.
    for (let k = 0; k < 3; k++) {
      const ang = g.rand() * Math.PI * 2;
      const r = k === 0 ? 0 : 22 + g.rand() * 14;
      a.d[`m${k}x`] = p.x + Math.cos(ang) * r;
      a.d[`m${k}y`] = p.y + Math.sin(ang) * r;
    }
  } else if (kind === 'cage') {
    // Round the one he goes for: him, or his echo.
    a.d.choosing = true;
    const m = mark(a, g);
    a.d.choosing = false;
    a.d.cgx = m.x;
    a.d.cgy = m.y;
    a.d.cgEcho = m.echo;
    // An echo stands there, and he does not fall for it: Oswin sees it too.
    if (!m.echo && a.d.wise === true && echoAt(g)) {
      bark(g, "Oswin: He's going for you! The real you!");
      a.d.hintT = g.time + 6;
    }
    a.d.cgHp = g.save.hp;
    a.d.cgBlink = false;
  }
  return kind;
}

const TELE: Record<string, number> = { fan: 0.7, ring: 0.8, erupt: 0.9, volley: 0.7, cross: 0.9, cage: 1.0 };
const CAGE_TIME = 1.6;
/** Half-hearts a cage wall costs. A cage bites once: staying inside to the end costs this much, not twice it. */
export const CAGE_DMG = 2;
const cageSize = (t: number): number => 40 - 32 * Math.max(0, Math.min(1, t / CAGE_TIME));

function fireFan(a: Actor, g: Game, kind: string, spread: number): void {
  const c = mid(a);
  const to = aim(a, g);
  const base = Math.atan2(to.y, to.x);
  for (const off of spread > 0 ? [-spread, 0, spread] : [0]) {
    g.shoot({ x: c.x, y: c.y, vx: Math.cos(base + off) * 70, vy: Math.sin(base + off) * 70, dmg: 1, kind, life: 3, reflect: true });
  }
  g.sfx.push('enemy_shot');
}

/** Light that runs along a line on the floor, from one end to the other. */
function thread(d: Draw, from: { x: number; y: number }, to: { x: number; y: number }, time: number, color: string, free: (x: number, y: number) => boolean): void {
  const l = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  for (let i = 8; i < l - 14; i += 5) {
    const x = Math.round(from.x + ((to.x - from.x) * i) / l);
    const y = Math.round(from.y + ((to.y - from.y) * i) / l);
    if (!free(x, y)) continue;
    const lit = (Math.round((i - 8) / 5) - Math.floor(time * 12)) % 6 === 0;
    d.rect(x - 1, y - 1, lit ? 5 : 4, lit ? 5 : 4, '#1f1a24');
    d.rect(x, y, lit ? 3 : 2, lit ? 3 : 2, lit ? '#ffffff' : color);
  }
}

/** A bright point with a dark edge, readable on any floor. */
function dot(d: Draw, x: number, y: number, color: string): void {
  d.rect(x - 2, y - 2, 4, 4, '#1f1a24');
  d.rect(x - 1, y - 1, 2, 2, color);
}

/** The light on the floor: from each hand to the ward it holds, and from him to the one his walls will rise round. (Not over the hero.) */
function lines(a: Actor, g: Game, d: Draw): void {
  const c = mid(a);
  const h = pmid(g);
  const free = (x: number, y: number): boolean => Math.abs(x - h.x) > 9 || Math.abs(y - h.y + 6) > 13;
  // From each hand to the ward it holds.
  for (const [id] of HANDS) {
    const h = g.actor(id);
    if (!h || a.state === 'warp_out' || a.state === 'warp_in') continue;
    const hum = g.time - n(h, 'came') < 0.4;
    thread(d, { x: h.x + 8, y: h.y + 4 }, { x: c.x, y: c.y }, g.time, hum ? '#ffffff' : '#ffe9b0', free);
  }
  // His walls will rise round this one.
  if (a.state === 'tele' && a.d.kind === 'cage') {
    // (It points at him first. Is it the echo they are for, it swings over to it.)
    const over = a.d.cgEcho === true ? Math.max(0, Math.min(1, (a.t - 0.25) / 0.2)) : 1;
    const to = { x: h.x + (n(a, 'cgx') - h.x) * over, y: h.y + (n(a, 'cgy') - h.y) * over };
    const k = Math.min(1, a.t / 0.2);
    const l = Math.hypot(to.x - c.x, to.y - c.y) || 1;
    for (let i = 12; i < l * k; i += 5) {
      const x = Math.round(c.x + ((to.x - c.x) * i) / l);
      const y = Math.round(c.y + 6 + ((to.y - c.y - 6) * i) / l);
      if (!free(x, y)) continue;
      d.rect(x - 2, y - 2, 5, 5, '#1f1a24');
      d.rect(x - 1, y - 1, 3, 3, (Math.round((i - 12) / 5) - Math.floor(a.t * 24)) % 4 === 0 ? '#ffffff' : '#a8f0f4');
    }
  }
}

registerBoss('vaelkor', {
  name: 'Vaelkor, Lord of the Veil',
  w: 14,
  h: 16,
  hp: VAELKOR.hp,
  /** Hidden among his copies, or mid-warp, he is not there to bump into. */
  body: (a, g) => a.state !== 'warp_out' && a.state !== 'warp_in' && !(vaelkorPhase(a) === 3 && !vaelkorOpen(a, g)),
  music: 'finalboss',
  /** The walls of phase 4 take the echo as long as one stands, and after such a cage the hero himself. All else he does goes by the common rule. */
  echo: (a) => (a.d.choosing !== true ? 'lure' : a.d.wise === true ? 'ignore' : 'always'),

  init(a) {
    a.d.ph = 1;
    a.d.anchor = 0;
    a.d.open = 0;
    a.d.lock = 0;
    a.d.cdB = 0;
  },

  update(a, g) {
    const ph = vaelkorPhase(a);
    const c = mid(a);
    a.frame = Math.floor(g.time * 3) % 2;
    a.d.tele = a.state === 'tele';

    // Did the player just Blink? (their Blink cooldown jumped up)
    const cdB = g.p.cd.blink ?? 0;
    if (cdB > n(a, 'cdB') + 0.5 && (a.state === 'cage' || (a.state === 'tele' && a.d.kind === 'cage'))) a.d.cgBlink = true;
    a.d.cdB = cdB;

    if (a.state === 'sleep') {
      // He has said his piece and gone back to his chair. He waits there until the hero has walked up to him, and they talk.
      if (g.flag('veil.throne_seen') && !g.flag('seen.veil_throne_2')) {
        a.t = 0;
        if (Math.hypot(g.p.x + 5 - c.x, g.p.y + 4 - c.y) < WORDS && !g.p.dead) g.run('veil_throne_2');
        return;
      }
      if (a.t > 1.2) {
        setPhase(a, g, 1);
        go(a, 'idle');
      }
      return;
    }
    if (a.state === 'shift') {
      // Between phases: untouchable, gathers himself, then warps.
      if (a.t > 1.6) go(a, 'warp_out');
      return;
    }

    // Phase-specific ways to break the ward that are not a direct spell hit.
    if (ph === 2 && !busy(a)) {
      for (const s of g.shots) {
        if (s.team !== 'player' || s.kind !== 'vdebris' || s.dead) continue;
        if (s.x < a.x - 6 || s.x > a.x + a.w + 6 || s.y < a.y - 6 || s.y > a.y + a.h + 6) continue;
        s.dead = true;
        if (canCounter(a, g)) open(a, g, 5, 'SHIELD BROKEN');
      }
    }
    if (ph === 3 && canOpen(a, g)) {
      if (PYLONS.some(([, flag]) => g.flag(flag))) open(a, g, 5, 'OVERLOADED');
      else if (g.revealT > 0) open(a, g, 5, 'REVEALED');
    }

    if (ph === 4) hands(a, g);

    const isOpen = vaelkorOpen(a, g);

    // Somebody calls out again while the ward holds.
    if (!isOpen && g.time > n(a, 'hintT') && (g.time >= n(a, 'lock') || ph === 4)) {
      a.d.hintT = g.time + 7;
      a.d.hintI = n(a, 'hintI') + 1;
      // (While the ward still settles only the answer to his cage works, so the walls are what he calls about.)
      bark(g, BARKS[ph - 1]![g.time < n(a, 'lock') ? 2 : 1 + (n(a, 'hintI') % 2)]!);
    }

    const hidden = ph === 3 && !isOpen;
    if (hidden && a.state !== 'warp_out' && a.state !== 'warp_in') {
      // The false images are only light, but they do break up when struck.
      const f = FACE[g.p.facing];
      const p = pmid(g);
      const swing = g.p.attackT > n(a, 'atkT');
      if (swing) {
        hitCopies(a, g, p.x + f.x * 12 - 9, p.y + f.y * 12 - 11, 18, 18);
        const e = echoAt(g);
        if (e) {
          const b = strikeBox(e, FACE[g.echo!.facing]);
          hitCopies(a, g, b.x, b.y, b.w, b.h);
        }
      }
      for (const s of g.shots) {
        if (s.team === 'player' && !s.dead && hitCopies(a, g, s.x - s.r, s.y - s.r, s.r * 2, s.r * 2) > 0) s.dead = true;
      }
    }
    a.d.atkT = g.p.attackT;
    if (!isOpen && !hidden && a.state !== 'warp_out' && a.state !== 'warp_in') {
      touch(g, a.x, a.y, a.w, a.h, 1);
      if (ph === 2) {
        for (let i = 0; i < 5; i++) {
          const ang = g.time * 2.2 + (i / 5) * Math.PI * 2;
          touch(g, c.x + Math.cos(ang) * 20 - 3, c.y + Math.sin(ang) * 20 - 3, 6, 6, 1);
        }
      }
    }

    switch (a.state) {
      case 'stagger':
        if (!isOpen) closeOpening(a, g);
        break;
      case 'warp_out':
        if (a.t > 0.4) {
          warp(a, g);
          go(a, 'warp_in');
        }
        break;
      case 'warp_in':
        if (a.t > 0.5) go(a, 'idle');
        break;
      case 'idle':
        if (a.frozen > 0) break;
        if (a.t > 1.5 - ph * 0.1) {
          if (n(a, 'atk') > 0 && n(a, 'atk') % 3 === 0 && !a.d.warped) {
            a.d.warped = true;
            go(a, 'warp_out');
          } else if (!vaelkorSeen(a, g) && !a.d.cameBack) {
            // Never wind up an attack out of sight: he comes to the hero first.
            a.d.cameBack = true;
            go(a, 'warp_out');
          } else {
            const unseen = !vaelkorSeen(a, g);
            a.d.cameBack = false;
            a.d.warped = false;
            a.d.kind = pickAttack(a, g, unseen);
            go(a, 'tele');
            g.sfx.push('power');
          }
        }
        break;
      case 'tele': {
        const kind = String(a.d.kind);
        if (a.t < (TELE[kind] ?? 0.7)) break;
        if (kind === 'fan') {
          fireFan(a, g, 'orb', 0.32);
          attackDone(a, g);
        } else if (kind === 'ring') {
          ringShots(g, c.x, c.y, 10, 52, { offset: g.rand() * Math.PI, life: 3, kind: ph === 2 ? 'vdebris' : 'orb', reflect: true });
          g.sfx.push('burst');
          attackDone(a, g);
        } else if (kind === 'erupt') {
          for (let k = 0; k < 3; k++) {
            const x = n(a, `m${k}x`);
            const y = n(a, `m${k}y`);
            touch(g, x - 9, y - 9, 18, 18, 2);
            for (let i = 0; i < 8; i++) g.pop(x, y, 'flame', i % 2 ? '#c77dff' : '#65b7bc');
          }
          g.sfx.push('slam');
          g.shake = Math.max(g.shake, 0.2);
          attackDone(a, g);
        } else if (kind === 'volley') {
          a.d.volley = 3;
          go(a, 'volley');
        } else if (kind === 'cross') {
          g.sfx.push('thunder');
          go(a, 'beam');
        } else if (kind === 'cage') {
          g.sfx.push('shut');
          a.d.cgIn = g.save.hp;
          go(a, 'cage');
        } else go(a, 'idle');
        break;
      }
      case 'volley':
        if (a.t > 0.4) {
          fireFan(a, g, 'vdebris', 0);
          a.d.volley = n(a, 'volley') - 1;
          a.t = 0;
          if (n(a, 'volley') <= 0) attackDone(a, g);
        }
        break;
      case 'beam': {
        const r = g.room ?? { x: c.x - 160, y: c.y - 160, w: 320, h: 320 };
        touch(g, r.x, c.y - 5, r.w, 10, 2);
        touch(g, c.x - 5, r.y, 10, r.h, 2);
        if (a.t > 0.35) attackDone(a, g);
        break;
      }
      case 'cage': {
        const s = cageSize(a.t);
        const x = n(a, 'cgx');
        const y = n(a, 'cgy');
        // One cage costs one heart at most: once they have bitten him they are spent for him, not for his echo.
        // (Meant for the echo they do not nibble at it: they break it when they meet, below.)
        const wall = (wx: number, wy: number, w: number, h: number): boolean => g.harm(CAGE_DMG, { x: wx + w / 2, y: wy + h / 2 }, (b) => (b.echo ? a.d.cgEcho !== true : g.save.hp >= n(a, 'cgIn')) && inBox(wx, wy, w, h)(b));
        wall(x - s, y - s, s * 2, 5);
        wall(x - s, y + s - 5, s * 2, 5);
        wall(x - s, y - s, 5, s * 2);
        wall(x + s - 5, y - s, 5, s * 2);
        if (a.t >= CAGE_TIME) {
          const p = pmid(g);
          const escaped = Math.abs(p.x - x) > 14 || Math.abs(p.y - y) > 14;
          g.shake = Math.max(g.shake, 0.25);
          g.sfx.push('slam');
          // The walls slam shut on nothing: the backlash breaks his shell.
          attackDone(a, g);
          const e = echoAt(g);
          if (a.d.cgEcho === true) {
            // Only light was in them. He won't fall for that twice running.
            a.d.wise = true;
            if (e && Math.abs(e.x - x) < 14 && Math.abs(e.y - y) < 14) {
              breakEcho(g);
              if (canCounter(a, g)) open(a, g, 5, 'BACKLASH');
              // (The first time, and the next: after that it is Oswin who calls.)
              if (a.d.tricked !== true) bark(g, 'Vaelkor: That was not you.');
              else if (a.d.twice !== true) {
                bark(g, "Oswin: He can't tell which one's you!");
                a.d.twice = true;
              }
              a.d.tricked = true;
            }
          } else a.d.wise = false;
          if (a.d.cgEcho !== true && escaped && a.d.cgBlink === true && g.save.hp >= n(a, 'cgHp') && canCounter(a, g)) open(a, g, 5, 'BACKLASH');
        }
        break;
      }
      default:
        go(a, 'idle');
    }
  },

  leave(a, g) {
    // Walking out ends the fight: he is whole again, back on his throne, when the hero returns.
    removePylons(g);
    a.hp = a.maxHp;
    a.x = a.homeX;
    a.y = a.homeY;
    a.frozen = a.stun = a.inv = 0;
    a.d = { ph: 1, anchor: 0, open: 0, lock: 0, cdB: 0 };
    go(a, 'sleep');
  },

  spell(a, g, spell) {
    const pair = VAELKOR_PAIRS[vaelkorPhase(a) - 1]!;
    if (!pair.includes(spell)) return;
    if (!canOpen(a, g)) {
      // The right spell, but too early: say so, or the player will think it is the wrong one.
      const fleeing = spell === 'blink' && a.d.kind === 'cage' && (a.state === 'tele' || a.state === 'cage');
      if (!a.dead && !busy(a) && !vaelkorOpen(a, g) && !fleeing && g.time >= n(a, 'soonT')) {
        a.d.soonT = g.time + 1;
        g.sfx.push('clang');
        g.pop(g.p.x + PLAYER.hitboxW / 2, g.p.y - 16, 'text', '#c77dff', 'TOO SOON');
        bark(g, 'Oswin: Too soon! Wait for it!');
      }
      return;
    }
    switch (spell) {
      case 'flame': open(a, g, 5, 'THORNS BURNED'); break;
      case 'frost':
        open(a, g, 4.5, 'FLAME FROZEN');
        a.frozen = 2.5;
        break;
      case 'telekinesis': open(a, g, 5, 'SHIELD PULLED OFF'); break;
      case 'gale': open(a, g, 5, 'SHIELD SCATTERED'); break;
      case 'lightning': open(a, g, 5, 'OVERLOADED'); break;
      case 'revelation': open(a, g, 5, 'REVEALED'); break;
      case 'blink': open(a, g, 4.5, 'GUARD OPEN'); break;
    }
  },

  hit(a, g, hit: Hit) {
    if (a.dead || a.state === 'sleep') return true;
    if (!vaelkorOpen(a, g) || a.state === 'shift') {
      if (hit.dmg > 0 && a.state !== 'shift') {
        g.sfx.push('clang');
        g.pop(a.x + a.w / 2, a.y, 'spark', '#9fd3e6');
      }
      return true;
    }
    if (a.inv > 0 || hit.dmg <= 0) return true;
    const ph = vaelkorPhase(a);
    const floor = VAELKOR.hp - ph * VAELKOR.phaseHp;
    const dmg = Math.min(VAELKOR.hitCap, hit.dmg, a.hp - floor);
    a.hp -= dmg;
    a.d.took = n(a, 'took') + dmg;
    a.inv = 0.25;
    a.flash = 0.15;
    struck(g, a, dmg, hit.kx, hit.ky);
    g.sfx.push('hit');
    g.pop(a.x + a.w / 2, a.y, 'spark', '#ffffff');
    if (a.hp <= floor) {
      if (ph >= 4) {
        removePylons(g);
        a.hp = 0;
        g.kill(a);
        // (The zone in this hall starts the same scene for whoever comes back later. In this very frame it would start it a second time.)
        g.temp.add('t.trig.throne_finale');
        if (SCRIPTS.veil_finale) g.run('veil_finale');
        return true;
      }
      // Next phase: he sheds a little light the hero can use to mend.
      const c = mid(a);
      g.spawn('drop', c.x - 4, c.y + 10, { item: 'heal:2' });
      g.shots = [];
      g.shake = Math.max(g.shake, 0.5);
      g.sfx.push('die');
      setPhase(a, g, ph + 1);
      go(a, 'shift');
    } else if (n(a, 'took') >= VAELKOR.openingCap) closeOpening(a, g);
    return true;
  },

  draw(a, g, d) {
    lines(a, g, d);
    const c = mid(a);
    const sx = c.x - 10;
    const sy = a.y + a.h - 24;
    const ph = vaelkorPhase(a);
    const isOpen = vaelkorOpen(a, g);
    const blink = Math.floor(g.time * 12) % 2 === 0;
    let alpha = 1;
    if (a.state === 'warp_out') alpha = Math.max(0, 1 - a.t / 0.4);
    else if (a.state === 'warp_in') alpha = Math.min(1, a.t / 0.5);
    else if (a.state === 'sleep' && !g.script.active && !g.flag('veil.throne_seen')) alpha = Math.min(1, 0.4 + a.t / 2); // (solid while he speaks)
    const hidden = ph === 3 && !isOpen && a.state !== 'shift';
    const tele = a.state === 'tele' || a.state === 'volley' || a.state === 'cage' || a.state === 'beam';
    if (hidden) {
      // The true body and two copies look exactly alike.
      const ghost = Math.min(alpha, 0.6 + 0.1 * Math.sin(g.time * 6));
      if (n(a, 'd1gone') <= g.time) d.sprite(SPR, a.frame, n(a, 'd1x') + a.w / 2 - 10, n(a, 'd1y') + a.h - 24, { alpha: ghost, flash: tele && blink });
      if (n(a, 'd2gone') <= g.time) d.sprite(SPR, a.frame, n(a, 'd2x') + a.w / 2 - 10, n(a, 'd2y') + a.h - 24, { alpha: ghost, flash: tele && blink });
      alpha = ghost;
    }
    d.sprite(SPR, isOpen ? 2 : a.frame, sx, sy + (isOpen ? -4 : 0), { alpha, flash: a.flash > 0 || (tele && blink) });
    if (a.frozen > 0) d.rect(a.x - 2, sy + 2, a.w + 4, 22, '#abdcd8', 0.45);

    // Wards (flicker while re-forming after an opening).
    const reform = g.time < n(a, 'lock');
    const ward = !isOpen && a.state !== 'shift' && a.state !== 'sleep' && alpha > 0.3 && (!reform || blink);
    if (ward && ph === 1) {
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2 + g.time * 0.6;
        const x = c.x + Math.cos(ang) * 14;
        const y = c.y - 4 + Math.sin(ang) * 15;
        d.rect(x - 1, y - 2, 3, 4, i % 2 ? '#37694a' : '#74538e');
        d.rect(x, y - 3, 1, 1, '#a7bd72');
      }
      const lick = Math.floor(g.time * 8) % 3;
      d.rect(c.x - 3, sy - 4 - lick, 2, 3 + lick, '#c77dff', 0.9);
      d.rect(c.x + 1, sy - 3 - ((lick + 1) % 3), 2, 3, '#65b7bc', 0.9);
    } else if (ward && ph === 2) {
      for (let i = 0; i < 5; i++) {
        const ang = g.time * 2.2 + (i / 5) * Math.PI * 2;
        d.sprite('shot:vdebris', i % 2, c.x + Math.cos(ang) * 20 - 4, c.y + Math.sin(ang) * 20 - 4);
      }
    } else if (ward && ph === 4) {
      // A shell of light in many small plates, that runs from the left and from the right and meets in front of him.
      for (let i = 0; i < 18; i++) {
        const ang = (i / 18) * Math.PI * 2;
        const lit = (Math.floor(g.time * 10) + Math.abs(9 - i)) % 5 === 0;
        const x = Math.round(c.x + Math.cos(ang) * 14);
        const y = Math.round(c.y - 4 + Math.sin(ang) * 16);
        d.rect(x - 2, y - 2, 4, 4, '#27407e');
        d.rect(x - 1, y - 1, 2, 2, lit ? '#ffffff' : '#ffe9b0');
      }
    }
    if (ph === 3 && a.state !== 'shift') {
      // Threads of power from the pylons to wherever he really stands.
      for (const [id, flag] of PYLONS) {
        const p = g.actor(id);
        if (!p) continue;
        const hot = g.flag(flag);
        for (let i = 1; i < 6; i++) {
          if (!hot && !hidden) break;
          const x = p.x + 8 + ((c.x - p.x - 8) * i) / 6;
          const y = p.y + 4 + ((c.y - p.y - 4) * i) / 6;
          if (hot) d.rect(x - 1, y - 1, 2, 2, '#fff59d', 0.9);
        }
      }
    }

    // Telegraphs.
    const kind = String(a.d.kind ?? '');
    if (a.state === 'tele' && (kind === 'fan' || kind === 'ring' || kind === 'volley')) {
      // Each kind of shot has its own sign, shown by the copies too, so it does not give him away.
      const k = Math.min(1, a.t / (TELE[kind] ?? 0.7));
      const at = [{ x: a.x, y: a.y }];
      if (hidden) for (const id of ['d1', 'd2']) if (n(a, `${id}gone`) <= g.time) at.push({ x: n(a, `${id}x`), y: n(a, `${id}y`) });
      const p = mark(a, g);
      for (const o of at) {
        const x = o.x + a.w / 2;
        const y = o.y + a.h / 2;
        const base = Math.atan2(p.y - y, p.x - x);
        if (kind === 'fan') {
          // Three rays towards whoever he goes for.
          for (const off of [-0.32, 0, 0.32]) for (let i = 0; i < 4; i++) dot(d, x + Math.cos(base + off) * (14 + i * 6 * k), y + Math.sin(base + off) * (14 + i * 6 * k), '#ffe066');
        } else if (kind === 'ring') {
          // A circle that draws in on him.
          for (let i = 0; i < 10; i++) dot(d, x + Math.cos((i / 10) * Math.PI * 2) * (26 - 14 * k), y + Math.sin((i / 10) * Math.PI * 2) * (26 - 14 * k), '#ffe066');
        } else {
          // Rubble gathered on that side.
          for (let i = 0; i < 3; i++) d.sprite('shot:vdebris', i % 2, x + Math.cos(base) * (18 + i * 5 * k) - 4, y + Math.sin(base) * (18 + i * 5 * k) - 4);
        }
      }
    }
    if (a.state === 'tele' && kind === 'erupt') {
      for (let k = 0; k < 3; k++) {
        const x = n(a, `m${k}x`);
        const y = n(a, `m${k}y`);
        d.rect(x - 9, y - 9, 18, 18, '#c77dff', blink ? 0.45 : 0.2);
        d.rect(x - 9, y - 9, 18, 1, '#e0c2ff');
        d.rect(x - 9, y + 8, 18, 1, '#e0c2ff');
        d.rect(x - 9, y - 8, 1, 16, '#e0c2ff');
        d.rect(x + 8, y - 8, 1, 16, '#e0c2ff');
      }
    }
    if ((a.state === 'tele' && kind === 'cross') || a.state === 'beam') {
      const r = g.room ?? { x: c.x - 160, y: c.y - 160, w: 320, h: 320 };
      const hot = a.state === 'beam';
      d.rect(r.x, c.y - (hot ? 5 : 1), r.w, hot ? 10 : 2, hot ? '#e0f7fa' : '#65b7bc', hot ? 0.9 : blink ? 0.7 : 0.3);
      d.rect(c.x - (hot ? 5 : 1), r.y, hot ? 10 : 2, r.h, hot ? '#e0f7fa' : '#65b7bc', hot ? 0.9 : blink ? 0.7 : 0.3);
    }
    // (Not before the line has settled on one of the two.)
    if ((a.state === 'tele' && kind === 'cage' && (a.d.cgEcho !== true || a.t > 0.45)) || a.state === 'cage') {
      const hot = a.state === 'cage';
      const s = hot ? cageSize(a.t) : 40;
      const x = n(a, 'cgx');
      const y = n(a, 'cgy');
      const col = hot ? '#c77dff' : '#65b7bc';
      const k = hot ? 0.9 : blink ? 0.6 : 0.25;
      d.rect(x - s, y - s, s * 2, 5, col, k);
      d.rect(x - s, y + s - 5, s * 2, 5, col, k);
      d.rect(x - s, y - s, 5, s * 2, col, k);
      d.rect(x + s - 5, y - s, 5, s * 2, col, k);
    }
  },
});
