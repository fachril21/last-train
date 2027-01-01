import * as THREE from 'three';

/** Yang berada di antara kamera dan badan pemain dilubangi dengan pola titik, selebar badannya di layar. Bukan transparansi, jadi urutan gambar tetap benar. */
const BODY = { uBadan: { value: new THREE.Vector4(0, 0, 1, 1) }, uJauh: { value: 0 }, uLensa: { value: 0 } }; // pusat dan jari-jari di layar, lalu jarak badan; 0 = mati. uLensa: gerbong selarut ini dari lensa (meter)
const HALF_WIDE = 0.55, HALF_HIGH = 0.95, CHEST = 1.2, LEFT = 0.12, // LEFT: sisa titik, supaya bendanya masih terasa ada
  DONE = new WeakSet<THREE.Material>(), VIEW = new THREE.Vector4(), SPOT = new THREE.Vector3();

type Near = number | 'gerbong';
const CUT = (near: Near) => /* glsl */ `void main() {
  {
    float jauh = 1.0 / gl_FragCoord.w; vec2 d = (gl_FragCoord.xy - uBadan.xy) / uBadan.zw;
    float hilang = ${(1 - LEFT).toFixed(2)} * (1.0 - smoothstep(0.55, 1.0, length(d))) * smoothstep(0.12, 0.4, uJauh - jauh);
    ${near === 'gerbong' ? 'if (uLensa > 0.0) hilang = max(hilang, 1.0 - smoothstep(uLensa * 0.5, uLensa, jauh));' : near ? `if (uJauh > 0.0) hilang = max(hilang, 1.0 - smoothstep(${(near / 2).toFixed(2)}, ${near.toFixed(2)}, jauh));` : ''}
    if (hilang > 0.0 && 1.0 - hilang <= fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))))) discard;
  }`;

/** near: orang yang lebih dekat dari ini ke lensa juga larut (meter). */
function cut(m: THREE.Material, near: Near): void {
  if (DONE.has(m) || m.transparent) return;
  DONE.add(m);
  const before = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => {
    before.call(m, s, r);
    if (s.fragmentShader.includes('uniform vec4 uBadan')) return; // bahan turunan yang memanggil bahan asalnya sudah dilubangi di sana
    Object.assign(s.uniforms, BODY);
    s.fragmentShader = `uniform vec4 uBadan; uniform float uJauh; uniform float uLensa;\n${s.fragmentShader.replace('void main() {', CUT(near))}`;
  };
  m.customProgramCacheKey = () => `${key}|tembus${near}`;
  m.needsUpdate = true;
}
export function seeThrough(group: THREE.Object3D, near: Near = 0): void {
  group.traverse((o) => { if (o instanceof THREE.Mesh) for (const m of [o.material].flat() as THREE.Material[]) cut(m, near); });
}

/** Dihitung tepat sebelum menggambar, jadi selalu cocok dengan kamera dan ukuran gambarnya. feet: letak kaki pemain, null = mati. wall: jarak larut gerbong dari lensa. */
export function aimAt(renderer: THREE.WebGLRenderer, camera: THREE.Camera, feet: THREE.Vector3 | null, wall: number): void {
  BODY.uJauh.value = 0; BODY.uLensa.value = wall;
  if (!feet) return;
  SPOT.set(feet.x, feet.y + CHEST, feet.z).applyMatrix4(camera.matrixWorldInverse);
  const far = -SPOT.z, { x, y, z, w } = renderer.getCurrentViewport(VIEW), lens = camera.projectionMatrix.elements;
  if (far <= 0.3) return;
  SPOT.applyMatrix4(camera.projectionMatrix);
  BODY.uBadan.value.set(x + (SPOT.x * 0.5 + 0.5) * z, y + (SPOT.y * 0.5 + 0.5) * w, (HALF_WIDE * lens[0]! * z) / (2 * far), (HALF_HIGH * lens[5]! * w) / (2 * far));
  BODY.uJauh.value = far;
}
