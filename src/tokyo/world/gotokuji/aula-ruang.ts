import * as THREE from 'three';
import type { Rect, StationPlan } from '../../types.ts';
import { ABU, BESI, HIJAU, HIJAU_MUDA, HIJAU_TUA, KREM, PUTIH, type Tukang, lukisan, polos } from '../../seni/alat.ts';
import { balokI, lampuTL, simpul } from '../../seni/bagian.ts';
import { kotakLampu, poster } from '../../seni/papan.ts';
import type { Run } from '../station/hall.ts';
import { STAIR_HEAD } from '../station/kit.ts';
import { cetakan } from './aula-bahan.ts';
import { petakDinding } from './aula-denah.ts';
import { BATU, KACA, KOLAM, KUCING, LANTAI, PEMANDU, PLAFON, UBIN, UBIN_HIJAU, tandaTangga } from './aula-lukis.ts';

/** Badan aula. Dinding dirakit di sumbu sendiri: u = x lokal, muka ke +z, tebal ke luar. */
export const TINGGI = 4.6, PINTU: readonly [number, number] = [3, 12];
const TEBAL = 0.3, AMBANG = 0.92, PITA = 3.2, ATAS = 4.25, GELAP = polos('#4d5552');
/** Dinding ubin setinggi pita: hijau sampai setinggi pinggang, krem di atasnya. */
function tembok(t: Tukang, w: number, x = 0): void { t.balok(w, 1.02, TEBAL, UBIN_HIJAU, x, 0, -TEBAL / 2); t.balok(w, 0.07, TEBAL + 0.04, KREM, x, 1.02, -TEBAL / 2 + 0.01); t.balok(w, PITA - 1.09, TEBAL, UBIN, x, 1.09, -TEBAL / 2); }
const DATAR = [-Math.PI / 2, 0, 0] as const;

export function lantai(t: Tukang, plan: StationPlan, tangga: Rect): void {
  const { x1: W, z1: D } = plan.hall, cx = (tangga.x0 + tangga.x1) / 2, g = new THREE.PlaneGeometry(W, D), uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * W / 4, uv.getY(i) * D / 4);
  t.pasang(g, LANTAI, [W / 2, 0, D / 2], DATAR);
  // Lis gelap di kaki dinding, terputus di mulut tangga.
  for (const [a, b, z] of [[0, tangga.x0, 0.2], [tangga.x1, W, 0.2], [0, W, D - 0.2]] as const) t.bidang(b - a, 0.4, polos('#6f8a7d'), [(a + b) / 2, 0.004, z], DATAR);
  pemandu(t, [0.2, 7.5], [W - 0.2, 7.5], 0); pemandu(t, [tangga.x0 + 1, 1.1], [tangga.x0 + 1, 7.3], 0); pemandu(t, [tangga.x0, 0.9], [tangga.x1, 0.9], 1);
  const p = plan.platforms[0]!, tanda = new THREE.CircleGeometry(0.85, 40); t.pasang(tanda, tandaTangga(p.service.line.letter, p.service.line.color, p.tracks.map((k) => k.number).join('・')), [cx, 0.008, 2.8], DATAR).castShadow = false;
}
/** Jalur ubin pemandu 40 cm. jenis 0 = batang, 1 = titik. */
function pemandu(t: Tukang, a: readonly [number, number], b: readonly [number, number], jenis: 0 | 1): void {
  const pj = Math.hypot(b[0] - a[0], b[1] - a[1]), g = new THREE.PlaneGeometry(0.4, pj), uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (jenis + uv.getX(i)) / 2, uv.getY(i) * Math.round(pj / 0.4));
  g.rotateX(-Math.PI / 2); if (a[1] === b[1]) g.rotateY(Math.PI / 2);
  t.pasang(g, PEMANDU, [(a[0] + b[0]) / 2, 0.012, (a[1] + b[1]) / 2]).castShadow = false;
}

function jendela(t: Tukang, w: number, y0: number, y1: number, n: number): void {
  const h = y1 - y0, q = t.bidang(w, h, KACA, [0, y0 + h / 2, -0.16]); q.receiveShadow = false; q.renderOrder = 5;
  for (let i = 0; i <= n; i++) t.balok(i % n ? 0.05 : 0.09, h, 0.1, i % n ? HIJAU : HIJAU_TUA, -w / 2 + (w * i) / n, y0, -0.16);
  for (const y of [y0, y1 - 0.06]) t.balok(w, 0.06, 0.1, HIJAU, 0, y, -0.16);
}
/** Petak berjendela: dinding ubin rendah, ambang, dan jendela besar bersekat. */
function petakJendela(t: Tukang, w: number): void {
  t.balok(w, AMBANG, TEBAL, UBIN_HIJAU, 0, 0, -TEBAL / 2); t.balok(w, 0.06, 0.44, KREM, 0, AMBANG, -0.12); jendela(t, w, AMBANG + 0.06, PITA, 3); t.balok(w, 0.05, 0.08, HIJAU, 0, 2.35, -0.16);
}
/** Petak padat dengan dua poster atau satu poster kucing. i = 0: dibiarkan kosong. */
function petakPoster(t: Tukang, w: number, i: number): void {
  tembok(t, w); if (!i) return;
  const gambar = i % 3 === 0 ? [KUCING] : [lukisan(poster(i * 2)), lukisan(poster(i * 2 + 1))], lebar = gambar.length === 1 ? 1.24 : 0.94;
  gambar.forEach((m, k) => t.rakit((k - (gambar.length - 1) / 2) * 1.08, 1.86, 0.05, 0, () => kotakLampu(t, lebar, lebar * 1.417, 0.07, m, false, polos('#5b6b65'))));
}
/** Dinding panjang menurut denah: tiap petak ketiga berposter, lainnya berjendela. `kosong` = x awal petak yang dipakai hiasan lain. */
export function dindingPanjang(t: Tukang, W: number, z: number, selatan: boolean, bidang: readonly Run[], kosong = -1): void {
  t.rakit(selatan ? W : 0, 0, z, selatan ? Math.PI : 0, () => {
    const u = (x: number): number => (selatan ? W - x : x); let n = selatan ? 1 : 0, ke = selatan ? 2 : 0;
    const bebas = bidang.flatMap((r) => (r.kind === 'tangga' ? [] : r.kind === 'padat' ? [{ a: r.x0, b: r.x1, padat: true }] : petakDinding(r).map(([a, b]) => ({ a, b, padat: false }))));
    for (const { a, b, padat } of bebas) {
      const w = b - a; n += padat ? 0 : 1;
      t.rakit(u((a + b) / 2), 0, 0, 0, () => { if (padat) tembok(t, w); else if (a === kosong) petakPoster(t, w, 0); else if (n % 3 === 1 && w > 1.9) petakPoster(t, w, ++ke); else petakJendela(t, w); t.balok(w, 0.14, 0.05, GELAP, 0, 0, 0.02); });
      for (const x of [a, b]) if (x > 0 && x < W) t.balok(0.2, PITA, 0.1, HIJAU, u(x), 0, 0.03);
    }
    atasDinding(t, W, bidang.filter((r) => r.kind === 'tangga').map((r) => u((r.x0 + r.x1) / 2)));
  });
}
/** Pita hijau, deret jendela atas, dan balok tepi, sama di semua dinding. */
function atasDinding(t: Tukang, w: number, tangga: readonly number[] = []): void {
  t.rakit(w / 2, 0, 0, 0, () => {
    t.balok(w, 0.16, TEBAL + 0.08, HIJAU, 0, PITA, -TEBAL / 2 + 0.04); t.balok(w, 0.04, TEBAL + 0.16, HIJAU_MUDA, 0, PITA + 0.16, -TEBAL / 2 + 0.05);
    jendela(t, w, PITA + 0.2, ATAS, Math.round(w / 1.6)); t.balok(w, TINGGI - ATAS, TEBAL, polos('#c9c3b6'), 0, ATAS, -TEBAL / 2); t.balok(w, 0.08, 0.06, HIJAU_TUA, 0, ATAS, 0.02);
  });
  for (const x of tangga) t.rakit(x, 0, 0, 0, () => mulutTangga(t));
}
/** Rangka baja di mulut tangga. Papan di atasnya mulai di z 0,4, jadi rangka menonjol paling jauh 0,2 m. */
function mulutTangga(t: Tukang): void {
  t.balok(4.5, PITA - STAIR_HEAD, TEBAL, HIJAU, 0, STAIR_HEAD, -TEBAL / 2 + 0.02); t.balok(4.5, 0.05, 0.42, HIJAU_MUDA, 0, STAIR_HEAD, -0.05);
  for (const s of [-1, 1] as const) {
    t.balok(0.24, STAIR_HEAD, 0.4, HIJAU, s * 2.12, 0, -0.06); t.balok(0.3, 0.34, 0.46, HIJAU_TUA, s * 2.15, 0, -0.06); t.balok(0.28, 0.08, 0.44, HIJAU_MUDA, s * 2.14, 2.2, -0.06);
    t.rakit(s * 2, STAIR_HEAD, 0.08, 0, () => simpul(t, 0.5, -s as 1 | -1));
    for (const y of [2.6, 2.75, 2.9]) t.keling([[s * 2.12, y, 0.15]], [Math.PI / 2, 0, 0], HIJAU_TUA, 0.022);
  }
}

/** Dinding pendek dengan pintu lebar ke jalan: dua kaca samping dan bukaan enam meter. */
export function dindingUjung(t: Tukang, plan: StationPlan, sisi: 'barat' | 'timur'): void {
  const { x1: W, z1: D } = plan.hall, timur = sisi === 'timur', [a, b] = timur ? PINTU : [D - PINTU[1], D - PINTU[0]];
  t.rakit(timur ? W : 0, 0, timur ? 0 : D, timur ? -Math.PI / 2 : Math.PI / 2, () => {
    for (const [p, q] of [[0, a], [b, D]] as const) { tembok(t, q - p, (p + q) / 2); t.balok(q - p, 0.14, 0.05, GELAP, (p + q) / 2, 0, 0.02); if (q - p > 2.5) t.rakit((p + q) / 2, 1.86, 0.05, 0, () => kotakLampu(t, 1.24, 1.757, 0.07, KUCING, false, polos('#5b6b65'))); }
    for (const u of [a, a + 1.5, b - 1.5, b]) t.balok(0.14, PITA, 0.26, HIJAU, u, 0, -TEBAL / 2);
    for (const u of [a + 0.75, b - 0.75]) { t.rakit(u, 0, 0, 0, () => jendela(t, 1.36, 0.3, PITA, 1)); t.balok(1.36, 0.3, 0.16, HIJAU_TUA, u, 0, -0.16); t.balok(1.36, 0.12, 0.012, PUTIH, u, 1.3, -0.15); }
    atasDinding(t, D);
    t.bidang(b - a, 1.1, polos('#5b5a5e'), [(a + b) / 2, 0.006, 0.75], DATAR); // keset
    for (let k = 0; k < 8; k++) t.bidang(b - a - 0.2, 0.03, polos('#77757a'), [(a + b) / 2, 0.008, 0.3 + k * 0.13], DATAR);
  });
}

const BAWAH_PAPAN = 2.32; // papan jadwal paling rendah 2,37 m
/** Pilar satu meter penuh: kaki dan badan ubin bersudut baja, kepala baja yang memikul balok. Yang pendek berhenti di bawah papan supaya tulisannya utuh. */
export const pilar = (i: number, pendek: boolean): THREE.Group => cetakan(`pilar${i}${pendek}`, (t) => {
  const h = pendek ? BAWAH_PAPAN : 3.06; t.noda(0, 0, 0.8);
  t.balok(1, 0.3, 1, GELAP, 0, 0, 0); t.balok(0.92, 0.72, 0.92, UBIN_HIJAU, 0, 0.3, 0); t.balok(0.95, 0.07, 0.95, KREM, 0, 1.02, 0); t.balok(0.92, h - 1.34, 0.92, UBIN, 0, 1.09, 0); t.balok(0.96, 0.16, 0.96, HIJAU_TUA, 0, h - 0.26, 0); t.balok(1, 0.12, 1, HIJAU_MUDA, 0, h - 0.12, 0);
  for (const a of [-1, 1]) for (const b of [-1, 1]) t.balok(0.1, h - 0.54, 0.1, HIJAU, a * 0.445, 0.3, b * 0.445);
  if (!pendek) {
    t.balok(0.44, TINGGI - h, 0.44, HIJAU, 0, h, 0); for (const a of [-1, 1]) for (const b of [-1, 1]) t.balok(0.06, 1.2, 0.06, HIJAU_MUDA, a * 0.21, h, b * 0.21);
    for (const s of [1, -1] as const) t.rakit(0, 4.28, s * 0.22, -Math.PI / 2, () => simpul(t, 0.55, s));
  }
  for (const [ry, k] of [[0, 0], [Math.PI, 1], [Math.PI / 2, 2], [-Math.PI / 2, 3]] as const) t.rakit(0, 0, 0, ry, () => t.rakit(0, pendek ? 1.56 : 1.62, 0.47, 0, () => kotakLampu(t, 0.7, 0.93, 0.05, k === i % 4 ? KUCING : lukisan(poster(i * 3 + k)), false, polos('#5b6b65'))));
});

/** Plafon, balok baja, dan lampu. Letaknya menghindari papan dan gantungannya. */
const LAMPU_Z = [2.4, 7.35, 11.6], LAMPU_X = [4.5, 8.5, 12.1, 16.5, 20.4, 24.6, 28.2, 32.1, 35.7, 39.5], BALOK_X = [2.5, 6.5, 10.5, 14.5, 18.36, 22.5, 26.5, 29.8, 33.8, 37.5, 41.5];
const balokPlafon = (pj: number): THREE.Group => cetakan(`balok${pj}`, (t) => balokI(t, pj, 0.3, 2)), lampu = (): THREE.Group => cetakan('lampu', (t) => lampuTL(t, 2.4));
/** Balok dan lampu ditaruh lewat `rangka`. Balok menghindari papan: papan tangga mulai di x 18,5. */
export function plafon(t: Tukang, plan: StationPlan, rangka: (m: THREE.Group, x: number, y: number, z: number, ry: number) => void): void {
  const { x1: W, z1: D } = plan.hall;
  t.balok(W + 0.9, 0.3, D + 0.9, PLAFON, W / 2, TINGGI, D / 2, 4); for (const z of [-0.5, D + 0.5]) t.balok(W + 1.1, 0.42, 0.12, HIJAU_TUA, W / 2, TINGGI - 0.06, z);
  for (const x of BALOK_X) { const a = x === 22.5 ? 1 : 0; rangka(balokPlafon(D - a), x, TINGGI - 0.3, (D + a) / 2, Math.PI / 2); }
  for (const z of LAMPU_Z) for (const x of LAMPU_X) rangka(lampu(), x, 4.36, z, Math.PI / 2);
  t.pipa([0, 4.02, D - 0.16], [W, 4.02, D - 0.16], 0.07, KREM, 10); t.pipa([0, 4.18, D - 0.13], [W, 4.18, D - 0.13], 0.035, polos('#a5503f')); t.balok(W, 0.03, 0.26, ABU, W / 2, 3.78, D - 0.16);
  for (let x = 1.5; x < W; x += 3) t.balok(0.04, 0.5, 0.3, BESI, x, 3.76, D - 0.15);
}
export function kolamLampu(t: Tukang): void {
  for (const z of LAMPU_Z) for (const x of LAMPU_X) { const q = t.bidang(3.4, 1.5, KOLAM, [x, 0.016, z], DATAR); q.receiveShadow = false; q.renderOrder = 2; }
}

/** Letak kucing batu di teras, terlihat dari dalam lewat kaca samping pintu: [geser dari tengah, jarak dari dinding]. */
export const PATUNG = [4.1, 2.3] as const;
/** Muka luar di balik pintu: teras batu di `t`, kanopi di `atap`. */
export function teras(t: Tukang, atap: Tukang, plan: StationPlan, sisi: 'barat' | 'timur'): void {
  const { x1: W, z1: D } = plan.hall, timur = sisi === 'timur';
  const di = (k: Tukang, isi: () => void): void => { k.rakit(timur ? W : 0, 0, D / 2, timur ? Math.PI / 2 : -Math.PI / 2, isi); };
  di(t, () => {
    t.balok(D + 1, 0.25, 3.6, BATU, 0, -0.27, 1.8); t.balok(D + 1, 0.04, 0.16, polos('#8b8279'), 0, -0.02, 3.52); t.balok(1.1, 0.4, 1.1, BATU, timur ? -PATUNG[0] : PATUNG[0], 0, PATUNG[1]);
  });
  di(atap, () => {
    atap.balok(11, 0.14, 2.2, HIJAU_TUA, 0, 3.4, 1.4); atap.balok(11.1, 0.3, 0.08, HIJAU, 0, 3.34, 2.52); atap.balok(10.8, 0.03, 2, polos('#d8cfba'), 0, 3.37, 1.4);
    for (const s of [-1, 1] as const) { atap.balok(0.16, 3.4, 0.16, HIJAU, s * 5.2, 0, 2.3); atap.balok(0.26, 0.3, 0.26, HIJAU_TUA, s * 5.2, 0, 2.3); atap.rakit(s * 5.12, 3.36, 2.3, 0, () => simpul(atap, 0.45, -s as 1 | -1)); }
  });
}

// Dirakit saat modul dimuat (di belakang layar), bukan saat pemain sampai.
for (let i = 0; i < 4; i++) pilar(i, i > 1);
balokPlafon(14); balokPlafon(13); lampu();
