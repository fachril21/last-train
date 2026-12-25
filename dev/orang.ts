import * as THREE from 'three';
import { Ambience, type Scene } from '../src/tokyo/audio/ambience.ts';
import { type Engine, createEngine } from '../src/tokyo/audio/engine.ts';
import { createAudio } from '../src/tokyo/audio/index.ts';
import * as sfx from '../src/tokyo/audio/sfx.ts';
import { buildPlan } from '../src/tokyo/core/plan.ts';
import { CONTOH_LINES, CONTOH_STATIONS } from '../src/tokyo/data/contoh.ts';
import { createCharacter, createCrowd } from '../src/tokyo/people/index.ts';
import { PLATFORM_Y, type Rect, type Service, type StationPlan } from '../src/tokyo/types.ts';
import { skyAt } from '../src/tokyo/world/sky.ts';

/** ?view=dimas|aula|peron|bayangan &jam=12 &t=detik simulasi. Suara: window.ukurSuara(). */
const q = new URLSearchParams(location.search), view = q.get('view') ?? 'aula', time = Number(q.get('jam') ?? 12) * 3600, warm = Number(q.get('t') ?? 20);
const services: Service[] = CONTOH_LINES.flatMap((line) => [{ id: `${line.id}-lokal`, line, kind: 'lokal' as const, stops: line.stops, headway: 5 }, ...(line.rapidStops ? [{ id: `${line.id}-cepat`, line, kind: 'cepat' as const, stops: line.rapidStops, headway: 9 }] : [])]);
const plan = buildPlan(CONTOH_STATIONS.find((s) => s.id === 'shibuya')!, services, (id) => id);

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
  slab(p.hall, -0.3, 0.3, 0xcfc6b8);
  for (const f of p.platforms) {
    slab(f.area, PLATFORM_Y - 1, 1, 0xbdb5a8);
    const ramp = slab(f.stair, -3, 0.2, 0xa39a90), south = f.wing === 'selatan' ? 1 : -1;
    ramp.position.y = -2.6; ramp.rotation.x = south * Math.atan(0.5); ramp.scale.z = Math.hypot(10, 5) / 10;
    for (const t of f.tracks) for (const d of t.doors) slab({ x0: d.x - 0.4, x1: d.x + 0.4, z0: d.z - 0.7, z1: d.z + 0.7 }, PLATFORM_Y, 0.01, 0xf2c94c);
  }
  for (const o of p.props) slab(o.rect, o.y, o.kind === 'pilar' ? 4 : o.kind === 'gerbang' ? 1 : o.kind === 'bangku' ? 0.45 : 2.4, { pilar: 0xe8e2d6, gerbang: 0x4c6a80 }[o.kind as string] ?? 0x8a9c98);
}

const people = [0, 1, 2, 3, 4].map((i) => createCharacter({ look: view === 'bayangan' && i % 2 ? 'bayangan' : 'dimas', seed: i }));
const buildStart = performance.now(), crowd = createCrowd(plan, { count: 260, seed: 7 }), buildMs = performance.now() - buildStart;
const player = { x: 22, z: 7 }, openTracks: string[] = [];
if (view === 'dimas' || view === 'bayangan') {
  const floor = new THREE.Mesh(new THREE.CircleGeometry(12, 48).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xcfc6b8 }));
  scene.add(floor);
  people.forEach((c, i) => { c.group.position.set(i * 1.25 - 2.5, 0, 0); c.group.rotation.y = q.has('y') ? Number(q.get('y')) : [0.4, 1.2, 2.6, 3.6, -0.7][i]!; scene.add(c.group); });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.42, 0.5), new THREE.MeshLambertMaterial({ color: 0x4c6a80 }));
  seat.position.set(2.5, 0.21, -0.1); seat.rotation.y = people[4]!.group.rotation.y; scene.add(seat);
  camera.position.set(0, 1.6, 7.4); camera.lookAt(0, 0.85, 0);
} else {
  stage(plan);
  const p = plan.platforms[0]!, on = view === 'peron';
  if (on) { player.x = p.area.x0 + 1.6; player.z = p.area.z0 + 22; if (q.has('buka')) openTracks.push(p.tracks[0].id, p.tracks[1].id); }
  const y = on ? PLATFORM_Y : 0;
  people[0]!.group.position.set(player.x, y, player.z); people[0]!.group.rotation.y = on ? 0 : Math.PI / 2;
  scene.add(people[0]!.group, crowd.group);
  camera.position.set(player.x - (on ? 0 : 7), y + 3, player.z - (on ? 7 : 0)); camera.lookAt(player.x, y + 1.3, player.z);
  if (view === 'atas') { camera.position.set(player.x, 35, player.z + 8); camera.lookAt(player.x, 0, player.z); }
}
const MOVES = [{ speed: 0, sitting: false, running: false }, { speed: 1.5, sitting: false, running: false }, { speed: 3, sitting: false, running: false }, { speed: 5.5, sitting: false, running: true }, { speed: 0, sitting: true, running: false }];
let crowdMs = 0, frames = 0;
function advance(dt: number): void {
  people.forEach((c, i) => c.update(dt, view === 'dimas' || view === 'bayangan' ? MOVES[i]! : MOVES[0]!));
  const a = performance.now();
  if (view !== 'dimas' && view !== 'bayangan') crowd.update(dt, { player, openTracks });
  crowdMs += performance.now() - a; frames++;
}
for (let t = 0; t < warm; t += 1 / 30) advance(1 / 30);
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
