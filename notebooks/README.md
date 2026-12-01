---
title: VoiceAttend
sdk: gradio
sdk_version: 6.32.0
python_version: "3.12"
app_file: app.py
---

# VoiceAttend

Demo absensi dengan suara. Model pretrained [SpeechBrain ECAPA-TDNN](https://huggingface.co/speechbrain/spkrec-ecapa-voxceleb) diunduh otomatis saat pertama kali dijalankan.

## Jalankan

```bash
pip install -r requirements.txt
python app.py
```

Tambahkan `GRADIO_SHARE=True` di depan `python app.py` untuk mendapat link online sementara.

## Rekaman tim

Taruh rekaman di `rekaman/<Nama>/<NIM>_K01.m4a`, `_K02`, `_K03`. Kalau folder `rekaman/` tidak ada, aplikasi memakai data contoh. Folder ini tidak ikut di-commit.

## Hosting di Hugging Face Spaces

```bash
hf upload <akun>/voiceattend . . --repo-type space --exclude "rekaman/*" --exclude "model_ecapa/*"
```

Audio contoh: LibriSpeech dev-clean (Panayotov dkk., 2015), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
