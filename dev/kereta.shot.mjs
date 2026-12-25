// node dev/kereta.shot.mjs nama=query ...
import { chromium } from '@playwright/test';
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const seen = new Set();
page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/ReadPixels|404/.test(m.text()) && !seen.has(m.text())) { seen.add(m.text()); process.stdout.write(m.text().slice(0, 900) + '\n'); } });
page.on('pageerror', (e) => process.stdout.write(`${e}\n`));
for (const arg of process.argv.slice(2)) {
  const i = arg.indexOf('='), name = arg.slice(0, i);
  await page.goto(`http://127.0.0.1:5182/dev/kereta.html?${arg.slice(i + 1)}`);
  await page.waitForFunction('window.ready', null, { timeout: 50000 });
  await page.waitForTimeout(350);
  await page.screenshot({ path: `test-results/kereta/${name}.png` });
  process.stdout.write(`${name} ${JSON.stringify(await page.evaluate('window.stats'))}\n`);
}
await browser.close();
