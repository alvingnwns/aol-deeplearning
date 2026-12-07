// Realtime lewat Server-Sent Events (docs/api-contract.md#realtime-dengan-server-sent-events-sse).
// Mengikuti contoh di docs/frontend-integration.md: refetch saat "sync", gabungkan sinyal
// beruntun, dan sambung ulang dengan backoff. Untuk stream admin, cek akses dulu sebelum
// membuka ulang; 401 atau "admin.locked" memanggil onLocked().

import { API_BASE } from "./config.js";

/**
 * @param {object} o
 *   admin: boolean — stream admin (/admin/events) atau publik (/events)
 *   refetch(kinds: Set<string>) — kinds berisi "sessions", "students", dan/atau "report"
 *   selectedSessionId() — id sesi yang sedang dibuka (admin, untuk report.changed)
 *   onLocked() — akses admin berakhir
 *   onStatus(online: boolean) — opsional, indikator koneksi
 * @returns {() => void} fungsi untuk menutup stream
 */
export function connectEvents({ admin = false, refetch, selectedSessionId = () => null, onLocked = () => {}, onStatus = () => {} }) {
  const path = admin ? "/admin/events" : "/events";
  let source = null;
  let stopped = false;
  let delay = 1000;
  let reconnectTimer;
  let flushTimer;
  const pending = new Set();
  const abort = new AbortController();

  function schedule(...kinds) {
    kinds.forEach((k) => pending.add(k));
    clearTimeout(flushTimer);
    flushTimer = setTimeout(() => {
      const kindsNow = new Set(pending);
      pending.clear();
      if (!stopped) refetch(kindsNow);
    }, 250);
  }

  function stop() {
    stopped = true;
    abort.abort();
    clearTimeout(reconnectTimer);
    clearTimeout(flushTimer);
    source?.close();
    source = null;
  }

  function locked() {
    stop();
    onLocked();
  }

  function retry() {
    if (stopped || reconnectTimer) return;
    onStatus(false);
    reconnectTimer = setTimeout(async () => {
      try {
        if (admin) {
          const res = await fetch(API_BASE + "/admin/access", { credentials: "include", signal: abort.signal, cache: "no-store" });
          if (res.status === 401) return locked();
          if (!res.ok) return; // coba lagi nanti
        }
        if (!abort.signal.aborted) connect();
      } catch {
        // gangguan jaringan sementara: tetap coba lagi
      } finally {
        reconnectTimer = undefined;
        if (!stopped && (!source || source.readyState === EventSource.CLOSED)) retry();
      }
    }, delay);
    delay = Math.min(delay * 2, 15000);
  }

  function connect() {
    source?.close();
    const stream = new EventSource(API_BASE + path, { withCredentials: admin });
    source = stream;
    stream.addEventListener("open", () => onStatus(true));
    stream.addEventListener("sync", () => {
      delay = 1000;
      onStatus(true);
      schedule(...(admin ? ["sessions", "report"] : ["sessions", "students"]));
    });
    stream.addEventListener("sessions.changed", () => (admin ? schedule("sessions", "report") : schedule("sessions")));
    if (admin) {
      stream.addEventListener("report.changed", (event) => {
        try {
          if (JSON.parse(event.data).session_id === selectedSessionId()) schedule("report");
        } catch {
          schedule("report");
        }
      });
      stream.addEventListener("admin.locked", locked);
    } else {
      stream.addEventListener("students.changed", () => schedule("students"));
    }
    stream.addEventListener("error", () => {
      if (source === stream && stream.readyState === EventSource.CLOSED) retry();
      else onStatus(false);
    });
  }

  connect();
  window.addEventListener("pagehide", stop, { once: true });
  return stop;
}
