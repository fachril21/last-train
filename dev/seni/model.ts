import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { type GarisOptions, type ToonOptions, garisTepi, toon } from './toon.ts';

const AKAR = '/dev/seni/model/', LOADER = new GLTFLoader();
export interface ModelOptions { readonly toon?: ToonOptions; readonly garis?: GarisOptions | false; readonly gambar?: Readonly<Record<string, string>> } // gambar mengganti warnanya saja: { M_MesinBadan: 'T_MesinBadanBiru' }

const GAMBAR = new Map<string, Promise<THREE.Texture | null>>();
/** Satu gambar dimuat sekali walau dipakai banyak model. */
function gambar(nama: string, warna: boolean): Promise<THREE.Texture | null> {
  const ada = GAMBAR.get(nama) ?? muatGambar(nama, warna);
  GAMBAR.set(nama, ada);
  return ada;
}
async function muatGambar(nama: string, warna: boolean): Promise<THREE.Texture | null> {
  const url = `${AKAR}${nama}.webp`, ada = await fetch(url, { method: 'HEAD' });
  if (!ada.ok || !ada.headers.get('content-type')?.startsWith('image/')) return null;
  const t = await new THREE.TextureLoader().loadAsync(url);
  t.flipY = false; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = warna ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  return t;
}

/** Bahan bernama M_Peti memakai T_Peti_D.webp (warna) dan T_Peti_M.webp (masker). */
export async function muatModel(nama: string, o: ModelOptions = {}): Promise<THREE.Group> {
  const { scene } = await LOADER.loadAsync(`${AKAR}${nama}.glb`), isi: THREE.Mesh[] = [], bahan = new Map<string, Promise<THREE.Material>>();
  scene.traverse((x) => { if (x instanceof THREE.Mesh) isi.push(x); });
  const buat = async (m: string) => { const dasar = m.replace(/^M_/, 'T_').replace(/\.\d+$/, ''); return toon({ map: await gambar(`${o.gambar?.[m] ?? dasar}_D`, true), masker: await gambar(`${dasar}_M`, false), ...o.toon }); };
  for (const m of isi) {
    const n = (m.material as THREE.Material).name || `M_${nama.replace(/^S[MK]_/, '')}`;
    if (!bahan.has(n)) bahan.set(n, buat(n));
    m.material = await bahan.get(n)!; m.castShadow = m.receiveShadow = true;
    if (o.garis === false) continue;
    const g = m instanceof THREE.SkinnedMesh ? new THREE.SkinnedMesh(m.geometry, garisTepi(o.garis)) : new THREE.Mesh(m.geometry, garisTepi(o.garis));
    g.name = 'garis'; if (g instanceof THREE.SkinnedMesh) g.bind((m as THREE.SkinnedMesh).skeleton, (m as THREE.SkinnedMesh).bindMatrix);
    g.position.copy(m.position); g.quaternion.copy(m.quaternion); g.scale.copy(m.scale); m.parent!.add(g);
  }
  return scene;
}
