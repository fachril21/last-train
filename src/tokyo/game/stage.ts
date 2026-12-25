import * as THREE from 'three';
import { CAR_LENGTH, HALL_DEPTH, PLATFORM_Y, type Point, type StationId, type Track } from '../types.ts';
import { type City, callOf } from '../core/city.ts';
import { APPROACH, type Journey, currentCall, trainAt } from '../core/journey.ts';
import { snapToFloor } from '../core/move.ts';
import { heightAt, isOpen, platformAt } from '../core/plan.ts';
import type { Trip } from '../core/trips.ts';
import { type Character, createCharacter } from '../people/index.ts';
import type { DepartureRow } from '../world/station/index.ts';
import { type TrainView, createRideView, createTrainView } from '../world/train/index.ts';
import { skyAt } from '../world/sky.ts';
import { FollowCamera } from './camera.ts';
import type { Guide } from './guide.ts';
import { type Place, PlaceBuilder, crowdAt, partsOf } from './place.ts';
import type { GhostSample } from './storage.ts';

const MAX_TRAINS = 4, TRAVEL = 95, DOOR_SECONDS = 5, CRUISE = 26, WARM_STATION: StationId = 'ueno', NOON = 43_200, LAMP_LIGHT = 1.5, LAMP_SUN = 0.6;

/** Semua yang terlihat selama bermain. Tidak menyimpan aturan game: posisi dihitung dari Journey dan jam. */
export class Stage {
  readonly scene = new THREE.Scene();
  readonly view = new FollowCamera();
  private readonly hero: Character = createCharacter({ look: 'dimas', seed: 1 });
  private readonly ghost: Character = createCharacter({ look: 'bayangan', seed: 2 });
  private readonly rideView = createRideView();
  private readonly trains = new Map<string, TrainView>();
  private readonly hemi = new THREE.HemisphereLight(0xffffff, 0x4a4038, 1);
  private readonly sun = new THREE.DirectionalLight(0xffffff, 1);
  private readonly at = new THREE.Vector3();
  private readonly ghostAt = new THREE.Vector3();
  private place: Place | null = null;
  private next: PlaceBuilder | null = null;
  private warm: THREE.Object3D[] = [];
  private heading = 0;
  private travelled = 0;
  private wasRiding = false;
  private top = false;
  private guideKey = '';

  constructor(private readonly city: City) {
    this.sun.position.set(40, 80, 30);
    this.scene.add(this.hemi, this.sun, this.hero.group, this.ghost.group, this.rideView.group);
    this.scene.fog = new THREE.Fog(0x000000, 60, 420);
  }

  setTop(on: boolean): void { this.top = on; this.place?.view.setTopView(on); }

  reset(): void { this.leave(); this.next?.dispose(); this.next = null; this.wasRiding = false; for (const t of this.trains.values()) this.dropTrain(t); this.trains.clear(); }

  /** Siapkan semua shader sebelum pemain butuh. Satu stasiun dan satu kereta disimpan selamanya: kalau semua material dibuang, GPU harus mengompilasi ulang. */
  prewarm(renderer: THREE.WebGLRenderer): void {
    if (this.warm.length) return;
    const place = new PlaceBuilder(this.city, WARM_STATION, true, NOON, null).finish();
    const trains = [false, true].map((underground) => createTrainView({ color: '#888888', letter: 'A', kind: 'lokal', underground, seed: 1 }));
    trains[1]!.setInside(true);
    trains.forEach(clip);
    this.warm = [...partsOf(place).map((p) => p.group), ...trains.map((v) => v.group)];
    this.scene.add(...this.warm);
    renderer.compile(this.scene, this.view.camera);
    this.scene.remove(...this.warm);
  }

  private leave(): void {
    if (!this.place) return;
    for (const part of partsOf(this.place)) { this.scene.remove(part.group); part.dispose(); }
    this.place = null;
    this.guideKey = '';
  }

  /** full: stasiun lengkap. Saat hanya lewat naik kereta, cukup peron yang dilewati. */
  private enter(id: StationId, full: boolean, time: number, wayId: string | null): void {
    if (this.place?.id === id && (this.place.full || !full)) return;
    this.leave();
    this.prepare(id, full, time, wayId);
    this.place = this.next!.finish();
    this.next = null;
    for (const part of partsOf(this.place)) this.scene.add(part.group);
    this.place.view.setTopView(this.top);
  }

  /** Cicil stasiun berikutnya. */
  private prepare(id: StationId, full: boolean, time: number, wayId: string | null): void {
    if (this.next?.id !== id || (full && !this.next.full)) { this.next?.dispose(); this.next = new PlaceBuilder(this.city, id, full, time, wayId); return; }
    this.next.step();
  }

  private train(track: Track): TrainView {
    const known = this.trains.get(track.id);
    if (known) return known;
    const { line, kind } = track.service, made = createTrainView({ color: line.color, letter: line.letter, kind, underground: line.underground, seed: track.number * 97 + line.id.length });
    made.setDestination(track.toward);
    made.setHeadlight(track.dir);
    clip(made);
    this.trains.set(track.id, made);
    this.scene.add(made.group);
    return made;
  }
  private dropTrain(t: TrainView): void { this.scene.remove(t.group); t.dispose(); }

  private keepOnly(ids: ReadonlySet<string>): void {
    for (const [id, t] of this.trains) if (!ids.has(id)) { this.dropTrain(t); this.trains.delete(id); }
  }

  /** Stasiun dan kereta selalu berlampu, jadi orang di dalamnya tidak boleh ikut gelap saat malam. */
  private lights(time: number, underground: boolean): void {
    const sky = skyAt(time), fog = this.scene.fog as THREE.Fog;
    this.hemi.color.copy(sky.horizon).lerp(WHITE, 0.8);
    this.hemi.intensity = underground ? 1.5 : Math.max(LAMP_LIGHT, sky.ambient * 1.6);
    this.sun.color.copy(sky.sun);
    this.sun.intensity = underground ? 0.5 : Math.max(LAMP_SUN, sky.sunIntensity);
    fog.color.copy(underground ? TUNNEL : sky.horizon);
    fog.near = underground ? 30 : 90; fog.far = underground ? 160 : 520;
    this.scene.background = fog.color;
  }

  update(trip: Trip, j: Journey, guide: Guide, rows: () => DepartureRow[], ghost: readonly GhostSample[], dt: number): void {
    if (j.ride) this.riding(trip, j, guide, dt); else this.walking(trip, j, guide, rows, ghost, dt);
    this.wasRiding = j.ride !== null;
  }

  private offset(track: { dir: 1 | -1 }, arr: number, dep: number, time: number): number {
    if (time < arr) return -track.dir * TRAVEL * ((arr - time) / APPROACH) ** 2;
    return time > dep ? track.dir * TRAVEL * ((time - dep) / APPROACH) ** 2 : 0;
  }
  private doors(arr: number, dep: number, time: number): number { return Math.max(0, Math.min(1, (time - arr) / DOOR_SECONDS, (dep - time) / DOOR_SECONDS)); }

  private walking(trip: Trip, j: Journey, guide: Guide, rows: () => DepartureRow[], ghost: readonly GhostSample[], dt: number): void {
    this.enter(j.station, true, j.time, null);
    const { plan, view, around, crowd } = this.place!, here = platformAt(plan, j.pos);
    this.rideView.group.visible = false;
    this.lights(j.time, here?.service.line.underground ?? false);
    const open: string[] = [], shown = new Set<string>();
    const wing = here?.wing ?? (j.pos.z > HALL_MIDDLE ? 'selatan' : 'utara');
    cutAt(wing);
    const tracks = plan.platforms.filter((p) => p.wing === wing).flatMap((p) => p.tracks.map((track) => ({ p, track }))).sort((a, b) => Math.abs(a.track.x - j.pos.x) - Math.abs(b.track.x - j.pos.x));
    for (const { p, track } of tracks) {
      const t = trainAt(this.city, j.station, track, j.time, trip.delay);
      if (!t || j.time > t.dep + APPROACH) continue;
      const doors = this.doors(t.arr, t.dep, j.time);
      if (doors > 0.5) open.push(track.id);
      if (shown.size >= MAX_TRAINS) continue;
      shown.add(track.id);
      const car = this.train(track);
      car.setInside(false);
      car.setPassengers(crowdAt(plan.station.crowd, j.time));
      car.setDoors(doors, track.side === 1 ? -1 : 1);
      car.group.position.set(track.x, PLATFORM_Y, p.trainZ0 + this.offset(track, t.arr, t.dep, j.time));
    }
    this.keepOnly(shown);
    const dx = j.pos.x - this.at.x, dz = j.pos.z - this.at.z, speed = this.wasRiding ? 0 : Math.hypot(dx, dz) / Math.max(dt, 1e-3);
    if (speed > 0.3 && speed < 20) this.heading = Math.atan2(dx, dz);
    this.at.set(j.pos.x, heightAt(j.pos.z), j.pos.z);
    if (this.wasRiding || speed > 20) { // baru turun atau baru mulai: menghadap ke tangga atau ke dalam aula
      this.heading = here ? (here.wing === 'selatan' ? Math.PI : 0) : Math.PI / 2;
      this.view.face(this.heading); this.view.snap(this.at);
    }
    this.pose(j);
    this.view.station(plan, this.at, j.moving ? this.heading : null, j.path.length === 0, this.top, dt);
    this.hero.update(dt, { speed: j.moving ? Math.min(speed, 7) : 0, sitting: false, running: j.running });
    crowd?.update(dt, { player: j.pos, openTracks: open });
    const key = `${guide.trackId}|${guide.exit}`;
    if (key !== this.guideKey) { view.highlight(guide.trackId, guide.exit); this.guideKey = key; }
    view.setDepartures(rows());
    view.update(j.time, dt, this.view.camera.position);
    around?.update(j.time, dt);
    this.showGhost(j, ghost, dt);
  }

  /** Jumlah langkah pemain sejak awal, untuk bunyi kaki. */
  get steps(): number { return this.hero.stepCount; }

  private pose(j: Journey): void {
    this.hero.group.position.copy(this.at);
    const diff = Math.atan2(Math.sin(this.heading - this.hero.group.rotation.y), Math.cos(this.heading - this.hero.group.rotation.y));
    this.hero.group.rotation.y += diff * (j.ride ? 1 : 0.25);
  }

  private showGhost(j: Journey, samples: readonly GhostSample[], dt: number): void {
    const i = samples.findIndex((s) => s[0] > j.time), a = samples[i - 1], b = samples[i];
    const visible = a !== undefined && b !== undefined && a[1] === j.station && b[1] === j.station && a[2] > -900;
    this.ghost.group.visible = visible;
    if (!visible) return;
    const t = (j.time - a[0]) / Math.max(1e-3, b[0] - a[0]), x = a[2] + (b[2] - a[2]) * t, z = a[3] + (b[3] - a[3]) * t;
    const dx = x - this.ghostAt.x, dz = z - this.ghostAt.z, speed = Math.min(6, Math.hypot(dx, dz) / Math.max(dt, 1e-3));
    if (speed > 0.3) this.ghost.group.rotation.y = Math.atan2(dx, dz);
    this.ghostAt.set(x, heightAt(z), z);
    this.ghost.group.position.copy(this.ghostAt);
    this.ghost.update(dt, { speed, sitting: false, running: speed > 4 });
  }

  private riding(trip: Trip, j: Journey, guide: Guide, dt: number): void {
    const ride = j.ride!, now = currentCall(trip, ride), next = callOf(ride.way, ride.run, ride.index + 1, trip.delay), { line } = ride.way.service;
    const wanted = next !== null && (ride.alight || next.station === guide.alightAt);
    const arriving = next !== null && j.time > next.arr - APPROACH, near = arriving ? next : now, leaving = j.time < now.dep + APPROACH, atPlatform = arriving || leaving;
    if (atPlatform) this.enter(near.station, arriving && wanted, j.time, ride.way.id);
    else if (this.place) this.leave();
    else if (next) this.prepare(next.station, wanted, j.time, ride.way.id);
    const plan = this.city.plan(near.station), platform = plan.platforms.find((p) => p.tracks.some((t) => t.id === ride.way.id))!, track = platform.tracks.find((t) => t.id === ride.way.id)!;
    const offset = atPlatform ? this.offset(track, near.arr, near.dep, j.time) : 0, train = this.train(track), base = platform.trainZ0 + offset;
    this.keepOnly(new Set([track.id]));
    cutAt(null);
    this.lights(j.time, line.underground);
    train.group.position.set(track.x, PLATFORM_Y, base);
    train.setInside(true);
    train.setPassengers(crowdAt(plan.station.crowd, j.time));
    train.setDoors(atPlatform ? this.doors(near.arr, near.dep, j.time) : 0, track.side === 1 ? -1 : 1);
    train.setNextStop(next ? `Berikutnya: ${this.city.stations.get(next.station)!.name} ${this.city.stations.get(next.station)!.kanji}` : this.city.stations.get(now.station)!.name);
    this.travelled += atPlatform ? 0 : CRUISE * dt;
    this.rideView.group.visible = !atPlatform;
    this.rideView.group.position.copy(train.group.position);
    if (!atPlatform) this.rideView.update({ travelled: this.travelled, dir: track.dir, time: j.time, underground: line.underground, density: plan.station.crowd, seed: plan.seed });
    this.stand(j, track, base, dt);
    if (atPlatform && this.place) { this.place.view.update(j.time, dt, this.view.camera.position); this.place.around?.update(j.time, dt); this.place.crowd?.update(dt, { player: OUTSIDE, openTracks: [] }); }
  }

  private stand(j: Journey, track: Track, base: number, dt: number): void {
    const z = base + j.ride!.car * CAR_LENGTH + CAR_LENGTH / 2;
    if (!this.wasRiding) { this.heading = track.dir === 1 ? 0 : Math.PI; this.view.face(this.heading); this.at.set(track.x, PLATFORM_Y, z); }
    // Pindah gerbong: berjalan di lorong, tidak melompat.
    const local = this.wasRiding ? this.at.z - this.lastBase : z - base, target = z - base, stepTo = Math.sign(target - local) * Math.min(Math.abs(target - local), dt * 14);
    this.lastBase = base;
    this.at.set(track.x, PLATFORM_Y, base + local + stepTo);
    const walking = Math.abs(target - local) > 0.05;
    this.hero.group.position.copy(this.at);
    this.hero.group.rotation.y = walking ? (stepTo > 0 ? 0 : Math.PI) : this.heading;
    this.hero.update(dt, { speed: walking ? 4 : 0, sitting: false, running: false });
    this.ghost.group.visible = false;
    this.view.train(this.at, base, this.top, dt);
  }
  private lastBase = 0;

  /** Titik lantai yang ditunjuk ketukan: telusuri sinar sampai menyentuh lantai. */
  pick(j: Journey, nx: number, ny: number): Point | null {
    if (j.ride) return null;
    const { camera } = this.view, grid = this.city.grid(j.station), { bounds } = this.city.plan(j.station);
    RAY.setFromCamera(new THREE.Vector2(nx, ny), camera);
    const { origin: o, direction: d } = RAY.ray;
    for (let t = 1; t < 120; t += 0.2) {
      const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t;
      const onFloor = (z >= 0 && z <= HALL_DEPTH ? x >= bounds.x0 && x < bounds.x1 : isOpen(grid, x, z)) ? heightAt(z) : PLATFORM_Y;
      if (y <= onFloor + 0.02) return snapToFloor(grid, { x, z });
    }
    return null;
  }
}
/** Satu bidang potong untuk semua kereta: rel berakhir di terowongan bawah aula, jangan tembus ke sayap seberang. */
const CUT = new THREE.Plane(new THREE.Vector3(0, 0, 1), 1e4), HALL_MIDDLE = HALL_DEPTH / 2, NO_CUT = 1e4;
function cutAt(wing: 'selatan' | 'utara' | null): void {
  CUT.normal.set(0, 0, wing === 'utara' ? -1 : 1);
  CUT.constant = wing === null ? NO_CUT : wing === 'utara' ? HALL_MIDDLE : -HALL_MIDDLE;
}
function clip(train: TrainView): void {
  train.group.traverse((o) => { if (o instanceof THREE.Mesh) (o.material as THREE.Material).clippingPlanes = [CUT]; });
}
const RAY = new THREE.Raycaster(), WHITE = new THREE.Color(0xffffff), TUNNEL = new THREE.Color(0x14161f), OUTSIDE: Point = { x: -999, z: -999 };
