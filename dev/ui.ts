import { mulberry32 } from '../src/tokyo/core/rng.ts';
import type { Line, LinePattern, Station } from '../src/tokyo/types.ts';
import { createUi } from '../src/tokyo/ui/index.ts';
import type { Actions, LegView, PlayView, ResultView, RouteView, TripCard } from '../src/tokyo/ui/model.ts';

/** Halaman uji: ?layar=judul|hp|main|tunggu|kereta|hasil|kalah&jam=siang. window.uji dipakai skrip Playwright. */
type City = { readonly stations: readonly Station[]; readonly lines: readonly Line[] };
const PATTERNS: readonly LinePattern[] = ['polos', 'putus', 'titik', 'ganda', 'silang'];
const SYLLABLES = ['shi', 'naka', 'mura', 'kawa', 'oka', 'taka', 'yama', 'hashi', 'mizu', 'moto', 'saka', 'matsu'];

function fakeCity(): City {
  const rng = mulberry32(7), stations: Station[] = [], lines: Line[] = [];
  const add = (lat: number, lon: number): string => {
    const near = stations.find((s) => Math.hypot(s.lat - lat, s.lon - lon) < 0.006);
    if (near) return near.id;
    const word = () => SYLLABLES[Math.floor(rng() * SYLLABLES.length)]!, raw = word() + word() + (rng() > 0.7 ? `-${word()}${word()}` : ''), id = `${raw}-${stations.length}`;
    stations.push({ id, name: raw[0]!.toUpperCase() + raw.slice(1), kanji: '中村橋', lat, lon, crowd: rng(), district: 'Gang sempit, kedai mi, dan toko buku bekas.' });
    return id;
  };
  for (let i = 0; i < 28; i++) {
    const loop = i === 0, turn = rng() * Math.PI, n = 14 + Math.floor(rng() * 14), stops: string[] = [];
    for (let j = 0; j < n; j++) {
      const t = (j / (n - 1)) * 2 - 1, r = loop ? 0.055 : t * 0.19, a = loop ? (j / n) * Math.PI * 2 : turn + Math.sin(t * 3 + i) * 0.35;
      const id = add(35.69 + Math.sin(a) * r + (loop ? 0 : Math.sin(i * 9) * 0.03), 139.74 + Math.cos(a) * r * 1.2 + (loop ? 0 : Math.cos(i * 5) * 0.03));
      if (!stops.includes(id)) stops.push(id);
    }
    lines.push({ id: `l${i}`, letter: i < 24 ? String.fromCharCode(65 + i) : `X${i - 23}`, name: `Jalur Uji ${i}`, color: `#${[0, 8, 4].map((k) => { const x = (k + ((i * 137) % 360) / 30) % 12; return Math.round(255 * (0.45 - 0.33 * Math.max(-1, Math.min(x - 3, 9 - x, 1)))).toString(16).padStart(2, '0'); }).join('')}`, pattern: PATTERNS[i % 5]!, stops, loop, underground: i % 2 === 0, headway: 5 });
  }
  return { stations, lines };
}

async function loadCity(): Promise<City> {
  const found = Object.values(import.meta.glob<{ STATIONS: readonly Station[]; LINES: readonly Line[] }>('../src/tokyo/data/tokyo.ts'))[0];
  if (!found || new URLSearchParams(location.search).has('palsu')) return fakeCity();
  const { STATIONS, LINES } = await found();
  return { stations: STATIONS, lines: LINES };
}

const T0 = 22 * 3600 + 11 * 60, params = new URLSearchParams(location.search);
const { stations, lines } = await loadCity(), byId = new Map(stations.map((s) => [s.id, s]));

function legOn(line: Line, from: number, to: number, dep: number): LegView {
  const ids = from < to ? line.stops.slice(from, to + 1) : line.stops.slice(to, from + 1).reverse(), name = (id: string) => byId.get(id)!.name;
  return { lineId: line.id, letter: line.letter, lineName: line.name, color: line.color, kind: line.rapidStops ? 'cepat' : 'lokal', toward: name(line.stops[from < to ? line.stops.length - 1 : 0]!), from: name(ids[0]!), to: name(ids[ids.length - 1]!), stopIds: ids, dep, arr: dep + ids.length * 130, trackNumber: 3 };
}
/** Rantai jalur acak yang benar-benar tersambung. */
function chain(seed: number, count: number): readonly LegView[] {
  const legs: LegView[] = [], used = new Set<string>();
  let line = lines[seed % lines.length]!, at = 1, time = T0 + 240;
  for (let i = 0; i < count; i++) {
    used.add(line.id);
    const options = line.stops.map((id, k) => ({ k, next: lines.find((l) => !used.has(l.id) && l.stops.includes(id)), id })).filter((o) => Math.abs(o.k - at) > 2 && o.next);
    const pick = options[Math.floor(options.length / 2)], to = i === count - 1 || !pick ? Math.min(line.stops.length - 1, at + 7) : pick.k;
    if (to !== at) legs.push(legOn(line, at, to, time));
    if (!pick?.next || i === count - 1) break;
    time = legs[legs.length - 1]!.arr + 260; line = pick.next; at = line.stops.indexOf(pick.id);
  }
  return legs;
}
const legsA = chain(0, 3), legsB = chain(0, 2), legsC = chain(0, 4), last = legsA[legsA.length - 1]!;
const route = (id: string, legs: readonly LegView[], tags: readonly string[], warning: string | null = null): RouteView => {
  const arrive = legs[legs.length - 1]!.arr + 180;
  return { id, arrive, minutes: Math.round((arrive - T0) / 60), transfers: legs.length - 1, walkMinutes: 9, fare: 420, tags, legs, warning };
};
const routes = [route('a', legsA, ['Paling cepat']), route('b', legsB, ['Ganti paling sedikit', 'Paling murah']), route('c', legsC, [], 'Ganti kereta di stasiun kedua cuma ada 3 menit.')];
const here = byId.get(legsA[0]!.stopIds[0]!)!, longest = [...stations].sort((a, b) => b.name.length - a.name.length)[0]!, isLong = params.has('panjang');
const goal = isLong ? longest : byId.get(last.stopIds[last.stopIds.length - 1]!)!;
const trip: TripCard = { mode: params.get('layar') === 'kalah' ? 'terakhir' : 'perjalanan', from: here, to: goal, start: T0, exit: 'timur', deadline: params.has('batas') ? T0 + 5400 : null };

const base: PlayView = {
  trip, time: T0 + 60, target: routes[0]!.arrive, place: isLong ? longest.name : here.name, placeKanji: isLong ? longest.kanji : here.kanji, where: 'aula',
  step: { text: `Peron 3, arah ${legsA[0]!.toward}`, detail: 'Turun tangga di sayap selatan. Berangkat 22:15', color: legsA[0]!.color, letter: legsA[0]!.letter },
  speed: 5, stamina: 0.55, spirit: 0.4, help: false, pace: 1, exhausted: false, primary: 'Turun ke peron', canWait: true, waiting: false, riding: null, notice: null, topView: false, muted: false,
  rivals: [{ id: '1', label: 'Rute HP', color: '#8fb4ff', stationName: here.name, status: 'menunggu kereta' }, { id: '2', label: 'Dimas', color: '#ffb35c', stationName: legsA[0]!.to, status: 'ganti jalur' }],
};
const riding: PlayView = { ...base, where: 'kereta', primary: 'Bersiap turun', speed: 60, notice: 'Jalur ini telat sekitar 4 menit karena pemeriksaan rel.', step: { ...base.step, text: `Turun di ${legsA[0]!.to}`, detail: '4 stasiun lagi. Pindah gerbong biar dekat tangga' },
  riding: { line: legsA[0]!.lineName, color: legsA[0]!.color, letter: legsA[0]!.letter, kind: 'cepat', toward: legsA[0]!.toward, next: byId.get(lines[0]!.stops[3]!)!.name, car: 1, cars: 4, alighting: params.has('turun'), nearExitCar: 3,
    stops: lines[0]!.stops.slice(0, 14).map((id, i) => ({ name: byId.get(id)!.name, time: T0 + i * 130, passed: i < 3 })) } };
const lost = params.get('layar') === 'kalah';
const result: ResultView = { trip, won: !lost, lost, title: lost ? 'Kereta terakhir sudah lewat' : 'Lu ngalahin HP', summary: lost ? 'Lu berhenti dua stasiun sebelum tujuan. Tinggal cari kopi dan tunggu pagi.' : 'Pindah lebih awal di stasiun kedua ternyata menghemat satu kereta penuh.', arrive: routes[0]!.arrive - 240, target: routes[0]!.arrive, best: routes[0]!.arrive - 420, mine: legsA, bestLegs: legsB,
  losses: [{ text: `Menunggu di ${last.from}, kereta sebelumnya baru saja lewat`, minutes: 3 }, { text: 'Naik gerbong yang jauh dari tangga', minutes: 1 }], shareText: `Kereta Terakhir\n${here.name} ke ${goal.name}\n4 menit lebih cepat dari HP`, challengeCode: `KT1-${'7f3a9c2e_shibuya.kichijoji-'.repeat(9)}`, visited: 48, totalStations: stations.length, stamps: { total: 12, fresh: [{ name: 'Ueno', kanji: '上野' }] }, learned: [`Gerbong 4 paling dekat tangga di ${last.from}`, 'Peron 1 dan 2 berseberangan, pindahnya cuma 1 menit'] };

function paintCity(): void {
  const canvas = document.querySelector('canvas')!, g = canvas.getContext('2d')!, rng = mulberry32(3), day = params.get('jam') === 'siang', w = canvas.width = 1440, height = canvas.height = 900;
  const sky = g.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, day ? '#4c93d9' : '#070b1e'); sky.addColorStop(1, day ? '#cfe6f5' : '#4a3560');
  g.fillStyle = sky; g.fillRect(0, 0, w, height);
  for (let i = 0; i < 240; i++) {
    const x = rng() * w, top = 260 + rng() * 420, bw = 24 + rng() * 60;
    g.fillStyle = day ? `hsl(210 12% ${62 + rng() * 25}%)` : `hsl(228 38% ${9 + rng() * 10}%)`; g.fillRect(x, top, bw, height);
    g.fillStyle = day ? '#7f93a8' : '#ffd58a';
    for (let y = top + 8; y < height; y += 13) for (let a = x + 5; a < x + bw - 5; a += 9) if (rng() > 0.62) g.fillRect(a, y, 4, 5);
  }
}
paintCity();

const calls: string[] = [];
const log = (name: string) => (...args: readonly unknown[]) => { calls.push([name, ...args].join(':')); };
const actions = Object.fromEntries(['start', 'chooseRoute', 'replan', 'openPhone', 'primary', 'wait', 'changeCar', 'run', 'toggleTop', 'mute', 'retry', 'next', 'title'].map((n) => [n, log(n)])) as unknown as Actions;
const ui = createUi(document.querySelector<HTMLElement>('#app')!, { stations, lines }, actions);
const phone = (playing: boolean) => ui.showPhone({ trip, time: T0, hereId: here.id, routes, chosen: playing ? 'a' : null, firstTime: !playing, mood: "Jam berangkat kerja: kereta ke pusat kota penuh.", help: params.has('bantu') });
const screens: Readonly<Record<string, () => void>> = {
  judul: () => ui.showTitle({ stationCount: stations.length, lineCount: lines.length, visited: 48, wins: 7, trips: 19, stamps: 12, dailyDone: true }),
  hp: () => phone(false), main: () => ui.showPlay(base), tunggu: () => ui.showPlay({ ...base, where: 'peron', waiting: true, primary: null, exhausted: true, stamina: 0.05, topView: true, muted: true, notice: 'Jalur ini telat sekitar 4 menit.' }),
  kereta: () => ui.showPlay(riding), hasil: () => ui.showResult(result), kalah: () => ui.showResult(result),
};
screens[params.get('layar') ?? 'judul']?.();
Object.assign(window, { uji: { ui, calls, screens, phone, base, riding, result } });
