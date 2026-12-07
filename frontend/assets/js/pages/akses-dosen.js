// 05 · Akses dosen — GET /admin/access (sudah login?) lalu POST /admin/access {"code"}.
// Kode hanya ada di input selama permintaan, lalu dikosongkan. Tidak disimpan di mana pun.
import { request, errorMessage } from "../api.js";
import { renderHeader, hydrateIcons, icon, $, setAlert, setBusy } from "../ui.js";

renderHeader({ active: "dosen" });
hydrateIcons();

const form = $("#access-form");
const code = $("#code");
const toggle = $("#toggle-code");
const btn = $("#open-panel");
const alertBox = $("#access-alert");

const reason = new URLSearchParams(location.search).get("reason");
if (reason === "expired") setAlert(alertBox, "Akses dosen berakhir. Masukkan kode admin kembali.", "warn");
if (reason === "locked") setAlert(alertBox, "Panel dosen sudah dikunci.", "ok");
if (reason === "lock-failed") setAlert(alertBox, "Panel ditutup di perangkat ini, tetapi server belum mengonfirmasi penguncian. Buka panel lalu kunci lagi bila perlu.", "warn");

function renderToggle() {
  const shown = code.type === "text";
  toggle.innerHTML = icon(shown ? "eyeOff" : "eye", 20);
  toggle.setAttribute("aria-label", shown ? "Sembunyikan kode" : "Tampilkan kode");
  toggle.setAttribute("aria-pressed", String(shown));
}
toggle.addEventListener("click", () => {
  code.type = code.type === "password" ? "text" : "password";
  renderToggle();
  code.focus();
});
renderToggle();

// Sudah punya sesi aktif? langsung ke panel.
request("/admin/access", { admin: true })
  .then(() => location.replace("panel-dosen.html"))
  .catch(() => {});

function fieldError(msg) {
  const el = $("#code-error");
  el.textContent = msg || "";
  el.hidden = !msg;
  code.setAttribute("aria-invalid", msg ? "true" : "false");
}
code.addEventListener("input", () => fieldError(""));

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const value = code.value; // dibandingkan persis oleh server, tanpa trim
  if (!value.trim()) return fieldError("Kode admin wajib diisi.");
  setAlert(alertBox, "");
  setBusy(btn, true, "Memeriksa kode…");
  try {
    await request("/admin/access", { method: "POST", json: { code: value }, admin: true });
    code.value = "";
    location.replace("panel-dosen.html");
  } catch (err) {
    code.value = "";
    if (err.code === "INVALID_ADMIN_CODE") {
      fieldError("Kode admin salah. Coba lagi.");
      code.focus();
    } else {
      setAlert(alertBox, errorMessage(err), err.code === "TOO_MANY_ATTEMPTS" ? "warn" : "error");
    }
  } finally {
    setBusy(btn, false);
  }
});
