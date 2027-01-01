// Foto satu ruas dari jendela samping dan depan. node dev/hop.mjs <seed> <alamat> <nama>
import { chromium } from '@playwright/test';
const [seed, url, name] = process.argv.slice(2);
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } }); page.on('pageerror', (e) => console.log('ERROR', e.message));
await page.goto(`${url}/?debug&seed=${seed}`); await page.waitForFunction(() => window.kt); await page.getByRole('button', { name: /Perjalanan/ }).click(); await page.waitForTimeout(1500); await page.evaluate(() => kt.choose()); await page.waitForTimeout(400);
await page.addStyleTag({ content: '.kt-ui{display:none}' });
console.log(name, JSON.stringify(await page.evaluate(() => { const s = kt.session, leg = s.bestFromHere().legs[0], j = s.journey; s.journey = { ...j, phase: 'riding', time: leg.dep + 1, ride: { way: leg.way, run: leg.run, boardIndex: leg.fromIndex, index: leg.fromIndex, car: 1, alight: false, boardedAt: leg.dep } }; return [leg.way.id, leg.from]; })));
await page.waitForTimeout(1500);
await page.evaluate(() => { window.jeda = []; let l = performance.now(); const f = (t) => { if (t - l > 34) jeda.push(Math.round(t - l)); l = t; requestAnimationFrame(f); }; requestAnimationFrame(f); });
let n = 0;
for (const [at, turn] of [[12, 1.35], [22, 1.35], [32, 1.35], [45, 0.6], [60, 1.35], [-24, 1.35], [-14, 1.35], [-7, 0.6]]) {
  await page.evaluate(([at, turn]) => { const s = kt.session, j = s.journey, r = j.ride, base = r.way.phase + r.run * r.way.service.headway, dep = base + r.way.at[r.index], arr = base + r.way.at[r.index + 1] - 40; s.journey = { ...j, time: at > 0 ? dep + at : arr + at }; kt.stage.view.yaw = (r.way.dir === 1 ? 0 : Math.PI) + turn; }, [at, turn]);
  await page.waitForTimeout(700); await page.screenshot({ path: `test-results/shots/hop-${name}-${n++}.png` });
}
console.log(name, 'sendatan', JSON.stringify(await page.evaluate(() => jeda)), JSON.stringify(await page.evaluate(() => [kt.renderer.info.render.calls, kt.renderer.info.render.triangles]))); await browser.close();
