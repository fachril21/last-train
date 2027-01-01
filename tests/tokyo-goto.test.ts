import * as THREE from 'three';
import { describe, expect, test, vi } from 'vitest';
import { createCity } from '../src/tokyo/core/city.ts';
import { LINES, STATIONS } from '../src/tokyo/data/tokyo.ts';
import { Kualitas } from '../src/tokyo/game/kualitas.ts';
import { PlaceBuilder, TOON_STATION, partsOf } from '../src/tokyo/game/place.ts';
import { seeThrough } from '../src/tokyo/game/tembus.ts';
import { SUASANA } from '../src/tokyo/seni/olah.ts';
import type { Gotokuji } from '../src/tokyo/world/gotokuji/index.ts';
import { Suasana, siapkanBayangan, suasanaLama } from '../src/tokyo/world/gotokuji/suasana.ts';

const city = createCity(STATIONS, LINES), plan = city.plan(TOON_STATION), NOL = new THREE.Vector3();
const bagian = () => ({ group: new THREE.Group(), dispose: vi.fn() });

describe('kualitas', () => {
  const lambat = (k: Kualitas, n = 60) => { for (let i = 0; i < n; i++) k.ukur(0.034); };
  test('otomatis turun satu anak tangga tiap kali lama lambat, dan berhenti di dasar', () => {
    const pasang = vi.fn(), k = new Kualitas(1, pasang);
    expect(k.mutu).toMatchObject({ rasio: 1, bayangan: 2048 });
    lambat(k); expect(pasang).toHaveBeenCalledTimes(1); expect(k.mutu).toMatchObject({ rasio: 1, bayangan: 1024, orang: 1 });
    lambat(k, 1000); expect(k.mutu.rasio).toBe(0.75); expect(pasang).toHaveBeenCalledTimes(3);
  });
  test('layar rapat mulai dari resolusi tinggi, tapi tidak melebihi layarnya', () => {
    expect(new Kualitas(2, () => {}).mutu.rasio).toBe(1.5);
    const k = new Kualitas(1, () => {}); k.setQuality('tajam'); expect(k.mutu.rasio).toBe(1);
  });
  test('gambar cepat dan jeda panjang tidak menurunkan apa pun; pilihan pemain tidak diubah', () => {
    const pasang = vi.fn(), k = new Kualitas(1, pasang);
    for (let i = 0; i < 300; i++) k.ukur(i % 3 ? 0.016 : 0.5);
    expect(pasang).not.toHaveBeenCalled();
    k.setQuality('ringan'); expect(k.mutu).toEqual({ rasio: 1, bayangan: 1024, selang: 3, orang: 0.5 });
    lambat(k, 500); expect(pasang).toHaveBeenCalledTimes(1);
  });
});

describe('tempat Gotokuji', () => {
  const toon = { view: bagian(), around: bagian(), crowd: vi.fn(bagian) } as unknown as Gotokuji;
  test('memakai bagian yang sudah jadi, dan selalu lengkap walau hanya dilewati', () => {
    const p = new PlaceBuilder(city, TOON_STATION, false, 43_200, plan.platforms[0]!.tracks[0].id, toon).finish();
    expect(p).toMatchObject({ full: true, toon }); expect(partsOf(p)[0]).toBe(toon.view); expect(partsOf(p)[1]).toBe(toon.around);
    expect(vi.mocked(toon.crowd).mock.lastCall![0]).toBe(plan);
  });
  test('mode ringan mengurangi orang', () => {
    const banyak = (orang: number) => { new PlaceBuilder(city, TOON_STATION, true, 30_000, null, toon, orang).finish(); return vi.mocked(toon.crowd).mock.lastCall![1].count; };
    expect(banyak(0.5)).toBeCloseTo(banyak(1) / 2, -1);
  });
});

describe('suasana', () => {
  const s = new Suasana(plan), kabut = new THREE.Fog(0), pada = (jam: number) => { s.masuk(jam * 3600); s.waktu(jam * 3600, NOL, kabut); return { matahari: SUASANA.uMatahari.value.clone(), lampu: SUASANA.uLampu.value.r, kabut: kabut.color.clone() }; };
  test('malam gelap di luar dan berlampu di dalam, sore seterang contoh', () => {
    const malam = pada(22.5), sore = pada(16.5);
    expect(malam.matahari.r).toBeLessThan(sore.matahari.r / 8); expect(malam.lampu).toBeGreaterThan(sore.lampu * 2); expect(sore.matahari.r).toBeCloseTo(5.2, 1);
  });
  test('tidak ada loncatan warna sepanjang hari, juga lewat tengah malam', () => {
    let lalu = pada(0);
    for (let jam = 0.1; jam <= 25; jam += 0.1) { const kini = pada(jam); expect(Math.abs(kini.kabut.r - lalu.kabut.r)).toBeLessThan(0.1); expect(Math.abs(kini.matahari.r - lalu.matahari.r)).toBeLessThan(0.6); lalu = kini; }
  });
  test('kotak lampu ikut bergeser saat stasiunnya dilihat dari kereta yang datang', () => {
    pada(22.5); const x = SUASANA.uRuang.value[0]!.x; s.waktu(22.5 * 3600, new THREE.Vector3(5, 0, 300), kabut);
    expect(SUASANA.uRuang.value[0]!.x).toBe(x + 5);
  });
  test('bayangan bergeser per teksel utuh, tidak merayap', () => {
    const m = new THREE.DirectionalLight(); siapkanBayangan(m, 2048); s.masuk(16.5 * 3600);
    const depan = new THREE.Vector3(0, 0, -1), kanan = new THREE.Vector3(0, 1, 0).cross(new THREE.Vector3(0.74, 0.52, -0.62)).normalize(), teksel = 32 / 2048;
    for (const x of [0, 0.003, 0.4, 7.77]) { s.sorot(m, new THREE.Vector3(x, 7, -30), depan); const n = m.target.position.dot(kanan) / teksel; expect(Math.abs(n - Math.round(n))).toBeLessThan(1e-3); }
    expect(m.castShadow).toBe(true); expect(m.shadow.autoUpdate).toBe(false);
  });
  test('stasiun lama tidak kebagian lampu Gotokuji', () => { pada(22.5); suasanaLama(); expect(SUASANA.uLampu.value.r).toBe(0); expect(SUASANA.uMatahari.value.r).toBeGreaterThan(4); });
});

test('bahan turunan dari bahan yang sudah dilubangi tidak dilubangi dua kali', () => {
  const asal = new THREE.MeshBasicMaterial(), turunan = new THREE.MeshBasicMaterial();
  turunan.onBeforeCompile = (s, r) => asal.onBeforeCompile(s, r);
  seeThrough(new THREE.Group().add(new THREE.Mesh(undefined, asal), new THREE.Mesh(undefined, turunan)));
  const s = { uniforms: {}, fragmentShader: 'void main() {\n}' } as THREE.WebGLProgramParametersWithUniforms;
  turunan.onBeforeCompile(s, null as unknown as THREE.WebGLRenderer);
  expect(s.fragmentShader.match(/uniform vec4 uBadan/g)).toHaveLength(1);
});
