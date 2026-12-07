// Konfigurasi frontend VoiceAttend.
//
// API_BASE menunjuk ke backend FastAPI (prefix /api/v1).
// - Default: host yang sama dengan halaman ini, port 8000. Jadi kalau frontend dibuka di
//   http://127.0.0.1:5173, API-nya http://127.0.0.1:8000/api/v1 (sesuai docs/frontend-handoff.md).
//   Host disamakan supaya cookie admin (SameSite=Strict) tetap terkirim: jangan campur
//   "localhost" dan "127.0.0.1".
// - Kalau frontend disajikan dari origin yang sama dengan API (lewat proxy), isi
//   window.VOICEATTEND_API_BASE = "/api/v1" sebelum memuat skrip halaman, atau ubah nilai di bawah.

function defaultApiBase() {
  const { protocol, hostname, port } = window.location;
  if (protocol === "file:") return "http://127.0.0.1:8000/api/v1";
  if (port === "8000") return "/api/v1";
  return `${protocol}//${hostname}:8000/api/v1`;
}

export const API_BASE = (window.VOICEATTEND_API_BASE || defaultApiBase()).replace(/\/$/, "");

// Informasi tetap (docs/page-flows.md: "Revisi UI dari PNG").
export const COURSE = "Deep Learning";
export const ROOM = "R.501";

// Persetujuan berversi. Harus sama dengan kontrak backend (docs/api-contract.md, POST /enrollments).
export const CONSENT_VERSION = "demo-v1";
export const CONSENT_TEXT =
  "Saya setuju profil suara saya digunakan untuk verifikasi kehadiran pada demo VoiceAttend. " +
  "Saya setuju tiga rekaman suara saya disimpan di penyimpanan privat selama proyek demo untuk eksperimen model.";

// Batas audio dari kontrak API.
export const MAX_CLIP_BYTES = 20_000_000;
export const MIN_CLIP_MS = 2_000;
export const MAX_CLIP_MS = 30_000;
