import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { TOKOH, buatOrang, rupaAcak } from './orang.ts';
import { PERON, UJUNG, bangunStasiun } from './stasiun.ts';

const kanvas = document.querySelector<HTMLCanvasElement>('#layar')!, renderer = new THREE.WebGLRenderer({ canvas: kanvas, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.98;
const scene = new THREE.Scene(), kamera = new THREE.PerspectiveCamera(43, 1, 0.1, 400);
scene.fog = new THREE.Fog('#c2c2c8', 34, 300);

/** Langit sore cerah: pucat di kaki langit, biru lembut di atas, awan tipis. */
const langit = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: 'varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `varying vec3 v; float n(vec2 p){ return fract(sin(dot(floor(p), vec2(12.98, 78.23))) * 43758.5); } float s(vec2 p){ vec2 f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(n(p), n(p+vec2(1,0)), f.x), mix(n(p+vec2(0,1)), n(p+vec2(1,1)), f.x), f.y); }
void main(){ float h = max(0.0, v.y); vec3 c = mix(vec3(0.98, 0.84, 0.68), vec3(0.42, 0.60, 0.80), smoothstep(0.0, 0.14, h)); c = mix(c, vec3(0.14, 0.31, 0.58), smoothstep(0.1, 0.5, h));
vec2 p = v.xz / (h + 0.16) * 1.7; float a = s(p*1.3)*0.5 + s(p*3.1)*0.3 + s(p*7.0)*0.2; c = mix(c, vec3(0.76, 0.75, 0.73), smoothstep(0.52, 0.72, a) * 0.75); gl_FragColor = vec4(c, 1.0); }` }));
langit.frustumCulled = false; scene.add(langit);

const ARAH = new THREE.Vector3(0.74, 0.52, -0.62).normalize(), matahari = new THREE.DirectionalLight('#ffe2c2', 5.2);
matahari.castShadow = true; matahari.shadow.mapSize.set(4096, 4096); matahari.shadow.bias = -0.0004; matahari.shadow.normalBias = 0.03; matahari.shadow.radius = 2;
Object.assign(matahari.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 110 });
scene.add(matahari, matahari.target, new THREE.HemisphereLight('#c8d4e8', '#8f8c8a', 2.7));

const { group, halangan } = bangunStasiun(); scene.add(group);
const tokoh = buatOrang(TOKOH, 3); scene.add(tokoh.group);
interface Pejalan { readonly c: ReturnType<typeof buatOrang>; readonly x: number; z: number; readonly laju: number }
const pejalan: Pejalan[] = [[-1.7, 1.2, -1], [1.35, 0.6, 1], [-0.7, -2.6, -1], [0.9, -5.5, -1], [-2.4, 2.4, 0], [3.3, -0.2, 0], [3.8, -0.9, 0], [-1.5, -7, 1], [1.6, -9, 1], [-3, -4.4, 0], [0.4, -11, -1], [-1, -19, -1], [2.6, -21, 1], [-2.6, -25, 0], [1.6, -28, -1.1], [-0.9, -34, 1], [2.9, -31, 0], [-2.7, -37, -1], [1.9, -43, 1], [-2.5, -47, 0], [2.7, -52, -1], [-1.6, -57, 1]].map(([x, z, laju], i) => {
  const c = buatOrang(rupaAcak(i + 5), i + 11); c.group.rotation.y = laju! < 0 ? Math.PI : laju! > 0 ? 0 : (i % 2 ? 1 : -1) * 1.2 + (x! < 0 ? 0.2 : 0); scene.add(c.group);
  return { c, x: x!, z: z!, laju: laju! * 1.15 };
});

/** Olahan akhir seperti cetakan komik: kontras sedikit dinaikkan, jenuh ditahan, bayangan kebiruan, tepi layar meredup. */
const olah = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uUkuran: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 uUkuran; varying vec2 vUv;
void main(){ vec2 d = vUv - 0.5; float jauh = dot(d, d); vec3 c = texture2D(tDiffuse, vUv).rgb;
vec3 rata = (texture2D(tDiffuse, vUv + vec2(1.4, 0.0)/uUkuran).rgb + texture2D(tDiffuse, vUv - vec2(1.4, 0.0)/uUkuran).rgb + texture2D(tDiffuse, vUv + vec2(0.0, 1.4)/uUkuran).rgb + texture2D(tDiffuse, vUv - vec2(0.0, 1.4)/uUkuran).rgb) * 0.25; c += (c - rata) * 0.1;
float l = dot(c, vec3(0.3, 0.59, 0.11)); c = mix(vec3(l), c, 0.96); c = mix(c, c * c * (3.0 - 2.0 * c), 0.22); c = max(vec3(0.0), c - 0.012) * 1.03;
c += vec3(0.016, 0.022, 0.034) * (1.0 - smoothstep(0.0, 0.32, l)); c *= mix(vec3(1.0), vec3(1.0, 0.975, 0.955), smoothstep(0.3, 0.9, l));
c *= 1.0 - smoothstep(0.16, 0.7, jauh) * 0.26; gl_FragColor = vec4(c, 1.0); }` });
const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }), composer = new EffectComposer(renderer, target), bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.06, 0.4, 1.2);
composer.addPass(new RenderPass(scene, kamera)); composer.addPass(bloom); composer.addPass(new OutputPass()); composer.addPass(olah);
function ukur(): void { const r = Math.min(devicePixelRatio, 2); composer.setPixelRatio(r); renderer.setPixelRatio(r); renderer.setSize(innerWidth, innerHeight, false); composer.setSize(innerWidth, innerHeight); olah.uniforms.uUkuran!.value.set(innerWidth * r, innerHeight * r); kamera.aspect = innerWidth / innerHeight; kamera.updateProjectionMatrix(); }
addEventListener('resize', ukur); ukur();

const q = new URLSearchParams(location.search), pos = new THREE.Vector3(Number(q.get('x') ?? 0.1), 0, Number(q.get('z') ?? 5)), tahan = new Set<string>();
let yaw = Number(q.get('yaw') ?? 0), pitch = 0.1, hadap = Math.PI, laju = 0, seret = false;
addEventListener('keydown', (e) => { tahan.add(e.code); if (e.code.startsWith('Arrow')) e.preventDefault(); }); addEventListener('keyup', (e) => tahan.delete(e.code)); addEventListener('blur', () => tahan.clear());
kanvas.addEventListener('pointerdown', (e) => { seret = true; kanvas.setPointerCapture(e.pointerId); }); for (const selesai of ['pointerup', 'pointercancel'] as const) kanvas.addEventListener(selesai, () => { seret = false; });
kanvas.addEventListener('pointermove', (e) => { if (seret) { yaw -= e.movementX * 0.004; pitch = Math.min(0.7, Math.max(-0.15, pitch + e.movementY * 0.003)); } });

const kena = (x: number, z: number) => x < -4.2 || x > 4.3 || z > 9.4 || z < UJUNG || (z < -15.6 && (x < PERON[0] + 0.2 || x > PERON[1] - 0.2)) || halangan.some((b) => x > b.x0 - 0.24 && x < b.x1 + 0.24 && z > b.z0 - 0.24 && z < b.z1 + 0.24);
const tekan = (...k: string[]) => (k.some((x) => tahan.has(x)) ? 1 : 0);
function gerak(dt: number): void {
  const kanan = tekan('KeyD', 'ArrowRight') - tekan('KeyA', 'ArrowLeft'), maju = tekan('KeyW', 'ArrowUp') - tekan('KeyS', 'ArrowDown') + Number(q.has('jalan')), lari = tekan('ShiftLeft', 'ShiftRight') === 1, ada = kanan !== 0 || maju !== 0;
  const mau = ada ? (lari ? 5.4 : 2) : 0; laju += (mau - laju) * (1 - Math.exp(-10 * dt));
  if (ada) { const a = yaw + Math.atan2(-kanan, maju), dx = -Math.sin(a) * laju * dt, dz = -Math.cos(a) * laju * dt; if (!kena(pos.x + dx, pos.z)) pos.x += dx; if (!kena(pos.x, pos.z + dz)) pos.z += dz; const t = a + Math.PI; hadap += Math.atan2(Math.sin(t - hadap), Math.cos(t - hadap)) * (1 - Math.exp(-12 * dt)); }
  tokoh.group.position.copy(pos); tokoh.group.rotation.y = hadap; tokoh.update(dt, { speed: ada ? laju : 0, sitting: false, running: lari && ada });
}
const lihat = new THREE.Vector3();
function ikuti(): void {
  const jarak = 3.9, dx = Math.sin(yaw), dz = Math.cos(yaw), kx = Math.cos(yaw), kz = -Math.sin(yaw); let r = jarak;
  while (r > 1.2 && (pos.x + dx * r < -4.1 || pos.x + dx * r > 4.4 || pos.z + dz * r > 9.8)) r -= 0.1;
  kamera.position.set(pos.x + dx * r + kx * 0.28, 1.62 + pitch * 2.4, pos.z + dz * r + kz * 0.28);
  lihat.set(pos.x - dx * 6 + kx * 0.28, 1.8 - pitch * 2.2, pos.z - dz * 6 + kz * 0.28); kamera.lookAt(lihat);
}
function langkah(dt: number): void {
  gerak(dt); ikuti();
  for (const p of pejalan) { p.z += p.laju * dt; if (p.z < -66) p.z = -16; else if (p.z > 7) p.z = -60; p.c.group.position.set(p.x, 0, p.z); p.c.update(dt, { speed: Math.abs(p.laju), sitting: false, running: false }); }
  matahari.target.position.set(0, 0, Math.min(-6, pos.z - 14)); matahari.position.copy(matahari.target.position).addScaledVector(ARAH, 55); langit.position.copy(kamera.position);
}
const jam = new THREE.Timer(); jam.connect(document);
renderer.setAnimationLoop(() => { jam.update(); const dt = Math.min(0.05, Math.max(0, jam.getDelta())); renderer.info.reset(); langkah(dt); composer.render(); });
renderer.info.autoReset = false;
Object.assign(window, { gaya: { renderer, composer, bloom, matahari, pos, putar: (y: number, p = 0.1) => { yaw = y; pitch = p; }, siap: true } });
