import * as THREE from 'three';
import { MALAM_1 } from './content/malam-1.ts';
import { doors, nearest, platformAt, snapToFloor } from './core/layout.ts';
import { type NightState, boardable, createNight, currentTrain, initialState, lastChance, openCall, step } from './core/night.ts';
import { clock, formatClock } from './core/time.ts';
import { chimeClosing, chimeDoorsOpen, chimeLost, chimeWin, unlockAudio } from './ui/chime.ts';
import { createControls } from './ui/controls.ts';
import { el, nearTrains, primaryAction, renderHud } from './ui/hud.ts';
import { exportLog, logEnd, logStart } from './ui/playlog.ts';
import { createWorld } from './world/world.ts';

const STEP = 1 / 60;
const MAX_FRAME = 0.25;
const CLOSING_SECONDS = 12;

const params = new URLSearchParams(location.search);
const debug = params.has('debug');
// ?debug&jam=23:58 memulai lebih telat, untuk uji cepat.
const lateStart = debug ? params.get('jam') : null;
const night = createNight(lateStart ? { ...MALAM_1, startTime: clock(lateStart) } : MALAM_1);
const canvas = el<HTMLCanvasElement>('game');
const world = createWorld(canvas, night);
const dialog = el<HTMLDialogElement>('dialog');
let state: NightState = initialState(night);
let running = false;
let accumulator = 0;

const controls = createControls(el('run'), {
  primary() { const next = running && primaryAction(night, state); if (next) controls.queue({ action: next.action }); },
  sit() { if (running) controls.queue({ action: 'sit' }); },
  map() { if (running) toggleMap(Boolean(el('map').hidden)); },
});

function toggleMap(open: boolean): void {
  el('map').hidden = !open;
  el('map-button').setAttribute('aria-expanded', String(open));
}

function start(): void {
  unlockAudio();
  dialog.close();
  state = initialState(night);
  accumulator = 0;
  controls.clear();
  world.reset();
  toggleMap(false);
  running = true;
  logStart();
}

function show(title: string, text: string, facts: readonly (readonly [string, string])[], button: string, hint: string): void {
  el('dialog-title').textContent = title;
  el('dialog-text').textContent = text;
  el('dialog-facts').replaceChildren(...facts.flatMap(([term, value]) => [Object.assign(document.createElement('dt'), { textContent: term }), Object.assign(document.createElement('dd'), { textContent: value })]));
  el('dialog-go').textContent = button;
  el('dialog-hint').textContent = hint;
  el('copy').hidden = facts.length === 0;
  dialog.showModal();
  el('dialog-go').focus();
}

function finish(): void {
  running = false;
  toggleMap(false);
  logEnd(state);
  if (state.phase === 'won') {
    chimeWin();
    const lastTrain = Math.max(...night.trains.flatMap((t) => t.calls.filter((c) => c.station === night.home && t.destination === night.home).map((c) => c.arr)));
    const spare = Math.floor((lastTrain - state.time) / 60);
    show('Sampai rumah', spare > 0 ? `Kamu tiba ${spare} menit sebelum kereta terakhir.` : 'Kamu naik kereta terakhir. Nyaris!', facts(), 'Main lagi', '');
    return;
  }
  chimeLost();
  const reason = state.lostReason === 'salah-arah'
    ? `Kamu terdampar di ${state.station}. Kereta yang kamu naiki menjauh dari ${night.home}.`
    : `Kereta terakhir ke ${night.home} sudah berangkat dari ${state.station}.`;
  show('Ketinggalan kereta', reason, facts(), 'Ulangi malam ini', '');
}

function facts(): (readonly [string, string])[] {
  return [['Jam', formatClock(state.time)], ['Salah naik', `${state.stats.wrongTrains} kali`], ['Tanya petugas', `${state.stats.asks} kali`]];
}

/** Bunyi pintu, dihitung dari perubahan antar langkah. */
function sounds(before: NightState, after: NightState): void {
  const riding = currentTrain(night, after);
  const calls = riding ? [openCall(riding, after.time)].flatMap((c) => c ?? []) : nearTrains(night, after).map((n) => n.call);
  for (const call of calls) {
    if (before.time < call.arr && after.time >= call.arr) chimeDoorsOpen();
    if (before.time < call.dep - CLOSING_SECONDS && after.time >= call.dep - CLOSING_SECONDS) chimeClosing();
  }
}

canvas.addEventListener('pointerdown', (event) => {
  if (!running || event.button !== 0) return;
  if (!el('map').hidden) { toggleMap(false); return; }
  const pick = world.pick(event.clientX, event.clientY);
  const target = pick?.kind === 'floor' ? snapToFloor(pick.point) : null;
  if (target) controls.queue({ target });
  if (pick?.kind !== 'train' || state.phase !== 'station') return;
  if (boardable(night, state)?.platform === pick.platform) controls.queue({ action: 'board' });
  else if (platformAt(state.pos) === pick.platform) controls.queue({ target: nearest(state.pos, doors(pick.platform)) });
});
el('primary').addEventListener('click', () => { const next = running && primaryAction(night, state); if (next) controls.queue({ action: next.action }); });
el('sit').addEventListener('click', () => controls.queue({ action: 'sit' }));
el('map-button').addEventListener('click', () => toggleMap(Boolean(el('map').hidden)));
el('dialog-go').addEventListener('click', start);
dialog.addEventListener('cancel', (event) => event.preventDefault());
// Chrome tetap menutup dialog pada Esc kedua; tanpa ini permainan macet di layar kosong.
dialog.addEventListener('close', () => { if (!running && !dialog.open) dialog.showModal(); });
el('copy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(exportLog()); el('dialog-hint').textContent = 'Data uji tersalin. Tempel di chat ke pembuat game.'; }
  catch { el('dialog-hint').textContent = 'Browser menolak menyalin. Coba lagi lewat Chrome atau Edge.'; }
});

const timer = new THREE.Timer();
timer.connect(document);
world.renderer.setAnimationLoop(() => {
  timer.update();
  const dt = Math.min(Math.max(timer.getDelta(), 0), MAX_FRAME);
  if (running) {
    accumulator += dt;
    while (accumulator >= STEP && running) {
      accumulator -= STEP;
      const next = step(night, state, controls.take(), STEP);
      sounds(state, next);
      state = next;
      if (state.phase === 'won' || state.phase === 'lost') finish();
    }
  }
  renderHud(night, state);
  if (!running) { el('hud').hidden = true; el('actions').hidden = true; el('board').hidden = true; }
  world.render(state, dt);
});

if (debug) {
  Object.assign(window, { debugState: () => ({ ...state, jam: formatClock(state.time), kesempatan: lastChance(night, state.station, state.time) }), debugRenderer: world.renderer });
}
show('Kereta Terakhir', `Rumahmu di ${night.home}. Sampai di sana sebelum kereta terakhir lewat.`, [], 'Mulai', 'Klik lantai atau WASD untuk jalan, Shift untuk lari, E untuk naik.');
