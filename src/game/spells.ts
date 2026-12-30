// The eight spells. Each works on enemies AND on the puzzle actors that
// declare a reaction (see Behavior.spell in behaviors.ts), so a spell is
// never tied to the dungeon it came from. No mana: only cooldowns.

import { PLAYER, TILE } from '../core/config';
import { TERRAIN } from '../core/mapFormat';
import { SPELLS } from './data';
import { blowRaft, castEcho, ECHO_POSE, keepBetween } from './echo';
import { FACE, type Game } from './game';
import { untouched } from './foes/answers';
import { noise } from './foes/life';
import { canKick, fetched } from './foes/things';
import { slideBlock } from './player';
import { shielded } from './shield';
import type { Actor, Hit } from './types';

const center = (g: Game): { x: number; y: number } => ({ x: g.p.x + PLAYER.hitboxW / 2, y: g.p.y + PLAYER.hitboxH / 2 });

function power(g: Game, id: string): number {
  return (SPELLS[id]?.damage ?? 1) * (1 + g.relics * 0.1);
}

/** First actor (matching a filter) along the facing line, within range. */
function lineTarget(g: Game, range: number, want: (a: Actor) => boolean): { actor: Actor | null; x: number; y: number } {
  const c = center(g);
  const f = FACE[g.p.facing];
  let x = c.x;
  let y = c.y;
  for (let d = 8; d <= range; d += 4) {
    x = c.x + f.x * d;
    y = c.y + f.y * d;
    if (g.terrainAtPx(x, y) === TERRAIN.solid) return { actor: null, x, y };
    for (const a of g.actors) {
      if (a.off || a.dead || a.remove || x < a.x - 2 || x >= a.x + a.w + 2 || y < a.y - 2 || y >= a.y + a.h + 2 || untouched(a, g)) continue;
      if (want(a.twin ?? a)) return { actor: a, x, y };
      if (a.solid) return { actor: null, x, y };
    }
  }
  return { actor: null, x, y };
}

/**
 * Which way a shot thrown back by the wind flies: the way he faces; but where a crystal that is not lit stands near that line,
 * in the open, straight for it. (He caught the shot in the right lane: the last few pixels are not his to aim.)
 */
function homeward(g: Game, x: number, y: number, f: { x: number; y: number }): { x: number; y: number } {
  let best = { x: f.x, y: f.y };
  let near = LANE;
  for (const a of g.actors) {
    if (a.type !== 'switch' || a.off || a.remove || a.frame === 1) continue;
    const dx = a.x + a.w / 2 - x;
    const dy = a.y + a.h / 2 - y;
    const along = dx * f.x + dy * f.y;
    const aside = Math.abs(dx * f.y) + Math.abs(dy * f.x);
    if (along < TILE || along > 150 || aside >= near) continue;
    const far = Math.hypot(dx, dy);
    let clear = true;
    for (let d = 4; d < far - 10 && clear; d += 4) clear = g.terrainAtPx(x + (dx / far) * d, y + (dy / far) * d) !== TERRAIN.solid;
    if (!clear) continue;
    near = aside;
    best = { x: dx / far, y: dy / far };
  }
  return best;
}
/** How far to the side of his aim a crystal may stand, in pixels. */
const LANE = 26;

export function castSpell(g: Game, id: string): void {
  const def = SPELLS[id];
  const p = g.p;
  if (!def) return;
  const c = center(g);
  const f = FACE[p.facing];
  const hit = (dmg: number, k = 60): Hit => ({ dmg, kx: f.x * k, ky: f.y * k, spell: id, kind: 'spell' });
  let ok = true;
  // For the effects: how far it reached, or what it touched, and the jumps after that.
  let far = { x: c.x + f.x * def.range, y: c.y + f.y * def.range };
  const path: number[] = [];

  switch (id) {
    case 'flame': {
      // A short cone of fire in front of the caster.
      for (let i = 1; i <= 3; i++) {
        const x = c.x + f.x * i * 13;
        const y = c.y + f.y * i * 13;
        if (i === 1) far = c;
        if (g.terrainAtPx(x, y) === TERRAIN.solid) break;
        far = { x, y };
        g.strike(x - 9, y - 9, 18, 18, hit(power(g, id)));
        for (let n = 0; n < 4; n++) g.pop(x, y, '~flame', n % 2 ? '#f1a64e' : '#e4572e');
        // Fire melts temporary ice underfoot too.
        const tx = Math.floor(x / TILE);
        const ty = Math.floor(y / TILE);
        g.ice.delete(ty * g.map.width + tx);
      }
      break;
    }
    case 'frost':
      g.shoot({ x: c.x + f.x * 8, y: c.y + f.y * 8, vx: f.x * 120, vy: f.y * 120, team: 'player', dmg: power(g, id), kind: 'frost', life: def.range / 120, spell: 'frost', r: 4 });
      break;
    case 'telekinesis': {
      const t = lineTarget(g, def.range, (a) => a.type === 'block' || a.team === 'enemy' || a.type === 'pickup' || a.type === 'drop' || canKick(a) || (a.type === 'obstacle' && a.props.weak === 'telekinesis'));
      const a = t.actor;
      far = a ? { x: a.x + a.w / 2, y: a.y + a.h / 2 } : t;
      if (!a) {
        ok = false;
        break;
      }
      const dist = Math.abs(a.x + a.w / 2 - c.x) + Math.abs(a.y + a.h / 2 - c.y);
      if ((a.twin ?? a).type === 'obstacle') {
        // Heavy debris on the overworld: lifted aside for good.
        g.hitActor(a, hit(0, 0));
      } else if (a.type === 'block') {
        // Adjacent: shove away. Distant: pull closer. Floats over gaps.
        // Measured along the cast only, so standing a little to one side changes nothing. A pull runs
        // until the block meets the hero's own box (slideBlock stops there), wherever in his tile he is.
        const along = Math.abs((a.x + a.w / 2 - c.x) * f.x + (a.y + a.h / 2 - c.y) * f.y);
        ok = along < 22 ? slideBlock(g, a, f.x, f.y, 6, true) : slideBlock(g, a, -f.x, -f.y, Math.ceil(along / TILE), true);
        // It has nowhere to go: it jolts where it stands, and the spell comes to nothing.
        if (!ok) a.d.wob = g.time;
      } else if (a.team === 'enemy') {
        g.hitActor(a, { ...hit(power(g, id), dist < 30 ? 220 : -180) });
        if (a.def?.tk !== false && !shielded(a, g, g.blow)) a.stun = Math.max(a.stun, 1.5);
      } else {
        // (What a creature threw is his from now on, and lies in front of him, not on him.)
        const own = canKick(a);
        if (own) fetched(a);
        a.x = own ? c.x + f.x * 13 - a.w / 2 : p.x;
        a.y = own ? c.y + f.y * 13 - a.h / 2 : p.y;
      }
      for (let d = 10; d < dist; d += 8) g.pop(c.x + f.x * d, c.y + f.y * d, '~spark', '#a06be8');
      break;
    }
    case 'gale': {
      for (let i = 1; i <= 4; i++) {
        const x = c.x + f.x * i * 13;
        const y = c.y + f.y * i * 13;
        if (i === 1) far = c;
        if (g.terrainAtPx(x, y) === TERRAIN.solid) break;
        far = { x, y };
        g.strike(x - 11, y - 11, 22, 22, hit(power(g, id), 260));
        blowRaft(g, x - 11, y - 11, 22, 22, f);
        g.pop(x, y, '~gust', '#a9e6bc');
        for (const s of g.shots) {
          if (s.team === 'enemy' && Math.abs(s.x - x) < 12 && Math.abs(s.y - y) < 12) {
            s.team = 'player';
            const to = homeward(g, s.x, s.y, f);
            s.vx = to.x * 160;
            s.vy = to.y * 160;
            s.dmg = Math.max(s.dmg, 2);
            s.life = 1;
            g.emit('parry', s.x, s.y, { kind: s.kind, dx: f.x, dy: f.y, who: 'hero' });
          }
        }
      }
      // Riding a raft: the wind carries it (and the caster) forward.
      const raft = g.actors.find((a) => a.type === 'raft' && !a.off && c.x >= a.x && c.x < a.x + a.w && c.y >= a.y && c.y < a.y + a.h);
      if (raft) {
        raft.d.vx = f.x;
        raft.d.vy = f.y;
      }
      break;
    }
    case 'lightning': {
      const t = lineTarget(g, def.range, (a) => a.team === 'enemy' || a.type === 'conduit' || a.type === 'boss' || a.type === 'stoneguard' || (a.type === 'door' && a.solid) || (a.type === 'obstacle' && a.props.weak === 'lightning'));
      far = t;
      for (let d = 6; d < Math.hypot(t.x - c.x, t.y - c.y); d += 5) g.pop(c.x + f.x * d + (g.rand() - 0.5) * 4, c.y + f.y * d + (g.rand() - 0.5) * 4, '~bolt', '#fff59d');
      if (t.actor) {
        g.hitActor(t.actor, hit(power(g, id), 40));
        // Arc to up to two more foes nearby.
        let n = 0;
        for (const o of g.actors) {
          if (n >= 2) break;
          if (o === t.actor || o.team !== 'enemy' || o.off || o.dead || untouched(o, g) || Math.hypot(o.x - t.actor.x, o.y - t.actor.y) > 44) continue;
          g.hitActor(o, hit(power(g, id) * 0.5, 0));
          path.push(o.x + o.w / 2, o.y + o.h / 2);
          g.pop(o.x + o.w / 2, o.y + o.h / 2, '~bolt', '#fff59d');
          n++;
        }
      }
      if (!g.save.settings.reduceFlash) g.flashT = 0.08;
      break;
    }
    case 'revelation':
      g.revealT = def.duration ?? 6;
      g.flagVer++;
      for (let i = 0; i < 16; i++) g.pop(c.x, c.y, '~ring', i % 3 ? '#ffb8d8' : '#ffffff');
      for (const a of g.actors) if (!a.dead && Math.hypot(a.x - c.x, a.y - c.y) < 120) g.hitActor(a, { dmg: 0, kx: 0, ky: 0, spell: id, kind: 'spell' });
      break;
    case 'blink': {
      // Farthest free floor cell within range, never through walls or doors.
      let bestX = p.x;
      let bestY = p.y;
      let found = false;
      for (let d = 4; d <= def.range; d += 4) {
        const nx = p.x + f.x * d;
        const ny = p.y + f.y * d;
        if (g.terrainAtPx(nx + PLAYER.hitboxW / 2, ny + PLAYER.hitboxH / 2) === TERRAIN.solid) break;
        if (g.actors.some((a) => a.solid && !a.off && !a.dead && (a.type === 'door' || a.type === 'doorback' || a.type === 'obstacle') && nx < a.x + a.w && nx + PLAYER.hitboxW > a.x && ny < a.y + a.h && ny + PLAYER.hitboxH > a.y)) break;
        const k = g.terrainAtPx(nx + PLAYER.hitboxW / 2, ny + PLAYER.hitboxH / 2);
        const standable = k === TERRAIN.floor || k === TERRAIN.shallow || k === TERRAIN.ice || (k === TERRAIN.deep && g.canSwim);
        if (standable && !g.blocked(nx, ny, PLAYER.hitboxW, PLAYER.hitboxH, 'dodge')) {
          bestX = nx;
          bestY = ny;
          found = true;
        }
      }
      if (!found) {
        // Nowhere to land (the hero may be pressed against a barrier): the spell still
        // strikes the tile ahead, and counts as cast when that clears something.
        const solids = (): number => g.actors.filter((a) => a.solid && !a.remove && !a.off).length;
        const before = solids();
        const ver = g.flagVer;
        g.strike(c.x + f.x * 12 - 8, c.y + f.y * 12 - 8, 16, 16, { dmg: 0, kx: 0, ky: 0, spell: id, kind: 'spell' });
        if (solids() < before || g.flagVer !== ver) for (let i = 0; i < 6; i++) g.pop(c.x + f.x * 12, c.y + f.y * 12, '~spark', '#4fe0f0');
        else ok = false;
        break;
      }
      for (let i = 0; i < 6; i++) g.pop(c.x, c.y, '~spark', '#4fe0f0');
      p.x = bestX;
      p.y = bestY;
      far = center(g);
      keepBetween(g, c.x, c.y, far.x, far.y);
      g.emit('blink', c.x, c.y, { kind: id, dx: f.x, dy: f.y, tx: far.x, ty: far.y, who: 'hero' });
      p.inv = Math.max(p.inv, 0.35);
      for (let i = 0; i < 6; i++) g.pop(p.x + 5, p.y + 4, '~spark', '#4fe0f0');
      g.strike(p.x - 8, p.y - 8, 26, 24, { dmg: 0, kx: 0, ky: 0, spell: id, kind: 'spell' });
      break;
    }
    case 'echo':
      ok = castEcho(g);
      break;
    default:
      ok = false;
  }
  if (!ok) {
    g.sfx.push('deny');
    // (Where no echo can stand the wand only ticks: he may try again at once.)
    if (id !== 'echo') p.cd[id] = 0.3;
    g.emit('fizzle', c.x + f.x * 9, c.y + f.y * 9, { kind: id, dx: f.x, dy: f.y, tx: far.x, ty: far.y, who: 'hero' });
    return;
  }
  p.cd[id] = p.cdFull[id] = def.cooldown * (1 - Math.min(0.5, g.ring('focus')));
  p.castT = id === 'echo' ? ECHO_POSE : 0.2;
  noise(g, c.x, c.y, 60);
  g.sfx.push(`spell_${id}`);
  g.emit('cast', c.x, c.y, { kind: id, dx: f.x, dy: f.y, tx: far.x, ty: far.y, path, who: 'hero', power: 1 + g.relics * 0.1 });
}

/** How much of a spell's wait is left, 1 to 0: the shade on its button. Each spell by its own measure, whichever was shown before. */
export function spellWait(g: Game, id: string): number {
  const left = g.p.cd[id] ?? 0;
  return left > 0 ? Math.min(1, left / (g.p.cdFull[id] ?? SPELLS[id]?.cooldown ?? left)) : 0;
}
