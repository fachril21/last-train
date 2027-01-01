import { h } from '../../src/tokyo/ui/dom.ts';
import { bukaHp } from '../seni/hp/hp.ts';
import { type BuatLayar, CONTOH } from './kerangka.ts';

/** HP dari contoh art, supaya alur judul ke peta ke jalan bisa dicoba. Menutupnya = berangkat, Escape = judul. */
const detik = (jam: string): number => Number(jam.slice(0, 2)) * 3600 + Number(jam.slice(3)) * 60;
export const buat: BuatLayar = (aksi) => {
  const el = h('section', { 'aria-label': 'Peta sebelum berangkat' });
  let buka: { tutup(): void } | null = null, tujuan: 'main' | 'judul' = 'main';
  const lihat = new MutationObserver(() => { if (buka && !el.querySelector('.seni-hp')) { buka = null; aksi.ganti(tujuan); } });
  lihat.observe(el, { childList: true });
  return { el, tampil() {
    tujuan = 'main';
    if (buka) return;
    const jam = document.documentElement.dataset.mode === 'terakhir' ? CONTOH.malam : CONTOH, mulai = detik(jam.mulai), janji = detik(jam.janji);
    buka = bukaHp(el, 'shimbashi', 'gotokuji', { mulai, janji: janji < mulai ? janji + 24 * 3600 : janji, judul: () => { tujuan = 'judul'; } });
  } };
};
