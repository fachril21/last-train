"""Pelukis tekstur orang lewat: python art/orang_lukis.py [OrangA2 ...] -> T_Orang*_D.webp, masker hanya untuk warna pertama."""
import os
import sys
from concurrent.futures import ProcessPoolExecutor

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np

from orang_lukis_baju import PELUKIS as BAJU
from orang_rupa import SEMUA
from tokoh_kuas import LEBIH, garis_nol, gelap, tepi, warna
from tokoh_bentuk import halus
from tokoh_lukis import lukis
from tokoh_lukis_kepala import PELUKIS as KEPALA, _antara

MATA_X, MATA_Z = 0.0330, 1.5765


def _mata(k, r, s, dep):
    """Mata sederhana: putih, iris satu warna, bulu mata tebal. Cukup terbaca di jarak main."""
    kulit, tinta = warna(r.kulit), warna("#2a2226")
    u, z = k.P[..., 0] * s - MATA_X, k.P[..., 2] - MATA_Z
    t = np.clip((u + 0.0155) / 0.031, 0, 1)
    atas = 0.0072 * np.sin(np.pi * np.clip(t * 0.84 + 0.12, 0, 1)) ** 0.6 + 0.0015 * t
    bawah = -0.0056 * np.sin(np.pi * np.clip(t * 0.9 + 0.05, 0, 1)) ** 0.8
    bola = tepi(np.minimum(np.minimum(atas - z, z - bawah), 0.0155 - np.abs(u))) * dep
    k.isi(bola, warna("#e6ddd4"))
    iris = bola * tepi(1 - (u / 0.0070) ** 2 - ((z - 0.0010) / 0.0086) ** 2)
    k.isi(iris, warna(r.mata))
    k.isi(iris * tepi(z - 0.0005), warna(r.mata) * 0.45)
    k.isi(bola * tepi(1 - ((u + 0.0028 * s) / 0.0016) ** 2 - ((z - 0.0038) / 0.0018) ** 2), np.ones(3) * 0.95)
    luar = 0.0170 + r.bulu
    bulu = np.minimum(np.minimum(z - atas + 0.0008, atas + 0.0012 + 0.0022 * t + r.bulu * 0.4 - z), np.minimum(u + 0.0160, luar - u))
    k.isi(tepi(bulu) * dep, tinta)
    k.isi(garis_nol(z - bawah, 1.0 * LEBIH) * _antara(u, 0.001, 0.0140) * dep, gelap(kulit, 0.42))
    ta = np.clip((u + 0.0170) / 0.038, 0, 1)
    tengah = 0.0215 + 0.0045 * np.sin(np.pi * ta * 0.75) - 0.0030 * halus(0.6, 1, ta)
    tebal = 0.0024 * r.alis * (1 - 0.65 * halus(0.5, 1, ta))
    k.isi(tepi(np.minimum(tebal - np.abs(z - tengah), np.minimum(u + 0.0170, 0.0210 - u))) * dep, warna(r.rambut) * 0.85)


def wajah(k, r):
    k.d[:] = kulit = warna(r.kulit)
    x, y, z = k.P[..., 0], k.P[..., 1], k.P[..., 2]
    dep, teduh = tepi(-y - 0.02), gelap(kulit, 0.80)
    for s in (1, -1):
        _mata(k, r, s, dep)
    k.isi(tepi(np.minimum(1.5435 - z, (z - 1.5370) - 0.9 * np.abs(x))) * dep, teduh)
    k.isi(garis_nol(z - 1.5165 - 0.0008 * np.cos(x / 0.013 * np.pi), 1.3 * LEBIH) * _antara(x, -0.0125, 0.0125) * dep, gelap(kulit, 0.45))
    k.isi(tepi(np.minimum(0.0055 - np.abs(x), np.minimum(1.5090 - z, z - 1.5070))) * dep, teduh)
    k.tetap(tepi(1.4835 + 0.45 * np.clip(y + 0.075, 0, 1) - z))
    k.isi(tepi(z - 1.652 - 0.55 * np.clip(y + 0.07, -1, 0.02)), warna(r.rambut) * 0.62)


PELUKIS = {**KEPALA, **BAJU, "wajah": wajah}


def satu(tugas):
    r, masker = tugas
    lukis(r, PELUKIS, masker)


if __name__ == "__main__":
    tugas = [(r, i == 0) for asal, lain in SEMUA.items() for i, r in enumerate((asal, *lain))]
    with ProcessPoolExecutor(6) as kolam:
        list(kolam.map(satu, [t for t in tugas if len(sys.argv) < 2 or t[0].nama in sys.argv[1:]]))
