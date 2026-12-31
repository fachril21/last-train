"""Letak tiap bagian di tekstur 1024: (x, y, lebar, tinggi) piksel dari kiri atas. Dipakai pembuat bentuk dan pelukis."""
import os

KELUAR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "dev", "seni", "model")

# Papan 800 piksel per meter.
PETI = {
    "depan": (8, 8, 528, 280), "belakang": (8, 304, 528, 280), "atas": (8, 600, 528, 368), "samping": (552, 8, 368, 280),
    "bibir": (8, 984, 528, 32), "kusen": (936, 8, 48, 288), "sudut": (552, 304, 104, 104), "sudut2": (672, 304, 104, 104),
    "engsel": (792, 304, 40, 256), "gespel": (848, 312, 72, 120), "tali": (936, 312, 56, 320), "kaki": (552, 432, 224, 56),
    "paku": (552, 504, 32, 32), "gelap": (600, 504, 32, 32), "tebal": (552, 584, 368, 24), "ujung": (648, 504, 64, 64),
}

PROPERTI = {
    "poster": (8, 8, 300, 450), "menu": (324, 8, 300, 450), "merah": (640, 8, 180, 370), "kuning": (836, 8, 180, 370),
    "merah_balik": (640, 850, 180, 160), "kuning_balik": (836, 850, 180, 160),
    "kayu": (8, 474, 616, 34), "kayu2": (8, 524, 616, 44), "kayu_gelap": (8, 584, 300, 24),
    "logam": (324, 584, 300, 32), "logam_terang": (640, 474, 180, 44), "paku": (836, 474, 44, 44), "tutup": (896, 474, 120, 44),
    "daun": (640, 534, 120, 300), "daun2": (776, 534, 120, 300), "daun_balik": (912, 534, 104, 300),
    "pot": (8, 632, 616, 150), "bibir": (8, 798, 616, 40), "tatakan": (8, 854, 616, 36), "tanah": (8, 906, 104, 104),
    "tangkai": (128, 906, 40, 104), "rantai": (184, 906, 104, 40),
}

# Pecahan tinggi tiap papan peti dari atas. Papan tengah lebar supaya sablon tidak terpotong celah. Celah di antaranya sungguhan.
PAPAN_SISI = ((0.0, 0.225), (0.265, 0.755), (0.795, 1.0))
PAPAN_ATAS = ((0.0, 0.23), (0.255, 0.51), (0.535, 0.74), (0.765, 1.0))
