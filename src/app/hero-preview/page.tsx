import type { Metadata } from "next";
import HeroScene from "@/features/hero/hero-scene";

export const metadata: Metadata = {
  title: "Hero scene preview",
  robots: { index: false, follow: false },
};

/** Preview of the hero scene until it moves onto the home page; hidden from search engines. */
export default function HeroPreviewPage() {
  return <HeroScene />;
}
