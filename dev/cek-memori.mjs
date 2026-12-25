// Bangun dan buang banyak stasiun: jumlah geometri dan tekstur harus tetap. node dev/cek-memori.mjs [alamat]
import { chromium } from '@playwright/test';
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => console.log('ERROR', e.message));
await page.goto(`${process.argv[2] ?? 'http://127.0.0.1:5173'}/?debug&seed=${process.argv[3] ?? 11}`); await page.waitForFunction(() => window.kt);
await page.getByRole('button', { name: /Perjalanan/ }).click(); await page.waitForTimeout(1500); await page.evaluate(() => kt.choose('0')); await page.waitForTimeout(700);
await page.keyboard.press('KeyM'); await page.waitForTimeout(500); await page.screenshot({ path: 'test-results/shots/hp-tengah.png' }); await page.keyboard.press('Escape');
const put = (under) => page.evaluate((under) => { const s = kt.session, p = kt.city.plan(s.journey.station).platforms.find((q) => q.service.line.underground === under); if (p) s.journey = { ...s.journey, pos: p.tracks[0].doors[5], path: [] }; return !!p; }, under);
console.log('bawah tanah', await put(true)); await page.waitForTimeout(900); await page.screenshot({ path: 'test-results/shots/bawah-tanah.png' });
console.log(JSON.stringify(await page.evaluate(() => { const ids = [...kt.city.stations.keys()], out = []; const { memory } = kt.renderer.info;
  for (let i = 0; i < 40; i++) { kt.stage.enter(ids[(i * 7) % ids.length], true, 43200, null); kt.renderer.render(kt.stage.scene, kt.stage.view.camera); kt.stage.leave(); if (i % 10 === 9) out.push([memory.geometries, memory.textures]); } return out; })));
await browser.close();
