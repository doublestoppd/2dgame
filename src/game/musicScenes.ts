// Music for scenes whose scripts do not name any themselves. A script that says ["music", id] is always obeyed; an
// entry here fills in where it asks for nothing (or, with `over`, replaces the one plain word it uses).

export interface SceneMusic {
  piece: string;
  /** Words of the script this entry replaces. Always replaced: nothing asked for, or simply the music of the place. */
  over?: readonly string[];
  /** Seconds of the old music (or silence) before it begins. */
  wait?: number;
  /** Begin only when the figures of a memory (actors called mem_...) have appeared. */
  from?: 'figures';
  /** End when the figures have gone again, or when the player has answered the last question. */
  until?: 'figures' | 'answer';
  /** What follows after that; without it, the music of the place. */
  then?: string;
}

/** Script id -> its music. */
export const SCENE_MUSIC: Record<string, SceneMusic> = {
  // Early morning in the house; when the scene is over the house has its own tune.
  opening_1: { piece: 'dawn' },
  // Oswin falls. The script asks for silence: a breath of it, then one oboe.
  opening_5: { piece: 'sorrow', over: ['none', 'silence'], wait: 1.5 },
  // What the stones remember, after the second, the fourth, the seventh and the eighth.
  story_tier_1: { piece: 'memory', from: 'figures', until: 'figures' },
  story_tier_2: { piece: 'memory', from: 'figures', until: 'figures' },
  story_seven: { piece: 'memory', from: 'figures', until: 'figures' },
  story_tier_4: { piece: 'memory', from: 'figures', until: 'figures' },
  // On the way out of the crypt, with what he has read down there.
  quarrel: { piece: 'quarrel' },
  // By the lake: one lute while he decides, the great tune once he has.
  veil_choice: { piece: 'choice', over: ['ending'], until: 'answer', then: 'ending' },
};
