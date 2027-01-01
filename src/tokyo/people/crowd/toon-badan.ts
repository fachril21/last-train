import * as THREE from 'three';
import { AKAR, kecilkan } from '../../seni/model.ts';
import { muatTokoh } from '../../seni/tokoh.ts';

/** Satu badan: garis dan warna dipakai bersama semua kerumunan, jadi tidak pernah dilepas. */
export interface Badan { readonly dekat: THREE.BufferGeometry; readonly jauh: THREE.BufferGeometry; readonly kulit: THREE.Material; readonly garis: THREE.Material; readonly bayang: THREE.Material }

const NAMA = ['OrangA', 'OrangB', 'OrangC'], LAIN = ['2', '3', '4'], SEL = 0.034; // SEL: titik sedekat ini digabung di versi jauh (meter)
export const WARNA = LAIN.length + 1;
/** Lebih tenang daripada tokoh utama: bayangan netral, cahaya tepi tipis, garis lebih halus. */
const RUPA = { toon: { bayangan: '#5b5468', tepi: 0.12 }, garis: { tebal: 1.7, jauh: 30 } };

const GAMBAR = /* glsl */ `
vec2 gx = dFdx(vMapUv), gy = dFdy(vMapUv);
diffuseColor *= vOrang.x < 0.5 ? textureGrad(map, vMapUv, gx, gy) : vOrang.x < 1.5 ? textureGrad(uLain[0], vMapUv, gx, gy) : vOrang.x < 2.5 ? textureGrad(uLain[1], vMapUv, gx, gy) : textureGrad(uLain[2], vMapUv, gx, gy);`;

/** Satu bahan untuk banyak orang. iOrang: tulang pertama, warna, dan kemunculan (0..1, larut dengan titik seperti orang lama). */
export function ramaikan<T extends THREE.Material>(m: T, lain: readonly THREE.Texture[] = []): T {
  const before = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => {
    before.call(m, s, r);
    s.uniforms.uLain = { value: lain };
    s.vertexShader = `attribute vec3 iOrang; varying vec2 vOrang;\n${s.vertexShader.replace('#include <skinbase_vertex>', `vOrang = iOrang.yz;\n${THREE.ShaderChunk.skinbase_vertex.replace(/skinIndex\.\w/g, 'iOrang.x + $&')}`)}`;
    s.fragmentShader = `varying vec2 vOrang; ${lain.length ? `uniform sampler2D uLain[${lain.length}];` : ''}\n${s.fragmentShader.replace('void main() {', `void main() {
  if (vOrang.y < 0.999 && fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))) > vOrang.y) discard;`)}`;
    if (lain.length) s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', GAMBAR);
  };
  m.customProgramCacheKey = () => `${key}|ramai${lain.length}`;
  return m;
}

/** Versi jauh: titik dalam satu sel kecil dan satu tulang digabung. Letak dan tulang ikut wakil sel supaya jahitan gambar tidak terbuka. */
export function ringkas(g: THREE.BufferGeometry, sel: number): THREE.BufferGeometry {
  const letak = g.getAttribute('position'), uv = g.getAttribute('uv'), tulang = g.getAttribute('skinIndex'), bobot = g.getAttribute('skinWeight'), index = g.getIndex()!;
  const wakil = new Map<string, number>(), baru = new Map<string, number>(), asal: number[] = [], tempat: number[] = [];
  const titik = Array.from({ length: letak.count }, (_, i) => {
    let besar = 0;
    for (let k = 1; k < 4; k++) if (bobot.getComponent(i, k) > bobot.getComponent(i, besar)) besar = k;
    const s = [letak.getX(i), letak.getY(i), letak.getZ(i)].map((v) => Math.round(v / sel)).join() + `|${tulang.getComponent(i, besar)}`, u = `${s}|${Math.round(uv.getX(i) * 24)},${Math.round(uv.getY(i) * 24)}`;
    if (!wakil.has(s)) wakil.set(s, i);
    if (!baru.has(u)) { baru.set(u, asal.length); asal.push(i); tempat.push(wakil.get(s)!); }
    return baru.get(u)!;
  });
  const hasil = new THREE.BufferGeometry(), isi: number[] = [];
  for (const [nama, a] of Object.entries(g.attributes)) {
    const dari = nama === 'position' || nama.startsWith('skin') ? tempat : asal, n = a.itemSize, nilai = Array.from({ length: dari.length * n }, (_, i) => a.getComponent(dari[Math.floor(i / n)]!, i % n));
    hasil.setAttribute(nama, new THREE.BufferAttribute(nama === 'skinIndex' ? new Uint16Array(nilai) : new Float32Array(nilai), n));
  }
  for (let i = 0; i < index.count; i += 3) {
    const [a, b, c] = [titik[index.getX(i)]!, titik[index.getX(i + 1)]!, titik[index.getX(i + 2)]!] as const;
    if (tempat[a] !== tempat[b] && tempat[b] !== tempat[c] && tempat[a] !== tempat[c]) isi.push(a, b, c);
  }
  return hasil.setIndex(isi);
}

async function muatBadan(nama: string): Promise<Badan> {
  const c = await muatTokoh(`SK_${nama}`, 1, RUPA), lembar = c.group.children.filter((x): x is THREE.SkinnedMesh<THREE.BufferGeometry, THREE.Material> => x instanceof THREE.SkinnedMesh && x.visible);
  const kulit = lembar.find((x) => x.material instanceof THREE.MeshLambertMaterial)?.material as THREE.MeshLambertMaterial | undefined, garis = lembar.find((x) => x.material instanceof THREE.ShaderMaterial)?.material;
  if (!kulit?.map || !garis) throw new Error(`SK_${nama}: gambar atau garis tepinya tidak ada`);
  const { flipY, anisotropy, colorSpace } = kulit.map, dekat = lembar[0]!.geometry;
  const lain = await Promise.all(LAIN.map(async (w) => Object.assign(kecilkan(await new THREE.TextureLoader().loadAsync(`${AKAR}T_${nama}${w}_D.webp`), 512), { flipY, anisotropy, colorSpace })));
  c.dispose();
  return { dekat, jauh: ringkas(dekat, SEL), kulit: ramaikan(kulit, lain), garis: ramaikan(garis), bayang: ramaikan(new THREE.MeshDepthMaterial()) };
}

let badan: readonly Badan[] | null = null, tunggu: Promise<void> | null = null;
/** Sekali saja; kalau gagal boleh dicoba lagi. Sesudah selesai createToonCrowd bisa dipakai. */
export function muatOrang(): Promise<void> {
  tunggu ??= Promise.all(NAMA.map(muatBadan)).then((b) => { badan = b; }, (e: unknown) => { tunggu = null; throw e; });
  return tunggu;
}
export function badanSiap(): readonly Badan[] {
  if (!badan) throw new Error('muatOrang() belum selesai');
  return badan;
}
