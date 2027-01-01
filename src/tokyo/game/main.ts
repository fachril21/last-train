import * as THREE from 'three';
import { createAudio } from '../audio/index.ts';
import { sentenceOf } from '../audio/kalimat.ts';
import { decodeChallenge } from '../core/challenge.ts';
import { callOf, createCity } from '../core/city.ts';
import { type Input, type Journey, SKIP_LEAD, currentCall } from '../core/journey.ts';
import { findPath } from '../core/move.ts';
import { platformAt } from '../core/plan.ts';
import { LINES, STATIONS } from '../data/tokyo.ts';
import { type Point, daylight } from '../types.ts';
import { createUi } from '../ui/index.ts';
import { createSkip } from '../ui/skip.ts';
import { createSongView } from '../ui/song.ts';
import { createStickView } from '../ui/stick.ts';
import type { Mode } from '../ui/model.ts';
import { createCityView } from '../world/city/index.ts';
import { announcementFor } from './announce.ts';
import { createControls } from './controls.ts';
import { isUseful, primaryOf } from './guide.ts';
import { type Screen, type Situation, frameTime, onEscape, onLeave } from './henti.ts';
import { type Signal, Session } from './session.ts';
import type { Trip } from '../core/trips.ts';
import { Kualitas } from './kualitas.ts';
import { LatarJudul } from './latar-judul.ts';
import { crowdAt } from './place.ts';
import { between } from './sela.ts';
import { onSettings, readSettings, reducedMotion, toggleMute } from './setelan.ts';
import { siapkan } from './siapkan.ts';
import { SongPlayer } from './song-player.ts';
import { Stage } from './stage.ts';
import { dailyResult, readProgress, saveProgress } from './storage.ts';
import { trainsNow } from './trains-map.ts';
import { departureRows, moodAt, playView, rivalStation, tripCard } from './views.ts';

const STEP = 1 / 60, UI_EVERY = 0.1, CITY_TIME = 19.6 * 3600, CITY_WARM = 2; // judul tampil dulu, baru kotanya disiapkan supaya HP terbuka tanpa tersendat

const canvas = document.querySelector<HTMLCanvasElement>('#game')!, root = document.querySelector<HTMLElement>('#ui')!;
const params = new URLSearchParams(location.search), debug = params.has('debug');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.localClippingEnabled = true; // kereta dipotong di mulut terowongan bawah aula
const city = createCity(STATIONS, LINES), cityView = createCityView(STATIONS, LINES), stage = new Stage(city), audio = createAudio();
const kualitas = new Kualitas(window.devicePixelRatio, () => resize());
let screen: Screen = 'judul', session: Session | null = null, phoneOpen = false, topView = false;
let paused = false, leaving = false, stale = false; // leaving: jeda begitu pintu transisi terbuka. stale: gambar beku harus digambar ulang
let before: Journey | null = null, aim: Point = { x: 0, z: 0 }; // keadaan sebelum langkah aturan terakhir, dan arah yang ditahan pemain
let pending: Pick<Input, 'action' | 'target' | 'car'> = {}, stored = 0, sinceUi = 0, stepsHeard = 0, titleFrames = 0;

const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
const queue = (next: typeof pending) => { if (screen === 'main' && !paused && !phoneOpen && !skipView.active) pending = { ...pending, ...next }; };

const ui = createUi(root, { stations: STATIONS, lines: LINES }, {
  start: (mode, code) => begin(mode, code),
  depart, openPhone: setPhone,
  primary, wait: () => queue({ action: 'wait' }), rest: () => queue({ action: 'rest' }), changeCar: (car) => queue({ car }), ridePace: setPace, skip, toggleTop, mute: toggleMute, pause: () => { if (onEscape(situation()) === 'jeda') pause(); }, resume, unlockSound: () => audio.unlock(),
  retry: () => session && open(new Session(city, session.trip, session.mode, session.challenge)),
  next: () => begin(session?.mode === 'terakhir' ? 'terakhir' : 'perjalanan'), title: showTitle, stampSound: () => audio.stamp(),
});
const latar = new LatarJudul(stage, root.querySelector<HTMLElement>('.kt-judul-gantungan')!);
const skipView = createSkip(root.firstElementChild!);
const song = new SongPlayer(createSongView(ui.songSlot, () => song.tap()), audio);
const stickView = createStickView(root);
let touch = matchMedia('(pointer: coarse)').matches;
addEventListener('pointerdown', (e) => { touch ||= e.pointerType === 'touch'; }, { capture: true });
const controls = createControls(canvas, () => session?.journey.ride != null, () => ui.covered, {
  primary, skip, wait: () => { if (session?.journey.ride) setPace(readProgress().pace === 1 ? 5 : 1); else queue({ action: 'wait' }); }, beat: () => { if (song.active) song.tap(); else queue({ action: 'wait' }); }, phone: () => setPhone(!phoneOpen), top: toggleTop, car: (car) => queue({ car }),
  escape: () => {
    if (ui.back()) return;
    const next = onEscape(situation());
    if (next === 'tutup-hp') setPhone(false); else if (next === 'jeda') pause(); else if (next === 'lanjut') resume();
  },
  drag: (dx, dy) => { if (screen === 'main') stage.view.drag(dx, dy); },
  tap: (x, y) => { const target = screen === 'main' && session ? stage.pick(session.journey, (x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2) : null; if (target) queue({ target }); },
  stick: stickView.update,
});

function primary(): void {
  if (!session || screen !== 'main') return;
  const { city, trip, journey: j } = session;
  queue({ action: primaryOf(city, trip, j, session.canBoard(), isUseful(session.guide()))?.action ?? (j.ride ? 'alight' : 'board') });
}
function setPace(pace: 1 | 5): void { saveProgress({ ...readProgress(), pace }); }

/** Lompat ke menjelang stasiun berikutnya. Waktunya baru berpindah saat pintu transisi sudah menutup layar. */
function skip(): void {
  const j = session?.journey, trip = session?.trip;
  if (!j?.ride || !trip || skipView.active || phoneOpen || screen !== 'main') return;
  const next = callOf(j.ride.way, j.ride.run, j.ride.index + 1, trip.delay);
  if (!next || next.arr - j.time <= SKIP_LEAD) return;
  const to = city.stations.get(next.station)!;
  skipView.play({ from: names(currentCall(trip, j.ride).station), to: to.name, toKanji: to.kanji, color: j.ride.way.service.line.color }, () => { pending = { action: 'skip' }; });
}
function toggleTop(): void { if (screen !== 'main' || phoneOpen) return; topView = !topView; stage.setTop(topView); }

const situation = (): Situation => ({ screen, phoneOpen, paused, hopping: skipView.active });
/** Peta ikut tertutup dan papan stasiun buram: jeda bukan waktu membaca gratis. */
function pause(): void {
  if (!session) return;
  setPhone(false);
  paused = true; leaving = false;
  controls.release(); stickView.setVisible(false); audio.setPaused(true);
  ui.showPause({ trip: tripCard(city, session.trip, session.mode), time: session.journey.time });
}
function unpause(): void { paused = leaving = false; audio.setPaused(false); ui.showPause(null); }
function resume(): void { unpause(); focusGame(); }
function leave(): void {
  const next = onLeave(situation());
  if (next === 'jeda') pause(); else if (next === 'nanti') { leaving = true; audio.setPaused(true); }
}
addEventListener('blur', leave);
document.addEventListener('visibilitychange', () => { if (document.hidden) leave(); });

function showTitle(): void {
  screen = 'judul'; session = null; phoneOpen = false; unpause();
  song.stop(); skipView.stop(); topView = false; stage.setTop(false); stage.reset(); controls.release();
  cityView.focus(null); cityView.showRoute(null); cityView.setMarkers([]);
  ui.showPlay(null); ui.showResult(null); ui.showPhone(null);
  const p = readProgress();
  ui.showTitle({ stationCount: city.stations.size, lineCount: LINES.length, visited: p.visited.length, wins: p.wins, trips: p.trips, stamps: p.stamps.length, daily: dailyResult(today()) });
}

/** Kalimat masalah kodenya; null = perjalanan dibuka. */
function begin(mode: Mode, code?: string): string | null {
  if (latar.sedangMasuk) return null;
  const challenge = mode === 'tantangan' ? decodeChallenge(city, code ?? '') : null;
  if (mode === 'tantangan' && !challenge) return /^\s*KT1\./.test(code ?? '') ? 'Kode ini dari versi lama, perjalanannya sudah beda. Minta kode baru.' : 'Kodenya nggak kebaca. Coba salin ulang.';
  const forced = debug ? Number(params.get('seed')) : 0, level = debug ? ([1, 2, 3] as const).find((l) => String(l) === params.get('level')) : undefined;
  const next = Session.create(city, mode, challenge?.seed ?? (forced || Session.seedFor(mode, new Date())), challenge, level);
  audio.unlock(); // sekarang, selagi masih di dalam klik pemain
  if (!latar.menujuPintu(() => open(next))) open(next);
  return null;
}

function open(next: Session): void {
  unpause(); audio.unlock();
  latar.selesai();
  session = next; screen = 'rencana'; phoneOpen = true; pending = {}; stored = 0; before = null;
  stage.city = next.city;
  song.stop(); skipView.stop(); topView = false; stage.setTop(false); stage.reset(); controls.release();
  ui.showResult(null); ui.showPlay(null);
  cityView.focus([next.trip.from, next.trip.to]);
  showPhone();
}

/** Asal dan tujuan di peta kota. */
const endMarkers = (trip: Trip) => [trip.from, trip.to].map((id, i) => ({ id: String(i), station: id, color: i ? '#f08a24' : '#ffffff', label: names(id) }));

function showPhone(): void {
  if (!session || !phoneOpen) { ui.showPhone(null); return; }
  const { trip, journey, mode } = session;
  ui.showPhone({ trip: tripCard(city, trip, mode), time: journey.time, hereId: journey.ride ? null : journey.station, firstTime: session.teaches, mood: moodAt(journey.time) });
  if (screen !== 'rencana') return;
  cityView.showRoute(null); // hanya asal dan tujuan; rutenya dicari pemain
  cityView.setMarkers(endMarkers(trip));
}

function setPhone(on: boolean): void {
  if (screen !== 'main' || !session || skipView.active) return;
  phoneOpen = on;
  controls.dropStick();
  showPhone();
  if (!on) focusGame();
}

function depart(): void {
  if (!session) return;
  session.depart();
  phoneOpen = false; ui.showPhone(null);
  if (screen === 'rencana') { screen = 'main'; stage.reset(); showHud(session); audio.notify(); } // HUD tampil sekarang juga: HP yang dibuka sebelum itu mengira belum berangkat
  focusGame();
}

/** Setelah HP ditutup, tombol keyboard kembali milik game: spasi tidak boleh membuka HP lagi. */
function focusGame(): void { canvas.tabIndex = -1; canvas.focus({ preventScroll: true }); }

const names = (id: string) => city.stations.get(id)!.name;
function hear(signal: Signal): void {
  if (!session) return;
  if (signal === 'naik') controls.dropStick(); // jempol yang masih menahan analog tidak terbawa ke stasiun berikutnya
  if (signal === 'masuk') audio.trainArriving();
  else if (signal === 'pintu') audio.doorChime();
  else if (signal === 'berangkat' && !session.journey.ride) audio.departureMelody(session.journey.station);
  else if (signal === 'gangguan') audio.notify();
  else if (signal === 'gerbang') audio.ticketGate();
  const said = announcementFor(signal, session);
  if (said) { audio.announce(said); ui.toast(sentenceOf(said).id); } // suaranya Jepang, artinya di layar
}

function finish(): void {
  if (!session) return;
  screen = 'hasil'; phoneOpen = false; ui.showPhone(null); ui.showPlay(null);
  const result = session.finish(today());
  if (result.won) audio.success(); else audio.fail();
  const [mine, best] = [result.mine, result.bestLegs].map((legs) => legs.map((l) => ({ lineId: l.lineId, stops: l.stopIds })));
  cityView.focus([...new Set([session.trip.from, session.trip.to, ...[...mine!, ...best!].flatMap((l) => l.stops)])]);
  cityView.showRoute(mine!, best!);
  ui.showResult(result);
}

function play(dt: number): void {
  if (!session) return;
  stored += dt;
  while (stored >= STEP && screen === 'main') {
    stored -= STEP;
    const { right, forward } = controls.axes(), riding = session.journey.ride !== null;
    aim = riding || phoneOpen ? { x: 0, z: 0 } : stage.view.toWorld(right, forward, topView);
    before = session.journey;
    const signals = session.advance({ move: aim, run: controls.running(), pace: readProgress().pace, cheer: song.takeCheer(), ...pending }, STEP, phoneOpen);
    pending = {};
    signals.forEach(hear);
    if (session.journey.phase === 'arrived' || session.journey.phase === 'lost') finish();
  }
  if (screen !== 'main') { song.stop(); return; }
  song.update(session, dt, phoneOpen);
  const { trip, journey: j, city } = session, s = session;
  stage.update(trip, between(before, j, stored / STEP), s.guide(), () => departureRows(city, trip, j), s.ghost, aim, dt);
  const here = platformAt(city.plan(j.station), j.pos), crowd = crowdAt(city.stations.get(j.station)!.crowd, j.time);
  audio.setScene({ place: j.ride ? (j.ride.way.service.line.underground ? 'terowongan' : 'kereta') : here ? 'peron' : 'aula', crowd, night: 1 - daylight(j.time), speed: j.ride ? 1 : 0 });
  if (stage.steps !== stepsHeard) { stepsHeard = stage.steps; if (j.moving) audio.footstep(j.running); }
  sinceUi += dt;
  if (sinceUi < UI_EVERY) return;
  sinceUi = 0;
  showHud(s);
}

function showHud(s: Session): void {
  ui.showPlay(playView(s.city, s.trip, s.journey, { mode: s.mode, guide: s.guide(), opponents: s.opponents, notice: s.notice(), topView, muted: readSettings().utama === 0, learned: readProgress().learned }));
}

/** Judul: peron kalau sudah siap. Selama belum, gambar diam menutupi kanvas dan kota cukup digambar sekali. */
function title(dt: number): void {
  audio.setScene({ place: 'judul', crowd: 0, night: 0, speed: 0 });
  if (latar.maju(dt, !kualitas.ringan && !reducedMotion() && !renderer.getContext().isContextLost())) { renderer.render(stage.scene, latar.kamera); return; }
  if (titleFrames++ !== CITY_WARM) return;
  cityView.update(CITY_TIME, dt, trainsNow(city, CITY_TIME));
  renderer.render(cityView.scene, cityView.camera);
}

function overview(dt: number): void {
  const { time } = session!.journey;
  if (screen === 'hasil' && session) cityView.setMarkers([...endMarkers(session.trip), ...session.opponents.map((o) => ({ id: o.id, station: rivalStation(o, session!.journey.time), color: o.color, label: o.label }))]);
  cityView.update(time, dt, trainsNow(city, time));
  audio.setScene({ place: 'judul', crowd: 0, night: 1 - daylight(time), speed: 0 });
}

function resize(): void {
  const { mutu } = kualitas;
  stage.setMutu(mutu);
  renderer.setPixelRatio(mutu.rasio);
  renderer.setSize(innerWidth, innerHeight, false);
  stage.view.resize(innerWidth / innerHeight);
  cityView.resize(innerWidth, innerHeight);
  latar.resize(innerWidth, innerHeight);
}
addEventListener('resize', resize);
addEventListener('resize', () => { stale = true; });
canvas.addEventListener('webglcontextrestored', () => { stale = true; });

const timer = new THREE.Timer();
timer.connect(document);
renderer.setAnimationLoop((time) => {
  timer.update(time); // waktu gambarnya tampil; jam saat kode ini jalan selalu goyang
  const raw = Math.max(0, timer.getDelta()), dt = frameTime(raw, paused);
  if (leaving && !skipView.active) pause();
  if (paused && !stale) return; // gambar terakhir tetap di layar
  stale = false;
  if (screen === 'main') kualitas.ukur(raw); // di judul tidak: lambatnya sebagian karena stasiun sedang disiapkan
  if (paused) { renderer.render(stage.scene, stage.view.camera); return; }
  if (screen === 'judul') { title(dt); return; }
  if (screen === 'main') play(dt); else overview(dt);
  const walking = screen === 'main' && !phoneOpen && session !== null && !session.journey.ride;
  stickView.setVisible(touch && walking);
  stickView.setQuiet(song.active);
  if (walking) stickView.setTired(session!.journey.exhausted);
  if (screen === 'main') renderer.render(stage.scene, stage.view.camera);
  else renderer.render(cityView.scene, cityView.camera);
});

resize();
onSettings((s) => { stale = true; audio.setVolumes(s); kualitas.setQuality(s.kualitas); });
showTitle();
void siapkan(renderer, stage, city, () => paused);
if (debug) Object.assign(window, { kt: { get session() { return session; }, get screen() { return screen; }, get ratio() { return kualitas.mutu.rasio; }, get paused() { return paused; }, renderer, stage, latar, get city() { return session?.city ?? city; }, song, queue, choose: depart, answer: () => session?.answer(), pathTo: (to: Point) => (session ? findPath(city.grid(session.journey.station), session.journey.pos, to) : []) } });
