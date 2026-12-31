"""SM_Gerbang: gerbang tiket 0,34 x 1,9 x 1,05 m, memanjang di Y, pembeli datang dari -Y.
SM_GerbangPintu: dua daun pintu melintang lorong di sisi +X, dipasang di titik asal yang sama dengan gerbang.
blender -b --factory-startup -P art/gerbang.py"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from alat import bersih, ekspor
from toko_denah import GERBANG, susun
from toko_rakit import Rakit, geser, lukis

ENGSEL = -0.1, 0.42  # letak y kedua engsel pintu


def tapak(d, z, r):
    """Cincin denah gerbang, menyusut d meter dari tepi."""
    return (-0.17 + d, 0.17 - d, -0.95 + d, 0.95 - d, z, r)


def badan(r):
    kulit = {"+x": "=sisi", "-x": "=sisi", "-y": "=ujung", "+y": "=ujung_b", "*": "putih"}
    r.lapis([tapak(0.018, 0, 0.08), tapak(0.018, 0.075, 0.08)], "karet", "z", ruas=5)
    r.lapis([tapak(0.012, 0.07, 0.085), tapak(0.004, 0.078, 0.09), tapak(0.004, 0.885, 0.09), tapak(0.012, 0.893, 0.085)], kulit, "z", ruas=5)
    r.lapis([tapak(0.02, 0.89, 0.08), tapak(0.02, 0.908, 0.08)], "karet", "z", ruas=5, garis=0)
    r.lapis([tapak(0.008, 0.905, 0.092), tapak(0, 0.914, 0.1), tapak(0, 0.945, 0.1), tapak(0.012, 0.957, 0.09)], {"+z": "=atas", "*": "hitam"}, "z", ruas=5)
    for x in (-0.168, 0.168):  # rel pelindung di sisi lorong
        r.kotak(x - 0.009, x + 0.009, -0.82, 0.82, 0.3, 0.335, "logam", 0.005, garis=0)


def konsol(r):
    """Punggungan miring di sisi datang: bantalan kartu, celah karcis, dan layar."""
    r.ekstrusi([(-0.9, 0.95), (-0.86, 0.985), (-0.36, 1.032), (-0.3, 1.036), (-0.26, 1.022), (-0.25, 0.95)], -0.125, 0.125, "hitam")
    miring = geser(0, -0.86, 0.985, rx=5.37)
    r.lapis([(-0.092, 0.092, 0.03, 0.255, -0.002, 0.02), (-0.092, 0.092, 0.03, 0.255, 0.007, 0.02), (-0.086, 0.086, 0.036, 0.249, 0.012, 0.02)], {"+z": "=tempel", "*": "logam"}, "z", miring, 0)
    r.kotak(-0.09, 0.09, 0.285, 0.375, -0.002, 0.012, {"+z": "=celah", "*": "logam"}, 0.004, miring, 0)
    r.kotak(-0.045, 0.045, 0.312, 0.322, 0.0, 0.0135, "karet", 0, miring, 0)
    r.lapis([(-0.095, 0.095, 0.395, 0.5, -0.002), (-0.095, 0.095, 0.395, 0.5, 0.01), (-0.088, 0.088, 0.402, 0.493, 0.013), (-0.08, 0.08, 0.41, 0.485, 0.013), (-0.08, 0.08, 0.41, 0.485, 0.006)],
            ["logam", "logam", "logam", "karet", "logam", "=layar_atas"], "z", miring, 0)
    for x in (-0.128, 0.128):  # lampu tanda di kedua sisi konsol
        r.kotak(x - 0.006, x + 0.006, -0.8, -0.4, 0.972, 0.99, "hijau", 0.003, garis=0)


def ujung(r):
    """Layar panah di muka datang, tanda merah di muka pulang, dan sensor di lorong."""
    for s, layar in ((-1, "=layar_muka"), (1, "merah")):
        m = geser(0, s * 0.946, 0.63, rz=0 if s < 0 else 180)
        r.lapis([(-0.082, 0.082, -0.082, 0.082, 0.01), (-0.082, 0.082, -0.082, 0.082, -0.014), (-0.075, 0.075, -0.075, 0.075, -0.02), (-0.062, 0.062, -0.062, 0.062, -0.02), (-0.062, 0.062, -0.062, 0.062, -0.008)],
                ["hitam"] * 3 + ["karet", "hitam", layar if s < 0 else "hitam"], "y", m, 0)
        if s > 0:
            r.kotak(-0.05, 0.05, -0.0125, -0.007, -0.013, 0.013, layar, 0, m, 0)
    for x in (-0.168, 0.168):
        for y in (-0.8, -0.52, 0.16, 0.62):
            r.putar([(0.017, 0), (0.017, 0.01), (0.011, 0.01), (0.011, 0.004)], 10, ["logam", "logam", "karet"], geser(x, y, 0.726, ry=90 if x > 0 else -90), 0)


def rumah_pintu(r):
    """Tiang engsel tempat daun pintu keluar."""
    for x in (-1, 1):
        for y in ENGSEL:
            r.kotak(*sorted((x * 0.155, x * 0.178)), y - 0.03, y + 0.03, 0.4, 0.86, "karet", 0.006, garis=0)
            for z in (0.47, 0.77):
                r.kotak(*sorted((x * 0.17, x * 0.184)), y - 0.018, y + 0.018, z, z + 0.035, "logam", 0.004, garis=0)


def daun(r):
    """Daun pintu bersudut bulat di sisi +x, tertutup melintang lorong."""
    for y in ENGSEL:
        m = geser(0.178, y, 0.43)
        r.lapis([(0, 0.25, 0, 0.4, 0.006, 0.05), (0, 0.25, 0, 0.4, -0.006, 0.05)], {"-y": "=pintu", "+y": "=pintu", "*": "karet"}, m=m, ruas=4)
        r.kotak(-0.004, 0.022, -0.013, 0.013, 0.05, 0.35, "logam", 0.004, m, 0)


def bangun():
    bersih()
    letak = susun(GERBANG, 1024)
    r = Rakit(letak, 1024, "M_Gerbang", 400)
    for bagian in (badan, konsol, ujung, rumah_pintu):
        bagian(r)
    ekspor([r.jadi("SM_Gerbang")], "SM_Gerbang")
    p = Rakit(letak, 1024, "M_Gerbang", 400)
    daun(p)
    ekspor([p.jadi("SM_GerbangPintu")], "SM_GerbangPintu")


if __name__ == "__main__":
    lukis("lukis_gerbang.py")
    bangun()
