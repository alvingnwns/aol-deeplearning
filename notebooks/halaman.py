import json
import os
from pathlib import Path

import gradio as gr
import pandas as pd
import torch

import voiceattend_poc as va

FOLDER = Path(__file__).resolve().parent
FOLDER_REKAMAN = Path(os.environ.get("REKAMAN_DIR", FOLDER / "rekaman"))
FOLDER_CONTOH = FOLDER / "contoh_data"
FOLDER_PENDAFTARAN = Path(os.environ["PENDAFTARAN_DIR"]) if os.environ.get("PENDAFTARAN_DIR") else None
BATAS_UNGGAHAN = "20mb"
DI_SPACE = bool(os.environ.get("SPACE_ID"))
PENDENGAR = {akun.strip() for akun in os.environ.get("PENDENGAR", os.environ.get("SPACE_AUTHOR_NAME", "")).split(",") if akun.strip()}
SEMUA_PENDENGAR = "*"
PANJANG_NIM = 10
PANJANG_NAMA_MAKSIMAL = 60
PENDAFTAR_MAKSIMAL = 50
TAB_ABSEN = "absen"
SEDANG_MEREKAM = "⏳ Merekam. Setelah berhenti, tunggu unggahan selesai."
KALIMAT = {
    "K01": "Nama saya (nama), nomor induk mahasiswa saya (NIM).",
    "K02": "Saya mengikuti mata kuliah Deep Learning dan hadir di kelas hari ini.",
    "K03": "Satu, dua, tiga, empat, lima, enam, tujuh, delapan, sembilan, sepuluh.",
}

sistem = va.SistemAbsensi(va.PengenalSuara(FOLDER / "model_ecapa"))
nama: dict[str, str] = {}
rekaman_asli: dict[str, dict[str, Path]] = {}


def muat_rekaman_tim() -> None:
    per_nim: dict[str, list[Path]] = {}
    for kalimat in KALIMAT:
        for path in sorted(FOLDER_REKAMAN.rglob(f"*_{kalimat}.*")):
            per_nim.setdefault(path.name.split("_")[0], []).append(path)
    for nim, paths in per_nim.items():
        nama[nim] = paths[0].parent.name.replace(nim, "").strip(" -") or nim
        rekaman_asli[nim] = {path.stem.split("_")[1]: path for path in paths}
        print(sistem.daftar(nim, paths))


def muat_contoh() -> None:
    _, mahasiswa, manifest = va.baca_data(FOLDER_CONTOH)
    nama.update(zip(mahasiswa.nim, mahasiswa.nama))
    for nim, kelompok in manifest[manifest.jenis == "daftar"].groupby("klaim_nim"):
        rekaman_asli[nim] = {Path(file).stem: FOLDER_CONTOH / file for file in kelompok.file}
        print(sistem.daftar(nim, list(rekaman_asli[nim].values())))


def muat_pendaftar_tersimpan() -> None:
    if FOLDER_PENDAFTARAN is None:
        return
    for nim, nama_lengkap, voiceprint in va.muat_pendaftar(FOLDER_PENDAFTARAN):
        if nim not in sistem.voiceprints:
            nama[nim], sistem.voiceprints[nim] = nama_lengkap, voiceprint
            rekaman_asli[nim] = {kode: path for kode in KALIMAT if (path := FOLDER_PENDAFTARAN / f"{nim}_{kode}.wav").is_file()}
            print(f"{nim}: dimuat dari penyimpanan")


def pilihan() -> list[tuple[str, str]]:
    return [(f"{nama[nim]} ({nim})", nim) for nim in sistem.voiceprints]


def periksa_audio(audio: str | None) -> tuple[torch.Tensor | None, list[va.Pemeriksaan]]:
    if not audio:
        return None, [va.Pemeriksaan("Rekaman", False, "belum ada atau belum selesai diunggah")]
    try:
        suara = va.muat_audio(Path(audio))
    except ValueError as galat:
        return None, [va.Pemeriksaan("Rekaman", False, str(galat))]
    return suara, va.periksa_rekaman(suara, sistem.pengaturan)


def periksa_identitas(nim: str | None) -> va.Pemeriksaan:
    if not nim:
        return va.Pemeriksaan("Identitas", False, "pilih nama kamu dulu")
    if nim not in sistem.voiceprints:
        return va.Pemeriksaan("Identitas", False, "NIM belum terdaftar, buka tab Daftar suara")
    return va.Pemeriksaan("Identitas", True, "NIM terdaftar")


def semua_lulus(daftar_periksa: list[va.Pemeriksaan]) -> bool:
    return all(periksa.lulus for periksa in daftar_periksa)


def tulis_pemeriksaan(daftar_periksa: list[va.Pemeriksaan]) -> str:
    return "\n".join(f"- {'✅' if periksa.lulus else '❌'} **{periksa.nama}**: {periksa.keterangan}" for periksa in daftar_periksa)


def cek_absen(nim: str | None, audio: str | None):
    daftar_periksa = [periksa_identitas(nim), *periksa_audio(audio)[1]]
    return tulis_pemeriksaan(daftar_periksa), gr.Button(interactive=semua_lulus(daftar_periksa))


def absen(nim: str | None, audio: str | None):
    suara, periksa_suara = periksa_audio(audio)
    daftar_periksa = [periksa_identitas(nim), *periksa_suara]
    if not semua_lulus(daftar_periksa):
        masalah = "; ".join(f"{periksa.nama}: {periksa.keterangan}" for periksa in daftar_periksa if not periksa.lulus)
        return str(va.HasilAbsen(va.ULANGI, masalah)), None
    embedding = sistem.pengenal.embedding(suara)
    hasil = va.putuskan(embedding, nim, sistem.voiceprints, sistem.pengaturan)
    skor = [(nama[kode], kode, round(va.kemiripan(embedding, voiceprint), 3)) for kode, voiceprint in sistem.voiceprints.items()]
    return str(hasil), pd.DataFrame(sorted(skor, key=lambda baris: -baris[2]), columns=["nama", "NIM", "skor"])


def cek_daftar(*rekaman: str | None):
    semua = [periksa_audio(audio)[1] for audio in rekaman]
    return [*map(tulis_pemeriksaan, semua), gr.Button(interactive=all(map(semua_lulus, semua)))]


def masalah_pendaftaran(nim: str, nama_lengkap: str, rekaman: tuple[str | None, ...]) -> str | None:
    if not (nim.isascii() and nim.isdigit() and len(nim) == PANJANG_NIM):
        return f"NIM harus {PANJANG_NIM} angka."
    if not nama_lengkap or len(nama_lengkap) > PANJANG_NAMA_MAKSIMAL:
        return f"Isi nama, maksimal {PANJANG_NAMA_MAKSIMAL} huruf."
    if nim in sistem.voiceprints:
        return "NIM ini sudah terdaftar. Pilih nama kamu di tab Absen."
    if len(sistem.voiceprints) >= PENDAFTAR_MAKSIMAL:
        return "Pendaftaran demo sudah penuh."
    for kode, audio in zip(KALIMAT, rekaman):
        for periksa in periksa_audio(audio)[1]:
            if not periksa.lulus:
                return f"{kode}, {periksa.nama}: {periksa.keterangan}"
    return None


def daftar(nim: str, nama_lengkap: str, *rekaman: str | None):
    nim, nama_lengkap = nim.strip(), " ".join(nama_lengkap.split())
    masalah = masalah_pendaftaran(nim, nama_lengkap, rekaman)
    if masalah:
        gr.Warning(masalah)
        return f"GAGAL: {masalah}", gr.skip(), gr.skip()
    nama[nim] = nama_lengkap
    hasil = sistem.daftar(nim, [Path(path) for path in rekaman])
    if nim not in sistem.voiceprints:
        gr.Warning(str(hasil))
        return f"GAGAL: {hasil}", gr.skip(), gr.skip()
    if FOLDER_PENDAFTARAN is not None:
        try:
            rekaman_asli[nim] = {kode: va.simpan_rekaman_pendaftar(FOLDER_PENDAFTARAN, nim, kode, va.muat_audio(Path(path))) for kode, path in zip(KALIMAT, rekaman)}
            va.simpan_pendaftar(FOLDER_PENDAFTARAN, nim, nama_lengkap, sistem.voiceprints[nim])
        except OSError as galat:
            print(f"{nim}: gagal disimpan: {galat}")
            gr.Warning("Terdaftar, tetapi gagal disimpan. Pendaftaran hilang saat situs dimulai ulang.")
    gr.Info(f"{nama_lengkap} terdaftar. Silakan absen.")
    return str(hasil), gr.Dropdown(choices=pilihan(), value=nim), gr.Tabs(selected=TAB_ABSEN)


def segarkan(nim: str | None):
    return gr.Dropdown(choices=pilihan(), value=nim if nim in sistem.voiceprints else None)


def boleh_dengar(profil: gr.OAuthProfile | None) -> bool:
    if SEMUA_PENDENGAR in PENDENGAR:
        return True
    return DI_SPACE and profil is not None and profil.username in PENDENGAR


def dengar(nim: str | None, profil: gr.OAuthProfile | None):
    kosong = [gr.Audio(value=None, visible=False) for _ in KALIMAT]
    if not boleh_dengar(profil):
        return "Rekaman pendaftaran hanya bisa didengar pemilik situs setelah login.", *kosong
    if nim not in sistem.voiceprints:
        return "Pilih nama di atas untuk mendengar rekaman pendaftarannya.", *kosong
    ada = rekaman_asli.get(nim, {})
    if not ada:
        return f"Rekaman {nama[nim]} tidak disimpan.", *kosong
    try:
        suara = {kode: va.ke_pcm16(va.muat_audio(path)).numpy() for kode, path in ada.items()}
    except ValueError as galat:
        return str(galat), *kosong
    pemutar = [gr.Audio(value=(va.SAMPLE_RATE, suara[kode]), visible=True) if kode in suara else gr.Audio(value=None, visible=False) for kode in KALIMAT]
    return f"Rekaman pendaftaran **{nama[nim]}**. Bandingkan dengan rekaman kamu di atas.", *pemutar


PAKAI_REKAMAN_TIM = any(FOLDER_REKAMAN.rglob("*_K01.*"))
(muat_rekaman_tim if PAKAI_REKAMAN_TIM else muat_contoh)()
muat_pendaftar_tersimpan()

PENYIMPANAN = "Nama, NIM, ciri suara, dan rekaman disimpan." if FOLDER_PENDAFTARAN else "Pendaftaran hilang saat situs dimulai ulang."
BELUM_ADA = tulis_pemeriksaan(periksa_audio(None)[1])

with gr.Blocks(title="VoiceAttend", delete_cache=(300, 900)) as demo:
    gr.Markdown("# VoiceAttend\nDemo absensi dengan suara. Model: SpeechBrain ECAPA-TDNN (pretrained).")
    with gr.Tabs() as semua_tab:
        with gr.Tab("Absen", id=TAB_ABSEN) as tab_absen:
            nim_absen = gr.Dropdown(choices=pilihan(), value=None, label="Saya adalah")
            gr.Markdown('Ucapkan: **"Saya hadir. Kode saya (6 angka bebas)."**')
            audio_absen = gr.Audio(sources=["microphone", "upload"], type="filepath", label="Rekaman")
            gr.Markdown("**Pemeriksaan sebelum absen**")
            periksa_absen = gr.Markdown(tulis_pemeriksaan([periksa_identitas(None), *periksa_audio(None)[1]]))
            tombol_absen = gr.Button("Absen", variant="primary", interactive=False)
            hasil_absen = gr.Textbox(label="Hasil")
            skor_absen = gr.Dataframe(label="Skor kemiripan (HADIR mulai 0.30, TOLAK di bawah 0.20)", interactive=False)
            with gr.Accordion("Dengarkan rekaman pendaftaran"):
                if DI_SPACE:
                    gr.LoginButton("Login pemilik dengan Hugging Face")
                keterangan_dengar = gr.Markdown()
                pemutar = [gr.Audio(label=f"{kode}: {kalimat}", interactive=False, visible=False, buttons=[]) for kode, kalimat in KALIMAT.items()]
            if not PAKAI_REKAMAN_TIM:
                uji = FOLDER_CONTOH / "audio" / "uji"
                gr.Examples(
                    [["2702000001", str(uji / "2702000001_1.wav")], ["2702000002", str(uji / "2702000001_1.wav")], ["2702000003", str(uji / "tamu_1.wav")]],
                    [nim_absen, audio_absen],
                    example_labels=["Pemilik asli", "Penyusup: A mengaku B", "Orang tidak terdaftar"],
                    cache_examples=False,
                )
        with gr.Tab("Daftar suara"):
            gr.Markdown(f"{PENYIMPANAN} Nama dan NIM terlihat oleh semua pengunjung. Rekaman hanya bisa didengar pemilik situs.")
            nim_daftar = gr.Textbox(label="NIM")
            nama_daftar = gr.Textbox(label="Nama")
            audio_daftar, periksa_daftar = [], []
            for kode, kalimat in KALIMAT.items():
                gr.Markdown(f'{kode}: **"{kalimat}"**')
                audio_daftar.append(gr.Audio(sources=["microphone", "upload"], type="filepath", label=kode))
                periksa_daftar.append(gr.Markdown(BELUM_ADA))
            tombol_daftar = gr.Button("Daftar", variant="primary", interactive=False)
            hasil_daftar = gr.Textbox(label="Hasil")

    demo.load(segarkan, nim_absen, nim_absen)
    tab_absen.select(segarkan, nim_absen, nim_absen, show_progress="hidden")
    gr.on([nim_absen.change, audio_absen.change], cek_absen, [nim_absen, audio_absen], [periksa_absen, tombol_absen], trigger_mode="always_last", show_progress="hidden")
    gr.on([audio.change for audio in audio_daftar], cek_daftar, audio_daftar, [*periksa_daftar, tombol_daftar], trigger_mode="always_last", show_progress="hidden")
    for audio, periksa in zip([audio_absen, *audio_daftar], [periksa_absen, *periksa_daftar]):
        audio.start_recording(None, None, periksa, js=f"() => {json.dumps(SEDANG_MEREKAM)}")
    gr.on([demo.load, nim_absen.change], dengar, nim_absen, [keterangan_dengar, *pemutar], trigger_mode="always_last", show_progress="hidden", api_visibility="private")
    tombol_absen.click(absen, [nim_absen, audio_absen], [hasil_absen, skor_absen])
    tombol_daftar.click(daftar, [nim_daftar, nama_daftar, *audio_daftar], [hasil_daftar, nim_absen, semua_tab])

if __name__ == "__main__":
    demo.launch(max_file_size=BATAS_UNGGAHAN, ssr_mode=False, run_history=False)
