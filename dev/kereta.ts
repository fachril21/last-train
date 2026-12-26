import * as THREE from 'three';
import { createRideView, createTrainView } from '../src/tokyo/world/train/index.ts';
import { skyAt } from '../src/tokyo/world/sky.ts';
import type { Kind } from '../src/tokyo/types.ts';

/** Halaman uji: ?view=samping&jam=22&kind=cepat&under=1&d=0.8&at=500&run=1 */
const q = new URLSearchParams(location.search), get = (k: string, d: string) => q.get(k) ?? d;
const time = Number(get('jam', '12')) * 3600, kind = get('kind', 'lokal') as Kind, underground = q.has('under'), density = Number(get('d', '0.6')), view = get('view', 'depan');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight); document.body.append(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 1200), sky = skyAt(time);
scene.background = sky.horizon;
scene.add(new THREE.HemisphereLight(sky.top.clone().lerp(new THREE.Color(0xffffff), 0.35), 0x6a5c50, sky.ambient * 1.6));
const sun = new THREE.DirectionalLight(sky.sun, sky.sunIntensity); sun.position.set(6, 10, -5); scene.add(sun);

const train = createTrainView({ color: get('warna', '#1fa67a'), letter: get('huruf', 'KT'), kind, underground, seed: 7 });
train.setDestination('Ikebukuro'); train.setNextStop('Berikutnya: Shinjuku-sanchome'); train.setPassengers([density, density, density, density]); train.setHeadlight(1);
scene.add(train.group);
const ride = createRideView(); scene.add(ride.group);
const cams: Record<string, [number, number, number, number, number, number]> = {
  depan: [5.5, 1.9, 71, 0, 0.9, 58], ekor: [5, 2.2, -6, 0, 1, 6], samping: [5.2, 1.7, 24.5, 1.4, 1.2, 19], pintu: [4.2, 1.6, 21, 0, 1.1, 18.4],
  dalam: [0, 1.9, 13.5, 0, 1.25, 24], jendela: [-0.25, 1.75, 22, 3, 1.2, 19.5], serong: [0.35, 1.85, 27, -2.4, 1.35, 20], luar: [-0.9, 1.7, 21.5, -5, 1.3, 28], atas: [0, 32, 20, 0, 0, 30], udara: [38, 26, -30, 0, 0, 30], muka: [2.6, 1.6, 69.5, 0, 1.1, 63],
};
const inside = ['dalam', 'jendela', 'serong', 'luar', 'atas'].includes(view), opened = view === 'pintu' ? 1 : 0;
train.setInside(inside); train.setDoors(opened, 1);
const outsideOnly = q.has('peron');
ride.group.visible = !outsideOnly;
if (outsideOnly) {
  const floor = new THREE.Mesh(new THREE.BoxGeometry(8, 0.4, 70), new THREE.MeshLambertMaterial({ color: 0x9c978c }));
  floor.position.set(5.6, -0.2, 32); scene.add(floor);
}
const c = cams[view] ?? cams.depan!;
camera.position.set(c[0], c[1], c[2]); camera.lookAt(c[3], c[4], c[5]);
const state = { travelled: Number(get('at', '500')), dir: (q.has('balik') ? -1 : 1) as 1 | -1, time, underground, density: Number(get('kota', '0.7')), seed: Number(get('seed', '3')) };
const stats = { calls: 0, triangles: 0, rideCalls: 0, rideTriangles: 0, ms: 0 };
let last = performance.now();
const measure = () => {
  renderer.render(scene, camera); stats.calls = renderer.info.render.calls; stats.triangles = renderer.info.render.triangles;
  train.group.visible = false; renderer.render(scene, camera); stats.rideCalls = renderer.info.render.calls; stats.rideTriangles = renderer.info.render.triangles; train.group.visible = true;
};
ride.update(state);
const probe = ride.group.getObjectsByProperty('isMesh', true)[1] as THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
/** ?cari=opp|sungai|jalan: maju sampai benda langka ada di dekat kamera. */
const seek = { opp: () => probe.material.uniforms.uOpp!.value.x as number, sungai: () => probe.material.uniforms.uGap!.value.x as number, jalan: () => probe.material.uniforms.uGap!.value.y as number }[get('cari', '')];
if (seek) for (let i = 0; i < 4000 && Math.abs(seek() - Number(get('jarak', '0'))) > 3; i++) { state.travelled += 2; ride.update(state); }
measure();
/** Uji lompatan: beda rata-rata antar langkah 10 cm; puncak jauh di atas median berarti ada benda muncul tiba-tiba. */
function popTest(steps: number): { median: number; top: string[] } {
  const target = new THREE.WebGLRenderTarget(160, 90), a = new Uint8Array(160 * 90 * 4), b = new Uint8Array(160 * 90 * 4), out: [number, number][] = [];
  train.group.visible = false; renderer.setRenderTarget(target);
  for (let i = 0; i < steps; i++) {
    state.travelled += 0.1; ride.update(state); renderer.render(scene, camera);
    const now = i % 2 ? a : b, old = i % 2 ? b : a; renderer.readRenderTargetPixels(target, 0, 0, 160, 90, now);
    let sum = 0; for (let k = 0; k < now.length; k += 4) sum += Math.abs(now[k]! - old[k]!);
    if (i > 0) out.push([sum / 14400, state.travelled]);
  }
  renderer.setRenderTarget(null); train.group.visible = true; target.dispose();
  out.sort((x, y) => y[0] - x[0]);
  return { median: out[out.length >> 1]![0], top: out.slice(0, 6).map(([v, t]) => `${v.toFixed(1)}@${t.toFixed(1)}`) };
}
if (q.has('pop')) Object.assign(stats, { pop: popTest(12000) });
let frames = 0;
renderer.setAnimationLoop((now) => {
  if (q.has('run')) state.travelled += ((now - last) / 1000) * 22;
  last = now; ride.update(state); renderer.render(scene, camera);
  if (++frames === 90) stats.ms = now / 90;
});
Object.assign(window, { stats, renderer, state, ready: true });
const parts = train.group.children.filter((o): o is THREE.Mesh => o instanceof THREE.Mesh).map((o) => {
  const n = (o.geometry.index?.count ?? 0) / 3;
  return o instanceof THREE.InstancedMesh ? `${n}x${o.count}` : String(n);
});
Object.assign(stats, { parts: parts.join(' ') });

/** ?buang: enam kereta dibuat lalu dibuang; angka memori GPU harus kembali ke semula. */
if (q.has('buang')) {
  const before = { ...renderer.info.memory };
  const others = Array.from({ length: 6 }, (_, i) => createTrainView({ color: '#d0453a', letter: String(i), kind, underground, seed: i }));
  others.forEach((t, i) => { t.group.position.x = (i + 1) * 4; scene.add(t.group); });
  renderer.render(scene, camera);
  const alive = { ...renderer.info.memory }, calls = renderer.info.render.calls;
  others.forEach((t) => t.dispose()); renderer.render(scene, camera);
  const after = { ...renderer.info.memory };
  scene.remove(ride.group); ride.dispose(); renderer.setAnimationLoop(null);
  Object.assign(stats, { memory: { before, alive, calls, after, noRide: { ...renderer.info.memory } } });
}
