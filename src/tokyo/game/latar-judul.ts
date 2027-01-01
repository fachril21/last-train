import * as THREE from 'three';
import type { Stage } from './stage.ts';

/** Peron Gotokuji di belakang papan judul, memakai tempat yang sudah disiapkan untuk perjalanan. Kameranya sendiri, jadi kamera pemain tidak tersentuh. */
const PERON = 7, FOV = 40, HORISON = 0.69; // garis mata di layar; title.css memakai angka yang sama untuk papan
const DIAM = { x: 24.1, y: 1.4, z: -22, yaw: 0.14 }, DEPAN_PINTU = { x: 19.3, y: 1.55, z: -25.1, yaw: 1.5 }; // y: dari lantai peron
const TOKOH = { x: 19.8, z: -27.4, yaw: -2.05 }, LEBAR_PAPAN = 740 / 720; // terhadap tinggi layar
const PX_PER_METER = 989 / 5.6; // papan bergeser seperti benda 5,6 m di depan lensa; zoom menjaganya di layar besar
const JAM = 16.5 * 3600, MASUK_MS = 600, SIAP = 3, LAMBAT = 1 / 18, SABAR = 45; // SIAP: gambar pertama menyiapkan bayangan dan kerumunan, jangan diperlihatkan
const SINGGAH = 15, PERGI = 14, SEPI = 3, DATANG = 14, PUTARAN = SINGGAH + PERGI + SEPI + DATANG; // detik
const { smoothstep, lerp } = THREE.MathUtils;

/** Letak kereta di rel 1 (meter dari tempat berhentinya) dan bukaan pintu. Datang dari kejauhan, pergi melewati kamera: ujungnya tidak pernah terlihat muncul. */
export function jadwalKereta(t: number): { readonly geser: number; readonly pintu: number } {
  const s = t % PUTARAN;
  if (s < SINGGAH) return { geser: 0, pintu: smoothstep(s, 0.8, 2.2) * (1 - smoothstep(s, SINGGAH - 3.4, SINGGAH - 2)) };
  if (s < SINGGAH + PERGI) return { geser: 0.8 * (s - SINGGAH) ** 2, pintu: 0 };
  return { geser: -1.2 * (PUTARAN - s) ** 2, pintu: 0 };
}

export class LatarJudul {
  readonly kamera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 1000);
  private t = 0;
  private gambar = 0; // sejak layar ini dibuka
  private berat = 0; // gambar yang terlalu lambat; kalau sering, gambar diam dipakai seterusnya supaya papannya tetap enteng
  private lebar = 1;
  private tinggi = 1;
  private pusatX = 0;
  private masuk: { readonly mulai: number; readonly geser: number; readonly pintu: number } | null = null;
  constructor(private readonly stage: Stage, private readonly papan: HTMLElement) {}

  /** Satu gambar. false: latar belum siap atau tidak boleh, gambar diam yang dipakai. */
  maju(dt: number, boleh: boolean): boolean {
    if (this.gambar > SIAP) this.berat = dt > LAMBAT ? this.berat + 1 : Math.max(0, this.berat - 0.5);
    if (!boleh || !this.stage.toonSiap || (this.berat > SABAR && !this.masuk)) { this.tampil(false); this.gambar = 0; return false; }
    this.t += dt;
    let { geser, pintu } = jadwalKereta(this.t), k = 0;
    if (this.masuk) { // pemain memilih: kereta dikejar ke tempatnya, pintu terbuka, kamera mendekat
      const p = Math.min(1, (performance.now() - this.masuk.mulai) / MASUK_MS);
      geser = this.masuk.geser * (1 - smoothstep(p, 0, 0.45)); pintu = Math.max(this.masuk.pintu, smoothstep(p, 0.3, 0.8)); k = p * p * (3 - 2 * p);
    }
    this.arahkan(k);
    this.stage.pajang(JAM + this.t, dt, this.kamera, TOKOH, { geser, pintu });
    if (this.gambar++ === SIAP) this.tampil(true);
    return true;
  }

  /** Kamera ke pintu kereta, lalu `selesai`. false: latar tidak tampil, pemanggil langsung lanjut. */
  menujuPintu(selesai: () => void): boolean {
    if (this.gambar <= SIAP || this.masuk) return false;
    const { geser, pintu } = jadwalKereta(this.t);
    this.masuk = { mulai: performance.now(), geser: geser > 0 ? -60 : Math.max(-60, geser), pintu };
    setTimeout(selesai, MASUK_MS); // bukan jumlah gambar: di perangkat lambat pun tidak lebih lama
    return true;
  }
  get sedangMasuk(): boolean { return this.masuk !== null; }

  /** Meninggalkan judul. Kunjungan berikutnya mulai dari kereta yang sedang singgah. */
  selesai(): void { this.tampil(false); this.masuk = null; this.gambar = 0; this.t = 0; }

  resize(lebar: number, tinggi: number): void {
    this.lebar = lebar; this.tinggi = tinggi; this.kamera.aspect = lebar / tinggi;
    const f = tinggi / 2 / Math.tan((FOV * Math.PI) / 360), sudut = Math.atan2(DIAM.x - TOKOH.x, DIAM.z - TOKOH.z) - DIAM.yaw;
    this.pusatX = Math.max(lebar * 0.14, (lebar - LEBAR_PAPAN * tinggi) / 2) + Math.tan(sudut) * f; // tokoh selalu di tengah bidang kosong di kiri papan
    document.documentElement.style.setProperty('--horison-x', `${((this.pusatX / lebar) * 100).toFixed(1)}%`);
  }

  private tampil(ya: boolean): void { document.documentElement.toggleAttribute('data-latar-judul', ya); }

  /** k: 0 di belakang papan, 1 di depan pintu. Bidang gambarnya digeser, bukan kameranya, supaya tiang tetap tegak. */
  private arahkan(k: number): void {
    const { kamera, lebar: w, tinggi: l, t } = this, ax = Math.sin(t * 0.31) * 0.03, ay = Math.sin(t * 0.47) * 0.016;
    kamera.setViewOffset(w, l, (w / 2 - this.pusatX) * (1 - k), l * (0.5 - HORISON) * (1 - k), w, l);
    kamera.position.set(lerp(DIAM.x, DEPAN_PINTU.x, k) + ax, PERON + lerp(DIAM.y, DEPAN_PINTU.y, k) + ay, lerp(DIAM.z, DEPAN_PINTU.z, k));
    kamera.rotation.y = lerp(DIAM.yaw, DEPAN_PINTU.yaw, k); kamera.updateMatrixWorld();
    this.papan.style.translate = `${(-ax * PX_PER_METER).toFixed(1)}px ${(ay * PX_PER_METER).toFixed(1)}px`;
  }
}
