// 07 · Buat sesi baru — POST /admin/sessions
// {"meeting_number": int, "session_date": "YYYY-MM-DD" (WIB), "start_time": "HH:mm", "end_time": "HH:mm"}
import { request, errorMessage, withRetry, IdempotentAction } from "../api.js";
import { COURSE, ROOM } from "../config.js";
import { requireAccess, lockPanel, adminCall } from "../admin.js";
import { renderHeader, hydrateIcons, $, setAlert, setBusy } from "../ui.js";

renderHeader({ mode: "lecturer", active: "panel" });
hydrateIcons();
$("#course").textContent = COURSE;
$("#room").textContent = ROOM;
$("#lock-panel").addEventListener("click", () => lockPanel(() => ($("#page").hidden = true)));

const form = $("#session-form");
const meeting = $("#meeting");
const date = $("#date");
const start = $("#start");
const end = $("#end");
const action = new IdempotentAction();

/** Tanggal hari ini menurut WIB, format YYYY-MM-DD. */
function todayWIB() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

function err(id, msg) {
  const el = $(`#${id}-error`);
  el.textContent = msg || "";
  el.hidden = !msg;
  $(`#${id}`).setAttribute("aria-invalid", msg ? "true" : "false");
}
for (const el of [meeting, date, start, end]) el.addEventListener("input", () => err(el.id, ""));

async function suggestMeeting() {
  // Usulkan nomor pertemuan berikutnya dari sesi yang sudah ada.
  try {
    const data = await request("/sessions?limit=100");
    const max = data.items.reduce((m, s) => Math.max(m, s.meeting_number), 0);
    if (!meeting.value) meeting.value = String(max + 1);
  } catch {
    if (!meeting.value) meeting.value = "1";
  }
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  setAlert($("#form-alert"), "");
  const n = Number(meeting.value);
  let bad = false;
  if (!Number.isInteger(n) || n < 1) {
    err("meeting", "Nomor pertemuan harus bilangan bulat ≥ 1.");
    bad = true;
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date.value)) {
    err("date", "Pilih tanggal.");
    bad = true;
  } else if (date.value < todayWIB()) {
    err("date", "Tanggal sudah lewat.");
    bad = true;
  }
  if (!/^\d{2}:\d{2}$/.test(start.value)) {
    err("start", "Isi jam mulai.");
    bad = true;
  }
  if (!/^\d{2}:\d{2}$/.test(end.value)) {
    err("end", "Isi jam selesai.");
    bad = true;
  } else if (start.value && end.value <= start.value) {
    err("end", "Jam selesai harus setelah jam mulai.");
    bad = true;
  }
  if (bad) return;

  const body = { meeting_number: n, session_date: date.value, start_time: start.value.slice(0, 5), end_time: end.value.slice(0, 5) };
  const key = action.keyFor(JSON.stringify(body));
  const btn = $("#save");
  setBusy(btn, true, "Menyimpan sesi…");
  try {
    const data = await withRetry(() => adminCall(() => request("/admin/sessions", { method: "POST", json: body, key, admin: true })));
    action.reset();
    location.href = `panel-dosen.html?session=${data.session.id}`;
  } catch (e2) {
    if (e2.code === "SESSION_ALREADY_EXISTS") {
      err("meeting", "Pertemuan ini sudah ada pada tanggal tersebut.");
    } else if (e2.code === "VALIDATION_ERROR") {
      const f = e2.details?.field;
      const map = { meeting_number: "meeting", session_date: "date", start_time: "start", end_time: "end" };
      if (map[f]) err(map[f], f === "start_time" ? "Jam mulai harus setelah waktu sekarang." : "Nilai tidak valid.");
      else setAlert($("#form-alert"), "Periksa kembali tanggal dan jam. Jam mulai harus setelah waktu sekarang dan jam selesai setelah jam mulai.", "error");
    } else {
      setAlert($("#form-alert"), errorMessage(e2), e2.retryable ? "warn" : "error");
    }
  } finally {
    setBusy(btn, false);
  }
});

(async function init() {
  try {
    if (!(await requireAccess())) return;
  } catch (e) {
    $("#loading").textContent = errorMessage(e);
    return;
  }
  $("#loading").hidden = true;
  $("#page").hidden = false;
  date.min = todayWIB();
  if (!date.value) date.value = todayWIB();
  suggestMeeting();
})();
