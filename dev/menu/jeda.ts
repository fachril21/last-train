import './jeda.css';
import { h, icon, s, show } from '../../src/tokyo/ui/dom.ts';
import { CONTOH, type BuatLayar, halus } from './kerangka.ts';
import { pindah } from './pengaturan.ts';

const SEKARANG = '09:24'; // jam contoh saat dijeda; di game datang dari perjalanan
const menit = (jam: string) => { const [j, m] = jam.split(':').map(Number); return j! * 60 + m!; };
const nama = (st: { readonly nama: string; readonly kanji: string }) => [h('b', {}, st.nama), h('span', { lang: 'ja' }, st.kanji)];

function badan(): HTMLElement {
  const { dari, ke, mulai, janji, nomor, tanggal } = CONTOH;
  return h('div', { class: 'm-karcis-badan' },
    h('p', { class: 'm-jeda-kepala' }, h('b', {}, 'Karcis perjalanan'), h('span', {}, `${tanggal}  No. ${nomor}`)),
    h('p', { class: 'm-jeda-dari' }, 'Dari ', ...nama(dari), h('span', {}, `berangkat ${mulai}`)),
    h('p', { class: 'm-jeda-ke' }, s('svg', { viewBox: '0 0 24 24', 'aria-label': 'ke', role: 'img' }, s('path', { d: 'M4 3l16 9-16 9z' })), ...nama(ke)),
    h('dl', {}, h('div', {}, h('dt', {}, 'Janji'), h('dd', {}, janji)), h('div', {}, h('dt', {}, 'Sisa'), h('dd', {}, String(menit(janji) - menit(SEKARANG)), h('small', {}, ' menit'))),
      h('div', { class: 'm-jeda-henti' }, h('dt', {}, `Jam berhenti di ${SEKARANG}`), h('dd', {}, 'Peta tertutup sampai lu lanjut'))));
}

export const buat: BuatLayar = (aksi) => {
  const tombol = (teks: string, kelas: string, click: () => void, ...isi: Node[]) => h('button', { type: 'button', class: `m-tombol ${kelas}`, click }, teks, ...isi);
  const lanjut = tombol('Lanjut', 'm-tombol-utama', () => aksi.kembali(), h('kbd', {}, 'Esc'));
  const akhiri = tombol('Akhiri perjalanan', 'm-tombol-awas', () => tanya(true));
  const batal = tombol('Batal', 'm-tombol-utama', () => tanya(false), h('kbd', {}, 'Esc'));
  const pilihan = h('div', { role: 'group', 'aria-labelledby': 'mj-judul' }, h('h1', { id: 'mj-judul' }, 'Jeda'), lanjut, tombol('Pengaturan', '', () => aksi.buka('pengaturan')), akhiri);
  // Batal menempati bekas tombol Akhiri, supaya klik ganda tidak mengakhiri perjalanan.
  const yakin = h('div', { role: 'alertdialog', 'aria-labelledby': 'mj-yakin', 'aria-describedby': 'mj-akibat', hidden: true }, h('h2', { id: 'mj-yakin' }, 'Akhiri perjalanan?'),
    h('p', { id: 'mj-akibat' }, 'Karcis ini hangus. Lu tidak bisa lanjut dari sini lagi.'), tombol('Ya, akhiri', 'm-tombol-awas', () => aksi.ganti('judul'), icon('tutup')), batal);
  const karcis = h('div', { class: 'm-karcis' }, badan(), h('div', { class: 'm-karcis-potong' }, pilihan, yakin));
  const el = h('section', { 'aria-label': 'Jeda' }, karcis, h('div', { class: 'm-jeda-celah', 'aria-hidden': 'true' }));

  function atur(ya: boolean): void { show(yakin, ya); show(pilihan, !ya); karcis.toggleAttribute('data-sobek', ya); }
  function tanya(ya: boolean): void { atur(ya); (ya ? batal : akhiri).focus(); }
  addEventListener('keydown', (e) => {
    if (el.hidden || e.defaultPrevented) return;
    if (e.key !== 'Escape') { pindah(el, e); return; }
    e.preventDefault();
    if (yakin.hidden) aksi.kembali(); else tanya(false);
  });
  return {
    el,
    tampil(baru) {
      if (!baru) return;
      atur(false);
      lanjut.focus({ preventScroll: true });
      // Seperti di gerbang: terlempar keluar dari celah, lalu tertahan sebentar di ujungnya.
      if (halus()) karcis.animate([{ transform: 'translateX(-101%)', easing: 'cubic-bezier(.2,.7,.3,1)' }, { transform: 'translateX(10px)', offset: 0.75, easing: 'ease-out' }, { transform: 'none' }], 340);
    },
  };
};
