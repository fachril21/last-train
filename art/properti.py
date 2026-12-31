"""SM_Bangku, SM_PapanLipat, SM_PotTanaman; berbagi satu atlas. blender -b --factory-startup -P art/properti.py"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mathutils import Euler, Matrix, Vector

from alat import bersih, ekspor
from properti_atlas import PROPERTI
from properti_bentuk import Bentuk, bahan, lukis

# Penampang kursi dari bibir depan ke puncak sandaran: (y, z, setengah lebar).
KURSI = ((-0.262, 0.385, 0.165), (-0.268, 0.412, 0.2), (-0.245, 0.437, 0.217), (-0.16, 0.438, 0.224), (-0.03, 0.424, 0.224), (0.08, 0.425, 0.22),
         (0.142, 0.462, 0.214), (0.172, 0.54, 0.21), (0.2, 0.655, 0.208), (0.214, 0.71, 0.203), (0.232, 0.775, 0.182), (0.237, 0.797, 0.14))
MELINTANG = (-1, -0.9, -0.55, 0, 0.55, 0.9, 1)


def kursi(b, x, warna):
    """Kursi cetak: pinggir naik memeluk badan, ada lubang pegangan di sandaran."""
    titik = []
    for y, z, w in KURSI:
        sandar = min(1, max(0, (z - 0.44) / 0.15))
        for u in MELINTANG:
            naik = 0.034 * abs(u) ** 3
            titik.append(Vector((x + u * w, y - naik * sandar, z + naik * (1 - sandar))))
    b.kulit(titik, 6, len(KURSI) - 1, 0.018, warna, warna + "_balik", {(2, 8), (3, 8)})


def bangku():
    b = Bentuk(PROPERTI)
    for i in range(4):
        x = -0.735 + 0.49 * i
        kursi(b, x, "merah" if i % 2 == 0 else "kuning")
        b.balok((0.2, 0.26, 0.026), (x, -0.045, 0.398), {"*": "logam"}, 0.006, garis=0.5)
        b.balok((0.05, 0.03, 0.2), (x, 0.188, 0.48), {"*": "logam"}, 0.006, (-0.24, 0, 0))
        for s in (-0.075, 0.075):
            b.paku((x + s, -0.045, 0.425), (0, -0.06, 1), 0.013, "paku")
    b.balok((1.98, 0.075, 0.06), (0, 0.03, 0.355), {"*": "logam"}, 0.01)
    for x in (-0.99, 0.99):
        b.balok((0.014, 0.088, 0.073), (x, 0.03, 0.355), {"*": "tutup"}, 0.004)
    for x in (-0.6, 0.6):
        b.balok((0.06, 0.07, 0.3), (x, 0.03, 0.18), {"*": "logam"}, 0.01)
        b.balok((0.075, 0.5, 0.036), (x, 0, 0.032), {"*": "logam"}, 0.01)
        for y in (-0.225, 0.225):
            b.balok((0.105, 0.09, 0.02), (x, y, 0.01), {"*": "tutup"}, 0.005)
            b.paku((x, y, 0.05), (0, 0, 1), 0.017, "paku")
        for y in (0.012, 0.048):
            b.paku((x + math.copysign(0.03, x), y, 0.295), (x, 0, 0), 0.011, "paku")
    for x in (-0.98, 0, 0.98):
        sandaran_tangan(b, x)
    return b.jadi("SM_Bangku", bahan("Properti"))


def sandaran_tangan(b, x):
    b.tabung([(x, 0.06, 0.36), (x, 0.13, 0.42), (x, 0.158, 0.49), (x, 0.156, 0.56), (x, 0.125, 0.61), (x, 0.07, 0.63), (x, -0.15, 0.63),
              (x, -0.198, 0.612), (x, -0.217, 0.57), (x, -0.21, 0.51), (x, -0.17, 0.44), (x, -0.1, 0.385), (x, -0.02, 0.36)], 0.0155, "logam_terang", 5)
    b.balok((0.046, 0.24, 0.026), (x, -0.045, 0.65), {"*": "tutup"}, 0.009)


def daun_papan(b, arah, gambar):
    """Satu sisi papan. arah 1 = depan. Dibuat tegak lalu dimiringkan dari engsel di puncak."""
    m = Matrix.Translation((0, -0.022 * arah, 1.075)) @ Euler((0, 0, 0 if arah > 0 else math.pi)).to_matrix().to_4x4() @ Euler((-math.radians(13), 0, 0)).to_matrix().to_4x4()
    tegak = math.pi / 2

    def puncak(t):
        t = t.copy()
        if t.z > 0:
            t.z += 0.045 * math.cos(t.x / 0.3 * math.pi / 2) ** 1.5 if abs(t.x) < 0.3 else 0
        return t
    for x in (-0.31, 0.31):
        b.balok((1.1, 0.036, 0.062), (x, 0, -0.55), {"*": "kayu"}, 0.007, (0, tegak, 0), induk=m)
    b.balok((0.64, 0.04, 0.085), (0, -0.003, -0.05), {"*": "kayu2"}, 0.008, seg=8, lengkung=puncak, induk=m)
    b.balok((0.6, 0.032, 0.065), (0, 0, -0.955), {"*": "kayu2"}, 0.007, induk=m)
    b.balok((0.575, 0.014, 0.86), (0, 0, -0.5), {"depan": gambar, "*": "kayu_gelap"}, 0.003, garis=0, induk=m)
    for x in (-0.31, 0.31):
        for z in (-0.05, -0.955):
            b.paku((x, -0.0215 if z < -0.5 else -0.023, z), (0, -1, 0), 0.0105, "paku", induk=m)
    return m


def rantai(b, x, m1, m2):
    """Rantai kecil melorot di antara kedua sisi papan."""
    p, q = m1 @ Vector((x, 0.012, -0.62)), m2 @ Vector((-x, 0.012, -0.62))
    n = 7
    for i in range(n):
        s = [(i + d) / n for d in (-0.12, 1.12)]
        a, c = (p.lerp(q, k) - Vector((0, 0, 0.055 * (1 - (2 * k - 1) ** 2))) for k in s)
        arah, lebar = (c - a).normalized(), 0.012
        samping = Vector((1, 0, 0)) if i % 2 else arah.cross(Vector((1, 0, 0)))
        cincin = [a + samping * lebar * 0.7, a + arah * 0.012 + samping * lebar, c - arah * 0.012 + samping * lebar, c + samping * lebar * 0.7]
        cincin += [t - 2 * samping * samping.dot(t - a) for t in reversed(cincin)]
        b.tabung(cincin, 0.0042, "rantai", 3, True, garis=0.3)


def papan_lipat():
    b = Bentuk(PROPERTI)
    m1, m2 = daun_papan(b, 1, "poster"), daun_papan(b, -1, "menu")
    for x in (-0.2, 0.2):
        b.tabung([(x - 0.045, 0, 1.075), (x + 0.045, 0, 1.075)], 0.015, "logam")
        for m in (m1, m2):
            b.balok((0.075, 0.01, 0.07), (x, 0.022, -0.05), {"*": "tutup"}, 0.003, induk=m)
    for x in (-0.31, 0.31):
        rantai(b, x, m1, m2)
    return b.jadi("SM_PapanLipat", bahan("Properti"))


def helai(b, pangkal, putar, condong, panjang, lebar, rebah, wilayah):
    """Daun lebar terlipat di tulang tengah: penampang V tertutup, melengkung makin rebah ke ujung."""
    arah, samping = Vector((math.cos(putar), math.sin(putar), 0)), Vector((-math.sin(putar), math.cos(putar), 0))
    ruas, p, sudut = 7, Vector(pangkal), condong
    bentuk = (0.12, 0.62, 0.95, 1.0, 0.86, 0.6, 0.3, 0.02)
    titik, muka, uv = [], [], []
    for i in range(ruas + 1):
        maju = arah * math.cos(sudut) + Vector((0, 0, math.sin(sudut)))
        atas = samping.cross(maju) * -1
        w = lebar / 2 * bentuk[i]
        lipat = 0.4 * w
        titik += [p - samping * w + atas * lipat, p - samping * w * 0.5 + atas * lipat * 0.72, p, p + samping * w * 0.5 + atas * lipat * 0.72,
                  p + samping * w + atas * lipat, p - atas * 0.007 * min(1, bentuk[i] * 2)]
        p, sudut = p + maju * panjang / ruas, sudut - rebah / ruas
    kolom = (0, 0.25, 0.5, 0.75, 1, 0.5)
    for i in range(ruas):
        for k in range(6):
            k2 = (k + 1) % 6
            muka.append((i * 6 + k, i * 6 + k2, i * 6 + 6 + k2, i * 6 + 6 + k))
            w = wilayah if k < 4 else "daun_balik"
            u1, u2 = kolom[k], kolom[k2]
            uv.append([b.di(w, u1, 1 - i / ruas), b.di(w, u2, 1 - i / ruas), b.di(w, u2, 1 - (i + 1) / ruas), b.di(w, u1, 1 - (i + 1) / ruas)])
    for a in (0, ruas * 6):
        muka.append(tuple(a + k for k in (range(5, -1, -1) if a == 0 else range(6))))
        uv.append([b.di("daun_balik", 0.5, 0.5)] * 6)
    b.arahkan(titik, muka, uv)
    b.tambah(titik, muka, uv, 0.7)


def pot_tanaman():
    b, acak = Bentuk(PROPERTI), random.Random(4)
    b.putar([(0.17, 0), (0.205, 0.012), (0.218, 0.05), (0.2, 0.055), (0.185, 0.028)], ["tatakan"] * 4, 18)
    b.putar([(0.128, 0.03), (0.15, 0.13), (0.178, 0.262), (0.206, 0.268), (0.213, 0.278), (0.216, 0.335), (0.206, 0.346), (0.186, 0.345), (0.18, 0.315)],
            [("pot", 0, 0.45, 1, 1), ("pot", 0, 0, 1, 0.45), "bibir", "bibir", "bibir", "bibir", "bibir", "tanah"], 18)
    for i in range(16):
        k = i / 15
        putar = i * 2.399 + acak.uniform(-0.2, 0.2)
        tegak = 1.42 - 0.62 * k
        pangkal = Vector((0.05 * math.cos(putar) * (0.4 + k), 0.05 * math.sin(putar) * (0.4 + k), 0.31))
        tinggi = 0.31 - 0.15 * k + acak.uniform(-0.02, 0.02)
        ujung = pangkal + Vector((math.cos(putar) * math.cos(tegak), math.sin(putar) * math.cos(tegak), math.sin(tegak))) * tinggi
        b.tabung([pangkal, pangkal.lerp(ujung, 0.5) + Vector((0, 0, 0.012)), ujung], [0.009, 0.007, 0.006], "tangkai", 4, garis=0.6)
        helai(b, ujung, putar, tegak - 0.1, 0.37 - 0.03 * k, 0.162 + acak.uniform(-0.01, 0.015), 1.25 + 0.35 * k, "daun" if i % 3 else "daun2")
    return b.jadi("SM_PotTanaman", bahan("Properti"))


bersih()
lukis("properti_lukis.py")
for buat in (bangku, papan_lipat, pot_tanaman):
    benda = buat()
    ekspor([benda], benda.name)
    benda.data.materials[0].name = "sudah"  # nama M_Properti dipakai lagi oleh aset berikutnya
