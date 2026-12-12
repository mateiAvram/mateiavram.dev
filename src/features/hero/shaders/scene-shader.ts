/**
 * The main scene pass: one full-screen shader tracing a ray per pixel. The black hole (sky, disk,
 * light bending) is final; the planet and lake are a placeholder until the terrain step.
 * Alpha carries a sky mask (1 = sky) for the full-resolution photon-ring pass.
 * Units: the black hole's Schwarzschild radius is 1; ground rays are straight, sky rays bend.
 */

/** Passes the full-screen quad through and hands its UVs to the fragment shader. */
export const sceneVertexShader = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

/** Traces sky, black hole, disk, placeholder planet and lake; outputs tone-mapped colour and a sky mask. */
export const sceneFragmentShader = /* glsl */ `
uniform vec2 uRes;
uniform float uTime;
uniform float uFov;
uniform float uPitch;
uniform float uPitch0;
uniform float uFov0;
uniform float uBhElev;
uniform float uHorizonDip;
uniform float uReflLift;
uniform float uMag;
uniform float uVirtDist;
uniform int uSteps;
varying vec2 vUv;

const float PI = 3.14159265;
const float R_IN = 1.8;
const float R_OUT = 4.7;
const float R_ARM = 9.0;
const float ARM_K = 0.16;
vec3 diskN;
vec3 diskAx1;
vec3 diskAx2;
vec3 bhF;
vec3 bhR;
vec3 bhU;
float armPhi0;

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
  vec3 col = vec3(0.0012, 0.0018, 0.0045) + vec3(0.0008, 0.0012, 0.003) * (1.0 - abs(d.y));
  vec3 mwN = normalize(vec3(0.35, 0.85, 0.4));
  float band = exp(-pow(dot(d, mwN) / 0.22, 2.0));
  col += vec3(0.012, 0.014, 0.022) * band * smoothstep(0.35, 0.8, fbm3(d * 6.0));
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

// Emission and opacity where a ray crosses the disk plane: the cloudy disk plus the spiral arm
// of planet matter that winds inward from near the camera until it becomes part of the disk.
vec4 diskSample(vec3 p, vec3 rayDir) {
  float r = length(p);
  if (r < R_IN || r > R_ARM) return vec4(0.0);
  float ang = atan(dot(p, diskAx2), dot(p, diskAx1));
  float beta = min(sqrt(0.5 / max(r - 1.0, 0.5)), 0.55);
  vec3 vdir = normalize(cross(diskN, p));
  float gam = 1.0 / sqrt(1.0 - beta * beta);
  float dop = 1.0 / (gam * (1.0 - beta * dot(vdir, -rayDir)));
  float boost = clamp(pow(dop, 3.0), 0.15, 4.0);
  float grav = sqrt(max(1.0 - 1.0 / r, 0.05));

  float omega = 0.9 / pow(r, 1.5);
  float a = ang - uTime * omega;
  vec3 q = vec3(cos(a) * 1.6, sin(a) * 1.6, r * 7.0);
  float dens = fbm3(q * 0.9) * 0.55 + fbm3(q * vec3(2.0, 2.0, 3.5) + 11.0) * 0.45;
  float heat = pow(R_IN / r, 1.1);
  vec3 dcol = mix(vec3(0.45, 0.14, 0.04), vec3(1.0, 0.6, 0.28), clamp(heat * 1.2, 0.0, 1.0));
  dcol = mix(dcol, vec3(1.0, 0.94, 0.86), clamp(pow(heat, 3.0) * 1.4, 0.0, 1.0));
  dcol *= 0.55 + 0.9 * dens;
  dcol *= mix(vec3(1.0, 0.62, 0.42), vec3(0.92, 0.96, 1.08), clamp((dop - 0.6) / 0.9, 0.0, 1.0));
  float da = clamp(dens * 2.2 - 0.45, 0.0, 1.0) * smoothstep(R_OUT, R_OUT * 0.8, r) * smoothstep(R_IN, R_IN * 1.1, r);
  dcol *= heat * boost * grav * 2.6;

  float s = log(R_ARM / r) / ARM_K;
  float d = mod(ang - (armPhi0 + s) + PI, 2.0 * PI) - PI;
  float w = 0.25 + 0.06 * r;
  float arm = exp(-pow(d * r / w, 2.0));
  float flow = fbm3(vec3(s * 2.5 - uTime * 0.5, d * r * 3.0, r * 0.7));
  arm *= smoothstep(0.0, 0.8, s) * (0.35 + 0.9 * flow);
  vec3 acol = mix(vec3(0.55, 0.17, 0.06), vec3(1.0, 0.62, 0.32), smoothstep(R_ARM, R_OUT * 0.95, r));
  acol *= boost * grav * 1.1;
  float aa = clamp(arm * 0.7, 0.0, 0.75);

  float alpha = 1.0 - (1.0 - da) * (1.0 - aa);
  vec3 col = (dcol * da + acol * aa) / max(alpha, 1e-4);
  return vec4(col, alpha);
}

// Light bending, art-directed: the black hole is traced as seen from far away (uVirtDist), where the
// ring hugs the shadow, and that view is magnified by uMag so the black hole still fills the sky.
vec3 traceSky(vec3 rd) {
  float lz = dot(rd, bhF);
  if (lz < 0.05) return starfield(rd);
  vec2 tp = vec2(dot(rd, bhR), dot(rd, bhU)) / lz / uMag;
  vec3 dv = normalize(bhF + bhR * tp.x + bhU * tp.y);
  vec3 p = -bhF * uVirtDist;
  vec3 v = dv;
  vec3 col = vec3(0.0);
  float trans = 1.0;
  vec3 hv = cross(p, v);
  float h2 = dot(hv, hv);
  for (int i = 0; i < 400; i++) {
    if (i >= uSteps) break;
    float r = length(p);
    float dt = clamp(0.08 * r, 0.02, 2.5) * (r < 4.0 ? 0.5 : 1.0);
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
    if (rn > uVirtDist * 1.6 && dot(p, v) > 0.0) break;
  }
  vec3 bend = normalize(v) - dv;
  return col + trans * starfield(normalize(rd + bend * uMag));
}

// Lake shoreline from the storyboard: left and right shore x (storyboard px) at storyboard height y;
// below the storyboard frame (towards the camera's feet) the lake keeps widening.
float shoreAt(float y, bool right) {
  float ys[8] = float[8](488.0, 510.0, 530.0, 572.0, 612.0, 650.0, 690.0, 740.0);
  float xl[8] = float[8](170.0, 230.0, 300.0, 330.0, 322.0, 255.0, 160.0, 70.0);
  float xr[8] = float[8](1110.0, 1055.0, 985.0, 950.0, 958.0, 1050.0, 1150.0, 1215.0);
  float x = right ? xr[7] + (y - ys[7]) * 0.9 : xl[7] - (y - ys[7]) * 0.9;
  for (int i = 0; i < 7; i++) {
    if (y >= ys[i] && y < ys[i + 1]) {
      float f = smoothstep(ys[i], ys[i + 1], y);
      x = right ? mix(xr[i], xr[i + 1], f) : mix(xl[i], xl[i + 1], f);
    }
  }
  return x;
}

// Where a world direction from the camera lands in the storyboard frame (1280x720), for the start camera.
vec2 storyboardPx(vec3 d) {
  vec3 fw0 = vec3(0.0, sin(uPitch0), -cos(uPitch0));
  vec3 up0 = vec3(0.0, cos(uPitch0), sin(uPitch0));
  float k0 = 2.0 * tan(uFov0 * 0.5);
  float z = max(dot(d, fw0), 1e-4);
  vec2 uv = vec2(d.x, dot(d, up0)) / z / k0;
  return vec2(640.0 + uv.x * 720.0, 360.0 - uv.y * 720.0);
}

// Height of the rocky mountain silhouette above the horizon (radians) at an azimuth.
float mountainHeight(float az) {
  float side = smoothstep(0.1, 0.7, abs(az));
  float ridged = pow(1.0 - abs(2.0 * fbm2(vec2(az * 7.0, 2.0)) - 1.0), 1.6);
  float h = 0.003 + 0.004 * fbm2(vec2(az * 5.0, 7.0)) * side;
  h += ridged * 0.14 * side * side + 0.05 * side * side * fbm2(vec2(az * 3.0, 9.0));
  h += 0.008 * fbm2(vec2(az * 45.0, 1.0)) * side;
  return h;
}

void main() {
  vec2 frag = vUv * uRes;
  vec2 uv = (frag - 0.5 * uRes) / uRes.y;
  float k = 2.0 * tan(uFov * 0.5);
  vec3 fw = vec3(0.0, sin(uPitch), -cos(uPitch));
  vec3 up = vec3(0.0, cos(uPitch), sin(uPitch));
  vec3 rd = normalize(fw + (uv.x * vec3(1.0, 0.0, 0.0) + uv.y * up) * k);

  diskN = normalize(vec3(0.1045 * cos(0.04), 0.9945 * cos(0.04), sin(0.04)));
  diskAx1 = normalize(cross(diskN, vec3(0.0, 0.0, 1.0)));
  diskAx2 = cross(diskN, diskAx1);
  bhF = vec3(0.0, sin(uBhElev), -cos(uBhElev));
  bhR = vec3(1.0, 0.0, 0.0);
  bhU = vec3(0.0, cos(uBhElev), sin(uBhElev));
  vec3 camV = -bhF * uVirtDist;
  armPhi0 = atan(dot(camV, diskAx2), dot(camV, diskAx1)) - 0.9;

  // Planet: a sphere of radius 1 below a camera at height h, so the horizon dips by uHorizonDip.
  float h = 1.0 / cos(uHorizonDip) - 1.0;
  vec3 ro = vec3(0.0, h, 0.0);
  vec3 oc = vec3(0.0, h + 1.0, 0.0);
  float b = dot(oc, rd);
  float disc = b * b - (dot(oc, oc) - 1.0);
  float lh = tan(uHorizonDip);
  vec3 col;
  float sky = 0.0;

  float elev = asin(rd.y);
  float az = atan(rd.x, -rd.z);
  float horizon = -uHorizonDip;

  if (disc > 0.0 && -b - sqrt(disc) > 0.0) {
    vec3 gp = ro + rd * (-b - sqrt(disc));
    vec3 n = normalize(gp - vec3(0.0, -1.0, 0.0));
    float x = gp.x / lh;
    float z = -gp.z / lh;
    vec2 sp = storyboardPx(normalize(gp - ro));
    float wob = 9.0 * (noise2(vec2(sp.y * 0.02, 1.0)) - 0.5);
    float lake = min(sp.x - shoreAt(sp.y, false), shoreAt(sp.y, true) - sp.x) + wob;
    if (lake > 0.0 && sp.y > 487.0) {
      vec3 rr = normalize(reflect(rd, n) + vec3(0.0, uReflLift, 0.0));
      float cosT = clamp(dot(-rd, n), 0.0, 1.0);
      float fres = mix(0.02 + 0.98 * pow(1.0 - cosT, 5.0), 1.0, 0.5);
      vec3 water = vec3(0.004, 0.006, 0.012);
      float wBh = smoothstep(585.0, 505.0, sp.y);
      vec3 refl = wBh > 0.99 ? traceSky(rr) : starfield(rr);
      if (wBh > 0.01 && wBh <= 0.99) refl = mix(refl, traceSky(rr), wBh);
      col = mix(water, refl, fres);
      col += vec3(0.2, 0.22, 0.27) * smoothstep(6.0, 0.0, lake) * 0.012;
    } else {
      vec2 w = vec2(x, z) * 55.0;
      float big = fbm2(w * 0.35);
      float ridges = 1.0 - abs(2.0 * noise2(w * 1.3) - 1.0);
      float fine = fbm2(w * 4.0);
      float tex = 0.45 * big + 0.3 * ridges * ridges + 0.25 * fine;
      vec3 rock = mix(vec3(0.004, 0.0037, 0.004), vec3(0.02, 0.017, 0.016), tex);
      rock *= 0.75 + 0.5 * smoothstep(0.45, 0.8, fbm2(w * 0.12 + 5.0));
      float glint = smoothstep(0.86, 0.97, fbm2(w * 9.0 + 3.0)) * (1.0 - smoothstep(0.0, 0.6, z));
      rock += vec3(1.0, 0.62, 0.32) * glint * 0.03;
      col = mix(rock, vec3(0.004, 0.005, 0.01), smoothstep(0.7, 1.0, z) * 0.7);
    }
  } else {
    float mh = mountainHeight(az);
    if (elev < horizon + mh) {
      float t = clamp((elev - horizon) / max(mh, 1e-4), 0.0, 1.0);
      float strata = fbm2(vec2(az * 140.0, elev * 520.0));
      float faces = noise2(vec2(az * 60.0, 0.5));
      vec3 rockCol = mix(vec3(0.004, 0.0045, 0.006), vec3(0.012, 0.012, 0.014), 0.55 * strata + 0.45 * faces);
      rockCol = mix(vec3(0.006, 0.008, 0.015), rockCol, 0.35 + 0.65 * t);
      float rim = smoothstep(0.0018, 0.0, horizon + mh - elev) * smoothstep(0.1, 0.45, abs(az));
      col = rockCol + vec3(1.0, 0.64, 0.36) * rim * 0.25;
    } else {
      col = traceSky(rd);
      sky = 1.0;
      col += vec3(0.6, 0.66, 0.8) * smoothstep(0.0015, 0.0, elev - horizon - mh) * 0.008;
    }
  }

  col = 1.0 - exp(-col * 1.5);
  col = pow(col, vec3(1.0 / 2.2));
  float vig = smoothstep(1.25, 0.35, length(uv * vec2(0.9, 1.15)));
  gl_FragColor = vec4(col * mix(0.55, 1.0, vig), sky);
}
`;
