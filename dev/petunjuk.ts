import * as THREE from 'three';
import { createCity, departuresAt } from '../src/tokyo/core/city.ts';
import { formatClock } from '../src/core/time.ts';
import { type Closure, withClosure } from '../src/tokyo/core/tutup.ts';
import { heightAt } from '../src/tokyo/core/plan.ts';
import { LINES, STATIONS } from '../src/tokyo/data/tokyo.ts';
import { FollowCamera } from '../src/tokyo/game/camera.ts';
import { createSurroundings } from '../src/tokyo/world/city/index.ts';
import { skyAt } from '../src/tokyo/world/sky.ts';
import { type StationView, createStationView } from '../src/tokyo/world/station/index.ts';

// Papan dilihat dari kamera pemain: window.lihat(stasiun, x, z, arah derajat (0 = selatan, 90 = timur), jam, 'layanan/dekat' yang ditutup, dari atas)
const whole = createCity(STATIONS, LINES), renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight); document.body.append(renderer.domElement);
const man = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 1.2, 4, 10), new THREE.MeshBasicMaterial({ color: '#e0503c' }));
let shown = '', view: StationView | null = null, around: ReturnType<typeof createSurroundings> | null = null, build = 0, city = whole;

function lihat(id: string, x: number, z: number, deg: number, hour = 12, shut = '', isTop = false): string {
  const [serviceId, end] = shut.split('/'), key = `${id}|${shut}`;
  if (shown !== key) city = withClosure(whole, shut ? { station: id, serviceId: serviceId!, end: end as Closure['end'] } : null);
  const plan = city.plan(id), time = hour * 3600, scene = new THREE.Scene(), follow = new FollowCamera(), at = new THREE.Vector3(x, heightAt(plan, z), z);
  if (shown !== key) {
    view?.dispose(); around?.dispose();
    const from = performance.now();
    view = createStationView(plan, { time }); build = performance.now() - from; shown = key; around = createSurroundings(plan, { time });
    const tracks = plan.platforms.flatMap((p) => p.tracks);
    view.setDepartures(departuresAt(city, id, time, null, 1).map((d) => { const t = tracks.find((k) => k.id === d.way.id)!, { line, kind } = d.way.service; return { trackNumber: t.number, letter: line.letter, color: line.color, kind, toward: t.toward, time: formatClock(d.dep), note: '' }; }));
  }
  scene.background = skyAt(time).horizon; scene.add(view!.group, around!.group, man); man.position.copy(at).y += 0.85;
  follow.resize(innerWidth / innerHeight); follow.face((deg * Math.PI) / 180); follow.snap(at); follow.station(plan, at, null, false, isTop, 5);
  view!.setTopView(isTop); view!.update(time, 0, follow.camera.position); around!.update(time, 0);
  around!.group.visible = false; renderer.render(scene, follow.camera); // ukuran stasiun saja
  const { calls, triangles } = renderer.info.render;
  around!.group.visible = true; renderer.render(scene, follow.camera);
  return `${calls} calls, ${triangles} tris, build ${build.toFixed(0)} ms`;
}
/** Waktu rakit setelah pemanasan, dalam ms: tiap stasiun, diurutkan. */
function rakit(): [string, number][] {
  const time = (id: string): number => { const from = performance.now(); createStationView(whole.plan(id), { time: 43_200 }).dispose(); return performance.now() - from; };
  time('shinjuku');
  return STATIONS.map((s): [string, number] => [s.id, Math.round(time(s.id))]).sort((a, b) => b[1] - a[1]);
}
Object.assign(window, { lihat, rakit, createStationView, withClosure, city: whole });
