import type { Quality } from './setelan.ts';

/** rasio: piksel gambar per piksel layar. bayangan: sisi peta bayangan. selang: gambar per pembaruan bayangan. orang: bagian dari jumlah biasa. */
export interface Mutu { readonly rasio: number; readonly bayangan: number; readonly selang: number; readonly orang: number }
const PENUH = { bayangan: 2048, selang: 1, orang: 1 }, HEMAT = { bayangan: 1024, selang: 3, orang: 0.5 };
const TAJAM: Mutu = { rasio: 1.5, ...PENUH }, RINGAN: Mutu = { rasio: 1, ...HEMAT };
/** Urutan turunnya: resolusi dulu, lalu bayangan, terakhir di bawah resolusi layar. */
const TANGGA: readonly Mutu[] = [TAJAM, { rasio: 1.25, ...PENUH }, { rasio: 1, ...PENUH }, { rasio: 1, ...HEMAT, orang: 1 }, RINGAN, { ...RINGAN, rasio: 0.75 }];
const SLOW_FRAME = 0.026, SPIKE = 0.2, PATIENCE = 45; // detik per gambar; di atas SPIKE itu jeda, bukan perangkat lambat

export class Kualitas {
  private pilihan: Quality = 'otomatis';
  private anak: number; // anak tangga sekarang, hanya untuk otomatis
  private lambat = 0;
  constructor(private readonly layar: number, private readonly pasang: (m: Mutu) => void) { this.anak = TANGGA.findIndex((m) => m.rasio <= Math.max(1, layar)); }

  get mutu(): Mutu {
    const m = this.pilihan === 'tajam' ? TAJAM : this.pilihan === 'ringan' ? RINGAN : TANGGA[this.anak]!;
    return { ...m, rasio: Math.min(m.rasio, this.layar) };
  }
  /** Bayangan dan orang sudah dihemat: judul cukup memakai gambar diam. */
  get ringan(): boolean { return this.mutu.orang < 1; }
  setQuality(q: Quality): void { if (q === this.pilihan) return; this.pilihan = q; this.lambat = 0; this.pasang(this.mutu); }
  /** Turun satu anak tangga kalau perangkat tidak kuat, sebelum pemain merasakannya terlalu lama. */
  ukur(raw: number): void {
    if (this.pilihan !== 'otomatis') return;
    this.lambat = raw > SLOW_FRAME && raw < SPIKE ? this.lambat + 1 : Math.max(0, this.lambat - 0.5);
    if (this.lambat <= PATIENCE || this.anak === TANGGA.length - 1) return;
    this.anak++; this.lambat = 0; this.pasang(this.mutu);
  }
}
