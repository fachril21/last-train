import * as THREE from 'three';

/** Di game tidak ada composer dan tone mapping, jadi cahaya dan olahan warna contoh dikerjakan di dalam shader. Contoh di dev/ memakai lampu dan composer sendiri: bawaannya mati. */
let aktif = false;
export function olahDiShader(): void { aktif = true; }
export const kunciOlah = (): string => (aktif ? '|olah' : '');

/** Cahaya bersama semua bahan toon di game, diisi `suasana.ts`. uRuang: kotak berlampu stasiun (sudut kecil dan besar, dunia). */
export const SUASANA = {
  uMatahari: { value: new THREE.Color('#ffffff').multiplyScalar(4) }, uLangit: { value: new THREE.Color('#ffffff').multiplyScalar(1.9) }, uLampu: { value: new THREE.Color(0, 0, 0) },
  uRuang: { value: Array.from({ length: 4 }, () => new THREE.Vector3()) },
};
export const SUASANA_PARS = /* glsl */ `
#define OLAH
uniform vec3 uMatahari, uLangit, uLampu, uRuang[4];
`;

const PARS = /* glsl */ `
vec3 olahWarna(vec3 c) {
  c *= 0.98 / 0.6;
  c = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777) * c;
  c = (c * (c + 0.0245786) - 0.000090537) / (c * (0.983729 * c + 0.4329510) + 0.238081);
  return clamp(mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602) * c, 0.0, 1.0);
}
vec3 olahAkhir(vec3 c) {
  float l = dot(c, vec3(0.3, 0.59, 0.11)); c = mix(c, c * c * (3.0 - 2.0 * c), 0.2);
  c += vec3(0.012, 0.017, 0.028) * (1.0 - smoothstep(0.0, 0.32, l));
  return c * mix(vec3(1.0), vec3(1.0, 0.98, 0.962), smoothstep(0.3, 0.9, l));
}
`;
/** ACES, paparan, dan kontras dari contoh. Kabut sesudahnya memakai warna layar, sama dengan kereta dan bahan lama. */
export function pasangOlah(s: THREE.WebGLProgramParametersWithUniforms): void {
  if (!aktif) return;
  s.fragmentShader = `${PARS}${s.fragmentShader}`.replace('#include <tonemapping_fragment>', 'gl_FragColor.rgb = olahWarna(gl_FragColor.rgb);').replace('#include <colorspace_fragment>', '#include <colorspace_fragment>\ngl_FragColor.rgb = olahAkhir(gl_FragColor.rgb);');
}
/** Bahan yang menyala sendiri ikut diolah. */
export function bersinar<M extends THREE.Material>(m: M): M {
  const lama = m.onBeforeCompile, kunci = m.customProgramCacheKey === THREE.Material.prototype.customProgramCacheKey ? 'bersinar' : m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => { lama.call(m, s, r); pasangOlah(s); };
  m.customProgramCacheKey = () => `${kunci}${kunciOlah()}`;
  return m;
}
