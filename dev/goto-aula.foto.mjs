// Foto aula Gotokuji dari kamera main, dan periksa tidak ada benda di luar kotak denah. node dev/goto-aula.foto.mjs [nama ...]
import { chromium } from '@playwright/test';
const SUDUT = { // kamera 2,3 m, 4 m di belakang tokoh: [kamera, lihat, tokoh]
  mulai: [[9, 2.3, 7.5], [30, 1.2, 7], [13, 0, 7.5]], barat: [[13.2, 2.3, 7.4], [0, 1.2, 7.2], [9.2, 0, 7.4]], timur: [[30.2, 2.3, 7], [44, 1.2, 7.4], [34.2, 0, 7.1]], tengah: [[27, 2.3, 8.6], [8, 1.2, 6], [23, 0, 8]],
  tangga: [[22.6, 2.3, 9.4], [22, 1.9, -6], [22.3, 0, 5.4]], loket: [[12.4, 2.3, 6.6], [9.4, 1.2, 0], [10.8, 0, 3]], loker: [[21, 2.3, 5.6], [13.6, 1, 0], [17.4, 0, 3.6]], minuman: [[21.4, 2.3, 8.6], [15, 1.1, 14.4], [18, 0, 10.6]],
  rak: [[27, 2.3, 9], [35, 1.3, 14.4], [30.6, 0, 11]], atas: [[22, 34, 22], [22, 0, 7], [22, 0, 7.5]], luar: [[-9, 2.6, 4], [2, 1.6, 8], [-5.4, 0, 6]], peron: [[22, 9.6, -20], [22, 6, 10], [22, 7, -16]],
};
const minta = process.argv.slice(2), browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] }), page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
await page.routeWebSocket(/./, () => {}); // tanpa muat ulang saat file lain disunting
page.on('pageerror', (e) => console.log('ERROR', e.message)); page.on('console', (m) => m.type() === 'error' && console.log(m.text().slice(0, 400)));
const buka = async (atas) => { await page.goto(`http://127.0.0.1:5173/dev/goto.html?bagian=${process.env.BAGIAN ?? 'aula'}${atas ? '&atas' : ''}`); await page.waitForFunction(() => window.goto?.siap, null, { timeout: 40000 }); };
await buka(false);
console.log(JSON.stringify(await page.evaluate(async () => {
  const { createCity } = await import('/src/tokyo/core/city.ts'), { LINES, STATIONS } = await import('/src/tokyo/data/tokyo.ts'), plan = createCity(STATIONS, LINES).plan('gotokuji'), props = plan.props.filter((p) => p.y === 0).map((p) => p.rect);
  const luar = new Map(), { x1: W, z1: D } = plan.hall, info = { mesh: 0, segitiga: 0 };
  for (const g of goto.scene.children) if (g.isGroup && g !== goto.tokoh.group) g.traverse((o) => {
    if (!o.isMesh) return; const p = o.geometry.getAttribute('position').clone().applyMatrix4(o.matrixWorld); info.mesh++; info.segitiga += (o.geometry.index?.count ?? p.count) / 3;
    for (let i = 0; i < p.count; i++) { const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]; if (y < 0.03 || y > 2.4 || x < 0.31 || x > W - 0.31 || z < 0.31 || z > D - 0.31 || props.some((r) => x > r.x0 - 0.21 && x < r.x1 + 0.21 && z > r.z0 - 0.21 && z < r.z1 + 0.21)) continue; const k = [x, y, z].map((v) => v.toFixed(1)).join(','); luar.set(k, 1); }
  });
  return { waktu: goto.waktu, ...info, diLuarKotak: [...luar.keys()].slice(0, 20) };
})));
for (const [nama, [a, b, t]] of Object.entries(SUDUT)) {
  if (minta.length && !minta.includes(nama)) continue;
  if (nama === 'atas') await buka(true); else if (page.url().includes('atas')) await buka(false);
  await page.evaluate(([a, b, t]) => { goto.tokoh.group.position.set(...t); goto.tokoh.group.rotation.y = Math.atan2(t[0] - a[0], t[2] - a[2]); goto.pandang(a, b); }, [a, b, t]); await page.waitForTimeout(400);
  await page.screenshot({ path: `test-results/goto/aula/${nama}.png` }); console.log(nama, JSON.stringify(await page.evaluate(() => { const i = goto.info(); return [i.calls, i.triangles]; })));
}
await browser.close();
