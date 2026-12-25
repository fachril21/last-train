import * as THREE from 'three';
import type { Point, StationPlan } from '../../types.ts';
import { shadowTexture } from '../character.ts';
import { KINDS, personGeometry } from './looks.ts';
import { crowdMaterial } from './material.ts';
import { FIXED, type Wardrobe, dress } from './palette.ts';
import { CrowdSim } from './sim.ts';
import { type People, Stage } from './state.ts';

export interface Crowd { readonly group: THREE.Group; update(dt: number, s: { player: Point; openTracks: readonly string[] }): void; dispose(): void }

const MAX_PEOPLE = 260, MAX_DETAILED = 36, DYNAMIC = 8, STRIDE = DYNAMIC + FIXED;
const LAYOUT = [['iPos', 4], ['iAnim', 4], ['iShape', 4], ['iSkin', 4], ['iTop', 3], ['iBottom', 3], ['iHair', 3], ['iExtra', 3]] as const;
const NEAR_START = 12, NEAR_MIN = 5, NEAR_MAX = 26, SHADOW_LIFT = 0.018;

/** Satu InstancedBuffer berselang untuk satu jenis orang pada satu tingkat detail = satu draw call. */
class Batch {
  readonly mesh: THREE.Mesh;
  readonly data: Float32Array;
  used = 0;
  private readonly geometry = new THREE.InstancedBufferGeometry();
  private readonly buffer: THREE.InstancedInterleavedBuffer;
  constructor(shape: THREE.BufferGeometry, material: THREE.Material, capacity: number) {
    this.data = new Float32Array(Math.max(1, capacity) * STRIDE);
    this.buffer = new THREE.InstancedInterleavedBuffer(this.data, STRIDE, 1).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedInterleavedBuffer;
    this.geometry.setIndex(shape.getIndex());
    for (const [name, attribute] of Object.entries(shape.attributes)) this.geometry.setAttribute(name, attribute);
    let offset = 0;
    for (const [name, size] of LAYOUT) { this.geometry.setAttribute(name, new THREE.InterleavedBufferAttribute(this.buffer, size, offset)); offset += size; }
    this.mesh = new THREE.Mesh(this.geometry, material);
    this.mesh.frustumCulled = false;
  }
  commit(): void { this.geometry.instanceCount = this.used; this.mesh.visible = this.used > 0; this.buffer.needsUpdate = true; }
  dispose(): void { this.geometry.dispose(); }
}

class CrowdView implements Crowd {
  readonly group = new THREE.Group();
  private readonly sim: CrowdSim;
  private readonly wear: Wardrobe;
  private readonly time = { value: 0 };
  private readonly material = crowdMaterial(this.time);
  private readonly far: Batch[] = [];
  private readonly near: Batch[] = [];
  private readonly shadows: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly phone: Float32Array; // 0..1 halus: tangan naik memegang ponsel
  private radius = NEAR_START;

  constructor(plan: StationPlan, o: { count: number; seed: number }) {
    const count = Math.min(MAX_PEOPLE, Math.max(0, Math.floor(o.count)));
    this.sim = new CrowdSim(plan, { count, seed: o.seed });
    this.wear = dress(count, o.seed);
    this.phone = new Float32Array(count);
    KINDS.forEach((kind, k) => {
      const total = this.wear.kind.reduce((n, v) => n + (v === k ? 1 : 0), 0);
      this.far.push(new Batch(personGeometry(kind, false), this.material, total));
      this.near.push(new Batch(personGeometry(kind, true), this.material, Math.min(total, MAX_DETAILED)));
    });
    this.shadows = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.85, 0.85).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, opacity: 0.5, depthWrite: false }), Math.max(1, count));
    this.shadows.frustumCulled = false;
    (this.shadows.instanceMatrix.array as Float32Array).fill(0);
    this.group.add(...this.far.map((b) => b.mesh), ...this.near.map((b) => b.mesh), this.shadows);
    this.draw(0, plan.hall.x1 / 2, 7);
  }

  update(dt: number, s: { player: Point; openTracks: readonly string[] }): void {
    this.time.value += dt;
    this.sim.update(dt, s);
    this.draw(dt, s.player.x, s.player.z);
  }

  /** Orang dekat pemain memakai model detail; jarinya menyesuaikan supaya jumlahnya tidak melewati anggaran segitiga. */
  private draw(dt: number, px: number, pz: number): void {
    const p = this.sim.people, r2 = this.radius * this.radius, matrix = this.shadows.instanceMatrix.array as Float32Array;
    let detailed = 0, wanted = 0, shadows = 0;
    for (const b of this.far) b.used = 0;
    for (const b of this.near) b.used = 0;
    for (let i = 0; i < p.count; i++) {
      const stage = p.stage[i]!;
      if (stage === Stage.Hidden || p.fade[i]! <= 0.01) continue;
      const dx = p.x[i]! - px, dz = p.z[i]! - pz, close = dx * dx + dz * dz < r2, kind = this.wear.kind[i]!, still = stage === Stage.Queue || stage === Stage.Dwell;
      if (close) wanted++;
      this.phone[i]! += ((still && this.wear.phone[i] ? 1 : 0) - this.phone[i]!) * Math.min(1, dt * 4);
      this.write(close && detailed < MAX_DETAILED ? (detailed++, this.near[kind]!) : this.far[kind]!, p, i);
      const o = shadows++ * 16, size = this.wear.size[i]! * p.fade[i]!;
      matrix[o] = matrix[o + 10] = size; matrix[o + 5] = matrix[o + 15] = 1;
      matrix[o + 12] = p.x[i]!; matrix[o + 13] = p.y[i]! + SHADOW_LIFT; matrix[o + 14] = p.z[i]!;
    }
    this.radius = wanted > MAX_DETAILED ? Math.max(NEAR_MIN, this.radius * 0.97) : wanted < MAX_DETAILED - 10 ? Math.min(NEAR_MAX, this.radius + 0.05) : this.radius;
    for (const b of this.far) b.commit();
    for (const b of this.near) b.commit();
    this.shadows.count = shadows;
    this.shadows.instanceMatrix.needsUpdate = true;
  }

  private write(b: Batch, p: People, i: number): void {
    const { data } = b, o = b.used++ * STRIDE, { fixed } = this.wear, from = i * FIXED;
    data[o] = p.x[i]!; data[o + 1] = p.y[i]!; data[o + 2] = p.z[i]!; data[o + 3] = p.yaw[i]!;
    data[o + 4] = p.phase[i]!; data[o + 5] = p.gait[i]!; data[o + 6] = this.phone[i]!; data[o + 7] = p.fade[i]!;
    for (let k = 0; k < FIXED; k++) data[o + DYNAMIC + k] = fixed[from + k]!;
  }

  dispose(): void {
    for (const b of [...this.far, ...this.near]) b.dispose();
    this.material.dispose();
    this.shadows.geometry.dispose();
    this.shadows.material.map?.dispose();
    this.shadows.material.dispose();
    this.shadows.dispose();
  }
}

export function createCrowd(plan: StationPlan, o: { count: number; seed: number }): Crowd { return new CrowdView(plan, o); }
