# Frontend VoiceAttend

Frontend web untuk backend FastAPI VoiceAttend di repo ini. Dibuat dengan HTML, CSS dan JavaScript biasa (ES module), **tanpa build dan tanpa Node/npm**. Desainnya mengikuti rancangan UI VoiceAttend dan revisi di [`docs/page-flows.md`](../docs/page-flows.md). Semua panggilan API mengikuti [`docs/api-contract.md`](../docs/api-contract.md).

## Menjalankan di satu laptop (Windows CMD)

1. Jalankan backend seperti biasa ([`docs/frontend-handoff.md`](../docs/frontend-handoff.md)), lalu isi satu baris ini di `backend\.env` dan restart backend:

   ```dotenv
   FRONTEND_ORIGINS=http://127.0.0.1:5173
   ```

2. Di terminal kedua, dari root repo:

   ```bat
   .venv\Scripts\python.exe -m http.server 5173 --bind 127.0.0.1 --directory frontend
   ```

3. Buka **http://127.0.0.1:5173** di Chrome atau Edge.

Pakai `127.0.0.1` di kedua sisi, jangan `localhost`. Cookie akses dosen (`SameSite=Strict`) hanya terkirim bila host-nya sama. Mikrofon juga hanya bisa dipakai di `127.0.0.1`/`localhost` atau HTTPS.

Alamat API diatur di [`assets/js/config.js`](assets/js/config.js). Defaultnya host halaman + port 8000 (`http://127.0.0.1:8000/api/v1`). Bila frontend dan API disajikan dari satu origin lewat proxy, set `window.VOICEATTEND_API_BASE = "/api/v1"`.

## Halaman

| File | Halaman desain | Endpoint |
| --- | --- | --- |
| `index.html` | 01 Beranda | `GET /health/live` (indikator saja) |
| `daftar-suara.html` | 02a Daftar suara | `POST /audio/quality` per slot, `POST /enrollments` |
| `absen.html` | 02b Mulai absensi → 03 Rekam suara → 04 Hasil verifikasi | `GET /students`, `GET /sessions?status=active`, `GET /sessions/{id}`, `GET /events`, `POST /audio/quality`, `POST /sessions/{id}/verifications` |
| `akses-dosen.html` | 05 Akses dosen | `GET/POST /admin/access` |
| `panel-dosen.html` | 06 Panel dosen | `GET /sessions`, `GET /admin/sessions/{id}/report(/{student_id})`, `POST .../corrections`, `POST .../close`, `GET .../report.csv`, `GET /admin/events`, `DELETE /admin/access` |
| `sesi-baru.html` | 07 Buat sesi baru | `POST /admin/sessions` |

Langkah 02b–04 sengaja dibuat dalam satu halaman (`absen.html`). Dengan begitu identitas, sesi, rekaman (Blob) dan hasil verifikasi tetap di memori, sesuai anjuran handoff. "Absen peserta berikutnya" mengosongkan semuanya.

## Struktur

```
frontend/
├── index.html, daftar-suara.html, absen.html,
│   akses-dosen.html, panel-dosen.html, sesi-baru.html
└── assets/
    ├── css/style.css          token warna & komponen (biru #2B4EE0, navy #0F1B3D, teal #0E9F8E)
    └── js/
        ├── config.js          API_BASE, teks persetujuan demo-v1, Deep Learning · R.501
        ├── api.js             fetch + envelope {data}/{error}, Idempotency-Key, retry 503/Retry-After
        ├── events.js          SSE publik/admin dengan backoff & refetch saat sync
        ├── recorder.js        MediaRecorder / unggah file, cek kualitas, gelombang suara
        ├── admin.js           cek akses, kunci panel, redirect saat 401
        ├── ui.js              header, ikon, toast, format waktu WIB
        └── pages/*.js         logika tiap halaman
```

## Perilaku penting dari kontrak API

- **Idempotency-Key**: satu UUID per aksi (pendaftaran, verifikasi, buat/tutup sesi, koreksi). Key yang sama dipakai ulang selama datanya sama, misalnya saat timeout atau 503. Klip baru atau isian yang diubah otomatis mendapat key baru.
- **Hasil verifikasi**: `saved` menampilkan *Kehadiran tersimpan*, dan `already_recorded` menampilkan *Kehadiran sudah tercatat*. `ULANGI`, `TOLAK` atau kualitas gagal tidak pernah ditampilkan sebagai hadir. Bila server menjawab 503, UI tidak menganggap hadir dan menawarkan kirim ulang dengan key yang sama.
- **Akses dosen**: kode hanya dikirim lewat POST lalu input dikosongkan. Tidak ada yang disimpan di `localStorage`. Bila menerima 401, `admin.locked`, atau tombol *Kunci panel* ditekan, stream ditutup, data rekap dibuang, lalu pengguna kembali ke halaman akses.
- **Waktu**: semua timestamp ditampilkan dalam WIB (`Asia/Jakarta`). `session_date` ditampilkan apa adanya sebagai tanggal kalender.
- **Realtime**: pemilih mahasiswa/sesi dan rekap dosen diperbarui otomatis lewat SSE tanpa muat ulang.

## Yang perlu diuji bersama backend asli

Frontend ini sudah diuji di Chrome headless terhadap server tiruan yang meniru kontrak API. Uji tersebut mencakup rekam mikrofon, unggah file, NIM duplikat, kualitas gagal, verifikasi tersimpan/sudah tercatat/ditolak, retry 503, kode admin salah, koreksi, ekspor CSV, tutup sesi, buat sesi, SSE, dan kunci panel. Uji dengan backend asli (Supabase + model) belum dilakukan. Hal yang perlu dicek di sana:

- Format rekaman browser (WebM/Opus di Chrome, MP4 di Safari) bisa didekode FFmpeg backend. Bila tidak, gunakan *Unggah audio* dengan file WAV.
- Checklist browser di [`docs/frontend-handoff.md`](../docs/frontend-handoff.md#checklist-integrasi-browser-bersama-frontend).
