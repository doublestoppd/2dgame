// Something small that lives on a screen and takes notice of the hero: it hops
// into the water, flies up, scuttles off or flutters round him (the rules are
// in src/game/critters.ts). For the early screens above all, where somebody
// who goes his own way should find that the place has noticed him. Tiles are
// counted inside the screen.

type Life = readonly [kind: 'frog' | 'bird' | 'crab' | 'butterfly', x: number, y: number];

export const LIFE: Readonly<Record<string, readonly Life[]>> = {
  // home, and the way to the lake
  H9: [['bird', 3, 5], ['bird', 6, 6]],
  H10: [['butterfly', 4, 6], ['bird', 2, 5]],
  G10: [['bird', 7, 6], ['bird', 6, 7]],
  H11: [['frog', 6, 4]],
  I10: [['frog', 3, 3], ['butterfly', 8, 2], ['bird', 1, 6]],
  // the south
  E10: [['bird', 4, 6], ['bird', 8, 6], ['butterfly', 1, 4]],
  K10: [['crab', 7, 5]],
  L10: [['bird', 2, 6], ['bird', 1, 4]],
  I11: [['frog', 5, 4], ['frog', 3, 3]],
  J12: [['crab', 2, 4], ['crab', 5, 1]],
  I12: [['crab', 8, 4], ['bird', 1, 4]],
  F12: [['crab', 3, 6], ['crab', 6, 6], ['bird', 1, 4], ['bird', 7, 3]],
  // the crossroads and the plains
  F9: [['butterfly', 8, 3], ['bird', 3, 3]],
  G7: [['butterfly', 3, 7], ['bird', 5, 6]],
  G8: [['butterfly', 7, 1], ['bird', 1, 2]],
  J5: [['bird', 2, 5], ['bird', 3, 1]],
  // the woods
  C3: [['frog', 2, 4], ['bird', 8, 5]],
  C4: [['frog', 6, 2], ['frog', 6, 5]],
  C5: [['frog', 6, 5], ['butterfly', 8, 3]],
  D7: [['bird', 6, 5], ['bird', 7, 4]],
  E5: [['frog', 2, 2], ['frog', 7, 1]],
  F4: [['bird', 2, 4], ['bird', 1, 5]],
  // the lake and the mountains
  I7: [['crab', 3, 5], ['crab', 2, 4]],
  I8: [['crab', 2, 5], ['frog', 3, 7]],
  J9: [['frog', 5, 5], ['frog', 1, 2]],
  M7: [['crab', 8, 5], ['bird', 1, 5]],
  J4: [['bird', 8, 4], ['bird', 6, 5]],
  K5: [['bird', 5, 4], ['bird', 4, 7]],
  L6: [['bird', 2, 5], ['bird', 3, 5]],
};
