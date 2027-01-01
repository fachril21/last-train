import { MULAI_TIPIS, TEBAL_MAKS } from './aturan.ts';

export const GARIS_VERTEX = /* glsl */ `
attribute vec3 _halus;
attribute float _garis;
uniform float tebal, jauh;
varying float vPekat;
#include <common>
#include <batching_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
  #include <batching_vertex>
  vec3 objectNormal = dot(_halus, _halus) > 0.01 ? _halus : normal;
  #include <morphinstance_vertex>
  #include <morphnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <morphtarget_vertex>
  #include <skinning_vertex>
  #include <project_vertex>
  // w = 1 di kamera ortografis, jadi satu rumus berlaku untuk dua jenis kamera
  float meterPerPiksel = gl_Position.w * 2.0 / (projectionMatrix[1][1] * 1080.0);
  float tipis = 1.0 - smoothstep(jauh * ${MULAI_TIPIS.toFixed(3)}, jauh, -mvPosition.z);
  float piksel = min(tebal * tipis, ${TEBAL_MAKS.toFixed(4)} / meterPerPiksel) * _garis;
  // Garis di bawah satu piksel akan berkedip. Lebarnya ditahan satu piksel, yang berkurang kepekatannya (lewat MSAA).
  vPekat = min(piksel, 1.0);
  float lebar = max(piksel, 1.0) * meterPerPiksel;
  // three membalik transformedNormal untuk BackSide, karena itu dikurangi
  mvPosition.xyz -= normalize(transformedNormal + 1e-6) * lebar;
  gl_Position = projectionMatrix * mvPosition;
  // Kedalaman didorong menjauh setebal garis: garis yang cuma menyerempet permukaan di depannya hilang, bukan putus-putus
  vec2 dorong = (projectionMatrix * vec4(mvPosition.xy, mvPosition.z - lebar, 1.0)).zw;
  gl_Position.z = dorong.x / dorong.y * gl_Position.w;
  #include <logdepthbuf_vertex>
  #include <clipping_planes_vertex>
  #include <fog_vertex>
}`;

export const GARIS_FRAGMENT = /* glsl */ `
uniform vec3 warna;
varying float vPekat;
#include <common>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
  if (vPekat < 0.1) discard;
  #include <clipping_planes_fragment>
  #include <logdepthbuf_fragment>
  gl_FragColor = vec4(warna, vPekat);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;
