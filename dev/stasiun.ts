import * as THREE from 'three';
import { buildPlan } from '../src/tokyo/core/plan.ts';
import { servicesAt, servicesOf } from '../src/tokyo/core/services.ts';
import { CONTOH_LINES, CONTOH_STATIONS } from '../src/tokyo/data/contoh.ts';
import type { Line, Station, StationPlan } from '../src/tokyo/types.ts';
import { skyAt } from '../src/tokyo/world/sky.ts';
import { createStationView, type DepartureRow } from '../src/tokyo/world/station/index.ts';

// Uji mandiri. ?st=shinjuku|shibuya|raya&jam=12&cam=x,y,z&ke=x,y,z&atas=1&rel=id&pintu=barat
const q = new URLSearchParams(location.search), num = (s: string | null, d: number[]): number[] => (s ? s.split(',').map(Number) : d);
const COLORS = ['#e2453a', '#2f8fd0', '#58b947', '#f39a2d', '#8b6fc0', '#19a7a0', '#d95f9c', '#b58a2b', '#6d7f95'];
const raya: Station = { ...CONTOH_STATIONS[0]!, id: 'raya', name: 'Shin-Musashi', kanji: '新武蔵' };
const rayaLines: Line[] = COLORS.map((color, i) => ({ id: `r${i}`, letter: 'ABCDEFHJK'[i]!, name: `Jalur ${['Merah', 'Biru', 'Hijau', 'Jingga', 'Ungu', 'Toska', 'Mawar', 'Emas', 'Kelabu'][i]!}`, color, pattern: 'polos', stops: ['harajuku', 'raya', i % 2 ? 'omotesando' : 'aoyama'], loop: false, underground: i >= 5, headway: 5 }));
const isRaya = (q.get('st') ?? 'shinjuku') === 'raya', stations = [...CONTOH_STATIONS, raya], services = servicesOf(isRaya ? rayaLines : CONTOH_LINES);
const station = stations.find((s) => s.id === (q.get('st') ?? 'shinjuku'))!;
const plan: StationPlan = buildPlan(station, servicesAt(services, station.id), (id) => stations.find((s) => s.id === id)?.name ?? id);

const time = Number(q.get('jam') ?? 12) * 3600, sky = skyAt(time), renderer = new THREE.WebGLRenderer({ antialias: true }), scene = new THREE.Scene();
renderer.setSize(innerWidth, innerHeight); document.body.append(renderer.domElement);
scene.background = sky.horizon.clone().lerp(sky.top, 0.35); scene.fog = new THREE.Fog(scene.background, 60, 260);
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 400);
const started = performance.now(), view = createStationView(plan, { time }), buildMs = performance.now() - started;
scene.add(view.group);
const rows: DepartureRow[] = plan.platforms.flatMap((p) => p.tracks).map((t, i) => ({ trackNumber: t.number, letter: t.service.line.letter, color: t.service.line.color, kind: t.service.kind, toward: t.toward, time: `${String(Math.floor(time / 3600)).padStart(2, '0')}:${String(3 + i * 2).padStart(2, '0')}`, note: i === 0 ? 'Tiba sekarang' : `${2 + i * 2} mnt lagi` }));
view.setDepartures(rows);
// Orang ukuran 1.7 m untuk skala
const man = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 1.2, 4, 10), new THREE.MeshBasicMaterial({ color: '#e0503c' })), at = num(q.get('org'), []);
if (at.length === 3) { man.position.set(at[0]!, at[1]! + 0.85, at[2]!); scene.add(man); }
view.setTopView(q.has('atas')); view.highlight(q.has('rel') ? plan.platforms.flatMap((p) => p.tracks)[Number(q.get('rel'))]!.id : null, q.get('pintu') as 'barat' | 'timur' | null);
const mid = plan.hall.x1 / 2, c = num(q.get('cam'), [mid, 3, 7]), l = num(q.get('ke'), [mid + 10, 1.5, 7]);
camera.position.set(c[0]!, c[1]!, c[2]!); camera.lookAt(l[0]!, l[1]!, l[2]!);
let frames = 0, last = performance.now();
renderer.setAnimationLoop((now) => {
  view.update(time, Math.min(0.05, (now - last) / 1000), camera.position); last = now; renderer.render(scene, camera);
  if (q.has('buang') && frames === 5) { view.dispose(); renderer.setAnimationLoop(null); document.body.dataset['siap'] = `sisa memori: ${JSON.stringify(renderer.info.memory)}`; return; }
  if (++frames === 6) { const s = `${renderer.info.render.calls} calls, ${renderer.info.render.triangles} tris, build ${buildMs.toFixed(0)} ms`; document.querySelector('#s')!.textContent = s; document.body.dataset['siap'] = s; document.body.dataset['denah'] = JSON.stringify({ hall: plan.hall, p: plan.platforms.map((p) => ({ w: p.wing, x: p.stair.x0, a: p.area })) }); }
});
