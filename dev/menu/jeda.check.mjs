// node dev/menu/jeda.check.mjs : uji keyboard jeda dan pengaturan, lalu foto ke test-results/menu
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const URL = 'http://127.0.0.1:5173/dev/menu.html', OUT = 'test-results/menu', SIMPAN = 'contoh-menu/pengaturan';
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const galat = [];
async function halaman(lebar, tinggi, layar, sebelum) {
  const page = await (await browser.newContext({ viewport: { width: lebar, height: tinggi } })).newPage();
  page.on('pageerror', (e) => galat.push(String(e)));
  if (sebelum) await page.addInitScript(sebelum);
  await page.goto(`${URL}?layar=${layar}`);
  await page.waitForSelector('html[data-siap]');
  // Latar sementara, hanya kalau adegan 3D belum ada.
  if (process.argv.includes('--gambar')) await page.addStyleTag({ content: `body{background:url(data:image/png;base64,${readFileSync('test-results/menu-latar.png').toString('base64')}) center/cover}` });
  return page;
}
const fokus = (p) => p.evaluate(() => { const a = document.activeElement; return a?.id || a?.value || a?.textContent; });
const layar = (p) => p.evaluate(() => document.documentElement.dataset.layar);
const tekan = async (p, ...k) => { for (const x of k) await p.keyboard.press(x); };
const setelan = (p) => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), SIMPAN);

const p = await halaman(1280, 720, 'main');
await tekan(p, 'Escape'); assert.equal(await layar(p), 'jeda'); assert.match(await fokus(p), /^Lanjut/);
await tekan(p, 'ArrowUp'); assert.equal(await fokus(p), 'Akhiri perjalanan');
await tekan(p, 'ArrowDown', 'ArrowDown'); assert.equal(await fokus(p), 'Pengaturan');
await tekan(p, 'Enter'); assert.equal(await layar(p), 'pengaturan'); assert.equal(await fokus(p), 'mp-utama');
await tekan(p, 'ArrowLeft'); assert.equal((await setelan(p)).utama, 70);
await tekan(p, 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowRight'); assert.equal((await setelan(p)).gambar, 'tajam');
await tekan(p, 'ArrowDown', 'Space'); assert.equal((await setelan(p)).kurangiGerak, true);
assert.ok(await p.evaluate(() => document.documentElement.hasAttribute('data-kurangi-gerak')));
await p.mouse.click(4, 4); await tekan(p, 'Escape'); // fokus hilang pun Escape tetap jalan
assert.equal(await layar(p), 'jeda'); assert.equal(await fokus(p), 'Pengaturan');
await tekan(p, 'ArrowDown', 'Enter'); assert.match(await fokus(p), /^Batal/);
await tekan(p, 'Enter'); assert.equal(await layar(p), 'jeda'); assert.equal(await fokus(p), 'Akhiri perjalanan');
await tekan(p, 'Enter', 'Escape'); assert.equal(await layar(p), 'jeda'); assert.equal(await fokus(p), 'Akhiri perjalanan');
await tekan(p, 'Escape'); assert.equal(await layar(p), 'main');
await tekan(p, 'Escape', 'ArrowUp', 'Enter', 'ArrowUp'); assert.equal(await fokus(p), 'Ya, akhiri');
await tekan(p, 'Enter'); if (existsSync('dev/menu/judul.ts')) assert.equal(await layar(p), 'judul');
console.log('sesudah "Ya, akhiri":', await layar(p));
await p.goto(`${URL}?layar=pengaturan`); await p.waitForSelector('html[data-siap]'); assert.equal(await p.locator('#mp-utama').inputValue(), '70');

const rusak = await halaman(1280, 720, 'pengaturan', (() => localStorage.setItem('contoh-menu/pengaturan', '{"utama":"x","efek":999,"gambar":"ngawur","suasana":30}')));
assert.deepEqual(await rusak.locator('input[type=range]').evaluateAll((n) => n.map((x) => x.value)), ['80', '30', '100', '100']);
const blokir = await halaman(1280, 720, 'pengaturan', (() => Object.defineProperty(window, 'localStorage', { get() { throw new Error('diblokir'); } })));
await tekan(blokir, 'ArrowLeft'); assert.match(await blokir.locator('.m-pengaturan header p').textContent(), /menolak/);

for (const [w, t] of [[1280, 720], [1920, 1080], [1024, 768]]) {
  const q = await halaman(w, t, 'main');
  if (existsSync('dev/menu/latar.ts')) await q.waitForSelector('html[data-latar]', { timeout: 12000 }).catch(() => console.log(w, 'latar 3D belum siap, foto tanpa latar'));
  await q.waitForTimeout(600);
  for (const [nama, ...tombol] of [['jeda', 'Escape'], ['akhiri', 'ArrowUp', 'Enter'], ['pengaturan', 'Escape', 'ArrowUp', 'Enter']]) {
    await tekan(q, ...tombol);
    await q.waitForTimeout(700);
    const luber = await q.evaluate(() => [...document.querySelectorAll('.m-layar:not([hidden]) *')].filter((n) => n.getClientRects().length && !n.closest('svg') && !n.matches('[data-sobek]') && n.tagName !== 'INPUT' && (n.getBoundingClientRect().bottom > innerHeight + 1 || n.getBoundingClientRect().right > innerWidth + 1 || (getComputedStyle(n).display !== 'inline' && n.scrollWidth > n.clientWidth + 1) || (getComputedStyle(n).display !== 'inline' && n.scrollHeight > n.clientHeight + 6))).map((n) => `${n.tagName}.${n.className}`));
    if (luber.length) console.log(w, nama, 'luber:', luber.join(' '));
    await q.screenshot({ path: `${OUT}/${nama}-${w}.png` });
  }
  await q.context().close();
}
await browser.close();
assert.deepEqual(galat, []);
console.log('lolos');
