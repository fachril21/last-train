import * as THREE from 'three';
import { CARS, CAR_LENGTH, DOOR_OFFSETS, DOOR_WIDTH, type Kind } from '../../types.ts';
import { Mesher, wall, type Hole, type Paint } from './builder.ts';
import { CAR_SPHERE } from './geometry.ts';
import { DOOR_H, livery, ROWS } from './shell.ts';

const LEAF = DOOR_WIDTH / 2, X = 1.4, T = 0.018;
const WINDOW: Hole = { z0: -LEAF / 2 + 0.11, z1: LEAF / 2 - 0.11, y0: 0.78, y1: 1.84 };

/** Satu daun pintu (sisi +x, tengah z = 0). withOuter false: hanya sisi dalam, untuk tampilan potongan. */
export function buildLeaf(kind: Kind, withOuter: boolean): Mesher {
  const m = new Mesher(), span = [-LEAF / 2, LEAF / 2] as const;
  if (withOuter) {
    const rows = [0.01, ...ROWS.filter((y) => y > 0 && y < DOOR_H), DOOR_H];
    wall(m, X + T, 1, span, rows, [WINDOW], (y) => livery(kind, y));
  }
  const inner: Paint = { color: 0xd6dadb, glow: 1 }, warn: Paint = { color: 0xf0b92e, glow: 1 }, rubber: Paint = { color: 0x23262c, glow: 1 };
  wall(m, X - T, -1, span, [0.01, 0.1, 0.14, 0.78, DOOR_H], [WINDOW], (y) => (y > 0.1 && y < 0.14 ? warn : inner));
  for (const z of span) m.box(X - T, X + T, 0.01, DOOR_H, z - 0.008, z + 0.008, rubber, 'xXzZ');
  const w = WINDOW;
  m.quad([X - T, w.y0, w.z1], [X + T, w.y0, w.z1], [X + T, w.y0, w.z0], [X - T, w.y0, w.z0], inner);
  // stiker peringatan bundar-kotak di dalam
  m.quad([X - T - 0.003, 0.62, -0.05], [X - T - 0.003, 0.62, 0.05], [X - T - 0.003, 0.72, 0.05], [X - T - 0.003, 0.72, -0.05], warn);
  return m;
}
export function buildLeafGlass(): Mesher {
  const w = WINDOW;
  return new Mesher().quad([X, w.y0, w.z1], [X, w.y0, w.z0], [X, w.y1, w.z0], [X, w.y1, w.z1], { color: 0xffffff });
}

export interface Doors { readonly leaves: THREE.InstancedMesh; readonly glass: THREE.InstancedMesh; set(open: number, side: 1 | -1): void }
const PER_SIDE = CARS * DOOR_OFFSETS.length * 2;

export function createDoors(leaf: THREE.BufferGeometry, pane: THREE.BufferGeometry, paint: THREE.Material, glassMat: THREE.Material): Doors {
  const leaves = new THREE.InstancedMesh(leaf, paint, PER_SIDE * 2), glass = new THREE.InstancedMesh(pane, glassMat, PER_SIDE * 2);
  glass.instanceMatrix.copy(leaves.instanceMatrix);
  leaves.boundingSphere = glass.boundingSphere = CAR_SPHERE;
  glass.renderOrder = 2;
  const matrix = new THREE.Matrix4();
  const set = (open: number, side: 1 | -1) => {
    const slide = LEAF / 2 + Math.min(1, Math.max(0, open)) * (LEAF - 0.06);
    let i = side > 0 ? 0 : PER_SIDE;
    for (let car = 0; car < CARS; car++) for (const o of DOOR_OFFSETS) for (let dir = -1; dir <= 1; dir += 2) {
      matrix.makeScale(side, 1, side); // side -1 = putar 180 derajat terhadap y
      matrix.setPosition(0, 0, car * CAR_LENGTH + o + dir * slide);
      leaves.setMatrixAt(i, matrix); glass.setMatrixAt(i, matrix);
      i++;
    }
    leaves.instanceMatrix.needsUpdate = glass.instanceMatrix.needsUpdate = true;
  };
  set(0, 1); set(0, -1);
  return { leaves, glass, set };
}
