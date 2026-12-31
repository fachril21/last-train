// Lembar foto satu model. node dev/seni/foto.mjs SM_Peti ['{"putar":0,"jarak":0.4,"y":1.5}' ...] -> test-results/seni/<nama>.png
import { chromium } from '@playwright/test';
const [nama, ...minta] = process.argv.slice(2), orang = nama.startsWith('SK_');
const sudut = minta.length ? minta.map((x) => JSON.parse(x)) : orang
  ? [{ putar: 180 }, { putar: 0 }, { putar: 215, pose: 'jalan' }, { putar: 90, pose: 'lari' }, { putar: 25, jarak: 0.32, y: 1.55 }, { putar: 200, jarak: 0.4, y: 1.3 }]
  : [{ putar: 25 }, { putar: 205 }, { putar: 90, tinggi: 0.1 }, { putar: 30, jarak: 0.45 }, { putar: -40, tinggi: 0.6 }, { putar: 20, jarak: 3 }];
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 640, height: 720 } }), log = new Set();
p.on('pageerror', (e) => log.add(`ERROR ${e.message}`)); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && log.add(m.text().slice(0, 300)));
await p.goto(`http://127.0.0.1:5173/dev/seni/pameran.html?m=${nama}`);
const siap = await p.waitForFunction(() => window.pameran?.siap, null, { timeout: 25000 }).catch(() => null);
if (siap) {
  const foto = []; for (const s of sudut) foto.push(await p.evaluate((s) => { pameran.potret(s); return document.querySelector('canvas').toDataURL('image/png'); }, s));
  const l = await b.newPage({ viewport: { width: 1920, height: 720 * Math.ceil(foto.length / 3) } }); await l.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(3,640px)">${foto.map((f) => `<img src="${f}" style="display:block">`).join('')}`); await l.screenshot({ path: `test-results/seni/${nama}.png` });
  console.log(nama, await p.evaluate(() => `${pameran.segitiga} segitiga, tinggi ${pameran.tinggi.toFixed(2)} m`));
}
console.log([...log].join('\n')); await b.close();
