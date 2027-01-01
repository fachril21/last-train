import { h, setText } from '../../src/tokyo/ui/dom.ts';
import { codeProblem } from '../../src/tokyo/ui/title.ts';
import './judul.css';
import latarDiam from './latar-diam.webp';
import { type Aksi, type BuatLayar, type Mode, halus } from './kerangka.ts';

/** Layar pertama: papan nama dan papan jadwal lipat yang menggantung di peron. Tiap mode satu baris keberangkatan. */
const HURUF = 'ABDEHIKLMNOPRSTU', LANGKAH = 40, LAMA = 5; // paling lama LANGKAH * LAMA = 200 ms
const BENTUK_KODE = /^KT2\.[pht]\.[123](\.[0-9a-z]+){2}\.[0-9a-z_-]+\.[0-9a-z]+$/, PETUNJUK_KODE = 'Tempel kode dari teman';

export function masalahKode(isi: string): string | null {
  return codeProblem(isi) ?? (BENTUK_KODE.test(isi.trim()) ? null : 'Kodenya nggak dikenal. Harus diawali KT2.');
}

interface Nama { readonly el: HTMLElement; putar(): void }
/** Tulisan asli satu node untuk pembaca layar; kepingan hurufnya hanya gambar. */
function nama(teks: string, kanji = ''): Nama {
  const besar = [...teks.toUpperCase()], keping = besar.map((x) => h('i', x === ' ' ? { class: 'm-judul-sela' } : {}, x === ' ' ? null : x));
  const el = h('span', { class: 'm-judul-nama' }, h('span', { class: 'm-judul-teks' }, teks), h('span', { class: 'm-judul-keping', 'aria-hidden': 'true' }, ...keping, ...[...kanji].map((x) => h('i', { lang: 'ja', class: 'm-judul-kanji' }, x))));
  let jeda = 0;
  return {
    el,
    putar() {
      clearInterval(jeda);
      if (!halus()) return;
      let n = 0;
      const langkah = () => {
        keping.forEach((k, i) => { if (besar[i] !== ' ') setText(k, n >= 2 + (i / keping.length) * (LAMA - 2) ? besar[i]! : HURUF[Math.floor(Math.random() * HURUF.length)]!); });
        if (n++ >= LAMA) clearInterval(jeda);
      };
      langkah(); jeda = window.setInterval(langkah, LANGKAH);
    },
  };
}

function barisMode(aksi: Aksi, pergi: () => void, o: { mode: Mode; waktu: string; teks: string; ket: string; kanji?: string }): HTMLElement {
  const n = nama(o.teks, o.kanji), utama = o.mode === 'perjalanan';
  return h('button', { type: 'button', class: `m-judul-baris${utama ? ' m-judul-besar' : ''}`, focus: n.putar, click: () => { pergi(); aksi.mulai(o.mode); } },
    h('span', { class: 'm-judul-waktu' }, o.waktu), n.el, h('span', { class: 'm-judul-ket' }, o.ket), utama && h('span', { class: 'm-judul-enter', 'aria-hidden': 'true' }, 'Berangkat', h('kbd', {}, 'Enter')));
}
function barisKode(aksi: Aksi, pergi: () => void): { readonly el: HTMLElement; readonly isian: HTMLInputElement; bersih(): void } {
  const n = nama('Tantang teman'), pesan = h('span', { id: 'm-judul-pesan', class: 'm-judul-pesan', role: 'status' }, PETUNJUK_KODE);
  const isian = h('input', { id: 'm-judul-kode', type: 'text', maxlength: 1300, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', placeholder: 'KT2...', 'aria-describedby': 'm-judul-pesan', focus: n.putar });
  const kata = (masalah: string | null) => { setText(pesan, masalah ?? PETUNJUK_KODE); isian.setAttribute('aria-invalid', String(masalah !== null)); };
  const el = h('form', { class: 'm-judul-baris m-judul-tantang', novalidate: true },
    h('label', { for: 'm-judul-kode' }, h('span', { class: 'm-judul-waktu' }, 'Khusus'), n.el), h('span', { class: 'm-judul-kode' }, isian, h('button', { type: 'submit' }, 'Lawan')), pesan);
  isian.addEventListener('input', () => kata(null));
  el.addEventListener('submit', (e) => {
    e.preventDefault();
    const masalah = masalahKode(isian.value);
    kata(masalah);
    if (masalah) isian.focus(); else { pergi(); aksi.mulai('tantangan'); }
  });
  return { el, isian, bersih: () => { isian.value = ''; kata(null); } };
}

const papanNama = () => h('header', { class: 'm-judul-papan-nama' }, h('span', { class: 'm-judul-bulan', 'aria-hidden': 'true' }),
  h('h1', {}, 'Kereta Terakhir'), h('span', { class: 'm-judul-shuden', lang: 'ja', 'aria-hidden': 'true' }, '終電'),
  h('p', {}, h('span', {}, 'Ada janji di ujung kota.'), h('span', {}, 'HP lu cuma punya peta.')));

/** Panah berpindah di semua pilihan dan berputar; di kolom kode, kiri dan kanan tetap milik kursor. */
function pasangTombol(el: HTMLElement, pilihan: readonly HTMLElement[]): void {
  el.addEventListener('keydown', (e) => {
    const kini = document.activeElement, i = pilihan.findIndex((x) => x === kini || (x.id === 'm-judul-kode' && x.parentElement!.contains(kini))), diKode = kini instanceof HTMLInputElement, n = pilihan.length;
    const ke = e.key === 'ArrowDown' || (e.key === 'ArrowRight' && i === n - 2) ? (i + 1) % n : e.key === 'ArrowUp' || (e.key === 'ArrowLeft' && i === n - 1) ? (i < 0 ? n - 1 : (i - 1 + n) % n) : e.key === 'Escape' && diKode ? 0 : null;
    if (ke === null) return;
    e.preventDefault(); pilihan[ke]!.focus({ preventScroll: true });
  });
  for (const x of pilihan) x.addEventListener('pointerenter', () => { if (x instanceof HTMLButtonElement && !(document.activeElement instanceof HTMLInputElement)) x.focus({ preventScroll: true }); });
}

export const buat: BuatLayar = (aksi) => {
  document.documentElement.style.setProperty('--latar-diam', `url(${latarDiam})`); // url() relatif di CSS salah alamat di server dev karena base './'
  const pergi = () => { if (halus()) el.classList.add('m-judul-pergi'); }, hari = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long' }).format(new Date());
  const utama = barisMode(aksi, pergi, { mode: 'perjalanan', waktu: 'Sekarang', teks: 'Perjalanan', ket: 'Tujuan baru, sekitar 3-5 menit' }), kode = barisKode(aksi, pergi);
  const harian = barisMode(aksi, pergi, { mode: 'harian', waktu: 'Hari ini', teks: 'Rute Harian', ket: `${hari}, sama buat semua orang` });
  const terakhir = barisMode(aksi, pergi, { mode: 'terakhir', waktu: 'Malam', teks: 'Kereta Terakhir', kanji: '終電', ket: 'Sampai sebelum kereta habis' });
  const stempel = h('button', { type: 'button', class: 'm-judul-plat', click: () => aksi.buka('stempel') }, 'Buku stempel', h('small', {}, '37 dari 260')), atur = h('button', { type: 'button', class: 'm-judul-plat', click: () => aksi.buka('pengaturan') }, 'Pengaturan');
  const el: HTMLElement = h('section', { 'aria-label': 'Layar judul' }, h('div', { class: 'm-judul-gantungan' }, papanNama(),
    h('div', { class: 'm-judul-jadwal' }, h('nav', { class: 'm-judul-papan', 'aria-label': 'Pilih mode' },
      h('p', { class: 'm-judul-kepala', 'aria-hidden': 'true' }, h('span', {}, 'Berangkat'), h('span', {}, 'Tujuan'), h('span', {}, 'Keterangan')), utama, harian, terakhir, kode.el),
    h('div', { class: 'm-judul-bawah' }, stempel, atur))));
  pasangTombol(el, [utama, harian, terakhir, kode.isian, stempel, atur]);
  const tempat: Readonly<Record<string, HTMLElement>> = { harian, terakhir, tantangan: kode.isian }; // pulang dari peta: fokus di mode yang tadi dipilih
  return { el, tampil(baru) { el.classList.remove('m-judul-pergi'); if (baru) { kode.bersih(); (tempat[document.documentElement.dataset.mode ?? ''] ?? utama).focus({ preventScroll: true }); } } };
};
