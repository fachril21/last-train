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
import { type Signal, Session } from './session.ts';
import { crowdAt } from './place.ts';
import { between } from './sela.ts';
import { SongPlayer } from './song-player.ts';
import { Stage } from './stage.ts';
import { readProgress, saveProgress } from './storage.ts';
import { trainsNow } from './trains-map.ts';
import { departureRows, moodAt, playView, rivalView, tripCard } from './views.ts';

const STEP = 1 / 60, MAX_FRAME = 0.1, UI_EVERY = 0.1, TITLE_TIME = 19.6 * 3600, TITLE_SPEED = 30, SLOW_FRAME = 0.026;
type Screen = 'judul' | 'rencana' | 'main' | 'hasil';

const canvas = document.querySelector<HTMLCanvasElement>('#game')!, root = document.querySelector<HTMLElement>('#ui')!;
const params = new URLSearchParams(location.search), debug = params.has('debug');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.localClippingEnabled = true; // kereta dipotong di mulut terowongan bawah aula
let ratio = Math.min(window.devicePixelRatio, 1.5);
const city = createCity(STATIONS, LINES), cityView = createCityView(STATIONS, LINES), stage = new Stage(city), audio = createAudio();
let screen: Screen = 'judul', session: Session | null = null, phoneOpen = false, topView = false, muted = false;
let before: Journey | null = null, aim: Point = { x: 0, z: 0 }; // keadaan sebelum langkah aturan terakhir, dan arah yang ditahan pemain
let pending: Pick<Input, 'action' | 'target' | 'car'> = {}, stored = 0, sinceUi = 0, titleTime = TITLE_TIME, stepsHeard = 0, slow = 0;

const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
const queue = (next: typeof pending) => { if (screen === 'main' && !phoneOpen && !skipView.active) pending = { ...pending, ...next }; };

const ui = createUi(root, { stations: STATIONS, lines: LINES }, {
  start: (mode, code) => begin(mode, code),
  chooseRoute, replan: () => { session?.replan(); showPhone(); }, openPhone: setPhone,
  primary, wait: () => queue({ action: 'wait' }), rest: () => queue({ action: 'rest' }), changeCar: (car) => queue({ car }), help: () => { if (session) session.help = true; }, ridePace: setPace, skip, toggleTop, mute: toggleMute,
  retry: () => session && open(new Session(city, session.trip, session.mode, session.challenge)),
  next: () => begin(session?.mode === 'terakhir' ? 'terakhir' : 'perjalanan'), title: showTitle,
});
const skipView = createSkip(root.firstElementChild!);
const song = new SongPlayer(createSongView(ui.songSlot, () => song.tap()), audio);
const stickView = createStickView(root);
let touch = matchMedia('(pointer: coarse)').matches;
addEventListener('pointerdown', (e) => { touch ||= e.pointerType === 'touch'; }, { capture: true });
const controls = createControls(canvas, () => session?.journey.ride != null, {
  primary, skip, wait: () => { if (session?.journey.ride) setPace(readProgress().pace === 1 ? 5 : 1); else queue({ action: 'wait' }); }, beat: () => { if (song.active) song.tap(); else queue({ action: 'wait' }); }, phone: () => setPhone(!phoneOpen), top: toggleTop, car: (car) => queue({ car }),
  escape: () => { if (phoneOpen && screen === 'main') setPhone(false); },
  drag: (dx, dy) => { if (screen === 'main') stage.view.drag(dx, dy); },
  tap: (x, y) => { const target = screen === 'main' && session ? stage.pick(session.journey, (x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2) : null; if (target) queue({ target }); },
  stick: stickView.update,
});

function primary(): void {
  if (!session || screen !== 'main') return;
  queue({ action: session.journey.ride ? 'alight' : 'board' });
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
function toggleMute(): void { muted = !muted; audio.setMuted(muted); }

function showTitle(): void {
  screen = 'judul'; session = null; phoneOpen = false;
  song.stop(); skipView.stop(); stage.reset(); controls.release();
  cityView.focus(null); cityView.showRoute(null); cityView.setMarkers([]);
  ui.showPlay(null); ui.showResult(null); ui.showPhone(null);
  const p = readProgress();
  ui.showTitle({ stationCount: city.stations.size, lineCount: LINES.length, visited: p.visited.length, wins: p.wins, trips: p.trips, stamps: p.stamps.length, dailyDone: p.daily === today() });
}

function begin(mode: Mode, code?: string): void {
  const challenge = mode === 'tantangan' ? decodeChallenge(city, code ?? '') : null;
  if (mode === 'tantangan' && !challenge) { ui.toast('Kodenya nggak kebaca. Coba salin ulang.'); return; }
  const forced = debug ? Number(params.get('seed')) : 0;
  open(Session.create(city, mode, challenge?.seed ?? (forced || Session.seedFor(mode, new Date())), challenge));
}

function open(next: Session): void {
  audio.unlock();
  session = next; screen = 'rencana'; phoneOpen = true; pending = {}; stored = 0; before = null;
  stage.city = next.city;
  song.stop(); skipView.stop(); topView = false; stage.setTop(false); stage.reset(); controls.release();
  requestAnimationFrame(() => requestAnimationFrame(() => stage.prewarm(renderer))); // setelah layar HP tampil
  ui.showResult(null); ui.showPlay(null);
  cityView.focus([next.trip.from, next.trip.to]);
  showPhone();
}

function showPhone(): void {
  if (!session || !phoneOpen) { ui.showPhone(null); return; }
  const { trip, journey, mode, legs, routes } = session, chosen = routes.findIndex((r) => r.legs[0]?.way.id === legs[0]?.way.id && r.legs.length === legs.length);
  ui.showPhone({ trip: tripCard(city, trip, mode), time: journey.time, hereId: journey.station, routes: session.routeCards(), chosen: legs.length && chosen >= 0 ? String(chosen) : null, firstTime: readProgress().trips === 0, help: session.help, mood: moodAt(journey.time) });
  if (screen !== 'rencana') return;
  cityView.showRoute(session.routeCards()[0]?.legs.map((l) => ({ lineId: l.lineId, stops: l.stopIds })) ?? null);
  cityView.setMarkers([trip.from, trip.to].map((id, i) => ({ id: String(i), station: id, color: i ? '#f08a24' : '#ffffff', label: city.stations.get(id)!.name })));
}

function setPhone(on: boolean): void {
  if (screen !== 'main' || !session || skipView.active) return;
  phoneOpen = on;
  controls.dropStick();
  if (on) { session.replan(); if (!session.routes.length) ui.toast('HP nggak nemu rute dari sini.'); }
  showPhone();
  if (!on) focusGame();
}

function chooseRoute(id: string): void {
  if (!session?.choose(id)) return;
  phoneOpen = false; ui.showPhone(null);
  if (screen === 'rencana') { screen = 'main'; stage.reset(); audio.notify(); }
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
  cityView.focus([...new Set(session.journey.marks.map((m) => m.station)), session.trip.to]);
  cityView.showRoute(result.mine.map((l) => ({ lineId: l.lineId, stops: l.stopIds })));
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
  const learned = readProgress().learned;
  ui.showPlay(playView(city, trip, j, { mode: s.mode, guide: s.guide(), opponents: s.opponents, notice: s.notice(), topView, muted, learned, help: s.help }));
}

function overview(dt: number): void {
  if (screen === 'judul') titleTime += dt * TITLE_SPEED;
  const time = screen === 'judul' ? titleTime : session!.journey.time;
  if (screen === 'hasil' && session) cityView.setMarkers(session.opponents.map((o) => { const v = rivalView(city, o, session!.journey.time); return { id: v.id, station: v.stationId, color: v.color, label: v.label }; }));
  cityView.update(time, dt, trainsNow(city, time));
  audio.setScene({ place: 'judul', crowd: 0, night: 1 - daylight(time), speed: 0 });
}

function resize(): void {
  renderer.setPixelRatio(ratio);
  renderer.setSize(innerWidth, innerHeight, false);
  stage.view.resize(innerWidth / innerHeight);
  cityView.resize(innerWidth, innerHeight);
}
addEventListener('resize', resize);

/** Turunkan resolusi kalau perangkat tidak kuat, sebelum pemain merasakannya terlalu lama. */
function adapt(raw: number): void {
  slow = raw > SLOW_FRAME && raw < 0.2 ? slow + 1 : Math.max(0, slow - 0.5);
  if (slow > 45 && ratio > 0.75) { ratio = Math.max(0.75, ratio - 0.25); slow = 0; resize(); }
}

const timer = new THREE.Timer();
timer.connect(document);
renderer.setAnimationLoop((time) => {
  timer.update(time); // waktu gambarnya tampil; jam saat kode ini jalan selalu goyang
  const raw = Math.max(0, timer.getDelta()), dt = Math.min(raw, MAX_FRAME);
  adapt(raw);
  if (screen === 'main') play(dt); else overview(dt);
  const walking = screen === 'main' && !phoneOpen && session !== null && !session.journey.ride;
  stickView.setVisible(touch && walking);
  stickView.setQuiet(song.active);
  if (walking) stickView.setTired(session!.journey.exhausted);
  if (screen === 'main') renderer.render(stage.scene, stage.view.camera);
  else renderer.render(cityView.scene, cityView.camera);
});

resize();
showTitle();
if (debug) Object.assign(window, { kt: { get session() { return session; }, get screen() { return screen; }, get ratio() { return ratio; }, renderer, stage, get city() { return session?.city ?? city; }, song, queue, choose: chooseRoute, pathTo: (to: Point) => (session ? findPath(city.grid(session.journey.station), session.journey.pos, to) : []) } });
