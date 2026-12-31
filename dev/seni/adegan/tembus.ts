import * as THREE from 'three';

/** Benda di antara kamera dan tokoh dilubangi dengan pola titik. Tidak transparan, jadi urutan gambar tetap benar. */
export const MAKS_PUDAR = 4;
export const PUDAR = { uKotak: { value: Array.from({ length: MAKS_PUDAR }, () => new THREE.Vector4()) }, uKadar: { value: new Array<number>(MAKS_PUDAR).fill(0) } };
const MAIN = /void main\(\)\s*\{/, SUDAH = new WeakSet<THREE.Material>();
const POTONG = /* glsl */ `
{
  float hilang = smoothstep(1.05, 0.55, distance(vDunia, cameraPosition));
  for (int i = 0; i < ${MAKS_PUDAR}; i++) if (uKadar[i] > 0.0 && vDunia.x > uKotak[i].x && vDunia.x < uKotak[i].y && vDunia.z > uKotak[i].z && vDunia.z < uKotak[i].w && vDunia.y > 0.03 && vDunia.y < 3.75) hilang = max(hilang, uKadar[i]);
  if (hilang > 0.0) {
    ivec2 s = ivec2(gl_FragCoord.xy) & 3, a = s & 1, b = s >> 1;
    int pola = 4 * ((a.x ^ a.y) * 2 + a.y) + ((b.x ^ b.y) * 2 + b.y);
    if ((float(pola) + 0.5) / 16.0 < hilang) discard;
  }
}`;
export function tembus(m: THREE.Material): void {
  if (SUDAH.has(m)) return;
  SUDAH.add(m);
  const lama = m.onBeforeCompile, kunci = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => {
    lama.call(m, s, r); Object.assign(s.uniforms, PUDAR);
    s.vertexShader = `varying vec3 vDunia;\n${s.vertexShader}`.replace(MAIN, (x) => `${x}\nvDunia = (modelMatrix * vec4(position, 1.0)).xyz;`);
    s.fragmentShader = `varying vec3 vDunia; uniform vec4 uKotak[${MAKS_PUDAR}]; uniform float uKadar[${MAKS_PUDAR}];\n${s.fragmentShader}`.replace(MAIN, (x) => `${x}${POTONG}`);
  };
  m.customProgramCacheKey = () => `${kunci}|tembus`; m.needsUpdate = true;
}
