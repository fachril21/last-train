import * as THREE from 'three';
import { createCity, departuresAt } from '../src/tokyo/core/city.ts';
import { formatClock } from '../src/core/time.ts';
import { heightAt } from '../src/tokyo/core/plan.ts';
import { LINES, STATIONS } from '../src/tokyo/data/tokyo.ts';
import { FollowCamera } from '../src/tokyo/game/camera.ts';
import { skyAt } from '../src/tokyo/world/sky.ts';
import { type StationView, createStationView } from '../src/tokyo/world/station/index.ts';

// Papan dilihat dari kamera pemain: window.lihat(stasiun, x, z, arah derajat (0 = selatan, 90 = timur), jam)
const city = createCity(STATIONS, LINES), renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight); document.body.append(renderer.domElement);
const man = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 1.2, 4, 10), new THREE.MeshBasicMaterial({ color: '#e0503c' }));
let shown = '', view: StationView | null = null, build = 0;

function lihat(id: string, x: number, z: number, deg: number, hour = 12): string {
  const plan = city.plan(id), time = hour * 3600, scene = new THREE.Scene(), follow = new FollowCamera(), at = new THREE.Vector3(x, heightAt(z), z);
  if (shown !== id) {
    view?.dispose();
    const from = performance.now();
    view = createStationView(plan, { time }); build = performance.now() - from; shown = id;
    const tracks = plan.platforms.flatMap((p) => p.tracks);
    view.setDepartures(departuresAt(city, id, time, null, 1).map((d) => { const t = tracks.find((k) => k.id === d.way.id)!, { line, kind } = d.way.service; return { trackNumber: t.number, letter: line.letter, color: line.color, kind, toward: t.toward, time: formatClock(d.dep), note: '' }; }));
  }
  scene.background = skyAt(time).horizon; scene.add(view!.group, man); man.position.copy(at).y += 0.85;
  follow.resize(innerWidth / innerHeight); follow.face((deg * Math.PI) / 180); follow.snap(at); follow.station(plan, at, null, false, false, 5);
  view!.update(time, 0, follow.camera.position); renderer.render(scene, follow.camera);
  const { calls, triangles } = renderer.info.render;
  return `${calls} calls, ${triangles} tris, build ${build.toFixed(0)} ms`;
}
Object.assign(window, { lihat, city });
