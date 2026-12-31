/** Potongan GLSL yang menggantikan pencahayaan Lambert bawaan three. */
export const CAHAYA_PARS = /* glsl */ `
uniform vec3 uBayangan, uTepiWarna;
uniform float uAmbang, uLembut, uKilau, uTepi, uTepiLebar;
varying vec3 vViewPosition;
// Terang matahari yang rata menggantikan N.L, kira-kira nilai rata-rata sisi terang.
#define KUNCI 0.55

// Potongan tegas dengan tepi selebar kira-kira satu piksel layar di jarak berapa pun.
float potong(float k) { float w = max(fwidth(k) * 0.75, uLembut) + 1e-5; return smoothstep(-w, w, k); }

// Redupnya lampu dibulatkan ke kelipatan tiga: kolam cahaya bertingkat, bukan gradasi.
vec3 tingkatkan(vec3 warna) {
  float terang = max(max(warna.r, warna.g), max(warna.b, 1e-4)), x = log2(terang) / 1.585, f = floor(x), w = clamp(fwidth(x), 1e-4, 0.5);
  return warna / terang * exp2(1.585 * min(f + smoothstep(1.0 - w, 1.0, x - f), 1.0)) * potong(x + 2.0);
}

#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
// Tenda 5x5 tanpa acak: getShadow bawaan memakai derau per piksel yang membuat tepi potongan berbintik.
float bayanganBenda(
#ifdef SHADOWMAP_TYPE_PCF
  sampler2DShadow peta,
#else
  sampler2D peta,
#endif
  DirectionalLightShadow s, vec4 posisi) {
#ifdef SHADOWMAP_TYPE_PCF
  vec3 p = posisi.xyz / posisi.w;
  #ifdef USE_REVERSED_DEPTH_BUFFER
    p.z -= s.shadowBias;
  #else
    p.z += s.shadowBias;
  #endif
  if (any(lessThan(p.xy, vec2(0.0))) || any(greaterThan(p, vec3(1.0)))) return 1.0;
  vec2 uv = p.xy * s.shadowMapSize, dasar = floor(uv + 0.5), t = uv + 0.5 - dasar;
  vec3 wx = vec3(4.0 - 3.0 * t.x, 7.0, 1.0 + 3.0 * t.x), wy = vec3(4.0 - 3.0 * t.y, 7.0, 1.0 + 3.0 * t.y);
  vec3 ox = vec3((3.0 - 2.0 * t.x) / wx.x - 2.0, (3.0 + t.x) / 7.0, t.x / wx.z + 2.0), oy = vec3((3.0 - 2.0 * t.y) / wy.x - 2.0, (3.0 + t.y) / 7.0, t.y / wy.z + 2.0);
  dasar -= 0.5; vec3 jumlah = vec3(0.0);
  #define AMBIL(i, j) texture(peta, vec3((dasar + vec2(ox[i], oy[j])) / s.shadowMapSize, p.z))
  jumlah.x = dot(wx, vec3(AMBIL(0, 0), AMBIL(1, 0), AMBIL(2, 0)));
  jumlah.y = dot(wx, vec3(AMBIL(0, 1), AMBIL(1, 1), AMBIL(2, 1)));
  jumlah.z = dot(wx, vec3(AMBIL(0, 2), AMBIL(1, 2), AMBIL(2, 2)));
  return mix(1.0, dot(wy, jumlah) / 144.0, s.shadowIntensity);
#else
  return getShadow(peta, s.shadowMapSize, s.shadowIntensity, s.shadowBias, s.shadowRadius, posisi);
#endif
}
#endif
`;

// shortcut: SunLight, RectAreaLight, dan bayangan dari lampu titik/sorot diabaikan, tambahkan kalau adegan memakainya.
export const CAHAYA = /* glsl */ `
vec3 masker = vec3(1.0, 0.45, 1.0);
#ifdef USE_SPECULARMAP
  masker = texelSpecular.rgb;
#endif
// Masker R menggeser ambang: 1 biasa, 0 di luar jangkauan sehingga selalu teduh.
float ambang = uAmbang + (1.0 - min(masker.r * 1.04, 1.0)) * (1.15 - uAmbang);
vec3 arahLihat = isOrthographic ? vec3(0.0, 0.0, 1.0) : normalize(vViewPosition), titik = -vViewPosition;
IncidentLight sinar;

// Hemisphere dipakai rata-ratanya saja supaya permukaan lengkung tetap satu warna.
vec3 sekitar = ambientLightColor, tambahan = vec3(0.0), utama = vec3(0.0), arahUtama = vec3(0.0, 0.0, 1.0);
#if NUM_HEMI_LIGHTS > 0
  #pragma unroll_loop_start
  for (int i = 0; i < NUM_HEMI_LIGHTS; i++) { sekitar += 0.5 * (hemisphereLights[i].skyColor + hemisphereLights[i].groundColor); }
  #pragma unroll_loop_end
#endif

float terang = 1.0, tengah = 1.0;
#if NUM_DIR_LIGHTS > 0
  arahUtama = directionalLights[0].direction; utama = directionalLights[0].color * KUNCI;
  float nl = dot(normal, arahUtama), jatuh = 1.0;
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
    if (receiveShadow) jatuh = potong((bayanganBenda(directionalShadowMap[0], directionalLightShadows[0], vDirectionalShadowCoord[0]) - 0.5));
  #endif
  terang = min(potong(nl - ambang), jatuh);
  #if TINGKAT == 3
    tengah = min(potong(nl - ambang - 0.4), jatuh);
  #endif
  #pragma unroll_loop_start
  for (int i = 0; i < NUM_DIR_LIGHTS; i++) {
    #if UNROLLED_LOOP_INDEX > 0
      tambahan += directionalLights[i].color * KUNCI * potong(dot(normal, directionalLights[i].direction) - ambang);
    #endif
  }
  #pragma unroll_loop_end
#endif
#if NUM_POINT_LIGHTS > 0
  #pragma unroll_loop_start
  for (int i = 0; i < NUM_POINT_LIGHTS; i++) {
    getPointLightInfo(pointLights[i], titik, sinar);
    tambahan += tingkatkan(sinar.color) * potong(dot(normal, sinar.direction) - ambang);
  }
  #pragma unroll_loop_end
#endif
#if NUM_SPOT_LIGHTS > 0
  #pragma unroll_loop_start
  for (int i = 0; i < NUM_SPOT_LIGHTS; i++) {
    getSpotLightInfo(spotLights[i], titik, sinar);
    tambahan += tingkatkan(sinar.color) * potong(dot(normal, sinar.direction) - ambang);
  }
  #pragma unroll_loop_end
#endif

vec3 penuh = (sekitar + utama) * RECIPROCAL_PI, nada = mix(uBayangan, mix(mix(uBayangan, vec3(1.0), 0.6), vec3(1.0), tengah), terang);
vec3 outgoingLight = diffuseColor.rgb * (penuh * nada + tambahan * RECIPROCAL_PI) + totalEmissiveRadiance;
if (uKilau > 0.0) {
  float nh = dot(normal, normalize(arahUtama + arahLihat));
  outgoingLight += mix(diffuseColor.rgb, vec3(1.0), 0.5) * penuh * uKilau * terang * potong(nh - 1.0 + 0.2 * masker.g * masker.g);
}
if (uTepi > 0.0) outgoingLight += uTepiWarna * penuh * uTepi * terang * masker.b * potong(uTepiLebar - dot(normal, arahLihat));
`;
