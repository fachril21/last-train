import { batasi, langkah, tiapGambar } from './jam.ts'; // harus pertama: mengganti requestAnimationFrame sebelum game dimuat
import type * as THREE from 'three';
import { type City, type Departure, goesOn, isTerminus, nextDeparture } from '../../src/tokyo/core/city.ts';
import type { Journey } from '../../src/tokyo/core/journey.ts';
import { isFull, loadsOf } from '../../src/tokyo/core/kepadatan.ts';
import { RASA } from '../../src/tokyo/core/rasa.ts';
import type { Session } from '../../src/tokyo/game/session.ts';
import type { Stage } from '../../src/tokyo/game/stage.ts';
import { type Pandang, Penglihatan, diDalam, rute, tampak } from './lihat.ts';
import { buatPanel } from './panel.ts';
import { STASIUN, type Titik, titikUji } from './titik.ts';
import { Tabrakan } from './tabrakan.ts';
import { type Contoh, type Kamera, riak } from './ukuran.ts';

/** Yang dibuka main.ts di mode ?debug. */
interface Game { readonly session: Session | null; readonly screen: string; readonly renderer: THREE.WebGLRenderer; readonly stage: Stage; readonly city: City; choose(): void; queue(next: { readonly action: 'board' }): void }

const SEED = '7', PAGI = 8.2 * 3600, MALAM = 22 * 3600; // seed 7 tingkat 1: tanpa kereta terlambat, tanpa tangga ditutup, tujuannya bukan stasiun uji
const FPS = [[30, '30'], [60, '60'], [120, '120'], [155, '155'], [0, 'Tanpa batas']] as const, SIMPAN_MS = 3000, PANEL_MS = 100, PANDANG_MS = 500, PINTU = 1.2, PANDANG_ISI = 20;

const alamat = new URL(location.href);
alamat.searchParams.set('debug', ''); alamat.searchParams.set('seed', SEED); alamat.searchParams.set('level', '1');
history.replaceState(null, '', alamat);
// Kemajuan pemain yang asli di browser ini tidak boleh tertimpa oleh uji coba.
const tulis = Storage.prototype.setItem;
Storage.prototype.setItem = function (kunci: string, isi: string) { if (!kunci.startsWith('kereta-terakhir/')) tulis.call(this, kunci, isi); };
window.addEventListener('keydown', (e) => { if (e.code === 'KeyM') e.stopImmediatePropagation(); }, { capture: true }); // HP menghentikan gerak, jadi dimatikan di sini

await import('../../src/tokyo/game/main.ts');
const kt = (window as unknown as { kt: Game }).kt, canvas = document.querySelector<HTMLCanvasElement>('#game')!;
document.querySelector<HTMLButtonElement>('.kt-mode')!.click();
kt.choose();
kt.renderer.setPixelRatio = () => {}; // batas 30 fps jangan dikira perangkat lambat lalu gambarnya diburamkan

const penglihatan = new Penglihatan(kt.renderer), pandang: { t: number; ok: boolean }[] = [];
let tiap = 0, hitungan = 0; // tiap: ukur pandangan sekali per sekian gambar saat direkam
const tabrakan = new Tabrakan();
tabrakan.group.visible = false;
kt.stage.scene.add(tabrakan.group);
const panel = buatPanel({
  stasiun: STASIUN, fps: FPS, batas: batasi, kembali: () => canvas.focus({ preventScroll: true }),
  stasiunBaru: (id) => masuk(id), tabrakan: (on) => { tabrakan.group.visible = on; },
});
let stasiunKini: string = STASIUN[0][0], titik: readonly Titik[] = [], terakhir = 'gerbang', hadap: number | null = null, contoh: Contoh[] = [], rekaman: Contoh[] | null = null, panelLalu = 0;

/** Kereta berikutnya yang masih ada tempat di gerbong itu. */
function keretaDi(stasiun: string, rel: string, gerbong: number): Departure {
  const stop = kt.city.stopsAt.get(stasiun)!.find((s) => s.way.id === rel)!;
  for (let t = PAGI, i = 0; i < 40; i++) {
    const d = nextDeparture(stop, t);
    if (!d) break;
    if (goesOn(d) && !isFull(loadsOf(kt.city, d)[gerbong]!)) return d;
    t = d.dep + 1;
  }
  throw new Error(`Tidak ada kereta yang bisa dinaiki di ${rel}`);
}

function taruh(stasiun: string, t: Pick<Titik, 'pos' | 'yaw' | 'kereta'>): void {
  const s = kt.session!, j = s.journey, waktu = t.kereta ? keretaDi(stasiun, t.kereta.rel, 1).arr + t.kereta.detik : PAGI;
  if (j.ride || j.station !== stasiun) kt.stage.reset(); else kt.stage['stood'] = null; // null = tampilan langsung pindah, tidak meluncur ke sana
  s.journey = { ...j, phase: 'station', station: stasiun, pos: t.pos, vel: { x: 0, z: 0 }, path: [], ride: null, waiting: false, moving: false, running: false, stamina: 1, exhausted: false, platformSince: null, time: waktu, checked: waktu } satisfies Journey;
  hadap = t.yaw; contoh = []; pandang.length = 0;
}
function ke(id: string): void {
  const t = titik.find((x) => x.id === id) ?? titik[0]!;
  terakhir = t.id;
  taruh(stasiunKini, t);
  panel.coba(t.coba);
}
function masuk(id: string): void {
  stasiunKini = id;
  titik = titikUji(kt.city.plan(id));
  panel.titik(titik, ke);
  ke(terakhir);
}

window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.target instanceof HTMLSelectElement) return;
  if (e.code === 'KeyP') panel.balik();
  if (e.code === 'KeyR') ke(terakhir);
});

let tLalu = 0, xLalu = 0, zLalu = 0;
tiapGambar((t) => { // t = saat gambarnya tampil di layar, bukan saat kodenya jalan: itu yang dilihat mata
  const j = kt.session?.journey;
  if (!j || kt.screen !== 'main') { if (kt.screen === 'hasil') location.reload(); return; } // tidak sengaja sampai di tujuan: mulai lagi
  if (j.time > MALAM && !j.ride) ke(terakhir);
  const tokoh = kt.stage['hero'].group, { x, z } = tokoh.position, dt = (t - tLalu) / 1000;
  if (hadap !== null) { kt.stage['heading'] = tokoh.rotation.y = hadap; kt.stage.view.face(hadap); hadap = null; }
  else if (dt > 0) catat({ t, dt, laju: j.ride ? 0 : Math.hypot(x - xLalu, z - zLalu) / dt, aturan: Math.hypot(j.vel.x, j.vel.z), x, z, badan: tokoh.rotation.y, kamera: kameraKini(t) });
  tLalu = t; xLalu = x; zLalu = z;
  if (tabrakan.group.visible && !j.ride) tabrakan.update(kt.city.plan(j.station), kt.city.grid(j.station), j.pos);
});

/** Pandangan diukur di kartu grafis dan menahan gambar sebentar, jadi di panel cukup dua kali per detik. */
function kameraKini(t: number): Kamera {
  const { x, y, z } = kt.stage.view.camera.position, j = kt.session!.journey, plan = kt.city.plan(j.station), ditampilkan = !j.ride || kt.stage.view.gliding;
  let lihat: Pandang | null = null;
  if (ditampilkan && (rekaman ? tiap && hitungan++ % tiap === 0 : panel.terbuka() && t - (pandang.at(-1)?.t ?? 0) > PANDANG_MS)) {
    lihat = penglihatan.ukur(kt.stage);
    pandang.push({ t, ok: tampak(lihat.semua) });
    while (pandang.length > PANDANG_ISI) pandang.shift();
  }
  return { x, y, z, lantai: kt.stage['hero'].group.position.y, dalam: !ditampilkan ? null : diDalam(plan, kt.stage, kt.stage.view.camera.position), tampak: lihat };
}

/** Naik lalu turun di stasiun ini lewat satu rel. Rekaman tiap langkah lewat pintu; [] kalau rel itu tidak bisa dipakai. */
function lewatPintu(rel: string): { naik: Contoh[]; turun: Contoh[] } {
  const rekam = (detik: number) => { const isi: Contoh[] = []; rekaman = isi; tiap = 1; langkah(detik, 60); rekaman = null; tiap = 0; return isi; };
  const p = kt.city.plan(stasiunKini).platforms.find((q) => q.tracks.some((t) => t.id === rel))!, track = p.tracks.find((t) => t.id === rel)!, d = kt.city.stopsAt.get(stasiunKini)!.some((s) => s.way.id === rel && !isTerminus(s)) ? keretaDi(stasiunKini, rel, 1) : null;
  if (!d) return { naik: [], turun: [] };
  taruh(stasiunKini, { pos: track.doors[4]!, yaw: track.side * (Math.PI / 2), kereta: { rel, detik: 6 } });
  langkah(1, 60);
  kt.queue({ action: 'board' });
  const naik = rekam(PINTU);
  if (d.index === 0) return { naik, turun: [] };
  kt.stage.reset();
  const s = kt.session!;
  s.journey = { ...s.journey, phase: 'riding', time: d.arr - 6, ride: { way: d.way, run: d.run, boardIndex: d.index - 1, index: d.index - 1, car: 1, alight: true, boardedAt: d.arr - 60 } };
  for (let i = 0; i < 1200 && kt.session!.journey.ride; i++) langkah(1 / 60, 60);
  return { naik, turun: rekam(PINTU) };
}

function catat(c: Contoh): void {
  rekaman?.push(c);
  contoh.push(c);
  while (contoh[0]!.t < c.t - SIMPAN_MS) contoh.shift();
  if (Math.abs(c.t - panelLalu) < PANEL_MS) return;
  panelLalu = c.t;
  const detik = contoh.filter((k) => k.t > c.t - 1000), rata = detik.reduce((s, k) => s + k.dt, 0) / detik.length, r = riak(contoh);
  panel.angka([`${c.laju.toFixed(1)} m/dtk`, r === null ? 'jalan lurus' : `${r.toFixed(1)}%`, String(Math.round(1 / rata)), `${(rata * 1000).toFixed(1)} ms (maks ${(Math.max(...detik.map((k) => k.dt)) * 1000).toFixed(0)})`, pandang.length ? `${Math.round((pandang.filter((p) => p.ok).length / pandang.length) * 100)}% dari 10 dtk` : '-'], contoh);
}

masuk(stasiunKini);
canvas.tabIndex = -1;
canvas.focus({ preventScroll: true });
/** Dipakai dev/gerak.ukur.mjs. */
Object.assign(window, { gerak: { kt, RASA, lewatPintu, masuk, ke, taruh, riak, penglihatan, titik: () => titik, rute: () => rute(kt.city.plan(stasiunKini)), ukurPandang(n: number) { tiap = n; hitungan = 0; }, jalankan(detik: number, fps: number): Contoh[] { rekaman = []; langkah(detik, fps); const hasil = rekaman; rekaman = null; return hasil; } } });
