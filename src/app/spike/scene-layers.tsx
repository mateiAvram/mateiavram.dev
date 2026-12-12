"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";
import { heroFragmentShader, heroVertexShader } from "./hero-shader";
import { cometFragmentShader, cometVertexShader } from "./layer-shaders";
import { cometAt } from "./paths";
import {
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

/** Camera zoom relative to the start of the scroll (the field of view narrows as you scroll). */
function zoomAt(progress: number): number {
  return Math.tan(SCENE.fovStart / 2) / Math.tan(fovAt(progress) / 2);
}

/** Full-screen ray-traced background: sky, black hole, disk with spiral arm, planet, mountains and lake. */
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
    const t = Math.min(Math.max((progress.current - 0.02) / 0.88, 0), 1);
    const { pos, dir } = cometAt(t);
    const head = storyboardToNdc(pos[0], pos[1], aspect, zoom);
    const angle = Math.atan2(dir[1], -dir[0]);
    const half = (0.55 + 0.95 * t * t) * zoom;
    const center = new THREE.Vector2(
      head[0] + (0.85 * half * Math.cos(angle)) / aspect,
      head[1] + 0.85 * half * Math.sin(angle),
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
      <Comet progress={progress} />
    </>
  );
}
