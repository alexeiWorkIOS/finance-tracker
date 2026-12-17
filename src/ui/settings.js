/**
 * MyCash: ui/settings.
 */
import { updateSyncUI } from "../services/sync.js";
import { state } from "../state/store.js";
import { closeAdmin, updateAdminUI } from "./admin.js";
import { closeFaq, openFaq } from "./faq.js";
import { applyHomeSections, renderHomeSectionsSettings } from "./homeSections.js";
import { loadNotificationSettings } from "./notifications.js";
import { setCurrency, setGender, setMultiCurrency, toggleCurrencyAccount, updateSettingsSummaries } from "./theme.js";
import { exportCsv } from "../utils/csv.js";

function openSettings(expandGroupId) {
  updateSyncUI();
  updateAdminUI();
  renderHomeSectionsSettings();
  applyHomeSections();
  loadNotificationSettings();
  const mc = document.getElementById("multi-currency-toggle");
  if (mc) mc.checked = state.multiCurrency;
  document.querySelectorAll("#currency-accounts-seg .seg-btn").forEach(b => b.classList.toggle("sel", (state.currencyAccounts || []).includes(b.dataset.accCur)));
  updateSettingsSummaries();
  document.getElementById("settings-overlay").style.display = "flex";
  if (!expandGroupId) return;
  const target = document.getElementById(expandGroupId);
  if (!target) return;
  document.querySelectorAll("#settings-overlay .set-group").forEach(group => {
    group.open = group === target;
  });
  requestAnimationFrame(() => {
    target.scrollIntoView({ block: "start" });
  });
}

document.getElementById("menu-settings").onclick = () => openSettings();

document.getElementById("menu-sync").onclick = () => openSettings("set-group-sync");

document.getElementById("settings-close").onclick = () => {
  document.getElementById("settings-overlay").style.display = "none";
};

document.getElementById("settings-overlay").onclick = (e) => {
  if (e.target.id === "settings-overlay") document.getElementById("settings-overlay").style.display = "none";
};

document.querySelectorAll("#settings-overlay .set-group").forEach(group => {
  group.addEventListener("toggle", () => {
    if (!group.open) return;
    document.querySelectorAll("#settings-overlay .set-group").forEach(other => {
      if (other !== group) other.open = false;
    });
  });
});

document.getElementById("menu-faq").onclick = openFaq;

document.getElementById("faq-close").onclick = closeFaq;

document.getElementById("faq-overlay").onclick = (e) => {
  if (e.target.id === "faq-overlay") closeFaq();
};

document.getElementById("admin-close").onclick = closeAdmin;

document.getElementById("admin-overlay").onclick = (e) => {
  if (e.target.id === "admin-overlay") closeAdmin();
};

document.querySelectorAll("#gender-seg .seg-btn").forEach(b => b.onclick = () => setGender(b.dataset.gender));

document.querySelectorAll("#currency-seg .seg-btn").forEach(b => b.onclick = () => setCurrency(b.dataset.cur));

document.getElementById("multi-currency-toggle").checked = state.multiCurrency;
document.getElementById("multi-currency-toggle").onchange = (e) => setMultiCurrency(e.target.checked);
document.querySelectorAll("#currency-accounts-seg .seg-btn").forEach(b => {
  b.classList.toggle("sel", (state.currencyAccounts || []).includes(b.dataset.accCur));
  b.onclick = () => toggleCurrencyAccount(b.dataset.accCur);
});

document.getElementById("export-btn").onclick = exportCsv;
