// Central tunables. Everything here is PROVISIONAL (design spec section 9)
// and may be changed without touching game logic.

/** Native viewport in pixels (provisional 160 x 144, Game Boy Color sized). */
export const VIEW_W = 160;
export const VIEW_H = 144;
/** Tile edge in pixels (provisional 16). */
export const TILE = 16;

/** Fixed simulation rate; independent of display refresh rate. */
export const SIM_HZ = 60;
export const SIM_DT = 1 / SIM_HZ;

export const PLAYER = {
  /** Walk speed in pixels per second (provisional). */
  speed: 64,
  /** Collision hitbox, positioned near the feet of the sprite. */
  hitboxW: 10,
  hitboxH: 8,
  /** Sprite size and where the hitbox sits inside it. */
  spriteW: 16,
  spriteH: 16,
  hitboxOffsetX: 3,
  hitboxOffsetY: 8,
  /** Seconds per walk animation frame. */
  animFrameTime: 0.15,
  /** How far in front of the hitbox centre the interact probe reaches. */
  interactReach: 10,
} as const;

/** Radial dead zone applied to analog sticks and the touch joystick. */
export const STICK_DEADZONE = 0.25;
