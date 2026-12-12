/**
 * The composite pass at full screen resolution: scales up the main scene (rendered at the chosen
 * quality's resolution) and draws the black hole's thin photon ring on top, so the ring stays sharp
 * at every quality level. The ring is placed with the same camera and magnification as the scene.
 */

/** Passes the full-screen quad through and hands its UVs to the fragment shader. */
export const compositeVertexShader = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

/** Upscaled scene plus a pixel-sharp photon ring, drawn only where the scene shows sky. */
export const compositeFragmentShader = /* glsl */ `
uniform sampler2D uScene;
uniform vec2 uRes;
uniform float uFov;
uniform float uPitch;
uniform float uBhElev;
uniform float uMag;
uniform float uVirtDist;
varying vec2 vUv;

void main() {
  vec4 scene = texture2D(uScene, vUv);
  vec2 uv = (vUv * uRes - 0.5 * uRes) / uRes.y;
  float k = 2.0 * tan(uFov * 0.5);
  vec3 fw = vec3(0.0, sin(uPitch), -cos(uPitch));
  vec3 up = vec3(0.0, cos(uPitch), sin(uPitch));
  vec3 rd = normalize(fw + (uv.x * vec3(1.0, 0.0, 0.0) + uv.y * up) * k);

  vec3 bhF = vec3(0.0, sin(uBhElev), -cos(uBhElev));
  vec3 bhU = vec3(0.0, cos(uBhElev), sin(uBhElev));
  float lz = dot(rd, bhF);
  float ring = 0.0;
  if (lz > 0.05) {
    vec2 tp = vec2(rd.x, dot(rd, bhU)) / lz / uMag;
    float theta = atan(length(tp));
    float d = uVirtDist;
    float alpha = asin(2.65 / d * sqrt(1.0 - 1.0 / d));
    float w = max(fwidth(theta) * 0.8, 1e-6);
    float x = (theta - alpha) / w;
    ring = exp(-x * x) * 0.85 + exp(-x * x / 40.0) * 0.12;
  }
  vec3 col = scene.rgb + vec3(1.0, 0.92, 0.8) * ring * scene.a;
  gl_FragColor = vec4(col, 1.0);
}
`;
