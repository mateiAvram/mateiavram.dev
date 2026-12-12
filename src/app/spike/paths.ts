/** The comet's path in storyboard pixels (1280x720 frame, y down): from outside the top of the frame to the lake. */

/** A 2D point. */
export type Vec2 = readonly [number, number];

const COMET_P0: Vec2 = [1420, -230];
const COMET_P1: Vec2 = [1010, 130];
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
