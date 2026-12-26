// Foto stasiun di dalam game sungguhan. node dev/lihat.mjs <alamat> <nama> "id,aula|peron,jam[,indeks peron]" ...
import { chromium } from '@playwright/test';
const [url, name, ...spots] = process.argv.slice(2);
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }), seen = new Set(); page.on('pageerror', (e) => !seen.has(e.message) && (seen.add(e.message), console.log('ERROR', e.message, e.stack?.split('\n')[1])));
await page.goto(`${url}/?debug&seed=7`); await page.waitForFunction(() => window.kt); await page.getByRole('button', { name: /Perjalanan/ }).click(); await page.waitForTimeout(1200); await page.evaluate(() => kt.choose('0')); await page.waitForTimeout(300);
let n = 0;
for (const spot of spots) {
  const [id, where, hour, k = '0'] = spot.split(',');
  await page.evaluate(([id, where, hour, k]) => {
    const s = kt.session, p = kt.city.plan(id), q = p.platforms[+k], h = p.exitHall.barat; window.jeda = performance.now();
    s.resting = true;
    s.journey = { ...s.journey, station: id, time: +hour * 3600, checked: +hour * 3600, path: [], ride: null, phase: 'station', waiting: false, pos: where === 'aula' ? { x: p.gates.barat + 7, z: h.z0 + 7.5 } : q.tracks[0].doors[4] };
  }, [id, where, hour, k]);
  await page.waitForTimeout(1500);
  console.log(spot, JSON.stringify(await page.evaluate(() => { const i = kt.renderer.info.render, p = kt.city.plan(kt.session.journey.station); return { calls: i.calls, tris: i.triangles, lebar: p.hall.x1, aula: p.halls.length, y: p.platforms.map((x) => x.y) }; })));
  await page.screenshot({ path: `test-results/shots/${name}-${n++}.png` });
}
await browser.close();
