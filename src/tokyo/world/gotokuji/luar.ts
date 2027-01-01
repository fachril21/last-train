import * as THREE from 'three';
import type { StationPlan } from '../../types.ts';
import { toon } from '../../seni/toon.ts';
import { skyAt } from '../sky.ts';
import { type Clear, clearRange } from '../train/ride/clear.ts';
import type { BuatBagian, Bagian, Pandangan } from './bagian.ts';
import { ATLAS, ATLAS_MALAM } from './luar-atlas.ts';
import { layJauh, layKota } from './luar-denah.ts';
import { mobil } from './luar-jalan.ts';
import { Juru } from './luar-rakit.ts';

/** setRiding: kota di luar rentang stasiun diserahkan ke pemandangan perjalanan, seperti di `createSurroundings`. */
export interface Luar extends Bagian { lihat(p: Pandangan): void; waktu(time: number): void; setRiding(on: boolean): void }
const SEBELUM_LUBANG = -250, LARUT_DARI = 40, LARUT_SAMPAI = 380; // meter dari ujung rentang: habis sebelum stasiun dilepas (HANDOVER 400)
const MOBIL = 8, LAJU = 6.5;

function bahan(): { readonly kota: THREE.MeshLambertMaterial; readonly larut: { value: number } } {
  const kota = toon({ map: ATLAS, bayangan: '#7f86a0', warnaTitik: true }) as THREE.MeshLambertMaterial, larut = { value: 0 }, dulu = kota.onBeforeCompile, kunci = kota.customProgramCacheKey();
  kota.emissiveMap = ATLAS_MALAM; kota.emissive.set('#fff'); kota.emissiveIntensity = 0;
  kota.onBeforeCompile = (s, r) => { dulu.call(kota, s, r); s.uniforms.uLarut = larut; s.fragmentShader = `uniform float uLarut;\n${s.fragmentShader.replace('#include <fog_fragment>', '#include <fog_fragment>\n#ifdef USE_FOG\ngl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, uLarut);\n#endif')}`; };
  kota.customProgramCacheKey = () => `${kunci}|luar`;
  return { kota, larut };
}

/** Mobil yang lewat di dua jalan sejajar rel: satu panggilan gambar. */
function laluLintas(bahan: THREE.Material, r: Clear, jalur: readonly [number, number]): { readonly mesh: THREE.InstancedMesh; maju(dt: number): void } {
  const j = new Juru(3); mobil(j, 0, 0, 0, '#fff'); const mesh = new THREE.InstancedMesh(j.bentuk(), bahan, MOBIL), m = new THREE.Matrix4(), panjang = r.z1 - r.z0; let jam = 0;
  ['#b9b6ae', '#6f8791', '#a86355', '#c6bda9'].forEach((w, i) => { mesh.setColorAt(i, new THREE.Color(w)); mesh.setColorAt(i + 4, new THREE.Color(w)); });
  const maju = (dt: number) => { jam += dt; for (let i = 0; i < MOBIL; i++) { const s = i % 2 ? 1 : -1, z = r.z0 + ((i * 0.137 * panjang + jam * LAJU * (1 + (i % 3) * 0.08)) % panjang); mesh.setMatrixAt(i, m.makeRotationY(s > 0 ? Math.PI : 0).setPosition(jalur[s > 0 ? 1 : 0], 0, s > 0 ? r.z0 + r.z1 - z : z)); } mesh.instanceMatrix.needsUpdate = true; };
  maju(0); mesh.frustumCulled = false; return { mesh, maju };
}

/** Denahnya selalu sama, jadi bentuknya dirakit sekali dan dipakai lagi setiap kali stasiun ini didatangi. */
let BENTUK: readonly [THREE.BufferGeometry, THREE.BufferGeometry] | undefined;
function rakit(plan: StationPlan, r: Clear): readonly [THREE.BufferGeometry, THREE.BufferGeometry] { const dekat = new Juru(plan.seed), jauh = new Juru(plan.seed + 1); layKota(dekat, plan, r); layJauh(jauh, r); return [dekat.bentuk(), jauh.bentuk()]; }

const buat = (plan: StationPlan): Luar => {
  const group = new THREE.Group(), r = clearRange(plan, plan.platforms[0]!), { kota, larut } = bahan(), [dekat, jauh] = (BENTUK ??= rakit(plan, r)), a = new THREE.Mesh(dekat, kota), b = new THREE.Mesh(jauh, kota), lalu = laluLintas(kota, r, [plan.hall.x0 - 6.3, plan.hall.x1 + 6.9]), pusat = new THREE.Vector3(), tengah = (r.z0 + r.z1) / 2, separuh = (r.z1 - r.z0) / 2;
  for (const m of [a, b, lalu.mesh]) { m.renderOrder = SEBELUM_LUBANG; m.receiveShadow = true; group.add(m); }
  a.onBeforeRender = (_r, _s, kamera) => { const pergi = Math.abs(kamera.matrixWorld.elements[14]! - group.getWorldPosition(pusat).z - tengah) - separuh; larut.value = THREE.MathUtils.smoothstep(pergi, LARUT_DARI, LARUT_SAMPAI); };
  return {
    group, lihat: (p) => lalu.maju(p.dt), waktu(time) { kota.emissiveIntensity = skyAt(time).lamps * 0.85; }, setRiding(on) { b.visible = !on; },
    dispose() { group.removeFromParent(); for (const m of [a, b, lalu.mesh]) m.geometry.dispose(); lalu.mesh.dispose(); kota.dispose(); },
  };
};
export const buatLuar = buat satisfies BuatBagian;
