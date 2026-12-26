// All creatures with pictures of their own, collected from the files beside this
// one (each exports `FOES`, and `THINGS` for what they throw and leave behind).
// Sprite ids: en:<id>, en:<id>:bare (coat off), thing:<name>.

import { groundShadow, rim } from '../creatures';
import type { SpriteDef } from '../draw';
import type { FoePainter, ThingPainter } from './kit';

const files = import.meta.glob<{ FOES?: FoePainter[]; THINGS?: ThingPainter[] }>('./*.ts', { eager: true });
const foes = new Map<string, FoePainter>();
const things = new Map<string, ThingPainter>();
for (const [path, m] of Object.entries(files)) {
  for (const f of m.FOES ?? []) {
    if (foes.has(f.id)) throw new Error(`${path}: ${f.id} is painted twice`);
    foes.set(f.id, f);
  }
  for (const t of m.THINGS ?? []) {
    if (things.has(t.id)) throw new Error(`${path}: ${t.id} is painted twice`);
    things.set(t.id, t);
  }
}
export const painterOf = (id: string): FoePainter | undefined => foes.get(id);
export const paintedFoes = (): string[] => [...foes.keys()];
export const paintedThings = (): string[] => [...things.keys()];

export function foeSprite(id: string): SpriteDef | null {
  if (id.startsWith('thing:')) {
    const t = things.get(id.slice(6));
    if (!t) return null;
    return { w: t.w, h: t.h, frames: t.frames, paint: (p, f) => { const post = t.paint(p, f); if (t.rim !== false) rim(p); post?.(); } };
  }
  if (!id.startsWith('en:')) return null;
  const bare = id.endsWith(':bare');
  const f = foes.get(bare ? id.slice(3, -5) : id.slice(3));
  if (!f || (bare && !f.bare)) return null;
  return {
    w: f.w, h: f.h, frames: f.poses.length,
    paint: (p, i) => {
      const pose = f.poses[i]!;
      const post = f.paint(p, pose, bare);
      rim(p);
      post?.();
      if (f.shadow !== 0 && !f.noShadow?.includes(pose)) groundShadow(p, f.w / 2, f.shadow ?? f.w * 0.36);
    },
  };
}
