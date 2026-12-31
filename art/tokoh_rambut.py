"""Rambut acak: tempurung penutup dan gumpal runcing bertumpuk, dengan jambul miring di kiri belakang."""
import numpy as np

from tokoh_bentuk import Bagian, campur, halus, jalur, kurva, rata, satuan

PUSAT = np.array([0, 0.004, 1.597])
JARI = np.array([0.0835, 0.1020, 0.1165])
# az dari belakang (derajat, + ke kiri tokoh, 180 = depan), el = tinggi sudut.
# akar(az, el) -> ujung(az, el), angkat ujung, setengah lebar, belok(az di tengah), mekar tengah
UNTAI = [
    # tengkuk, ujungnya mencuat tidak rata
    (-60, 5, -76, -44, 0.026, 0.028, 6, 0.008), (60, 5, 80, -40, 0.032, 0.028, -5, 0.008), (-32, 8, -48, -58, 0.024, 0.030, 8, 0.009), (34, 8, 46, -56, 0.022, 0.030, -8, 0.009), (-2, 6, -14, -66, 0.018, 0.030, 6, 0.009), (14, 8, 24, -60, 0.030, 0.026, 8, 0.009),
    # tengah
    (-98, 38, -103, -30, 0.016, 0.031, 5, 0.012), (96, 38, 106, -26, 0.022, 0.031, -5, 0.012), (-68, 42, -88, -26, 0.036, 0.034, 8, 0.016), (66, 42, 84, -30, 0.030, 0.034, -6, 0.016),
    (-36, 45, -58, -36, 0.028, 0.037, 12, 0.017), (36, 45, 58, -26, 0.040, 0.036, -4, 0.018), (-8, 46, -24, -44, 0.030, 0.036, 10, 0.018), (12, 44, 26, -40, 0.026, 0.034, -10, 0.018),
    # atas belakang, berpusar dari pusar rambut
    (-120, 72, -94, 6, 0.024, 0.036, -14, 0.021), (-78, 74, -72, -4, 0.036, 0.038, -14, 0.023), (-38, 74, -40, -12, 0.030, 0.040, -14, 0.025), (2, 70, -4, -8, 0.040, 0.038, -14, 0.025), (44, 72, 34, -16, 0.032, 0.040, -12, 0.025), (84, 74, 70, 0, 0.042, 0.037, -10, 0.022),
    # cambang menutup atas telinga
    (-122, 50, -122, -12, 0.010, 0.026, 4, 0.012), (124, 50, 120, -18, 0.012, 0.026, -4, 0.012), (-134, 52, -128, -20, 0.006, 0.015, 0, 0.009), (134, 52, 127, -24, 0.006, 0.014, 0, 0.009),
    # poni, belahan di kanan, menyapu ke kiri
    (-148, 66, -138, 8, 0.013, 0.024, -4, 0.019), (-162, 68, -153, 14, 0.018, 0.024, -4, 0.023), (-174, 68, -170, 3, 0.018, 0.024, 8, 0.025), (-184, 66, -199, 6, 0.020, 0.028, 8, 0.026), (-194, 64, -214, -6, 0.017, 0.027, 8, 0.023), (-208, 62, -224, 5, 0.014, 0.024, 4, 0.018),
    # mahkota
    (-150, 76, -122, 24, 0.018, 0.036, -10, 0.020), (164, 78, 146, 22, 0.016, 0.036, 10, 0.021), (126, 80, 108, 20, 0.022, 0.036, 6, 0.021), (-176, 78, 172, 30, 0.014, 0.034, -4, 0.022), (-172, 74, -152, 30, 0.012, 0.030, 6, 0.021)]
# Jambul miring di kiri belakang: akar(az, el), arah dan panjang (meter), setengah lebar.
JAMBUL = [(24, 60, (0.082, 0.020, 0.040), 0.0165), (48, 44, (0.080, 0.020, 0.012), 0.0160), (-6, 66, (0.052, 0.030, 0.036), 0.0140), (62, 62, (0.056, -0.012, 0.030), 0.0130)]


RUNCING = (0.55, 0.95, 1.0, 0.68, 0.24, 0.0)  # lebar gumpal dari akar ke ujung


def arah(az, el):
    a, e = np.radians(az), np.radians(el)
    return np.stack([np.sin(a) * np.cos(e), np.cos(a) * np.cos(e), np.sin(e)], -1)


def fn_jambul(u):
    az, el, maju, lebar = u
    akar, maju = PUSAT + arah(az, el) * JARI, np.array(maju)
    masuk = -arah(az, el) * 0.012 - maju * 0.35
    titik = np.array([akar + masuk, akar + maju * 0.15 + arah(az, el) * 0.010, akar + maju * 0.6 + arah(az, el) * 0.012, akar + maju])
    acuan = arah(az, el)
    return fn_helai(titik, lambda p: np.broadcast_to(acuan, p.shape), lebar)


def fn_untai(u, profil=RUNCING):
    az0, el0, az1, el1, angkat, lebar, belok, mekar = u
    t = np.linspace(0, 1, 7)
    az = campur(az0, az1, t) + belok * np.sin(np.pi * t)
    el = campur(el0, el1, t**0.92)
    tinggi = -0.004 + mekar * np.sin(np.pi * np.clip(t * 0.62 + 0.02, 0, 1)) * (1 - 0.55 * t) + angkat * t**2.2
    d = arah(az, el)
    # Di bawah garis telinga rambut jatuh lurus, tidak ikut menyempit seperti bola.
    bawah = halus(5, -60, el)[:, None] * np.array([0.10, 0.10, 0.0])
    titik = PUSAT + d * (JARI * (1 + bawah) + tinggi[:, None])
    return fn_helai(titik, lambda p: satuan((p - PUSAT) / JARI), lebar, profil)


def fn_helai(titik, arah_luar, lebar, profil=RUNCING):
    """Gumpal runcing menyusuri titik, punggungnya menghadap arah_luar."""
    def fn(S, T):
        p, e = jalur(titik, T), 0.01
        maju = satuan(jalur(titik, np.minimum(T + e, 1)) - jalur(titik, np.maximum(T - e, 0)))
        luar = arah_luar(p)
        sisi = satuan(np.cross(maju, luar))
        luar = np.cross(sisi, maju)
        w = lebar * kurva([0, 0.25, 0.5, 0.75, 0.92, 1], profil, T)
        # Penampang: punggung bersudut, tepi tajam, bawah hampir rata.
        q = kurva([0, 0.14, 0.27, 0.36, 0.5, 0.64, 0.73, 0.86, 1], [(0, -0.10), (-0.55, -0.08), (-1, 0.0), (-0.62, 0.27), (0.06, 0.46), (0.68, 0.26), (1, 0.0), (0.55, -0.08), (0, -0.10)], S)
        return p + sisi * (q[..., 0] * w)[..., None] + luar * (q[..., 1] * w)[..., None]
    return fn


def fn_tutup(S, T):
    """Tempurung rambut di atas garis rambut: rendah di tengkuk, tinggi di dahi."""
    az = S * 360
    bawah = kurva([0, 50, 80, 100, 128, 150, 180], [-50, -44, -20, 8, 14, 38, 42], np.where(az > 180, 360 - az, az))
    el = campur(bawah, 90, T)
    masuk = campur(0.93, 1.0, halus(0, 0.12, T))
    return PUSAT + arah(az, el) * JARI * masuk[..., None] * 1.035


def normal_rambut(P, S, T, N):
    """Bayangan rambut mengikuti gumpal besar kepala, sedikit saja pecah per helai."""
    return satuan(campur(satuan((P - PUSAT) / JARI**1.5), N, 0.42))


def rambut(r):
    us = np.array([0, 0.27, 0.36, 0.5, 0.64, 0.73, 1])
    vs = np.array([0, 0.14, 0.29, 0.44, 0.58, 0.71, 0.83, 0.93, 1])
    out = [Bagian("tutup", fn_tutup, rata(28), np.array([0, 0.06, 0.12, 0.25, 0.4, 0.6, 0.8, 1]), (200, 100), "head", "tutup", normal=normal_rambut)]
    out += [Bagian(f"untai{i}", f, us, vs, (88, 190), "head", "rambut", normal=normal_rambut, garis=lambda P, S, T: 1 - 0.7 * halus(0.8, 1, T), bahan={"i": i}) for i, f in enumerate([fn_untai(u) for u in UNTAI] + [fn_jambul(u) for u in JAMBUL])]
    return out
