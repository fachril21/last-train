import * as THREE from 'three';
import { type Character, createCharacter } from '../people/character.ts';
import { BONE_NAMES, type BoneName } from '../people/dimas.ts';
import { type ModelOptions, muatModel } from './model.ts';

/** bayangan: bundaran di kaki, untuk tempat tanpa bayangan matahari. Awalnya mati. */
export interface Tokoh extends Character { readonly bayangan: THREE.Object3D }
/** Badan dari Blender (SK_*) di atas tulang dan langkah yang sudah ada di game. */
export async function muatTokoh(nama: string, seed: number, o: ModelOptions = {}): Promise<Tokoh> {
  const c = createCharacter({ look: 'dimas', seed }), model = await muatModel(nama, { ...o, toon: { bayangan: '#4A1F3D', tepi: 0.45, ...o.toon } }), kulit: THREE.SkinnedMesh[] = [];
  const lama = c.group.children.filter((x): x is THREE.Mesh => x instanceof THREE.Mesh), rangka = (lama.find((x) => x instanceof THREE.SkinnedMesh) as THREE.SkinnedMesh).skeleton;
  for (const x of lama) x.visible = false;
  model.traverse((x) => { if (x instanceof THREE.SkinnedMesh) kulit.push(x); });
  const selesai = new Set<THREE.BufferGeometry>();
  for (const m of kulit) {
    if (!selesai.has(m.geometry)) {
      const peta = m.skeleton.bones.map((b) => BONE_NAMES.indexOf(b.name as BoneName)), idx = m.geometry.getAttribute('skinIndex');
      if (peta.includes(-1)) throw new Error(`${nama}: ada tulang yang tidak dikenal game`);
      m.geometry.setAttribute('skinIndex', new THREE.BufferAttribute(Uint16Array.from({ length: idx.count * 4 }, (_, i) => peta[idx.getComponent(i >> 2, i & 3)]!), 4));
      selesai.add(m.geometry);
    }
    const baru = new THREE.SkinnedMesh(m.geometry, m.material);
    baru.name = m.name; baru.bind(rangka, new THREE.Matrix4()); baru.frustumCulled = false; baru.castShadow = m.castShadow; baru.receiveShadow = m.receiveShadow;
    c.group.add(baru);
  }
  return Object.assign(c, { bayangan: lama.find((x) => !(x instanceof THREE.SkinnedMesh))! });
}
