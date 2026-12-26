/** Semua lapisan memakai kepala yang sama: posisi dibungkus di shader, jadi CPU hanya mengubah beberapa angka per frame. */
const HASH = /* glsl */`
  float acak(float a, float b) { vec3 p = fract(vec3(a, b, a + b) * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
`;
const SKY = /* glsl */`
  uniform vec3 uTop, uHorizon, uSun, uSunDir; uniform float uDay, uLamps, uSunI, uLit, uDensity;
`;
export const VERTEX_HEAD = /* glsl */`
  attribute vec2 aMix; attribute vec3 color;
  uniform float uL, uMod, uCell, uS1280, uS960, uDens[32]; uniform vec4 uGap, uBuka; uniform vec2 uOpp, uKuat;
  varying vec3 vPos, vNormal2, vLocal, vColor; varying vec2 vUv; flat varying vec4 vInfo; // vInfo: bagian, acak, kepadatan, luas
  ${HASH}
  /** Hasil: z relatif kereta, nomor putaran. Tiap putaran memberi isi baru, jadi tidak terasa berulang. */
  vec2 bungkus(float z0) { float p = z0 - uMod + uL * 0.5, c = floor(p / uL); return vec2(p - c * uL - uL * 0.5, uCell - c); }
  float padat(float z) { return uDens[int(mod(z + uS1280, 1280.0) / 40.0) & 31]; }
  /** uBuka: dua rentang milik stasiun, z relatif gerbong 0. Tanah naik setinggi rel di depannya. */
  bool bersih(float z, float w) { return (z > uBuka.x - w && z < uBuka.y + w) || (z > uBuka.z - w && z < uBuka.w + w); }
  float naik(float z) { vec2 d = vec2(max(uBuka.x - z, z - uBuka.y), max(uBuka.z - z, z - uBuka.w)); vec2 n = uKuat * (1.0 - smoothstep(vec2(0.0), vec2(160.0), d)); return 5.77 * max(n.x, n.y); }
  float alas(float z) { return min(naik(z + 24.0), naik(z + 40.0)) - 7.0; }
  bool celah(float z, float w) { return bersih(z + 32.0, w) || abs(z - uGap.x) < 72.0 + w || abs(z - uGap.y) < 9.0 + w; }
  void selesai(vec3 p, vec3 n) { vPos = p; vNormal2 = n; vColor = color; vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }
`;
export const INSTANCE_HEAD = `attribute vec4 aSpot;\n${VERTEX_HEAD}`;

export const FRAGMENT_HEAD = /* glsl */`
  ${SKY}
  uniform sampler2D uSigns; uniform float uS960, uDalam; uniform vec4 uGap, uBuka;
  varying vec3 vPos, vNormal2, vLocal, vColor; varying vec2 vUv; flat varying vec4 vInfo;
  ${HASH}
  float derau(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(acak(i.x, i.y), acak(i.x + 1.0, i.y), f.x), mix(acak(i.x, i.y + 1.0), acak(i.x + 1.0, i.y + 1.0), f.x), f.y); }
  float jauh() { return length(vPos.xz - vec2(0.0, 32.0)); }
  vec3 terangi(vec3 albedo, vec3 n) {
    vec3 atas = mix(uHorizon, uTop, 0.5 + 0.5 * n.y); atas = mix(atas, vec3(dot(atas, vec3(0.33))) * vec3(1.06, 1.0, 0.92), 0.55 * uDay);
    vec3 langit = atas * (0.16 + 0.5 * uDay) + vec3(0.035, 0.05, 0.10) * uLamps + 0.1 * uDay;
    vec3 kota = vec3(1.0, 0.55, 0.28) * uLamps * (0.05 + 0.2 * vInfo.z) * exp(-max(0.0, vPos.y + 7.0) * 0.16) * (1.0 - 0.6 * n.y);
    return albedo * (langit + kota + uSun * uSunI * 0.52 * max(0.0, dot(n, uSunDir)));
  }
  vec3 kabut(vec3 c, float batas) {
    float d = jauh(), t = smoothstep(40.0, 400.0, d); // habis di HANDOVER
    return mix(c, uHorizon, min(batas, t * (0.55 + 0.45 * t)));
  }
  void keluar(vec3 c) {
    bool milikStasiun = (vPos.z > uBuka.x && vPos.z < uBuka.y) || (vPos.z > uBuka.z && vPos.z < uBuka.w);
    if (milikStasiun != (uDalam > 0.5)) discard; // uDalam 1: hanya digambar di dalam rentang
    gl_FragColor = vec4(c, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/** Muka gedung: jendela dihitung dari meter pada dinding, memudar ke rata-rata saat terlalu kecil supaya tidak berkedip. */
export const FACADE = /* glsl */`
  vec3 dinding(vec3 albedo, vec3 n, float benih) {
    float u = abs(n.x) > 0.5 ? vLocal.z : vLocal.x, y = vLocal.y;
    float gaya = floor(benih * 4.0);
    vec2 ukuran = gaya < 1.0 ? vec2(1.7, 3.3) : gaya < 2.0 ? vec2(3.2, 3.1) : gaya < 3.0 ? vec2(5.4, 3.4) : vec2(2.4, 3.0);
    vec2 g = vec2(u, y) / ukuran, id = floor(g), f = fract(g);
    float px = max(fwidth(g.x), fwidth(g.y)), halus = smoothstep(0.35, 1.1, px), e = 0.02 + px;
    vec2 lo = gaya < 1.0 ? vec2(0.08, 0.32) : gaya < 2.0 ? vec2(0.2, 0.3) : gaya < 3.0 ? vec2(0.02, 0.36) : vec2(0.16, 0.08);
    vec2 hi = gaya < 1.0 ? vec2(0.92, 0.86) : gaya < 2.0 ? vec2(0.8, 0.8) : gaya < 3.0 ? vec2(0.98, 0.8) : vec2(0.84, 0.78);
    float kaca = smoothstep(lo.x - e, lo.x + e, f.x) * smoothstep(hi.x + e, hi.x - e, f.x) * smoothstep(lo.y - e, lo.y + e, f.y) * smoothstep(hi.y + e, hi.y - e, f.y);
    kaca = mix(kaca, 0.36, halus);
    vec3 tembok = albedo;
    if (gaya == 1.0 || gaya == 3.0) { // balkon: pelat terang dan bayangan di bawahnya
      float pelat = smoothstep(0.30, 0.27, f.y); tembok *= mix(1.0, 1.18, pelat * (1.0 - halus)); tembok *= 1.0 - 0.38 * smoothstep(0.72, 1.0, f.y) * (1.0 - halus);
    } else tembok *= 1.0 - 0.14 * step(0.94, f.y) * (1.0 - halus);
    float r = acak(id.x + benih * 91.0, id.y + benih * 53.0), nyala = step(r, uLit * (0.7 + 0.6 * acak(benih * 7.0, id.y)));
    nyala = mix(nyala, uLit, halus);
    vec3 lampu = mix(vec3(1.0, 0.62, 0.28), vec3(0.8, 0.92, 1.0), step(0.68, fract(r * 57.0 + benih)));
    vec3 gelap = mix(vec3(0.02, 0.03, 0.05), mix(uHorizon, uTop, 0.6) * 0.42, uDay) * (0.75 + 0.5 * fract(r * 13.0));
    vec3 cahaya = terangi(tembok, n);
    vec3 c = mix(cahaya, mix(gelap, lampu * (0.55 + 0.6 * fract(r * 31.0)) * uLamps + gelap * 0.3, nyala), kaca);
    if (y < 3.6 && benih > 0.35) { // lantai dasar: etalase
      float toko = step(0.12, fract(u / 4.5)) * step(0.5, y) * step(y, 2.9);
      c = mix(c, vec3(1.0, 0.82, 0.55) * (0.22 + 0.9 * uLamps), toko * 0.85);
    }
    return c;
  }
`;

export const NEAR_VERTEX = /* glsl */`
  ${INSTANCE_HEAD}
  void main() {
    vec2 w = bungkus(aSpot.y); float id = aSpot.w, a = id * 1.37, b = w.y * 7.31, d = padat(w.x), bagian = aMix.x;
    float r0 = acak(a, b), r1 = acak(a, b + 13.7), r2 = acak(a, b + 29.1), r3 = acak(a, b + 41.3), pilih = acak(a, b + 57.9);
    float lebar = 8.2 + r0 * 3.4, dalam = 10.0 + r1 * 5.0, tinggi = 3.2 * floor(3.0 + r1 * r1 * 4.0 + d * d * (4.0 + r2 * 9.0));
    bool ada = pilih < smoothstep(0.05, 0.6, d) && !celah(w.x, 7.0);
    vec3 p = position; float s = -aSpot.z;
    if (bagian < 0.5) p *= vec3(dalam, tinggi, lebar);
    else if (bagian < 1.5) { p += vec3(dalam * 0.5 + 0.85, min(tinggi - 1.0, 12.5 + r3 * 4.0) - 6.5, lebar * 0.5 - 0.7); ada = ada && r2 < 0.5 + 0.5 * d; }
    else if (bagian < 2.5) { p += vec3(dalam * 0.5, 7.9 + 3.2 * floor(r1 * 2.0), 0.0); p.z *= lebar * 0.8; ada = ada && p.y < tinggi && floor(r3 * 4.0) != 1.0 && r0 < 0.45 + 0.5 * d; }
    else if (bagian < 3.5) { p.y += tinggi; p.x += dalam * 0.3; ada = ada && r3 < 0.12 + 0.36 * d; }
    else if (bagian < 4.5) { p.y += tinggi; p.xz += vec2(r2 - 0.7, r0 - 0.5) * vec2(3.0, 3.0); }
    else { p.x += dalam * 0.5; p.z *= lebar * 0.86; ada = ada && p.y < tinggi - 0.4 && floor(r3 * 4.0) == 1.0; }
    vLocal = bagian < 0.5 ? position * vec3(dalam, tinggi, lebar) + vec3(0.0, 0.0, 40.0) : position;
    vInfo = vec4(bagian, fract(r3 + 0.001), d, id + w.y * 17.0);
    if (!ada) p = vec3(0.0);
    selesai(vec3(aSpot.x + aSpot.z * dalam * 0.5 + s * p.x, p.y + alas(w.x), w.x + 32.0 + s * p.z), vec3(s * normal.x, normal.y, s * normal.z));
  }
`;
export const NEAR_FRAGMENT = /* glsl */`
  ${FRAGMENT_HEAD} ${FACADE}
  vec3 cat(float r) {
    vec3 c = r < 0.2 ? vec3(0.62, 0.58, 0.5) : r < 0.38 ? vec3(0.42, 0.27, 0.2) : r < 0.55 ? vec3(0.72, 0.72, 0.7) : r < 0.7 ? vec3(0.3, 0.35, 0.4) : r < 0.85 ? vec3(0.66, 0.5, 0.36) : vec3(0.5, 0.56, 0.52);
    return c * (0.85 + 0.3 * fract(r * 19.0));
  }
  void main() {
    vec3 n = normalize(vNormal2), c; float bagian = floor(vInfo.x + 0.5), r = acak(vInfo.w, 3.7);
    if (bagian == 0.0) c = n.y > 0.5 ? terangi(cat(r) * 0.55, n) : dinding(cat(r), n, vInfo.y);
    else if (bagian <= 3.0) {
      float pilih = floor(acak(vInfo.w, bagian * 9.1) * 16.0); vec2 uv;
      if (bagian == 1.0) uv = vec2((pilih + vUv.x) / 16.0, vUv.y * 0.5);
      else uv = vec2((mod(pilih, 4.0) + vUv.x) / 4.0, 0.5 + (floor(pilih / 4.0) + vUv.y) / 8.0);
      vec3 papan = texture2D(uSigns, uv).rgb;
      c = vColor.r < 0.5 || abs(vUv.x - 0.5) > 0.499 ? terangi(vec3(0.2), n) : papan * (0.5 * uDay + 0.25 + 1.0 * uLamps);
    } else c = terangi(bagian == 4.0 ? vColor : cat(r) * 1.15, n);
    keluar(kabut(c, 1.0));
  }
`;

export const HOUSE_VERTEX = /* glsl */`
  ${INSTANCE_HEAD}
  void main() {
    vec2 w = bungkus(aSpot.y); float id = aSpot.w, a = id * 1.37, b = w.y * 7.31, d = padat(w.x);
    float r0 = acak(a, b), r1 = acak(a, b + 13.7), pilih = acak(a, b + 57.9);
    bool ada = pilih >= smoothstep(0.05, 0.6, d) && !celah(w.x, 5.0);
    float putar = r1 < 0.5 ? 1.0 : 0.0;
    vec3 ukuran = vec3(7.0 + r0 * 2.0, 5.4 + floor(r1 * 2.6) * 0.8, 7.6 + r1 * 1.8), p = position * ukuran, n = normal;
    if (putar > 0.5) { p = vec3(p.z, p.y, -p.x); n = vec3(n.z, n.y, -n.x); }
    vLocal = position * ukuran + vec3(0.0, 0.0, 20.0);
    vInfo = vec4(aMix.x, r0, d, id + w.y * 17.0);
    if (!ada) p = vec3(0.0);
    selesai(vec3(aSpot.x + aSpot.z * 5.0 + p.x, p.y + alas(w.x), w.x + 32.0 + p.z), n);
  }
`;
export const HOUSE_FRAGMENT = /* glsl */`
  ${FRAGMENT_HEAD}
  void main() {
    vec3 n = normalize(vNormal2), c; float r = acak(vInfo.w, 1.7), d = jauh();
    if (vInfo.x > 0.5) {
      vec3 genteng = r < 0.35 ? vec3(0.13, 0.17, 0.25) : r < 0.6 ? vec3(0.24, 0.12, 0.09) : r < 0.8 ? vec3(0.2, 0.21, 0.22) : vec3(0.12, 0.22, 0.2);
      float baris = fract(vLocal.y * 3.2); c = terangi(genteng * (1.0 - 0.3 * step(0.8, baris) * step(d, 60.0)), n);
    } else {
      vec3 tembok = r < 0.4 ? vec3(0.72, 0.67, 0.56) : r < 0.7 ? vec3(0.62, 0.63, 0.62) : vec3(0.48, 0.38, 0.29);
      float u = abs(n.x) > abs(n.z) ? vLocal.z : vLocal.x; vec2 g = vec2(u / 3.0, vLocal.y / 2.7), f = fract(g), id = floor(g);
      float kaca = step(0.22, f.x) * step(f.x, 0.74) * step(0.34, f.y) * step(f.y, 0.8) * step(vLocal.y, 5.2);
      float nyala = step(acak(id.x + r * 71.0, id.y + r * 37.0), uLit * 0.9);
      c = mix(terangi(tembok, n), mix(vec3(0.05, 0.07, 0.1) + uTop * 0.2 * uDay, vec3(1.0, 0.66, 0.32) * uLamps + 0.08, nyala), kaca);
    }
    keluar(kabut(c, 1.0));
  }
`;

/** Lapis tengah, jauh, dan cakrawala: kotak polos. aMix tidak dipakai; aSpot.z = sisi, zona dari uZona. */
export const BOX_VERTEX = /* glsl */`
  ${INSTANCE_HEAD}
  uniform float uSkyline;
  void main() {
    vec2 w = bungkus(aSpot.y); float id = aSpot.w, a = id * 1.37, b = w.y * 7.31, d = uSkyline > 0.5 ? uDens[0] : padat(w.x);
    float r0 = acak(a, b), r1 = acak(a, b + 13.7), r2 = acak(a, b + 29.1), x = abs(aSpot.x);
    float jauhnya = smoothstep(30.0, 200.0, x);
    vec3 s = vec3(mix(11.0, 26.0, jauhnya), 0.0, mix(10.0, 28.0, jauhnya)) * (0.75 + 0.5 * r0);
    s.y = 3.2 * floor(2.0 + r1 * 1.6 + (r2 > 0.86 ? 6.0 : 0.0) + d * (3.0 + r1 * r1 * mix(9.0, 24.0, jauhnya)));
    if (uSkyline > 0.5) s = vec3(30.0, 24.0 + 60.0 * r1 * r1 + (r2 > 0.8 ? 90.0 : 25.0) * r1 * (0.4 + d), 26.0 + 30.0 * r0);
    vec3 p = position * s;
    if (position.y > 0.99 && r2 > 0.9) p.xz *= 0.8;
    vLocal = p + vec3(80.0, 0.0, 80.0);
    vInfo = vec4(0.0, fract(r2 * 7.0), d, id + w.y * 17.0);
    if (uSkyline < 0.5 && celah(w.x, s.z * 0.5)) p = vec3(0.0);
    selesai(vec3(aSpot.x + p.x, p.y + (uSkyline > 0.5 ? -7.0 : alas(w.x)), w.x + 32.0 + p.z), normal);
  }
`;
export const BOX_FRAGMENT = /* glsl */`
  ${FRAGMENT_HEAD} ${FACADE}
  uniform float uSkyline;
  void main() {
    vec3 n = normalize(vNormal2); float r = acak(vInfo.w, 5.3);
    vec3 cat = mix(mix(vec3(0.62, 0.59, 0.54), vec3(0.4, 0.45, 0.5), step(0.5, r)), vec3(0.5, 0.38, 0.3), step(0.8, r)) * (0.8 + 0.4 * fract(r * 9.0));
    vec3 c = n.y > 0.5 ? terangi(cat * 0.6, n) : dinding(cat, n, vInfo.y);
    if (uSkyline > 0.5) {
      float t = 0.62 + 0.38 * smoothstep(520.0, 860.0, abs(vPos.z - 32.0));
      keluar(mix(c, mix(uHorizon, uTop, 0.16) + vec3(0.03, 0.015, 0.02) * uLamps, t * (0.86 + 0.14 * uDay))); return;
    }
    keluar(kabut(c, 1.0));
  }
`;
