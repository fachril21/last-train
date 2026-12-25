import * as THREE from 'three';
import { LINE_Y, type Network } from './paths.ts';

export interface Marker { readonly id: string; readonly station: string; readonly color: string; readonly label: string }
export interface Markers { readonly group: THREE.Group; set(list: readonly Marker[]): void; resize(height: number): void; dispose(): void }

const H = 128, PAD = 30, FONT = '700 46px system-ui, "Segoe UI", sans-serif';

/** Papan kecil berekor; ujung ekor = letak stasiun. */
function draw(label: string, color: string): HTMLCanvasElement {
  const canvas = document.createElement('canvas'), c = canvas.getContext('2d');
  if (!c) throw new Error('Canvas 2D tidak tersedia');
  c.font = FONT;
  const w = Math.max(84, Math.ceil(c.measureText(label).width) + PAD * 2);
  canvas.width = w + 12; canvas.height = H;
  const paint = (fill: string, grow: number) => {
    c.fillStyle = fill; c.beginPath(); c.roundRect(6 - grow, 8 - grow, w + grow * 2, 76 + grow * 2, 22 + grow); c.fill();
    c.beginPath(); c.moveTo(6 + w / 2 - 20 - grow, 80); c.lineTo(6 + w / 2, 114 + grow * 2); c.lineTo(6 + w / 2 + 20 + grow, 80); c.fill();
  };
  paint('#0c1230', 5); paint(color, 0);
  const tone = new THREE.Color(color).convertLinearToSRGB().getHSL({ h: 0, s: 0, l: 0 }).l;
  c.font = FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = tone > 0.62 ? '#0c1230' : '#ffffff';
  c.fillText(label, 6 + w / 2, 49);
  return canvas;
}

export function createMarkers(network: Network): Markers {
  const group = new THREE.Group(), live = new Map<string, { sprite: THREE.Sprite; look: string; aspect: number; level: number }>();
  let unit = 0.06;
  const drop = (id: string) => { const m = live.get(id); if (!m) return; m.sprite.material.map?.dispose(); m.sprite.material.dispose(); group.remove(m.sprite); live.delete(id); };
  const fit = () => { for (const { sprite, aspect, level } of live.values()) { sprite.scale.set(unit * aspect, unit, 1); sprite.center.set(0.5, 0.1 - level * 0.72); } };
  return {
    group,
    set(list) {
      const stacked = new Map<string, number>(), keep = new Set(list.map((m) => m.id));
      for (const id of [...live.keys()]) if (!keep.has(id)) drop(id);
      for (const m of list) {
        const at = network.spots.get(m.station), look = `${m.color}|${m.label}`;
        if (!at) { drop(m.id); continue; }
        if (live.get(m.id)?.look !== look) {
          drop(m.id);
          const canvas = draw(m.label, m.color), map = new THREE.CanvasTexture(canvas);
          map.colorSpace = THREE.SRGBColorSpace;
          const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false, depthWrite: false, sizeAttenuation: false, fog: false }));
          sprite.renderOrder = 20; group.add(sprite);
          live.set(m.id, { sprite, look, aspect: canvas.width / canvas.height, level: 0 });
        }
        const entry = live.get(m.id)!, level = stacked.get(m.station) ?? 0;
        entry.sprite.position.set(at.x, LINE_Y + 0.2, at.z); entry.level = level; stacked.set(m.station, level + 1);
      }
      fit();
    },
    resize(height) { unit = Math.min(0.13, (62 / Math.max(1, height)) * 0.83); fit(); },
    dispose() { for (const id of [...live.keys()]) drop(id); },
  };
}
