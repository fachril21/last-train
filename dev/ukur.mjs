// Mainkan sebagian perjalanan di Chrome sungguhan, ambil gambar, dan ukur beban gambar + fps.
// Jalankan: node dev/ukur.mjs [alamat] [seed]   (server harus sudah hidup)
import { chromium } from '@playwright/test';
const [url = 'http://127.0.0.1:4180', seed = '7'] = process.argv.slice(2);
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
page.on('pageerror', (e) => console.log('ERROR', e.message)); page.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(m.type(), m.text().slice(0, 300)));
const shot = (n) => page.screenshot({ path: `test-results/shots/ukur-${n}.png` });
const stat = async (n) => console.log(n.padEnd(10), JSON.stringify(await page.evaluate(async () => {
  const frames = []; let last = performance.now();
  await new Promise((done) => { const f = (t) => { frames.push(t - last); last = t; frames.length < 90 ? requestAnimationFrame(f) : done(); }; requestAnimationFrame(f); });
  frames.shift(); frames.sort((a, b) => a - b);
  const { info } = kt.renderer; return { calls: info.render.calls, tris: info.render.triangles, msMedian: +frames[45].toFixed(1), msP95: +frames[84].toFixed(1), geo: info.memory.geometries, tex: info.memory.textures, ratio: kt.ratio };
})));
const t0 = Date.now();
await page.goto(`${url}/?debug&seed=${seed}`); await page.waitForFunction(() => window.kt?.screen === 'judul'); console.log('muat', Date.now() - t0, 'ms', await page.evaluate(() => { const g = kt.renderer.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return e && g.getParameter(e.UNMASKED_RENDERER_WEBGL); }));
await page.waitForTimeout(1500); await stat('judul'); await shot('1-judul');
await page.getByRole('button', { name: /Perjalanan/ }).click(); await page.waitForTimeout(1500); await shot('2-hp');
await page.evaluate(() => kt.choose('0')); await page.waitForTimeout(1500); await stat('aula'); await shot('3-aula');
const target = () => page.evaluate(() => { const s = kt.session, g = s.guide(), t = kt.city.plan(s.journey.station).platforms.flatMap((p) => p.tracks).find((x) => x.id === g.trackId); if (t) kt.queue({ target: t.doors[4] }); });
await target(); await page.waitForTimeout(3500); await shot('4-jalan'); await stat('jalan');
await page.waitForFunction(() => kt.session.journey.moving === false, null, { timeout: 30000 }); await page.waitForTimeout(500); await stat('peron'); await shot('5-peron');
await page.keyboard.press('KeyV'); await page.waitForTimeout(600); await stat('atas'); await shot('6-atas'); await page.keyboard.press('KeyV');
await page.keyboard.press('KeyT');
await page.waitForFunction(() => kt.session.canBoard(), null, { timeout: 60000 }); await page.waitForTimeout(700); await stat('kereta-tiba'); await shot('7-tiba');
await page.waitForFunction(() => kt.session.canBoard() || kt.session.journey.ride, null, { timeout: 60000 }); await page.keyboard.press('KeyE');
await page.waitForFunction(() => kt.session.journey.ride, null, { timeout: 8000 }); await page.waitForTimeout(900); await shot('8-naik'); await stat('naik');
await page.waitForFunction(() => kt.stage.rideView.group.visible, null, { timeout: 30000 }); await page.waitForTimeout(400); await shot('9-melaju'); await stat('melaju');
// Lihat dua stasiun lagi dari dalam kereta: apakah ada sendatan?
await page.evaluate(() => { window.jeda = []; let l = performance.now(); const f = (t) => { if (t - l > 34) jeda.push(Math.round(t - l)); l = t; requestAnimationFrame(f); }; requestAnimationFrame(f); });
await page.waitForTimeout(9000); await shot('10-lewat'); console.log('sendatan > 34 ms selama 9 dtk di kereta:', JSON.stringify(await page.evaluate(() => jeda)));
await browser.close();
