/**
 * Static check: compiles every hero shader with glslangValidator as GLSL ES 3.0 (WebGL2), with the
 * same prefix three.js adds, so a typo fails here instead of leaving a black screen in the browser.
 * Usage: node scripts/check-shaders.ts [--out <dir>]
 * --out also writes the shader sources and the scene settings (scene.json) for tools/render.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  compositeFragmentShader,
  compositeVertexShader,
} from "../src/features/hero/shaders/composite-shader.ts";
import { QUALITY_LEVELS } from "../src/features/hero/quality.ts";
import { fovAt, pitchAt, SCENE } from "../src/features/hero/scene-config.ts";
import {
  sceneFragmentShader,
  sceneVertexShader,
} from "../src/features/hero/shaders/scene-shader.ts";

const VERTEX_PREFIX = [
  "#version 300 es",
  "precision highp float;",
  "precision highp int;",
  "in vec3 position;",
  "in vec2 uv;",
  "#define varying out",
  "#define attribute in",
  "",
].join("\n");

const FRAGMENT_PREFIX = [
  "#version 300 es",
  "precision highp float;",
  "precision highp int;",
  "out highp vec4 pc_fragColor;",
  "#define gl_FragColor pc_fragColor",
  "#define varying in",
  "#define texture2D texture",
  "",
].join("\n");

const shaders = [
  { name: "scene.vert", prefix: VERTEX_PREFIX, source: sceneVertexShader },
  { name: "scene.frag", prefix: FRAGMENT_PREFIX, source: sceneFragmentShader },
  {
    name: "composite.vert",
    prefix: VERTEX_PREFIX,
    source: compositeVertexShader,
  },
  {
    name: "composite.frag",
    prefix: FRAGMENT_PREFIX,
    source: compositeFragmentShader,
  },
];

const outIndex = process.argv.indexOf("--out");
const outDir = outIndex >= 0 ? process.argv[outIndex + 1] : undefined;
if (outIndex >= 0 && (outDir === undefined || outDir.startsWith("--"))) {
  console.error("--out needs a directory");
  process.exit(2);
}
if (outDir !== undefined) mkdirSync(outDir, { recursive: true });
const dir = mkdtempSync(join(tmpdir(), "shaders-"));
let failed = 0;

try {
  for (const { name, prefix, source } of shaders) {
    const file = join(dir, name);
    writeFileSync(file, prefix + source);
    if (outDir !== undefined) writeFileSync(join(outDir, name), source);
    try {
      execFileSync("glslangValidator", [file], { stdio: "pipe" });
      console.log(`ok    ${name}`);
    } catch (error) {
      failed++;
      const output =
        error instanceof Error && "stdout" in error
          ? String(error.stdout)
          : String(error);
      console.error(`FAIL  ${name}\n${output}`);
    }
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}

if (outDir !== undefined) {
  const camera = Array.from({ length: 101 }, (_, i) => [
    i / 100,
    fovAt(i / 100),
    pitchAt(i / 100),
  ]);
  writeFileSync(
    join(outDir, "scene.json"),
    JSON.stringify({ scene: SCENE, quality: QUALITY_LEVELS, camera }, null, 2),
  );
}

if (failed > 0) {
  console.error(`${String(failed)} shader(s) failed to compile`);
  process.exit(1);
}
