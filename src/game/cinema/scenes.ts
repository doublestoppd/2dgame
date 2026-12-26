// Every scene in src/content/scenes. A file's default export is one scene or a list of them.
import type { SceneDef } from './types';

const files = import.meta.glob('../../content/scenes/**/*.{ts,json}', { eager: true, import: 'default' }) as Record<string, SceneDef | SceneDef[]>;

export const SCENES: Record<string, SceneDef> = {};
for (const def of Object.values(files).flat()) SCENES[def.id] = def;
