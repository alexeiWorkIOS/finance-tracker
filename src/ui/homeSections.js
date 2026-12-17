/**
 * MyCashᵖʳᵒ: ui/homeSections.
 */
import { app } from "../config/firebase.js";

export const HOME_SECTIONS_KEY = "homeSectionsHidden";

export function loadHiddenHomeSections() {
  try {
    const saved = JSON.parse(localStorage.getItem(HOME_SECTIONS_KEY) || "[]");
    return new Set(Array.isArray(saved) ? saved.filter(k => typeof k === "string" && k) : []);
  } catch (_) { return new Set(); }
}

let hiddenHomeSections = loadHiddenHomeSections();

export function homeSectionEls() {
  const app = document.getElementById("app-view");
  if (!app) return [];
  const marked = [...app.querySelectorAll("[data-home-section]")];
  const auto = [...app.querySelectorAll(".balance-card > button[class*='-strip']")]
    .filter(el => !el.dataset.homeSection);
  auto.forEach(el => {
    const cls = [...el.classList].find(c => c.endsWith("-strip"));
    if (cls) el.dataset.homeSection = cls.slice(0, -6);
  });
  return [...marked, ...auto].filter(el => el.dataset.homeSection);
}

export function homeSectionTitle(el) {
  if (el.dataset.homeTitle) return el.dataset.homeTitle;
  const titleEl = el.querySelector('[class$="-strip-title"], .home-section-title');
  const text = titleEl ? titleEl.textContent.trim() : "";
  return text || el.dataset.homeSection;
}

export function applyHomeSections() {
  homeSectionEls().forEach(el => {
    el.style.display = hiddenHomeSections.has(el.dataset.homeSection) ? "none" : "";
  });
}

export function saveHomeSections() {
  localStorage.setItem(HOME_SECTIONS_KEY, JSON.stringify([...hiddenHomeSections]));
}

export function renderHomeSectionsSettings() {
  const box = document.getElementById("home-sections-settings");
  if (!box) return;
  box.innerHTML = "";
  const sections = homeSectionEls();
  if (!sections.length) {
    box.innerHTML = '<div class="sync-hint" style="margin:0;">Разделов пока нет.</div>';
    return;
  }
  sections.forEach(el => {
    const key = el.dataset.homeSection;
    const row = document.createElement("div");
    row.className = "notif-row";
    const text = document.createElement("div");
    text.className = "notif-row-text";
    const title = document.createElement("div");
    title.className = "notif-row-title";
    title.textContent = homeSectionTitle(el);
    text.appendChild(title);
    const label = document.createElement("label");
    label.className = "switch";
    const input = document.createElement("input");
    input.type = "checkbox";
    input.checked = !hiddenHomeSections.has(key);
    input.setAttribute("aria-label", "Показывать раздел «" + homeSectionTitle(el) + "» на главном экране");
    input.onchange = () => {
      if (input.checked) hiddenHomeSections.delete(key);
      else hiddenHomeSections.add(key);
      saveHomeSections();
      applyHomeSections();
    };
    const track = document.createElement("span");
    track.className = "track";
    label.append(input, track);
    row.append(text, label);
    box.appendChild(row);
  });
}
