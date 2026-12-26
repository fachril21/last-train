import * as THREE from 'three';
import { HALL_DEPTH, PLATFORM_LENGTH, type ExitSide, type Kind, type Platform, type Rect, type StationPlan } from '../../types.ts';
import { AtlasOrder } from './atlas.ts';
import { orderShops } from './art-shops.ts';
import { orderSigns } from './art-signs.ts';
import { Batch, Fx, rgb } from './batch.ts';
import { createBoards } from './boards.ts';
import { buildExits, buildFacade } from './exits.ts';
import { createGuide } from './guide.ts';
import { buildHallProps } from './hall-props.ts';
import { buildHallSigns } from './hall-signs.ts';
import { buildHall, wallGlow } from './hall.ts';
import { type HallKit, type HallLayers, type Kit, type WingLayers, roomOf } from './kit.ts';
import { type Net, netOf, runOf } from './lorong.ts';
import { type Family, type Materials, createMaterials } from './materials.ts';
import { signList } from './papan.ts';
import { buildDetail } from './platform-detail.ts';
import { buildPlatforms } from './platforms.ts';
import { buildStairs } from './stairs.ts';
import { themeOf } from './theme.ts';
import { type WingInfo, buildTracks, opensThrough } from './tracks.ts';

export interface DepartureRow { readonly trackNumber: number; readonly letter: string; readonly color: string; readonly kind: Kind; readonly toward: string; readonly time: string; readonly note: string }
export interface StationView {
  readonly group: THREE.Group;
  update(time: number, dt: number, cameraPos: THREE.Vector3): void;
  setTopView(on: boolean): void;
  setDepartures(rows: DepartureRow[]): void;
  highlight(trackId: string | null, exit: ExitSide | null): void;
  dispose(): void;
}
interface HallView { readonly hall: Rect; readonly group: THREE.Group; /** null: aula yang hanya dilewati kereta, isinya tidak dirakit. */ readonly inner: THREE.Group | null; readonly ceiling: THREE.Group; readonly facade: THREE.Group; readonly deck: THREE.Group }
interface WingView { readonly info: WingInfo; readonly base: THREE.Group; readonly roof: THREE.Group; readonly top: THREE.Group; readonly details: readonly { readonly p: Platform; readonly group: THREE.Group }[] }

const HALL_SEEN = 46, INSIDE = 0.4, FOOT = 4, STAIR_SEEN = 46, TOP_VIEW = 34,
  LOW_LEVEL = 0.2, HIGH_LEVEL = 4.7; // tinggi kamera yang memisahkan aula dari peron bawah dan peron layang

function groupOf(...parts: readonly THREE.Object3D[]): THREE.Group { const g = new THREE.Group(); if (parts.length) g.add(...parts); return g; }
/** Mesh untuk tiap penampung yang ada isinya; yang kosong tidak perlu draw call. */
const meshes = (...list: readonly (readonly [Batch | Fx, THREE.Material])[]): THREE.Mesh[] => list.filter(([b]) => !b.empty).map(([b, m]) => b.build(m));

function hallView(k: HallKit, m: Materials, floor: THREE.Material, isPassing: boolean): HallView {
  const make = () => new Batch(k.atlas.white);
  const L: HallLayers = { main: make(), signs: make(), ceiling: make(), tile: new Batch(), floor: new Batch(), tactile: new Batch(), glass: new Batch(), fx: new Fx(), facade: make(), facadeLit: make(), deck: make(), deckLit: make(), deckFx: new Fx() };
  buildFacade(L, k);
  if (!isPassing) { buildHall(L, k); buildHallProps(L, k); buildHallSigns(L, k); buildExits(L, k); }
  const glass = meshes([L.glass, m.glass]);
  for (const g of glass) g.renderOrder = 5;
  const inner = isPassing ? null : groupOf(...meshes([L.main, m.dalam.atlas], [L.signs, m.signs], [L.tile, m.dalam.tile], [L.floor, floor], [L.tactile, m.dalam.tactile], [L.fx, m.dalam.fx]), ...glass);
  const ceiling = groupOf(...meshes([L.ceiling, m.plafon])), facade = groupOf(...meshes([L.facade, m.luar.atlas], [L.facadeLit, m.dalam.atlas])), deck = groupOf(...meshes([L.deck, m.luar.atlas], [L.deckLit, m.dalam.atlas], [L.deckFx, m.luar.fx]));
  const group = groupOf(...(inner ? [inner] : []), ceiling, facade, deck);
  group.position.z = k.room.hall.z0;
  return { hall: k.room.hall, group, inner, ceiling, facade, deck };
}

function wingInfo(plan: StationPlan, side: Platform['wing']): WingInfo | null {
  const platforms = plan.platforms.filter((p) => p.wing === side), first = platforms[0], last = platforms.at(-1);
  if (!first || !last) return null;
  const isSouth = side === 'selatan', isLayang = first.y > 0;
  return { platforms, isSouth, isUnder: first.service.line.underground, isThrough: isLayang || opensThrough(plan, isSouth), isLayang, y: first.y, run: runOf(first), hasFar: first.far !== null, left: Math.min(...platforms.map((p) => p.area.x0)) - 4, right: last.area.x1 + 4 };
}

function wingView(info: WingInfo, k: Kit, m: Materials): WingView {
  const f: Family = info.isUnder ? m.bawah : m.luar, glow = m.bawah.atlas, make = () => new Batch(k.atlas.white);
  const base = make(), roof = make(), lit = info.isUnder ? base : make(), roofLit = info.isUnder ? roof : make();
  const L: WingLayers = { base, lit, roof, roofLit, tile: new Batch(), floor: new Batch(), tactile: new Batch(), top: make(), fx: new Fx() };
  buildTracks(L, k, info); buildPlatforms(L, k, info);
  for (const p of info.platforms) buildStairs(L, k, p);
  const parts = groupOf(...meshes([base, f.atlas], [L.tile, f.tile], [L.floor, f.floor], [L.tactile, f.tactile], [L.fx, f.fx])), roofs = groupOf(...meshes([roof, info.isUnder ? m.plafon : f.atlas]));
  if (lit !== base) { parts.add(lit.build(glow)); roofs.add(roofLit.build(glow)); } // atap peron setinggi kamera: baloknya harus larut saat dekat
  const details = info.platforms.map((p) => {
    const solid = make(), bright = info.isUnder ? solid : make(), signs = make(), fx = new Fx();
    buildDetail({ solid, lit: bright, signs }, fx, k, p);
    return { p, group: groupOf(...meshes([solid, f.atlas], [signs, m.signs], [fx, f.fx], ...(bright === solid ? [] : [[bright, glow] as const]))) };
  });
  return { info, base: parts, roof: roofs, top: groupOf(...meshes([L.top, m.luar.atlas])), details };
}

function makeKit(plan: StationPlan, net: Net): Kit {
  const theme = themeOf(plan.seed), order = new AtlasOrder();
  orderSigns(order, plan, theme); orderShops(order);
  return { plan, signs: signList(plan, net), mouths: [...net.mouths.values()].flat(), theme, atlas: order.pack(), accent: rgb(theme.accent), deep: rgb(theme.accentDeep), wood: rgb(theme.wood) };
}

function distanceTo(p: Platform, c: THREE.Vector3): number {
  const dx = Math.max(p.area.x0 - c.x, 0, c.x - p.area.x1), dz = Math.max(0, Math.abs(c.z - (p.area.z0 + p.area.z1) / 2) - PLATFORM_LENGTH / 2);
  return Math.hypot(dx, dz);
}

const gapZ = (h: Rect, z: number): number => Math.max(h.z0 - z, z - h.z1, 0);

/** Stasiun lengkap dari denah. Permukaan penutup satu sisi, jadi kamera di luar ruangan tetap melihat ke dalam. */
export function createStationView(plan: StationPlan, o: { time: number }): StationView {
  const net = netOf(plan), k = makeKit(plan, net), infos = (['selatan', 'utara'] as const).flatMap((s) => wingInfo(plan, s) ?? []), rooms = plan.halls.map((h) => roomOf(k, h)), isPassing = !plan.props.some((p) => p.y === 0);
  const origin = (isUnder: boolean) => { const w = infos.find((i) => i.isUnder === isUnder); return { x: w?.left ?? 0, z: w?.platforms[0]?.area.z0 ?? 0 }; };
  const materials = createMaterials({ atlas: k.atlas, theme: k.theme, seed: plan.seed, halls: rooms.map((r) => ({ rect: r.hall, wall: wallGlow(r) })), ceiling: rooms[0]!.ceiling, stripLuar: origin(false), stripBawah: origin(true) });
  const halls = rooms.map((room, i) => hallView({ ...k, room }, materials, materials.lantai[i]!, isPassing)), wings = infos.map((i) => wingView(i, k, materials)), boards = createBoards(plan, net), guide = createGuide(plan);
  const group = groupOf(...halls.map((h) => h.group), ...boards.halls, boards.platforms.selatan, boards.platforms.utara, guide.group, ...wings.flatMap((w) => [w.base, w.roof, w.top, ...w.details.map((d) => d.group)]));
  let isTop = false;
  const cull = (c: THREE.Vector3): void => {
    // Kamera di dekat rel sayap ini, bukan di aula. Dari atas, ketinggiannya bertambah setinggi TOP_HEIGHT.
    const side = wings.find((w) => w.info.isSouth === c.z > HALL_DEPTH / 2), y = side?.info.y ?? 0, onPlatform = !isTop && (y < 0 ? c.y < LOW_LEVEL : y > 0 && c.y > HIGH_LEVEL);
    const here = onPlatform ? undefined : halls.find((h) => gapZ(h.hall, c.z) < INSIDE), run = side?.info.run ?? 0;
    halls.forEach((h, i) => {
      const gap = gapZ(h.hall, c.z), isNear = isTop ? gap < STAIR_SEEN : gap < run + FOOT;
      if (h.inner) h.inner.visible = isNear;
      h.ceiling.visible = !isTop && isNear && c.y < rooms[i]!.ceiling - 0.1; boards.halls[i]!.visible = isNear && !isTop && !isPassing;
      h.facade.visible = !isTop && h !== here; h.deck.visible = isTop || isNear || (gap < HALL_SEEN && !plan.enclosed);
    });
    for (const w of wings) {
      const isMine = !onPlatform || w === side, isHidden = isTop && w.info.isLayang && c.y < w.info.y / 2 + TOP_VIEW; // dari atas, rel layang akan menutupi pemain di aula
      w.base.visible = isMine && !isHidden; w.roof.visible = isMine && !isTop; w.top.visible = !isTop && !onPlatform;
      for (const d of w.details) d.group.visible = !isHidden && (isTop || (isMine && onPlatform && distanceTo(d.p, c) < (w.info.isUnder ? 6 : 14)));
      boards.platforms[w.info.isSouth ? 'selatan' : 'utara'].visible = !isTop && isMine && (onPlatform || c.y < 2.5);
    }
  };
  const view: StationView = {
    group,
    update(time, dt, cameraPos) { materials.setTime(time); boards.setTime(time); guide.update(dt, isTop ? null : cameraPos); cull(cameraPos); },
    setTopView(on) { isTop = on; },
    setDepartures(rows) { boards.setRows(rows); },
    highlight(trackId, exit) { guide.set(trackId, exit); },
    dispose() {
      group.removeFromParent();
      group.traverse((x) => { if (x instanceof THREE.Mesh) (x.geometry as THREE.BufferGeometry).dispose(); });
      materials.dispose(); boards.dispose(); guide.dispose();
    },
  };
  view.update(o.time, 0, new THREE.Vector3(plan.hall.x1 / 2, 3, HALL_DEPTH / 2));
  return view;
}
