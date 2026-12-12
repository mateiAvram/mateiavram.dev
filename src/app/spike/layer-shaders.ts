/** Shaders for the comet, drawn as a screen-space layer over the hero scene. */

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

/**
 * Comet drawn analytically in local coordinates (head at x = -0.85, tails towards +x):
 * a bright blue-green coma with outgassing jets and haze, a broad curved warm-white dust tail shedding
 * ice particles, and a narrow, streaky blue ion tail.
 */
export const cometFragmentShader = /* glsl */ `
uniform float uTime;
varying vec2 vLocal;

float hash(float n) { return fract(sin(n) * 43758.5453); }
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash(i.x + i.y * 57.0);
  float b = hash(i.x + 1.0 + i.y * 57.0);
  float c = hash(i.x + (i.y + 1.0) * 57.0);
  float d = hash(i.x + 1.0 + (i.y + 1.0) * 57.0);
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

void main() {
  vec2 q = vLocal - vec2(-0.85, 0.0);
  float along = max(q.x, 0.0);
  float tail = smoothstep(-0.02, 0.03, q.x);
  float rq = length(q);
  float coma = exp(-rq * 55.0) * 3.0 + exp(-rq * 16.0) * 0.6 + exp(-rq * 5.0) * 0.08;

  float dy = q.y + 0.13 * along * along;
  float dustW = 0.03 + 0.3 * along;
  float dust = exp(-pow(dy / dustW, 2.0)) * exp(-along * 0.95) * tail;
  dust *= 0.8 + 0.2 * vnoise(vec2(along * 6.0, dy / dustW * 3.0));

  float ion = 0.0;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float off = (fi - 1.0) * 0.012 * (1.0 + along * 2.0) - 0.035 * along;
    float wIon = 0.006 + 0.012 * along;
    float strand = exp(-pow((q.y - off) / wIon, 2.0));
    strand *= 0.6 + 0.4 * vnoise(vec2(along * 18.0 - uTime * 0.8 + fi * 7.0, fi));
    ion += strand;
  }
  ion *= exp(-along * 0.75) * tail;

  float ang = atan(q.y, q.x);
  float jets = 0.0;
  for (int j = 0; j < 3; j++) {
    float fj = float(j);
    float dirJ = 2.4 + fj * 0.9 + 0.25 * sin(uTime * 0.7 + fj * 2.0);
    float da = mod(ang - dirJ + 3.14159, 6.28318) - 3.14159;
    jets += exp(-da * da / 0.035) * exp(-rq * 14.0) * smoothstep(0.0, 0.03, rq);
  }
  jets *= 0.55 + 0.45 * vnoise(vec2(rq * 40.0 - uTime * 2.0, ang * 3.0));
  float haze = exp(-rq * 7.0) * vnoise(vec2(q.x * 18.0 + uTime * 0.3, q.y * 18.0)) * 0.25;

  vec2 g = vec2(along * 26.0 - uTime * 1.6, (q.y + 0.13 * along * along) * 34.0);
  vec2 cell = floor(g);
  float pick = hash(cell.x * 13.0 + cell.y * 71.0);
  vec2 jitter = vec2(hash(cell.x + cell.y * 3.1), hash(cell.y + cell.x * 5.7));
  float ice = step(0.86, pick) * exp(-length(fract(g) - jitter) * 9.0);
  ice *= exp(-along * 1.4) * tail * smoothstep(0.02, 0.1, along) * exp(-pow(dy / (dustW * 1.4), 2.0));
  ice *= 0.6 + 0.4 * sin(uTime * 6.0 + pick * 40.0);

  vec3 col = vec3(0.85, 1.0, 0.98) * jets * 0.5
    + vec3(0.6, 0.85, 0.9) * haze
    + vec3(0.9, 0.97, 1.0) * ice * 0.9
    + vec3(0.75, 1.0, 0.95) * coma
    + vec3(1.0, 0.93, 0.82) * dust * 0.5
    + vec3(0.45, 0.66, 1.0) * ion * 0.32;
  float fade = smoothstep(1.0, 0.82, max(abs(vLocal.x), abs(vLocal.y)));
  gl_FragColor = vec4(col * fade, 1.0);
}
`;
