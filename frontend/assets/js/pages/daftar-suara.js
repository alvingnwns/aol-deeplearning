// 02a · Daftar suara — POST /audio/quality per slot (lewat ClipRecorder), lalu POST /enrollments.
import { request, errorMessage, withRetry, IdempotentAction, issueText } from "../api.js";
import { CONSENT_TEXT, CONSENT_VERSION, COURSE } from "../config.js";
import { ClipRecorder, drawWave, formatClock } from "../recorder.js";
import { renderHeader, hydrateIcons, icon, esc, $, setAlert, setBusy } from "../ui.js";

renderHeader({ active: "enroll" });

const form = $("#enroll-form");
const nameInput = $("#nama");
const nimInput = $("#nim");
const consent = $("#consent");
const submitBtn = $("#submit");
const alertBox = $("#form-alert");
$("#consent-text").textContent = CONSENT_TEXT;

const SLOTS = [
  { code: "K01", title: "Identitas", sentence: () => `Nama saya ${nameInput.value.trim() || "[nama lengkap]"}, nomor induk mahasiswa saya ${nimInput.value.trim() || "[NIM]"}.` },
  { code: "K02", title: "Kalimat mata kuliah", sentence: () => `Saya mengikuti mata kuliah ${COURSE} dan hadir di kelas hari ini.` },
  { code: "K03", title: "Angka", sentence: () => "Satu, dua, tiga, empat, lima, enam, tujuh, delapan, sembilan, sepuluh." },
];

const action = new IdempotentAction();
let submitting = false;
let slots = null;

slots = SLOTS.map((def, index) => {
  const el = document.createElement("section");
  el.className = "card slot";
  el.setAttribute("aria-labelledby", `slot-${index}-title`);
  el.innerHTML = `
    <div class="slot-text">
      <div class="row" style="gap:10px">
        <span class="chip-code">${def.code}</span>
        <h3 id="slot-${index}-title">${def.title}</h3>
        <span class="badge badge-warn" data-role="pill">Menunggu</span>
      </div>
      <p class="sentence" data-role="sentence"></p>
    </div>
    <div class="slot-ctrl">
      <div class="rec-buttons">
        <button type="button" class="btn btn-primary btn-md" data-role="rec"></button>
        <label class="btn btn-md" data-role="upload-label">${icon("upload", 18)}<span>Unggah audio</span>
          <input type="file" class="sr-only" accept="audio/*,.wav,.webm,.ogg,.mp3,.m4a,.mp4,.aac,.flac,.3gp" data-role="file">
        </label>
        <button type="button" class="btn btn-md" data-role="play">${icon("play", 18)}<span>Putar ulang</span></button>
        <button type="button" class="btn btn-md" data-role="redo">${icon("redo", 18)}<span>Rekam ulang</span></button>
      </div>
      <div class="rec-status" data-role="status" aria-live="polite">
        <canvas class="wave-sm" data-role="wave" aria-hidden="true"></canvas>
        <span class="msg" data-role="msg"></span>
      </div>
    </div>`;
  $("#slots").appendChild(el);
  const q = (role) => el.querySelector(`[data-role="${role}"]`);
  const ui = { el, pill: q("pill"), sentence: q("sentence"), rec: q("rec"), file: q("file"), play: q("play"), redo: q("redo"), wave: q("wave"), msg: q("msg") };
  const rec = new ClipRecorder({ name: def.code.toLowerCase(), onChange: () => renderSlot(def, ui, rec) });

  ui.rec.addEventListener("click", () => (rec.phase === "recording" ? rec.stop() : rec.start()));
  ui.redo.addEventListener("click", () => rec.start());
  ui.play.addEventListener("click", () => rec.togglePlay());
  ui.file.addEventListener("change", () => {
    const f = ui.file.files?.[0];
    if (f) rec.setClip(f);
    ui.file.value = "";
  });
  ui.msg.addEventListener("click", (e) => {
    if (e.target.closest("[data-role=recheck]")) rec.checkQuality();
  });
  renderSlot(def, ui, rec);
  return { def, ui, rec };
});
hydrateIcons();

function renderSlot(def, ui, rec) {
  ui.sentence.textContent = `“${def.sentence()}”`;
  const recording = rec.phase === "recording";
  ui.rec.innerHTML = recording ? `${icon("stop", 16)}<span>Berhenti</span>` : `<span class="rec-dot"></span><span>Rekam</span>`;
  ui.rec.className = recording ? "btn btn-md btn-danger-outline" : "btn btn-md btn-primary";
  ui.rec.hidden = rec.hasClip && !recording && rec.phase !== "error";
  ui.rec.disabled = submitting;
  ui.play.disabled = !rec.hasClip || recording || submitting;
  ui.play.innerHTML = `${icon(rec.playing ? "pause" : "play", 18)}<span>${rec.playing ? "Jeda" : "Putar ulang"}</span>`;
  ui.redo.disabled = !rec.hasClip || recording || submitting;
  ui.file.disabled = recording || submitting;
  ui.file.closest("label").setAttribute("aria-disabled", String(recording || submitting));

  const pills = {
    empty: ["Menunggu", "badge-warn"],
    recording: ["Merekam", "badge-danger"],
    checking: ["Memeriksa", "badge-info"],
    accepted: ["Diterima", "badge-ok"],
    rejected: ["Perlu rekam ulang", "badge-danger"],
    error: ["Perlu tindakan", "badge-danger"],
  };
  const [pillText, pillCls] = pills[rec.phase];
  ui.pill.textContent = pillText;
  ui.pill.className = `badge ${pillCls}`;

  ui.wave.hidden = !(recording || rec.hasClip);
  if (recording) drawWave(ui.wave, rec.liveLevels, { live: true, color: "#B42318", bar: 3, gap: 3, minH: 3 });
  else if (rec.hasClip) drawWave(ui.wave, rec.peaks, { progress: rec.playing ? rec.playProgress : null, bar: 3, gap: 3, minH: 3 });

  let msg = "";
  let cls = "msg";
  switch (rec.phase) {
    case "empty":
      msg = `${icon("info", 16)}Belum ada rekaman`;
      break;
    case "recording":
      cls += " live";
      msg = `<span class="rec-dot"></span>Merekam ${formatClock(rec.elapsedMs)} / 00:30`;
      break;
    case "checking":
      msg = `<span class="spinner" style="width:14px;height:14px;border:2px solid currentColor;border-right-color:transparent;border-radius:999px;animation:spin .8s linear infinite"></span>Memeriksa kualitas…`;
      break;
    case "accepted":
      cls += " ok";
      msg = `${icon("check", 16, 2.5)}Diterima · ${formatClock(rec.durationMs)}`;
      break;
    case "rejected":
      cls += " bad";
      msg = `${icon("x", 16, 2.5)}${esc(rec.issuesText.join(", ") || "Kualitas belum cukup")}. Rekam ulang.`;
      break;
    case "error":
      cls += " bad";
      msg = `${icon("alert", 16)}${esc(rec.error)}${rec.hasClip && rec.errorRetryable ? ' <button type="button" class="btn btn-sm" data-role="recheck">Periksa ulang</button>' : ""}`;
      break;
  }
  ui.msg.className = cls;
  ui.msg.innerHTML = msg;
  updateForm();
}

function validName() {
  const v = nameInput.value.trim();
  return v.length >= 1 && v.length <= 60;
}
function validNim() {
  return /^[0-9]{10}$/.test(nimInput.value.trim());
}

function showFieldError(input, id, message) {
  const el = $(id);
  input.setAttribute("aria-invalid", message ? "true" : "false");
  el.textContent = message || "";
  el.hidden = !message;
}

function updateForm() {
  if (!slots) return;
  const accepted = slots.filter((s) => s.rec.accepted).length;
  $("#done-count").textContent = accepted;
  $("#progress-bar").style.width = `${(accepted / 3) * 100}%`;
  const missing = [];
  if (!validName()) missing.push("nama");
  if (!validNim()) missing.push("NIM 10 digit");
  if (accepted < 3) missing.push(`${3 - accepted} rekaman`);
  if (!consent.checked) missing.push("persetujuan");
  submitBtn.disabled = submitting || missing.length > 0;
  $("#submit-hint").textContent = missing.length && !submitting ? `Lengkapi: ${missing.join(", ")}` : "";
}

nameInput.addEventListener("input", () => {
  showFieldError(nameInput, "#nama-error", "");
  slots[0] && renderSlot(slots[0].def, slots[0].ui, slots[0].rec);
});
nameInput.addEventListener("blur", () => nameInput.value && !validName() && showFieldError(nameInput, "#nama-error", "Nama 1–60 karakter."));
nimInput.addEventListener("input", () => {
  nimInput.value = nimInput.value.replace(/\D/g, "").slice(0, 10);
  showFieldError(nimInput, "#nim-error", "");
  slots[0] && renderSlot(slots[0].def, slots[0].ui, slots[0].rec);
});
nimInput.addEventListener("blur", () => nimInput.value && !validNim() && showFieldError(nimInput, "#nim-error", "NIM harus tepat 10 digit angka."));
consent.addEventListener("change", updateForm);

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (submitBtn.disabled || submitting) return;
  setAlert(alertBox, "");
  const name = nameInput.value.trim();
  const nim = nimInput.value.trim();
  // Key sama selama nama, NIM, dan ketiga klip tidak berubah (aman untuk retry).
  const key = action.keyFor([name, nim, ...slots.map((s) => s.rec.clipId)].join("|"));
  const body = new FormData();
  body.set("name", name);
  body.set("nim", nim);
  body.set("consent_accepted", "true");
  body.set("consent_version", CONSENT_VERSION);
  slots.forEach((s, i) => body.set(`audio_${i + 1}`, s.rec.clip, s.rec.clip.name));

  submitting = true;
  setBusy(submitBtn, true, "Menyimpan profil…");
  slots.forEach((s) => renderSlot(s.def, s.ui, s.rec));
  try {
    const data = await withRetry(() => request("/enrollments", { method: "POST", form: body, key }), {
      onWait: (ms) => setAlert(alertBox, `Server sibuk, mencoba lagi dalam ${Math.ceil(ms / 1000)} detik…`, "info"),
    });
    action.reset();
    slots.forEach((s) => s.rec.reset({ silent: true }));
    form.hidden = true;
    $("#done-text").textContent = `${data.student.name} (${data.student.nim}) sudah terdaftar. Sekarang Anda bisa melakukan absensi dengan suara.`;
    $("#done").hidden = false;
    window.scrollTo({ top: 0, behavior: "smooth" });
  } catch (err) {
    handleError(err);
  } finally {
    submitting = false;
    setBusy(submitBtn, false);
    slots.forEach((s) => renderSlot(s.def, s.ui, s.rec));
  }
});

function handleError(err) {
  const code = err?.code;
  if (code === "NIM_ALREADY_EXISTS") {
    showFieldError(nimInput, "#nim-error", "NIM ini sudah terdaftar. Gunakan Absen sekarang, atau periksa kembali NIM Anda.");
    nimInput.focus();
    return setAlert(alertBox, errorMessage(err), "error");
  }
  if (code === "VALIDATION_ERROR" && err.details?.field) {
    const f = err.details.field;
    if (f === "nim") showFieldError(nimInput, "#nim-error", "NIM harus tepat 10 digit angka.");
    if (f === "name") showFieldError(nameInput, "#nama-error", "Nama 1–60 karakter.");
  }
  if (code === "AUDIO_QUALITY_FAILED" && err.details?.slots) {
    // details.slots memetakan slot (mis. "audio_2" atau "2") ke daftar isu.
    for (const [slotKey, issues] of Object.entries(err.details.slots)) {
      const idx = Number(String(slotKey).replace(/\D/g, "")) - 1;
      const s = slots[idx];
      if (!s) continue;
      s.rec.phase = "rejected";
      s.rec.quality = { accepted: false, issues: Array.isArray(issues) ? issues : [] };
      renderSlot(s.def, s.ui, s.rec);
    }
    const names = Object.keys(err.details.slots).map((k) => SLOTS[Number(String(k).replace(/\D/g, "")) - 1]?.code).filter(Boolean);
    return setAlert(alertBox, `Rekaman ${names.join(", ")} belum lolos pemeriksaan: ${Object.values(err.details.slots).flat().map(issueText).join(", ")}. Rekam ulang slot tersebut.`, "error");
  }
  if (err?.retryable) {
    // Hasil belum pasti: data dan key dipertahankan, kirim ulang memakai key yang sama.
    return setAlert(alertBox, `${errorMessage(err)} Data Anda masih ada; tekan Simpan profil untuk mencoba lagi.`, "warn");
  }
  setAlert(alertBox, errorMessage(err), "error");
}

window.addEventListener("resize", () => slots.forEach((s) => renderSlot(s.def, s.ui, s.rec)));
updateForm();
