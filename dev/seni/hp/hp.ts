import '../../../src/tokyo/ui/ui.css';
import '../tema.css';
import '../../../src/tokyo/ui/phone.css';
import { LINES, STATIONS } from '../../../src/tokyo/data/tokyo.ts';
import { moodAt } from '../../../src/tokyo/game/views.ts';
import type { Actions, TripCard } from '../../../src/tokyo/ui/model.ts';
import { createPhone } from '../../../src/tokyo/ui/phone.ts';

const MULAI = (17 * 60 + 42) * 60; // sama dengan jam di HUD contoh
const JANJI = MULAI + 55 * 60;

function stasiun(id: string) {
  const ada = STATIONS.find((x) => x.id === id);
  if (!ada) throw new Error(`Tidak ada stasiun ${id}`);
  return ada;
}

/** Sebelum berangkat: jam sendiri, tombol Berangkat, dan Escape kembali ke judul. */
export interface SebelumBerangkat { readonly mulai: number; readonly janji: number; judul(): void }

/** Membuka HP asli dari src untuk dipakai di contoh. Tombol tutup dan Escape menutupnya sendiri; selama terbuka ada `.seni-hp` di dalam wadah. */
export function bukaHp(wadah: HTMLElement, dari = 'gotokuji', ke = 'shinjuku', awal?: SebelumBerangkat): { tutup(): void } {
  const trip: TripCard = { mode: 'perjalanan', from: stasiun(dari), to: stasiun(ke), start: awal?.mulai ?? MULAI, target: awal?.janji ?? JANJI, deadline: null }, sebelumnya = document.activeElement;
  const tutup = () => {
    if (!lapis.isConnected) return;
    hp.dispose();
    lapis.remove();
    if (sebelumnya instanceof HTMLElement) sebelumnya.focus({ preventScroll: true });
  };
  const diam = () => {};
  const aksi: Actions = {
    depart: tutup, openPhone: tutup, title: () => { tutup(); awal?.judul(); },
    start: () => null, primary: diam, wait: diam, rest: diam, changeCar: diam, ridePace: diam, skip: diam, toggleTop: diam, mute: diam, pause: diam, resume: diam, unlockSound: diam, retry: diam, next: diam, stampSound: diam,
  };
  const hp = createPhone({ stations: STATIONS, lines: LINES }, aksi), lapis = document.createElement('div');
  lapis.className = 'kt-ui seni-hp';
  lapis.append(hp.el);
  // Roda dan seretan di HP jangan sampai memutar kamera adegan.
  for (const jenis of ['wheel', 'pointerdown', 'touchstart'] as const) lapis.addEventListener(jenis, (e) => e.stopPropagation(), { passive: true });
  wadah.append(lapis);
  hp.update({ trip, time: trip.start, hereId: dari, firstTime: false, mood: moodAt(trip.start) }, !awal);
  hp.opened();
  return { tutup };
}
