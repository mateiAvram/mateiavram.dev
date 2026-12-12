"use client";

import { Canvas, createPortal, useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";
import { QUALITY_LEVELS, type QualityName } from "./quality";
import { fovAt, pitchAt, SCENE } from "./scene-config";
import {
  compositeFragmentShader,
  compositeVertexShader,
} from "./shaders/composite-shader";
import { sceneFragmentShader, sceneVertexShader } from "./shaders/scene-shader";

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

/** Updates a Vector2 uniform in place, so the render loop doesn't allocate every frame. */
function setVector2(
  material: THREE.ShaderMaterial,
  name: string,
  x: number,
  y: number,
): void {
  const v: unknown = material.uniforms[name]?.value;
  if (!(v instanceof THREE.Vector2))
    throw new Error(`Uniform ${name} is not a Vector2`);
  v.set(x, y);
}

/**
 * The two render passes: the scene at the quality level's resolution into an off-screen target,
 * then a full-resolution pass that scales it up and draws the photon ring sharply on top.
 */
function ScenePasses({
  quality,
  progress,
}: {
  quality: QualityName;
  progress: RefObject<number>;
}) {
  const level = QUALITY_LEVELS[quality];
  const sceneMaterial = useRef<THREE.ShaderMaterial>(null);
  const compositeMaterial = useRef<THREE.ShaderMaterial>(null);
  const offscreen = useMemo(() => new THREE.Scene(), []);
  const target = useMemo(
    () => new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false }),
    [],
  );
  useEffect(
    () => () => {
      target.dispose();
    },
    [target],
  );

  const sceneUniforms = useMemo(
    () => ({
      uRes: { value: new THREE.Vector2(1, 1) },
      uTime: { value: 0 },
      uFov: { value: SCENE.fovStart },
      uPitch: { value: SCENE.pitchStart },
      uPitch0: { value: SCENE.pitchStart },
      uFov0: { value: SCENE.fovStart },
      uBhElev: { value: SCENE.bhElevation },
      uHorizonDip: { value: SCENE.horizonDip },
      uReflLift: { value: SCENE.reflectionLift },
      uMag: { value: SCENE.magnification },
      uVirtDist: { value: SCENE.virtualDistance },
      uSteps: { value: 240 },
    }),
    [],
  );
  const compositeUniforms = useMemo(
    () => ({
      uScene: { value: target.texture },
      uRes: { value: new THREE.Vector2(1, 1) },
      uFov: { value: SCENE.fovStart },
      uPitch: { value: SCENE.pitchStart },
      uBhElev: { value: SCENE.bhElevation },
      uMag: { value: SCENE.magnification },
      uVirtDist: { value: SCENE.virtualDistance },
    }),
    [target],
  );

  useFrame(({ gl, scene, camera, size, clock }) => {
    const sm = sceneMaterial.current;
    const cm = compositeMaterial.current;
    if (sm === null || cm === null) return;
    const dpr = gl.getPixelRatio();
    const width = Math.max(1, Math.round(size.width * dpr * level.renderScale));
    const height = Math.max(
      1,
      Math.round(size.height * dpr * level.renderScale),
    );
    if (target.width !== width || target.height !== height)
      target.setSize(width, height);
    const fov = fovAt(progress.current);
    const pitch = pitchAt(progress.current);
    setVector2(sm, "uRes", width, height);
    setUniform(sm, "uTime", clock.elapsedTime);
    setUniform(sm, "uFov", fov);
    setUniform(sm, "uPitch", pitch);
    setUniform(sm, "uSteps", level.steps);
    setVector2(cm, "uRes", size.width * dpr, size.height * dpr);
    setUniform(cm, "uFov", fov);
    setUniform(cm, "uPitch", pitch);
    gl.setRenderTarget(target);
    gl.render(offscreen, camera);
    gl.setRenderTarget(null);
    gl.render(scene, camera);
  }, 1);

  return (
    <>
      {createPortal(
        <mesh frustumCulled={false}>
          <planeGeometry args={[2, 2]} />
          <shaderMaterial
            ref={sceneMaterial}
            vertexShader={sceneVertexShader}
            fragmentShader={sceneFragmentShader}
            uniforms={sceneUniforms}
            depthTest={false}
            depthWrite={false}
          />
        </mesh>,
        offscreen,
      )}
      <mesh frustumCulled={false}>
        <planeGeometry args={[2, 2]} />
        <shaderMaterial
          ref={compositeMaterial}
          vertexShader={compositeVertexShader}
          fragmentShader={compositeFragmentShader}
          uniforms={compositeUniforms}
          depthTest={false}
          depthWrite={false}
        />
      </mesh>
    </>
  );
}

/** Full-screen WebGL canvas for the hero scene at the given quality and scroll progress. */
export default function SceneCanvas({
  quality,
  progress,
}: {
  quality: QualityName;
  progress: RefObject<number>;
}) {
  return (
    <Canvas
      dpr={[1, 2]}
      gl={{
        antialias: false,
        alpha: false,
        powerPreference: "high-performance",
      }}
      flat
      linear
    >
      <ScenePasses quality={quality} progress={progress} />
    </Canvas>
  );
}
