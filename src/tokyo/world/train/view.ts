import * as THREE from 'three';
import { CARS, CAR_LENGTH, type Kind } from '../../types.ts';
import { adMaterial } from './adverts.ts';
import { Mesher } from './builder.ts';
import { buildAds, buildDetail } from './detail.ts';
import { buildLeaf, buildLeafGlass, createDoors } from './doors.ts';
import { facePoint } from './front.ts';
import { shared } from './geometry.ts';
import { buildInfoInner, buildInfoOuter, createInfo } from './info.ts';
import { buildInterior } from './interior.ts';
import { glassMaterial, lampMaterial, paintMaterial } from './materials.ts';
import { createPassengers } from './passengers.ts';
import { buildRoof, buildShell, windowHoles } from './shell.ts';

export interface TrainOptions { color: string; letter: string; kind: Kind; underground: boolean; seed: number }
export interface TrainView {
  group: THREE.Group; setDoors(open: number, side: 1 | -1): void; setDestination(text: string): void; setInside(on: boolean): void;
  setPassengers(density: number): void; setHeadlight(dir: 1 | -1): void; setNextStop(text: string): void; dispose(): void;
}
/** Dari luar cukup sebagian penumpang yang digambar. */
const OUTSIDE_CROWD = 0.55;

function buildWindows(): Mesher {
  const m = new Mesher(), white = { color: 0xffffff };
  for (let car = 0; car < CARS; car++) {
    m.at(car * CAR_LENGTH);
    for (const h of windowHoles(car)) for (const x of [-1.41, 1.41]) m.quad([x, h.y0, h.z1], [x, h.y0, h.z0], [x, h.y1, h.z0], [x, h.y1, h.z1], white);
  }
  return m.at(0);
}
/** Halo lampu di kedua ujung + sorot di rel (hanya ujung depan). */
function buildLamps(kind: Kind): Mesher {
  const m = new Mesher();
  for (const back of [false, true]) {
    m.at(0).turn(back);
    const paint = { color: 0xffffff, tint: back ? 1 : 0, gain: 1.1 }, y = kind === 'lokal' ? 0.68 : 1.0;
    for (const s of [-1, 1]) {
      const p = facePoint(kind, s * (kind === 'lokal' ? 0.75 : 0.69), y, 0.1), r = 0.55, x = p[0];
      m.quad([x + r, y - r, p[2]], [x - r, y - r, p[2]], [x - r, y + r, p[2]], [x + r, y + r, p[2]], paint);
    }
    m.quad([2.6, -0.98, -16], [2.6, -0.98, 2], [-2.6, -0.98, 2], [-2.6, -0.98, -16], { color: 0x8a8a8a, tint: back ? 1 : 0, glow: 1 });
  }
  return m;
}

export function createTrainView(o: TrainOptions): TrainView {
  const group = new THREE.Group(), paint = paintMaterial(o.color), lamps = lampMaterial(), info = createInfo(o), glass = glassMaterial();
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, order = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.renderOrder = order; group.add(mesh);
    return mesh;
  };
  const shell = add(shared(`kulit:${o.kind}`, () => buildShell(o.kind)), paint);
  const roof = add(shared(`atap:${o.kind}:${o.underground}`, () => buildRoof(o.kind, o.underground)), paint);
  const outerInfo = add(shared(`papan:${o.kind}`, () => buildInfoOuter(o.kind)), info.material);
  const halo = add(shared(`lampu:${o.kind}`, () => buildLamps(o.kind)), lamps, 3);
  add(shared('interior', buildInterior), paint);
  const detail = add(shared('rincian', buildDetail), paint), innerInfo = add(shared('papan-dalam', buildInfoInner), info.material), ads = add(shared('iklan', buildAds), adMaterial());
  add(shared('kaca', buildWindows), glass, 2);
  const leaf = shared(`daun:${o.kind}`, () => buildLeaf(o.kind, true)), leafInner = shared('daun-dalam', () => buildLeaf(o.kind, false));
  const doors = createDoors(leaf, shared('kaca-pintu', buildLeafGlass), paint, glass), people = createPassengers(o.seed);
  group.add(doors.leaves, doors.glass, ...people.meshes);

  const open = { east: 0, west: 0 };
  let inside = false, density = 0.4;
  const refresh = () => {
    shell.visible = roof.visible = outerInfo.visible = halo.visible = !inside;
    detail.visible = innerInfo.visible = inside || open.east + open.west > 0;
    ads.visible = inside;
    doors.leaves.geometry = inside ? leafInner : leaf;
    people.show(inside ? density : density * OUTSIDE_CROWD);
  };
  refresh();
  return {
    group,
    setDoors(value, side) {
      if (side > 0) open.east = value; else open.west = value;
      doors.set(value, side); refresh();
    },
    setDestination: info.destination,
    setInside(on) { inside = on; refresh(); },
    setPassengers(value) { density = value; refresh(); },
    setHeadlight(dir) { lamps.uniforms.uDir!.value = dir; },
    setNextStop: info.next,
    dispose() {
      group.removeFromParent();
      paint.dispose(); lamps.dispose(); info.dispose(); people.dispose(); doors.leaves.dispose(); doors.glass.dispose();
    },
  };
}
