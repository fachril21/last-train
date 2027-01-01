/** Sambungan antar layar contoh menu. Tiap layar satu berkas yang mengekspor `buat`. */
export type NamaLayar = 'judul' | 'hp' | 'main' | 'jeda' | 'pengaturan' | 'hasil' | 'stempel';
export type Mode = 'perjalanan' | 'harian' | 'terakhir' | 'tantangan';
export type Nilai = 'tepat' | 'mepet' | 'telat' | 'kehabisan';

export interface Aksi {
  /** Menumpuk layar di atas yang sekarang. */
  buka(nama: NamaLayar): void;
  /** Kembali satu tingkat. Fokus pulang ke tombol yang tadi dipencet. */
  kembali(): void;
  /** Mengosongkan tumpukan lalu membuka satu layar. */
  ganti(nama: NamaLayar): void;
  /** Dari judul: pintu kereta terbuka, lalu peta HP. */
  mulai(mode: Mode): void; // modenya disimpan di `html[data-mode]`
}
export interface Layar {
  readonly el: HTMLElement;
  /** Dipanggil tiap kali tampil di paling atas. `baru` false kalau pulang dari layar di atasnya. */
  tampil?(baru: boolean): void;
}
export type BuatLayar = (aksi: Aksi) => Layar;

export interface Latar {
  /** Orang, kereta, dan kamera berhenti. */
  beku(ya: boolean): void;
  /** Kereta datang dan pintunya terbuka, paling lama 600 ms. */
  pintu(): Promise<void>;
}
export type PasangLatar = (kanvas: HTMLCanvasElement) => Promise<Latar>;

export const halus = (): boolean => !matchMedia('(prefers-reduced-motion: reduce)').matches && !document.documentElement.hasAttribute('data-kurangi-gerak');

/** Perjalanan contoh yang sama di semua layar, supaya angkanya cocok. */
export const CONTOH = {
  dari: { nama: 'Shimbashi', kanji: '新橋' }, ke: { nama: 'Gotokuji', kanji: '豪徳寺' }, mulai: '09:06', janji: '09:50', nomor: '0412', tanggal: '31 Des',
  malam: { mulai: '23:38', janji: '00:22' }, // mode Kereta Terakhir
  tiba: { tepat: '09:37', mepet: '09:48', telat: '09:58', kehabisan: null },
} as const;
