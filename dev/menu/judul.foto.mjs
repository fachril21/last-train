// Foto judul. node dev/menu/judul.foto.mjs [detik] [ukuran,...] [nama] -> test-results/menu/judul-<nama>-<ukuran>.png
import { chromium } from '@playwright/test';
const [detik = '1.6', ukuran = '1280x720', nama = 'awal', papan = ''] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
for (const u of ukuran.split(',')) {
  const [width, height] = u.split('x').map(Number), p = await b.newPage({ viewport: { width, height } });
  p.on('pageerror', (e) => console.log('ERROR', e.message)); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(m.text().slice(0, 300)));
  await p.goto('http://127.0.0.1:5173/dev/menu.html'); await p.waitForSelector('html[data-latar]', { timeout: 40000 });
  if (papan === "kosong") await p.addStyleTag({ content: '#menu{display:none}' });
  await p.evaluate((d) => window.latar.lompat(d), Number(detik)); await p.waitForTimeout(700);
  await p.screenshot({ path: `test-results/menu/judul-${nama}-${u}.png` }); await p.close();
}
await b.close();
