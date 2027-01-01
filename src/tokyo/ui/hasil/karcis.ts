import { clock, h } from '../dom.ts';
import type { Mode, ResultView } from '../model.ts';
import { capNilai } from './cap-nilai.ts';
import { selisih } from './hitung.ts';

export const MODE_NAME: Readonly<Record<Mode, string>> = { perjalanan: 'Perjalanan', harian: 'Rute Harian', terakhir: 'Kereta Terakhir', tantangan: 'Tantangan teman' };
const TANGGAL = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' });

export const tombol = (kelas: string, klik: () => void, ...isi: readonly (Node | string)[]): HTMLButtonElement => h('button', { type: 'button', class: `kt-tombol ${kelas}`, click: () => klik() }, ...isi);

export function karcisDepan(v: ResultView): HTMLElement {
  const tempat = (t: { readonly name: string; readonly kanji: string }, panah?: Node) => h('span', { class: 'tempat' }, panah, h('b', { lang: 'ja' }, t.kanji), t.name), tanggal = TANGGAL.format(new Date());
  return h('div', { class: 'depan' },
    h('div', { class: 'kt-karcis' },
      h('div', { class: 'kt-karcis-badan' },
        h('p', { class: 'kepala' }, h('b', {}, MODE_NAME[v.trip.mode]), h('span', {}, tanggal)),
        h('p', { class: 'jam' }, h('small', {}, v.lost ? 'Berhenti' : 'Tiba'), h('time', {}, clock(v.arrive))),
        h('p', { class: 'selisih', id: 'kt-result-selisih' }, h('span', {}, selisih(v)), v.friend && h('span', { class: 'teman' }, `Temanmu ${v.friend}`)),
        h('p', { class: 'arah' }, tempat(v.trip.from), tempat(v.trip.to, h('i', { role: 'img', 'aria-label': 'ke' })))),
      h('div', { class: 'kt-karcis-potong' })),
    capNilai(v.verdict, tanggal));
}

/** Salin dengan cadangan: kalau clipboard ditolak, teksnya dipilih supaya bisa disalin sendiri. */
async function salin(node: HTMLElement, toast: (text: string) => void, selesai: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(node.textContent ?? '');
    toast(selesai);
  } catch {
    getSelection()?.selectAllChildren(node);
    toast('Belum bisa menyalin otomatis. Teksnya sudah dipilih, tinggal disalin.');
  }
}

export function karcisBelakang(v: ResultView, toast: (text: string) => void, balik: () => void): HTMLElement {
  const pesan = h('p', { class: 'kt-share' }, v.shareText), kode = v.challengeCode ? h('code', {}, v.challengeCode) : null;
  return h('div', { class: 'belakang', role: 'group', 'aria-label': 'Bagikan hasil', hidden: true }, h('div', { class: 'kt-karcis' },
    h('div', { class: 'kt-karcis-badan' }, h('h3', {}, 'Kasih karcis ini ke teman'), pesan, kode && h('p', { class: 'kode' }, 'Kode tantangan, rutenya sama persis:', kode)),
    h('div', { class: 'kt-karcis-potong' }, tombol('', () => void salin(pesan, toast, 'Hasil disalin'), 'Salin hasil'), kode && tombol('', () => void salin(kode, toast, 'Kode disalin'), 'Salin kode'), tombol('', balik, 'Balik karcis', h('kbd', {}, 'Esc')))));
}
