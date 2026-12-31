"""Ransel: badan bersudut bulat, ritsleting, saku, pita krem, lencana, gagang, tali bahu dan gesper."""
import numpy as np

from tokoh_bentuk import Bagian, Lipat, gelombang, halus, jalur, kurva, padat, rata, satuan, supel

LEBAR, TINGGI = 0.126, 0.385
DALAM = 0.118
KEMPIS = [Lipat((-0.12, 0.13), (-0.05, 0.112), (0.02, 0.125), 0.02, 0.004, -1), Lipat((0.125, 0.285), (0.085, 0.262), (0.05, 0.27), 0.018, 0.004, 1),
          Lipat((-0.125, 0.30), (-0.09, 0.275), (-0.055, 0.285), 0.016, 0.0035, -1)]


def ke_badan(P):
    """Tas digantung di bahu kanan: puncak condong ke kanan, menempel di punggung."""
    x, y, z = P[..., 0], P[..., 1], P[..., 2] - TINGGI / 2
    c, s = np.cos(0.17), np.sin(0.17)
    x, z = x * c - z * s, x * s + z * c
    c, s = np.cos(-0.05), np.sin(-0.05)
    y, z = y * c - z * s, y * s + z * c
    return np.stack([x + 0.022, y + 0.120, z + 1.082], -1)


def garis_luar(a, e=1.0, w=LEBAR, h=TINGGI, atas=2.5, bawah=4.2):
    """Kontur tas: bawah hampir kotak, atas membulat. a 0 = tengah bawah, searah kiri."""
    c, s = np.cos(a), np.sin(a)
    n = np.where(c > 0, bawah, atas)
    r = (np.abs(c) ** n + np.abs(s) ** n) ** (-1 / n)
    x, z = s * r * w * e, -c * r * h / 2 * e
    return x * (1 - 0.06 * halus(-h / 2, h / 2, z)), z + h / 2


def dalam(z, h=TINGGI):
    return DALAM * (1 - 0.30 * halus(0.3 * h, h, z)) * (0.93 + 0.07 * halus(0, 0.12 * h, z))


def fn_samping(S, T):
    e = kurva([0, 0.06, 0.12, 0.2, 0.9, 1], [0.6, 0.93, 0.985, 1.0, 1.0, 0.988], T)
    x, z = garis_luar(S * 2 * np.pi, e)
    y = kurva([0, 0.06, 0.12, 0.2, 0.9, 1], [0.004, 0.0, 0.006, 0.02, 0.92, 1.0], T)
    # Bagian tengah gusset sedikit cekung supaya tidak seperti balok.
    masuk = 0.004 * np.sin(np.pi * np.clip((T - 0.2) / 0.7, 0, 1))
    return ke_badan(np.stack([x * (1 - masuk / LEBAR), y * dalam(z), z], -1))


def muka(P2, tebal, dasar, h, pusat, w, lipatan=()):
    """Permukaan depan menggembung: naik cepat dari tepi, rata di tengah."""
    x, z, e = P2
    y = dasar + tebal * (1 - np.clip(e, 0, 1) ** 5) ** 0.7
    return y + gelombang(lipatan, x, z) * halus(1, 0.8, e)


def fn_depan(S, T):
    e = kurva([0, 1], [0.988, 0.0], T)
    x, z = garis_luar(S * 2 * np.pi, e)
    zr = z - TINGGI / 2
    z = TINGGI / 2 + zr
    y = muka((x, z, e), 0.016, dalam(z), TINGGI, 0, LEBAR, KEMPIS)
    return ke_badan(np.stack([x, y, z], -1))


def uv_depan(S, T):
    x, z = garis_luar(S * 2 * np.pi, 0.988 * (1 - T))
    return x / (2 * LEBAR) + 0.5, z / TINGGI


def peta_depan(U, V):
    return np.stack([(U - 0.5) * 2 * LEBAR, 0 * U, V * TINGGI], -1)


SW, SH, SZ = 0.098, 0.150, 0.022  # saku: setengah lebar, tinggi, letak bawah


def fn_sakutas(S, T):
    e = kurva([0, 0.10, 0.2, 0.32, 1], [1.0, 1.0, 0.965, 0.90, 0.0], T)
    x, z = garis_luar(S * 2 * np.pi, e, SW, SH, 5.0, 4.5)
    tinggi = kurva([0, 0.10, 0.2, 0.32, 0.7, 1], [-0.012, 0.020, 0.030, 0.034, 0.037, 0.038], T)
    zz = z + SZ
    y = dalam(zz) + 0.012 + tinggi * (1 - 0.25 * halus(0.3 * SH, SH, z))
    return ke_badan(np.stack([x, y, zz], -1))


def uv_saku(S, T):
    e = kurva([0, 0.10, 0.2, 0.32, 1], [1.0, 0.90, 0.86, 0.82, 0.0], T)
    x, z = garis_luar(S * 2 * np.pi, e, SW, SH, 5.0, 4.5)
    return x / (2 * SW) + 0.5, z / SH


def peta_saku(U, V):
    return np.stack([(U - 0.5) * 2 * SW, 0 * U, V * SH], -1)


def pita(titik, luar, lebar, tebal, us=None):
    """Pita webbing: lebar mendatar terhadap arah `luar` (titik pusat yang dijauhi)."""
    def fn(S, T):
        p, e = jalur(titik, T), 0.004
        maju = satuan(jalur(titik, np.minimum(T + e, 1)) - jalur(titik, np.maximum(T - e, 0)))
        n = luar(p)
        sisi = satuan(np.cross(maju, n))
        n = np.cross(sisi, maju)
        c, s = supel(S * 2 * np.pi, 5.0)
        w = lebar(T) if callable(lebar) else lebar
        return p + sisi * (c * w)[..., None] + n * (s * tebal * halus(0, 0.01, T) * halus(1, 0.99, T))[..., None]
    return fn


def _tb(x, y, z):
    return ke_badan(np.array([x, y, z], float))


def _luar_badan(p):
    v = p - np.array([0, 0.0, 1.22])
    v = v * np.array([1.0, 1.0, 0]) + np.stack([0 * p[..., 0], 0 * p[..., 0], np.clip((p[..., 2] - 1.30) * 6, 0, 0.6)], -1)
    return satuan(v)


def _luar_tas(p):
    return np.broadcast_to(satuan(np.array([0.0, 1.0, 0.12])), p.shape)


def _keling(nama, pusat, rad, tebal, cat, px, pakai=None):
    """Cakram berbevel menghadap belakang."""
    def fn(S, T):
        a = S * 2 * np.pi
        e = kurva([0, 0.25, 0.45, 0.6, 1], [1.0, 1.0, 0.86, 0.78, 0], T) * rad
        y = kurva([0, 0.25, 0.45, 0.6, 1], [-0.004, tebal * 0.7, tebal, tebal * 0.8, tebal * 0.8], T)
        return ke_badan(np.stack([pusat[0] + np.sin(a) * e, pusat[1] + y, pusat[2] - np.cos(a) * e], -1))

    def uv(S, T):
        e = 1 - T
        return 0.5 + np.sin(S * 2 * np.pi) * e / 2, 0.5 - np.cos(S * 2 * np.pi) * e / 2
    return Bagian(nama, fn, rata(22), np.array([0, 0.25, 0.45, 0.6, 1]), px, "chest", cat, uv=uv, peta=lambda U, V: np.stack([U * 2 - 1, 0 * U, V * 2 - 1], -1), garis=0.7, pakai=pakai)


def _kotak(nama, titik, luar, w, t, cat="logam"):
    return Bagian(nama, pita(titik, luar, w, t), rata(8), np.array([0, 0.02, 0.5, 0.98, 1]), (24, 24), "chest", cat, garis=0.5, pakai=None if nama == "gesper0" else "gesper0")


def _ritsleting():
    """Jalur ritsleting melengkung di bibir depan tas, dari sisi ke sisi lewat puncak."""
    def fn(S, T):
        a = np.pi + (T * 2 - 1) * np.radians(118)
        x, z = garis_luar(a, 1.0)
        c, s = supel(S * 2 * np.pi, 3)
        arah = satuan(np.stack([x, 0 * x, z - TINGGI / 2], -1))
        P = np.stack([x, dalam(z) * 0.90 + c * 0.0085, z], -1) + arah * (s * 0.0042 * halus(0, 0.02, T) * halus(1, 0.98, T))[..., None]
        return ke_badan(P)
    return Bagian("rits_tas", fn, rata(6), rata(36), (32, 520), "chest", "rits", garis=0.4)


def _garis_krem():
    """Pita krem dijahit melintang di atas saku."""
    def fn(S, T):
        x = (T * 2 - 1) * 0.1235
        z = 0.205 + (S * 2 - 1) * 0.0095
        e = np.abs(x) / 0.1255
        y = muka((x, z, np.clip(e, 0, 0.988)), 0.016, dalam(z), 0, 0, 0) + 0.0035 * halus(0, 0.1, S) * halus(1, 0.9, S) - 0.0012
        return ke_badan(np.stack([x, y, z], -1))
    return Bagian("garis_krem", fn, np.array([0, 0.1, 0.5, 0.9, 1]), rata(20), (24, 260), "chest", "pita_krem", garis=0.4)


def tas(r):
    if not r.ransel:
        return []
    tutup = np.array([0, 0.03, 0.10, 0.2, 0.36, 0.55, 0.75, 1])
    d_saku = dalam(np.array(SZ + 0.045)) + 0.012 + 0.037
    out = [Bagian("tas_sisi", fn_samping, rata(40), padat([0, 0.06, 0.12, 0.2, 0.9, 1], [1, 1, 1, 3, 1]), (860, 110), "chest", "tas_sisi"),
           Bagian("tas_depan", fn_depan, rata(40), tutup, (300, 460), "chest", "tas_depan", uv=uv_depan, peta=peta_depan),
           Bagian("tas_saku", fn_sakutas, rata(36), np.array([0, 0.10, 0.2, 0.32, 0.6, 1]), (250, 200), "chest", "tas_saku", uv=uv_saku, peta=peta_saku),
           _ritsleting(), _garis_krem(), _keling("lencana", (0.052, d_saku, SZ + 0.043), 0.0215, 0.007, "lencana", (110, 110))]
    # Gagang di puncak, tali bahu kanan yang memikul, tali kiri yang menjuntai.
    gagang = [_tb(-0.040, 0.030, 0.372), _tb(-0.040, 0.050, 0.394), _tb(-0.028, 0.080, 0.397), _tb(0, 0.092, 0.390), _tb(0.028, 0.080, 0.397), _tb(0.040, 0.050, 0.394), _tb(0.040, 0.030, 0.372)]
    out.append(Bagian("gagang", pita(gagang, lambda p: np.broadcast_to(satuan(np.array([0.0, 0.35, 1.0])), p.shape), 0.011, 0.004), rata(8), rata(14), (32, 100), "chest", "webbing", garis=0.6))
    pikul = [_tb(-0.062, 0.006, 0.352), (-0.106, 0.110, 1.335), (-0.119, 0.060, 1.380), (-0.124, 0.0, 1.392), (-0.121, -0.050, 1.365), (-0.114, -0.095, 1.30), (-0.112, -0.112, 1.22), (-0.119, -0.100, 1.13), (-0.143, -0.050, 1.05), (-0.150, 0.02, 0.995), (-0.128, 0.09, 0.965), _tb(-0.110, 0.02, 0.055)]
    lebar = lambda T: kurva([0, 0.08, 0.52, 0.58, 1], [0.017, 0.024, 0.023, 0.0125, 0.0125], T)
    out.append(Bagian("tali_pikul", pita(pikul, _luar_badan, lebar, 0.0062), rata(8), rata(44), (56, 620), "chest", "tali_bahu", garis=0.8, bahan={"tempel": True}))
    lepas = [_tb(0.062, 0.012, 0.362), _tb(0.112, 0.004, 0.352), _tb(0.150, 0.006, 0.27), _tb(0.158, 0.030, 0.16), _tb(0.146, 0.045, 0.08), _tb(0.118, 0.035, 0.045)]
    out.append(Bagian("tali_lepas", pita(lepas, lambda p: satuan(p - _tb(0.0, 0.05, 0.2)), lambda T: kurva([0, 0.45, 0.52, 1], [0.021, 0.020, 0.012, 0.012], T), 0.005), rata(8), rata(22), (56, 300), "chest", "tali_bahu", garis=0.8))
    p = lepas[3]
    out += [_kotak("gesper0", [lepas[3] + np.array([0, 0, 0.018]), lepas[3], lepas[3] - np.array([0, 0, 0.014])], lambda q: satuan(q - _tb(0.0, 0.05, 0.2)), 0.019, 0.0075),
            _kotak("gesper1", [(-0.113, -0.112, 1.195), (-0.114, -0.110, 1.175), (-0.117, -0.106, 1.155)], _luar_badan, 0.019, 0.0085)]
    out[-1].bahan["tempel"] = True
    for i, sx in enumerate((-1, 1)):  # tali kompresi samping
        q = [_tb(sx * 0.121, 0.012, 0.215), _tb(sx * 0.129, 0.05, 0.215), _tb(sx * 0.128, 0.095, 0.215)]
        out.append(Bagian(f"kompresi{i}", pita(q, lambda p, sx=sx: np.broadcast_to(np.array([float(sx), 0, 0]), p.shape), 0.008, 0.004), rata(8), rata(5), (32, 100), "chest", "webbing", garis=0.4, pakai="gagang"))
    # Penarik ritsleting menggantung di sisi kiri.
    t0 = _tb(0.108, 0.108, 0.262)
    out.append(Bagian("penarik", pita([t0, t0 + np.array([0.004, 0.006, -0.018]), t0 + np.array([0.004, 0.006, -0.042])], lambda p: np.broadcast_to(np.array([0.6, 0.8, 0]), p.shape), 0.0036, 0.0022), rata(6), rata(4), (24, 24), "chest", "merah", garis=0.4))
    return out
