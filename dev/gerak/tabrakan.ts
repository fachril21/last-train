import * as THREE from 'three';
import { BODY_RADIUS } from '../../src/tokyo/core/move.ts';
import { type Grid, heightAt } from '../../src/tokyo/core/plan.ts';
import type { StationPlan } from '../../src/tokyo/types.ts';

const TINGGI = 0.9, ANGKAT = 0.04;

/** Sel tertutup yang bersebelahan dengan lantai, ditambah lingkaran badan pemain menurut aturan (bukan menurut gambar). */
export class Tabrakan {
  readonly group = new THREE.Group();
  private readonly badan = new THREE.Mesh(new THREE.RingGeometry(BODY_RADIUS - 0.05, BODY_RADIUS, 40), new THREE.MeshBasicMaterial({ color: '#00c2a8', depthTest: false, transparent: true, side: THREE.DoubleSide }));
  private readonly bahan = new THREE.MeshBasicMaterial({ color: '#ff3d5a', transparent: true, opacity: 0.38, depthWrite: false });
  private dinding: THREE.InstancedMesh | null = null;
  private grid: Grid | null = null;

  constructor() { this.badan.rotation.x = -Math.PI / 2; this.badan.renderOrder = 9; this.group.add(this.badan); }

  update(plan: StationPlan, grid: Grid, pos: { readonly x: number; readonly z: number }): void {
    if (grid !== this.grid) { this.grid = grid; this.susun(plan, grid); }
    this.badan.position.set(pos.x, heightAt(plan, pos.z) + ANGKAT, pos.z);
  }

  private susun(plan: StationPlan, g: Grid): void {
    if (this.dinding) { this.group.remove(this.dinding); this.dinding.geometry.dispose(); this.dinding.dispose(); }
    const buka = (x: number, z: number) => x >= 0 && z >= 0 && x < g.cols && z < g.rows && g.open[z * g.cols + x] === 1, sel: [number, number, number][] = [];
    for (let z = -1; z <= g.rows; z++) for (let x = -1; x <= g.cols; x++) {
      const lantai = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([a, b]) => buka(x + a!, z + b!));
      if (!buka(x, z) && lantai) sel.push([g.x0 + x + 0.5, heightAt(plan, g.z0 + z + 0.5 + lantai[1]!), g.z0 + z + 0.5]);
    }
    const kotak = new THREE.InstancedMesh(new THREE.BoxGeometry(1, TINGGI, 1), this.bahan, sel.length), letak = new THREE.Matrix4();
    sel.forEach(([x, y, z], i) => kotak.setMatrixAt(i, letak.makeTranslation(x, y + TINGGI / 2, z)));
    this.dinding = kotak;
    this.group.add(kotak);
  }
}
