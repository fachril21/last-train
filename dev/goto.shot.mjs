// Foto dan ukuran Gotokuji di dalam game. node dev/goto.shot.mjs [--amd] [--ukur] [--awalan=x] "nama;jam;x,z;yaw;pitch[;atas]" ...   (nama dimulai "id:" = stasiun lain)
import { chromium } from '@playwright/test';
const arg = process.argv.slice(2), flag = (n) => arg.includes(`--${n}`), isi = (n, d) => arg.find((a) => a.startsWith(`--${n}=`))?.split('=')[1] ?? d, spots = arg.filter((a) => !a.startsWith('--'));
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', flag('amd') ? '--force_low_power_gpu' : '--force_high_performance_gpu', ...(flag('ukur') ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : [])] });
const page = await browser.newPage({ viewport: flag('ukur') ? { width: 1920, height: 1080 } : { width: 1600, height: 900 } }), seen = new Set();
page.on('pageerror', (e) => { if (!seen.has(e.message)) { seen.add(e.message); console.log('ERROR', e.message, e.stack?.split('\n')[1]); } });
page.on('console', (m) => { const t = m.text().slice(0, 600); if (['error', 'warning'].includes(m.type()) && !seen.has(t)) { seen.add(t); console.log(m.type(), t); } });
// Isi tekstur di GPU menurut ukuran yang dipesan; target gambar layar tidak termasuk.
await page.addInitScript(() => { const P = WebGL2RenderingContext.prototype, isi = new Map(); let kini = null; window.memTekstur = () => ({ MB: Math.round([...isi.values()].reduce((a, b) => a + b, 0) / 1048576), n: isi.size, besar: [...isi.values()].sort((a, b) => b - a).slice(0, 8).map((x) => Math.round(x / 1048576)) });
  const b = P.bindTexture, s = P.texStorage2D, i = P.texImage2D, d = P.deleteTexture, byte = (f) => (f === 0x8814 ? 16 : f === 0x881a ? 8 : f === 0x8229 ? 1 : 4);
  P.bindTexture = function (t, x) { kini = x; return b.call(this, t, x); }; P.deleteTexture = function (x) { isi.delete(x); return d.call(this, x); };
  P.texStorage2D = function (t, l, f, w, h) { if (kini) isi.set(kini, w * h * byte(f) * (l > 1 ? 4 / 3 : 1)); return s.call(this, t, l, f, w, h); };
  P.texImage2D = function (...a) { if (kini && a[1] === 0 && a.length > 8) isi.set(kini, a[3] * a[4] * byte(a[2])); return i.apply(this, a); }; });
if (flag('gagal')) await page.route('**/SM_Bangku.glb', (r) => r.abort());
const setelan = isi('kualitas', ''); if (setelan) await page.addInitScript((k) => localStorage.setItem('kereta-terakhir/setelan-1', JSON.stringify({ kualitas: k })), setelan);
await page.goto(`${isi('alamat', 'http://127.0.0.1:5173')}/?debug&seed=7&level=1`); await page.waitForFunction(() => window.kt);
console.log(await page.evaluate(() => { const g = kt.renderer.getContext(); return g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL); }));
const t0 = Date.now(); if (!flag('lama')) { await page.waitForFunction(() => kt.stage.toon, null, { timeout: flag('gagal') ? 6000 : 55000 }).catch(() => console.log('Gotokuji baru tidak siap')); console.log('siap', Date.now() - t0, 'ms'); }
await page.getByRole('button', { name: /Perjalanan/ }).first().click(); await page.waitForTimeout(900); await page.evaluate(() => kt.choose()); await page.waitForTimeout(300);
for (const spot of spots) {
  const [nama, jam, pos, yaw = '0', pitch = '', atas] = spot.split(';'), [id, foto] = nama.includes(':') ? nama.split(':') : ['gotokuji', nama];
  await page.evaluate(([id, jam, pos, atas]) => {
    const s = kt.session, [x, z] = pos.split(',').map(Number); s.resting = true;
    s.journey = { ...s.journey, station: id, time: +jam * 3600, checked: +jam * 3600, path: [], ride: null, phase: 'station', waiting: false, pos: { x, z } };
    if (Boolean(atas) !== kt.stage.top) kt.stage.setTop(Boolean(atas));
  }, [id, jam, pos, atas ?? '']);
  await page.waitForTimeout(500);
  await page.evaluate(([yaw, pitch]) => { kt.stage.view.face(+yaw); if (pitch) kt.stage.view.pitch = +pitch; }, [yaw, pitch]);
  await page.waitForTimeout(flag('ukur') ? 700 : 1300);
  console.log(foto, JSON.stringify(await page.evaluate(async (n) => {
    const f = []; let l = performance.now(); await new Promise((ok) => { const g = (t) => { f.push(t - l); l = t; f.length < n ? requestAnimationFrame(g) : ok(); }; requestAnimationFrame(g); });
    f.splice(0, 5); f.sort((a, b) => a - b); const { render: r, memory: m, programs } = kt.renderer.info;
    return { ms: +f[f.length >> 1].toFixed(1), p95: +f[Math.floor(f.length * 0.95)].toFixed(1), calls: r.calls, tris: r.triangles, tex: m.textures, geo: m.geometries, program: programs.length, rasio: kt.ratio, bayang: kt.stage.sun.shadow.mapSize.x, toon: !!kt.stage.place?.toon, tekstur: memTekstur() };
  }, flag('ukur') ? 300 : 40)));
  if (!flag('ukur')) await page.screenshot({ path: `test-results/goto/pondasi/${isi('awalan', '')}${foto}.png` });
}
await browser.close();
