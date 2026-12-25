// node dev/kota.periksa.mjs: tidak ada gedung/benda di dalam batas stasiun atau koridor rel, untuk semua stasiun.
import { STATIONS, LINES } from '../src/tokyo/data/tokyo.ts';
import { servicesOf } from '../src/tokyo/core/services.ts';
import { buildPlan } from '../src/tokyo/core/plan.ts';
import { createFrame, GROUND_Y } from '../src/tokyo/world/city/streetFrame.ts';
import { layBuildings } from '../src/tokyo/world/city/streetBuildings.ts';
import { layStreets } from '../src/tokyo/world/city/streetDetail.ts';
import { createNetwork } from '../src/tokyo/world/city/paths.ts';
import { createProjection } from '../src/tokyo/world/city/proj.ts';

const services = servicesOf(LINES), bad = []; let max = 0, tri = 0, tick = 0;
for (const s of STATIONS) {
  const plan = buildPlan(s, services, (id) => id), t = performance.now(), f = createFrame(plan), b = plan.bounds;
  layBuildings(f); layStreets(f);
  const ms = performance.now() - t; if (tick++ > 5) max = Math.max(max, ms); tri = Math.max(tri, f.kit.triangles + f.blocks.length * 10);
  const xs = plan.platforms.flatMap((p) => [p.area.x0, p.area.x1, ...p.tracks.map((q) => q.x)]), x0 = Math.min(...xs), x1 = Math.max(...xs);
  for (const k of [...f.blocks, ...f.signs]) {
    const r = Math.abs(Math.sin(k.ry)) > 0.7 ? k.d / 2 : k.w / 2, d = Math.abs(Math.sin(k.ry)) > 0.7 ? k.w / 2 : k.d / 2;
    const inX = k.x + r > b.x0 - 4 && k.x - r < b.x1 + 4, inZ = k.z + d > b.z0 && k.z - d < b.z1, lane = k.x + r > x0 && k.x - r < x1 && k.z + d > b.z0 - 150 && k.z - d < b.z1 + 150;
    if ((inX && inZ) || lane) bad.push(`${s.id} ${k.kind ?? 'gedung'} ${k.x.toFixed()},${k.z.toFixed()}`);
  }
  const p = f.kit.geometry().getAttribute('position');
  for (let i = 0; i < p.count; i++) if (p.getY(i) > GROUND_Y + 0.05 && p.getX(i) > b.x0 - 3.9 && p.getX(i) < b.x1 + 3.9 && p.getZ(i) > b.z0 + 0.1 && p.getZ(i) < b.z1 - 0.1) { bad.push(`${s.id} benda di dalam batas ${p.getX(i).toFixed(1)},${p.getZ(i).toFixed(1)}`); break; }
}
const net = createNetwork(STATIONS, LINES, createProjection(STATIONS));
for (const s of services) for (let i = 1; i < s.stops.length; i++) for (const [a, c] of [[s.stops[i - 1], s.stops[i]], [s.stops[i], s.stops[i - 1]]]) if (!net.between(s.line.id, a, c)) bad.push(`jalur ${s.id} ${a}>${c}`);
console.log(`${STATIONS.length} stasiun, ${LINES.length} jalur; pelanggaran ${bad.length}; tata kota maks ${max.toFixed(0)} ms; segitiga gedung+benda maks ${tri}`);
console.log(bad.slice(0, 12).join('\n'));
