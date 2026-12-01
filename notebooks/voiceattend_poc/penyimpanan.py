import json
import math
from pathlib import Path

import torch

DIMENSI_VOICEPRINT = 192


def simpan_pendaftar(folder: Path, nim: str, nama: str, voiceprint: torch.Tensor) -> None:
    folder.mkdir(parents=True, exist_ok=True)
    isi = {"nim": nim, "nama": nama, "voiceprint": voiceprint.tolist()}
    (folder / f"{nim}.json").write_text(json.dumps(isi), encoding="utf-8")


def baca_pendaftar(path: Path) -> tuple[str, str, torch.Tensor]:
    isi = json.loads(path.read_text(encoding="utf-8"))
    nilai = isi["voiceprint"]
    if isi["nim"] != path.stem or len(nilai) != DIMENSI_VOICEPRINT or not all(math.isfinite(angka) for angka in nilai):
        raise ValueError("isi file pendaftar tidak sah")
    return isi["nim"], str(isi["nama"]), torch.tensor(nilai)


def muat_pendaftar(folder: Path) -> list[tuple[str, str, torch.Tensor]]:
    pendaftar = []
    for path in sorted(folder.glob("*.json")):
        try:
            pendaftar.append(baca_pendaftar(path))
        except (OSError, ValueError, KeyError, TypeError) as galat:
            print(f"{path.name} dilewati: {galat}")
    return pendaftar
