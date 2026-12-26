import * as THREE from 'three';
import { CAR_LENGTH, type Point, type Rect, type StationPlan } from '../types.ts';
import { heightAt } from '../core/plan.ts';
import { ceilingOf } from '../world/station/papan.ts';

const DISTANCE = 6.5, MIN_DISTANCE = 1.8, TOP_HEIGHT = 34, TOP_BACK = 15, FOLLOW_DELAY = 1.2;
const PITCH = 0.32, MIN_PITCH = -0.1, MAX_PITCH = 1.1, DRAG = 0.005, PATH_TURN = 1.8, MANUAL_TURN = 0.9;

/** Kamera orang ketiga: seret untuk memutar, lalu pelan-pelan kembali ke belakang pemain saat berjalan. */
export class FollowCamera {
  readonly camera = new THREE.PerspectiveCamera(60, 1, 0.1, 1000);
  yaw = 0; // arah pandang di bidang xz: (sin, cos)
  private pitch = PITCH;
  private idle = 9;
  private readonly look = new THREE.Vector3();
  private readonly want = new THREE.Vector3();
  private reach = DISTANCE;

  drag(dx: number, dy: number): void {
    this.yaw -= dx * DRAG;
    this.pitch = Math.min(MAX_PITCH, Math.max(MIN_PITCH, this.pitch + dy * DRAG));
    this.idle = 0;
  }
  face(yaw: number): void { this.yaw = yaw; this.pitch = PITCH; this.idle = 9; this.reach = DISTANCE; }
  snap(p: THREE.Vector3): void { this.look.copy(p); }

  private readonly fromAt = new THREE.Vector3();
  private readonly fromTurn = new THREE.Quaternion();
  private blend = 1;
  private blendSeconds = 1;
  /** Bergeser halus dari posisi kamera sekarang ke posisi berikutnya, misalnya saat melangkah masuk kereta. */
  glide(seconds: number): void { this.fromAt.copy(this.camera.position); this.fromTurn.copy(this.camera.quaternion); this.blend = 0; this.blendSeconds = seconds; }
  cut(): void { this.blend = 1; }
  /** Panggil setelah station() atau train(). */
  settle(dt: number): void {
    if (this.blend >= 1) return;
    this.blend = Math.min(1, this.blend + dt / this.blendSeconds);
    const k = this.blend * this.blend * (3 - 2 * this.blend), { camera } = this;
    camera.position.lerpVectors(this.fromAt, camera.position, k);
    camera.quaternion.slerpQuaternions(this.fromTurn, camera.quaternion, k);
  }

  /** Tombol (kanan, maju) menjadi arah di dunia, relatif ke kamera. */
  toWorld(right: number, forward: number, top: boolean): Point {
    const yaw = top ? Math.PI : this.yaw, length = Math.max(1, Math.hypot(right, forward)), s = Math.sin(yaw), c = Math.cos(yaw);
    return { x: (s * forward - c * right) / length, z: (c * forward + s * right) / length };
  }

  /** manual: pemain memegang arah. Jalan menyamping tidak memutar kamera, kalau tidak karakter berputar-putar di tempat. */
  private turnBehind(heading: number | null, dt: number, manual: boolean): void {
    this.idle += dt;
    if (heading === null || this.idle < FOLLOW_DELAY) return;
    const diff = Math.atan2(Math.sin(heading - this.yaw), Math.cos(heading - this.yaw));
    const rate = manual ? MANUAL_TURN * Math.max(0, Math.cos(diff)) : PATH_TURN;
    // Jalan mundur ke arah kamera tidak memutar kamera, supaya tidak pusing.
    if (Math.abs(diff) < 2.6) this.yaw += diff * (1 - Math.exp(-rate * dt));
  }

  private ease(p: THREE.Vector3, dt: number): void { this.look.lerp(p, 1 - Math.exp(-14 * dt)); }

  station(plan: StationPlan, p: THREE.Vector3, heading: number | null, manual: boolean, top: boolean, dt: number): void {
    this.ease(p, dt);
    const { look, want, camera } = this;
    if (top) {
      camera.position.set(look.x, look.y + TOP_HEIGHT, look.z + TOP_BACK);
      camera.lookAt(look);
      return;
    }
    this.turnBehind(heading, dt, manual);
    const flat = Math.cos(this.pitch), up = Math.sin(this.pitch);
    const place = (d: number) => want.set(look.x - Math.sin(this.yaw) * flat * d, look.y + 1.5 + up * d, look.z - Math.cos(this.yaw) * flat * d);
    let d = DISTANCE;
    while (d > MIN_DISTANCE && !isClear(plan, place(d), look.x)) d -= 0.25;
    this.reach = d < this.reach ? d : Math.min(d, this.reach + dt * 5);
    camera.position.copy(place(this.reach));
    camera.position.y = Math.max(camera.position.y, heightAt(plan, camera.position.z) + 0.4);
    camera.lookAt(look.x + Math.sin(this.yaw) * 1.5, look.y + 1.55, look.z + Math.cos(this.yaw) * 1.5);
  }

  /** Di dalam kereta: kamera tetap di lorong supaya tidak menembus dinding. */
  train(p: THREE.Vector3, trainZ0: number, top: boolean, dt: number): void {
    const { camera, look } = this;
    look.copy(p); // kereta bergerak bersama kamera, jadi tidak perlu dihaluskan
    this.idle += dt;
    if (top) { camera.position.set(p.x, p.y + 22, p.z + 12); camera.lookAt(p); return; }
    const flat = Math.cos(this.pitch), back = 3.4;
    const x = Math.min(0.95, Math.max(-0.95, -Math.sin(this.yaw) * flat * back));
    const z = Math.min(trainZ0 + CAR_LENGTH * 4 - 0.6, Math.max(trainZ0 + 0.6, p.z - Math.cos(this.yaw) * flat * back));
    camera.position.set(p.x + x, p.y + Math.min(1.7, Math.max(0.9, 1.3 + Math.sin(this.pitch) * 0.6)), z);
    camera.lookAt(p.x + Math.sin(this.yaw) * 6, p.y + 1.35 - Math.sin(this.pitch - PITCH) * 5, p.z + Math.cos(this.yaw) * 6);
  }

  resize(aspect: number): void { this.camera.aspect = aspect; this.camera.fov = aspect < 0.8 ? 72 : 60; this.camera.updateProjectionMatrix(); }
}

/** Ruang yang boleh ditempati kamera: aula, atau lorong tangga + peron + relnya. */
function isClear(plan: StationPlan, v: THREE.Vector3, playerX: number): boolean {
  const pad = 0.4, { gates, exitHall } = plan, hall = plan.halls.find((h) => v.z > h.z0 && v.z < h.z1), has = (h: Rect) => v.z > h.z0 && v.z < h.z1;
  // Papan di atas gerbang menutup pandangan, jadi kamera tetap di sisi pemain.
  if ((has(exitHall.barat) && playerX > gates.barat + 1 && v.x < gates.barat + 1.4) || (has(exitHall.timur) && playerX < gates.timur && v.x > gates.timur - 0.4)) return false;
  if (hall && v.z > hall.z0 + pad && v.z < hall.z1 - pad) return v.x > hall.x0 + pad && v.x < hall.x1 - pad && v.y < ceilingOf(plan) - 0.3;
  return plan.platforms.some(({ stair, far, area: a, service, y }) => {
    for (const s of far ? [stair, far] : [stair]) if (v.x > s.x0 + 0.2 && v.x < s.x1 - 0.2 && v.z >= s.z0 - pad && v.z <= s.z1 + pad) return v.y < heightAt(plan, v.z) + 4;
    return v.x > a.x0 - 3 && v.x < a.x1 + 3 && v.z > a.z0 + pad && v.z < a.z1 - pad && v.y < y + (service.line.underground ? 3.9 : 4.2);
  });
}
