/** Camera, black hole and quality settings shared by the shader and the screen-space layers. */

/** Converts degrees to radians. */
const deg = (d: number): number => (d * Math.PI) / 180;

/** Rendering budget for one quality level. */
export interface QualityLevel {
  readonly dpr: number;
  readonly steps: number;
}

/** Quality levels selectable with `?q=low|medium|high`. */
export const QUALITY = {
  low: { dpr: 0.5, steps: 90 },
  medium: { dpr: 0.75, steps: 150 },
  high: { dpr: 1, steps: 240 },
} as const satisfies Record<string, QualityLevel>;

/** Name of a quality level. */
export type QualityName = keyof typeof QUALITY;

/** Reads the quality level from a URL query string; defaults to high. */
export function parseQuality(search: string): QualityName {
  const q = new URLSearchParams(search).get("q");
  return q === "low" || q === "medium" ? q : "high";
}

/**
 * Scene geometry. The black hole sits further back than in the storyboard (smaller shadow, tighter ring),
 * the planet curves more, and the camera pitch keeps the horizon at the storyboard's height.
 */
export const SCENE = {
  fovStart: deg(62),
  fovEnd: deg(56),
  pitch: deg(5.3),
  bhDistance: 7.5,
  bhElevation: deg(-4.65),
  horizonDip: deg(6.5),
  reflectionLift: deg(3),
} as const;

/** Vertical field of view for a scroll progress between 0 and 1 (the camera eases forward). */
export function fovAt(progress: number): number {
  const p = Math.min(Math.max(progress, 0), 1);
  return SCENE.fovStart + (SCENE.fovEnd - SCENE.fovStart) * p;
}

/** Maps a storyboard pixel (1280x720 frame) to NDC for a canvas aspect ratio and camera zoom. */
export function storyboardToNdc(
  px: number,
  py: number,
  aspect: number,
  zoom: number,
): [number, number] {
  return [((px - 640) / (360 * aspect)) * zoom, ((360 - py) / 360) * zoom];
}
