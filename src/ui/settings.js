/**
 * MyCashᵖʳᵒ: ui/settings.
 */
import { updateSyncUI } from "../services/sync.js";
import { closeAdmin, updateAdminUI } from "./admin.js";
import { closeFaq, openFaq } from "./faq.js";
import { applyHomeSections, renderHomeSectionsSettings } from "./homeSections.js";
import { loadNotificationSettings } from "./notifications.js";
import { setCurrency, setGender, updateSettingsSummaries } from "./theme.js";
import { exportCsv } from "../utils/csv.js";
import { renderBackupInfo } from "../utils/backup.js";

const SETTINGS_VIEW_KEY = "settingsMenu";
const settingsSheet = document.querySelector("#settings-overlay .settings-sheet");
const settingsGroups = [...document.querySelectorAll("#settings-overlay .set-group")];
const settingsViewButtons = [...document.querySelectorAll("#settings-view-seg .seg-btn")];
const profileMenu = document.querySelector(".profile-menu");
const PROFILE_MENU_ICONS = {
  "menu-cats": { compact: "shapes", old: "folder-tree" },
  "menu-updates": { compact: "megaphone", old: "lightbulb" }
};
let settingsView = localStorage.getItem(SETTINGS_VIEW_KEY) === "old" ? "old" : "compact";
let lastCompactGroup = settingsGroups.find(group => group.open) || settingsGroups[0] || null;

function setOnlySettingsGroupOpen(target) {
  settingsGroups.forEach(group => { group.open = group === target; });
}

function applyProfileMenuStyle(isOld) {
  if (!profileMenu) return;
  profileMenu.classList.toggle("profile-old", isOld);
  Object.entries(PROFILE_MENU_ICONS).forEach(([id, names]) => {
    const icon = document.querySelector("#" + id + " .menu-ico [data-icon]");
    if (icon) icon.dataset.icon = isOld ? names.old : names.compact;
  });
  profileMenu.querySelectorAll(".menu-ico [data-icon]").forEach(icon => {
    icon.dataset.iconSize = isOld ? "18" : "14";
  });
  profileMenu.querySelectorAll(".chev[data-icon]").forEach(icon => {
    icon.dataset.iconSize = isOld ? "18" : "16";
  });
  if (typeof window.hydrateIcons === "function") window.hydrateIcons(profileMenu);
}

function applySettingsView(view, persist = true) {
  if (view !== "old") view = "compact";
  const prev = settingsView;
  if (view === "old" && prev !== "old") {
    lastCompactGroup = settingsGroups.find(group => group.open) || settingsGroups[0] || null;
  }
  settingsView = view;
  if (persist) localStorage.setItem(SETTINGS_VIEW_KEY, view);
  const isOld = view === "old";
  settingsSheet.classList.toggle("settings-old", isOld);
  applyProfileMenuStyle(isOld);
  settingsViewButtons.forEach(btn => {
    const active = btn.dataset.settingsView === view;
    btn.classList.toggle("sel", active);
    btn.setAttribute("aria-pressed", active ? "true" : "false");
  });
  if (isOld) {
    settingsGroups.forEach(group => { group.open = true; });
  } else if (prev === "old") {
    setOnlySettingsGroupOpen(lastCompactGroup || settingsGroups[0] || null);
  }
}

function openSettings(expandGroupId) {
  updateSyncUI();
  updateAdminUI();
  renderHomeSectionsSettings();
  applyHomeSections();
  loadNotificationSettings();
  updateSettingsSummaries();
  renderBackupInfo();
  document.getElementById("settings-overlay").style.display = "flex";
  const target = expandGroupId ? document.getElementById(expandGroupId) : null;
  if (settingsView === "old") {
    settingsGroups.forEach(group => { group.open = true; });
  } else if (target) {
    setOnlySettingsGroupOpen(target);
  }
  if (!target) return;
  requestAnimationFrame(() => {
    target.scrollIntoView({ block: "start" });
  });
}

applySettingsView(settingsView, false);
settingsViewButtons.forEach(btn => {
  btn.onclick = () => applySettingsView(btn.dataset.settingsView);
});

document.getElementById("menu-settings").onclick = () => openSettings();

document.getElementById("menu-sync").onclick = () => openSettings("set-group-sync");

document.getElementById("settings-close").onclick = () => {
  document.getElementById("settings-overlay").style.display = "none";
};

document.getElementById("settings-overlay").onclick = (e) => {
  if (e.target.id === "settings-overlay") document.getElementById("settings-overlay").style.display = "none";
};

settingsGroups.forEach(group => {
  group.addEventListener("toggle", () => {
    if (settingsView === "old") {
      if (!group.open) group.open = true;
      return;
    }
    if (!group.open) return;
    settingsGroups.forEach(other => {
      if (other !== group) other.open = false;
    });
  });
});

document.querySelectorAll("#settings-overlay .set-group-head").forEach(head => {
  head.addEventListener("click", (e) => {
    if (settingsView === "old") e.preventDefault();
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

document.getElementById("export-btn").onclick = exportCsv;
