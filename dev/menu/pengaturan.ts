import './pengaturan.css';
import { h, setText } from '../../src/tokyo/ui/dom.ts';
import type { BuatLayar } from './kerangka.ts';

const KUNCI = 'contoh-menu/pengaturan';
const SUARA = [['utama', 'Utama'], ['suasana', 'Suasana'], ['efek', 'Efek'], ['pengumuman', 'Pengumuman']] as const;
const GAMBAR = [['otomatis', 'Otomatis', 'Ikut kemampuan perangkat lu'], ['tajam', 'Tajam', 'Butuh kartu grafis'], ['ringan', 'Ringan', 'Lebih lancar, baterai awet']] as const;
type Suara = (typeof SUARA)[number][0];
type Gambar = (typeof GAMBAR)[number][0];
type Setelan = Readonly<Record<Suara, number>> & { readonly gambar: Gambar; readonly kurangiGerak: boolean };

/** Isi yang rusak diganti nilai bawaan satu per satu, supaya setelan lain tidak ikut hilang. */
export function bacaSetelan(mentah: string | null, perangkatKurangiGerak: boolean): Setelan {
  let isi: Record<string, unknown> = {};
  try { const j: unknown = JSON.parse(mentah ?? '{}'); if (j && typeof j === 'object') isi = j as Record<string, unknown>; } catch { /* rusak: pakai bawaan */ }
  const angka = (nama: Suara, bawaan: number) => { const v = isi[nama]; return typeof v === 'number' && Number.isFinite(v) ? Math.min(100, Math.max(0, Math.round(v / 10) * 10)) : bawaan; };
  return {
    utama: angka('utama', 80), suasana: angka('suasana', 70), efek: angka('efek', 80), pengumuman: angka('pengumuman', 100),
    gambar: GAMBAR.find(([id]) => id === isi.gambar)?.[0] ?? 'otomatis',
    kurangiGerak: typeof isi.kurangiGerak === 'boolean' ? isi.kurangiGerak : perangkatKurangiGerak,
  };
}
function muat(): Setelan {
  let mentah: string | null = null;
  try { mentah = localStorage.getItem(KUNCI); } catch { /* penyimpanan diblokir */ }
  return bacaSetelan(mentah, matchMedia('(prefers-reduced-motion: reduce)').matches);
}
function terapkan(s: Setelan): void {
  document.documentElement.toggleAttribute('data-kurangi-gerak', s.kurangiGerak);
  document.documentElement.dataset.gambar = s.gambar;
}
function simpan(s: Setelan): boolean {
  try { localStorage.setItem(KUNCI, JSON.stringify(s)); return true; } catch { return false; }
}

/** Panah atas/bawah berputar di antara pilihan yang tampak. Fokus yang hilang (klik di tempat kosong) kembali ke yang pertama. */
export function pindah(el: HTMLElement, e: KeyboardEvent): void {
  const arah = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
  if (!arah) return;
  e.preventDefault();
  const semua = [...el.querySelectorAll<HTMLElement>('button, input:not([type=radio]), input:checked, a')].filter((n) => n.getClientRects().length > 0);
  const kini = semua.indexOf(document.activeElement as HTMLElement);
  semua[kini < 0 ? 0 : (kini + arah + semua.length) % semua.length]?.focus();
}

const TOMBOL: readonly (readonly [readonly string[], string, string?])[] = [
  [['W', 'A', 'S', 'D'], 'Jalan', 'atau tombol panah'], [['Shift'], 'Lari', 'tahan sambil jalan'], [['Seret'], 'Putar kamera', 'tahan tombol kiri mouse'],
  [['E'], 'Tombol utama', 'masuk gerbang, naik, turun, tanya'], [['T'], 'Tunggu kereta', 'di kereta: percepat'], [['M'], 'Buka atau tutup HP'],
  [['V'], 'Lihat dari atas'], [['N'], 'Lompat ke stasiun berikutnya', 'di dalam kereta'], [['Spasi'], 'Ketuk irama melodi', 'saat menunggu kereta'], [['Esc'], 'Jeda, atau tutup HP'],
];
const kontrol = () => h('section', { class: 'm-pengaturan-kontrol', 'aria-labelledby': 'mp-kontrol' }, h('h2', { id: 'mp-kontrol' }, 'Kontrol'),
  h('dl', {}, ...TOMBOL.map(([kunci, guna, catatan]) => h('div', {}, h('dt', {}, ...kunci.map((k) => h('kbd', {}, k))), h('dd', {}, h('b', {}, guna), catatan && h('small', {}, catatan))))));

const tautan = (href: string, teks: string, lang?: string) => h('a', { href, target: '_blank', rel: 'noopener', lang }, teks);
const kredit = () => h('footer', {}, h('p', {}, 'Suara: Kokoro-82M oleh hexgrad (Apache 2.0). Suara jf_tebukuro memakai data ', tautan('https://github.com/koniwa/koniwa/blob/master/source/tnc/tnc__tebukurowokaini.txt', 'Koniwa'),
  ' (CC BY). Jumlah penumpang: ', h('span', { lang: 'ja' }, '国土交通省 '), tautan('https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-S12-2024.html', '国土数値情報', 'ja'), ' 2024 (CC BY 4.0), diolah.'));

type Ubah = (baru: Partial<Setelan>) => void;
function suara(awal: Setelan, ubah: Ubah): HTMLElement {
  const baris = SUARA.map(([id, nama]) => {
    const input = h('input', { id: `mp-${id}`, type: 'range', min: 0, max: 100, step: 10, value: awal[id] }), nilai = h('output', { for: `mp-${id}` });
    const tulis = () => { const teks = input.value === '0' ? 'Mati' : input.value; input.style.setProperty('--isi', input.value); input.setAttribute('aria-valuetext', teks); setText(nilai, teks); };
    input.addEventListener('input', () => { tulis(); ubah({ [id]: input.valueAsNumber }); });
    tulis();
    return h('div', { class: 'm-pengaturan-tuas' }, h('label', { for: `mp-${id}` }, nama), input, nilai);
  });
  return h('section', { class: 'm-pengaturan-suara', 'aria-labelledby': 'mp-suara' }, h('h2', { id: 'mp-suara' }, 'Suara'), ...baris);
}
function gambar(awal: Setelan, ubah: Ubah): HTMLElement {
  const pilihan = GAMBAR.map(([id, nama, catatan]) => h('label', {}, h('input', { type: 'radio', name: 'mp-gambar', value: id, checked: awal.gambar === id, change: () => ubah({ gambar: id }) }), h('b', {}, nama), h('small', {}, catatan)));
  const gerak = h('input', { type: 'checkbox', role: 'switch', checked: awal.kurangiGerak, change: () => ubah({ kurangiGerak: gerak.checked }) });
  return h('section', { class: 'm-pengaturan-gambar', 'aria-labelledby': 'mp-gambar' }, h('h2', { id: 'mp-gambar' }, 'Gambar'),
    h('div', { class: 'm-pengaturan-sakelar', role: 'radiogroup', 'aria-labelledby': 'mp-gambar' }, ...pilihan),
    h('label', { class: 'm-pengaturan-gerak' }, gerak, h('i', { 'aria-hidden': 'true' }), h('span', {}, h('b', {}, 'Kurangi gerak'), h('small', {}, 'Kamera diam, layar berganti tanpa animasi'))));
}

export const buat: BuatLayar = (aksi) => {
  let setelan = muat();
  terapkan(setelan);
  const status = h('p', { role: 'status' }, 'Langsung berlaku dan tersimpan');
  const ubah: Ubah = (baru) => {
    setelan = { ...setelan, ...baru };
    terapkan(setelan);
    setText(status, simpan(setelan) ? 'Langsung berlaku dan tersimpan' : 'Berlaku, tapi browser lu menolak menyimpan');
  };
  const el = h('section', { 'aria-labelledby': 'mp-judul' }, h('div', { class: 'm-pengaturan-panel' },
    h('header', {}, h('h1', { id: 'mp-judul' }, 'Pengaturan'), status, h('button', { type: 'button', class: 'm-tombol', click: () => aksi.kembali() }, 'Kembali', h('kbd', {}, 'Esc'))),
    suara(setelan, ubah), gambar(setelan, ubah), kontrol(), kredit()));
  addEventListener('keydown', (e) => {
    if (el.hidden || e.defaultPrevented) return;
    if (e.key === 'Escape') { e.preventDefault(); aksi.kembali(); }
    else if (e.key === 'Enter' && document.activeElement instanceof HTMLInputElement && document.activeElement.type === 'checkbox') { e.preventDefault(); document.activeElement.click(); } // Enter memilih di semua layar
    else pindah(el, e);
  });
  return { el, tampil(baru) { if (baru) el.querySelector('input')!.focus({ preventScroll: true }); } };
};
