import '../tema.css';
import './hud.css';
import hud from './hud.html?raw';

type Ikon = 'gerbang' | 'peron' | 'tunggu' | 'naik';

const GANTI: KeyframeAnimationOptions = { duration: 260, easing: 'cubic-bezier(.3, .8, .3, 1)' };

/** Memasang HUD jalan. Isinya berkas statis kita sendiri. */
export function pasangHud(wadah: HTMLElement): void {
  wadah.append(document.createRange().createContextualFragment(hud));
}

function cari(akar: ParentNode, pemilih: string): HTMLElement {
  const el = akar.querySelector<HTMLElement>(pemilih);
  if (!el) throw new Error(`HUD belum dipasang: ${pemilih}`);
  return el;
}

/** Tulisan lama naik keluar, tulisan baru masuk dari bawah, seperti papan tujuan kereta. */
function gulirkan(bingkai: HTMLElement, teks: string, bergerak: boolean): void {
  bingkai.querySelectorAll('.lama').forEach((el) => el.remove());
  const isi = cari(bingkai, 'span'), lama = isi.cloneNode(true) as HTMLElement;
  lama.style.width = `${isi.offsetWidth + 1}px`;
  isi.textContent = teks;
  if (!bergerak) return;
  lama.className = 'lama';
  lama.ariaHidden = 'true';
  bingkai.append(lama);
  lama.animate({ translate: ['0 0', '0 -110%'] }, { ...GANTI, fill: 'forwards' }).onfinish = () => lama.remove();
  isi.animate({ translate: ['0 110%', '0 0'] }, GANTI);
}

/** Langkah selesai: petunjuk bergulir, pintu di jendela menutup lalu membuka. Tanpa ikon, gambar di jendela tetap. */
export function gantiLangkah(judul: string, detail: string, ikon?: Ikon): void {
  const panel = cari(document, '.seni-hud .langkah'), jendela = cari(panel, '.jendela');
  const bergerak = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  gulirkan(cari(panel, '.judul'), judul, bergerak);
  gulirkan(cari(panel, '.detail'), detail, bergerak);
  if (ikon) jendela.dataset.ikon = ikon;
  if (!bergerak) return;
  for (const pseudoElement of ['::before', '::after']) {
    jendela.animate({ scale: ['0 1', '1 1', '1 1', '0 1'], offset: [0, .4, .6, 1] }, { duration: 260, pseudoElement });
  }
}
