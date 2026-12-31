"""Susunan bagian tiap orang lewat. A: pekerja bermantel panjang. B: perempuan ber-trench dan rok. C: mahasiswa bertopi dan rompi."""
import numpy as np

from orang_badan import BETIS, CELANA, kaki, kepala, lengan, sepatu, tangan
from orang_baju import (KERAH_KEMEJA, KERAH_MANTEL, KERAH_ROMPI, MANTEL, ROK, ROMPI, TRENCH, Badan, badan, bobot_tas, cincin_leher, dasi, ikat_pinggang, kain,
                        lapel, tali_badan, tas_kantong, topi, tutup_saku)
from orang_rambut import BAWAH_TOPI, BOB, PENDEK, PONI, TUMPUL, rambut

BUKA_A, BUKA_B = 1.115, 1.175  # titik terbawah belahan V
LURUS = (0, 0.03, 0.05, 0.08, 0.25, 0.42, 0.53, 0.62, 0.80, 0.93)


def susun_a(r):
    b = Badan(MANTEL)
    tas, letak = tas_kantong((-0.085, 0.185, 0.90), (0.36, 0.26, 0.075), (0.06, 0.10, -0.32), bobot=bobot_tas)
    tali = [letak(-0.93, 0.0, 0.92), (-0.175, 0.085, 1.10), (-0.08, 0.135, 1.24), (0.06, 0.105, 1.37), (0.095, 0.0, 1.40), (0.075, -0.085, 1.34), (0.0, -0.128, 1.20), (-0.09, -0.125, 1.08), (-0.165, -0.06, 0.99), (-0.185, 0.04, 0.97), letak(-0.99, 0.0, 0.80)]
    return ([badan("mantel", b, 34, (560, 440), "mantel", "jaket", buka=BUKA_A)] + lengan([(0, 0.038), (0.10, 0.046), (0.19, 0.051), (0.29, 0.050), (0.42, 0.0465), (0.55, 0.0455), (0.80, 0.0440), (0.955, 0.0450), (0.968, 0.042), (1, 0.034)], -0.006)
            + [cincin_leher("kerah", 152, KERAH_MANTEL, "kerah", (200, 60)), cincin_leher("kerah_dalam", 179, KERAH_KEMEJA, "kemeja", (120, 40), 16)]
            + lapel(b, BUKA_A) + dasi(b, BUKA_A + 0.02) + tutup_saku(b, 0.098, 0.93, 0.085, 0.036) + kaki(CELANA, "celana", LURUS) + sepatu()
            + [tas("tas", (190, 140), "koper"), tali_badan("tali", b, tali, 0.016, (24, 150))]
            + kepala(r) + tangan(-0.006) + rambut(PENDEK, [-34, -26, -4, 2, 18, 40, 46]))


def susun_b(r):
    b, rok = Badan(TRENCH), Badan(ROK, 2.1, 12, 0.045)
    tas, letak = tas_kantong((0.125, 0.142, 0.915), (0.30, 0.30, 0.072), (0.05, 0.0, 0.62), n=7, atas=1.10, bobot=bobot_tas)
    pegangan = lambda y: [letak(-0.45, y, 0.92), (0.112 + y * 0.012, 0.115, 1.27), (0.118 + y * 0.018, 0.05, 1.36), (0.122 + y * 0.018, 0.0, 1.375), (0.126 + y * 0.018, -0.055, 1.33), (0.140 + y * 0.012, -0.065, 1.21), (0.158, 0.02, 1.12), letak(0.45, y, 0.92)]
    dx = -0.022
    return ([badan("mantel", b, 34, (470, 330), "trench", "jaket", buka=BUKA_B)] + lengan([(0, 0.032), (0.10, 0.040), (0.19, 0.0440), (0.29, 0.043), (0.42, 0.0400), (0.55, 0.0390), (0.80, 0.0400), (0.955, 0.0425), (0.968, 0.039), (1, 0.030)], dx)
            + [cincin_leher("kerah", 150, KERAH_MANTEL, "kerah", (200, 60)), ikat_pinggang(b, 1.055, 0.036), badan("rok", rok, 48, (420, 200), "rok")]
            + lapel(b, BUKA_B, 0.060) + tutup_saku(b, 0.098, 0.90, 0.075, 0.032) + kaki(BETIS, "stoking", (0, 0.08, 0.18, 0.30, 0.45, 0.53, 0.72)) + sepatu("balet")
            + [tas("tas", (170, 170), "tote"), tali_badan("tali1", b, pegangan(0.5), 0.010, (20, 150)), tali_badan("tali2", b, pegangan(-0.5), 0.010, (20, 150))]
            + kepala(r, 0.10) + tangan(dx) + rambut(BOB, [-50, -44, -20, 8, 14, 34, 40], PONI, TUMPUL))


def susun_c(r):
    b = Badan(ROMPI)
    tas, letak = tas_kantong((-0.015, 0.185, 1.13), (0.21, 0.31, 0.085), (0.04, 0.55, 0), n=3.2, atas=0.72, bobot="chest")
    tali = [letak(0.0, -0.3, 0.92), (0.09, 0.11, 1.35), (0.105, 0.02, 1.40), (0.085, -0.075, 1.36), (0.01, -0.145, 1.20), (-0.09, -0.135, 1.07), (-0.165, -0.06, 0.98), (-0.165, 0.07, 0.97), letak(0.0, -0.3, -0.92)]
    longgar = [(t, z, x, y, *(np.array(q) * (1.10 if z < 0.7 else 1.0))) for t, z, x, y, *q in CELANA]
    return ([badan("rompi", b, 30, (520, 360), "rompi", "jaket")] + lengan([(0, 0.040), (0.10, 0.048), (0.19, 0.052), (0.29, 0.0515), (0.42, 0.049), (0.55, 0.048), (0.80, 0.047), (0.90, 0.050), (0.93, 0.040), (0.985, 0.0385), (1, 0.030)], sambung=None)
            + [cincin_leher("kerah", 172, KERAH_ROMPI, "kerah_rompi", (200, 70)), cincin_leher("kerah_dalam", 179, KERAH_KEMEJA, "kerah_kaus", (60, 20), 14), badan("kaus", Badan([(0.95, 0.12, 0.09, 0.10), (0.862, 0.160, 0.112, 0.124), (0.856, 0.164, 0.116, 0.128), (0.866, 0.165, 0.117, 0.129), (0.96, 0.148, 0.110, 0.120)]), 22, (240, 40), "kaus")]
            + kaki(longgar, "celana", LURUS) + sepatu("kets", 0.012)
            + [tas("tas", (130, 170), "selempang"), tali_badan("tali", b, tali, 0.017, (28, 150))]
            + topi() + kepala(r, 0.03) + tangan() + rambut(BAWAH_TOPI, [-44, -34, -10, 6, 14, 34, 40]))
