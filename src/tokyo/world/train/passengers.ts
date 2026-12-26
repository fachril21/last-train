import * as THREE from 'three';
import { mulberry32, type Rng } from '../../core/rng.ts';
import { addNearFade } from '../station/materials.ts';
import { CARS, CAR_LENGTH, DOOR_OFFSETS } from '../../types.ts';
import { Mesher, type Paint, type V3 } from './builder.ts';
import { CAR_SPHERE, shared } from './geometry.ts';
import { benches, seatCount, seatZ } from './interior.ts';

// Nomor bagian dibaca shader untuk memilih palet per orang.
const TOP = 0, BOTTOM = 1, SKIN = 2, HAIR = 3, DARK = 4, LONG_HAIR = 5, PHONE = 6, BAG = 7;
const part = (id: number, gain = 1): Paint => ({ color: 0xffffff, tint: id, glow: 1, gain });
type Ring = readonly [y: number, rx: number, rz: number, cz: number];

function loft(m: Mesher, rings: readonly Ring[], paint: Paint, sides = 6, cx = 0): void {
  const at = (r: Ring, i: number): V3 => { const t = (i / sides) * Math.PI * 2; return [cx + Math.sin(t) * r[1], r[0], r[3] + Math.cos(t) * r[2]]; };
  for (let j = 0; j + 1 < rings.length; j++) for (let i = 0; i < sides; i++) m.quad(at(rings[j]!, i), at(rings[j]!, i + 1), at(rings[j + 1]!, i + 1), at(rings[j + 1]!, i), paint);
}
/** Kepala condong sedikit ke depan, melihat ponsel. y = dasar leher. */
function head(m: Mesher, y: number, z: number): void {
  loft(m, [[y - 0.03, 0.05, 0.05, z], [y + 0.05, 0.055, 0.06, z + 0.01], [y + 0.09, 0.09, 0.1, z + 0.03], [y + 0.22, 0.1, 0.105, z + 0.02]], part(SKIN, 1.05));
  loft(m, [[y + 0.13, 0.108, 0.09, z - 0.025], [y + 0.21, 0.114, 0.118, z + 0.012], [y + 0.27, 0.09, 0.095, z + 0.012], [y + 0.31, 0.0, 0.0, z]], part(HAIR));
  loft(m, [[y - 0.06, 0.1, 0.05, z - 0.06], [y + 0.08, 0.115, 0.075, z - 0.035], [y + 0.2, 0.116, 0.1, z - 0.012]], part(LONG_HAIR, 0.92));
  for (const s of [-1, 1]) m.box(s * 0.038 - 0.009, s * 0.038 + 0.009, y + 0.135, y + 0.158, z + 0.124, z + 0.13, part(DARK), 'Z');
}
function phone(m: Mesher, x: number, y: number, z: number): void {
  m.quad([x + 0.04, y - 0.05, z - 0.045], [x - 0.04, y - 0.05, z - 0.045], [x - 0.04, y + 0.07, z + 0.01], [x + 0.04, y + 0.07, z + 0.01], part(PHONE, 1.3));
  m.quad([x - 0.045, y - 0.055, z - 0.042], [x + 0.045, y - 0.055, z - 0.042], [x + 0.045, y + 0.075, z + 0.016], [x - 0.045, y + 0.075, z + 0.016], part(DARK));
}
function limb(m: Mesher, points: readonly V3[], r: number, paint: Paint): void {
  for (let i = 0; i + 1 < points.length; i++) m.tube(points[i]!, points[i + 1]!, r, 4, paint, r * 0.88);
}

function standing(): Mesher {
  const m = new Mesher();
  for (const s of [-1, 1]) {
    m.tube([s * 0.085, 0.05, 0], [s * 0.08, 0.84, 0], 0.052, 5, part(BOTTOM), 0.085);
    m.box(s * 0.085 - 0.045, s * 0.085 + 0.045, 0, 0.075, -0.08, 0.15, part(DARK), 'xXYzZ');
  }
  loft(m, [[0.76, 0.165, 0.115, 0], [1.3, 0.195, 0.115, -0.005], [1.38, 0.15, 0.09, -0.005], [1.42, 0.05, 0.05, 0]], part(TOP));
  limb(m, [[-0.19, 1.34, 0], [-0.23, 1.08, 0.03], [-0.07, 1.16, 0.23]], 0.045, part(TOP, 0.94));
  limb(m, [[0.19, 1.34, 0], [0.27, 1.5, 0.08], [0.15, 1.7, 0.09]], 0.045, part(TOP, 0.94));
  m.tube([0.15, 1.68, 0.09], [0.13, 1.76, 0.09], 0.036, 4, part(SKIN)); m.tube([-0.08, 1.15, 0.22], [-0.03, 1.18, 0.27], 0.034, 4, part(SKIN));
  phone(m, -0.02, 1.22, 0.28); head(m, 1.41, 0);
  m.box(-0.12, 0.12, 0.98, 1.24, -0.23, -0.1, part(BAG), 'xXzy').quad([-0.12, 1.24, -0.23], [-0.09, 1.34, -0.1], [0.09, 1.34, -0.1], [0.12, 1.24, -0.23], part(BAG));
  return m;
}
function sitting(): Mesher {
  const m = new Mesher();
  for (const s of [-1, 1]) {
    m.tube([s * 0.08, 0.51, -0.02], [s * 0.095, 0.51, 0.33], 0.085, 5, part(BOTTOM), 0.07);
    m.tube([s * 0.095, 0.53, 0.33], [s * 0.095, 0.06, 0.34], 0.068, 5, part(BOTTOM), 0.05);
    m.box(s * 0.095 - 0.045, s * 0.095 + 0.045, 0, 0.08, 0.27, 0.48, part(DARK), 'xXYZ');
  }
  loft(m, [[0.44, 0.17, 0.125, 0], [0.95, 0.195, 0.115, -0.045], [1.03, 0.15, 0.09, -0.045], [1.07, 0.05, 0.05, -0.04]], part(TOP));
  for (const s of [-1, 1]) limb(m, [[s * 0.19, 0.99, -0.04], [s * 0.225, 0.74, 0.03], [s * 0.05, 0.74, 0.23]], 0.045, part(TOP, 0.94));
  m.tube([-0.06, 0.74, 0.22], [0.06, 0.74, 0.22], 0.04, 4, part(SKIN));
  phone(m, 0, 0.8, 0.25); head(m, 1.06, -0.035);
  m.box(-0.15, 0.15, 0.585, 0.72, 0.06, 0.18, part(BAG), 'xXYZ');
  return m;
}

const list = (hex: readonly number[]) => hex.map((h) => new THREE.Color(h));
const PALETTE = {
  uTop: { value: list([0x27324f, 0x3a3d44, 0xe9e4d8, 0x8b2f3b, 0x3f6b5a, 0xc99a4b, 0x6d7fa8, 0xb9a99a]) },
  uBottom: { value: list([0x1d2233, 0x2f3238, 0x3c4a66, 0x6a5a48, 0x8a8577, 0x24272d]) },
  uHair: { value: list([0x14110f, 0x231a15, 0x3a2a20, 0x5c4030, 0x8d8a88, 0x181821]) },
};
const PICK = `
  int bagian = int(aMix.x + 0.5); vec3 acak = instanceColor;
  vec3 pilih = vec3(0.16, 0.15, 0.17);
  if (bagian == 0) pilih = uTop[int(acak.r * 7.99)];
  else if (bagian == 1) pilih = uBottom[int(acak.g * 5.99)];
  else if (bagian == 2) pilih = mix(vec3(0.84, 0.55, 0.38), vec3(0.95, 0.71, 0.55), fract(acak.b * 17.0));
  else if (bagian == 3 || bagian == 5) pilih = uHair[int(acak.b * 5.99)];
  else if (bagian == 6) pilih = vec3(0.55, 0.85, 1.0);
  else if (bagian == 7) pilih = uTop[int(fract(acak.g * 13.0) * 7.99)] * 0.42;
  vColor = vec4(color * pilih, 1.0);`;
let material: THREE.MeshBasicMaterial | null = null;
function crowdMaterial(): THREE.MeshBasicMaterial {
  if (material) return material;
  material = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, PALETTE);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aMix; uniform vec3 uTop[8]; uniform vec3 uBottom[6]; uniform vec3 uHair[6];')
      .replace('#include <color_vertex>', PICK)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        if ((bagian == 5 && fract(acak.r * 31.0) < 0.5) || (bagian == 7 && fract(acak.g * 29.0) < 0.6)) transformed = vec3(0.0, 0.9, 0.0);`);
    addNearFade(shader, 1.1, 1.9); // penumpang tepat di depan kamera tidak menutupi jendela
  };
  return material;
}

/** Batas orang berdiri, menjaga anggaran 60 ribu segitiga di dalam kereta. */
const MAX_STANDING = 84;
interface Spot { readonly x: number; readonly z: number; readonly angle: number }
/** Kursi menghadap lorong; yang berdiri menghadap jendela atau mengelompok di pintu. Lorong |x| < 0.45 selalu kosong. */
function spots(): { seats: Spot[]; stands: Spot[] } {
  const seats: Spot[] = [], stands: Spot[] = [];
  for (let car = 0; car < CARS; car++) for (const s of [-1, 1]) {
    const z0 = car * CAR_LENGTH, inward = -s * Math.PI / 2;
    for (const b of benches(car)) for (let i = 0; i < seatCount(b); i++) {
      seats.push({ x: s * 1.07, z: z0 + seatZ(b, i), angle: inward });
      if (!b.priority && i % 2 === car % 2) stands.push({ x: s * 0.58, z: z0 + seatZ(b, i), angle: -inward });
    }
    for (const o of DOOR_OFFSETS) for (const d of [-1, 1]) {
      stands.push({ x: s * 1.12, z: z0 + o + d * 0.5, angle: d > 0 ? Math.PI : 0 }, { x: s * 0.7, z: z0 + o + d * 0.62, angle: -inward + d * 0.4 });
    }
  }
  return { seats, stands };
}
function shuffled<T>(items: readonly T[], rng: Rng): T[] {
  return items.map((item) => ({ item, key: rng() })).sort((a, b) => a.key - b.key).map((e) => e.item);
}

function fill(mesh: THREE.InstancedMesh, places: readonly Spot[], rng: Rng): void {
  const matrix = new THREE.Matrix4(), scale = new THREE.Vector3(), color = new THREE.Color();
  places.forEach((p, i) => {
    const h = 0.93 + rng() * 0.13;
    matrix.makeRotationY(p.angle + (rng() - 0.5) * 0.25).scale(scale.set(0.95 + rng() * 0.12, h, 1)).setPosition(p.x, 0, p.z + (rng() - 0.5) * 0.05);
    mesh.setMatrixAt(i, matrix); mesh.setColorAt(i, color.setRGB(rng(), rng(), rng()));
  });
  mesh.boundingSphere = CAR_SPHERE;
}

export interface Passengers { readonly meshes: readonly [THREE.InstancedMesh, THREE.InstancedMesh]; show(density: number): void; dispose(): void }
export function createPassengers(seed: number): Passengers {
  const rng = mulberry32(seed ^ 0x5e47), { seats, stands } = spots();
  const seated = new THREE.InstancedMesh(shared('duduk', sitting), crowdMaterial(), seats.length);
  const upright = new THREE.InstancedMesh(shared('berdiri', standing), crowdMaterial(), MAX_STANDING);
  fill(seated, shuffled(seats, rng), rng); fill(upright, shuffled(stands, rng).slice(0, MAX_STANDING), rng);
  return {
    meshes: [seated, upright],
    show(density) { // kursi terisi dulu, baru orang berdiri
      const d = Math.min(1, Math.max(0, density));
      seated.count = Math.round(seats.length * Math.min(1, d * 1.7));
      upright.count = Math.round(MAX_STANDING * Math.max(0, (d - 0.15) / 0.85));
      seated.visible = seated.count > 0; upright.visible = upright.count > 0;
    },
    dispose() { seated.dispose(); upright.dispose(); },
  };
}
