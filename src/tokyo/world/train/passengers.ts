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
/** Sikap: titik tiap sikap disimpan sebagai atribut terpisah, lalu dipilih shader per orang. Susunan segitiganya harus sama persis. */
type Pose = 0 | 1 | 2;
type Shape = (pose: Pose, near: boolean) => Mesher;

/** lean: condong per meter ke atas [samping, depan], dihitung dari cincin pertama. */
function loft(m: Mesher, rings: readonly Ring[], paint: Paint, sides = 6, lean: readonly [number, number] = [0, 0], from = rings[0]![0]): void {
  const at = (r: Ring, i: number): V3 => { const t = (i / sides) * Math.PI * 2, h = r[0] - from; return [Math.sin(t) * r[1] + h * lean[0], r[0], r[3] + Math.cos(t) * r[2] + h * lean[1]]; };
  for (let j = 0; j + 1 < rings.length; j++) for (let i = 0; i < sides; i++) m.quad(at(rings[j]!, i), at(rings[j]!, i + 1), at(rings[j + 1]!, i + 1), at(rings[j + 1]!, i), paint);
}
/** y = dasar leher. */
function head(m: Mesher, y: number, z: number, near: boolean, lean: readonly [number, number]): void {
  const base = y - 0.03;
  if (!near) {
    loft(m, [[y + 0.01, 0.066, 0.07, z + 0.01], [y + 0.2, 0.1, 0.108, z + 0.02]], part(SKIN, 1.05), 5, lean, base);
    loft(m, [[y + 0.12, 0.106, 0.09, z - 0.028], [y + 0.24, 0.106, 0.11, z], [y + 0.31, 0.03, 0.035, z]], part(HAIR), 5, lean, base);
    const dx = 0.17 * lean[0], dz = z + 0.128 + 0.17 * lean[1];
    m.quad([dx - 0.045, y + 0.135, dz], [dx + 0.045, y + 0.135, dz], [dx + 0.045, y + 0.153, dz], [dx - 0.045, y + 0.153, dz], part(DARK)); // garis mata, supaya muka terbaca dari peron
    return;
  }
  loft(m, [[base, 0.05, 0.05, z], [y + 0.05, 0.055, 0.06, z + 0.01], [y + 0.09, 0.09, 0.1, z + 0.03], [y + 0.22, 0.1, 0.105, z + 0.02]], part(SKIN, 1.05), 6, lean, base);
  loft(m, [[y + 0.13, 0.108, 0.09, z - 0.025], [y + 0.21, 0.114, 0.118, z + 0.012], [y + 0.27, 0.09, 0.095, z + 0.012], [y + 0.31, 0.0, 0.0, z]], part(HAIR), 6, lean, base);
  loft(m, [[y - 0.06, 0.1, 0.05, z - 0.06], [y + 0.08, 0.115, 0.075, z - 0.035], [y + 0.2, 0.116, 0.1, z - 0.012]], part(LONG_HAIR, 0.92), 6, lean, base);
  const dx = 0.176 * lean[0], dz = 0.176 * lean[1];
  for (const s of [-1, 1]) m.box(s * 0.038 - 0.009 + dx, s * 0.038 + 0.009 + dx, y + 0.135, y + 0.158, z + 0.124 + dz, z + 0.13 + dz, part(DARK), 'Z');
}
function phone(m: Mesher, x: number, y: number, z: number): void {
  m.quad([x + 0.04, y - 0.05, z - 0.045], [x - 0.04, y - 0.05, z - 0.045], [x - 0.04, y + 0.07, z + 0.01], [x + 0.04, y + 0.07, z + 0.01], part(PHONE, 1.3));
  m.quad([x - 0.045, y - 0.055, z - 0.042], [x + 0.045, y - 0.055, z - 0.042], [x + 0.045, y + 0.075, z + 0.016], [x - 0.045, y + 0.075, z + 0.016], part(DARK));
}
/** Bahu, siku, tangan. Dari jauh cukup satu ruas. */
function arm(m: Mesher, points: readonly [V3, V3, V3], near: boolean): void {
  const paint = part(TOP, 0.94), [shoulder, elbow, hand] = points;
  if (!near) { m.tube(shoulder, hand, 0.05, 3, paint); return; }
  m.tube(shoulder, elbow, 0.045, 4, paint, 0.04).tube(elbow, hand, 0.045, 4, paint, 0.04);
  const reach = 0.075 / Math.hypot(hand[0] - elbow[0], hand[1] - elbow[1], hand[2] - elbow[2]), tip = (i: 0 | 1 | 2) => hand[i] + (hand[i] - elbow[i]) * reach;
  m.tube(hand, [tip(0), tip(1), tip(2)], 0.035, 4, part(SKIN));
}

/** Berdiri. 0: pegang gantungan sambil melihat ponsel, 1: tangan turun menjinjing tas, 2: tangan dan ransel rapat di dada (berdesakan). */
const STAND_ARMS: Readonly<Record<Pose, readonly [readonly [V3, V3, V3], readonly [V3, V3, V3]]>> = {
  0: [[[-0.19, 1.34, 0], [-0.23, 1.08, 0.03], [-0.07, 1.16, 0.23]], [[0.19, 1.34, 0], [0.27, 1.5, 0.08], [0.15, 1.7, 0.09]]],
  1: [[[-0.18, 1.34, 0], [-0.22, 1.08, -0.02], [-0.21, 0.84, 0.03]], [[0.18, 1.34, 0], [0.22, 1.08, -0.02], [0.21, 0.84, 0.03]]],
  2: [[[-0.18, 1.34, 0], [-0.2, 1.1, 0.06], [-0.09, 1.28, 0.14]], [[0.18, 1.34, 0], [0.2, 1.1, 0.06], [0.09, 1.28, 0.14]]],
};
const STAND_LEAN: Readonly<Record<Pose, readonly [number, number]>> = { 0: [0, 0.12], 1: [0.1, -0.06], 2: [-0.12, 0.02] };
const standing: Shape = (pose, near) => {
  const m = new Mesher();
  if (near) for (const s of [-1, 1]) {
    m.tube([s * 0.085, 0.05, 0], [s * 0.08, 0.84, 0], 0.052, 5, part(BOTTOM), 0.085);
    m.box(s * 0.085 - 0.045, s * 0.085 + 0.045, 0, 0.075, -0.08, 0.15, part(DARK), 'xXYzZ');
  } else loft(m, [[0, 0.12, 0.06, 0], [0.8, 0.16, 0.1, 0]], part(BOTTOM), 3);
  if (near) loft(m, [[0.76, 0.165, 0.115, 0], [1.3, 0.195, 0.115, -0.005], [1.38, 0.15, 0.09, -0.005], [1.42, 0.05, 0.05, 0]], part(TOP));
  else loft(m, [[0.78, 0.17, 0.115, 0], [1.32, 0.195, 0.115, -0.005], [1.42, 0.06, 0.06, 0]], part(TOP), 5);
  for (const points of STAND_ARMS[pose]) arm(m, points, near);
  head(m, 1.41, 0, near, STAND_LEAN[pose]);
  if (!near) return m;
  phone(m, pose === 1 ? 0.21 : pose === 2 ? 0.08 : -0.02, pose === 1 ? 0.78 : pose === 2 ? 1.34 : 1.22, pose === 1 ? 0.04 : pose === 2 ? 0.17 : 0.28);
  const [x, y, z0, z1] = ([[0, 0.98, -0.2, -0.1], [-0.21, 0.48, -0.03, 0.06], [0, 0.94, 0.09, 0.17]] as const)[pose], w = pose === 1 ? 0.045 : 0.12, d = pose === 1 ? 0.09 : 0;
  return m.box(x - w, x + w, y, y + 0.26, z0 - d, z1 + d, part(BAG), 'xXzZYy');
};

/** Duduk. 0: main ponsel, 1: tertidur dengan kepala terkulai, 2: tegak dengan tas di pangkuan. */
const SIT_LEAN: Readonly<Record<Pose, readonly [number, number]>> = { 0: [0, 0.2], 1: [0.3, 0.42], 2: [0, -0.04] };
const sitting: Shape = (pose, near) => {
  const m = new Mesher();
  if (near) for (const s of [-1, 1]) {
    m.tube([s * 0.08, 0.51, -0.02], [s * 0.095, 0.51, 0.33], 0.085, 5, part(BOTTOM), 0.07);
    m.tube([s * 0.095, 0.53, 0.33], [s * 0.095, 0.06, 0.34], 0.068, 5, part(BOTTOM), 0.05);
    m.box(s * 0.095 - 0.045, s * 0.095 + 0.045, 0, 0.08, 0.27, 0.48, part(DARK), 'xXYZ');
  } else m.box(-0.17, 0.17, 0.44, 0.59, 0, 0.39, part(BOTTOM), 'xXYZ').box(-0.15, 0.15, 0, 0.44, 0.28, 0.4, part(BOTTOM), 'xXZ');
  if (near) loft(m, [[0.44, 0.17, 0.125, 0], [0.95, 0.195, 0.115, -0.045], [1.03, 0.15, 0.09, -0.045], [1.07, 0.05, 0.05, -0.04]], part(TOP));
  else loft(m, [[0.46, 0.18, 0.125, 0], [0.96, 0.2, 0.115, -0.045], [1.07, 0.06, 0.06, -0.04]], part(TOP), 5);
  head(m, 1.06, -0.035, near, SIT_LEAN[pose]);
  if (!near) return m;
  const y = pose === 0 ? 0.74 : 0.66, x = pose === 1 ? 0.09 : 0.05;
  for (const s of [-1, 1]) arm(m, [[s * 0.19, 0.99, -0.04], [s * 0.225, 0.74, 0.03], [s * x, y, 0.21]], near);
  phone(m, 0, pose === 0 ? 0.8 : 0.56, 0.25);
  return m.box(-0.15, 0.15, pose === 2 ? 0.6 : 0.585, pose === 2 ? 0.84 : 0.72, 0.06, 0.18, part(BAG), 'xXYZ');
};
const posed = (shape: Shape, near: boolean) => ({ build(): THREE.BufferGeometry {
  const g = shape(0, near).build();
  return g.setAttribute('aPoseB', shape(1, near).build().getAttribute('position')).setAttribute('aPoseC', shape(2, near).build().getAttribute('position'));
} });

const list = (hex: readonly number[]) => hex.map((h) => new THREE.Color(h));
const PALETTE = {
  uTop: { value: list([0x27324f, 0x3a3d44, 0xe9e4d8, 0x8b2f3b, 0x3f6b5a, 0xc99a4b, 0x6d7fa8, 0xb9a99a]) },
  uBottom: { value: list([0x1d2233, 0x2f3238, 0x3c4a66, 0x6a5a48, 0x8a8577, 0x24272d]) },
  uHair: { value: list([0x14110f, 0x231a15, 0x3a2a20, 0x5c4030, 0x8d8a88, 0x181821]) },
};
const PICK = `
  int bagian = int(aMix.x + 0.5); vec3 acak = vec3(instanceColor.rg, fract(instanceColor.b));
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
      .replace('#include <common>', '#include <common>\nattribute vec2 aMix; attribute vec3 aPoseB; attribute vec3 aPoseC; uniform vec3 uTop[8]; uniform vec3 uBottom[6]; uniform vec3 uHair[6];')
      .replace('#include <color_vertex>', PICK)
      .replace('#include <begin_vertex>', `vec3 transformed = instanceColor.b < 1.0 ? position : instanceColor.b < 2.0 ? aPoseB : aPoseC;
        if ((bagian == 5 && fract(acak.r * 31.0) < 0.5) || (bagian == 7 && fract(acak.g * 29.0) < 0.6)) transformed = vec3(0.0, 0.9, 0.0);`);
    addNearFade(shader, 1.1, 1.9); // penumpang tepat di depan kamera tidak menutupi jendela
  };
  return material;
}

/** press: digeser ke pintu sejauh ini saat gerbong melebihi penuh. */
interface Spot { readonly x: number; readonly z: number; readonly angle: number; readonly pose: Pose; readonly press: number }
interface Person extends Spot { readonly width: number; readonly height: number; readonly color: THREE.Color }
const LEANER = 0.98, INNER = 0.55, BENCH_X = 0.56; // |x| < 0.35 selalu kosong untuk pemain
const DOOR_ROWS = [[INNER, 0.3, 0.84], [0.83, 0.38, 0.92], [1.12, 0.46]] as const, SQUEEZED = [[0.56, 0], [0.86, 0], [1.17, 0], [0.56, 1.3]] as const; // [x, jarak z dari tengah pintu]
const ALONG_X = 1.04; // yang menghadap sepanjang kereta: bahunya lebar, jadi berdiri lebih ke dalam

const turned = <T>(rng: Rng, list: readonly T[]): T => list[Math.floor(rng() * list.length)]!;
/** Acak dalam golongannya: angka kecil terisi lebih dulu. */
function ordered(items: readonly { readonly spot: Spot; readonly rank: number }[], rng: Rng): Spot[] {
  return items.map(({ spot, rank }) => ({ spot, key: rank + rng() * 0.5 })).sort((a, b) => a.key - b.key).map((e) => e.spot);
}
/** Kursi menghadap lorong; ujung bangku diduduki lebih dulu. */
function seatsIn(car: number, rng: Rng): Spot[] {
  return ordered([-1, 1].flatMap((s) => benches(car).flatMap((b) => Array.from({ length: seatCount(b) }, (_, i) => ({
    spot: { x: s * 1.07, z: seatZ(b, i), angle: -s * Math.PI / 2, pose: turned(rng, [0, 0, 1, 2] as const), press: 0 }, rank: i === 0 || i === seatCount(b) - 1 ? 0 : 0.3,
  })))), rng);
}
/** Urutan mengisi: bersandar di samping pintu, depan bangku, ruang pintu, lalu sela-sela yang tersisa. */
function standsIn(car: number, rng: Rng): { readonly normal: Spot[]; readonly extra: Spot[] } {
  const normal: { spot: Spot; rank: number }[] = [], extra: Spot[] = [];
  for (const s of [-1, 1]) {
    const out = s * Math.PI / 2;
    for (const b of benches(car)) for (let z = b.z0; z <= b.z1 + 0.01; z += 0.5) if (z > 1 && z < 15) normal.push({ rank: 0.25, spot: { x: s * BENCH_X, z, angle: out, pose: turned(rng, [0, 0, 1, 2] as const), press: 0 } });
    for (const o of DOOR_OFFSETS) {
      for (const d of [-1, 1]) {
        normal.push({ rank: 0, spot: { x: s * ALONG_X, z: o + d * LEANER, angle: d > 0 ? Math.PI : 0, pose: turned(rng, [0, 1, 2] as const), press: 0 } });
        for (const [x, ...offs] of DOOR_ROWS) for (const off of offs) {
          const angle = x === INNER ? turned(rng, [out, out, -out]) : turned(rng, x > 1 ? [out, out, out, 0, Math.PI] : [out, out, 0, Math.PI, -out]);
          normal.push({ rank: 0.65, spot: { x: s * (x > 1 && angle !== out ? ALONG_X : x), z: o + d * off, angle, pose: turned(rng, [1, 2, 2] as const), press: x > 1 && angle === out ? 0.05 : 0 } });
        }
      }
      for (const [x, off] of SQUEEZED) extra.push({ x: s * x, z: o + (off ? turned(rng, [-1, 1]) * off : 0), angle: out + (x > 1 ? 0 : turned(rng, [0, Math.PI])), pose: x > 1 ? 2 : 1, press: 0 });
    }
  }
  return { normal: ordered(normal, rng), extra: ordered(extra.map((spot) => ({ spot, rank: spot.x > 1 || spot.x < -1 ? 0 : 0.2 })), rng) };
}
/** Warna diputar menurut letak, jadi orang bersebelahan tidak pernah kembar. */
function people(spots: readonly Spot[], car: number, rng: Rng): Person[] {
  const place = new Map([...spots].sort((a, b) => Math.sign(a.x) - Math.sign(b.x) || a.z - b.z).map((p, i) => [p, i]));
  return spots.map((p) => {
    const turn = (step: number) => ((place.get(p)! * step + rng() * 0.12) % 1) * 0.99, tilt = Math.abs(p.x) < 0.6 || Math.abs(p.x) > 1 ? 0.2 : 0.7; // yang di tepi lorong dan di pintu tidak boleh menjulur keluar
    return { ...p, z: car * CAR_LENGTH + p.z + (rng() - 0.5) * 0.06, angle: p.angle + (rng() - 0.5) * tilt, width: 0.94 + rng() * 0.12, height: 0.9 + rng() * 0.17, color: new THREE.Color(turn(0.382), turn(0.29), p.pose + turn(0.618)) };
  });
}

interface Car { readonly seats: Person[]; readonly stands: Person[]; readonly normal: number }
const SEATS_FULL = 0.55, STAND_FROM = 0.3, SQUEEZE = 0.4;
const share = (v: number) => Math.min(1, Math.max(0, v));
const seated = (car: Car, load: number) => Math.round(car.seats.length * share(load / SEATS_FULL) ** 1.3);
const upright = (car: Car, load: number) => (load < 0.1 ? 0 : Math.round(2 + (car.normal - 2) * share((load - STAND_FROM) / (1 - STAND_FROM)) ** 1.5 + (car.stands.length - car.normal) * share((load - 1) / SQUEEZE)));

const matrix = new THREE.Matrix4(), scale = new THREE.Vector3();
function put(mesh: THREE.InstancedMesh, p: Person, squeeze: number): void {
  matrix.makeRotationY(p.angle).scale(scale.set(p.width, p.height, 1)).setPosition(p.x + Math.sign(p.x) * p.press * squeeze, 0, p.z);
  mesh.setMatrixAt(mesh.count, matrix); mesh.setColorAt(mesh.count++, p.color);
}

export interface Passengers { readonly meshes: readonly THREE.InstancedMesh[]; show(loads: readonly number[], inside: boolean): void; dispose(): void }
/** Gerbong tempat kamera berada memakai model rinci; gerbong lain dan tampilan dari luar memakai model ringan. */
export function createPassengers(seed: number): Passengers {
  const rng = mulberry32(seed ^ 0x5e47);
  const cars = Array.from({ length: CARS }, (_, c): Car => { const { normal, extra } = standsIn(c, rng); return { seats: people(seatsIn(c, rng), c, rng), stands: people([...normal, ...extra], c, rng), normal: normal.length }; });
  const most = (of: (c: Car) => number) => ({ all: cars.reduce((n, c) => n + of(c), 0), one: Math.max(...cars.map(of)) }), seats = most((c) => c.seats.length), stands = most((c) => c.stands.length);
  const make = (key: string, shape: Shape, near: boolean, size: number) => {
    const mesh = new THREE.InstancedMesh(shared(`${key}:${near}`, () => posed(shape, near)), crowdMaterial(), size);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(size * 3), 3); // shadernya membaca ini, jadi harus ada sebelum penumpang pertama
    mesh.boundingSphere = CAR_SPHERE;
    mesh.onBeforeRender = (_, __, camera) => { cameraCar = Math.min(CARS - 1, Math.max(0, Math.floor(mesh.worldToLocal(eye.setFromMatrixPosition(camera.matrixWorld)).z / CAR_LENGTH))); };
    return mesh;
  };
  let cameraCar = 0, near = -1, shown: readonly number[] = [];
  const meshes = { seat: [make('duduk', sitting, false, seats.all), make('duduk', sitting, true, seats.one)], stand: [make('berdiri', standing, false, stands.all), make('berdiri', standing, true, stands.one)] } as const, all = [...meshes.seat, ...meshes.stand];
  return {
    meshes: all,
    show(loads, inside) {
      const wanted = inside ? cameraCar : -1; // dibaca saat menggambar, jadi terlambat satu frame
      if (wanted === near && shown.length === loads.length && loads.every((v, i) => v === shown[i])) return;
      near = wanted; shown = [...loads];
      for (const m of all) m.count = 0;
      cars.forEach((car, c) => {
        const load = loads[c] ?? 0, detail = c === near ? 1 : 0, squeeze = share((load - 1) / SQUEEZE);
        for (let i = seated(car, load) - 1; i >= 0; i--) put(meshes.seat[detail], car.seats[i]!, 0);
        for (let i = upright(car, load) - 1; i >= 0; i--) put(meshes.stand[detail], car.stands[i]!, squeeze);
      });
      for (const m of all) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    },
    dispose() { for (const m of all) m.dispose(); },
  };
}
const eye = new THREE.Vector3();
