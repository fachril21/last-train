import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createCity } from '../src/tokyo/core/city.ts';
import { heightAt } from '../src/tokyo/core/plan.ts';
import { RASA } from '../src/tokyo/core/rasa.ts';
import { LINES, STATIONS } from '../src/tokyo/data/tokyo.ts';
import { FollowCamera } from '../src/tokyo/game/camera.ts';
import { CameraRoom } from '../src/tokyo/game/halangan.ts';
import { type Pose, gaze, orbit, turnVia, yawToStairs } from '../src/tokyo/game/orbit.ts';
import { softFloor } from '../src/tokyo/game/sela.ts';

const city = createCity(STATIONS, LINES), MEJIRO = city.plan('mejiro'), GOTOKUJI = city.plan('gotokuji'), SHINJUKU = city.plan('shinjuku');
const platform = MEJIRO.platforms[0]!, { area, stair } = platform, SLOPE = Math.tan(0.32), MAX = 6.2;

describe('CameraRoom', () => {
  const room = new CameraRoom(MEJIRO), { hall } = MEJIRO, middle = { x: 20, z: 7 };

  it('di tengah aula kamera boleh sejauh yang diminta', () => {
    expect(room.reach(middle.x, middle.z, 0, 1, 0, SLOPE, MAX)).toBe(MAX);
  });

  it('jarak ke dinding dihitung tepat dan berubah mulus, bukan berundak', () => {
    const at = (z: number) => room.reach(1.5, z, 0, 0, -1, SLOPE, MAX);
    expect(at(4) - at(3.99)).toBeCloseTo(0.01, 5);
    expect(room.reach(hall.x1 - 2, 7, 0, 1, 0, SLOPE, MAX)).toBeCloseTo(1.8, 5);
  });

  it('toko menahan kamera, tapi benda rendah yang jauh dilihat dari atasnya', () => {
    const shop = SHINJUKU.props.find((p) => p.kind === 'toko' && p.y === 0 && p.facing === 'selatan')!.rect, wide = new CameraRoom(SHINJUKU), x = (shop.x0 + shop.x1) / 2;
    expect(wide.reach(x, shop.z1 + 1, 0, 0, -1, SLOPE, MAX)).toBeCloseTo(0.8, 5);
    const kiosk = MEJIRO.props.find((p) => p.kind === 'kios')!, z = (kiosk.rect.z0 + kiosk.rect.z1) / 2, side = (d: number) => room.reach(kiosk.rect.x1 + d, z, platform.y, -1, 0, SLOPE, d + 1);
    expect(side(1)).toBeCloseTo(0.8, 5);
    expect(side(4.4)).toBeGreaterThan(4.4);
  });

  it('lewat mulut tangga ke aula, tapi tidak menembus dinding samping tangga', () => {
    const x = (stair.x0 + stair.x1) / 2, z = platform.wing === 'selatan' ? stair.z0 + 2 : stair.z1 - 2, toHall = platform.wing === 'selatan' ? -1 : 1;
    expect(room.reach(x, z, heightAt(MEJIRO, z), 0, toHall, SLOPE, MAX)).toBe(MAX);
    expect(room.reach(x, z, heightAt(MEJIRO, z), 1, 0, SLOPE, MAX)).toBeCloseTo(1.8, 5);
  });

  it('kereta yang datang merapatkan sisi peronnya pelan-pelan, dan sisi itu lega lagi setelah pergi', () => {
    const busy = new CameraRoom(MEJIRO), z = (area.z0 + area.z1) / 2 + 0.5, x = area.x0 + 1, west = (early = false) => busy.reach(x, z, platform.y, -1, 0, 0, 9, early);
    expect(west()).toBeCloseTo(4, 5);
    let last = west(), step = 0;
    for (let i = 0; i < 90; i++) { busy.occupy(platform, -1); busy.settle(1 / 60); expect(west(true)).toBeLessThanOrEqual(west() + 1e-9); step = Math.max(step, last - west()); last = west(); }
    expect(west()).toBeCloseTo(0.9, 5);
    expect(step).toBeLessThan(0.1);
    for (let i = 0; i < 90; i++) busy.settle(1 / 60);
    expect(west()).toBeCloseTo(4, 5);
  });

  it('plafon kamera menyambung di mulut tangga dan di bawah papan gerbang', () => {
    for (const plan of [MEJIRO, GOTOKUJI]) {
      const r = new CameraRoom(plan), p = plan.platforms[0]!, x = (p.stair.x0 + p.stair.x1) / 2;
      let last = r.ceiling(x, 7);
      for (let z = 7; Math.abs(z - 7) < 40; z += p.wing === 'selatan' ? 0.05 : -0.05) { const now = r.ceiling(x, z); expect(Math.abs(now - last)).toBeLessThan(0.06); last = now; }
    }
    expect(room.ceiling(MEJIRO.gates.barat + 0.5, MEJIRO.exitHall.barat.z0 + 7)).toBeLessThan(2.9);
  });

  it('menyusur keliling tiang, juga saat tepat menuju pusatnya', () => {
    const p = MEJIRO.props.find((q) => q.kind === 'pilar' && q.y === 0)!.rect, cx = p.x0 + 0.5, cz = p.z0 + 0.5, at = { x: cx - 2, z: cz };
    for (let i = 0; i < 120; i++) {
      const { x, z } = at, goal = cx - 2 + i * 0.05, dx = goal - x, dz = cz - z, k = Math.min(1, 0.12 / Math.max(0.12, Math.hypot(dx, dz)));
      at.x += dx * k; at.z += dz * k;
      room.aroundPoles(at, goal, cz, x, z, 0.12);
      expect(Math.hypot(at.x - cx, at.z - cz)).toBeGreaterThan(0.75);
      expect(Math.hypot(at.x - x, at.z - z)).toBeLessThan(0.13);
    }
    expect(at.x).toBeCloseTo(cx - 2 + 119 * 0.05, 5);
    expect(at.z).toBeCloseTo(cz, 5);
  });
});

/** Jalan lurus lalu berbelok ke tangga dan turun, langkah demi langkah seperti game. */
function walk(fps: number, plan = MEJIRO): { jump: number; end: THREE.Vector3 } {
  const cam = new FollowCamera(), p = plan.platforms[0]!, x = (p.stair.x0 + p.stair.x1) / 2, dir = p.wing === 'selatan' ? 1 : -1, last = new THREE.Vector3(), was = new THREE.Vector3(), at = new THREE.Vector3(x - 8, 0, 7);
  cam.face(Math.PI / 2); cam.snap(at);
  let jump = 0;
  for (let i = 0; i < fps * 9; i++) {
    const vel = at.x < x ? { x: 3.4, z: 0 } : { x: 0, z: 3.4 * dir };
    was.copy(at);
    at.x += vel.x / fps; at.z += vel.z / fps; at.y = softFloor(plan, at.z, 1.2);
    last.copy(cam.camera.position);
    cam.station(plan, at, Math.atan2(vel.x, vel.z), false, false, 1 / fps, vel);
    if (i > 0) jump = Math.max(jump, cam.camera.position.distanceTo(last) - at.distanceTo(was));
  }
  return { jump, end: cam.camera.position.clone() };
}

describe('FollowCamera', () => {
  it.each([['tangga turun', MEJIRO], ['tangga naik', GOTOKUJI], ['stasiun besar', SHINJUKU]])('%s: tidak ada loncatan di atas 10 cm per gambar', (_name, plan) => {
    expect(walk(60, plan).jump).toBeLessThan(0.1);
  });

  it('berakhir di tempat yang sama pada 30, 155, dan 300 fps', () => {
    const { end } = walk(300);
    for (const fps of [30, 60, 155]) expect(walk(fps).end.distanceTo(end)).toBeLessThan(0.15);
  });

  it('pandangan melebar saat lari, dan 0 mematikannya', () => {
    const cam = new FollowCamera(), at = new THREE.Vector3(20, 0, 7), run = () => { for (let i = 0; i < 180; i++) cam.station(MEJIRO, at, 0, true, false, 1 / 60, undefined, true); return cam.camera.fov; }, before = RASA.kameraLebarLari;
    cam.snap(at); cam.resize(1.6);
    expect(cam.camera.fov).toBe(60);
    expect(run()).toBeCloseTo(60 + before, 1);
    RASA.kameraLebarLari = 0;
    try { expect(run()).toBe(60); } finally { RASA.kameraLebarLari = before; }
  });
});

describe('softFloor', () => {
  it.each([['turun', MEJIRO], ['naik', GOTOKUJI], ['tiga aula', SHINJUKU]])('%s: paling jauh 3 cm dari lantai asli, dan tidak ada patahan tajam', (_name, plan) => {
    let last = 0, bend = 0;
    const { bounds: b } = plan, step = 0.01;
    for (let z = b.z0 + 1; z < b.z1 - 1; z += step) {
      const y = softFloor(plan, z, 0.24), rise = (softFloor(plan, z + step, 0.24) - y) / step;
      expect(Math.abs(y - heightAt(plan, z))).toBeLessThanOrEqual(0.0301);
      if (z > b.z0 + 1.5) bend = Math.max(bend, Math.abs(rise - last));
      last = rise;
    }
    expect(bend).toBeLessThan(0.03);
  });
});

describe('glide', () => {
  it('arah pandang ikut bergeser sedikit demi sedikit, tidak baru melompat di akhir', () => {
    const cam = new FollowCamera(), at = new THREE.Vector3(20, 0, 7), look = new THREE.Vector3(), before = new THREE.Vector3();
    cam.face(0); cam.snap(at); cam.station(MEJIRO, at, null, true, false, 1 / 60);
    cam.glide(1, at); cam.face(Math.PI * 0.9);
    let turn = 0;
    cam.camera.getWorldDirection(before);
    for (let i = 0; i < 70; i++) { cam.station(MEJIRO, at, null, true, false, 1 / 60); cam.settle(1 / 60, at); cam.camera.getWorldDirection(look); turn = Math.max(turn, look.angleTo(before)); before.copy(look); }
    expect(turn).toBeLessThan(0.1);
  });
});

describe('seret saat bergeser', () => {
  it('kamera langsung ikut jari, tidak menunggu geserannya selesai', () => {
    const look = (drag: boolean) => {
      const cam = new FollowCamera(), at = new THREE.Vector3(20, 0, 7), out = new THREE.Vector3();
      cam.face(0); cam.snap(at); cam.station(MEJIRO, at, null, true, false, 1 / 60);
      cam.glide(1, at); cam.face(1);
      for (let i = 0; i < 6; i++) { if (drag && i === 5) cam.drag(100, 0); cam.station(MEJIRO, at, null, true, false, 1 / 60); cam.settle(1 / 60, at); }
      cam.camera.getWorldDirection(out);
      return Math.atan2(out.x, out.z);
    };
    expect(look(false) - look(true)).toBeCloseTo(0.5, 1);
  });
});

describe('orbit', () => {
  const feet = new THREE.Vector3(), at = new THREE.Vector3(), target = new THREE.Vector3(), from: Pose = { yaw: 0, away: 3.4, high: 0.3, aside: 0, above: 0.1 }, to: Pose = { yaw: Math.PI, away: 6.2, high: 2, aside: 0, above: 0.05 }, car = { x: -2, y: 0, side: 1 };

  it('badan pemain tetap di tengah layar sepanjang putaran penuh, dan kamera tidak sampai ke dinding seberang gerbong', () => {
    for (let k = 0; k <= 1; k += 0.02) {
      feet.x = -2 + 2 * Math.min(1, k * 2);
      orbit(from, to, turnVia(0, Math.PI, 1), k, feet, car, at);
      gaze(from, to, k, feet, at, target);
      const look = target.clone().sub(at), body = feet.clone().setY(1.2).sub(at);
      expect(look.angleTo(body)).toBeLessThan(0.15);
      expect(at.x).toBeGreaterThan(-3.2);
      if (Math.abs(at.x - car.x) < 1.45) expect(at.y).toBeLessThanOrEqual(1.9 + 1e-9);
    }
  });

  it('berbalik lewat sisi peron, dari kedua arah kereta', () => {
    for (const side of [1, -1]) for (const yaw of [0, Math.PI]) expect(Math.sin(yaw + turnVia(yaw, yaw + Math.PI, side) / 2)).toBeCloseTo(side);
    expect(turnVia(0, 1, -1)).toBeCloseTo(1);
  });

  it('setelah turun memilih tangga yang searah pandangan, atau satu-satunya yang ada', () => {
    expect(yawToStairs(0.1, [Math.PI, 0])).toBe(0);
    expect(yawToStairs(0.1, [Math.PI])).toBe(Math.PI);
  });
});
