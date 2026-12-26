// node dev/kota.periksa.mjs: untuk semua stasiun, kota tidak menembus aula (juga aula ujung), tangga, atau kereta; dan rentang tiap peron memuat semua aulanya.
import { STATIONS, LINES } from '../src/tokyo/data/tokyo.ts';
import { servicesOf } from '../src/tokyo/core/services.ts';
import { buildPlan } from '../src/tokyo/core/plan.ts';
import { createFrame } from '../src/tokyo/world/city/streetFrame.ts';
import { layBuildings } from '../src/tokyo/world/city/streetBuildings.ts';
import { layStreets } from '../src/tokyo/world/city/streetDetail.ts';
import { createSurroundings } from '../src/tokyo/world/city/surroundings.ts';
import { TUNNEL_TOP, clearRange } from '../src/tokyo/world/train/ride/clear.ts';
import { createNetwork } from '../src/tokyo/world/city/paths.ts';
import { createProjection } from '../src/tokyo/world/city/proj.ts';

const services = servicesOf(LINES), bad = [], count = {}; let max = 0, tri = 0, tick = 0;
const box = (r, y0, y1, pad = 0) => ({ x0: r.x0 - pad, x1: r.x1 + pad, z0: r.z0, z1: r.z1, y0, y1 });
/** Ruang yang harus kosong: aula, bukaan tangga, dan badan kereta di tiap rel permukaan sampai batas dunia dekat. */
function keepOut(plan, f) {
  const stairs = plan.platforms.flatMap((p) => [p.stair, ...(p.far ? [p.far] : [])].map((r) => box(r, Math.min(p.y, 0) + 0.2, Math.max(p.y, 0) + 2.5)));
  const trains = plan.platforms.filter((p) => !p.service.line.underground).flatMap((p) => p.tracks.map((t) => box({ x0: t.x - 1.5, x1: t.x + 1.5, z0: f.r0, z1: f.r1 }, p.y - 0.9, p.y + 3.5)));
  return [...plan.halls.map((h) => box(h, 0.05, 4.9)), ...stairs, ...trains];
}
/** Segitiga pertama yang kotaknya memotong salah satu ruang. */
function pierced(p, spaces) {
  for (let i = 0; i < p.count; i += 3) {
    const lo = [0, 1, 2].map((k) => Math.min(...[0, 1, 2].map((j) => p.getComponent(i + j, k)))), hi = [0, 1, 2].map((k) => Math.max(...[0, 1, 2].map((j) => p.getComponent(i + j, k))));
    if (spaces.some((s) => hi[0] > s.x0 && lo[0] < s.x1 && hi[1] > s.y0 && lo[1] < s.y1 && hi[2] > s.z0 && lo[2] < s.z1)) return `${lo.map((v) => v.toFixed(1))} .. ${hi.map((v) => v.toFixed(1))}`;
  }
  return null;
}
for (const s of STATIONS) {
  const plan = buildPlan(s, services, (id) => id), b = plan.bounds, kind = plan.enclosed ? 'tertutup' : plan.platforms.some((p) => p.y > 0) ? 'layang' : 'aula di atas rel';
  count[kind] = (count[kind] ?? 0) + 1;
  for (const p of plan.platforms) {
    const c = clearRange(plan, p), own = plan.halls.filter((h) => h === plan.hall ? c.z0 <= 0 && c.z1 >= 14 : (h.z0 > 0) === (p.wing === 'selatan')), reach = own.every((h) => h === plan.hall || (h.z0 > c.z0 && h.z1 < c.z1));
    if (!reach || p.area.z0 < c.z0 || p.area.z1 > c.z1) bad.push(`${s.id} rentang ${p.service.id} ${c.z0}..${c.z1}`);
    if (p.service.line.underground && p.y + TUNNEL_TOP > 0) bad.push(`${s.id} terowongan ${p.service.id} menembus lantai aula`);
  }
  if (plan.enclosed) { const around = createSurroundings(plan, { time: 0 }); around.update(0, 0); around.setRiding(true); if (around.group.children.length) bad.push(`${s.id} tertutup tapi berkota`); around.dispose(); continue; }
  const t = performance.now(), f = createFrame(plan);
  layBuildings(f); layStreets(f);
  const ms = performance.now() - t; if (tick++ > 5) max = Math.max(max, ms); tri = Math.max(tri, f.kit.triangles + f.blocks.length * 10);
  const xs = plan.platforms.flatMap((p) => [p.area.x0, p.area.x1, ...p.tracks.map((q) => q.x)]), x0 = Math.min(...xs), x1 = Math.max(...xs);
  for (const k of [...f.blocks, ...f.signs]) {
    const r = Math.abs(Math.sin(k.ry)) > 0.7 ? k.d / 2 : k.w / 2, d = Math.abs(Math.sin(k.ry)) > 0.7 ? k.w / 2 : k.d / 2;
    const inX = k.x + r > b.x0 - 4 && k.x - r < b.x1 + 4, inZ = k.z + d > b.z0 && k.z - d < b.z1, lane = k.x + r > x0 && k.x - r < x1 && k.z + d > f.r0 + 12 && k.z - d < f.r1 - 12;
    if ((inX && inZ) || lane) bad.push(`${s.id} ${k.kind ?? 'gedung'} ${k.x.toFixed()},${k.z.toFixed()}`);
  }
  const p = f.kit.geometry().getAttribute('position');
  for (let i = 0; i < p.count; i++) if (p.getY(i) > f.ground + 0.05 && p.getX(i) > b.x0 - 3.9 && p.getX(i) < b.x1 + 3.9 && p.getZ(i) > b.z0 + 0.1 && p.getZ(i) < b.z1 - 0.1) { bad.push(`${s.id} benda di dalam batas ${p.getX(i).toFixed(1)},${p.getZ(i).toFixed(1)}`); break; }
  const hit = pierced(p, keepOut(plan, f));
  if (hit) bad.push(`${s.id} menembus aula/tangga/kereta ${hit}`);
}
const net = createNetwork(STATIONS, LINES, createProjection(STATIONS));
for (const s of services) for (let i = 1; i < s.stops.length; i++) for (const [a, c] of [[s.stops[i - 1], s.stops[i]], [s.stops[i], s.stops[i - 1]]]) if (!net.between(s.line.id, a, c)) bad.push(`jalur ${s.id} ${a}>${c}`);
console.log(`${STATIONS.length} stasiun (${Object.entries(count).map((e) => e.join(' ')).join(', ')}), ${LINES.length} jalur; pelanggaran ${bad.length}; tata kota maks ${max.toFixed(0)} ms; segitiga gedung+benda maks ${tri}`);
console.log(bad.slice(0, 12).join('\n'));
if (bad.length) process.exitCode = 1;
