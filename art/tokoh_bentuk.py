"""Alat bentuk tokoh, numpy murni: dipakai pembuat mesh (Blender) dan pelukis tekstur (python biasa).
Sumbu Blender: x = kiri tokoh, y = belakang, z = atas. Setiap bagian adalah lembar fn(S, T) -> titik, S keliling, T memanjang."""
from dataclasses import dataclass, field
from typing import Callable

import numpy as np

TAU = np.pi * 2


def halus(a, b, x):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def campur(a, b, t):
    return a + (b - a) * t


def kurva(kx, ky, x):
    """Kurva Hermite mulus lewat titik kunci. ky (n,) atau (n, k); hasilnya x.shape atau x.shape + (k,)."""
    kx, ky = np.asarray(kx, float), np.asarray(ky, float)
    x = np.clip(np.asarray(x, float), kx[0], kx[-1])
    satu = ky.ndim == 1
    ky = ky[:, None] if satu else ky
    d = np.diff(ky, axis=0) / np.diff(kx)[:, None]
    m = np.vstack([d[:1], (d[:-1] + d[1:]) / 2, d[-1:]])
    # Batasi kemiringan supaya tidak melewati titik kunci.
    kecil = 3 * np.minimum(np.abs(np.vstack([d[:1], d])), np.abs(np.vstack([d, d[-1:]])))
    m = np.sign(m) * np.minimum(np.abs(m), kecil)
    i = np.clip(np.searchsorted(kx, x, side="right") - 1, 0, len(kx) - 2)
    h = kx[i + 1] - kx[i]
    t, h = ((x - kx[i]) / h)[..., None], h[..., None]
    y = (2 * t**3 - 3 * t**2 + 1) * ky[i] + (t**3 - 2 * t**2 + t) * h * m[i] + (3 * t**2 - 2 * t**3) * ky[i + 1] + (t**3 - t**2) * h * m[i + 1]
    return y[..., 0] if satu else y


def jalur(titik, t):
    """Catmull-Rom tanpa batas kemiringan, untuk garis di ruang. t 0..1 rata menurut panjang."""
    p = np.asarray(titik, float)
    kx = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p[:, :3], axis=0), axis=1) + 1e-9)])
    kx /= kx[-1]
    d = np.diff(p, axis=0) / np.diff(kx)[:, None]
    m = np.vstack([d[:1], (d[:-1] + d[1:]) / 2, d[-1:]])
    t = np.clip(np.asarray(t, float), 0, 1)
    i = np.clip(np.searchsorted(kx, t, side="right") - 1, 0, len(kx) - 2)
    h = kx[i + 1] - kx[i]
    u, h = ((t - kx[i]) / h)[..., None], h[..., None]
    return (2 * u**3 - 3 * u**2 + 1) * p[i] + (u**3 - 2 * u**2 + u) * h * m[i] + (3 * u**2 - 2 * u**3) * p[i + 1] + (u**3 - u**2) * h * m[i + 1]


def satuan(v):
    return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)


def supel(a, n=2.0):
    """Arah satuan pada superelips: n 2 lingkaran, makin besar makin kotak."""
    c, s = np.cos(a), np.sin(a)
    r = (np.abs(c) ** n + np.abs(s) ** n) ** (-1 / n)
    return c * r, s * r


def tabung(titik, T, a, lebar, tebal, acuan=(0, -1, 0), n=2.0):
    """Tabung menyusuri titik. Sudut a: 0 = sisi (silang garis dan acuan), 90 derajat = arah acuan."""
    p, e = jalur(titik, T), 1e-3
    maju = satuan(jalur(titik, np.minimum(T + e, 1)) - jalur(titik, np.maximum(T - e, 0)))
    acu = np.broadcast_to(np.asarray(acuan, float), p.shape)
    sisi = satuan(np.cross(maju, acu))
    depan = np.cross(sisi, maju)
    c, s = supel(a, n)
    return p + sisi * (c * lebar)[..., None] + depan * (s * tebal)[..., None]


@dataclass(frozen=True)
class Lipat:
    """Satu lipatan kain di bidang (meter): garis lekuk p0-p1-p2, punggungnya di sisi `arah`. Dipakai bentuk dan lukisan."""
    p0: tuple
    p1: tuple
    p2: tuple
    lebar: float = 0.02
    tinggi: float = 0.007
    arah: int = 1

    def jarak(self, a, b):
        """Jarak bertanda ke garis lekuk, letak 0..1 sepanjang garis."""
        t = np.linspace(0, 1, 13)[:, None]
        q = (1 - t) ** 2 * np.array(self.p0) + 2 * t * (1 - t) * np.array(self.p1) + t**2 * np.array(self.p2)
        d, tanda, letak = np.full(np.shape(a), 9.0), np.ones(np.shape(a)), np.zeros(np.shape(a))
        for i in range(12):
            ex, ey = q[i + 1] - q[i]
            dx, dy = a - q[i][0], b - q[i][1]
            u = np.clip((dx * ex + dy * ey) / (ex * ex + ey * ey + 1e-12), 0, 1)
            j = np.hypot(dx - u * ex, dy - u * ey)
            dekat = j < d
            d = np.where(dekat, j, d)
            tanda = np.where(dekat, np.sign(ex * dy - ey * dx), tanda)
            letak = np.where(dekat, (i + u) / 12, letak)
        return d * tanda * self.arah, letak


def tapis(t):
    return np.clip(np.sin(np.pi * np.clip(t, 0, 1)), 0, 1) ** 0.6


def gelombang(lipatan, a, b):
    """Tonjolan kain (meter) dari kumpulan lipatan: curam di garis lekuk, landai menjauh."""
    out = np.zeros(np.shape(a))
    for f in lipatan:
        d, t = f.jarak(a, b)
        x = d / f.lebar
        naik = np.where(x > 0, x * np.exp(1 - x), -0.45 * np.exp(-((x + 0.35) / 0.4) ** 2))
        out += f.tinggi * tapis(t) * naik
    return out


@dataclass
class Bagian:
    nama: str
    fn: Callable
    us: np.ndarray
    vs: np.ndarray
    px: tuple  # lebar, tinggi di atlas 2048
    bobot: object  # nama tulang, atau fn(P, S, T) -> {tulang: bobot}
    cat: str  # nama pelukis
    garis: object = 1.0  # tebal garis tepi, angka atau fn(P, S, T)
    uv: Callable = None  # fn(S, T) -> (U, V) 0..1, bawaan (S, T)
    peta: Callable = None  # fn(U, V) -> titik untuk pelukis bila uv dipakai
    balik: object = None  # None = arah muka ditebak
    normal: Callable = None  # fn(P, S, T, N) -> normal pengganti
    sambung: str = None  # kelompok yang dilebur mulus
    pakai: str = None  # berbagi kotak atlas dengan bagian ini
    bahan: dict = field(default_factory=dict)  # keterangan untuk pelukis


def rata(n):
    return np.linspace(0, 1, n + 1)


def padat(kunci, bagi):
    """Letak baris: tiap rentang antar kunci dibagi `bagi` ruas."""
    out = [np.linspace(kunci[i], kunci[i + 1], bagi[i] + 1)[:-1] for i in range(len(bagi))]
    return np.concatenate(out + [[kunci[-1]]])
