// Biaya tiap lapisan Gotokuji di GPU: matikan satu per satu. node dev/goto.biaya.mjs [--rtx] [x,z] [yaw] [jam]
import { chromium } from '@playwright/test';
const arg = process.argv.slice(2).filter((a) => !a.startsWith('--')), [pos = '13,7.5', yaw = '1.57', jam = '16.5'] = arg;
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', process.argv.includes('--rtx') ? '--force_high_performance_gpu' : '--force_low_power_gpu', '--disable-gpu-vsync', '--disable-frame-rate-limit'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await page.goto('http://127.0.0.1:5191/?debug&seed=7&level=1'); await page.waitForFunction(() => window.kt?.stage.toon, null, { timeout: 60000 });
await page.getByRole('button', { name: /Perjalanan/ }).first().click(); await page.waitForTimeout(900); await page.evaluate(() => kt.choose());
await page.evaluate(([pos, jam]) => { const s = kt.session, [x, z] = pos.split(',').map(Number); s.resting = true; s.journey = { ...s.journey, station: 'gotokuji', time: jam * 3600, checked: jam * 3600, path: [], ride: null, phase: 'station', waiting: false, pos: { x, z } }; }, [pos, jam]);
await page.waitForTimeout(700); await page.evaluate((y) => kt.stage.view.face(+y), yaw); await page.waitForTimeout(600);
console.log(await page.evaluate(async () => {
  const st = kt.stage, r = kt.renderer, p = st.place, ukur = async () => { const f = []; let l = performance.now(); await new Promise((ok) => { const g = (t) => { f.push(t - l); l = t; f.length < 70 ? requestAnimationFrame(g) : ok(); }; requestAnimationFrame(g); }); f.splice(0, 8); f.sort((a, b) => a - b); return +f[f.length >> 2].toFixed(1); };
  const penuh = { rasio: 1, bayangan: 2048, selang: 1, garis: true, orang: 1 }, out = {}, tanpa = async (nama, mati, hidup) => { mati(); out[nama] = await ukur(); hidup(); };
  const lapis = (o) => [() => o.layers.set(5), () => o.layers.set(0)], semua = (g) => { const l = []; g.traverse((o) => l.push(o)); return [() => l.forEach((o) => o.layers.set(5)), () => l.forEach((o) => o.layers.set(0))]; };
  const daftar = (g) => { const l = []; g.traverse((o) => { if (o.isMesh) { const n = o.geometry.index?.count ?? o.geometry.attributes.position.count; l.push([Math.round((n / 3) * (o.count ?? o.geometry.instanceCount ?? 1)), o.castShadow ? 'B' : '-', o.name || o.material.type]); } }); l.sort((a, b) => b[0] - a[0]); return { mesh: l.length, tris: l.reduce((a, x) => a + (Number.isFinite(x[0]) ? x[0] : 0), 0), bayang: l.reduce((a, x) => a + (x[1] === 'B' && Number.isFinite(x[0]) ? x[0] : 0), 0), besar: l.slice(0, 6).join(' ') }; };
  for (const [n, g] of [['aula', p.view.group.children[0]], ['peron', p.view.group.children[1]], ['luar', p.around.group], ['orang', p.crowd.group], ['tokoh', st.toon.tokoh.group]]) out['isi ' + n] = daftar(g);
  const g0 = st.setMutu.bind(st); st.setMutu = () => {}; const setel = g0; // penurunan otomatis dimatikan selama mengukur
  setel(penuh); out.penuh = await ukur();
  await tanpa('tanpaBayangan', () => setel({ ...penuh, selang: 1e9 }), () => setel(penuh));
  await tanpa('bayangan1024', () => setel({ ...penuh, bayangan: 1024 }), () => setel(penuh));
  const [aula, peron] = p.view.group.children;
  for (const [n, g] of [['aula', aula], ['peron', peron], ['luar', p.around.group], ['orang', p.crowd.group], ['langit', st.toon.suasana.langit]]) await tanpa(`tanpa ${n}`, ...semua(g));
  const garis = []; st.scene.traverse((o) => { if (o.material?.uniforms?.tebal) garis.push(o.material); }); await tanpa('tanpaGaris', () => garis.forEach((m) => { m.visible = false; }), () => garis.forEach((m) => { m.visible = true; }));
  r.setPixelRatio(0.5); out.setengahResolusi = await ukur(); r.setPixelRatio(1); out.penuhLagi = await ukur(); return JSON.stringify(out, null, 1);
}));
await browser.close();
