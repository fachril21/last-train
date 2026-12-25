import * as THREE from 'three';
import { BENCHES, BOARD, CARS, CAR_LENGTH, HALL_END, HALL_HEIGHT, LENGTH, PILLARS, STAFF, STAIRS_END, TRAIN_START, WIDTH, doors } from '../core/layout.ts';
import type { PlatformId } from '../core/network.ts';
import { makeSign, type Sign } from './sign.ts';

export interface StationView {
  readonly group: THREE.Group;
  /** Permukaan yang bisa diklik untuk berjalan. */
  readonly floors: readonly THREE.Object3D[];
  setLabels(name: string, accent: string, directions: Readonly<Record<PlatformId, string | null>>): void;
}

const material = (color: number) => new THREE.MeshLambertMaterial({ color });
const FLOOR = material(0x8d93a8), HALL = material(0xa9a493), TRACK = material(0x272c3f), RAIL = material(0x6b7186);
const YELLOW = material(0xe8c33c), WOOD = material(0x8a5a3c), STEEL = material(0x59617c), STAFF_COAT = material(0x2f5fb3), DOOR_MARK = material(0xf08a24);

function box(w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  return mesh;
}

export function createStation(): StationView {
  const group = new THREE.Group();
  const depth = LENGTH - STAIRS_END;
  const mid = STAIRS_END + depth / 2;
  const hall = box(WIDTH, 0.3, HALL_END, WIDTH / 2, HALL_HEIGHT - 0.15, HALL_END / 2, HALL);
  const platforms = [2.5, 13.5].map((x) => box(5, 1, depth, x, -0.5, mid, FLOOR));
  const steps = [2.5, 13.5].flatMap((x) => Array.from({ length: 10 }, (_, i) => {
    const top = HALL_HEIGHT * (1 - (i + 0.5) / 10);
    return box(3, 0.3, 0.5, x, top - 0.15, HALL_END + 0.25 + i * 0.5, HALL);
  }));
  const floors = [hall, ...platforms, ...steps];
  group.add(...floors);

  group.add(box(6, 0.2, 140, WIDTH / 2, -1.1, mid, TRACK));
  for (const x of [5.8, 7.2, 8.8, 10.2]) group.add(box(0.1, 0.12, 140, x, -0.94, mid, RAIL));
  for (const x of [4.75, 11.25]) group.add(box(0.3, 0.04, depth, x, 0.02, mid, YELLOW));
  for (const platform of [1, 2] as const) for (const d of doors(platform)) group.add(box(1, 0.05, 1.4, d.x + (platform === 1 ? -0.2 : 0.2), 0.03, d.z, DOOR_MARK));

  // Pagar aula dan tangga supaya batas jalannya terbaca.
  group.add(box(WIDTH, 0.9, 0.1, WIDTH / 2, HALL_HEIGHT + 0.45, 0, STEEL), box(7.5, 0.9, 0.1, WIDTH / 2, HALL_HEIGHT + 0.45, HALL_END, STEEL));
  for (const p of BENCHES) group.add(box(0.7, 0.45, 1, p.x, 0.22, p.z, WOOD));
  for (const p of PILLARS) group.add(box(0.4, 3, 0.4, p.x, 1.5, p.z, STEEL));
  group.add(box(0.6, 1.3, 0.5, STAFF.x, HALL_HEIGHT + 0.65, STAFF.z, STAFF_COAT), box(0.45, 0.4, 0.45, STAFF.x, HALL_HEIGHT + 1.5, STAFF.z, material(0xe6b78f)));
  group.add(box(4, 1.6, 0.2, BOARD.x, HALL_HEIGHT + 1.8, BOARD.z, material(0x131a30)));

  const name = makeSign(4.2), staff = makeSign(2.2), board = makeSign(3.4);
  const upper = [makeSign(3.6), makeSign(3.6)] as const, lower = [makeSign(3.6), makeSign(3.6)] as const;
  staff.draw('Petugas', '#2f5fb3'); board.draw('Keberangkatan', '#131a30');
  name.sprite.position.set(13.2, HALL_HEIGHT + 2.6, 0);
  staff.sprite.position.set(STAFF.x, HALL_HEIGHT + 2.4, STAFF.z);
  board.sprite.position.set(BOARD.x, HALL_HEIGHT + 3.1, BOARD.z);
  const place = (s: Sign, x: number, y: number, z: number) => s.sprite.position.set(x, y, z);
  place(upper[0], 2.2, HALL_HEIGHT + 2, HALL_END); place(upper[1], 13.8, HALL_HEIGHT + 2, HALL_END);
  place(lower[0], 1.8, 3.4, 18.5); place(lower[1], 14.2, 3.4, 18.5);
  group.add(name.sprite, staff.sprite, board.sprite, ...upper.map((s) => s.sprite), ...lower.map((s) => s.sprite));

  return {
    group, floors,
    setLabels(station, accent, directions) {
      name.draw(station, accent);
      for (const platform of [1, 2] as const) {
        const to = directions[platform];
        const text = to ? `${platform}  ke ${to}` : `${platform}  kedatangan`;
        upper[platform - 1]!.draw(text, '#f08a24');
        lower[platform - 1]!.draw(text, '#f08a24');
      }
    },
  };
}

export interface TrainView { readonly group: THREE.Group; setDoors(open: number): void; /** Lepas atap (dan dinding belakang) supaya pemain tidak tertutup. */ setCutaway(roof: boolean, back: boolean): void }

export function createTrain(platform: PlatformId): TrainView {
  const group = new THREE.Group();
  const x = platform === 1 ? 6.5 : 9.5;
  const side = platform === 1 ? -1 : 1;
  const body = new THREE.MeshLambertMaterial({ color: 0xe4e6ec }), stripe = material(0xf08a24), glass = new THREE.MeshBasicMaterial({ color: 0xffe3a3 }), leaf = material(0xaab0c2);
  const roof = new THREE.MeshLambertMaterial({ color: 0xc9cdd8, transparent: true });
  const roofs: THREE.Mesh[] = [], backs: THREE.Mesh[] = [];
  const leaves: { mesh: THREE.Mesh; z: number; dir: number }[] = [];
  for (let i = 0; i < CARS; i++) {
    const z = TRAIN_START + i * CAR_LENGTH + CAR_LENGTH / 2;
    group.add(box(2.6, 0.3, CAR_LENGTH - 0.2, x, -0.15, z, STEEL));
    const back = box(0.15, 2.4, CAR_LENGTH - 0.2, x - side * 1.3, 1.2, z, body);
    backs.push(back);
    group.add(back);
    for (const s of [-1, 1]) {
      const wall = z + s * 1.85;
      group.add(box(0.15, 2.4, 2.1, x + side * 1.3, 1.2, wall, body), box(0.18, 0.8, 1.4, x + side * 1.3, 1.4, wall, glass), box(0.18, 0.25, 2.1, x + side * 1.3, 0.55, wall, stripe));
      const mesh = box(0.1, 2.2, 0.8, x + side * 1.3, 1.1, z + s * 0.4, leaf);
      leaves.push({ mesh, z: z + s * 0.4, dir: s });
      group.add(mesh);
      group.add(box(2.6, 2.4, 0.12, x, 1.2, z + s * (CAR_LENGTH / 2 - 0.15), body));
    }
    const top = box(2.7, 0.15, CAR_LENGTH - 0.2, x, 2.5, z, roof);
    roofs.push(top);
    group.add(top);
  }
  return {
    group,
    setDoors(open) { for (const l of leaves) l.mesh.position.z = l.z + l.dir * 0.75 * open; },
    setCutaway(roof, back) { for (const r of roofs) r.visible = !roof; for (const b of backs) b.visible = !back; },
  };
}
