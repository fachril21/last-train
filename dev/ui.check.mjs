// node dev/ui.check.mjs : perilaku UI (fokus, Escape, isolasi ketikan, diff DOM, tahan-lari, kode panjang)
import { chromium } from '@playwright/test';

const URL = 'http://127.0.0.1:5185/dev/ui.html?layar=';
const browser = await chromium.launch({ channel: 'chrome' }), failures = [];
const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, permissions: ['clipboard-read', 'clipboard-write'] }), page = await context.newPage();
page.on('pageerror', (e) => failures.push(`pageerror ${e.message}`));
const check = (name, ok) => { if (!ok) failures.push(name); };
const calls = () => page.evaluate(() => window.uji.calls.splice(0));
const open = async (name) => { await page.goto(URL + name); await page.waitForSelector('.kt-ui'); await page.waitForTimeout(300); };
const focusText = () => page.evaluate(() => document.activeElement?.textContent ?? '');

await open('judul');
check('fokus awal judul', (await focusText()).includes('Perjalanan'));
await page.evaluate(() => { window.leak = 0; for (const t of ['keydown', 'keyup']) addEventListener(t, () => { window.leak++; }); });
await page.getByRole('button', { name: /Tantang/ }).click();
await page.keyboard.type('wasd');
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
await page.locator('.kt-route > button').nth(1).click();
await page.getByRole('button', { name: 'Berangkat' }).click();
await page.keyboard.press('Escape');
check('pilih rute lalu Escape', (await calls()).join() === 'chooseRoute:b,title');
for (let i = 0; i < 14; i++) await page.keyboard.press('Tab');
check('fokus terkurung di HP', await page.evaluate(() => !!document.activeElement?.closest('.kt-phone')));

await open('main');
await page.evaluate(() => { const { ui, base, phone } = window.uji; phone(true); ui.showPlay(base); });
check('HUD inert di balik HP', await page.evaluate(() => document.querySelector('.kt-play').inert));
await page.keyboard.press('Escape');
check('Escape menutup HP', (await calls()).join() === 'openPhone:false');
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
await page.getByRole('button', { name: /berikutnya/ }).click();
check('pindah gerbong', (await calls()).includes('changeCar:1'));

await open('hasil');
check('fokus awal hasil', (await focusText()) === 'Lagi');
await page.getByRole('button', { name: 'Salin kode' }).click();
await page.waitForTimeout(100);
check('kode disalin utuh', await page.evaluate(async () => (await navigator.clipboard.readText()) === window.uji.result.challengeCode));
const before = await page.evaluate(() => { window.uji.ui.showResult(window.uji.result); window.uji.ui.dispose(); return document.querySelectorAll('.kt-ui').length; });
check('dispose bersih', before === 0);

const touch = await (await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })).newPage();
await touch.goto(`${URL}main`); await touch.waitForSelector('.kt-run');
const held = await touch.evaluate(() => {
  const b = document.querySelector('.kt-run'); b.setPointerCapture = () => {};
  b.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 5, bubbles: true })); window.uji.ui.showPlay(null);
  return window.uji.calls.join();
});
check('lari dilepas saat HUD ditutup', held === 'run:true,run:false');
console.log(failures.length ? `GAGAL\n${failures.join('\n')}` : 'semua lolos');
await browser.close();
