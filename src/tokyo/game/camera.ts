import * as THREE from 'three';
import { CAR_LENGTH, type Point, type StationPlan } from '../types.ts';
import { heightAt } from '../core/plan.ts';
import { RASA } from '../core/rasa.ts';
import { CameraRoom } from './halangan.ts';
import { type Car, type Pose, gaze, insideCar, orbit, poseOf, turnVia, wrap } from './orbit.ts';
import { chase } from './sela.ts';

const DISTANCE = 6.5, TOP_HEIGHT = 34, TOP_BACK = 15, FOLLOW_DELAY = 1.2, FOLLOW = 14;
const PITCH = 0.32, MIN_PITCH = -0.1, MAX_PITCH = 1.1, DRAG = 0.005, PATH_TURN = 1.8, MANUAL_TURN = 0.9, NO_TURN = 2.6;
// Laju kamera dibatasi supaya matanya sempat mengikuti: maju-mundur dan menyamping bersama-sama di bawah 6 meter per detik.
const MAX_PULL = 4.2, MAX_BACK = 3.4, MAX_SIDE = 3.8, MAX_SLIDE = 3.6, MAX_RISE = 3.3, FAR_BEHIND = 9, DRAGGING = 0.1, AHEAD = 13, AHEAD_STEP = 0.1; // AHEAD langkah ke depan: cukup lama untuk maju dari jarak terjauh
const CLOSE = 3, LIFT = 1.1, WIDEN = 0.35, STILL: Point = { x: 0, z: 0 }, PARTS = [1, 0.5, 0.25] as const; // lebih dekat dari CLOSE, kamera naik dan menunduk supaya badan tidak menutupi layar

/** Kamera orang ketiga: seret untuk memutar, lalu pelan-pelan kembali ke belakang pemain saat berjalan. */
export class FollowCamera {
  readonly camera = new THREE.PerspectiveCamera(60, 1, 0.1, 1000);
  yaw = 0; // arah pandang di bidang xz: (sin, cos)
  private pitch = PITCH;
  private idle = 9;
  private readonly look = new THREE.Vector3();
  private readonly was = new THREE.Vector3(); // tempat pemain di gambar sebelumnya
  private boom = DISTANCE;
  private fresh = true; // baru dipindah: langsung di jarak yang benar, tidak meluncur ke sana
  private readonly base = { x: 0, z: 0 };
  private readonly lastBase = { x: 0, z: 0 }; // base di gambar sebelumnya
  private readonly spot = { x: 0, z: 0 }; // letak kamera di bidang lantai
  private readonly ahead = { x: 0, z: 0 };
  private high = 0; // tinggi kamera di gambar sebelumnya
  private wide = 0;
  private fov = 60;
  private readonly calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)') ?? null;
  private roomPlan: StationPlan | null = null;
  private room!: CameraRoom;

  drag(dx: number, dy: number): void {
    this.yaw -= dx * DRAG;
    const before = this.pitch;
    this.pitch = Math.min(MAX_PITCH, Math.max(MIN_PITCH, before + dy * DRAG));
    this.from.yaw -= dx * DRAG; this.from.high += (this.pitch - before) * this.from.away; // geseran yang sedang berjalan ikut diputar
    this.idle = 0;
  }
  face(yaw: number): void { this.yaw = yaw; this.pitch = PITCH; this.idle = 9; this.fresh = true; }
  snap(p: THREE.Vector3): void { this.look.copy(p); this.was.copy(p); this.fresh = true; }

  private readonly from: Pose = { yaw: 0, away: 0, high: 0, aside: 0, above: 0 };
  private readonly to: Pose = { yaw: 0, away: 0, high: 0, aside: 0, above: 0 };
  private readonly aim = new THREE.Vector3();
  private car: Car | null = null;
  private turn: number | null = null; // putaran yang ditempuh; null = belum ada tujuan
  private blend = 1;
  private blendSeconds = 1;
  /** Mengitari pemain dari posisi kamera sekarang ke posisi berikutnya, misalnya saat melangkah masuk kereta. feet: letak pemain yang sedang terlihat. */
  glide(seconds: number, feet: THREE.Vector3, car: Car | null = null): void {
    poseOf(this.camera.position, this.camera.getWorldDirection(this.aim), feet, this.from);
    this.car = car; this.turn = null; this.blend = 0; this.blendSeconds = seconds;
  }
  cut(): void { this.blend = 1; }
  get gliding(): boolean { return this.blend < 1; }
  /** 0..1, naik di awal dan turun di akhir geseran: dinding gerbong yang dilewati lensa ikut larut. */
  get crossing(): number { return Math.min(1, this.blend * 5, (1 - this.blend) * 5); }
  /** Panggil setelah station() atau train(). */
  settle(dt: number, feet: THREE.Vector3): void {
    if (this.blend >= 1) return;
    this.blend = Math.min(1, this.blend + dt / this.blendSeconds);
    const k = this.blend * this.blend * (3 - 2 * this.blend), { camera, from, to } = this;
    if (k >= 1) return;
    poseOf(camera.position, camera.getWorldDirection(this.aim), feet, to);
    this.turn = this.turn === null ? turnVia(from.yaw, to.yaw, this.car?.side ?? 0) : this.turn + wrap(to.yaw - from.yaw - this.turn);
    orbit(from, to, this.turn, k, feet, this.car, camera.position);
    if (!this.car || !insideCar(camera.position, this.car.x)) {
      const { position: at } = camera;
      this.room.aroundPoles(at, at.x, at.z, at.x, at.z, Infinity);
      at.y = Math.max(at.y, this.room.over(at.x, at.z, feet.y));
    }
    gaze(from, to, k, feet, camera.position, this.aim);
    camera.lookAt(this.aim);
  }

  /** Tombol (kanan, maju) menjadi arah di dunia, relatif ke kamera. */
  toWorld(right: number, forward: number, top: boolean): Point {
    const yaw = top ? Math.PI : this.yaw, length = Math.max(1, Math.hypot(right, forward)), s = Math.sin(yaw), c = Math.cos(yaw);
    return { x: (s * forward - c * right) / length, z: (c * forward + s * right) / length };
  }

  roomOf(plan: StationPlan): CameraRoom {
    if (this.roomPlan !== plan) { this.roomPlan = plan; this.room = new CameraRoom(plan); }
    return this.room;
  }

  /** manual: pemain memegang arah. Jalan menyamping tidak memutar kamera, kalau tidak karakter berputar-putar di tempat. */
  private turnBy(yaw: number, heading: number | null, manual: boolean, dt: number): number {
    if (heading === null) return 0;
    const diff = Math.atan2(Math.sin(heading - yaw), Math.cos(heading - yaw)), most = (MAX_SIDE / Math.max(1, Math.cos(this.pitch) * this.boom)) * dt;
    // Jalan mundur ke arah kamera tidak memutar kamera, supaya tidak pusing.
    if (Math.abs(diff) >= NO_TURN) return 0;
    const rate = manual ? MANUAL_TURN * Math.max(0, Math.cos(diff)) : PATH_TURN;
    return Math.min(most, Math.max(-most, diff * (1 - Math.exp(-rate * dt))));
  }

  /** Jarak mendatar yang bebas di belakang (x, z) untuk arah pandang ini. */
  private free(x: number, z: number, yaw: number, early: boolean): number {
    return this.room.reach(x, z, this.look.y, -Math.sin(yaw), -Math.cos(yaw), Math.tan(this.pitch), Math.cos(this.pitch) * DISTANCE, early);
  }

  /** Berputar ke belakang pemain. Kalau di sana ada dinding, putarannya menunggu sampai kamera cukup maju. */
  private turnBehind(heading: number | null, dt: number, manual: boolean): void {
    this.idle += dt;
    if (this.idle < FOLLOW_DELAY) return;
    const { x, z } = this.base, turn = this.turnBy(this.yaw, heading, manual, dt);
    if (!turn) return;
    const need = Math.min(this.free(x, z, this.yaw, false), Math.cos(this.pitch) * this.boom);
    for (const part of PARTS) if (this.free(x, z, this.yaw + turn * part, false) >= need - 1e-3) { this.yaw += turn * part; return; }
  }

  /** Jarak yang dituju: yang bebas sekarang, atau lebih dekat kalau sebentar lagi pemain dan putaran kamera sampai ke tempat sempit. */
  private wanted(heading: number | null, manual: boolean, vel: Point): number {
    const { ahead } = this, late = Math.max(0, RASA.kameraMendekat) * 1.5;
    let best = Infinity, { yaw } = this;
    ahead.x = this.base.x; ahead.z = this.base.z;
    for (let i = 0; i <= AHEAD; i++) {
      best = Math.min(best, this.free(ahead.x, ahead.z, yaw, true) + Math.max(0, i * AHEAD_STEP - late) * MAX_PULL * 0.9);
      if (this.idle + i * AHEAD_STEP >= FOLLOW_DELAY) yaw += this.turnBy(yaw, heading, manual, AHEAD_STEP);
      this.room.inside(ahead.x + vel.x * AHEAD_STEP, ahead.z + vel.z * AHEAD_STEP, ahead);
    }
    return best;
  }

  private pull(goal: number, limit: number, dt: number): void {
    const diff = goal - this.boom, seconds = Math.max(1e-3, diff < 0 ? RASA.kameraMendekat : RASA.kameraMenjauh), back = MAX_BACK * dt;
    this.boom = Math.min(limit, this.fresh ? goal : this.boom + Math.min(back, Math.max(-MAX_PULL * dt, diff * (1 - Math.exp(-dt / seconds)))));
  }

  /** Geser kamera ke tempat yang dituju. Biasanya langsung sampai; kalau tempatnya tiba-tiba pindah (pemain masuk mulut tangga dari samping), kamera menyusur dinding ke sana. */
  private slide(x: number, z: number, dt: number): void {
    const { spot, base, lastBase, room } = this, dx = x - spot.x, dz = z - spot.z, far = Math.hypot(dx, dz), most = MAX_SLIDE * dt + Math.hypot(base.x - lastBase.x, base.z - lastBase.z);
    const k = this.fresh || this.idle < DRAGGING || far < most || far > FAR_BEHIND ? 1 : most / far;
    const { x: fromX, z: fromZ } = spot;
    room.inside(spot.x + dx * k, spot.z + dz * k, spot);
    room.aroundPoles(spot, x, z, fromX, fromZ, k < 1 || far < most ? most : Infinity);
    // Di sudut dinding titik terdekatnya bisa berpindah sisi; memotong sudut itu masih di dalam jarak aman dari dindingnya.
    const moved = Math.hypot(spot.x - fromX, spot.z - fromZ), fit = k < 1 || far < most ? Math.min(1, most / Math.max(moved, 1e-6)) : 1;
    spot.x = fromX + (spot.x - fromX) * fit; spot.z = fromZ + (spot.z - fromZ) * fit;
    lastBase.x = base.x; lastBase.z = base.z;
    this.fresh = false;
  }

  private ease(p: THREE.Vector3, dt: number): void {
    const { look, was } = this;
    look.set(chase(look.x, was.x, p.x, FOLLOW, dt), chase(look.y, was.y, p.y, FOLLOW, dt), chase(look.z, was.z, p.z, FOLLOW, dt));
    was.copy(p);
  }

  station(plan: StationPlan, p: THREE.Vector3, heading: number | null, manual: boolean, top: boolean, dt: number, vel: Point = STILL, running = false): void {
    this.ease(p, dt);
    this.widen(running && !top ? 1 : 0, dt);
    const { look, base, camera } = this, room = this.roomOf(plan);
    room.settle(this.fresh ? Infinity : dt);
    if (top) {
      camera.position.set(look.x, look.y + TOP_HEIGHT, look.z + TOP_BACK);
      camera.lookAt(look);
      return;
    }
    room.inside(look.x, look.z, base);
    this.turnBehind(heading, dt, manual);
    const flat = Math.cos(this.pitch), { yaw, spot } = this, s = Math.sin(yaw), c = Math.cos(yaw);
    this.pull(this.wanted(heading, manual, vel) / flat, this.free(base.x, base.z, yaw, false) / flat, dt);
    const moved = !this.fresh && this.idle >= DRAGGING;
    this.slide(base.x - s * flat * this.boom, base.z - c * flat * this.boom, dt);
    const { x, z } = spot, away = Math.hypot(x - base.x, z - base.z), near = 1 - Math.min(1, away / CLOSE), floor = heightAt(plan, z);
    const over = room.over(x, z, look.y);
    let y = Math.min(Math.max(look.y + 1.5 + Math.tan(this.pitch) * away + LIFT * near, over), room.underLintel(base.x, base.z, look.y, z));
    if (moved) y = Math.min(this.high + MAX_RISE * dt, Math.max(this.high - MAX_RISE * dt, y)); // di mulut tangga batasnya bisa berubah cepat
    this.high = Math.max(Math.min(Math.max(y, over), room.ceiling(x, z)), floor + 0.4 + 0.4 * Math.max(0, floor - look.y)); // menuruni tangga: jangan menyusur anak tangga
    camera.position.set(x, this.high, z);
    camera.lookAt(look.x + s * 1.5 * (1 - near), look.y + 1.55 - 0.35 * near, look.z + c * 1.5 * (1 - near));
  }

  /** Pandangan melebar sedikit saat lari. */
  private widen(to: number, dt: number): void {
    const before = this.wide;
    this.wide += (to - before) * (1 - Math.exp(-dt / WIDEN));
    if (Math.abs(this.wide - to) < 1e-3) this.wide = to;
    this.lens();
  }
  private lens(): void {
    const fov = this.fov + (this.calm?.matches ? 0 : this.wide * RASA.kameraLebarLari);
    if (fov === this.camera.fov) return;
    this.camera.fov = fov;
    this.camera.updateProjectionMatrix();
  }

  /** Di dalam kereta: kamera tetap di lorong supaya tidak menembus dinding. */
  train(p: THREE.Vector3, trainZ0: number, top: boolean, dt: number): void {
    const { camera } = this;
    this.widen(0, dt);
    this.snap(p); // kereta bergerak bersama kamera, jadi tidak perlu dihaluskan
    this.idle += dt;
    if (top) { camera.position.set(p.x, p.y + 22, p.z + 12); camera.lookAt(p); return; }
    const flat = Math.cos(this.pitch), back = 3.4;
    const x = Math.min(0.95, Math.max(-0.95, -Math.sin(this.yaw) * flat * back));
    const z = Math.min(trainZ0 + CAR_LENGTH * 4 - 0.6, Math.max(trainZ0 + 0.6, p.z - Math.cos(this.yaw) * flat * back));
    camera.position.set(p.x + x, p.y + Math.min(1.7, Math.max(0.9, 1.3 + Math.sin(this.pitch) * 0.6)), z);
    camera.lookAt(p.x + Math.sin(this.yaw) * 6, p.y + 1.35 - Math.sin(this.pitch - PITCH) * 5, p.z + Math.cos(this.yaw) * 6);
  }

  resize(aspect: number): void { this.camera.aspect = aspect; this.fov = aspect < 0.8 ? 72 : 60; this.lens(); this.camera.updateProjectionMatrix(); }
}
