import * as THREE from 'three';
import { CAR_LENGTH, CAR_WIDTH, HALL_DEPTH, TRAIN_LENGTH, type Platform, type Point, type StationId, type StationPlan, type Track } from '../types.ts';
import { type City, callOf } from '../core/city.ts';
import { APPROACH, type Journey, currentCall, trainAt } from '../core/journey.ts';
import { loadsOf } from '../core/kepadatan.ts';
import { leaving } from '../core/motion.ts';
import { snapToFloor } from '../core/move.ts';
import { hash } from '../core/rng.ts';
import { heightAt, isOpen, platformAt } from '../core/plan.ts';
import type { Trip } from '../core/trips.ts';
import { type Character, createCharacter } from '../people/index.ts';
import type { DepartureRow } from '../world/station/index.ts';
import { type TrainView, createRideView, createTrainView } from '../world/train/index.ts';
import { type Clear, HANDOVER, type RideState, clearRange, gapTo, shiftClear } from '../world/train/ride/index.ts';
import type { Gotokuji } from '../world/gotokuji/index.ts';
import { siapkanBayangan, suasanaLama } from '../world/gotokuji/suasana.ts';
import { skyAt } from '../world/sky.ts';
import { FollowCamera } from './camera.ts';
import type { Guide } from './guide.ts';
import { insideCar, yawToStairs } from './orbit.ts';
import type { Mutu } from './kualitas.ts';
import { type Place, PlaceBuilder, TOON_STATION, partsOf } from './place.ts';
import { softFloor, turnTo } from './sela.ts';
import type { GhostSample } from './storage.ts';
import { aimAt, seeThrough } from './tembus.ts';
import { shade, unggah } from './unggah.ts';
import { Transit } from './transit.ts';

const SWAP = 8, MAX_TRAINS = 4, DOOR_SECONDS = 5, AISLE_PACE = 5, WALK_PACE = 4,
  FACE_SPEED = 0.3, // di bawah ini arah geraknya tidak berarti lagi, badan berhenti mengikutinya
  JUMP = 2, // meter dalam satu gambar; lebih dari ini kamera ikut pindah, bukan mengejar
  PLATFORM_PULL = 0.048, // meter per detik game kuadrat; dari peron waktu berjalan 5x, jadi di layar ini terlihat seperti pengereman biasa
  SOFT_STEP = 0.24, SOFT_VIEW = 1.2, // meter: ujung tangga dibulatkan. Badan paling jauh 3 cm dari anak tangganya, kamera boleh lebih
  TRAIN_SOON = 8, TRAIN_NEAR = 14, NEAR_LENS = 1.6, WALL_FADE = 0.9, STEP_SECONDS = 1.1, // detik game sebelum kereta lewat; meter dari pemain; orang di depan lensa larut
  WARM_STATION: StationId = 'ueno', NOON = 43_200, LAMP_LIGHT = 1.5, LAMP_SUN = 0.6, TRAIN_LIT = 1.3, TITLE_LOADS = [0.3, 0.6, 0.5, 0.2];

/** Geseran stasiun di depan ke tempatnya, dilihat dari koordinat stasiun sekarang. */
interface Shift { readonly x: number; readonly y: number; readonly z: number }
const NO_SHIFT: Shift = { x: 0, y: 0, z: 0 };

/** Semua yang terlihat selama bermain. Tidak menyimpan aturan game: posisi dihitung dari Journey dan jam. */
export class Stage {
  readonly scene = new THREE.Scene();
  readonly view = new FollowCamera();
  private hero: Character = createCharacter({ look: 'dimas', seed: 1 });
  private readonly ghost: Character = createCharacter({ look: 'bayangan', seed: 2 });
  private readonly rideView = createRideView();
  private readonly trains = new Map<string, TrainView>();
  private readonly hemi = new THREE.HemisphereLight(0xffffff, 0x4a4038, 1);
  private readonly sun = new THREE.DirectionalLight(0xffffff, 1);
  private readonly at = new THREE.Vector3();
  private readonly eyeAt = new THREE.Vector3(); // yang diikuti kamera: seperti at, tapi ujung tangganya lebih landai
  private walks = false;
  private readonly ghostAt = new THREE.Vector3();
  private toon: Gotokuji | null = null; // Gotokuji bergaya baru dan tokoh utamanya, kalau sudah siap
  private place: Place | null = null;
  private ahead: Place | null = null; // stasiun berikutnya, dilihat dari dalam kereta
  private next: PlaceBuilder | null = null;
  private warm: readonly THREE.Object3D[] = []; // sengaja tidak pernah dilepas
  private heading = 0;
  private travelled = 0;
  private wasRiding = false;
  private stood: StationId | null = null; // stasiun tempat pemain berdiri di frame lalu
  private transit: Transit | null = null;
  private top = false;
  private guideKey = '';

  constructor(public city: City) {
    this.sun.position.copy(SUN_AT); siapkanBayangan(this.sun, 2048);
    this.scene.add(this.hemi, this.sun, this.sun.target, this.hero.group, this.ghost.group, this.rideView.group);
    this.scene.fog = new THREE.Fog(0x000000, 60, 420);
    this.scene.onBeforeRender = (renderer, _scene, camera) => aimAt(renderer, camera, (this.walks || this.view.gliding) && !this.top ? this.hero.group.position : null, this.view.gliding ? this.view.crossing * WALL_FADE : 0);
  }

  setTop(on: boolean): void { this.top = on; this.place?.view.setTopView(on); this.ahead?.view.setTopView(on); }

  reset(): void { this.sunny = null; this.reach(); this.leave(); this.next?.dispose(); this.next = null; this.wasRiding = false; this.stood = null; this.transit = null; this.view.cut(); this.dress(); for (const t of this.trains.values()) this.dropTrain(t); this.trains.clear(); }

  /** Dipanggil setelah semua bagiannya ada di GPU. Badan baru dipakai mulai layar berikutnya, tidak pernah berganti di depan mata. */
  adopt(toon: Gotokuji): void { this.toon = toon; }
  get toonSiap(): boolean { return this.toon !== null; }
  async upload(renderer: THREE.WebGLRenderer, toon: Gotokuji, jeda: () => Promise<void>): Promise<void> {
    const crowd = toon.crowd(this.city.plan(TOON_STATION), { count: 12, seed: 1 }); // tidak dilepas, supaya shadernya tetap ada
    clear({ view: toon.view, crowd });
    await unggah(renderer, { scene: this.scene, camera: this.view.camera, hemi: this.hemi, sun: this.sun }, [toon.view.group, toon.around.group, toon.suasana.langit, toon.tokoh.group, crowd.group], jeda);
  }
  setMutu(mutu: Mutu): void {
    const { shadow } = this.sun, isNew = shadow.mapSize.x !== mutu.bayangan;
    this.mutu = mutu; shadow.mapSize.set(mutu.bayangan, mutu.bayangan);
    if (isNew) { shadow.map?.dispose(); shadow.map = null; }
  }
  private mutu: Mutu = { rasio: 1, bayangan: 2048, selang: 1, orang: 1 };
  private frame = 0;
  private dress(): void {
    const { toon } = this;
    if (!toon || this.hero === toon.tokoh) return;
    this.scene.remove(this.hero.group); this.hero.dispose();
    this.hero = toon.tokoh; this.scene.add(this.hero.group);
  }

  /** Siapkan semua shader sebelum pemain butuh, sepotong demi sepotong. Satu stasiun dan satu kereta disimpan selamanya: kalau semua material dibuang, GPU harus mengompilasi ulang. */
  async prewarm(renderer: THREE.WebGLRenderer, jeda: () => Promise<void>): Promise<void> {
    const builder = new PlaceBuilder(this.city, WARM_STATION, true, NOON, null);
    while (!builder.step()) await jeda();
    const place = builder.finish(), trains = [false, true].map((underground) => createTrainView({ color: '#888888', letter: 'A', kind: 'lokal', underground, seed: 1 }));
    trains[1]!.setInside(true);
    trains.forEach(clip);
    clear(place);
    this.warm = [...partsOf(place), ...trains].map((v) => v.group);
    for (const g of [...this.warm, this.rideView.group, this.hero.group, this.ghost.group]) { await jeda(); await renderer.compileAsync(g, this.view.camera, this.scene); }
    await unggah(renderer, { scene: this.scene, camera: this.view.camera, hemi: this.hemi, sun: this.sun }, [this.rideView.group, ...trains.map((t) => t.group)], jeda); // pemakaian pertama shader juga lama: tanpa ini tersendat saat naik
  }

  private leave(): void {
    if (!this.place) return;
    if (this.place.toon) { this.place.view.setDepartures([]); this.place.view.highlight(null, null); } // stasiun ini disimpan, isi kunjungan lama jangan terbawa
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
    clear(this.place);
    for (const part of partsOf(this.place)) this.scene.add(part.group);
    this.place.view.setTopView(this.top);
  }

  /** Cicil stasiun berikutnya. */
  private prepare(id: StationId, full: boolean, time: number, wayId: string | null): void {
    if (this.next?.id !== id || (full && !this.next.full)) { this.next?.dispose(); this.next = new PlaceBuilder(this.city, id, full, time, wayId, this.toon, this.mutu.orang); return; }
    this.next.step();
  }

  private train(track: Track): TrainView {
    const known = this.trains.get(track.id);
    if (known) return known;
    const { line, kind } = track.service, made = createTrainView({ color: line.color, letter: line.letter, kind, underground: line.underground, seed: track.number * 97 + line.id.length });
    made.setDestination(track.toward);
    made.setHeadlight(track.dir);
    clip(made);
    shade(made, this.shaded);
    this.trains.set(track.id, made);
    this.scene.add(made.group);
    return made;
  }
  private dropTrain(t: TrainView): void { this.scene.remove(t.group); t.dispose(); }

  private keepOnly(ids: ReadonlySet<string>): void {
    for (const [id, t] of this.trains) if (!ids.has(id)) { this.dropTrain(t); this.trains.delete(id); }
  }

  /** Stasiun dan kereta selalu berlampu, jadi orang di dalamnya tidak boleh ikut gelap saat malam. */
  private lights(time: number, underground: boolean, kamera: THREE.Camera = this.view.camera): void {
    const sky = skyAt(time), fog = this.scene.fog as THREE.Fog;
    this.hemi.color.copy(sky.horizon).lerp(WHITE, 0.8);
    this.hemi.intensity = underground ? 1.5 : Math.max(LAMP_LIGHT, sky.ambient * 1.6);
    this.sun.color.copy(sky.sun);
    this.sun.intensity = underground ? 0.5 : Math.max(LAMP_SUN, sky.sunIntensity);
    fog.color.copy(underground ? TUNNEL : sky.horizon);
    fog.near = underground ? 30 : 90; fog.far = underground ? 160 : 520;
    this.scene.background = fog.color;
    this.mood(time, kamera);
  }
  /** Gotokuji membawa matahari, langit, dan bayangannya sendiri; di tempat lain semuanya mati. */
  private mood(time: number, kamera: THREE.Camera): void {
    const { toon, sun } = this, here = toon && [this.ahead, this.place].find((p) => p?.toon), isOn = Boolean(here);
    if (toon && isOn !== this.sunny) {
      this.sunny = isOn; sun.shadow.intensity = isOn ? 1 : 0; toon.tokoh.bayangan.visible = true;
      if (isOn) { toon.suasana.masuk(time); this.scene.add(toon.suasana.langit); } else { suasanaLama(); toon.suasana.langit.removeFromParent(); sun.position.copy(SUN_AT); sun.target.position.set(0, 0, 0); }
    }
    const shaded = isOn && !this.rideView.group.visible; // dari dalam, bayangan atap kereta akan menggelapkan penumpangnya
    if (shaded !== this.shaded) { this.shaded = shaded; for (const t of this.trains.values()) shade(t, shaded); }
    if (!toon || !here) return;
    sun.shadow.intensity = 1 - skyAt(time).lamps; // malam: cahaya bulan terlalu lemah untuk bayangan, tanpa ini kereta berbercak terang
    toon.suasana.waktu(time, here.view.group.position, this.scene.fog as THREE.Fog);
    toon.suasana.langit.visible = !this.rideView.group.visible;
    if (this.place === here && !this.rideView.group.visible) { this.hemi.intensity *= TRAIN_LIT; sun.intensity *= TRAIN_LIT; } // badan kereta seterang bahan toon di sekitarnya
    sun.shadow.needsUpdate = this.frame++ % this.mutu.selang === 0;
    if (sun.shadow.needsUpdate) toon.suasana.sorot(sun, this.hero.group.position, kamera.getWorldDirection(this.gaze));
  }
  private sunny: boolean | null = null; // null: suasana belum pernah dipasang untuk tokoh baru
  private shaded = false;
  private readonly gaze = new THREE.Vector3();

  /** Gotokuji untuk layar judul (latar-judul.ts): tempat, cahaya, dan tokoh yang sama, tanpa perjalanan. Hanya kalau toonSiap; reset() membereskannya. */
  pajang(time: number, dt: number, kamera: THREE.Camera, tokoh: Point & { readonly yaw: number }, kereta: { readonly geser: number; readonly pintu: number }): void {
    this.dress();
    this.walks = true; // yang lewat tepat di depan lensa larut
    this.enter(TOON_STATION, true, time, null);
    const { plan, view, around, crowd } = this.place!, p = plan.platforms[0]!, track = p.tracks[0], car = this.train(track), loads = TITLE_LOADS;
    around.setRiding(false); around.group.visible = true;
    this.rideView.group.visible = this.ghost.group.visible = false;
    cutAt(null);
    this.hero.group.position.set(tokoh.x, p.y, tokoh.z); this.hero.group.rotation.y = tokoh.yaw;
    this.hero.update(dt, { speed: 0, sitting: false, running: false });
    this.lights(time, false, kamera);
    car.setInside(false); car.setPassengers(loads); car.setDoors(kereta.pintu, track.side === 1 ? -1 : 1);
    car.group.position.set(track.x, p.y, p.trainZ0 + kereta.geser);
    crowd.update(dt, { player: kamera.position, clear: 3.9, openTracks: kereta.pintu > 0.5 ? [track.id] : [], loads: { [track.id]: loads } });
    view.update(time, dt, kamera.position); around.update(time, dt);
  }

  /** j: keadaan di antara dua langkah aturan (sela.ts). aim: arah yang ditahan pemain, di koordinat dunia. */
  update(trip: Trip, j: Journey, guide: Guide, rows: () => DepartureRow[], ghost: readonly GhostSample[], aim: Point, dt: number): void {
    if (j.ride) this.riding(trip, j, dt); else this.walking(trip, j, guide, rows, ghost, aim, dt);
    this.view.settle(dt, this.hero.group.position);
    this.walks = j.ride === null;
    this.wasRiding = j.ride !== null;
    this.stood = j.ride ? null : j.station;
  }

  /** Letak kereta yang dilihat dari peron, relatif ke tempat berhentinya. */
  private offset(track: { dir: 1 | -1 }, arr: number, dep: number, time: number): number {
    if (time < arr) return -track.dir * PLATFORM_PULL * (arr - time) ** 2;
    return time > dep ? track.dir * PLATFORM_PULL * (time - dep) ** 2 : 0;
  }
  private doors(arr: number, dep: number, time: number): number { return Math.max(0, Math.min(1, (time - arr) / DOOR_SECONDS, (dep - time) / DOOR_SECONDS)); }

  private walking(trip: Trip, j: Journey, guide: Guide, rows: () => DepartureRow[], ghost: readonly GhostSample[], aim: Point, dt: number): void {
    if (this.ahead) this.reach();
    this.enter(j.station, true, j.time, null);
    this.place!.around.setRiding(false);
    this.place!.around.group.visible = true;
    const { plan, view, around, crowd } = this.place!, here = platformAt(plan, j.pos);
    this.rideView.group.visible = false;
    this.lights(j.time, here?.service.line.underground ?? plan.enclosed);
    const open: string[] = [], shown = new Set<string>(), full: Record<string, readonly number[]> = {};
    const wing = here?.wing ?? (j.pos.z > HALL_MIDDLE ? 'selatan' : 'utara');
    cutAt(plan.platforms.some((p) => p.wing === wing && p.y > 0) ? null : wing); // rel layang terus lewat di atas aula
    const tracks = plan.platforms.filter((p) => p.wing === wing).flatMap((p) => p.tracks.map((track) => ({ p, track }))).sort((a, b) => Math.abs(a.track.x - j.pos.x) - Math.abs(b.track.x - j.pos.x));
    const room = this.view.roomOf(plan);
    // Menunggu dipercepat sampai 80x: keretanya datang lebih cepat daripada kamera sempat minggir, jadi kamera minggir sejak awal menunggu.
    if (j.waiting && here) for (const track of here.tracks) room.occupy(here, track.side);
    for (const { p, track } of tracks) {
      const t = trainAt(this.city, j.station, track, j.time, trip.delay);
      if (!t || j.time > t.dep + APPROACH) continue;
      const doors = this.doors(t.arr, t.dep, j.time);
      const loads = loadsOf(this.city, t);
      full[track.id] = loads;
      if (doors > 0.5) open.push(track.id);
      if (shown.size >= MAX_TRAINS) continue;
      shown.add(track.id);
      const car = this.train(track);
      car.setInside(track.id === this.lastTrack && (this.wasRiding || (this.view.gliding && insideCar(this.view.camera.position, track.x))));
      car.setPassengers(loads);
      car.setDoors(doors, track.side === 1 ? -1 : 1);
      car.group.position.set(track.x, p.y, p.trainZ0 + this.offset(track, t.arr, t.dep, j.time));
      const now = car.group.position.z, soon = p.trainZ0 + this.offset(track, t.arr, t.dep, j.time + TRAIN_SOON);
      if (Math.min(now, soon) < j.pos.z + TRAIN_NEAR && Math.max(now, soon) + TRAIN_LENGTH > j.pos.z - TRAIN_NEAR) room.occupy(p, track.side);
    }
    this.keepOnly(shown);
    const fresh = this.stood !== j.station;
    if (this.wasRiding) this.stepOut(j);
    const inDoor = this.transit?.advance(dt, j.pos) ?? null;
    if (!inDoor) this.transit = null;
    const { x, z } = inDoor ?? j.pos, speed = inDoor ? WALK_PACE : Math.hypot(j.vel.x, j.vel.z), going = !inDoor && j.moving && speed > FACE_SPEED;
    const moved = fresh || Math.hypot(x - this.at.x, z - this.at.z) > JUMP;
    if (inDoor) this.heading = inDoor.heading;
    else if (speed > FACE_SPEED && j.vel.x * aim.x + j.vel.z * aim.z >= 0) this.heading = Math.atan2(j.vel.x, j.vel.z);
    else if (j.moving && Math.hypot(aim.x, aim.z) > 0.01) this.heading = Math.atan2(aim.x, aim.z); // tertahan dinding atau baru berbalik: badan mendahului ke arah yang dituju
    this.at.set(x, inDoor && here ? here.y : softFloor(plan, z, SOFT_STEP), z);
    this.eyeAt.set(x, inDoor && here ? here.y : softFloor(plan, z, SOFT_VIEW), z);
    if (moved) this.view.snap(this.eyeAt);
    if (fresh) {
      if (!this.wasRiding) this.hero.group.rotation.y = this.heading = Math.PI / 2;
      this.view.face(this.wasRiding && here ? yawToStairs(this.view.yaw, stairYaws(here)) : this.heading);
    }
    this.hero.group.position.copy(this.at);
    this.turn(this.heading, dt);
    this.view.station(plan, this.eyeAt, going ? this.heading : null, j.path.length === 0, this.top, dt, inDoor ? undefined : j.vel, j.running && going);
    this.clearView();
    this.hero.update(dt, { speed: Math.min(speed, 7), sitting: false, running: j.running && !inDoor });
    crowd.update(dt, { player: j.pos, vel: j.vel, openTracks: open, loads: full });
    const key = `${guide.trackId}|${guide.exit}`;
    if (key !== this.guideKey) { view.highlight(guide.trackId, guide.exit); this.guideKey = key; }
    view.setDepartures(rows());
    view.update(j.time, dt, this.view.camera.position);
    around?.update(j.time, dt);
    this.showGhost(j, ghost, dt);
  }

  /** Jaring pengaman: kereta yang tetap menelan kamera disembunyikan supaya peronnya terlihat. */
  private clearView(): void {
    const eye = this.view.camera.position;
    for (const { group } of this.trains.values()) group.visible = this.view.gliding || Math.abs(eye.x - group.position.x) > CAR_WIDTH / 2 + 0.2 || eye.z < group.position.z || eye.z > group.position.z + TRAIN_LENGTH;
  }

  /** Jumlah langkah pemain sejak awal, untuk bunyi kaki. */
  get steps(): number { return this.hero.stepCount; }

  private turn(to: number, dt: number): void { this.hero.group.rotation.y = turnTo(this.hero.group.rotation.y, to, dt); }

  private showGhost(j: Journey, samples: readonly GhostSample[], dt: number): void {
    const i = samples.findIndex((s) => s[0] > j.time), a = samples[i - 1], b = samples[i];
    const visible = a !== undefined && b !== undefined && a[1] === j.station && b[1] === j.station && a[2] > -900;
    this.ghost.group.visible = visible;
    if (!visible) return;
    const t = (j.time - a[0]) / Math.max(1e-3, b[0] - a[0]), x = a[2] + (b[2] - a[2]) * t, z = a[3] + (b[3] - a[3]) * t;
    const dx = x - this.ghostAt.x, dz = z - this.ghostAt.z, speed = Math.min(6, Math.hypot(dx, dz) / Math.max(dt, 1e-3));
    if (speed > 0.3) this.ghost.group.rotation.y = Math.atan2(dx, dz);
    this.ghostAt.set(x, heightAt(this.city.plan(j.station), z), z);
    this.ghost.group.position.copy(this.ghostAt);
    this.ghost.update(dt, { speed, sitting: false, running: speed > 4 });
  }

  /** Dari dalam: kereta bergerak menurut jarak dan jadwal sebenarnya. Stasiun yang ditinggalkan, kota, dan stasiun yang dituju tampil bersamaan. */
  private riding(trip: Trip, j: Journey, dt: number): void {
    const ride = j.ride!, { line } = ride.way.service, now = currentCall(trip, ride), next = callOf(ride.way, ride.run, ride.index + 1, trip.delay);
    if (this.ahead?.id === now.station) this.reach();
    const here = this.berth(now.station, ride.way.id), move = next && j.time > now.dep ? leaving(this.city, now, trip.delay, j.time) : null;
    const { track } = here, base = here.platform.trainZ0 + track.dir * (move?.done ?? 0), train = this.train(track), open = j.time >= now.arr && j.time < now.dep;
    if (gapTo(here.clear, base) < HANDOVER) this.enter(now.station, false, j.time, ride.way.id); else this.leave();
    if (this.guideKey) { this.place?.view.highlight(null, null); this.guideKey = ''; } // panah petugas padam begitu naik
    const there = next && this.berth(next.station, ride.way.id), dz = there && move ? base + track.dir * move.left - there.platform.trainZ0 : 0, clear2 = there && move ? shiftClear(there.clear, dz) : null;
    if (next && there && clear2) this.approach(next.station, gapTo(clear2, base) < HANDOVER, { x: track.x - there.track.x, y: here.platform.y - there.platform.y, z: dz }, j.time, ride.way.id);
    this.lastTrack = track.id;
    this.keepOnly(new Set([track.id]));
    cutAt(null);
    this.lights(j.time, line.underground);
    const crowd = here.plan.station.crowd;
    train.group.position.set(track.x, here.platform.y, base);
    train.setInside(this.wasRiding ? !this.view.gliding || insideCar(this.view.camera.position, track.x) : !this.stood); // kulit luarnya berganti tepat saat kamera melewati dindingnya
    train.group.visible = true;
    // Orang baru berganti saat pintu terbuka, bukan di detik keretanya berhenti.
    const before = ride.index > ride.boardIndex && j.time < now.arr + SWAP ? callOf(ride.way, ride.run, ride.index - 1, trip.delay) : null, loads = loadsOf(this.city, before ?? now);
    train.setPassengers(loads);
    train.setDoors(open ? this.doors(now.arr, now.dep, j.time) : 0, track.side === 1 ? -1 : 1);
    const board = this.city.stations.get(next?.station ?? now.station)!;
    train.setNextStop(`${next ? '次は ' : ''}${board.kanji} ${board.name}`);
    this.rideView.group.position.copy(train.group.position);
    this.scenery(ride.way.id, ride.index, move?.done ?? 0, { dir: track.dir, time: j.time, underground: line.underground, density: crowd, clear: here.clear, clear2 });
    this.stand(j, track, here.platform.y, base, dt);
    this.seen(this.place, here.platform.wing, NO_SHIFT, line.underground, j.time, dt, open ? { [track.id]: loads } : {});
    if (this.ahead && there) this.seen(this.ahead, there.platform.wing, { x: track.x - there.track.x, y: here.platform.y - there.platform.y, z: dz }, line.underground, j.time, dt, {});
  }

  /** Tempat berhenti satu jalur di satu stasiun. */
  private berth(id: StationId, wayId: string): { plan: StationPlan; platform: Platform; track: Track; clear: Clear } {
    const plan = this.city.plan(id), platform = plan.platforms.find((p) => p.tracks.some((t) => t.id === wayId))!;
    return { plan, platform, track: platform.tracks.find((t) => t.id === wayId)!, clear: clearRange(plan, platform) };
  }

  /** Siapkan stasiun di depan, selalu lengkap karena pemain boleh turun di mana saja, sedikit demi sedikit, lalu tampilkan saat masih tertutup kabut. */
  private approach(id: StationId, visible: boolean, at: Shift, time: number, wayId: string): void {
    if (!this.ahead) {
      if (!visible) { this.prepare(id, true, time, wayId); return; }
      if (this.next?.id !== id) this.prepare(id, true, time, wayId);
      this.ahead = this.next!.finish();
      this.ahead.view.setTopView(this.top);
      this.next = null;
      clear(this.ahead);
      for (const part of partsOf(this.ahead)) this.scene.add(part.group);
    }
    for (const part of partsOf(this.ahead)) part.group.position.set(at.x, at.y, at.z);
  }

  /** Kereta sampai: stasiun di depan menjadi stasiun sekarang. */
  private reach(): void {
    this.leave();
    this.place = this.ahead;
    this.ahead = null;
    if (this.place) for (const part of partsOf(this.place)) part.group.position.set(0, 0, 0);
  }

  private seen(place: Place | null, wing: 'selatan' | 'utara', at: Shift, underground: boolean, time: number, dt: number, loads: Readonly<Record<string, readonly number[]>>): void {
    if (!place) return;
    place.around.setRiding(true);
    place.around.group.visible = !underground;
    // Dilihat dari sayapnya sendiri, supaya sayap seberang tidak muncul di terowongan bawah aula.
    const eye = this.eye.copy(this.view.camera.position), z = eye.z - at.z;
    eye.set(eye.x - at.x, eye.y - at.y, wing === 'selatan' ? Math.max(HALL_MIDDLE + 0.5, z) : Math.min(HALL_MIDDLE - 0.5, z));
    place.view.update(time, dt, eye);
    place.around.update(time, dt);
    place.crowd.update(dt, { player: OUTSIDE, openTracks: Object.keys(loads), loads });
  }
  private readonly eye = new THREE.Vector3();

  private hop = '';
  private before = 0;
  private lastTrack = '';
  /** Pemandangan di luar jendela, maju tepat sejauh keretanya. */
  private scenery(wayId: string, index: number, done: number, o: Omit<RideState, 'travelled' | 'seed'>): void {
    const hop = `${wayId}#${index}`;
    if (hop !== this.hop) { this.hop = hop; this.before = this.travelled; }
    this.travelled = this.before + done;
    this.rideView.group.visible = true;
    this.rideView.update({ ...o, travelled: this.travelled, seed: hash(wayId) });
  }

  /** Dari dalam gerbong, lewat pintu terdekat, ke peron. */
  private stepOut(j: Journey): void {
    // Aturan game menurunkan pemain di langkah yang sama saat kereta tiba, jadi frame terakhir masih memakai koordinat stasiun sebelumnya.
    const { track, platform } = this.berth(j.station, this.lastTrack), dx = this.lastX - track.x, dz = this.lastBase - platform.trainZ0, dy = this.lastY - platform.y;
    this.at.x -= dx; this.at.z -= dz;
    this.view.camera.position.x -= dx; this.view.camera.position.y -= dy; this.view.camera.position.z -= dz;
    const { x, z } = this.at, door = j.pos.z, side = Math.sign(j.pos.x - x);
    this.transit = new Transit('turun', [{ x, z }, { x, z: door }, { x: x + side * 1.4, z: door }, j.pos]);
    this.at.y -= dy; this.lastX = track.x; this.lastY = platform.y;
    this.view.glide(STEP_SECONDS, this.at, { x: track.x, y: platform.y, side });
  }
  /** Titiknya relatif ke kereta, karena kereta bisa mulai jalan sebelum langkahnya selesai. */
  private stepIn(track: Track, base: number, z: number): void {
    const from = { x: this.at.x, z: this.at.z - base }, side = Math.sign(from.x - track.x);
    this.transit = new Transit('naik', [from, { x: track.x + side * 1.4, z: from.z }, { x: track.x, z: from.z }, { x: track.x, z: z - base }]);
    this.view.glide(STEP_SECONDS, this.at, { x: track.x, y: this.at.y, side });
  }

  private stand(j: Journey, track: Track, y: number, base: number, dt: number): void {
    const z = base + j.ride!.car * CAR_LENGTH + CAR_LENGTH / 2;
    if (!this.wasRiding) {
      if (this.stood) this.stepIn(track, base, z);
      this.heading = track.dir === 1 ? 0 : Math.PI; this.view.face(this.heading); this.at.set(track.x, y, z);
    }
    // Pindah gerbong: berjalan di lorong, tidak melompat.
    const local = this.wasRiding ? this.at.z - this.lastBase : z - base, target = z - base, stepTo = Math.sign(target - local) * Math.min(Math.abs(target - local), dt * AISLE_PACE);
    this.lastBase = base;
    this.lastX = track.x;
    this.lastY = y;
    this.at.set(track.x, y, base + local + stepTo);
    const inDoor = this.transit?.advance(dt, { x: track.x, z: z - base }) ?? null, walking = inDoor !== null || Math.abs(target - local) > 0.05;
    if (!inDoor) this.transit = null;
    this.hero.group.position.copy(this.at);
    if (inDoor) this.hero.group.position.set(inDoor.x, y, base + inDoor.z);
    this.turn(inDoor?.heading ?? (walking ? (stepTo > 0 ? 0 : Math.PI) : this.heading), dt);
    this.hero.update(dt, { speed: walking ? WALK_PACE : 0, sitting: false, running: false });
    this.ghost.group.visible = false;
    this.view.train(this.at, base, this.top, dt);
  }
  private lastBase = 0;
  private lastX = 0;
  private lastY = 0;

  /** Titik lantai yang ditunjuk ketukan: telusuri sinar sampai menyentuh lantai. */
  pick(j: Journey, nx: number, ny: number): Point | null {
    if (j.ride) return null;
    const { camera } = this.view, grid = this.city.grid(j.station), plan = this.city.plan(j.station), lowest = Math.min(0, ...plan.platforms.map((p) => p.y));
    RAY.setFromCamera(new THREE.Vector2(nx, ny), camera);
    const { origin: o, direction: d } = RAY.ray;
    for (let t = 1; t < 120; t += 0.2) {
      const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t;
      const inHall = plan.halls.some((h) => x >= h.x0 && x < h.x1 && z >= h.z0 && z <= h.z1);
      if (y <= (inHall || isOpen(grid, x, z) ? heightAt(plan, z) : lowest) + 0.02) return snapToFloor(grid, { x, z });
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
/** Arah ke tiap tangga peron yang terbuka, tangga aula utama dulu. */
function stairYaws(p: Platform): number[] {
  const hall = p.wing === 'selatan' ? Math.PI : 0, far = p.far && p.closed !== 'jauh' ? [Math.PI - hall] : [];
  return p.closed === 'dekat' && far.length ? far : [hall, ...far];
}
/** Stasiun dan orangnya boleh dilubangi saat menutupi pemain. */
function clear(place: Pick<Place, 'view' | 'crowd'>): void { seeThrough(place.view.group); seeThrough(place.crowd.group, NEAR_LENS); }
function clip(train: TrainView): void {
  seeThrough(train.group, 'gerbong');
  train.group.traverse((o) => { if (o instanceof THREE.Mesh) (o.material as THREE.Material).clippingPlanes = [CUT]; });
}
const SUN_AT = new THREE.Vector3(40, 80, 30), RAY = new THREE.Raycaster(), WHITE = new THREE.Color(0xffffff), TUNNEL = new THREE.Color(0x14161f), OUTSIDE: Point = { x: -999, z: -999 };
