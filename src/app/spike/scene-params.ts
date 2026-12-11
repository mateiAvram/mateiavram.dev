/** Camera, black hole and quality settings shared by the shader and the screen-space layers. */

/** Converts degrees to radians. */
const deg = (d: number): number => (d * Math.PI) / 180;

/** Rendering budget for one quality level. */
export interface QualityLevel {
  readonly dpr: number;
  readonly steps: number;
  readonly particles: number;
}

/** Quality levels selectable with `?q=low|medium|high`. */
export const QUALITY = {
  low: { dpr: 0.5, steps: 90, particles: 1500 },
  medium: { dpr: 0.75, steps: 150, particles: 4000 },
  high: { dpr: 1, steps: 240, particles: 8000 },
} as const satisfies Record<string, QualityLevel>;

/** Name of a quality level. */
export type QualityName = keyof typeof QUALITY;

/** Reads the quality level from a URL query string; defaults to high. */
export function parseQuality(search: string): QualityName {
  const q = new URLSearchParams(search).get("q");
  return q === "low" || q === "medium" ? q : "high";
}

/** Scene geometry, tuned so the frame matches the storyboard's arrival frame. */
export const SCENE = {
  fovStart: deg(62),
  fovEnd: deg(56),
  pitch: deg(7.9),
  bhDistance: 4.33,
  bhElevation: deg(-2.05),
  horizonDip: deg(3.9),
  reflectionLift: deg(2),
} as const;

/** Vertical field of view for a scroll progress between 0 and 1 (the camera eases forward). */
export function fovAt(progress: number): number {
  const p = Math.min(Math.max(progress, 0), 1);
  return SCENE.fovStart + (SCENE.fovEnd - SCENE.fovStart) * p;
}

/** Where the black hole's shadow sits on screen, in NDC height units (y up). */
export function blackHoleOnScreen(fov: number): {
  centerY: number;
  radiusY: number;
} {
  const t = Math.tan(fov / 2);
  const d = SCENE.bhDistance;
  const sinAlpha = (1.5 * Math.sqrt(3) * Math.sqrt(1 - 1 / d)) / d;
  return {
    centerY: Math.tan(SCENE.bhElevation - SCENE.pitch) / t,
    radiusY: Math.tan(Math.asin(sinAlpha)) / t,
  };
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
