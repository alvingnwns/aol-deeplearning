// Komponen UI bersama: ikon, header, toast, format waktu WIB, helper DOM.

const PATHS = {
  wave: '<path d="M2 10v3"/><path d="M6 6v11"/><path d="M10 3v18"/><path d="M14 8v7"/><path d="M18 5v13"/><path d="M22 10v3"/>',
  mic: '<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>',
  play: '<polygon points="7 4 19 12 7 20 7 4"/>',
  pause: '<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
  redo: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  chev: '<path d="m6 9 6 6 6-6"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  right: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  left: '<path d="M19 12H5"/><path d="m12 19-7-7 7-7"/>',
  lock: '<rect width="16" height="11" x="4" y="11" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/><path d="M12 15v2"/>',
  eye: '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 10 8 10 8a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.53 13.53 0 0 0 2 12s3 8 10 8a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" x2="22" y1="2" y2="22"/><path d="M14.12 14.12a3 3 0 1 1-4.24-4.24"/>',
  cal: '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/>',
  clock: '<circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 14"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
  alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
  user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  book: '<path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z"/><path d="M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  hash: '<line x1="4" x2="20" y1="9" y2="9"/><line x1="4" x2="20" y1="15" y2="15"/><line x1="10" x2="8" y1="3" y2="21"/><line x1="16" x2="14" y1="3" y2="21"/>',
};

export function icon(name, size = 18, strokeWidth = 2) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${PATHS[name] || ""}</svg>`;
}

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function debounce(fn, ms = 250) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
}

/** Isi semua elemen [data-icon="nama"] dengan SVG. */
export function hydrateIcons(root = document) {
  for (const el of $$("[data-icon]", root)) {
    if (el.dataset.iconDone) continue;
    const size = Number(el.dataset.iconSize || 18);
    el.insertAdjacentHTML("afterbegin", icon(el.dataset.icon, size));
    el.dataset.iconDone = "1";
  }
}

/** Header bersama. mode "student" atau "lecturer"; active: home | enroll | dosen | panel */
export function renderHeader({ mode = "student", active = "" } = {}) {
  const host = document.getElementById("site-header");
  if (!host) return;
  const cur = (key) => (key === active ? ' aria-current="page"' : "");
  const brand = `<a class="brand" href="index.html"><span class="brand-mark">${icon("wave", 20, 2.25)}</span><span class="brand-name">VoiceAttend</span></a>`;
  let nav;
  let right;
  if (mode === "lecturer") {
    nav = `<a href="panel-dosen.html"${cur("panel")}>Panel dosen</a>`;
    right = `<span class="mode-chip"><span class="avatar-sm">${icon("user", 16)}</span>Mode dosen</span>
      <button type="button" class="btn btn-md" id="lock-panel">${icon("lock", 16)}<span>Kunci panel</span></button>`;
  } else {
    nav = `<a href="index.html"${cur("home")}>Beranda</a><a href="daftar-suara.html"${cur("enroll")}>Daftar suara</a>`;
    const on = active === "dosen";
    right = `<a class="btn btn-md${on ? " btn-ghost" : ""}" href="akses-dosen.html"${on ? ' aria-current="page" style="background:var(--primary-tint);color:var(--primary)"' : ""}>${icon("lock", 16)}<span>Akses dosen</span></a>`;
  }
  host.className = "site-header";
  host.innerHTML = `<div class="container"><div class="header-left">${brand}<nav class="nav" aria-label="Navigasi utama">${nav}</nav></div><div class="header-right">${right}</div></div>`;
}

let toastZone;
export function toast(message, kind = "info", ms = 5000) {
  if (!toastZone) {
    toastZone = document.createElement("div");
    toastZone.className = "toast-zone";
    toastZone.setAttribute("role", "status");
    toastZone.setAttribute("aria-live", "polite");
    document.body.appendChild(toastZone);
  }
  const el = document.createElement("div");
  const ic = kind === "error" ? "alert" : kind === "ok" ? "check" : "info";
  el.className = `alert alert-${kind} toast`;
  el.innerHTML = `${icon(ic, 18)}<div>${esc(message)}</div>`;
  toastZone.appendChild(el);
  setTimeout(() => el.remove(), ms);
}

/** Kotak pesan di dalam halaman. kind: info | error | ok | warn. Kosongkan dengan message = "". */
export function setAlert(el, message, kind = "error", actionsHtml = "") {
  if (!el) return;
  if (!message) {
    el.hidden = true;
    el.innerHTML = "";
    return;
  }
  const ic = kind === "error" ? "alert" : kind === "ok" ? "check" : kind === "warn" ? "alert" : "info";
  el.className = `alert alert-${kind}`;
  el.innerHTML = `${icon(ic, 18)}<div><div>${esc(message)}</div>${actionsHtml ? `<div class="alert-actions">${actionsHtml}</div>` : ""}</div>`;
  el.hidden = false;
}

/** Tombol dengan status memuat. */
export function setBusy(button, busy, busyLabel) {
  if (!button) return;
  if (busy) {
    button.dataset.label = button.innerHTML;
    button.disabled = true;
    button.innerHTML = `<span class="spinner" aria-hidden="true"></span><span>${esc(busyLabel || "Memproses…")}</span>`;
  } else if (button.dataset.label) {
    button.innerHTML = button.dataset.label;
    delete button.dataset.label;
    button.disabled = false;
  }
}

// ---------- Waktu (semua tampilan memakai WIB / Asia/Jakarta) ----------
const TZ = "Asia/Jakarta";
const fmtTimeWIB = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: TZ });
const fmtDateWIB = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: TZ });
const fmtCalendar = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** "2026-12-03" → "3 Desember 2026" (tanggal kalender, tanpa konversi zona). */
export function formatCalendarDate(ymd) {
  if (!ymd) return "—";
  const [y, m, d] = ymd.split("-").map(Number);
  return fmtCalendar.format(new Date(Date.UTC(y, m - 1, d)));
}
/** Timestamp UTC → "08.01" (WIB). */
export function formatTime(iso) {
  return iso ? fmtTimeWIB.format(new Date(iso)).replace(":", ".") : "—";
}
/** Timestamp UTC → "3 Desember 2026, 08.01 WIB". */
export function formatDateTime(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  return `${fmtDateWIB.format(d)}, ${formatTime(iso)} WIB`;
}
/** Rentang sesi → "08.00–10.00 WIB" (memakai effective_end bila sesi ditutup lebih awal). */
export function sessionRange(s) {
  return `${formatTime(s.starts_at)}–${formatTime(s.effective_end || s.ends_at)} WIB`;
}
export function sessionLabel(s) {
  return `Pertemuan ${s.meeting_number} · ${formatCalendarDate(s.session_date)} · ${sessionRange(s)}`;
}
export const SESSION_STATUS = {
  scheduled: { text: "Terjadwal", badge: "badge-info", dark: "badge-dark-info" },
  active: { text: "Dibuka", badge: "badge-ok", dark: "badge-dark-ok" },
  closed: { text: "Ditutup", badge: "badge-neutral", dark: "badge-dark-neutral" },
};
export function sessionBadge(status, dark = false) {
  const s = SESSION_STATUS[status] || { text: status, badge: "badge-neutral", dark: "badge-dark-neutral" };
  return `<span class="badge ${dark ? s.dark : s.badge}">${esc(s.text)}</span>`;
}
export const ATTENDANCE = {
  HADIR: { text: "HADIR", badge: "badge-ok" },
  TIDAK_HADIR: { text: "TIDAK HADIR", badge: "badge-danger" },
  BELUM_HADIR: { text: "BELUM HADIR", badge: "badge-warn" },
};
export function attendanceBadge(status) {
  const a = ATTENDANCE[status] || { text: status, badge: "badge-neutral" };
  return `<span class="badge ${a.badge}">${esc(a.text)}</span>`;
}

export function initials(name) {
  return String(name || "?")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || "")
    .join("");
}

export function stepperHtml(step) {
  const items = ["Pilih identitas dan sesi", "Rekam suara", "Hasil"];
  const parts = [];
  items.forEach((label, i) => {
    const n = i + 1;
    const cls = n < step ? "done" : n === step ? "current" : "";
    const dot = n < step ? icon("check", 16, 2.5) : String(n);
    parts.push(`<li class="${cls}"${n === step ? ' aria-current="step"' : ""}><span class="dot">${dot}</span><span>${label}</span></li>`);
    if (n < items.length) parts.push(`<li aria-hidden="true" class="bar${n < step ? " done" : ""}"></li>`);
  });
  return `<nav class="stepper" aria-label="Langkah absensi"><ol>${parts.join("")}</ol></nav>`;
}
