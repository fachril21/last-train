"""Mesin Kokoro-82M (hexgrad, Apache 2.0). Dijalankan dengan Python yang punya paket `kokoro`.

--model menunjuk folder berisi kokoro-v1_0.pth, config.json, dan voices/<suara>.pt.

Fonem dibuat dari kana dengan tabel di bawah, bukan JAG2P(version='pyopenjtalk'): simbol 'g', 'ᶄ', 'ᶃ', 'ᶉ' keluarannya
tidak ada di kosakata model v1.0 dan dibuang diam-diam (とうきょう jadi "to-o"), dan は di tengah nama sering dibaca わ.
Tabelnya mengikuti simbol misaki/cutlet.py (MIT) yang memang dikenal model.

Tiap klip dibaca sendirian: dibaca di dalam kalimat lalu dipotong, pengenal suara Windows justru lebih sering salah dengar (258 lawan 294 dari 308 nama).
"""
import argparse
import re
import sys
import types
from collections.abc import Iterator

import numpy as np

RATE, SPEED = 24000, 0.95
VOWELS = "aiɯeo"
ROWS = {
    "": "アイウエオ", "k": "カ_クケコ", "ɡ": "ガ_グゲゴ", "s": "サ__セソ", "ʣ": "ザ__ゼゾ", "t": "タ__テト", "d": "ダ__デド", "n": "ナ_ヌネノ",
    "h": "ハ__ヘホ", "b": "バ_ブベボ", "p": "パ_プペポ", "m": "マ_ムメモ", "j": "ヤ_ユ_ヨ", "ɾ": "ラ_ルレロ",
}
SOFT = {"キ": "kʲ", "ギ": "ɡʲ", "シ": "ɕ", "ジ": "ʥ", "チ": "ʨ", "ニ": "ɲ", "ヒ": "ç", "ビ": "bʲ", "ピ": "pʲ", "ミ": "mʲ", "リ": "ɾʲ"}
KANA = {k: c + v for c, row in ROWS.items() for k, v in zip(row, VOWELS) if k != "_"}
KANA |= {k: c + "i" for k, c in SOFT.items()} | {k + y: c + v for k, c in SOFT.items() for y, v in zip("ャュョ", "aɨo")}
KANA |= {"ス": "sɨ", "ズ": "zɨ", "ヅ": "zɨ", "ツ": "ʦɨ", "フ": "ɸɯ", "ワ": "βa", "ウェ": "βe", "ッ": "ʔ", "ー": "ː", "ン": "ɴ", "、": ", ", "。": ". ", " ": " "}
NASALS = ((r"ɴ(?=[mpb])", "m"), (r"ɴ(?=[kɡ])", "ŋ"), (r"ɴ(?=[ɲʨʥ])", "ɲ"), (r"ɴ(?=[ntdɾz])", "n"))


def phonemes(kana: str) -> str:
    kana = kana.replace("ためいけ", "ため いけ")  # batas kata: e-i, bukan e panjang
    text = "".join(chr(ord(c) + 0x60) if "ぁ" <= c <= "ゖ" else c for c in kana)
    out = "".join(KANA[k] for k in re.findall(r"[ァ-ヴ][ャュョェ]|.", text))
    out = re.sub(r"oɯ|oo|ɯɯ|ɨɯ|ei", lambda m: m[0][0] + "ː", out)  # おう, おお, くう, ちゅう, えい dibaca panjang
    for pattern, nasal in NASALS:
        out = re.sub(pattern, nasal, out)
    return out.strip()


def kokoro(clips: dict[str, str], voice: str, args: argparse.Namespace) -> Iterator[tuple[str, np.ndarray, int]]:
    import torch

    sys.modules["kokoro.pipeline"] = types.SimpleNamespace(KPipeline=None)  # bagian bahasa Inggris tidak dipakai dan butuh paket lain
    from kokoro.model import KModel

    model = KModel(repo_id="hexgrad/Kokoro-82M", config=str(args.model / "config.json"), model=str(args.model / "kokoro-v1_0.pth")).eval()
    model = model.to("cuda" if torch.cuda.is_available() else "cpu")
    style = torch.load(args.model / "voices" / f"{voice}.pt", weights_only=True)
    for name, kana in clips.items():
        text = phonemes(kana)
        if unknown := set(text) - model.vocab.keys():
            sys.exit(f"fonem tidak dikenal model di {name}: {unknown}")
        with torch.no_grad():
            yield name, model(text, style[len(text) - 1], SPEED).numpy(), RATE
