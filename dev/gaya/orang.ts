import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../../src/tokyo/core/rng.ts';
import { type Character, createCharacter } from '../../src/tokyo/people/character.ts';
import { BONE_NAMES, type BoneName } from '../../src/tokyo/people/dimas.ts';
import { type Ring, egg, loft, paint, place } from '../../src/tokyo/people/loft.ts';

/** Badan baru di atas tulang dan langkah yang sudah ada: kaki panjang, kepala kecil, siluet tajam, warna datar. */
type G = THREE.BufferGeometry;
const R = (y: number, rx: number, rz = rx, x = 0, z = 0): Ring => ({ y, rx, rz, x, z });
const FLAT: readonly [number, number] = [1, 1];

function kulit(g: G, atas: BoneName, bawah: BoneName = atas, y = 0, w = 0.05): G {
  const p = g.getAttribute('position'), idx = new Uint16Array(p.count * 4), wgt = new Float32Array(p.count * 4), a = BONE_NAMES.indexOf(atas), b = BONE_NAMES.indexOf(bawah);
  for (let i = 0; i < p.count; i++) { const t = atas === bawah ? 1 : THREE.MathUtils.smoothstep(p.getY(i), y - w, y + w); idx.set([a, b, 0, 0], i * 4); wgt.set([t, 1 - t, 0, 0], i * 4); }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(idx, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(wgt, 4));
  return g;
}

export interface Rupa {
  readonly jas: number; readonly dalam: number; readonly celana: number; readonly sepatu: number; readonly rambut: number; readonly kulit: number;
  readonly gaya: 'acak' | 'pendek' | 'panjang' | 'kuncir' | 'topi'; readonly tas: number | null; readonly tasGaya?: 'ransel' | 'bahu'; readonly rok?: boolean; readonly panjangJas: number; // y ujung bawah jas
  readonly tokoh?: boolean;
}

/** Sehelai rambut runcing yang melengkung mengikuti arahnya. */
function helai(x: number, y: number, z: number, arah: THREE.Vector3, len: number, w: number, lengkung: number, seg: number): G {
  const g = new THREE.ConeGeometry(w, len, seg, 5, true), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) { const t = (p.getY(i) + len / 2) / len, s = 1 - t * 0.1; p.setXYZ(i, p.getX(i) * s, p.getY(i) + len / 2, p.getZ(i) * 0.55 * s + lengkung * t * t * len); }
  g.deleteAttribute('uv');
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), arah.clone().normalize());
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(1, 1, 1)));
  g.computeVertexNormals();
  return g;
}

/** Satu gumpal rambut: prisma pipih yang mengikuti lengkung kepala dan meruncing. */
function gumpal(a: number, dari: number, ke: number, w: number, angkat: number, belok: number): G {
  const N = 6, pos: number[] = [], idx: number[] = [], arah = (t: number) => { const f = dari + (ke - dari) * t, z = a + belok * t * t; return new THREE.Vector3(Math.sin(z) * Math.cos(f), Math.sin(f), Math.cos(z) * Math.cos(f)); };
  const titik = (t: number) => arah(t).multiply(new THREE.Vector3(0.085, 0.124, 0.098)).multiplyScalar(0.98 + angkat * t * t).add(new THREE.Vector3(0, KY, -0.012));
  for (let i = 0; i <= N; i++) {
    const t = i / N, p = titik(t), maju = titik(Math.min(1, t + 0.05)).sub(titik(Math.min(0.95, t))), luar = arah(t), sisi = new THREE.Vector3().crossVectors(maju, luar).normalize(), lebar = w * Math.sin(Math.PI * (0.22 + 0.78 * t)) + 0.0006;
    for (const [s, h] of [[1, -0.1], [0, 0.55], [-1, -0.1]] as const) { const v = p.clone().addScaledVector(sisi, s * lebar).addScaledVector(luar, h * lebar); pos.push(v.x, v.y, v.z); }
    if (i < N) for (let k = 0; k < 3; k++) { const x = i * 3 + k, y = i * 3 + ((k + 1) % 3); idx.push(x, x + 3, y, y, x + 3, y + 3); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

const KY = 1.585; // tengah tengkorak
function kepala(o: Rupa, seg: number, rng: () => number): G[] {
  const leher = loft([R(1.38, 0.05, 0.05, 0, -0.01), R(1.43, 0.043, 0.046, 0, -0.006), R(1.49, 0.046, 0.05, 0, 0)], 16);
  const tengkorak = loft([R(KY - 0.128, 0.016, 0.016, 0, 0.046), R(KY - 0.118, 0.032, 0.034, 0, 0.038), R(KY - 0.09, 0.055, 0.062, 0, 0.02), R(KY - 0.05, 0.073, 0.083, 0, 0.004), R(KY, 0.081, 0.095, 0, -0.003), R(KY + 0.05, 0.079, 0.096, 0, -0.006), R(KY + 0.09, 0.062, 0.077, 0, -0.008), R(KY + 0.118, 0.03, 0.038, 0, -0.008)], seg);
  const out = [paint(leher, o.kulit, [0.8, 0.86]), paint(tengkorak, o.kulit, FLAT), paint(place(new THREE.ConeGeometry(0.011, 0.03, 6).deleteAttribute('uv'), 0, KY - 0.035, 0.09, 1.1), o.kulit, [0.9, 1])];
  for (const s of [1, -1]) {
    out.push(paint(place(egg(0.01, 0.024, 0.014, 10, 5), s * 0.082, KY - 0.015, -0.008), o.kulit, [0.85, 0.95]));
    out.push(paint(place(egg(0.017, 0.0055, 0.006, 8, 3), s * 0.034, KY - 0.008, 0.0815, 0, s * 0.32, s * 0.12), 0x1a1216, FLAT)); // mata sipit, hampir satu garis
    out.push(paint(place(egg(0.02, 0.0035, 0.005, 8, 3), s * 0.036, KY + 0.022, 0.081, 0, s * 0.3, s * 0.1), o.rambut, FLAT));
  }
  return [...out, ...rambut(o, seg, rng)].map((g) => kulit(g, 'head'));
}

function rambut(o: Rupa, seg: number, rng: () => number): G[] {
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), warna = (g: G, a = 0.8, b = 1.5) => paint(g, o.rambut, [a, b]);
  const tutup = loft([R(KY - 0.075, 0.058, 0.036, 0, -0.054), R(KY - 0.04, 0.078, 0.066, 0, -0.041), R(KY, 0.086, 0.083, 0, -0.025), R(KY + 0.05, 0.087, 0.099, 0, -0.01), R(KY + 0.09, 0.074, 0.089, 0, -0.008), R(KY + 0.122, 0.044, 0.055, 0, -0.01), R(KY + 0.134, 0.014, 0.018, 0, -0.01)], seg);
  const out = [warna(tutup)];
  if (o.gaya === 'topi') return [warna(tutup), paint(loft([R(KY + 0.035, 0.1, 0.112, 0, -0.008), R(KY + 0.05, 0.101, 0.113, 0, -0.008), R(KY + 0.12, 0.085, 0.098, 0, -0.008), R(KY + 0.15, 0.03, 0.04, 0, -0.008)], seg), o.jas, [0.8, 1]), paint(place(egg(0.075, 0.008, 0.06, 12, 3), 0, KY + 0.04, 0.12, 0.15), o.jas, [0.7, 0.9])];
  if (o.gaya === 'acak') {
    // Gumpal rambut menyusuri tengkorak dari pusar ke bawah; ujungnya terangkat sedikit dan tak rapi.
    for (const [mulai, akhir, n, w, angkat] of [[0.35, -0.72, 12, 0.03, 0.12], [0.75, -0.3, 12, 0.033, 0.17], [1.1, 0.12, 10, 0.033, 0.2], [1.45, 0.6, 7, 0.032, 0.2]] as const) for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + (rng() - 0.5) * 0.4, depan = Math.cos(a) > 0.45;
      out.push(warna(gumpal(a, mulai, depan ? Math.max(akhir, 0.28) : akhir - rng() * 0.18, w * (0.85 + rng() * 0.4), angkat * (0.6 + rng() * 1.1), (rng() - 0.5) * 1.1), ...(([k]) => [k * 0.8, k * 1.9] as const)([0.7 + rng() * 0.7] as const)));
    }
    for (let i = 0; i < 7; i++) out.push(warna(gumpal((i - 3) * 0.2, 1.1, 0.12 + rng() * 0.16, 0.024, 0.14, (rng() - 0.5) * 0.4), 0.9, 1.6));
    return out;
  }
  for (let i = 0; i < 6; i++) out.push(warna(helai(-0.055 + i * 0.022, KY + 0.075, 0.066, V((i - 2.5) * 0.1, -0.8, 0.55), 0.075, 0.021, -0.3, 5), 1, 1.4));
  if (o.gaya === 'panjang') out.push(warna(loft([R(1.27, 0.03, 0.012, 0, -0.098), R(1.29, 0.075, 0.024, 0, -0.098), R(1.4, 0.088, 0.034, 0, -0.088), R(1.5, 0.092, 0.05, 0, -0.06), R(KY, 0.093, 0.08, 0, -0.032), R(KY + 0.05, 0.088, 0.094, 0, -0.012)], seg, 0.2)));
  if (o.gaya === 'kuncir') out.push(warna(loft([R(1.34, 0.008, 0.008, 0, -0.15), R(1.4, 0.026, 0.022, 0, -0.158), R(1.5, 0.032, 0.026, 0, -0.146), R(KY + 0.02, 0.024, 0.022, 0, -0.12)], 12)));
  return out;
}

function badan(o: Rupa, seg: number): G[] {
  const b = o.panjangJas, L = o.tokoh ? 1.04 : 1;
  const jas = loft([R(b, 0.176 * L, 0.128, 0, -0.012), R(b + 0.012, 0.182 * L, 0.134, 0, -0.012), R(0.9, 0.156 * L, 0.114, 0, -0.008), R(1.02, 0.134 * L, 0.098, 0, -0.004), R(1.13, 0.151 * L, 0.107, 0, -0.006), R(1.24, 0.183 * L, 0.121, 0, -0.012), R(1.31, 0.189 * L, 0.114, 0, -0.016), R(1.355, 0.168 * L, 0.096, 0, -0.018), R(1.385, 0.11, 0.076, 0, -0.018), R(1.405, 0.066, 0.06, 0, -0.012)], seg, 0.28);
  const dada = loft([R(1.02, 0.018, 0.01, 0, 0.103), R(1.18, 0.04, 0.012, 0, 0.107), R(1.32, 0.058, 0.018, 0, 0.088), R(1.4, 0.046, 0.034, 0, 0.034)], 12);
  const kerah = loft([R(1.362, 0.082, 0.074, 0, -0.018), R(1.39, 0.079, 0.074, 0, -0.018), R(1.43, 0.064, 0.064, 0, -0.018), R(1.436, 0.056, 0.056, 0, -0.018)], seg);
  const out = [paint(jas, o.jas, FLAT), paint(dada, o.dalam, FLAT), paint(kerah, o.tokoh ? o.dalam : o.jas, FLAT)];
  if (o.tokoh) {
    // Tudung merah terlipat di punggung dan belahan jas: tanda pengenal dari belakang.
    out.push(paint(loft([R(1.262, 0.012, 0.01, 0, -0.135), R(1.285, 0.05, 0.022, 0, -0.138), R(1.325, 0.085, 0.036, 0, -0.126), R(1.37, 0.106, 0.044, 0, -0.1), R(1.405, 0.1, 0.044, 0, -0.078), R(1.425, 0.078, 0.034, 0, -0.066), R(1.418, 0.06, 0.02, 0, -0.064)], 28), o.dalam, FLAT));
    out.push(paint(loft([R(b - 0.002, 0.007, 0.006, 0, -0.147), R(0.88, 0.005, 0.006, 0, -0.131), R(0.98, 0.002, 0.004, 0, -0.114)], 6), 0x08070a, FLAT));
  }
  const parts = out.map((g) => kulit(g, 'chest', 'hips', 1, 0.1));
  if (o.rok) parts.push(kulit(paint(loft([R(0.5, 0.2, 0.16), R(0.51, 0.203, 0.165), R(0.75, 0.17, 0.135), R(0.95, 0.14, 0.105)], seg, 0.1), o.celana, FLAT), 'hips'));
  return parts;
}

const MIRING = new THREE.Matrix4().makeTranslation(0.045, 1.12, 0).multiply(new THREE.Matrix4().makeRotationZ(0.17)).multiply(new THREE.Matrix4().makeTranslation(0, -1.13, 0));
function tas(o: Rupa): G[] {
  if (o.tas === null) return [];
  if (o.tasGaya === 'bahu') return [kulit(paint(place(loft([R(-0.11, 0.05, 0.13), R(-0.1, 0.058, 0.15), R(0.08, 0.05, 0.14), R(0.1, 0.03, 0.12)], 16, 0.6), 0.24, 0.93, 0), o.tas, FLAT), 'hips'), kulit(paint(loft([R(0.99, 0.01, 0.02, 0.23, 0), R(1.2, 0.01, 0.02, 0.2, 0), R(1.37, 0.012, 0.024, 0.14, 0)], 8), o.tas, [0.7, 0.8]), 'chest')];
  const badanTas = loft([R(0.9, 0.09, 0.034, 0, -0.2), R(0.912, 0.122, 0.056, 0, -0.203), R(1.02, 0.13, 0.068, 0, -0.208), R(1.18, 0.126, 0.064, 0, -0.204), R(1.27, 0.108, 0.052, 0, -0.194), R(1.3, 0.082, 0.036, 0, -0.188), R(1.312, 0.04, 0.016, 0, -0.184)], 30, 0.34);
  const saku = loft([R(0.925, 0.082, 0.014, 0, -0.262), R(0.935, 0.095, 0.022, 0, -0.266), R(1.05, 0.096, 0.024, 0, -0.27), R(1.065, 0.084, 0.012, 0, -0.266)], 20, 0.6);
  const out = [paint(badanTas, o.tas, FLAT), paint(saku, o.tas, [1.25, 1.25]), paint(loft([R(1.108, 0.115, 0.006, 0, -0.271), R(1.116, 0.115, 0.007, 0, -0.271)], 14, 0.5), 0xe9dcc4, FLAT), paint(place(egg(0.022, 0.03, 0.012, 12, 5), 0.07, 0.995, -0.303, 0, 0, 0.3), 0xffcf33, FLAT)];
  for (const s of o.tokoh ? [-1] : [1, -1]) out.push(paint(loft([R(0.98, 0.016, 0.008, s * 0.122, 0.09), R(1.12, 0.018, 0.008, s * 0.116, 0.112), R(1.26, 0.02, 0.009, s * 0.108, 0.108), R(1.345, 0.021, 0.018, s * 0.1, 0.07), R(1.385, 0.021, 0.04, s * 0.094, 0.0), R(1.38, 0.02, 0.03, s * 0.09, -0.08), R(1.3, 0.018, 0.012, s * 0.086, -0.135)], 10, 0.4), o.tas, [0.8, 0.95]));
  return out.map((g) => kulit(o.tokoh ? g.applyMatrix4(MIRING) : g, 'chest'));
}

function anggota(o: Rupa, seg: number): G[] {
  const out: G[] = [];
  for (const [sisi, s] of [['L', 1], ['R', -1]] as const) {
    const lengan = loft([R(0.868, 0.03, 0.032, s * 0.226), R(0.872, 0.036, 0.038, s * 0.226), R(0.98, 0.038, 0.041, s * 0.221), R(1.08, 0.041, 0.044, s * 0.216), R(1.12, 0.042, 0.045, s * 0.212), R(1.22, 0.048, 0.053, s * 0.202), R(1.31, 0.053, 0.06, s * 0.186), R(1.355, 0.046, 0.054, s * 0.168), R(1.382, 0.026, 0.036, s * 0.146)], Math.round(seg * 0.7));
    const tangan = loft([R(0.758, 0.009, 0.016, s * 0.23, 0.01), R(0.775, 0.015, 0.027, s * 0.23, 0.008), R(0.815, 0.018, 0.032, s * 0.23, 0.004), R(0.875, 0.017, 0.022, s * 0.227)], 12), jempol = place(egg(0.008, 0.022, 0.009, 8, 4), s * 0.218, 0.82, 0.034, -0.35);
    out.push(...[paint(lengan, o.jas, FLAT), ...(o.tokoh ? [paint(loft([R(0.866, 0.037, 0.039, s * 0.226), R(0.886, 0.039, 0.041, s * 0.225)], 16), o.dalam, FLAT)] : []), paint(tangan, o.kulit, FLAT), paint(jempol, o.kulit, FLAT)].map((g) => kulit(g, `arm${sisi}`, `fore${sisi}`, 1.1, 0.045)));
    const kaki = loft([R(0.085, 0.044, 0.05, s * 0.094, -0.006), R(0.1, 0.047, 0.053, s * 0.094, -0.006), R(0.3, 0.046, 0.053, s * 0.093, -0.01), R(0.44, 0.05, 0.057, s * 0.092, 0), R(0.5, 0.053, 0.06, s * 0.091, 0.004), R(0.65, 0.063, 0.072, s * 0.087), R(0.8, 0.074, 0.09, s * 0.08), R(0.9, 0.074, 0.094, s * 0.074), R(0.95, 0.05, 0.07, s * 0.06)], Math.round(seg * 0.7));
    out.push(kulit(paint(kaki, o.rok ? 0x2a2028 : o.celana, FLAT), `thigh${sisi}`, `shin${sisi}`, 0.47, 0.055));
    const x = s * 0.097, sol = loft([R(0, 0.036, 0.122, x, 0.04), R(0.005, 0.041, 0.13, x, 0.04), R(0.024, 0.041, 0.13, x, 0.04), R(0.03, 0.037, 0.125, x, 0.04)], 20, 0.25), atas = loft([R(0.026, 0.037, 0.12, x, 0.038), R(0.048, 0.037, 0.106, x, 0.028), R(0.07, 0.034, 0.076, x, 0.006), R(0.12, 0.034, 0.046, x, -0.014)], 20, 0.12);
    out.push(...[paint(sol, o.tokoh ? 0xe9e0d0 : 0x1a1518, FLAT), paint(atas, o.sepatu, FLAT)].map((g) => kulit(g, `foot${sisi}`)));
  }
  return out;
}

function geometri(o: Rupa, seed: number): G {
  const seg = o.tokoh ? 36 : 20, rng = mulberry32(seed), semua = [...badan(o, seg), ...kepala(o, seg, rng), ...tas(o), ...anggota(o, seg)];
  return mergeGeometries(semua)!;
}

/** Tiga tingkat cahaya dengan batas tegas, plus garis terang di tepi yang menghadap matahari. */
const TINGKAT = new THREE.DataTexture(new Uint8Array([60, 60, 60, 255, 60, 60, 60, 255, 170, 170, 170, 255, 255, 255, 255, 255]), 4, 1);
TINGKAT.minFilter = TINGKAT.magFilter = THREE.NearestFilter; TINGKAT.needsUpdate = true;
function bahan(tepi: number): THREE.MeshToonMaterial {
  const m = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: TINGKAT });
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `float tepi = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 3.2);\n outgoingLight += vec3(0.72, 0.66, 0.58) * smoothstep(0.3, 0.42, tepi) * smoothstep(0.5, 1.2, reflectedLight.directDiffuse.r / (diffuseColor.r + 0.01)) * ${tepi.toFixed(2)};\n#include <opaque_fragment>`); };
  m.customProgramCacheKey = () => `toon${tepi}`;
  return m;
}
function garis(tebal: number): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ color: '#0b070b', side: THREE.BackSide });
  m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n transformed += normalize(normal) * ${tebal.toFixed(4)};`); };
  m.customProgramCacheKey = () => `garis${tebal}`;
  return m;
}

/** Tangan di saku jas: siku keluar, telapak kembali ke pinggul. */
function saku(k: THREE.Skeleton): void {
  for (const [sisi, s] of [['L', 1], ['R', -1]] as const) { k.bones[BONE_NAMES.indexOf(`arm${sisi}`)]!.rotation.set(0.24, 0, s * 0.27); k.bones[BONE_NAMES.indexOf(`fore${sisi}`)]!.rotation.set(-0.42, 0, s * -0.72); }
}

/** Tulang dan langkah dari game, badan dari berkas ini. */
export function buatOrang(o: Rupa, seed: number): Character {
  const c = createCharacter({ look: 'dimas', seed }), lama = c.group.children.find((x): x is THREE.SkinnedMesh => x instanceof THREE.SkinnedMesh)!, g = geometri(o, seed);
  c.group.children.filter((x) => x instanceof THREE.Mesh && !(x instanceof THREE.SkinnedMesh)).forEach((x) => { x.visible = false; });
  for (const m of [bahan(o.tokoh ? 0.7 : 0), garis(o.tokoh ? 0.0036 : 0.002)]) {
    const mesh = new THREE.SkinnedMesh(g, m); mesh.bind(lama.skeleton, new THREE.Matrix4()); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = m instanceof THREE.MeshToonMaterial; c.group.add(mesh);
  }
  lama.visible = false;
  if (o.tokoh) { const ayun = c.update.bind(c); c.update = (dt, m) => { ayun(dt, m); if (!m.running) saku(lama.skeleton); }; }
  c.group.scale.setScalar(o.tokoh ? 1.05 : 0.95 + (seed % 7) * 0.018);
  return c;
}

const JAS = [0x77659a, 0x4a6a72, 0x9c4650, 0x5f6a55, 0x84745f, 0x4c5a80, 0x8a6f9a, 0x6a625e, 0xa87a4a], CELANA = [0x44588a, 0x4a434c, 0x5a5264, 0x66564a], RAMBUT = [0x2a1a16, 0x4a2c1c, 0x1a1418, 0x5a3a22];
export function rupaAcak(seed: number): Rupa {
  const r = mulberry32(seed * 977), ambil = <A,>(l: readonly A[]): A => l[Math.floor(r() * l.length)]!, rok = r() < 0.35;
  return { jas: ambil(JAS), dalam: 0xe8dcc8, celana: ambil(CELANA), sepatu: 0x221a1c, rambut: ambil(RAMBUT), kulit: 0xe9b48c, gaya: rok ? ambil(['panjang', 'kuncir'] as const) : ambil(['pendek', 'pendek', 'topi', 'acak'] as const), tas: r() < 0.6 ? ambil([0x8a5a2c, 0x1e1a20, 0xb03a2a, 0xc7a23a]) : null, tasGaya: r() < 0.55 ? 'bahu' : 'ransel', rok, panjangJas: r() < 0.4 ? 0.66 : 0.82 };
}
export const TOKOH: Rupa = { jas: 0x4b4755, dalam: 0xb5231a, celana: 0x4b5270, sepatu: 0x2a262e, rambut: 0x2e2a38, kulit: 0xf0bd96, gaya: 'acak', tas: 0x235a60, tasGaya: 'ransel', panjangJas: 0.76, tokoh: true };
