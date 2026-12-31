"""SM_Peti: peti kiriman kayu berangka besi. blender -b --factory-startup -P art/peti.py"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from alat import bersih, ekspor
from properti_atlas import PAPAN_ATAS, PAPAN_SISI, PETI
from properti_bentuk import Bentuk, bahan, lukis

L, D = 0.70, 0.50  # lebar dan dalam badan
BAWAH, ATAS, PUNCAK = 0.045, 0.395, 0.485  # badan, sela tutup, muka atas tutup
ACAK = random.Random(5)


def cembung(besar, setengah, sumbu=1, arah=-1):
    def f(t):
        t = t.copy()
        t[sumbu] += arah * besar * (1 - (t.x / setengah) ** 2)
        return t
    return f


def papan(b, panjang, pos, tinggi, putar, uv, tebal=0.026, besar=0.009):
    b.balok((panjang, tebal, tinggi), pos, {"depan": uv, "atas": "tebal", "bawah": "gelap", "belakang": "gelap", "*": "gelap"},
            0.0065, (0, math.radians(ACAK.uniform(-0.7, 0.7)), putar), 2, cembung(besar, panjang / 2))


def badan(b):
    b.balok((L - 0.05, D - 0.05, 0.37), (0, 0, 0.225), {"*": "gelap"}, garis=0)
    h = ATAS - BAWAH
    for v0, v1 in PAPAN_SISI:
        z, t = ATAS - h * (v0 + v1) / 2, h * (v1 - v0)
        papan(b, L - 0.04, (0, -D / 2 + 0.012, z), t, 0, ("depan", 0, v0, 1, v1))
        papan(b, L - 0.04, (0, D / 2 - 0.012, z), t, math.pi, ("belakang", 0, v0, 1, v1))
        papan(b, D - 0.04, (L / 2 - 0.012, 0, z), t, math.pi / 2, ("samping", 0, v0, 1, v1))
        papan(b, D - 0.04, (-L / 2 + 0.012, 0, z), t, -math.pi / 2, ("samping", 1, v0, 0, v1))
    for x in (-0.23, 0.23):
        b.balok((0.075, D - 0.02, 0.05), (x, 0, 0.025), {"kiri": "kaki", "kanan": "kaki", "*": "ujung"}, 0.008)
    for x in (-1, 1):
        for y in (-1, 1):
            b.balok((0.054, 0.054, h), (x * (L / 2 - 0.016), y * (D / 2 - 0.016), (ATAS + BAWAH) / 2), {"*": "kusen"}, 0.007)


def tutup(b):
    z, t = (ATAS + PUNCAK) / 2, PUNCAK - ATAS - 0.024
    b.balok((L - 0.02, D - 0.02, t), (0, 0, z), {"*": "gelap"}, garis=0)
    for y in (-1, 1):
        b.balok((L, 0.03, t), (0, y * D / 2, z), {"*": "bibir"}, 0.007)
    for x in (-1, 1):
        b.balok((0.03, D, t), (x * L / 2, 0, z), {"*": "bibir"}, 0.007)
    dalam = D + 0.05
    for v0, v1 in PAPAN_ATAS:
        y, lebar = dalam * (0.5 - (v0 + v1) / 2), dalam * (v1 - v0)
        b.balok((L + 0.05, lebar, 0.028), (0, y, PUNCAK - 0.004), {"atas": ("atas", 0, v0, 1, v1), "depan": "tebal", "belakang": "tebal", "*": "ujung"},
                0.007, (math.radians(ACAK.uniform(-0.8, 0.8)), 0, math.radians(ACAK.uniform(-0.4, 0.4))), 2, cembung(0.007, L / 2, 2, 1))


def sudut(b):
    """Pelindung sudut tebal, dilebihkan supaya siluetnya terbaca dari jauh."""
    for x in (-1, 1):
        for y in (-1, 1):
            depan = (0, y, 0)
            for z, s, luar in ((BAWAH + 0.036, 0.105, 0.016), (PUNCAK - 0.036, 0.115, 0.035)):
                tinggi = 0.098 if z < 0.2 else 0.11
                px, py = x * (L / 2 + luar - s / 2), y * (D / 2 + luar - s / 2)
                b.balok((s, s, tinggi), (px, py, z), {"atas": "sudut2", "*": "sudut"}, 0.013)
                b.paku((px, y * (D / 2 + luar), z), depan, 0.0155, "paku")
                b.paku((x * (L / 2 + luar), py, z), (x, 0, 0), 0.0155, "paku")
                if z > 0.2:
                    b.paku((px, py, z + tinggi / 2), (0, 0, 1), 0.0155, "paku")


def besi(b):
    for x in (-0.17, 0.17):
        b.balok((0.052, 0.34, 0.012), (x, 0.115, PUNCAK + 0.017), {"atas": "engsel", "*": "kusen"}, 0.004)
        b.balok((0.052, 0.012, 0.2), (x, D / 2 + 0.022, 0.375), {"*": ("engsel", 0, 0, 1, 0.45)}, 0.004)
        b.tabung([(x - 0.04, D / 2 + 0.032, PUNCAK - 0.004), (x + 0.04, D / 2 + 0.032, PUNCAK - 0.004)], 0.019, ("kusen", 0, 0, 1, 0.3))
        for y in (0.0, 0.17):
            b.paku((x, y, PUNCAK + 0.022), (0, 0, 1), 0.012, "paku")
    b.balok((0.1, 0.022, 0.085), (0, -D / 2 - 0.017, PUNCAK - 0.055), {"*": ("gespel", 0, 0, 1, 0.55)}, 0.006)
    b.balok((0.072, 0.02, 0.07), (0, -D / 2 - 0.012, ATAS - 0.036), {"*": ("gespel", 0, 0.45, 1, 1)}, 0.006)
    b.balok((0.034, 0.03, 0.085), (0, -D / 2 - 0.034, ATAS + 0.002), {"*": ("kusen", 0, 0, 1, 0.35)}, 0.008)


def pegangan(b):
    for x in (-1, 1):
        muka = x * (L / 2 + 0.018)
        jalur = [(muka - x * 0.012, -0.115, 0.312)]
        for i in range(9):
            t = -1 + i / 4
            jalur.append((muka + x * (0.034 - 0.014 * t ** 4), 0.112 * t, 0.222 + 0.085 * abs(t) ** 2.4))
        jalur.append((muka - x * 0.012, 0.115, 0.312))
        b.tabung(jalur, 0.0155, "tali", 5)
        for y in (-0.115, 0.115):
            b.balok((0.014, 0.066, 0.066), (muka - x * 0.003, y, 0.312), {"*": "sudut2"}, 0.005)


bersih()
lukis("peti_lukis.py")
bentuk = Bentuk(PETI)
for bagian in (badan, tutup, sudut, besi, pegangan):
    bagian(bentuk)
ekspor([bentuk.jadi("SM_Peti", bahan("Peti"))], "SM_Peti")
