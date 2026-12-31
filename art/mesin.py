"""SM_MesinMinum: mesin minuman 1,0 x 0,75 x 1,9 m.
blender -b --factory-startup -P art/mesin.py
Dua bahan: M_MesinMinum (rincian) dan M_MesinBadan (merah). Warna lain: T_MesinBadanBiru_D dan T_MesinBadanKrem_D, UV sama."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from alat import bersih, ekspor, gabung
from toko_denah import BADAN, MESIN, N_MINUM, susun
from toko_rakit import Rakit, geser, lukis

D = -0.345  # bidang muka
JENDELA = (-0.43, 0.43, 0.83, 1.8)
BOTOL = [(0.033, 0), (0.037, 0.012), (0.037, 0.045), (0.037, 0.135), (0.015, 0.18), (0.015, 0.19), (0.018, 0.19), (0.018, 0.212)]
KALENG = [(0.029, 0), (0.035, 0.01), (0.035, 0.13), (0.029, 0.142)]


def badan(r):
    """Kabinet dengan ceruk pajangan: satu bentuk tertutup, sudut membulat."""
    kulit = {"-y": "=muka", "+x": "=sisi", "-x": "=sisi", "*": "polos"}
    luar = (-0.5, 0.5, 0.05, 1.9)
    dalam = [JENDELA[0], JENDELA[1], JENDELA[2], JENDELA[3]]

    def susut(d):
        return luar[0] + d, luar[1] - d, luar[2] + d, luar[3] - d
    r.lapis([(*susut(0.012), 0.367, 0.025), (*susut(0), 0.355, 0.03), (*susut(0), D + 0.025, 0.03), (*susut(0.008), D + 0.006, 0.03), (*susut(0.022), D, 0.03),
             (*dalam, D, 0.03), (*dalam, D + 0.16, 0.03)], kulit)


def botol(r, x, y, z, i, garis=0.3):
    label = f"=minum{i % N_MINUM}"
    if i % 3 == 1:
        r.putar(KALENG, 6, ["kaleng", label, "kaleng"], geser(x, y, z), garis, separuh=True)
        return
    tutup = "tutup_a" if i % 2 else "tutup_b"
    r.putar(BOTOL, 6, [label.replace("=", "")] * 2 + [label] + [label.replace("=", "")] * 2 + [tutup] * 2, geser(x, y, z), garis, separuh=True)


def pajangan(r):
    """Tiga baris botol dan kaleng, pelat harga, dan tombol."""
    x0, x1, z0, z1 = JENDELA
    r.kotak(x0 + 0.002, x1 - 0.002, D + 0.13, D + 0.158, z0 + 0.002, z1 - 0.002, {"-y": "=latar", "*": "putih"}, garis=0)
    r.pigura(x0 - 0.018, x1 + 0.018, z0 - 0.018, z1 + 0.018, [(0, D + 0.01), (0, D - 0.008), (0.006, D - 0.014), (0.02, D - 0.014), (0.03, D + 0.01)], "logam", garis=0)
    r.kotak(x0 + 0.004, x1 - 0.004, D - 0.004, D + 0.12, 1.69, 1.79, {"-y": "=kepala", "*": "putih"}, garis=0)
    for x in (x0 + 0.001, x1 - 0.007):
        r.kotak(x, x + 0.006, D + 0.012, D + 0.13, z0 + 0.002, z1 - 0.002, "putih", garis=0)
    for b in range(3):
        z = 0.845 + b * 0.276
        r.kotak(x0 + 0.004, x1 - 0.004, D - 0.002, D + 0.13, z, z + 0.055, {"-y": f"=baris{b}", "*": "putih"}, garis=0)
        for k in range(9):
            x = x0 + 0.004 + (k + 0.5) * (x1 - x0 - 0.008) / 9
            botol(r, x, D + 0.075, z + 0.055, b * 5 + k)
            habis = (b, k) in ((0, 2), (2, 6))
            r.kotak(x - 0.024, x + 0.024, D - 0.012, D, z + 0.006, z + 0.024, "tombol_habis" if habis else "tombol", garis=0)


def pembayaran(r):
    """Pelat bayar di kanan, pelat merek di kiri."""
    x0, z0 = 0.1, 0.475
    r.kotak(x0, x0 + 0.33, D - 0.012, D + 0.01, z0, z0 + 0.32, {"-y": "=panel", "*": "logam"}, 0.004, garis=0)
    m = D - 0.012
    r.lapis([(x0 + 0.03, x0 + 0.135, z0 + 0.2, z0 + 0.265, m + 0.004), (x0 + 0.03, x0 + 0.135, z0 + 0.2, z0 + 0.265, m - 0.012), (x0 + 0.038, x0 + 0.127, z0 + 0.208, z0 + 0.257, m - 0.018),
             (x0 + 0.045, x0 + 0.12, z0 + 0.226, z0 + 0.238, m - 0.018), (x0 + 0.045, x0 + 0.12, z0 + 0.226, z0 + 0.238, m - 0.004)], ["karet"] * 3 + ["dalam", "karet", "dalam"], garis=0)
    r.kotak(x0 + 0.2, x0 + 0.27, m - 0.008, m + 0.004, z0 + 0.225, z0 + 0.265, "logam", 0.003, garis=0)
    r.kotak(x0 + 0.231, x0 + 0.239, m - 0.0095, m, z0 + 0.23, z0 + 0.26, "dalam", garis=0)
    r.kotak(x0 + 0.185, x0 + 0.285, m - 0.004, m + 0.004, z0 + 0.178, z0 + 0.214, {"-y": "=layar", "*": "karet"}, garis=0)
    r.kotak(x0 + 0.18, x0 + 0.29, m - 0.016, m + 0.004, z0 + 0.03, z0 + 0.135, {"-y": "=kartu_tempel", "*": "karet"}, 0.006, garis=0)
    r.putar([(0.024, 0), (0.024, 0.008), (0.02, 0.012)], 12, "logam", geser(x0 + 0.082, m, z0 + 0.09, rx=90), 0)
    r.kotak(x0 + 0.076, x0 + 0.088, m - 0.03, m, z0 + 0.07, z0 + 0.11, "karet", 0.003, garis=0)
    r.kotak(-0.43, 0.06, D - 0.01, D + 0.01, z0, z0 + 0.32, {"-y": "=merek", "*": "putih"}, 0.004, garis=0)


def bawah(r):
    """Lubang ambil berlidah, kisi angin, stiker, dan kaki."""
    x0, x1, z0, z1 = -0.34, 0.34, 0.235, 0.43
    r.lapis([(x0, x1, z0, z1, D + 0.01), (x0, x1, z0, z1, D - 0.018), (x0 + 0.008, x1 - 0.008, z0 + 0.008, z1 - 0.008, D - 0.026), (x0 + 0.028, x1 - 0.028, z0 + 0.028, z1 - 0.024, D - 0.026),
             (x0 + 0.028, x1 - 0.028, z0 + 0.028, z1 - 0.024, D - 0.001)], ["logam"] * 3 + ["dalam", "logam", "dalam"], garis=0)
    r.kotak(x0 + 0.034, x1 - 0.034, -0.005, 0.004, -0.112, 0.0, {"-y": "=tutup_ambil", "*": "karet"}, m=geser(0, D - 0.008, z1 - 0.026, rx=-5), garis=0)
    r.kotak(-0.45, 0.45, D - 0.004, D + 0.01, 0.075, 0.195, "dalam", garis=0)
    for i in range(5):
        r.kotak(-0.44, 0.44, -0.012, 0.003, -0.004, 0.004, "logam", m=geser(0, D - 0.004, 0.09 + i * 0.0225, rx=35), garis=0)
    r.kotak(0.365, 0.465, D - 0.003, D + 0.005, 0.3, 0.37, {"-y": "=stiker", "*": "putih"}, garis=0)
    for x in (-0.42, 0.42):
        for y in (-0.29, 0.29):
            r.putar([(0.045, 0), (0.045, 0.02), (0.022, 0.026), (0.022, 0.06)], 10, "karet", geser(x, y, 0))
    r.kotak(-0.4, 0.4, 0.36, 0.369, 0.12, 0.72, "dalam", garis=0)
    for i in range(12):
        r.kotak(-0.39, 0.39, 0.366, 0.375, 0.145 + i * 0.048, 0.165 + i * 0.048, "logam", garis=0)
    for z in (0.62, 1.4):
        r.kotak(0.497, 0.507, D + 0.03, D + 0.075, z, z + 0.1, "logam", 0.003, garis=0)


def bangun():
    bersih()
    kabinet = Rakit(susun(BADAN, 512), 512, "M_MesinBadan", 240)
    badan(kabinet)
    r = Rakit(susun(MESIN, 1024), 1024, "M_MesinMinum", bibit=4)
    pajangan(r)
    pembayaran(r)
    bawah(r)
    ekspor([gabung([kabinet.jadi("badan"), r.jadi("rincian")], "SM_MesinMinum")], "SM_MesinMinum")


if __name__ == "__main__":
    lukis("lukis_mesin.py")
    bangun()
