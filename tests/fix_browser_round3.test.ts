// Faults seen in the built game in a browser after the third fix round: the
// shop name plate was never drawn, a drop could lie out in deep water, the lit
// first ware was bought by one tap, and touch players were shown key names.
import { describe, expect, it } from 'vitest';
import { TILE } from '../src/core/config';
import { cellIndex, type GameMap } from '../src/core/mapFormat';
import { TERRAIN } from '../src/core/terrain';
import { SCRIPTS, SHOPS } from '../src/game/data';
import type { Draw } from '../src/game/types';
import { HELP_PAGES } from '../src/game/ui';
import { dialogLayout, NAME_PLATE_RISE, THEME } from '../src/game/uikit';
import { drawDialog } from '../src/platform/hud';
import { measureText } from '../src/platform/pixelFont';
import { openMap, shippedMaps, sim, type Sim } from './helpers';

const MAPS = shippedMaps();
interface Words { t: string; x: number; y: number }
const drawnBy = (paint: (d: Draw) => void): Words[] => {
  const out: Words[] = [];
  paint({ time: 0.25, sprite: () => undefined, rect: () => undefined, text: (t, x, y) => void out.push({ t, x, y }) });
  return out;
};
const menu = (s: Sim): string[] => drawnBy((d) => s.g.ui.draw(s.g, d)).map((w) => w.t);

describe('name plate on a choice', () => {
  it('every shop choice draws the shopkeeper, clear of the options, and a tap still picks the row it shows', () => {
    let shops = 0;
    for (const [id, steps] of Object.entries(SCRIPTS)) {
      // Every keeper has words of his own for it, and other ones as things change: each of them is looked at.
      const asks = steps.filter((st) => st[0] === 'choice' && JSON.stringify(st[2]) === '[["Buy","buy"],["Talk","talk"]]');
      if (asks.length === 0) continue;
      shops++;
      for (const choice of asks) {
      const s = sim(openMap());
      s.g.script.start(s.g, [choice, ['label', 'talk'], ['set', 'talked'], ['end'], ['label', 'buy'], ['set', 'bought'], ['end']]);
      s.step(2);
      const words = drawnBy((d) => drawDialog(s.g, d));
      const name = words.find((w) => w.t === choice[3]);
      expect(name, `${id}: no name plate`).toBeDefined();
      const L = dialogLayout(true, 1, 2);
      expect(L.optionsBox!.y + L.optionsBox!.h, id).toBeLessThanOrEqual(L.box.y - NAME_PLATE_RISE);
      expect(name!.x + measureText(name!.t, { bold: true })).toBeLessThanOrEqual(L.box.x + L.box.w);
      // The tap goes to what is drawn: the row that says Buy.
      const buy = words.find((w) => w.t === 'Buy')!;
      s.g.ui.tap(s.g, buy.x + 1, buy.y + 1);
      s.step(3);
      expect(s.g.flags.has('bought'), id).toBe(true);
      expect(s.g.flags.has('talked'), id).toBe(false);
      }
    }
    expect(shops).toBeGreaterThanOrEqual(10);
  });

  it('a choice without a speaker has no plate and keeps its place', () => {
    const plain = dialogLayout(false, 1, 3);
    const named = dialogLayout(true, 2, 4);
    expect(plain.box.y - (plain.optionsBox!.y + plain.optionsBox!.h)).toBe(1);
    expect(named.optionsBox!.y).toBeGreaterThanOrEqual(THEME.margin);
  });
});

describe('drops far from the shore', () => {
  const lake = (): GameMap => {
    const m = openMap(30, 20, 2, 10);
    for (let y = 0; y < 20; y++) for (let x = 6; x < 30; x++) m.collision[cellIndex(m, x, y)] = TERRAIN.deep;
    return m;
  };

  it('an enemy killed 4 to 8 tiles out still leaves its crowns on the shore', () => {
    for (const out of [4, 6, 8]) {
      const s = sim(lake());
      const at = s.g.dropSpot((5 + out) * TILE + 4, 10 * TILE + 4);
      expect(Math.floor((at.x + 4) / TILE), `${out} tiles out`).toBe(5);
      expect(Math.floor((at.y + 4) / TILE)).toBe(10);
    }
  });

  it('a drop is never moved into another room', () => {
    const m = lake();
    m.entities.push({ id: 'west', type: 'room', x: 0, y: 0, w: 8, h: 20, props: {} }, { id: 'east', type: 'room', x: 8, y: 0, w: 22, h: 20, props: {} });
    m.collision[cellIndex(m, 14, 10)] = TERRAIN.floor;
    const s = sim(m);
    // Floor at x = 5 is nearer, but it is in the other room.
    const at = s.g.dropSpot(9 * TILE + 4, 10 * TILE + 4);
    expect(Math.floor((at.x + 4) / TILE)).toBe(14);
  });
});

describe('touch', () => {
  it('the first ware needs two taps although it is lit when the shop opens', () => {
    const id = Object.keys(SHOPS).find((k) => !SHOPS[k]!.stock[0]!.once && SHOPS[k]!.stock[0]!.item.startsWith('item:'))!;
    const price = SHOPS[id]!.stock[0]!.price;
    const s = sim(MAPS, 'overworld', 'start');
    s.g.ui.touch = true;
    s.g.save.crowns = 999;
    const tap = (i: number): void => {
      menu(s);
      const h = s.g.ui.hotRegions.find((r) => r.i === i)!;
      s.g.ui.tap(s.g, h.x + h.w / 2, h.y + h.h / 2);
    };
    s.g.ui.open('shop', id);
    s.step(2);
    expect(s.g.ui.selected).toBe(0);
    tap(0);
    expect(s.g.save.crowns).toBe(999);
    tap(0);
    expect(s.g.save.crowns).toBe(999 - price);
    // Opened again, it asks again.
    s.g.ui.open('none');
    s.g.ui.open('shop', id);
    s.step(2);
    tap(0);
    expect(s.g.save.crowns).toBe(999 - price);
  });

  it('settings and the controls help name no keys', () => {
    const s = sim(MAPS, 'overworld', 'start');
    s.g.ui.touch = true;
    s.g.ui.open('settings', 'pause');
    s.step(2);
    expect(menu(s)).toContain('Tap - or + to change the volume.');
    s.g.ui.open('help');
    s.step(2);
    const keys = HELP_PAGES[0]!.rows[0]![1];
    for (let i = 0; i < 3; i++) {
      const words = menu(s);
      expect(words).not.toContain('Keyboard');
      expect(words).not.toContain('Gamepad');
      expect(words).not.toContain(keys);
      expect(words).toContain(HELP_PAGES[2]!.rows[0]![1]);
      s.press('interact');
    }
    // A key press puts the deck away: every page is offered again.
    s.g.ui.touch = false;
    expect(menu(s)).toEqual(expect.arrayContaining(['Keyboard', 'Gamepad', 'Touch']));
  });
});
