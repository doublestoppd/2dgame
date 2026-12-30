// The end of a dungeon (src/game/bossend.ts): the sealed stone, the broken seal, the stone into the wand, the gateway
// shut, the ring in the floor, the front door. The same for all eight, and whole wherever it is cut off.
import { describe, expect, it } from 'vitest';
import { cameraFor } from '../src/core/camera';
import { PLAYER, TILE, VIEW_H, VIEW_W } from '../src/core/config';
import { TERRAIN, type MapEntity } from '../src/core/mapFormat';
import { collectRelic, defeatBoss, isDungeonComplete } from '../src/core/progression';
import '../src/game/bosses';
import gateways from '../src/content/scenes/c_gateways';
import { frontDoor, gateAt, gateShut, sealed, stoneAt } from '../src/game/bossend';
import { DUNGEONS } from '../src/game/data';
import { bossSpots, gotoBoss } from '../src/game/debug';
import { Game } from '../src/game/game';
import { musicDirector } from '../src/game/musicDirector';
import { maxHp } from '../src/game/save';
import type { Actor } from '../src/game/types';
import { dialogLayout } from '../src/game/uikit';
import { OBJECTS } from '../src/platform/art/objects';
import '../src/platform/art/seal';
import { SFX } from '../src/platform/audio/songs';
import { drive, shippedMaps, sim, type Sim } from './helpers';

const maps = shippedMaps();
const HALLS = DUNGEONS.map((d) => {
  for (const m of maps.values()) {
    const relic = m.entities.find((e) => e.type === 'relic' && e.props.dungeon === d.id);
    if (!relic) continue;
    const of = (type: string): MapEntity => m.entities.find((e) => e.type === type && e.props.dungeon === d.id)!;
    const room = m.entities.find((e) => e.type === 'room' && relic.x >= e.x && relic.y >= e.y && relic.x < e.x + e.w && relic.y < e.y + e.h)!;
    return { id: d.id, map: m, relic, ring: of('wayring'), boss: of('boss'), room, door: m.entities.find((e) => e.type === 'door' && e.props.lock === 'boss')! };
  }
  throw new Error(`${d.id}: no stone`);
});
type Hall = (typeof HALLS)[number];
const INTO = { n: [0, 1], e: [-1, 0], w: [1, 0] } as const;
const into = (h: Hall): readonly [number, number] => INTO[h.relic.props.wall as 'n'];

const stoneOf = (g: Game): Actor => g.actors.find((a) => a.type === 'relic')!;
const ringOf = (g: Game): Actor => g.actors.find((a) => a.type === 'wayring')!;
/** The hero two cells in front of the stone, in the hall of a dungeon that has been worked through up to its guardian. */
const SIX = ['d01', 'd02', 'd03', 'd04', 'd05', 'd06'];
const EARLIER: Record<string, string[]> = { d02: ['d01'], d07: SIX, d08: SIX };
function hall(h: Hall): Sim {
  const s = sim(maps, h.map.id, h.map.entities.find((e) => e.type === 'spawn')!.id);
  // Nobody comes to the second dungeon before the first is done, nor to the last two before the other six.
  for (const id of EARLIER[h.id] ?? []) {
    s.g.save.progress = collectRelic(defeatBoss(s.g.save.progress, id), id);
    s.g.setFlag(`restored.${id}`);
    s.g.setFlag(`seen.after_${id}`);
  }
  s.g.cheats.invincible = true;
  s.place(h.relic.x + into(h)[0] * 2, h.relic.y + into(h)[1] * 2);
  s.step(60); // (the camera has to come over from the entrance)
  return s;
}
const onStone = (s: Sim, h: Hall): void => s.place(h.relic.x, h.relic.y);
const onRing = (s: Sim, h: Hall): void => { s.g.p.x = (h.ring.x + 1) * TILE - PLAYER.hitboxW / 2; s.g.p.y = (h.ring.y + 1) * TILE - PLAYER.hitboxH / 2; };
function fell(s: Sim, h: Hall): void {
  const b = s.g.actor(h.boss.id)!;
  b.hp = 0;
  s.g.kill(b);
}
const settled = (s: Sim, max = 3000): void => { for (let i = 0; i < max && (s.g.script.active || s.g.fade); i++) s.step(1); };
/** CONTINUE from what a save written right now would hold. */
function again(s: Sim): Sim {
  const g = new Game(maps, { startMap: 'overworld', startSpawn: 'start' });
  expect(g.loadGame(JSON.stringify(s.g.snapshot()))).toBe(true);
  g.ui.open('none');
  g.cheats.invincible = true;
  const n = drive(g);
  n.step(2);
  n.skipText();
  return n;
}
/** Stones in the wand when it is this one's turn. */
const before = (h: Hall): number => (EARLIER[h.id]?.length ?? 0);
const done = (g: Game, h: Hall): boolean => isDungeonComplete(g.save.progress, h.id);

describe('every boss hall has a place for its end', () => {
  it.each(HALLS.map((h) => [h.id, h] as const))('%s', (_id, h) => {
    const at = (x: number, y: number): number => h.map.collision[y * h.map.width + x]!;
    const inside = (x: number, y: number): boolean => x > h.room.x && y > h.room.y && x < h.room.x + h.room.w - 1 && y < h.room.y + h.room.h - 1;
    expect(h.map.entities.filter((e) => e.type === 'relic').length).toBe(1);
    expect(h.map.entities.filter((e) => e.type === 'wayring').length).toBe(1);
    expect(at(h.relic.x, h.relic.y)).toBe(TERRAIN.floor);
    expect(inside(h.relic.x, h.relic.y)).toBe(true);
    // The ring lies whole on the floor, by itself, away from the door.
    expect([h.ring.w, h.ring.h]).toEqual([2, 2]);
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
      const x = h.ring.x + dx;
      const y = h.ring.y + dy;
      expect(at(x, y), `ring cell ${x},${y}`).toBe(TERRAIN.floor);
      expect(inside(x, y)).toBe(true);
      expect(h.map.entities.filter((e) => e !== h.ring && e.type !== 'room' && x >= e.x && y >= e.y && x < e.x + e.w && y < e.y + e.h).map((e) => e.id)).toEqual([]);
      expect(Math.abs(x - h.door.x) + Math.abs(y - h.door.y)).toBeGreaterThan(2);
    }
    // He sees the stone when he comes in by the door, and the ring from the stone.
    const cam = (x: number, y: number): { x: number; y: number } => cameraFor((x - h.room.x) * TILE + 8, (y - h.room.y) * TILE + 8, VIEW_W, VIEW_H, h.room.w * TILE, h.room.h * TILE);
    const seen = (c: { x: number; y: number }, px: number, py: number): boolean => px >= c.x && py >= c.y && px < c.x + VIEW_W && py < c.y + VIEW_H;
    const s = stoneAt({ ...({} as Actor), x: h.relic.x * TILE, y: h.relic.y * TILE, props: h.relic.props });
    expect(seen(cam(h.door.x, h.door.y), s.x - h.room.x * TILE, s.y - h.room.y * TILE), 'the stone from the door').toBe(true);
    expect(seen(cam(h.relic.x, h.relic.y), (h.ring.x + 1 - h.room.x) * TILE, (h.ring.y + 1 - h.room.y) * TILE), 'the ring from the stone').toBe(true);
    // The gateway itself is in the wall behind the stone.
    const w = gateAt({ ...({} as Actor), x: h.relic.x * TILE, y: h.relic.y * TILE, props: h.relic.props });
    expect(at(Math.floor(w.x / TILE), Math.floor(w.y / TILE)), 'the gateway in the wall').toBe(TERRAIN.solid);
    // Its own colours.
    for (const id of [`gateside:${h.id}`, `gatefront:${h.id}`, `seal:${h.id}`, `sealfront:${h.id}`, `sealbit:${h.id}`]) expect(OBJECTS[id], id).toBeDefined();
    expect(frontDoor(new Game(maps, { startMap: 'overworld', startSpawn: 'start' }), h.id)).toEqual(['overworld', `from_${h.id}`]);
  });
});

describe('from the fight to the front door', () => {
  it.each(HALLS.map((h) => [h.id, h] as const))('%s', (_id, h) => {
    const s = hall(h);
    const { g } = s;
    const heard: string[] = [];
    g.events = [];
    let shutAt = '';
    const step = (n: number): void => {
      for (let i = 0; i < n; i++) {
        s.step(1);
        for (const e of g.events!) if (e.name === 'gateway') { heard.push(e.kind); shutAt = `${g.flag(`restored.${h.id}`)}/${done(g, h)}/${g.script.active}`; }
        g.events!.length = 0;
      }
    };
    step(2);
    const stone = stoneOf(g);
    const ring = ringOf(g);
    expect(sealed(stone)).toBe(true);
    // Touched, it throws him back into the room, and hurts nobody.
    onStone(s, h);
    const hp = g.save.hp;
    step(1);
    expect(g.sfx).toContain('seal_push');
    step(25);
    expect((g.p.x + 5 - stone.x - 8) * into(h)[0] + (g.p.y + 4 - stone.y - 8) * into(h)[1]).toBeGreaterThan(12);
    expect(g.save.hp).toBe(hp);
    expect(g.relics).toBe(before(h));
    // A shot rings off it.
    g.sfx.length = 0;
    g.hitActor(stone, { dmg: 9, kind: 'wand', dx: 1, dy: 0, x: stone.x, y: stone.y, src: 'player' } as never);
    expect(g.sfx).toContain('seal_ring');
    expect(sealed(stone)).toBe(true);
    // The ring is a dead piece of floor.
    onRing(s, h);
    step(3);
    expect(ring.d.lit).toBe(false);
    expect(g.script.dialog).toBeNull();

    s.place(h.relic.x + into(h)[0] * 2, h.relic.y + into(h)[1] * 2);
    fell(s, h);
    for (let i = 0; i < 1500 && (g.script.active || g.fade); i++) step(1);
    expect(sealed(stone)).toBe(false);
    expect(g.script.active).toBe(false);
    expect(g.script.camTarget).toBeNull();
    // Nothing is shut yet, and the ring sleeps on.
    expect(gateShut(g, h.id)).toBe(false);
    expect(g.flag(`restored.${h.id}`)).toBe(false);
    onRing(s, h);
    step(3);
    expect(g.script.active).toBe(false);

    onStone(s, h);
    let frames = 0;
    step(1);
    expect(g.relics).toBe(before(h) + 1);
    expect(g.save.hp).toBe(maxHp(g.save));
    expect(g.sfx).toContain(`wand_rise_${before(h) + 1}`);
    for (; frames < 1500 && !g.flag(`restored.${h.id}`); frames++) step(1);
    // Touch, wand, gateway: one move. (Without a screen a scene takes no time: its length is added.)
    const film = gateways.find((q) => q.id.startsWith(`gateway_${h.id}_`))!;
    expect(frames / 60 + film.beats.reduce((n, b) => n + b.for, 0)).toBeLessThan(8);
    for (let i = 0; i < 1500 && g.script.active; i++) step(1);
    expect(heard).toEqual([h.id]);
    expect(shutAt).toBe('true/true/true');
    expect(stone.d.gone).toBe(true);
    expect(ring.d.lit).toBe(true);
    // Not twice.
    onStone(s, h);
    step(30);
    expect(g.relics).toBe(before(h) + 1);

    // The ring asks. "Stay here" is the first answer and the one of the Back button; it asks again only when he has stepped off.
    onRing(s, h);
    step(2);
    expect(g.script.dialog?.options?.length).toBe(2);
    s.press('dodge');
    step(20);
    expect(g.script.active).toBe(false);
    expect(g.dungeonId).toBe(h.id);
    onRing(s, h);
    step(60);
    expect(g.script.active).toBe(false);
    // The rim alone does not ask.
    g.p.x += 24;
    step(3);
    onRing(s, h);
    g.p.x += 13;
    step(5);
    expect(g.script.active).toBe(false);
    onRing(s, h);
    step(2);
    expect(g.script.dialog?.options).toBeTruthy();
    const pick = g.script.dialog!.options!.length - 1;
    for (let i = 0; i < pick; i++) s.step(2, { x: 0, y: 1 }), s.step(2);
    s.press('interact');
    for (let i = 0; i < 200 && g.map.id !== 'overworld'; i++) step(1);
    expect(g.map.id).toBe('overworld');
    expect(g.save.spawn).toBe(`from_${h.id}`);
    expect(g.p.facing).toBe('down');
    // His dog is there, and what follows is what follows when he walks out.
    expect(g.dog).not.toBeNull();
    for (let i = 0; i < 240 && !g.script.active; i++) step(1);
    expect(g.script.active, 'the dog has something to say').toBe(true);
    s.skipText();
    expect(g.flag(`seen.after_${h.id}`)).toBe(true);
    expect(heard).toEqual([h.id]);
  });
});

describe('cut off anywhere, it is whole', () => {
  /** Take the stone wherever this save is, and see that all of it is there, once. */
  const finish = (s: Sim, h: Hall): void => {
    const { g } = s;
    expect(g.map.id).toBe(h.map.id);
    expect(g.actor(h.boss.id)).toBeUndefined();
    if (!done(g, h)) {
      expect(sealed(stoneOf(g))).toBe(false);
      onStone(s, h);
      s.step(2);
      settled(s);
    }
    expect(g.relics).toBe(before(h) + 1);
    expect(gateShut(g, h.id)).toBe(true);
    expect(stoneOf(g).d.gone).toBe(true);
    expect(ringOf(g).d.lit).toBe(true);
    onStone(s, h);
    s.step(10);
    expect(g.relics).toBe(before(h) + 1);
    s.place(h.relic.x + into(h)[0] * 2, h.relic.y + into(h)[1] * 2); // (not from the ring itself; and the camera may have to come over)
    s.step(60);
    onRing(s, h);
    s.step(2);
    expect(g.script.dialog?.options?.length).toBe(2);
  };
  it('saved and loaded at every half second from the last blow to the lit ring', () => {
    const h = HALLS[0]!;
    const s = hall(h);
    s.step(2);
    fell(s, h);
    const cuts: string[] = [];
    for (let part = 0; part < 2; part++) {
      for (let i = 0; i < 3000 && s.g.script.active; i++) {
        if (i % 30 === 0) cuts.push(JSON.stringify(s.g.snapshot()));
        s.step(1);
      }
      cuts.push(JSON.stringify(s.g.snapshot()));
      if (part === 0) { onStone(s, h); s.step(1); }
    }
    expect(cuts.length).toBeGreaterThan(20);
    for (const json of new Set(cuts.map((c) => JSON.stringify({ ...(JSON.parse(c) as object), playtime: 0 })))) {
      const g = new Game(maps, { startMap: 'overworld', startSpawn: 'start' });
      expect(g.loadGame(json)).toBe(true);
      g.ui.open('none');
      g.cheats.invincible = true;
      const n = drive(g);
      n.step(2);
      finish(n, h);
    }
  });
  it.each(HALLS.map((h) => [h.id, h] as const))('%s: skipped, or left on foot and come back', (_id, h) => {
    const s = hall(h);
    s.step(2);
    fell(s, h);
    s.skipText();
    // Out without it, and a new game from there: the stone waits, free.
    s.g.enterMap('overworld', `from_${h.id}`);
    s.step(5);
    s.skipText();
    expect(s.g.flag(`restored.${h.id}`)).toBe(false);
    const n = again(s);
    n.g.enterMap(h.map.id, h.map.entities.find((e) => e.type === 'spawn')!.id);
    n.step(2);
    expect(sealed(stoneOf(n.g))).toBe(false);
    onStone(n, h);
    n.step(1);
    n.skipText(); // every scene pressed away
    expect(n.g.mode).toBe('play');
    finish(n, h);
  });
  it('a stone of an older save, whose gateway had closed with the guardian, still wakes the ring', () => {
    const h = HALLS[1]!;
    const s = hall(h);
    s.step(2);
    fell(s, h);
    s.skipText();
    s.g.setFlag(`restored.${h.id}`);
    const n = again(s);
    expect(ringOf(n.g).d.lit).toBe(false);
    finish(n, h);
  });
});

it('every sound of it exists, and the wand rises further with every stone', () => {
  for (const id of ['seal_push', 'seal_ring', 'seal_crack', 'seal_break', 'stone_call', 'ring_wake', 'ring_hum', 'way_out', 'way_in']) expect(SFX[id], id).toBeDefined();
  let last = 0;
  for (let n = 1; n <= 8; n++) {
    const f = SFX[`wand_rise_${n}`]![0]!.f;
    expect(f).toBeGreaterThan(last);
    last = f;
    if (n > 1) expect(SFX[`wand_chord_${n}`]!.length).toBeGreaterThanOrEqual(SFX[`wand_chord_${n - 1}`]!.length);
  }
});

describe.each(HALLS.map((h) => [h.id, h] as const))('%s: around the end of it', (_id, h) => {
  const spawn = h.map.entities.find((e) => e.type === 'spawn')!.id;
  const count = (s: Sim, id: string, frames: number): number => {
    let n = 0;
    for (let i = 0; i < frames; i++) { s.g.sfx.length = 0; s.step(1); n += s.g.sfx.filter((q) => q === id).length; }
    return n;
  };
  it('the free stone calls and the lit ring hums only for somebody who is there', () => {
    const s = hall(h);
    fell(s, h);
    settled(s);
    expect(count(s, 'stone_call', 600)).toBeGreaterThan(2);
    const n = again(s);
    n.g.enterMap(h.map.id, spawn);
    expect(n.g.room?.id).not.toBe(h.room.id);
    expect(count(n, 'stone_call', 1200)).toBe(0);
    onStone(s, h);
    s.step(1);
    settled(s);
    // As near to the ring as one likes: from another room it is not heard.
    const ring = ringOf(s.g);
    onRing(s, h);
    s.g.p.x += 26;
    expect(count(s, 'ring_hum', 300)).toBeGreaterThan(0);
    const m = again(s);
    m.g.enterMap(h.map.id, spawn);
    const there = ringOf(m.g);
    there.x = m.g.p.x + 20;
    there.y = m.g.p.y;
    expect(count(m, 'ring_hum', 300)).toBe(0);
    expect(ring.d.lit).toBe(true);
  });
  it('fought again from the Debug menu it is all there again', () => {
    for (const taken of [false, true]) {
      const s = hall(h);
      fell(s, h);
      settled(s);
      if (taken) { onStone(s, h); s.step(1); settled(s); }
      const { g } = s;
      expect(gotoBoss(g, bossSpots(g).find((q) => q.kind === 'boss' && q.dungeon === h.id)!)).toBe(true);
      s.step(3);
      // (Every tier before it is granted on the way.)
      const n = Math.max(before(h), Math.floor((Number(h.id[2]) - 1) / 2) * 2);
      expect(g.boss?.dead).toBe(false);
      expect([sealed(stoneOf(g)), stoneOf(g).d.gone, ringOf(g).d.lit, g.relics, gateShut(g, h.id)]).toEqual([true, false, false, n, false]);
      fell(s, h);
      settled(s);
      onStone(s, h);
      s.step(1);
      settled(s);
      expect([g.relics, gateShut(g, h.id), ringOf(g).d.lit]).toEqual([n + 1, true, true]);
    }
  });
  it('hero and guardian fall in the same moment: he wakes at the door, free to go, and the stone is free', () => {
    const s = hall(h);
    const { g } = s;
    (g as unknown as { die(): void }).die();
    fell(s, h);
    expect(g.script.active).toBe(false);
    g.respawn();
    g.ui.open('none');
    g.mode = 'play';
    s.step(3);
    expect([g.script.active, g.script.camTarget, g.slide]).toEqual([false, null, null]);
    expect(sealed(stoneOf(g))).toBe(false);
    expect(g.relics).toBe(before(h));
  });
  it('the seal stays whole from the last blow until it cracks, and is gone for good once it has burst', () => {
    for (const h of HALLS) {
      const s = hall(h);
      // The blow lands in the middle of a frame, as it does in play: whatever is there still gets its turn after it.
      const cooling = s.g.p.cd;
      let struck = false;
      s.g.p.cd = new Proxy(cooling, { ownKeys: (o) => { if (!struck) { struck = true; fell(s, h); } return Reflect.ownKeys(o); } });
      const seen: string[] = [];
      for (let i = 0; i < 3000 && (i === 0 || s.g.script.active); i++) {
        s.step(1);
        const now = String(stoneOf(s.g).d.seal);
        if (seen.at(-1) !== now) seen.push(now);
      }
      expect(struck).toBe(true);
      expect(seen, h.id).toEqual(['on', 'crack', 'off']);
    }
  });

  it('the great fanfare follows the last blow, and the camera never leaves the room', () => {
    const s = hall(h);
    const { g } = s;
    const music = musicDirector();
    const stings: string[] = [];
    const b = g.actor(h.boss.id)!;
    for (let i = 0; i < 400 && (b.state === 'sleep' || !g.boss); i++) { s.step(1); stings.push(...music.step(g, 1 / 60).stings); }
    stings.length = 0;
    // (Against the far wall: that is where the camera went over the edge.)
    b.x = (h.room.x + (h.relic.props.wall === 'e' ? 1 : h.room.w - 1)) * TILE - (h.relic.props.wall === 'e' ? 0 : b.w);
    b.y = (h.room.y + 1) * TILE;
    fell(s, h);
    for (let i = 0; i < 420; i++) {
      stings.push(...music.step(g, 1 / 60).stings);
      s.step(1);
      expect(g.cam.x).toBeGreaterThanOrEqual(h.room.x * TILE);
      expect(g.cam.y).toBeGreaterThanOrEqual(h.room.y * TILE);
      expect(g.cam.x).toBeLessThanOrEqual((h.room.x + h.room.w) * TILE - VIEW_W);
      expect(g.cam.y).toBeLessThanOrEqual((h.room.y + h.room.h) * TILE - VIEW_H);
    }
    expect(stings).toContain('sting_cleared');
    expect(stings).not.toContain('sting_victory');
  });
  it('no notice over the free stone; the way out is named only to somebody who stays; the question hides neither him nor the ring', () => {
    const s = hall(h);
    const { g } = s;
    const notes = (frames: number): string[] => { const out: string[] = []; for (let i = 0; i < frames; i++) { g.goals.update(g, 1 / 60); s.step(1); if (g.goals.note) out.push(g.goals.note); g.goals.note = ''; } return out; };
    notes(60);
    fell(s, h);
    settled(s);
    expect(notes(300)).toEqual([]);
    onStone(s, h);
    s.step(1);
    settled(s);
    expect(notes(240)).toEqual([]);
    expect(notes(300)).toEqual(['Go back outside to Dog']);
    onRing(s, h);
    s.step(2);
    const d = g.script.dialog!;
    const { box, options } = dialogLayout(false, 1, 2, false, d.top, d.small);
    const top = h.ring.y * TILE - 4 - g.cam.y;
    expect(box.y >= top + 40 || box.y + box.h <= top, `box ${box.y}, ring ${top}`).toBe(true);
    // The question above its answers, all in the one box.
    expect(options.every((o) => o.y > box.y + 10 && o.y + o.h <= box.y + box.h && o.h >= 14)).toBe(true);
    g.ui.tap(g, options[0]!.x + 4, options[0]!.y + 4);
    s.step(2);
    expect(g.script.active).toBe(false);
  });
});

it('d02: when the Maw dies no tentacle goes on threatening', () => {
  const h = HALLS[1]!;
  const s = hall(h);
  const arms = (): Actor[] => s.g.actors.filter((a) => a.type === 'd02_tentacle');
  s.place(h.relic.x + 1, h.relic.y - 2);
  for (let i = 0; i < 1200 && !arms().some((a) => a.d.tele === true); i++) s.step(1);
  expect(arms().some((a) => a.d.tele === true)).toBe(true);
  fell(s, h);
  s.step(1);
  expect(arms().some((a) => a.d.tele === true || a.d.fell === undefined)).toBe(false);
});
