// Ukur rasa gerak di game yang asli lewat dev/gerak.html, dengan tombol keyboard dan jam buatan supaya hasilnya sama di komputer mana pun.
// Jalankan: node dev/gerak.ukur.mjs [stasiun] [alamat]   (server harus sudah hidup). Angka "sebelum": docs/rencana-gerak.md.
import { chromium } from '@playwright/test';
const [stasiun = 'shinjuku', url = 'http://127.0.0.1:5173'] = process.argv.slice(2), mulai = Date.now(), JALAN = 3.4;
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } }), galat = new Set(), tabel = [];
page.on('pageerror', (e) => galat.add(e.message));
const catat = (Ukuran, Sebelum, Sekarang, Target) => tabel.push({ Ukuran, Sebelum, Sekarang, Target });
const jalankan = (detik, fps = 60) => page.evaluate(([d, f]) => gerak.jalankan(d, f), [detik, fps]);
const tahan = async (tombol, detik, fps) => { for (const t of tombol) await page.keyboard.down(t); const isi = await jalankan(detik, fps); for (const t of tombol) await page.keyboard.up(t); return isi; };
const jurnal = () => page.evaluate(() => { const { pos, ride, station, phase } = gerak.kt.session.journey; return { ...pos, ride: ride !== null, station, phase }; });
const ke = async (id, geser = {}) => { await page.evaluate(([i, g]) => { const t = gerak.titik().find((x) => x.id === i); gerak.taruh(gerak.kt.session.journey.station, { ...t, pos: { x: t.pos.x + (g.x ?? 0), z: t.pos.z + (g.z ?? 0) } }); }, [id, geser]); await jalankan(0.2); return jurnal(); };
const persen = (v) => `${v.toFixed(1)}%`, ms = (v) => `${Math.round(v * 1000)} ms`, cm = (v) => `${(v * 100).toFixed(1)} cm`;

await page.goto(`${url}/dev/gerak.html`);
await page.waitForFunction(() => window.gerak, null, { timeout: 40000 });
await page.evaluate((s) => { gerak.masuk(s); gerak.ke('ramai'); }, stasiun);
await page.waitForTimeout(800);
await page.keyboard.down('KeyW'); await page.waitForTimeout(1800);
const hidup = await page.locator('.uji-angka dd').allTextContents(); await page.keyboard.up('KeyW');
catat('Riak jalan, jam sungguhan', '-', `${hidup[1]} di ${hidup[2]} fps`, '< 2%');
await page.evaluate(() => { gerak.kt.renderer.render = () => {}; }); // yang diukur letaknya, bukan gambarnya
const denah = await page.evaluate(() => { const p = gerak.kt.city.plan(gerak.kt.session.journey.station), pilar = p.props.find((q) => q.kind === 'pilar' && q.y === 0).rect; return { gerbang: p.gates.barat, z0: p.exitHall.barat.z0, pilar, tepi: p.platforms[0].area.x0, stasiun: p.station.id }; });

const SEBELUM = { 30: ['0%', '300 ms'], 60: ['0%', '150 ms'], 155: ['59%', '63 ms'], 300: ['-', '-'] };
for (const fps of [30, 60, 155, 300]) {
  await ke('ramai');
  const lari = await tahan(['ShiftLeft', 'KeyW'], 2, fps), laju = lari.slice(Math.round(fps * 0.6)).map((c) => c.laju);
  catat(`Riak lari lurus, ${fps} fps`, SEBELUM[fps][0], `${persen(((Math.max(...laju) - Math.min(...laju)) / 6) * 100)} (${Math.min(...laju).toFixed(2)}..${Math.max(...laju).toFixed(2)} m/dtk)`, '< 2%');
}
for (const fps of [30, 60, 155, 300]) {
  await ke('ramai'); await tahan(['KeyW'], 0.6, fps);
  const balik = await tahan(['KeyS'], 1, fps), akhir = balik.at(-1).badan, sisa = balik.map((c) => Math.abs(Math.atan2(Math.sin(c.badan - akhir), Math.cos(c.badan - akhir)))), batas = Math.PI * 0.1, i = sisa.findIndex((s) => s < batas);
  catat(`Putar balik 90% sejak tombol S, ${fps} fps`, SEBELUM[fps][1], ms((i + (sisa[i - 1] - batas) / (sisa[i - 1] - sisa[i])) / fps), 'sama, selisih < 5%');
}
await ke('ramai');
const maju = await tahan(['KeyW'], 1, 300), rem = await jalankan(0.6, 300), diam = rem.findIndex((c) => c.laju < 0.05), ujung = rem.at(-1);
catat('Diam ke 90% laju jalan', '33 ms', ms((maju.findIndex((c) => c.laju > JALAN * 0.9) + 1) / 300), 'sekitar 110-125 ms');
catat('Lepas tombol sampai diam', 'seketika', `${ms((diam < 0 ? rem.length : diam + 1) / 300)}, meluncur ${cm(Math.hypot(ujung.x - maju.at(-1).x, ujung.z - maju.at(-1).z))}`, 'sekitar 80-100 ms');

let lolos = 0; const gagal = [];
for (let i = 0; i < 12; i++) {
  const z = 3 + (9 * (i + 0.5)) / 12, awal = await ke('gerbang', { z: z - 7.9 });
  await tahan(['KeyW'], 2.2); if ((await jurnal()).x < denah.gerbang - 0.5) lolos++; else gagal.push((awal.z - denah.z0).toFixed(2));
}
catat('Jalan lurus ke deret gerbang', '22%', `${lolos} dari 12${gagal.length ? `, gagal di ${gagal}` : ''}`, '95%');
const celah = [];
for (let i = 0; i < 6; i++) { await ke('tepi', { x: i * 0.031 }); await tahan(['ShiftLeft', 'KeyW'], 1); celah.push((await jurnal()).x - 0.3 - denah.tepi); }
catat('Celah ke tepi saat lari', '5 cm', `rata ${cm(celah.reduce((a, b) => a + b) / 6)}, terbesar ${cm(Math.max(...celah))}`, '< 1 cm');
let belok = 0;
for (let i = 0; i < 6; i++) { await ke('tiang', { z: -0.05 + i * 0.05 }); await tahan(['KeyW'], 2.2); if ((await jurnal()).x < denah.pilar.x0 - 0.5) belok++; }
catat('Menyerempet sudut tiang', '-', `${belok} dari 6 lolos`, '6 dari 6');
for (const [id, nama] of [['turun', 'Lari turun tangga'], ['naik', 'Lari naik tangga']]) {
  const a = await ke(id), isi = await tahan(['ShiftLeft', 'KeyW'], 3.5), b = await jurnal(), tetap = isi.slice(40, 170).map((c) => c.laju);
  catat(nama, '-', `${Math.abs(b.z - a.z).toFixed(1)} m dalam 3,5 dtk, laju ${Math.min(...tetap).toFixed(2)}..${Math.max(...tetap).toFixed(2)}`, 'sekitar 20 m, rata');
}
await ke('kereta'); await tahan(['KeyW'], 0.7); await page.keyboard.press('KeyE'); await jalankan(0.1);
catat('Naik di pintu terbuka (E)', '-', (await jurnal()).ride ? 'naik' : 'GAGAL', 'naik');
const asal = denah.stasiun;
await jalankan(2);
await page.evaluate(() => { const s = gerak.kt.session, j = s.journey, { way, run, index } = j.ride; s.journey = { ...j, time: way.phase + run * way.service.headway + way.at[index + 1] - 41 }; });
await page.keyboard.press('KeyE'); await jalankan(3);
const turun = await jurnal(); await tahan(['KeyW'], 1); const sesudah = await jurnal();
catat('Turun di stasiun berikutnya', '-', !turun.ride && turun.station !== asal ? `turun di ${turun.station}, lalu jalan ${Math.hypot(sesudah.x - turun.x, sesudah.z - turun.z).toFixed(1)} m` : 'GAGAL', 'turun, bisa jalan');
await page.evaluate((s) => gerak.masuk(s), stasiun); await ke('datang');
const pintu = await page.evaluate(() => { const s = gerak.kt.session; let n = 0; const asli = s.journey; while (!s.canBoard() && n < 600) { n++; s.journey = { ...s.journey, time: s.journey.time + 5 / 60 }; } s.journey = asli; return n / 60; });
await jalankan(pintu - 0.1); await page.keyboard.press('KeyE'); await jalankan(0.3);
catat('E ditekan 0,1 dtk sebelum pintu buka', 'hilang', (await jurnal()).ride ? 'naik' : 'hilang', 'naik');

// Kamera: jalan lewat aula, tangga, peron, dan depan toko. "Sebelum" diukur dengan cara yang sama sebelum kamera diperbaiki.
const KAMERA = { gotokuji: ['475 cm', '3611 dari 7440', '93%'], mejiro: ['475 cm', '3090 dari 7740', '89%'], shinjuku: ['475 cm', '8178 dari 22500', '94%'], asakusa: ['475 cm', '367 dari 10980', '92%'] }, DETIK_RUTE = 45;
for (const [id, [loncat, dalam, terlihat]] of Object.entries(KAMERA)) {
  const h = await page.evaluate(([s, detik]) => {
    gerak.masuk(s); gerak.ke('gerbang'); gerak.jalankan(0.3, 60); gerak.ukurPandang(10);
    const h = { jauh: 0, dalam: 0, gambar: 0, tampak: 0, ukur: 0 }; let lalu = null;
    for (const target of gerak.rute()) {
      gerak.kt.queue({ target });
      do for (const c of gerak.jalankan(0.5, 60)) {
        const k = c.kamera, geser = lalu ? Math.hypot(k.x - lalu.kamera.x, k.y - lalu.kamera.y, k.z - lalu.kamera.z) - Math.hypot(c.x - lalu.x, k.lantai - lalu.kamera.lantai, c.z - lalu.z) : 0;
        h.jauh = Math.max(h.jauh, geser); h.gambar++; if (k.dalam) h.dalam++; if (k.tampak) { h.ukur++; if (k.tampak.semua >= 0.5) h.tampak++; } lalu = c;
      } while (gerak.kt.session.journey.path.length && h.gambar < detik * 60);
      if (h.gambar >= detik * 60) break;
    }
    gerak.ukurPandang(0);
    return h;
  }, [id, DETIK_RUTE]);
  catat(`Geser kamera terbesar per gambar, ${id}`, loncat, cm(h.jauh), '< 10 cm');
  catat(`Kamera di dalam benda, ${id}`, dalam, `${h.dalam} dari ${h.gambar} gambar`, '0');
  catat(`Badan atas pemain terlihat, ${id}`, terlihat, `${((h.tampak / h.ukur) * 100).toFixed(0)}% dari ${h.ukur} titik`, '>= 95%');
}

// Melangkah lewat pintu kereta: tiap gambar diperiksa, di kedua sisi peron. "Sebelum": geseran lama yang mencampur letak dan arah terpisah.
for (const id of Object.keys(KAMERA)) {
  const h = await page.evaluate((s) => {
    gerak.masuk(s);
    const sisi = {}, h = { pintu: 0, gambar: 0, luar: 0, tutup: 0, dalam: 0 };
    for (const t of gerak.kt.city.plan(s).platforms.flatMap((p) => p.tracks)) {
      if (sisi[t.side]) continue;
      const r = gerak.lewatPintu(t.id);
      if (!r.naik.length || !r.turun.length) continue;
      sisi[t.side] = true;
      for (const { kamera: { tampak, dalam } } of [...r.naik, ...r.turun]) { if (!tampak) continue; h.gambar++; if (!tampak.diLayar) h.luar++; if (tampak.semua < 0.5) h.tutup++; if (dalam && dalam !== 'kereta') h.dalam++; }
      h.pintu += 2;
    }
    return h;
  }, id);
  catat(`Naik dan turun, ${id}`, 'keluar layar 25 dari 72 saat berbalik', `${h.pintu} kali: keluar layar ${h.luar}, tertutup ${h.tutup}, di dalam benda ${h.dalam} dari ${h.gambar} gambar`, h.pintu === 4 ? '4 kali, semua 0' : '4 kali (kurang rel), semua 0');
}

console.table(tabel); if (galat.size) console.log('ERROR', [...galat].join('\n'));
console.log(`Stasiun ${stasiun}, selesai dalam ${((Date.now() - mulai) / 1000).toFixed(0)} detik`);
await browser.close();
