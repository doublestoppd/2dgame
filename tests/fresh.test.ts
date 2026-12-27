// New versions arrive by themselves (src/platform/fresh.ts), and the hero is
// put back where he stood (src/game/resume.ts).

import { describe, expect, it, vi } from 'vitest';
import { Freshness, versionOf, ASK_EVERY, PATIENCE, REST, type FreshPorts } from '../src/platform/fresh';
import { calm, footing, standAgain } from '../src/game/resume';
import { Game } from '../src/game/game';
import { SIM_DT } from '../src/core/config';
import { InputTracker } from '../src/core/input';
import { DUNGEONS } from '../src/game/data';
import { completeDungeon } from '../src/game/debug';
import { newSave } from '../src/game/save';
import { shippedMaps } from './helpers';

const page = (js: string, maps = 'aa11'): string => `<!doctype html><html><head><meta name="maps" content="${maps}">
  <script type="module" crossorigin src="./assets/game-${js}.js"></script><link rel="modulepreload" crossorigin href="./assets/renderer-1.js">
  <link rel="stylesheet" crossorigin href="./assets/game-9.css"></head><body></body></html>`;

function tab(over: Partial<FreshPorts> = {}, store = new Map<string, string>()) {
  const t = { html: page('old'), there: true, fail: false, place: 'busy' as 'title' | 'calm' | 'busy', time: 100, hang: false, saved: 0, loaded: 0, asked: [] as [string, RequestInit][], keepOk: true, store };
  const f = new Freshness({
    running: versionOf(page('old')), page: 'https://x.test/sub/',
    fetch: async (url, init) => {
      t.asked.push([url, init]);
      if (t.hang) return new Promise(() => undefined);
      if (t.fail) throw new Error('offline');
      return url.includes('/assets/') ? { ok: t.there, text: async () => '' } : { ok: true, text: async () => t.html };
    },
    store: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => void store.set(k, v) },
    now: () => t.time, clock: () => t.time + 1e9, place: () => t.place, keep: () => (t.keepOk ? (t.saved++, true) : false), reload: () => void t.loaded++, ...over,
  });
  return { t, f, settle: () => new Promise((r) => setTimeout(r, 0)) };
}

describe('a newer version', () => {
  it('is told by the names of the built files and the stamp of the maps', () => {
    expect(versionOf(page('old'))).toBe('game-9.css game-old.js renderer-1.js aa11');
    expect(versionOf(page('old', 'bb22'))).not.toBe(versionOf(page('old')));
    // the development server, an error page, somebody else's page
    expect(versionOf('<script type="module" src="./src/game/main.ts"></script>')).toBe('');
    expect(versionOf('<h1>404</h1>')).toBe('');
  });
  it('the same version changes nothing', async () => {
    const { t, f, settle } = tab();
    t.place = 'title';
    f.returned(); await settle(); f.step();
    expect([t.loaded, t.asked.length]).toEqual([0, 1]);
  });
  it('is taken up at once on the title screen, past the cache, and tells nobody anything', async () => {
    const { t, f, settle } = tab();
    t.html = page('new'); t.place = 'title';
    f.step(); await settle(); f.step(); f.step();
    expect([t.loaded, t.saved]).toEqual([1, 0]);
    expect(t.asked[0]![0]).toBe('https://x.test/sub/');
    for (const [url, init] of t.asked) {
      expect(url.startsWith('https://x.test/sub/')).toBe(true);
      expect(init.credentials).toBe('omit');
      expect(['reload', 'no-store']).toContain(init.cache);
    }
  });
  it('is asked for only now and then on the title screen, and not at all in play', async () => {
    const { t, f, settle } = tab();
    for (let i = 0; i < 50; i++) { f.step(); await settle(); }
    expect(t.asked.length).toBe(0);
    t.place = 'title';
    for (let i = 0; i < 50; i++) { f.step(); await settle(); }
    expect(t.asked.length).toBe(1);
    t.time += ASK_EVERY + 1;
    f.step(); await settle(); f.step();
    expect(t.asked.length).toBe(2);
    // and when he comes back to the title from play
    t.time += 60; t.place = 'busy'; f.step(); t.place = 'title'; f.step(); await settle(); f.step();
    expect(t.asked.length).toBe(3);
  });
  it('in play only right after coming back, in a quiet moment, and with the game saved', async () => {
    const { t, f, settle } = tab();
    t.html = page('new');
    f.returned(); await settle(); f.step();
    expect(t.loaded).toBe(0); // busy
    t.time += 60; t.place = 'calm'; f.step();
    expect(t.loaded).toBe(0); // quiet, but he has long been playing again
    t.keepOk = false; f.returned(); await settle(); f.step();
    expect(t.loaded).toBe(0); // could not be saved
    t.keepOk = true; f.returned(); await settle(); f.step();
    expect([t.loaded, t.saved]).toEqual([1, 1]);
  });
  it('waits for the title screen when play never comes to rest', async () => {
    const { t, f, settle } = tab();
    t.html = page('new');
    f.returned(); await settle(); f.step();
    t.time += 300; t.place = 'title'; f.step();
    expect(t.loaded).toBe(0); // that was long ago: it makes sure first
    await settle(); f.step();
    expect(t.loaded).toBe(1);
  });
  it('never goes round in a loop', async () => {
    const store = new Map<string, string>();
    const a = tab({}, store);
    a.t.html = page('new'); a.t.place = 'title';
    a.f.returned(); await a.settle(); a.f.step();
    expect(a.t.loaded).toBe(1);
    // the old version came up again all the same
    const b = tab({}, store);
    b.t.html = page('new'); b.t.place = 'title';
    for (let i = 0; i < 5; i++) { b.f.returned(); await b.settle(); b.f.step(); }
    expect(b.t.loaded).toBe(0);
    // the one after that is a new try
    b.t.html = page('newer'); b.f.returned(); await b.settle(); b.f.step();
    expect(b.t.loaded).toBe(0); // so soon after the last
    b.t.time += REST; b.f.returned(); await b.settle(); b.f.step();
    expect(b.t.loaded).toBe(1);
    // and with no memory for what was tried it stays as it is
    for (const s of [null, { getItem: () => null, setItem: () => { throw new Error('full'); } }]) {
      const c = tab({ store: s });
      c.t.html = page('new'); c.t.place = 'title';
      c.f.returned(); await c.settle(); c.f.step();
      expect(c.t.loaded).toBe(0);
    }
  });
  it('is never taken on an old answer: without a net the running game would be gone', async () => {
    // known while a menu was open, then no net, then the title, a quiet moment after coming back, or both
    for (const place of ['title', 'calm'] as const) for (const back of [false, true]) for (const wait of [4.5, 60]) {
      const { t, f, settle } = tab();
      t.html = page('new'); f.returned(); await settle(); f.step();
      t.fail = true; t.time += wait; t.place = place;
      if (back) f.returned();
      for (let i = 0; i < 200; i++) { f.step(); await settle(); t.time += 0.5; }
      expect([place, back, wait, t.loaded]).toEqual([place, back, wait, 0]);
      // and with the net back again it finds its way
      t.fail = false; f.returned(); await settle(); f.step();
      expect(t.loaded).toBe(1);
    }
  });
  it('two servers that disagree while a release spreads make it load once, not to and fro', async () => {
    const store = new Map<string, string>();
    let running = 'old', time = 100, loads = 0;
    for (let page_ = 0; page_ < 12; page_++) {
      const other = running === 'old' ? 'new' : 'old', { t, f, settle } = tab({ running: versionOf(page(running)), clock: () => time }, store);
      t.html = page(other); t.place = 'title';
      for (let i = 0; i < 40 && t.loaded === 0; i++) { f.step(); await settle(); f.step(); t.time += 30; time += 30; }
      if (t.loaded) { loads++; running = other; }
    }
    expect([loads, running]).toEqual([1, 'new']);
  });
  it('a question that is never answered does not end the asking, and its late answer counts for nothing', async () => {
    const { t, f, settle } = tab();
    t.hang = true; f.returned(); await settle();
    const signal = t.asked[0]![1].signal!;
    t.time += 3600; t.hang = false; t.html = page('new'); t.place = 'calm';
    f.returned(); await settle(); f.step();
    expect([t.asked.length > 1, signal.aborted, t.loaded]).toEqual([true, true, 1]);
    // on the title screen too, where nobody goes away or comes back
    const u = tab();
    u.t.hang = true; u.t.place = 'title'; u.f.step(); u.t.time += PATIENCE + 1; u.f.step(); u.t.hang = false; u.t.html = page('new');
    u.t.time += ASK_EVERY; u.f.step(); await u.settle(); u.f.step();
    expect(u.t.loaded).toBe(1);
    // the answer to the first question comes when the second is already out
    const late: ((r: { ok: boolean; text(): Promise<string> }) => void)[] = [];
    const v = tab({ fetch: () => new Promise((r) => late.push(r)) });
    v.t.place = 'title'; v.f.returned(); v.f.returned();
    late[0]!({ ok: true, text: async () => page('new') }); await v.settle(); v.f.step(); await v.settle(); v.f.step();
    expect([late.length, v.t.loaded]).toEqual([2, 0]);
  });
  it('no net, an error page or half a release: nothing happens', async () => {
    for (const set of [{ fail: true }, { html: '<h1>404</h1>' }, { html: page('new'), there: false }]) {
      const { t, f, settle } = tab();
      Object.assign(t, set, { place: 'title' });
      f.returned(); await settle(); f.step();
      expect(t.loaded).toBe(0);
    }
  });
  it('the development server is never asked', async () => {
    const { t, f, settle } = tab({ running: '' });
    t.place = 'title'; f.returned(); f.step(); await settle();
    expect(t.asked.length).toBe(0);
  });
});

describe('two tabs of the same game', () => {
  it('the one that is only looked at does not write over what the other has saved', async () => {
    const mem = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) });
    vi.resetModules(); const one = await import('../src/platform/saves');
    vi.resetModules(); const two = await import('../src/platform/saves');
    expect(one.savedElsewhere()).toBe(false);
    const s = newSave('Finn', 'Biscuit', 'overworld', 'start');
    expect(one.writeSave(s)).toBe(true);
    expect([one.savedElsewhere(), two.savedElsewhere()]).toEqual([false, true]);
    two.takeSave();
    expect(two.savedElsewhere()).toBe(false);
    two.writeSave({ ...s, crowns: 777 });
    expect([one.savedElsewhere(), two.savedElsewhere(), one.readSave()!.crowns]).toEqual([true, false, 777]);
    expect(one.savedElsewhere()).toBe(true); // (reading it for the title screen's list does not count)
    vi.unstubAllGlobals();
  });
});

describe('a new game', () => {
  it('takes the place of the former one at once, and nothing of that one can come back', async () => {
    const mem = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) });
    vi.resetModules(); const saves = await import('../src/platform/saves');
    const old = new Game(shippedMaps(), { startMap: 'overworld', startSpawn: 'start' });
    for (const d of DUNGEONS) completeDungeon(old, d.id);
    old.cheats.invincible = true; old.setFlag('t.done');
    saves.writeSave(old.snapshot()); saves.writeSave(old.snapshot());
    // The very same page goes on into a new game, as from the title screen.
    old.ui.host = { beginSave: () => void saves.beginSave(old.snapshot()) } as never;
    old.ui.open('name');
    const input = new InputTracker();
    const wait = (): void => { for (let i = 0; i < 3; i++) { input.update({ move: { x: 0, y: 0 }, held: new Set() }); old.update(SIM_DT, input); } };
    wait();
    for (const k of [...'NOVA', 'OK', ...'REX', 'OK']) old.ui.typeChar(old, k);
    wait();
    expect(old.save.hero).toBe('NOVA');
    expect([old.cheats.invincible, old.flag('t.done'), old.flags.has('restored.d01')]).toEqual([false, false, false]);
    // In the middle of the first scene the page goes away: what is there to continue is the new game, from its beginning.
    expect(old.script.active).toBe(true);
    const kept = saves.readSave()!;
    expect([kept.hero, kept.progress, kept.items]).toEqual(['NOVA', { dungeons: {}, spells: [] }, {}]);
    const again = new Game(shippedMaps(), { startMap: 'overworld', startSpawn: 'start' });
    expect(again.loadGame(kept)).toBe(true);
    expect([again.map.id, again.script.active, again.flags.has('op.on')]).toEqual([old.map.id, true, true]);
    // Even with the newest save damaged the former game does not come back.
    mem.set('eoa.save.v1', '{'); expect(saves.readSave()).toBeNull();
    vi.unstubAllGlobals();
  });
});

describe('back where he stood', () => {
  const maps = shippedMaps();
  const start = (map: string, spawn: string): Game => {
    const g = new Game(maps, { startMap: 'overworld', startSpawn: 'start' });
    g.loadGame({ ...newSave('Finn', 'Biscuit', map, spawn), flags: ['has_wand', 'opening_done', 'intro_done'] });
    g.ui.open('none');
    g.update(SIM_DT, new InputTracker());
    return g;
  };
  it('on the very spot, on every screen of the world where he may be taken away, and never in something solid', () => {
    const g = start('overworld', 'start');
    let n = 0;
    for (const r of [...g.rooms]) for (const [fx, fy] of [[0.3, 0.6], [0.5, 0.5], [0.7, 0.4]] as const) {
      g.p.x = r.x + Math.floor((r.w * fx) / 16) * 16 + 3; g.p.y = r.y + Math.floor((r.h * fy) / 16) * 16 + 8; g.p.facing = 'left';
      g.room = r;
      g.restAt = { map: 'overworld', x: r.x + 20, y: r.y + 30 };
      if (!calm(g)) continue;
      const note = JSON.parse(JSON.stringify(footing(g))) as unknown;
      const h = new Game(maps, { startMap: 'overworld', startSpawn: 'start' });
      expect(h.loadGame(g.snapshot())).toBe(true);
      expect(standAgain(h, note)).toBe(true);
      expect(Math.hypot(h.p.x - g.p.x, h.p.y - g.p.y)).toBeLessThanOrEqual(10);
      expect([h.p.facing, h.room?.id, h.map.id, h.save.hp, h.bannerT]).toEqual(['left', r.id, 'overworld', g.save.hp, 0]);
      expect(h.restAt).toEqual(g.restAt);
      n++;
    }
    expect(n).toBeGreaterThan(100);
  });
  it('not from a menu, a talk, a fight, a dungeon, the water or the air', () => {
    const g = start('overworld', 'start');
    const r = g.rooms.find((x) => x.id === 'H7')!;
    g.p.x = r.x + 5 * 16 + 3; g.p.y = r.y + 7 * 16 + 8; g.room = r;
    for (const a of g.actors) if (a.type === 'enemy' && a.room === 'H7') a.dead = true;
    expect(calm(g)).toBe(true);
    g.ui.screen = 'pause'; expect(calm(g)).toBe(false); g.ui.screen = 'none';
    g.p.swim = true; expect(calm(g)).toBe(false); g.p.swim = false;
    g.p.fallT = 0.2; expect(calm(g)).toBe(false); g.p.fallT = 0;
    expect(calm(g)).toBe(true);
    g.setFlag('t.lever'); expect(calm(g)).toBe(false); g.setFlag('t.lever', false);
    const foe = g.actors.find((a) => a.type === 'enemy' && a.room === 'H7')!;
    foe.dead = false; [foe.x, foe.y] = [g.p.x + 40, g.p.y]; expect(calm(g)).toBe(false);
    foe.dead = true; expect(calm(g)).toBe(true);
    // what an enemy let fall lies on this screen
    const drop = g.spawn('drop', r.x + 100, r.y + 60, { item: 'crowns:20' });
    expect(calm(g)).toBe(false);
    drop.remove = true; expect(calm(g)).toBe(true);
    expect(calm(start('d01_f1', 'entrance'))).toBe(false);
  });
  it('a note that no longer fits is left alone', () => {
    const g = start('overworld', 'start'), was = [g.p.x, g.p.y];
    for (const n of [null, 3, {}, { map: 'gone', x: 1, y: 1 }, { map: 'overworld', x: -500, y: 9 }, { map: 'overworld', x: Infinity, y: 9 }]) expect(standAgain(g, n)).toBe(false);
    expect([g.p.x, g.p.y]).toEqual(was);
  });
});
