// Helper akses dosen (cookie va_admin, HttpOnly — tidak pernah dibaca JavaScript).
import { request, ApiError } from "./api.js";

export const ACCESS_PAGE = "akses-dosen.html";

/** Arahkan ke halaman akses dosen dengan alasan (expired / locked). */
export function toAccessPage(reason = "expired") {
  window.location.replace(`${ACCESS_PAGE}?reason=${encodeURIComponent(reason)}`);
}

/** GET /admin/access. true bila sesi panel aktif; 401 → ke halaman akses. */
export async function requireAccess() {
  try {
    await request("/admin/access", { admin: true });
    return true;
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      toAccessPage("expired");
      return false;
    }
    throw err;
  }
}

/**
 * Kunci panel: panggil cleanup lokal dulu (tutup stream, kosongkan data),
 * lalu DELETE /admin/access. Sesi server baru dinyatakan dicabut bila 204 diterima.
 */
export async function lockPanel(cleanup = () => {}) {
  cleanup();
  try {
    await request("/admin/access", { method: "DELETE", admin: true });
    toAccessPage("locked");
  } catch {
    toAccessPage("lock-failed");
  }
}

/** Jalankan fn; 401 ADMIN_ACCESS_REQUIRED otomatis mengarahkan ke halaman akses. */
export async function adminCall(fn, onLocked) {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof ApiError && err.code === "ADMIN_ACCESS_REQUIRED") {
      onLocked?.();
      toAccessPage("expired");
      return new Promise(() => {}); // berhenti di sini
    }
    throw err;
  }
}
