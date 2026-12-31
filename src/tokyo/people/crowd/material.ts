import * as THREE from 'three';

/** Rumus sama dengan legPose di gait.ts (jalan biasa), dihitung per titik di GPU supaya 260 orang hanya beberapa draw call. */
const POSE = /* glsl */ `
attribute vec2 aInfo;
attribute vec4 iPos; attribute vec4 iAnim; attribute vec4 iShape; attribute vec4 iSkin;
attribute vec3 iTop; attribute vec3 iBottom; attribute vec3 iHair; attribute vec3 iExtra;
uniform float uTime;
varying float vFade;
const float TAU = 6.2831853, DUTY = 0.58;
bool isLimb(float id) { return abs(aInfo.x - id) < 0.5; }
void bend(inout vec3 p, inout vec3 n, float a, float py, float pz) {
  float s = sin(a), c = cos(a);
  p.y -= py; p.z -= pz;
  p.yz = vec2(c * p.y - s * p.z, s * p.y + c * p.z);
  n.yz = vec2(c * n.y - s * n.z, s * n.y + c * n.z);
  p.y += py; p.z += pz;
}
float hump(float u) { return 3.787 * u * (1.0 - u) * (1.5 - u); }
float roll(float z, float since) { float t = clamp((-z - 0.06) / 0.43, 0.0, 1.2); return 0.3 * (1.0 - smoothstep(0.0, 1.0, since)) - 0.85 * t * t; }
/* Pinggul turun dari sikap berdiri; juga dipakai badan di atasnya. */
float sinkAt(float ph, float on) { return on * (0.01 * cos(2.0 * ph - TAU * DUTY) - 0.022) - 0.006; }
/* Paha, lutut, kemiringan telapak. step = langkah dalam ukuran model, supaya orang pendek dan tinggi sama-sama menapak. */
vec3 gait(float ph, float on, float step) {
  float off = TAU * DUTY, t = mod(ph, TAU), front = step * DUTY * 0.77, back = front - step * DUTY * 2.0, u = max(0.0, (t - off) / (TAU - off)), v = 1.0 - u;
  float z = mix(front, back, min(1.0, t / off)), pitch = roll(z, 5.0 * t / off);
  if (u > 0.0) {
    z = mix(back, front, u * u * (3.0 - 2.0 * u)) - min(0.55, step * 2.0 * (1.0 - DUTY)) * u * v * (v - u);
    pitch = roll(back, 1.0) * (1.0 - smoothstep(0.0, 0.6, u)) - 0.15 * hump(min(1.0, u * 1.35)) + 0.3 * smoothstep(0.45, 1.0, u);
  }
  pitch *= on;
  float arm = pitch > 0.0 ? 0.09 : -0.16, s = sin(pitch), c = cos(pitch);
  vec2 a = vec2(z * on + arm * (c - 1.0) - 0.08 * s, 0.87 + sinkAt(ph, on) - arm * s - 0.08 * c - 0.025 * hump(u) * on);
  float d = clamp(length(a), 0.3, 0.789), knee = acos((d * d - 0.3121) / 0.312);
  return vec3(atan(a.x, a.y) + asin(0.39 * sin(knee) / d), knee, pitch);
}
void posePerson(inout vec3 p, inout vec3 n) {
  float ph = iAnim.x, amp = iAnim.y, phone = iAnim.z, idle = 1.0 - amp;
  float on = smoothstep(0.0, 0.3, amp), sink = sinkAt(ph, on);
  if (isLimb(1.0) || isLimb(2.0)) {
    vec3 g = gait(isLimb(1.0) ? ph : ph + PI, on, (0.22 + 0.4 * amp) / (iShape.x * iShape.y));
    if (p.y < 0.107) bend(p, n, g.x - g.y - g.z, 0.08, 0.0);
    float k = 1.0 - smoothstep(0.41, 0.53, p.y);
    bend(p, n, g.y * k, 0.47, 0.0);
    bend(p, n, -g.x, 0.87, 0.0);
  } else if (isLimb(5.0)) {
    bend(p, n, -0.42 * amp, 0.035, -0.3);
    p.z -= 0.16 * amp;
    sink = 0.0;
  } else {
    float yaw = cos(ph) * 0.16 * amp;
    bool left = isLimb(3.0) || isLimb(7.0), arm = left || isLimb(4.0);
    if (isLimb(7.0)) p = mix(vec3(0.2, 0.82, 0.0), p, step(0.5, phone));
    if (isLimb(8.0)) p = mix(vec3(0.0, 1.5, 0.0), p, step(0.5, iSkin.w));
    if (arm) {
      float swing = (left ? -1.0 : 1.0) * cos(ph - 0.12) * amp, hold = left ? phone : 0.0, mode = left ? 1.0 : iShape.w;
      float shoulder = mode < 0.0 ? -0.38 * amp : swing * 0.42 * mode, elbow = mode < 0.0 ? 0.05 : (0.14 + 0.2 * amp) * mode + 0.04;
      shoulder = mix(shoulder, 0.42, hold); elbow = mix(elbow, 1.75, hold);
      float w = 1.0 - smoothstep(1.05, 1.15, p.y);
      bend(p, n, -elbow * w, 1.1, 0.0);
      if (hold > 0.0) p.x -= hold * w * 0.09;
      bend(p, n, -shoulder, 1.355, 0.0);
    } else if (aInfo.x > 5.5) {
      bend(p, n, phone * 0.36, 1.43, 0.0);
      float look = sin(uTime * 0.31 + iPos.x * 3.7) * sin(uTime * 0.17 + iPos.z) * 0.8 * idle * (1.0 - phone), s = sin(look), c = cos(look);
      p.xz = vec2(c * p.x + s * p.z, -s * p.x + c * p.z);
      n.xz = vec2(c * n.x + s * n.z, -s * n.x + c * n.z);
    }
    float lean = iShape.z + amp * 0.05, up = smoothstep(0.82, 1.1, p.y);
    bend(p, n, lean * (arm || aInfo.x > 5.5 ? 1.0 : up), 0.92, 0.0);
    float s = sin(yaw), c = cos(yaw);
    if (p.y > 0.9 || arm) { p.xz = vec2(c * p.x + s * p.z, -s * p.x + c * p.z); }
    p.x += sin(uTime * 0.7 + iPos.x * 5.0 + iPos.z) * 0.012 * idle * p.y;
    p.y += sin(uTime * 1.7 + iPos.z * 3.0) * 0.003 * idle;
  }
  p.y += sink;
  p.xz *= iShape.y;
  p *= iShape.x;
  float s = sin(iPos.w), c = cos(iPos.w);
  p.xz = vec2(c * p.x + s * p.z, -s * p.x + c * p.z);
  n.xz = vec2(c * n.x + s * n.z, -s * n.x + c * n.z);
  p += iPos.xyz;
}`;

const TINT = /* glsl */ `#include <color_vertex>
  vColor.rgb *= aInfo.y < 0.5 ? vec3(1.0) : aInfo.y < 1.5 ? iSkin.rgb : aInfo.y < 2.5 ? iTop : aInfo.y < 3.5 ? iBottom : aInfo.y < 4.5 ? iHair : iExtra;
  vFade = iAnim.w;`;

export function crowdMaterial(time: { value: number }): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = time;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${POSE}`).replace('#include <color_vertex>', TINT)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normal; vec3 posed = position; posePerson(posed, objectNormal);').replace('#include <begin_vertex>', 'vec3 transformed = posed;');
    // Muncul/hilang dengan titik-titik, bukan transparansi, jadi tidak perlu diurutkan.
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFade;')
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vFade < 0.999 && fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))) > vFade) discard;');
  };
  return m;
}
