// node dev/hasil.shots.mjs : foto layar hasil dan kedua rute di kota 3D, siang dan malam (server Vite di port 5173)
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';

const out = 'test-results/mekanik/tahap2', only = process.argv[2] ?? ''; mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] }), logs = [];
for (const [width, height] of [[1440, 900], [1024, 768]]) {
  const page = await browser.newPage({ viewport: { width, height } });
  page.on('console', (m) => { if (m.type() === 'error') logs.push(m.text().slice(0, 900)); });
  page.on('pageerror', (e) => logs.push(e.message));
  const shot = (name) => page.screenshot({ path: `${out}/${name}-${width}.png` });
  for (const kind of ['beda', 'sama', 'sejajar', 'ekspres', 'pendek', 'kosong']) for (const [jam, t] of [['siang', 12], ['malam', 22]]) {
    const name = `kota-${kind}-${jam}`;
    if (!name.includes(only)) continue;
    await page.goto(`http://localhost:5173/dev/kota.html?v=rute&cepat=${kind}&t=${t}&awal=8`);
    await page.waitForFunction(() => window.kota?.ready, null, { timeout: 20000 });
    await shot(name);
  }
  for (const jam of ['siang', 'malam']) {
    if (!`hasil-${jam}`.includes(only)) continue;
    await page.goto(`http://localhost:5173/dev/ui.html?layar=hasil&jam=${jam}`);
    await page.waitForTimeout(900);
    await shot(`hasil-${jam}`);
    await page.getByRole('button', { name: 'Lihat di peta' }).click();
    await shot(`hasil-peta-${jam}`);
  }
  if ('game'.includes(only)) for (const [kind, seed] of [['sama', 15], ['beda', 0]]) {
    await page.goto(`http://localhost:5173/?debug&level=${kind === 'sama' ? 1 : 3}&seed=${seed || 21}`);
    await page.getByRole('button', { name: /Perjalanan/ }).click();
    await page.evaluate(() => window.kt.choose());
    // Langsung ke gerbang tujuan. 'beda': pemain seolah menjalani rute yang baru paling cepat di jam lain.
    const info = await page.evaluate((kind) => {
      const s = window.kt.session, start = s.journey, name = (r) => r.legs.map((l) => l.way.service.line.id).join('+'), first = s.bestFromHere(); let route = first;
      for (let k = 1; kind === 'beda' && k < 60 && name(route) === name(first); k++) { s.journey = { ...start, time: start.time + k * 240 }; route = s.bestFromHere() ?? route; }
      const { gates, exitHall } = window.kt.city.plan(s.trip.to), { legs } = route;
      s.journey = { ...start, phase: 'station', ride: null, waiting: false, station: s.trip.to, time: legs.at(-1).arr + 60, pos: { x: gates.barat - 0.5, z: exitHall.barat.z0 + 7.5 }, path: [], ridden: legs.map((leg) => ({ leg, reachedPlatform: leg.dep - 60, car: 1 })), marks: [...start.marks, ...legs.map((l) => ({ time: l.arr, station: l.to }))] };
      return `${name(first)} / ${name(route)}`;
    }, kind);
    await page.getByRole('button', { name: 'Lihat di peta' }).waitFor({ timeout: 20000 });
    console.log(kind, info);
    for (const [jam, t] of [['siang', 12], ['malam', 22]]) {
      await page.evaluate((t) => { const s = window.kt.session; s.journey = { ...s.journey, time: t * 3600 }; }, t);
      await page.waitForTimeout(3500);
      if (jam === 'siang') { await shot(`game-${kind}-papan`); await page.getByRole('button', { name: 'Lihat di peta' }).click(); await page.waitForTimeout(300); }
      await shot(`game-${kind}-${jam}`);
    }
    await page.mouse.click(width / 2, height / 3); await page.keyboard.press('Escape');
    if (!(await page.locator('.kt-result-panel').isVisible())) logs.push('Escape setelah klik kota tidak kembali');
  }
  await page.close();
}
console.log(logs.length ? [...new Set(logs)].join('\n') : 'tanpa error');
await browser.close();
