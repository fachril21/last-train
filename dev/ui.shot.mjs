// node dev/ui.shot.mjs [layar,layar] [lebarxtinggi,...] : foto + cek luber, tumpang tindih, target sentuh
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const OUT = 'test-results/ui', ALL = ['judul', 'kode', 'hp', 'rinci', 'peta', 'main', 'tunggu', 'kereta', 'hasil', 'kalah'];
const screens = process.argv[2] && process.argv[2] !== '-' ? process.argv[2].split(',') : ALL;
const sizes = (process.argv[3] ?? '1440x900,1024x600,844x390,390x844').split(',').map((s) => s.split('x').map(Number));
mkdirSync(OUT, { recursive: true });

function audit() {
  const bad = [], vw = innerWidth, vh = innerHeight, seen = (n) => n.getClientRects().length > 0 && getComputedStyle(n).visibility !== 'hidden';
  const inScroll = (n) => n.closest('.kt-phone-list,.kt-result-board,.kt-map-svg');
  for (const n of document.querySelectorAll('.kt-ui *')) {
    if (!seen(n) || n.closest('svg')) continue;
    const r = n.getBoundingClientRect(), id = `${n.tagName}.${n.className}`;
    if (r.right > vw + 1 || r.left < -1 || (!inScroll(n) && (r.bottom > vh + 1 || r.top < -1))) bad.push(`luar layar ${id}`);
    if (n.tagName === 'BUTTON' && (r.width < 43.5 || r.height < 43.5)) bad.push(`kecil ${id} ${r.width}x${r.height}`);
    if (n.scrollWidth > n.clientWidth + 2 && n.clientWidth > 0 && getComputedStyle(n).display !== 'inline' && !n.matches('input')) bad.push(`luber ${id} ${n.scrollWidth}>${n.clientWidth}`);
  }
  const blocks = [...document.querySelectorAll('.kt-play > *,.kt-center > *,.kt-bottom > *,.kt-name,.kt-counts,.kt-board')].filter((n) => seen(n) && !n.matches('.kt-center,.kt-bottom')), box = (n) => n.getBoundingClientRect();
  blocks.forEach((a, i) => blocks.slice(i + 1).forEach((b) => {
    const p = box(a), q = box(b);
    if (p.right > q.left + 1 && q.right > p.left + 1 && p.bottom > q.top + 1 && q.bottom > p.top + 1) bad.push(`tumpuk ${a.className} x ${b.className}`);
  }));
  return [...new Set(bad)];
}

const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
for (const [width, height] of sizes) {
  const touch = width < 900, context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch }), page = await context.newPage();
  page.on('pageerror', (e) => console.log('ERROR', e.message));
  for (const name of screens) {
    const layar = { kode: 'judul', peta: 'hp', rinci: 'hp' }[name] ?? name;
    await page.goto(`http://127.0.0.1:5185/dev/ui.html?layar=${layar}${name === 'tunggu' ? '&jam=siang&batas&panjang' : ''}`);
    await page.waitForSelector('.kt-ui');
    if (name === 'kode') { await page.getByRole('button', { name: /Tantang/ }).click(); await page.fill('#kt-code', 'a b!'); await page.keyboard.press('Enter'); }
    if (name === 'peta') { if (touch) await page.getByRole('button', { name: 'Peta', exact: true }).click(); await page.getByRole('button', { name: 'Lihat semua jalur' }).click(); }
    if (name === 'rinci') await page.getByRole('button', { name: /Rincian/ }).click();
    await page.waitForTimeout(900);
    await page.screenshot({ path: `${OUT}/${name}-${width}.png` });
    if (name === 'hasil' && width === 390) { await page.evaluate(() => { const b = document.querySelector('.kt-result-board'); b.scrollTop = b.scrollHeight; }); await page.screenshot({ path: `${OUT}/hasil-bawah-390.png` }); }
    const bad = await page.evaluate(audit);
    if (bad.length) console.log(`${name} ${width}x${height}\n  ${bad.slice(0, 9).join('\n  ')}`);
  }
  await context.close();
}
await browser.close();
