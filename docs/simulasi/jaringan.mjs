// Simulasi kasar jaringan kereta: menguji angka desain SEBELUM game dibuat.
// Jalankan: node docs/simulasi/jaringan.mjs   (tanpa dependensi, hasil selalu sama)
// Semua waktu dalam menit game sejak 00:00. Jaringan dan peluang salah bot adalah asumsi.

const LINES = {
  hoshi:  { stops: ['Kaze', 'Mori', 'Chuo', 'Hana', 'Kita', 'Hoshi'], headway: 10, last: 1442, express: ['Kaze', 'Chuo', 'Kita', 'Hoshi'] },
  minato: { stops: ['Umi', 'Shio', 'Chuo', 'Ichi', 'Take'], headway: 9, last: 1446, express: ['Umi', 'Chuo', 'Take'] },
  yama:   { stops: ['Take', 'Ishi', 'Kita', 'Mine'], headway: 12, last: 1438 },
  kawa:   { stops: ['Shio', 'Mori', 'Ichi', 'Ishi', 'Hana'], headway: 11, last: 1440 },
};
const HOME = 'Hoshi'; // rumah Dimas, tujuan tetap di mode cerita
const HOP = 3, EXPRESS_HOP = 2, DWELL = 0.5;
const WALK_START = 3, WALK_TRANSFER = 3, WALK_EXIT = 2;
const FIRST = 1320, NIGHTS = 400;

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeTrain(line, id, stops, all, depart, kind) {
  let t = depart;
  const calls = [];
  for (let i = 0; i < all.length; i++) {
    if (i > 0) t += kind === 'express' ? EXPRESS_HOP : HOP;
    if (!stops.includes(all[i])) continue;
    calls.push({ station: all[i], arr: t, dep: t + DWELL });
    t += DWELL;
  }
  return { id, line, kind, calls };
}

function buildTimetable() {
  const trains = [];
  for (const [line, def] of Object.entries(LINES)) {
    for (const all of [def.stops, [...def.stops].reverse()]) {
      const dir = all.at(-1);
      let n = 0;
      for (let d = def.last; d >= FIRST; d -= def.headway, n++) {
        trains.push(makeTrain(line, `${line}>${dir}@${d}`, all, all, d, 'local'));
        if (def.express && n % 2 === 1) {
          const e = d + 4;
          trains.push(makeTrain(line, `${line}>${dir}@${e}x`, def.express, all, e, 'express'));
        }
      }
    }
  }
  return trains;
}
const TRAINS = buildTimetable();
const STATIONS = [...new Set(Object.values(LINES).flatMap((l) => l.stops))];

// Rute tiba paling awal. ready = siap di peron; pindah kereta butuh WALK_TRANSFER.
function plan(from, home, ready) {
  const best = new Map([[from, { t: ready, legs: [] }]]);
  const done = new Set();
  for (;;) {
    let cur = null;
    for (const [s, v] of best) if (!done.has(s) && (!cur || v.t < cur.v.t)) cur = { s, v };
    if (!cur) return null;
    if (cur.s === home) return cur.v;
    done.add(cur.s);
    for (const tr of TRAINS) {
      const i = tr.calls.findIndex((c) => c.station === cur.s);
      if (i < 0 || tr.calls[i].dep < cur.v.t) continue;
      for (const c of tr.calls.slice(i + 1)) {
        const t = c.station === home ? c.arr : c.arr + WALK_TRANSFER;
        if (!best.has(c.station) || t < best.get(c.station).t) {
          best.set(c.station, { t, legs: [...cur.v.legs, { tr, from: cur.s, to: c.station, board: tr.calls[i].dep, arr: c.arr, wait: tr.calls[i].dep - cur.v.t }] });
        }
      }
    }
  }
}

function latestStart(from, home) {
  for (let t = 1500; t >= FIRST; t--) if (plan(from, home, t + WALK_START)) return t;
  return null;
}

// Rute "peta saja": jumlah pindah paling sedikit, tanpa peduli jadwal.
function mapRoute(from, home) {
  const queue = [{ s: from, legs: [] }], seen = new Set([from]);
  while (queue.length) {
    const { s, legs } = queue.shift();
    if (s === home) return legs;
    for (const [line, def] of Object.entries(LINES)) {
      if (!def.stops.includes(s)) continue;
      for (const to of def.stops) if (!seen.has(to)) { seen.add(to); queue.push({ s: to, legs: [...legs, { line, from: s, to }] }); }
    }
  }
  return null;
}

function nextTrain(line, from, to, t) {
  return TRAINS.filter((tr) => tr.line === line).map((tr) => {
    const i = tr.calls.findIndex((c) => c.station === from), j = tr.calls.findIndex((c) => c.station === to);
    return i >= 0 && j > i && tr.calls[i].dep >= t ? { dep: tr.calls[i].dep, arr: tr.calls[j].arr } : null;
  }).filter(Boolean).sort((a, b) => a.dep - b.dep)[0];
}

// Bot: usesTimetable = pakai jadwal; errorRate = peluang salah naik per keberangkatan.
// Salah naik: turun di pemberhentian berikutnya, lalu cari rute lagi dari sana.
function playBot(from, home, start, { usesTimetable, errorRate }, rng) {
  let s = from, t = start + WALK_START;
  for (let step = 0; step < 14; step++) {
    if (s === home) return true;
    if (rng() < errorRate) {
      const wrong = TRAINS.map((tr) => ({ tr, i: tr.calls.findIndex((c) => c.station === s) }))
        .filter(({ tr, i }) => i >= 0 && i < tr.calls.length - 1 && tr.calls[i].dep >= t)
        .sort((a, b) => a.tr.calls[a.i].dep - b.tr.calls[b.i].dep).slice(0, 4);
      if (!wrong.length) return false;
      const { tr, i } = wrong[Math.floor(rng() * wrong.length)];
      s = tr.calls[i + 1].station; t = tr.calls[i + 1].arr + WALK_TRANSFER;
      continue;
    }
    if (usesTimetable) {
      const leg = plan(s, home, t)?.legs[0];
      if (!leg) return false;
      s = leg.to; t = leg.arr + WALK_TRANSFER;
    } else {
      const want = mapRoute(s, home)[0];
      const ride = nextTrain(want.line, want.from, want.to, t);
      if (!ride) return false;
      s = want.to; t = ride.arr + WALK_TRANSFER;
    }
  }
  return false;
}

const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const pct = (n, d) => `${Math.round((100 * n) / d)}%`;

const pairs = STATIONS.flatMap((a) => STATIONS.map((b) => [a, b])).filter(([a, b]) => a !== b && mapRoute(a, b).length >= 2);
console.log(`pasangan asal-tujuan dengan minimal 1 transit: ${pairs.length}`);
const pick = mulberry32(20261225);
const nights = Array.from({ length: NIGHTS }, () => pairs[Math.floor(pick() * pairs.length)]).map(([from, home]) => ({ from, home, latest: latestStart(from, home) }));

console.log(`stasiun ${STATIONS.length}, jalur ${Object.keys(LINES).length}, kereta ${TRAINS.length}, malam ${nights.length}, tanpa solusi ${nights.filter((n) => n.latest === null).length}`);

const BOTS = { 'jadwal, 0% salah': { usesTimetable: true, errorRate: 0 }, 'jadwal, 10% salah': { usesTimetable: true, errorRate: 0.1 }, 'jadwal, 25% salah': { usesTimetable: true, errorRate: 0.25 }, 'peta saja, 10% salah': { usesTimetable: false, errorRate: 0.1 }, 'peta saja, 25% salah': { usesTimetable: false, errorRate: 0.25 } };
const SLACKS = [0, 5, 10, 15, 20, 30];
console.log('\nPeluang sampai rumah per kelonggaran waktu (menit game)');
console.log(['bot'.padEnd(22), ...SLACKS.map((s) => String(s).padStart(5))].join(''));
for (const [name, bot] of Object.entries(BOTS)) {
  const row = SLACKS.map((slack) => {
    const rng = mulberry32(7);
    return pct(nights.filter((n) => playBot(n.from, n.home, n.latest - slack, bot, rng)).length, nights.length).padStart(5);
  });
  console.log([name.padEnd(22), ...row].join(''));
}

console.log('\nDurasi satu malam (median, kelonggaran 15)');
const parts = nights.map((n) => {
  const p = plan(n.from, n.home, n.latest - 15 + WALK_START);
  const ride = p.legs.reduce((a, l) => a + l.arr - l.board, 0), wait = p.legs.reduce((a, l) => a + l.wait, 0);
  return { ride, wait, walk: WALK_START + WALK_TRANSFER * (p.legs.length - 1) + WALK_EXIT, legs: p.legs.length };
});
const m = Object.fromEntries(['ride', 'wait', 'walk', 'legs'].map((k) => [k, median(parts.map((p) => p[k]))]));
console.log('menit game', m);
function real(walkScale, waitScale, rideScale) {
  const rows = parts.map((p) => ({ w: (p.walk * 60) / walkScale, i: (p.wait * 60) / waitScale + (p.ride * 60) / rideScale }));
  return `total ${(median(rows.map((r) => r.w + r.i)) / 60).toFixed(1)} menit nyata, porsi pasif ${Math.round(100 * median(rows.map((r) => r.i / (r.w + r.i))))}%`;
}
console.log('skala 1:5 terus           ', real(5, 5, 5));
console.log('1:5 jalan, 1:20 naik      ', real(5, 5, 20));
console.log('1:5 jalan, 1:20 naik+tunggu', real(5, 20, 20));

console.log('\nPilihan rute (kelonggaran 15): berapa jalur+arah pertama yang tetap sampai rumah');
const options = nights.map((n) => {
  const ready = n.latest - 15 + WALK_START, firsts = new Set();
  for (const tr of TRAINS) {
    const i = tr.calls.findIndex((c) => c.station === n.from);
    if (i < 0 || tr.calls[i].dep < ready) continue;
    for (const c of tr.calls.slice(i + 1)) if (c.station === n.home || plan(c.station, n.home, c.arr + WALK_TRANSFER)) firsts.add(`${tr.line}>${tr.calls.at(-1).station}`);
  }
  return firsts.size;
});
console.log(`minimal 2 pilihan: ${pct(options.filter((o) => o >= 2).length, options.length)}, median ${median(options)}`);

console.log('\nMampir ambil stempel sebelum pulang ke Hoshi (menit game yang dikorbankan, 2 menit di tempat stempel)');
const detours = [];
for (const from of STATIONS.filter((s) => s !== HOME)) {
  const direct = latestStart(from, HOME);
  for (const via of STATIONS.filter((s) => s !== HOME && s !== from)) {
    let t = direct;
    for (; t >= FIRST; t--) { const a = plan(from, via, t + WALK_START); if (a && plan(via, HOME, a.t + 2)) break; }
    detours.push(direct - t);
  }
}
detours.sort((a, b) => a - b);
const q = (f) => detours[Math.floor(f * (detours.length - 1))];
console.log(`kombinasi ${detours.length}: p25 ${q(0.25)}, median ${q(0.5)}, p75 ${q(0.75)}, maks ${q(1)}`);
for (const s of SLACKS.slice(1)) console.log(`kelonggaran ${String(s).padStart(2)}: ${pct(detours.filter((d) => d <= s).length, detours.length)} stempel masih terkejar`);
