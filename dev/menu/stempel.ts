import './stempel.css';
import { hash, mulberry32 } from '../../src/tokyo/core/rng.ts';
import { LINES, STATIONS } from '../../src/tokyo/data/tokyo.ts';
import type { Line, Station } from '../../src/tokyo/types.ts';
import { h, icon } from '../../src/tokyo/ui/dom.ts';
import { type Aksi, type BuatLayar, halus } from './kerangka.ts';
import { gambarCap } from '../../src/tokyo/ui/cap.ts';

const STASIUN = new Map(STATIONS.map((st) => [st.id, st]));
/** Contoh tetap: Lentera 12 dari 19, Kayu Manis tinggal 2, Dermaga masih kosong. */
const PASTI = 'shibuya omotesando gaiemmae akasaka-mitsuke toranomon shimbashi ginza nihombashi kanda ueno tawaramachi asakusa ikejiri-ohashi sangen-jaya sakura-shimmachi futako-tamagawa gotokuji shimo-kitazawa'.split(' ');
const JUMLAH = 37;
function contohCap(): ReadonlySet<string> {
  const tetap = new Set([...PASTI, ...LINES.filter((l) => ['lentera', 'kayu-manis', 'dermaga'].includes(l.id)).flatMap((l) => l.stops)]);
  const acak = mulberry32(hash('buku contoh')), sisa = STATIONS.filter((st) => !tetap.has(st.id)).map((st) => ({ id: st.id, urut: acak() })).sort((a, b) => a.urut - b.urut);
  return new Set([...PASTI, ...sisa.slice(0, JUMLAH - PASTI.length).map((x) => x.id)]);
}
const PUNYA = contohCap();
const punya = (l: Line): number => l.stops.filter((id) => PUNYA.has(id)).length;
const HAMPIR = LINES.map((garis) => ({ garis, kurang: garis.stops.length - punya(garis) })).filter((x) => x.kurang > 0 && x.kurang <= 2).sort((a, b) => a.kurang - b.kurang)[0];

const terang = (hex: string): number => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((n, v, i) => n + v * [0.2126, 0.7152, 0.0722][i]!, 0);
/** Hitam atau putih, mana yang lebih kontras. Dengan hitam murni, kontrasnya selalu di atas 4,5:1 untuk warna apa pun. */
const diAtas = (hex: string): string => (terang(hex) > 0.179 ? '#000' : '#fff');
const lencana = (l: Line): HTMLElement => h('b', { class: 'm-stempel-huruf', '--warna': l.color, '--di-warna': diAtas(l.color) }, l.letter);

/** Kanji di tempat kosong dibagi rata, supaya tidak ada satu huruf yang turun sendirian. */
function kosong(st: Station): HTMLElement {
  const huruf = [...st.kanji], baris = huruf.length <= 3 ? 1 : huruf.length <= 8 ? 2 : 3, isi = Math.ceil(huruf.length / baris);
  return h('span', { class: 'm-stempel-kosong', lang: 'ja', 'aria-hidden': 'true' }, Array.from({ length: baris }, (_, i) => huruf.slice(i * isi, (i + 1) * isi).join('')).join('\n'));
}

/** Serat kertas: goresan rambut acak, sangat tipis. */
function seratKertas(): string {
  const N = 512, kanvas = document.createElement('canvas'), acak = mulberry32(4);
  kanvas.width = kanvas.height = N;
  const c = kanvas.getContext('2d');
  if (!c) return 'none';
  for (let i = 0; i < 420; i++) {
    const x = acak() * N, y = acak() * N, arah = acak() * Math.PI, p = 4 + acak() * 16, lekuk = (acak() - 0.5) * 8;
    c.strokeStyle = acak() < 0.4 ? 'rgb(255 255 255 / .6)' : `rgb(112 84 36 / ${(0.08 + acak() * 0.16).toFixed(2)})`; c.lineWidth = 0.5 + acak() * 0.7;
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(arah) * p / 2 + lekuk, y + Math.sin(arah) * p / 2, x + Math.cos(arah) * p, y + Math.sin(arah) * p); c.stroke();
  }
  return `url(${kanvas.toDataURL()})`;
}

const TINGGI_NAMA = 36, CAP_TERBESAR = 196;
interface Susunan { readonly ukuran: number; readonly kiri: number; readonly kolomKiri: number; readonly kolomKanan: number }
/** Ukuran cap terbesar yang membuat satu jalur muat di dua halaman. */
function susun(jumlah: number, lebar: number, tinggiKiri: number, tinggiKanan: number): Susunan {
  for (let ukuran = CAP_TERBESAR; ; ukuran -= 2) {
    const kolom = Math.floor(lebar / ukuran), a = Math.floor(tinggiKiri / (ukuran + TINGGI_NAMA)), b = Math.floor(tinggiKanan / (ukuran + TINGGI_NAMA));
    if (kolom * (a + b) < jumlah && ukuran > 60) continue;
    const kiri = Math.max(jumlah - kolom * b, Math.min(kolom * a, Math.round((jumlah * a) / (a + b))));
    const isi = (n: number, baris: number) => Math.max(1, Math.min(kolom, Math.ceil(n / baris)));
    return { ukuran, kiri, kolomKiri: isi(kiri, a), kolomKanan: isi(jumlah - kiri, b) };
  }
}

function kartu(st: Station, keJalur: (l: Line) => void, tutup: () => void): readonly Node[] {
  const ada = PUNYA.has(st.id);
  return [
    h('div', { class: 'm-stempel-besar' }, ada ? gambarCap(st) : kosong(st)),
    h('div', { class: 'm-stempel-ket' },
      h('p', { lang: 'ja', class: 'm-stempel-kanji' }, st.kanji), h('h2', { id: 'm-stempel-nama' }, st.name), h('p', {}, st.district),
      !ada && h('div', { class: 'm-stempel-cara' }, 'Belum dicap. Ketuk melodinya sampai rapi waktu nunggu kereta di sini.'),
      h('div', { class: 'm-stempel-lewat', role: 'group', 'aria-label': 'Jalur yang lewat' }, ...LINES.filter((l) => l.stops.includes(st.id)).map((l) => h('button', { type: 'button', click: () => keJalur(l) }, lencana(l), l.name))),
      h('button', { type: 'button', class: 'm-tombol m-stempel-tutup', click: tutup }, h('kbd', {}, 'Esc'), 'Tutup')),
  ];
}

class Buku {
  readonly el: HTMLElement;
  private garis = LINES.find((l) => l.id === 'lentera')!;
  private pilih = 'shimbashi';
  private readonly tab = LINES.map((l) => h('button', { type: 'button', role: 'tab', class: 'm-stempel-tab', 'aria-controls': 'm-stempel-isi', 'aria-label': `${l.name}, ${punya(l)} dari ${l.stops.length}`, '--warna': l.color, '--di-warna': diAtas(l.color), click: () => this.buka(l) }, l.letter));
  private readonly judul = h('header'); private readonly kiri = h('ol'); private readonly kanan = h('ol');
  private readonly lembar = h('div', { class: 'm-stempel-lembar', 'aria-hidden': 'true' });
  private readonly nomor = [h('span', { class: 'm-stempel-nomor' }), h('span', { class: 'm-stempel-nomor' })] as const;
  private readonly isi = h('div', { class: 'm-stempel-isi', id: 'm-stempel-isi', role: 'tabpanel' });
  private readonly dialog = h('dialog', { class: 'm-stempel-kartu', 'aria-labelledby': 'm-stempel-nama' });

  constructor(aksi: Aksi) {
    this.isi.append(h('div', { class: 'm-stempel-hal' }, this.judul, this.kiri, this.nomor[0]), h('div', { class: 'm-stempel-hal' }, this.kanan, this.nomor[1]), this.lembar);
    this.el = h('section', { 'aria-label': 'Buku stempel' },
      h('div', { class: 'm-stempel-buku' }, h('div', { class: 'm-stempel-pembatas', role: 'tablist', 'aria-label': 'Pilih jalur' }, ...this.tab), h('div', { class: 'm-stempel-sampul' }, this.isi),
        h('button', { type: 'button', class: 'm-tombol m-stempel-balik', 'aria-label': 'Jalur sebelumnya', click: () => this.geser(-1) }, icon('kiri')), h('button', { type: 'button', class: 'm-tombol m-stempel-balik m-stempel-maju', 'aria-label': 'Jalur berikutnya', click: () => this.geser(1) }, icon('kanan'))),
      h('footer', {}, h('button', { type: 'button', class: 'm-tombol', click: () => aksi.kembali() }, h('kbd', {}, 'Esc'), 'Kembali'), h('p', {}, h('b', {}, String(PUNYA.size)), ` dari ${STATIONS.length} stempel`, h('small', {}, 'Panah lewat tepi buku: ganti jalur')),
        HAMPIR && h('button', { type: 'button', class: 'm-stempel-catatan', click: () => this.buka(HAMPIR.garis, true) }, lencana(HAMPIR.garis), h('span', {}, h('b', {}, `Tinggal ${HAMPIR.kurang} lagi!`), HAMPIR.garis.name))), this.dialog);
    this.el.style.setProperty('--serat', seratKertas());
    this.dialog.addEventListener('click', (e) => { if (e.target === this.dialog) this.dialog.close(); });
    addEventListener('keydown', (e) => { if (!this.el.hidden && !e.defaultPrevented) this.tombol(e, aksi); });
    requestIdleCallback(() => this.panaskan());
    addEventListener('resize', () => { if (!this.el.hidden) this.tata(); });
  }

  tampil(baru: boolean): void { this.tata(); if (baru) this.fokus(this.pilih); }

  /** Menata sekali tanpa digambar, supaya huruf dan gaya sudah siap saat buku pertama kali dibuka. */
  private panaskan(): void {
    if (!this.el.isConnected) { requestIdleCallback(() => this.panaskan()); return; }
    if (!this.el.hidden) return;
    this.el.hidden = false; this.tata(); this.el.getBoundingClientRect(); this.el.hidden = true;
  }
  private tombol(e: KeyboardEvent, aksi: Aksi): void {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    const arah = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1;
    if (this.dialog.open) {
      if (e.key === 'Escape') { e.preventDefault(); this.dialog.close(); }
      else if (e.key.startsWith('Arrow')) { e.preventDefault(); const isi = [...this.dialog.querySelectorAll('button')], i = isi.indexOf(document.activeElement as HTMLButtonElement); isi[(i + arah + isi.length) % isi.length]!.focus(); }
    } else if (e.key === 'Escape') { e.preventDefault(); aksi.kembali(); }
    else if (e.key.startsWith('Arrow')) { e.preventDefault(); this.jalan(e.key === 'ArrowLeft' || e.key === 'ArrowRight', arah); }
  }
  /** Panah pindah ke cap terdekat menurut letaknya di layar. Kiri dan kanan yang melewati tepi buku membuka jalur sebelahnya. */
  private jalan(mendatar: boolean, arah: number): void {
    const kini = document.activeElement?.closest<HTMLElement>('.m-stempel-isi li button');
    if (!kini) { if (mendatar) this.geser(arah); else this.fokus(this.pilih); return; }
    const tengah = (n: HTMLElement) => { const r = n.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, r }; }, a = tengah(kini);
    const calon = [...this.isi.querySelectorAll<HTMLElement>('li button')].flatMap((n) => {
      const b = tengah(n), maju = (mendatar ? b.x - a.x : b.y - a.y) * arah, samping = Math.abs(mendatar ? b.y - a.y : b.x - a.x);
      return maju > a.r.width / 2 && samping < (mendatar ? a.r.height * 0.75 : a.r.width) ? [{ id: n.dataset.id!, jauh: maju + samping * 2 }] : [];
    }).sort((p, q) => p.jauh - q.jauh)[0];
    if (calon) this.fokus(calon.id); else if (mendatar) this.geser(arah);
  }
  private geser(arah: number): void { this.buka(LINES[(LINES.indexOf(this.garis) + arah + LINES.length) % LINES.length]!); }

  /** Fokus tetap di pembatas, tombol panah, atau pindah ke cap di halaman baru. */
  private buka(l: Line, keCap = false): void {
    const arah = Math.sign(LINES.indexOf(l) - LINES.indexOf(this.garis)), asal = document.activeElement, diTab = this.tab.includes(asal as HTMLButtonElement), diCap = keCap || !asal || asal === document.body || !!asal.closest('.m-stempel-isi');
    this.garis = l;
    if (!l.stops.includes(this.pilih)) this.pilih = l.stops.find((id) => PUNYA.has(id)) ?? l.stops[0]!;
    this.tata();
    if (diTab) this.tab[LINES.indexOf(l)]!.focus({ preventScroll: true }); else if (diCap) this.fokus(this.pilih);
    if (arah && halus()) this.lembar.animate({ transform: arah > 0 ? ['rotateY(0)', 'rotateY(-180deg)'] : ['rotateY(-180deg)', 'rotateY(0)'], opacity: [1, 1, 0], visibility: ['visible', 'visible'] }, { duration: 260, easing: 'cubic-bezier(.4,0,.3,1)' });
  }
  private fokus(id: string): void {
    this.pilih = id;
    for (const b of this.isi.querySelectorAll<HTMLButtonElement>('li button')) { const ya = b.dataset.id === id; b.tabIndex = ya ? 0 : -1; if (ya) b.focus({ preventScroll: true }); }
  }
  private tata(): void {
    const l = this.garis, ada = punya(l), kurang = l.stops.length - ada, urut = LINES.indexOf(l);
    this.isi.style.setProperty('--warna', l.color); this.isi.setAttribute('aria-label', `${l.name}, ${ada} dari ${l.stops.length} stempel`);
    this.tab.forEach((t, i) => { t.setAttribute('aria-selected', String(i === urut)); t.tabIndex = i === urut ? 0 : -1; });
    this.judul.replaceChildren(lencana(l), h('h1', {}, l.name), h('p', { class: 'm-stempel-hitung' }, h('b', {}, String(ada)), ` dari ${l.stops.length}`), h('p', { class: 'm-stempel-pesan' }, ada === 0 ? 'Halaman ini masih kosong.' : kurang <= 2 ? `Tinggal ${kurang} lagi!` : `${STASIUN.get(l.stops[0]!)!.name} sampai ${STASIUN.get(l.stops.at(-1)!)!.name}`));
    this.nomor.forEach((n, i) => { n.textContent = String(urut * 2 + 2 + i); });
    this.kiri.replaceChildren(); this.kanan.replaceChildren();
    const t = susun(l.stops.length, this.kanan.clientWidth, this.kiri.clientHeight, this.kanan.clientHeight);
    this.isi.style.setProperty('--ukuran', `${t.ukuran}px`);
    this.kiri.style.setProperty('--kolom', String(t.kolomKiri)); this.kanan.style.setProperty('--kolom', String(t.kolomKanan));
    this.kiri.append(...l.stops.slice(0, t.kiri).map((id) => this.tempat(id))); this.kanan.append(...l.stops.slice(t.kiri).map((id) => this.tempat(id)));
  }
  private tempat(id: string): HTMLElement {
    const st = STASIUN.get(id)!, ada = PUNYA.has(id);
    return h('li', {}, h('button', { type: 'button', 'data-id': id, 'aria-label': `${st.name}, ${ada ? 'sudah dicap' : 'belum dicap'}`, tabindex: id === this.pilih ? 0 : -1, click: () => this.lihat(st) },
      ada ? gambarCap(st) : kosong(st), h('span', { class: 'm-stempel-label' }, st.name.replaceAll('-', '-\u200b'))));
  }
  private lihat(st: Station): void {
    this.fokus(st.id);
    const tutup = () => this.dialog.close();
    this.dialog.replaceChildren(...kartu(st, (l) => { tutup(); this.buka(l, true); }, tutup));
    this.dialog.showModal();
    this.dialog.querySelector<HTMLElement>('.m-stempel-tutup')!.focus();
  }
}

export const buat: BuatLayar = (aksi) => {
  const buku = new Buku(aksi);
  return { el: buku.el, tampil: (baru) => buku.tampil(baru) };
};
