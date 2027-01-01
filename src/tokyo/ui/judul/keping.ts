import { reducedMotion } from '../../game/setelan.ts';
import { h, setText } from '../dom.ts';

const HURUF = 'ABDEHIKLMNOPRSTU', LANGKAH = 40, LAMA = 5; // paling lama LANGKAH * LAMA = 200 ms

export interface Nama { readonly el: HTMLElement; putar(): void }
/** Tulisan papan lipat. Teks aslinya satu node untuk pembaca layar; kepingan hurufnya hanya gambar. */
export function nama(teks: string, kanji = ''): Nama {
  const besar = [...teks.toUpperCase()], keping = besar.map((x) => h('i', x === ' ' ? { class: 'kt-judul-sela' } : {}, x === ' ' ? null : x));
  const el = h('span', { class: 'kt-judul-nama' }, h('span', { class: 'kt-judul-teks' }, teks),
    h('span', { class: 'kt-judul-keping', 'aria-hidden': 'true' }, ...keping, ...[...kanji].map((x) => h('i', { lang: 'ja', class: 'kt-judul-kanji' }, x))));
  let jeda = 0;
  return {
    el,
    putar() {
      clearInterval(jeda);
      if (reducedMotion()) { keping.forEach((k, i) => { if (besar[i] !== ' ') setText(k, besar[i]!); }); return; }
      let n = 0;
      const langkah = () => {
        keping.forEach((k, i) => { if (besar[i] !== ' ') setText(k, n >= 2 + (i / keping.length) * (LAMA - 2) ? besar[i]! : HURUF[Math.floor(Math.random() * HURUF.length)]!); });
        if (n++ >= LAMA) clearInterval(jeda);
      };
      langkah(); jeda = window.setInterval(langkah, LANGKAH);
    },
  };
}
