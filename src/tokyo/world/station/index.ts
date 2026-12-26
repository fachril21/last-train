import * as THREE from 'three';
import { HALL_DEPTH, PLATFORM_LENGTH, type ExitSide, type Kind, type Platform, type StationPlan } from '../../types.ts';
import { AtlasOrder } from './atlas.ts';
import { orderShops } from './art-shops.ts';
import { orderSigns } from './art-signs.ts';
import { Batch, Fx, rgb } from './batch.ts';
import { createBoards } from './boards.ts';
import { buildExits } from './exits.ts';
import { createGuide } from './guide.ts';
import { buildHallProps } from './hall-props.ts';
import { buildHallSigns } from './hall-signs.ts';
import { buildHall, wallGlow } from './hall.ts';
import type { HallLayers, Kit, WingLayers } from './kit.ts';
import { type Family, type Materials, createMaterials } from './materials.ts';
import { gantrySpots, signList } from './papan.ts';
import { buildDetail } from './platform-detail.ts';
import { buildPlatforms } from './platforms.ts';
import { buildStairs } from './stairs.ts';
import { themeOf } from './theme.ts';
import { type WingInfo, buildTracks } from './tracks.ts';

export interface DepartureRow { readonly trackNumber: number; readonly letter: string; readonly color: string; readonly kind: Kind; readonly toward: string; readonly time: string; readonly note: string }
export interface StationView {
  readonly group: THREE.Group;
  update(time: number, dt: number, cameraPos: THREE.Vector3): void;
  setTopView(on: boolean): void;
  setDepartures(rows: DepartureRow[]): void;
  highlight(trackId: string | null, exit: ExitSide | null): void;
  dispose(): void;
}
interface HallView { readonly inner: THREE.Group; readonly ceiling: THREE.Mesh; readonly facade: THREE.Group; readonly deck: THREE.Group }
interface WingView { readonly info: WingInfo; readonly base: THREE.Group; readonly roof: THREE.Group; readonly top: THREE.Mesh; readonly details: readonly { readonly p: Platform; readonly group: THREE.Group }[] }

const HALL_SEEN = 46, INSIDE = 0.4;

function groupOf(...parts: readonly THREE.Object3D[]): THREE.Group { const g = new THREE.Group(); g.add(...parts); return g; }

function hallView(k: Kit, m: Materials): HallView {
  const make = () => new Batch(k.atlas.white);
  const L: HallLayers = { main: make(), signs: make(), ceiling: make(), tile: new Batch(), floor: new Batch(), tactile: new Batch(), glass: new Batch(), fx: new Fx(), facade: make(), facadeLit: make(), deck: make(), deckLit: make(), deckFx: new Fx() };
  buildHall(L, k); buildHallProps(L, k); buildHallSigns(L, k); buildExits(L, k);
  const glass = L.glass.build(m.glass);
  glass.renderOrder = 5;
  return {
    inner: groupOf(L.main.build(m.dalam.atlas), L.signs.build(m.signs), L.tile.build(m.dalam.tile), L.floor.build(m.dalam.floor), L.tactile.build(m.dalam.tactile), glass, L.fx.build(m.dalam.fx)),
    ceiling: L.ceiling.build(m.plafon), facade: groupOf(L.facade.build(m.luar.atlas), L.facadeLit.build(m.dalam.atlas)),
    deck: groupOf(L.deck.build(m.luar.atlas), L.deckLit.build(m.dalam.atlas), L.deckFx.build(m.luar.fx)),
  };
}

function wingInfo(plan: StationPlan, side: Platform['wing']): WingInfo | null {
  const platforms = plan.platforms.filter((p) => p.wing === side), first = platforms[0], last = platforms.at(-1);
  if (!first || !last) return null;
  return { platforms, isSouth: side === 'selatan', isUnder: first.service.line.underground, isThrough: platforms.length === plan.platforms.length, left: first.area.x0 - 4, right: last.area.x1 + 4 };
}

function wingView(info: WingInfo, k: Kit, m: Materials): WingView {
  const f: Family = info.isUnder ? m.bawah : m.luar, glow = m.bawah.atlas, make = () => new Batch(k.atlas.white);
  const base = make(), roof = make(), lit = info.isUnder ? base : make(), roofLit = info.isUnder ? roof : make();
  const L: WingLayers = { base, lit, roof, roofLit, tile: new Batch(), floor: new Batch(), tactile: new Batch(), top: make(), fx: new Fx() };
  buildTracks(L, k, info); buildPlatforms(L, k, info);
  for (const p of info.platforms) buildStairs(L, k, p);
  const parts = groupOf(base.build(f.atlas), L.tile.build(f.tile), L.floor.build(f.floor), L.tactile.build(f.tactile), L.fx.build(f.fx)), roofs = groupOf(roof.build(info.isUnder ? m.plafon : f.atlas));
  if (lit !== base) { parts.add(lit.build(glow)); roofs.add(roofLit.build(glow)); } // atap peron setinggi kamera: baloknya harus larut saat dekat
  const details = info.platforms.map((p) => {
    const solid = make(), bright = info.isUnder ? solid : make(), signs = make(), fx = new Fx();
    buildDetail({ solid, lit: bright, signs }, fx, k, p);
    const group = groupOf(solid.build(f.atlas), signs.build(m.signs), fx.build(f.fx));
    if (bright !== solid) group.add(bright.build(glow));
    return { p, group };
  });
  return { info, base: parts, roof: roofs, top: L.top.build(m.luar.atlas), details };
}

function makeKit(plan: StationPlan): Kit {
  const theme = themeOf(plan.seed), order = new AtlasOrder();
  orderSigns(order, plan, theme); orderShops(order);
  return { plan, signs: signList(plan), theme, atlas: order.pack(), accent: rgb(theme.accent), deep: rgb(theme.accentDeep), wood: rgb(theme.wood) };
}

function distanceTo(p: Platform, c: THREE.Vector3): number {
  const dx = Math.max(p.area.x0 - c.x, 0, c.x - p.area.x1), dz = Math.max(0, Math.abs(c.z - (p.area.z0 + p.area.z1) / 2) - PLATFORM_LENGTH / 2);
  return Math.hypot(dx, dz);
}

/** Stasiun lengkap dari denah. Permukaan penutup satu sisi, jadi kamera di luar ruangan tetap melihat ke dalam. */
export function createStationView(plan: StationPlan, o: { time: number }): StationView {
  const k = makeKit(plan), infos = (['selatan', 'utara'] as const).flatMap((s) => wingInfo(plan, s) ?? []);
  const origin = (isUnder: boolean) => { const w = infos.find((i) => i.isUnder === isUnder); return { x: w?.left ?? 0, z: w?.platforms[0]?.area.z0 ?? 0 }; };
  const materials = createMaterials({ atlas: k.atlas, theme: k.theme, seed: plan.seed, hall: plan.hall, stripLuar: origin(false), stripBawah: origin(true), wall: wallGlow(plan) });
  const hall = hallView(k, materials), wings = infos.map((i) => wingView(i, k, materials)), boards = createBoards(plan, gantrySpots(plan)), guide = createGuide(plan);
  const group = groupOf(hall.inner, hall.ceiling, hall.facade, hall.deck, boards.hall, boards.platforms.selatan, boards.platforms.utara, guide.group, ...wings.flatMap((w) => [w.base, w.roof, w.top, ...w.details.map((d) => d.group)]));
  let isTop = false;
  const cull = (c: THREE.Vector3): void => {
    const onPlatform = !isTop && c.y < -0.9, inHall = c.z > -INSIDE && c.z < HALL_DEPTH + INSIDE && c.y > -0.5;
    const away = Math.max(-c.z, c.z - HALL_DEPTH), nearHall = !onPlatform || away < 14;
    hall.inner.visible = nearHall; hall.ceiling.visible = !isTop && nearHall && c.y < 4.5; boards.hall.visible = nearHall && !isTop; hall.facade.visible = onPlatform; hall.deck.visible = isTop || away < HALL_SEEN;
    for (const w of wings) {
      const isMine = isTop || !onPlatform || w.info.isSouth === c.z > HALL_DEPTH / 2;
      w.base.visible = isMine; w.roof.visible = isMine && !isTop; w.top.visible = !isTop && (inHall || c.y > 9);
      for (const d of w.details) d.group.visible = isTop || (isMine && onPlatform && distanceTo(d.p, c) < (w.info.isUnder ? 6 : 14));
    }
    for (const side of ['selatan', 'utara'] as const) boards.platforms[side].visible = !isTop && (onPlatform ? (side === 'selatan') === c.z > HALL_DEPTH / 2 : c.y < 2.5);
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
