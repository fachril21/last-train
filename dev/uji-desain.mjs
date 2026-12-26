// Uji desain: bot santai (ikut HP) dan bot gesit (rute terbaik) memainkan perjalanan asli lewat aturan game.
// Jalankan: node dev/uji-desain.mjs [jumlah]
import { STATIONS, LINES } from '../src/tokyo/data/tokyo.ts';
import { createCity } from '../src/tokyo/core/city.ts';
import { createTrip } from '../src/tokyo/core/trips.ts';
import { phoneRoutes } from '../src/tokyo/core/router.ts';
import { playRoute } from '../src/tokyo/core/bot.ts';
import { withClosure } from '../src/tokyo/core/tutup.ts';
import { startJourney } from '../src/tokyo/core/journey.ts';

const N = Number(process.argv[2] ?? 60), t0 = performance.now(), city = createCity(STATIONS, LINES);
console.log(`${STATIONS.length} stasiun, ${LINES.length} jalur, ${city.services.length} layanan, kota siap ${(performance.now() - t0).toFixed(0)} ms`);
for (const mode of ['perjalanan', 'terakhir']) {
  const rows = [], make = [];
  for (let seed = 1; seed <= N; seed++) {
    const a = performance.now(), trip = createTrip(city, mode, seed);
    make.push(performance.now() - a);
    const phone = phoneRoutes(city, { origins: [{ at: { station: trip.from, time: trip.start, serviceId: null }, legs: [] }], to: trip.to, exit: trip.exit });
    const play = (legs, hurry) => { try { return playRoute(withClosure(city, trip.closure), trip, startJourney(city, trip), legs, { hurry }); } catch { return null; } };
    rows.push({ trip, phone, calm: play(phone[0].legs, false), calmFast: play(phone[0].legs, true), best: play(trip.best.legs, true) });
  }
  const med = (xs) => [...xs].sort((p, q) => p - q)[Math.floor(xs.length / 2)] ?? NaN, pct = (f) => `${Math.round((100 * rows.filter(f).length) / N)}%`;
  const wins = (k) => pct((r) => r[k]?.phase === 'arrived' && r[k].time < r.trip.target), min = (s) => (s / 60).toFixed(1);
  console.log(`\n== ${mode} (${N})  buat perjalanan: median ${med(make).toFixed(0)} ms, maks ${Math.max(...make).toFixed(0)} ms`);
  console.log(`transit median ${med(rows.map((r) => r.trip.best.legs.length - 1))}, 2+ pilihan di HP ${pct((r) => r.phone.length > 1)}, ada gangguan ${pct((r) => r.trip.delay)}, tangga ditutup ${pct((r) => r.trip.closure)}`);
  console.log(`rute HP beda dari rute terbaik: ${pct((r) => r.phone[0].legs.map((l) => l.way.service.line.id).join() !== r.trip.best.legs.map((l) => l.way.service.line.id).join())}`);
  console.log(`selisih HP - terbaik: median ${min(med(rows.map((r) => r.trip.target - r.trip.best.arrive)))} menit`);
  console.log(`menang lawan HP: santai ikut HP ${wins('calm')}, lari ikut HP ${wins('calmFast')}, lari rute terbaik ${wins('best')}`);
  for (const [band, from, to] of [['pagi', 6, 9.6], ['siang', 9.6, 16.6], ['sore', 16.6, 20], ['malam', 20, 30]]) {
    const some = rows.filter((r) => r.trip.start / 3600 >= from && r.trip.start / 3600 < to), p = (k) => `${Math.round((100 * some.filter((r) => r[k]?.phase === 'arrived' && r[k].time < r.trip.target).length) / some.length)}%`;
    if (some.length) console.log(`  ${band} (${some.length}): santai ${p('calm')}, lari ${p('calmFast')}, terbaik ${p('best')}`);
  }
  console.log(`tidak selesai: ${rows.filter((r) => [r.calm, r.calmFast, r.best].some((j) => j?.phase !== 'arrived')).length} perjalanan`);
  for (const r of rows) for (const k of ['calm', 'calmFast', 'best']) if (r[k]?.phase !== 'arrived') console.log('  seed', r.trip.seed, k, r[k]?.phase);
  console.log(`lama main nyata (lari, rute terbaik): median ${min(med(rows.map((r) => r.best?.real ?? NaN)))} menit; santai ${min(med(rows.map((r) => r.calm?.real ?? NaN)))} menit`);
}
