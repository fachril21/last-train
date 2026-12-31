"""Leher dan tangan lima jari yang santai."""
import numpy as np

from tokoh_bentuk import Bagian, halus, kurva, padat, rata, supel, tabung

LEHER = np.array([(0, 1.36, 0.052, 0.012), (0.3, 1.405, 0.046, 0.010), (0.6, 1.45, 0.0425, 0.004), (0.85, 1.495, 0.044, -0.002), (1, 1.53, 0.046, -0.002)])
# Telapak, z turun dari pergelangan: T, z, tebal (x), lebar (y), geser y
TELAPAK = np.array([(0, 0.900, 0.0195, 0.0245, 0.0), (0.18, 0.872, 0.0180, 0.0235, 0.0), (0.36, 0.850, 0.0175, 0.0270, -0.002), (0.6, 0.822, 0.0175, 0.0325, -0.003), (0.85, 0.796, 0.0150, 0.0335, -0.001), (0.96, 0.784, 0.010, 0.029, 0.0), (1, 0.781, 0.002, 0.010, 0.0)])
PX = 0.2285
# Pangkal (x, y, z), ujung setelah tekuk, jari-jari. x negatif = ke arah badan (telapak).
JARI = {"telunjuk": [(0.001, -0.0255, 0.800), (0.001, -0.0285, 0.772), (-0.007, -0.0300, 0.749), (-0.020, -0.0300, 0.734)],
        "tengah": [(0.002, -0.0085, 0.796), (0.000, -0.0095, 0.764), (-0.011, -0.0105, 0.739), (-0.027, -0.0105, 0.726)],
        "manis": [(0.001, 0.0085, 0.797), (-0.002, 0.0092, 0.767), (-0.015, 0.0092, 0.745), (-0.031, 0.0088, 0.735)],
        "kelingking": [(-0.001, 0.0240, 0.803), (-0.005, 0.0268, 0.779), (-0.016, 0.0275, 0.762), (-0.028, 0.0265, 0.755)],
        "jempol": [(-0.004, -0.018, 0.855), (-0.008, -0.034, 0.834), (-0.012, -0.0445, 0.808), (-0.014, -0.047, 0.784)]}
TEBAL = {"telunjuk": 0.0080, "tengah": 0.0083, "manis": 0.0079, "kelingking": 0.0068, "jempol": 0.0094}


def fn_leher(S, T):
    k = kurva(LEHER[:, 0], LEHER[:, 1:], T)
    a = S * 2 * np.pi
    return np.stack([np.sin(a) * k[..., 1], -np.cos(a) * k[..., 1] * 1.06 + k[..., 2], k[..., 0]], -1)


def fn_telapak(sisi):
    def fn(S, T):
        k = kurva(TELAPAK[:, 0], TELAPAK[:, 1:], T)
        c, s = supel(S * 2 * np.pi, 2.5)
        return np.stack([sisi * (PX + c * k[..., 1]), s * k[..., 2] + k[..., 3], k[..., 0]], -1)
    return fn


def fn_jari(nama, sisi):
    p = np.array(JARI[nama]) + np.array([PX, 0, 0])

    def fn(S, T):
        # Ruas jari sedikit menggembung, ujung membulat.
        rad = TEBAL[nama] * kurva([0, 0.3, 0.42, 0.62, 0.72, 0.88, 0.96, 1], [1.06, 0.98, 1.03, 0.93, 0.96, 0.84, 0.55, 0.02], T)
        return tabung(p, T, S * 2 * np.pi, rad, rad * 0.94, acuan=(1, 0, 0)) * np.array([sisi, 1, 1])
    return fn


def badan(r):
    out = [Bagian("leher", fn_leher, rata(18), rata(6), (240, 130), lambda P, S, T: {"chest": halus(1.47, 1.40, P[..., 2]), "head": 1 - halus(1.47, 1.40, P[..., 2])}, "leher")]
    for s, n in ((1, "L"), (-1, "R")):
        out.append(Bagian(f"telapak{n}", fn_telapak(s), rata(20), padat(TELAPAK[:, 0], [1, 2, 3, 3, 2, 1]), (180, 170), f"fore{n}", "telapak", sambung=f"tangan{n}", garis=0.7, pakai=None if s > 0 else "telapakL"))
        for j in JARI:
            out.append(Bagian(f"{j}{n}", fn_jari(j, s), rata(8), np.array([0, 0.18, 0.36, 0.52, 0.68, 0.82, 0.93, 1]), (60, 100), f"fore{n}", "jari", sambung=f"tangan{n}", garis=0.6, pakai=None if (s, j) == (1, "telunjuk") else "telunjukL"))
    return out
