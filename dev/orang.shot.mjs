import { chromium } from '@playwright/test';
// node dev/orang.shot.mjs [suara] nama=query ...
const args = process.argv.slice(2), browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('[' + m.type() + ']', m.text().slice(0, 1500)); });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
for (const a of args) {
  const [name, query] = a.split(/=(.*)/s);
  await page.goto('http://127.0.0.1:5196/dev/orang.html?' + (query ?? 'view=dimas'));
  await page.waitForFunction('window.siap', null, { timeout: 30000 });
  if (name === 'suara') { const r = await page.evaluate('ukurSuara()'); console.log('engine ms', r.engineMs.toFixed(0)); for (const l of r.levels) console.log(l.name.padEnd(18), l.peak, l.rms + ' dB'); continue; }
  await page.screenshot({ path: `test-results/orang/${name}.png` });
  console.log(name, JSON.stringify(await page.evaluate('info()')), JSON.stringify(await page.evaluate('biaya()')), JSON.stringify(await page.evaluate('window.kereta ? kereta() : null')));
}
await browser.close();
