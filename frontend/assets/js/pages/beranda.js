// 01 · Beranda — indikator ketersediaan opsional lewat GET /health/live (tidak memblokir navigasi).
import { request } from "../api.js";
import { renderHeader, hydrateIcons, $ } from "../ui.js";

renderHeader({ active: "home" });
hydrateIcons();

const status = $("#api-status");
request("/health/live")
  .then(() => {
    status.className = "status-dot ok";
    status.textContent = "Server terhubung";
  })
  .catch(() => {
    status.className = "status-dot bad";
    status.textContent = "Server belum terhubung";
  });
