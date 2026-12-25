import { BOARD, distance } from '../core/layout.ts';
import { type Call, type Train, callAt, upcoming } from '../core/network.ts';
import { APPROACH_SECONDS, type Night, type NightState, boardable, canAsk, currentTrain, lastChance, openCall, timeScale, trainsToNotice } from '../core/night.ts';
import { SCALE_FAST, formatClock } from '../core/time.ts';

const BOARD_RANGE = 5;

export function el<T extends HTMLElement = HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Elemen #${id} tidak ada`);
  return found as T;
}

function setText(node: HTMLElement, text: string): void { if (node.textContent !== text) node.textContent = text; }

export type Primary = { readonly action: 'board' | 'alight' | 'ask'; readonly label: string } | null;

export function primaryAction(night: Night, state: NightState): Primary {
  const train = boardable(night, state);
  if (train) return { action: 'board', label: 'Naik kereta' };
  if (canAsk(state)) return { action: 'ask', label: 'Tanya petugas' };
  const riding = currentTrain(night, state);
  const call = riding && openCall(riding, state.time);
  return call && call.station !== state.station ? { action: 'alight', label: `Turun di ${call.station}` } : null;
}

export function nearTrains(night: Night, state: NightState): { train: Train; call: Call }[] {
  if (state.phase !== 'station') return [];
  return night.trains.flatMap((train) => {
    const call = callAt(train, state.station);
    return call && train.destination !== state.station && state.time >= call.arr - APPROACH_SECONDS && state.time < call.dep ? [{ train, call }] : [];
  });
}

function announcement(night: Night, state: NightState): string {
  if (state.askUntil !== null) return 'Petugas sedang mengecek jadwal…';
  const near = nearTrains(night, state)[0];
  if (near) {
    const verb = state.time < near.call.arr ? 'masuk di' : 'siap berangkat dari';
    return `Kereta ke ${near.train.destination} ${verb} peron ${near.train.platform}`;
  }
  if (state.advice && state.time < state.advice.dep) return `Petugas: "Ke ${night.home}, peron ${state.advice.train.platform}, jam ${formatClock(state.advice.dep)}."`;
  return '';
}

function renderBoard(night: Night, state: NightState): void {
  const rows = upcoming(night.trains, state.station, state.time);
  const isLast = (train: Train) => rows.filter((r) => r.train.destination === train.destination).at(-1)?.train === train;
  const signature = `${state.station}|${rows.map((r) => r.train.id).join()}`;
  const body = el('board-rows');
  if (body.dataset.signature === signature) return;
  body.dataset.signature = signature;
  setText(el('board-station'), state.station);
  body.replaceChildren(...rows.map(({ train, call }) => {
    const row = document.createElement('tr');
    const cells = [formatClock(call.dep), train.destination, String(train.platform)].map((text) => Object.assign(document.createElement('td'), { textContent: text }));
    if (isLast(train)) cells[1]!.append(Object.assign(document.createElement('small'), { textContent: 'terakhir' }));
    row.append(...cells);
    return row;
  }));
}

function renderMap(night: Night, state: NightState): void {
  const riding = currentTrain(night, state);
  const here = riding ? riding.calls.filter((c) => c.arr <= state.time).at(-1)?.station : state.station;
  const list = el('line');
  if (list.dataset.here === here) return;
  list.dataset.here = here ?? '';
  list.replaceChildren(...night.line.map((station) => {
    const item = document.createElement('li');
    item.classList.toggle('here', station === here);
    const note = station === here ? 'kamu di sini' : station === night.home ? 'rumah' : '';
    item.append(Object.assign(document.createElement('span'), { textContent: station }), Object.assign(document.createElement('small'), { textContent: note }));
    return item;
  }));
}

function rideText(train: Train, state: NightState): string {
  const open = openCall(train, state.time);
  const next = train.calls.find((c) => c.arr > state.time);
  if (open) return `Pintu terbuka di ${open.station}. Kereta ini ke ${train.destination}.`;
  return next ? `Kereta ke ${train.destination}. Berikutnya: ${next.station}.` : '';
}

export function renderHud(night: Night, state: NightState): void {
  const playing = state.phase === 'station' || state.phase === 'riding';
  el('hud').hidden = el('actions').hidden = !playing;
  setText(el('announce'), playing ? announcement(night, state) : '');
  const riding = currentTrain(night, state);
  el('ride').hidden = !riding;
  el('board').hidden = !(state.phase === 'station' && distance(state.pos, BOARD) <= BOARD_RANGE);
  if (!playing) return;
  setText(el('home'), night.home);
  setText(el('here'), riding ? `di kereta ke ${riding.destination}` : `sekarang di ${state.station}`);
  setText(el('clock'), formatClock(state.time));
  el('speed').hidden = timeScale(night, state) !== SCALE_FAST;
  const rowsLeft = state.phase === 'station' ? lastChance(night, state.station, state.time) : null;
  el('clock').parentElement!.classList.toggle('last', rowsLeft !== null && rowsLeft - state.time < 180);
  const stamina = el('stamina');
  stamina.classList.toggle('empty', state.exhausted);
  stamina.setAttribute('aria-valuenow', String(Math.round(state.stamina * 100)));
  (stamina.firstElementChild as HTMLElement).style.transform = `scaleX(${state.stamina.toFixed(3)})`;
  if (riding) setText(el('ride-text'), rideText(riding, state));
  renderBoard(night, state);
  renderMap(night, state);
  const primary = primaryAction(night, state);
  const button = el('primary');
  button.hidden = !primary;
  if (primary && button.dataset.label !== primary.label) {
    button.dataset.label = primary.label;
    button.replaceChildren(primary.label, Object.assign(document.createElement('kbd'), { textContent: 'E' }));
  }
  const sit = el('sit');
  sit.hidden = state.phase !== 'station' || state.askUntil !== null || trainsToNotice(night, state).length > 0;
  sit.setAttribute('aria-pressed', String(state.sitting));
  setText(sit.firstChild as unknown as HTMLElement, state.sitting ? 'Berdiri ' : 'Tunggu sambil duduk ');
}
