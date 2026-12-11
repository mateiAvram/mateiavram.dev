/** Shaders for the screen-space layers drawn over the hero scene: infall particles and the comet. */

/** Places each infall particle at its NDC position; size and fade follow its progress along the path. */
export const infallVertexShader = /* glsl */ `
attribute float aT;
attribute float aSize;
uniform float uDpr;
varying float vT;
void main() {
  vT = aT;
  gl_Position = vec4(position.xy, 0.0, 1.0);
  gl_PointSize = aSize * (1.0 - 0.55 * aT) * uDpr;
}
`;

/** Soft round particle that heats up from grey-brown to orange to white as it nears the ring. */
export const infallFragmentShader = /* glsl */ `
varying float vT;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float soft = smoothstep(0.5, 0.0, length(c));
  vec3 cold = vec3(0.36, 0.31, 0.27);
  vec3 warm = vec3(0.95, 0.56, 0.26);
  vec3 hot = vec3(1.0, 0.9, 0.76);
  vec3 col = mix(mix(cold, warm, smoothstep(0.2, 0.7, vT)), hot, smoothstep(0.75, 1.0, vT));
  float alpha = soft * smoothstep(0.0, 0.1, vT) * (0.25 + 0.75 * vT);
  gl_FragColor = vec4(col * alpha, alpha);
}
`;

/** Positions and rotates the comet quad in NDC; x is divided by the aspect ratio after rotation. */
export const cometVertexShader = /* glsl */ `
uniform vec2 uCenter;
uniform float uHalf;
uniform float uAngle;
uniform float uAspect;
varying vec2 vLocal;
void main() {
  vLocal = position.xy;
  float c = cos(uAngle);
  float s = sin(uAngle);
  vec2 r = vec2(c * position.x - s * position.y, s * position.x + c * position.y) * uHalf;
  gl_Position = vec4(uCenter + vec2(r.x / uAspect, r.y), 0.0, 1.0);
}
`;

/** Comet drawn analytically: bright coma, curved diffuse dust tail and narrow streaky ion tail. */
export const cometFragmentShader = /* glsl */ `
uniform float uTime;
varying vec2 vLocal;
void main() {
  vec2 q = vLocal - vec2(-0.8, 0.0);
  float along = max(q.x, 0.0);
  float tail = step(0.0, q.x);
  float coma = exp(-length(q) * 30.0) * 2.4 + exp(-length(q) * 9.0) * 0.35;
  float dustW = 0.025 + 0.22 * along;
  float dust = exp(-pow((q.y + 0.16 * along * along) / dustW, 2.0)) * exp(-along * 1.5) * tail
    * smoothstep(0.0, 0.06, along);
  float ionW = 0.008 + 0.022 * along;
  float ion = exp(-pow((q.y - 0.03 * along) / ionW, 2.0)) * exp(-along * 1.1) * tail;
  ion *= 0.75 + 0.25 * sin(along * 40.0 - uTime * 3.0 + q.y * 80.0);
  vec3 col = vec3(1.0, 0.97, 0.92) * coma + vec3(1.0, 0.92, 0.8) * dust * 0.55 + vec3(0.55, 0.7, 1.0) * ion * 0.6;
  float fade = smoothstep(1.0, 0.85, max(abs(vLocal.x), abs(vLocal.y)));
  gl_FragColor = vec4(col * fade, 1.0);
}
`;
