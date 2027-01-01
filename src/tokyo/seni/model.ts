import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { kunciOlah } from './olah.ts';
import { type GarisOptions, type ToonOptions, garisTepi, toon } from './toon.ts';

export const AKAR = `${import.meta.env.BASE_URL}model/`, LOADER = new GLTFLoader();
export interface ModelOptions { readonly toon?: ToonOptions; readonly garis?: GarisOptions | false; readonly gambar?: Readonly<Record<string, string>> } // gambar mengganti warnanya saja: { M_MesinBadan: 'T_MesinBadanBiru' }

const GAMBAR = new Map<string, Promise<THREE.Texture | null>>();
/** Satu gambar dimuat sekali walau dipakai banyak model. */
function gambar(nama: string, warna: boolean): Promise<THREE.Texture | null> {
  const ada = GAMBAR.get(nama) ?? muatGambar(nama, warna);
  GAMBAR.set(nama, ada);
  return ada;
}
/** Di game tokoh setinggi 300-an piksel, jadi gambar 2048 hanya menghabiskan memori GPU. Contoh di dev/ tetap memakai ukuran asli. */
export function kecilkan(t: THREE.Texture, sisi: number): THREE.Texture {
  const asal = t.image as HTMLImageElement; if (!kunciOlah() || asal.width <= sisi) return t;
  const c = document.createElement('canvas'); c.width = sisi; c.height = Math.round((asal.height / asal.width) * sisi);
  const g = c.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(asal, 0, 0, c.width, c.height);
  t.image = c; return t;
}
async function muatGambar(nama: string, warna: boolean): Promise<THREE.Texture | null> {
  const url = `${AKAR}${nama}.webp`, ada = await fetch(url, { method: 'HEAD' });
  if (!ada.ok || !ada.headers.get('content-type')?.startsWith('image/')) return null;
  const t = kecilkan(await new THREE.TextureLoader().loadAsync(url), warna && !nama.startsWith('T_Orang') ? 1024 : 512);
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
