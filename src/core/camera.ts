// Camera maths: follow a target, clamp to the map, land on whole pixels.

export interface Camera {
  x: number;
  y: number;
}

function axis(target: number, view: number, extent: number): number {
  // Maps smaller than the viewport are centred instead of clamped.
  if (extent <= view) return Math.round((extent - view) / 2);
  const raw = Math.round(target - view / 2);
  return Math.max(0, Math.min(extent - view, raw));
}

/**
 * Top-left of the viewport (integer pixels) for a camera centred on the
 * target point, clamped so it never shows outside the map.
 */
export function cameraFor(
  targetX: number,
  targetY: number,
  viewW: number,
  viewH: number,
  mapW: number,
  mapH: number,
): Camera {
  return { x: axis(targetX, viewW, mapW), y: axis(targetY, viewH, mapH) };
}
