// Every shot. A file in this folder that exports `SHOTS` is picked up by itself.
import type { Shot } from './shot';

const files = import.meta.glob(['./*.ts', '!./index.ts', '!./view.ts'], { eager: true }) as Record<string, { SHOTS?: readonly Shot[] }>;

export const SHOTS: Record<string, Shot> = {};
for (const m of Object.values(files)) for (const s of m.SHOTS ?? []) SHOTS[s.id] = s;
