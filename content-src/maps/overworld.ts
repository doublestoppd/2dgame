// The overworld of Aldermere: 160 x 108 tiles, a sheet of 16 x 12 screens of
// 10 x 9. The screens are written by hand in content-src/world/regions/; this
// file only assembles them and refuses to build a world with mistakes in it.
// How to write a screen: content-src/world/README.md.

import type { GameMap } from '../../src/core/mapFormat';
import { composeWorld, report } from '../world/compose';
import { REGIONS } from '../world/regions';

export default function overworld(): GameMap {
  const world = composeWorld(Object.values(REGIONS));
  const errors = world.problems.filter((p) => !p.warning);
  if (errors.length > 0) throw new Error(`the overworld has ${errors.length} mistakes:\n${report(errors)}`);
  if (world.standIns.length > 0) console.log(`overworld: ${world.standIns.length} screens are still stand-ins`);
  return world.map;
}
