// Foto bagian peron dari kamera main. node dev/goto/peron.shot.mjs [nama,nama] [jam]
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';
const [pilih = '', jam = '16.5'] = process.argv.slice(2), KE = process.env.KE ?? 'test-results/goto/peron'; mkdirSync(KE, { recursive: true });
// Tokoh, lalu arah pandang (derajat, 0 = -z), kamera 4 m di belakangnya dan 1,9 m di atas lantainya.
const TITIK = {
  'kaki-tangga': [22, 0, 0.6, 0], 'tengah-tangga': [22.8, 3.5, -7, 0], 'puncak-tangga': [22, 7, -15.5, 0], 'turun-tangga': [22, 7, -17.5, 180],
  'tengah-utara': [24.6, 7, -34, 0], 'tengah-selatan': [19.4, 7, -36, 180], 'bangku': [24.4, 7, -30.6, 0, [24.8, 8.8, -26.8], [22, 7.9, -33]], 'kios': [24.2, 7, -41, 0, [25.6, 8.9, -38.6], [22.8, 8.2, -44]], 'kios-barat': [19.7, 7, -45.6, 180, [18.3, 8.9, -48.6], [21, 8.2, -43]], 'pintu-1': [19.2, 7, -46, -90], 'pintu-2': [24.8, 7, -57, 90], 'mesin': [24.4, 7, -66.6, -40, [25.4, 8.9, -63], [22.8, 8, -69]], 'ujung': [22, 7, -78, 0], 'dari-ujung': [23.5, 7, -80, 180],
};
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 1600, height: 900 } });
p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => m.type() === 'error' && console.log('KONSOL', m.text().slice(0, 300)));
const buka = async (tambah) => { await p.goto(`http://127.0.0.1:5173/dev/goto.html?bagian=${process.env.BAGIAN ?? 'peron'}&kereta&jam=${jam}${tambah}`); await p.waitForFunction(() => window.goto?.siap, null, { timeout: 60000 }); await p.evaluate(() => goto.scene.traverse((o) => { if (o.isMesh && !o.material.transparent && !o.material.isShaderMaterial) o.castShadow ||= o.parent?.children.length > 8 && !o.material.isMeshLambertMaterial; })); };
// Papan jadwal dan papan arah lama, hanya untuk memeriksa rangka tidak menembusnya.
const papan = () => p.evaluate(async () => {
  const S = '/src/tokyo/world/station/', [city, data, boards, lorong, atlas, seni, theme, batch, kit, isi] = await Promise.all(['/src/tokyo/core/city.ts', '/src/tokyo/data/tokyo.ts', ...['boards', 'lorong', 'atlas', 'art-signs', 'theme', 'batch', 'kit', 'papan'].map((n) => `${S}${n}.ts`)].map((u) => import(u)));
  const plan = city.createCity(data.STATIONS, data.LINES).plan('gotokuji'), b = boards.createBoards(plan, lorong.netOf(plan)), o = new atlas.AtlasOrder(); seni.orderSigns(o, plan, theme.themeOf(plan.seed)); const a = o.pack(), t = new batch.Batch(a.white);
  for (const s of isi.signList(plan)) kit.drawSign(t, a, s); b.setTime(16.5 * 3600); const papan = b.platforms.utara, M = papan.material.constructor; goto.scene.add(papan, t.build(new M({ map: a.texture, vertexColors: true })));
});
await buka(''); await papan();
console.log('waktu buat', JSON.stringify(await p.evaluate(() => goto.waktu)));
for (const [n, [x, y, z, d, dari, ke]] of Object.entries(TITIK)) {
  if (pilih && !pilih.split(',').includes(n)) continue;
  const a = (d * Math.PI) / 180, sx = Math.sin(a), sz = -Math.cos(a), naik = z > -14 && z < 0 ? -sz * -0.5 : 0;
  await p.evaluate(([x, y, z, sx, sz]) => { const lantai = (v) => 7 * Math.min(1, Math.max(0, -v / 14)); goto.tokoh.group.position.set(x, y || lantai(z), z); goto.tokoh.group.rotation.y = Math.atan2(sx, sz); const cz = z - sz * 4, cx = x - sx * 4 + sz * -0.7, mata = Math.min(lantai(cz) + 2.3, lantai(z) + 2) ; goto.pandang([cx, Math.max(mata, lantai(cz) + 1.6), cz], [x + sx * 4 + sz * -0.7, lantai(z + sz * 4) + 1.35, z + sz * 4]); }, [x, y, z, sx, sz]);
  if (dari) await p.evaluate(([a, b]) => goto.pandang(a, b), [dari, ke]);
  await p.waitForTimeout(250); console.log(n, JSON.stringify(await p.evaluate(() => { const { calls, triangles } = goto.info(); return { calls, triangles }; }))); await p.screenshot({ path: `${KE}/${n}.png` });
}
if (!pilih || pilih.includes('atas')) { await buka('&atas&tokoh=22,7,-40'); await p.evaluate(() => goto.pandang([22, 41, -25], [22, 7, -40])); await p.waitForTimeout(250); await p.screenshot({ path: `${KE}/atas.png` }); }
await b.close();
