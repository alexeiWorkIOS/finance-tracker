/**
 * MyCashᵖʳᵒ: ui/whatsNew.
 */
import { UPDATES, WHATS_NEW_VERSION } from "../config/content.js";
import { state } from "../state/store.js";
import { updateBellBadge } from "./profileScreen.js";
import { esc } from "../utils/format.js";
import { svgIcon } from "../utils/icons.js";

export function openWhatsNew() {
  const ov = document.getElementById("whats-new-overlay");
  if (!ov || ov.style.display === "flex") return;
  ov.classList.remove("closing");
  ov.style.display = "flex";
  document.body.classList.add("sheet-open");
  setTimeout(() => document.getElementById("whats-new-ok").focus(), 120);
}

export function closeWhatsNew() {
  const ov = document.getElementById("whats-new-overlay");
  if (!ov || ov.style.display !== "flex") return;
  localStorage.setItem("whatsNewSeen", WHATS_NEW_VERSION);
  updateBellBadge();
  ov.classList.add("closing");
  setTimeout(() => {
    ov.style.display = "none";
    ov.classList.remove("closing");
    document.body.classList.remove("sheet-open");
  }, 210);
}

export function maybeShowWhatsNew() {
  if (!state.currentUser) return;
  if (localStorage.getItem("whatsNewSeen") === WHATS_NEW_VERSION) return;
  openWhatsNew();
}

export function renderWhatsNew() {
  const list = document.getElementById("whats-new-list");
  if (!list) return;
  const latest = UPDATES[0];
  const sub = document.querySelector(".whats-new-sheet .wn-sub");
  if (sub) sub.textContent = latest.items.length + " изменений · " + latest.date;
  list.innerHTML = "";
  latest.items.forEach((it, i) => {
    const row = document.createElement("div");
    row.className = "wn-item";
    row.innerHTML = "<span class='wn-ico wn-c" + (i + 1) + "'>" + svgIcon(it.icon, 16) + "</span>" +
      "<div class='wn-item-body'><div class='wn-item-title'>" + esc(it.title) + "</div>" +
      "<div class='wn-item-text'>" + esc(it.short || it.text) + "</div></div>";
    list.appendChild(row);
  });
}

document.getElementById("whats-new-ok").onclick = closeWhatsNew;

document.getElementById("whats-new-overlay").onclick = (e) => {
  if (e.target.id === "whats-new-overlay") closeWhatsNew();
};
