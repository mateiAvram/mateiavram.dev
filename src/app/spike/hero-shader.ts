/**
 * Shaders for the hero scene prototype: one full-screen pass that traces a ray per pixel.
 * Units: the black hole's Schwarzschild radius is 1. Ground rays are straight; sky rays bend.
 */

/** Passes the full-screen quad through and hands its UVs to the fragment shader. */
export const heroVertexShader = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

/** Traces sky (with light bending), accretion disk, stars, ground, ridges and lake reflection. */
export const heroFragmentShader = /* glsl */ `
uniform vec2 uRes;
uniform float uTime;
uniform float uFov;
uniform float uPitch;
uniform float uBhDist;
uniform float uBhElev;
uniform float uHorizonDip;
uniform float uReflLift;
uniform int uSteps;
varying vec2 vUv;

const float R_IN = 2.6;
const float R_OUT = 14.0;
vec3 diskN;

float hash13(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x),
             mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x), u.y);
}

float fbm2(vec2 p) {
  float s = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    s += a * noise2(p);
    p = p * 2.03 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return s;
}

float noise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  vec3 u = f * f * (3.0 - 2.0 * f);
  float n000 = hash13(i);
  float n100 = hash13(i + vec3(1.0, 0.0, 0.0));
  float n010 = hash13(i + vec3(0.0, 1.0, 0.0));
  float n110 = hash13(i + vec3(1.0, 1.0, 0.0));
  float n001 = hash13(i + vec3(0.0, 0.0, 1.0));
  float n101 = hash13(i + vec3(1.0, 0.0, 1.0));
  float n011 = hash13(i + vec3(0.0, 1.0, 1.0));
  float n111 = hash13(i + vec3(1.0, 1.0, 1.0));
  return mix(mix(mix(n000, n100, u.x), mix(n010, n110, u.x), u.y),
             mix(mix(n001, n101, u.x), mix(n011, n111, u.x), u.y), u.z);
}

float fbm3(vec3 p) {
  float s = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    s += a * noise3(p);
    p = p * 2.1 + 3.1;
    a *= 0.5;
  }
  return s;
}

// Deep blue space with a faint Milky Way band and two layers of stars.
vec3 starfield(vec3 d) {
  vec3 col = vec3(0.006, 0.009, 0.022) + vec3(0.004, 0.007, 0.016) * (1.0 - abs(d.y));
  vec3 mwN = normalize(vec3(0.35, 0.85, 0.4));
  float band = exp(-pow(dot(d, mwN) / 0.22, 2.0));
  col += vec3(0.07, 0.08, 0.12) * band * smoothstep(0.35, 0.8, fbm3(d * 6.0));
  col *= 1.0 - 0.5 * band * smoothstep(0.55, 0.75, fbm3(d * 12.0 + 7.0));
  for (int l = 0; l < 2; l++) {
    float sc = l == 0 ? 160.0 : 380.0;
    vec3 p = d * sc;
    vec3 c = floor(p);
    if (hash13(c) > (l == 0 ? 0.982 : 0.991)) {
      vec3 sp = c + vec3(hash13(c + 1.3), hash13(c + 2.1), hash13(c + 3.7));
      float b = smoothstep(0.45, 0.0, length(p - sp)) * (0.5 + 0.5 * hash13(c + 5.0));
      vec3 tint = mix(vec3(1.0, 0.86, 0.72), vec3(0.76, 0.86, 1.0), hash13(c + 9.0));
      col += tint * b * (l == 0 ? 1.5 : 0.9);
    }
  }
  return col;
}

// Emission and opacity of the thin, cloudy accretion disk where a ray crosses it.
vec4 diskSample(vec3 p, vec3 rayDir) {
  float r = length(p);
  if (r < R_IN || r > R_OUT) return vec4(0.0);
  vec3 ax1 = normalize(cross(diskN, vec3(0.0, 0.0, 1.0)));
  vec3 ax2 = cross(diskN, ax1);
  float ang = atan(dot(p, ax2), dot(p, ax1));
  float omega = 0.9 / pow(r, 1.5);
  float a = ang - uTime * omega;
  vec3 q = vec3(cos(a) * r * 0.9, sin(a) * r * 0.9, r * 1.6);
  float dens = fbm3(q * 0.9) * 0.6 + fbm3(q * 2.7 + 11.0) * 0.4;
  float heat = pow(R_IN / r, 1.1);
  float beta = min(sqrt(0.5 / max(r - 1.0, 0.5)), 0.6);
  vec3 vdir = normalize(cross(diskN, p));
  float cosT = dot(vdir, -rayDir);
  float gam = 1.0 / sqrt(1.0 - beta * beta);
  float dop = 1.0 / (gam * (1.0 - beta * cosT));
  float boost = clamp(pow(dop, 3.0), 0.15, 4.0);
  float grav = sqrt(1.0 - 1.0 / r);
  vec3 col = mix(vec3(0.5, 0.18, 0.06), vec3(1.0, 0.68, 0.38), clamp(heat * 1.4, 0.0, 1.0));
  col = mix(col, vec3(1.0, 0.95, 0.88), clamp(heat * heat * 1.6, 0.0, 1.0));
  col *= mix(vec3(1.0, 0.62, 0.42), vec3(0.92, 0.96, 1.08), clamp((dop - 0.6) / 0.9, 0.0, 1.0));
  float alpha = clamp(dens * 1.8 - 0.35, 0.0, 1.0)
    * smoothstep(R_OUT, R_OUT * 0.65, r) * smoothstep(R_IN, R_IN * 1.12, r);
  return vec4(col * heat * boost * grav * 2.4, alpha);
}

// Bends a ray around the black hole step by step and gathers disk light and background.
vec3 traceSky(vec3 ro, vec3 rd) {
  vec3 p = ro;
  vec3 v = rd;
  vec3 col = vec3(0.0);
  float trans = 1.0;
  vec3 hv = cross(p, v);
  float h2 = dot(hv, hv);
  for (int i = 0; i < 400; i++) {
    if (i >= uSteps) break;
    float r = length(p);
    float dt = clamp(0.07 * r, 0.02, 1.5) * (r < 3.5 ? 0.5 : 1.0);
    vec3 v2 = v - 1.5 * h2 * p / pow(r, 5.0) * dt;
    vec3 p2 = p + v2 * dt;
    float s1 = dot(p, diskN);
    float s2 = dot(p2, diskN);
    if (s1 * s2 < 0.0) {
      vec3 hit = mix(p, p2, s1 / (s1 - s2));
      vec4 d = diskSample(hit, normalize(v2));
      col += trans * d.rgb * d.a;
      trans *= 1.0 - d.a;
      if (trans < 0.02) return col;
    }
    p = p2;
    v = v2;
    float rn = length(p);
    if (rn < 1.0) return col;
    if (rn > 60.0 && dot(p, v) > 0.0) break;
  }
  return col + trans * starfield(normalize(v));
}

// Half-width of the lake (as a lateral tangent) at relative depth s (0 at the camera, 1 at the horizon).
float lakeHalfWidth(float s, float side) {
  float w = 0.30 + 0.48 * smoothstep(0.42, 0.95, s) + 0.75 * (1.0 - smoothstep(0.0, 0.22, s));
  return w + 0.07 * (noise2(vec2(s * 9.0, side * 4.0)) - 0.5);
}

void main() {
  vec2 frag = vUv * uRes;
  vec2 uv = (frag - 0.5 * uRes) / uRes.y;
  float k = 2.0 * tan(uFov * 0.5);
  vec3 fw = vec3(0.0, sin(uPitch), -cos(uPitch));
  vec3 up = vec3(0.0, cos(uPitch), sin(uPitch));
  vec3 rd = normalize(fw + (uv.x * vec3(1.0, 0.0, 0.0) + uv.y * up) * k);

  diskN = normalize(vec3(0.1045 * cos(0.07), 0.9945 * cos(0.07), sin(0.07)));
  vec3 bhDir = vec3(0.0, sin(uBhElev), -cos(uBhElev));
  vec3 p0 = -bhDir * uBhDist;

  // Planet: a sphere of radius 1 below a camera at height h, so the horizon dips by uHorizonDip.
  float h = 1.0 / cos(uHorizonDip) - 1.0;
  vec3 ro = vec3(0.0, h, 0.0);
  vec3 oc = vec3(0.0, h + 1.0, 0.0);
  float b = dot(oc, rd);
  float disc = b * b - (dot(oc, oc) - 1.0);
  float lh = tan(uHorizonDip);
  vec3 col;

  float elev = asin(rd.y);
  float az = atan(rd.x, -rd.z);
  float ridge = smoothstep(0.28, 0.8, abs(az)) * (0.012 + 0.05 * fbm2(vec2(az * 9.0, 1.3)));
  ridge += 0.004 * smoothstep(0.12, 0.0, abs(az + 0.2)) * fbm2(vec2(az * 30.0, 4.0));
  float horizon = -uHorizonDip;

  if (disc > 0.0 && -b - sqrt(disc) > 0.0) {
    vec3 gp = ro + rd * (-b - sqrt(disc));
    vec3 n = normalize(gp - vec3(0.0, -1.0, 0.0));
    float z = max(-gp.z, 1e-5);
    float s = clamp(z / lh, 0.0, 1.0);
    float u = gp.x / z;
    float side = sign(u);
    float edge = lakeHalfWidth(s, side) - abs(u);
    if (edge > 0.0) {
      vec2 w = gp.xz / lh;
      float e = 0.002;
      float h0 = fbm2(w * vec2(30.0, 60.0) + uTime * 0.05);
      float hx = fbm2((w + vec2(e, 0.0)) * vec2(30.0, 60.0) + uTime * 0.05);
      float hz = fbm2((w + vec2(0.0, e)) * vec2(30.0, 60.0) + uTime * 0.05);
      vec3 nw = normalize(n - vec3(hx - h0, 0.0, hz - h0) * 0.012 / e);
      vec3 rr = reflect(rd, nw);
      rr = normalize(rr + vec3(0.0, uReflLift, 0.0));
      float cosT = clamp(dot(-rd, nw), 0.0, 1.0);
      float fres = 0.02 + 0.98 * pow(1.0 - cosT, 5.0);
      vec3 water = vec3(0.004, 0.006, 0.012);
      vec3 refl = fres > 0.03 ? traceSky(p0, rr) : vec3(0.0);
      col = mix(water, refl, fres);
      col += vec3(0.25, 0.27, 0.32) * smoothstep(0.012, 0.0, edge) * 0.08;
    } else {
      vec2 w = gp.xz / lh;
      float tex = fbm2(w * vec2(60.0, 60.0 / max(s, 0.04)));
      vec3 rock = vec3(0.05, 0.047, 0.055) * (0.65 + 0.7 * tex);
      float near = 1.0 - smoothstep(0.0, 0.3, s);
      rock *= 1.0 + near * 0.6 * fbm2(w * 140.0);
      float glint = smoothstep(0.82, 0.95, fbm2(w * 220.0 + 3.0)) * (0.4 + near);
      rock += vec3(1.0, 0.62, 0.32) * glint * 0.06;
      col = mix(rock, vec3(0.025, 0.03, 0.06), smoothstep(0.75, 1.0, s));
    }
  } else if (elev < horizon + ridge) {
    float top = horizon + ridge - elev;
    vec3 rockCol = vec3(0.055, 0.058, 0.07) * (0.8 + 0.4 * fbm2(vec2(az * 40.0, elev * 300.0)));
    col = rockCol + vec3(1.0, 0.66, 0.38) * smoothstep(0.0016, 0.0, top) * 0.45 * smoothstep(0.2, 0.5, abs(az));
  } else {
    col = traceSky(p0, rd);
    col += vec3(0.7, 0.75, 0.85) * smoothstep(0.0012, 0.0, elev - horizon) * 0.05;
  }

  col = 1.0 - exp(-col * 1.5);
  col = pow(col, vec3(1.0 / 2.2));
  float vig = smoothstep(1.25, 0.35, length(uv * vec2(0.9, 1.15)));
  gl_FragColor = vec4(col * mix(0.6, 1.0, vig), 1.0);
}
`;
