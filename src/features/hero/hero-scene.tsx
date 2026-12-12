"use client";

import "lenis/dist/lenis.css";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { useEffect, useRef, useSyncExternalStore } from "react";
import QualityControl from "./quality-control";
import { QualityProvider, useQuality } from "./quality-store";
import SceneCanvas from "./scene-canvas";

let webgl2Support: boolean | undefined;

/** Whether this browser can create a WebGL2 context; checked once per page, the probe context is released. */
function detectWebGL2(): boolean {
  if (webgl2Support === undefined) {
    const probe = document.createElement("canvas").getContext("webgl2");
    webgl2Support = probe !== null;
    probe?.getExtension("WEBGL_lose_context")?.loseContext();
  }
  return webgl2Support;
}

/** No-op subscription: WebGL2 support doesn't change while the page is open. */
const subscribeNever = () => () => undefined;

/** The scrollable scene: smooth scrolling drives the camera; the visitor picks the quality. */
function ScrollingScene() {
  const [quality] = useQuality();
  const progress = useRef(0);
  const track = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = track.current;
    if (el === null) return;
    gsap.registerPlugin(ScrollTrigger);
    const lenis = new Lenis({ lerp: 0.08 });
    lenis.on("scroll", () => {
      ScrollTrigger.update();
    });
    const tick = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    const trigger = ScrollTrigger.create({
      trigger: el,
      start: "top top",
      end: "bottom bottom",
      onUpdate: (self) => {
        progress.current = self.progress;
      },
    });
    return () => {
      trigger.kill();
      gsap.ticker.remove(tick);
      gsap.ticker.lagSmoothing(500, 33);
      lenis.destroy();
    };
  }, []);

  return (
    <div ref={track} className="relative h-[700vh] bg-[#05070f]">
      <div className="fixed inset-0">
        <SceneCanvas quality={quality} progress={progress} />
      </div>
      <QualityControl />
    </div>
  );
}

/**
 * The hero scene, or a short note when the browser can't render it (no WebGL2). During prerendering
 * and hydration support is unknown, so only the dark background shows until the browser has checked.
 */
export default function HeroScene() {
  const webgl2 = useSyncExternalStore<boolean | null>(
    subscribeNever,
    detectWebGL2,
    () => null,
  );
  if (webgl2 === null) return <div className="fixed inset-0 bg-[#05070f]" />;
  if (!webgl2) {
    return (
      <p role="status" className="p-8 text-[#d3d5db]">
        This browser can&apos;t show the 3D scene: it needs WebGL 2.
      </p>
    );
  }
  return (
    <QualityProvider>
      <ScrollingScene />
    </QualityProvider>
  );
}
