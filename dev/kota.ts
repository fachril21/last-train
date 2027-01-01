import * as THREE from 'three';
import { buildPlan } from '../src/tokyo/core/plan.ts';
import { servicesOf } from '../src/tokyo/core/services.ts';
import { CONTOH_LINES, CONTOH_STATIONS } from '../src/tokyo/data/contoh.ts';
import { LINES, STATIONS } from '../src/tokyo/data/tokyo.ts';
import { PLATFORM_Y, type Line, type Station } from '../src/tokyo/types.ts';
import { createCityView, createSurroundings } from '../src/tokyo/world/city/index.ts';
import { skyAt } from '../src/tokyo/world/sky.ts';

/** Halaman uji: ?v=judul|rute|fokus|jalan &cepat=beda|sama|sejajar|ekspres|pendek|kosong (rute tercepat, untuk v=rute) &t=jam &s=stasiun &cam=peron|ujung|aula|atas|luar &l=landmark &data=contoh &awal=detik */
const q = new URLSearchParams(location.search), hour = Number(q.get('t') ?? 22), time = hour * 3600, view = q.get('v') ?? 'judul';
const sample = q.get('data') === 'contoh', stations: readonly Station[] = sample ? CONTOH_STATIONS : STATIONS, lines: readonly Line[] = sample ? CONTOH_LINES : LINES;
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
document.body.append(renderer.domElement);
interface Report { build: number; calls: number; triangles: number; frame: number; ready: boolean; errors: string[] }
const report: Report = { build: 0, calls: 0, triangles: 0, frame: 0, ready: false, errors: [] };
(window as unknown as { kota: Report }).kota = report;

function loop(draw: (dt: number) => void, size: (w: number, h: number) => void): void {
  const fit = () => { renderer.setSize(innerWidth, innerHeight); size(innerWidth, innerHeight); };
  addEventListener('resize', fit); fit();
  let last = performance.now(), n = 0, sum = 0;
  renderer.setAnimationLoop((now) => {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    draw(dt); sum += dt;
    if (++n === 60) { report.frame = (sum / 60) * 1000; report.ready = true; }
    report.calls = renderer.info.render.calls; report.triangles = renderer.info.render.triangles;
  });
}

function city(): void {
  const start = performance.now(), v = createCityView(stations, lines);
  report.build = performance.now() - start;
  let clock = 0;
  const list = lines.flatMap((l) => l.stops.slice(1).flatMap((to, i) => (i % 3 ? [] : [{ lineId: l.id, from: l.stops[i]!, to, k: (i * 0.37) % 1 }, { lineId: l.id, from: to, to: l.stops[i]!, k: (i * 0.61) % 1 }])));
  const a = lines[0]!, legs = [{ lineId: a.id, stops: a.stops.slice(2, 10) }], b = lines.find((l) => l !== a && l.stops.indexOf(a.stops[Math.min(9, a.stops.length - 1)]!) >= 0);
  if (b) { const i = b.stops.indexOf(a.stops[Math.min(9, a.stops.length - 1)]!); legs.push({ lineId: b.id, stops: i + 4 < b.stops.length ? b.stops.slice(i, i + 7) : b.stops.slice(Math.max(0, i - 6), i + 1).reverse() }); }
  const part = (lineId: string, from: string, to: string) => { const s = lines.find((l) => l.id === lineId)!.stops, i = s.indexOf(from), j = s.indexOf(to); return { lineId, stops: i < j ? s.slice(i, j + 1) : s.slice(j, i + 1).reverse() }; };
  const cases: Readonly<Record<string, () => { mine: typeof legs; best: typeof legs }>> = { // butuh data asli
    sama: () => ({ mine: legs, best: legs }), kosong: () => ({ mine: [], best: legs }),
    pendek: () => ({ mine: [part('lentera', 'shibuya', 'omotesando')], best: [part('lentera', 'shibuya', 'omotesando')] }),
    sejajar: () => ({ mine: [part('cincin', 'shinagawa', 'tokyo')], best: [part('pesisir', 'shinagawa', 'tokyo')] }), // stasiun yang sama lewat jalur lain
    ekspres: () => ({ mine: [part('senja', 'shinjuku', 'gotokuji')], best: [{ lineId: 'senja', stops: ['shinjuku', 'yoyogi-uehara', 'shimo-kitazawa', 'kyodo'] }] }), // kereta cepat melewati stasiun kereta lokal
    beda: () => ({ mine: [part('poros', 'nakano', 'kanda'), part('cincin', 'kanda', 'ueno')], best: [part('poros', 'nakano', 'shinjuku'), part('nila', 'shinjuku', 'ginza'), part('lentera', 'ginza', 'ueno')] }),
  };
  const { mine, best } = cases[q.get('cepat') ?? '']?.() ?? { mine: legs, best: null };
  const stops = [...mine, ...(best ?? [])].flatMap((l) => l.stops);
  if (view !== 'judul') {
    v.focus(view === 'dekat' ? stops.slice(0, 3) : stops);
    if (view === 'rute') v.showRoute(mine, best);
    v.setMarkers([{ id: 'a', station: stops[0]!, color: '#2fd08a', label: 'A' }, { id: 'b', station: stops.at(-1)!, color: '#ff5a5a', label: 'B' }, { id: 'r', station: stops[Math.min(5, stops.length - 1)]!, color: '#ffd23a', label: 'Bayangan' }]);
  }
  for (let i = 0; i < Number(q.get('awal') ?? 0) * 10; i++) v.update(time, 0.1, []);
  loop((dt) => { clock += dt; v.update(time, dt, list.map((t) => ({ ...t, t: (t.k + clock * 0.06) % 1 }))); renderer.render(v.scene, v.camera); }, (w, h) => v.resize(w, h));
}

function street(): void {
  const names = new Map(stations.map((s) => [s.id, s.name])), base = stations.find((s) => s.id === (q.get('s') ?? 'shibuya')) ?? stations[0]!;
  const station: Station = q.get('l') ? { ...base, landmark: q.get('l')! } : base, plan = buildPlan(station, servicesOf(lines), (id) => names.get(id) ?? id);
  const start = performance.now(), v = createSurroundings(plan, { time });
  report.build = performance.now() - start;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, 0.1, 900), sky = skyAt(time);
  const sun = new THREE.DirectionalLight(sky.sun, sky.sunIntensity); sun.position.set(45, 55, 60);
  scene.add(v.group, sun, new THREE.HemisphereLight(sky.top.clone().lerp(sky.horizon, 0.6), 0x554a44, sky.ambient * 1.6), stand(plan));
  const p = plan.platforms.find((x) => !x.service.line.underground) ?? plan.platforms[0]!, b = plan.bounds, mx = (p.area.x0 + p.area.x1) / 2, mz = (p.area.z0 + p.area.z1) / 2, out = p.wing === 'selatan' ? 1 : -1, eye = PLATFORM_Y + 1.7;
  const cams: Record<string, [THREE.Vector3Tuple, THREE.Vector3Tuple]> = {
    peron: [[mx, eye + 1, mz], [mx + 60, eye + 9, mz + out * 30]], barat: [[mx, eye + 1, mz], [mx - 60, eye + 10, mz + out * 24]], ujung: [[mx, eye + 1, mz + out * 34], [mx, eye + 12, mz + out * 120]],
    aula: [[b.x1 - 1, 2.2, 7], [b.x1 + 50, 4, 7 + out * 34]], atas: [[mx, 34, mz + 12], [mx, -5, mz]], luar: [[b.x1 + 6.2, -4.3, mz], [b.x1 + 26, 0.5, mz + out * 60]], jauh: [[b.x0 - 60, 55, b.z1 + 60], [mx, 0, 0]],
  };
  const [at, to] = cams[q.get('cam') ?? 'peron']!;
  camera.position.set(...at); camera.lookAt(...to);
  loop((dt) => { v.update(time, dt); renderer.render(scene, camera); }, (w, h) => { camera.aspect = w / h; camera.updateProjectionMatrix(); });
}

/** Pengganti sederhana stasiun: lantai dan peron polos. */
function stand(plan: ReturnType<typeof buildPlan>): THREE.Group {
  const g = new THREE.Group(), box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: number) => { const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), new THREE.MeshLambertMaterial({ color: c })); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); g.add(m); };
  const { bounds: b, hall: h } = plan;
  box(b.x0, b.x1, -6.4, -6.2, b.z0, b.z1, 0x6f675f); box(h.x0, h.x1, -0.3, 0, h.z0, h.z1, 0x8a8f99);
  for (const p of plan.platforms) box(p.area.x0, p.area.x1, -6.2, -5, p.area.z0, p.area.z1, 0xa7a9ac);
  return g;
}
addEventListener('error', (e) => report.errors.push(e.message));
/** Buat, gambar, lepas berulang: jumlah geometri/tekstur harus kembali ke nol. */
function leak(): void {
  const names = new Map(stations.map((s) => [s.id, s.name])), plan = buildPlan(stations[0]!, servicesOf(lines), (id) => names.get(id) ?? id), camera = new THREE.PerspectiveCamera(60, 1, 0.1, 900);
  for (let i = 0; i < 3; i++) {
    const v = createCityView(stations, lines); v.setMarkers([{ id: 'a', station: stations[0]!.id, color: '#2fd08a', label: 'A' }]);
    for (const n of [4, 6]) { const legs = [{ lineId: lines[0]!.id, stops: lines[0]!.stops.slice(0, n) }]; v.showRoute(legs, legs); v.update(time, 0.1, []); renderer.render(v.scene, v.camera); }
    v.dispose();
    const s = createSurroundings(plan, { time }), scene = new THREE.Scene(); scene.add(s.group); renderer.render(scene, camera); s.dispose();
  }
  report.errors.push(`sisa geometri ${renderer.info.memory.geometries}, tekstur ${renderer.info.memory.textures}`); report.ready = true;
}
if (view === 'bocor') leak(); else if (view === 'jalan') street(); else city();
