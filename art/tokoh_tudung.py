"""Tudung merah yang jatuh di punggung: dinding leher, lubang, tepi berkelim, dan kantong kain."""
import numpy as np

from tokoh_bentuk import Bagian, Lipat, gelombang, halus, kurva, padat, tabung, rata

BUKA = np.radians(168)
# Per arah dari belakang: 9 titik penampang (jari-jari, tinggi) dari dalam leher sampai terselip di punggung.
SUDUT = np.radians([0, 40, 75, 105, 138, 168])
PENAMPANG = np.array([
    [(0.050, 1.400), (0.0590, 1.449), (0.082, 1.408), (0.112, 1.402), (0.137, 1.426), (0.158, 1.400), (0.166, 1.345), (0.146, 1.280), (0.098, 1.268)],
    [(0.051, 1.400), (0.0600, 1.449), (0.080, 1.412), (0.107, 1.408), (0.130, 1.429), (0.150, 1.405), (0.155, 1.358), (0.139, 1.316), (0.100, 1.322)],
    [(0.052, 1.400), (0.0600, 1.446), (0.074, 1.418), (0.090, 1.417), (0.106, 1.431), (0.123, 1.416), (0.130, 1.392), (0.121, 1.370), (0.092, 1.375)],
    [(0.051, 1.398), (0.0585, 1.440), (0.069, 1.417), (0.081, 1.415), (0.094, 1.424), (0.109, 1.408), (0.116, 1.383), (0.109, 1.358), (0.084, 1.365)],
    [(0.047, 1.390), (0.0550, 1.424), (0.064, 1.404), (0.073, 1.401), (0.085, 1.407), (0.097, 1.387), (0.104, 1.352), (0.100, 1.318), (0.082, 1.322)],
    [(0.044, 1.375), (0.0520, 1.398), (0.060, 1.380), (0.067, 1.376), (0.076, 1.379), (0.087, 1.355), (0.093, 1.313), (0.093, 1.272), (0.080, 1.276)]])
PUSAT_Y = 0.010
LIPATAN = [Lipat((-0.115, 0.29), (-0.07, 0.235), (0.0, 0.215), 0.016, 0.008, 1), Lipat((0.125, 0.285), (0.085, 0.225), (0.015, 0.195), 0.017, 0.008, -1),
           Lipat((-0.15, 0.25), (-0.115, 0.20), (-0.06, 0.18), 0.014, 0.006, 1), Lipat((0.155, 0.245), (0.13, 0.195), (0.075, 0.175), 0.014, 0.006, -1),
           Lipat((0.03, 0.27), (0.045, 0.24), (0.035, 0.20), 0.014, 0.005, 1), Lipat((-0.20, 0.27), (-0.215, 0.235), (-0.20, 0.20), 0.012, 0.005, 1), Lipat((0.21, 0.27), (0.22, 0.23), (0.20, 0.20), 0.012, 0.005, -1)]


def fn_tudung(S, T):
    th = (S * 2 - 1) * BUKA
    k = kurva(SUDUT, PENAMPANG.reshape(6, 18), np.abs(th)).reshape(S.shape + (9, 2))
    # Tertarik tali tas ke kanan: kantong menggantung miring, sisi kiri lebih penuh.
    kx = np.linspace(0, 1, 9)
    m = np.concatenate([k[..., 1:2, :] - k[..., :1, :], (k[..., 2:, :] - k[..., :-2, :]) / 2, k[..., -1:, :] - k[..., -2:-1, :]], -2)
    i = np.clip((T * 8).astype(int), 0, 7)
    u = (T * 8 - i)[..., None]
    amb = lambda A, j: np.take_along_axis(A, np.broadcast_to(j[..., None, None], S.shape + (1, 2)), -2)[..., 0, :]
    q = (2 * u**3 - 3 * u**2 + 1) * amb(k, i) + (u**3 - 2 * u**2 + u) * amb(m, i) + (3 * u**2 - 2 * u**3) * amb(k, i + 1) + (u**3 - u**2) * amb(m, i + 1)
    luar = halus(0.5, 0.62, T) * halus(1, 0.9, T)
    g = gelombang(LIPATAN, th * 0.13, 0.42 * (1 - T) + 0.105) * luar
    ujung = np.sqrt(np.clip((BUKA - np.abs(th)) / 0.22, 0, 1))
    r, z = q[..., 0], q[..., 1]
    # Ujung depan menutup ke garis tengah penampang.
    rt, zt = k[..., 6, 0] - 0.012, k[..., :, 1].mean(-1)
    r, z = rt + (r - rt) * ujung + g * ujung, zt + (z - zt) * (0.35 + 0.65 * ujung)
    miring = 0.012 * np.sin(th) * halus(0.45, 0.8, T) - 0.006 * halus(0.4, 0.8, T) * np.cos(th)
    return np.stack([np.sin(th) * r * 1.06, np.cos(th) * r + PUSAT_Y, z - miring], -1)


def bobot_tudung(P, S, T):
    x, z = np.abs(P[..., 0]), P[..., 2]
    w = halus(0.10, 0.20, x) * 0.35
    kiri = P[..., 0] > 0
    return {"chest": 1 - w, "armL": np.where(kiri, w, 0), "armR": np.where(kiri, 0, w)}


def tali(nama, titik, jari):
    def fn(S, T):
        rad = kurva([0, 0.02, 0.80, 0.815, 0.83, 0.98, 1], [0.0005, jari, jari, jari * 0.9, jari * 1.35, jari * 1.35, 0.0005], T)
        return tabung(titik, T, S * 2 * np.pi, rad, rad)
    return Bagian(nama, fn, rata(5), padat([0, 0.02, 0.8, 0.815, 0.83, 0.98, 1], [1, 8, 1, 1, 1, 1]), (16, 120), "chest", "tali", garis=0.4)


def tudung(r):
    if not r.tudung:
        return []
    baris = padat([0, 1 / 8, 2 / 8, 3 / 8, 4 / 8, 5 / 8, 6 / 8, 7 / 8, 1], [2, 3, 3, 3, 4, 5, 5, 2])
    return [Bagian("tudung", fn_tudung, rata(46), baris, (760, 420), bobot_tudung, "tudung", balik=False),
            tali("taliL", [(0.026, -0.080, 1.372), (0.033, -0.104, 1.348), (0.037, -0.113, 1.300), (0.035, -0.1165, 1.24), (0.036, -0.1155, 1.195)], 0.0030),
            tali("taliR", [(-0.026, -0.080, 1.372), (-0.032, -0.104, 1.348), (-0.034, -0.1125, 1.310), (-0.036, -0.1155, 1.27), (-0.034, -0.1170, 1.238)], 0.0030)]
