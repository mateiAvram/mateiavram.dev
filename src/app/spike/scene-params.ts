/** Camera, black hole and quality settings shared by the shader and the comet layer. */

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
 * Scene geometry, matching the storyboard's arrival frame at the start of the scroll.
 * The black hole is traced as seen from `virtualDistance` (where the ring hugs the shadow)
 * and magnified by `magnification`, so it is "very far away but very big".
 */
export const SCENE = {
  fovStart: deg(62),
  fovEnd: deg(56),
  pitchStart: deg(7.9),
  pitchEnd: deg(-40),
  bhElevation: deg(-1),
  horizonDip: deg(3.9),
  reflectionLift: deg(2),
  magnification: 6,
  virtualDistance: 25,
} as const;

/** Clamps x to [0, 1]. */
const clamp01 = (x: number): number => Math.min(Math.max(x, 0), 1);

/** Smooth 0-to-1 ramp between edge0 and edge1. */
function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/** Vertical field of view for a scroll progress between 0 and 1 (the camera eases forward). */
export function fovAt(progress: number): number {
  return SCENE.fovStart + (SCENE.fovEnd - SCENE.fovStart) * clamp01(progress);
}

/** Camera pitch for a scroll progress: level at first, then tilting down towards the lake. */
export function pitchAt(progress: number): number {
  return (
    SCENE.pitchStart +
    (SCENE.pitchEnd - SCENE.pitchStart) * smoothstep(0.3, 1, progress)
  );
}
