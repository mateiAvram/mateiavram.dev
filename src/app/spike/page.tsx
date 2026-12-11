import type { Metadata } from "next";
import SpikeScene from "./spike-scene";

export const metadata: Metadata = {
  title: "Hero scene prototype",
  robots: { index: false, follow: false },
};

/** Throwaway prototype of the hero scene; not linked from the site. */
export default function SpikePage() {
  return <SpikeScene />;
}
