import os
from pathlib import Path

import gradio as gr
import pandas as pd

import voiceattend_poc as va

FOLDER = Path(__file__).resolve().parent
FOLDER_REKAMAN = Path(os.environ.get("REKAMAN_DIR", FOLDER / "rekaman"))
FOLDER_CONTOH = FOLDER / "contoh_data"
BATAS_UNGGAHAN = "20mb"
KALIMAT = {
    "K01": "Nama saya (nama), nomor induk mahasiswa saya (NIM).",
    "K02": "Saya mengikuti mata kuliah Deep Learning dan hadir di kelas hari ini.",
    "K03": "Satu, dua, tiga, empat, lima, enam, tujuh, delapan, sembilan, sepuluh.",
}

sistem = va.SistemAbsensi(va.PengenalSuara(FOLDER / "model_ecapa"))
nama: dict[str, str] = {}


def muat_rekaman_tim() -> None:
    per_nim: dict[str, list[Path]] = {}
    for kalimat in KALIMAT:
        for path in sorted(FOLDER_REKAMAN.rglob(f"*_{kalimat}.*")):
            per_nim.setdefault(path.name.split("_")[0], []).append(path)
    for nim, paths in per_nim.items():
        nama[nim] = paths[0].parent.name.replace(nim, "").strip(" -") or nim
        print(sistem.daftar(nim, paths))


def muat_contoh() -> None:
    _, mahasiswa, manifest = va.baca_data(FOLDER_CONTOH)
    nama.update(zip(mahasiswa.nim, mahasiswa.nama))
    for nim, kelompok in manifest[manifest.jenis == "daftar"].groupby("klaim_nim"):
        print(sistem.daftar(nim, [FOLDER_CONTOH / file for file in kelompok.file]))


def pilihan() -> list[tuple[str, str]]:
    return [(f"{nama[nim]} ({nim})", nim) for nim in sistem.voiceprints]


def absen(nim: str, audio: str | None):
    if not audio:
        return "Rekam suara dulu.", None
    if nim not in sistem.voiceprints:
        return str(va.HasilAbsen(va.TOLAK, "NIM belum mendaftar")), None
    try:
        suara = va.muat_audio(Path(audio))
    except ValueError as galat:
        return str(galat), None
    masalah = va.masalah_kualitas(suara, sistem.pengaturan)
    if masalah:
        return str(va.HasilAbsen(va.ULANGI, masalah)), None
    embedding = sistem.pengenal.embedding(suara)
    hasil = va.putuskan(embedding, nim, sistem.voiceprints, sistem.pengaturan)
    skor = [(nama[kode], kode, round(va.kemiripan(embedding, voiceprint), 3)) for kode, voiceprint in sistem.voiceprints.items()]
    return str(hasil), pd.DataFrame(sorted(skor, key=lambda baris: -baris[2]), columns=["nama", "NIM", "skor"])


def daftar(nim: str, nama_lengkap: str, *rekaman: str | None):
    nim, nama_lengkap = nim.strip(), nama_lengkap.strip()
    if not nim.isdigit() or not nama_lengkap or not all(rekaman):
        return "Isi NIM (angka), nama, dan ketiga rekaman.", gr.skip()
    if nim in sistem.voiceprints:
        return "NIM ini sudah terdaftar.", gr.skip()
    try:
        hasil = sistem.daftar(nim, [Path(path) for path in rekaman])
    except ValueError as galat:
        return str(galat), gr.skip()
    if nim not in sistem.voiceprints:
        return str(hasil), gr.skip()
    nama[nim] = nama_lengkap
    return str(hasil), gr.Dropdown(choices=pilihan(), value=nim)


def segarkan():
    daftar_pilihan = pilihan()
    return gr.Dropdown(choices=daftar_pilihan, value=daftar_pilihan[0][1])


PAKAI_REKAMAN_TIM = any(FOLDER_REKAMAN.rglob("*_K01.*"))
(muat_rekaman_tim if PAKAI_REKAMAN_TIM else muat_contoh)()

with gr.Blocks(title="VoiceAttend", delete_cache=(300, 900)) as demo:
    gr.Markdown("# VoiceAttend\nDemo absensi dengan suara. Model: SpeechBrain ECAPA-TDNN (pretrained).")
    with gr.Tab("Absen"):
        nim_absen = gr.Dropdown(choices=pilihan(), label="Saya adalah")
        gr.Markdown('Ucapkan: **"Saya hadir. Kode saya (6 angka bebas)."**')
        audio_absen = gr.Audio(sources=["microphone", "upload"], type="filepath", label="Rekaman")
        tombol_absen = gr.Button("Absen", variant="primary")
        hasil_absen = gr.Textbox(label="Hasil")
        skor_absen = gr.Dataframe(label="Skor kemiripan (HADIR mulai 0.30, TOLAK di bawah 0.20)", interactive=False)
        if not PAKAI_REKAMAN_TIM:
            uji = FOLDER_CONTOH / "audio" / "uji"
            gr.Examples(
                [["2702000001", str(uji / "2702000001_1.wav")], ["2702000002", str(uji / "2702000001_1.wav")], ["2702000003", str(uji / "tamu_1.wav")]],
                [nim_absen, audio_absen],
                example_labels=["Pemilik asli", "Penyusup: A mengaku B", "Orang tidak terdaftar"],
                cache_examples=False,
            )
    with gr.Tab("Daftar suara"):
        nim_daftar = gr.Textbox(label="NIM")
        nama_daftar = gr.Textbox(label="Nama")
        audio_daftar = []
        for kode, kalimat in KALIMAT.items():
            gr.Markdown(f'{kode}: **"{kalimat}"**')
            audio_daftar.append(gr.Audio(sources=["microphone", "upload"], type="filepath", label=kode))
        tombol_daftar = gr.Button("Daftar", variant="primary")
        hasil_daftar = gr.Textbox(label="Hasil")

    demo.load(segarkan, None, nim_absen)
    tombol_absen.click(absen, [nim_absen, audio_absen], [hasil_absen, skor_absen])
    tombol_daftar.click(daftar, [nim_daftar, nama_daftar, *audio_daftar], [hasil_daftar, nim_absen])

if __name__ == "__main__":
    demo.launch(max_file_size=BATAS_UNGGAHAN, ssr_mode=False)
