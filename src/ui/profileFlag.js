/**
 * MyCashᵖʳᵒ: ui/profileFlag — флаг страны в профиле.
 */
import { db, doc, getDoc, updateDoc } from "../config/firebase.js";
import { state } from "../state/store.js";

export const PROFILE_FLAGS = [
  { id: "none", name: "Без флага", svg: "" },
  { id: "ru", name: "Россия", svg: '<rect width="24" height="16" fill="#fff"/><rect y="5.33" width="24" height="5.33" fill="#0039a6"/><rect y="10.67" width="24" height="5.34" fill="#d52b1e"/>' },
  { id: "by", name: "Беларусь", svg: '<rect width="24" height="16" fill="#c8313e"/><rect y="10.67" width="24" height="5.33" fill="#4aa657"/><rect width="4" height="16" fill="#fff"/><path d="M2 3.2l1.8 1.8L2 6.8 0.2 5zM2 8l1.8 1.8L2 11.6 0.2 9.8zM2 12.8l1.8 1.8L2 16.4 0.2 14.6z" fill="#c8313e"/>' },
  { id: "kz", name: "Казахстан", svg: '<rect width="24" height="16" fill="#00afca"/><circle cx="12" cy="8" r="2.9" fill="#fec50c"/><g stroke="#fec50c" stroke-width=".7" stroke-linecap="round"><path d="M12 3.1v-1M12 13.9v-1M7.1 8h-1M17.9 8h-1M8.5 4.5l-.7-.7M16.2 12.2l-.7-.7M15.5 4.5l.7-.7M7.8 12.2l.7-.7"/></g>' },
  { id: "ua", name: "Украина", svg: '<rect width="24" height="8" fill="#0057b7"/><rect y="8" width="24" height="8" fill="#ffd700"/>' },
  { id: "pl", name: "Польша", svg: '<rect width="24" height="8" fill="#fff"/><rect y="8" width="24" height="8" fill="#dc143c"/>' },
  { id: "de", name: "Германия", svg: '<rect width="24" height="5.33" fill="#000"/><rect y="5.33" width="24" height="5.33" fill="#dd0000"/><rect y="10.67" width="24" height="5.33" fill="#ffce00"/>' },
  { id: "fr", name: "Франция", svg: '<rect width="8" height="16" fill="#0055a4"/><rect x="8" width="8" height="16" fill="#fff"/><rect x="16" width="8" height="16" fill="#ef4135"/>' },
  { id: "it", name: "Италия", svg: '<rect width="8" height="16" fill="#009246"/><rect x="8" width="8" height="16" fill="#fff"/><rect x="16" width="8" height="16" fill="#ce2b37"/>' },
  { id: "es", name: "Испания", svg: '<rect width="24" height="16" fill="#aa151b"/><rect y="4" width="24" height="8" fill="#f1bf00"/>' },
  { id: "tr", name: "Турция", svg: '<rect width="24" height="16" fill="#e30a17"/><circle cx="10" cy="8" r="4.2" fill="#fff"/><circle cx="11.4" cy="8" r="3.4" fill="#e30a17"/><path d="M15.7 6.2l.78 1.58 1.74.25-1.26 1.23.3 1.74-1.56-.83-1.56.83.3-1.74-1.26-1.23 1.74-.25z" fill="#fff"/>' }
];

function flagById(id) {
  return PROFILE_FLAGS.find(f => f.id === id) || PROFILE_FLAGS[0];
}

export function profileFlagKey(uid) {
  return "profileFlag:" + uid;
}

export function currentProfileFlagId() {
  return flagById(state.profileFlag).id;
}

export function flagSvgMarkup(id) {
  const f = flagById(id);
  if (f.id === "none") return "";
  return '<span class="flag-ico" aria-hidden="true"><svg viewBox="0 0 24 16" preserveAspectRatio="none" aria-hidden="true">' + f.svg + '</svg></span>';
}

export function applyProfileFlag() {
  const el = document.getElementById("profile-flag");
  if (!el) return;
  const f = flagById(currentProfileFlagId());
  if (f.id === "none") {
    el.innerHTML = "";
    el.style.display = "none";
    el.removeAttribute("role");
    el.removeAttribute("aria-label");
    el.removeAttribute("title");
    return;
  }
  el.innerHTML = flagSvgMarkup(f.id);
  el.style.display = "inline-flex";
  el.setAttribute("role", "img");
  el.setAttribute("aria-label", "Флаг: " + f.name);
  el.title = f.name;
}

export function renderFlagPicker() {
  const grid = document.getElementById("flag-grid");
  if (!grid) return;
  const picked = flagById(state.chosenFlag || currentProfileFlagId());
  state.chosenFlag = picked.id;
  grid.innerHTML = PROFILE_FLAGS.map(f => {
    const sel = picked.id === f.id;
    const icon = f.id === "none"
      ? '<span class="flag-ico flag-ico-none" aria-hidden="true">—</span>'
      : flagSvgMarkup(f.id);
    return '<button class="flag-opt' + (sel ? " sel" : "") + '" type="button" role="radio" aria-checked="' + sel + '" data-flag="' + f.id + '" title="' + f.name + '">' +
      icon +
      '<span class="flag-opt-label">' + f.name + '</span>' +
      '</button>';
  }).join("");
  grid.querySelectorAll(".flag-opt").forEach(btn => {
    btn.onclick = () => {
      state.chosenFlag = btn.dataset.flag;
      renderFlagPicker();
    };
  });
}

export function saveProfileFlag(id) {
  const f = flagById(id);
  state.profileFlag = f.id === "none" ? "" : f.id;
  if (state.currentUser) {
    const key = profileFlagKey(state.currentUser.uid);
    if (state.profileFlag) localStorage.setItem(key, state.profileFlag);
    else localStorage.removeItem(key);
  }
  applyProfileFlag();
}

export function syncProfileFlagFromProfile(user) {
  if (!user) return;
  applyProfileFlag();
  const key = profileFlagKey(user.uid);
  getDoc(doc(db, "profiles", user.uid)).then(snap => {
    if (!state.currentUser || state.currentUser.uid !== user.uid) return;
    const remote = snap.exists() ? snap.data().countryFlag : "";
    if (remote && PROFILE_FLAGS.some(f => f.id === remote)) {
      state.profileFlag = remote === "none" ? "" : remote;
      if (state.profileFlag) localStorage.setItem(key, state.profileFlag);
      else localStorage.removeItem(key);
    } else {
      const local = localStorage.getItem(key);
      if (local && PROFILE_FLAGS.some(f => f.id === local)) {
        state.profileFlag = local;
        updateDoc(doc(db, "profiles", user.uid), { countryFlag: local }).catch(() => {});
      }
    }
    applyProfileFlag();
  }).catch(() => {});
}
