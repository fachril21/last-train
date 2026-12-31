import * as THREE from 'three';
import type { Character } from '../../../src/tokyo/people/character.ts';
import type { Balok } from './alat.ts';
import { PERON, UJUNG } from './peron.ts';

/** Jalan dan tabrakan: sama dengan contoh yang sudah disetujui. */
export class Kendali {
  readonly pos: THREE.Vector3;
  yaw: number; pitch = 0.1; beku = false;
  private hadap = Math.PI; private laju = 0; private seret = false;
  private readonly tahan = new Set<string>(); private readonly maju: number;

  constructor(kanvas: HTMLCanvasElement, private readonly tokoh: Character, private readonly halangan: readonly Balok[]) {
    const q = new URLSearchParams(location.search);
    this.pos = new THREE.Vector3(Number(q.get('x') ?? 0.1), 0, Number(q.get('z') ?? 5)); this.yaw = Number(q.get('yaw') ?? 0); this.maju = Number(q.has('jalan'));
    addEventListener('keydown', (e) => { if (this.beku) return; this.tahan.add(e.code); if (e.code.startsWith('Arrow')) e.preventDefault(); });
    addEventListener('keyup', (e) => this.tahan.delete(e.code)); addEventListener('blur', () => this.tahan.clear());
    kanvas.addEventListener('pointerdown', (e) => { this.seret = true; kanvas.setPointerCapture(e.pointerId); }); for (const s of ['pointerup', 'pointercancel'] as const) kanvas.addEventListener(s, () => { this.seret = false; });
    kanvas.addEventListener('pointermove', (e) => { if (!this.seret || this.beku) return; this.yaw -= e.movementX * 0.004; this.pitch = Math.min(0.7, Math.max(-0.15, this.pitch + e.movementY * 0.003)); });
  }
  bekukan(ya: boolean): void { this.beku = ya; this.tahan.clear(); }
  private kena(x: number, z: number): boolean { return x < -4.2 || x > 4.3 || z > 9.4 || z < UJUNG || (z < -15.6 && (x < PERON[0] + 0.2 || x > PERON[1] - 0.2)) || this.halangan.some((b) => x > b.x0 - 0.24 && x < b.x1 + 0.24 && z > b.z0 - 0.24 && z < b.z1 + 0.24); }
  private tekan(...k: string[]): number { return k.some((x) => this.tahan.has(x)) ? 1 : 0; }

  gerak(dt: number): void {
    const kanan = this.tekan('KeyD', 'ArrowRight') - this.tekan('KeyA', 'ArrowLeft'), maju = this.beku ? 0 : this.tekan('KeyW', 'ArrowUp') - this.tekan('KeyS', 'ArrowDown') + this.maju, lari = this.tekan('ShiftLeft', 'ShiftRight') === 1, ada = kanan !== 0 || maju !== 0, p = this.pos;
    this.laju += ((ada ? (lari ? 5.4 : 2) : 0) - this.laju) * (1 - Math.exp(-10 * dt));
    if (ada) {
      const a = this.yaw + Math.atan2(-kanan, maju), dx = -Math.sin(a) * this.laju * dt, dz = -Math.cos(a) * this.laju * dt, t = a + Math.PI;
      if (!this.kena(p.x + dx, p.z)) p.x += dx; if (!this.kena(p.x, p.z + dz)) p.z += dz;
      this.hadap += Math.atan2(Math.sin(t - this.hadap), Math.cos(t - this.hadap)) * (1 - Math.exp(-12 * dt));
    }
    this.tokoh.group.position.copy(p); this.tokoh.group.rotation.y = this.hadap; this.tokoh.update(dt, { speed: ada ? this.laju : 0, sitting: false, running: lari && ada });
  }
}
