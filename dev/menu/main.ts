import { h } from '../../src/tokyo/ui/dom.ts';
import type { BuatLayar } from './kerangka.ts';

/** Pengganti permainan: hanya untuk mencoba jeda dan keempat keadaan hasil. */
export const buat: BuatLayar = (aksi) => {
  const hasil = (nilai: string, teks: string) => h('button', { type: 'button', class: 'm-tombol', click: () => { document.documentElement.dataset.nilai = nilai; aksi.buka('hasil'); } }, teks);
  const jeda = h('button', { type: 'button', class: 'm-tombol m-tombol-utama', click: () => aksi.buka('jeda') }, h('kbd', {}, 'Esc'), 'Jeda');
  const el = h('section', { 'aria-label': 'Sedang main (contoh)' }, h('div', { style: 'position:absolute;left:24px;right:24px;bottom:28px;display:flex;flex-wrap:wrap;gap:16px;align-items:center' },
    jeda, h('b', { style: 'padding:6px 12px;border-radius:8px;background:var(--tinta);color:var(--kertas)' }, 'Ini tempat permainannya. Coba hasil:'), hasil('tepat', 'Tepat waktu'), hasil('mepet', 'Mepet'), hasil('telat', 'Telat'), hasil('kehabisan', 'Kehabisan kereta')));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !el.hidden && !e.defaultPrevented) { e.preventDefault(); aksi.buka('jeda'); } });
  return { el, tampil: (baru) => { if (baru) jeda.focus({ preventScroll: true }); } };
};
