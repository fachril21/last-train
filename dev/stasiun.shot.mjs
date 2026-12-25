import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
// node dev/stasiun.shot.mjs nama "query" [nama "query" ...]
const out = 'test-results/stasiun'; mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') process.stdout.write(`[${m.type()}] ${m.text().slice(0, 600)}\n`); });
page.on('pageerror', (e) => process.stdout.write(`[pageerror] ${e.message}\n`));
for (let i = 2; i < process.argv.length; i += 2) {
  await page.goto(`http://127.0.0.1:5181/dev/stasiun.html?${process.argv[i + 1]}`);
  const ok = await page.waitForSelector('body[data-siap]', { timeout: 12000 }).then(() => true, () => false);
  process.stdout.write(`${process.argv[i]}: ${ok ? await page.evaluate(() => document.body.dataset.siap) : 'GAGAL'}\n`);
  if (i === 2 && ok) process.stdout.write(`${await page.evaluate(() => document.body.dataset.denah)}\n`);
  await page.screenshot({ path: `${out}/${process.argv[i]}.png` });
}
await browser.close();
