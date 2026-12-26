// While the overworld is being composed, screens nobody has written yet are
// plain stand-ins. Checks about how a certain screen is drawn ask here whether
// it is finished, and begin to bite by themselves the moment it is.

import { composeWorld } from '../content-src/world/compose';
import { REGIONS } from '../content-src/world/regions';

const standIns = new Set(composeWorld(Object.values(REGIONS)).standIns);
export const authored = (...ids: string[]): boolean => ids.every((id) => !standIns.has(id));
export const allAuthored = standIns.size === 0;
