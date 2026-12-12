/** Camera and black hole settings for the hero scene, shared by both render passes. */

import { MathUtils } from "three";

const deg = MathUtils.degToRad;

/**
 * Scene geometry, matching the storyboard's arrival frame at the start of the scroll.
 * The black hole is traced as seen from `virtualDistance` (where the ring hugs the shadow)
 * and magnified by `magnification`, so it looks very far away but very big.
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

/** Vertical field of view for a scroll progress between 0 and 1 (the camera eases forward). */
export function fovAt(progress: number): number {
  return (
    SCENE.fovStart +
    (SCENE.fovEnd - SCENE.fovStart) * MathUtils.clamp(progress, 0, 1)
  );
}

/** Camera pitch for a scroll progress: level at first, then tilting down towards the lake. */
export function pitchAt(progress: number): number {
  return (
    SCENE.pitchStart +
    (SCENE.pitchEnd - SCENE.pitchStart) * MathUtils.smoothstep(progress, 0.3, 1)
  );
}
