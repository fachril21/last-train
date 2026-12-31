import * as THREE from 'three';
import { type Character, createCharacter } from '../../../src/tokyo/people/character.ts';
import { TOKOH, buatOrang } from '../../gaya/orang.ts';
import type { ModelOptions } from '../model.ts';
import { muatTokoh } from '../tokoh.ts';
import { type ToonOptions, toon } from '../toon.ts';
import { adaModel } from './tempat.ts';

async function coba(nama: string, seed: number, o: ModelOptions = {}): Promise<Character | null> {
  if (!adaModel(nama)) return null;
  try { return await muatTokoh(nama, seed, o); } catch (e) { console.warn(`${nama} belum bisa dipakai`, e); return null; }
}
export const muatTokohUtama = async (): Promise<{ readonly c: Character; readonly baru: boolean }> => { const c = await coba('SK_Tokoh', 3, { toon: { bayangan: '#4a1f3d', tepi: 0.3, kilau: 0.25 } }); return { c: c ?? buatOrang(TOKOH, 3), baru: c !== null }; };

/** Orang lewat lebih tenang daripada tokoh utama: bayangan lebih netral, cahaya tepi tipis, garis lebih halus. */
const ORANG = ['OrangA', 'OrangB', 'OrangC'], WARNA = ['', '2', '3', '4'], TENANG: ToonOptions = { bayangan: '#5b5468', tepi: 0.12 }, GARIS_JAUH = 30;
type Kulit = THREE.SkinnedMesh<THREE.BufferGeometry, THREE.Material>;
const BOLA = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.3); // cukup untuk semua pose, jadi orang di luar layar tidak digambar
interface Badan { readonly lembar: readonly Kulit[]; readonly warna: readonly THREE.Material[] }
const kulitDari = (c: Character): Kulit[] => c.group.children.filter((x): x is Kulit => x instanceof THREE.SkinnedMesh);

/** Satu GLB dan satu masker per badan; tiap warna hanya menambah satu gambar. */
async function muatBadan(nama: string): Promise<Badan | null> {
  const c = await coba(`SK_${nama}`, 1, { toon: TENANG, garis: { tebal: 1.7, jauh: GARIS_JAUH } }); if (!c) return null;
  const lembar = kulitDari(c).filter((x) => x.visible), dasar = lembar.map((x) => x.material).find((m) => m instanceof THREE.MeshLambertMaterial), map = dasar?.map; if (!dasar || !map) return null;
  const lain = await Promise.all(WARNA.slice(1).map(async (w) => { const t = await new THREE.TextureLoader().loadAsync(`/dev/seni/model/T_${nama}${w}_D.webp`); t.flipY = map.flipY; t.anisotropy = map.anisotropy; t.colorSpace = map.colorSpace; return toon({ ...TENANG, map: t, masker: dasar.specularMap }); }));
  return { lembar, warna: [dasar, ...lain] };
}
/** Orang dengan badan yang sama: geometri dan bahan dipakai bersama, tulangnya sendiri. */
function salin(b: Badan, i: number): { readonly c: Character; readonly garis: THREE.Object3D[] } {
  const c = createCharacter({ look: 'dimas', seed: i + 11 }), rangka = kulitDari(c)[0]!.skeleton, garis: THREE.Object3D[] = [], warna = b.warna[Math.floor(i / ORANG.length) % b.warna.length]!;
  for (const x of c.group.children) if (x instanceof THREE.Mesh) x.visible = false;
  for (const x of b.lembar) {
    const m = new THREE.SkinnedMesh(x.geometry, b.warna.includes(x.material) ? warna : x.material); m.bind(rangka, new THREE.Matrix4()); m.boundingSphere = BOLA.clone();
    m.castShadow = x.castShadow; m.receiveShadow = x.receiveShadow; if (!b.warna.includes(x.material)) garis.push(m); c.group.add(m);
  }
  c.group.scale.setScalar(0.94 + ((i * 5) % 12) * 0.01);
  return { c, garis };
}

interface Pejalan { readonly c: Character; readonly garis: readonly THREE.Object3D[]; readonly x: number; z: number; readonly laju: number }
const TEMPAT = [[-1.55, 1.2, -1], [1.35, 0.6, 1], [-0.7, -2.6, -1], [0.9, -5.5, -1], [-2.75, 2.6, 0], [3.3, -0.2, 0], [3.8, -0.9, 0], [-1.5, -7, 1], [1.6, -9, 1], [-3, -4.4, 0], [0.4, -11, -1], [-1, -19, -1], [2.6, -21, 1], [-2.6, -25, 0], [1.6, -28, -1.1], [-0.9, -34, 1], [2.9, -31, 0], [-2.7, -37, -1], [1.9, -43, 1], [-2.5, -47, 0], [2.7, -52, -1], [-1.6, -57, 1]] as const;
/** Orang lewat masuk ke tengah lorong gerbang, lalu menghindari deret kolom dan bangku di tengah peron. */
function jalurX(x: number, z: number): number {
  const { smoothstep, lerp } = THREE.MathUtils, lorong = Math.round((x - 0.8) / 1.6) * 1.6 + 0.8, diGerbang = 1 - smoothstep(Math.abs(z + 14), 1.3, 3.5);
  return lerp(lerp(x, x < 0.3 ? Math.min(x, -1.2) : Math.max(x, 1.7), 1 - smoothstep(z, -19, -16.5)), lorong, diGerbang);
}
export async function buatPejalan(scene: THREE.Scene): Promise<(dt: number, lihatZ: number) => void> {
  const badan = (await Promise.all(ORANG.map(muatBadan))).filter((x) => x !== null); if (!badan.length) return () => {};
  const semua: Pejalan[] = TEMPAT.map(([x, z, arah], i) => {
    const { c, garis } = salin(badan[i % badan.length]!, i), laju = arah * 1.15;
    if (!laju) c.group.rotation.y = (i % 2 ? 1 : -1) * 1.2 + (x < 0 ? 0.2 : 0);
    else c.update((i * 0.37) % 1.3, { speed: Math.abs(laju), sitting: false, running: false }); // langkah tiap orang mulai di saat berbeda
    scene.add(c.group); return { c, garis, x, z, laju };
  });
  return (dt, lihatZ) => {
    for (const p of semua) {
      p.z += p.laju * dt; if (p.z < -66) p.z = -16; else if (p.z > 7) p.z = -60;
      const x = jalurX(p.x, p.z), g = p.c.group; g.position.set(x, 0, p.z);
      if (p.laju) { const d = Math.sign(p.laju) * 0.05; g.rotation.y = Math.atan2(jalurX(p.x, p.z + d) - x, d); }
      for (const m of p.garis) m.visible = Math.abs(p.z - lihatZ) < GARIS_JAUH + 5;
      p.c.update(dt, { speed: Math.abs(p.laju) / g.scale.x, sitting: false, running: false }); // dibagi skala supaya telapak tidak meluncur
    }
  };
}
