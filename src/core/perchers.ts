// Animals that have a place and stay on it: a hen on a post, seals on their
// rocks, herons, gulls. What the game, the pictures and the editor have to agree
// on; what each of them does there is in src/game/perchers.ts, what it looks
// like in src/platform/art/perched.ts.

/** Kinds of the entity "critter" that live like this, with the names of their pictures in order. The first is how it sits when nothing happens. */
export const PERCHER_POSES = {
  // On a post, on a roof.
  hen_perch: ['sit', 'back', 'front', 'shift', 'flap1', 'flap2'],
  // The grey one with the raised neck, and the small one on its back.
  seal: ['sit', 'blink', 'up', 'front', 'tail', 'scratch1', 'scratch2'],
  seal_pup: ['sit', 'blink', 'wave1', 'wave2', 'front', 'curl', 'tail'],
  // They look down at something before their feet. The second one stands in the water and fishes there.
  heron: ['sit', 'low', 'up', 'back', 'foot', 'wings'],
  heron_fisher: ['sit', 'low', 'up', 'back', 'foot', 'wings', 'stab', 'gulp'],
  // On the sand, and on a post.
  gull: ['sit', 'back', 'front', 'peck', 'step1', 'step2', 'fly1', 'fly2'],
  gull_post: ['sit', 'back', 'front', 'preen', 'cry', 'wings1', 'wings2'],
} as const;
export type PercherKind = keyof typeof PERCHER_POSES;
export type PoseOf<K extends PercherKind> = (typeof PERCHER_POSES)[K][number];
export const PERCHER_KINDS = Object.keys(PERCHER_POSES) as PercherKind[];
