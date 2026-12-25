import * as THREE from 'three';
import type { Atmos } from './atmos.ts';
import { createGlowPools, type GlowPoint } from './glow.ts';
import { Kit } from './kit.ts';
import { GROUND_Y, REACH, STREET, type Frame } from './streetFrame.ts';

const PAINT = [0xf2f2ee, 0x2b2f3a, 0xb7bdc6, 0x9c2f2f, 0x2f5a8a, 0xe6c14a, 0x6f8f6a] as const;

/** Mobil kecil mengotak khas kota, maju ke +z. Warna bodi putih agar bisa diwarnai per instance. */
function carGeometry(): THREE.BufferGeometry {
  const k = new Kit();
  k.box(0, 0.32, 0, 1.6, 0.62, 3.7, 0xffffff); k.box(0, 0.94, -0.25, 1.46, 0.62, 2.5, 0x1f2833); k.box(0, 1.52, -0.25, 1.4, 0.07, 2.3, 0xffffff);
  for (const x of [-0.72, 0.72]) for (const z of [-1.15, 1.15]) k.box(x, 0, z, 0.24, 0.6, 0.62, 0x121317);
  for (const x of [-0.55, 0.55]) { k.box(x, 0.56, 1.83, 0.36, 0.2, 0.08, 0xfff4d6, { glow: 3 }); k.box(x, 0.62, -1.83, 0.32, 0.18, 0.08, 0xff2a1a, { glow: 2.4 }); }
  return k.geometry();
}

export interface Traffic { readonly group: THREE.Group; update(dt: number): void }

export function createTraffic(f: Frame, material: THREE.Material, atmos: Atmos): Traffic {
  const count = Math.round(12 + f.crowd * 22), group = new THREE.Group(), mesh = new THREE.InstancedMesh(carGeometry(), material, count);
  const z0 = f.z0 - REACH - 40, span = f.z1 - f.z0 + (REACH + 40) * 2, c = new THREE.Color(), m = new THREE.Matrix4(), lights: GlowPoint[] = [];
  const cars = Array.from({ length: count }, (_, i) => {
    const side: 1 | -1 = i % 2 ? 1 : -1, lane = i % 4 < 2 ? 0 : 1, dir = (lane ? -side : side) as 1 | -1; // lajur kiri
    mesh.setColorAt(i, c.set(PAINT[Math.floor(f.rng() * PAINT.length)]!));
    lights.push({ x: 0, y: 0, z: 0, size: 3.8, color: 0xffe2b0 }, { x: 0, y: 0, z: 0, size: 1.7, color: 0xff2a1a });
    return { x: f.at(side, STREET.lanes[lane]!), dir, start: ((i + f.rng() * 0.6) / count) * span * 7.3, speed: 7.5 + lane * 1.2 + side * 0.5, size: 0.95 + f.rng() * 0.18 };
  });
  const pools = createGlowPools(lights, atmos), at = pools.geometry.getAttribute('aAt');
  let clock = 0;
  const update = (dt: number) => {
    clock += dt;
    cars.forEach((car, i) => {
      const gone = (car.start + clock * car.speed) % span, z = car.dir > 0 ? z0 + gone : z0 + span - gone, s = car.size;
      mesh.setMatrixAt(i, m.set(s * car.dir, 0, 0, car.x, 0, s, 0, GROUND_Y + 0.04, 0, 0, s * car.dir, z, 0, 0, 0, 1));
      at.setXYZ(i * 2, car.x, GROUND_Y + 0.13, z + car.dir * 4.6); at.setXYZ(i * 2 + 1, car.x, GROUND_Y + 0.13, z - car.dir * 2.6);
    });
    mesh.instanceMatrix.needsUpdate = true; at.needsUpdate = true;
  };
  update(0);
  mesh.frustumCulled = false;
  group.add(mesh, pools);
  return { group, update };
}
