// node dev/kota.shots.mjs nama=query ... (server Vite di port 5183)
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';

const out = 'test-results/kota'; mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }), logs = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') logs.push(m.text().slice(0, 900)); });
page.on('pageerror', (e) => logs.push(e.message));
for (const arg of process.argv.slice(2)) {
  const i = arg.indexOf('='), name = arg.slice(0, i);
  await page.goto(`http://127.0.0.1:5183/dev/kota.html?${arg.slice(i + 1)}`);
  await page.waitForFunction(() => window.kota?.ready, null, { timeout: 15000 }).catch(() => logs.push(`${name}: tidak siap`));
  await page.screenshot({ path: `${out}/${name}.png` });
  console.log(name, JSON.stringify(await page.evaluate(() => window.kota)));
}
console.log([...new Set(logs)].join('\n'));
await browser.close();
