import { RASA } from '../../src/tokyo/core/rasa.ts';
import type { Contoh } from './ukuran.ts';

type Kunci = keyof typeof RASA;
interface Keterangan { readonly nama: string; readonly arti: string; readonly min: number; readonly max: number; readonly satuan: string }
const ARTI: Readonly<Partial<Record<string, Keterangan>>> = {
  melaju: { nama: 'Lama melaju', arti: 'Dari diam sampai kecepatan penuh. Makin besar, badan terasa makin berat.', min: 0, max: 0.6, satuan: ' dtk' },
  mengerem: { nama: 'Lama mengerem', arti: 'Dari kecepatan penuh sampai diam. Makin besar, makin licin.', min: 0, max: 0.6, satuan: ' dtk' },
  bantuCelah: { nama: 'Bantuan masuk celah', arti: 'Boleh meleset sejauh ini dari tengah gerbang, tetap digeser masuk. 0 = mati.', min: 0, max: 1, satuan: ' m' },
  geserCelah: { nama: 'Kecepatan bantuan', arti: 'Secepat apa badan digeser ke celah. Terlalu besar terasa ditarik.', min: 0, max: 6, satuan: ' m/dtk' },
  ingatTombol: { nama: 'Tombol E diingat', arti: 'E yang dipencet sebelum pintu terbuka tetap berlaku selama ini.', min: 0, max: 0.6, satuan: ' dtk' },
  putarBadan: { nama: 'Kecepatan putar badan', arti: 'Makin besar, badan makin cepat menghadap arah jalan.', min: 3, max: 40, satuan: '' },
  kameraMendekat: { nama: 'Kamera mendekat', arti: 'Lama kamera maju saat ada dinding atau toko di belakang pemain.', min: 0.03, max: 0.5, satuan: ' dtk' },
  kameraMenjauh: { nama: 'Kamera menjauh', arti: 'Lama kamera mundur lagi setelah tempatnya lega. Makin besar, makin tenang.', min: 0.1, max: 2, satuan: ' dtk' },
  kameraLebarLari: { nama: 'Pandangan melebar saat lari', arti: 'Rasa kencang saat lari. 0 = mati. Selalu mati kalau perangkat meminta gerak dikurangi.', min: 0, max: 10, satuan: '°' },
  condong: { nama: 'Badan condong', arti: 'Seberapa miring badan saat mulai, mengerem, dan berbelok. 0 = mati.', min: 0, max: 2, satuan: '' },
  jarakOrang: { nama: 'Jarak orang ke pemain', arti: 'Orang lain tidak pernah lebih dekat dari ini. Di bawah 0,5 mulai bersentuhan.', min: 0.3, max: 1, satuan: ' m' },
};
const SIMPANAN = 'uji-gerak/rasa-1', AWAL = { ...RASA }, KUNCI = Object.keys(RASA) as Kunci[];
const arti = (k: Kunci): Keterangan => ARTI[k] ?? { nama: k, arti: 'Angka baru di rasa.ts.', min: 0, max: Math.max(1, AWAL[k] * 3), satuan: '' };

function muat(): void {
  try {
    const isi: unknown = JSON.parse(localStorage.getItem(SIMPANAN) ?? '{}');
    if (typeof isi !== 'object' || isi === null) return;
    for (const k of KUNCI) { const v = (isi as Record<string, unknown>)[k], { min, max } = arti(k); if (typeof v === 'number' && v >= min && v <= max) RASA[k] = v; }
  } catch (error) { console.warn('Setelan lama tidak terbaca, pakai angka awal.', error); }
}
function simpan(): void {
  try { localStorage.setItem(SIMPANAN, JSON.stringify(RASA)); } catch (error) { console.warn('Setelan tidak tersimpan.', error); }
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, isi: Partial<HTMLElementTagNameMap[K]> = {}, ...anak: (Node | string)[]): HTMLElementTagNameMap[K] {
  const e = Object.assign(document.createElement(tag), isi);
  e.append(...anak);
  return e;
}
const bagian = (judul: string, ...anak: Node[]) => el('section', {}, el('h2', { textContent: judul }), ...anak);
const tombol = (teks: string, klik: () => void) => el('button', { type: 'button', textContent: teks, onclick: klik });

function penggeser(): HTMLElement {
  const isian = KUNCI.map((k) => {
    const { nama, arti: a, min, max, satuan } = arti(k), nilai = el('span'), geser = el('input', { type: 'range', min: String(min), max: String(max), step: max > 10 ? '0.5' : '0.01' });
    const tampil = () => { geser.value = String(RASA[k]); nilai.textContent = `${RASA[k].toLocaleString('id')}${satuan}`; geser.setAttribute('aria-valuetext', nilai.textContent); };
    geser.oninput = () => { RASA[k] = Number(geser.value); tampil(); simpan(); };
    tampil();
    return { tampil, baris: el('label', { className: 'uji-geser' }, el('b', { textContent: nama }), nilai, geser, el('small', { textContent: a })) };
  });
  const salin = tombol('Salin angka', () => {
    const teks = KUNCI.map((k) => `${k}: ${RASA[k]},`).join('\n');
    navigator.clipboard.writeText(teks).then(() => { salin.textContent = 'Tersalin'; setTimeout(() => { salin.textContent = 'Salin angka'; }, 1500); }, () => { prompt('Salin manual dari sini:', teks); });
  });
  const awal = tombol('Kembalikan awal', () => { Object.assign(RASA, AWAL); simpan(); for (const i of isian) i.tampil(); });
  return bagian('Rasa gerak', ...isian.map((i) => i.baris), el('div', { className: 'uji-baris' }, awal, salin));
}

/** Deretan tombol yang salah satunya aktif. */
function pilihan<T>(isi: readonly (readonly [T, string])[], mulai: T, pilih: (v: T) => void): HTMLElement {
  const semua = isi.map(([v, teks]) => { const b = tombol(teks, () => { tandai(v); pilih(v); }); return { v, b }; });
  const tandai = (aktif: T) => { for (const { v, b } of semua) b.setAttribute('aria-pressed', String(v === aktif)); };
  tandai(mulai);
  return el('div', { className: 'uji-baris' }, ...semua.map((s) => s.b));
}

const DETIK_GRAFIK = 3000, LAJU_ATAS = 8, WARNA = { aturan: '#8a94a6', layar: '#0b6b5d' } as const;
function grafik() {
  const kanvas = el('canvas', { width: 368, height: 144 }), g = kanvas.getContext('2d')!;
  kanvas.setAttribute('aria-label', 'Grafik laju tiga detik terakhir');
  return {
    kanvas,
    gambar(contoh: readonly Contoh[]): void {
      const { width: w, height: h } = kanvas, kini = contoh.at(-1)?.t ?? 0;
      g.clearRect(0, 0, w, h);
      for (const [mana, tebal] of [['aturan', 2], ['laju', 3]] as const) {
        g.beginPath();
        for (const c of contoh) g.lineTo(w - ((kini - c.t) / DETIK_GRAFIK) * w, h - (Math.min(c[mana], LAJU_ATAS) / LAJU_ATAS) * (h - 6) - 3);
        g.strokeStyle = mana === 'laju' ? WARNA.layar : WARNA.aturan; g.lineWidth = tebal; g.stroke();
      }
    },
  };
}

const ANGKA = ['Laju', 'Riak laju', 'Gambar/dtk', 'Waktu/gbr', 'Pemain terlihat'] as const;
export interface Pilihan {
  readonly stasiun: readonly (readonly [string, string])[]; readonly fps: readonly (readonly [number, string])[];
  stasiunBaru(id: string): void; batas(fps: number): void; tabrakan(on: boolean): void; kembali(): void;
}

/** Mouse: selesai menggeser atau mengklik, tombol gerak langsung milik game lagi. Keyboard: fokus tetap di tempatnya. */
function dengar(kartu: HTMLElement, kembali: () => void): void {
  kartu.addEventListener('pointerup', (e) => { if (!(e.target instanceof HTMLSelectElement)) setTimeout(kembali); });
  kartu.addEventListener('keydown', (e) => {
    if (e.code === 'Escape') kembali();
    if (e.target instanceof HTMLSelectElement || /^(Escape|Arrow|Page|Home|End|Space|Enter)/.test(e.code)) e.stopPropagation(); // tombol ini milik penggeser, bukan game
  });
}

export function buatPanel(p: Pilihan) {
  muat();
  const pilih = el('select', { onchange: () => { p.stasiunBaru(pilih.value); p.kembali(); } }, ...p.stasiun.map(([value, textContent]) => el('option', { value, textContent }))), titik = el('div', { className: 'uji-baris' }), coba = el('p', { className: 'uji-coba' });
  pilih.setAttribute('aria-label', 'Stasiun');
  const nilai = ANGKA.map(() => el('dd', { textContent: '-' })), kurva = grafik(), centang = el('input', { type: 'checkbox', onchange: () => p.tabrakan(centang.checked) });
  const panel = el('aside', { className: 'uji' },
    bagian('Tempat uji', pilih, titik, coba), penggeser());
  const ukur = el('aside', { className: 'uji uji-kiri' },
    bagian('Batas gambar per detik', pilihan(p.fps, 0, p.batas)),
    bagian('Ukuran langsung', el('dl', { className: 'uji-angka' }, ...ANGKA.flatMap((a, i) => [el('dt', { textContent: a }), nilai[i]!])), kurva.kanvas,
      el('p', { className: 'uji-ket', innerHTML: `<i style="background:${WARNA.layar}"></i><span>di layar</span><i style="background:${WARNA.aturan}"></i>menurut aturan` }),
      el('p', { className: 'uji-ket', textContent: 'Riak = naik turunnya laju saat jalan lurus. Di bawah 2% terasa mulus.' })),
    el('label', {}, centang, ' Tampilkan dinding tabrakan'),
    tombol('Sembunyikan panel (P)', () => tutup(true)));
  panel.setAttribute('aria-label', 'Tempat uji dan rasa gerak');
  ukur.setAttribute('aria-label', 'Ukuran langsung');
  const semua = [panel, ukur];
  const buka = el('button', { type: 'button', className: 'uji-buka', textContent: 'Panel (P)', hidden: true, onclick: () => tutup(false) });
  function tutup(ya: boolean): void { for (const e of semua) e.hidden = ya; buka.hidden = !ya; p.kembali(); }
  for (const e of semua) dengar(e, p.kembali);
  document.body.append(...semua, buka);
  return {
    terbuka: () => !panel.hidden,
    balik: () => tutup(!panel.hidden),
    titik(isi: readonly { readonly id: string; readonly nama: string }[], ke: (id: string) => void): void { titik.replaceChildren(...isi.map((t) => tombol(t.nama, () => ke(t.id)))); },
    coba(teks: string): void { coba.textContent = teks; },
    angka(isi: readonly string[], contoh: readonly Contoh[]): void { if (panel.hidden) return; isi.forEach((v, i) => { nilai[i]!.textContent = v; }); kurva.gambar(contoh); },
  };
}
