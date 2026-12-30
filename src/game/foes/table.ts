// Runs a creature that has `moves` in its row:
//   life -> notice -> place -> move (warn, strike, open) -> answer
// State: a.state is idle | notice | windup | strike | rest | special. a.d.tele is
// true exactly in `windup`; a.d.mv is the move, a.d.pose the picture. The clocks
// of a state run on a.t, so that they stand still in ice.

import { TILE } from '../../core/config';
import { FACE, type Game } from '../game';
import { inDoorway, turnShield } from '../shield';
import type { Actor, EnemyDef, MoveDef } from '../types';
import { back, flee, foeSeen, heLooks, overEdge, special, specialStep } from './answers';
import { rides, seekSeat } from './bonds';
import { codeOf, type Piece } from './cast';
import { notices } from './life';
import { D, friends, go, mover, partOf, penOf, runner, say, stepOf, target } from './parts';
import { clearLine, landing, reach, touch, type Shape } from './shapes';
import { heroX, heroY, inPicture, LATE, LEAST_TELL, living, mayStart, midX, midY, SWIM_PAUSE, tellTime, TIERS, worldOf, type FoeWorld } from './turns';
import { thingShape } from './things';

/** The last moment of a warning in which the aim follows him no more. */
const FIXED = 0.12;

// ---------------------------------------------------------------- pictures
const indexes = new WeakMap<EnemyDef, Map<string, number>>();
function indexOf(def: EnemyDef): Map<string, number> {
  let m = indexes.get(def);
  if (!m) indexes.set(def, (m = new Map((def.poses ?? ['rest']).map((p, i) => [p, i]))));
  return m;
}
/** The frame of a picture by name, with the view of its facing (front_wind, back_wind ...) where the painter made one. */
export function frameOf(def: EnemyDef, pose: string, facing: Actor['facing'], form = ''): number {
  const m = indexOf(def);
  // ("=bald2": this very picture, whatever form it has and wherever it looks.)
  if (pose[0] === '=') return m.get(pose.slice(1)) ?? 0;
  const f = form ? (m.get(`${form}_${pose}`) ?? m.get(form)) : undefined;
  if (f !== undefined) return f;
  if (def.view === '3' && (facing === 'down' || facing === 'up')) {
    const v = facing === 'down' ? 'front' : 'back';
    // wind2 without a picture from in front is front_wind; a hook is the front_wind, its blow the front_attack; and so on.
    const plain = pose.replace(/\d+$/, '');
    const tells = def.moves?.some((o) => o.pose.split(',').includes(pose));
    const acts = def.moves?.some((o) => o.act?.split(',').includes(pose));
    const s = m.get(`${v}_${pose}`) ?? m.get(`${v}_${plain}`) ?? (tells ? m.get(`${v}_wind`) : acts ? m.get(`${v}_attack`) : undefined) ?? (pose === 'rest' || pose === 'walk' || tells || acts || !m.has(pose) ? m.get(v) : undefined);
    if (s !== undefined) return s;
  }
  return m.get(pose) ?? 0;
}
/** Is the picture drawn mirrored? (Side views are painted looking left.) */
export const mirrored = (a: Actor): boolean => (a.def?.poses ? a.def.view !== 'F' && a.def.view !== undefined && a.d.side === 1 : a.facing === 'left');

/** a.d.form: a changed body (`bare`): its pictures are bare, bare2 (walking) and bare_<pose>. */
function dress(a: Actor, g: Game, def: EnemyDef, moved: boolean): void {
  const beat = (list: string, fps: number): string => { const n = list.split(','); return n[Math.floor(a.t * fps) % n.length]!; };
  const m = moveOf(a);
  const form = String(a.d.form ?? '');
  let pose = codeOf(a).pose?.(a, g);
  if (pose === undefined) {
    if (a.d.mask === true || a.d.hid === true) pose = 'hidden';
    else if (a.d.asleep === true) pose = 'sleep';
    else if (a.flash > 0 && a.state !== 'windup' && !(a.state === 'special' && a.d.spPose)) pose = 'hurt';
    else if (a.stun > 0) pose = 'stunned';
    else if (a.state === 'windup' && m) pose = beat(m.pose, 6 + 8 * Math.min(1, a.t / Math.max(0.1, D(a, 'tell'))));
    else if (a.state === 'strike' && m) pose = beat(m.act ?? 'attack', 10);
    else if (a.state === 'rest') pose = String(a.d.after || m?.after || 'rest');
    else if (a.state === 'special') pose = String(a.d.spPose || (a.d.trips === true ? 'stunned' : moved ? 'walk' : 'rest'));
    else if (moved) pose = 'walk';
    else if (a.d.saw !== true && def.life?.play) pose = def.life.play[Math.floor((g.time + a.homeX * 0.07) / (def.life.beat ?? 0.7)) % def.life.play.length]!;
    else pose = 'rest';
  }
  a.d.pose = pose[0] === '=' ? pose.slice(1) : pose;
  // Two pictures a step; `walk2` where there is one.
  const step = Math.floor(D(a, 'gone') / 7) % 2 === 1;
  const has = (p: string): boolean => indexOf(def).has(p);
  if (pose === 'walk') {
    if (step) pose = has('walk2') && !form ? 'walk2' : 'rest';
    if (form && has(`${form}2`)) {
      a.frame = frameOf(def, step ? form : `${form}2`, a.facing);
      return;
    }
  }
  if (pose === 'stunned' && !has('stunned')) pose = has('dizzy') ? 'dizzy' : 'hurt';
  a.frame = frameOf(def, pose, a.facing, form);
}

// ------------------------------------------------------------------- moves
export const moveOf = (a: Actor): MoveDef | undefined => a.def?.moves?.find((m) => m.id === a.d.mv);

/** The way it can strike that is nearest to (ux, uy): along his row or column for a creature with a front, any of 32 for one without. */
function axis(a: Actor, ux: number, uy: number): [number, number] {
  const view = a.def!.view;
  // (A shield bearer strikes where its shield is.)
  if (a.def!.faceShield && view === '3') return [FACE[a.facing].x, FACE[a.facing].y];
  if (view === 'S' || (view === '3' && Math.abs(ux) >= Math.abs(uy))) return [ux < 0 ? -1 : 1, 0];
  if (view === '3') return [0, uy < 0 ? -1 : 1];
  const t = (Math.round((Math.atan2(uy, ux) * 16) / Math.PI) * Math.PI) / 16;
  return [Math.cos(t), Math.sin(t)];
}
/** Does its body run, or only something it throws? */
const runs = (m: MoveDef): boolean => m.part === 'dash' || (m.part === 'arc' && m.low === true);
/** Point the move at him. */
function point(a: Actor, g: Game, m: MoveDef): void {
  const to = target(a, g);
  const [ax, ay] = axis(a, to.ux, to.uy);
  const turned = ax !== a.d.ax || ay !== a.d.ay;
  a.d.ax = ax;
  a.d.ay = ay;
  turn(a, ax, ay);
  let x = to.x;
  let y = to.y;
  if (m.part === 'arc' && !m.low) {
    // It comes down on ground it can stand on, no farther than it can leap.
    const n = Math.min(to.dist, m.far ?? 40);
    const spot = landing(a, g, midX(a) + to.ux * n, midY(a) + to.uy * n, mover(a));
    [x, y] = [spot.x, spot.y];
  } else if (m.part === 'step') {
    const f = FACE[g.p.facing];
    const n = m.at === 'behind' ? Math.min(22, m.r ?? 12) : 0;
    const spot = landing(a, g, to.x - f.x * n, to.y - f.y * n, mover(a));
    [x, y] = [spot.x, spot.y];
  }
  a.d.tx = x;
  a.d.ty = y;
  if (turned || a.d.len === undefined || Math.floor(a.t * 8) !== a.d.lenAt) {
    a.d.lenAt = Math.floor(a.t * 8);
    const far = m.part === 'line' || m.part === 'row' ? (m.n ?? 5) * (m.step ?? 14) : (m.far ?? m.r ?? 60);
    a.d.len = reach(a, g, ax, ay, Math.max(8, far), runs(m) ? runner(a) : 'fly');
  }
}
export function turn(a: Actor, x: number, y: number): void {
  // (It turns its shield in its own time: see shield.ts.)
  if (a.def?.faceShield) return;
  if (Math.abs(x) > Math.abs(y)) a.facing = x < 0 ? 'left' : 'right';
  else if (y !== 0) a.facing = y < 0 ? 'up' : 'down';
  if (Math.abs(x) > 0.2) a.d.side = x < 0 ? -1 : 1;
}

/** Is it the moment for this move? */
export function fits(a: Actor, g: Game, m: MoveDef): boolean {
  const w = m.when ?? {};
  const to = target(a, g);
  if (g.time < D(a, `at_${m.id}`)) return false;
  // (He has come after it while it made room: good enough.)
  const far = w.far !== undefined && a.d.want === m.id ? w.far * 0.55 : w.far;
  if ((w.near !== undefined && to.dist > w.near) || (far !== undefined && to.dist < far)) return false;
  if (w.hp !== undefined && a.hp > a.maxHp * w.hp) return false;
  if ((w.is && !a.d[w.is]) || (w.not && a.d[w.not])) return false;
  if (w.swims !== undefined && w.swims !== g.p.swim) return false;
  if (w.still !== undefined && w.still === g.p.moving) return false;
  if ((w.looks && !heLooks(a, g)) || (w.away && heLooks(a, g))) return false;
  if (w.line !== undefined) {
    const dx = Math.abs(to.x - midX(a));
    const dy = Math.abs(to.y - midY(a));
    const row = dy <= w.line / 2 + 1;
    const col = dx <= w.line / 2 + 1;
    if (a.def!.view === 'S' ? !row : a.def!.view === '3' ? !row && !col : false) return false;
  }
  if (a.def!.faceShield && a.def!.view === '3' && to.ux * FACE[a.facing].x + to.uy * FACE[a.facing].y < 0.7) return false;
  if (w.alone && living(g) > 1) return false;
  if (w.friend !== undefined && friends(a, g, w.friend).length === 0) return false;
  if (codeOf(a).when?.[m.id]?.(a, g) === false) return false;
  // Nobody runs who would be stopped at the first step.
  if (runs(m)) {
    const [ax, ay] = axis(a, to.ux, to.uy);
    const need = Math.min(20, to.dist - a.w / 2);
    if (need > 4 && reach(a, g, ax, ay, need, runner(a)) < need - 4) return false;
  }
  return m.over === true || m.part === 'friend' || m.part === 'hold' || clearLine(g, midX(a), midY(a), to.x, to.y);
}
/** Begin a move at once, whatever the turn. (Also for tests, and for creatures that answer with a move.) */
export function begin(a: Actor, g: Game, id: string, w: FoeWorld = worldOf(g)): void {
  const m = a.def!.moves!.find((o) => o.id === id);
  if (!m) throw new Error(`${String(a.props.kind)} has no move "${id}"`);
  go(a, 'windup');
  a.d.rep = a.d.mv === id ? D(a, 'rep') + 1 : 1;
  Object.assign(a.d, { tried: false, want: '', sprung: false });
  if (D(a, 'rep') === 1 && a.d.mv) a.d.both = true;
  a.d.mv = id;
  a.d.tell = Math.max(LEAST_TELL, tellTime(a, m, w));
  a.d.lock = false;
  a.d.after = '';
  a.d.open = 0;
  a.d.len = undefined as unknown as number;
  delete a.d.len;
  a.d.tele = true;
  a.d.saw = true;
  w.last = g.time;
  if (m.part === 'link') a.d.mate = friends(a, g, m.far ?? 90)[0]?.id ?? '';
  point(a, g, m);
  say(a, g, 'tell');
}
/** A move that would fit if he stood farther off. */
const tooClose = (a: Actor, g: Game, list: readonly MoveDef[], dist: number): MoveDef | undefined =>
  list.find((o) => (o.when?.far ?? 0) > dist && (!o.when?.is || a.d[o.when.is]) && (!o.when?.not || !a.d[o.when.not]) && codeOf(a).when?.[o.id]?.(a, g) !== false);
/** Back from him, far enough for this move; for two seconds it means that one and no other. */
function makeRoom(a: Actor, g: Game, want: MoveDef): boolean {
  const to = target(a, g);
  if (!back(a, g, -to.ux, -to.uy, Math.min(56, want.when!.far! - to.dist + 26), 0.55)) return false;
  a.d.want = want.id;
  a.d.wantTill = g.time + 2.2;
  return true;
}
function choose(a: Actor, g: Game, w: FoeWorld): boolean {
  const all = a.def!.moves!;
  // Whoever was called by a guardian knows one thing only.
  const list = a.ent === null ? all.slice(0, 1) : all;
  let first: MoveDef | null = null;
  let other: MoveDef | null = null;
  for (const m of list) if (fits(a, g, m)) {
    if (!first) first = m;
    else other ??= m;
  }
  // He stands so close that nothing it knows fits: it makes itself room (at most every three seconds).
  if (!first && D(a, 'cool') < -0.35 && g.time > D(a, 'roomAt') && a.def!.speed > 0 && a.ent !== null) {
    const to = target(a, g);
    // (After a long wait only if none of its moves would do from here: otherwise it steps into line.)
    const here = D(a, 'cool') < -3 && list.some((o) => o.when?.line !== undefined && (o.when.near ?? 0) > to.dist && (o.when.far ?? 0) < to.dist);
    const want = to.dist < 24 && !here ? tooClose(a, g, list, to.dist) : undefined;
    if (want) {
      a.d.roomAt = g.time + 3;
      return makeRoom(a, g, want);
    }
  }
  if (!first) return false;
  // It asks for its turn; since when, the others can see.
  if (g.time - D(a, 'asked') > 0.5 || !a.d.asked) a.d.askedFrom = g.time;
  a.d.asked = g.time;
  if (!mayStart(a, g, w)) return false;
  // Two that fit: rather not the same again.
  let m = other && (first.id === a.d.mv ? g.rand() < 0.75 : g.rand() < 0.35) ? other : first;
  // Never the same three times running if it knows something else: it takes another, or makes room for another.
  // (Not even twice, when he has just beaten it back, or has seen only one thing of it so far.)
  if (m.id === a.d.mv && D(a, 'rep') >= (a.d.sprung === true || a.d.both !== true ? 1 : 2) && list.length > 1) {
    if (other) m = first.id === m.id ? other : first;
    else if (a.d.tried !== true && D(a, 'cool') > -6) {
      a.d.tried = true;
      const to = target(a, g);
      const want = tooClose(a, g, list.filter((o) => o.id !== m.id), to.dist);
      if (a.def!.speed > 0 && want && makeRoom(a, g, want)) return true;
      a.d.cool = 0.8;
      return false;
    } else if (a.d.want && g.time < D(a, 'wantTill')) return false;
  }
  begin(a, g, m.id, w);
  return true;
}
function endMove(a: Actor, g: Game, m: MoveDef): void {
  a.d.air = false;
  a.d.z = 0;
  if (m.again) a.d[`at_${m.id}`] = g.time + m.again;
  go(a, 'rest');
}

// ---------------------------------------------------------------- going about
/** One frame of its own steps, keeping 14 pixels from the others. True: something was in the way. */
function walk(a: Actor, g: Game, dt: number, vx: number, vy: number, speed: number): boolean {
  let px = vx;
  let py = vy;
  // (On its way round something, or after a long wait, it squeezes past them.)
  const push = D(a, 'roundT') > 0 || (a.state === 'idle' && D(a, 'cool') < -3) ? 0.2 : 0.8;
  for (const o of g.actors) {
    if (o === a || o.type !== 'enemy' || o.dead || o.off || o.room !== a.room || o.d.hid === true || a.d.on === o.id || o.d.on === a.id) continue;
    const dx = midX(a) - midX(o);
    const dy = midY(a) - midY(o);
    const near = 14 + (a.w + o.w - 24) / 2;
    const d = Math.hypot(dx, dy);
    if (d >= near) continue;
    // (On the very same spot: apart by the order of their homes.)
    px += d < 0.5 ? (a.homeX <= o.homeX ? -1 : 1) : (dx / d) * push;
    py += d < 0.5 ? 0 : (dy / d) * push;
  }
  const n = Math.hypot(px, py);
  if (n < 0.05 || speed <= 0) return false;
  if (n > 1) {
    px /= n;
    py /= n;
  }
  const s = speed * (D(a, 'hasteT') > 0 ? D(a, 'haste') : 1) * (D(a, 'swift') || 1) * dt;
  const x = a.x;
  const y = a.y;
  const r = g.move(a, px * s, py * s, mover(a), a);
  // (A shield in the doorway would leave him no way in: its bearer stops short of it.)
  if (a.def!.faceShield && inDoorway(a, g) && !inDoorway({ ...a, x, y }, g)) {
    [a.x, a.y] = [x, y];
    return true;
  }
  const went = Math.hypot(a.x - x, a.y - y);
  a.d.gone = D(a, 'gone') + went;
  // (It looks where it goes, not where it only pushes against something.)
  if (went > s * 0.4 && (vx !== 0 || vy !== 0)) turn(a, vx, vy);
  return r.hitX || r.hitY;
}
/** The next cell on the way to (x, y) round whatever stands between, or null. Asked only when it is stuck. */
function wayRound(a: Actor, g: Game, x: number, y: number): { x: number; y: number } | null {
  const r = g.room ?? { x: Math.max(0, Math.floor(midX(a) / TILE - 6) * TILE), y: Math.max(0, Math.floor(midY(a) / TILE - 6) * TILE), w: 12 * TILE, h: 12 * TILE };
  const x0 = Math.floor(r.x / TILE);
  const y0 = Math.floor(r.y / TILE);
  const w = Math.floor(r.w / TILE);
  const h = Math.floor(r.h / TILE);
  const cell = (px: number, py: number): number => Math.max(0, Math.min(h - 1, Math.floor(py / TILE) - y0)) * w + Math.max(0, Math.min(w - 1, Math.floor(px / TILE) - x0));
  const start = cell(midX(a), midY(a));
  const goal = cell(x, y);
  const m = mover(a);
  // (Others who stand about are in the way as well: whoever finds the near side taken comes round the other.)
  const taken = new Set<number>();
  for (const o of g.actors) if (o !== a && o.type === 'enemy' && !o.dead && !o.off && o.room === a.room && o.d.hid !== true && Math.hypot(midX(o) - midX(a), midY(o) - midY(a)) > 8) taken.add(cell(midX(o), midY(o)));
  // From the goal outwards, so that the first cell beside the creature is the next step.
  const from = new Int16Array(w * h).fill(-1);
  const queue = [start];
  from[start] = start;
  let best = start;
  let bestD = Infinity;
  for (let i = 0; i < queue.length; i++) {
    const c = queue[i]!;
    const cx = c % w;
    const cy = (c / w) | 0;
    const d = Math.abs(cx - (goal % w)) + Math.abs(cy - ((goal / w) | 0));
    if (d < bestD) {
      bestD = d;
      best = c;
    }
    if (d === 0) break;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h || from[ny * w + nx] !== -1 || (taken.has(ny * w + nx) && ny * w + nx !== goal)) continue;
      if (g.blocked((x0 + nx) * TILE + (TILE - a.w) / 2, (y0 + ny) * TILE + (TILE - a.h) / 2, a.w, a.h, m, a)) continue;
      from[ny * w + nx] = c;
      queue.push(ny * w + nx);
    }
  }
  if (best === start) return null;
  while (from[best] !== start) best = from[best]!;
  return { x: (x0 + (best % w)) * TILE + TILE / 2, y: (y0 + ((best / w) | 0)) * TILE + TILE / 2 };
}
/** Walks to a point, round what is in the way. */
export function walkTo(a: Actor, g: Game, dt: number, x: number, y: number, speed: number): void {
  const long = 3 * Math.max(1, 30 / Math.max(8, speed));
  let gx = x;
  let gy = y;
  a.d.roundT = D(a, 'roundT') - dt;
  if (D(a, 'roundT') > 0) {
    if (Math.hypot(D(a, 'rx') - midX(a), D(a, 'ry') - midY(a)) < 3) {
      const n = wayRound(a, g, x, y);
      if (n) Object.assign(a.d, { rx: n.x, ry: n.y, roundT: Math.max(D(a, 'roundT'), long * 0.5) });
      else a.d.roundT = 0;
    }
    [gx, gy] = [D(a, 'rx'), D(a, 'ry')];
    // (First into the middle of the gap, then through it: no corner catches it.)
    if (Math.abs(gx - midX(a)) > Math.abs(gy - midY(a))) {
      if (Math.abs(gy - midY(a)) > 1.5) gx = midX(a);
    } else if (Math.abs(gx - midX(a)) > 1.5) gy = midY(a);
  }
  const dx = gx - midX(a);
  const dy = gy - midY(a);
  const d = Math.hypot(dx, dy);
  if (d < 1.5) return;
  walk(a, g, dt, dx / d, dy / d, Math.min(speed, d / dt));
  // Less than 6 pixels in 1.5 s although it wants to: it looks for a way.
  a.d.wantT = D(a, 'wantT') + dt;
  if (D(a, 'wantT') > (speed < 12 ? 3 : 1.5)) {
    if (Math.hypot(a.x - D(a, 'wx0'), a.y - D(a, 'wy0')) < 6) {
      const n = wayRound(a, g, x, y);
      if (n) Object.assign(a.d, { rx: n.x, ry: n.y, roundT: long });
    }
    Object.assign(a.d, { wantT: 0, wx0: a.x, wy0: a.y });
  }
}
/** Here and there, never far from where it lives. */
export function stroll(a: Actor, g: Game, dt: number, speed: number, far = 40): void {
  if (g.time > D(a, 'next')) {
    a.d.next = g.time + 0.6 + g.rand() * 1.6;
    const t = g.rand() * Math.PI * 2;
    const still = g.rand() < 0.4;
    a.d.wx = still ? 0 : Math.cos(t);
    a.d.wy = still ? 0 : Math.sin(t);
    const hx = a.homeX - a.x;
    const hy = a.homeY - a.y;
    const d = Math.hypot(hx, hy);
    if (d > far) {
      a.d.wx = hx / d;
      a.d.wy = hy / d;
    }
  }
  if (walk(a, g, dt, D(a, 'wx'), D(a, 'wy'), speed)) {
    a.d.wx = -D(a, 'wx');
    a.d.wy = -D(a, 'wy');
  }
}
/**
 * They do not stand in each other: whoever waits or gets its breath back is pushed out of the others, to half of what
 * the two are wide and a little more. (Not while it warns or strikes: its mark would no longer be true.)
 */
function spread(a: Actor, g: Game, dt: number): void {
  if (a.ent === null || (a.state !== 'idle' && a.state !== 'rest' && a.state !== 'notice') || a.def!.speed <= 0 || a.d.on || a.d.met !== true || a.d.hid === true || a.d.air === true || a.d.beached === true) return;
  // (Who has waited long pushes through, and the others make way.)
  if (a.state === 'idle' && D(a, 'cool') < -3) return;
  let [px, py] = [0, 0];
  for (const o of g.actors) {
    if (o === a || o.type !== 'enemy' || o.dead || o.off || o.room !== a.room || o.d.hid === true || o.d.air === true || o.d.on === a.id) continue;
    const dx = midX(a) - midX(o);
    // (Seen from above at a slant: behind each other they need less room.)
    const dy = (midY(a) - midY(o)) * 1.4;
    const near = (a.w + o.w) / 2 + 6;
    const d = Math.hypot(dx, dy);
    if (d >= near) continue;
    const k = 1 - d / near;
    px += d < 0.5 ? (a.homeX < o.homeX || (a.homeX === o.homeX && a.homeY < o.homeY) ? -1 : 1) : (dx / d) * (0.35 + k);
    py += d < 0.5 ? 0 : (dy / d) * (0.35 + k);
  }
  const n = Math.hypot(px, py);
  if (n < 0.02) return;
  const v = 46 * Math.min(1, n) * dt;
  const [x, y] = [a.x, a.y];
  g.move(a, (px / n) * v, (py / n) * v, mover(a), a);
  if (a.def!.faceShield && inDoorway(a, g) && !inDoorway({ ...a, x, y }, g)) [a.x, a.y] = [x, y];
}
/** The way round him that is still free: where two would come at him from the same side, the one farther off goes on round. */
function sideOf(a: Actor, g: Game, to: { x: number; y: number; dist: number }, dist: number): { x: number; y: number } {
  const mine = Math.atan2(midY(a) - to.y, midX(a) - to.x);
  let turn = 0;
  let near = Infinity;
  for (const o of g.actors) {
    if (o === a || o.type !== 'enemy' || !o.def?.moves || o.dead || o.off || o.room !== a.room || o.d.met !== true || o.d.hid === true) continue;
    const d = Math.hypot(midX(o) - to.x, midY(o) - to.y);
    if (d > 60 || d > to.dist || (d === to.dist && o.id > a.id) || d >= near) continue;
    let off = mine - Math.atan2(midY(o) - to.y, midX(o) - to.x);
    off = Math.atan2(Math.sin(off), Math.cos(off));
    if (Math.abs(off) > 1.2) continue;
    near = d;
    turn = (off < 0 ? -1 : 1) * (1.3 - Math.abs(off));
  }
  if (turn === 0) return to;
  const x = to.x + Math.cos(mine + turn) * dist;
  const y = to.y + Math.sin(mine + turn) * dist;
  return g.blocked(x - a.w / 2, y - a.h / 2, a.w, a.h, mover(a), a) || !clearLine(g, x, y, to.x, to.y) ? to : { x, y };
}
/** A flyer over a wall or a hedge comes out of it first: there it could neither strike nor be struck. True: it is on its way. */
function comeDown(a: Actor, g: Game, dt: number, to: { x: number; y: number }): boolean {
  if (!a.def!.flying || a.d.air === true || !g.blocked(a.x, a.y, a.w, a.h, 'fly', a)) return false;
  const [cx, cy] = [Math.floor(midX(a) / TILE), Math.floor(midY(a) / TILE)];
  let best: { x: number; y: number } | null = null;
  let least = Infinity;
  for (let y = cy - 4; y <= cy + 4; y++) for (let x = cx - 4; x <= cx + 4; x++) {
    const [px, py] = [x * TILE + TILE / 2, y * TILE + TILE / 2];
    // (Near, and rather where nothing stands between them.)
    const far = Math.hypot(px - midX(a), py - midY(a)) + Math.hypot(px - to.x, py - to.y) * 0.3;
    if (far >= least || g.blocked(px - a.w / 2, py - a.h / 2, a.w, a.h, 'fly', a) || g.roomAt(px, py) !== g.roomAt(midX(a), midY(a))) continue;
    least = far;
    best = { x: px, y: py };
  }
  if (!best) return false;
  const d = Math.hypot(best.x - midX(a), best.y - midY(a)) || 1;
  const n = Math.min(d, Math.max(24, a.def!.speed) * dt);
  a.x += ((best.x - midX(a)) / d) * n;
  a.y += ((best.y - midY(a)) / d) * n;
  a.d.gone = D(a, 'gone') + n;
  return true;
}
/** Where it wants to be while it waits for its moment. */
function takePlace(a: Actor, g: Game, dt: number, w: FoeWorld): void {
  const def = a.def!;
  const p = def.place ?? { like: 'near' as const };
  const to = target(a, g);
  const v = def.speed;
  // He swims, and one of them has had its turn: back from him. (Not the one that has waited longest: it is next.)
  if (D(a, 'cool') > -3 && g.p.swim && (def.swims || def.flying) && g.time - w.last < SWIM_PAUSE && to.dist < 58) {
    walk(a, g, dt, -to.ux, -to.uy, v);
    return;
  }
  const dist = p.dist ?? (p.like === 'far' ? 60 : p.like === 'line' ? 44 : 20);
  // Whoever keeps away comes within reach all the same, for a while, every few seconds.
  // (So does whoever wants a line to him and is not given the room for it.)
  const wants = p.like === 'far' ? to.dist > 34 : p.like === 'line' && to.dist < dist - 10 && to.dist > 22;
  a.d.shy = wants ? D(a, 'shy') + dt : Math.max(0, D(a, 'shy') - dt * 2);
  const coming = D(a, 'shy') > 3.4 || a.d.coming === true;
  a.d.coming = coming && to.dist > 22 && D(a, 'shy') > 0.1;
  if (p.like === 'still') return;
  if (p.like === 'wander') return stroll(a, g, dt, v, 70);
  if (p.like === 'mirror') {
    const i = w.at * 2;
    g.move(a, w.steps[i]!, w.steps[i + 1]!, mover(a), a);
    if (w.steps[i] !== 0 || w.steps[i + 1] !== 0) {
      turn(a, w.steps[i]!, w.steps[i + 1]!);
      a.d.gone = D(a, 'gone') + Math.hypot(w.steps[i]!, w.steps[i + 1]!);
    }
    return;
  }
  if (p.like === 'line') {
    // (One that strikes only to the left and right, right above or below him: out to the side that is free.)
    if (def.view === 'S' && to.dist < 34 && Math.abs(midX(a) - to.x) < 16 && Math.abs(midY(a) - to.y) > 7) {
      const free = [midX(a) < to.x ? -1 : 1, midX(a) < to.x ? 1 : -1].map((s) => to.x + s * (a.w / 2 + 14)).find((x) => !g.blocked(x - a.w / 2, to.y - a.h / 2, a.w, a.h, mover(a), a));
      if (free !== undefined) return walkTo(a, g, dt, free, to.y, v);
    }
    // (No line for three seconds, or something between them: straight to him, round whatever it is.)
    if (coming || D(a, 'cool') < -3 || !clearLine(g, midX(a), midY(a), to.x, to.y)) return walkTo(a, g, dt, to.x, to.y, v);
    // Into his row (or column, whichever is nearer), at a little distance.
    const dx = midX(a) - to.x;
    const dy = midY(a) - to.y;
    const row = def.view === 'S' || Math.abs(dy) <= Math.abs(dx);
    const s = (n: number): number => (n < 0 ? -1 : 1);
    if (row ? Math.abs(dy) > 3 : Math.abs(dx) > 3) return walkTo(a, g, dt, row ? (Math.abs(dx) < 24 ? midX(a) + s(dx) * 12 : midX(a)) : to.x, row ? to.y : Math.abs(dy) < 24 ? midY(a) + s(dy) * 12 : midY(a), v);
    const d = row ? Math.abs(dx) : Math.abs(dy);
    if (Math.abs(d - dist) < 8) {
      // (In its place. Two of them do not stand in each other, though.)
      walk(a, g, dt, 0, 0, v * 0.6);
      return turn(a, -dx, -dy);
    }
    return walkTo(a, g, dt, row ? to.x + s(dx) * dist : midX(a), row ? midY(a) : to.y + s(dy) * dist, v * (d < dist ? 0.7 : 1));
  }
  if (p.like === 'far' && !coming && to.dist < dist - 10) {
    if (walk(a, g, dt, -to.ux, -to.uy, v * 0.9)) a.d.shy = 3.5;
    turn(a, to.ux, to.uy);
    return;
  }
  // (Something stands between them for a second: round it.)
  a.d.blindT = clearLine(g, midX(a), midY(a), to.x, to.y) ? 0 : D(a, 'blindT') + dt;
  if (D(a, 'blindT') > 1 || (D(a, 'cool') < -3 && to.dist > 22)) return walkTo(a, g, dt, to.x, to.y, v);
  const want = coming ? 24 : dist;
  if (to.dist > want + 6) {
    // (Who has waited long goes straight at him, and so does what a guardian calls.)
    const side = a.ent !== null && to.dist < want + 60 && D(a, 'cool') > -2 ? sideOf(a, g, to, want) : to;
    return walkTo(a, g, dt, side.x, side.y, v);
  }
  // There: round him, slowly, one way and then the other.
  if (g.time > D(a, 'next')) {
    a.d.next = g.time + 0.8 + g.rand() * 1.4;
    a.d.spin = g.rand() < 0.35 ? 0 : g.rand() < 0.5 ? 1 : -1;
  }
  const s = D(a, 'spin');
  if (s !== 0 && walk(a, g, dt, -to.uy * s, to.ux * s, v * 0.5)) a.d.spin = -s;
  turn(a, to.ux, to.uy);
}

// --------------------------------------------------------------------- frames
export function foeInit(a: Actor, g: Game): void {
  const def = a.def!;
  const called = a.ent === null;
  const start = called ? 'awake' : (def.life?.start ?? 'awake');
  // (From where it stands, not from g.rand(): what lives in one room must not change the luck of a fight in another.)
  const luck = ((Math.round(a.homeX) * 31 + Math.round(a.homeY) * 17) % 101) / 101;
  a.sprite = `en:${def.sprite ?? String(a.props.kind)}`;
  // Those a guardian calls are weak: the guardian is the fight.
  if (called) a.hp = a.maxHp = Math.min(a.maxHp, Math.max(5, Math.round(a.maxHp * 0.3)));
  a.d = {
    hid: start === 'under', under: start === 'under', mask: start === 'mask', asleep: start === 'asleep', show: start === 'under' && (def.poses ?? []).includes('hidden'),
    saw: called, tele: false, side: (Math.floor(a.homeX / TILE) + Math.floor(a.homeY / TILE)) % 2 === 0 ? -1 : 1, slow: 0.6 + luck * 0.8, cool: called ? 0.3 : 0.2, z: 0, pose: 'rest',
  };
  a.facing = a.d.side === 1 ? 'right' : 'left';
  a.frame = 0;
  codeOf(a).init?.(a, g);
  dress(a, g, def, false);
}

/** Stunned it does nothing, but it looks the part. */
export const dressDazed = (a: Actor, g: Game): void => dress(a, g, a.def!, false);

export function foeUpdate(a: Actor, g: Game, dt: number): void {
  const def = a.def!;
  const w = worldOf(g);
  const code = codeOf(a);
  const x = a.x;
  const y = a.y;
  code.always?.(a, g, dt);
  if (a.dead || a.remove) return;
  if (def.faceShield && (a.state === 'idle' || a.state === 'notice' || a.state === 'special') && (a.d.saw === true || a.d.met === true)) {
    const to = target(a, g);
    turnShield(a, { x: to.ux, y: to.uy }, dt);
  }
  seekSeat(a, g);
  const up = rides(a, g);
  if (D(a, 'hasteT') > 0) a.d.hasteT = D(a, 'hasteT') - dt;
  if (a.state === 'windup') warn(a, g, dt, w);
  else if (a.state === 'strike') {
    const m = moveOf(a)!;
    if (stepOf(a, m)(a, g, m, dt) && a.state === 'strike' && !a.dead) endMove(a, g, m);
  } else if (a.state === 'rest') {
    const m = moveOf(a);
    const open = (D(a, 'open') || Math.max(m?.open ?? 0.6, 0)) * (a.d.brave === true ? 1.3 : 1);
    if (a.t >= open) {
      a.d.teeter = false;
      a.d.cool = (TIERS[def.tier ?? 0]!.cool * (0.7 + g.rand() * 0.6)) / (D(a, 'hasteT') > 0 ? D(a, 'haste') : 1);
      go(a, 'idle');
    }
  } else if (a.state === 'special') {
    if (specialStep(a, g, dt, (vx, vy, s) => walk(a, g, dt, vx, vy, s)) && a.state === 'special') {
      a.d.trips = false;
      a.d.spPose = '';
      go(a, 'idle');
      a.d.cool = a.d.sp === 'away' ? Math.min(D(a, 'cool'), 0.05) : 0.4;
    }
  } else if (a.state === 'notice') {
    if (a.t > 0.3) go(a, 'idle');
  } else if (!notices(a, g, w, dt)) {
    if (!up && a.d.hid !== true && a.d.mask !== true && a.d.asleep !== true && code.life?.(a, g, dt) !== true && def.life?.walk !== false) stroll(a, g, dt, def.speed * 0.4);
  } else if (a.d.met !== true) {
    a.d.met = true;
    const to = target(a, g);
    turn(a, to.ux, to.uy);
    go(a, 'notice');
  } else {
    a.d.cool = D(a, 'cool') - dt;
    const to = target(a, g);
    if (comeDown(a, g, dt, to)) a.d.lost = 0;
    else if (!foeSeen(a, g, to.dist) && !(D(a, 'cool') <= 0 && choose(a, g, w)) && !up && code.idle?.(a, g, dt) !== true) takePlace(a, g, dt, w);
    // He is long gone: back to what it was doing.
    a.d.lost = to.dist > (def.sight ?? 80) * 1.7 || g.p.hidden ? D(a, 'lost') + dt : 0;
    if (D(a, 'lost') > 3 && a.state === 'idle') Object.assign(a.d, { lost: 0, met: false, saw: false, nearT: 0 });
  }
  if (a.dead || a.remove) return;
  spread(a, g, dt);
  keepIn(a, g);
  a.d.tele = a.state === 'windup';
  dress(a, g, def, Math.hypot(a.x - x, a.y - y) > 0.05);
  // Thorns and fire hurt whoever walks into them.
  if (def.thorns && a.d.hid !== true && a.d.air !== true && a.d.form !== 'bare' && (a.state === 'idle' || a.state === 'windup')) g.harm(1, { x: midX(a), y: midY(a) }, touch(a));
}
function warn(a: Actor, g: Game, dt: number, w: FoeWorld): void {
  const m = moveOf(a) ?? a.def!.moves![0]!;
  a.d.mv = m.id;
  if (!a.d.tell) a.d.tell = tellTime(a, m, w);
  const left = D(a, 'tell') - a.t;
  if ((left > FIXED && a.d.lock !== true) || a.d.ax === undefined) point(a, g, m);
  if (m.back && a.t < 0.4) g.move(a, -D(a, 'ax') * (m.back / 0.4) * dt, -D(a, 'ay') * (m.back / 0.4) * dt, mover(a), a);
  if (m.chase) walkTo(a, g, dt, heroX(g), heroY(g), m.chase);
  codeOf(a).tell?.[m.id]?.(a, g, m, dt);
  if (a.state !== 'windup' || left > 0) return;
  go(a, 'strike');
  a.d.after = '';
  stepNow(a, g, m, dt);
}
/** The blow falls in the frame in which the mark is full. */
function stepNow(a: Actor, g: Game, m: MoveDef, dt: number): void {
  if (stepOf(a, m)(a, g, m, dt) && a.state === 'strike' && !a.dead) endMove(a, g, m);
}
/** In a dungeon it stays inside the ring of walls, also where a door stands open. (On the overworld Game.keepOnScreen does it.) */
export function keepIn(a: Actor, g: Game): void {
  if (g.screens || g.rooms.length === 0) return;
  const r = g.room;
  if (!r || r.id !== a.room) return;
  const p = penOf(a, g);
  if (p) {
    a.x = Math.max(p.x0, Math.min(p.x1 - a.w, a.x));
    a.y = Math.max(p.y0, Math.min(p.y1 - a.h, a.y));
    return;
  }
  a.x = Math.max(r.x + TILE, Math.min(r.x + r.w - TILE - a.w, a.x));
  a.y = Math.max(r.y + TILE, Math.min(r.y + r.h - TILE - a.h, a.y));
}

// ------------------------------------------------------------- for the picture
/** The picture of a creature that has a painter but still acts by its old `ai` (the three of the first fight). */
export function dressPlain(a: Actor, g: Game): void {
  if (a.facing === 'left' || a.facing === 'right') a.d.side = a.facing === 'left' ? -1 : 1;
  const beat = Math.floor(g.time * 5) % 2 === 1;
  const pose = a.stun > 0 ? 'stunned' : a.flash > 0 && a.state !== 'windup' ? 'hurt' : a.state === 'windup' ? 'wind' : a.state === 'lunge' ? 'attack' : beat ? 'walk' : 'rest';
  a.frame = frameOf(a.def!, pose === 'stunned' && !a.def!.poses!.includes('stunned') ? 'hurt' : pose, a.facing);
}
/** The further pictures of a creature made of several. */
export function piecesOf(a: Actor, g: Game): (Piece & { frame: number })[] {
  return (codeOf(a).pieces?.(a, g) ?? []).map((p) => ({ ...p, frame: indexOf(a.def!).get(p.q) ?? 0 }));
}
export interface Mark { shape: Shape; /** 0 to 1: how much of the warning is over. */ k: number; /** It will not hurt there: something is laid, or it only slows. */ mild?: boolean }
/** The marks on the floor that belong to this actor right now. (Pure; the renderer draws them.) */
export function marksOf(a: Actor, g: Game): Mark[] {
  if (a.type === 'foething') {
    const s = thingShape(a);
    return s && a.d.mine !== true ? [{ shape: s, mild: Number(a.d.dmg ?? 1) === 0, k: a.state === 'lie' ? 1 - Math.min(1, D(a, 'fuse') / (D(a, 'burns') || 1)) : Math.min(1, a.t / D(a, 'air')) }] : [];
  }
  if (!a.def?.moves || a.dead || a.off) return [];
  const m = moveOf(a);
  if (!m || m.mark === false) return [];
  const warns = a.state === 'windup';
  // (Gone and not yet back: the place where it will come out stays marked.)
  const under = a.state === 'strike' && m.part === 'step' && a.d.st === 1;
  if (!warns && !under) return [];
  const k = under ? 1 : Math.min(1, a.t / Math.max(0.05, D(a, 'tell')));
  return ((codeOf(a).shapes?.[m.id] ?? partOf(a, m).shapes)?.(a, g, m) ?? []).map((shape) => ({ shape, k, mild: m.dmg === 0 }));
}
/** What burns, blows or runs over the floor at this moment, to be drawn in its own light. */
export function deedsOf(a: Actor, g: Game): Shape[] {
  if (!a.def?.moves || a.state !== 'strike' || a.dead) return [];
  const m = moveOf(a);
  return m ? ((codeOf(a).now?.[m.id] ?? partOf(a, m).now)?.(a, g, m) ?? []) : [];
}
export { flee, inPicture, LATE, overEdge, special };
