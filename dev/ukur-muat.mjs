// Berapa lama membangun tiap stasiun? node dev/ukur-muat.mjs [alamat]
import { chromium } from '@playwright/test';
const url = process.argv[2] ?? 'http://127.0.0.1:4180';
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
await page.goto(`${url}/?debug&seed=7`); await page.waitForFunction(() => window.kt);
console.log(JSON.stringify(await page.evaluate(() => {
  const ids = ['shinjuku', 'shibuya', 'uguisudani', 'tokyo', 'ueno', 'nippori', 'otemachi', 'mejiro'].filter((i) => kt.city.stations.has(i)), out = {};
  const cam = kt.stage.view.camera;
  for (const id of ids) for (const full of [false, true]) {
    kt.stage.leave();
    const way = kt.city.stopsAt.get(id)[0].way.id, a = performance.now();
    kt.stage.enter(id, full, 43200, way);
    const b = performance.now(); kt.renderer.render(kt.stage.scene, cam); kt.renderer.getContext().finish();
    out[`${id}${full ? ' penuh' : ''}`] = [Math.round(b - a), Math.round(performance.now() - b)];
  }
  return out;
}), null, 1));
await browser.close();
