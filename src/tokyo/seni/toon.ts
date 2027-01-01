import * as THREE from 'three';
import { BAWAAN, GARIS, pengaliBayangan } from './shader/aturan.ts';
import { CAHAYA, CAHAYA_PARS } from './shader/cahaya.ts';
import { SUASANA, SUASANA_PARS, bersinar, kunciOlah, pasangOlah } from './olah.ts';
import { GARIS_FRAGMENT, GARIS_VERTEX } from './shader/garis.ts';

export interface ToonOptions {
  readonly map?: THREE.Texture | null; readonly masker?: THREE.Texture | null; // masker: R = bayangan tetap (0 selalu teduh, 1 biasa), G = kilau, B = cahaya tepi
  readonly warna?: THREE.ColorRepresentation; readonly bayangan?: THREE.ColorRepresentation; // bayangan: pengali warna di sisi teduh
  readonly tingkat?: 2 | 3; readonly ambang?: number; readonly lembut?: number;
  readonly kilau?: number; readonly tepi?: number; readonly tepiLebar?: number; readonly tepiWarna?: THREE.ColorRepresentation;
  readonly warnaTitik?: boolean; // memakai warna per titik (atribut color)
}
export interface GarisOptions { readonly tebal?: number; readonly warna?: THREE.ColorRepresentation; readonly jauh?: number } // tebal piksel di 1080p, hilang di jarak `jauh` meter

const DIBUANG = ['lights_fragment_begin', 'lights_fragment_maps', 'lights_fragment_end', 'aomap_fragment', 'envmap_fragment'];
function pasang(s: THREE.WebGLProgramParametersWithUniforms): void {
  let f = s.fragmentShader.replace('#include <lights_lambert_pars_fragment>', '').replace('#include <shadowmap_pars_fragment>', `#include <shadowmap_pars_fragment>\n${CAHAYA_PARS}`)
    .replace(/vec3 outgoingLight = [^;]+;/, '').replace('#include <lights_lambert_fragment>', CAHAYA);
  for (const x of DIBUANG) f = f.replace(`#include <${x}>`, '');
  s.fragmentShader = kunciOlah() ? `${SUASANA_PARS}${f}` : f;
  if (kunciOlah()) Object.assign(s.uniforms, SUASANA);
  pasangOlah(s);
}

/** Bahan Lambert yang pencahayaannya diganti. Uniform bisa diubah langsung lewat `userData.uniform`. */
export function toon(o: ToonOptions = {}): THREE.Material {
  // shadowSide depan: sisi belakang (bawaan three) membocorkan cahaya di titik benda menyentuh lantai
  const p = { ...BAWAAN, ...o }, m = new THREE.MeshLambertMaterial({ color: p.warna, map: o.map ?? null, specularMap: o.masker ?? null, vertexColors: o.warnaTitik ?? false, shadowSide: THREE.FrontSide });
  const uniform = {
    uBayangan: { value: pengaliBayangan(p.bayangan) }, uAmbang: { value: p.ambang }, uLembut: { value: p.lembut }, uKilau: { value: p.kilau },
    uTepi: { value: p.tepi }, uTepiLebar: { value: p.tepiLebar }, uTepiWarna: { value: new THREE.Color(p.tepiWarna) },
  };
  m.defines = { TINGKAT: p.tingkat }; m.userData.uniform = uniform;
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, uniform); pasang(s); };
  m.customProgramCacheKey = () => `seni-toon${kunciOlah()}`;
  return m;
}

/** Material garis tepi untuk mesh yang sama (punya atribut _halus dan _garis bila dari Blender). */
export function garisTepi(o: GarisOptions = {}): THREE.Material {
  const p = { ...GARIS, ...o }, m = new THREE.ShaderMaterial({
    vertexShader: GARIS_VERTEX, fragmentShader: GARIS_FRAGMENT, side: THREE.BackSide, fog: true, alphaToCoverage: true,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), tebal: { value: p.tebal }, jauh: { value: p.jauh }, warna: { value: new THREE.Color(p.warna) } },
  });
  bersinar(m);
  Object.assign(m.defaultAttributeValues, { _halus: [0, 0, 0], _garis: [1] }); // geometri tanpa atribut ini tetap jalan
  return m;
}
