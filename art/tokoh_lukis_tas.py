"""Lukisan ransel, tali, gesper, dan lencana."""
import numpy as np

from tokoh_bentuk import halus
from tokoh_kuas import garis_nol, jahitan, tepi, warna
from tokoh_tas import KEMPIS, SH, SW, TINGGI


def tas_depan(k, r):
    dasar = warna(r.tas)
    k.d[:] = dasar
    x, z = k.P[..., 0], k.P[..., 2]
    alas = 0.052 - z - 0.25 * x**2
    k.isi(tepi(alas), warna(r.tas_gelap))
    k.garis(alas, 2.2, k=0.45)
    k.isi(jahitan(alas + 0.005, 1.1, x), dasar * 1.45)
    k.lipat(KEMPIS, x, z, tebal=2.0)
    # Jahitan pelipit di sekeliling panel.
    w = 0.112 * (1 - 0.06 * halus(0, TINGGI, z))
    atas = np.where(z > 0.25, (np.clip((z - 0.25) / 0.118, 0, 2)) ** 2.4 + (np.abs(x) / w) ** 2.4, np.abs(x) / w)
    k.garis(atas - 1, 1.8, pakai=tepi(z - 0.054), k=0.5)
    k.isi(jahitan(atas - 0.95, 1.1, x + z) * tepi(z - 0.056), dasar * 1.4)
    # Bayangan pita krem dan saku di panel.
    k.teduh(tepi(0.012 - np.abs(z - 0.188)) * tepi(0.123 - np.abs(x)), 0.72)
    # Kilau: sabit tipis mengikuti lengkung puncak.
    k.g = tepi(np.minimum(0.028 - np.abs(atas - 0.80), np.minimum(z - 0.285, 0.055 - x))) * 0.55


def tas_sisi(k, r):
    dasar = warna(r.tas_gelap)
    k.d[:] = dasar
    V = k.V
    k.isi(tepi(V - 0.80), warna(r.tas))
    k.garis(V - 0.80, 2.0, k=0.45)
    k.garis(V - 0.22, 1.8, k=0.5)
    k.isi(jahitan(V - 0.27, 1.1, k.U), dasar * 1.4)
    k.tetap(tepi(0.2 - V))


def tas_saku(k, r):
    dasar = warna(r.tas) * 1.13
    k.d[:] = dasar
    x, z = k.P[..., 0], k.P[..., 2]
    e = np.maximum(np.abs(x) / SW, np.abs(z / SH * 2 - 1))
    k.isi(tepi(e - 0.86), warna(r.tas_gelap))
    k.garis(e - 0.86, 2.0, k=0.45)
    tutup = z - 0.108 + 0.6 * x**2
    k.garis(tutup, 2.4, pakai=tepi(0.86 - e), k=0.4)
    k.teduh(tepi(-tutup) * tepi(tutup + 0.007) * tepi(0.86 - e), 0.72)
    k.isi(jahitan(tutup - 0.005, 1.1, x) * tepi(0.84 - e), dasar * 1.35)
    k.isi(jahitan(e - 0.80, 1.1, x + z) * tepi(-tutup - 0.008), dasar * 1.35)
    k.teduh(tepi(0.024 - np.hypot(x - 0.049, z - 0.036)), 0.72)


def rits(k, r):
    k.d[:] = warna(r.tas_gelap) * 0.75
    gigi = tepi(0.10 - np.abs(((k.U + 0.25) % 1) - 0.5))
    k.isi(gigi * ((k.V * 130) % 1 < 0.6), warna(r.logam) * 0.95)


def pita_krem(k, r):
    k.d[:] = warna(r.krem)
    for x in (0.16, 0.84):
        k.isi(jahitan(k.U - x, 1.1, k.V * 0.25), warna(r.krem) * 0.68)


def lencana(k, r):
    """Lambang karangan: rel melengkung menuju matahari separuh."""
    x, y = k.P[..., 0], k.P[..., 2]
    e = np.hypot(x, y)
    k.d[:] = warna(r.kuning)
    tinta = warna("#2b2430")
    k.isi(tepi(e - 0.66) * tepi(0.735 - e), tinta)
    dalam = tepi(0.60 - e)
    k.isi(dalam * tepi(0.27 - np.hypot(x, y - 0.05)) * tepi(y - 0.05), tinta)
    k.isi(dalam * garis_nol(y - 0.02, 5), tinta)
    for s in (1, -1):
        k.isi(dalam * tepi(-y - 0.02) * garis_nol(x - s * (0.10 + 0.55 * -y), 6), tinta)
    k.isi(dalam * tepi(-y - 0.02) * tepi(0.12 + 0.55 * -y - np.abs(x)) * (np.sin(np.clip(0.03 - y, 0, 2) ** 0.7 * 28) > 0.45), tinta)
    k.g = tepi(e - 0.80) * tepi(y + x * 0.3) * 0.9


def webbing(k, r):
    k.d[:] = warna(r.tas_gelap) * 0.82
    for x in (0.2, 0.8):
        k.garis(k.U - x, 1.2, k=0.6)


def tali_bahu(k, r):
    dasar = warna(r.tas_gelap)
    k.d[:] = dasar
    tipis = tepi(k.V - 0.55)
    k.isi(tipis, dasar * 0.72)
    depan = np.abs(((k.U + 0.25) % 1) - 0.5)  # 0 di tengah sisi luar
    k.isi(jahitan(depan - 0.17, 1.1, k.V) * (1 - tipis), dasar * 1.6)
    k.isi((np.abs(depan - 0.17) < 0.012) * ((k.V * 90) % 1 < 0.6) * (1 - tipis), dasar * 1.6)
    k.garis(depan - 0.23, 1.4, k=0.5)
    k.garis(k.V - 0.55, 2.0, k=0.45)


def logam(k, r):
    k.d[:] = warna("#2a2530")
    k.isi(tepi(0.10 - np.abs(k.V - 0.5)), warna(r.logam) * 0.8)
    k.g[:] = 0.4


def merah(k, r):
    k.d[:] = warna(r.dalam)


def krem(k, r):
    k.d[:] = warna(r.krem)


PELUKIS = {"tas_depan": tas_depan, "tas_sisi": tas_sisi, "tas_saku": tas_saku, "rits": rits, "pita_krem": pita_krem, "lencana": lencana,
           "webbing": webbing, "tali_bahu": tali_bahu, "logam": logam, "krem": krem, "merah": merah}
