"""Lukisan jaket, lengan, tudung, celana, dan sepatu."""
import numpy as np

from tokoh_baju import BADAN, KELILING, LIPAT_KAKI, LIPAT_LENGAN
from tokoh_bentuk import halus
from tokoh_kuas import jahitan, tepi, warna
from tokoh_tudung import BUKA, LIPATAN


def _dasar(k, h):
    k.d[:] = warna(h)
    return k.d[0, 0].copy()


def jaket(k, r):
    dasar = _dasar(k, r.jaket)
    a, z, y = (0.5 - k.U) * KELILING, k.P[..., 2], k.P[..., 1]
    belakang = np.abs(a) < 0.235
    # Pundak (yoke) satu tingkat lebih gelap, garis potongnya melengkung.
    yoke = np.minimum(z - 1.292 - 0.10 * a**2, y + 0.012)
    k.isi(tepi(yoke), warna(r.jaket_gelap))
    k.lipat(BADAN, a, z, pakai=tepi(k.V - 0.133))
    k.garis(yoke, 2.2, k=0.42)
    k.isi(jahitan(yoke + 0.0055, 1.1, a), dasar * 1.32)
    bawah_yoke = tepi(-yoke) * tepi(k.V - 0.137)
    k.garis(a, 2.2, pakai=bawah_yoke * belakang, k=0.42)
    for s in (0.0045, -0.0045):
        k.isi(jahitan(a + s, 1.0, z) * bawah_yoke * belakang, dasar * 1.3)
    for s in (1, -1):
        k.garis(a - s * 0.252, 1.8, pakai=bawah_yoke, k=0.5)
        # Garis potong princess di punggung, dari ketiak ke kelim.
        lengkung = a - s * (0.115 + 0.055 * halus(1.08, 1.30, z) + 0.02 * halus(1.05, 0.93, z))
        k.garis(lengkung, 1.6, pakai=bawah_yoke, k=0.55)
    # Garis potong depan: dari pundak melengkung ke atas saku, dan jahitan bahu mendatar.
    x = np.abs(k.P[..., 0])
    muka = tepi(-y) * tepi(k.V - 0.137)
    potong = x - 0.088 - 0.030 * halus(1.12, 1.30, z) - 0.012 * halus(1.05, 0.95, z)
    k.garis(potong, 1.8, pakai=muka, k=0.45)
    k.isi(jahitan(potong + 0.004, 1.0, z) * muka, dasar * 1.3)
    dada = z - 1.268 + 0.10 * (x - 0.02)
    k.garis(dada, 1.8, pakai=muka * tepi(-potong), k=0.45)
    k.isi(jahitan(dada + 0.004, 1.0, x) * muka * tepi(-potong), dasar * 1.3)
    _kelim(k, r, z)
    depan = np.minimum(k.U, 1 - k.U) * KELILING
    k.isi(jahitan(depan - 0.021, 1.1, z) * tepi(k.V - 0.14), dasar * 1.3)
    k.tetap(tepi(z - 1.375) * 1.0)
    k.tetap(tepi(0.135 - k.V) * tepi(0.055 - k.V))


def _kelim(k, r, z):
    """Kelim bawah: pita polos sewarna yoke, garis di kedua tepi, rusuk halus."""
    band = tepi(0.133 - k.V)
    k.isi(band, warna(r.jaket_gelap))
    a = k.U * KELILING
    k.garis(np.sin(a / 0.011 * np.pi), 1.2, pakai=band * tepi(k.V - 0.058) * tepi(0.122 - k.V), k=0.66)
    k.garis(k.V - 0.136, 2.4, k=0.42)
    k.teduh(tepi(k.V - 0.136) * tepi(0.150 - k.V), 0.72)


def lengan(k, r):
    dasar = _dasar(k, r.jaket)
    sisi = k.b.bahan["sisi"]
    a, z = np.where(k.U > 0.5, k.U - 1, k.U) * 0.30, k.P[..., 2]
    k.lipat(LIPAT_LENGAN[sisi], a, z, pakai=tepi(k.V - 0.22) * tepi(0.895 - k.V))
    # Tambalan siku berbentuk oval di sisi belakang luar.
    siku = 1 - ((a + 0.088) / 0.034) ** 2 - ((z - 1.085) / 0.052) ** 2
    k.isi(tepi(siku), warna(r.jaket_gelap))
    k.garis(siku, 1.6, k=0.5)
    k.isi(jahitan(siku - 0.18, 1.0, np.arctan2(z - 1.085, a + 0.088) * 0.045), dasar * 1.3)
    k.lipat(LIPAT_LENGAN[sisi], a, z, tebal=1.2, k=0.9, pakai=tepi(siku) * 0.8)
    k.garis(np.abs(a) - 0.147, 1.6, pakai=tepi(0.895 - k.V) * tepi(k.V - 0.2), k=0.55)
    if sisi > 0:  # pita krem hanya di lengan kiri, pasangan pita di tas
        pita = 0.0055 - np.abs(z - 1.205)
        k.isi(tepi(pita), warna(r.krem))
        k.garis(pita, 1.6, k=0.45)
    manset = tepi(k.V - 0.902)
    k.isi(manset, warna(r.jaket_gelap))
    k.garis(k.V - 0.900, 2.0, k=0.42)
    k.isi(jahitan(k.V - 0.972, 1.1, a) * manset, dasar * 1.25)
    k.tetap(tepi(0.016 - np.abs(a)) * tepi(1.27 - z) * tepi(z - 1.18))


def rajut(k, r):
    _dasar(k, r.dalam)
    k.garis(np.sin(k.U * 22 * 2 * np.pi), 1.3, pakai=tepi(k.V - 0.2), k=0.6)
    k.tetap(tepi(k.V - 0.72))
    k.teduh(tepi(k.V - 0.72), 0.7)


def ritsleting(k, r):
    _dasar(k, r.jaket_gelap)
    gigi = np.abs(k.U - 0.5) < 0.17
    k.isi(gigi * ((k.V * 110) % 1 < 0.6), warna(r.logam))
    k.isi(gigi * ((k.V * 110) % 1 >= 0.6), warna(r.logam) * 0.45)
    k.garis(np.abs(k.U - 0.5) - 0.2, 1.2, k=0.5)


def saku(k, r):
    dasar = _dasar(k, r.jaket_gelap)
    k.garis(k.U - 0.28, 2.0, k=0.35)
    k.isi(jahitan(k.U - 0.8, 1.1, k.V * 0.124), dasar * 1.45)


def sabuk(k, r):
    _dasar(k, "#2a2530")
    for x in (0.12, 0.3, 0.5, 0.7, 0.88):
        k.isi(tepi(0.012 - np.abs(k.U - x)), warna(r.celana) * 0.85)
        k.garis(np.abs(k.U - x) - 0.012, 1.3, k=0.4)


def tudung(k, r):
    dasar = _dasar(k, r.dalam)
    th = (k.U * 2 - 1) * BUKA
    a, b, T = th * 0.13, 0.42 * (1 - k.V) + 0.105, k.V
    luar = tepi(T - 0.53)
    k.lipat(LIPATAN, a, b, tebal=2.2, k=0.74, panjang=1.25, pakai=luar)
    k.garis(a, 2.2, pakai=tepi(T - 0.60), k=0.5)
    for s in (0.005, -0.005):
        k.isi(jahitan(a + s, 1.1, b) * tepi(T - 0.60), dasar * 1.18)
    # Kelim tepi lubang dan bagian dalam yang gelap.
    k.garis(T - 0.575, 2.0, k=0.5)
    k.isi(jahitan(T - 0.592, 1.2, a), dasar * 1.18)
    k.garis(T - 0.425, 1.8, k=0.5)
    dalam = tepi(T - 0.16) * tepi(0.415 - T)
    k.teduh(dalam, 0.62)
    k.tetap(dalam)
    k.tetap(tepi(T - 0.90))
    k.teduh(tepi(T - 0.90), 0.7)


def tali(k, r):
    _dasar(k, r.krem)
    k.isi(tepi(k.V - 0.815), warna(r.logam) * 0.8)


def celana(k, r):
    dasar = _dasar(k, r.celana)
    sisi = k.b.bahan["sisi"]
    a, z = np.where(k.U > 0.5, k.U - 1, k.U) * 0.36, k.P[..., 2]
    k.lipat(LIPAT_KAKI[sisi], a, z, pakai=tepi(k.V - 0.10), k=0.77)
    k.garis(np.abs(a) - 0.1785, 1.8, pakai=tepi(k.V - 0.1), k=0.5)
    k.isi(jahitan(np.abs(a) - 0.173, 1.1, z) * tepi(k.V - 0.1), dasar * 1.22)
    k.garis(a, 1.6, pakai=tepi(k.V - 0.1), k=0.55)
    # Saku belakang dan mulut saku samping.
    px, pz = a + 0.098, z - 0.845
    saku = np.minimum(0.037 - np.abs(px), np.minimum(0.030 - pz, pz + 0.045 - np.abs(px) * 0.28))
    k.garis(saku, 1.8, k=0.48)
    k.isi(jahitan(saku - 0.004, 1.0, px + pz), dasar * 1.22)
    k.garis((a - 0.105) - (z - 0.80) * -0.55, 1.8, pakai=tepi(z - 0.80) * tepi(a - 0.03), k=0.48)
    lipatan = tepi(0.0855 - k.V) * tepi(k.V - 0.022)
    k.isi(lipatan, warna(r.lipat_celana))
    k.garis(k.V - 0.088, 2.2, k=0.4)
    k.isi(jahitan(k.V - 0.076, 1.1, a) * lipatan, dasar * 0.8)
    k.garis(np.abs(a) - 0.1785, 1.8, pakai=lipatan, k=0.6)
    bayang = tepi(k.V - 0.088) * tepi(0.112 - k.V)
    k.teduh(bayang, 0.72)
    k.tetap(bayang)
    k.tetap(tepi(0.022 - k.V))
    k.tetap(tepi(0.034 - np.abs(a) - 0.25 * np.abs(z - 0.80)) * tepi(z - 0.70))


def sepatu(k, r):
    dasar = _dasar(k, r.sepatu)
    x, y, z = _lokal(k)
    krem = warna(r.krem)
    ujung = -0.128 - y - 2.2 * x**2
    k.isi(tepi(ujung), krem)
    k.garis(ujung, 2.0, k=0.45)
    k.isi(jahitan(ujung + 0.005, 1.1, x), dasar * 1.45)
    tumit = tepi(y - 0.040 - (z - 0.03) * 0.12)
    k.isi(tumit, warna(r.dalam))
    k.garis(y - 0.040 - (z - 0.03) * 0.12, 1.8, k=0.45)
    # Bilah lubang tali di kiri kanan lidah.
    bilah = np.minimum(np.minimum(0.033 - np.abs(x), np.abs(x) - 0.013), np.minimum(y + 0.150, -0.052 - y)) * tepi(z - 0.06)
    k.isi(tepi(bilah), dasar * 0.72)
    k.garis(bilah, 1.4, pakai=tepi(z - 0.06), k=0.5)
    garis2 = np.minimum(0.011 - np.abs(z - 0.066 - 0.32 * (y + 0.03)), np.minimum(0.035 - y, y + 0.062))
    k.isi(tepi(garis2) * tepi(np.abs(x) - 0.02), krem)
    k.isi(tepi(k.V - 0.90), warna(r.dalam) * 0.8)
    k.tetap(tepi(k.V - 0.92))
    k.garis(k.V - 0.86, 1.6, k=0.5)


def _lokal(k):
    from tokoh_sepatu import MATA_KAKI, PUTAR
    dx, dy = k.P[..., 0] - MATA_KAKI[0], k.P[..., 1]
    c, s = np.cos(PUTAR), np.sin(PUTAR)
    return dx * c + dy * s, dy * c - dx * s, k.P[..., 2]


def sol(k, r):
    _dasar(k, r.sol)
    _, y, _ = _lokal(k)
    k.isi(tepi(0.445 - k.V) * tepi(k.V - 0.2), warna(r.sol) * 0.86)
    k.garis(k.V - 0.47, 2.4, k=0.45)
    k.isi(tepi(0.012 - np.abs(k.V - 0.68)), warna(r.dalam))
    alur = tepi(0.40 - k.V) * tepi(k.V - 0.2)
    k.garis(np.sin(y / 0.010 * np.pi), 1.6, pakai=alur, k=0.6)
    k.tetap(tepi(0.2 - k.V))


def lidah(k, r):
    _dasar(k, r.sepatu)
    k.isi(tepi(k.V - 0.80), warna(r.dalam))
    k.garis(k.V - 0.80, 1.6, k=0.5)


PELUKIS = {"jaket": jaket, "lengan": lengan, "rajut": rajut, "ritsleting": ritsleting, "saku": saku, "sabuk": sabuk, "tudung": tudung,
           "tali": tali, "celana": celana, "sepatu": sepatu, "sol": sol, "lidah": lidah}
