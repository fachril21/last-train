// Foto tangga yang ditutup dari aula dan dari peron. node dev/tutup.mjs <alamat> <seed>
import { chromium } from '@playwright/test';
const [url, seed] = process.argv.slice(2), browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }); page.on('pageerror', (e) => console.log('ERROR', e.message));
await page.goto(`${url}/?debug&level=3&seed=${seed}`); await page.waitForFunction(() => window.kt); await page.getByRole('button', { name: /Perjalanan/ }).click(); await page.waitForTimeout(1200); await page.evaluate(() => kt.choose()); await page.waitForTimeout(300);
for (const n of [0, 1]) {
  console.log(JSON.stringify(await page.evaluate((n) => {
    const s = kt.session, c = s.trip.closure, p = kt.city.plan(c.station), q = p.platforms.find((x) => x.closed), stair = c.end === 'dekat' ? q.stair : q.far, down = (q.wing === 'selatan') === (c.end === 'dekat') ? 1 : -1; // arah z turun dari aula
    const mouth = down > 0 ? stair.z0 : stair.z1, foot = down > 0 ? stair.z1 : stair.z0, x = (stair.x0 + stair.x1) / 2;
    s.resting = true; s.journey = { ...s.journey, station: c.station, path: [], ride: null, waiting: false, pos: n ? { x: x + 1.5, z: foot + down * 8 } : { x, z: mouth - down * 6 } };
    window.arah = n ? (down > 0 ? Math.PI : 0) : (down > 0 ? 0 : Math.PI); return c;
  }, n)));
  await page.waitForTimeout(500); await page.evaluate(() => { kt.stage.view.face(arah); }); await page.waitForTimeout(700); await page.screenshot({ path: `test-results/shots/tutup-${n}.png` });
}
await browser.close();
