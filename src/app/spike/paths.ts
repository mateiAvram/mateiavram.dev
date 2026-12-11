/**
 * Paths for the infall streams and the comet, taken from the storyboard's arrival frame.
 * Infall points are in "shadow units": relative to the black hole's centre, divided by its
 * shadow radius, y up. The comet path is in storyboard pixels (1280x720, y down).
 */

/** A 2D point. */
export type Vec2 = readonly [number, number];

const CENTER: Vec2 = [640, 465];
const SHADOW_PX = 370;
const RING_PX = 400;

/** Storyboard pixel to shadow units. */
const toShadow = (p: Vec2): Vec2 => [
  (p[0] - CENTER[0]) / SHADOW_PX,
  (CENTER[1] - p[1]) / SHADOW_PX,
];

/** Point on the ring at a math angle in degrees (counter-clockwise), in storyboard pixels. */
function onRing(deg: number): Vec2 {
  const a = (deg * Math.PI) / 180;
  return [CENTER[0] + RING_PX * Math.cos(a), CENTER[1] - RING_PX * Math.sin(a)];
}

/** Control point before a ring join, so a curve meets the ring tangentially (clockwise). */
function tangentControl(joinDeg: number, dist: number): Vec2 {
  const j = onRing(joinDeg);
  const a = (joinDeg * Math.PI) / 180;
  return [j[0] - Math.sin(a) * dist, j[1] - Math.cos(a) * dist];
}

/** Point on a cubic Bezier curve. */
function cubic(p0: Vec2, p1: Vec2, p2: Vec2, p3: Vec2, t: number): Vec2 {
  const u = 1 - t;
  const w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t] as const;
  return [
    w[0] * p0[0] + w[1] * p1[0] + w[2] * p2[0] + w[3] * p3[0],
    w[0] * p0[1] + w[1] * p1[1] + w[2] * p2[1] + w[3] * p3[1],
  ];
}

/** A stream that rises from the terrain, joins the ring and rides it clockwise to the end angle. */
function ringStream(
  start: Vec2,
  c1: Vec2,
  joinDeg: number,
  ctrlDist: number,
  endDeg: number,
): Vec2[] {
  const join = onRing(joinDeg);
  const c2 = tangentControl(joinDeg, ctrlDist);
  const pts: Vec2[] = [];
  for (let i = 0; i <= 40; i++) pts.push(cubic(start, c1, c2, join, i / 40));
  for (let i = 1; i <= 24; i++)
    pts.push(onRing(joinDeg + ((endDeg - joinDeg) * i) / 24));
  return pts.map(toShadow);
}

/** A stream that crosses in front of the black disk in an outward arc and ends at the convergence point. */
function crossingStream(start: Vec2, c1: Vec2, c2: Vec2): Vec2[] {
  const end = onRing(CONVERGE_DEG);
  const pts: Vec2[] = [];
  for (let i = 0; i <= 48; i++) pts.push(cubic(start, c1, c2, end, i / 48));
  return pts.map(toShadow);
}

/** Angle on the ring where every stream converges: low on the right, near the horizon. */
const CONVERGE_DEG = 7;

/** The infall streams, as polylines in shadow units. */
export const INFALL_PATHS: readonly (readonly Vec2[])[] = [
  ringStream([150, 508], [140, 400], 122, 150, CONVERGE_DEG),
  ringStream([205, 506], [205, 410], 142, 110, CONVERGE_DEG),
  ringStream([1210, 512], [1255, 360], 16, 95, CONVERGE_DEG),
  ringStream([1150, 508], [1185, 430], 12, 60, CONVERGE_DEG),
  crossingStream([300, 478], [390, 250], [800, 150]),
  crossingStream([470, 470], [600, 320], [900, 270]),
];

/** Point at fraction t (0 to 1) of a polyline's length. */
export function pointAt(path: readonly Vec2[], t: number): Vec2 {
  const first = path[0];
  if (first === undefined) throw new Error("pointAt: empty path");
  let total = 0;
  for (let i = 1; i < path.length; i++)
    total += dist(path[i - 1] ?? first, path[i] ?? first);
  let target = Math.min(Math.max(t, 0), 1) * total;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1] ?? first;
    const b = path[i] ?? first;
    const d = dist(a, b);
    if (target <= d && d > 0) {
      const f = target / d;
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
    }
    target -= d;
  }
  return path[path.length - 1] ?? first;
}

/** Distance between two points. */
function dist(a: Vec2, b: Vec2): number {
  return Math.hypot(b[0] - a[0], b[1] - a[1]);
}

const COMET_P0: Vec2 = [1030, 96];
const COMET_P1: Vec2 = [900, 170];
const COMET_P2: Vec2 = [640, 600];

/** The comet's position (storyboard pixels) and its direction of travel at fraction t of its path. */
export function cometAt(t: number): { pos: Vec2; dir: Vec2 } {
  const u = 1 - t;
  const pos: Vec2 = [
    u * u * COMET_P0[0] + 2 * u * t * COMET_P1[0] + t * t * COMET_P2[0],
    u * u * COMET_P0[1] + 2 * u * t * COMET_P1[1] + t * t * COMET_P2[1],
  ];
  const dir: Vec2 = [
    2 * u * (COMET_P1[0] - COMET_P0[0]) + 2 * t * (COMET_P2[0] - COMET_P1[0]),
    2 * u * (COMET_P1[1] - COMET_P0[1]) + 2 * t * (COMET_P2[1] - COMET_P1[1]),
  ];
  return { pos, dir };
}
