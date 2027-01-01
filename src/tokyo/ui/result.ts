import { reducedMotion } from '../game/setelan.ts';
import { h, icon, show } from './dom.ts';
import { karcisBelakang, karcisDepan, tombol } from './hasil/karcis.ts';
import { legenda, rincian, stempelBaru } from './hasil/rincian.ts';
import type { Actions, ResultView } from './model.ts';
import type { PatternOf } from './parts.ts';

export { MODE_NAME } from './hasil/karcis.ts';
export interface ResultScreen { readonly el: HTMLElement; update(v: ResultView): void; focus(): void }

const FLIP_MS = 170;

/** Panah atas/bawah berputar di tombol yang sedang bisa dipakai. */
function pindah(el: HTMLElement, arah: 1 | -1): void {
  const semua = [...el.querySelectorAll('button')].filter((b) => !b.closest('[inert]') && b.getClientRects().length > 0), kini = semua.indexOf(document.activeElement as HTMLButtonElement);
  semua[kini < 0 ? 0 : (kini + arah + semua.length) % semua.length]?.focus();
}

/** Karcis dicap, rincian menyusul. Keadaan akhir selalu gaya dasar; geraknya cuma CSS, jadi input tidak pernah menunggu. */
export function createResult(actions: Actions, patternOf: PatternOf, toast: (text: string) => void): ResultScreen {
  const panel = h('div', { class: 'kt-result-panel' }), lines = h('div', { class: 'kt-legend' });
  const toBoard = tombol('kt-tombol-utama', () => mundur?.(), 'Kembali ke hasil', h('kbd', {}, 'Esc'));
  const bar = h('div', { class: 'kt-map-bar kt-panel', role: 'group', 'aria-label': 'Kedua rute di peta kota' }, lines, toBoard);
  const el = h('section', { class: 'kt-result kt-skala', 'aria-labelledby': 'kt-result-title', tabindex: -1 }, panel, bar);
  let mundur: (() => void) | null = null; // menutup peta atau membalik karcis lagi
  let utama: HTMLButtonElement | null = null;

  const setMap = (on: boolean) => { show(panel, !on); show(bar, on); el.toggleAttribute('data-map', on); };
  function isi(v: ResultView): readonly Node[] {
    const depan = karcisDepan(v), belakang = karcisBelakang(v, toast, () => mundur?.());
    const flip = (on: boolean) => {
      el.dataset.sudah = ''; // capnya tidak dijatuhkan lagi
      show(depan, !on); show(belakang, on); pilihan.inert = on;
      panel.scrollTop = 0;
      if (!reducedMotion()) (on ? belakang : depan).animate([{ transform: 'scaleX(.05)' }, { transform: 'none' }], { duration: FLIP_MS, easing: 'ease-out' });
    };
    const peta = tombol('', () => { el.dataset.sudah = ''; setMap(true); mundur = () => { mundur = null; setMap(false); peta.focus(); }; toBoard.focus(); }, icon('atas'), 'Lihat di peta');
    const bagikan = tombol('', () => {
      flip(true);
      mundur = () => { mundur = null; flip(false); bagikan.focus(); };
      belakang.querySelector('button')!.focus();
    }, 'Bagikan');
    utama = tombol('kt-tombol-utama', v.won ? actions.next : actions.retry, v.won ? 'Tujuan baru' : 'Coba lagi', h('kbd', {}, 'Enter'));
    utama.setAttribute('aria-describedby', 'kt-result-title kt-result-selisih');
    const pilihan = h('div', { class: 'pilihan', role: 'group', 'aria-label': 'Sesudah ini' }, utama, v.won ? tombol('', actions.retry, 'Ulangi rute ini') : tombol('', actions.next, 'Tujuan baru'),
      peta, bagikan, tombol('', actions.title, 'Ke judul', h('kbd', {}, 'Esc')));
    // Ikut animasinya, bukan jam sendiri: cap yang dilewati atau tanpa gerak tidak pernah berbunyi.
    depan.addEventListener('animationstart', (e) => { if (e.animationName === 'kt-hasil-kena') actions.stampSound(); });
    return [h('h2', { id: 'kt-result-title' }, v.title), h('div', { class: 'kiri' }, depan, belakang, rincian(v, patternOf)), h('div', { class: 'kanan' }, stempelBaru(v), pilihan)];
  }

  // Di window: klik di kota memindahkan fokus ke kanvas, Escape harus tetap bekerja.
  addEventListener('keydown', (e) => {
    if (e.defaultPrevented || el.getClientRects().length === 0) return;
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if ((e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') && e.repeat) e.preventDefault(); // masih ditahan dari layar sebelumnya
    else if (e.key === 'Escape') { e.preventDefault(); (mundur ?? actions.title)(); }
    else if (step && !document.activeElement?.matches('.kt-result-board, .kt-result-panel')) { e.preventDefault(); pindah(el, step); } // kertas yang sedang digulir memakai panahnya sendiri
  });
  return {
    el,
    update(v) {
      mundur = null;
      delete el.dataset.sudah;
      el.dataset.nilai = v.verdict;
      panel.replaceChildren(...isi(v));
      lines.replaceChildren(...legenda(v));
      setMap(false);
      panel.scrollTop = 0;
    },
    focus: () => utama?.focus({ preventScroll: true }),
  };
}
