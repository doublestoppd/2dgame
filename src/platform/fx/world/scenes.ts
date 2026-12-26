// Scenes of the living world for the preview (dev only): one walk per region.

import type { Mood } from '../ambience';
import type { Scene } from '../scenes';
import { release } from './life';
import { setRain, setSandstorm } from './sky';
import { gustIn } from './wind';

const place = (at: [number, number], more: Partial<Scene> = {}, walk: [number, number, number, number] = [0, 0, 0, 0], id = 'overworld', spawn = 'start'): Scene => ({
  map: { id, spawn, at }, from: 0, cells: 8, crop: [160, 144], focus: (s) => ({ x: s.g.cam.x + 80, y: s.g.cam.y + 72 }), ...more,
  setup(s) {
    setRain(false);
    setSandstorm(false);
    gustIn(30);
    more.setup?.(s);
  },
  run(s, t) {
    s.g.save.hp = 6;
    s.g.p.grace = 1;
    if (t >= walk[2] && t < walk[3]) s.hold(walk[0], walk[1]);
    more.run?.(s, t);
  },
});
const late = (mood: Mood, sc: Scene): Scene => ({ ...sc, mood });

export const WORLD_SCENES: Record<string, Scene> = {
  w_dawn: late('dawn', place([66, 85])),
  w_storm: late('storm', place([84, 95], { setup: () => setRain(true) })),
  w_wade2: place([64, 104], { crop: [80, 64], focus: undefined, cells: 16 }, [1, 0, 0, 999]),
  w_prints2: place([75, 32], { crop: [96, 72], focus: undefined, cells: 8 }, [0, -1, 0, 999]),
  w_swim: place([85, 77], { crop: [96, 72], focus: undefined, cells: 24 }, [0, -1, 0, 999]),
  w_mud: place([25, 88], { crop: [96, 72], focus: undefined, cells: 8 }, [1, 0, 0, 999]),
  w_ashprints: place([146, 80], { crop: [96, 72], focus: undefined, cells: 8 }, [1, 0, 0, 999]),
  w_dog: place([53, 66], { dog: true, crop: [96, 72], focus: undefined, cells: 8 }, [1, 0, 0, 999]),
  w_gale: place([53, 66], { crop: [128, 80], focus: undefined, cells: 16, run: (s, t) => { s.g.save.spell = 'gale'; if (t === 5) s.hold(1, 0, 'spell'); } }),
  w_sandstorm: place([135, 50], { setup: () => setSandstorm(true) }),
  w_puddles: place([64, 85], { from: 500, cells: 4, setup: () => setRain(true) }, [1, 0, 480, 700]),
  w_grass: place([53, 66], { crop: [80, 64], focus: undefined, cells: 16 }, [1, 0, 0, 999]),
  w_breach: place([94, 88]),
  w_breachdusk: late('evening', place([94, 88])),
  w_sandprints: place([142, 67], { cells: 8, crop: [96, 72], focus: undefined }, [1, 0, 0, 90]),
  w_deep: place([51, 68], { cells: 8, crop: [96, 72], focus: undefined }, [0, 1, 0, 24]),
  w_tree: place([45, 91], { cells: 8, crop: [96, 72], focus: undefined, facing: 'up', run: (s, t) => { if (t === 8) s.g.emit('tap', s.g.p.x + 5, s.g.p.y - 14, { mat: 'wood', who: 'thing', dy: -1, tick: s.g.feel.tick + 1 }); } }),
  w_snowtree: place([64, 14], { cells: 8, crop: [96, 72], focus: undefined, facing: 'up', run: (s, t) => { if (t === 8) s.g.emit('tap', s.g.p.x + 5, s.g.p.y - 14, { mat: 'wood', who: 'thing', dy: -1, tick: s.g.feel.tick + 1 }); } }),
  w_wind: place([64, 67], { crop: [96, 72], cells: 8 }),
  w_wade: place([82, 75], { crop: [80, 64], focus: undefined, cells: 16 }, [1, 0, 0, 999]),
  w_prints: place([61, 2], { crop: [96, 72], focus: undefined }, [1, 0, 0, 90]),
  w_shore: place([84, 95], { crop: [80, 64], focus: undefined, cells: 8 }, [0, 0, 0, 0]),
  w_rain: place([55, 77], { setup: () => setRain(true) }),
  w_marshrain: place([14, 78], { setup: () => setRain(true) }),
  w_birds: place([53, 77], { crop: [96, 72], cells: 24, focus: undefined, setup: (s) => release('sparrow', [[s.g.p.x + 56, s.g.p.y + 6], [s.g.p.x + 68, s.g.p.y - 2], [s.g.p.x + 64, s.g.p.y + 14]]) }, [1, 0, 0, 999]),
  w_evening: late('evening', place([66, 85])),
  w_night: late('night', place([66, 85])),
  w_willow: place([95, 95]),
  w_coast: place([75, 104]),
  w_town: place([65, 86]),
  w_plains: place([55, 77]),
  w_plainsmeadow: place([55, 67]),
  w_woods: place([35, 32]),
  w_woodpath: place([15, 49]),
  w_lake: place([105, 76]),
  w_lakeisle: place([83, 77]),
  w_mountain: place([104, 23]),
  w_snow: place([75, 31]),
  w_snowice: place([56, 5]),
  w_snowtown: place([65, 23]),
  w_desert: place([135, 50]),
  w_desert2: place([155, 67]),
  w_ash: place([145, 86]),
  w_lava: place([145, 78]),
  w_marsh: place([15, 77]),
  w_marsh2: place([26, 86]),
  w_mire: place([34, 95]),
  w_temple: place([145, 23]),
  w_temple2: place([155, 14]),
  w_falls: place([25, 58]),
  w_bank: place([82, 86]),
  w_wb_home: place([1, 2], {}, [0, 0, 0, 0], 'wb_home', 'morning'),
  w_sw_inn: place([5, 8], {}, [0, 0, 0, 0], 'sw_inn', 'door'),
  w_em_forge: place([5, 7], {}, [0, 0, 0, 0], 'em_forge', 'door'),
  w_cave_01: place([4, 7], {}, [0, 0, 0, 0], 'cave_01', 'door'),
  w_cave_05: place([4, 7], {}, [0, 0, 0, 0], 'cave_05', 'door'),
  w_cave_07: place([4, 7], {}, [0, 0, 0, 0], 'cave_07', 'door'),
  w_cave_03: place([4, 7], {}, [0, 0, 0, 0], 'cave_03', 'door'),
  w_d01_f1: place([25, 52], {}, [0, 0, 0, 0], 'd01_f1', 'entrance'),
  w_d02_f1: place([25, 34], {}, [0, 0, 0, 0], 'd02_f1', 'entrance'),
  w_d03_f1: place([2, 16], {}, [0, 0, 0, 0], 'd03_f1', 'down_a'),
  w_d04_f2: place([13, 20], {}, [0, 0, 0, 0], 'd04_f2', 'f2_down'),
  w_d05_f1: place([36, 4], {}, [0, 0, 0, 0], 'd05_f1', 'f1_lift'),
  w_d06_f1: place([35, 15], {}, [0, 0, 0, 0], 'd06_f1', 'f1_down'),
  w_d07_f1: place([14, 2], {}, [0, 0, 0, 0], 'd07_f1', 'up_a'),
  w_d08_f1: place([24, 4], {}, [0, 0, 0, 0], 'd08_f1', 'f1_up'),
  w_veil: place([20, 32], {}, [0, 0, 0, 0], 'veil', 'entrance'),
};
export { late, place, release, setRain };
