import '../seni/tema.css';
import './kerangka.css';
import { type Aksi, type BuatLayar, type Latar, type Layar, type NamaLayar, type PasangLatar, halus } from './kerangka.ts';

const BERKAS = import.meta.glob<{ readonly buat: BuatLayar }>(['./judul.ts', './jeda.ts', './pengaturan.ts', './hasil.ts', './stempel.ts', './hp.ts', './main.ts']);
const LATAR = import.meta.glob<{ readonly pasangLatar: PasangLatar }>('./latar.ts');
const wadah = document.querySelector<HTMLElement>('#menu')!, kanvas = document.querySelector<HTMLCanvasElement>('#latar')!;
const DIAM: ReadonlySet<NamaLayar> = new Set(['jeda', 'hasil', 'hp']); // dunia berhenti di belakang layar ini

const layar = new Map<NamaLayar, Layar>();
let tumpukan: readonly { readonly nama: NamaLayar; readonly asal: Element | null }[] = [], latar: Latar | null = null, sibuk = false;

function perbarui(baru: boolean, fokus: Element | null = null): void {
  const atas = tumpukan.at(-1)!.nama;
  for (const [nama, l] of layar) { const ada = nama === atas; l.el.hidden = !ada; }
  document.documentElement.dataset.layar = atas;
  latar?.beku(tumpukan.some((t) => DIAM.has(t.nama)));
  layar.get(atas)!.tampil?.(baru);
  if (fokus instanceof HTMLElement && fokus.isConnected) fokus.focus({ preventScroll: true });
}
const aksi: Aksi = {
  buka(nama) { if (!layar.has(nama)) return; tumpukan = [...tumpukan, { nama, asal: document.activeElement }]; perbarui(true); },
  kembali() { if (tumpukan.length < 2) return; const { asal } = tumpukan.at(-1)!; tumpukan = tumpukan.slice(0, -1); perbarui(false, asal); },
  ganti(nama) { if (!layar.has(nama)) return; tumpukan = [{ nama, asal: null }]; perbarui(true); },
  mulai(mode) {
    if (sibuk) return;
    sibuk = true; document.documentElement.dataset.mode = mode;
    const lanjut = () => { sibuk = false; aksi.ganti('hp'); };
    if (latar && halus()) latar.pintu().then(lanjut, lanjut); else lanjut();
  },
};

const isi = await Promise.all(Object.entries(BERKAS).map(async ([jalur, muat]) => [jalur.slice(2, -3) as NamaLayar, (await muat()).buat(aksi)] as const));
for (const [nama, l] of isi) { l.el.classList.add('m-layar', `m-${nama}`); l.el.hidden = true; layar.set(nama, l); wadah.append(l.el); }
const minta = new URLSearchParams(location.search).get('layar') as NamaLayar | null;
aksi.ganti(minta && layar.has(minta) ? minta : 'judul');
document.documentElement.dataset.siap = '';

/** Menu sudah bisa dipakai sebelum latar 3D selesai dimuat; sampai saat itu CSS memakai gambar diam. */
const pasang = Object.values(LATAR)[0];
if (pasang) pasang().then((m) => m.pasangLatar(kanvas)).then((l) => { latar = l; document.documentElement.dataset.latar = ''; latar.beku(tumpukan.some((t) => DIAM.has(t.nama))); }, (e: unknown) => console.error('Latar 3D gagal dimuat, memakai gambar diam', e));
