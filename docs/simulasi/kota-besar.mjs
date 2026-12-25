// Simulasi kasar kota besar: apakah jaringan yang lebih besar memberi pilihan rute yang lebih menarik?
// Jalankan: node docs/simulasi/kota-besar.mjs   (tanpa dependensi, hasil selalu sama)
// Kota dibuat acak dengan bentuk mirip Tokyo: satu jalur lingkar, jalur yang menembus pusat, satu busur luar.
// Kecepatan, jarak kereta, dan waktu transit adalah ASUMSI, bukan data operator. Semua waktu dalam menit game.

const PAIRS = 300, NEAR = 5, HURRY = 0.5, DELAY = 12;
const SIZES = [
  { name: 'kecil', radials: 4, radius: 8 },
  { name: 'sedang', radials: 9, radius: 14 },
  { name: 'besar', radials: 18, radius: 22 },
];

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildCity({ radials, radius }, seed) {
  const rng = mulberry32(seed), stations = [], lines = [];
  // Titik yang jatuh dekat stasiun lama memakai stasiun itu: di situlah transit terbentuk.
  const stationAt = (x, y) => {
    let best = -1, d = 0.55;
    stations.forEach((s, i) => { const e = Math.hypot(s.x - x, s.y - y); if (e < d) { d = e; best = i; } });
    return best >= 0 ? best : stations.push({ x, y }) - 1;
  };
  const addLine = (name, points, loop, express) => {
    const stops = points.map(([x, y]) => stationAt(x, y)).filter((s, i, all) => s !== all[i - 1]);
    lines.push({ name, stops: loop ? [...stops, stops[0]] : stops, express });
  };
  const ring = (r, n, from = 0, to = 1) => Array.from({ length: n }, (_, i) => { const a = 2 * Math.PI * (from + ((to - from) * i) / n); return [r * Math.cos(a), r * Math.sin(a)]; });
  const core = Math.min(5, radius / 2);
  addLine('Lingkar', ring(core, Math.round(core * 5)), true, false);
  if (radials > 6) addLine('Busur', ring(radius * 0.6, Math.round(radius * 1.6), 0.05, 0.75), false, true);
  for (let i = 0; i < radials; i++) {
    const a = (Math.PI * (i + rng() * 0.6)) / radials, bend = (rng() - 0.5) * 1.2, shift = (rng() - 0.5) * core * 1.4, points = [];
    for (let t = -radius * (0.6 + rng() * 0.4); t < radius * (0.6 + rng() * 0.05); t += Math.abs(t) < core ? 1 : 1.6) {
      const b = a + (t > 0 ? bend : 0);
      points.push([t * Math.cos(b) - shift * Math.sin(a), t * Math.sin(b) + shift * Math.cos(a)]);
    }
    addLine(`J${i + 1}`, points, false, i % 3 !== 2);
  }
  const degree = stations.map((_, s) => lines.filter((l) => l.stops.includes(s)).length);
  const services = [];
  for (const line of lines) for (const stops of [line.stops, [...line.stops].reverse()]) {
    const picks = [stops.map((_, i) => i)];
    if (line.express) picks.push(stops.map((_, i) => i).filter((i) => i === 0 || i === stops.length - 1 || degree[stops[i]] > 1 && i % 2 === 0 || i % 5 === 0));
    picks.forEach((idx, kind) => {
      const at = [0];
      for (let k = 1; k < idx.length; k++) {
        let km = 0;
        for (let i = idx[k - 1]; i < idx[k]; i++) km += Math.hypot(stations[stops[i]].x - stations[stops[i + 1]].x, stations[stops[i]].y - stations[stops[i + 1]].y);
        at.push(at[k - 1] + (km * 60) / (kind ? 70 : 50) + 0.7);
      }
      services.push({ line: line.name, kind, stops: idx.map((i) => stops[i]), at, headway: kind ? 10 + Math.floor(rng() * 5) : 4 + Math.floor(rng() * 5), offset: rng() * 10 });
    });
  }
  const at = stations.map(() => []);
  services.forEach((s, si) => s.stops.forEach((st, pos) => { if (pos < s.stops.length - 1) at[st].push([si, pos]); }));
  const walk = degree.map((d) => Math.min(7, 1.5 + d)); // makin besar stasiunnya, makin jauh transitnya
  return { stations, lines, services, at, degree, walk };
}

const nextDeparture = (s, pos, t) => { const first = s.offset + s.at[pos]; return first + Math.ceil(Math.max(0, t - first) / s.headway - 1e-9) * s.headway; };

// Rute tiba paling awal. skip = jalur yang dihindari, speed = pengali waktu transit, late = jalur -> menit telat.
function route(city, from, to, start, { skip = new Set(), speed = 1, late = null, legCost = 0 } = {}) {
  const best = new Map([[from, 0]]), info = new Map([[from, { t: start, legs: [] }]]), done = new Set();
  for (;;) {
    let cur = -1, c = Infinity;
    for (const [s, v] of best) if (!done.has(s) && v < c) { c = v; cur = s; }
    if (cur < 0) return null;
    const { t, legs } = info.get(cur);
    if (cur === to) return { t, legs };
    done.add(cur);
    const ready = t + city.walk[cur] * speed;
    for (const [si, pos] of city.at[cur]) {
      const s = city.services[si];
      if (skip.has(s.line)) continue;
      const dep = nextDeparture(s, pos, ready) + (late?.line === s.line ? late.minutes : 0);
      for (let k = pos + 1; k < s.stops.length; k++) {
        const arr = dep + s.at[k] - s.at[pos], cost = arr - start + legCost * (legs.length + 1), st = s.stops[k];
        if (done.has(st) || cost >= (best.get(st) ?? Infinity)) continue;
        best.set(st, cost);
        info.set(st, { t: arr, legs: [...legs, { si, line: s.line, kind: s.kind, from: cur, to: st, pos, end: k, dep, arr }] });
      }
    }
  }
}

const signature = (r) => r.legs.map((l) => l.line).join('>');

// Rute lain yang masuk akal: hindari satu atau dua jalur dari rute yang sudah ditemukan.
function alternatives(city, from, to, start) {
  const first = route(city, from, to, start), found = new Map([[signature(first), first]]);
  let bans = [new Set()], frontier = [first];
  for (let depth = 0; depth < 2; depth++) {
    const next = [], nextBans = [];
    frontier.forEach((r, i) => { for (const line of new Set(r.legs.map((l) => l.line))) {
      const skip = new Set([...bans[i], line]), alt = route(city, from, to, start, { skip });
      if (!alt) continue;
      next.push(alt); nextBans.push(skip);
      const old = found.get(signature(alt));
      if (!old || alt.t < old.t) found.set(signature(alt), alt);
    } });
    frontier = next; bans = nextBans;
  }
  return [...found.values()].sort((a, b) => a.t - b.t);
}

// Jalankan urutan kereta yang sama persis, dengan gangguan.
function follow(city, r, start, late) {
  let t = start;
  for (const l of r.legs) {
    const s = city.services[l.si];
    const dep = nextDeparture(s, l.pos, t + city.walk[l.from]) + (late.line === l.line ? late.minutes : 0);
    t = dep + s.at[l.end] - s.at[l.pos];
  }
  return t;
}

const pct = (n, all) => `${Math.round((100 * n) / all)}%`;
const quantile = (xs, q) => [...xs].sort((a, b) => a - b)[Math.floor(q * (xs.length - 1))];

function measure(size) {
  const city = buildCity(size, 7), rng = mulberry32(99), n = city.stations.length;
  const m = { near: [], total: [], legs: [], simple: 0, simpleLoss: [], change: 0, hurry: 0, hurryGain: [], replan: 0, replanGain: [], lines: new Set(), ride: [], idle: [] };
  let done = 0;
  while (done < PAIRS) {
    const from = Math.floor(rng() * n), to = Math.floor(rng() * n), start = 600 + rng() * 60;
    if (Math.hypot(city.stations[from].x - city.stations[to].x, city.stations[from].y - city.stations[to].y) < size.radius * 0.5) continue;
    const alts = alternatives(city, from, to, start), best = alts[0];
    if (best.legs.length < 2) continue;
    done++;
    const near = alts.filter((r) => r.t - best.t <= NEAR);
    m.near.push(near.length); m.total.push(best.t - start); m.legs.push(best.legs.length);
    best.legs.forEach((l) => m.lines.add(l.line));
    const ride = best.legs.reduce((a, l) => a + l.arr - l.dep, 0), walk = best.legs.reduce((a, l) => a + city.walk[l.from], 0);
    m.ride.push(ride); m.idle.push(best.t - start - ride - walk);
    const simple = route(city, from, to, start, { legCost: 1000 }); // cara baca peta paling gampang: pindah sesedikit mungkin
    if (simple.t - best.t > 1) { m.simple++; m.simpleLoss.push(simple.t - best.t); }
    if (signature(route(city, from, to, start + 7)) !== signature(best)) m.change++;
    const fast = route(city, from, to, start, { speed: HURRY });
    const saved = best.t - fast.t - city.walk[from] * (1 - HURRY);
    if (saved > 2) { m.hurry++; m.hurryGain.push(saved); }
    const late = { line: best.legs[Math.floor(rng() * best.legs.length)].line, minutes: DELAY };
    const gain = follow(city, best, start, late) - route(city, from, to, start, { late }).t;
    if (gain > 2) { m.replan++; m.replanGain.push(gain); }
  }
  const med = (xs) => quantile(xs, 0.5).toFixed(0);
  const hubs = city.degree.filter((d) => d > 1).length;
  // Skala waktu dari rencana: jalan 1:5, menunggu dan naik 1:20.
  const real = (r) => m.total.map((t, i) => (t - m.ride[i] - m.idle[i]) / 5 + m.idle[i] / 20 + m.ride[i] / r);
  console.log(`\n== ${size.name}: ${n} stasiun, ${city.lines.length} jalur, ${hubs} stasiun transit, ${(n * (n - 1)).toLocaleString('id-ID')} pasangan asal-tujuan`);
  console.log(`lama perjalanan (menit game)          median ${med(m.total)}, p90 ${quantile(m.total, 0.9).toFixed(0)}, kereta per perjalanan ${med(m.legs)} (p90 ${quantile(m.legs, 0.9)})`);
  console.log(`lama main (menit nyata)               kereta 1:20 median ${quantile(real(20), 0.5).toFixed(1)}, p90 ${quantile(real(20), 0.9).toFixed(1)}; kereta 1:60 median ${quantile(real(60), 0.5).toFixed(1)}, p90 ${quantile(real(60), 0.9).toFixed(1)}`);
  console.log(`rute berbeda yang selisihnya <=${NEAR} menit   median ${med(m.near)}; minimal 2: ${pct(m.near.filter((x) => x > 1).length, PAIRS)}; minimal 3: ${pct(m.near.filter((x) => x > 2).length, PAIRS)}`);
  console.log(`rute "pindah paling sedikit" kalah     ${pct(m.simple, PAIRS)} kasus, median rugi ${med(m.simpleLoss)} menit`);
  console.log(`berangkat 7 menit lebih telat          rute terbaik berubah di ${pct(m.change, PAIRS)} kasus`);
  console.log(`transit 2x lebih cepat (lari, gerbong) menang >2 menit di ${pct(m.hurry, PAIRS)} kasus, median ${med(m.hurryGain)} menit`);
  console.log(`satu jalur telat ${DELAY} menit             cari rute baru menang >2 menit di ${pct(m.replan, PAIRS)} kasus, median ${med(m.replanGain)} menit`);
}

for (const size of SIZES) measure(size);
