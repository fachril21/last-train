import { s } from '../../../src/tokyo/ui/dom.ts';

/** Merapikan nama dan huruf jalur di peta. Di src ini tempatnya di NetworkArt.layoutNames: rute, papan tujuan, dan cincin jadi kotak terlarang. */
/** Stasiun rute terpilih, sebagai nomor urut di data: yang dilewati, dan ujung tiap kereta. */
export interface Lintasan { readonly lewat: ReadonlySet<number>; readonly utama: ReadonlySet<number> }
type Kotak = readonly [number, number, number, number];
type Anchor = 'start' | 'end' | 'middle';
interface Nama { readonly teks: SVGTextElement; readonly titik: SVGCircleElement; readonly lebar: number; readonly lebarUtama: number }

const LANGKAH = 10, SELA = 3, TEPI = 4;
/** Letak cadangan di sekitar stasiun yang dilewati rute: geser x, geser garis dasar, rata. */
const LETAK: readonly (readonly [number, number, Anchor])[] = [
  [17, 5, 'start'], [-17, 5, 'end'], [11, 24, 'start'], [-11, -14, 'end'], [11, -14, 'start'], [-11, 24, 'end'], [0, 28, 'middle'], [0, -18, 'middle'], [22, 30, 'start'], [-22, -20, 'end'], [22, -20, 'start'], [-22, 30, 'end'],
];
const kena = (a: Kotak, b: Kotak) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
const di = (x: number, y: number, w: number, h = w): Kotak => [x - w, y - h, x + w, y + h];
const angka = (n: Element, nama: string) => Number(n.getAttribute(nama));
const geseran = (g: Element) => (g.getAttribute('transform')?.match(/-?[\d.]+/g) ?? ['0', '0']).map(Number) as [number, number];

function kotakNama(x: number, y: number, rata: string | null, w: number): Kotak {
  const kiri = rata === 'end' ? x - w : rata === 'middle' ? x - w / 2 : x;
  return [kiri - SELA, y - 13, kiri + w + SELA, y + 5];
}

/** Titik-titik rapat di sepanjang satu garis berisi perintah M dan C. */
function telusuri(d: string): readonly (readonly [number, number])[] {
  const n = (d.match(/-?[\d.]+/g) ?? []).map(Number), hasil: [number, number][] = [];
  for (let i = 0; i + 7 < n.length; i += 6) {
    const [ax, ay, bx, by, cx, cy, dx, dy] = n.slice(i, i + 8) as [number, number, number, number, number, number, number, number];
    const banyak = Math.max(1, Math.ceil(Math.hypot(dx - ax, dy - ay) / LANGKAH));
    for (let j = 0; j <= banyak; j++) {
      const t = j / banyak, u = 1 - t, p = u ** 3, q = 3 * u * u * t, r = 3 * u * t * t, s = t ** 3;
      hasil.push([p * ax + q * bx + r * cx + s * dx, p * ay + q * by + r * cy + s * dy]);
    }
  }
  return hasil;
}

function ukurNama(peta: Element): readonly Nama[] {
  const titik = peta.querySelectorAll<SVGCircleElement>('.kt-map-net > circle'), teks = [...peta.querySelectorAll<SVGTextElement>('.kt-map-names text')];
  const lebar = teks.map((t) => t.getComputedTextLength());
  for (const t of teks) t.setAttribute('class', 'kt-main');
  return teks.map((t, i) => ({ teks: t, titik: titik[i]!, lebar: lebar[i]!, lebarUtama: t.getComputedTextLength() }));
}

/** Pasang sebelum gambar pertama, saat semua nama masih tampil dan bisa diukur. */
export function rapikanNama(peta: HTMLElement, lintasan: () => Lintasan): () => void {
  const svg = peta.querySelector<SVGSVGElement>('.kt-map-svg')!, akar = svg.firstElementChild!, semua = ukurNama(peta), kartu = peta.querySelector('.kt-map-card')!;
  const sini = peta.querySelector('.kt-map-here')!, tujuan = peta.querySelector('.kt-map-goal')!;
  const bintik = ['kt-bintik-tepi', 'kt-bintik'].map((nama) => s('path', { class: nama }));
  peta.querySelector('.kt-map-route')!.after(...bintik);
  let letak: ReadonlyMap<SVGElement, Kotak> = new Map();

  /** Benda di layar yang menutupi peta, dalam koordinat gambar peta. */
  const penutup = (): readonly Kotak[] => {
    const [gx, gy] = geseran(akar), b = svg.getBoundingClientRect();
    return [...peta.querySelectorAll('.kt-tool:nth-child(-n + 2), .kt-map-card:not([hidden])')].map((n) => { const r = n.getBoundingClientRect(); return [r.left - b.left - gx, r.top - b.top - gy, r.right - b.left - gx, r.bottom - b.top - gy + 6]; });
  };

  const susun = () => {
    const { lewat: dilewati, utama: ujung } = lintasan(), rute = [...peta.querySelectorAll('.kt-case')].flatMap((p) => telusuri(p.getAttribute('d') ?? '')).map(([x, y]) => di(x, y, 9));
    const [tx, ty] = geseran(tujuan), papan = (tujuan.querySelector('path') as SVGPathElement).getBBox(), [hx, hy] = geseran(sini);
    const tanda = [[tx + papan.x - 3, ty + papan.y - 3, tx + papan.x + papan.width + 3, ty + 9] as Kotak, di(hx, hy, 13)];
    const cincin = (g: Element, r: number) => di(...geseran(g), r + (angka(g.firstElementChild!, 'width') > 17 ? 4 : 0), r);
    const cincinRute = [...peta.querySelectorAll('.kt-map-route .kt-map-tag')];
    // Huruf yang tertutup papan tujuan dibuang hanya kalau jalur yang sama masih punya cincin lain.
    for (const g of cincinRute) g.toggleAttribute('data-bentrok', kena(cincin(g, 17), tanda[0]!) && cincinRute.some((o) => o !== g && o.textContent === g.textContent));
    const terpakai: Kotak[] = [...rute, ...tanda, ...cincinRute.filter((g) => !g.hasAttribute('data-bentrok')).map((g) => cincin(g, 17))], baru = new Map<SVGElement, Kotak>();
    const jauh = peta.querySelector('.kt-far') !== null;
    for (const g of peta.querySelectorAll<SVGGElement>('.kt-map-net .kt-map-tag')) {
      const k = cincin(g, 13), bentrok = jauh || terpakai.some((o) => kena(k, o));
      g.toggleAttribute('data-bentrok', bentrok);
      if (!bentrok) baru.set(g, k);
    }
    terpakai.push(...baru.values());
    const penuh = terpakai.slice(rute.length), urut = semua.map((n, i) => ({ n, utama: ujung.has(i), lewat: dilewati.has(i) })).sort((a, b) => Number(b.utama) - Number(a.utama) || Number(b.lewat) - Number(a.lewat));
    const garis = urut.filter((u) => u.lewat).map((u) => [angka(u.n.titik, 'cx'), angka(u.n.titik, 'cy')] as const).filter(([x, y]) => !penuh.some((o) => kena(di(x, y, 1), o))).map(([x, y]) => `M${x} ${y}h.1`).join('');
    for (const b of bintik) b.setAttribute('d', garis);
    const layar = penutup();
    for (const { n, utama, lewat } of urut) {
      const { teks } = n, x = angka(n.titik, 'cx'), y = angka(n.titik, 'cy'), w = utama ? n.lebarUtama : n.lebar;
      if (teks.style.display === 'none' && !lewat && !utama) continue;
      const asal = [angka(teks, 'x') - x, angka(teks, 'y') - y, (teks.getAttribute('text-anchor') ?? 'start') as Anchor] as const;
      const bebas = (hindari: readonly Kotak[]) => [...(teks.style.display === 'none' || lewat ? [] : [asal]), ...LETAK].find(([dx, dy, rata]) => { const k = kotakNama(x + dx, y + dy, rata, w); return !hindari.some((o) => kena(k, o)); });
      const pilih = (utama && bebas([...terpakai, ...layar])) || bebas(terpakai);
      teks.style.display = pilih ? '' : 'none';
      if (!pilih) continue;
      teks.setAttribute('class', utama ? 'kt-main' : lewat ? 'kt-lewat' : '');
      teks.setAttribute('x', (x + pilih[0]).toFixed(1));
      teks.setAttribute('y', (y + pilih[1]).toFixed(1));
      teks.setAttribute('text-anchor', pilih[2]);
      const k = kotakNama(x + pilih[0], y + pilih[1], pilih[2], w);
      terpakai.push(k);
      baru.set(teks, k);
    }
    letak = baru;
  };

  /** Nama atau cincin yang terpotong tepi, atau tertutup tombol dan kartu, disembunyikan utuh. */
  const potong = () => {
    const [gx, gy] = geseran(akar), { clientWidth: w, clientHeight: h } = svg, layar = penutup();
    for (const [n, k] of letak) n.toggleAttribute('data-terpotong', k[0] + gx < TEPI || k[1] + gy < TEPI || k[2] + gx > w - TEPI || k[3] + gy > h - TEPI || layar.some((o) => kena(k, o)));
  };

  const pengamat = new MutationObserver((catatan) => {
    if (catatan.some((c) => c.attributeName === 'cx')) susun();
    potong();
  });
  pengamat.observe(akar, { subtree: true, attributes: true, attributeFilter: ['cx', 'transform'] });
  pengamat.observe(kartu, { attributes: true, childList: true });
  return () => pengamat.disconnect();
}
