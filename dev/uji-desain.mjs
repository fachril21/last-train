// Uji desain: bot "pembaca peta" memainkan perjalanan asli tiap tingkat lewat aturan game: ruas paling sedikit, jalan santai, berhenti membaca sebelum tiap ruas.
// Varian salah arah: sekali naik ke arah sebaliknya, turun 2 stasiun kemudian, lalu mencari jalan lagi. Bot tidak tahu gangguan atau tangga ditutup.
// Jalankan: node dev/uji-desain.mjs [jumlah]
import { STATIONS, LINES } from '../src/tokyo/data/tokyo.ts';
import { createCity, nextDeparture } from '../src/tokyo/core/city.ts';
import { createTrip } from '../src/tokyo/core/trips.ts';
import { fewestLegs } from '../src/tokyo/core/router.ts';
import { playRoute } from '../src/tokyo/core/bot.ts';
import { withClosure } from '../src/tokyo/core/tutup.ts';
import { startJourney } from '../src/tokyo/core/journey.ts';

const N = Number(process.argv[2] ?? 200), READ = 90, WRONG_STOPS = 2, t0 = performance.now(), city = createCity(STATIONS, LINES);
console.log(`${STATIONS.length} stasiun, ${LINES.length} jalur, ${city.services.length} layanan, kota siap ${(performance.now() - t0).toFixed(0)} ms`);

const search = (trip, station, time, serviceId = null) => fewestLegs(city, { origins: [{ at: { station, time, serviceId }, legs: [] }], to: trip.to, exit: trip.exit })?.legs ?? null;
/** Rencana dengan satu ruas salah arah di ruas pertama yang punya arah sebaliknya. null = tidak ada. */
function wrongWay(trip, legs) {
  for (const [i, leg] of legs.entries()) {
    const way = city.ways.find((w) => w.service === leg.way.service && w.dir === -leg.way.dir), index = way.stops.indexOf(leg.from), n = way.stops.length;
    const toIndex = way.lapRuns ? index + WRONG_STOPS : Math.min(n - 1, index + WRONG_STOPS);
    const train = toIndex > index && nextDeparture({ way, index }, leg.dep);
    if (!train) continue;
    const to = way.stops[toIndex % n], arr = train.dep + way.at[toIndex % n] - way.at[index] + (toIndex >= n ? way.lapRuns * way.service.headway : 0);
    const rest = search(trip, to, arr, way.service.id);
    if (rest) return [...legs.slice(0, i), { way, run: train.run, fromIndex: index, toIndex, from: leg.from, to, dep: train.dep, arr }, ...rest];
  }
  return null;
}
function play(trip, legs, style) {
  if (!legs) return null;
  try { return playRoute(withClosure(city, trip.closure), trip, startJourney(city, trip), legs, style); } catch (e) { console.log('  seed', trip.seed, String(e)); return null; }
}
const med = (xs) => [...xs].sort((p, q) => p - q)[Math.floor(xs.length / 2)] ?? NaN, min = (s) => (s / 60).toFixed(1), share = (rows, f) => `${Math.round((100 * rows.filter(f).length) / rows.length)}%`;
const onTime = (k) => (r) => r[k]?.phase === 'arrived' && r[k].time <= r.trip.target, KINDS = ['reader', 'wrong', 'best'];

for (const [mode, level] of [['perjalanan', 1], ['perjalanan', 2], ['perjalanan', 3], ['terakhir', 3]]) {
  const rows = [], make = [];
  for (let seed = 1; seed <= N; seed++) {
    const a = performance.now(), trip = createTrip(city, mode, seed, level);
    make.push(performance.now() - a);
    const legs = search(trip, trip.from, trip.start), wrong = wrongWay(trip, legs);
    rows.push({ trip, legs, hasWrong: wrong !== null, reader: play(trip, legs, { hurry: false, read: READ }), wrong: play(trip, wrong, { hurry: false, read: READ }), best: play(trip, trip.best.legs, { hurry: true }) });
  }
  const count = [0, 1, 2, 3].map((k) => rows.filter((r) => r.legs.length - 1 === k).length), late = (k) => min(med(rows.filter((r) => r[k]?.phase === 'arrived').map((r) => r[k].time - r.trip.target)));
  const slips = rows.filter((r) => r.hasWrong);
  console.log(`\n== ${mode} tingkat ${level} (${N})  buat perjalanan: median ${med(make).toFixed(0)} ms, maks ${Math.max(...make).toFixed(0)} ms`);
  console.log(`ganti 0/1/2/3 kali: ${count.join('/')}, ada gangguan ${share(rows, (r) => r.trip.delay)}, tangga ditutup ${share(rows, (r) => r.trip.closure)}`);
  console.log(`tepat waktu: pembaca peta ${share(rows, onTime('reader'))} (target 85%), sekali salah arah ${share(slips, onTime('wrong'))} dari ${slips.length} (target 70%), lari rute terbaik ${share(rows, onTime('best'))}`);
  console.log(`median terhadap jam janji (menit, minus = lebih awal): pembaca peta ${late('reader')}, salah arah ${late('wrong')}, terbaik ${late('best')}`);
  for (const [name, f] of [['ganti 1', (r) => r.legs.length === 2], ['ganti 2', (r) => r.legs.length === 3], ['gangguan', (r) => r.trip.delay], ['tangga ditutup', (r) => r.trip.closure], ['tanpa kejutan', (r) => !r.trip.delay && !r.trip.closure]]) {
    const some = rows.filter(f);
    if (some.length && some.length < N) console.log(`  ${name} (${some.length}): pembaca peta ${share(some, onTime('reader'))}, salah arah ${share(some.filter((r) => r.hasWrong), onTime('wrong'))}`);
  }
  const lost = rows.flatMap((r) => KINDS.filter((k) => (k !== 'wrong' || r.hasWrong) && r[k]?.phase !== 'arrived').map((k) => `${r.trip.seed} ${k} ${r[k]?.phase ?? 'gagal'}`));
  console.log(`tidak selesai: ${lost.length}${lost.length ? ` (seed ${lost.join(', ')})` : ''}`);
  console.log(`lama main nyata: pembaca peta ${min(med(rows.map((r) => r.reader?.real ?? NaN)))} menit, terbaik ${min(med(rows.map((r) => r.best?.real ?? NaN)))} menit`);
}
