"""Jaket pendek, lengan, dan celana. Lipatan (Lipat) dipakai bersama oleh bentuk dan pelukis."""
import numpy as np

from tokoh_bentuk import Bagian, Lipat, campur, gelombang, halus, kurva, padat, rata, supel, tabung

KELILING = 0.94
# T, z, rx, depan, belakang
JAKET = np.array([
    (0.000, 0.935, 0.138, 0.098, 0.104), (0.030, 0.892, 0.146, 0.107, 0.113), (0.042, 0.888, 0.152, 0.112, 0.118),
    (0.055, 0.891, 0.156, 0.116, 0.122), (0.125, 0.927, 0.155, 0.115, 0.121), (0.133, 0.930, 0.155, 0.115, 0.121),
    (0.160, 0.941, 0.163, 0.123, 0.130), (0.230, 0.975, 0.162, 0.122, 0.128), (0.340, 1.045, 0.144, 0.108, 0.110),
    (0.460, 1.120, 0.139, 0.107, 0.106), (0.620, 1.215, 0.148, 0.114, 0.116), (0.760, 1.300, 0.155, 0.108, 0.119),
    (0.840, 1.345, 0.147, 0.094, 0.108), (0.895, 1.373, 0.122, 0.079, 0.092), (0.940, 1.396, 0.094, 0.066, 0.076),
    (0.975, 1.412, 0.069, 0.058, 0.062), (1.000, 1.418, 0.052, 0.050, 0.052)])
SAKU = 0.118  # letak saku depan dari tengah (meter)


def lipatan_badan():
    """a = jarak dari tengah punggung (kiri tokoh positif), b = tinggi."""
    L = []
    for s in (1, -1):
        k = 0.235 * s  # garis samping badan
        L += [Lipat((k - 0.045 * s, 1.285), (k - 0.075 * s, 1.22), (k - 0.135 * s, 1.17), 0.022, 0.009, s),
              Lipat((k + 0.01 * s, 1.24), (k - 0.03 * s, 1.17), (k - 0.085 * s, 1.115), 0.020, 0.008, s),
              Lipat((k + 0.05 * s, 1.275), (k + 0.09 * s, 1.21), (k + 0.16 * s, 1.18), 0.020, 0.007, -s),
              Lipat((k + 0.07 * s, 1.075), (k, 1.045), (k - 0.10 * s, 1.062), 0.020, 0.010, 1 if s < 0 else -1),
              Lipat((k + 0.05 * s, 1.025), (k - 0.02 * s, 1.0), (k - 0.12 * s, 1.02), 0.020, 0.009, 1 if s < 0 else -1),
              Lipat((k + 0.13 * s, 1.05), (k + 0.09 * s, 1.03), (k + 0.03 * s, 1.0), 0.016, 0.007, 1 if s < 0 else -1)]
    for a, h, m in ((-0.17, 0.055, 0.012), (-0.10, 0.035, -0.008), (-0.03, 0.04, 0.010), (0.045, 0.05, -0.012), (0.115, 0.032, 0.008), (0.175, 0.06, -0.01), (0.29, 0.05, 0.01), (-0.28, 0.045, -0.01)):
        L.append(Lipat((a, 0.932), (a + m, 0.945), (a + m * 2.4, 0.932 + h), 0.013, 0.0055))
    return L


BADAN = lipatan_badan()


def arah_badan(S, rx, dpn, blk, n):
    c, s = supel(S * 2 * np.pi, n)
    return s * rx, np.where(c > 0, -c * dpn, -c * blk)


def fn_jaket(r):
    def fn(S, T):
        k = kurva(JAKET[:, 0], JAKET[:, 1:], T)
        x, y = arah_badan(S, k[..., 1] * r.gemuk, k[..., 2] * r.gemuk, k[..., 3] * r.gemuk, 2.35)
        g = gelombang(BADAN, (0.5 - S) * KELILING, k[..., 0]) * halus(0.133, 0.15, T) * halus(0.86, 0.76, T)
        l = np.hypot(x, y) + 1e-9
        # Ujung depan sedikit terangkat, kerah turun di depan.
        z = k[..., 0] - 0.035 * halus(0.86, 1, T) * halus(0.3, 0.02, np.minimum(S, 1 - S))
        return np.stack([x * (1 + g / l), y * (1 + g / l) + 0.004, z], -1)
    return fn


def bobot_badan(P, S, T):
    x, z = np.abs(P[..., 0]), P[..., 2]
    lengan = halus(0.118, 0.20, x) * halus(1.25, 1.37, z) * 0.85
    dada = halus(0.90, 1.10, z)
    kiri = P[..., 0] > 0
    sisa = 1 - lengan
    return {"armL": np.where(kiri, lengan, 0), "armR": np.where(kiri, 0, lengan), "chest": sisa * dada, "hips": sisa * (1 - dada)}


# ---- lengan ----
LENGAN = np.array([(0.098, 0.008, 1.305), (0.136, 0.008, 1.318), (0.168, 0.009, 1.303), (0.191, 0.010, 1.258), (0.206, 0.011, 1.19), (0.215, 0.012, 1.10), (0.221, 0.006, 1.0), (0.227, 0.0, 0.905), (0.2285, -0.001, 0.878)])
JARI2 = np.array([(0, 0.042), (0.10, 0.049), (0.19, 0.0515), (0.29, 0.0495), (0.42, 0.0455), (0.55, 0.0445), (0.68, 0.0430), (0.80, 0.0425), (0.885, 0.0455), (0.912, 0.041), (0.918, 0.0405), (0.985, 0.0385), (1.0, 0.037)])


def lipatan_lengan(beda):
    """a = keliling (0 = sisi dalam, + ke depan), b = tinggi. `beda` membuat dua lengan tidak kembar."""
    d = beda
    return [Lipat((0.02, 1.095 + d), (0.085, 1.12), (0.150, 1.075 + d), 0.016, 0.009, -1), Lipat((0.0, 1.125), (0.06, 1.155 + d), (0.125, 1.165), 0.017, 0.007, 1),
            Lipat((0.03, 1.065), (0.075, 1.05 - d), (0.115, 1.015), 0.016, 0.0075, -1), Lipat((-0.02, 1.10), (-0.07, 1.075 + d), (-0.125, 1.085), 0.018, 0.006, 1),
            Lipat((-0.035, 1.05 - d), (-0.09, 1.02), (-0.14, 1.03), 0.018, 0.0055, 1),
            Lipat((0.0, 1.255), (0.055, 1.225 - d), (0.10, 1.235), 0.020, 0.007, 1), Lipat((-0.01, 1.245), (-0.06, 1.205 + d), (-0.115, 1.20), 0.022, 0.0075, -1),
            Lipat((-0.02, 0.945), (0.05, 0.925 + d), (0.12, 0.945), 0.014, 0.0065, 1), Lipat((0.03, 0.975), (-0.05, 0.955 - d), (-0.13, 0.985 + d), 0.015, 0.007, -1),
            Lipat((0.07, 1.0 + d), (0.12, 0.985), (0.15, 0.96), 0.014, 0.005, -1)]


LIPAT_LENGAN = {1: lipatan_lengan(0.006), -1: lipatan_lengan(-0.007)}



def fn_lengan(r, sisi):
    def fn(S, T):
        a = S * 2 * np.pi  # 0 = sisi dalam (dekat badan)
        P0 = tabung(LENGAN, T, a, 0 * T, 0 * T)
        rad = kurva(JARI2[:, 0], JARI2[:, 1], T) * r.gemuk
        busur = np.where(S > 0.5, S - 1, S) * 0.30
        g = gelombang(LIPAT_LENGAN[sisi], busur, P0[..., 2]) * halus(0.15, 0.12, np.abs(busur)) * halus(0.2, 0.32, T) * halus(0.895, 0.87, T)
        P = tabung(LENGAN, T, a, rad + g, rad * 1.06 + g)
        return P * np.array([sisi, 1, 1])
    return fn


def bobot_lengan(sisi):
    n = "L" if sisi > 0 else "R"

    def bobot(P, S, T):
        x, z = np.abs(P[..., 0]), P[..., 2]
        atas = np.maximum(halus(0.118, 0.20, x) * 0.85, halus(1.36, 1.25, z))
        bawah = halus(1.155, 1.045, z)
        return {"chest": 1 - atas, f"arm{n}": atas * (1 - bawah), f"fore{n}": atas * bawah}
    return bobot


def fn_manset(sisi, r):
    """Manset rajut merah dari jaket dalam, menyembul di bawah lengan."""
    kz, kr = [0, 0.12, 0.2, 0.75, 0.9, 1], [0.030, 0.0315, 0.034, 0.0345, 0.036, 0.034]

    def fn(S, T):
        z = kurva([0, 0.12, 0.2, 0.75, 1], [0.878, 0.861, 0.858, 0.878, 0.892], T)
        rad = kurva(kz, kr, T)
        a = np.pi - S * 2 * np.pi
        return np.stack([sisi * (0.2285 + np.cos(a) * rad), -0.001 - np.sin(a) * rad * 1.08, z], -1)
    return fn


# ---- celana ----
# T, z, tengah x, tengah y, lebar x, depan, belakang
KAKI = np.array([
    (0.000, 0.125, 0.0935, -0.004, 0.044, 0.049, 0.049), (0.020, 0.094, 0.0935, -0.004, 0.0465, 0.052, 0.052), (0.028, 0.091, 0.0935, -0.004, 0.0495, 0.055, 0.055),
    (0.036, 0.094, 0.0935, -0.004, 0.0515, 0.057, 0.057), (0.082, 0.131, 0.0935, -0.004, 0.0520, 0.0575, 0.0575), (0.089, 0.134, 0.0935, -0.004, 0.0495, 0.055, 0.055),
    (0.094, 0.133, 0.0935, -0.004, 0.0462, 0.052, 0.052), (0.170, 0.195, 0.093, -0.002, 0.0475, 0.052, 0.056), (0.310, 0.320, 0.0925, 0.004, 0.0505, 0.053, 0.063),
    (0.430, 0.420, 0.092, 0.0, 0.0500, 0.055, 0.056), (0.490, 0.475, 0.092, -0.004, 0.0515, 0.059, 0.052), (0.560, 0.540, 0.091, -0.003, 0.0555, 0.062, 0.056),
    (0.700, 0.660, 0.086, 0.0, 0.0650, 0.071, 0.069), (0.830, 0.775, 0.079, 0.004, 0.0735, 0.080, 0.083), (0.900, 0.835, 0.076, 0.006, 0.0745, 0.087, 0.098),
    (0.955, 0.885, 0.073, 0.006, 0.0720, 0.090, 0.099), (1.000, 0.925, 0.069, 0.004, 0.0680, 0.086, 0.092)])


def lipatan_kaki(d):
    """a = keliling (0 = sisi dalam, + ke depan sampai 0.18 sisi luar), b = tinggi."""
    return [Lipat((-0.02, 0.50), (0.05, 0.525 + d), (0.135, 0.50), 0.016, 0.0065, 1), Lipat((0.0, 0.445 + d), (0.06, 0.425), (0.14, 0.45), 0.016, 0.006, -1),
            Lipat((-0.015, 0.485), (-0.08, 0.465 + d), (-0.15, 0.49), 0.016, 0.0085, -1), Lipat((-0.03, 0.445), (-0.08, 0.43 - d), (-0.14, 0.455 + d), 0.015, 0.0075, -1), Lipat((-0.02, 0.52), (-0.07, 0.535), (-0.13, 0.565 + d), 0.018, 0.006, 1),
            Lipat((0.02, 0.165), (0.08, 0.15 + d), (0.15, 0.17), 0.014, 0.008, 1), Lipat((-0.01, 0.205 + d), (-0.07, 0.18), (-0.14, 0.20), 0.015, 0.0085, -1), Lipat((0.17, 0.225), (0.10, 0.20 - d), (0.04, 0.215), 0.016, 0.0065, -1),
            Lipat((-0.03, 0.165), (-0.09, 0.158 + d), (-0.16, 0.172), 0.012, 0.006, 1), Lipat((-0.17, 0.25 + d), (-0.10, 0.235), (-0.05, 0.255), 0.016, 0.005, -1),
            Lipat((-0.012, 0.785), (-0.06, 0.762 + d), (-0.13, 0.775), 0.020, 0.0085, -1), Lipat((-0.012, 0.745), (-0.05, 0.71), (-0.10, 0.70 + d), 0.020, 0.006, -1),
            Lipat((0.012, 0.765), (0.06, 0.755), (0.13, 0.775 + d), 0.018, 0.006, 1)]


LIPAT_KAKI = {1: lipatan_kaki(0.007), -1: lipatan_kaki(-0.006)}


def fn_kaki(r, sisi):
    def fn(S, T):
        k = kurva(KAKI[:, 0], KAKI[:, 1:], T)
        c, s = supel(S * 2 * np.pi, 2.15)  # S 0 = sisi dalam, 0.25 = depan
        busur = np.where(S > 0.5, S - 1, S) * 0.36
        g = gelombang(LIPAT_KAKI[sisi], busur, k[..., 0]) * halus(0.18, 0.145, np.abs(busur)) * halus(0.094, 0.115, T) * halus(0.95, 0.88, T)
        x = k[..., 1] - c * (k[..., 3] * r.gemuk + g)
        y = k[..., 2] - np.where(s > 0, s * (k[..., 4] + g), s * (k[..., 5] + g))
        return np.stack([sisi * x, y, k[..., 0]], -1)
    return fn


def bobot_kaki(sisi):
    n = "L" if sisi > 0 else "R"

    def bobot(P, S, T):
        z = P[..., 2]
        paha = halus(0.945, 0.80, z)
        betis = halus(0.53, 0.41, z)
        return {"hips": 1 - paha, f"thigh{n}": paha * (1 - betis), f"shin{n}": paha * betis}
    return bobot


def fn_sabuk(S, T):
    k = kurva([0, 0.1, 0.2, 0.8, 0.9, 1], [(0.866, -0.004), (0.862, 0.0), (0.863, 0.0028), (0.893, 0.0028), (0.895, 0.0), (0.90, -0.004)], T)
    x, y = arah_badan(S, 0.1510 + k[..., 1], 0.1020 + k[..., 1], 0.1090 + k[..., 1], 2.3)
    return np.stack([x, y + 0.004, k[..., 0]], -1)


def fn_ritsleting(r):
    """Pita ritsleting di belahan depan, menempel di jaket."""
    dasar = fn_jaket(r)

    def fn(S, T):
        t = campur(0.05, 0.93, T)
        s = campur(-0.0105, 0.0105, S)
        P = dasar(s % 1, t)
        tebal = 0.0035 * halus(0, 0.12, S) * halus(1, 0.88, S) - 0.001
        return P + np.stack([0 * tebal, -tebal, 0 * tebal], -1)
    return fn


def fn_saku(sisi, r):
    dasar = fn_jaket(r)

    def fn(S, T):
        u, v = S * 2 - 1, T * 2 - 1
        a, b = u * 0.0085 + v * 0.018, v * 0.062
        t = kurva(JAKET[4:, 1], JAKET[4:, 0], 1.035 + b)
        P = dasar((sisi * (SAKU + a) / KELILING) % 1, t)
        tepi = np.minimum(halus(1, 0.7, np.abs(u)), halus(1, 0.93, np.abs(v)))
        l = P[..., :2] / np.linalg.norm(P[..., :2], axis=-1, keepdims=True)
        return P + np.concatenate([l * (0.0065 * tepi - 0.0025)[..., None], 0 * tepi[..., None]], -1)
    return fn


def baju(r):
    baris_j = padat(JAKET[:, 0], [1, 1, 1, 2, 1, 2, 3, 6, 7, 8, 7, 4, 2, 2, 1, 1])
    baris_l = padat([0, 0.2, 0.3, 0.46, 0.68, 0.79, 0.885, 0.912, 0.918, 0.985, 1], [4, 4, 5, 11, 4, 7, 1, 1, 1, 1])
    baris_k = padat([0, 0.028, 0.036, 0.082, 0.094, 0.24, 0.4, 0.58, 0.76, 0.9, 1], [2, 1, 1, 3, 10, 4, 12, 4, 7, 2])
    out = [Bagian("jaket", fn_jaket(r), rata(66), baris_j, (960, 600), bobot_badan, "jaket", sambung="jaket"),
           Bagian("sabuk", fn_sabuk, rata(28), np.array([0, 0.1, 0.2, 0.8, 0.9, 1]), (320, 24), "hips", "sabuk"),
           Bagian("ritsleting", fn_ritsleting(r), np.array([0, 0.12, 0.5, 0.88, 1]), rata(30), (32, 400), bobot_badan, "ritsleting", garis=0.4)]
    for s, n in ((1, "L"), (-1, "R")):
        out += [Bagian(f"lengan{n}", fn_lengan(r, s), rata(25), baris_l, (320, 600), bobot_lengan(s), "lengan", sambung="jaket", bahan={"sisi": s}),
                Bagian(f"manset{n}", fn_manset(s, r), rata(20), np.array([0, 0.12, 0.2, 0.75, 1]), (200, 40), f"fore{n}", "rajut", pakai=None if s > 0 else "mansetL"),
                Bagian(f"kaki{n}", fn_kaki(r, s), rata(27), baris_k, (380, 840), bobot_kaki(s), "celana", sambung="celana", bahan={"sisi": s}),
                Bagian(f"saku{n}", fn_saku(s, r), np.array([0, 0.15, 0.5, 0.85, 1]), rata(8), (40, 150), bobot_badan, "saku", garis=0.5, pakai=None if s > 0 else "sakuL")]
    return out
