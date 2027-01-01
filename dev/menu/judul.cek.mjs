// Cek judul: keyboard, kode, waktu muat, fps. node dev/menu/judul.cek.mjs -> foto keadaan di test-results/menu/
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] }), URL_ = 'http://127.0.0.1:5173/dev/menu.html', galat = [];
const buka = async (ukuran, opsi = {}) => { const c = await b.newContext({ viewport: ukuran, ...opsi }), p = await c.newPage(); p.on('pageerror', (e) => galat.push(e.message)); p.on('console', (m) => m.type() === 'error' && galat.push(m.text())); return p; };
const fokus = (p) => p.evaluate(() => document.activeElement.id || document.activeElement.querySelector('.m-judul-teks')?.textContent || document.activeElement.firstChild?.textContent), layar = (p) => p.evaluate(() => document.documentElement.dataset.layar);
const foto = (p, n) => p.screenshot({ path: `test-results/menu/judul-${n}.png` });

// 1. Gambar diam sampai latar siap, lalu keyboard dan kolom kode.
let p = await buka({ width: 1280, height: 720 });
await p.route('**/dev/menu/latar.ts*', (r) => r.fulfill({ contentType: 'text/javascript', body: 'export const pasangLatar = () => new Promise(() => {});' })); await p.goto(URL_); await p.waitForSelector('html[data-siap]'); await p.waitForTimeout(600); await foto(p, 'gambar-diam-1280x720');
assert.equal(await fokus(p), 'Perjalanan');
const urut = []; for (let i = 0; i < 6; i++) { await p.keyboard.press('ArrowDown'); urut.push(await fokus(p)); }
assert.deepEqual(urut, ['Rute Harian', 'Kereta Terakhir', 'm-judul-kode', 'Buku stempel', 'Pengaturan', 'Perjalanan']);
await p.keyboard.press('ArrowUp'); assert.equal(await fokus(p), 'Pengaturan'); await p.keyboard.press('ArrowUp'); await p.keyboard.press('ArrowUp'); assert.equal(await fokus(p), 'm-judul-kode');
const pesan = () => p.locator('#m-judul-pesan').textContent();
await p.keyboard.press('Enter'); assert.match(await pesan(), /Tempel dulu/); assert.equal(await layar(p), 'judul'); await foto(p, 'kode-kosong-1280x720');
await p.keyboard.type('KT1.p.1.abc'); assert.match(await pesan(), /dari teman/); await p.keyboard.press('Enter'); assert.match(await pesan(), /nggak dikenal/); await foto(p, 'kode-salah-1280x720');
await p.keyboard.press('Escape'); assert.equal(await fokus(p), 'Perjalanan'); await p.keyboard.press('ArrowDown'); await p.waitForTimeout(300); await foto(p, 'pilih-harian-1280x720');
assert.equal(await p.evaluate(() => [...document.querySelectorAll('.m-judul-baris')].every((x) => x.scrollWidth <= x.clientWidth + 1)), true, 'baris meluap');
await p.fill('#m-judul-kode', 'KT2.p.1.abc.1x.0-0_5-7g.9z'); await p.keyboard.press('Enter'); await p.waitForFunction(() => document.documentElement.dataset.layar === 'hp'); await p.close();

// 2. Kurangi gerak: satu klik langsung ke peta, dan latar tidak digambar ulang.
p = await buka({ width: 1280, height: 720 }, { reducedMotion: 'reduce' }); await p.goto(URL_); await p.waitForSelector('html[data-latar]', { timeout: 40000 }); await p.waitForTimeout(300);
const bingkai = () => p.evaluate(() => window.latar.renderer.info.render.frame), f0 = await bingkai(); await p.waitForTimeout(500); assert.equal(await bingkai(), f0, 'latar masih bergerak');
for (const n of ['Buku stempel', 'Pengaturan']) { await p.getByRole('button', { name: n }).click(); assert.notEqual(await layar(p), 'judul', n); await p.keyboard.press('Escape'); await p.waitForFunction(() => document.documentElement.dataset.layar === 'judul'); assert.equal(await fokus(p), n); }
await p.getByRole('button', { name: /^Sekarang/ }).click(); assert.equal(await layar(p), 'hp'); await p.close();

// 3. Waktu muat dan fps di 1920x1080, lalu pintu kereta.
p = await buka({ width: 1920, height: 1080 });
await p.addInitScript(() => { window.panjang = []; new PerformanceObserver((l) => window.panjang.push(...l.getEntries().map((e) => Math.round(e.duration)))).observe({ type: 'longtask', buffered: true }); const w = {}; window.waktu = w; new MutationObserver(() => { for (const k of ['siap', 'latar']) if (k in document.documentElement.dataset) w[k] ??= Math.round(performance.now()); }).observe(document, { subtree: true, attributes: true, childList: true }); });
for (const kali of ['pertama', 'kedua']) { await p.goto(URL_); await p.waitForSelector('html[data-latar]', { timeout: 40000 }); console.log('muat', kali, await p.evaluate(() => ({ ...window.waktu, tugasPanjang: window.panjang.filter((x) => x > 100) }))); }
await p.waitForTimeout(1500);
const ukur = (ms) => p.evaluate((ms) => new Promise((ok) => { const d = []; let a = performance.now(), z = a; const f = (t) => { d.push(t - z); z = t; if (t - a < ms) requestAnimationFrame(f); else { d.sort((x, y) => x - y); ok({ fps: Math.round(1000 / (d.reduce((x, y) => x + y) / d.length)), p95ms: +d[Math.floor(d.length * 0.95)].toFixed(1) }); } }; requestAnimationFrame(f); }), ms);
console.log('fps judul', await ukur(5000));
console.log('ongkos satu gambar (ms, GPU ditunggu)', await p.evaluate(() => { const { renderer, gambar } = window.latar, g = renderer.getContext(), px = new Uint8Array(4), d = []; for (let i = 0; i < 40; i++) { const a = performance.now(); gambar(); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); d.push(performance.now() - a); } d.sort((x, y) => x - y); return { tengah: +d[20].toFixed(1), p95: +d[38].toFixed(1), kartu: g.getParameter(g.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? g.RENDERER) }; }));
for (const [d, n] of [[34.5, 'datang'], [22, 'sepi']]) { await p.evaluate((d) => window.latar.lompat(d), d); await p.waitForTimeout(200); await foto(p, `${n}-1920x1080`); }
await p.evaluate(() => window.latar.lompat(30)); await p.waitForTimeout(100);
await p.evaluate(() => { window.latar.lompat(30); }); const mulai = await p.evaluate(() => { const a = performance.now(); return new Promise((ok) => { new MutationObserver(() => ok(Math.round(performance.now() - a))).observe(document.documentElement, { attributeFilter: ['data-layar'] }); document.activeElement.click(); }); });
console.log('klik ke peta', mulai, 'ms'); assert.ok(mulai < 750, 'transisi terlalu lama');
await foto(p, 'sesudah-pintu-1920x1080');
assert.deepEqual(galat, []); console.log('LULUS'); await b.close();
