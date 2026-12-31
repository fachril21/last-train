import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

/** Langit sore cerah: pucat di kaki langit, biru lembut di atas, awan bergaya grafis dengan tepi tegas. */
export function buatLangit(): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 v; float n(vec2 p){ return fract(sin(dot(floor(p), vec2(12.98, 78.23))) * 43758.5); } float s(vec2 p){ vec2 f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(n(p), n(p+vec2(1,0)), f.x), mix(n(p+vec2(0,1)), n(p+vec2(1,1)), f.x), f.y); }
void main(){ float h = max(0.0, v.y); vec3 c = mix(vec3(0.90, 0.82, 0.72), vec3(0.46, 0.62, 0.79), smoothstep(0.0, 0.14, h)); c = mix(c, vec3(0.17, 0.34, 0.58), smoothstep(0.1, 0.5, h));
vec2 p = v.xz / (h + 0.16) * 1.7; float a = s(p*1.3)*0.52 + s(p*3.1)*0.32 + s(p*6.0)*0.16; c = mix(c, vec3(0.68, 0.71, 0.76), smoothstep(0.55, 0.575, a) * 0.8); c = mix(c, vec3(0.83, 0.82, 0.8), smoothstep(0.62, 0.645, a) * 0.85); gl_FragColor = vec4(c, 1.0); }` }));
  m.frustumCulled = false; return m;
}

const LUAS = 16, DEPAN = 10, ARAH = new THREE.Vector3(0.74, 0.52, -0.62).normalize();
/** Satu matahari menentukan semua bayangan; langit mengisi sisi teduh. */
export function buatCahaya(scene: THREE.Scene): (p: THREE.Vector3, yaw: number) => void {
  const m = new THREE.DirectionalLight('#ffe8d0', 5.2), langit = buatLangit();
  m.castShadow = true; m.shadow.mapSize.set(4096, 4096); m.shadow.bias = -0.0004; m.shadow.normalBias = 0.05; m.shadow.radius = 1.5;
  Object.assign(m.shadow.camera, { left: -LUAS, right: LUAS, top: LUAS, bottom: -LUAS, near: 1, far: 90 });
  scene.add(langit, m, m.target, new THREE.HemisphereLight('#c8d4e8', '#8f8c8a', 2.7));
  // Pusat bayangan digeser per teksel supaya tepinya tidak merayap saat pemain berjalan.
  const kanan = new THREE.Vector3(0, 1, 0).cross(ARAH).normalize(), atas = ARAH.clone().cross(kanan), teksel = (LUAS * 2) / 4096, bulat = (v: number) => Math.round(v / teksel) * teksel, pusat = m.target.position;
  // Pusatnya di depan kamera, karena bayangan di belakang punggung kamera tidak terlihat.
  return (p, yaw) => {
    const x = p.x - Math.sin(yaw) * DEPAN, z = p.z - Math.cos(yaw) * DEPAN;
    pusat.copy(kanan).multiplyScalar(bulat(x * kanan.x + z * kanan.z)).addScaledVector(atas, bulat(x * atas.x + z * atas.z)).addScaledVector(ARAH, x * ARAH.x + z * ARAH.z);
    m.position.copy(pusat).addScaledVector(ARAH, 45); langit.position.set(p.x, 0, p.z);
  };
}

/** Olahan akhir tipis: kontras sedikit naik, bayangan kebiruan, tepi layar meredup. Tanpa penajaman supaya garis tetap bersih. */
const OLAH = { uniforms: { tDiffuse: { value: null } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv;
void main(){ vec2 d = vUv - 0.5; vec3 c = texture2D(tDiffuse, vUv).rgb; float l = dot(c, vec3(0.3, 0.59, 0.11));
c = mix(c, c * c * (3.0 - 2.0 * c), 0.2); c += vec3(0.012, 0.017, 0.028) * (1.0 - smoothstep(0.0, 0.32, l)); c *= mix(vec3(1.0), vec3(1.0, 0.98, 0.962), smoothstep(0.3, 0.9, l));
c *= 1.0 - smoothstep(0.2, 0.75, dot(d, d)) * 0.24; gl_FragColor = vec4(c, 1.0); }` };
export function buatComposer(renderer: THREE.WebGLRenderer, scene: THREE.Scene, kamera: THREE.PerspectiveCamera): EffectComposer {
  const c = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
  for (const p of [new RenderPass(scene, kamera), new OutputPass(), new ShaderPass(OLAH)]) c.addPass(p);
  return c;
}
