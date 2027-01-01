import * as THREE from 'three';
import { daylight } from '../../types.ts';
import { Tukang } from '../../seni/alat.ts';
import { gabungRuang, memudar, satukan } from './aula-bahan.ts';
import { bakTanaman, kepalaGerbang, mesinGerbang, pasangBenda, patung, penaruh, rakKucing, selaGerbang } from './aula-benda.ts';
import { barisGerbang, bidangDinding, dilewatiPapan, letakProp, petakDinding } from './aula-denah.ts';
import { KACA } from './aula-lukis.ts';
import { PATUNG, TINGGI, dindingPanjang, dindingUjung, kolamLampu, lantai, pilar, plafon, teras } from './aula-ruang.ts';
import type { BuatBagian } from './bagian.ts';

const SISI = ['barat', 'timur'] as const, KAKI = 14; // KAKI: sepanjang tangga, isi aula masih terlihat dari sana

/** Aula Gotokuji di bawah rel layang. Tiga kelompok: isi, tembok selatan, dan semua yang menutupi pandangan dari atas. */
export const buatAula: BuatBagian = (plan, aset) => {
  const { x1: W, z1: D } = plan.hall, isi = new Tukang(), selatan = new Tukang(), atas = new Tukang(), kepala = new Tukang(), rangka = new THREE.Group(), benda = new THREE.Group(), taruh = penaruh(benda), bidang = bidangDinding(plan, true);
  const rak = petakDinding(bidang.filter((r) => r.kind === 'jendela').at(-1)!)[1]!; // satu petak di seberang gerbang timur untuk rak kucing
  lantai(isi, plan, plan.platforms[0]!.stair); kolamLampu(isi); dindingPanjang(isi, W, 0, false, bidangDinding(plan, false)); dindingPanjang(selatan, W, D, true, bidang, rak[0]);
  const deret = mesinGerbang(aset, barisGerbang(plan, 'barat').mesin);
  for (const s of SISI) {
    const b = barisGerbang(plan, s), timur = s === 'timur'; dindingUjung(isi, plan, s); teras(isi, atas, plan, s); selaGerbang(isi, b); kepalaGerbang(kepala, b.x);
    taruh(deret.clone(), b.x + 0.5, 0, 0, 0); for (const [a, c] of b.tanaman) taruh(bakTanaman(c - a), b.x + 0.5, 0, (a + c) / 2, 0);
    taruh(patung(timur), timur ? W + PATUNG[1] : -PATUNG[1], 0.38, D / 2 + PATUNG[0], timur ? Math.PI / 2 : -Math.PI / 2);
  }
  plan.props.filter((p) => p.kind === 'pilar' && p.y === 0).forEach((p, i) => { const l = letakProp(p); taruh(pilar(i, dilewatiPapan(plan, l)), l.x, 0, l.z, 0); });
  pasangBenda(plan, aset, taruh); plafon(atas, plan, penaruh(rangka));
  const dalam = gabungRuang(isi.group), tembok = gabungRuang(selatan.group), tutup = gabungRuang(atas.group), rangkaJadi = satukan(rangka), balok = memudar(gabungRuang(kepala.group)), group = new THREE.Group(), hiasan = rakKucing();
  hiasan.position.set((rak[0] + rak[1]) / 2, 0, D); hiasan.rotation.y = Math.PI; tembok.add(hiasan); tutup.add(rangkaJadi, balok); dalam.add(benda); group.add(dalam, tembok, tutup);
  const milik = [dalam, tembok, tutup, deret, balok, rangkaJadi].flatMap((g) => g.children).filter((o): o is THREE.Mesh => o instanceof THREE.Mesh);
  return {
    group,
    lihat({ kamera, dariAtas }) { dalam.visible = dariAtas || kamera.y < TINGGI || kamera.z > -KAKI; tembok.visible = tutup.visible = !dariAtas; },
    waktu(time) { KACA.color.setScalar(0.25 + 0.75 * daylight(time)); }, // pantulan langit di kaca ikut gelap
    dispose() { group.removeFromParent(); for (const m of milik) (m.geometry as THREE.BufferGeometry).dispose(); },
  };
};
