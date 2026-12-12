"""Offline render of the hero scene (both passes) to a PNG, for visual checks without a browser.

Uses Mesa's software renderer through EGL, so it runs headless. Shader sources and scene settings
(scene.json) come from `npm run check:shaders -- --out <dir>`, so nothing here is copied by hand.

Usage: python render.py <shader-dir> <out.png> [--progress 0.0] [--quality low|medium|high] [--size 1280x720]
"""
import argparse
import json
import os
import struct
from pathlib import Path

os.environ.setdefault("EGL_PLATFORM", "surfaceless")
import moderngl  # noqa: E402
from PIL import Image  # noqa: E402


def camera(table: list[list[float]], progress: float) -> tuple[float, float]:
    """Field of view and pitch (radians) at a scroll progress, interpolated from the exported table."""
    p = min(max(progress, 0.0), 1.0) * (len(table) - 1)
    i = min(int(p), len(table) - 2)
    f = p - i
    a, b = table[i], table[i + 1]
    return a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f


def program(ctx: moderngl.Context, frag: str) -> moderngl.Program:
    """A full-screen program from one of the project's fragment shaders (GLSL 3.30 prefix)."""
    return ctx.program(
        vertex_shader="#version 330\nin vec2 position;\nout vec2 vUv;\nvoid main(){ vUv = position * 0.5 + 0.5; gl_Position = vec4(position, 0.0, 1.0); }",
        fragment_shader="#version 330\nout vec4 fragColor;\n#define gl_FragColor fragColor\n#define varying in\n#define texture2D texture\n" + frag,
    )


def set_uniforms(prog: moderngl.Program, values: dict) -> None:
    """Sets the uniforms a program declares; skips the ones it doesn't."""
    for name, value in values.items():
        if name in prog:
            prog[name].value = value


def main() -> None:
    """Renders the scene pass at the quality's scale, then the full-resolution composite pass."""
    ap = argparse.ArgumentParser()
    ap.add_argument("shaders")
    ap.add_argument("out")
    ap.add_argument("--progress", type=float, default=0.0)
    ap.add_argument("--quality", default="medium", choices=("low", "medium", "high"))
    ap.add_argument("--size", default="1280x720")
    ap.add_argument("--time", type=float, default=3.0)
    args = ap.parse_args()
    width, height = (int(v) for v in args.size.split("x"))
    shaders = Path(args.shaders)
    settings = json.loads((shaders / "scene.json").read_text())
    scene, level = settings["scene"], settings["quality"][args.quality]
    fov, pitch = camera(settings["camera"], args.progress)

    ctx = moderngl.create_standalone_context(backend="egl")
    quad = ctx.buffer(struct.pack("8f", -1, -1, 1, -1, -1, 1, 1, 1))
    common = dict(uTime=args.time, uFov=fov, uPitch=pitch, uPitch0=scene["pitchStart"], uFov0=scene["fovStart"],
                  uBhElev=scene["bhElevation"], uHorizonDip=scene["horizonDip"], uReflLift=scene["reflectionLift"],
                  uMag=scene["magnification"], uVirtDist=scene["virtualDistance"], uSteps=level["steps"])

    sw, sh = max(1, round(width * level["renderScale"])), max(1, round(height * level["renderScale"]))
    scene_tex = ctx.texture((sw, sh), 4)
    scene_tex.filter = (moderngl.LINEAR, moderngl.LINEAR)
    scene_prog = program(ctx, (shaders / "scene.frag").read_text())
    set_uniforms(scene_prog, {**common, "uRes": (sw, sh)})
    ctx.framebuffer(color_attachments=[scene_tex]).use()
    ctx.vertex_array(scene_prog, [(quad, "2f", "position")]).render(moderngl.TRIANGLE_STRIP)

    comp_prog = program(ctx, (shaders / "composite.frag").read_text())
    set_uniforms(comp_prog, {**common, "uRes": (width, height), "uScene": 0})
    scene_tex.use(0)
    fbo = ctx.simple_framebuffer((width, height))
    fbo.use()
    ctx.vertex_array(comp_prog, [(quad, "2f", "position")]).render(moderngl.TRIANGLE_STRIP)
    Image.frombytes("RGB", (width, height), fbo.read(components=3)).transpose(Image.FLIP_TOP_BOTTOM).save(args.out)
    print(f"{args.out}: quality={args.quality} progress={args.progress} scene pass {sw}x{sh}")


if __name__ == "__main__":
    main()
