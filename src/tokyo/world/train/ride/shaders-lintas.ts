import { FRAGMENT_HEAD, INSTANCE_HEAD, VERTEX_HEAD } from './shaders.ts';

/** Tanah kota, jalan sejajar, sungai, dek rel, tembok pengaman. Geometri diam; polanya yang berjalan. */
export const GROUND_VERTEX = /* glsl */`
  ${VERTEX_HEAD}
  void main() { vLocal = vec3(position.x, position.y, position.z - 32.0 + uS960); vInfo = vec4(aMix.x, 0.0, padat(clamp(position.z - 32.0, -480.0, 480.0)), 0.0); selesai(position, normal); }
`;
export const GROUND_FRAGMENT = /* glsl */`
  ${FRAGMENT_HEAD}
  float lunak(float a, float b, float v, float e) { return smoothstep(a - e, a + e, v) * smoothstep(b + e, b - e, v); }
  vec3 kota(float s, float z, float x) {
    float e = max(0.02, fwidth(s));
    vec3 petak = mix(vec3(0.27, 0.27, 0.26), vec3(0.2, 0.25, 0.16), step(0.62, acak(floor(s / 12.0), floor(x / 14.0)))) * (0.8 + 0.4 * acak(floor(s / 6.0), floor(x / 7.0) + 9.0));
    float gang = max(lunak(0.0, 4.0, mod(s, 48.0), e), lunak(26.5, 31.0, x, 0.1)), jalan = lunak(7.4, 13.2, x, 0.1);
    vec3 aspal = vec3(0.13, 0.135, 0.15);
    vec3 c = mix(petak, aspal, max(gang, jalan));
    c = mix(c, vec3(0.75), lunak(10.2, 10.35, x, 0.03) * step(0.45, fract(s / 8.0)) * step(e, 2.0));
    float kolam = exp(-pow((mod(s, 24.0) - 12.0) / 6.0, 2.0) - pow((x - 10.5) / 3.6, 2.0));
    vec3 hasil = terangi(c, vec3(0.0, 1.0, 0.0)) + c * vec3(1.0, 0.68, 0.36) * uLamps * (2.6 * kolam * jalan + 0.5 * gang);
    float sungai = abs(z - uGap.x), raya = abs(z - uGap.y);
    if (raya < 8.0 && sungai > 72.0) {
      hasil = terangi(aspal, vec3(0.0, 1.0, 0.0)) + vec3(0.1, 0.06, 0.03) * uLamps + vec3(0.5) * lunak(3.9, 4.1, raya, 0.05) * step(0.5, fract(x / 7.0)) * (0.25 + uDay);
      float mobil = step(0.86, acak(floor(x / 9.0), floor(z - uGap.y > 0.0 ? 1.0 : 2.0))) * lunak(3.0, 5.0, raya, 0.3) * step(fract(x / 9.0), 0.3);
      hasil += (z > uGap.y ? vec3(1.0, 0.9, 0.7) : vec3(1.0, 0.1, 0.05)) * mobil * uLamps;
    }
    if (sungai < 72.0) hasil = terangi(vec3(0.19, 0.27, 0.12) * (0.7 + 0.6 * derau(vec2(x, z - uGap.x) * 0.6)), normalize(vec3(0.0, 1.0, 0.3)));
    if (sungai < 54.0) {
      vec2 q = vec2(vLocal.x, z - uGap.x); float riak = derau(q * vec2(0.22, 0.75)) * 0.65 + derau(q * vec2(0.6, 1.9)) * 0.35, kilau = smoothstep(0.66, 0.86, riak) * (1.0 - smoothstep(40.0, 260.0, x) * 0.7); riak = riak * 2.0 - 1.0;
      hasil = mix(uTop * 0.45 + vec3(0.01, 0.02, 0.035), uHorizon, smoothstep(10.0, 260.0, x) * 0.8 + 0.08 * riak) + kilau * (uSun * uSunI * 0.07 + vec3(0.12, 0.07, 0.03) * uLamps);
    }
    return hasil;
  }
  void main() {
    float bagian = floor(vInfo.x + 0.5), s = vLocal.z, x = abs(vLocal.x), e = fwidth(s); vec3 c, n = normalize(vNormal2);
    if (bagian == 0.0) { keluar(kabut(kota(s, vPos.z - 32.0, x), 1.0)); return; }
    if (bagian == 1.0) {
      float rel = min(x, abs(x - 4.2)), dekat = 1.0 - smoothstep(0.12, 0.5, e);
      float kerikil = acak(floor(s * 20.0), floor(vLocal.x * 20.0));
      c = vec3(0.25, 0.235, 0.22) * mix(1.0, 0.76 + 0.48 * kerikil, dekat * (1.0 - smoothstep(0.02, 0.09, e)));
      float bantal = step(rel, 1.15) * mix(0.42, lunak(0.0, 0.42, mod(s, 0.6) / 0.6, e), dekat);
      c = mix(c, vec3(0.46, 0.44, 0.41), bantal);
      c *= 1.0 - 0.45 * exp(-pow(rel / 1.5, 2.0)) * step(x, 1.6); // bayangan kereta sendiri
    } else if (bagian == 2.0) {
      c = vec3(0.5, 0.5, 0.48) * (0.88 + 0.12 * acak(floor(s / 2.0), 4.0));
      c *= 1.0 - 0.5 * (1.0 - smoothstep(0.1, 0.9, e)) * lunak(0.0, 0.07, mod(s, 2.0), e);
      c = mix(c, vec3(0.75, 0.55, 0.08), lunak(0.0, 0.22, mod(s, 40.0) - 20.0, e) * step(vLocal.y, -0.4));
    } else c = vec3(0.42, 0.38, 0.35);
    c = terangi(c, n);
    if (bagian == 3.0 && n.y > 0.5) c += vec3(0.3, 0.34, 0.4) * (0.25 + uDay);
    // cahaya jendela kereta jatuh ke sisi rel
    c += vec3(0.9, 0.62, 0.34) * uLamps * 0.09 * exp(-pow((x - 3.2) / 2.2, 2.0)) * smoothstep(36.0, 27.0, abs(vPos.z - 32.0)) * (0.55 + 0.45 * smoothstep(2.6, 1.6, abs(mod(vPos.z, 8.0) - 4.0)));
    keluar(kabut(c, 1.0));
  }
`;

/** Tiang listrik aliran atas dan modul jalan: geometri meter, bagian dipilih acak per tempat. */
export const PROP_VERTEX = /* glsl */`
  ${INSTANCE_HEAD}
  void main() {
    vec2 w = bungkus(aSpot.y); float a = aSpot.w * 1.37, b = w.y * 7.31, d = padat(w.x), bagian = floor(aMix.x + 0.5);
    float r0 = acak(a, b), r1 = acak(a, b + 13.7), r2 = acak(a, b + 29.1), s = aSpot.z; vec3 p = position;
    bool ada = true;
    if (bagian >= 1.0 && celah(w.x, 2.0)) ada = false;
    if (bagian == 1.0) { ada = ada && r0 < 0.62 - 0.3 * d; p.xz *= 0.8 + 0.5 * r1; p.y *= 0.8 + 0.5 * r2; }
    if (bagian == 3.0 || bagian == 5.0) { ada = ada && r1 < 0.3 + 0.4 * d; p.z += r2 * 6.0; }
    if (bagian == 4.0) ada = r2 < 0.16;
    vInfo = vec4(bagian, r2, d, aMix.y); vLocal = position;
    if (!ada) p = vec3(0.0, -50.0, 0.0);
    selesai(vec3(aSpot.x - s * p.x, p.y, w.x + 32.0 - s * p.z), vec3(-s * normal.x, normal.y, -s * normal.z));
  }
`;
export const PROP_FRAGMENT = /* glsl */`
  ${FRAGMENT_HEAD}
  void main() {
    vec3 n = normalize(vNormal2), albedo = vColor; float bagian = floor(vInfo.x + 0.5);
    if (bagian == 1.0) albedo *= 0.75 + 0.5 * vInfo.y;
    if (bagian == 3.0) albedo = vInfo.y < 0.35 ? vec3(0.75) : vInfo.y < 0.6 ? vec3(0.08, 0.09, 0.11) : vInfo.y < 0.8 ? vec3(0.12, 0.2, 0.42) : vec3(0.45, 0.08, 0.06);
    vec3 c = terangi(albedo, n) + vColor * vInfo.w * (0.15 + 1.1 * uLamps);
    keluar(kabut(c, 1.0));
  }
`;

/** Rangka jembatan sungai (jangkar uGap.x), jalan layang di atas rel (uGap.y), kereta lawan arah (uOpp). */
export const ANCHOR_VERTEX = /* glsl */`
  ${VERTEX_HEAD}
  void main() {
    float bagian = floor(aMix.x + 0.5); vec3 p = position;
    if (bagian == 0.0) p.z += uGap.x; else if (bagian == 1.0) p.z += uGap.y; else p += vec3(uOpp.y, 0.0, uOpp.x);
    bool ada = abs(p.z) < 560.0; vLocal = position; vInfo = vec4(bagian, aMix.y, 0.3, 0.0);
    selesai(ada ? p + vec3(0.0, 0.0, 32.0) : vec3(0.0, -90.0, 0.0), normal);
  }
`;
export const ANCHOR_FRAGMENT = /* glsl */`
  ${FRAGMENT_HEAD}
  uniform float uTunnel;
  void main() {
    vec3 n = normalize(vNormal2), c = terangi(vColor, n) * (1.0 - 0.6 * uTunnel) + vColor * vInfo.y * (0.2 + uLamps);
    if (vInfo.x > 1.5 && abs(n.x) > 0.5) {
      float z = mod(vLocal.z + 40.0, 16.0), y = vLocal.y, pintu = step(abs(mod(z - 3.0, 5.0) - 0.0), 0.7) + step(4.3, mod(z - 3.0, 5.0));
      vec3 badan = y > 0.62 && y < 0.86 ? vec3(0.9, 0.42, 0.06) : vec3(0.62, 0.66, 0.69); badan *= 1.0 - 0.5 * step(z, 0.3);
      float kaca = step(0.95, y) * step(y, 1.95) * step(0.55, z) * step(z, 15.45) * (1.0 - 0.9 * step(0.42, abs(fract(z / 1.25) - 0.5)));
      float kursi = floor(vLocal.z / 0.6), px = (fract(vLocal.z / 0.6) - 0.5) * 0.6, tinggi = 1.38 + 0.3 * acak(kursi, 6.0);
      float orang = step(0.42, acak(kursi, 2.0)) * max(step(length(vec2(px, (y - tinggi) * 0.85)), 0.11), step(y, tinggi - 0.13) * step(abs(px), 0.23 - 0.1 * smoothstep(tinggi - 0.3, tinggi - 0.12, y)));
      vec3 dalam2 = mix(vec3(0.95, 0.74, 0.46) * (0.55 + 0.45 * smoothstep(0.9, 2.0, y)), vec3(0.1, 0.09, 0.11) + 0.12 * acak(kursi, 9.0), orang) * (0.55 + 0.4 * max(uLamps, uTunnel));
      c = mix(terangi(badan * (1.0 - 0.25 * pintu), n) * (1.0 - 0.6 * uTunnel), dalam2, kaca);
    }
    keluar(uTunnel > 0.5 ? mix(c, vec3(0.004, 0.005, 0.008), smoothstep(20.0, 170.0, jauh())) : kabut(c, 1.0));
  }
`;

export const SKY_VERTEX = /* glsl */`
  varying vec3 vArah;
  void main() { vArah = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }
`;
export const SKY_FRAGMENT = /* glsl */`
  uniform vec3 uTop, uHorizon, uSun, uSunDir; uniform float uDay, uLamps; varying vec3 vArah;
  float acak(vec2 a) { vec3 p = fract(vec3(a.xyx) * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
  float derau(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(acak(i), acak(i + vec2(1, 0)), f.x), mix(acak(i + vec2(0, 1)), acak(i + vec2(1, 1)), f.x), f.y); }
  void main() {
    vec3 d = normalize(vArah); float y = max(d.y, 0.0), m = max(dot(d, uSunDir), 0.0);
    vec3 c = mix(uHorizon, uTop, pow(smoothstep(0.0, 0.62, y), 0.62));
    c += vec3(0.16, 0.07, 0.05) * uLamps * exp(-y * 9.0);
    c += uSun * (0.35 * pow(m, 24.0) * uDay + 2.0 * smoothstep(0.9988, 0.9994, m) * (0.35 + uDay) + 0.12 * pow(m, 90.0) * uLamps);
    if (y > 0.02) {
      vec2 q = d.xz / (y + 0.16) * 1.6; float awan = smoothstep(0.5, 0.86, derau(q) * 0.6 + derau(q * 2.3) * 0.28 + derau(q * 5.1) * 0.12) * smoothstep(0.02, 0.2, y);
      c = mix(c, mix(uHorizon * 0.55 + 0.02, vec3(0.95), uDay * 0.85), awan * (0.28 + 0.5 * uDay));
      vec2 b = vec2(atan(d.z, d.x) * 170.0, d.y * 230.0); float bintang = step(0.9975, acak(floor(b))) * smoothstep(0.5, 0.1, length(fract(b) - 0.5));
      c += bintang * uLamps * smoothstep(0.1, 0.4, y) * (1.0 - awan);
    }
    gl_FragColor = vec4(c, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const TUNNEL_LIGHT = /* glsl */`
  /** Lampu tiap 12 m, kolam cahaya di dinding, makin jauh makin gelap. */
  vec3 lorong(vec3 albedo, float s, float y, float d) {
    float z = mod(s, 12.0) - 6.0, kolam = exp(-z * z / 7.0) * exp(-pow((y - 1.9) / 2.2, 2.0));
    vec3 c = albedo * (vec3(0.05, 0.065, 0.085) + vec3(1.0, 0.78, 0.5) * (0.05 + 1.5 * kolam));
    return mix(c, vec3(0.004, 0.005, 0.008), smoothstep(20.0, 170.0, d));
  }
`;
export const TUNNEL_VERTEX = GROUND_VERTEX;
export const TUNNEL_FRAGMENT = /* glsl */`
  ${FRAGMENT_HEAD} ${TUNNEL_LIGHT}
  void main() {
    float s = vLocal.z, x = abs(vLocal.x), e = fwidth(s), dekat = 1.0 - smoothstep(0.1, 0.5, e); vec3 albedo = vColor;
    if (vInfo.x > 0.5 && vInfo.x < 1.5) {
      float rel = min(x, abs(x - 4.2)); albedo = mix(vec3(0.2, 0.2, 0.2), vec3(0.42), step(rel, 1.15) * mix(0.4, step(mod(s, 0.6), 0.25), dekat));
    } else if (vInfo.x < 0.5) albedo *= (0.75 + 0.35 * acak(floor(s / 1.5), floor(vLocal.y * 1.2 + x))) * (1.0 - 0.45 * dekat * step(mod(s, 1.5), 0.05));
    keluar(lorong(albedo, s, vLocal.y, jauh()));
  }
`;
/** Modul 6 m: tiang baja di bagian terbuka, dinding rapat di bagian tertutup, lampu tiap 12 m. */
export const RIB_VERTEX = /* glsl */`
  ${INSTANCE_HEAD}
  void main() {
    vec2 w = bungkus(aSpot.y); float bagian = floor(aMix.x + 0.5), petak = floor(aSpot.y / 120.0) + w.y * 4.0;
    bool tertutup = acak(petak * 3.1 + 5.0, aSpot.z * 7.0 + 11.0) < 0.55, ada = bagian == 0.0 ? !tertutup : bagian == 1.0 ? tertutup : mod(aSpot.w, 2.0) < 1.0;
    vec3 p = ada ? position : vec3(0.0, -60.0, 0.0); float s = aSpot.z;
    vLocal = vec3(p.x, p.y, w.x + s * -p.z + uS960); vInfo = vec4(bagian, aMix.y, 0.0, acak(aSpot.w, w.y));
    selesai(vec3(-s * p.x + s * 2.2, p.y, w.x + 32.0 - s * p.z), vec3(-s * normal.x, normal.y, -s * normal.z));
  }
`;
export const RIB_FRAGMENT = /* glsl */`
  ${FRAGMENT_HEAD} ${TUNNEL_LIGHT}
  void main() {
    vec3 albedo = vColor; float y = vLocal.y, d = jauh();
    if (vInfo.x == 1.0) albedo *= (0.8 + 0.25 * vInfo.w) * (1.0 - 0.35 * smoothstep(0.55, 1.0, acak(floor(vLocal.z * 1.3), 8.0)) * smoothstep(-1.0, 2.5, y));
    vec3 c = lorong(albedo, vLocal.z, y, d);
    if (vInfo.y > 0.5) c = vColor * 1.6 * (1.0 - smoothstep(60.0, 230.0, d));
    keluar(c);
  }
`;
