import * as THREE from 'three';
import { Ambience, type Scene } from '../src/tokyo/audio/ambience.ts';
import { type Engine, createEngine } from '../src/tokyo/audio/engine.ts';
import { createAudio } from '../src/tokyo/audio/index.ts';
import * as sfx from '../src/tokyo/audio/sfx.ts';
import { createCity } from '../src/tokyo/core/city.ts';
import { heightAt } from '../src/tokyo/core/plan.ts';
import { closePlan, stillOpen } from '../src/tokyo/core/tutup.ts';
import { LINES, STATIONS } from '../src/tokyo/data/tokyo.ts';
import { createCharacter, createCrowd } from '../src/tokyo/people/index.ts';
import type { Rect, StationPlan } from '../src/tokyo/types.ts';
import { createTrainView } from '../src/tokyo/world/train/index.ts';
import { skyAt } from '../src/tokyo/world/sky.ts';

/** ?view=dimas|bayangan|aula|peron|tangga|atas|luar|dalam &st=shinjuku &p=nomor peron &h=nomor aula &tutup=dekat &buka &n=260 &jam=12 &t=detik simulasi
 *  Kereta (luar|dalam): &d=0.2,0.6,1,1.4 kepadatan per gerbong &g=gerbong &yaw= &geser=meter kereta belum sampai &pintu=0..1. Suara: window.ukurSuara(). */
const q = new URLSearchParams(location.search), view = q.get('view') ?? 'aula', time = Number(q.get('jam') ?? 12) * 3600, warm = Number(q.get('t') ?? 20);
const num = (key: string, d: number) => Number(q.get(key) ?? d), id = q.get('st') ?? 'shibuya', base = createCity(STATIONS, LINES).plan(id), end = q.get('tutup') as 'dekat' | 'jauh' | null;
const shut = end && base.platforms.map((p) => closePlan(base, { station: id, serviceId: p.service.id, end })).find((p) => stillOpen(p) && p.platforms.some((x) => x.closed && x.far)), plan = shut || base;

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(innerWidth, innerHeight);
document.body.append(renderer.domElement);
const scene = new THREE.Scene(), sky = skyAt(time), camera = new THREE.PerspectiveCamera(view === 'dimas' || view === 'bayangan' ? 32 : 60, innerWidth / innerHeight, 0.1, 300);
scene.background = sky.horizon; scene.fog = new THREE.Fog(sky.horizon, 40, 160);
scene.add(new THREE.HemisphereLight(sky.top.clone().lerp(new THREE.Color(0xffe0b0), 0.6), 0x6a5a60, 1.3 + sky.ambient));
const sun = new THREE.DirectionalLight(sky.sun, 0.5 + sky.sunIntensity * 0.7);
sun.position.set(4, 9, 6); scene.add(sun);

function stage(p: StationPlan): void {
  const slab = (r: Rect, y: number, h: number, color: number) => { const m = new THREE.Mesh(new THREE.BoxGeometry(r.x1 - r.x0, h, r.z1 - r.z0), new THREE.MeshLambertMaterial({ color })); m.position.set((r.x0 + r.x1) / 2, y + h / 2, (r.z0 + r.z1) / 2); scene.add(m); return m; };
  for (const h of p.halls) slab(h, -0.3, 0.3, 0xcfc6b8);
  for (const f of p.platforms) {
    slab(f.area, f.y - 1, 1, 0xbdb5a8);
    for (const [r, end] of [[f.stair, 'dekat'], [f.far, 'jauh']] as const) if (r) {
      const run = r.z1 - r.z0, ramp = slab(r, -0.1, 0.2, f.closed === end ? 0xd04030 : 0xa39a90), up = heightAt(p, r.z0 + 0.01) > heightAt(p, r.z1 - 0.01) ? 1 : -1;
      ramp.position.y = f.y / 2 - 0.1; ramp.rotation.x = up * Math.atan(0.5); ramp.scale.z = Math.hypot(run, f.y) / run;
    }
    for (const t of f.tracks) for (const d of t.doors) slab({ x0: d.x - 0.4, x1: d.x + 0.4, z0: d.z - 0.7, z1: d.z + 0.7 }, f.y, 0.01, 0xf2c94c);
  }
  for (const o of p.props) slab(o.rect, o.y, o.kind === 'pilar' ? 4 : o.kind === 'gerbang' ? 1 : o.kind === 'bangku' ? 0.45 : 2.4, { pilar: 0xe8e2d6, gerbang: 0x4c6a80 }[o.kind as string] ?? 0x8a9c98);
}

let afterRender = () => {}, samaMs = 0;
const people = [0, 1, 2, 3, 4].map((i) => createCharacter({ look: view === 'bayangan' && i % 2 ? 'bayangan' : 'dimas', seed: i }));
const buildStart = performance.now(), crowd = createCrowd(plan, { count: num('n', 260), seed: 7 }), buildMs = performance.now() - buildStart;
const player = { x: 22, z: 7 }, openTracks: string[] = [], loads: Record<string, readonly number[]> = {};
if (view === 'dimas' || view === 'bayangan') {
  const floor = new THREE.Mesh(new THREE.CircleGeometry(12, 48).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xcfc6b8 }));
  scene.add(floor);
  people.forEach((c, i) => { c.group.position.set(i * 1.25 - 2.5, 0, 0); c.group.rotation.y = q.has('y') ? Number(q.get('y')) : [0.4, 1.2, 2.6, 3.6, -0.7][i]!; scene.add(c.group); });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.42, 0.5), new THREE.MeshLambertMaterial({ color: 0x4c6a80 }));
  seat.position.set(2.5, 0.21, -0.1); seat.rotation.y = people[4]!.group.rotation.y; scene.add(seat);
  camera.position.set(0, 1.6, 7.4); camera.lookAt(0, 0.85, 0);
} else {
  stage(plan);
  const p = plan.platforms[num('p', 0)]!, train = view === 'luar' || view === 'dalam', on = view === 'peron' || train, hall = plan.halls[num('h', 0)]!, south = p.wing === 'selatan' ? 1 : -1;
  Object.assign(player, { x: num('x', hall.x1 / 2), z: hall.z0 + 7 });
  if (on) { player.x = p.area.x0 + 1.6; player.z = p.area.z0 + num('z', 22); if (q.has('buka')) for (const t of p.tracks) { openTracks.push(t.id); loads[t.id] = (q.get('d') ?? '0.5,0.5,0.5,0.5').split(',').map(Number); } }
  const y = on ? p.y : 0;
  people[0]!.group.position.set(player.x, y, player.z); people[0]!.group.rotation.y = on ? 0 : Math.PI / 2;
  scene.add(people[0]!.group, crowd.group);
  camera.position.set(player.x - (on ? 0 : 7), y + 3, player.z - (on ? 7 : 0)); camera.lookAt(player.x, y + 1.3, player.z);
  if (view === 'atas') { camera.position.set(player.x, 35, player.z + 8); camera.lookAt(player.x, 0, player.z); }
  if (view === 'tangga') { const foot = south > 0 ? p.stair.z1 : p.stair.z0; camera.position.set(p.stair.x0 + 5.5, p.y + 3.2, foot + south * 11); camera.lookAt(p.stair.x0 + 2, p.y / 2 + 0.6, foot - south * 4); }
  if (train) trainScene(p);
}
/** Kereta di peron ini, dilihat dari peron atau dari dalam dengan kamera seperti di game. */
function trainScene(p: StationPlan['platforms'][number]): void {
  const t = p.tracks[1], car = num('g', 1), made = createTrainView({ color: t.service.line.color, letter: t.service.line.letter, kind: t.service.kind, underground: true, seed: num('seed', 3) }), load = (q.get('d') ?? '0.2,0.6,1,1.4').split(',').map(Number);
  made.group.position.set(t.x, p.y, p.trainZ0 + num('geser', 0));
  made.setPassengers(load); made.setDoors(num('pintu', 0), -1); made.setInside(view === 'dalam');
  scene.add(made.group);
  const z = p.trainZ0 + car * 16 + 8, yaw = num('yaw', 0);
  if (view === 'luar') { camera.position.set(p.area.x1 - num('jauh', 3.2), p.y + 1.7, z - 3); camera.lookAt(t.x, p.y + 1.3, z + num('ke', 1.5)); people[0]!.group.position.set(p.area.x1 - 1.2, p.y, z + 1); }
  else {
    crowd.group.visible = false; people[0]!.group.position.set(t.x, p.y, z); people[0]!.group.rotation.y = yaw;
    const x = Math.min(0.95, Math.max(-0.95, -Math.sin(yaw) * 0.95 * 3.4)); // sama dengan FollowCamera.train
    camera.position.set(t.x + x, p.y + 1.49, z - Math.cos(yaw) * 0.95 * 3.4); camera.lookAt(t.x + Math.sin(yaw) * 6, p.y + 1.35, z + Math.cos(yaw) * 6);
  }
  afterRender = () => { const a = performance.now(); for (let i = 0; i < 10000; i++) made.setPassengers([...load]); samaMs = (performance.now() - a) / 10000; made.setPassengers(load); };
  Object.assign(window, { kereta: () => { const all = [...scene.children]; for (const c of all) c.visible = c === made.group || c instanceof THREE.Light; renderer.render(scene, camera); const k = { calls: renderer.info.render.calls, tris: renderer.info.render.triangles }; for (const c of all) c.visible = true; return { ...k, samaMs, orang: made.group.children.filter((o) => o instanceof THREE.InstancedMesh).map((o) => `${o.geometry.index!.count / 3}x${o.visible ? o.count : 0}`).join(' ') }; } });
}
const MOVES = [{ speed: 0, sitting: false, running: false }, { speed: 1.5, sitting: false, running: false }, { speed: 3, sitting: false, running: false }, { speed: 5.5, sitting: false, running: true }, { speed: 0, sitting: true, running: false }];
let crowdMs = 0, frames = 0, simulated = 0;
function advance(dt: number): void {
  people.forEach((c, i) => c.update(dt, view === 'dimas' || view === 'bayangan' ? MOVES[i]! : MOVES[0]!));
  const a = performance.now();
  if (view !== 'dimas' && view !== 'bayangan') crowd.update(dt, { player, openTracks: simulated > warm - num('buka', 0) ? openTracks : [], loads }); simulated += dt;
  crowdMs += performance.now() - a; frames++;
}
for (let t = 0; t < warm; t += 1 / 30) advance(1 / 30);
renderer.render(scene, camera); afterRender();
renderer.render(scene, camera);
renderer.info.autoReset = true;

interface Level { name: string; peak: number; rms: number }
const SOUNDS: Record<string, (e: Engine, at: number) => void> = { ...sfx, departureMelody: (e, at) => sfx.departureMelody(e, at, 'shibuya'), footstep: (e, at) => sfx.footstep(e, at, true), bell: (e, at) => sfx.bell(e, at, 880, 0.17, 1, 0.5), melodiLain: (e, at) => sfx.departureMelody(e, at, 'ebisu') };
const SCENES: Record<string, Scene> = {
  judul: { place: 'judul', crowd: 0, night: 0.5, speed: 0 }, aulaRamai: { place: 'aula', crowd: 1, night: 0, speed: 0 }, aulaSepi: { place: 'aula', crowd: 0.1, night: 1, speed: 0 }, peronSiang: { place: 'peron', crowd: 0.6, night: 0, speed: 0 },
  peronMalam: { place: 'peron', crowd: 0.3, night: 1, speed: 0 }, kereta: { place: 'kereta', crowd: 0.6, night: 0, speed: 20 }, keretaPelan: { place: 'kereta', crowd: 0.6, night: 0, speed: 5 }, terowongan: { place: 'terowongan', crowd: 0.6, night: 0, speed: 20 },
};
function level(name: string, b: AudioBuffer, from = 0): Level {
  let peak = 0, sum = 0, n = 0;
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = Math.floor(from * b.sampleRate); i < d.length; i++) { peak = Math.max(peak, Math.abs(d[i]!)); sum += d[i]! ** 2; n++; } }
  return { name, peak: +peak.toFixed(3), rms: +(20 * Math.log10(Math.sqrt(sum / n) + 1e-9)).toFixed(1) };
}
async function ukurSuara(): Promise<{ levels: Level[]; engineMs: number }> {
  const levels: Level[] = []; let engineMs = 0;
  for (const [name, play] of Object.entries(SOUNDS)) { const ctx = new OfflineAudioContext(2, 44100 * 8, 44100); play(createEngine(ctx, 1), 0.05); levels.push(level(name, await ctx.startRendering())); }
  for (const [name, s] of [...Object.entries(SCENES), ['SEMUA', SCENES.aulaRamai!] as const]) {
    const ctx = new OfflineAudioContext(2, 44100 * 10, 44100), t0 = performance.now(), e = createEngine(ctx, 1), amb = new Ambience(e);
    engineMs = performance.now() - t0;
    amb.apply(0); amb.setScene(s); amb.tick(0, 9);
    if (name === 'SEMUA') Object.values(SOUNDS).forEach((play) => play(e, 2));
    levels.push(level(name, await ctx.startRendering(), name === 'SEMUA' ? 0 : 3));
  }
  return { levels, engineMs };
}
Object.assign(window, { ukurSuara, audio: createAudio(), info: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, buildMs, crowdMs: crowdMs / frames, steps: people.map((c) => c.stepCount), programs: renderer.info.programs?.length }), siap: true,
  biaya: () => { const all = [...scene.children]; for (const c of all) c.visible = c === crowd.group || c instanceof THREE.Light; renderer.render(scene, camera); const k = { calls: renderer.info.render.calls, tris: renderer.info.render.triangles }; for (const c of all) c.visible = c === people[0]!.group; renderer.render(scene, camera); const d = { calls: renderer.info.render.calls, tris: renderer.info.render.triangles }; for (const c of all) c.visible = true; renderer.render(scene, camera); return { crowd: k, dimas: d }; } });
let last = performance.now();
if (q.has('hidup')) renderer.setAnimationLoop((now) => { advance(Math.min(0.1, (now - last) / 1000)); last = now; renderer.render(scene, camera); });
