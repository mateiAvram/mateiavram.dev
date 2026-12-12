/**
 * The comet as a 3D object in the scene's world (y up, camera looking along -z, planet of radius 1
 * below the camera), so its size on screen comes from perspective and the camera can tilt freely.
 */
import { SCENE } from "./scene-params";

/** A 3D vector. */
export type Vec3 = readonly [number, number, number];

const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a: Vec3, b: Vec3): number =>
  a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const normalize = (a: Vec3): Vec3 => scale(a, 1 / Math.hypot(a[0], a[1], a[2]));

/** Camera height above the planet surface, chosen so the horizon dips by SCENE.horizonDip. */
export const CAMERA_HEIGHT = 1 / Math.cos(SCENE.horizonDip) - 1;
const CAMERA: Vec3 = [0, CAMERA_HEIGHT, 0];

/** Forward and up vectors of the camera for a pitch angle (right is always +x). */
function basis(pitch: number): { fw: Vec3; up: Vec3 } {
  return {
    fw: [0, Math.sin(pitch), -Math.cos(pitch)],
    up: [0, Math.cos(pitch), Math.sin(pitch)],
  };
}

/** World direction through a storyboard pixel (1280x720) for the start camera. */
function storyboardDirection(px: number, py: number): Vec3 {
  const { fw, up } = basis(SCENE.pitchStart);
  const k = 2 * Math.tan(SCENE.fovStart / 2);
  const u = (px - 640) / 720;
  const v = (360 - py) / 720;
  return normalize(add(fw, add(scale([1, 0, 0], u * k), scale(up, v * k))));
}

/** Spherical interpolation between two unit vectors. */
function slerp(a: Vec3, b: Vec3, t: number): Vec3 {
  const theta = Math.acos(Math.min(Math.max(dot(a, b), -1), 1));
  if (theta < 1e-6) return a;
  const s = Math.sin(theta);
  return add(
    scale(a, Math.sin((1 - t) * theta) / s),
    scale(b, Math.sin(t * theta) / s),
  );
}

const TARGET_DIST = CAMERA_HEIGHT / Math.tan(-SCENE.pitchEnd);
const TARGET: Vec3 = [0, -(TARGET_DIST * TARGET_DIST) / 2, -TARGET_DIST];
const TARGET_OFFSET = add(TARGET, scale(CAMERA, -1));
const DIST_END = Math.hypot(
  TARGET_OFFSET[0],
  TARGET_OFFSET[1],
  TARGET_OFFSET[2],
);
const DIST_START = 0.06;
const DIR_START = storyboardDirection(1250, -60);
const DIR_END = normalize(TARGET_OFFSET);

/**
 * The comet at fraction t of its fall: head position, the direction its tail trails in (against its
 * motion across the sky) and the tail length. Seen from the camera it travels from just above the
 * top-right of the storyboard frame to the lake point the camera ends up looking at, while its
 * distance shrinks, so it grows on screen.
 */
export function cometAt(t: number): { pos: Vec3; dir: Vec3; tail: number } {
  const dist = DIST_START * Math.pow(DIST_END / DIST_START, t);
  const d = slerp(DIR_START, DIR_END, t);
  const next = slerp(DIR_START, DIR_END, Math.min(t + 0.002, 1));
  const prev = slerp(DIR_START, DIR_END, Math.max(t - 0.002, 0));
  const motion = normalize(add(next, scale(prev, -1)));
  return {
    pos: add(CAMERA, scale(d, dist)),
    dir: motion,
    tail: dist * (0.22 + 0.9 * t * t),
  };
}

/** Projects a world point to NDC for a camera pitch, field of view and aspect ratio; null if behind. */
export function project(
  p: Vec3,
  pitch: number,
  fov: number,
  aspect: number,
): [number, number] | null {
  const { fw, up } = basis(pitch);
  const d = add(p, scale(CAMERA, -1));
  const z = dot(d, fw);
  if (z <= 1e-6) return null;
  const t = Math.tan(fov / 2);
  return [d[0] / z / t / aspect, dot(d, up) / z / t];
}
