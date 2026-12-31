import '../../../src/tokyo/ui/ui.css';
import '../tema.css';
import './hp.css';
import { createCity } from '../../../src/tokyo/core/city.ts';
import { phoneRoutes } from '../../../src/tokyo/core/router.ts';
import type { Trip } from '../../../src/tokyo/core/trips.ts';
import { LINES, STATIONS } from '../../../src/tokyo/data/tokyo.ts';
import { moodAt, routeViews, tripCard } from '../../../src/tokyo/game/views.ts';
import type { Actions } from '../../../src/tokyo/ui/model.ts';
import { h, s } from '../../../src/tokyo/ui/dom.ts';
import { badge } from '../../../src/tokyo/ui/parts.ts';
import { createPhone } from '../../../src/tokyo/ui/phone.ts';
import { rapikanNama } from './label.ts';

const MULAI = (17 * 60 + 42) * 60; // sama dengan jam di HUD contoh
const SAMPAI_PERON = 60; // rute dihitung sejak tiba di peron; hasilnya searah petunjuk HUD, "arah Shinjuku"
const kota = createCity(STATIONS, LINES);

/** Warna jalur di peta cuma ada di atribut SVG; diteruskan ke CSS sebagai --jalur-ini. Di src cukup dipasang langsung saat menggambar. */
const warnaJalur = LINES.map((l) => `.seni-hp :is([fill="${l.color}"],[stroke="${l.color}"]){--jalur-ini:${l.color}}`).join('');

function buatPerjalanan(dari: string, ke: string) {
  const exit = 'barat', routes = phoneRoutes(kota, { origins: [{ at: { station: dari, time: MULAI + SAMPAI_PERON, serviceId: null }, legs: [] }], to: ke, exit });
  const best = routes[0];
  if (!best) throw new Error(`Tidak ada rute dari ${dari} ke ${ke}`);
  const trip: Trip = { mode: 'perjalanan', seed: 1, from: dari, to: ke, exit, start: MULAI, delay: null, closure: null, target: best.arrive, best, deadline: null };
  return { trip: tripCard(kota, trip, 'perjalanan'), routes: routeViews(kota, trip, MULAI, routes) };
}

/** Nama tujuan pindah ke papannya, karena placeLabels sering membuangnya di stasiun besar. Di src: tugas NetworkArt. */
function pasangPapan(peta: HTMLElement, nama: string): void {
  const teks = s('text', { y: -25, 'text-anchor': 'middle' }, nama);
  peta.querySelector('.kt-map-goal')!.append(teks);
  const x = teks.getComputedTextLength() / 2 + 6;
  peta.querySelector('.kt-map-goal path')!.setAttribute('d', `M-2.5 0V-14H${-x}a6 6 0 0 1-6-6V-40a6 6 0 0 1 6-6H${x}a6 6 0 0 1 6 6V-20a6 6 0 0 1-6 6H2.5V0Z`);
  [...peta.querySelectorAll('.kt-map-names text')].find((t) => t.textContent === nama)?.setAttribute('data-tujuan', '');
}

/** Kanji dan lambang jalur di baris asal, sama seperti di HUD. Di src: dua anak tambahan di tripHead. */
function lengkapiAsal(hp: HTMLElement, id: string): void {
  const jalur = LINES.filter((l) => l.stops.includes(id));
  hp.querySelector('.kt-from')!.append(h('span', { lang: 'ja', 'aria-hidden': 'true' }, kota.stations.get(id)!.kanji),
    h('span', { class: 'kt-badges' }, ...(jalur.length < 4 ? jalur : []).map((l) => badge(l.letter, l.color))));
}

/** Membuka HP asli dari src dengan rupa baru. Tombol tutup dan Escape menutupnya sendiri; selama terbuka ada `.seni-hp` di dalam wadah. */
export function bukaHp(wadah: HTMLElement, dari = 'gotokuji', ke = 'shinjuku'): { tutup(): void } {
  const { trip, routes } = buatPerjalanan(dari, ke), sebelumnya = document.activeElement;
  const tampil = () => hp.update({ trip, time: MULAI, hereId: dari, routes, chosen: '0', firstTime: false, help: false, mood: moodAt(MULAI) }, true);
  const tutup = () => {
    if (!lapis.isConnected) return;
    lepasNama();
    hp.dispose();
    lapis.remove();
    if (sebelumnya instanceof HTMLElement) sebelumnya.focus({ preventScroll: true });
  };
  const diam = () => {};
  const aksi: Actions = {
    chooseRoute: tutup, openPhone: tutup, title: tutup, replan: tampil,
    start: diam, primary: diam, wait: diam, rest: diam, changeCar: diam, help: diam, ridePace: diam, skip: diam, toggleTop: diam, mute: diam, retry: diam, next: diam,
  };
  const hp = createPhone({ stations: STATIONS, lines: LINES }, aksi), lapis = document.createElement('div'), gaya = document.createElement('style');
  lapis.className = 'kt-ui seni-hp';
  gaya.textContent = warnaJalur;
  lapis.append(gaya, hp.el);
  // Roda dan seretan di HP jangan sampai memutar kamera adegan.
  for (const jenis of ['wheel', 'pointerdown', 'touchstart'] as const) lapis.addEventListener(jenis, (e) => e.stopPropagation(), { passive: true });
  wadah.append(lapis);
  const lintasan = () => {
    const legs = routes[[...lapis.querySelectorAll('.kt-route')].findIndex((k) => k.hasAttribute('data-open'))]?.legs ?? [], nomor = (ids: readonly (string | undefined)[]) => new Set(ids.map((id) => STATIONS.findIndex((x) => x.id === id)));
    return { lewat: nomor(legs.flatMap((l) => l.stopIds)), utama: nomor([dari, ...legs.flatMap((l) => [l.stopIds[0], l.stopIds.at(-1)])]) };
  };
  const lepasNama = rapikanNama(lapis.querySelector<HTMLElement>('.kt-map')!, lintasan);
  pasangPapan(lapis, trip.to.name);
  tampil();
  lengkapiAsal(lapis, dari);
  hp.opened();
  return { tutup };
}
