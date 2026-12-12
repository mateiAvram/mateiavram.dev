/** Quality levels the visitor can choose for the hero scene. */

/** Rendering budget for one quality level. */
export interface QualityLevel {
  /** Name shown in the control. */
  readonly label: string;
  /** Resolution of the main scene relative to the screen; the photon ring is always drawn at full resolution. */
  readonly renderScale: number;
  /** Maximum light-bending steps per pixel. */
  readonly steps: number;
}

/** The three levels, from cheapest to sharpest. */
export const QUALITY_LEVELS = {
  low: { label: "Low", renderScale: 0.5, steps: 90 },
  medium: { label: "Medium", renderScale: 0.75, steps: 150 },
  high: { label: "High", renderScale: 1, steps: 240 },
} as const satisfies Record<string, QualityLevel>;

/** Name of a quality level. */
export type QualityName = keyof typeof QUALITY_LEVELS;

/** Level names in display order. */
export const QUALITY_NAMES: readonly QualityName[] = ["low", "medium", "high"];

/** The level a first-time visitor gets. */
export const DEFAULT_QUALITY: QualityName = "medium";

/** Whether a string (from the URL or storage) names a quality level. */
export function isQualityName(value: string | null): value is QualityName {
  return value === "low" || value === "medium" || value === "high";
}
