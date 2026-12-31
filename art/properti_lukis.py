"""Tekstur T_Properti untuk bangku, papan lipat, dan pot. Poster 月光珈琲 karangan sendiri."""
import math
import random

from properti_atlas import PROPERTI
from properti_kuas import Kain, geser, huruf, papan, simpan

KAYU, LOGAM = "#5f4636", "#59636f"
MALAM, BULAN, GADING, TINTA = "#1f2f4a", "#e2b85a", "#ece3d0", "#20242e"
SANS, SERIF = "NotoSansJP-VF.ttf", "NotoSerifJP-VF.ttf"


def cangkir(k, x, y, s, isi, gelap):
    """Cangkir dan tatakannya, dari bidang datar."""
    k.lonjong(x + 58 * s, y + 6 * s, 24 * s, 21 * s, isi)
    k.lonjong(x + 58 * s, y + 6 * s, 13 * s, 11 * s, gelap)
    badan = [(x + 58 * s * math.cos(a), y - 18 * s + 66 * s * math.sin(a) ** 0.8) for a in (i * math.pi / 24 for i in range(25))]
    k.bidang(badan, isi)
    k.bidang([(x + 12 * s, y - 18 * s), (x + 58 * s, y - 18 * s)] + badan[1:11] + [(x + 6 * s, y + 46 * s)], geser(isi, 0.82))
    k.lonjong(x, y - 18 * s, 58 * s, 12 * s, geser(isi, 1.08))
    k.lonjong(x, y - 17 * s, 49 * s, 8.5 * s, "#4a2c22")
    k.lonjong(x, y + 54 * s, 88 * s, 11 * s, geser(isi, 0.72))
    k.lonjong(x, y + 50 * s, 88 * s, 11 * s, isi)


def poster():
    w, h = PROPERTI["poster"][2:]
    k = Kain(w, h, MALAM, tepi=30)
    k.bidang([(0, 300), (w, 214), (w, h), (0, h)], "#2c4666")
    k.lonjong(150, 176, 118, 118, BULAN)
    k.lonjong(196, 146, 100, 100, MALAM)
    for x, y, r in ((214, 70, 5), (250, 128, 3.5), (204, 112, 3.5), (236, 196, 4), (40, 52, 3.5)):
        k.bidang([(x, y - 2.4 * r), (x + 0.6 * r, y - 0.6 * r), (x + 2.4 * r, y), (x + 0.6 * r, y + 0.6 * r), (x, y + 2.4 * r),
                  (x - 0.6 * r, y + 0.6 * r), (x - 2.4 * r, y), (x - 0.6 * r, y - 0.6 * r)], GADING)
    for dx, t in ((-20, 0), (14, 16)):
        k.gores([(166 + dx, 216 - t), (152 + dx, 190 - t), (174 + dx, 164 - t), (160 + dx, 136 - t)], 9, GADING)
    cangkir(k, 160, 250, 0.92, GADING, MALAM)
    k.kotak(0, 322, w, h, GADING)
    k.kotak(0, 322, w, 328, BULAN)
    k.tulis(w / 2, 372, "月光珈琲", huruf(SERIF, 66, 900), TINTA)
    k.tulis(w / 2, 426, "よる 9 時まで", huruf(SANS, 24, 800), "#8c3a2e")
    bingkai(k)
    return k


def menu():
    w, h = PROPERTI["menu"][2:]
    k = Kain(w, h, "#33463f", tepi=30)
    k.tulis(w / 2, 52, "本日の珈琲", huruf(SERIF, 46, 900), GADING)
    k.gores([(30, 88), (270, 88)], 4, BULAN, lancip=(0, 0))
    for i, (nama, harga) in enumerate((("満月ブレンド", "480"), ("三日月ラテ", "520"), ("星くずトースト", "390"))):
        y = 124 + i * 48
        k.tulis(24, y, nama, huruf(SANS, 27, 800), GADING, "lm")
        k.tulis(278, y, harga, huruf(SANS, 27, 800), BULAN, "rm")
    k.lonjong(150, 372, 138, 92, "#43594f")
    for dx in (-18, 16):
        k.gores([(146 + dx, 316), (134 + dx, 298), (152 + dx, 280), (142 + dx, 262)], 7, GADING)
    cangkir(k, 144, 364, 0.95, BULAN, "#43594f")
    bingkai(k)
    return k


def bingkai(k):
    """Bayangan kusen di atas dan kiri gambar, supaya poster terasa masuk ke dalam."""
    k.bidang([(0, 0), (k.w, 0), (k.w, 15), (15, 15), (15, k.h), (0, k.h)], teduh=0)


def kursi(isi):
    """Plastik cetak: bibir terang, lekuk dudukan teduh, dan satu kilau tegas. v=0 ada di bibir depan."""
    k = Kain(180, 370, isi, 60, 130)
    terang, gelap = geser(isi, 1.28), geser(isi, 0.7)
    k.bidang([(12, 172), (168, 172), (160, 204), (134, 220), (46, 220), (20, 204)], teduh=0)
    k.gores([(30, 222), (150, 222)], 3, terang)
    for x in (62, 90, 118):
        k.gores([(x, 44), (x, 160)], 4.5, gelap)
        k.gores([(x + 4.5, 48), (x + 4.5, 156)], 2, terang)
    for a, b in ((0, 8), (172, 180)):
        k.kotak(a, 0, b, 370, terang, 160)
    for a, b in ((12, 15), (165, 168)):
        k.kotak(a, 26, b, 344, gelap)
    k.kotak(0, 0, 180, 9, terang)
    k.kotak(0, 361, 180, 370, terang)
    k.gores([(34, 240), (30, 300), (38, 338)], 8, geser(isi, 1.5), 255)
    k.kotak(54, 262, 126, 270, gelap)
    k.kotak(54, 300, 126, 304, terang)
    return k


def balik_kursi(isi):
    """Punggung kursi: warna lebih tua, bibir terang, dan rusuk penguat. Gambarnya separuh tinggi muka depan."""
    k = Kain(180, 160, geser(isi, 0.86), 30, 90)
    for x in (34, 142):
        k.gores([(x, 76), (x, 152)], 7, geser(isi, 1.12), lancip=(0, 1))
        k.gores([(x + 6, 78), (x + 6, 152)], 4, geser(isi, 0.55), lancip=(0, 1))
    k.kotak(64, 62, 124, 110, teduh=0)
    k.gores([(20, 142), (160, 142)], 3, geser(isi, 0.6), lancip=(0.5, 0.5))
    for kotak in ((0, 0, 8, 160), (172, 0, 180, 160), (0, 156, 180, 160)):
        k.kotak(*kotak, geser(isi, 1.28))
    return k


def balik_daun():
    """Sisi bawah daun: hijau pucat, tulang menonjol, dan urat samping."""
    k = Kain(104, 300, "#64804f", 0, 120)
    for i in range(9):
        y = 292 - i * 32
        for s in (-1, 1):
            k.gores([(52, y), (52 + s * 26, y - 20), (52 + s * 49, y - 50)], 3, "#4a6540", lancip=(1, 0))
    k.gores([(52, 300), (52, 0)], 8, "#93ab70", lancip=(1, 0.3))
    k.gores([(57, 300), (57, 20)], 2.5, "#4a6540", lancip=(1, 0))
    return k


def logam(nama, isi):
    w, h = PROPERTI[nama][2:]
    k = Kain(w, h, isi, 90, 140)
    k.kotak(0, 0, w, h * 0.14, geser(isi, 1.5), 255)
    k.kotak(0, h * 0.3, w, h * 0.38, geser(isi, 1.22), 255)
    k.kotak(0, h * 0.8, w, h, geser(isi, 0.6), 0)
    return k


def daun(isi, rng):
    """Dua belahan beda terang, tulang tengah terang, urat samping tegas, pangkal teduh. Pangkal daun di bawah."""
    w, h = 120, 300
    k = Kain(w, h, isi, 50, 160)
    k.kotak(0, 0, w / 2, h, geser(isi, 0.84))
    for i in range(9):
        y = 292 - i * 32
        for s in (-1, 1):
            ujung = [(60, y), (60 + s * 30, y - 20), (60 + s * 57, y - 48 - rng.uniform(0, 6))]
            k.gores(ujung, 3.4, geser(isi, 0.6 if s < 0 else 0.68), lancip=(1, 0))
            if i % 2:
                k.gores([(p, q + 5) for p, q in ujung], 2.2, geser(isi, 1.35), lancip=(0.5, 0))
    k.gores([(60, h), (60, 0)], 7, "#a9bd76", 120, lancip=(1, 0.3))
    k.bidang([(0, h), (0, h - 34), (60, h - 58), (w, h - 34), (w, h)], teduh=0)
    k.kotak(0, 0, 4, h, geser(isi, 1.4))
    k.kotak(w - 4, 0, w, h, geser(isi, 1.5))
    return k


def pot():
    """v=0 tepat di bawah bibir pot."""
    k = Kain(616, 150, "#8a5443", 20, 120)
    k.kotak(0, 0, 616, 22, teduh=0)
    k.kotak(0, 62, 616, 68, "#b98a70")
    k.kotak(0, 68, 616, 74, "#663b30")
    for i in range(14):
        x = i * 44 + 22
        k.bidang([(x - 15, 82), (x + 15, 82), (x, 104)], "#b98a70")
    k.kotak(0, 142, 616, 150, "#663b30")
    return k


def cincin_tanah(nama, isi):
    w, h = PROPERTI[nama][2:]
    k = Kain(w, h, isi, 20, 120)
    k.kotak(0, 0, w, 6, geser(isi, 1.32))
    k.kotak(0, h - 6, w, h, geser(isi, 0.7))
    return k


def tanah(rng):
    k = Kain(104, 104, "#4a372e", tepi=0)
    for _ in range(9):
        k.lonjong(rng.uniform(12, 92), rng.uniform(12, 92), rng.uniform(5, 9), rng.uniform(3, 6), "#6a5042")
    return k


def kayu(nama, rng, kali, urat):
    w, h = PROPERTI[nama][2:]
    k = Kain(w, h, KAYU)
    papan(k, (0, 0, w, h), rng, geser(KAYU, kali), urat, 0, False)
    return k


def paku():
    k = Kain(44, 44, "#98a3ad", 180, 150)
    k.lonjong(18, 17, 9, 8, "#dfe5e8", 255)
    return k


def tangkai():
    k = Kain(40, 104, "#66823f", 0, 120)
    k.kotak(0, 0, 14, 104, "#4c6632")
    return k


R = random.Random(3)
MERAH, KUNING = "#783739", "#967640"
simpan("Properti", PROPERTI, {
    "poster": poster(), "menu": menu(), "merah": kursi(MERAH), "kuning": kursi(KUNING),
    "merah_balik": balik_kursi(MERAH), "kuning_balik": balik_kursi(KUNING),
    "kayu": kayu("kayu", R, 1, 3), "kayu2": kayu("kayu2", R, 1.1, 4), "kayu_gelap": Kain(300, 24, geser(KAYU, 0.6), tepi=0),
    "logam": logam("logam", LOGAM), "logam_terang": logam("logam_terang", "#8d99a4"), "tutup": logam("tutup", "#3a4250"),
    "rantai": logam("rantai", "#a39468"), "paku": paku(),
    "daun": daun("#3f7350", R), "daun2": daun("#5b8a4c", R), "daun_balik": balik_daun(),
    "pot": pot(), "bibir": cincin_tanah("bibir", "#955c49"), "tatakan": cincin_tanah("tatakan", "#7e4a3b"), "tanah": tanah(R), "tangkai": tangkai(),
})
