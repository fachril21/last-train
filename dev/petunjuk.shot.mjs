import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
// node dev/petunjuk.shot.mjs "stasiun,x,z,arah[,jam]" ...   HP=1 untuk layar tegak
const out = 'test-results/petunjuk'; mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: process.env.HP ? { width: 390, height: 844 } : { width: 1280, height: 720 } });
page.on('pageerror', (e) => process.stdout.write(`[pageerror] ${e.message}\n`));
page.on('console', (m) => { if (m.type() === 'error') process.stdout.write(`${m.text().slice(0, 500)}\n`); });
await page.goto('http://127.0.0.1:5192/dev/petunjuk.html');
await page.waitForFunction(() => 'lihat' in window);
for (const [i, arg] of process.argv.slice(2).entries()) {
  const [id, ...n] = arg.split(',');
  const info = await page.evaluate(([s, v]) => window.lihat(s, ...v), [id, n.map(Number)]);
  await page.screenshot({ path: `${out}/${i}-${id}.png` });
  process.stdout.write(`${i} ${arg}: ${info}\n`);
}
await browser.close();
