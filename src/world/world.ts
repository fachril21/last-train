import * as THREE from 'three';
import { TRAIN_START, WIDTH, type Point, doors, heightAt, platformAt } from '../core/layout.ts';
import { type Call, type PlatformId, type StationId, type Train, callAt, upcoming } from '../core/network.ts';
import { APPROACH_SECONDS, type Night, type NightState, currentTrain } from '../core/night.ts';
import { createStation, createTrain } from './station.ts';

const AZIMUTH = (25 * Math.PI) / 180;
const ELEVATION = (50 * Math.PI) / 180;
const CAMERA_DISTANCE = 60;
const TRAVEL = 60; // jarak kereta bergerak saat masuk dan keluar
const DOOR_SECONDS = 4;
const TRACK_LEFT = 5, TRACK_RIGHT = 11;
const ACCENTS: Readonly<Record<string, string>> = { Hana: '#d2547f', Kita: '#2c8c7c', Hoshi: '#4b57b8' };

export type Pick = { readonly kind: 'floor'; readonly point: Point } | { readonly kind: 'train'; readonly platform: PlatformId } | null;

/** Ubah arah tombol (kanan, atas di layar) ke arah di dunia. */
export function screenToWorld(right: number, up: number): Point {
  const length = Math.max(1, Math.hypot(right, up));
  return { x: (right * Math.cos(AZIMUTH) - up * Math.sin(AZIMUTH)) / length, z: (-right * Math.sin(AZIMUTH) - up * Math.cos(AZIMUTH)) / length };
}

function trainOffset(call: Call, time: number, platform: PlatformId): number {
  const forward = platform === 1 ? 1 : -1; // peron 1 bergerak ke +z, peron 2 ke -z
  if (time < call.arr) return -forward * TRAVEL * ((call.arr - time) / APPROACH_SECONDS) ** 2;
  if (time > call.dep) return forward * TRAVEL * ((time - call.dep) / APPROACH_SECONDS) ** 2;
  return 0;
}

const isNear = (call: Call, time: number) => time > call.arr - APPROACH_SECONDS && time < call.dep + APPROACH_SECONDS;

export function createWorld(canvas: HTMLCanvasElement, night: Night) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1a2342);
  scene.add(new THREE.HemisphereLight(0xaebcff, 0x3a2f2a, 1.9));
  const lamp = new THREE.DirectionalLight(0xffe2b0, 2.2);
  lamp.position.set(10, 30, 18);
  scene.add(lamp);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 200);

  const station = createStation();
  const trains = { 1: createTrain(1), 2: createTrain(2) } as const;
  const player = createPlayer();
  const scenery = createScenery();
  scene.add(station.group, trains[1].group, trains[2].group, player.group, scenery);

  let labelled: StationId | null = null;
  let facing = 0;
  let last: Point = { x: 0, z: 0 };
  const focus = new THREE.Vector3();
  let playerHeight = 0;
  let snap = true;

  function label(id: StationId): void {
    if (labelled === id) return;
    labelled = id;
    const to = (platform: PlatformId) => upcoming(night.trains, id, 0).find(({ train }) => train.platform === platform)?.train.destination ?? null;
    station.setLabels(id, ACCENTS[id] ?? '#f08a24', { 1: to(1), 2: to(2) });
    snap = true;
  }

  function showTrain(platform: PlatformId, id: StationId, time: number, forced?: Train): number {
    const train = forced ?? night.trains.find((t) => { const c = callAt(t, id); return t.platform === platform && c !== undefined && isNear(c, time); });
    const call = train && callAt(train, id);
    const view = trains[platform];
    view.group.visible = train !== undefined;
    if (!call || !isNear(call, time)) { view.setDoors(0); view.group.position.z = 0; return 0; }
    const open = Math.min(1, (time - call.arr) / DOOR_SECONDS, (call.dep - time) / DOOR_SECONDS);
    view.setDoors(Math.max(0, open));
    view.group.position.z = trainOffset(call, time, platform);
    return view.group.position.z;
  }

  function resize(): void {
    const w = window.innerWidth, h = window.innerHeight;
    const half = Math.max(8, 7 / (w / h));
    camera.top = half; camera.bottom = -half; camera.right = half * (w / h); camera.left = -camera.right;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }
  window.addEventListener('resize', resize);
  resize();

  const ray = new THREE.Raycaster();
  return {
    renderer,
    reset(): void { snap = true; labelled = null; },
    pick(clientX: number, clientY: number): Pick {
      ray.setFromCamera(new THREE.Vector2((clientX / window.innerWidth) * 2 - 1, 1 - (clientY / window.innerHeight) * 2), camera);
      const visible = ([1, 2] as const).filter((p) => trains[p].group.visible);
      const hit = ray.intersectObjects([...station.floors, ...visible.map((p) => trains[p].group)], true).find((h) => h.object.visible); // raycaster ikut mengenai bagian yang disembunyikan
      if (!hit) {
        const ground = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -playerHeight), new THREE.Vector3());
        const besideTrack = ground && ground.z >= TRAIN_START && ground.x > TRACK_LEFT && ground.x < TRACK_RIGHT ? visible.find((p) => p === (ground.x < WIDTH / 2 ? 1 : 2)) : undefined;
        if (besideTrack) return { kind: 'train', platform: besideTrack };
        return ground ? { kind: 'floor', point: { x: ground.x, z: ground.z } } : null;
      }
      const platform = visible.find((p) => { let o: THREE.Object3D | null = hit.object; while (o && o !== trains[p].group) o = o.parent; return o !== null; });
      return platform ? { kind: 'train', platform } : { kind: 'floor', point: { x: hit.point.x, z: hit.point.z } };
    },
    render(state: NightState, dt: number): void {
      const riding = currentTrain(night, state);
      const near = riding?.calls.find((c) => isNear(c, state.time));
      const between = riding !== undefined && !near;
      station.group.visible = !between;
      scenery.visible = between;
      if (!between) label(near?.station ?? state.station);
      const offsets = { 1: 0, 2: 0 };
      for (const p of [1, 2] as const) {
        offsets[p] = showTrain(p, near?.station ?? state.station, state.time, riding?.platform === p ? riding : undefined);
        if (between && riding.platform !== p) trains[p].group.visible = false;
        // Kamera ada di sisi peron 2, jadi kereta peron 1 menutupi pemain yang berdiri di belakangnya.
        const behind = p === 1 && !riding && platformAt(state.pos) === 1;
        trains[p].setCutaway(riding?.platform === p || behind, behind || (p === 1 && riding?.platform === 1));
      }
      if (between) scenery.position.z = (((state.time * 3) % 24) + 24) % 24 * (riding.platform === 1 ? -1 : 1);

      const at = riding ? { x: riding.platform === 1 ? 6.5 : 9.5, z: doors(riding.platform)[1]!.z + offsets[riding.platform] } : state.pos;
      const y = riding ? 0 : heightAt(state.pos.z);
      playerHeight = y;
      const dx = at.x - last.x, dz = at.z - last.z;
      const moved = !riding && Math.hypot(dx, dz) > 0.001 && Math.hypot(dx, dz) < 1;
      if (moved) facing = Math.atan2(dx, dz);
      last = at;
      player.group.position.set(at.x, y + (moved ? Math.abs(Math.sin(state.stats.moveSeconds * 11)) * 0.12 : 0), at.z);
      player.group.rotation.y = facing;
      player.group.scale.y = state.sitting ? 0.75 : 1;

      // Kamera melihat sedikit ke arah peron supaya kereta yang masuk terlihat.
      const lead = !riding && platformAt(state.pos) ? (platformAt(state.pos) === 1 ? 2 : -2) : 0;
      const target = new THREE.Vector3(at.x + lead, y, at.z);
      if (snap || riding) focus.copy(target); else focus.lerp(target, 1 - Math.exp(-6 * dt));
      snap = false;
      camera.position.set(focus.x + Math.sin(AZIMUTH) * Math.cos(ELEVATION) * CAMERA_DISTANCE, focus.y + Math.sin(ELEVATION) * CAMERA_DISTANCE, focus.z + Math.cos(AZIMUTH) * Math.cos(ELEVATION) * CAMERA_DISTANCE);
      camera.lookAt(focus);
      renderer.render(scene, camera);
    },
  };
}

function createPlayer(): { group: THREE.Group } {
  const group = new THREE.Group();
  const part = (w: number, h: number, d: number, y: number, color: number, z = 0) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color }));
    mesh.position.set(0, y, z);
    return mesh;
  };
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.65, 24), new THREE.MeshBasicMaterial({ color: 0xffd98a }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06;
  group.add(part(0.45, 0.6, 0.35, 0.3, 0x2b3350), part(0.6, 0.65, 0.4, 0.9, 0xd6452f), part(0.45, 0.42, 0.45, 1.45, 0xe6b78f), part(0.48, 0.16, 0.48, 1.7, 0x2a1c18), part(0.4, 0.45, 0.2, 0.95, 0x4a3324, -0.3), ring);
  return { group };
}

/** Rumah dan tiang yang lewat di luar jendela saat kereta jalan. Berulang tiap 24 meter. */
function createScenery(): THREE.Group {
  const group = new THREE.Group();
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const houses = new THREE.InstancedMesh(geometry, new THREE.MeshLambertMaterial({ color: 0x3b4870 }), 40);
  const poles = new THREE.InstancedMesh(geometry, new THREE.MeshLambertMaterial({ color: 0x6b7186 }), 20);
  const windows = new THREE.InstancedMesh(geometry, new THREE.MeshBasicMaterial({ color: 0xffd98a }), 40);
  const m = new THREE.Matrix4();
  for (let i = 0; i < 40; i++) {
    const left = i % 2 === 0, k = Math.floor(i / 2) % 2, z = (Math.floor(i / 4) - 4) * 24 + k * 12;
    const h = 2 + k * 1.5, x = left ? -2 : 18;
    houses.setMatrixAt(i, m.makeScale(6, h, 7).setPosition(x, h / 2 - 1, z));
    windows.setMatrixAt(i, m.makeScale(1.2, 0.8, 0.1).setPosition(x, h / 2 - 0.6, z + 3.52));
  }
  for (let i = 0; i < 20; i++) poles.setMatrixAt(i, m.makeScale(0.2, 5, 0.2).setPosition(i % 2 ? 3.6 : 12.4, 1.5, (Math.floor(i / 2) - 4) * 24 + 6));
  const ground = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ color: 0x232c4a }));
  ground.scale.set(80, 0.2, 400); ground.position.set(8, -1.1, 20);
  group.add(ground, houses, windows, poles);
  return group;
}
