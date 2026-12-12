"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";
import { heroFragmentShader, heroVertexShader } from "./hero-shader";
import { cometFragmentShader, cometVertexShader } from "./layer-shaders";
import { cometAt, project } from "./paths";
import {
  fovAt,
  pitchAt,
  QUALITY,
  SCENE,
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
      uPitch: { value: SCENE.pitchStart },
      uPitch0: { value: SCENE.pitchStart },
      uFov0: { value: SCENE.fovStart },
      uMag: { value: SCENE.magnification },
      uVirtDist: { value: SCENE.virtualDistance },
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
    setUniform(m, "uPitch", pitchAt(progress.current));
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

/** The comet: a 3D object falling towards the lake as you scroll; perspective makes it grow. */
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
    const p = progress.current;
    const aspect = size.width / size.height;
    const pitch = pitchAt(p);
    const fov = fovAt(p);
    const t = Math.min(Math.max((p - 0.02) / 0.93, 0), 1);
    const { pos, dir, tail } = cometAt(t);
    const end = [
      pos[0] - dir[0] * tail,
      pos[1] - dir[1] * tail,
      pos[2] - dir[2] * tail,
    ] as const;
    const head = project(pos, pitch, fov, aspect);
    const back = project(end, pitch, fov, aspect);
    if (head === null || back === null) {
      setUniform(m, "uHalf", 0);
      return;
    }
    const vx = (back[0] - head[0]) * aspect;
    const vy = back[1] - head[1];
    const angle = Math.atan2(vy, vx);
    const half = Math.min(Math.max(Math.hypot(vx, vy) / 1.85, 0.04), 1.6);
    setUniform(
      m,
      "uCenter",
      new THREE.Vector2(
        head[0] + (0.85 * half * Math.cos(angle)) / aspect,
        head[1] + 0.85 * half * Math.sin(angle),
      ),
    );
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
