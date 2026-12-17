/**
 * MyCashᵖʳᵒ: ui/nameStyle — оформление имени в профиле.
 */
import { db, doc, getDoc, updateDoc } from "../config/firebase.js";
import { state } from "../state/store.js";
import { svgIcon } from "../utils/icons.js";
import { isPremiumDemo } from "./premium.js";

export const NAME_STYLES = [
  { id: "auto", name: "Авто", kind: "free", desc: "Цвет по полу: синий или розовый." },
  { id: "emerald", name: "Изумруд", kind: "free", desc: "Зелёно-голубой градиент. Доступно всем." },
  { id: "sunset", name: "Закат", kind: "free", desc: "Оранжево-розовый градиент. Доступно всем." },
  { id: "sky", name: "Небо", kind: "free", desc: "Голубой градиент. Доступно всем." },
  { id: "gold", name: "Золото", kind: "premium", desc: "Премиум-стиль — доступен с подпиской." },
  { id: "neon", name: "Неон", kind: "premium", desc: "Премиум-стиль — доступен с подпиской." },
  { id: "fire", name: "Пламя", kind: "premium", desc: "Премиум-стиль — доступен с подпиской." },
  { id: "rainbow", name: "Радуга", kind: "premium", desc: "Премиум-стиль — доступен с подпиской." }
];

function styleById(id) {
  return NAME_STYLES.find(s => s.id === id) || NAME_STYLES[0];
}

export function nameStyleUnlocked(style) {
  return style.kind !== "premium" || isPremiumDemo();
}

export function nameStyleKey(uid) {
  return "nameStyle:" + uid;
}

export function currentNameStyleId() {
  const s = styleById(state.nameStyle);
  return nameStyleUnlocked(s) ? s.id : "auto";
}

export function applyNameStyle() {
  const el = document.getElementById("profile-name");
  if (el) el.dataset.nameStyle = currentNameStyleId();
}

let styleHint = "";

function previewText() {
  const input = document.getElementById("profile-name-input");
  const value = input ? input.value.trim() : "";
  return value || "Ваше имя";
}

function updatePreview() {
  const prev = document.getElementById("name-style-preview");
  if (!prev) return;
  prev.textContent = previewText();
  prev.dataset.nameStyle = styleById(state.chosenNameStyle).id;
}

export function renderNameStylePicker() {
  const grid = document.getElementById("name-style-grid");
  if (!grid) return;
  const picked = styleById(state.chosenNameStyle || currentNameStyleId());
  state.chosenNameStyle = picked.id;
  grid.innerHTML = NAME_STYLES.map(s => {
    const unlocked = nameStyleUnlocked(s);
    const sel = picked.id === s.id;
    return '<button class="name-style-opt' + (sel ? " sel" : "") + (unlocked ? "" : " locked") + '" type="button" role="radio" aria-checked="' + sel + '" aria-disabled="' + (!unlocked) + '" data-style="' + s.id + '" title="' + s.name + (unlocked ? "" : " · Премиум") + '">' +
      '<span class="name-style-sample ns-target" data-name-style="' + s.id + '">Aa</span>' +
      '<span class="name-style-opt-label">' + s.name + '</span>' +
      (unlocked ? '' : '<span class="frame-opt-lock" aria-hidden="true">' + svgIcon("lock", 10) + '</span>') +
      '</button>';
  }).join("");
  grid.querySelectorAll(".name-style-opt").forEach(btn => {
    btn.onclick = () => {
      const s = styleById(btn.dataset.style);
      if (!nameStyleUnlocked(s)) {
        styleHint = "«" + s.name + "» — премиум-оформление имени. Включите Премиум или пробный период в разделе «Премиум».";
        renderNameStylePicker();
        return;
      }
      styleHint = "";
      state.chosenNameStyle = s.id;
      renderNameStylePicker();
    };
  });
  updatePreview();
  const hint = document.getElementById("name-style-hint");
  if (hint) hint.textContent = styleHint || picked.desc;
}

export function saveNameStyle(id) {
  const s = styleById(id);
  const valid = nameStyleUnlocked(s) ? s.id : "auto";
  state.nameStyle = valid === "auto" ? "" : valid;
  if (state.currentUser) {
    const key = nameStyleKey(state.currentUser.uid);
    if (state.nameStyle) localStorage.setItem(key, state.nameStyle);
    else localStorage.removeItem(key);
  }
  applyNameStyle();
}

export function syncNameStyleFromProfile(user) {
  if (!user) return;
  applyNameStyle();
  const key = nameStyleKey(user.uid);
  getDoc(doc(db, "profiles", user.uid)).then(snap => {
    if (!state.currentUser || state.currentUser.uid !== user.uid) return;
    const remote = snap.exists() ? snap.data().nameStyle : "";
    if (remote && NAME_STYLES.some(s => s.id === remote)) {
      state.nameStyle = remote === "auto" ? "" : remote;
      if (state.nameStyle) localStorage.setItem(key, state.nameStyle);
      else localStorage.removeItem(key);
    } else {
      const local = localStorage.getItem(key);
      if (local && NAME_STYLES.some(s => s.id === local)) {
        state.nameStyle = local;
        updateDoc(doc(db, "profiles", user.uid), { nameStyle: local }).catch(() => {});
      }
    }
    applyNameStyle();
  }).catch(() => {});
}

const nameInput = document.getElementById("profile-name-input");
if (nameInput) nameInput.addEventListener("input", () => {
  const prev = document.getElementById("name-style-preview");
  if (prev) prev.textContent = previewText();
});

window.addEventListener("premiumchange", () => {
  applyNameStyle();
  const ov = document.getElementById("profile-edit-overlay");
  if (ov && ov.style.display === "flex") renderNameStylePicker();
});
