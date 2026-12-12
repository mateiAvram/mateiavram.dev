"use client";

import { QUALITY_LEVELS, QUALITY_NAMES } from "./quality";
import { useQuality } from "./quality-store";

/** Small segmented control where the visitor picks the scene's rendering quality. */
export default function QualityControl() {
  const [quality, setQuality] = useQuality();
  return (
    <div
      role="radiogroup"
      aria-label="Quality"
      className="fixed right-4 bottom-4 flex gap-1 rounded-full border border-white/15 bg-black/55 p-1 text-sm text-white backdrop-blur"
    >
      {QUALITY_NAMES.map((name) => (
        <label
          key={name}
          className="cursor-pointer rounded-full px-3 py-1.5 has-checked:bg-white/15 has-focus-visible:outline-2 has-focus-visible:outline-white"
        >
          <input
            type="radio"
            name="hero-quality"
            value={name}
            checked={quality === name}
            onChange={() => {
              setQuality(name);
            }}
            className="sr-only"
          />
          {QUALITY_LEVELS[name].label}
        </label>
      ))}
    </div>
  );
}
