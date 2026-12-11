"use client";

import "lenis/dist/lenis.css";
import { Canvas } from "@react-three/fiber";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { useEffect, useRef, useSyncExternalStore } from "react";
import SceneLayers from "./scene-layers";
import { parseQuality, QUALITY } from "./scene-params";

/** No-op subscription: the query string doesn't change while the page is open. */
const subscribeNever = () => () => undefined;

/** Prototype page: the scrollable hero scene, a text overlay and an fps counter. */
export default function SpikeScene() {
  const search = useSyncExternalStore(
    subscribeNever,
    () => window.location.search,
    () => null,
  );
  const quality = search === null ? null : parseQuality(search);
  const progress = useRef(0);
  const track = useRef<HTMLDivElement>(null);
  const overlay = useRef<HTMLDivElement>(null);
  const hud = useRef<HTMLParagraphElement>(null);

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
        if (overlay.current !== null) {
          overlay.current.style.opacity = String(
            1 - Math.min(Math.max((self.progress - 0.05) / 0.25, 0), 1),
          );
        }
      },
    });
    return () => {
      trigger.kill();
      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  }, []);

  useEffect(() => {
    let frames = 0;
    let last = performance.now();
    let id = 0;
    const loop = (now: number) => {
      frames++;
      if (now - last >= 500) {
        const fps = (frames * 1000) / (now - last);
        frames = 0;
        last = now;
        if (hud.current !== null) {
          hud.current.textContent = `${fps.toFixed(0)} fps · ${quality ?? "…"} · ${(progress.current * 100).toFixed(0)}%`;
        }
      }
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(id);
    };
  }, [quality]);

  return (
    <div ref={track} className="relative h-[400vh] bg-[#05070f] text-[#ece9e4]">
      <div className="fixed inset-0">
        {quality !== null && (
          <Canvas
            dpr={QUALITY[quality].dpr * Math.min(window.devicePixelRatio, 2)}
            gl={{
              antialias: false,
              alpha: false,
              powerPreference: "high-performance",
            }}
            flat
            linear
          >
            <SceneLayers quality={quality} progress={progress} />
          </Canvas>
        )}
      </div>

      <div
        ref={overlay}
        className="fixed bottom-[7vh] left-[6vw] flex max-w-md flex-col gap-3"
      >
        <h1 className="text-5xl font-semibold tracking-tight">Matei Avram</h1>
        <p className="text-base text-[#d3d5db]">
          Full-stack engineer — React, Next.js, NestJS, Azure
        </p>
        <p className="self-start rounded-full border border-[#ffd28a80] bg-[#08080c8c] px-3 py-1 text-sm text-[#ffd28a]">
          Open to full-time or 0.8 FTE roles
        </p>
        <div className="flex gap-3">
          <a
            href="#contact"
            className="rounded-lg bg-[#ffb45c] px-5 py-3 font-medium text-[#140b02]"
          >
            Get in touch
          </a>
          <a
            href="#cv"
            className="rounded-lg border border-[#ece9e466] bg-[#08080c8c] px-5 py-3 font-medium"
          >
            Download CV
          </a>
        </div>
      </div>

      <p
        ref={hud}
        className="fixed top-3 right-3 rounded bg-black/60 px-2 py-1 font-mono text-xs text-white"
      />
    </div>
  );
}
