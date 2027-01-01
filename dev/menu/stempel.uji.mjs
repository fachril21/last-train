// node dev/menu/stempel.uji.mjs : foto, ukuran waktu, dan uji keyboard buku stempel (server Vite di port 5173)
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';

const out = 'test-results/menu'; mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11'] }), galat = [];
const buka = async (width, height, query = 'layar=stempel') => {
  const page = await browser.newPage({ viewport: { width, height } });
  page.on('pageerror', (e) => galat.push(e.message));
  // Foto dan ukuran buku tidak bergantung pada adegan 3D.
  await page.route('**/dev/menu/latar.ts*', (r) => r.fulfill({ contentType: 'text/javascript', body: 'export const pasangLatar = async () => ({ beku() {}, pintu: async () => {} });' }));
  await page.route('**/latar-uji.png', (r) => r.fulfill({ path: 'test-results/menu-latar.png' }));
  await page.goto(`http://127.0.0.1:5173/dev/menu.html?${query}`);
  await page.waitForFunction(() => document.documentElement.dataset.siap !== undefined);
  await page.addStyleTag({ content: '#latar { opacity: 1 !important; background: url(/latar-uji.png) center / cover; }' });
  return page;
};
const tab = (page, nama) => page.getByRole('tab', { name: new RegExp(`^${nama},`) }).click();
const luber = (page) => page.evaluate(() => {
  const isi = [...document.querySelectorAll('.m-stempel li button')], kotak = isi.map((b) => b.querySelector('.m-stempel-label')).map((x) => { const r = document.createRange(); r.selectNodeContents(x); return r.getBoundingClientRect(); });
  const hal = [...document.querySelectorAll('.m-stempel-hal')].map((x) => x.getBoundingClientRect());
  return kotak.flatMap((a, i) => [...(hal.some((p) => a.left >= p.left && a.right <= p.right && a.top >= p.top && a.bottom <= p.bottom) ? [] : [`keluar:${isi[i].textContent}`]), ...kotak.slice(i + 1).filter((b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1).map(() => `tabrak:${isi[i].textContent}`)]);
});

for (const [w, t] of [[1280, 720], [1920, 1080], [1024, 768]]) {
  const page = await buka(w, t), foto = (n) => page.screenshot({ path: `${out}/stempel-${n}-${w}.png` });
  for (const [n, jalur] of [['sebagian', 'Jalur Lentera'], ['terpendek', 'Jalur Kayu Manis'], ['terpanjang', 'Jalur Zaitun'], ['kosong', 'Jalur Dermaga']]) { await tab(page, jalur); await page.waitForTimeout(350); await foto(n); }
  await tab(page, 'Jalur Senja'); await page.getByRole('button', { name: /^Gotokuji/ }).click(); await page.waitForTimeout(250); await foto('terbuka');
  await page.keyboard.press('Escape'); await page.getByRole('button', { name: /^Kyodo/ }).click(); await foto('terbuka-kosong'); await page.keyboard.press('Escape');
  const semua = [];
  for (let i = 0; i < 24; i++) { semua.push(...await luber(page)); await page.getByRole('button', { name: 'Jalur berikutnya' }).click(); }
  console.log(w, 'label luber atau bertabrakan di 24 jalur:', semua.length ? semua : 'tidak ada');
  await page.close();
}

const page = await buka(1280, 720, 'layar=judul'), fokus = () => page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent);
// Waktu dari pencetan sampai bingkai berikutnya selesai digambar.
await page.evaluate(() => { window.ukur = (el) => new Promise((ok) => { const t = performance.now(); el.click(); const js = performance.now() - t; requestAnimationFrame(() => { const c = new MessageChannel(); c.port1.onmessage = () => ok([js, performance.now() - t]); c.port2.postMessage(0); }); }); });
const tombolBuku = page.getByRole('button', { name: /stempel/i }).first();
await page.waitForTimeout(1500); // pemain baru selesai membaca judul
if (await tombolBuku.count()) console.log('buka [js, sampai tergambar] ms', await tombolBuku.evaluate((el) => window.ukur(el)));
else { console.log('judul belum ada, ukur buka dilewati'); await page.goto('http://127.0.0.1:5173/dev/menu.html?layar=stempel'); await page.waitForFunction(() => document.documentElement.dataset.siap !== undefined); }
if (await page.evaluate(() => !!window.ukur)) {
  const ms = await page.evaluate(async () => { const n = []; for (let k = 0; k < 3; k++) for (const t of document.querySelectorAll('.m-stempel-tab')) { n.push(await window.ukur(t)); await new Promise((r) => setTimeout(r, 20)); } return n; });
  for (const [i, nama] of [[0, 'js'], [1, 'sampai tergambar']]) { const u = ms.map((x) => x[i]).sort((a, b) => a - b); console.log(`pindah jalur ${nama}: median ${u[36].toFixed(1)} p95 ${u[68].toFixed(1)} maks ${u[71].toFixed(1)} ms`); }
}

// Keyboard sungguhan
await tab(page, 'Jalur Lentera'); await page.keyboard.press('ArrowRight'); assert.match(await fokus(), /^Jalur Nila/);
await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowDown'); const awal = await fokus(); assert.match(awal, /dicap$/);
// Panah mengikuti letak di layar, dan semua cap di jalur ini bisa dicapai dengannya.
const cap = (nama) => page.locator('.m-stempel-isi li button', { hasText: nama }).first(), letak = () => page.evaluate(() => { const r = document.activeElement.getBoundingClientRect(); return [r.x, r.y]; });
await cap('Shibuya').focus(); const [x0, y0] = await letak(); await page.keyboard.press('ArrowRight'); const [x1, y1] = await letak(); assert.ok(x1 > x0 && Math.abs(y1 - y0) < 2); assert.match(await fokus(), /^Omotesando/); await page.keyboard.press('ArrowDown'); assert.ok((await letak())[1] > y1);
const sampai = new Set(['shibuya']), antre = ['shibuya'], idKini = () => page.evaluate(() => document.activeElement.dataset.id);
while (antre.length) { const id = antre.shift(); for (const k of ['ArrowRight', 'ArrowDown', 'ArrowUp', 'ArrowLeft']) { await page.locator(`.m-stempel-isi [data-id="${id}"]`).focus(); if (k === 'ArrowLeft' && id === 'shibuya') continue; await page.keyboard.press(k); if (!/^Jalur Lentera/.test(await page.getByRole('tabpanel').getAttribute('aria-label'))) { await tab(page, 'Jalur Lentera'); continue; } const ke = await idKini(); if (!sampai.has(ke)) { sampai.add(ke); antre.push(ke); } } }
assert.equal(sampai.size, 19); await cap(awal.split(',')[0]).focus();
await page.waitForTimeout(350); await page.screenshot({ path: `${out}/stempel-fokus-1280.png` });
await page.keyboard.press('Enter'); assert.equal(await page.locator('dialog[open]').count(), 1);
await page.keyboard.press('ArrowDown'); assert.equal(await page.evaluate(() => !!document.activeElement.closest('dialog')), true);
await page.keyboard.press('Escape'); assert.equal(await page.locator('dialog[open]').count(), 0); assert.equal(await fokus(), awal); assert.equal(await page.locator('.m-stempel').isVisible(), true);
await cap('Shibuya').focus(); await page.keyboard.press('ArrowLeft'); assert.match(await fokus(), /dicap$/); assert.match(await page.getByRole('tabpanel').getAttribute('aria-label'), /^Jalur Dermaga, 0 dari 11/);
if (await page.evaluate(() => !!window.ukur)) { await page.keyboard.press('Escape'); assert.equal(await page.locator('.m-stempel').isVisible(), false); await page.keyboard.press('ArrowRight'); assert.equal(await page.locator('.m-stempel').isVisible(), false); console.log('fokus setelah kembali:', await fokus()); }

// Dari kartu Ueno (stasiun banyak jalur) pindah ke jalur lain; fokus ikut ke cap yang sama.
await page.goto('http://127.0.0.1:5173/dev/menu.html?layar=stempel'); await page.waitForFunction(() => document.documentElement.dataset.siap !== undefined);
await page.getByRole('button', { name: /^Ueno,/ }).click(); await page.waitForTimeout(100); await page.screenshot({ path: `${out}/stempel-terbuka-banyak-jalur-1280.png` });
await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); assert.match(await page.getByRole('tabpanel').getAttribute('aria-label'), /^Jalur Cincin/); assert.match(await fokus(), /^Ueno,/);

// Beda antar cap
console.log(await page.evaluate(async () => {
  const { rancang } = await import('/src/tokyo/ui/cap.ts'), { STATIONS } = await import('/src/tokyo/data/tokyo.ts'), r = STATIONS.map((s) => [s.id, rancang(s)]), hitung = {};
  for (const [, x] of r) hitung[x.motif] = (hitung[x.motif] ?? 0) + 1;
  return JSON.stringify({ stasiun: r.length, motif: hitung, umum: r.filter(([, x]) => x.motif === 'rumah').map(([id]) => id), unik: new Set(r.map(([, x]) => [x.motif, x.bingkai, x.langit, x.tata, x.tinta].join())).size });
}));
await browser.close(); assert.deepEqual(galat, []); console.log('lulus');
