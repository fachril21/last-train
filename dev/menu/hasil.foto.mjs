// Foto dan uji layar hasil. node dev/menu/hasil.foto.mjs [nilai] -> test-results/menu/hasil-*.png (server Vite di port 5173)
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const out = 'test-results/menu', saring = process.argv[2] ?? ''; mkdirSync(out, { recursive: true });
const latar = `data:image/png;base64,${readFileSync('test-results/menu-latar.png').toString('base64')}`;
const url = (nilai) => `http://127.0.0.1:5173/dev/menu.html?layar=hasil&nilai=${nilai}`;
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11'] }), log = new Set();
async function buka(width, height, nilai, opsi = {}) {
  const p = await b.newPage({ viewport: { width, height }, ...opsi });
  p.on('pageerror', (e) => log.add(e.message));
  await p.route('**/dev/menu/latar.ts*', (r) => r.fulfill({ contentType: 'text/javascript', body: 'export const pasangLatar = () => new Promise(() => {});' })); // latar 3D milik agen lain; cukup gambarnya
  await p.goto(url(nilai)); await p.waitForSelector('html[data-siap]');
  await p.addStyleTag({ content: `body { background: url(${latar}) center / cover !important; } #latar { display: none !important; }` });
  return p;
}
for (const [w, t] of [[1280, 720], [1920, 1080], [1024, 768]]) for (const nilai of ['tepat', 'mepet', 'telat', 'kehabisan']) {
  if (!nilai.includes(saring)) continue;
  const p = await buka(w, t, nilai); await p.waitForTimeout(1700);
  await p.screenshot({ path: `${out}/hasil-${nilai}-${w}.png` });
  const luap = await p.evaluate(() => { const el = document.querySelector('.m-hasil'); return [Math.max(el.scrollHeight - el.clientHeight, el.scrollWidth - el.clientWidth), ...[...el.querySelectorAll('button, h2, h3, p, li')].filter((n) => !n.querySelector('.kt-cap')).filter((n) => n.getClientRects().length && n.scrollWidth > n.clientWidth + 1 && getComputedStyle(n).display !== 'inline').map((n) => n.textContent)]; });
  if (luap[0] > 0 || luap.length > 1) console.log('MELUAP', w, nilai, luap);
  if (w === 1280 && nilai === 'tepat') { await p.getByRole('button', { name: 'Bagikan' }).click(); await p.waitForTimeout(300); await p.screenshot({ path: `${out}/hasil-bagikan-1280.png` }); }
  await p.close();
}
// Saat cap jatuh: semua animasi dibekukan di waktu tertentu.
for (const nilai of ['tepat', 'telat']) if (nilai.includes(saring)) {
  const p = await buka(1280, 720, nilai);
  for (const ms of [100, 185, 320, 560]) {
    await p.evaluate((ms) => document.getAnimations().forEach((a) => { a.pause(); a.currentTime = ms; }), ms);
    await p.screenshot({ path: `${out}/hasil-cap-${nilai}-${ms}.png` });
  }
  await p.close();
}
if (!saring) {
  const layar = (p) => p.evaluate(() => document.documentElement.dataset.layar), fokus = (p) => p.evaluate(() => document.activeElement.textContent);
  for (const [nilai, utama] of [['tepat', /^Tujuan baru/], ['mepet', /^Tujuan baru/], ['telat', /^Coba lagi/], ['kehabisan', /^Coba lagi/]]) {
    const p = await buka(1280, 720, nilai);
    await p.evaluate(() => { document.documentElement.dataset.layar = ''; });
    // Dari layar sebelumnya lewat keyboard, lalu Enter lagi selagi cap masih jatuh.
    await p.goto(`http://127.0.0.1:5173/dev/menu.html?layar=main`); await p.waitForSelector('html[data-siap]');
    await p.locator('.m-main button').nth(['tepat', 'mepet', 'telat', 'kehabisan'].indexOf(nilai) + 1).focus();
    await p.keyboard.press('Enter'); assert.equal(await layar(p), 'hasil'); assert.match(await fokus(p), utama);
    assert.ok(await p.evaluate(() => document.getAnimations().some((a) => a.playState === 'running')), 'cap masih jatuh');
    await p.keyboard.press('Enter'); assert.equal(await layar(p), 'hp', nilai);
    await p.close();
  }
  const p = await buka(1280, 720, 'tepat', { reducedMotion: 'reduce' });
  await p.screenshot({ path: `${out}/hasil-tanpa-gerak-1280.png` });
  const urut = [await fokus(p)]; for (let i = 0; i < 5; i++) { await p.keyboard.press('ArrowDown'); urut.push(await fokus(p)); }
  assert.equal(new Set(urut).size, 5); assert.equal(urut[5], urut[0], 'panah berputar');
  await p.keyboard.press('ArrowUp'); assert.match(await fokus(p), /^Ke judul/);
  await p.keyboard.press('ArrowUp'); await p.keyboard.press('Enter'); assert.equal(await fokus(p), 'Salin hasil');
  await p.keyboard.press('ArrowUp'); assert.match(await fokus(p), /^Balik karcis/);
  await p.keyboard.press('Escape'); assert.equal(await fokus(p), 'Bagikan'); assert.equal(await layar(p), 'hasil');
  await p.mouse.click(5, 5); await p.keyboard.press('Escape'); if (existsSync("dev/menu/judul.ts")) assert.equal(await layar(p), "judul"); // bagian agen lain, mungkin belum ada
  console.log('keyboard lolos');
}
console.log([...log].join('\n') || 'tanpa error'); await b.close();
