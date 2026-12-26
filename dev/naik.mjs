// Naik kereta sungguhan dan foto tiap tahapnya. node dev/naik.mjs [seed] [alamat]
import { chromium } from '@playwright/test';
const [seed = '15', url = 'http://127.0.0.1:5173'] = process.argv.slice(2);
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }), seen = new Set();
page.on('pageerror', (e) => { if (!seen.has(e.message)) { seen.add(e.message); console.log('ERROR', e.message, e.stack?.split('\n')[1] ?? ''); } });
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !seen.has(m.text()) && (seen.add(m.text()), console.log(m.type(), m.text().slice(0, 200))));
const shot = (n) => page.screenshot({ path: `test-results/shots/naik-${n}.png` });
await page.goto(`${url}/?debug&seed=${seed}`); await page.waitForFunction(() => window.kt); await page.getByRole('button', { name: /Perjalanan/ }).click(); await page.waitForTimeout(1500); await page.evaluate(() => kt.choose('0')); await page.waitForTimeout(400);
await page.evaluate(() => { window.jeda = []; let l = performance.now(); const f = (t) => { if (t - l > 40) jeda.push([Math.round(t - l), kt.session?.journey.ride ? 'kereta' : 'stasiun']); l = t; requestAnimationFrame(f); }; requestAnimationFrame(f);
  const s = kt.session, id = s.guide().trackId, t = kt.city.plan(s.journey.station).platforms.flatMap((p) => p.tracks).find((x) => x.id === id), way = kt.city.stopsAt.get(s.journey.station).find((x) => x.way.id === id).way;
  s.journey = { ...s.journey, pos: t.doors[4], path: [] }; });
await page.waitForFunction(() => kt.session.canBoard(), null, { timeout: 40000 }); await page.waitForTimeout(500); await shot('1-pintu');
await page.keyboard.press('KeyE'); for (const ms of [250, 300, 300, 500]) { await page.waitForTimeout(ms); await shot(`2-masuk-${ms}-${Math.round(performance.now()) % 1000}`); }
const at = () => page.evaluate(() => { const j = kt.session.journey; return { t: Math.round(j.time), i: j.ride?.index, trav: Math.round(kt.stage.travelled), info: [kt.renderer.info.render.calls, kt.renderer.info.render.triangles] }; });
await page.evaluate(() => { const s = kt.session, j = s.journey, { way, run, index } = j.ride; window.dep = way.phase + run * way.service.headway + way.at[index]; s.journey = { ...j, time: Math.max(j.time, dep - 1) }; });
for (const [n, wait] of [['3-dep5', 6000], ['4-dep14', 9000], ['5-dep22', 8000]]) { await page.waitForTimeout(wait); console.log(n, JSON.stringify(await at())); await shot(n); }
await page.getByRole('button', { name: /Lompat/ }).click(); await page.waitForTimeout(260); await shot('6-pintu-tutup'); await page.waitForTimeout(900); await shot('7-garis'); await page.waitForTimeout(700); await shot('8-buka'); await page.waitForTimeout(3500); console.log('lompat', JSON.stringify(await at())); await shot('9-mengerem'); await page.waitForTimeout(7500); await shot('10-tiba');
await page.evaluate(() => { const s = kt.session; }); await page.keyboard.press('KeyE'); for (const n of ['a', 'b', 'c']) { await page.waitForTimeout(350); await shot(`11-keluar-${n}`); }
console.log('sendatan', JSON.stringify(await page.evaluate(() => jeda)));
await browser.close();
