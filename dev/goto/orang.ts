import * as THREE from 'three';
import { createCity } from '../../src/tokyo/core/city.ts';
import { LINES, STATIONS } from '../../src/tokyo/data/tokyo.ts';
import { aimAt, seeThrough } from '../../src/tokyo/game/tembus.ts';
import type { CrowdSim } from '../../src/tokyo/people/crowd/sim.ts';
import { createToonCrowd, muatOrang } from '../../src/tokyo/people/crowd/toon.ts';
import { type Crowd, createCrowd } from '../../src/tokyo/people/crowd/view.ts';
import { muatTokoh } from '../../src/tokyo/seni/tokoh.ts';
import { toon } from '../../src/tokyo/seni/toon.ts';
import { buatCahaya, buatComposer } from '../seni/adegan/cahaya.ts';

/** Orang di atas lantai polos berbentuk denah Gotokuji: ?n=40&lama (orang lama). window.orang untuk skrip foto dan ukuran. */
const q = new URLSearchParams(location.search), plan = createCity(STATIONS, LINES).plan('gotokuji'), n = Number(q.get('n') ?? 40);
const renderer = new THREE.WebGLRenderer({ canvas: document.querySelector<HTMLCanvasElement>('#layar')!, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.98; renderer.info.autoReset = false;
const scene = new THREE.Scene(), kamera = new THREE.PerspectiveCamera(60, 1, 0.1, 400), matahari = buatCahaya(scene), composer = buatComposer(renderer, scene, kamera);
scene.fog = new THREE.Fog('#b9bfca', 60, 320);

/** Garis tiap meter supaya telapak yang meluncur langsung terlihat. */
function lantai(x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, warna: string): void {
  const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, (z0 + z1) / 2), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) p.setY(i, THREE.MathUtils.mapLinear(p.getZ(i), z0, z1, y0, y1));
  const m = new THREE.Mesh(g, toon({ warna })); g.computeVertexNormals(); m.receiveShadow = true; scene.add(m);
  const titik: number[] = []; for (let z = Math.ceil(z0); z <= z1; z++) titik.push(x0, THREE.MathUtils.mapLinear(z, z0, z1, y0, y1) + 0.004, z, x1, THREE.MathUtils.mapLinear(z, z0, z1, y0, y1) + 0.004, z);
  if (y0 === y1) for (let x = Math.ceil(x0); x <= x1; x++) titik.push(x, y0 + 0.004, z0, x, y0 + 0.004, z1);
  scene.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(titik, 3)), new THREE.LineBasicMaterial({ color: '#8d8a86' })));
}
lantai(plan.hall.x0, plan.hall.x1, plan.hall.z0, plan.hall.z1, 0, 0, '#c9c2b4');
for (const { area: a, stair: s, y } of plan.platforms) { lantai(a.x0, a.x1, a.z0, a.z1, y, y, '#c4c0b8'); lantai(s.x0, s.x1, s.z0, s.z1, y, 0, '#b5b0a8'); }

const t0 = performance.now(); await muatOrang(); const muat = performance.now() - t0;
const crowd: Crowd & { sim?: CrowdSim } = (q.has('lama') ? createCrowd : createToonCrowd)(plan, { count: n, seed: 7 }), buat = performance.now() - t0 - muat;
scene.add(crowd.group); seeThrough(crowd.group, 1.4); scene.onBeforeRender = (r, _s, k) => { if (k === kamera) aimAt(r, k, tokoh.group.position, 0); };
const tokoh = await muatTokoh('SK_Tokoh', 3), lihat = new THREE.Vector3(0, 1.2, 0); scene.add(tokoh.group); tokoh.group.position.set(13, 0, 7.5);

let jalan = true, buka: string[] = [];
const langkah = (dt: number) => crowd.update(dt, { player: { x: tokoh.group.position.x, z: tokoh.group.position.z }, openTracks: buka });
const gambar = () => {
  const l = innerWidth, t = innerHeight; if (renderer.domElement.width !== l || renderer.domElement.height !== t) { renderer.setSize(l, t, false); composer.setSize(l, t); kamera.aspect = l / t; kamera.updateProjectionMatrix(); }
  kamera.lookAt(lihat); matahari(tokoh.group.position, kamera.rotation.y); renderer.info.reset(); composer.render();
};
/** Kamera main: 6,5 m di belakang pemain, menunduk 0,32. */
const main = (x: number, y: number, z: number, yaw: number, jauh = 6.5) => {
  tokoh.group.position.set(x, y, z); tokoh.group.rotation.y = yaw; tokoh.update(0, { speed: 0, sitting: false, running: false });
  lihat.set(x, y + 1.35, z); kamera.position.set(x - Math.sin(yaw) * Math.cos(0.32) * jauh, y + 1.35 + Math.sin(0.32) * jauh, z - Math.cos(yaw) * Math.cos(0.32) * jauh);
};
main(13, 0, 7.5, Math.PI / 2);
let dulu = performance.now();
renderer.setAnimationLoop(() => { const t = performance.now(), dt = Math.min(0.1, (t - dulu) / 1000); dulu = t; if (!jalan) return; langkah(dt); gambar(); });

/** Median CPU per gambar (hitung dan kirim), dan GPU dengan serta tanpa orang. */
async function ukur(gbr = 240) {
  jalan = false; const gl = renderer.getContext() as WebGL2RenderingContext, x = gl.getExtension('EXT_disjoint_timer_query_webgl2'), tengah = (a: number[]) => a.sort((p, r) => p - r)[a.length >> 1] ?? NaN;
  const satu = async (ada: boolean) => {
    const cpu: number[] = [], kirim: number[] = [], tanya: WebGLQuery[] = []; crowd.group.visible = ada;
    for (let i = 0; i < gbr; i++) {
      const a = performance.now(); langkah(1 / 60); const b = performance.now(), k = gl.createQuery()!;
      if (x) gl.beginQuery(x.TIME_ELAPSED_EXT, k); gambar(); if (x) gl.endQuery(x.TIME_ELAPSED_EXT);
      cpu.push(b - a); kirim.push(performance.now() - b); tanya.push(k); await new Promise(requestAnimationFrame);
    }
    await new Promise((r) => setTimeout(r, 300));
    return { hitung: tengah(cpu), gambar: tengah(kirim), gpu: tengah(tanya.filter((k) => gl.getQueryParameter(k, gl.QUERY_RESULT_AVAILABLE)).map((k) => gl.getQueryParameter(k, gl.QUERY_RESULT) / 1e6)), calls: renderer.info.render.calls, segitiga: renderer.info.render.triangles };
  };
  const dengan = await satu(true), tanpa = await satu(false); crowd.group.visible = true; jalan = true;
  return { n, dengan, tanpa };
}
Object.assign(window, { orang: { siap: true, muat, buat, crowd, plan, tokoh, kamera, lihat, renderer, main, gambar, langkah, ukur, buka: (t: string[]) => { buka = t; }, diam: () => { jalan = false; } } });
