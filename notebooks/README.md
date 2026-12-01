---
title: VoiceAttend
sdk: gradio
sdk_version: 6.32.0
python_version: "3.12.12"
app_file: halaman_zerogpu.py
suggested_hardware: zero-a10g
hf_oauth: true
preload_from_hub:
  - speechbrain/spkrec-ecapa-voxceleb
---

# VoiceAttend

Demo absensi dengan suara. Model pretrained [SpeechBrain ECAPA-TDNN](https://huggingface.co/speechbrain/spkrec-ecapa-voxceleb) diunduh otomatis saat pertama kali dijalankan.

## Jalankan

```bash
pip install -r requirements.txt
python halaman.py
```

Tambahkan `GRADIO_SHARE=True` di depan `python halaman.py` untuk mendapat link online sementara.

## Rekaman tim

Taruh rekaman di `rekaman/<Nama>/<NIM>_K01.m4a`, `_K02`, `_K03`. Kalau folder `rekaman/` tidak ada, aplikasi memakai data contoh. Folder ini tidak ikut di-commit.

## Pendaftar dari tab Daftar suara

Isi `PENDAFTARAN_DIR` dengan sebuah folder supaya nama, NIM, dan voiceprint, dan rekaman disimpan dan dimuat lagi saat mulai. Tanpa itu pendaftaran hilang saat aplikasi berhenti. Hapus `<NIM>.json` dan `<NIM>_K0*.wav` di folder itu lalu mulai ulang untuk menghapus seseorang.

## Mendengar rekaman pendaftaran

Pemutar di tab Absen hanya terbuka untuk akun Hugging Face pemilik Space yang sudah login. Isi `PENDENGAR` dengan beberapa akun, dipisah koma, untuk menambah pendengar. Di komputer sendiri pakai `PENDENGAR="*"`; jangan pakai nilai ini di situs publik.

## Sebagai website FastAPI

`backend/app/main.py` menampilkan halaman yang sama di `/`. Jalankan dari akar repo:

```bash
docker build -t voiceattend -f backend/app/Dockerfile .
docker run -p 8000:8000 -v "$PWD/notebooks/rekaman:/data/rekaman:ro" voiceattend
```

Model sudah ada di dalam image. Rekaman tim tidak ikut ke image, jadi pasang lewat `-v`; tanpa itu dipakai data contoh. Mikrofon butuh HTTPS (kecuali di `localhost`).

## Hosting di Hugging Face Spaces

Online di https://huggingface.co/spaces/Aozoraa/voiceattend (ZeroGPU). Rekaman pendaftaran tim ada di bucket privat yang dipasang di `/data/rekaman` (`REKAMAN_DIR`). Buka sambil login ke Hugging Face: pengunjung tanpa login hanya mendapat beberapa kali absen.

```bash
hf upload Aozoraa/voiceattend . . --repo-type space --exclude "rekaman/*" "model_ecapa/*" "contoh_data/hasil/*" "*.ipynb" "*/__pycache__/*"
```

`halaman_zerogpu.py` adalah versi untuk ZeroGPU: embedding dihitung di GPU, pendaftaran tetap di proses utama.

Audio contoh: LibriSpeech dev-clean (Panayotov dkk., 2015), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
