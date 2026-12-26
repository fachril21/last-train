import { chromium } from '@playwright/test';
// node dev/petunjuk.cek.mjs: rakit semua stasiun (utuh, dilewati kereta, dan dengan tangga ditutup) lalu ukur waktunya
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const page = await browser.newPage();
await page.goto('http://127.0.0.1:5194/dev/petunjuk.html');
await page.waitForFunction(() => 'rakit' in window);
const times = await page.evaluate(() => window.rakit());
process.stdout.write(`terlama ${JSON.stringify(times.slice(0, 5))}\nmedian ${times[times.length >> 1][1]} ms\n`);
const bad = await page.evaluate(() => {
  const { city, createStationView, withClosure } = window, out = [];
  const build = (name, plan, act = () => {}) => { try { const v = createStationView(plan, { time: 60_000 }); act(v); v.dispose(); } catch (e) { out.push(`${name}: ${e.message}`); } };
  for (const id of city.stations.keys()) {
    const plan = city.plan(id);
    build(id, plan, (v) => { for (const p of plan.platforms) v.highlight(p.tracks[0].id, null); for (const e of ['barat', 'timur']) v.highlight(null, e); });
    const p = plan.platforms.at(-1);
    build(`${id} lewat`, { ...plan, platforms: [p], props: [] });
    if (p.far) for (const end of ['dekat', 'jauh']) { const shut = withClosure(city, { station: id, serviceId: p.service.id, end }).plan(id); build(`${id} ${end}`, shut, (v) => { v.highlight(p.tracks[0].id, null); v.highlight(null, 'timur'); }); build(`${id} ${end} lewat`, { ...shut, platforms: shut.platforms.slice(-1), props: [] }); }
  }
  return out;
});
process.stdout.write(`gagal dirakit: ${bad.length} ${bad.slice(0, 5).join(' | ')}\n`);
await browser.close();
