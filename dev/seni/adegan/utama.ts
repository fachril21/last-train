import * as THREE from 'three';
import { pasangAntarmuka } from './antarmuka.ts';
import { buatCahaya, buatComposer } from './cahaya.ts';
import { KameraIkut } from './kamera.ts';
import { Kendali } from './kendali.ts';
import { buatPejalan, muatTokohUtama } from './orang.ts';
import { bangunStasiun } from './stasiun.ts';
import { tembus } from './tembus.ts';

const kanvas = document.querySelector<HTMLCanvasElement>('#layar')!, renderer = new THREE.WebGLRenderer({ canvas: kanvas, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.info.autoReset = false;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.98;
const scene = new THREE.Scene(), kamera = new THREE.PerspectiveCamera(43, 1, 0.1, 400);
scene.fog = new THREE.Fog('#b9bfca', 34, 300);

const [stasiun, tokoh] = await Promise.all([bangunStasiun(), muatTokohUtama()]);
scene.add(stasiun.group);
const pejalan = await buatPejalan(scene);
scene.traverse((o) => { if (o instanceof THREE.Mesh) for (const m of [o.material].flat() as THREE.Material[]) tembus(m); });
scene.add(tokoh.c.group);
const matahari = buatCahaya(scene), composer = buatComposer(renderer, scene, kamera), kendali = new Kendali(kanvas, tokoh.c, stasiun.halangan), ikut = new KameraIkut(kamera, stasiun.halangan);
function ukur(): void {
  const r = Math.min(devicePixelRatio, 2);
  composer.setPixelRatio(r); renderer.setPixelRatio(r); renderer.setSize(innerWidth, innerHeight, false); composer.setSize(innerWidth, innerHeight);
  kamera.aspect = innerWidth / innerHeight; kamera.updateProjectionMatrix();
}
addEventListener('resize', ukur); ukur();
await pasangAntarmuka(kendali);

const jam = new THREE.Timer(); jam.connect(document);
renderer.setAnimationLoop(() => {
  jam.update(); const dt = Math.min(0.05, Math.max(0, jam.getDelta()));
  renderer.info.reset(); kendali.gerak(dt); ikut.ikuti(kendali.pos, kendali.yaw, kendali.pitch, dt); pejalan(dt, kendali.pos.z); matahari(kendali.pos, kendali.yaw); composer.render();
});
Object.assign(window, { seni: { renderer, composer, scene, pos: kendali.pos, putar: (y: number, p = 0.1) => { kendali.yaw = y; kendali.pitch = p; }, model: [...stasiun.model, ...(tokoh.baru ? ['SK_Tokoh'] : [])], siap: true } });
