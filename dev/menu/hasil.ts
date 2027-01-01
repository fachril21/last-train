import './hasil.css';
import { h, icon, s, setText } from '../../src/tokyo/ui/dom.ts';
import { inkOn } from '../../src/tokyo/ui/parts.ts';
import { LINES, STATIONS } from '../../src/tokyo/data/tokyo.ts';
import { gambarCap } from '../../src/tokyo/ui/cap.ts';
import { type BuatLayar, CONTOH, type Nilai } from './kerangka.ts';

/** Ruas rute contoh, dalam menit sejak berangkat. */
interface Ruas { readonly jalur: string; readonly naik: number; readonly turun: number; readonly dari: string; readonly ke: string }
interface Hasil {
  readonly mode: string; readonly mulai: string; readonly janji: string; readonly jam: string; readonly label: string; readonly selisih: string; readonly judul: string;
  readonly cap: readonly [kanji: string, teks: string]; readonly rute: readonly Ruas[]; readonly akhir: number; readonly tiba: string;
  readonly hilang: readonly (readonly [menit: number, teks: string])[]; readonly stempel: readonly string[];
  readonly bagikan: string; readonly kode: string | null;
}

const menit = (jam: string): number => Number(jam.slice(0, 2)) * 60 + Number(jam.slice(3));
const jamKe = (m: number): string => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const ruas = (jalur: string, naik: number, turun: number, dari: string, ke: string): Ruas => ({ jalur, naik, turun, dari, ke });

const LAMA = menit(CONTOH.janji) - menit(CONTOH.mulai);
const CINCIN = ruas('cincin', 4, 25, 'Shimbashi', 'Shinjuku'), AWAL = [ruas('lentera', 3, 11, 'Shimbashi', 'Omotesando'), ruas('cemara', 14, 19, 'Omotesando', 'Yoyogi-Uehara')];
const TERCEPAT: readonly Ruas[] = [...AWAL, ruas('senja', 21, 26, 'Yoyogi-Uehara', 'Gotokuji')], TERCEPAT_AKHIR = 28;
const MEMUTAR = [11, 'Naik Jalur Cincin (O), padahal Jalur Lentera (J) lebih cepat'] as const;
const pagi = { mode: 'Perjalanan', mulai: CONTOH.mulai, janji: CONTOH.janji, label: 'Tiba' };
const lama = (jam: string): number => menit(jam) - menit(CONTOH.mulai);
const beda = (jam: string): number => Math.abs(menit(CONTOH.janji) - menit(jam));
const { tepat, mepet, telat } = CONTOH.tiba;

const HASIL: Readonly<Record<Nilai, Hasil>> = {
  tepat: {
    ...pagi, jam: tepat, selisih: `${beda(tepat)} menit sebelum janji`, judul: 'Sampai! Masih sempat ngopi.', cap: ['定刻', 'Tepat waktu'], rute: [...AWAL, ruas('senja', 24, 29, 'Yoyogi-Uehara', 'Gotokuji')], akhir: lama(tepat), tiba: `tiba ${tepat}`,
    hilang: [[3, 'Nunggu kereta di Yoyogi-Uehara']], stempel: [CONTOH.ke.nama, 'Yoyogi-Uehara'], bagikan: `${lama(tepat)} menit, tepat waktu`, kode: 'KT2.p.3.bg.pa0.2-0_5w-ic_1h-dc_1m-go.1fo',
  },
  mepet: {
    ...pagi, jam: mepet, selisih: `${beda(mepet)} menit sebelum janji`, judul: 'Nyaris! Untung lari.', cap: ['間一髪', 'Mepet'], rute: [CINCIN, ruas('senja', 29, 40, 'Shinjuku', 'Gotokuji')], akhir: lama(mepet), tiba: `tiba ${mepet}`,
    hilang: [MEMUTAR, [3, 'Nunggu kereta di Shinjuku']], stempel: [CONTOH.ke.nama, 'Shinjuku'], bagikan: `${lama(mepet)} menit, mepet`, kode: 'KT2.p.3.bg.pa0.2-0_e-15o_1m-p0.1y0',
  },
  telat: {
    ...pagi, jam: telat, selisih: `${beda(telat)} menit lewat dari janji`, judul: 'Sampai, tapi udah ditungguin.', cap: ['遅刻', 'Telat'], rute: [CINCIN, ruas('senja', 28, 37, 'Shinjuku', 'Kyodo'), ruas('senja', 46, 49, 'Kyodo', 'Gotokuji')], akhir: lama(telat), tiba: `tiba ${telat}`,
    hilang: [[13, 'Kelewatan Gotokuji, baru turun di Kyodo'], MEMUTAR], stempel: [CONTOH.ke.nama, 'Kyodo'], bagikan: `${lama(telat)} menit, telat ${beda(telat)} menit`, kode: 'KT2.p.3.bg.pa0.2-0_e-15o_1n-k0_1m-k0.2eo',
  },
  // Kereta habis hanya masuk akal malam hari: rute dan lama yang sama, jamnya digeser.
  kehabisan: {
    mode: 'Kereta Terakhir', mulai: CONTOH.malam.mulai, janji: CONTOH.malam.janji, jam: '00:07', label: 'Kereta terakhir lewat', selisih: 'Lu sampai peron 2 menit kemudian', judul: 'Keretanya habis. Malam ini nginep di luar.', cap: ['終電', 'Kehabisan'],
    rute: [ruas('cincin', 9, 30, 'Shimbashi', 'Shinjuku')], akhir: 31, tiba: 'berhenti di Shinjuku', hilang: [MEMUTAR, [5, 'Nunggu kereta di Shimbashi']], stempel: ['Shinjuku'], bagikan: 'Ketinggalan kereta terakhir', kode: null,
  },
};

function nilaiSekarang(): Nilai {
  const minta = document.documentElement.dataset.nilai ?? new URLSearchParams(location.search).get('nilai') ?? '';
  return Object.hasOwn(HASIL, minta) ? minta as Nilai : 'tepat';
}

/** Kelopak di sekeliling cap tepat waktu. */
function bunga(jumlah: number, r: number): string {
  const titik = Array.from({ length: jumlah }, (_, i) => { const a = (i / jumlah) * Math.PI * 2; return `${(120 + Math.cos(a) * r).toFixed(1)} ${(120 + Math.sin(a) * r).toFixed(1)}`; });
  const k = (r * Math.sin(Math.PI / jumlah) * 1.12).toFixed(1);
  return `M${titik[0]}${[...titik.slice(1), titik[0]].map((t) => `A${k} ${k} 0 0 1 ${t}`).join('')}z`;
}
/** Bentuk cap beda di tiap keadaan, supaya tetap terbaca tanpa warna. */
const BINGKAI: Readonly<Record<Nilai, () => readonly SVGElement[]>> = {
  tepat: () => [s('path', { class: 'isi', d: bunga(14, 104) }), s('circle', { class: 'garis-balik', cx: 120, cy: 120, r: 92 })],
  mepet: () => [s('circle', { class: 'garis tebal', cx: 120, cy: 120, r: 108 }), s('circle', { class: 'garis', cx: 120, cy: 120, r: 95 })],
  telat: () => [s('rect', { class: 'garis tebal', x: 10, y: 42, width: 220, height: 156, rx: 10 }), s('rect', { class: 'garis', x: 22, y: 54, width: 196, height: 132, rx: 4 })],
  kehabisan: () => [s('path', { class: 'garis tebal', d: 'M76 14h88l62 62v88l-62 62H76l-62-62V76z' }), s('path', { class: 'isi', d: 'M4 82h232v76H4z' })],
};
/** Tinta tidak rata: tepinya bergerigi halus dan ada bintik yang tidak kena. */
const tinta = () => s('filter', { id: 'm-hasil-tinta', x: '-5%', y: '-5%', width: '110%', height: '110%' },
  s('feTurbulence', { type: 'fractalNoise', baseFrequency: '.12', numOctaves: 3, seed: 4, result: 'bintik' }),
  s('feDisplacementMap', { in: 'SourceGraphic', in2: 'bintik', scale: 3, result: 'tepi' }),
  s('feColorMatrix', { in: 'bintik', values: '0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 -9 0 0 6.9', result: 'lubang' }),
  s('feComposite', { in: 'tepi', in2: 'lubang', operator: 'in' }));

function cap(nilai: Nilai, { cap: [kanji, teks] }: Hasil): SVGSVGElement {
  return s('svg', { class: 'cap', viewBox: '0 0 240 240', role: 'img', 'aria-label': `Dicap: ${teks}` }, tinta(),
    s('g', { filter: 'url(#m-hasil-tinta)' }, ...BINGKAI[nilai](),
      s('text', { class: 'tanggal', x: 120, y: 74 }, CONTOH.tanggal.toUpperCase()),
      s('text', { class: 'kanji', lang: 'ja', x: 120, y: 143, '--ukuran': kanji.length > 2 ? '56px' : '72px' }, kanji),
      s('text', { class: 'teks', x: 120, y: 178 }, teks.toUpperCase())));
}
/** Gagang cap: jatuh, menekan karcis, lalu terangkat. */
const gagang = () => s('svg', { class: 'gagang', viewBox: '0 0 240 300', 'aria-hidden': 'true' },
  s('path', { class: 'kayu', d: 'M88 44c0-52 64-52 64 0 0 26-14 40-14 70v72h-36v-72c0-30-14-44-14-70z' }), s('path', { class: 'kayu-teduh', d: 'M128 7c32 8 30 50 16 74-6 12-6 22-6 33v72h-14v-72c0-34 18-60 4-107z' }),
  s('path', { class: 'badan', d: 'M34 196q0-14 14-14h144q14 0 14 14v52H34z' }), s('path', { class: 'badan-teduh', d: 'M168 182h24q14 0 14 14v52h-38z' }),
  s('path', { class: 'karet', d: 'M20 246h200v26q0 14-14 14H34q-14 0-14-14z' }));

function garisWaktu(v: Hasil): HTMLElement {
  const ujung = Math.max(LAMA, v.akhir), di = (m: number) => `${((m / ujung) * 100).toFixed(2)}%`;
  const baris = (nama: string, ket: string, rute: readonly Ruas[], akhir: number, kelas: string) => h('div', { class: `rute ${kelas}` },
    h('p', {}, h('b', {}, nama), h('span', {}, ket)),
    h('div', { class: 'rel', role: 'img', 'aria-label': rute.map((r) => `${LINES.find((l) => l.id === r.jalur)!.name} dari ${r.dari} ke ${r.ke}`).join(', lalu ') },
      h('i', { class: 'jalan', '--ke': di(akhir) }),
      ...rute.map((r) => { const l = LINES.find((x) => x.id === r.jalur)!; return h('span', { class: 'gerbong', title: `${l.name}, ${r.dari} ke ${r.ke}`, '--warna': l.color, '--huruf-warna': inkOn(l.color), '--dari': di(r.naik), '--ke': di(r.turun) }, h('b', {}, l.letter)); }),
      h('i', { class: 'ujung', '--ke': di(akhir) })));
  const tercepat = jamKe(menit(v.mulai) + TERCEPAT_AKHIR);
  return h('div', { class: 'waktu', '--janji': di(LAMA) },
    baris('Rute lu', v.tiba, v.rute, v.akhir, 'rute-lu'), baris('Paling cepat', `tiba ${tercepat}`, TERCEPAT, TERCEPAT_AKHIR, 'rute-cepat'),
    h('p', { class: 'sumbu' }, h('span', {}, `Berangkat ${v.mulai}`), h('span', { class: 'janji' }, `Janji ${v.janji}`)));
}

function rincian(v: Hasil): HTMLElement {
  const total = v.hilang.reduce((n, [m]) => n + m, 0);
  return h('section', { class: 'rincian', 'aria-label': 'Rincian perjalanan' }, h('div', { class: 'kertas' }, garisWaktu(v),
    h('div', { class: 'hilang' }, h('h3', {}, h('b', {}, String(total)), ' menit hilang'), h('ul', {}, ...v.hilang.map(([m, teks]) => h('li', {}, h('b', {}, `${m} mnt`), h('span', {}, teks)))))));
}

function karcisDepan(nilai: Nilai, v: Hasil): HTMLElement {
  const tempat = (t: { nama: string; kanji: string }) => h('span', { class: 'tempat' }, h('b', { lang: 'ja' }, t.kanji), t.nama);
  return h('div', { class: 'depan' },
    h('div', { class: 'm-karcis' },
      h('div', { class: 'm-karcis-badan' },
        h('p', { class: 'kepala' }, h('b', {}, v.mode), h('span', {}, CONTOH.tanggal), h('span', {}, `No. ${CONTOH.nomor}`)),
        h('p', { class: 'jam' }, h('small', {}, v.label), h('time', {}, v.jam)),
        h('p', { class: 'selisih', id: 'm-hasil-selisih' }, v.selisih),
        h('p', { class: 'arah' }, tempat(CONTOH.dari), h('i', { 'aria-label': 'ke' }), tempat(CONTOH.ke))),
      h('div', { class: 'm-karcis-potong' })),
    h('div', { class: 'tempat-cap' }, h('i', { class: 'gelombang' }), cap(nilai, v), ...(nilai === 'tepat' ? Array.from({ length: 22 }, (_, i) => h('i', { class: 'guntingan', '--i': i, '--jauh': `${170 + ((i * 53) % 130)}px`, '--besar': `${10 + ((i * 7) % 9)}px` })) : []), gagang()));
}

const tombol = (kelas: string, klik: () => void, ...isi: (Node | string)[]) => h('button', { type: 'button', class: `m-tombol ${kelas}`, click: klik }, ...isi);

/** Salin dengan cadangan: kalau clipboard ditolak, teksnya dipilih supaya bisa disalin sendiri. */
async function salin(node: HTMLElement, kabar: HTMLElement, selesai: string): Promise<void> {
  try { await navigator.clipboard.writeText(node.textContent ?? ''); setText(kabar, selesai); }
  catch { getSelection()?.selectAllChildren(node); setText(kabar, 'Belum bisa menyalin otomatis. Teksnya sudah dipilih, tekan Ctrl+C.'); }
}
function karcisBelakang(v: Hasil, kabar: HTMLElement, balik: () => void): HTMLElement {
  const isi = h('p', { class: 'pesan' }, `Kereta Terakhir, mode ${v.mode}\n${CONTOH.dari.nama} → ${CONTOH.ke.nama}\n${v.bagikan}`), kode = v.kode ? h('code', {}, v.kode) : null;
  return h('div', { class: 'belakang', role: 'group', 'aria-label': 'Bagikan hasil', hidden: true }, h('div', { class: 'm-karcis' },
    h('div', { class: 'm-karcis-badan' }, h('h3', {}, 'Kasih karcis ini ke teman'), isi, kode && h('p', { class: 'kode' }, 'Kode tantangan, rutenya sama persis:', kode)),
    h('div', { class: 'm-karcis-potong' }, tombol('', () => void salin(isi, kabar, 'Hasil disalin.'), 'Salin hasil'), kode && tombol('', () => void salin(kode, kabar, 'Kode disalin.'), 'Salin kode'), tombol('', balik, 'Balik karcis', h('kbd', {}, 'Esc')))));
}

/** Panah atas/bawah berputar di tombol yang sedang bisa dipakai. */
function pindah(el: HTMLElement, arah: 1 | -1): void {
  const semua = [...el.querySelectorAll('button')].filter((b) => !b.closest('[inert]') && b.getClientRects().length > 0), kini = semua.indexOf(document.activeElement as HTMLButtonElement);
  semua[kini < 0 ? 0 : (kini + arah + semua.length) % semua.length]?.focus({ preventScroll: true });
}

export const buat: BuatLayar = (aksi) => {
  const el = h('section', { 'aria-labelledby': 'm-hasil-judul' });
  let balik: (() => void) | null = null; // terisi selama karcis menunjukkan belakangnya
  const isi = (): HTMLElement => {
    const nilai = nilaiSekarang(), v = HASIL[nilai], menang = nilai === 'tepat' || nilai === 'mepet', lagi = () => { document.documentElement.dataset.mode = nilai === 'kehabisan' ? 'terakhir' : 'perjalanan'; aksi.ganti('hp'); };
    const kabar = h('p', { class: 'kabar', role: 'status' }), depan = karcisDepan(nilai, v), belakang = karcisBelakang(v, kabar, () => balik?.());
    const utama = tombol('m-tombol-utama', lagi, menang ? 'Tujuan baru' : 'Coba lagi', h('kbd', {}, 'Enter'));
    utama.setAttribute('aria-describedby', 'm-hasil-judul m-hasil-selisih');
    const bagikan = tombol('', () => {
      depan.hidden = true; belakang.hidden = false; pilihan.inert = true; setText(kabar, '');
      balik = () => { balik = null; depan.hidden = false; belakang.hidden = true; pilihan.inert = false; el.dataset.sudah = ''; setText(kabar, ''); bagikan.focus({ preventScroll: true }); };
      belakang.querySelector('button')!.focus({ preventScroll: true });
    }, 'Bagikan');
    const pilihan = h('div', { class: 'pilihan', role: 'group', 'aria-label': 'Sesudah ini' }, utama, tombol('', lagi, menang ? 'Ulangi rute ini' : 'Tujuan baru'),
      tombol('', () => setText(kabar, 'Di contoh ini petanya belum ada.'), icon('atas'), 'Lihat di peta'), bagikan, tombol('', () => aksi.ganti('judul'), 'Ke judul', h('kbd', {}, 'Esc')));
    const stempel = h('section', { class: 'stempel', 'aria-label': 'Stempel baru' }, h('h3', {}, 'Stempel baru'), h('ul', {}, ...v.stempel.map((nama, i) => h('li', { '--i': i }, gambarCap(STATIONS.find((x) => x.name === nama)!), h('span', {}, nama)))));
    el.dataset.nilai = nilai;
    return h('div', { class: 'meja' }, h('h2', { id: 'm-hasil-judul' }, v.judul), h('div', { class: 'kiri' }, depan, belakang, rincian(v)), h('div', { class: 'kanan' }, stempel, pilihan, kabar));
  };
  addEventListener('keydown', (e) => {
    if (el.hidden || e.defaultPrevented) return;
    if (e.key === 'Escape') { e.preventDefault(); if (balik) balik(); else aksi.ganti('judul'); }
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); pindah(el, e.key === 'ArrowDown' ? 1 : -1); }
    else if (e.key === 'Enter' && e.repeat) e.preventDefault(); // Enter yang masih ditahan dari layar sebelumnya
  });
  return {
    el,
    tampil() {
      balik = null; delete el.dataset.sudah;
      el.replaceChildren(h('div', { class: 'jalur-kuning', 'aria-hidden': 'true' }), isi());
      el.querySelector<HTMLButtonElement>('.m-tombol-utama')!.focus({ preventScroll: true });
    },
  };
};
