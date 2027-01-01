// node dev/ui.check.mjs : perilaku UI (fokus, Escape, isolasi ketikan, diff DOM, tahan-lari, kode panjang)
import { chromium } from '@playwright/test';

const URL = 'http://127.0.0.1:5173/dev/ui.html?layar=';
const browser = await chromium.launch({ channel: 'chrome' }), failures = [];
const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, permissions: ['clipboard-read', 'clipboard-write'] }), page = await context.newPage();
page.on('pageerror', (e) => failures.push(`pageerror ${e.message}`));
const check = (name, ok) => { if (!ok) failures.push(name); };
const calls = () => page.evaluate(() => window.uji.calls.splice(0));
const open = async (name) => { await page.goto(URL + name); await page.waitForFunction(() => window.uji); await page.waitForTimeout(300); };
const focusText = () => page.evaluate(() => document.activeElement?.textContent ?? '');

await open('judul');
check('fokus awal judul', (await focusText()).includes('Perjalanan'));
await page.evaluate(() => { window.leak = 0; for (const t of ['keydown', 'keyup']) addEventListener(t, () => { window.leak++; }); });
await page.focus('#kt-code'); await page.keyboard.type('wasd');
check('ketikan bocor ke game', (await page.evaluate(() => window.leak)) === 0);
for (const [code, message] of [['a b', /huruf, angka/], ['ab', /kependekan/], ['a'.repeat(1201), /kepanjangan/]]) {
  await page.fill('#kt-code', code); await page.keyboard.press('Enter');
  check(`tolak kode ${code.length}`, message.test(await page.locator('#kt-code-msg').innerText()));
}
check('kode salah tidak memulai', (await calls()).length === 0);
const good = 'aZ9._-'.repeat(200);
await page.fill('#kt-code', good); await page.keyboard.press('Enter');
check('kode 1200 diterima', (await calls())[0] === `start:tantangan:${good}`);
await page.focus('#kt-code'); await page.keyboard.press('Escape');
check('Escape menutup kode', await page.locator('.kt-modes').isVisible());

await open('hp');
check('fokus awal HP', (await focusText()) === 'Berangkat');
await page.getByRole('button', { name: 'Berangkat' }).click();
await page.keyboard.press('Escape');
check('Berangkat lalu Escape', (await calls()).join() === 'depart,title');
check('HP tanpa rute', (await page.locator('.kt-route, .kt-strip, .kt-map-route').count()) === 0 && !/peron|arah|turun/i.test(await page.locator('.kt-phone').innerText()));
const view = () => page.locator('.kt-map-svg > g').getAttribute('transform'), sign = (name) => page.locator(name).isVisible();
check('posisi dan tujuan terlihat', await sign('.kt-map-here') && await sign('.kt-map-goal'));
const spot = await page.locator('.kt-map-goal > circle').last().boundingBox();
await page.mouse.click(spot.x + 8, spot.y + 8);
check('kartu stasiun menyebut jalurnya', (await page.locator('.kt-map-card li').count()) > 0);
for (let i = 0; i < 14; i++) await page.keyboard.press('Tab');
check('fokus terkurung di HP', await page.evaluate(() => !!document.activeElement?.closest('.kt-phone')));

await open('main');
check('papan petunjuk kosong sebelum bertanya', !(await page.locator('.kt-step').isVisible()));
await page.evaluate(() => { const { ui, base, phone } = window.uji; ui.showPlay(base); phone(true); });
await page.waitForTimeout(500);
check('HUD inert di balik HP', await page.evaluate(() => document.querySelector('.kt-play').inert));
await page.keyboard.press('Escape');
check('Escape menutup HP', (await calls()).join() === 'openPhone:false');
const seen = await view();
await page.evaluate(() => { const { ui, phone } = window.uji; ui.showPhone(null); phone(true, null); });
await page.waitForTimeout(500);
check('di kereta: titik posisi hilang, peta tidak meloncat', !(await sign('.kt-map-here')) && await sign('.kt-map-goal') && (await view()) === seen && (await page.locator('.kt-from').innerText()).includes('Di dalam kereta'));
await page.evaluate(() => window.uji.ui.showPhone(null));
check('fokus kembali ke tombol HP', await page.evaluate(() => document.activeElement?.getAttribute('aria-label') === 'Buka HP'));
const mutations = (screen) => page.evaluate(async (name) => {
  const { ui, base, riding } = window.uji, view = name === 'kereta' ? riding : base;
  ui.showPlay(view);
  let n = 0; const seen = new MutationObserver((list) => { n += list.length; });
  seen.observe(document.querySelector('.kt-ui'), { subtree: true, childList: true, attributes: true, characterData: true });
  for (let i = 0; i < 50; i++) ui.showPlay({ ...structuredClone(view) });
  await new Promise((done) => setTimeout(done, 50)); seen.disconnect(); return n;
}, screen);
check('HUD diam tanpa mutasi', (await mutations('main')) === 0);
check('kereta diam tanpa mutasi', (await mutations('kereta')) === 0);
await page.getByRole('button', { name: /gerbong berikutnya/ }).click();
check('pindah gerbong', (await calls()).includes('changeCar:1'));

await open('hasil');
check('fokus awal hasil', /^Tujuan baru/.test(await focusText()));
await page.getByRole('button', { name: 'Bagikan' }).click();
await page.getByRole('button', { name: 'Salin kode' }).click();
await page.waitForTimeout(100);
check('kode disalin utuh', await page.evaluate(async () => (await navigator.clipboard.readText()) === window.uji.result.challengeCode));
await page.keyboard.press('Escape');
const toMap = page.getByRole('button', { name: 'Lihat di peta' }), toBoard = page.getByRole('button', { name: 'Kembali ke hasil' });
const boardOnly = async () => await page.locator('.kt-result-panel').isVisible() && !(await page.locator('.kt-map-bar').isVisible());
check('hasil mulai dari papan penuh', await boardOnly());
await toMap.click();
check('peta: papan mengecil jadi bilah bawah', !(await page.locator('.kt-result-panel').isVisible()) && (await page.locator('.kt-map-bar').boundingBox()).height < 120);
check('peta: arti dua garis', /Rute lu[^]*Paling cepat/.test(await page.locator('.kt-map-bar').innerText()));
check('peta: fokus ke tombol kembali', /^Kembali ke hasil/.test(await focusText()));
await page.keyboard.press('Enter');
check('tombol kembali memulihkan papan dan fokus', await boardOnly() && (await focusText()) === 'Lihat di peta');
await toMap.press('Enter');
await page.mouse.click(400, 200); // klik kota tidak boleh mematikan Escape
await page.keyboard.press('Escape');
check('Escape kembali ke hasil', await boardOnly() && (await focusText()) === 'Lihat di peta');
await toMap.click();
await page.evaluate(() => { const { ui, result } = window.uji; ui.showResult(null); ui.showResult({ ...result, mine: [] }); });
check('hasil baru mulai dari papan penuh', await boardOnly() && /^Tujuan baru/.test(await focusText()));
await toMap.click();
check('tanpa naik kereta: cuma garis tercepat', !(await page.locator('.kt-map-bar').innerText()).includes('Rute lu') && await toBoard.isVisible());
check('peta tidak memanggil aksi game', (await calls()).length === 0);
const before = await page.evaluate(() => { window.uji.ui.showResult(window.uji.result); window.uji.ui.dispose(); return document.querySelectorAll('.kt-ui').length; });
check('dispose bersih', before === 0);

console.log(failures.length ? `GAGAL\n${failures.join('\n')}` : 'semua lolos');
await browser.close();
