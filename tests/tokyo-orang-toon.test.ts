import * as THREE from 'three';
import { describe, expect, test } from 'vitest';
import { createCity } from '../src/tokyo/core/city.ts';
import { LINES, STATIONS } from '../src/tokyo/data/tokyo.ts';
import { createCharacter } from '../src/tokyo/people/character.ts';
import { BONES, BONE_NAMES, type BoneName } from '../src/tokyo/people/dimas.ts';
import { CrowdSim } from '../src/tokyo/people/crowd/sim.ts';
import { Stage } from '../src/tokyo/people/crowd/state.ts';
import { ringkas } from '../src/tokyo/people/crowd/toon-badan.ts';
import { createToonCrowd } from '../src/tokyo/people/crowd/toon.ts';
import { Langkah, TULANG, type Tubuh } from '../src/tokyo/people/crowd/toon-pose.ts';

const plan = createCity(STATIONS, LINES).plan('gotokuji'), DT = 1 / 60;
const badan = (o: Partial<Tubuh> = {}): Tubuh => ({ x: 0, y: 0, z: 0, yaw: 0, hp: 0, tinggi: 1, lebar: 1, ...o });
/** Titik model pada pose berdiri, dibawa ke dunia oleh satu tulang. */
const titik = (data: Float32Array, tulang: BoneName, p: readonly number[], orang = 0) => new THREE.Vector3(...(p as [number, number, number])).applyMatrix4(new THREE.Matrix4().fromArray(data, (orang * TULANG + BONE_NAMES.indexOf(tulang)) * 16));

describe('Langkah', () => {
  test('sama dengan badan game saat berjalan dan berhenti', () => {
    const c = createCharacter({ look: 'dimas', seed: 1 }), l = new Langkah(0), data = new Float32Array(TULANG * 16), t = badan({ yaw: 0.7 }), kulit = c.group.children.find((x): x is THREE.SkinnedMesh => x instanceof THREE.SkinnedMesh)!;
    new THREE.Group().add(c.group).rotation.y = t.yaw; l.hitung(0, t, data, 0);
    for (let i = 0; i < 400; i++) {
      const speed = i < 250 ? 1.15 : 0; t.x += Math.sin(t.yaw) * speed * DT; t.z += Math.cos(t.yaw) * speed * DT;
      c.update(DT, { speed, sitting: false, running: false }); l.hitung(DT, t, data, 0);
      if (i % 25 || (i > 250 && i < 330)) continue; // game menambah condong saat mengerem
      c.group.parent!.position.set(t.x, 0, t.z); c.group.parent!.updateMatrixWorld(true);
      for (const n of ['shinL', 'footL', 'shinR', 'footR'] as const) expect(titik(data, n, BONES[n]).distanceTo(kulit.skeleton.bones[BONE_NAMES.indexOf(n)]!.getWorldPosition(new THREE.Vector3()))).toBeLessThan(i < 60 ? 0.05 : 0.015);
    }
  });

  test('tinggi dan lebar mengubah ukuran, telapak tetap di lantai', () => {
    const data = new Float32Array(TULANG * 16);
    new Langkah(0).hitung(0, badan({ y: 7, tinggi: 0.9, lebar: 1.1 }), data, 0);
    expect(titik(data, 'footL', [0.094, 0, 0]).y).toBeCloseTo(7, 2);
    expect(titik(data, 'head', [0, 1.72, 0]).y).toBeCloseTo(7 + 1.72 * 0.9, 1);
  });

  test('melihat HP mengangkat tangan kiri ke depan dada saja', () => {
    const a = new Float32Array(TULANG * 16), b = new Float32Array(TULANG * 16), tangan = [0.225, 0.8, 0];
    new Langkah(0).hitung(0, badan(), a, 0); new Langkah(0).hitung(0, badan({ hp: 1 }), b, 0);
    const naik = titik(b, 'foreL', tangan);
    expect(naik.y).toBeGreaterThan(1.05); expect(naik.z).toBeGreaterThan(0.25);
    expect(titik(b, 'foreR', [-0.225, 0.8, 0]).distanceTo(titik(a, 'foreR', [-0.225, 0.8, 0]))).toBeLessThan(1e-6);
  });

  test('dipindahkan simulasi: langsung berdiri di tempat baru', () => {
    const l = new Langkah(0), data = new Float32Array(TULANG * 16), t = badan();
    for (let i = 0; i < 40; i++) { t.z += 1.2 * DT; l.hitung(DT, t, data, 0); }
    t.x = 20; l.hitung(DT, t, data, 0);
    for (const [n, x] of [['footL', 0.094], ['footR', -0.094]] as const) expect(titik(data, n, BONES[n]).distanceTo(new THREE.Vector3(20 + x, 0.08, t.z))).toBeLessThan(0.05);
  });

  test('di kerumunan Gotokuji telapak yang menapak tidak meluncur dan tidak menembus lantai', () => {
    const n = 60, sim = new CrowdSim(plan, { count: n, seed: 7 }), p = sim.people, data = new Float32Array(n * TULANG * 16), orang = Array.from({ length: n }, (_, i) => new Langkah(i / n)), track = plan.platforms[0]!.tracks[0].id;
    const dulu = new Map<string, THREE.Vector3>(), geser: number[] = [], rendah: number[] = [];
    for (let f = 0; f < 1800; f++) {
      sim.update(DT, { player: { x: 13, z: 7.5 }, openTracks: f % 900 > 600 ? [track] : [] });
      for (let i = 0; i < n; i++) {
        if (p.stage[i] === Stage.Hidden) { dulu.delete(`${i}L`); dulu.delete(`${i}R`); continue; }
        orang[i]!.hitung(DT, { x: p.x[i]!, y: 0, z: p.z[i]!, yaw: p.yaw[i]!, hp: 0, tinggi: 1, lebar: 1 }, data, i * TULANG * 16);
        for (const [s, f0, k] of [['L', orang[i]!.feet.left, 1], ['R', orang[i]!.feet.right, -1]] as const) {
          // titik sol yang menyentuh lantai: tumit atau ujung kaki
          const ujung = f0.pitch > 0 ? -0.09 : 0.16, kini = titik(data, `foot${s}`, [k * 0.094, 0, ujung], i), lama = dulu.get(`${i}${s}`), kunci = `${i}${s}`;
          rendah.push(kini.y);
          if (f0.air) { dulu.delete(kunci); continue; }
          if (f > 60 && lama && lama.y === ujung) geser.push(Math.hypot(kini.x - lama.x, kini.z - lama.z) / DT);
          dulu.set(kunci, new THREE.Vector3(kini.x, ujung, kini.z));
        }
      }
    }
    geser.sort((a, b) => a - b); rendah.sort((a, b) => a - b);
    expect(geser[Math.floor(geser.length * 0.99)]).toBeLessThan(0.05); // m/detik
    expect(rendah[0]).toBeGreaterThan(-0.02);
  });
});

test('ringkas: jauh lebih sedikit segitiga, bentuk dan tulangnya sama', () => {
  const bola = new THREE.SphereGeometry(0.5, 64, 48), n = bola.getAttribute('position').count;
  bola.setAttribute('skinIndex', new THREE.BufferAttribute(Uint16Array.from({ length: n * 4 }, (_, i) => (i % 4 ? 0 : bola.getAttribute('position').getY(i >> 2) > 0 ? 3 : 1)), 4));
  bola.setAttribute('skinWeight', new THREE.BufferAttribute(Float32Array.from({ length: n * 4 }, (_, i) => (i % 4 ? 0 : 1)), 4));
  const kecil = ringkas(bola, 0.12), letak = kecil.getAttribute('position'), index = kecil.getIndex()!;
  expect(index.count).toBeLessThan(bola.getIndex()!.count / 4); expect(index.count).toBeGreaterThan(300);
  kecil.computeBoundingSphere(); expect(kecil.boundingSphere!.radius).toBeCloseTo(0.5, 1);
  for (let i = 0; i < letak.count; i++) expect(kecil.getAttribute('skinIndex').getX(i)).toBe(letak.getY(i) > 0 ? 3 : 1);
  for (let i = 0; i < index.count; i++) expect(index.getX(i)).toBeLessThan(letak.count);
});

test('sebelum model dimuat, kerumunan baru menolak dengan jelas', () => { expect(() => createToonCrowd(plan, { count: 4, seed: 1 })).toThrow('muatOrang'); });
