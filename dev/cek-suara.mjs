// Naik kereta, lalu pastikan pengumuman Jepang terambil dan terjemahannya tampil. node dev/cek-suara.mjs [alamat]
import { chromium } from '@playwright/test';
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), clips = [], bad = [];
page.on('response', (r) => { if (r.url().includes('/suara/')) (r.ok() ? clips : bad).push(r.url().split('/suara/')[1]); });
page.on('pageerror', (e) => console.log('ERROR', e.message));
await page.goto(`${process.argv[2] ?? 'http://127.0.0.1:5173'}/?debug&seed=15`); await page.waitForFunction(() => window.kt); await page.screenshot({ path: 'test-results/shots/akhir-judul.png' });
await page.getByRole('button', { name: /Perjalanan/ }).tap(); await page.waitForTimeout(1200); await page.getByRole('button', { name: 'Berangkat' }).tap(); await page.waitForTimeout(400);
await page.evaluate(() => { const s = kt.session, l = s.bestFromHere().legs[0]; s.journey = { ...s.journey, phase: 'riding', time: l.dep - 1, ride: { way: l.way, run: l.run, boardIndex: l.fromIndex, index: l.fromIndex, car: 1, alight: false, boardedAt: l.dep } }; });
await page.waitForTimeout(3500); await page.screenshot({ path: 'test-results/shots/akhir-kereta.png' }); console.log('teks:', await page.locator('.kt-toast').textContent());
await page.getByRole('button', { name: /Lompat/ }).tap(); await page.waitForTimeout(3500); console.log('teks:', await page.locator('.kt-toast').textContent());
console.log('klip', clips.length, clips.slice(0, 8).join(' '), 'gagal', bad.length); await browser.close();
