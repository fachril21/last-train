"""Tekstur T_Peti: kayu pinus pucat, besi biru kelabu, dan sablon karangan sendiri."""
import random

from properti_atlas import PAPAN_ATAS, PAPAN_SISI, PETI
from properti_kuas import HALUS, Kain, geser, huruf, papan, simpan

KAYU, BESI, SABLON = "#97794f", "#4a5768", "#2a2f3d"
BESI_TERANG, BESI_GELAP = "#93a3b2", "#2a323e"
NADA = (1.0, 0.88, 1.07, 0.94, 1.04, 0.9)


def panel(nama, baris, rng, geser_nada=0):
    w, h = PETI[nama][2:]
    k = Kain(w, h, geser(KAYU, 0.4))
    for i, (v0, v1) in enumerate(baris):
        papan(k, (0, h * v0, w, h * v1), rng, geser(KAYU, NADA[(i + geser_nada) % len(NADA)]))
    return k


def teduh_sisi(k):
    """Bayangan lukis di bawah tutup, di samping siku besi, dan di belakang pelindung sudut."""
    w, h = k.w, k.h
    k.kotak(0, 0, w, 15, teduh=0)
    for a, b in ((0, 1), (w, -1)):
        k.bidang([(a, 0), (a + b * 40, 0), (a + b * 34, h), (a, h)], teduh=0)
        k.bidang([(a, h - 84), (a + b * 80, h - 84), (a + b * 74, h), (a, h)], teduh=0)
        k.bidang([(a, 0), (a + b * 80, 0), (a + b * 74, 26), (a, 26)], teduh=0)


def depan(rng):
    k = panel("depan", PAPAN_SISI, rng)
    f, kecil = huruf("NotoSansJP-VF.ttf", 128, 900), huruf("NotoSansJP-VF.ttf", 30, 900)
    s = HALUS

    def tulisan(d):
        for i, huruf_ in enumerate("夕路便"):
            x = 132 + i * 132
            d.text((x * s, 142 * s), huruf_, font=f, fill=255, anchor="mm")
            for dx in (-24, 26):  # jembatan sablon
                d.rectangle([(x + dx - 2) * s, 74 * s, (x + dx + 2) * s, 211 * s], fill=0)
        d.text((264 * s, 250 * s), "YUJI-BIN  No.17", font=kecil, fill=255, anchor="mm")
    k.sablon(tulisan, SABLON)
    teduh_sisi(k)
    k.kotak(224, 0, 312, 62, teduh=0)
    return k


def belakang(rng):
    k = panel("belakang", PAPAN_SISI, rng, 2)
    k.tulis(264, 158, "天地無用", huruf("NotoSansJP-VF.ttf", 78, 900), SABLON)
    for x in (62, 466):  # panah tanda sisi atas
        k.bidang([(x, 100), (x + 26, 134), (x + 10, 134), (x + 10, 190), (x - 10, 190), (x - 10, 134), (x - 26, 134)], SABLON)
        k.kotak(x - 26, 196, x + 26, 202, SABLON)
    teduh_sisi(k)
    return k


def samping(rng):
    k = panel("samping", PAPAN_SISI, rng, 4)
    teduh_sisi(k)
    k.gores([(94, 84), (112, 134), (184, 158), (256, 134), (274, 84)], 16, teduh=0, lancip=(1, 1))
    return k


def atas(rng):
    k = panel("atas", PAPAN_ATAS, rng, 1)
    for x in (264 - 128, 264 + 128):
        k.kotak(x - 6, 0, x + 30, 262, teduh=0)
    for x in (0, 528):
        for y in (0, 368):
            k.kotak(abs(x - 86) if x else 0, abs(y - 86) if y else 0, x or 86, y or 86, teduh=0)
    return k


def besi(nama, kilat=True):
    """Pelat besi: tepi terang di atas kiri, tepi gelap di kanan bawah, satu kilat miring."""
    w, h = PETI[nama][2:]
    k = Kain(w, h, BESI, 90, 150)
    if kilat:
        for a, l in ((0.3, 0.16), (0.56, 0.05)):
            x = w * a
            k.bidang([(x + h * 0.35, 0), (x + h * 0.35 + w * l, 0), (x + w * l - h * 0.1, h), (x - h * 0.1, h)], geser(BESI, 1.28), 255)
    k.kotak(0, 0, w, 5, BESI_TERANG, 255)
    k.kotak(0, 0, 4, h, BESI_TERANG, 255)
    k.kotak(0, h - 5, w, h, BESI_GELAP, 0)
    k.kotak(w - 5, 0, w, h, BESI_GELAP, 0)
    return k


def sudut(nama, terang):
    k = besi(nama)
    for p, q in (((14, 14), (90, 14)), ((14, 14), (14, 90))):
        k.gores([p, q], 3, geser(BESI, 1.5 if terang else 1.35), 255, lancip=(1, 0))
    for p, q in (((90, 14), (90, 90)), ((14, 90), (90, 90))):
        k.gores([p, q], 3, BESI_GELAP, 0, lancip=(0, 1))
    k.lonjong(55, 55, 16, 16, BESI_GELAP, 0)  # bayangan di sekeliling kepala paku
    return k


def tali():
    k = Kain(56, 320, "#c2a878")
    for i in range(-1, 14):
        y = i * 26
        k.bidang([(0, y + 26), (56, y), (56, y + 7), (0, y + 33)], "#7a6240", teduh=0)
        k.bidang([(0, y + 36), (56, y + 10), (56, y + 13), (0, y + 39)], "#e0cc9f")
    return k


def paku():
    k = Kain(32, 32, "#7f8e9d", 180, 150)
    k.lonjong(13, 12, 7, 6, "#cfd9e0", 255)
    return k


def rata(nama, isi):
    return Kain(*PETI[nama][2:], isi, tepi=0)


def kayu(nama, rng, kali=1.0, **opsi):
    w, h = PETI[nama][2:]
    k = Kain(w, h, KAYU)
    papan(k, (0, 0, w, h), rng, geser(KAYU, kali), **opsi)
    return k


def ujung():
    """Penampang kayu: lingkar tahun."""
    k = Kain(64, 64, geser(KAYU, 1.12))
    for r in (54, 40, 26, 12):
        k.lonjong(24, 58, r * 1.1, r, geser(KAYU, 0.78))
        k.lonjong(24, 58, r * 1.1 - 4, r - 4, geser(KAYU, 1.12))
    return k


R = random.Random(11)
simpan("Peti", PETI, {
    "depan": depan(R), "belakang": belakang(R), "atas": atas(R), "samping": samping(R),
    "bibir": kayu("bibir", R, 0.86, urat=2, mata=0, paku=False), "tebal": kayu("tebal", R, 0.8, urat=2, mata=0, paku=False),
    "kaki": kayu("kaki", R, 0.7, urat=3, mata=0, paku=False), "ujung": ujung(),
    "kusen": besi("kusen", False), "engsel": besi("engsel"), "gespel": besi("gespel"),
    "sudut": sudut("sudut", False), "sudut2": sudut("sudut2", True), "tali": tali(), "paku": paku(),
    "gelap": rata("gelap", "#2b1d18"),
})
