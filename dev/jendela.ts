import * as THREE from 'three';
import { createCity, callOf, type Departure } from '../src/tokyo/core/city.ts';
import { hopMeters, travel } from '../src/tokyo/core/motion.ts';
import { LINES, STATIONS } from '../src/tokyo/data/tokyo.ts';
import { HALL_CEILING, TRAIN_LENGTH, type Platform, type StationPlan, type Track } from '../src/tokyo/types.ts';
import { createSurroundings } from '../src/tokyo/world/city/index.ts';
import { createStationView } from '../src/tokyo/world/station/index.ts';
import { createTrainView } from '../src/tokyo/world/train/index.ts';
import { type Clear, HANDOVER, clearRange, createRideView, gapTo, shiftClear } from '../src/tokyo/world/train/ride/index.ts';
import { skyAt } from '../src/tokyo/world/sky.ts';

/** ?way=cincin-lokal:1&dari=shibuya&jam=12&t=20&lihat=depan. lihat: depan, belakang, samping, serong, ekor. &balok: stasiun diganti kotak polos dari denah. */
const q = new URLSearchParams(location.search), get = (k: string, d: string) => q.get(k) ?? d;
const city = createCity(STATIONS, LINES), way = city.ways.find((w) => w.id === get('way', 'cincin-lokal:1'))!, index = way.stops.indexOf(get('dari', 'shibuya')), time = Number(get('jam', '12')) * 3600;
let now: Departure | null = null;
for (let run = 0; !now && run < 4000; run++) { const d = callOf(way, run, index); if (d && d.dep >= time) now = d; }
const next = callOf(way, now!.run, index + 1)!, seconds = next.arr - now!.dep, meters = hopMeters(city, way, index), underground = way.service.line.underground, dir = way.dir;

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight); document.body.prepend(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 1000), sky = skyAt(time);
const horizon = underground ? new THREE.Color(0x14161f) : sky.horizon;
scene.background = horizon; scene.fog = new THREE.Fog(horizon, underground ? 30 : 90, underground ? 160 : 520);
scene.add(new THREE.HemisphereLight(sky.horizon.clone().lerp(new THREE.Color(0xffffff), 0.8), 0x4a4038, underground ? 1.5 : Math.max(1.5, sky.ambient * 1.6)));
const sun = new THREE.DirectionalLight(sky.sun, underground ? 0.5 : Math.max(0.6, sky.sunIntensity)); sun.position.set(40, 80, 30); scene.add(sun);

interface Stop { readonly group: THREE.Group; readonly platform: Platform; readonly clear: Clear; readonly dz: number; readonly dx: number; readonly dy: number; readonly around: ReturnType<typeof createSurroundings>; update(eye: THREE.Vector3): void }
function placeOf(id: string): { plan: StationPlan; platform: Platform; track: Track } {
  const plan = city.plan(id), platform = plan.platforms.find((p) => p.tracks.some((t) => t.id === way.id))!;
  return { plan, platform, track: platform.tracks.find((t) => t.id === way.id)! };
}
const from = placeOf(way.stops[index]!), to = placeOf(way.stops[(index + 1) % way.stops.length]!), start = from.platform.trainZ0;
/** Pengganti stasiun dari denah: yang digambar sama rentangnya dengan modul stasiun, tanpa hiasan. */
function blocks({ plan, platform }: typeof from): THREE.Group {
  const g = new THREE.Group(), c = clearRange(plan, platform), wing = plan.platforms.filter((p) => p.wing === platform.wing), under = platform.service.line.underground, lit = (color: number) => new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide });
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: number) => { const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), lit(color)); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); g.add(m); };
  for (const h of plan.halls) { box(h.x0, h.x1, -0.3, 0, h.z0, h.z1, 0xb9b2a4); box(h.x0, h.x1, HALL_CEILING, HALL_CEILING + 0.3, h.z0, h.z1, 0x8a8f99); for (const z of [h.z0, h.z1]) box(h.x0, h.x1, 0, HALL_CEILING, z - 0.1, z + 0.1, 0xd8d2c4); }
  const left = Math.min(...wing.map((p) => p.area.x0)) - 4, right = Math.max(...wing.map((p) => p.area.x1)) + 4;
  const black = (x0: number, x1: number, y0: number, y1: number, z: number, inward: number) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, y1 - y0), new THREE.MeshBasicMaterial({ color: 0x020203 })); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, z); if (inward < 0) m.rotation.y = Math.PI; g.add(m); };
  for (const p of wing) {
    const y = p.y, x0 = p.area.x0 - 3.5, x1 = p.area.x1 + 3.5;
    box(p.area.x0, p.area.x1, y - 1.2, y, p.area.z0, p.area.z1, 0xc9c4b8);
    for (const r of p.far ? [p.stair, p.far] : [p.stair]) { const m = new THREE.Mesh(new THREE.BoxGeometry(r.x1 - r.x0, 0.2, Math.hypot(y, r.z1 - r.z0)), lit(0x9aa0aa)), rises = Math.abs(r.z0 - p.area.z1) < 0.01 ? -1 : Math.abs(r.z1 - p.area.z0) < 0.01 ? 1 : 0; m.position.set((r.x0 + r.x1) / 2, y / 2 - 0.1, (r.z0 + r.z1) / 2); m.rotation.x = -rises * Math.atan2(y, r.z1 - r.z0); g.add(m); }
    for (const t of p.tracks) for (const s of [-0.55, 0.55]) box(t.x + s - 0.035, t.x + s + 0.035, y - 1.12, y - 1.05, c.z0, c.z1, 0xb8c0c8);
    if (!under) continue;
    box(x0, x1, y - 1.3, y - 1.2, c.z0, c.z1, 0x3a3b40); box(x0, x1, y + 3.9, y + 4, c.z0, c.z1, 0x4a4b50); for (const x of [x0, x1]) box(x - 0.05, x + 0.05, y - 1.2, y + 3.9, c.z0, c.z1, 0x55565c);
    black(x0, x1, y - 1.2, y + 3.9, c.z0, 1); black(x0, x1, y - 1.2, y + 3.9, c.z1, -1);
  }
  if (!under) {
    const [z0, z1] = c.tunnel ? (platform.wing === 'selatan' ? [c.tunnel.z1, c.z1] : [c.z0, c.tunnel.z0]) : [c.z0, c.z1];
    box(left, right, platform.y - 1.32, platform.y - 1.3 + 0.08, z0, z1, 0x7c756c);
    if (c.tunnel) black(left, right, platform.y - 1.3, -0.4, platform.wing === 'selatan' ? z0 : z1, platform.wing === 'selatan' ? 1 : -1);
  }
  return g;
}
const plain = q.has('balok');
function build(s: typeof from, dx: number, dy: number, dz: number): Stop {
  const view = plain ? null : createStationView(s.plan, { time }), around = createSurroundings(s.plan, { time }), group = new THREE.Group(), eye = new THREE.Vector3();
  group.add(view?.group ?? blocks(s), around.group); group.position.set(dx, dy, dz); scene.add(group);
  around.setRiding(true); around.group.visible = !underground;
  const south = s.platform.wing === 'selatan';
  return { group, platform: s.platform, dx, dy, dz, around, clear: shiftClear(clearRange(s.plan, s.platform), dz, dx), update(at) { eye.copy(at); eye.x -= dx; eye.y -= dy; eye.z = south ? Math.max(7.5, eye.z - dz) : Math.min(6.5, eye.z - dz); view?.update(time, 0.016, eye); around.update(time, 0.016); } };
}
const level = from.platform.y, A = build(from, 0, 0, 0), B = build(to, from.track.x - to.track.x, level - to.platform.y, start + dir * meters - to.platform.trainZ0), stops = [A, B];
const train = createTrainView({ color: way.service.line.color, letter: way.service.line.letter, kind: way.service.kind, underground, seed: 7 });
train.setInside(true); train.setPassengers([0.05, 0.05, 0.05, 0.05]); train.setHeadlight(dir); scene.add(train.group);
const ride = createRideView(); scene.add(ride.group);

const looks: Record<string, readonly [number, number, number]> = { depan: [0, 0, 1], belakang: [0, 0, -1], samping: [1, 0, 0.05], serong: [0.9, 0, 0.6], ekor: [-0.8, 0, -0.7] };
const state = { travelled: 0, dir, time, underground, density: from.plan.station.crowd, seed: 77, clear: A.clear, clear2: B.clear };
let look = get('lihat', 'depan'), bare = q.has('polos');
const stats = { meters: Math.round(meters), seconds, dir, done: 0, speed: 0, calls: 0, triangles: 0, gapA: 0, gapB: 0, shown: '', programs: 0, clearA: A.clear, clearB: B.clear, start, levels: [level, to.platform.y] };
/** Satu saat perjalanan. hidden: stasiun yang dipaksa hilang (shown: dipaksa tampil), untuk membandingkan tepat di pergantian. */
function show(done: number, shown?: Stop, hidden?: Stop): void {
  const base = start + dir * done, l = looks[look]!;
  train.group.position.set(from.track.x, level, base); ride.group.position.copy(train.group.position); train.group.visible = !bare;
  const nose = bare ? (dir * l[2] >= 0 ? TRAIN_LENGTH + 0.5 : -0.5) : (dir * l[2] >= 0 ? TRAIN_LENGTH - 9 : 9), z = Math.abs(l[2]) > 0.8 ? nose : 24;
  camera.position.set(from.track.x + l[0] * 0.3, level + 1.6, base + z);
  camera.lookAt(camera.position.x + l[0], camera.position.y - 0.02, camera.position.z + l[2] * dir); camera.updateMatrixWorld();
  for (const s of stops) { s.group.visible = s !== hidden && (s === shown || gapTo(s.clear, base) < HANDOVER); if (s.group.visible) s.update(camera.position); }
  state.travelled = done; ride.update(state); renderer.render(scene, camera);
  const r = renderer.info;
  Object.assign(stats, { done: Math.round(done), calls: r.render.calls, triangles: r.render.triangles, programs: r.programs?.length, gapA: Math.round(gapTo(A.clear, base)), gapB: Math.round(gapTo(B.clear, base)), shown: stops.map((s) => (s.group.visible ? '1' : '0')).join('') });
}
const at = (t: number) => { const m = travel(meters, seconds, t); show(m.done); stats.speed = Math.round(m.speed * 3.6); return stats; };

/** Beda rata-rata (0..255) antar bingkai 1/60 detik sepanjang perjalanan; puncak jauh di atas tetangganya = ada yang muncul mendadak. */
const W = 192, H = 108;
function sweep(t0: number, t1: number, view: string): { median: number; p99: number; top: string[] } {
  const target = new THREE.WebGLRenderTarget(W, H), bufs = [new Uint8Array(W * H * 4), new Uint8Array(W * H * 4)] as const, out: { d: number; t: number; jump: number }[] = [];
  look = view; bare = true; renderer.setRenderTarget(target);
  for (let t = t0, i = 0; t < t1; t += 1 / 60, i++) {
    at(t); renderer.readRenderTargetPixels(target, 0, 0, W, H, bufs[i & 1]!);
    if (!i) continue;
    let sum = 0; for (let k = 0; k < W * H * 4; k++) sum += Math.abs(bufs[0][k]! - bufs[1][k]!);
    out.push({ d: sum / (W * H * 3), t, jump: 0 });
  }
  renderer.setRenderTarget(null); target.dispose(); bare = q.has('polos');
  // lompatan = selisih terhadap tetangga terbesar, supaya benda dekat yang lewat cepat tidak dihitung
  out.forEach((o, i) => { const around = [out[i - 2], out[i - 1], out[i + 1], out[i + 2]].map((x) => x?.d ?? o.d); o.jump = o.d - Math.max(...around); });
  const sorted = out.map((o) => o.d).sort((a, b) => a - b), top = [...out].sort((a, b) => b.jump - a.jump).slice(0, 4);
  return { median: sorted[sorted.length >> 1]!, p99: sorted[Math.floor(sorted.length * 0.99)]!, top: top.map((o) => `+${o.jump.toFixed(2)} (${o.d.toFixed(2)}) t=${o.t.toFixed(2)} s=${Math.round(travel(meters, seconds, o.t).done)}`) };
}
/** Bingkai yang sama dengan stasiun tampil dan tersembunyi, tepat di jarak HANDOVER. */
function swap(view: string): { side: string; mean: number; max: number }[] {
  look = view; bare = true;
  const target = new THREE.WebGLRenderTarget(W * 4, H * 4), a = new Uint8Array(W * H * 64), b = new Uint8Array(W * H * 64), out: { side: string; mean: number; max: number }[] = [];
  for (const [i, s] of stops.entries()) {
    let done = -1; for (let d = 0; d < meters; d += 0.5) { const g = gapTo(s.clear, start + dir * d); if (i ? g < HANDOVER : g >= HANDOVER) { done = d; break; } }
    if (done <= 0) { out.push({ side: i ? 'datang' : 'pergi', mean: -1, max: -1 }); continue; }
    renderer.setRenderTarget(target);
    show(done, s); renderer.readRenderTargetPixels(target, 0, 0, W * 4, H * 4, a); show(done, undefined, s); renderer.readRenderTargetPixels(target, 0, 0, W * 4, H * 4, b);
    renderer.setRenderTarget(null);
    let sum = 0, max = 0; for (let k = 0; k < a.length; k++) { const d = Math.abs(a[k]! - b[k]!); sum += d; if (d > max) max = d; }
    out.push({ side: i ? 'datang' : 'pergi', mean: sum / (W * H * 48), max });
  }
  target.dispose(); bare = q.has('polos');
  return out;
}
/** Tiba: stage memindah semuanya ke koordinat stasiun baru dalam satu bingkai. Gambarnya tidak boleh berubah sedikit pun. */
function rebase(view: string): { mean: number; max: number } {
  look = view; bare = true;
  const target = new THREE.WebGLRenderTarget(W * 4, H * 4), a = new Uint8Array(W * H * 64), b = new Uint8Array(W * H * 64), shift = new THREE.Vector3(B.dx, B.dy, B.dz), { clear, clear2 } = state;
  renderer.setRenderTarget(target); show(meters, B, A); renderer.readRenderTargetPixels(target, 0, 0, W * 4, H * 4, a);
  for (const o of [B.group, ride.group, camera]) { o.position.sub(shift); o.updateMatrixWorld(); }
  Object.assign(state, { clear: clearRange(to.plan, to.platform), clear2: null }); ride.update(state);
  renderer.render(scene, camera); renderer.readRenderTargetPixels(target, 0, 0, W * 4, H * 4, b);
  B.group.position.add(shift); Object.assign(state, { clear, clear2 }); renderer.setRenderTarget(null); target.dispose(); bare = q.has('polos');
  let sum = 0, max = 0; for (let k = 0; k < a.length; k++) { const d = Math.abs(a[k]! - b[k]!); sum += d; if (d > max) max = d; }
  return { mean: sum / (W * H * 48), max };
}
/** Stasiun asal dilihat dari titik bebas, seperti saat berjalan (tanpa kereta dan pemandangan perjalanan). */
function look3(x: number, y: number, z: number, tx: number, ty: number, tz: number): typeof stats {
  train.group.visible = ride.group.visible = B.group.visible = false; A.around.setRiding(false); A.group.visible = true;
  camera.position.set(x, y, z); camera.lookAt(tx, ty, tz); camera.updateMatrixWorld(); A.update(camera.position); renderer.render(scene, camera);
  A.around.setRiding(true); ride.group.visible = true;
  return Object.assign(stats, { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles });
}
const slider = document.querySelector<HTMLInputElement>('#s')!;
slider.max = String(seconds); slider.value = get('t', '0');
slider.addEventListener('input', () => { look = get('lihat', 'depan'); at(Number(slider.value)); });
at(Number(slider.value));
Object.assign(window, { ready: true, stats, api: { at: (t: number, v?: string) => { if (v) look = v; return at(t); }, show: (d: number, v?: string) => { if (v) look = v; show(d); return stats; }, sweep, swap, rebase, look3 } });
