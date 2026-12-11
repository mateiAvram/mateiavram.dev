"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";
import { heroFragmentShader, heroVertexShader } from "./hero-shader";
import {
  cometFragmentShader,
  cometVertexShader,
  infallFragmentShader,
  infallVertexShader,
} from "./layer-shaders";
import { cometAt, INFALL_PATHS, pointAt } from "./paths";
import {
  blackHoleOnScreen,
  fovAt,
  QUALITY,
  SCENE,
  storyboardToNdc,
  type QualityName,
} from "./scene-params";

/** Sets a shader uniform, failing loudly if the shader doesn't declare it. */
function setUniform(
  material: THREE.ShaderMaterial,
  name: string,
  value: unknown,
): void {
  const u = material.uniforms[name];
  if (u === undefined) throw new Error(`Uniform ${name} is not declared`);
  u.value = value;
}

/** Small deterministic random generator (mulberry32), so particle layouts are stable between reloads. */
function seededRandom(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Camera zoom relative to the start of the scroll (the field of view narrows as you scroll). */
function zoomAt(progress: number): number {
  return Math.tan(SCENE.fovStart / 2) / Math.tan(fovAt(progress) / 2);
}

/** Full-screen ray-traced background: sky, black hole, disk, ground, ridges and lake. */
function Background({
  quality,
  progress,
}: {
  quality: QualityName;
  progress: RefObject<number>;
}) {
  const material = useRef<THREE.ShaderMaterial>(null);
  const uniforms = useMemo(
    () => ({
      uRes: { value: new THREE.Vector2(1, 1) },
      uTime: { value: 0 },
      uFov: { value: SCENE.fovStart },
      uPitch: { value: SCENE.pitch },
      uBhDist: { value: SCENE.bhDistance },
      uBhElev: { value: SCENE.bhElevation },
      uHorizonDip: { value: SCENE.horizonDip },
      uReflLift: { value: SCENE.reflectionLift },
      uSteps: { value: QUALITY[quality].steps },
    }),
    [quality],
  );

  useFrame(({ clock, size, gl }) => {
    const m = material.current;
    if (m === null) return;
    const dpr = gl.getPixelRatio();
    setUniform(
      m,
      "uRes",
      new THREE.Vector2(size.width * dpr, size.height * dpr),
    );
    setUniform(m, "uTime", clock.elapsedTime);
    setUniform(m, "uFov", fovAt(progress.current));
  });

  return (
    <mesh frustumCulled={false} renderOrder={0}>
      <planeGeometry args={[2, 2]} />
      <shaderMaterial
        ref={material}
        vertexShader={heroVertexShader}
        fragmentShader={heroFragmentShader}
        uniforms={uniforms}
        depthTest={false}
        depthWrite={false}
      />
    </mesh>
  );
}

/** Particles torn from the planet, streaming along the storyboard's paths into the ring. */
function Infall({
  quality,
  progress,
}: {
  quality: QualityName;
  progress: RefObject<number>;
}) {
  const points = useRef<THREE.Points>(null);
  const count = QUALITY[quality].particles;
  const particles = useMemo(() => {
    const rand = seededRandom(7);
    return Array.from({ length: count }, () => ({
      path: Math.floor(rand() * INFALL_PATHS.length),
      phase: rand(),
      speed: 0.035 + rand() * 0.03,
      jitter: (rand() - 0.5) * 0.06,
      size: 1.5 + rand() * 3,
    }));
  }, [count]);
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute(
      "position",
      new THREE.BufferAttribute(new Float32Array(count * 3), 3),
    );
    g.setAttribute("aT", new THREE.BufferAttribute(new Float32Array(count), 1));
    g.setAttribute(
      "aSize",
      new THREE.BufferAttribute(
        new Float32Array(particles.map((p) => p.size)),
        1,
      ),
    );
    return g;
  }, [count, particles]);
  const uniforms = useMemo(() => ({ uDpr: { value: 1 } }), []);

  useFrame(({ clock, size, gl }) => {
    const pts = points.current;
    if (pts === null) return;
    const pos = pts.geometry.getAttribute("position");
    const tAttr = pts.geometry.getAttribute("aT");
    const aspect = size.width / size.height;
    const bh = blackHoleOnScreen(fovAt(progress.current));
    const time = clock.elapsedTime;
    particles.forEach((p, i) => {
      const path = INFALL_PATHS[p.path];
      if (path === undefined) return;
      const t = (p.phase + time * p.speed) % 1;
      const a = pointAt(path, t);
      const b = pointAt(path, Math.min(t + 0.004, 1));
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const off = p.jitter * (1 - t);
      const sx = a[0] - ((b[1] - a[1]) / len) * off;
      const sy = a[1] + ((b[0] - a[0]) / len) * off;
      pos.setXYZ(
        i,
        (sx * bh.radiusY) / aspect,
        bh.centerY + sy * bh.radiusY,
        0,
      );
      tAttr.setX(i, t);
    });
    pos.needsUpdate = true;
    tAttr.needsUpdate = true;
    const mat = pts.material;
    if (mat instanceof THREE.ShaderMaterial)
      setUniform(mat, "uDpr", gl.getPixelRatio());
  });

  return (
    <points
      ref={points}
      geometry={geometry}
      frustumCulled={false}
      renderOrder={1}
    >
      <shaderMaterial
        vertexShader={infallVertexShader}
        fragmentShader={infallFragmentShader}
        uniforms={uniforms}
        transparent
        depthTest={false}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}

/** The comet: follows its path towards the lake as you scroll and grows as it nears the camera. */
function Comet({ progress }: { progress: RefObject<number> }) {
  const material = useRef<THREE.ShaderMaterial>(null);
  const uniforms = useMemo(
    () => ({
      uCenter: { value: new THREE.Vector2(0, 0) },
      uHalf: { value: 0.1 },
      uAngle: { value: 0 },
      uAspect: { value: 1 },
      uTime: { value: 0 },
    }),
    [],
  );

  useFrame(({ clock, size }) => {
    const m = material.current;
    if (m === null) return;
    const aspect = size.width / size.height;
    const zoom = zoomAt(progress.current);
    const t = Math.min(Math.max(progress.current / 0.9, 0), 1) * 0.94;
    const { pos, dir } = cometAt(t);
    const head = storyboardToNdc(pos[0], pos[1], aspect, zoom);
    const angle = Math.atan2(dir[1], -dir[0]);
    const half = (0.12 + 1.3 * Math.pow(t, 2.4)) * zoom;
    const center = new THREE.Vector2(
      head[0] + (0.8 * half * Math.cos(angle)) / aspect,
      head[1] + 0.8 * half * Math.sin(angle),
    );
    setUniform(m, "uCenter", center);
    setUniform(m, "uHalf", half);
    setUniform(m, "uAngle", angle);
    setUniform(m, "uAspect", aspect);
    setUniform(m, "uTime", clock.elapsedTime);
  });

  return (
    <mesh frustumCulled={false} renderOrder={2}>
      <planeGeometry args={[2, 2]} />
      <shaderMaterial
        ref={material}
        vertexShader={cometVertexShader}
        fragmentShader={cometFragmentShader}
        uniforms={uniforms}
        transparent
        depthTest={false}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </mesh>
  );
}

/** Everything drawn inside the WebGL canvas, back to front. */
export default function SceneLayers({
  quality,
  progress,
}: {
  quality: QualityName;
  progress: RefObject<number>;
}) {
  return (
    <>
      <Background quality={quality} progress={progress} />
      <Infall quality={quality} progress={progress} />
      <Comet progress={progress} />
    </>
  );
}
