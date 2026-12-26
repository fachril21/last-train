// node dev/jendela.shot.mjs nama "query" "meter:lihat meter:lihat ..."   (meter negatif = dari ujung perjalanan)
// butir berisi koma = kamera bebas saat berjalan: x,y,z,tx,ty,tz
// node dev/jendela.shot.mjs cek "query" "t0 t1 lihat"                     (ukur lompatan antar bingkai)
import { chromium } from '@playwright/test';
const [name, query, list] = process.argv.slice(2);
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: name === 'cek' ? { width: 640, height: 360 } : { width: 800, height: 450 } });
const say = (s) => process.stdout.write(`${s}\n`), seen = new Set();
page.on('console', (m) => { const s = m.text(); if (['error', 'warning'].includes(m.type()) && !/ReadPixels|404/.test(s) && !seen.has(s)) { seen.add(s); say(s.slice(0, 1200)); } });
page.on('pageerror', (e) => say(e.stack));
await page.goto(`http://127.0.0.1:5195/dev/jendela.html?${query}`);
await page.waitForFunction('window.ready', null, { timeout: 40000 });
if (name === 'cek') {
  const [t0, t1, ...views] = list.split(' '), total = await page.evaluate('stats.seconds'), abs = (t) => (Number(t) < 0 ? total + Number(t) : Number(t));
  for (const v of views) { say(`${v} ${JSON.stringify(await page.evaluate(`api.sweep(${abs(t0)},${abs(t1)},'${v}')`))}`); say(`  tukar ${JSON.stringify(await page.evaluate(`api.swap('${v}')`))}`); say(`  tiba ${JSON.stringify(await page.evaluate(`api.rebase('${v}')`))}`); }
} else {
  const total = await page.evaluate('stats.meters');
  say(JSON.stringify(await page.evaluate('stats')));
  const shots = [];
  for (const [i, item] of list.split(' ').entries()) {
    const [m, v] = item.split(':'), d = Number(m) < 0 || m === '-0' ? total + Number(m) : Number(m), s = await page.evaluate(item.includes(',') ? `api.look3(${item})` : `api.show(${d},'${v}')`);
    say(`${i} ${item} s=${s.done} panggilan=${s.calls} segitiga=${s.triangles} celah=${s.gapA}/${s.gapB} tampil=${s.shown} program=${s.programs}`);
    shots.push(`data:image/jpeg;base64,${(await page.locator('canvas').screenshot({ type: 'jpeg', quality: 85 })).toString('base64')}`);
  }
  // lembar kontak: 3 kolom
  await page.setViewportSize({ width: 1500, height: Math.ceil(shots.length / 3) * 282 });
  await page.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(3,500px);font:12px sans-serif">${shots.map((s, i) => `<div style="position:relative;height:282px"><img src="${s}" width="500"><b style="position:absolute;left:4px;top:4px;background:#fff">${i} ${list.split(' ')[i]}</b></div>`).join('')}`);
  await page.waitForTimeout(200);
  await page.screenshot({ path: `test-results/jendela/${name}.png` });
}
await browser.close();
